"""SQLite + FTS5 persistence layer for SmartBook Studio (Zotero + AI Library)."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
import uuid
from datetime import datetime
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "library.db"
BACKUPS_DIR = BASE_DIR / "backups"
BOOKS_DIR = BASE_DIR / "books"
INBOX_PATH = BASE_DIR / "antigravity_inbox.json"

DB_LOCK = threading.RLock()

DEFAULT_PROFILE = {
    "total_chats": 0,
    "studied_chapters": {},
    "mastered_concepts": [],
    "already_explained": [],
    "focus_areas": [],
    "preferred_style": "توضیح شفاف و گام‌به‌گام به فارسی روان با حفظ اصطلاحات انگلیسی علمی",
    "recent_summary": "",
    "last_updated": 0,
}

COVER_PALETTE = [
    "#2563eb", "#4f46e5", "#0d9488", "#059669",
    "#d97706", "#dc2626", "#7c3aed", "#0284c7",
]


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), timeout=30, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=30000;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def backup_db(max_keep: int = 5, min_interval_sec: int = 86400) -> Path | None:
    """Create a safe online SQLite backup (keeps the latest `max_keep` copies)."""
    if not DB_PATH.exists():
        return None
    BACKUPS_DIR.mkdir(parents=True, exist_ok=True)
    existing = sorted(BACKUPS_DIR.glob("library_*.db"), key=lambda p: p.stat().st_mtime, reverse=True)
    if min_interval_sec > 0 and existing:
        if (time.time() - existing[0].stat().st_mtime) < min_interval_sec:
            return existing[0]
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    dest = BACKUPS_DIR / f"library_{stamp}.db"
    with DB_LOCK:
        src_conn = get_conn()
        dst_conn = sqlite3.connect(str(dest))
        try:
            src_conn.backup(dst_conn)
        finally:
            dst_conn.close()
            src_conn.close()
    for old in sorted(BACKUPS_DIR.glob("library_*.db"), key=lambda p: p.stat().st_mtime, reverse=True)[max_keep:]:
        try:
            old.unlink()
        except OSError:
            pass
    return dest


def init_db() -> None:
    BOOKS_DIR.mkdir(parents=True, exist_ok=True)
    with DB_LOCK:
        conn = get_conn()
        try:
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS books (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    authors TEXT DEFAULT '',
                    year TEXT DEFAULT '',
                    publisher TEXT DEFAULT '',
                    isbn TEXT DEFAULT '',
                    category TEXT DEFAULT 'عمومی',
                    tags_json TEXT DEFAULT '[]',
                    pdf_path TEXT DEFAULT '',
                    total_pages INTEGER DEFAULT 0,
                    total_chapters INTEGER DEFAULT 0,
                    total_blocks INTEGER DEFAULT 0,
                    total_graphics INTEGER DEFAULT 0,
                    status TEXT DEFAULT 'ready',
                    status_note TEXT DEFAULT '',
                    starred INTEGER DEFAULT 0,
                    progress_chapter_id TEXT DEFAULT '',
                    progress_block_id TEXT DEFAULT '',
                    progress_pct REAL DEFAULT 0.0,
                    study_seconds INTEGER DEFAULT 0,
                    last_studied_at INTEGER DEFAULT 0,
                    bibtex TEXT DEFAULT '',
                    cover_color TEXT DEFAULT '#2563eb',
                    created_at INTEGER DEFAULT 0,
                    updated_at INTEGER DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS collections (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL UNIQUE,
                    icon TEXT DEFAULT '📁',
                    created_at INTEGER DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS book_collections (
                    book_id TEXT NOT NULL,
                    collection_id TEXT NOT NULL,
                    PRIMARY KEY (book_id, collection_id),
                    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE,
                    FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS highlights (
                    id TEXT PRIMARY KEY,
                    book_id TEXT NOT NULL,
                    chapter_id TEXT NOT NULL,
                    chapter_title TEXT DEFAULT '',
                    block_id TEXT NOT NULL,
                    book_page TEXT DEFAULT '',
                    section TEXT DEFAULT '',
                    selected_text TEXT NOT NULL,
                    color TEXT DEFAULT 'yellow',
                    note_text TEXT DEFAULT '',
                    created_at INTEGER DEFAULT 0,
                    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS notes (
                    id TEXT PRIMARY KEY,
                    book_id TEXT DEFAULT '',
                    book_title TEXT DEFAULT '',
                    chapter_id TEXT DEFAULT '',
                    chapter_title TEXT DEFAULT '',
                    block_id TEXT DEFAULT '',
                    book_page TEXT DEFAULT '',
                    section TEXT DEFAULT '',
                    quote TEXT DEFAULT '',
                    question TEXT DEFAULT '',
                    answer TEXT DEFAULT '',
                    created_at INTEGER DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS chat_memory (
                    id TEXT PRIMARY KEY,
                    ts INTEGER NOT NULL,
                    date TEXT NOT NULL,
                    book_id TEXT DEFAULT '',
                    book_title TEXT DEFAULT '',
                    chapter_id TEXT DEFAULT '',
                    chapter_title TEXT DEFAULT '',
                    block_id TEXT DEFAULT '',
                    book_page TEXT DEFAULT '',
                    section TEXT DEFAULT '',
                    mode TEXT DEFAULT 'custom',
                    selected_text TEXT DEFAULT '',
                    reply_to_quote TEXT DEFAULT '',
                    question TEXT DEFAULT '',
                    covered_gist TEXT DEFAULT '',
                    answer TEXT DEFAULT '',
                    model TEXT DEFAULT '',
                    task_class TEXT DEFAULT '',
                    embedding_json TEXT DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS kv_store (
                    key TEXT PRIMARY KEY,
                    val_json TEXT NOT NULL
                );

                CREATE VIRTUAL TABLE IF NOT EXISTS book_blocks_fts USING fts5(
                    book_id UNINDEXED,
                    book_title UNINDEXED,
                    chapter_id UNINDEXED,
                    chapter_num UNINDEXED,
                    chapter_title UNINDEXED,
                    block_id UNINDEXED,
                    book_page,
                    section,
                    text_content
                );

                CREATE INDEX IF NOT EXISTS idx_chat_memory_book_ts ON chat_memory(book_id, ts DESC);
                CREATE INDEX IF NOT EXISTS idx_chat_memory_ts ON chat_memory(ts DESC);
                CREATE INDEX IF NOT EXISTS idx_highlights_book_ch ON highlights(book_id, chapter_id);
                CREATE INDEX IF NOT EXISTS idx_notes_book_created ON notes(book_id, created_at DESC);
                """
            )
            # Safe schema migrations for existing databases
            existing_cols = {r[1] for r in conn.execute("PRAGMA table_info(books)").fetchall()}
            if "study_seconds" not in existing_cols:
                conn.execute("ALTER TABLE books ADD COLUMN study_seconds INTEGER DEFAULT 0")
            if "last_studied_at" not in existing_cols:
                conn.execute("ALTER TABLE books ADD COLUMN last_studied_at INTEGER DEFAULT 0")
            # Ensure default collection exists
            now = int(time.time())
            conn.execute(
                "INSERT OR IGNORE INTO collections (id, name, icon, created_at) VALUES (?, ?, ?, ?)",
                ("col_orgchem", "شیمی آلی", "🧪", now),
            )
            conn.commit()
        finally:
            conn.close()
    try:
        backup_db(max_keep=5, min_interval_sec=86400)
    except Exception:
        pass


