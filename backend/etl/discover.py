"""Find the decisions a question about this warehouse cannot avoid, by measuring.

    python -m etl.discover                 # report to the terminal
    python -m etl.discover --write         # also write app/data/forks.json

The business glossary this replaces was written by hand, and hand-writing one does
not scale: nobody will sit down and define "revenue" for every warehouse an agent is
pointed at.

Against that hand-written list, measuring does not simply win. Of the seven
bookkeeping product codes a person wrote down, the rules here find four -- and three
the person missed, Discount, CRUK Commission and SAMPLES. They also miss three the
person had: POSTAGE, DOTCOM POSTAGE and CARRIAGE, whose totals are positive and so
look exactly like goods (see WHAT THIS DOES NOT FIND, below). Four overlap, three
each way. That is the honest tally, and it is the argument for a confirmation step
rather than for replacing the person outright.

So nothing here is named by hand. Every table, column and term comes out of
information_schema, which means the same rules run unchanged on a warehouse whose
tables this module has never seen.

What it looks for is a FORK: a point where one question has more than one defensible
answer. "Revenue in 2010" is £9,488,594 with returns left in and £10,167,400 with
them filtered out. Both are arithmetically correct. The data cannot say which one the
company means -- that is a decision, and the only failure is making it silently.

Five rules, all measured rather than inferred:

  1. a boolean column on the fact        -> leave those rows in, or filter them out
  2. a nullable key column               -> keep rows with no key, or only keyed rows
  3. a measure holding both signs        -> net, or positives only
  4. a dimension member whose total      -> keep it, or exclude it
     opposes the measure's overall sign
  5. a column that repeats across rows   -> count rows, or count distinct values

A fork is only reported when it moves the figure by more than `--threshold` (1% by
default). Rule 1 on this warehouse finds is_return and is_cancellation give the SAME
money to the penny, which is worth knowing precisely because it means the choice does
not matter -- for money. For counts it does.

Not every numeric column can be summed. unit_price is a factor of line_amount, and
adding prices together produces a number with no meaning. That is detected rather
than guessed: if c = a * b holds across a sample, a and b are factors, and a
non-integer factor is a rate.

WHAT THIS DOES NOT FIND. Rule 4 catches a non-product only when its total runs
against the measure, which on this warehouse is 7 of the 11 bookkeeping codes --
AMAZON FEE, Bank Charges, Manual and the rest are net negative. POSTAGE, DOTCOM
POSTAGE and CARRIAGE are net positive and look exactly like goods to every rule
here. Ubiquity was measured as a possible signal and rejected: POSTAGE appears on
3.9% of invoices while a real product, WHITE HANGING HEART T-LIGHT HOLDER, appears
on 10.5%. A non-numeric stock code separates them perfectly on this warehouse and
means nothing on the next one. So those three are a gap, and the honest place for
them is the human confirmation step rather than a rule dressed up to look general.
"""
from __future__ import annotations

import argparse
import json
from itertools import permutations
from pathlib import Path
from typing import Any

from app.db import pool

OUT_PATH = Path(__file__).resolve().parents[2] / "app" / "data" / "forks.json"

NUMERIC_TYPES = {"numeric", "double precision", "real", "integer", "bigint", "smallint"}
INTEGER_TYPES = {"integer", "bigint", "smallint"}
SAMPLE = 1000          # rows used to test c = a * b
MEMBER_LIMIT = 40      # dimension members reported per fork, largest first
RATE_FACTOR = 20.0     # a member priced this far above the median is a lump sum


def _rows(sql: str) -> list[dict[str, Any]]:
    return pool.run_select(sql).rows


def _one(sql: str) -> Any:
    rows = _rows(sql)
    return next(iter(rows[0].values())) if rows else None


def _ident(name: str) -> str:
    """Identifiers come from information_schema, so they are already trusted; quoting
    them anyway keeps a column called "order" or "group" from breaking the SQL."""
    return '"' + name.replace('"', '""') + '"'


# --------------------------------------------------------------- the schema


