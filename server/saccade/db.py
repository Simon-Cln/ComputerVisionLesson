"""SQLite : données de Simon (tentatives, exécutions, maîtrise, révisions). Schéma : docs/03-modele-donnees.md."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS attempt (
  id INTEGER PRIMARY KEY,
  exercise_id TEXT NOT NULL,
  concept_ids TEXT NOT NULL,           -- JSON list
  kind TEXT NOT NULL,                  -- check | review | restitution | answer
  started_at TEXT, ended_at TEXT NOT NULL,
  prediction TEXT, answer TEXT, code_ref TEXT,
  result TEXT NOT NULL CHECK (result IN ('pass','fail','partial','self_assessed')),
  evidence TEXT,                       -- JSON réel (sortie de check ou réponse vérifiée), jamais généré
  help_level_max INTEGER NOT NULL DEFAULT 0,
  error_tags TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE IF NOT EXISTS run (
  id INTEGER PRIMARY KEY,
  notebook_id TEXT NOT NULL, cell_id TEXT NOT NULL,
  started_at TEXT NOT NULL, duration_ms INTEGER,
  status TEXT NOT NULL CHECK (status IN ('ok','error','timeout','killed','running'))
);
CREATE TABLE IF NOT EXISTS notebook_version (
  id INTEGER PRIMARY KEY, notebook_id TEXT NOT NULL, path TEXT NOT NULL,
  sha256 TEXT NOT NULL, created_at TEXT NOT NULL, reason TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS mastery (
  concept_id TEXT PRIMARY KEY,
  state TEXT NOT NULL CHECK (state IN ('unseen','seen','helped','solo','transferred','review')),
  evidence_attempt_id INTEGER, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS mastery_event (
  id INTEGER PRIMARY KEY, concept_id TEXT NOT NULL, from_state TEXT NOT NULL, to_state TEXT NOT NULL,
  attempt_id INTEGER, reason TEXT, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS review (
  id INTEGER PRIMARY KEY, concept_id TEXT NOT NULL, exercise_id TEXT NOT NULL,
  due_on TEXT NOT NULL, kind TEXT NOT NULL, done_attempt_id INTEGER,
  UNIQUE (concept_id, exercise_id, due_on)
);
CREATE TABLE IF NOT EXISTS prediction (
  id INTEGER PRIMARY KEY, context_ref TEXT NOT NULL UNIQUE, text TEXT NOT NULL,
  created_at TEXT NOT NULL, revealed_at TEXT
);
CREATE TABLE IF NOT EXISTS tutor_turn (
  id INTEGER PRIMARY KEY, session_id TEXT NOT NULL, context_ref TEXT, role TEXT NOT NULL,
  mode TEXT, help_level INTEGER, text TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS day_log (
  day INTEGER PRIMARY KEY, date TEXT, learn_minutes INTEGER DEFAULT 0, build_minutes INTEGER DEFAULT 0, notes TEXT
);
CREATE TABLE IF NOT EXISTS setting (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS qa_card (           -- « Rejoue » : une question posée à la chouette devient une carte de révision
  id INTEGER PRIMARY KEY, question TEXT NOT NULL, answer TEXT NOT NULL, context_ref TEXT,
  concept_ids TEXT NOT NULL DEFAULT '[]', source TEXT NOT NULL CHECK (source IN ('verified','generated','course')),
  restatement TEXT, restate_verdict TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS qa_review (
  id INTEGER PRIMARY KEY, card_id INTEGER NOT NULL REFERENCES qa_card(id) ON DELETE CASCADE,
  due_on TEXT NOT NULL, done_at TEXT, result TEXT CHECK (result IN ('ok','again')), answer TEXT,
  UNIQUE (card_id, due_on)
);
"""

TABLES = ["attempt", "run", "notebook_version", "mastery", "mastery_event", "review",
          "prediction", "tutor_turn", "day_log", "setting", "qa_card", "qa_review"]


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def connect(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    conn.executescript(SCHEMA)
    return conn


def rows(cur) -> list[dict]:
    out = []
    for r in cur.fetchall():
        d = dict(r)
        for k in ("concept_ids", "evidence", "error_tags"):
            if k in d and isinstance(d[k], str):
                try:
                    d[k] = json.loads(d[k])
                except json.JSONDecodeError:
                    pass
        out.append(d)
    return out


def export_all(conn: sqlite3.Connection) -> dict:
    return {t: rows(conn.execute(f"SELECT * FROM {t}")) for t in TABLES}
