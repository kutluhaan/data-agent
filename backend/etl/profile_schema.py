"""Profile every table in the warehouse into a JSON the Data Explorer renders.

Run after loading. Until the FastAPI backend exists, the frontend reads the
generated file directly, so the page never shows a number that was not measured.
"""
from __future__ import annotations

import json
from decimal import Decimal
from datetime import date, datetime
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from app.config import settings

DSN = settings().dsn()
OUT = Path(__file__).resolve().parents[2] / "app" / "data" / "profile.json"

NUMERIC = {"integer", "bigint", "numeric", "double precision", "smallint"}
TEMPORAL = {"date", "timestamp without time zone"}


def jsonable(value):
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, datetime):          # datetime subclasses date, so test it first
        return value.isoformat(sep=" ")[:19]
    if isinstance(value, date):
        return value.isoformat()
    return value


def main() -> None:
    cn = psycopg.connect(DSN, row_factory=dict_row)
    cn.cursor().execute("SET statement_timeout = 120000")
    c = cn.cursor()

    c.execute("""select table_name, column_name, data_type, ordinal_position
                 from information_schema.columns where table_schema='public'
                 order by table_name, ordinal_position""")
    columns = c.fetchall()

    c.execute("""select tc.table_name src, kcu.column_name col, ccu.table_name tgt
                 from information_schema.table_constraints tc
                 join information_schema.key_column_usage kcu using (constraint_name)
                 join information_schema.constraint_column_usage ccu using (constraint_name)
                 where tc.constraint_type='FOREIGN KEY' and tc.table_schema='public'""")
    fks = [dict(r) for r in c.fetchall()]
    fk_map = {(f["src"], f["col"]): f["tgt"] for f in fks}

    tables = sorted({r["table_name"] for r in columns})
    out = {"tables": {}, "fks": fks}

    for table in tables:
        c.execute(f"select count(*) n from {table}")
        n_rows = c.fetchone()["n"]
        cols = [r for r in columns if r["table_name"] == table]

        profiled = []
        for col in cols:
            name, dtype = col["column_name"], col["data_type"]
            c.execute(f'select count(*) filter (where "{name}" is null) nulls, '
                      f'count(distinct "{name}") distinct_n from {table}')
            stats = c.fetchone()
            entry = {
                "name": name,
                "type": dtype,
                "nulls": stats["nulls"],
                "null_pct": round(100 * stats["nulls"] / n_rows, 2) if n_rows else 0,
                "distinct": stats["distinct_n"],
                "fk": fk_map.get((table, name), ""),
            }
            if dtype in NUMERIC or dtype in TEMPORAL:
                c.execute(f'select min("{name}") lo, max("{name}") hi from {table}')
                mm = c.fetchone()
                entry["min"], entry["max"] = jsonable(mm["lo"]), jsonable(mm["hi"])
            if stats["distinct_n"] and stats["distinct_n"] <= 25 and dtype not in NUMERIC:
                c.execute(f'select "{name}" v, count(*) n from {table} '
                          f'where "{name}" is not null group by 1 order by 2 desc limit 4')
                entry["top"] = [{"v": jsonable(r["v"]), "n": r["n"]} for r in c.fetchall()]
            profiled.append(entry)

        order = "order by 1" if table != "fact_sale" else "order by sale_id"
        c.execute(f"select * from {table} {order} limit 8")
        sample = [{k: jsonable(v) for k, v in r.items()} for r in c.fetchall()]

        out["tables"][table] = {
            "rows": n_rows,
            "kind": "fact" if table.startswith("fact_") else "dimension",
            "columns": profiled,
            "sample": sample,
        }
        print(f"  {table:14} {n_rows:>9,} rows, {len(profiled)} columns profiled")

    OUT.write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(f"\nwrote {OUT} ({OUT.stat().st_size/1024:.0f} KB)")


if __name__ == "__main__":
    main()
