"""Static SQL guard: layer 1 of 3.

The other two layers are a SELECT-only Postgres role and a read-only transaction
with a statement timeout (see app/db/pool.py). This layer exists so that a
blocked request is *explainable* -- it tells the user which rule was broken
instead of surfacing a Postgres permission error.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

import sqlglot
from sqlglot import exp

# Statement node types that must never appear anywhere in the tree.
# Resolved by name so the module keeps working across sqlglot versions.
_FORBIDDEN_NAMES = (
    "Insert", "Update", "Delete", "Merge", "Drop", "Create", "Alter",
    "TruncateTable", "Grant", "Revoke", "Copy", "Command", "Transaction",
    "Set", "Use", "Attach", "Detach", "Analyze", "Refresh",
)
FORBIDDEN_NODES = tuple(
    node for node in (getattr(exp, name, None) for name in _FORBIDDEN_NAMES) if node is not None
)

# Functions that read the filesystem, sleep, or reach the network.
FORBIDDEN_FUNCTIONS = {
    "pg_read_file", "pg_read_binary_file", "pg_ls_dir", "pg_stat_file",
    "pg_sleep", "pg_sleep_for", "pg_sleep_until", "lo_import", "lo_export",
    "dblink", "dblink_exec", "pg_terminate_backend", "pg_cancel_backend",
    "pg_reload_conf", "set_config", "query_to_xml",
}

BLOCKED_SCHEMAS = {"pg_catalog", "information_schema", "pg_toast"}


def _verb(node) -> str:
    """TruncateTable -> TRUNCATE TABLE, for a readable block reason."""
    return re.sub(r"(?<!^)(?=[A-Z])", " ", type(node).__name__).upper()


class SqlBlocked(Exception):
    """Raised when SQL violates a guard rule. The message is user-facing."""


@dataclass
class GuardResult:
    sql: str          # the (possibly LIMIT-wrapped) SQL that is safe to run
    tables: list[str]  # tables the query touches, shown to the user


def check(sql: str, *, allowed_tables: set[str] | None = None) -> GuardResult:
    """Validate read-only SQL. Raises SqlBlocked with a plain-language reason.

    No LIMIT is added. Every figure the agent reports has to come from every row
    the query returned, and a LIMIT injected here would quietly change the answer:
    a GROUP BY without ORDER BY would return an arbitrary slice of the groups and
    the chart built from it would be wrong without looking wrong. Size is handled
    before the query runs instead -- app/db/pool.py estimates it and either asks
    or refuses.
    """
    sql = sql.strip().rstrip(";").strip()
    if not sql:
        raise SqlBlocked("Empty query.")

    try:
        statements = sqlglot.parse(sql, dialect="postgres")
    except Exception as err:  # sqlglot raises several parse error types
        raise SqlBlocked(f"Could not parse the SQL: {err}") from err

    # A trailing comment or stray semicolon parses as an extra empty statement.
    statements = [s for s in statements if s is not None and s.sql(dialect="postgres").strip()]
    if len(statements) != 1:
        raise SqlBlocked(f"Expected exactly one statement, found {len(statements)}.")

    root = statements[0]

    for node in root.walk():
        if isinstance(node, FORBIDDEN_NODES):
            raise SqlBlocked(
                f"Request changes data or schema ({_verb(node)}). This agent is read-only."
            )
        if isinstance(node, exp.Anonymous):
            name = (node.name or "").lower()
            if name in FORBIDDEN_FUNCTIONS:
                raise SqlBlocked(f"Function {name}() is not allowed.")

    if not isinstance(root, (exp.Select, exp.Union, exp.Subquery, exp.With)):
        raise SqlBlocked(f"Only SELECT is allowed, got {type(root).__name__.upper()}.")

    # Collect real table references, ignoring CTE aliases defined in this query.
    cte_names = {cte.alias_or_name.lower() for cte in root.find_all(exp.CTE)}
    tables: set[str] = set()
    for table in root.find_all(exp.Table):
        schema = (table.db or "").lower()
        name = (table.name or "").lower()
        if schema in BLOCKED_SCHEMAS:
            raise SqlBlocked(f"System catalog {schema} is not readable.")
        if name and name not in cte_names:
            tables.add(name)

    if allowed_tables is not None:
        unknown = tables - allowed_tables
        if unknown:
            raise SqlBlocked(f"Unknown table(s): {', '.join(sorted(unknown))}.")

    return GuardResult(
        sql=root.sql(dialect="postgres", pretty=True),
        tables=sorted(tables),
    )