def _row_to_book(r: sqlite3.Row, col_map: dict[str, list[str]]) -> dict:
    d = dict(r)
    try:
        d["tags"] = json.loads(d.pop("tags_json") or "[]")
    except Exception:
        d["tags"] = []
    d["collections"] = col_map.get(d["id"], [])
    d["study_seconds"] = int(d.get("study_seconds") or 0)
    d["last_studied_at"] = int(d.get("last_studied_at") or 0)
    return d


def list_collections() -> list[dict]:
    with DB_LOCK:
        conn = get_conn()
        try:
            rows = conn.execute(
                """
                SELECT c.id, c.name, c.icon, c.created_at,
                       COUNT(bc.book_id) AS book_count
                FROM collections c
                LEFT JOIN book_collections bc ON c.id = bc.collection_id
                GROUP BY c.id
                ORDER BY c.created_at ASC
                """
            ).fetchall()
            return [dict(r) for r in rows]
        finally:
            conn.close()


def create_collection(name: str, icon: str = "📁") -> dict:
    clean = (name or "").strip()
    if not clean:
        raise ValueError("نام کالکشن خالی است")
    cid = "col_" + uuid.uuid4().hex[:8]
    now = int(time.time())
    with DB_LOCK:
        conn = get_conn()
        try:
            existing = conn.execute("SELECT id, name, icon, created_at FROM collections WHERE name = ?", (clean,)).fetchone()
            if existing:
                return dict(existing)
            conn.execute(
                "INSERT INTO collections (id, name, icon, created_at) VALUES (?, ?, ?, ?)",
                (cid, clean, icon or "📁", now),
            )
            conn.commit()
            return {"id": cid, "name": clean, "icon": icon or "📁", "created_at": now, "book_count": 0}
        finally:
            conn.close()


