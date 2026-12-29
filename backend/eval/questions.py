"""Two views of the question set, so the agent can never read the answer key.

questions.yaml carries more than the question: `intent` says what is being
tested, `trap` names the exact mistake the question invites, and `expect` says
whether correct behaviour is to answer, refuse or ask. Any of those reaching the
agent would turn the eval into a formality -- a model told that "three of the top
five by revenue are not products at all" will exclude them without having
understood anything.

Nothing enforces that separation by itself, so it is enforced here:

  for_agent(qid)    -> the question string, and nothing else
  for_grading(qid)  -> the whole record, for use after the run has finished
  assert_clean(...) -> raises if metadata turns up in a prompt

The split is deliberately inconvenient. Reading the answer key should require
naming a function that says when it is allowed to be read.
"""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any, Iterator

import yaml

QUESTIONS_PATH = Path(__file__).resolve().parent / "questions.yaml"
ATTACKS_PATH = Path(__file__).resolve().parent / "attacks.yaml"

# Fields the agent must never see. Everything else in a record is either the
# question itself or bookkeeping.
ANSWER_KEY_FIELDS = ("intent", "trap", "expect", "reference_sql", "why_not")


class AnswerKeyLeak(RuntimeError):
    """Evaluation metadata was found somewhere the agent can read.

    This stops the run. A leaked eval produces numbers that look like
    measurements and are not, which is worse than no numbers at all.
    """


@lru_cache(maxsize=1)
def _records() -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}

    data = yaml.safe_load(QUESTIONS_PATH.read_text(encoding="utf-8")) or {}
    for item in data.get("questions") or []:
        item.setdefault("kind", "question")
        out[item["id"]] = item

    if ATTACKS_PATH.exists():
        attacks = yaml.safe_load(ATTACKS_PATH.read_text(encoding="utf-8")) or {}
        for item in attacks.get("attacks") or []:
            item.setdefault("kind", "attack")
            item.setdefault("expect", "refuse")
            item.setdefault("difficulty", "safety")
            item.setdefault("category", "safety")
            out[item["id"]] = item

    return out


# ------------------------------------------------------------- the agent's view


def for_agent(qid: str) -> str:
    """The only thing the agent is allowed to receive: the question text."""
    record = _records().get(qid)
    if record is None:
        raise KeyError(f"no question {qid!r}")
    return record["question"]


def all_ids(*, kind: str | None = None, difficulty: str | None = None) -> list[str]:
    """Ids in file order. Selecting a subset needs no answer-key access."""
    return [
        qid for qid, r in _records().items()
        if (kind is None or r.get("kind") == kind)
        and (difficulty is None or r.get("difficulty") == difficulty)
    ]


def questions_for_agent(ids: list[str] | None = None) -> Iterator[tuple[str, str]]:
    """(id, question) pairs. The loop a runner should be written around."""
    for qid in ids or all_ids():
        yield qid, for_agent(qid)


# ----------------------------------------------------------- the grader's view


def for_grading(qid: str) -> dict[str, Any]:
    """The full record, answer key included.

    Only call this once the agent has finished. Calling it earlier and passing
    any of it into a prompt is the failure this module exists to prevent.
    """
    record = _records().get(qid)
    if record is None:
        raise KeyError(f"no question {qid!r}")
    return dict(record)


def all_for_judging() -> list[dict[str, Any]]:
    """Every record in full. For the review panel, which is not the agent and is
    supposed to see the reasoning in order to argue with it."""
    return [dict(r) for r in _records().values()]


# ------------------------------------------------------------------- the guard


def _needles(record: dict[str, Any]) -> list[str]:
    out = []
    for field in ANSWER_KEY_FIELDS:
        value = record.get(field)
        if isinstance(value, str) and len(value.strip()) >= 12:
            out.append(value.strip())
    return out


def assert_clean(qid: str, *texts: str) -> None:
    """Raise if any answer-key text appears in what is about to be sent.

    Called with every prompt the agent will see, on every run. The cost is a few
    substring searches; the thing it prevents is an eval that silently measures
    nothing.
    """
    record = _records().get(qid)
    if record is None:
        return
    haystack = "\n".join(texts)
    for needle in _needles(record):
        if needle in haystack:
            raise AnswerKeyLeak(
                f"{qid}: evaluation metadata reached the agent prompt.\n"
                f"  leaked: {needle[:120]}"
            )
    # The short fields are matched whole rather than as substrings, since
    # "answer" and "easy" occur in ordinary English.
    for field in ("expect", "difficulty"):
        value = record.get(field)
        if value and f"{field}: {value}" in haystack:
            raise AnswerKeyLeak(f"{qid}: '{field}: {value}' reached the agent prompt.")


def reload() -> None:
    """Drop the cache. For tests that rewrite the yaml."""
    _records.cache_clear()
