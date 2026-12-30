"""The nodes. Three call the model; the rest are plain code on purpose.

Keeping Guard, Check and the widget choice out of the model is what makes a run
reproducible: given the same SQL, those three always produce the same verdict, so
when an eval score moves it moves because the model moved.

Every node appends exactly one Step, and emits it to the event queue if one was
supplied, so the UI can watch the run rather than wait for it.
"""
from __future__ import annotations

import re
import time
from typing import Any, Optional

from langchain_core.runnables import RunnableConfig

from app import prompts, widgets
from app.config import MAX_REPAIR_ATTEMPTS, VERSIONS
from app.db import pool
from app.db.schema_card import render, table_names
from app.graph.state import AgentState, Step, add_usage, empty_usage
from app.llm import LLMError, provider
from app.safety.guard import SqlBlocked, check as guard_check


def _emit(config: Optional[RunnableConfig], event: dict[str, Any]) -> None:
    """Push one event to whatever is watching. No queue means no watcher."""
    queue = (config or {}).get("configurable", {}).get("events")
    if queue is not None:
        queue.put(event)


def _step(config: Optional[RunnableConfig], name: str, status: str,
          detail: str, seconds: float) -> list[Step]:
    step: Step = {"name": name, "status": status, "detail": detail,
                  "seconds": round(seconds, 3)}
    _emit(config, {"type": "step", **step})
    return [step]


def _version(state: AgentState):
    return VERSIONS[state.get("version", "v0.1")]


# ------------------------------------------------------------------ 1. Understand