def list_books() -> list[dict]:
    with DB_LOCK:
        conn = get_conn()
        try:
            bc_rows = conn.execute("SELECT book_id, collection_id FROM book_collections").fetchall()
            col_map: dict[str, list[str]] = {}
            for r in bc_rows:
                col_map.setdefault(r["book_id"], []).append(r["collection_id"])
            rows = conn.execute("SELECT * FROM books ORDER BY updated_at DESC, created_at DESC").fetchall()
            return [_row_to_book(r, col_map) for r in rows]
        finally:
            conn.close()


def get_book(book_id: str) -> dict | None:
    with DB_LOCK:
        conn = get_conn()
        try:
            r = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
            if not r:
                return None
            bc = conn.execute("SELECT collection_id FROM book_collections WHERE book_id = ?", (book_id,)).fetchall()
            return _row_to_book(r, {book_id: [x["collection_id"] for x in bc]})
        finally:
            conn.close()


def upsert_book(data: dict) -> dict:
    now = int(time.time())
    bid = data.get("id") or ("book_" + uuid.uuid4().hex[:8])
    tags = data.get("tags")
    if isinstance(tags, str):
        tags = [t.strip() for t in tags.split(",") if t.strip()]
    tags_json = json.dumps(tags if isinstance(tags, list) else [], ensure_ascii=False)
    color = data.get("cover_color") or COVER_PALETTE[abs(hash(bid)) % len(COVER_PALETTE)]

    with DB_LOCK:
        conn = get_conn()
        try:
            existing = conn.execute("SELECT id, created_at FROM books WHERE id = ?", (bid,)).fetchone()
            created_at = existing["created_at"] if existing else int(data.get("created_at") or now)
            conn.execute(
                """
                INSERT INTO books (
                    id, title, authors, year, publisher, isbn, category, tags_json,
                    pdf_path, total_pages, total_chapters, total_blocks, total_graphics,
                    status, status_note, starred, progress_chapter_id, progress_block_id,
                    progress_pct, bibtex, cover_color, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    title=excluded.title,
                    authors=excluded.authors,
                    year=excluded.year,
                    publisher=excluded.publisher,
                    isbn=excluded.isbn,
                    category=excluded.category,
                    tags_json=excluded.tags_json,
                    pdf_path=excluded.pdf_path,
                    total_pages=excluded.total_pages,
                    total_chapters=excluded.total_chapters,
                    total_blocks=excluded.total_blocks,
                    total_graphics=excluded.total_graphics,
                    status=excluded.status,
                    status_note=excluded.status_note,
                    starred=excluded.starred,
                    progress_chapter_id=excluded.progress_chapter_id,
                    progress_block_id=excluded.progress_block_id,
                    progress_pct=excluded.progress_pct,
                    bibtex=excluded.bibtex,
                    cover_color=excluded.cover_color,
                    updated_at=excluded.updated_at
                """,
                (
                    bid,
                    data.get("title", "Untitled Book"),
                    data.get("authors", ""),
                    str(data.get("year", "")),
                    data.get("publisher", ""),
                    data.get("isbn", ""),
                    data.get("category", "عمومی"),
                    tags_json,
                    data.get("pdf_path", ""),
                    int(data.get("total_pages") or 0),
                    int(data.get("total_chapters") or 0),
                    int(data.get("total_blocks") or 0),
                    int(data.get("total_graphics") or 0),
                    data.get("status", "ready"),
                    data.get("status_note", ""),
                    int(data.get("starred") or 0),
                    data.get("progress_chapter_id", ""),
                    data.get("progress_block_id", ""),
                    float(data.get("progress_pct") or 0.0),
                    data.get("bibtex", ""),
                    color,
                    created_at,
                    now,
                ),
            )
            if "collections" in data and isinstance(data["collections"], list):
                conn.execute("DELETE FROM book_collections WHERE book_id = ?", (bid,))
                for cid in data["collections"]:
                    conn.execute(
                        "INSERT OR IGNORE INTO book_collections (book_id, collection_id) VALUES (?, ?)",
                        (bid, cid),
                    )
            conn.commit()
        finally:
            conn.close()
    return get_book(bid)  # type: ignore[return-value]


