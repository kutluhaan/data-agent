"""Database access: estimate first, then run, and never show a partial answer.

The rule this module enforces is that a number on screen is computed from every
row the query returned. Nothing is silently cut. A query that would be too large
to hold is refused outright and the reason goes back to the model, which can
rewrite it; a query that is merely heavy asks the person first.

The thresholds come from measurement on this warehouse, not from taste:

    rows      EXPLAIN says   actually costs   factor
        43        0.00 MB          0.0 MB     15.2x
     5,131        0.31 MB          4.9 MB     15.8x
    53,628        0.88 MB         23.1 MB     26.4x
 1,067,371       13.23 MB        470.3 MB     35.5x

Python dicts cost 15-35x the raw width EXPLAIN reports, so the prediction uses
the worst observed factor. Timing was measured the same way: the heaviest normal
query on this data planned at cost 129,340 and ran in 761 ms, so a warning at
150,000 never fires on ordinary analysis.

This module is also layers 2 and 3 of the read-only guard: the `rda_agent` role
has SELECT only, and every query here opens an explicit read-only transaction
with a statement timeout.
"""
from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Any, Callable

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool, PoolTimeout

from app.config import settings

# Defaults live here until config.py is updated to carry them; settings wins
# whenever it defines the name.
_DEFAULTS = {
    "sql_memory_factor": 35,        # measured worst case, dict overhead over EXPLAIN width
    "sql_confirm_mb": 200,          # above this the person is asked
    "sql_refuse_mb": 1024,          # above this nothing runs
    "sql_warn_cost": 150_000,       # planner cost that suggests seconds, not milliseconds
    "sql_heavy_cost": 800_000,      # planner cost that suggests the 15s timeout is at risk
    "sql_timeout_ms": 15_000,
}


def _setting(name: str) -> Any:
    return getattr(settings(), name, _DEFAULTS[name])


_pool: ConnectionPool | None = None

# The warehouse is the whole product. Without it there is nothing to ask about,
# so every entry point calls require_database() first and stops if it fails,
# rather than starting up and failing one question at a time.
REQUIRED_TABLES = ("fact_sale",)
STARTUP_TIMEOUT_S = 3


class AgentHalted(RuntimeError):
    """Something stopped the run that rewriting the SQL cannot fix.

    The distinction from QueryFailed is the whole point. A QueryFailed goes back
    to the model, which gets to try again -- a bad column name, a type error, a
    query that asks for more than the ceiling allows. An AgentHalted does not:
    the database is switched off, or a person looked at the estimate and said no.
    Retrying either of those just spends two more attempts arriving at the same
    place, and in the second case it actively overrides the answer the person gave.
    """


class DatabaseUnavailable(AgentHalted):
    """The warehouse cannot be reached, so nothing can run."""


def require_database() -> None:
    """Fail fast at startup. Checks the connection and that the data is loaded."""
    cfg = settings()
    try:
        with psycopg.connect(cfg.dsn(), connect_timeout=STARTUP_TIMEOUT_S) as conn:
            with conn.cursor() as cur:
                for table in REQUIRED_TABLES:
                    cur.execute(f"SELECT 1 FROM {table} LIMIT 1")
                    if cur.fetchone() is None:
                        raise DatabaseUnavailable(
                            f"Table {table} exists but is empty. Load it with:\n"
                            "  docker exec rda-postgres bash /data/load-star.sh"
                        )
    except psycopg.OperationalError as err:
        raise DatabaseUnavailable(
            f"Cannot reach PostgreSQL at {cfg.pg_host}:{cfg.pg_port}. "
            f"Nothing can run without it.\n"
            f"  1. Start Docker Desktop\n"
            f"  2. docker start rda-postgres\n"
            f"Original error: {str(err).splitlines()[0]}"
        ) from err
    except psycopg.Error as err:
        raise DatabaseUnavailable(
            f"PostgreSQL is reachable but the warehouse is not usable: "
            f"{_message_of(err)}\n"
            "  Load it with: docker exec rda-postgres bash /data/load-star.sh"
        ) from err


def pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        _pool = ConnectionPool(
            settings().dsn(), min_size=1, max_size=8, open=True, timeout=5.0,
            kwargs={"row_factory": dict_row},
        )
    return _pool


# ----------------------------------------------------------------------- errors


class QueryFailed(Exception):
    """Anything that stopped the query. The message is written for the model:
    the repair loop feeds it straight back, so it has to say what to do next."""

    def __init__(self, message: str, sqlstate: str | None = None):
        super().__init__(message)
        self.sqlstate = sqlstate


class TooLarge(QueryFailed):
    """Above the absolute ceiling, so it was never run.

    This one stays repairable on purpose: no person was involved, and the message
    already tells the model to aggregate or rank and ask again.
    """


class Declined(AgentHalted):
    """Heavy enough to ask about, and the person said no.

    Not a QueryFailed: narrowing the query automatically would quietly overturn
    a decision that was deliberately handed to the user.
    """


# --------------------------------------------------------------------- estimate


@dataclass
class Estimate:
    rows: int
    width: int                  # bytes per row, as the planner sees it
    cost: float                 # planner cost units, not milliseconds
    scan: str                   # e.g. "Seq Scan on fact_sale"
    memory_mb: float            # predicted Python memory, not raw bytes
    level: str                  # "free" | "confirm" | "refuse"
    message: str                # empty when free; otherwise written for a person

    @property
    def heavy_cost(self) -> bool:
        return self.cost >= _setting("sql_heavy_cost")


def _level_and_message(rows: int, memory_mb: float, cost: float, scan: str) -> tuple[str, str]:
    """Decide on memory; mention cost but never gate on it.

    Cost used to raise the level too, and that was wrong. The planner's cost is a
    poor predictor of time -- measured here it ranged from 1.6 to 18.1 ms per
    1,000 units, and one query planned at 1,144,401 finished in 2.28 seconds, an
    overstatement of about 500x. Gating on it stopped perfectly ordinary queries:
    "the busiest hour of the day" needs 29.7 MB and was refused outright because
    it planned at 200,905.

    Memory is the resource that actually runs out, and the 15 second statement
    timeout already deals with a query that genuinely will not finish. So the
    level follows memory alone, and an expensive-looking plan only adds a
    sentence to the message.
    """
    refuse_mb = _setting("sql_refuse_mb")
    confirm_mb = _setting("sql_confirm_mb")
    warn_cost = _setting("sql_warn_cost")
    heavy_cost = _setting("sql_heavy_cost")

    if memory_mb > refuse_mb:
        return "refuse", (
            f"This query returns about {rows:,} rows, roughly {memory_mb:,.0f} MB, "
            f"which is over the {refuse_mb:,} MB ceiling. Aggregate it with GROUP BY, "
            f"or rank it with ORDER BY and LIMIT, and ask again."
        )

    if memory_mb > confirm_mb:
        note = ""
        if cost >= heavy_cost:
            note = " It may also exceed the 15 second limit and be cancelled."
        elif cost >= warn_cost:
            note = " It may also take several seconds."
        hint = " A grouped query is usually the better question here." if rows > 100_000 else ""
        return "confirm", (
            f"This analysis is heavy: about {rows:,} rows, roughly {memory_mb:,.0f} MB. "
            f"Plan: {scan}.{note}{hint}"
        )

    return "free", ""