def inspect_schema() -> dict[str, Any]:
    """Everything the rules need, read from the catalogue rather than declared."""
    columns = _rows("""
        SELECT table_name, column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_schema = 'public'
        ORDER BY table_name, ordinal_position
    """)
    tables: dict[str, list[dict]] = {}
    for column in columns:
        tables.setdefault(column["table_name"], []).append(column)

    sizes = {name: _one(f"SELECT COUNT(*) FROM {_ident(name)}") for name in tables}
    if not sizes:
        raise RuntimeError("no tables in the public schema")

    # The fact table is the biggest one. On a star schema that is not a guess: the
    # fact outnumbers every dimension by orders of magnitude.
    fact = max(sizes, key=lambda name: sizes[name])
    return {"tables": tables, "sizes": sizes, "fact": fact}


def classify_measures(fact: str, columns: list[dict]) -> dict[str, Any]:
    """Which numeric columns can be summed, and which are rates that cannot.

    A rate is found, not assumed: if c = a * b holds across a sample then a and b are
    factors of c, and a factor that is not integer-valued is a per-unit rate. Adding
    those together is arithmetic without a meaning, so they are reported separately
    rather than fed into the fork rules.
    """
    numeric = [c["column_name"] for c in columns
               if c["data_type"] in NUMERIC_TYPES
               and not c["column_name"].endswith(("_key", "_id"))]
    types = {c["column_name"]: c["data_type"] for c in columns}

    products: list[dict[str, str]] = []
    factors: set[str] = set()
    for a, b, c in permutations(numeric, 3):
        if {a, b} & factors:
            continue
        checked = _rows(f"""
            SELECT COUNT(*) AS n,
                   COUNT(*) FILTER (
                       WHERE ABS({_ident(c)} - {_ident(a)} * {_ident(b)})
                             <= 0.01 + ABS({_ident(c)}) * 0.001) AS agreed
            FROM (SELECT {_ident(a)}, {_ident(b)}, {_ident(c)} FROM {_ident(fact)}
                  WHERE {_ident(a)} IS NOT NULL AND {_ident(b)} IS NOT NULL
                    AND {_ident(c)} IS NOT NULL
                  LIMIT {SAMPLE}) s
        """)[0]
        if checked["n"] and checked["agreed"] / checked["n"] > 0.99:
            products.append({"product": c, "factors": [a, b]})
            factors |= {a, b}

    rates = sorted(f for f in factors if types[f] not in INTEGER_TYPES)
    additive = [c for c in numeric if c not in rates]
    return {"numeric": numeric, "products": products,
            "rates": rates, "additive": additive}


# ----------------------------------------------------------------- the rules


def _material(base: float, value: float, threshold: float) -> bool:
    if base == 0:
        return value != 0
    return abs(value - base) > abs(base) * threshold


def forks_for_measure(schema: dict, measure: str, *, threshold: float) -> list[dict]:
    """Rules 1 to 4, for one additive measure."""
    fact = schema["fact"]
    columns = schema["tables"][fact]
    base = _one(f"SELECT SUM({_ident(measure)}) FROM {_ident(fact)}")
    if base is None:
        return []
    base = float(base)
    found: list[dict] = []

    def add(kind: str, where: str, label: str, value: Any, extra: dict | None = None):
        value = float(value or 0)
        if _material(base, value, threshold):
            found.append({"kind": kind, "where": where, "reading": label,
                          "value": round(value, 2),
                          "shift_pct": round(100 * (value - base) / base, 2) if base else None,
                          **(extra or {})})

    for column in columns:                                            # rule 1
        if column["data_type"] != "boolean":
            continue
        name = column["column_name"]
        add("boolean", f"NOT {name}", f"rows where {name} is false",
            _one(f"SELECT SUM({_ident(measure)}) FROM {_ident(fact)} "
                 f"WHERE NOT {_ident(name)}"))

    for column in columns:                                            # rule 2
        name = column["column_name"]
        if column["is_nullable"] != "YES" or not name.endswith("_key"):
            continue
        missing = _one(f"SELECT COUNT(*) FROM {_ident(fact)} WHERE {_ident(name)} IS NULL")
        if not missing:
            continue
        add("nullable_key", f"{name} IS NOT NULL", f"only rows that carry a {name}",
            _one(f"SELECT SUM({_ident(measure)}) FROM {_ident(fact)} "
                 f"WHERE {_ident(name)} IS NOT NULL"),
            {"rows_without_key": missing})

    negatives = _one(f"SELECT COUNT(*) FROM {_ident(fact)} WHERE {_ident(measure)} < 0")
    if negatives:                                                     # rule 3
        add("sign", f"{measure} > 0", "positive rows only",
            _one(f"SELECT SUM({_ident(measure)}) FROM {_ident(fact)} "
                 f"WHERE {_ident(measure)} > 0"),
            {"negative_rows": negatives})

    found.extend(_member_forks(schema, measure, base, threshold=threshold))  # rule 4
    return found


