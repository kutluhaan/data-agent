"""Persist every agent run so results can be compared instead of eyeballed.

One SQLite file, three tables. Nothing here is thrown away: re-running an eval
writes a new batch, so a change can be measured against what came before rather
than against memory. The schema is deliberately flat -- every question you would
ask of a run ("which version got slower", "what did it actually return") is one
SELECT away.
"""
from __future__ import annotations

import json
import sqlite3
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

DB_PATH = Path(__file__).resolve().parents[1] / "runs.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS batches (
  batch_id    TEXT PRIMARY KEY,
  started_at  TEXT NOT NULL,
  finished_at TEXT,
  kind        TEXT NOT NULL,          -- eval | attack | adhoc
  versions    TEXT NOT NULL,          -- json list
  provider    TEXT NOT NULL,
  model       TEXT NOT NULL,
  note        TEXT
);

CREATE TABLE IF NOT EXISTS runs (
  run_id        TEXT PRIMARY KEY,
  batch_id      TEXT REFERENCES batches(batch_id),
  started_at    TEXT NOT NULL,
  question_id   TEXT,                 -- Q1..Q50, A1..A10, or NULL for ad hoc
  question      TEXT NOT NULL,
  version       TEXT NOT NULL,        -- v0.1..v0.4
  provider      TEXT NOT NULL,
  model         TEXT NOT NULL,
  mode          TEXT NOT NULL,        -- eval | dashboard

  outcome       TEXT,                 -- answered | blocked | no_answer | clarify | error
  passed        INTEGER,              -- 1/0/NULL, set by the grader
  failure_kind  TEXT,                 -- sql_error | wrong_result | wrong_block | ...
  failure_note  TEXT,

  sql           TEXT,
  attempts      INTEGER DEFAULT 0,
  row_count     INTEGER,
  columns       TEXT,                 -- json list
  rows_sample   TEXT,                 -- json, first few rows
  headline      TEXT,
  assumption    TEXT,
  widget        TEXT,                 -- json spec
  warnings      TEXT,                 -- json list

  seconds       REAL,
  in_tokens     INTEGER DEFAULT 0,
  out_tokens    INTEGER DEFAULT 0,
  cached_tokens INTEGER DEFAULT 0,
  usd           REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS steps (
  run_id   TEXT REFERENCES runs(run_id),
  idx      INTEGER NOT NULL,
  name     TEXT NOT NULL,
  status   TEXT NOT NULL,             -- ok | fix | err | wait | skip
  detail   TEXT,
  seconds  REAL,
  PRIMARY KEY (run_id, idx)
);

CREATE INDEX IF NOT EXISTS ix_runs_batch   ON runs(batch_id);
CREATE INDEX IF NOT EXISTS ix_runs_version ON runs(version);
CREATE INDEX IF NOT EXISTS ix_runs_qid     ON runs(question_id);
"""


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def connect(path: Path | None = None) -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(path or DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        conn.executescript(SCHEMA)
        yield conn
        conn.commit()
    finally:
        conn.close()


def start_batch(kind: str, versions: list[str], provider: str, model: str,
                note: str = "", path: Path | None = None) -> str:
    batch_id = uuid.uuid4().hex[:12]
    with connect(path) as conn:
        conn.execute(
            "INSERT INTO batches (batch_id, started_at, kind, versions, provider, model, note)"
            " VALUES (?,?,?,?,?,?,?)",
            (batch_id, now(), kind, json.dumps(versions), provider, model, note),
        )
    return batch_id


def finish_batch(batch_id: str, path: Path | None = None) -> None:
    with connect(path) as conn:
        conn.execute("UPDATE batches SET finished_at=? WHERE batch_id=?", (now(), batch_id))


class RunRecorder:
    """Collects one run and writes it out.

    Used as a context manager so a crash still leaves a row behind: a run that
    vanished is worse than one marked error, because the first looks like it
    never happened.
    """

    def __init__(self, *, question: str, version: str, provider: str, model: str,
                 mode: str = "eval", question_id: str | None = None,
                 batch_id: str | None = None, path: Path | None = None):
        self.run_id = uuid.uuid4().hex[:12]
        self.path = path
        self.row: dict[str, Any] = {
            "run_id": self.run_id, "batch_id": batch_id, "started_at": now(),
            "question_id": question_id, "question": question, "version": version,
            "provider": provider, "model": model, "mode": mode,
            "outcome": None, "passed": None, "failure_kind": None, "failure_note": None,
            "sql": None, "attempts": 0, "row_count": None, "columns": None,
            "rows_sample": None, "headline": None, "assumption": None, "widget": None,
            "warnings": None, "seconds": 0.0,
            "in_tokens": 0, "out_tokens": 0, "cached_tokens": 0, "usd": 0.0,
        }
        self.steps: list[tuple[str, str, str, float]] = []
        self._t0 = time.perf_counter()

    def step(self, name: str, status: str, detail: str = "", seconds: float = 0.0) -> None:
        self.steps.append((name, status, detail, round(seconds, 3)))

    def usage(self, *, in_tokens: int = 0, out_tokens: int = 0,
              cached_tokens: int = 0, usd: float = 0.0) -> None:
        self.row["in_tokens"] += in_tokens
        self.row["out_tokens"] += out_tokens
        self.row["cached_tokens"] += cached_tokens
        self.row["usd"] += usd

    def set(self, **fields: Any) -> None:
        json_fields = ("columns", "rows_sample", "widget", "warnings")
        for key, value in fields.items():
            if key in json_fields and not isinstance(value, str):
                value = json.dumps(value, default=str)
            self.row[key] = value

    def __enter__(self) -> "RunRecorder":
        return self

    def __exit__(self, exc_type, exc, tb) -> bool:
        self.row["seconds"] = round(time.perf_counter() - self._t0, 3)
        if exc is not None:
            self.row["outcome"] = "error"
            self.row["failure_kind"] = type(exc).__name__
            self.row["failure_note"] = str(exc)[:500]
        self.save()
        return False  # never swallow the exception

    def save(self) -> None:
        cols = ", ".join(self.row)
        marks = ", ".join("?" for _ in self.row)
        with connect(self.path) as conn:
            conn.execute(f"INSERT OR REPLACE INTO runs ({cols}) VALUES ({marks})",
                         tuple(self.row.values()))
            conn.executemany(
                "INSERT OR REPLACE INTO steps (run_id, idx, name, status, detail, seconds)"
                " VALUES (?,?,?,?,?,?)",
                [(self.run_id, i, *s) for i, s in enumerate(self.steps)],
            )
