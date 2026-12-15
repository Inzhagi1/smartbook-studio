"""ISBN metadata lookup for SmartBook Studio (Zotero Magic Wand: Open Library + Google Books)."""

from __future__ import annotations

import json
import re
import urllib.error
import urllib.parse
import urllib.request


def normalize_isbn(raw: str) -> str:
    clean = re.sub(r"[^0-9Xx]", "", (raw or "").strip()).upper()
    if len(clean) in (10, 13):
        return clean
    return ""


def _fetch_json(url: str, timeout: int = 8) -> dict | None:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "SmartBookStudio/1.0 (+desktop Zotero+AI reader)"},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except Exception:
        return None


def _query_open_library(isbn: str) -> dict:
    url = f"https://openlibrary.org/api/books?bibkeys=ISBN:{isbn}&format=json&jscmd=data"
    data = _fetch_json(url)
    info = (data or {}).get(f"ISBN:{isbn}") or {}
    if not info:
        return {}

    title = (info.get("title") or "").strip()
    subtitle = (info.get("subtitle") or "").strip()
    if subtitle and subtitle.lower() not in title.lower():
        title = f"{title}: {subtitle}" if title else subtitle

    authors = ", ".join(
        a.get("name", "").strip()
        for a in (info.get("authors") or [])
        if a.get("name")
    )
    publishers = ", ".join(
        p.get("name", "").strip()
        for p in (info.get("publishers") or [])
        if p.get("name")
    )
    pub_date = str(info.get("publish_date") or "")
    m_yr = re.search(r"(19\d\d|20\d\d)", pub_date)
    year = m_yr.group(1) if m_yr else ""
    pages = int(info.get("number_of_pages") or 0)
    subjects = [s.get("name", "").strip() for s in (info.get("subjects") or []) if s.get("name")]

    return {
        "source": "Open Library",
        "title": title,
        "authors": authors,
        "publisher": publishers,
        "year": year,
        "total_pages": pages,
        "subjects": subjects[:6],
    }


def _query_google_books(isbn: str) -> dict:
    url = f"https://www.googleapis.com/books/v1/volumes?q=isbn:{urllib.parse.quote(isbn)}"
    data = _fetch_json(url)
    items = (data or {}).get("items") or []
    if not items:
        return {}
    vi = items[0].get("volumeInfo") or {}

    title = (vi.get("title") or "").strip()
    subtitle = (vi.get("subtitle") or "").strip()
    if subtitle and subtitle.lower() not in title.lower():
        title = f"{title}: {subtitle}" if title else subtitle

    authors = ", ".join(str(a).strip() for a in (vi.get("authors") or []) if str(a).strip())
    publisher = str(vi.get("publisher") or "").strip()
    pub_date = str(vi.get("publishedDate") or "")
    m_yr = re.search(r"(19\d\d|20\d\d)", pub_date)
    year = m_yr.group(1) if m_yr else ""
    pages = int(vi.get("pageCount") or 0)
    cats = [str(c).strip() for c in (vi.get("categories") or []) if str(c).strip()]

    return {
        "source": "Google Books",
        "title": title,
        "authors": authors,
        "publisher": publisher,
        "year": year,
        "total_pages": pages,
        "subjects": cats[:6],
    }


def _infer_category(subjects: list[str], title: str) -> str:
    joined = " ".join(subjects + [title]).lower()
    if "organic chemistry" in joined:
        return "شیمی آلی"
    if "chemistry" in joined:
        return "شیمی"
    if "physics" in joined:
        return "فیزیک"
    if "biology" in joined or "biochem" in joined:
        return "زیست‌شناسی / بیوشیمی"
    if "math" in joined:
        return "ریاضیات"
    if subjects:
        return subjects[0][:40]
    return "عمومی"


def lookup_isbn_metadata(raw_isbn: str) -> dict:
    isbn = normalize_isbn(raw_isbn)
    if not isbn:
        raise ValueError("کد ISBN معتبر نیست (باید ۱۰ یا ۱۳ رقم باشد).")

    ol = _query_open_library(isbn)
    gb = _query_google_books(isbn)

    if not ol and not gb:
        raise LookupError(f"اطلاعاتی برای ISBN {isbn} در Open Library و Google Books پیدا نشد.")

    title = re.sub(r"[\x00-\x1f\x7f]+", "", gb.get("title") or ol.get("title") or "").strip()
    authors = re.sub(r"[\x00-\x1f\x7f]+", "", gb.get("authors") or ol.get("authors") or "").strip()
    publisher = re.sub(r"[\x00-\x1f\x7f]+", "", gb.get("publisher") or ol.get("publisher") or "").strip()
    year = gb.get("year") or ol.get("year") or ""
    pages = max(int(gb.get("total_pages") or 0), int(ol.get("total_pages") or 0))

    raw_tags: list[str] = []
    seen_t = set()
    for t in (gb.get("subjects") or []) + (ol.get("subjects") or []):
        clean = re.split(r"[,;/]", t)[0].strip()
        if clean and len(clean) <= 32 and clean.lower() not in seen_t:
            seen_t.add(clean.lower())
            raw_tags.append(clean)
        if len(raw_tags) >= 5:
            break

    sources = [x["source"] for x in (gb, ol) if x]
    category = _infer_category(raw_tags, title)

    return {
        "isbn": isbn,
        "title": title,
        "authors": authors,
        "publisher": publisher,
        "year": year,
        "total_pages": pages,
        "category": category,
        "tags": raw_tags,
        "sources": sources,
    }
