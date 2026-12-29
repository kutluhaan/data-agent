"""Derive a star schema from the real UCI Online Retail II transactions.

Nothing is fabricated: every dimension row is distinct values pulled out of the
source file, and the fact table is the source rows with surrogate keys attached.
The raw table is kept alongside so any number can be traced back.
"""
from __future__ import annotations

import warnings
import zipfile
from pathlib import Path

import pandas as pd

warnings.filterwarnings("ignore")

DATA = Path(__file__).resolve().parents[2] / "data"
OUT = DATA / "star"
OUT.mkdir(parents=True, exist_ok=True)


def read_source() -> pd.DataFrame:
    z = zipfile.ZipFile(DATA / "online_retail_ii.zip")
    frames = [
        pd.read_excel(z.open("online_retail_II.xlsx"), sheet_name=sheet, engine="openpyxl")
        for sheet in ("Year 2009-2010", "Year 2010-2011")
    ]
    df = pd.concat(frames, ignore_index=True)
    return df.rename(columns={
        "Invoice": "invoice_no", "StockCode": "stock_code", "Description": "description",
        "Quantity": "quantity", "InvoiceDate": "invoice_ts", "Price": "unit_price",
        "Customer ID": "customer_id", "Country": "country",
    })


def main() -> None:
    df = read_source()
    print(f"source rows: {len(df):,}")

    df["invoice_no"] = df["invoice_no"].astype(str).str.strip()
    df["stock_code"] = df["stock_code"].astype(str).str.strip().str.upper()
    df["country"] = df["country"].astype(str).str.strip()
    df["is_cancellation"] = df["invoice_no"].str.startswith("C")
    df["is_return"] = df["is_cancellation"] | (df["quantity"] < 0)
    df["line_amount"] = (df["quantity"] * df["unit_price"]).round(2)
    df["date_key"] = df["invoice_ts"].dt.strftime("%Y%m%d").astype(int)

    # ---- dim_country -------------------------------------------------------
    country = (pd.DataFrame({"country": sorted(df["country"].unique())})
               .reset_index(names="country_key"))
    country["country_key"] += 1

    # ---- dim_product: one row per stock code, most frequent description -----
    desc = (df.dropna(subset=["description"])
              .groupby(["stock_code", "description"]).size().rename("n").reset_index()
              .sort_values(["stock_code", "n"], ascending=[True, False])
              .drop_duplicates("stock_code")[["stock_code", "description"]])
    agg = df.groupby("stock_code").agg(
        first_sold=("invoice_ts", "min"), last_sold=("invoice_ts", "max"),
        times_sold=("invoice_no", "count"),
        avg_unit_price=("unit_price", lambda s: round(s[s > 0].mean(), 2) if (s > 0).any() else None),
    ).reset_index()
    product = (agg.merge(desc, on="stock_code", how="left")
                  .reset_index(names="product_key"))
    product["product_key"] += 1

    # ---- dim_customer: 23% of lines have no customer, those stay NULL -------
    known = df.dropna(subset=["customer_id"]).copy()
    known["customer_id"] = known["customer_id"].astype(int)
    cust = known.groupby("customer_id").agg(
        first_order=("invoice_ts", "min"), last_order=("invoice_ts", "max"),
        n_invoices=("invoice_no", "nunique"),
        country=("country", lambda s: s.mode().iat[0]),
    ).reset_index().merge(country, on="country", how="left")
    cust = cust.drop(columns=["country"]).reset_index(names="customer_key")
    cust["customer_key"] += 1

    # ---- dim_date ----------------------------------------------------------
    days = pd.DataFrame({"date": pd.date_range(df["invoice_ts"].min().normalize(),
                                               df["invoice_ts"].max().normalize(), freq="D")})
    days["date_key"] = days["date"].dt.strftime("%Y%m%d").astype(int)
    days["year"] = days["date"].dt.year
    days["quarter"] = days["date"].dt.quarter
    days["month"] = days["date"].dt.month
    days["month_name"] = days["date"].dt.strftime("%B")
    days["day_of_month"] = days["date"].dt.day
    days["day_name"] = days["date"].dt.strftime("%A")
    days["week_of_year"] = days["date"].dt.isocalendar().week.astype(int)
    days["is_weekend"] = days["date"].dt.dayofweek >= 5
    date_dim = days[["date_key", "date", "year", "quarter", "month", "month_name",
                     "day_of_month", "day_name", "week_of_year", "is_weekend"]]

    # ---- fact_sale ---------------------------------------------------------
    fact = df.merge(product[["product_key", "stock_code"]], on="stock_code", how="left")
    fact = fact.merge(country, on="country", how="left")
    fact["customer_id_int"] = fact["customer_id"].astype("Int64")
    fact = fact.merge(cust[["customer_key", "customer_id"]], left_on="customer_id_int",
                      right_on="customer_id", how="left", suffixes=("", "_c"))
    fact = fact.reset_index(names="sale_id")
    fact["sale_id"] += 1
    fact = fact[["sale_id", "invoice_no", "date_key", "invoice_ts", "product_key",
                 "customer_key", "country_key", "quantity", "unit_price", "line_amount",
                 "is_return", "is_cancellation"]].copy()
    # NaN forces float64 on merged keys; Int64 keeps them integral and still nullable
    # so the 243k customer-less rows stay NULL instead of becoming "740.0".
    for key in ("product_key", "customer_key", "country_key", "date_key"):
        fact[key] = fact[key].astype("Int64")

    tables = {"dim_country": country, "dim_product": product, "dim_customer": cust,
              "dim_date": date_dim, "fact_sale": fact}
    for name, frame in tables.items():
        path = OUT / f"{name}.csv"
        frame.to_csv(path, index=False)
        print(f"  {name:14} {len(frame):>9,} rows -> {path.name}")

    unmatched = fact["product_key"].isna().sum()
    print(f"\nfact rows without product_key: {unmatched}")
    print(f"fact rows without customer_key: {fact['customer_key'].isna().sum():,} (expected ~243k)")


if __name__ == "__main__":
    main()
