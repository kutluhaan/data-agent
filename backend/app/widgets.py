"""Shape of the result -> widget spec, and the slice of it the model gets to read.

The agent returns a spec, never markup, so it cannot break the interface. Picking
the widget stays in code rather than going to the model: it is free, it is the
same every run, and a bad spec from a confused model would be a rendering bug
nobody could reproduce.

There is no table widget. Results with more columns than a chart can carry keep
one measure on the chart and put the rest in the label, which is a worse chart
than a table but a much better answer than a wall of rows nobody reads.
"""
from __future__ import annotations

from decimal import Decimal
from typing import Any

TIME_COLUMNS = {"month", "moy", "d_moy", "year", "quarter", "qoy", "week", "week_of_year",
                "day", "date", "day_of_month", "month_name", "day_name", "period", "ym"}


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float, Decimal)) and not isinstance(value, bool)


def _numeric_columns(rows: list[dict[str, Any]], columns: list[str]) -> list[str]:
    """Columns whose first non-null value is a number."""
    out = []
    for column in columns:
        value = next((r.get(column) for r in rows if r.get(column) is not None), None)
        if _is_number(value):
            out.append(column)
    return out


def measure_column(rows: list[dict[str, Any]], columns: list[str]) -> str | None:
    """The column the result is really about.

    The last numeric column, because SQL is written left to right and the thing
    being measured lands at the end: (customer_id, country, n_invoices, spend)
    is a question about spend.
    """
    numeric = _numeric_columns(rows, columns)
    return numeric[-1] if numeric else None


def pick(rows: list[dict[str, Any]], columns: list[str]) -> dict[str, Any]:
    """Deterministic. The model never chooses the widget."""
    n_rows, n_cols = len(rows), len(columns)

    if n_rows == 0:
        return {"widget": "empty", "reason": "query returned no rows"}

    if n_rows == 1 and n_cols == 1:
        return {"widget": "stat", "value": columns[0],
                "format": _format_of(rows[0][columns[0]])}

    if n_cols == 2:
        label, value = columns
        if label.lower() in TIME_COLUMNS and n_rows >= 5:
            return {"widget": "line", "x": label, "value": value}
        if _is_number(rows[0].get(value)):
            return {"widget": "ranked_bar", "label": label, "value": value, "extra": []}

    if n_cols == 3 and _is_number(rows[0].get(columns[2])):
        series = columns[1]
        distinct = {row.get(series) for row in rows}
        if 2 <= len(distinct) <= 4:
            return {"widget": "grouped_bar", "x": columns[0], "series": series,
                    "value": columns[2]}

    # Four or more columns: chart the measure, carry the rest as label text.
    measure = measure_column(rows, columns)
    if measure:
        label = next((c for c in columns if c != measure), columns[0])
        extra = [c for c in columns if c not in (label, measure)]
        return {"widget": "ranked_bar", "label": label, "value": measure, "extra": extra}

    # Nothing numeric at all -- a list of names or codes.
    return {"widget": "ranked_bar", "label": columns[0], "value": None,
            "extra": columns[1:]}


def _format_of(value: Any) -> str:
    if isinstance(value, (float, Decimal)):
        return "gbp"
    if isinstance(value, int):
        return "count"
    return "text"


def shape_label(rows: list[dict[str, Any]], columns: list[str]) -> str:
    r, c = len(rows), len(columns)
    return f"{r} row{'s' if r != 1 else ''} x {c} column{'s' if c != 1 else ''}"


def top_rows(rows: list[dict[str, Any]], columns: list[str],
             n: int = 10) -> list[dict[str, Any]]:
    """The n rows worth showing the model, largest measure first.

    Sorting matters more than it looks. The model writes the answer sentence from
    whatever rows it is handed, so handing it an arbitrary slice of an unsorted
    result produces a confident "the biggest is X" about a row that merely came
    back first.

    Nothing is aggregated here. The query already did a calculation, and summing
    per-group averages on top of it would be arithmetic nonsense; this only
    orders and cuts.
    """
    if not rows:
        return []
    measure = measure_column(rows, columns)
    if measure is None:
        return rows[:n]
    def order(row: dict[str, Any]) -> tuple[bool, float]:
        value = row.get(measure)
        # Nulls sort last, and the second element is always a float so two null
        # rows never end up comparing None with None.
        return (value is not None, float(value) if _is_number(value) else 0.0)

    return sorted(rows, key=order, reverse=True)[:n]
