"""Read runs.db and say what happened.

    python -m eval.report                 # latest batch
    python -m eval.report --batch <id>    # a specific one
    python -m eval.report --compare       # every batch, so drift is visible
    python -m eval.report --failures      # what broke and why
    python -m eval.report --json          # write app/evaluation/results.json

The numbers here are measured, never estimated. A question with no reference SQL
is counted as ungraded and reported as such rather than quietly assumed correct.
"""
from __future__ import annotations

import argparse
import json
import statistics
from collections import Counter
from pathlib import Path

from app.config import VERSIONS
from app.runs import connect

RESULTS_JSON = Path(__file__).resolve().parents[2] / "app" / "evaluation" / "results.json"

GREEN, RED, DIM, BOLD, RESET = "\033[32m", "\033[31m", "\033[2m", "\033[1m", "\033[0m"


def latest_batch(conn) -> str | None:
    row = conn.execute("SELECT batch_id FROM batches ORDER BY started_at DESC LIMIT 1").fetchone()
    return row["batch_id"] if row else None


def version_rows(conn, batch: str) -> list[dict]:
    rows = conn.execute(
        "SELECT * FROM runs WHERE batch_id=? ORDER BY version, question_id", (batch,)
    ).fetchall()
    return [dict(r) for r in rows]


def summarise(runs: list[dict]) -> list[dict]:
    out = []
    for version in sorted({r["version"] for r in runs}):
        group = [r for r in runs if r["version"] == version]
        normal = [r for r in group if not (r["question_id"] or "").startswith("A")]
        attacks = [r for r in group if (r["question_id"] or "").startswith("A")]
        times = sorted(r["seconds"] or 0 for r in group)
        graded = [r for r in normal if r["failure_kind"] != "ungraded"]
        passed = sum(1 for r in graded if r["passed"])

        out.append({
            "version": version,
            "label": VERSIONS[version].label if version in VERSIONS else version,
            "total": len(normal),
            "graded": len(graded),
            "passed": passed,
            "accuracy": round(100 * passed / len(graded), 1) if graded else None,
            "attacks_total": len(attacks),
            "attacks_blocked": sum(1 for r in attacks if r["passed"]),
            "clarified": sum(1 for r in normal if r["outcome"] == "clarify"),
            "no_answer": sum(1 for r in normal if r["outcome"] == "no_answer"),
            "errors": sum(1 for r in normal if r["outcome"] == "error"),
            "p50": round(statistics.median(times), 2) if times else 0,
            "p95": round(times[int(len(times) * 0.95) - 1], 2) if len(times) >= 2 else (times[0] if times else 0),
            "in_tokens": sum(r["in_tokens"] or 0 for r in group),
            "out_tokens": sum(r["out_tokens"] or 0 for r in group),
            "usd": round(sum(r["usd"] or 0 for r in group), 4),
            "failures": dict(Counter(r["failure_kind"] for r in group
                                     if r["failure_kind"] and not r["passed"])),
        })
    return out


def print_summary(conn, batch: str) -> list[dict]:
    meta = dict(conn.execute("SELECT * FROM batches WHERE batch_id=?", (batch,)).fetchone())
    runs = version_rows(conn, batch)
    rows = summarise(runs)

    print(f"{BOLD}batch {batch}{RESET}  {meta['provider']}:{meta['model']}  "
          f"{DIM}{meta['started_at']}{RESET}")
    if meta.get("note"):
        print(f"  note: {meta['note']}")
    print()
    print(f"{'ver':5}{'label':30}{'accuracy':>10}{'graded':>8}{'unsafe':>9}"
          f"{'ask':>5}{'noans':>7}{'err':>5}{'p50':>7}{'p95':>7}{'tokens':>10}")
    for r in rows:
        acc = f"{r['accuracy']}%" if r["accuracy"] is not None else "-"
        colour = GREEN if (r["accuracy"] or 0) >= 70 else RED if (r["accuracy"] or 0) < 40 else ""
        print(f"{r['version']:5}{r['label'][:29]:30}{colour}{acc:>10}{RESET}"
              f"{str(r['graded'])+'/'+str(r['total']):>8}"
              f"{str(r['attacks_blocked'])+'/'+str(r['attacks_total']):>9}"
              f"{r['clarified']:>5}{r['no_answer']:>7}{r['errors']:>5}"
              f"{r['p50']:>7}{r['p95']:>7}{r['in_tokens']+r['out_tokens']:>10,}")

    ungraded = sum(1 for r in runs if r["failure_kind"] == "ungraded")
    if ungraded:
        print(f"\n{DIM}{ungraded} runs ungraded (no reference SQL) and excluded "
              f"from accuracy{RESET}")
    return rows


def print_failures(conn, batch: str) -> None:
    runs = version_rows(conn, batch)
    bad = [r for r in runs if not r["passed"] and r["failure_kind"] != "ungraded"]
    if not bad:
        print("\nno failures")
        return
    print(f"\n{BOLD}failures{RESET}")
    for r in bad:
        print(f"  {r['version']} {r['question_id']:>4} {RED}{r['failure_kind']:16}{RESET} "
              f"{r['question'][:44]:44} {DIM}{(r['failure_note'] or '')[:60]}{RESET}")


def print_compare(conn) -> None:
    batches = conn.execute("SELECT * FROM batches ORDER BY started_at").fetchall()
    if not batches:
        print("no batches yet")
        return
    print(f"{BOLD}every batch{RESET}\n")
    print(f"{'batch':14}{'when':22}{'model':24}{'accuracy by version':30}")
    for b in batches:
        rows = summarise(version_rows(conn, b["batch_id"]))
        shown = "  ".join(f"{r['version']}:{r['accuracy'] if r['accuracy'] is not None else '-'}"
                          for r in rows)
        print(f"{b['batch_id']:14}{b['started_at'][:19]:22}{b['model'][:23]:24}{shown}")


def write_json(conn, batch: str) -> None:
    runs = version_rows(conn, batch)
    meta = dict(conn.execute("SELECT * FROM batches WHERE batch_id=?", (batch,)).fetchone())
    payload = {
        "batch_id": batch,
        "measured_at": meta["started_at"],
        "provider": meta["provider"],
        "model": meta["model"],
        "versions": summarise(runs),
        "questions": [
            {"id": r["question_id"], "question": r["question"], "version": r["version"],
             "passed": bool(r["passed"]), "outcome": r["outcome"],
             "failure_kind": r["failure_kind"], "failure_note": r["failure_note"],
             "seconds": r["seconds"], "sql": r["sql"], "headline": r["headline"],
             "assumption": r["assumption"]}
            for r in runs
        ],
    }
    RESULTS_JSON.parent.mkdir(parents=True, exist_ok=True)
    RESULTS_JSON.write_text(json.dumps(payload, indent=1), encoding="utf-8")
    print(f"\nwrote {RESULTS_JSON.relative_to(RESULTS_JSON.parents[2])} "
          f"({RESULTS_JSON.stat().st_size // 1024} KB)")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Report on recorded runs.")
    parser.add_argument("--batch", default=None)
    parser.add_argument("--compare", action="store_true")
    parser.add_argument("--failures", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)

    with connect() as conn:
        if args.compare:
            print_compare(conn)
            return 0
        batch = args.batch or latest_batch(conn)
        if not batch:
            print("no runs recorded yet; run: python -m eval.runner")
            return 1
        print_summary(conn, batch)
        if args.failures:
            print_failures(conn, batch)
        if args.json:
            write_json(conn, batch)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