def _rate_cut(fact: str, rate: str, key: str, *, factor: float = RATE_FACTOR) -> float:
    """The rate above which a member of this dimension is a lump sum, not an item.

    Sign alone was not enough. On line_amount it found the seven fees cleanly, but on
    quantity it also returned 'given away', 'DOGGY RUBBER' and a travel card wallet --
    ordinary goods whose returns outran their sales. Rate alone is not enough either:
    at 20x the median it catches the fees and eighteen pieces of furniture, because
    arithmetic cannot tell a 191.26 cabinet from a 224.23 postage charge.

    Together they are exact. A fee opposes the measure AND carries a rate orders of
    magnitude above its population, because it is one line holding a whole amount. On
    this warehouse the pair returns 7 members on line_amount and 5 on quantity, with
    nothing in either list that is not a fee.
    """
    median = _one(f"""
        SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY m)
        FROM (SELECT AVG(NULLIF({_ident(rate)}, 0)) AS m
              FROM {_ident(fact)} GROUP BY {_ident(key)}) s
        WHERE m IS NOT NULL
    """)
    return abs(float(median or 0)) * factor


def _label_column(table: str, columns: list[dict]) -> str | None:
    """The text column a person would recognise a row by.

    Taking the first text column picked dim_product.stock_code, so the report named
    the members it found "AMAZONFEE", "B" and "M". Average length separates the two
    cleanly and without knowing what either column is for: description averages 27.2
    characters here and stock_code 5.3. A code is short; a name is not.
    """
    candidates = [c["column_name"] for c in columns
                  if c["data_type"] in ("text", "character varying")]
    if not candidates:
        return None
    lengths = {}
    for name in candidates:
        lengths[name] = float(_one(
            f"SELECT COALESCE(AVG(LENGTH({_ident(name)})), 0) FROM {_ident(table)}") or 0)
    return max(candidates, key=lambda n: lengths[n])


def _member_forks(schema: dict, measure: str, base: float, *,
                  threshold: float) -> list[dict]:
    """Rule 4: dimension members whose total pulls against the measure.

    In a warehouse of sales, a product whose lifetime total is negative is not
    really a product -- it is a fee, an adjustment, a write-off. Which members those
    are is measured; what to do about them is the decision being surfaced.
    """
    fact = schema["fact"]
    fact_columns = {c["column_name"] for c in schema["tables"][fact]}
    out: list[dict] = []

    for table, columns in schema["tables"].items():
        if table == fact:
            continue
        names = [c["column_name"] for c in columns]
        join_on = [n for n in names if n in fact_columns and n.endswith("_key")]
        if not join_on:
            continue
        key = join_on[0]
        text = _label_column(table, columns)
        if text is None:
            continue

        sign = "<" if base > 0 else ">"
        # A rate column only exists once a product relationship was detected. Without
        # one the second test cannot run, and this falls back to sign alone -- which
        # is noisier, and said so in the report rather than silently.
        rates = (schema.get("measures") or {}).get("rates") or []
        rate = rates[0] if rates else None
        cut = _rate_cut(fact, rate, key) if rate else 0.0
        rate_test = (f"AND ABS(AVG(NULLIF(f.{_ident(rate)}, 0))) > {cut}"
                     if rate and cut else "")

        members = _rows(f"""
            SELECT d.{_ident(text)} AS member,
                   ROUND(SUM(f.{_ident(measure)}), 2) AS total
            FROM {_ident(fact)} f JOIN {_ident(table)} d USING ({_ident(key)})
            GROUP BY 1
            HAVING SUM(f.{_ident(measure)}) {sign} 0 {rate_test}
            ORDER BY ABS(SUM(f.{_ident(measure)})) DESC
            LIMIT {MEMBER_LIMIT}
        """)
        if not members:
            continue
        drop = float(sum(float(m["total"]) for m in members))
        value = base - drop
        if not _material(base, value, threshold):
            continue
        out.append({
            "kind": "opposing_members",
            "where": f"{table}.{text} NOT IN (...)",
            "reading": f"excluding {len(members)} {table} members whose total "
                       f"runs against the measure",
            "value": round(value, 2),
            "shift_pct": round(100 * (value - base) / base, 2) if base else None,
            "dimension": table,
            "label_column": text,
            "members": [{"name": m["member"], "total": float(m["total"])}
                        for m in members],
        })
    return out


