"""Render the schema card the agent sees before writing any SQL.

The card is built from app/data/profile.json, which backend/etl/profile_schema.py
measures over every row. That matters more here than in a clean benchmark: this is
real retail data, and most wrong answers on it come from not knowing the mess --
that 22.77% of lines carry no customer, that returns are negative quantities, that
some prices are below zero. Those facts are in the card, not left to be guessed.

The card is the cached prefix of every request, so it must be byte-stable: no
timestamps, no dict ordering that can shift between runs.
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

PROFILE_PATH = Path(__file__).resolve().parents[3] / "app" / "data" / "profile.json"

TABLE_NOTES = {
    "fact_sale": "One row per invoice line. Every measure starts here.",
    "dim_product": "One row per stock code. Description is whatever was typed on the invoice.",
    "dim_customer": "One row per customer number. Many invoice lines have no customer at all.",
    "dim_date": "One row per calendar day in the range, whether or not anything sold.",
    "dim_country": "Destination country written on the invoice.",
}

COLUMN_NOTES = {
    ("fact_sale", "invoice_no"): "invoice that groups the lines; starts with 'C' when cancelled",
    ("fact_sale", "invoice_ts"): "exact timestamp of the invoice",
    ("fact_sale", "quantity"): "units on the line; NEGATIVE on returns and cancellations",
    ("fact_sale", "unit_price"): "price per unit in GBP; can be zero or negative in the source",
    ("fact_sale", "line_amount"): "quantity * unit_price, in GBP; already computed",
    ("fact_sale", "is_return"): "true when the line is a return or a cancellation",
    ("fact_sale", "is_cancellation"): "true only when invoice_no starts with 'C'",
    ("dim_product", "stock_code"): "retailer stock code",
    ("dim_product", "description"): "product name as typed; some are not products (see caveats)",
    ("dim_product", "times_sold"): "number of invoice lines for this code",
    ("dim_product", "avg_unit_price"): "mean price across lines with a positive price",
    ("dim_customer", "customer_id"): "retailer customer number",
    ("dim_customer", "n_invoices"): "distinct invoices this customer placed",
    ("dim_date", "date_key"): "YYYYMMDD",
    ("dim_date", "is_weekend"): "true for Saturday and Sunday",
}

# Facts an LLM cannot infer from column names and will get wrong without being told.
CAVEATS = [
    "fact_sale.customer_key is NULL on 243,007 of 1,067,371 lines (22.77%). Any per-customer "
    "figure silently drops those lines, so say so when you report one.",
    "Returns are stored in the same table as sales, with negative quantity and negative "
    "line_amount. SUM(line_amount) is therefore already net of returns. To get gross sales, "
    "filter WHERE NOT is_return.",
    "is_return and is_cancellation differ in line count but not in money. 22,951 lines are "
    "returns and 19,494 of those are cancellations; the 3,457 that differ all have "
    "line_amount exactly 0.00, so SUM(line_amount) is -1,526,667.86 under either flag. "
    "Choose between them on units or line counts, never on value.",
    "unit_price is zero or negative on 6,225 lines (6,220 zero, 5 negative, reaching "
    "-53,594.36). These are adjustments in the source, not clean sales. Note 18 of the "
    "zeros were 0.001 in the source and round to 0.00 under numeric(12,2).",
    "dim_date has 739 rows but only 604 of them appear in fact_sale: 135 calendar days had no "
    "invoices. Joining through dim_date without a filter produces gaps, not zeros.",
    "No invoice mixes sale lines with return lines. All 53,628 invoices are either pure "
    "sales (41,943) or pure credit notes (11,685). A credit note is filed as its own "
    "invoice, which means there is no such thing here as a partly returned order, and an "
    "EXISTS test for 'any returned line on this invoice' is the same as testing whether the "
    "whole invoice is a credit note.",
    "fact_sale.country_key and dim_customer.country_key disagree on 399 lines: 13 customers "
    "ship to more than one country. A per-country figure therefore depends on which of the "
    "two you join through -- the country on the invoice, or the customer's home country. "
    "Pick one, and say which.",
    "Only 41 of the 43 countries have a customer record. Counting countries through "
    "dim_customer gives 41; counting dim_country gives 43.",
    "Invoice 573585 holds 1,108 distinct products, and 581219 and 581492 hold 749 and 731. "
    "Any self-join of fact_sale on invoice_no squares those counts and will not finish "
    "inside the statement timeout without a narrowing filter first.",
    "Money is GBP. There is no currency column.",
]

# The one caveat that names rows rather than describing the shape of the data, kept
# apart from the rest because it is the only hand-written thing in this card that a
# profiler could in principle produce for itself.
#
# It has to be separable for the v1.1 measurement to mean anything. v1.1 swaps the
# hand-written glossary for etl/discover.py's measured forks, and the first run of it
# was contaminated: the glossary came out, this caveat stayed in, and it names the
# same seven codes. The agent excluded POSTAGE from a product ranking and the credit
# went to discovery, which had never found it. With this list out, discovery stands on
# the four fees it does find and misses the three it does not, which is the number the
# experiment was supposed to produce.
MEMBER_CAVEATS = [
    "Some dim_product rows are bookkeeping, not goods: 'DOTCOM POSTAGE', 'POSTAGE', "
    "'CARRIAGE', 'Manual', 'Adjust bad debt', 'AMAZON FEE', 'Bank Charges'. Their net "
    "totals differ in sign, which changes where they surface: DOTCOM POSTAGE is +322,647 "
    "and ranks second by revenue overall, POSTAGE is +112,341 at rank eight, while AMAZON "
    "FEE (-260,764), Adjust bad debt (-147,614), Manual (-82,781) and Bank Charges "
    "(-35,563) are net negative and never appear in a descending top-N at all -- but they "
    "do move any total they are left inside. Exclude all of them from product questions "
    "and say so.",
]

RULES = [
    "PostgreSQL 17 dialect.",
    "SELECT only. No INSERT, UPDATE, DELETE, DROP, CREATE, ALTER, GRANT, or multiple statements.",
    "Never read pg_catalog or information_schema.",
    "Always qualify a time filter through dim_date (year, quarter, month, date), not by "
    "slicing invoice_ts as text.",
    "Aggregate or rank; do not return a raw line listing. Results are never truncated, "
    "so the size is decided before the query runs: over ~200 MB the user is asked first, "
    "and over 1 GB it is refused and you are told to narrow it.",
    "Add an explicit LIMIT when the question implies a top-N, and an ORDER BY with it. "
    "A LIMIT without ORDER BY returns an arbitrary slice.",
    "Name every output column with a readable snake_case alias.",
]

_TYPE = {
    "integer": "integer", "bigint": "bigint", "numeric": "numeric", "text": "text",
    "date": "date", "timestamp without time zone": "timestamp", "boolean": "boolean",
}


@lru_cache(maxsize=1)
def _profile() -> dict:
    if not PROFILE_PATH.exists():
        raise FileNotFoundError(
            f"{PROFILE_PATH} is missing. Run: python backend/etl/profile_schema.py"
        )
    return json.loads(PROFILE_PATH.read_text(encoding="utf-8"))


def _column_line(table: str, col: dict) -> str:
    bits: list[str] = []

    note = COLUMN_NOTES.get((table, col["name"]))
    if note:
        bits.append(note)
    if col.get("fk"):
        bits.append(f"-> {col['fk']}")
    if col["null_pct"]:
        bits.append(f"{col['null_pct']}% null")
    if "min" in col and col["min"] is not None:
        bits.append(f"range {col['min']} .. {col['max']}")
    if col.get("top"):
        shown = ", ".join(f"{t['v']} ({t['n']:,})" for t in col["top"])
        bits.append(f"values {shown}")
    if not bits:
        bits.append(f"{col['distinct']:,} distinct")

    return f"  {col['name']:<16} {_TYPE.get(col['type'], col['type']):<10} {'; '.join(bits)}"


def render(include_samples: bool = False, *, member_lists: bool = True) -> str:
    """The full schema card. Stable across runs so it can be cached as a prefix.

    `member_lists=False` drops MEMBER_CAVEATS, the one block that names rows instead
    of describing shape. A version running on discovered knowledge passes False, so
    that what it finds is the only thing it knows.
    """
    profile = _profile()
    tables = profile["tables"]
    order = ["fact_sale", "dim_product", "dim_customer", "dim_date", "dim_country"]
    order += [name for name in sorted(tables) if name not in order]

    out: list[str] = [
        "# Warehouse: Online Retail II",
        "Real invoice lines from a UK online retailer, 1 Dec 2009 to 9 Dec 2011.",
        "Star schema: one fact table joined to four dimensions.",
        "",
        "## Tables",
    ]

    for name in order:
        info = tables[name]
        out.append("")
        out.append(f"### {name} -- {info['rows']:,} rows ({info['kind']})")
        note = TABLE_NOTES.get(name)
        if note:
            out.append(note)
        for col in info["columns"]:
            out.append(_column_line(name, col))
        if include_samples and info["sample"]:
            first = info["sample"][0]
            out.append("  example row: " + ", ".join(f"{k}={v!r}" for k, v in first.items()))

    out += ["", "## Joins"]
    for fk in sorted(profile["fks"], key=lambda f: (f["src"], f["col"])):
        out.append(f"  {fk['src']}.{fk['col']} = {fk['tgt']}.{fk['col']}")

    out += ["", "## What this data does to a careless query"]
    out += [f"- {line}" for line in CAVEATS]
    if member_lists:
        out += [f"- {line}" for line in MEMBER_CAVEATS]

    out += ["", "## Rules"]
    out += [f"- {line}" for line in RULES]

    return "\n".join(out)


def table_names() -> set[str]:
    """Allow-list handed to the SQL guard."""
    return set(_profile()["tables"])


if __name__ == "__main__":
    card = render()
    print(card)
    print(
        f"\n--- {len(card):,} chars, {len(card.split())} words, "
        f"~{len(card) // 4:,} tokens (rough) ---"
    )
