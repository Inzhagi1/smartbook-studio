"""One-time migration from standalone Carey & Sundberg reader into Zotero-style SmartBook Studio."""

from __future__ import annotations

import json
import shutil
from pathlib import Path
import sys

NEW_DIR = Path(__file__).resolve().parent
OLD_DIR = NEW_DIR.parent / "carey-sundberg-ch4-ai-reader"
sys.path.insert(0, str(NEW_DIR))

import db


def migrate() -> None:
    db.init_db()

    # 1. Copy .env and bundled font cleanly
    old_env = OLD_DIR / ".env"
    new_env = NEW_DIR / ".env"
    if old_env.exists() and not new_env.exists():
        shutil.copy2(old_env, new_env)

    fonts_dst = NEW_DIR / "web" / "fonts"
    fonts_dst.mkdir(parents=True, exist_ok=True)
    old_fonts = OLD_DIR / "web" / "fonts"
    if old_fonts.exists():
        for f in old_fonts.iterdir():
            if f.is_file():
                shutil.copy2(f, fonts_dst / f.name)

    # 2. Copy extracted Carey & Sundberg book assets into books/carey_sundberg_part_a/
    book_id = "carey_sundberg_part_a"
    bdir = db.BOOKS_DIR / book_id
    bdir.mkdir(parents=True, exist_ok=True)

    old_web = OLD_DIR / "web"
    if (old_web / "book_index.json").exists():
        shutil.copy2(old_web / "book_index.json", bdir / "book_index.json")
    if (old_web / "chapters").exists():
        dst_ch = bdir / "chapters"
        if dst_ch.exists():
            shutil.rmtree(dst_ch)
        shutil.copytree(old_web / "chapters", dst_ch)
    if (old_web / "graphics").exists():
        dst_gr = bdir / "graphics"
        if dst_gr.exists():
            shutil.rmtree(dst_gr)
        shutil.copytree(old_web / "graphics", dst_gr)

    idx_data = json.loads((bdir / "book_index.json").read_text(encoding="utf-8"))
    chapters = idx_data.get("chapters") or []
    total_blocks = sum(int(c.get("block_count") or 0) for c in chapters)
    total_graphics = sum(int(c.get("graphic_count") or 0) for c in chapters)

    pdf_path = r"C:\Education\Organic Chemistry\Advanced organic Chemistry part a carey.pdf"
    bibtex = (
        "@book{carey2007advanced,\n"
        "  title={Advanced Organic Chemistry, Part A: Structure and Mechanisms},\n"
        "  author={Carey, Francis A. and Sundberg, Richard J.},\n"
        "  edition={5th},\n"
        "  year={2007},\n"
        "  publisher={Springer}\n"
        "}"
    )

    db.upsert_book({
        "id": book_id,
        "title": "Advanced Organic Chemistry, Part A (5th Ed.)",
        "authors": "Francis A. Carey & Richard J. Sundberg",
        "year": "2007",
        "publisher": "Springer",
        "category": "شیمی آلی",
        "tags": ["شیمی آلی", "مکانیسم", "مرجع اصلی", "Carey & Sundberg"],
        "collections": ["col_orgchem"],
        "pdf_path": pdf_path,
        "total_pages": 1199,
        "total_chapters": len(chapters),
        "total_blocks": total_blocks,
        "total_graphics": total_graphics,
        "status": "agy_refined",
        "status_note": "استخراج و بهینه‌سازی‌شده با Antigravity (کل ۱۲ فصل + جداول و شکل‌های ۲۰۰ DPI)",
        "starred": 1,
        "progress_chapter_id": "ch04",
        "bibtex": bibtex,
        "cover_color": "#2563eb",
    })

    indexed_cnt = db.reindex_book_fts(book_id, "Advanced Organic Chemistry, Part A (5th Ed.)")
    print(f"Indexed {indexed_cnt} FTS blocks for {book_id}")

    # 3. Migrate notes.json
    old_notes = OLD_DIR / "notes.json"
    if old_notes.exists():
        try:
            notes = json.loads(old_notes.read_text(encoding="utf-8"))
            if isinstance(notes, list):
                for n in notes:
                    n.setdefault("book_id", book_id)
                    n.setdefault("book_title", "Advanced Organic Chemistry, Part A (5th Ed.)")
                    db.add_note(n)
                print(f"Migrated {len(notes)} notes.")
        except Exception as e:
            print("Notes migration skipped:", e)

    # 4. Migrate chat_memory.json
    old_mem = OLD_DIR / "chat_memory.json"
    if old_mem.exists():
        try:
            mems = json.loads(old_mem.read_text(encoding="utf-8"))
            if isinstance(mems, list):
                for m in mems:
                    m.setdefault("book_id", book_id)
                    m.setdefault("book_title", "Advanced Organic Chemistry, Part A (5th Ed.)")
                    db.insert_memory_row(m)
                print(f"Migrated {len(mems)} chat memories.")
        except Exception as e:
            print("Memory migration skipped:", e)

    # 5. Migrate learner_profile.json & quota_state.json
    old_prof = OLD_DIR / "learner_profile.json"
    if old_prof.exists():
        try:
            prof = json.loads(old_prof.read_text(encoding="utf-8"))
            merged = dict(db.DEFAULT_PROFILE)
            if isinstance(prof, dict):
                merged.update(prof)
            db.set_kv("learner_profile", merged)
            print("Migrated learner_profile.")
        except Exception as e:
            print("Profile migration skipped:", e)

    old_quota = OLD_DIR / "quota_state.json"
    if old_quota.exists():
        try:
            qs = json.loads(old_quota.read_text(encoding="utf-8"))
            if isinstance(qs, dict):
                db.set_kv("quota_state", qs)
                print("Migrated quota_state.")
        except Exception as e:
            print("Quota migration skipped:", e)


if __name__ == "__main__":
    migrate()