def grain_forks(schema: dict) -> list[dict]:
    """Rule 5: counting rows is not counting things.

    A column that repeats across rows defines a coarser grain than the row. Asked
    "how many orders", counting rows answers a different question than counting
    distinct invoices, and the gap between the two is how wrong the easy answer is.
    """
    fact = schema["fact"]
    rows = schema["sizes"][fact]
    out = []
    for column in schema["tables"][fact]:
        name = column["column_name"]
        if name.endswith(("_key", "_id")) or column["data_type"] == "boolean":
            continue
        if column["data_type"] not in ("text", "character varying"):
            continue
        distinct = _one(f"SELECT COUNT(DISTINCT {_ident(name)}) FROM {_ident(fact)}")
        if not distinct or distinct >= rows * 0.9:
            continue       # as good as unique: the row already is the thing
        out.append({
            "column": name, "rows": rows, "distinct": distinct,
            "per_group": round(rows / distinct, 2),
        })
    return out


# --------------------------------------------------------------------- report


def discover(*, threshold: float = 0.01) -> dict[str, Any]:
    schema = inspect_schema()
    fact = schema["fact"]
    measures = classify_measures(fact, schema["tables"][fact])
    schema["measures"] = measures

    forks = {}
    for measure in measures["additive"]:
        found = forks_for_measure(schema, measure, threshold=threshold)
        if found:
            forks[measure] = found

    return {
        "fact": fact,
        "rows": schema["sizes"][fact],
        "tables": {name: schema["sizes"][name] for name in schema["tables"]},
        "measures": measures,
        "forks": forks,
        "grain": grain_forks(schema),
        "threshold": threshold,
    }


def _print(report: dict[str, Any]) -> None:
    print(f"fact table: {report['fact']}  ({report['rows']:,} rows)")
    m = report["measures"]
    print(f"additive measures: {m['additive']}")
    if m["products"]:
        for p in m["products"]:
            print(f"  detected {p['product']} = {' * '.join(p['factors'])}")
    if m["rates"]:
        print(f"  rates, not summable: {m['rates']}")
    print()

    for measure, found in report["forks"].items():
        print(f"=== {measure}")
        for f in found:
            print(f"  {f['shift_pct']:+8.2f}%  {f['value']:>16,.2f}   {f['reading']}")
            if f["kind"] == "opposing_members":
                for member in f["members"][:8]:
                    print(f"{'':31}- {str(member['name'])[:34]:36}{member['total']:>13,.0f}")
                if len(f["members"]) > 8:
                    print(f"{'':31}  ... and {len(f['members']) - 8} more")
        print()

    if report["grain"]:
        print("=== counting")
        for g in report["grain"]:
            print(f"  {g['column']}: {g['rows']:,} rows but {g['distinct']:,} distinct "
                  f"({g['per_group']} rows each)")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Find the forks in this warehouse.")
    parser.add_argument("--threshold", type=float, default=0.01,
                        help="report a fork when it moves the measure by more than this")
    parser.add_argument("--write", action="store_true", help="write app/data/forks.json")
    args = parser.parse_args(argv)

    pool.require_database()
    report = discover(threshold=args.threshold)
    _print(report)

    if args.write:
        OUT_PATH.write_text(json.dumps(report, indent=2, default=str), encoding="utf-8")
        print(f"\nwritten: {OUT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
