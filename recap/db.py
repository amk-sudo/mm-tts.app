import sqlite3
import threading
import time
import uuid
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    credits INTEGER NOT NULL DEFAULT 0,
    created_at REAL NOT NULL,
    decided_at REAL,
    decided_by TEXT
);
CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    credits INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at REAL NOT NULL,
    paid_at REAL,
    provider_ref TEXT
);
CREATE TABLE IF NOT EXISTS usage (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    chars INTEGER NOT NULL,
    credits INTEGER NOT NULL,
    voice TEXT,
    seconds REAL,
    created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS outbox (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    user_id TEXT,
    payload TEXT,
    decision TEXT,
    created_at REAL NOT NULL,
    decided_at REAL,
    decided_by TEXT
);
"""


class Store:
    def __init__(self, path: Path | str):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._db = sqlite3.connect(str(self.path), check_same_thread=False)
        self._db.row_factory = sqlite3.Row
        with self._lock:
            self._db.executescript(SCHEMA)
            self._db.commit()

    # users -----------------------------------------------------------------
    def request_access(self, email: str, name: str, note: str) -> dict:
        email = email.strip().lower()
        now = time.time()
        with self._lock:
            row = self._db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
            if row is not None:
                return dict(row)
            user_id = uuid.uuid4().hex[:16]
            self._db.execute(
                "INSERT INTO users (id, email, name, note, status, credits, created_at)"
                " VALUES (?, ?, ?, ?, 'pending', 0, ?)",
                (user_id, email, name.strip(), note.strip(), now),
            )
            self._db.commit()
            return dict(self._db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())

    def user(self, user_id: str) -> dict | None:
        with self._lock:
            row = self._db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return dict(row) if row else None

    def user_by_email(self, email: str) -> dict | None:
        with self._lock:
            row = self._db.execute(
                "SELECT * FROM users WHERE email = ?", (email.strip().lower(),)
            ).fetchone()
            return dict(row) if row else None

    def decide(self, user_id: str, approved: bool, by: str) -> dict | None:
        with self._lock:
            self._db.execute(
                "UPDATE users SET status = ?, decided_at = ?, decided_by = ? WHERE id = ?",
                ("approved" if approved else "rejected", time.time(), by, user_id),
            )
            self._db.commit()
        return self.user(user_id)

    def add_credits(self, user_id: str, amount: int) -> None:
        with self._lock:
            self._db.execute(
                "UPDATE users SET credits = credits + ? WHERE id = ?", (amount, user_id)
            )
            self._db.commit()

    # orders ----------------------------------------------------------------
    def create_order(self, user_id: str, plan: dict) -> dict:
        order_id = uuid.uuid4().hex[:12]
        now = time.time()
        with self._lock:
            self._db.execute(
                "INSERT INTO orders (id, user_id, plan_id, amount_cents, credits, status, created_at)"
                " VALUES (?, ?, ?, ?, ?, 'pending', ?)",
                (order_id, user_id, plan["id"], plan["price_cents"], plan["credits"], now),
            )
            self._db.commit()
            row = self._db.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
            return dict(row)

    def order(self, order_id: str) -> dict | None:
        with self._lock:
            row = self._db.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
            return dict(row) if row else None

    def mark_paid(self, order_id: str, provider_ref: str) -> dict | None:
        now = time.time()
        with self._lock:
            self._db.execute(
                "UPDATE orders SET status = 'paid', paid_at = ?, provider_ref = ?"
                " WHERE id = ? AND status = 'pending'",
                (now, provider_ref, order_id),
            )
            self._db.commit()
            row = self._db.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
        if row is None:
            return None
        order = dict(row)
        if order["status"] == "paid":
            self.add_credits(order["user_id"], order["credits"])
        return order

    def orders_for(self, user_id: str) -> list[dict]:
        with self._lock:
            rows = self._db.execute(
                "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC", (user_id,)
            ).fetchall()
            return [dict(r) for r in rows]

    # usage -----------------------------------------------------------------
    def record_usage(self, user_id: str, chars: int, credits: int, voice: str, seconds: float) -> None:
        with self._lock:
            self._db.execute(
                "INSERT INTO usage (user_id, chars, credits, voice, seconds, created_at)"
                " VALUES (?, ?, ?, ?, ?, ?)",
                (user_id, chars, credits, voice, seconds, time.time()),
            )
            self._db.execute(
                "UPDATE users SET credits = MAX(credits - ?, 0) WHERE id = ?", (credits, user_id)
            )
            self._db.commit()

    def usage_for(self, user_id: str, limit: int = 10) -> list[dict]:
        with self._lock:
            rows = self._db.execute(
                "SELECT * FROM usage WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
                (user_id, limit),
            ).fetchall()
            return [dict(r) for r in rows]

    # telegram outbox -------------------------------------------------------
    def enqueue(self, kind: str, user_id: str, payload: str) -> dict:
        item_id = uuid.uuid4().hex[:10]
        with self._lock:
            self._db.execute(
                "INSERT INTO outbox (id, kind, user_id, payload, created_at) VALUES (?, ?, ?, ?, ?)",
                (item_id, kind, user_id, payload, time.time()),
            )
            self._db.commit()
            row = self._db.execute("SELECT * FROM outbox WHERE id = ?", (item_id,)).fetchone()
            return dict(row)

    def outbox(self, limit: int = 20) -> list[dict]:
        with self._lock:
            rows = self._db.execute(
                "SELECT * FROM outbox ORDER BY created_at DESC LIMIT ?", (limit,)
            ).fetchall()
            return [dict(r) for r in rows]

    def outbox_item(self, item_id: str) -> dict | None:
        with self._lock:
            row = self._db.execute("SELECT * FROM outbox WHERE id = ?", (item_id,)).fetchone()
            return dict(row) if row else None

    def decide_outbox(self, item_id: str, decision: str, by: str) -> dict | None:
        with self._lock:
            self._db.execute(
                "UPDATE outbox SET decision = ?, decided_at = ?, decided_by = ? WHERE id = ?",
                (decision, time.time(), by, item_id),
            )
            self._db.commit()
        return self.outbox_item(item_id)
