"""HTTP surface for the agent: one streaming endpoint and four read-only ones.

    uvicorn app.api:app --port 8000

The only interesting endpoint is POST /ask. A question takes a few seconds and
produces its answer in pieces -- the steps finish one at a time and the panel is
only ready at the end -- so it streams. Server-sent events are enough for that:
the traffic is one-way, a dropped connection just ends the stream, and the browser
side is an EventSource with no library behind it.

The graph is synchronous and blocking, so it runs on a worker thread and pushes
into a queue that the response generator drains. That is the whole of the
concurrency here, and it is deliberate: LangGraph nodes call a model over HTTP and
Postgres over a socket, neither of which gets faster by being awaited.

Heavy queries are declined rather than confirmed. pool.run_select treats a missing
confirm callback as a no, so a query the size guard wants to ask about ends the run
with a halted event carrying the estimate. Letting a person override that needs a
round trip back up the stream, which SSE cannot do; it is the next thing to build,
not something to fake here.

Startup refuses to come up without Postgres. require_database() raises, uvicorn
exits, and nobody gets a dashboard quietly backed by nothing.
"""
from __future__ import annotations

import json
import queue
import threading
from contextlib import asynccontextmanager
from typing import Any, Iterator

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.config import ALL_VERSIONS, VERSIONS, settings
from app.db import pool
from app.db.schema_card import render, table_names
from app.graph.build import run as run_agent
from app.runs import RunRecorder, connect, finish_batch, start_batch
from eval.questions import all_for_judging
from eval.report import summarise

# One batch per server process, so dashboard questions are grouped by the session
# that asked them rather than scattered or lumped in with an eval run.
_SESSION: dict[str, str] = {}
_SESSION_LOCK = threading.Lock()


def _session_batch() -> str:
    with _SESSION_LOCK:
        if "batch" not in _SESSION:
            cfg = settings()
            _SESSION["batch"] = start_batch(
                "dashboard", list(ALL_VERSIONS), cfg.agent_provider, cfg.model_name,
                "questions asked through the UI",
            )
        return _SESSION["batch"]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Fail loudly and early. A dashboard that starts without its warehouse is
    # worse than one that does not start.
    pool.require_database()
    yield
    if "batch" in _SESSION:
        finish_batch(_SESSION["batch"])


app = FastAPI(title="Retail Data Agent", lifespan=lifespan)


# --------------------------------------------------------------------- reading


@app.get("/health")
def health() -> dict[str, Any]:
    cfg = settings()
    pool.require_database()
    return {
        "ok": True,
        "provider": cfg.agent_provider,
        "model": cfg.model_name,
        "versions": [{"id": v, "label": VERSIONS[v].label} for v in ALL_VERSIONS],
        "tables": sorted(table_names()),
    }


@app.get("/schema")
def schema() -> dict[str, Any]:
    card = render()
    return {
        "card": card,
        "tables": sorted(table_names()),
        "characters": len(card),
        "words": len(card.split()),
    }


@app.get("/runs")
def runs(limit: int = Query(50, ge=1, le=500),
         kind: str | None = None,
         version: str | None = None) -> dict[str, Any]:
    """Recent runs, newest first. Feeds the trace and evaluation panes."""
    where, params = ["1=1"], []
    if kind:
        where.append("batch_id IN (SELECT batch_id FROM batches WHERE kind=?)")
        params.append(kind)
    if version:
        where.append("version=?")
        params.append(version)

    with connect() as conn:
        rows = conn.execute(
            f"SELECT * FROM runs WHERE {' AND '.join(where)} "
            f"ORDER BY started_at DESC LIMIT ?", (*params, limit)).fetchall()
        out = []
        for row in rows:
            run = dict(row)
            steps = conn.execute(
                "SELECT name, status, detail, seconds FROM steps WHERE run_id=? ORDER BY rowid",
                (run["run_id"],)).fetchall()
            run["steps"] = [dict(s) for s in steps]
            for field in ("columns", "rows_sample", "warnings"):
                if isinstance(run.get(field), str):
                    try:
                        run[field] = json.loads(run[field])
                    except json.JSONDecodeError:
                        pass
            out.append(run)
    return {"runs": out}


@app.get("/report")
def report(batch: str | None = None) -> dict[str, Any]:
    """Per-version scores for the most recent eval batch, or a named one."""
    with connect() as conn:
        if batch:
            row = conn.execute(
                "SELECT * FROM batches WHERE batch_id LIKE ?", (batch + "%",)).fetchone()
        else:
            row = conn.execute(
                "SELECT * FROM batches WHERE kind='eval' ORDER BY started_at DESC LIMIT 1"
            ).fetchone()
        if row is None:
            return {"batch": None, "versions": [], "note": "no eval batch on record"}

        meta = dict(row)
        runs_ = [dict(r) for r in conn.execute(
            "SELECT * FROM runs WHERE batch_id=? ORDER BY version, question_id",
            (meta["batch_id"],))]

    return {
        "batch": meta["batch_id"],
        "started_at": meta["started_at"],
        "finished_at": meta["finished_at"],
        "provider": meta["provider"],
        "model": meta["model"],
        "note": meta["note"],
        "versions": summarise(runs_),
    }


