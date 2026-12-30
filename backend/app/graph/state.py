"""The state the graph threads through its nodes.

Only `steps` and `panels` accumulate; everything else is overwritten. That split
matters for the repair loop: `sql` must be replaced on a retry, while the trace of
what was tried must not be.
"""
from __future__ import annotations

import operator
from typing import Annotated, Any, Literal, TypedDict

StepStatus = Literal["ok", "fix", "err", "wait", "skip"]
Outcome = Literal["answered", "blocked", "no_answer", "clarify", "halted", "error",
                  "chat"]


class Step(TypedDict):
    name: str
    status: StepStatus
    detail: str
    seconds: float


class Panel(TypedDict, total=False):
    id: int
    primary: bool
    title: str
    widget: dict[str, Any]
    columns: list[str]
    rows: list[dict[str, Any]]
    headline: str
    assumption: str
    sql: str


class Usage(TypedDict):
    in_tokens: int
    out_tokens: int
    cached_tokens: int
    usd: float
    calls: int


class Turn(TypedDict, total=False):
    """One earlier exchange, carried so a follow-up has something to attach to.

    Three fields and no more: result rows are deliberately not kept, or five turns
    of a 50,000-row answer would be the whole prompt.
    """

    question: str
    sql: str
    headline: str


class AgentState(TypedDict, total=False):
    # input
    question: str
    version: str                      # "v0.1".."v0.4"
    mode: Literal["eval", "dashboard"]
    history: list[Turn]               # last settings().history_turns; empty in eval mode

    # node 1
    answerable: bool
    ambiguous: bool
    write_request: bool
    small_talk: bool                  # v1.0: not a data question at all
    language: str                     # v1.0: what the person is writing in
    restatement: str
    reason: str
    clarify_question: str
    choices: list[str]
    chat_reply: str                   # v1.0: the conversational answer, no query behind it

    # nodes 3-4
    sql: str
    title: str
    assumption: str
    attempts: int
    errors: list[str]
    ran_ok: bool

    # result -- every row the query returned; nothing is truncated
    columns: list[str]
    rows: list[dict[str, Any]]

    # node 5
    warnings: list[str]

    # terminal
    outcome: Outcome
    blocked_reason: str
    no_answer_reason: str
    halted_reason: str                # the person declined, or the database went away

    # output
    headline: str
    panels: Annotated[list[Panel], operator.add]
    steps: Annotated[list[Step], operator.add]
    usage: Usage


def empty_usage() -> Usage:
    return {"in_tokens": 0, "out_tokens": 0, "cached_tokens": 0, "usd": 0.0, "calls": 0}


def add_usage(total: Usage, *, in_tokens: int, out_tokens: int,
              cached_tokens: int, usd: float) -> Usage:
    return {
        "in_tokens": total["in_tokens"] + in_tokens,
        "out_tokens": total["out_tokens"] + out_tokens,
        "cached_tokens": total["cached_tokens"] + cached_tokens,
        "usd": round(total["usd"] + usd, 6),
        "calls": total["calls"] + 1,
    }
