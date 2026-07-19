"""SQLite storage for study materials, quizzes, and chat history."""

import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path

DB_PATH = Path(__file__).parent / "data" / "study.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    extracted_text TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    page_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    config TEXT NOT NULL,
    questions TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
"""


@contextmanager
def get_db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    with get_db() as db:
        db.executescript(SCHEMA)


def create_material(title: str, subject: str, extracted_text: str, summary: str, page_count: int) -> int:
    with get_db() as db:
        cur = db.execute(
            "INSERT INTO materials (title, subject, extracted_text, summary, page_count) VALUES (?, ?, ?, ?, ?)",
            (title, subject, extracted_text, summary, page_count),
        )
        return cur.lastrowid


def list_materials() -> list[dict]:
    with get_db() as db:
        rows = db.execute(
            "SELECT id, title, subject, summary, page_count, created_at FROM materials ORDER BY id DESC"
        ).fetchall()
        return [dict(r) for r in rows]


def get_material(material_id: int) -> dict | None:
    with get_db() as db:
        row = db.execute("SELECT * FROM materials WHERE id = ?", (material_id,)).fetchone()
        return dict(row) if row else None


def delete_material(material_id: int) -> bool:
    with get_db() as db:
        cur = db.execute("DELETE FROM materials WHERE id = ?", (material_id,))
        return cur.rowcount > 0


def create_quiz(material_id: int, config: dict, questions: list) -> int:
    with get_db() as db:
        cur = db.execute(
            "INSERT INTO quizzes (material_id, config, questions) VALUES (?, ?, ?)",
            (material_id, json.dumps(config), json.dumps(questions)),
        )
        return cur.lastrowid


def list_quizzes(material_id: int) -> list[dict]:
    with get_db() as db:
        rows = db.execute(
            "SELECT id, material_id, config, questions, created_at FROM quizzes WHERE material_id = ? ORDER BY id DESC",
            (material_id,),
        ).fetchall()
        return [
            {**dict(r), "config": json.loads(r["config"]), "questions": json.loads(r["questions"])}
            for r in rows
        ]


def add_chat_message(material_id: int, role: str, content: str) -> None:
    with get_db() as db:
        db.execute(
            "INSERT INTO chat_messages (material_id, role, content) VALUES (?, ?, ?)",
            (material_id, role, content),
        )


def get_chat_history(material_id: int) -> list[dict]:
    with get_db() as db:
        rows = db.execute(
            "SELECT role, content, created_at FROM chat_messages WHERE material_id = ? ORDER BY id",
            (material_id,),
        ).fetchall()
        return [dict(r) for r in rows]


def clear_chat_history(material_id: int) -> None:
    with get_db() as db:
        db.execute("DELETE FROM chat_messages WHERE material_id = ?", (material_id,))