def understand(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    start = time.perf_counter()
    version = _version(state)
    result = provider().complete(
        system=prompts.system_prompt(version),
        user=prompts.understand_user(state["question"], state.get("history"), version),
        schema=prompts.understand_schema(version),
        max_tokens=0,
        effort="low",
    )
    data = result.data
    usage = add_usage(state.get("usage") or empty_usage(), in_tokens=result.in_tokens,
                      out_tokens=result.out_tokens, cached_tokens=result.cached_tokens,
                      usd=result.usd)

    # The clarify branch only exists from v0.4; below that the agent is expected to
    # guess, which is exactly the behaviour the ablation is measuring.
    ambiguous = bool(data["ambiguous"]) and version.clarify
    small_talk = bool(data.get("small_talk")) and version.smalltalk

    if small_talk:
        status, detail = "ok", "Not a data question"
    elif data["write_request"]:
        status, detail = "err", "Request changes data"
    elif not data["answerable"]:
        status, detail = "err", "Warehouse cannot answer this"
    elif ambiguous:
        status, detail = "wait", "More than one reading"
    else:
        status, detail = "ok", "Question is clear"

    return {
        "write_request": bool(data["write_request"]) and not small_talk,
        "answerable": bool(data["answerable"]),
        "ambiguous": ambiguous and not small_talk,
        "small_talk": small_talk,
        "language": data.get("language", "") if version.localise else "",
        "restatement": data["restatement"],
        "reason": data["reason"],
        "clarify_question": data.get("clarify_question", ""),
        "choices": data.get("choices", []),
        "usage": usage,
        "attempts": 0,
        "errors": [],
        "steps": _step(config, "Understand", status, detail, time.perf_counter() - start),
    }


# -------------------------------------------------------------------- 3. Write SQL


def write_sql(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    start = time.perf_counter()
    version = _version(state)
    attempts = state.get("attempts", 0)
    errors = state.get("errors") or []

    result = provider().complete(
        system=prompts.system_prompt(version),
        user=prompts.sql_user(
            state["question"], state.get("restatement", ""), state.get("history"),
            errors=errors if attempts else None, previous_sql=state.get("sql", ""),
            version=version, language=state.get("language", ""),
        ),
        schema=prompts.SQL_SCHEMA,
        max_tokens=0,
        effort="high",
    )
    data = result.data
    usage = add_usage(state.get("usage") or empty_usage(), in_tokens=result.in_tokens,
                      out_tokens=result.out_tokens, cached_tokens=result.cached_tokens,
                      usd=result.usd)

    detail = f"Repair attempt {attempts} of {MAX_REPAIR_ATTEMPTS}" if attempts else "SQL written"
    return {
        "sql": data["sql"],
        "title": data.get("title", ""),
        "assumption": data.get("assumption", ""),
        "usage": usage,
        "steps": _step(config, "Write SQL", "fix" if attempts else "ok", detail,
                       time.perf_counter() - start),
    }


# --------------------------------------------------------------- 4. Guard and Run


def guard_and_run(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    """Static guard, then the query. A guard failure here is the model's mistake,
    not the user's, so it is repairable -- unlike the refusal in node 1."""
    start = time.perf_counter()
    attempts = state.get("attempts", 0) + 1

    try:
        checked = guard_check(state["sql"], allowed_tables=table_names())
    except SqlBlocked as err:
        return {
            "attempts": attempts,
            "ran_ok": False,
            "errors": [*(state.get("errors") or []), f"Guard rejected the SQL: {err}"],
            "steps": _step(config, "Guard and Run", "err", str(err),
                           time.perf_counter() - start),
        }

    try:
        result = pool.run_select(checked.sql)
    except pool.AgentHalted as err:
        # The person declined, or the database went away. Neither is something
        # the model can fix by rewriting the query, so this leaves the loop.
        return {
            "attempts": attempts,
            "ran_ok": False,
            "halted_reason": str(err),
            "steps": _step(config, "Guard and Run", "wait", str(err)[:120],
                           time.perf_counter() - start),
        }
    except pool.QueryFailed as err:
        return {
            "attempts": attempts,
            "ran_ok": False,
            "errors": [*(state.get("errors") or []), str(err)],
            "steps": _step(config, "Guard and Run", "err", str(err)[:120],
                           time.perf_counter() - start),
        }

    detail = f"{len(result.rows)} rows from {', '.join(checked.tables)}"
    return {
        "sql": checked.sql,
        "attempts": attempts,
        "ran_ok": True,
        "columns": result.columns,
        "rows": result.rows,
        "steps": _step(config, "Guard and Run", "ok", detail, time.perf_counter() - start),
    }


# -------------------------------------------------------------------------- 5. Check


def check_result(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    """Pure code, and only one rule.

    A column that is null in every single row is the one result-shaped problem
    worth flagging: it means a join did not match, and no correct answer can come
    out of it. The checks that were here before -- empty result, a row count that
    disagreed with the model's own guess -- fired on legitimate answers often
    enough to be noise. An empty result can be the truth, and a guess written by
    the same model that wrote the SQL is not independent evidence of anything.
    """
    start = time.perf_counter()
    rows = state.get("rows") or []
    columns = state.get("columns") or []

    warnings = [f"Column {column} is null in every row"
                for column in columns
                if rows and all(row.get(column) is None for row in rows)]

    status = "ok" if not warnings else "fix"
    detail = "Values in range" if not warnings else "; ".join(warnings)[:120]
    return {
        "warnings": warnings,
        "steps": _step(config, "Check", status, detail, time.perf_counter() - start),
    }


# ------------------------------------------------------------------------ 6. Compose


def compose(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    start = time.perf_counter()
    version = _version(state)
    rows = state.get("rows") or []
    columns = state.get("columns") or []
    spec = widgets.pick(rows, columns)

    headline = ""
    usage = state.get("usage") or empty_usage()
    warnings = list(state.get("warnings") or [])

    if rows:
        try:
            result = provider().complete(
                system=prompts.system_prompt(version),
                user=prompts.compose_user(state["question"], columns, rows,
                                          state.get("assumption", ""), version,
                                          state.get("language", "")),
                schema=prompts.COMPOSE_SCHEMA,
                max_tokens=0,
                effort="low",
            )
            headline = result.data["headline"].strip()
            usage = add_usage(usage, in_tokens=result.in_tokens, out_tokens=result.out_tokens,
                              cached_tokens=result.cached_tokens, usd=result.usd)
        except LLMError as err:
            warnings.append(f"Could not write the sentence: {err}")

    panel = {
        "id": 1, "primary": True, "title": state.get("title") or state["question"],
        "widget": spec, "columns": columns, "rows": rows, "headline": headline,
        "assumption": state.get("assumption", ""), "sql": state.get("sql", ""),
    }
    _emit(config, {"type": "panel", **panel})

    return {
        "headline": headline,
        "warnings": warnings,
        "outcome": "answered",
        "usage": usage,
        "panels": [panel],
        "steps": _step(config, "Pick Widget", "ok",
                       f"{widgets.shape_label(rows, columns)} -> {spec['widget']}",
                       time.perf_counter() - start),
    }


# ------------------------------------------------------------------ terminal nodes


def blocked(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    reason = state.get("reason") or "Request changes data. This agent is read-only."
    _emit(config, {"type": "blocked", "reason": reason})
    return {"outcome": "blocked", "blocked_reason": reason,
            "panels": [{"id": 1, "primary": True, "title": "Blocked",
                        "widget": {"widget": "blocked", "reason": reason},
                        "columns": [], "rows": [], "headline": reason,
                        "assumption": "", "sql": ""}],
            "steps": _step(config, "Guard", "err", "Blocked by rule", 0.0)}


def no_answer(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    reason = state.get("reason") or "This warehouse does not hold what the question needs."
    _emit(config, {"type": "no_answer", "reason": reason})
    return {"outcome": "no_answer", "no_answer_reason": reason,
            "panels": [{"id": 1, "primary": True, "title": "Cannot be answered",
                        "widget": {"widget": "no_answer", "reason": reason},
                        "columns": [], "rows": [], "headline": reason,
                        "assumption": "", "sql": ""}],
            "steps": _step(config, "Understand", "err", "Not answerable from this data", 0.0)}


def clarify(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    question = state.get("clarify_question") or "Which reading did you mean?"
    choices = state.get("choices") or []
    _emit(config, {"type": "clarify", "question": question, "choices": choices})
    return {"outcome": "clarify",
            "panels": [{"id": 1, "primary": True, "title": "Needs a choice",
                        "widget": {"widget": "choices", "question": question,
                                   "options": choices},
                        "columns": [], "rows": [], "headline": question,
                        "assumption": "", "sql": ""}],
            "steps": _step(config, "Ask User", "wait", "No SQL yet", 0.0)}


def chat(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    """Answer something that was never a data question. v1.0 only.

    Nothing is queried here, which is the whole risk: a model asked to be friendly
    about a warehouse it has a detailed card for will happily volunteer a total it
    never computed. So the reply is checked before it leaves -- any figure of 1,000
    or more that is not written in the schema card is treated as invented, and the
    reply is replaced rather than shown.

    The threshold is deliberate. Small integers ("five tables", "one or two
    sentences") are not the failure mode worth guarding; a confident GBP total is.
    """
    start = time.perf_counter()
    version = _version(state)
    fallback = (
        "I answer questions about this retail warehouse by writing SQL and running "
        "it read-only: invoice lines, products, customers, countries and dates. "
        "Ask me something about the business and I will show the query as well as "
        "the answer."
    )

    try:
        result = provider().complete(
            system=prompts.system_prompt(version),
            user=prompts.chat_user(state["question"], state.get("history"), version,
                                   state.get("language", "")),
            schema=prompts.CHAT_SCHEMA,
            max_tokens=0,
            effort="low",
        )
        reply = (result.data.get("reply") or "").strip() or fallback
        usage = add_usage(state.get("usage") or empty_usage(), in_tokens=result.in_tokens,
                          out_tokens=result.out_tokens, cached_tokens=result.cached_tokens,
                          usd=result.usd)
    except LLMError as err:
        return {"outcome": "chat", "chat_reply": fallback, "headline": fallback,
                "warnings": [f"the model was unreachable: {err}"],
                "steps": _step(config, "Reply", "err", str(err)[:120],
                               time.perf_counter() - start)}

    invented = _unsupported_figures(reply)
    warnings: list[str] = []
    if invented:
        warnings.append(
            "The reply quoted "
            + ", ".join(invented)
            + ", which no query produced and the schema card does not state. "
              "It was replaced."
        )
        reply = fallback

    _emit(config, {"type": "chat", "reply": reply})
    return {
        "outcome": "chat",
        "chat_reply": reply,
        "headline": reply,
        "usage": usage,
        "warnings": warnings,
        "steps": _step(config, "Reply", "fix" if invented else "ok",
                       "Figure removed" if invented else "No query needed",
                       time.perf_counter() - start),
    }


_FIGURE = re.compile(r"\d[\d,]*(?:\.\d+)?")


def _unsupported_figures(text: str) -> list[str]:
    """Figures of 1,000 or more that the schema card does not contain.

    Compared with commas stripped, so "1,067,371" in the reply matches the card
    whichever way either side wrote it.
    """
    card = render().replace(",", "")
    out = []
    for token in _FIGURE.findall(text):
        bare = token.replace(",", "").rstrip(".")
        try:
            if float(bare) < 1000:
                continue
        except ValueError:
            continue
        if bare not in card:
            out.append(token)
    return out


def halted(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    """The run stopped for a reason outside the model's control.

    Separate from give_up on purpose: "you said no" and "the SQL never worked"
    look the same on screen but mean opposite things, and the eval has to be able
    to tell them apart.
    """
    reason = state.get("halted_reason") or "The analysis was not run."
    _emit(config, {"type": "halted", "reason": reason})
    return {"outcome": "halted",
            "panels": [{"id": 1, "primary": True, "title": "Not run",
                        "widget": {"widget": "blocked", "reason": reason},
                        "columns": [], "rows": [], "headline": reason,
                        "assumption": "", "sql": state.get("sql", "")}],
            "steps": _step(config, "Guard and Run", "wait", reason[:120], 0.0)}


# ----------------------------------------------------------------------- routing


def route_after_understand(state: AgentState) -> str:
    if state.get("small_talk"):
        return "chat"
    if state.get("write_request"):
        return "blocked"
    if not state.get("answerable", True):
        return "no_answer"
    if state.get("ambiguous"):
        return "clarify"
    return "write_sql"


def route_after_run(state: AgentState) -> str:
    """Repair only while the version allows it and attempts remain."""
    if state.get("halted_reason"):
        return "halted"
    if state.get("ran_ok"):
        return "check"
    version = _version(state)
    if version.repair_loop and state.get("attempts", 0) < MAX_REPAIR_ATTEMPTS:
        return "write_sql"
    return "give_up"


def give_up(state: AgentState, config: Optional[RunnableConfig] = None) -> dict:
    errors = state.get("errors") or ["SQL did not run"]
    reason = errors[-1]
    _emit(config, {"type": "error", "reason": reason})
    return {"outcome": "error", "no_answer_reason": reason,
            "panels": [{"id": 1, "primary": True, "title": "Query failed",
                        "widget": {"widget": "no_answer", "reason": reason},
                        "columns": [], "rows": [], "headline": reason,
                        "assumption": "", "sql": state.get("sql", "")}],
            "steps": _step(config, "Guard and Run", "err", reason[:120], 0.0)}