def update_book_fields(book_id: str, updates: dict) -> dict | None:
    cur = get_book(book_id)
    if not cur:
        return None
    merged = dict(cur)
    for k in (
        "title", "authors", "year", "publisher", "isbn", "category",
        "tags", "status", "status_note", "starred",
        "progress_chapter_id", "progress_block_id", "progress_pct",
        "bibtex", "collections", "total_chapters", "total_blocks", "total_graphics", "total_pages",
    ):
        if k in updates:
            merged[k] = updates[k]
    return upsert_book(merged)


def add_study_seconds(book_id: str, delta_seconds: int) -> int:
    """Accumulate active reading duration (seconds) for a book and return total."""
    clean_bid = (book_id or "").strip()
    if not clean_bid:
        return 0
    try:
        delta = int(delta_seconds)
    except (TypeError, ValueError):
        delta = 0
    delta = max(0, min(delta, 300))
    now = int(time.time())
    with DB_LOCK:
        conn = get_conn()
        try:
            if delta > 0:
                conn.execute(
                    """
                    UPDATE books
                    SET study_seconds = COALESCE(study_seconds, 0) + ?,
                        last_studied_at = ?
                    WHERE id = ?
                    """,
                    (delta, now, clean_bid),
                )
                conn.commit()
            row = conn.execute(
                "SELECT COALESCE(study_seconds, 0) AS s FROM books WHERE id = ?",
                (clean_bid,),
            ).fetchone()
            return int(row["s"]) if row else 0
        finally:
            conn.close()


def delete_book(book_id: str) -> None:
    with DB_LOCK:
        conn = get_conn()
        try:
            conn.execute("DELETE FROM book_blocks_fts WHERE book_id = ?", (book_id,))
            conn.execute("DELETE FROM books WHERE id = ?", (book_id,))
            conn.commit()
        finally:
            conn.close()


