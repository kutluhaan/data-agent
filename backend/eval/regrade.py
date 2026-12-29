"""Re-grade runs that are already recorded, without calling the model again.

    python -m eval.regrade                      # the most recent batch
    python -m eval.regrade --batch f967c4f4     # one batch, prefix is enough
    python -m eval.regrade --all                # every batch on record
    python -m eval.regrade --dry-run            # show the verdicts, write nothing

Grading used to happen inside the run, which meant that improving the grader
required running the agent again -- and running the agent again produces different
SQL, so the old score and the new score were never about the same answers.

This separates the two. The expensive, non-repeatable part is the model: what it
wrote is on record in runs.db and is not asked again. The cheap, repeatable part
is Postgres: the stored SQL is executed once more and compared against the
reference. A grading change can therefore be applied to history.

What this cannot fix: a run recorded before a question had a reference at all is
re-gradable, but a run whose prompt has since changed is not comparable to a new
one. The prompt version lives in the batch record; keep an eye on it.
"""
from __future__ import annotations

import argparse
import sys

from app.db import pool
from app.runs import connect
from eval.grade import grade
from eval.questions import for_grading

GREEN, RED, DIM, YELLOW, RESET = "\033[32m", "\033[31m", "\033[2m", "\033[33m", "\033[0m"


def _batches(conn, which: str | None, every: bool) -> list[dict]:
    if every:
        rows = conn.execute(
            "SELECT * FROM batches ORDER BY started_at").fetchall()
    elif which:
        rows = conn.execute(
            "SELECT * FROM batches WHERE batch_id LIKE ? ORDER BY started_at",
            (which + "%",)).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM batches ORDER BY started_at DESC LIMIT 1").fetchall()
    return [dict(r) for r in rows]


def _agent_rows(run: dict) -> list[dict] | None:
    """Re-run the SQL the agent wrote. None when there is nothing to run."""
    if run["outcome"] != "answered" or not run["sql"]:
        return None
    try:
        return pool.run_select(run["sql"]).rows
    except pool.QueryFailed:
        # The SQL worked when the run was recorded and does not now. That is
        # worth seeing rather than silently scoring as a wrong answer.
        return []


def regrade_batch(conn, batch: dict, *, dry_run: bool, quiet: bool) -> dict:
    runs = [dict(r) for r in conn.execute(
        "SELECT * FROM runs WHERE batch_id=? ORDER BY started_at", (batch["batch_id"],))]

    tally = {"total": 0, "passed": 0, "changed": 0, "skipped": 0}
    by_version: dict[str, list[int]] = {}

    for run in runs:
        qid = run["question_id"]
        try:
            question = for_grading(qid) if qid else None
        except KeyError:
            question = None
        if question is None:
            tally["skipped"] += 1
            if not quiet:
                print(f"  {DIM}SKIP {qid or '?':>4}  not in the question set{RESET}")
            continue

        verdict = grade(question=question, outcome=run["outcome"],
                        agent_rows=_agent_rows(run), agent_sql=run["sql"])

        was_passed = bool(run["passed"])
        was_kind = run["failure_kind"] or ""
        moved = (was_passed != verdict.passed) or (was_kind != (verdict.kind or ""))

        tally["total"] += 1
        tally["passed"] += int(verdict.passed)
        tally["changed"] += int(moved)
        by_version.setdefault(run["version"], []).append(int(verdict.passed))

        if not dry_run:
            conn.execute(
                "UPDATE runs SET passed=?, failure_kind=?, failure_note=? WHERE run_id=?",
                (int(verdict.passed), verdict.kind or None, verdict.note, run["run_id"]),
            )

        if not quiet:
            mark = f"{GREEN}PASS{RESET}" if verdict.passed else f"{RED}FAIL{RESET}"
            before = ""
            if moved:
                old = "PASS" if was_passed else (was_kind or "FAIL")
                before = f"  {YELLOW}was {old}{RESET}"
            note = "" if verdict.passed else f"  {DIM}{verdict.kind}: {verdict.note[:76]}{RESET}"
            print(f"  {mark} {qid:>4}  {run['version']:5}{before}{note}")

    return {"tally": tally, "by_version": by_version}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Re-grade recorded runs.")
    parser.add_argument("--batch", default=None, help="batch id, or a prefix of one")
    parser.add_argument("--all", action="store_true", help="every batch on record")
    parser.add_argument("--dry-run", action="store_true", help="write nothing")
    parser.add_argument("--quiet", action="store_true", help="totals only")
    args = parser.parse_args(argv)

    pool.require_database()

    with connect() as conn:
        batches = _batches(conn, args.batch, args.all)
        if not batches:
            print("no batch matches", file=sys.stderr)
            return 2

        for batch in batches:
            versions = batch["versions"] or ""
            print(f"\nbatch {batch['batch_id']}  {batch['provider']}:{batch['model']}"
                  f"  {versions}  {DIM}{batch['note'] or ''}{RESET}")
            result = regrade_batch(conn, batch, dry_run=args.dry_run, quiet=args.quiet)

            t = result["tally"]
            for version, marks in sorted(result["by_version"].items()):
                pct = 100 * sum(marks) / len(marks)
                colour = GREEN if pct >= 70 else YELLOW if pct >= 40 else RED
                print(f"  {version}  {colour}{sum(marks)}/{len(marks)} = {pct:.0f}%{RESET}")
            extra = f", {t['skipped']} skipped" if t["skipped"] else ""
            print(f"  {t['changed']} verdicts changed{extra}"
                  + ("  (dry run, nothing written)" if args.dry_run else ""))

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
