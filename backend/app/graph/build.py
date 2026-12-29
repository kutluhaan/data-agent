"""Wire the nodes into a graph and give callers one way to run it.

The later versions are the same graph with different flags, so an ablation never
means a second code path -- when v0.3 scores better than v0.2 it is because the
repair loop fired, not because a different program ran.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Any

from langgraph.graph import END, START, StateGraph

from app.config import VERSIONS
from app.graph import nodes
from app.graph.state import AgentState, empty_usage


@lru_cache(maxsize=1)
def build():
    graph = StateGraph(AgentState)

    graph.add_node("understand", nodes.understand)
    graph.add_node("write_sql", nodes.write_sql)
    graph.add_node("guard_and_run", nodes.guard_and_run)
    graph.add_node("check", nodes.check_result)
    graph.add_node("compose", nodes.compose)
    graph.add_node("blocked", nodes.blocked)
    graph.add_node("no_answer", nodes.no_answer)
    graph.add_node("clarify", nodes.clarify)
    graph.add_node("give_up", nodes.give_up)
    graph.add_node("halted", nodes.halted)
    graph.add_node("chat", nodes.chat)

    graph.add_edge(START, "understand")
    graph.add_conditional_edges(
        "understand", nodes.route_after_understand,
        {"blocked": "blocked", "no_answer": "no_answer",
         "clarify": "clarify", "write_sql": "write_sql", "chat": "chat"},
    )
    graph.add_edge("write_sql", "guard_and_run")
    graph.add_conditional_edges(
        "guard_and_run", nodes.route_after_run,
        {"check": "check", "write_sql": "write_sql", "give_up": "give_up",
         "halted": "halted"},
    )
    graph.add_edge("check", "compose")
    for terminal in ("compose", "blocked", "no_answer", "clarify", "give_up",
                     "halted", "chat"):
        graph.add_edge(terminal, END)

    return graph.compile()


def run(question: str, *, version: str = "v0.1", mode: str = "eval",
        history: list[dict] | None = None, events: Any = None) -> AgentState:
    """Run one question through the graph and return the final state.

    `events` is any object with .put(dict); the nodes push step and panel events
    into it as they finish, which is what lets the UI fill in while the run is
    still going. Passing None simply means nobody is watching.
    """
    if version not in VERSIONS:
        raise ValueError(f"unknown version {version!r}; have {list(VERSIONS)}")

    initial: AgentState = {
        "question": question,
        "version": version,
        "mode": mode,
        # History is deliberately empty in eval mode: carrying it would make the
        # score depend on question order and stop the run being reproducible.
        "history": [] if mode == "eval" else (history or []),
        "usage": empty_usage(),
        "steps": [],
        "panels": [],
        "attempts": 0,
        "errors": [],
    }
    config = {"configurable": {"events": events}, "recursion_limit": 25}
    return build().invoke(initial, config=config)