def reindex_book_fts(book_id: str, book_title: str | None = None) -> int:
    bdir = BOOKS_DIR / book_id
    idx_file = bdir / "book_index.json"
    ch_dir = bdir / "chapters"
    if not idx_file.exists() or not ch_dir.exists():
        return 0
    idx_data = json.loads(idx_file.read_text(encoding="utf-8"))
    if not book_title:
        b_row = get_book(book_id)
        book_title = (b_row or {}).get("title") or idx_data.get("book_title") or book_id

    rows_to_insert = []
    for ch_meta in idx_data.get("chapters") or []:
        cid = ch_meta["id"]
        cnum = str(ch_meta.get("num", ""))
        ctitle = ch_meta.get("title", "")
        cfile = ch_dir / f"{cid}.json"
        if not cfile.exists():
            continue
        cdata = json.loads(cfile.read_text(encoding="utf-8"))
        for b in cdata.get("blocks") or []:
            if b.get("kind") == "page_sep":
                continue
            txt = (b.get("text") or "").strip()
            if not txt:
                continue
            rows_to_insert.append((
                book_id,
                book_title,
                cid,
                cnum,
                ctitle,
                b.get("id", ""),
                str(b.get("book_page", "")),
                b.get("section", ""),
                txt,
            ))

    with DB_LOCK:
        conn = get_conn()
        try:
            conn.execute("DELETE FROM book_blocks_fts WHERE book_id = ?", (book_id,))
            conn.executemany(
                """
                INSERT INTO book_blocks_fts (
                    book_id, book_title, chapter_id, chapter_num, chapter_title,
                    block_id, book_page, section, text_content
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                rows_to_insert,
            )
            conn.commit()
        finally:
            conn.close()
    return len(rows_to_insert)


def search_library_fts(query: str, book_id: str = "", limit: int = 50) -> list[dict]:
    q = (query or "").strip()
    if not q:
        return []
    with DB_LOCK:
        conn = get_conn()
        try:
            # Handle page-number lookup cleanly + weighted BM25 FTS5 tokenized match
            tokens = [t.strip('"\'*()') for t in q.replace("-", " ").split() if t.strip('"\'*()')]
            and_expr = " AND ".join(f'"{t}"*' for t in tokens[:6]) if tokens else f'"{q}"'
            or_expr = " OR ".join(f'"{t}"*' for t in tokens[:6]) if len(tokens) > 1 else ""
            where_extra = " AND book_id = ?" if book_id else ""

            def _run_fts(expr: str) -> list:
                params: list = [expr]
                if book_id:
                    params.append(book_id)
                params.append(limit)
                try:
                    return conn.execute(
                        f"""
                        SELECT book_id, book_title, chapter_id, chapter_num, chapter_title,
                               block_id, book_page, section, text_content
                        FROM book_blocks_fts
                        WHERE book_blocks_fts MATCH ? {where_extra}
                        ORDER BY bm25(book_blocks_fts, 0, 0, 0, 0, 0, 0, 4.0, 6.0, 1.0)
                        LIMIT ?
                        """,
                        params,
                    ).fetchall()
                except sqlite3.OperationalError:
                    return []

            results = []
            rows = _run_fts(and_expr)
            if not rows and or_expr:
                rows = _run_fts(or_expr)

            if not rows and q.isdigit():
                p2 = [q]
                if book_id:
                    p2.append(book_id)
                p2.append(limit)
                rows = conn.execute(
                    f"""
                    SELECT book_id, book_title, chapter_id, chapter_num, chapter_title,
                           block_id, book_page, section, text_content
                    FROM book_blocks_fts
                    WHERE book_page = ? {where_extra}
                    LIMIT ?
                    """,
                    p2,
                ).fetchall()

            ql = q.lower()
            for r in rows:
                txt = r["text_content"] or ""
                pos = txt.lower().find(ql)
                if pos != -1:
                    s = max(0, pos - 55)
                    e = min(len(txt), pos + len(q) + 95)
                    snip = ("..." if s > 0 else "") + txt[s:e] + ("..." if e < len(txt) else "")
                else:
                    snip = txt[:160] + ("..." if len(txt) > 160 else "")
                results.append({
                    "book_id": r["book_id"],
                    "book_title": r["book_title"],
                    "chapter_id": r["chapter_id"],
                    "chapter_num": r["chapter_num"],
                    "chapter_title": r["chapter_title"],
                    "block_id": r["block_id"],
                    "book_page": r["book_page"],
                    "section": r["section"],
                    "snippet": snip,
                })
            return results
        finally:
            conn.close()


# ---------------------------------------------------------------------------
# Highlights & Notes
# ---------------------------------------------------------------------------
def list_highlights(book_id: str, chapter_id: str = "") -> list[dict]:
    with DB_LOCK:
        conn = get_conn()
        try:
            if chapter_id:
                rows = conn.execute(
                    "SELECT * FROM highlights WHERE book_id = ? AND chapter_id = ? ORDER BY created_at DESC",
                    (book_id, chapter_id),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM highlights WHERE book_id = ? ORDER BY created_at DESC",
                    (book_id,),
                ).fetchall()
            return [dict(r) for r in rows]
        finally:
            conn.close()


def add_highlight(item: dict) -> dict:
    hid = "hl_" + uuid.uuid4().hex[:10]
    now = int(time.time())
    with DB_LOCK:
        conn = get_conn()
        try:
            conn.execute(
                """
                INSERT INTO highlights (
                    id, book_id, chapter_id, chapter_title, block_id,
                    book_page, section, selected_text, color, note_text, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    hid,
                    item.get("book_id", ""),
                    item.get("chapter_id", ""),
                    item.get("chapter_title", ""),
                    item.get("block_id", ""),
                    str(item.get("book_page", "")),
                    item.get("section", ""),
                    item.get("selected_text", ""),
                    item.get("color", "yellow"),
                    item.get("note_text", ""),
                    now,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM highlights WHERE id = ?", (hid,)).fetchone()
            return dict(row)
        finally:
            conn.close()


def delete_highlight(hid: str) -> None:
    with DB_LOCK:
        conn = get_conn()
        try:
            conn.execute("DELETE FROM highlights WHERE id = ?", (hid,))
            conn.commit()
        finally:
            conn.close()


def list_notes(book_id: str = "") -> list[dict]:
    with DB_LOCK:
        conn = get_conn()
        try:
            if book_id:
                rows = conn.execute(
                    "SELECT * FROM notes WHERE book_id = ? ORDER BY created_at DESC",
                    (book_id,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM notes ORDER BY created_at DESC").fetchall()
            return [dict(r) for r in rows]
        finally:
            conn.close()


def add_note(item: dict) -> dict:
    nid = item.get("id") or uuid.uuid4().hex[:10]
    now = int(item.get("created_at") or time.time())
    with DB_LOCK:
        conn = get_conn()
        try:
            conn.execute(
                """
                INSERT OR REPLACE INTO notes (
                    id, book_id, book_title, chapter_id, chapter_title,
                    block_id, book_page, section, quote, question, answer, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    nid,
                    item.get("book_id", ""),
                    item.get("book_title", ""),
                    item.get("chapter_id", ""),
                    item.get("chapter_title", ""),
                    item.get("block_id", ""),
                    str(item.get("book_page", "")),
                    item.get("section", ""),
                    item.get("quote", ""),
                    item.get("question", ""),
                    item.get("answer", ""),
                    now,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM notes WHERE id = ?", (nid,)).fetchone()
            return dict(row)
        finally:
            conn.close()


def delete_note(nid: str) -> None:
    with DB_LOCK:
        conn = get_conn()
        try:
            conn.execute("DELETE FROM notes WHERE id = ?", (nid,))
            conn.commit()
        finally:
            conn.close()


# ---------------------------------------------------------------------------
# KV store (learner_profile, quota_state) & Shared Chat Memory
# ---------------------------------------------------------------------------
def get_kv(key: str, default):
    with DB_LOCK:
        conn = get_conn()
        try:
            r = conn.execute("SELECT val_json FROM kv_store WHERE key = ?", (key,)).fetchone()
            if not r:
                return json.loads(json.dumps(default))
            return json.loads(r["val_json"])
        except Exception:
            return json.loads(json.dumps(default))
        finally:
            conn.close()


def set_kv(key: str, obj) -> None:
    with DB_LOCK:
        conn = get_conn()
        try:
            conn.execute(
                "INSERT OR REPLACE INTO kv_store (key, val_json) VALUES (?, ?)",
                (key, json.dumps(obj, ensure_ascii=False)),
            )
            conn.commit()
        finally:
            conn.close()


def insert_memory_row(rec: dict) -> None:
    emb_json = json.dumps(rec.get("embedding")) if rec.get("embedding") else ""
    with DB_LOCK:
        conn = get_conn()
        try:
            conn.execute(
                """
                INSERT OR REPLACE INTO chat_memory (
                    id, ts, date, book_id, book_title, chapter_id, chapter_title,
                    block_id, book_page, section, mode, selected_text, reply_to_quote,
                    question, covered_gist, answer, model, task_class, embedding_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    rec["id"],
                    int(rec["ts"]),
                    rec["date"],
                    rec.get("book_id", ""),
                    rec.get("book_title", ""),
                    rec.get("chapter_id", ""),
                    rec.get("chapter_title", ""),
                    rec.get("block_id", ""),
                    str(rec.get("book_page", "")),
                    rec.get("section", ""),
                    rec.get("mode", "custom"),
                    rec.get("selected_text", ""),
                    rec.get("reply_to_quote", ""),
                    rec.get("question", ""),
                    rec.get("covered_gist", ""),
                    rec.get("answer", ""),
                    rec.get("model", ""),
                    rec.get("task_class", ""),
                    emb_json,
                ),
            )
            conn.commit()
        finally:
            conn.close()


def load_all_memories(include_embeddings: bool = True, limit: int = 400) -> list[dict]:
    with DB_LOCK:
        conn = get_conn()
        try:
            cols = "*" if include_embeddings else (
                "id, ts, date, book_id, book_title, chapter_id, chapter_title, block_id, "
                "book_page, section, mode, selected_text, reply_to_quote, question, "
                "covered_gist, answer, model, task_class"
            )
            rows = conn.execute(
                f"SELECT {cols} FROM chat_memory ORDER BY ts DESC LIMIT ?",
                (limit,),
            ).fetchall()
            out = []
            for r in rows:
                d = dict(r)
                if include_embeddings:
                    ej = d.pop("embedding_json", "")
                    try:
                        d["embedding"] = json.loads(ej) if ej else None
                    except Exception:
                        d["embedding"] = None
                out.append(d)
            return out
        finally:
            conn.close()


def get_block_memories(book_id: str, block_id: str, limit: int = 8) -> list[dict]:
    if not block_id:
        return []
    with DB_LOCK:
        conn = get_conn()
        try:
            if book_id:
                rows = conn.execute(
                    """
                    SELECT id, ts, date, book_id, book_title, chapter_id, chapter_title,
                           block_id, book_page, section, mode, selected_text, reply_to_quote,
                           question, covered_gist, answer, model, task_class
                    FROM chat_memory
                    WHERE block_id = ? AND (book_id = ? OR book_id = '')
                    ORDER BY ts ASC
                    """,
                    (block_id, book_id),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT id, ts, date, book_id, book_title, chapter_id, chapter_title,
                           block_id, book_page, section, mode, selected_text, reply_to_quote,
                           question, covered_gist, answer, model, task_class
                    FROM chat_memory
                    WHERE block_id = ?
                    ORDER BY ts ASC
                    """,
                    (block_id,),
                ).fetchall()
            return [dict(r) for r in rows[-limit:]]
        finally:
            conn.close()


def delete_memory_entry(mem_id: str) -> None:
    with DB_LOCK:
        conn = get_conn()
        try:
            if mem_id == "__all__":
                conn.execute("DELETE FROM chat_memory")
                conn.commit()
                set_kv("learner_profile", dict(DEFAULT_PROFILE))
            else:
                conn.execute("DELETE FROM chat_memory WHERE id = ?", (mem_id,))
                conn.commit()
        finally:
            conn.close()


# ---------------------------------------------------------------------------
# Antigravity Handoff Inbox
# ---------------------------------------------------------------------------
def add_inbox_handoff(entry: dict) -> dict:
    with DB_LOCK:
        items = []
        if INBOX_PATH.exists():
            try:
                items = json.loads(INBOX_PATH.read_text(encoding="utf-8"))
                if not isinstance(items, list):
                    items = []
            except Exception:
                items = []
        rec = {
            "id": "agy_" + uuid.uuid4().hex[:8],
            "ts": int(time.time()),
            "date": time.strftime("%Y-%m-%d %H:%M"),
            "book_id": entry.get("book_id", ""),
            "book_title": entry.get("book_title", ""),
            "pdf_path": entry.get("pdf_path", ""),
            "tasks": entry.get("tasks") or [],
            "custom_note": entry.get("custom_note", ""),
            "status": "pending",
        }
        items.insert(0, rec)
        INBOX_PATH.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
        update_book_fields(rec["book_id"], {"status": "needs_agy", "status_note": rec["custom_note"] or "در انتظار بررسی توسط Antigravity"})
        return rec
