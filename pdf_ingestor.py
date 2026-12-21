"""Universal Hybrid PDF Ingestor for SmartBook Studio (works on any scientific/academic PDF)."""

from __future__ import annotations

import base64
import html as html_lib
import json
import os
import re
import threading
import time
import urllib.request
import uuid
from pathlib import Path
import pymupdf

import db

_ENV_PATH = Path(__file__).resolve().parent / ".env"


def _load_gemini_key_for_ingest() -> str:
    env_k = (os.environ.get("GEMINI_API_KEY") or "").strip()
    if env_k:
        return env_k
    if not _ENV_PATH.exists():
        return ""
    try:
        for raw in _ENV_PATH.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw.strip()
            if line.startswith("GEMINI_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    except OSError:
        pass
    return ""


def _try_convert_equation_image_to_latex(img_path: Path, w: int, h: int, api_key: str) -> str | None:
    """Convert short wide math equation crops into clean LaTeX using Gemini Vision.
    Leaves chemical structures, spectra, charts, and diagrams untouched as images."""
    if not api_key or h <= 0 or h > 95 or (w / max(1, h)) < 2.2 or not img_path.exists():
        return None
    try:
        b64 = base64.b64encode(img_path.read_bytes()).decode("ascii")
        body = {
            "model": "gemini-3.1-flash-lite",
            "input": [
                {
                    "type": "text",
                    "text": (
                        "If this image contains ONLY a mathematical or physical equation/formula "
                        "(NOT a chemical structure drawing, reaction scheme, spectrum, chart, or table), "
                        "reply ONLY with the exact LaTeX wrapped in $$...$$. "
                        "Otherwise reply EXACTLY: NOT_FORMULA"
                    ),
                },
                {"type": "image", "data": b64, "mime_type": "image/png"},
            ],
            "generation_config": {"max_output_tokens": 256},
        }
        req = urllib.request.Request(
            "https://generativelanguage.googleapis.com/v1beta/interactions",
            data=json.dumps(body).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": api_key,
                "Api-Revision": "2026-05-20",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        texts = []
        for step in data.get("steps") or []:
            if step.get("type") == "model_output":
                for item in step.get("content") or []:
                    if item.get("type") == "text" and item.get("text"):
                        texts.append(item["text"])
        if not texts:
            for item in data.get("outputs") or []:
                if item.get("type") == "text" and item.get("text"):
                    texts.append(item["text"])
        out = "\n".join(texts).strip()
        if not out or "NOT_FORMULA" in out.upper():
            return None
        if not (out.startswith("$$") and out.endswith("$$")):
            m = re.search(r"\$\$.+?\$\$", out, re.S)
            if not m:
                return None
            out = m.group(0).strip()
        return out
    except Exception:
        return None

INGEST_JOBS: dict[str, dict] = {}
JOBS_LOCK = threading.Lock()


def _sanitize_slug(name: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "_", name).strip("_").lower()
    return (slug[:24] or "book") + "_" + uuid.uuid4().hex[:6]


def _make_bibtex(book_id: str, title: str, authors: str, year: str, publisher: str, isbn: str = "") -> str:
    first_auth = re.sub(r"[^a-zA-Z0-9]", "", (authors or "author").split()[0].lower()) or "book"
    yr = re.sub(r"[^0-9]", "", str(year or ""))[:4] or time.strftime("%Y")
    key = f"{first_auth}{yr}_{book_id[-4:]}"
    extra_isbn = f",\n  isbn={{{isbn}}}" if isbn else ""
    return (
        f"@book{{{key},\n"
        f"  title={{{title}}},\n"
        f"  author={{{authors or 'Unknown'}}},\n"
        f"  year={{{yr}}},\n"
        f"  publisher={{{publisher or 'Imported PDF'}}}"
        f"{extra_isbn}\n"
        f"}}"
    )


_COMMON_OCR_TYPOS = (
    (re.compile(r"\b((?:a|bi|tri|poly|hetero|macro|mono|di)?)cychc\b", re.I), r"\1cyclic"),
    (re.compile(r"\b((?:a|bi|tri|poly|hetero|macro|mono|di)?cyc)Hc\b"), r"\1lic"),
    (re.compile(r"\bvisuaHzed\b"), "visualized"),
    (re.compile(r"\bcoupHng\b"), "coupling"),
    (re.compile(r"\bsimpHfying\b"), "simplifying"),
    (re.compile(r"\bspHtting\b"), "splitting"),
    (re.compile(r"\bspHt\b"), "split"),
    (re.compile(r"\bAppHcation\b"), "Application"),
    (re.compile(r"\bappHcation\b"), "application"),
    (re.compile(r"\bUnpubHshed\b"), "Unpublished"),
    (re.compile(r"\bakeady\b"), "already"),
    (re.compile(r"\bequiUbrium\b"), "equilibrium"),
    (re.compile(r"\bcoupUng(s?)\b"), r"coupling\1"),
    (re.compile(r"\bcycUc\b"), "cyclic"),
    (re.compile(r"\ballyUc\b"), "allylic"),
    (re.compile(r"\bally\s+lie\b"), "allylic"),
    (re.compile(r"\bAlly\s+lie\b"), "Allylic"),
    (re.compile(r"\b((?:a|bi|tri|poly|hetero|macro|mono|di)?cyc)\s+lie\b"), r"\1lic"),
    (re.compile(r"\b((?:homo|benzo)*norbo)m([a-z]*)\b", re.I), r"\1rn\2"),
    (re.compile(r"\b(?:a|o)\s+and\s+TT\b"), "σ and π"),
    (re.compile(r"\bTT-\s*(electron|bond|orbital|system|contribution|cloud|overlap|density|interaction|delocal)"), r"π-\1"),
    (re.compile(r"\bTT\s+(contribution|electron|electrons|bond|bonds|orbital|orbitals|system|systems|cloud|overlap|density|interaction)"), r"π \1"),
    (re.compile(r"\b7r-(bond|electron|orbital|system|substituent|delocal|cloud|ring)"), r"π-\1"),
    (re.compile(r"\bintelUgence\b"), "intelligence"),
    (re.compile(r"\bprobabiUty\b"), "probability"),
    (re.compile(r"\bappUed\b"), "applied"),
    (re.compile(r"\btrans-wiciml\b"), "trans-vicinal"),
    (re.compile(r"\bbenzonorbom(ene|adiene)\b"), r"benzonorborn\1"),
    (re.compile(r"\bvalence angle 6 \(HCC\)"), "valence angle θ (HCC)"),
    (re.compile(r"\(\s*/\?cc\s*\)"), "(RCC)"),
    (re.compile(r"\bCDCI3\b"), "CDCl3"),
    (re.compile(r"\bCHCI3\b"), "CHCl3"),
    (re.compile(r"\bCH2CI2\b"), "CH2Cl2"),
    (re.compile(r"\bCCI4\b"), "CCl4"),
    (re.compile(r"\bF,\s*CI,\s*Br\b"), "F, Cl, Br"),
    (re.compile(r"\bjcy-plane\b"), "xy-plane"),
    (re.compile(r"\bJQH\b"), "JCH"),
    (re.compile(r"\b2nl\s*\+\s*1\b"), "2nI + 1"),
    (re.compile(r"\bA[56]/7\b"), "Δδ/J"),
    (re.compile(r"\bA8/J\b"), "Δδ/J"),
    (re.compile(r"\b77/([24])\s+pulse\b"), r"π/\1 pulse"),
    (re.compile(r"(?:^|(?<=[\s(=]))/(HD|HH|ab|bb|AB|CH)\b"), r"J\1"),
    (re.compile(r"(?<=[\s(=])/-(modulated|resolved|coupling)\b"), r"J-\1"),
    (re.compile(r"(?<=[\s(=])/-propyl\b"), "i-propyl"),
    (re.compile(r"(?<=[\s(=])/-(axis|direction)\b"), r"y′-\1"),
    (re.compile(r"\bspin quantum number\s+/\b"), "spin quantum number I"),
    (re.compile(r"\bmagnetic moment\s+/(?:x|i|JL|A)\b"), "magnetic moment μ"),
    (re.compile(r"\b(?:jm|JJL|JUL)\b"), "μ"),
    (re.compile(r"\b7(?=,\s+gyromagnetic)\b"), "γ"),
    (re.compile(r"\by(?=\s+(?:is|of)\s+the\s+gyromagnetic)\b"), "γ"),
    (re.compile(r"\bHQ\b"), "H₀"),
    (re.compile(r"\((?:OQ|WQ)\b"), "ω₀"),
    (re.compile(r"\bcoj\b"), "ω₁"),
    (re.compile(r"\bTT(?=\s+pulse\b)"), "π"),
    (re.compile(r"\b(\d?)7r(?=/[24]\s+pulse\b)"), r"\1π"),
    (re.compile(r"\bP-diketones\b"), "β-diketones"),
)


def _clean_shared_ocr(s: str) -> str:
    """Apply common ligature, hyphen, OCR typo, and punctuation fixes."""
    for lig, rep in (("\ufb00", "ff"), ("\ufb01", "fi"), ("\ufb02", "fl"), ("\ufb03", "ffi"), ("\ufb04", "ffl")):
        s = re.sub(rf"{lig}\s*", rep, s)
    for pat, rep in _COMMON_OCR_TYPOS:
        s = pat.sub(rep, s)
    s = re.sub(r"\b([A-Za-z]{1,5})\s+([äöüéèêàáíìîóòôúùûçñ])\s+([a-z]{2,})", r"\1\2\3", s)
    s = re.sub(r"(?<=[A-Za-z0-9])\s+-\s+(?=(?:and|or)\b)", "- ", s)
    s = re.sub(r"(?<=[A-Za-z])-(?=\s+[a-z])", "", s)
    s = re.sub(r"\s+([,.;:!?])", r"\1", s)
    s = re.sub(r"([(\[‘“])\s+", r"\1", s)
    s = re.sub(r"\s+([)\]’”])", r"\1", s)
    s = re.sub(r"\s*°\s*C\b", " °C", s)
    s = re.sub(r"\u2212\s+(\d)", "\u2212\\1", s)
    return s


def _clean_text(s: str) -> str:
    """Normalize PDF extraction ligatures, chemical hyphens, accents, and punctuation spacing."""
    if not s:
        return ""
    s = _clean_shared_ocr(s)
    s = re.sub(r"(\d)\s+°\b", r"\1°", s)
    s = re.sub(r"\bp\s+K\s*a(H?)\b", r"pKa\1", s)
    s = re.sub(r"\b(1|2|13|15|19|31)\s+(H|C|N|F|P)\s+(NMR|spectrum|spectra|spectroscopy|chemical|shifts?|signals?)\b", r"\1\2 \3", s)
    s = re.sub(r" {2,}", " ", s)
    return s.strip()


def _clean_html_fragments(html_str: str) -> str:
    """Clean extracted inline HTML without altering tags."""
    if not html_str:
        return ""
    html_str = _clean_shared_ocr(html_str)
    html_str = re.sub(r"\b(?:a|o)\s+and(\s*(?:<em>\s*)?)TT(\s*(?:</em>)?)", r"σ and\1π\2", html_str)
    html_str = re.sub(r"(</(?:sup|sub|strong|em)>)\s+([,.;:!?)’”])", r"\1\2", html_str)
    html_str = re.sub(r"([A-Za-z0-9)\]])\s+(<sub>[^<]+</sub>)", r"\1\2", html_str)
    html_str = re.sub(r"(sp)\s+(<sup>[123]</sup>)", r"\1\2", html_str)
    html_str = re.sub(r"(<sup>(?:1|2|13|15|19|31)</sup>)\s+([HCNFP]\b)", r"\1\2", html_str)
    html_str = re.sub(r" {2,}", " ", html_str)
    return html_str.strip()


def _detect_chapters(doc: pymupdf.Document) -> list[dict]:
    n_pages = len(doc)
    toc = doc.get_toc(simple=True) or []
    cleaned: list[tuple[str, int]] = []
    for target_lvl in (1, 2, 3):
        entries = [(t.strip(), p) for lvl, t, p in toc if lvl == target_lvl and 1 <= p <= n_pages and t.strip()]
        cand: list[tuple[str, int]] = []
        for title, page_num in entries:
            if not cand or page_num > cand[-1][1]:
                cand.append((title, page_num))
        if len(cand) >= 2:
            cleaned = cand
            break

    if len(cleaned) >= 2:
        romans = ("I", "II", "III", "IV", "V", "VI", "VII", "VIII")
        front_idx = 0
        chapters = []
        if cleaned[0][1] > 2:
            chapters.append({
                "id": "ch00",
                "num": "0",
                "title": "Front Matter & Preface",
                "start": 1,
                "end": cleaned[0][1] - 1,
            })
        for idx, (raw_title, s_page) in enumerate(cleaned):
            e_page = cleaned[idx + 1][1] - 1 if idx + 1 < len(cleaned) else n_pages
            e_page = max(s_page, e_page)
            cid = f"ch{idx + 1:02d}"
            ctitle = _clean_text(raw_title)
            m_num = re.match(r"^(?:Chapter\s+|Ch\.?\s*)?(\d+)\s*[:.\-]\s*(.+)$", ctitle, re.I)
            if m_num:
                num_str = m_num.group(1)
                clean_title = m_num.group(2).strip() or ctitle
            elif ctitle.lower().startswith("index"):
                num_str = "Idx"
                clean_title = ctitle
            elif idx > 0 and re.search(r"\b(references|bibliography|appendi)", ctitle, re.I):
                num_str = "Refs"
                clean_title = ctitle
            else:
                num_str = romans[front_idx] if front_idx < len(romans) else str(idx + 1)
                front_idx += 1
                clean_title = ctitle
            chapters.append({
                "id": cid,
                "num": num_str,
                "title": clean_title[:120],
                "start": s_page,
                "end": e_page,
            })
        return chapters

    # Fallback: split cleanly into chunks of up to 45 pages
    chunk_size = 45
    chapters = []
    idx = 1
    for start in range(1, n_pages + 1, chunk_size):
        end = min(n_pages, start + chunk_size - 1)
        chapters.append({
            "id": f"ch{idx:02d}",
            "num": str(idx),
            "title": f"Part {idx} (Pages {start}–{end})" if n_pages > chunk_size else "Full Document",
            "start": start,
            "end": end,
        })
        idx += 1
    return chapters


def _format_spans(spans: list[dict], base_sz: float) -> tuple[str, str]:
    normal_ys = [
        float(sp.get("origin", (0, 0))[1])
        for sp in spans
        if (sp.get("text") or "").strip() and float(sp.get("size") or base_sz) >= base_sz * 0.85
    ]
    if normal_ys:
        s_ys = sorted(normal_ys)
        line_y = s_ys[len(s_ys) // 2]
    else:
        line_y = float(spans[0].get("origin", (0, 0))[1]) if spans else 0.0

    plain_parts = []
    html_parts = []
    for sp in spans:
        txt = sp.get("text") or ""
        if not txt:
            continue
        for lig, rep in (("\ufb00", "ff"), ("\ufb01", "fi"), ("\ufb02", "fl"), ("\ufb03", "ffi"), ("\ufb04", "ffl")):
            txt = re.sub(rf"{lig}\s*", rep, txt)
        sz = float(sp.get("size") or base_sz)
        flags = int(sp.get("flags") or 0)
        is_bold = bool(flags & 16) or "bold" in (sp.get("font") or "").lower()
        is_italic = bool(flags & 2) or "italic" in (sp.get("font") or "").lower() or "oblique" in (sp.get("font") or "").lower()
        origin_y = float(sp.get("origin", (0, line_y))[1])
        dy = origin_y - line_y

        is_script_sz = sz <= base_sz * 0.78 and 0 < len(txt.strip()) <= 8
        is_sup = (bool(flags & 1) and len(txt.strip()) <= 8) or (is_script_sz and dy <= -0.9)
        is_sub = (not is_sup) and is_script_sz and dy >= 0.7

        if is_sup:
            core = html_lib.escape(txt.strip())
            lead = " " if txt.startswith(" ") and html_parts and not html_parts[-1].endswith(" ") else ""
            trail = " " if txt.endswith(" ") else ""
            html_parts.append(f"{lead}<sup>{core}</sup>{trail}")
        elif is_sub:
            core = html_lib.escape(txt.strip())
            html_parts.append(f"<sub>{core}</sub>")
        else:
            safe = html_lib.escape(txt)
            if is_bold and is_italic:
                html_parts.append(f"<strong><em>{safe}</em></strong>")
            elif is_bold:
                html_parts.append(f"<strong>{safe}</strong>")
            elif is_italic:
                html_parts.append(f"<em>{safe}</em>")
            else:
                html_parts.append(safe)
        plain_parts.append(txt)

    return "".join(plain_parts), "".join(html_parts)


def _find_graphic_regions(page: pymupdf.Page, text_dict: dict) -> list[dict]:
    """Combine raster images, vector drawing clusters, and horizontal-rule table bands into cropped regions."""
    pw, ph = page.rect.width, page.rect.height
    raw_rects: list[tuple[str, pymupdf.Rect]] = []
    h_rules: list[pymupdf.Rect] = []

    # 1. Embedded raster images
    try:
        for img_info in page.get_images(full=True):
            xref = img_info[0]
            for r in page.get_image_rects(xref):
                if r.width >= 35 and r.height >= 24 and not (r.width > pw * 0.96 and r.height > ph * 0.96):
                    raw_rects.append(("graphic", r))
    except Exception:
        pass

    # 2. Vector drawing regions & horizontal table rules
    try:
        drawings = page.get_drawings()
        vec_boxes: list[pymupdf.Rect] = []
        for d in drawings:
            r = pymupdf.Rect(d["rect"])
            if r.height <= 3.5 and r.width >= pw * 0.35 and 36 < r.y0 < ph - 32:
                h_rules.append(pymupdf.Rect(r))
                continue
            if r.width < 2 and r.height < 2:
                continue
            if r.y0 < 36 or r.y1 > ph - 32:
                continue
            if r.width > pw * 0.92 and r.height < 4:
                continue
            vec_boxes.append(r)

        clusters: list[pymupdf.Rect] = []
        for vb in vec_boxes:
            expanded = pymupdf.Rect(vb.x0 - 14, vb.y0 - 12, vb.x1 + 14, vb.y1 + 12)
            merged_idx = -1
            for ci, cr in enumerate(clusters):
                if cr.intersects(expanded):
                    clusters[ci] = cr | vb
                    merged_idx = ci
                    break
            if merged_idx == -1:
                clusters.append(pymupdf.Rect(vb))

        changed = True
        while changed:
            changed = False
            out_c: list[pymupdf.Rect] = []
            for cr in clusters:
                exp = pymupdf.Rect(cr.x0 - 10, cr.y0 - 10, cr.x1 + 10, cr.y1 + 10)
                hit = False
                for oi, oc in enumerate(out_c):
                    if oc.intersects(exp):
                        out_c[oi] = oc | cr
                        hit = True
                        changed = True
                        break
                if not hit:
                    out_c.append(cr)
            clusters = out_c

        for cr in clusters:
            if cr.width >= 65 and cr.height >= 42:
                raw_rects.append(("graphic", cr))
    except Exception:
        pass

    # 3. Ruled Academic Tables (caption 'Table X.Y' + >=2 horizontal vector rules below it)
    caption_blocks: list[tuple[pymupdf.Rect, str]] = []
    table_cap_blocks: list[pymupdf.Rect] = []
    for b in text_dict.get("blocks") or []:
        if b.get("type") != 0:
            continue
        txt = _clean_text(" ".join(sp["text"] for ln in b["lines"] for sp in ln["spans"]))
        if re.match(r"^(Table|Fig\.|Figure|Scheme|Chart|جدول|شکل|نمودار)\s+\d+", txt, re.I):
            br = pymupdf.Rect(b["bbox"])
            caption_blocks.append((br, txt))
            if re.match(r"^(Table|جدول)\s+\d+", txt, re.I):
                table_cap_blocks.append(br)

    table_cap_blocks.sort(key=lambda r: r.y0)
    h_rules.sort(key=lambda r: r.y0)
    if len(h_rules) >= 2 and table_cap_blocks:
        for ti, cr in enumerate(table_cap_blocks):
            next_y = table_cap_blocks[ti + 1].y0 if ti + 1 < len(table_cap_blocks) else ph
            t_rules = [hr for hr in h_rules if cr.y1 - 3 <= hr.y0 < next_y]
            if len(t_rules) >= 2:
                rx0 = min(hr.x0 for hr in t_rules)
                rx1 = max(hr.x1 for hr in t_rules)
                ry0 = t_rules[0].y0
                ry1 = t_rules[-1].y1
                if ry1 - ry0 >= 30:
                    raw_rects.append(("table", pymupdf.Rect(rx0, ry0, rx1, ry1)))

    if not raw_rects:
        return []

    # Merge overlapping raw_rects of the same kind
    merged: list[tuple[str, pymupdf.Rect]] = []
    for kind, r in sorted(raw_rects, key=lambda x: x[1].y0):
        exp = pymupdf.Rect(r.x0 - 12, r.y0 - 10, r.x1 + 12, r.y1 + 10)
        hit = False
        for i, (mkind, mr) in enumerate(merged):
            if mkind == kind and mr.intersects(exp):
                merged[i] = (mkind, mr | r)
                hit = True
                break
        if not hit:
            merged.append((kind, pymupdf.Rect(r)))

    # Absorb any vector/raster graphic enclosed by or overlapping a ruled table band
    # so chemical structures/diagrams inside a table never split the table into 2 images.
    tables_only = [mr for mkind, mr in merged if mkind == "table"]
    if tables_only:
        absorbed: list[tuple[str, pymupdf.Rect]] = []
        table_idx_map: list[pymupdf.Rect] = [pymupdf.Rect(t) for t in tables_only]
        for mkind, mr in merged:
            if mkind == "table":
                continue
            matched_ti = -1
            for ti, tr in enumerate(table_idx_map):
                exp_t = pymupdf.Rect(tr.x0 - 16, tr.y0 - 10, tr.x1 + 16, tr.y1 + 10)
                if mr.intersects(exp_t):
                    table_idx_map[ti] = tr | mr
                    matched_ti = ti
                    break
            if matched_ti == -1:
                absorbed.append((mkind, mr))
        merged = [("table", tr) for tr in table_idx_map] + absorbed
        merged.sort(key=lambda x: x[1].y0)

    out = []
    for kind, mr in merged:
        if kind != "table":
            for cr, ctxt in caption_blocks:
                if abs(cr.y0 - mr.y1) < 55 or abs(mr.y0 - cr.y1) < 55:
                    if re.match(r"^(Table|جدول)\b", ctxt, re.I):
                        kind = "table"
                    break
        pad_y_top = 1.5 if kind == "table" else 6.0
        pad_y_bot = 6.0
        pad_x = 8.0 if kind == "table" else 14.0
        pad_r = pymupdf.Rect(
            max(16.0, mr.x0 - pad_x),
            max(28.0, mr.y0 - pad_y_top),
            min(pw - 16.0, mr.x1 + pad_x),
            min(ph - 22.0, mr.y1 + pad_y_bot),
        )
        if pad_r.width >= 50 and pad_r.height >= 36:
            out.append({"kind": kind, "rect": pad_r})
    return out


def ingest_pdf(
    pdf_path: Path,
    title: str = "",
    authors: str = "",
    year: str = "",
    publisher: str = "",
    isbn: str = "",
    category: str = "عمومی",
    collections: list[str] | None = None,
    tags: list[str] | None = None,
    existing_book_id: str = "",
    job_id: str | None = None,
) -> dict:
    if not pdf_path.exists():
        raise FileNotFoundError(f"فایل PDF پیدا نشد: {pdf_path}")

    doc = pymupdf.open(str(pdf_path))
    meta = doc.metadata or {}

    final_title = (title or meta.get("title") or pdf_path.stem.replace("_", " ")).strip()
    if len(final_title) < 3:
        final_title = pdf_path.stem.replace("_", " ")
    final_authors = (authors or meta.get("author") or "نامشخص").strip()
    raw_date = str(meta.get("creationDate") or "")
    m_yr = re.search(r"(19\d\d|20\d\d)", raw_date)
    final_year = (year or (m_yr.group(1) if m_yr else "")).strip()
    final_pub = (publisher or meta.get("producer") or "").strip()

    book_id = existing_book_id.strip() or _sanitize_slug(final_title)
    bdir = db.BOOKS_DIR / book_id
    ch_dir = bdir / "chapters"
    gr_dir = bdir / "graphics"
    ch_dir.mkdir(parents=True, exist_ok=True)
    gr_dir.mkdir(parents=True, exist_ok=True)

    chapters = _detect_chapters(doc)
    n_pages = len(doc)
    bibtex = _make_bibtex(book_id, final_title, final_authors, final_year, final_pub, isbn=isbn)

    # Register book immediately in DB as 'processing' so UI shows live progress
    db.upsert_book({
        "id": book_id,
        "title": final_title,
        "authors": final_authors,
        "year": final_year,
        "publisher": final_pub,
        "isbn": isbn,
        "category": category or "عمومی",
        "tags": tags or [],
        "collections": collections or [],
        "pdf_path": str(pdf_path),
        "total_pages": n_pages,
        "total_chapters": len(chapters),
        "status": "processing",
        "status_note": "در حال استخراج خودکار صفحات و شکل‌ها...",
        "bibtex": bibtex,
    })

    if job_id:
        with JOBS_LOCK:
            INGEST_JOBS[job_id] = {
                "job_id": job_id,
                "book_id": book_id,
                "title": final_title,
                "status": "processing",
                "progress": 5,
                "message": f"شروع پردازش {n_pages} صفحه...",
            }

    scale = 200.0 / 72.0  # 200 DPI crisp publication-grade crops
    mat = pymupdf.Matrix(scale, scale)
    book_index_chapters = []
    total_blocks = 0
    total_graphics = 0
    pages_done = 0

    try:
        for ch in chapters:
            cid = ch["id"]
            cnum = ch["num"]
            ctitle = ch["title"]
            ch_g_dir = gr_dir / cid
            ch_g_dir.mkdir(parents=True, exist_ok=True)

            blocks_out = []
            toc_items = []
            ch_g_count = 0
            blk_counter = 0
            cur_section = ctitle

            def add_block(kind: str, page_no: int, plain: str, html_str: str, sec: str, img_src: str = "", w: int = 0, h: int = 0):
                nonlocal blk_counter
                blk_counter += 1
                bid_str = f"{cid}_b_{blk_counter:04d}"
                rec = {
                    "id": bid_str,
                    "kind": kind,
                    "section": sec,
                    "book_page": page_no,
                    "pdf_page": page_no,
                    "text": plain,
                    "html": html_str,
                }
                if img_src:
                    rec["img"] = img_src
                    if w and h:
                        rec["w"] = w
                        rec["h"] = h
                blocks_out.append(rec)
                if kind in ("h2", "h3"):
                    toc_items.append({"id": bid_str, "kind": kind, "title": plain, "page": page_no})

            for pno in range(ch["start"], ch["end"] + 1):
                page = doc[pno - 1]
                pw, ph = page.rect.width, page.rect.height
                text_dict = page.get_text("dict")
                g_regions = _find_graphic_regions(page, text_dict)

                graphic_slots = []
                for gi, gr in enumerate(g_regions, 1):
                    rect = gr["rect"]
                    fname = f"p{pno:04d}_{gi}.png"
                    out_png = ch_g_dir / fname
                    pix = page.get_pixmap(matrix=mat, clip=rect, alpha=False)
                    pix.save(str(out_png))
                    ch_g_count += 1
                    graphic_slots.append({
                        "kind": gr["kind"],
                        "x0": rect.x0,
                        "x1": rect.x1,
                        "y0": rect.y0,
                        "y1": rect.y1,
                        "img": f"graphics/{cid}/{fname}",
                        "w": round(pix.width / scale),
                        "h": round(pix.height / scale),
                    })

                def _line_is_bold_heading(ln: dict) -> tuple[bool, str]:
                    sps = [sp for sp in ln.get("spans") or [] if (sp.get("text") or "").strip()]
                    if not sps:
                        return False, ""
                    txt_l = _clean_text("".join(sp["text"] for sp in sps))
                    if not re.match(r"^(?:\d+\.\d+(?:\.\d+)*|P\.\d+)\.?\s+\S+", txt_l):
                        return False, ""
                    main_sps = [sp for sp in sps if float(sp.get("size") or 10) >= 8.5]
                    if not main_sps:
                        return False, ""
                    all_bold = all(
                        bool(int(sp.get("flags") or 0) & 16) or "bold" in (sp.get("font") or "").lower()
                        for sp in main_sps
                    )
                    if not all_bold:
                        return False, ""
                    lvl = "h3" if re.match(r"^\d+\.\d+\.\d+\b", txt_l) else "h2"
                    return True, lvl

                def _join_lines(lns: list[dict]) -> tuple[str, str, float, bool]:
                    l_pls, l_hts, szs = [], [], []
                    all_bold = True
                    for ln in lns:
                        sp_sz = [sp["size"] for sp in ln["spans"] if sp["text"].strip()]
                        base_sz = sum(sp_sz) / len(sp_sz) if sp_sz else 10.5
                        szs.extend(sp_sz)
                        for sp in ln["spans"]:
                            if sp["text"].strip() and float(sp.get("size") or 10) >= 8.5:
                                if not (bool(int(sp.get("flags") or 0) & 16) or "bold" in (sp.get("font") or "").lower()):
                                    all_bold = False
                        pl, ht = _format_spans(ln["spans"], base_sz)
                        if pl.strip():
                            l_pls.append(pl.strip())
                            l_hts.append(ht.strip())
                    jp, jh = "", ""
                    is_caption_start = False
                    for idx_l, (lp, lh) in enumerate(zip(l_pls, l_hts)):
                        if idx_l == 0:
                            is_caption_start = bool(re.match(r"^(?:Table|Tables|Fig\.|Figure|Figures|Scheme|Chart|جدول|شکل|نمودار)\s+\d+", lp, re.I))
                        if jp.endswith("-") and not jp.endswith(" -") and lp and lp[0].islower():
                            jp = jp[:-1] + lp
                            jh = jh[:-1] + lh
                        elif (
                            jp
                            and not is_caption_start
                            and re.match(r"^\((?:[a-h]|[1-9]\d?|i{1,3}|iv|vi{0,3})\)\s+\S", lp)
                        ):
                            jp = f"{jp}\n{lp}".strip()
                            jh = f"{jh}<br>{lh}".strip()
                        else:
                            jp = (jp + " " + lp).strip()
                            jh = (jh + " " + lh).strip()
                    avg = sum(szs) / len(szs) if szs else 10.5
                    return _clean_text(jp), _clean_html_fragments(jh), avg, all_bold

                page_items = []
                for b in text_dict.get("blocks") or []:
                    if b.get("type") != 0:
                        continue
                    br = pymupdf.Rect(b["bbox"])
                    if br.y1 < 34 or br.y0 > ph - 30:
                        continue

                    raw_preview = _clean_text(" ".join(sp["text"] for ln in b["lines"] for sp in ln["spans"]))
                    if not raw_preview or raw_preview.isdigit():
                        continue

                    # Skip running headers ('6 Heterocyclic Chemistry' / 'Chapter Title 13') and Blackwell footer
                    is_table_or_fig = bool(re.match(r"^(Table|Fig\.|Figure|Scheme|Chart|جدول|شکل|نمودار)\s+\d+", raw_preview, re.I))
                    if br.y1 < 56 and not is_table_or_fig and br.height < 16:
                        if "heterocyclic chemistry" in raw_preview.lower() or re.match(r"^.{3,95}\s+\d{1,3}$", raw_preview):
                            continue
                    if br.y0 > ph - 68 and ("blackwell publishing" in raw_preview.lower() or "john joule and keith mills" in raw_preview.lower()):
                        continue

                    # Skip text blocks contained inside cropped graphic/table bands (except captions outside table box)
                    inside_g = False
                    if not is_table_or_fig:
                        for gr in g_regions:
                            if br.intersects(gr["rect"]) and (br & gr["rect"]).get_area() > br.get_area() * 0.40:
                                inside_g = True
                                break
                    if inside_g:
                        continue

                    # Split inline section headings (e.g. '2.1 ...' / '2.1.1 ...' stacked above body paragraph in one block)
                    segments: list[tuple[str | None, list[dict], float]] = []
                    lines = b.get("lines") or []
                    li = 0
                    while li < len(lines):
                        is_hd, hd_lvl = _line_is_bold_heading(lines[li])
                        if is_hd:
                            hd_lns = [lines[li]]
                            ly = float(lines[li]["bbox"][1])
                            li += 1
                            segments.append((hd_lvl, hd_lns, ly))
                        else:
                            para_lns = []
                            ly = float(lines[li]["bbox"][1])
                            while li < len(lines):
                                nxt_hd, _ = _line_is_bold_heading(lines[li])
                                if nxt_hd:
                                    break
                                para_lns.append(lines[li])
                                li += 1
                            segments.append((None, para_lns, ly))

                    for forced_kind, seg_lns, seg_y0 in segments:
                        j_plain, j_html, avg_sz, is_all_bold = _join_lines(seg_lns)
                        if not j_plain or j_plain.isdigit():
                            continue

                        kind = forced_kind or "para"
                        new_sec = None
                        if forced_kind in ("h2", "h3"):
                            new_sec = j_plain
                        elif avg_sz >= 15.0 or (pno == ch["start"] and ctitle.lower() in j_plain.lower() and len(j_plain) < 120):
                            kind = "h1"
                        elif (
                            re.match(r"^(Table|Tables|Fig\.|Figure|Figures|Scheme|Chart|جدول|شکل|نمودار)\s+\d+", j_plain, re.I)
                            and not re.match(
                                r"^(?:Table|Tables|Fig\.|Figure|Figures|Scheme|Chart)\s+\d+(?:\.\d+)?[a-z]?"
                                r"(?:\.\s+(?:At|In|As|When|If|The|From|However|Therefore|Because|Since)\b"
                                r"|\s+(?:corresponds?|shows?|show|illustrates?|illustrate|gives?|give|presents?|present|"
                                r"represents?|represent|displays?|display|compares?|compare|lists?|list|summarizes?|summarize|"
                                r"contains?|contain|indicates?|indicate|demonstrates?|demonstrate|clearly|also|is|are|was|were|can|may|has|have)\b)",
                                j_plain,
                                re.I,
                            )
                        ):
                            kind = "caption"
                        elif (
                            is_all_bold
                            and avg_sz <= 9.6
                            and br.x0 >= 68
                            and br.x1 <= pw - 68
                            and len(j_plain) <= 130
                            and any(0 <= seg_y0 - gs["y1"] <= 28 for gs in graphic_slots)
                        ):
                            kind = "caption"
                        elif re.match(r"^\d+\.\d+\.\d+\.?\s+\S+", j_plain) and len(j_plain) < 125:
                            kind = "h3"
                            new_sec = j_plain
                        elif (
                            re.match(r"^\d+\.\d+\.?\s+[A-Z\u0600-\u06FF]", j_plain)
                            and not re.match(
                                r"^\d+(?:\.\d+)?\s*(?:Hz|MHz|kHz|ppm|ppb|nm|cm|mm|mol|kcal|kJ|eV|mg|kg|mL|g|L|s|K|%|in|of|for|at|and|or|to|the|with)\b",
                                j_plain,
                                re.I,
                            )
                            and len(j_plain) < 120
                        ) or (
                            avg_sz >= 13.0
                            and len(j_plain) < 120
                            and not re.match(r"^[\d\s.,+\-±/()%HzppmJcH=<>]+$", j_plain)
                        ):
                            kind = "h2"
                            new_sec = j_plain
                        elif 11.4 <= avg_sz < 13.0 and len(j_plain) < 110 and is_all_bold:
                            kind = "h3"
                            new_sec = j_plain
                        elif br.y0 > ph * 0.80 and avg_sz < 8.8:
                            kind = "footnote"

                        # Merge multi-line large H1 title blocks on chapter openings
                        if (
                            kind == "h1"
                            and page_items
                            and page_items[-1][1] == "h1"
                            and abs(seg_y0 - page_items[-1][0]) < 36
                            and avg_sz >= 18.0
                        ):
                            prev = page_items[-1]
                            page_items[-1] = (
                                prev[0],
                                "h1",
                                f"{prev[2]} {j_plain}".strip(),
                                f"{prev[3]} {j_html}".strip(),
                                prev[4],
                                "",
                                0,
                                0,
                                min(prev[8], br.x0),
                                max(prev[9], br.x1),
                            )
                        else:
                            page_items.append((seg_y0, kind, j_plain, j_html, new_sec, "", 0, 0, br.x0, br.x1))

                gemini_key_cache = _load_gemini_key_for_ingest() if graphic_slots else ""
                for gs in graphic_slots:
                    eq_latex = None
                    if gs["kind"] != "table" and gemini_key_cache:
                        img_abs = book_dir / gs["img"]
                        eq_latex = _try_convert_equation_image_to_latex(img_abs, gs["w"], gs["h"], gemini_key_cache)
                        if eq_latex:
                            try:
                                img_abs.unlink(missing_ok=True)
                            except OSError:
                                pass
                    if eq_latex:
                        safe_eq = html_lib.escape(eq_latex)
                        page_items.append((gs["y0"], "para", eq_latex, safe_eq, None, "", 0, 0, gs["x0"], gs["x1"]))
                    else:
                        desc = f"[Table on p. {pno}]" if gs["kind"] == "table" else f"[Figure / Diagram on p. {pno}]"
                        page_items.append((gs["y0"], gs["kind"], desc, "", None, gs["img"], gs["w"], gs["h"], gs["x0"], gs["x1"]))

                # Detect two-column reading order (left column top-to-bottom BEFORE right column top-to-bottom)
                mid_x = pw * 0.49
                left_items = [it for it in page_items if it[9] <= mid_x + 12 and it[8] < pw * 0.44]
                right_items = [it for it in page_items if it[8] >= mid_x - 10 and it[9] > pw * 0.54]
                if len(left_items) >= 2 and len(right_items) >= 2:
                    col_y_start = min(min(it[0] for it in left_items), min(it[0] for it in right_items)) - 4.0
                    top_band = sorted([it for it in page_items if it not in left_items and it not in right_items and it[0] < col_y_start], key=lambda x: x[0])
                    bot_band = sorted([it for it in page_items if it not in left_items and it not in right_items and it[0] >= col_y_start], key=lambda x: x[0])
                    ordered_items = (
                        top_band
                        + sorted(left_items, key=lambda x: x[0])
                        + sorted(right_items, key=lambda x: x[0])
                        + bot_band
                    )
                else:
                    ordered_items = sorted(page_items, key=lambda x: x[0])

                add_block("page_sep", pno, f"Page {pno}", f"PDF Page {pno}", cur_section)
                for _, k, pl, ht, nsec, isrc, iw, ih, _, _ in ordered_items:
                    if nsec:
                        cur_section = nsec
                    add_block(k, pno, pl, ht, cur_section, img_src=isrc, w=iw, h=ih)

                pages_done += 1
                if job_id and pages_done % 5 == 0:
                    pct = min(92, 5 + int((pages_done / max(1, n_pages)) * 85))
                    with JOBS_LOCK:
                        INGEST_JOBS[job_id]["progress"] = pct
                        INGEST_JOBS[job_id]["message"] = f"پردازش صفحه {pages_done} از {n_pages}..."

            (ch_dir / f"{cid}.json").write_text(
                json.dumps({"id": cid, "num": cnum, "title": ctitle, "blocks": blocks_out}, ensure_ascii=False),
                encoding="utf-8",
            )
            book_index_chapters.append({
                "id": cid,
                "num": cnum,
                "title": ctitle,
                "pdf_start": ch["start"],
                "pdf_end": ch["end"],
                "block_count": len(blocks_out),
                "graphic_count": ch_g_count,
                "toc": toc_items,
            })
            total_blocks += len(blocks_out)
            total_graphics += ch_g_count

        (bdir / "book_index.json").write_text(
            json.dumps(
                {
                    "book_id": book_id,
                    "book_title": final_title,
                    "authors": final_authors,
                    "chapters": book_index_chapters,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )

        if job_id:
            with JOBS_LOCK:
                INGEST_JOBS[job_id]["progress"] = 96
                INGEST_JOBS[job_id]["message"] = "در حال ایندکس جستجوی سراسری..."

        db.reindex_book_fts(book_id, final_title)
        updated = db.update_book_fields(
            book_id,
            {
                "total_pages": n_pages,
                "total_chapters": len(book_index_chapters),
                "total_blocks": total_blocks,
                "total_graphics": total_graphics,
                "status": "ready",
                "status_note": f"آماده مطالعه ({len(book_index_chapters)} فصل، {total_graphics} شکل/جدول)",
            },
        )
        if job_id:
            with JOBS_LOCK:
                INGEST_JOBS[job_id]["status"] = "done"
                INGEST_JOBS[job_id]["progress"] = 100
                INGEST_JOBS[job_id]["book"] = updated
                INGEST_JOBS[job_id]["message"] = "کتاب با موفقیت به کتابخانه اضافه شد!"
        return updated or {"id": book_id}
    except Exception as e:
        db.update_book_fields(book_id, {"status": "error", "status_note": str(e)[:200]})
        if job_id:
            with JOBS_LOCK:
                INGEST_JOBS[job_id]["status"] = "error"
                INGEST_JOBS[job_id]["message"] = str(e)
        raise
    finally:
        doc.close()


def start_async_ingest(**kwargs) -> dict:
    job_id = "job_" + uuid.uuid4().hex[:8]
    with JOBS_LOCK:
        INGEST_JOBS[job_id] = {
            "job_id": job_id,
            "book_id": "",
            "status": "queued",
            "progress": 1,
            "message": "در حال آماده‌سازی فایل PDF...",
        }
    t = threading.Thread(target=ingest_pdf, kwargs={**kwargs, "job_id": job_id}, daemon=True)
    t.start()
    return INGEST_JOBS[job_id]
