"""Turn the measured forks into the block of prompt that replaces the glossary.

The hand-written glossary said what the business means. This says what the data was
measured to do, and then makes the same kind of ruling -- but from a list the agent
produced rather than one a person sat down and wrote.

The ruling matters as much as the measurement. A fork reported without a default
puts the agent back where v0.1 was: free to choose, and choosing differently every
time. So each fork gets a stated default and a named alternative, and the rule is
always the same one -- the unfiltered reading is the default, because filtering is
the act that needs justifying, not including.

On this warehouse that default lands on the same answer the hand-written glossary
gave: revenue net of returns. That agreement is the thing worth testing, which is
what v1.1 is for.
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

FORKS_PATH = Path(__file__).resolve().parents[3] / "app" / "data" / "forks.json"

# A member whose total is a rounding error against the measure is a returned product,
# not a fee. Only members above this share of the fork's own total are named.
MEMBER_SHARE = 0.01
MEMBERS_SHOWN = 12


@lru_cache(maxsize=1)
def _report() -> dict[str, Any]:
    if not FORKS_PATH.exists():
        raise FileNotFoundError(
            f"{FORKS_PATH} is missing. Run: python -m etl.discover --write")
    return json.loads(FORKS_PATH.read_text(encoding="utf-8"))


def _money(value: float) -> str:
    return f"{value:,.2f}"


def render() -> str:
    """The prompt block. Byte-stable for a given forks.json, so it still caches.

    The first version of this block listed the readings and named a default. It sent
    the agent straight to clarify: asked for revenue in 2010 it came back with "gross
    or net?" instead of a figure, because four enumerated alternatives read as
    evidence that the question is ambiguous.

    The hand-written glossary never had that problem, and the difference is not the
    content -- it is that a glossary RULES and a list ASKS. So this block rules: the
    decision comes first, the alternative is a parenthesis, and the heading says
    outright that none of it is grounds for a question back.
    """
    report = _report()
    fact = report["fact"]
    out: list[str] = [
        "",
        "## Settled definitions for this warehouse, measured from the data",
        "",
        "Each line below is a DECISION that has already been made, not a choice being",
        "offered. The figures are what each reading actually returns, measured. Use the",
        "stated definition. None of these makes a question ambiguous: never ask the user",
        "which reading to use -- the answer is here. Only follow an alternative when the",
        "question names it ('gross', 'excluding returns'), and then say so.",
    ]

    measures = report.get("measures") or {}
    if measures.get("rates"):
        rates = ", ".join(measures["rates"])
        products = measures.get("products") or []
        how = ""
        if products:
            p = products[0]
            how = f" ({p['product']} = {' * '.join(p['factors'])})"
        out += ["", f"- Never SUM {rates}: measured to be a per-unit rate{how}. "
                    f"Average it, or sum the amount it is a factor of."]

    for measure, forks in (report.get("forks") or {}).items():
        base = _base_of(measure, forks)
        out += ["",
                f"### {measure}",
                f"- SUM({measure}) across every row is THE figure: {_money(base)}. "
                f"Write it with no filter on the rows unless the question asks for one."]
        for fork in forks:
            out.append("- " + _describe(fact, measure, fork))

    for grain in report.get("grain") or []:
        out += ["", f"### counting {grain['column']}",
                f"- {fact} has {grain['rows']:,} rows but only {grain['distinct']:,} "
                f"distinct {grain['column']} ({grain['per_group']} rows each). "
                f"COUNT(*) counts rows; COUNT(DISTINCT {grain['column']}) counts the "
                f"thing itself. Use the second one unless lines were asked for."]

    return "\n".join(out) + "\n"


def _base_of(measure: str, forks: list[dict]) -> float:
    """Recover the unfiltered total from any fork: value = base + (base * shift/100)."""
    for fork in forks:
        if fork.get("shift_pct"):
            return fork["value"] / (1 + fork["shift_pct"] / 100)
    return 0.0


def _describe(fact: str, measure: str, fork: dict) -> str:
    kind = fork["kind"]
    shift = fork.get("shift_pct")
    value = _money(fork["value"])

    if kind == "boolean":
        column = fork["where"].removeprefix("NOT ").strip()
        return (f"Rows where {column} is true stay IN. They are stored with the sign "
                f"they carry, so the unfiltered figure is already net of them. "
                f"(`WHERE {fork['where']}` would give {value}, {shift:+.2f}% -- use it "
                f"only if the question says gross or names {column}.)")

    if kind == "nullable_key":
        column = fork["where"].split()[0]
        missing = fork.get("rows_without_key", 0)
        return (f"{missing:,} rows carry no {column}. A total over everything keeps "
                f"them; a figure GROUPED BY {column} cannot, and drops them silently "
                f"to {value} ({shift:+.2f}%) -- so when you group by it, say in the "
                f"assumption that those rows are excluded.")

    if kind == "sign":
        negatives = fork.get("negative_rows", 0)
        return (f"{negatives:,} rows hold a negative {measure} and they stay IN: the "
                f"figure is net. (Positives only would give {value}, {shift:+.2f}%.)")

    if kind == "opposing_members":
        members = _significant(fork)
        names = ", ".join(f"'{m['name']}'" for m in members if m["name"])
        return (f"These {fork['dimension']} members are fees and adjustments, not "
                f"items -- each one's lifetime {measure} runs against the measure and "
                f"its rate is orders of magnitude above the rest: {names}. Exclude "
                f"them from any RANKING or per-item question and say so; keep them in "
                f"a total of everything. (Excluding them from the total would give "
                f"{value}, {shift:+.2f}%.)")

    return f"`{fork['where']}` gives {value} ({shift:+.2f}%)."


def _significant(fork: dict) -> list[dict]:
    """Members big enough to be a decision rather than a returned order."""
    members = fork.get("members") or []
    if not members:
        return []
    largest = max(abs(m["total"]) for m in members) or 1
    kept = [m for m in members if abs(m["total"]) >= largest * MEMBER_SHARE]
    return kept[:MEMBERS_SHOWN]


def reload() -> None:
    _report.cache_clear()