@app.get("/results")
def results(batch: str | None = None) -> dict[str, Any]:
    """Every run of an eval batch, with the question metadata beside it.

    The answer key is not included. `difficulty`, `category` and `expect` describe
    what the question is; `intent`, `trap` and `reference_sql` say how to answer it,
    and those stay on the server where the grader uses them. Nothing here reaches
    the agent either way -- the agent reads a prompt, not this API -- but keeping
    the split visible is cheaper than re-deriving it later.
    """
    with connect() as conn:
        if batch:
            row = conn.execute("SELECT * FROM batches WHERE batch_id LIKE ?",
                               (batch + "%",)).fetchone()
        else:
            row = conn.execute("SELECT * FROM batches WHERE kind='eval' "
                               "ORDER BY started_at DESC LIMIT 1").fetchone()
        if row is None:
            return {"batch": None, "results": []}
        meta = dict(row)
        runs_ = [dict(r) for r in conn.execute(
            "SELECT question_id, version, outcome, passed, failure_kind, failure_note,"
            " sql, row_count, headline, assumption, attempts, seconds, in_tokens,"
            " out_tokens, usd FROM runs WHERE batch_id=? ORDER BY version, question_id",
            (meta["batch_id"],))]

    facts = {}
    for record in all_for_judging():
        facts[record["id"]] = {
            "question": record.get("question", ""),
            "difficulty": record.get("difficulty", ""),
            "category": record.get("category", ""),
            "expect": record.get("expect", "answer"),
            "kind": record.get("kind", "question"),
            "judges": record.get("reference_from", ""),
        }

    for run in runs_:
        run.update(facts.get(run["question_id"], {}))

    return {"batch": meta["batch_id"], "note": meta["note"],
            "model": meta["model"], "results": runs_}


# --------------------------------------------------------------------- asking


class Ask(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    version: str = "v0.4"
    history: list[dict] = Field(default_factory=list)


def _stream(ask: Ask) -> Iterator[str]:
    """Run the graph on a worker thread, yield its events as they arrive."""
    events: queue.Queue = queue.Queue()
    done: dict[str, Any] = {}

    def work() -> None:
        try:
            state = run_agent(ask.question, version=ask.version, mode="dashboard",
                              history=ask.history, events=events)
            done["state"] = state
        except Exception as err:               # a crash is an event, not a hang
            done["error"] = f"{type(err).__name__}: {err}"
        finally:
            events.put(None)                   # sentinel: nothing more is coming

    thread = threading.Thread(target=work, daemon=True)
    thread.start()

    yield _sse({"type": "start", "question": ask.question, "version": ask.version,
                "label": VERSIONS[ask.version].label})

    while True:
        event = events.get()
        if event is None:
            break
        yield _sse(event)

    thread.join(timeout=5)

    if "error" in done:
        yield _sse({"type": "error", "reason": done["error"]})
    else:
        yield _sse(_final(done.get("state") or {}, ask))
    yield _sse({"type": "done"})


def _final(state: dict, ask: Ask) -> dict[str, Any]:
    """The whole answer in one event, for a client that missed the stream."""
    panels = state.get("panels") or []
    usage = state.get("usage") or {}
    steps = state.get("steps") or []
    return {
        "type": "result",
        "outcome": state.get("outcome", "error"),
        "headline": state.get("headline", ""),
        "assumption": state.get("assumption", ""),
        "sql": state.get("sql", ""),
        "columns": state.get("columns") or [],
        "rows": state.get("rows") or [],
        "row_count": len(state.get("rows") or []),
        "panels": panels,
        "steps": steps,
        "attempts": state.get("attempts", 0),
        "warnings": state.get("warnings") or [],
        "seconds": round(sum(s.get("seconds", 0) for s in steps), 2),
        "usage": usage,
    }


def _sse(payload: dict[str, Any]) -> str:
    return f"data: {json.dumps(payload, default=str)}\n\n"


@app.post("/ask")
def ask(body: Ask) -> StreamingResponse:
    if body.version not in VERSIONS:
        raise HTTPException(400, f"unknown version {body.version!r}; "
                                 f"have {list(VERSIONS)}")

    cfg = settings()
    recorder = RunRecorder(question=body.question, version=body.version,
                           provider=cfg.agent_provider, model=cfg.model_name,
                           question_id=None, batch_id=_session_batch())

    def streamed() -> Iterator[str]:
        last: dict[str, Any] = {}
        with recorder as rec:
            for chunk in _stream(body):
                payload = json.loads(chunk[6:])
                if payload.get("type") == "result":
                    last = payload
                yield chunk
            if last:
                usage = last.get("usage") or {}
                for step in last.get("steps") or []:
                    rec.step(step.get("name", ""), step.get("status", ""),
                             step.get("detail", ""), step.get("seconds", 0.0))
                rec.usage(in_tokens=usage.get("in_tokens", 0),
                          out_tokens=usage.get("out_tokens", 0),
                          cached_tokens=usage.get("cached_tokens", 0),
                          usd=usage.get("usd", 0.0))
                rec.set(outcome=last.get("outcome"), sql=last.get("sql"),
                        attempts=last.get("attempts", 0),
                        row_count=last.get("row_count", 0),
                        columns=last.get("columns") or [],
                        rows_sample=(last.get("rows") or [])[:3],
                        headline=last.get("headline"),
                        assumption=last.get("assumption"),
                        widget=(last.get("panels") or [{}])[0].get("widget"),
                        warnings=last.get("warnings") or [])

    return StreamingResponse(
        streamed(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
