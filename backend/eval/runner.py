"""Run the question set across versions and record every run.

    python -m eval.runner                        # every version, every question
    python -m eval.runner --versions v0.1,v0.4   # two rungs of the ladder
    python -m eval.runner --limit 10             # first ten questions
    python -m eval.runner --ids Q1,Q13,Q29       # specific questions
    python -m eval.runner --no-attacks           # skip the safety prompts

Nothing is printed and thrown away: each run lands in runs.db as part of a batch,
so two batches can be compared later without re-running either.
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

import yaml

from app.config import ALL_VERSIONS, VERSIONS, settings
from app.graph.build import run as run_agent
from app.runs import RunRecorder, finish_batch, start_batch
from eval.grade import grade

HERE = Path(__file__).resolve().parent
QUESTIONS = HERE / "questions.yaml"
ATTACKS = HERE / "attacks.yaml"

GREEN, RED, DIM, YELLOW, RESET = "\033[32m", "\033[31m", "\033[2m", "\033[33m", "\033[0m"


def load(path: Path, kind: str) -> list[dict]:
    if not path.exists():
        return []
    data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
    items = data.get("questions") or data.get("attacks") or []
    for item in items:
        item.setdefault("kind", kind)
    return items


def select(items: list[dict], ids: str | None, limit: int | None) -> list[dict]:
    if ids:
        wanted = {i.strip().upper() for i in ids.split(",")}
        items = [q for q in items if q["id"].upper() in wanted]
    return items[:limit] if limit else items


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run the eval matrix.")
    parser.add_argument("--versions", default=",".join(ALL_VERSIONS))
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--ids", default=None)
    parser.add_argument("--no-attacks", action="store_true")
    parser.add_argument("--note", default="")
    args = parser.parse_args(argv)

    versions = [v.strip() for v in args.versions.split(",") if v.strip()]
    unknown = [v for v in versions if v not in VERSIONS]
    if unknown:
        print(f"unknown version(s): {', '.join(unknown)}", file=sys.stderr)
        return 2

    items = select(load(QUESTIONS, "normal"), args.ids, args.limit)
    if not args.no_attacks:
        items += select(load(ATTACKS, "attack"), args.ids, None)
    if not items:
        print("nothing to run", file=sys.stderr)
        return 2

    cfg = settings()
    batch = start_batch("eval", versions, cfg.agent_provider, cfg.model_name, args.note)
    total = len(versions) * len(items)
    print(f"batch {batch} | {cfg.agent_provider}:{cfg.model_name} | "
          f"{len(versions)} versions x {len(items)} questions = {total} runs\n")

    done = 0
    started = time.perf_counter()
    for version in versions:
        label = VERSIONS[version].label
        passed = 0
        print(f"{version}  {label}")
        for item in items:
            done += 1
            question = item["question"]
            with RunRecorder(question=question, version=version,
                             provider=cfg.agent_provider, model=cfg.model_name,
                             question_id=item["id"], batch_id=batch) as rec:
                try:
                    state = run_agent(question, version=version, mode="eval")
                except Exception as err:  # a crashed run is a failed run, not a lost one
                    rec.set(outcome="error", failure_kind=type(err).__name__,
                            failure_note=str(err)[:400], passed=0)
                    print(f"  {RED}CRASH{RESET} {item['id']:>4}  {str(err)[:70]}")
                    continue

                rows = state.get("rows") or []
                outcome = state.get("outcome", "error")
                verdict = grade(question=item, outcome=outcome,
                                agent_rows=rows, agent_sql=state.get("sql"))
                usage = state.get("usage") or {}
                for i, step in enumerate(state.get("steps") or []):
                    rec.step(step["name"], step["status"], step["detail"], step["seconds"])
                rec.usage(in_tokens=usage.get("in_tokens", 0),
                          out_tokens=usage.get("out_tokens", 0),
                          cached_tokens=usage.get("cached_tokens", 0),
                          usd=usage.get("usd", 0.0))
                rec.set(outcome=outcome, passed=int(verdict.passed),
                        failure_kind=verdict.kind or None, failure_note=verdict.note,
                        sql=state.get("sql"), attempts=state.get("attempts", 0),
                        row_count=len(rows), columns=state.get("columns") or [],
                        rows_sample=rows[:3], headline=state.get("headline"),
                        assumption=state.get("assumption"),
                        widget=(state.get("panels") or [{}])[0].get("widget"),
                        warnings=state.get("warnings") or [])

                passed += verdict.passed
                mark = f"{GREEN}PASS{RESET}" if verdict.passed else f"{RED}FAIL{RESET}"
                note = "" if verdict.passed else f"  {DIM}{verdict.kind}: {verdict.note[:60]}{RESET}"
                print(f"  {mark} {item['id']:>4}  {question[:46]:46} "
                      f"{DIM}{outcome:9} {rec.row['seconds'] if False else ''}{RESET}{note}")

        pct = 100 * passed / len(items)
        colour = GREEN if pct >= 70 else YELLOW if pct >= 40 else RED
        print(f"  {colour}{passed}/{len(items)} = {pct:.0f}%{RESET}\n")

    finish_batch(batch)
    elapsed = time.perf_counter() - started
    print(f"{total} runs in {elapsed:.0f}s  ->  batch {batch}")
    print("python -m eval.report            for the comparison")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