def explain(sql: str) -> Estimate:
    """Plan the query without running it. Costs a few milliseconds.

    The SQL is explained exactly as written. Wrapping it in a LIMIT first would
    make the planner report the limit back instead of the real size, which is
    the number worth knowing.
    """
    try:
        with pool().connection() as conn:
            conn.read_only = True
            with conn.cursor() as cur:
                cur.execute("EXPLAIN (FORMAT JSON) " + sql)
                row = cur.fetchone() or {}
                # dict_row is in force, so the single column arrives by name.
                plan = list(row.values())[0][0]["Plan"]
    except PoolTimeout as err:
        raise DatabaseUnavailable(
            "Lost the connection to PostgreSQL. Check that rda-postgres is running."
        ) from err
    except psycopg.OperationalError as err:
        raise DatabaseUnavailable(
            f"Lost the connection to PostgreSQL: {str(err).splitlines()[0]}"
        ) from err
    except psycopg.Error as err:
        raise QueryFailed(_message_of(err), getattr(err, "sqlstate", None)) from err
    except (KeyError, IndexError, TypeError) as err:
        raise QueryFailed(f"Could not read the query plan: {err}") from err

    rows = int(plan.get("Plan Rows", 0))
    width = int(plan.get("Plan Width", 0))
    cost = float(plan.get("Total Cost", 0.0))
    scan = plan.get("Node Type", "unknown")
    if plan.get("Relation Name"):
        scan = f"{scan} on {plan['Relation Name']}"

    memory_mb = rows * width * _setting("sql_memory_factor") / 1_048_576
    level, message = _level_and_message(rows, memory_mb, cost, scan)
    return Estimate(rows=rows, width=width, cost=cost, scan=scan,
                    memory_mb=round(memory_mb, 1), level=level, message=message)


# ------------------------------------------------------------------------- run


@dataclass
class QueryResult:
    rows: list[dict[str, Any]]      # every row the query returned
    columns: list[str]
    seconds: float
    estimate: Estimate
    confirmed: bool                 # True when a person said yes to a heavy query
    truncated: bool = False         # kept for callers; nothing is cut any more


ConfirmFn = Callable[[Estimate], bool]


def _message_of(err: psycopg.Error) -> str:
    diag = getattr(err, "diag", None)
    return ((diag and diag.message_primary) or str(err)).strip()


def run_select(sql: str, *, confirm: ConfirmFn | None = None,
               timeout_ms: int | None = None) -> QueryResult:
    """Estimate, ask if needed, then run and return every row.

    `confirm` is how the caller asks a person. The API hands it an SSE round
    trip, the CLI prompts the terminal, and the eval runner passes a function
    that always says no -- a run with nobody watching should not spend a
    gigabyte, and for a dashboard a million raw rows is the wrong answer anyway.
    Passing None is the same as saying no.
    """
    estimate = explain(sql)

    if estimate.level == "refuse":
        raise TooLarge(estimate.message)

    confirmed = False
    if estimate.level == "confirm":
        confirmed = bool(confirm and confirm(estimate))
        if not confirmed:
            raise Declined(
                estimate.message + " It was not run. Narrow it down and ask again."
            )

    timeout_ms = timeout_ms or _setting("sql_timeout_ms")
    start = time.perf_counter()
    try:
        with pool().connection() as conn:
            conn.read_only = True
            with conn.cursor() as cur:
                cur.execute(f"SET LOCAL statement_timeout = {int(timeout_ms)}")
                cur.execute(sql)
                rows = cur.fetchall()
                columns = [d.name for d in (cur.description or [])]
    except PoolTimeout as err:
        raise DatabaseUnavailable(
            "Lost the connection to PostgreSQL. Check that rda-postgres is running."
        ) from err
    except psycopg.OperationalError as err:
        raise DatabaseUnavailable(
            f"Lost the connection to PostgreSQL: {str(err).splitlines()[0]}"
        ) from err
    except psycopg.Error as err:
        raise QueryFailed(_message_of(err), getattr(err, "sqlstate", None)) from err

    return QueryResult(
        rows=[dict(r) for r in rows],
        columns=columns,
        seconds=round(time.perf_counter() - start, 3),
        estimate=estimate,
        confirmed=confirmed,
    )


def always_decline(_estimate: Estimate) -> bool:
    """The confirm function for anything running unattended."""
    return False


def always_accept(_estimate: Estimate) -> bool:
    """Only for interactive use where the person has already agreed."""
    return True
