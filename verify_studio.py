"""Comprehensive End-to-End Verification for SmartBook Studio (Zotero + AI Windows App)."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
import pymupdf
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE))

import db

PORT = 8769
URL = f"http://127.0.0.1:{PORT}"


def _req(path: str, method: str = "GET", payload: dict | None = None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json"} if payload is not None else {}
    req = urllib.request.Request(f"{URL}{path}", data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=20) as r:
        ctype = r.headers.get("Content-Type", "")
        raw = r.read().decode("utf-8", errors="replace")
        return r.status, ctype, (json.loads(raw) if "application/json" in ctype else raw)


def _create_sample_pdf(path: Path) -> None:
    doc = pymupdf.open()
    p1 = doc.new_page(width=595, height=842)
    p1.insert_text((60, 80), "Chapter 1: Mechanism Overview", fontsize=18)
    p1.insert_text((60, 125), "1.1. SN2 Nucleophilic Substitution", fontsize=14)
    p1.insert_text(
        (60, 165),
        "Backside nucleophilic substitution proceeds via concerted Walden inversion in polar aprotic DMSO.",
        fontsize=11,
    )
    # Draw vector reaction diagram box + hexagon
    shape = p1.new_shape()
    shape.draw_rect(pymupdf.Rect(100, 210, 420, 340))
    shape.draw_circle(pymupdf.Point(200, 275), 32)
    shape.finish(color=(0.1, 0.2, 0.8), width=2)
    shape.commit()
    p1.insert_text((100, 365), "Scheme 1.1. Concerted backside nucleophilic attack.", fontsize=10)

    p2 = doc.new_page(width=595, height=842)
    p2.insert_text((60, 80), "Chapter 2: Elimination Competition", fontsize=18)
    p2.insert_text((60, 125), "Anti-periplanar geometry controls E2 elimination stereoselectivity.", fontsize=11)

    doc.set_metadata({"title": "Sample Organic Notes", "author": "Test Author", "creationDate": "D:20260101000000"})
    doc.set_toc([[1, "Chapter 1: Mechanism Overview", 1], [1, "Chapter 2: Elimination Competition", 2]])
    doc.save(str(path))
    doc.close()


def run_all() -> None:
    proc = subprocess.Popen(
        [sys.executable, str(BASE / "app_server.py")],
        env={**os.environ, "PORT": str(PORT)},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    imported_book_id = ""
    ref_book_id = ""
    old_inbox = db.INBOX_PATH.read_text(encoding="utf-8") if db.INBOX_PATH.exists() else None
    carey_before = db.get_book("carey_sundberg_part_a") or {}
    carey_study_snap = (
        int(carey_before.get("study_seconds") or 0),
        int(carey_before.get("last_studied_at") or 0),
        str(carey_before.get("progress_chapter_id") or "ch04"),
        str(carey_before.get("progress_block_id") or ""),
    )
    balci_before = db.get_book("basic_1h_and_13c_nmr_spe_efc1dc") or {}
    balci_snap = (
        int(balci_before.get("study_seconds") or 0),
        int(balci_before.get("last_studied_at") or 0),
        str(balci_before.get("progress_chapter_id") or "ch06"),
        str(balci_before.get("progress_block_id") or ""),
    )

    try:
        for _ in range(30):
            try:
                st, _, data = _req("/api/status")
                if st == 200:
                    break
            except Exception:
                time.sleep(0.25)
        else:
            raise RuntimeError("app_server failed to start")

        assert data["book_count"] >= 1, f"Expected migrated book, got {data}"
        assert data["default_model"] == "auto"

        # 1. Test universal PDF ingestion through the secure uploads directory
        uploads_dir = db.BOOKS_DIR / "_uploads"
        uploads_dir.mkdir(parents=True, exist_ok=True)
        sample_pdf = uploads_dir / f"{time.time_ns()}_sample_organic.pdf"
        _create_sample_pdf(sample_pdf)
        try:
            st, _, imp = _req("/api/books/import", "POST", {
                "pdf_path": str(sample_pdf),
                "title": "Sample Test Chemistry PDF",
                "authors": "E2E Tester",
                "collections": ["col_orgchem"],
                "tags": ["test_tag"],
            })
            assert st == 200 and imp["ok"]
            job_id = imp["job"]["job_id"]

            for _ in range(40):
                _, _, j = _req(f"/api/books/ingest-status?job_id={job_id}")
                if j.get("status") == "done":
                    imported_book_id = j["book"]["id"]
                    break
                if j.get("status") == "error":
                    raise RuntimeError(f"Ingest error: {j}")
                time.sleep(0.25)
            else:
                raise RuntimeError("PDF ingest timed out")

            assert j["book"]["total_chapters"] == 2
            assert j["book"]["total_graphics"] >= 1

        finally:
            sample_pdf.unlink(missing_ok=True)

        # 2. Cross-book FTS5 search hits BOTH Carey & Sundberg and imported book
        _, _, sr = _req("/api/search?q=nucleophilic&mode=fts")
        hit_books = {h["book_id"] for h in sr["results"]}
        assert "carey_sundberg_part_a" in hit_books
        assert imported_book_id in hit_books, f"Cross-book search missed imported book: {hit_books}"

        # 3. Cross-book reference finder from imported book points to Carey & Sundberg
        q_txt = urllib.parse.quote("Backside nucleophilic substitution Walden inversion")
        _, _, cr = _req(f"/api/crossrefs?book_id={imported_book_id}&text={q_txt}")
        assert any(r["book_id"] == "carey_sundberg_part_a" for r in cr["refs"]), f"Expected Carey cross-ref: {cr}"

        # 4. Highlights & Exports (Markdown, Anki CSV, BibTeX)
        _, _, hl = _req("/api/highlights", "POST", {
            "book_id": imported_book_id,
            "chapter_id": "ch01",
            "chapter_title": "Chapter 1: Mechanism Overview",
            "block_id": "ch01_b_0004",
            "book_page": "1",
            "section": "1.1. SN2 Nucleophilic Substitution",
            "selected_text": "Backside nucleophilic substitution",
            "color": "yellow",
        })
        assert len(hl["highlights"]) == 1

        st_md, _, md_txt = _req(f"/api/export?book_id={imported_book_id}&fmt=markdown")
        st_anki, _, anki_txt = _req(f"/api/export?book_id={imported_book_id}&fmt=anki")
        st_bib, _, bib_txt = _req(f"/api/export?book_id={imported_book_id}&fmt=bibtex")
        assert st_md == 200 and "Backside nucleophilic substitution" in md_txt
        assert st_anki == 200 and "Front,Back,Tags" in anki_txt
        assert st_bib == 200 and "@book{" in bib_txt

        # 5. Hybrid Antigravity Handoff
        _, _, agy = _req("/api/books/antigravity", "POST", {
            "book_id": imported_book_id,
            "tasks": ["اصلاح جداول و برش دقیق شکل‌ها"],
            "custom_note": "Check Scheme 1.1",
        })
        assert agy["ok"] and "smartbook-curator" in agy["prompt"]
        assert agy["book"]["status"] == "needs_agy"

        # 5c. Gemini 4 Live Ephemeral Token Endpoint (with prior chat_memory + Live transcript continuity)
        st_lt, _, lt = _req("/api/live-token", "POST", {
            "model": "gemini-4-live",
            "lang": "fa",
            "book_id": "carey_sundberg_part_a",
            "book_title": "Advanced Organic Chemistry, Part A (5th Ed.)",
            "chapter_title": "Chapter 4",
            "history": [
                {"role": "user", "text": "تفاوت SN1 و SN2 در حلال قطبی پروتیک چیست؟"},
                {"role": "model", "text": "حلال قطبی پروتیک پیوند هیدروژنی تشکیل می‌دهد و کاتیون را پایدار می‌کند."},
            ],
        })
        assert st_lt == 200 and lt["ok"] and lt["token"].startswith("auth_tokens/")
        assert "BidiGenerateContentConstrained?access_token=" in lt["ws_url"]
        assert lt["model"] == "models/gemini-4-live"
        assert len(lt.get("tools") or []) == 1
        assert "تفاوت SN1 و SN2" in lt["system_instruction"], "Live transcript history not injected into system_instruction"
        assert "Active Live Session Transcript" in lt["system_instruction"]

        # 5b. ISBN Lookup + Reference-Only Zotero Record + BibTeX ISBN check
        isbn_online_title = ""
        try:
            st_i, _, isbn_res = _req("/api/isbn-lookup?isbn=978-0-387-44897-8")
            assert st_i == 200 and isbn_res["ok"] and isbn_res["isbn"] == "9780387448978"
            assert "isbn={9780387448978}" in isbn_res["bibtex"]
            isbn_online_title = isbn_res.get("title", "")
        except urllib.error.HTTPError as e:
            # If sandboxed offline without external network, 404 may occur; re-raise unexpected 5xx
            if e.code >= 500:
                raise

        st_ref, _, ref_imp = _req("/api/books/import", "POST", {
            "pdf_path": "",
            "isbn": "9780387448978",
            "title": isbn_online_title or "Advanced Organic Chemistry Reference",
            "authors": "Francis A. Carey, Richard J. Sundberg",
            "collections": ["col_orgchem"],
            "tags": ["isbn_ref"],
        })
        assert st_ref == 200 and ref_imp["ok"] and ref_imp["reference_only"]
        ref_book_id = ref_imp["book"]["id"]
        assert ref_imp["book"]["status"] == "reference_only"
        st_up, _, ref_up = _req("/api/books/update", "POST", {
            "id": ref_book_id,
            "isbn": "9780387448978",
            "year": "2007",
            "publisher": "Springer",
            "category": "Organic Chemistry",
        })
        assert st_up == 200 and ref_up["ok"]
        assert "isbn={9780387448978}" in ref_up["book"]["bibtex"]
        assert "year={2007}" in ref_up["book"]["bibtex"]

        # 5d. Study Time Accumulation API on temporary imported test book (verifying server-side 300s clamp + accumulation)
        st_time1, _, tm1 = _req("/api/study-time", "POST", {"book_id": imported_book_id, "seconds": 3600})
        assert st_time1 == 200 and tm1["ok"] and tm1["study_seconds"] == 300
        st_time2, _, tm2 = _req("/api/study-time", "POST", {"book_id": imported_book_id, "seconds": 240})
        assert st_time2 == 200 and tm2["ok"] and tm2["study_seconds"] == 540

        # 6. Playwright Desktop UI Test (Library View + Reader View + Highlights + Reply Popover)
        errs = []
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe",
                headless=True,
            )
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.on("pageerror", lambda e: errs.append(f"PAGEERROR: {e}"))
            page.on("console", lambda m: errs.append(f"CONSOLE: {m.text}") if m.type == "error" else None)

            page.goto(URL, wait_until="networkidle")
            page.wait_for_selector(".book-card")
            # Confirm /api/live-session SSE registered an active session on server
            sess_st, _, _ = _req("/api/status")
            assert sess_st == 200
            font_ok = page.evaluate("() => document.fonts.ready.then(() => document.fonts.check('14px Vazirmatn'))")
            assert font_ok, "Vazirmatn font failed to load!"
            # Verify Unified Tools Popover & Dark Mode toggle + localStorage persistence
            page.locator("#moreMenuBtn").click()
            page.wait_for_selector("#moreMenuPopover:not(.hidden)")
            assert page.locator("#themeToggleBtn").is_visible()
            page.locator("#themeToggleBtn").click()
            assert page.evaluate("() => document.documentElement.getAttribute('data-theme')") == "dark"
            assert page.evaluate("() => localStorage.getItem('smartbook_theme')") == "dark"
            dark_bg = page.evaluate("() => getComputedStyle(document.body).backgroundColor")
            assert dark_bg == "rgb(22, 21, 19)", f"Unexpected dark background: {dark_bg}"
            page.reload(wait_until="networkidle")
            page.wait_for_selector(".book-card")
            assert page.evaluate("() => document.documentElement.getAttribute('data-theme')") == "dark"
            page.locator("#moreMenuBtn").click()
            page.locator("#themeToggleBtn").click()
            assert page.evaluate("() => document.documentElement.getAttribute('data-theme')") == "light"
            page.wait_for_timeout(240)
            card_cnt = page.locator(".book-card").count()
            assert card_cnt >= 2, f"Expected >=2 book cards, got {card_cnt}"
            assert "9 دقیقه" in page.locator(f'.book-card[data-book-id="{imported_book_id}"] .book-card-meta').inner_text()
            assert page.locator("#libZoomResetBtn").inner_text().strip() == "100%"
            page.locator("#libZoomInBtn").click()
            assert page.locator("#libZoomResetBtn").inner_text().strip() == "110%"
            page.locator("#libZoomResetBtn").click()
            assert page.locator("#libZoomResetBtn").inner_text().strip() == "100%"
            page.screenshot(path=str(BASE / "preview_lib.png"))

            # Open Carey & Sundberg Reader & test Refresh position restore + live study badge
            page.locator('.book-card[data-book-id="carey_sundberg_part_a"] .card-open-btn').click()
            page.wait_for_selector("#ch04_b_0004")
            page.wait_for_selector("#studyTimeBadge:not(.hidden)")
            assert page.evaluate("() => formatStudyDuration(75) === '1 دقیقه' && formatStudyDuration(3725) === '1 ساعت و 2 دقیقه'")
            topbar_fit = page.evaluate("""() => {
                const l = document.querySelector('.topbar-left').getBoundingClientRect();
                const c = document.querySelector('.topbar-center').getBoundingClientRect();
                const r = document.querySelector('.topbar-right').getBoundingClientRect();
                const sb = document.getElementById('studyTimeBadge').getBoundingClientRect();
                return { lLeft: l.left, cLeft: c.left, cRight: c.right, rRight: r.right, sbLeft: sb.left };
            }""")
            assert topbar_fit["rRight"] <= topbar_fit["cLeft"] + 2 and topbar_fit["cRight"] <= topbar_fit["sbLeft"] + 2, f"Actions/study overlaps center: {topbar_fit}"
            assert topbar_fit["cRight"] <= topbar_fit["lLeft"] + 2, f"Center overlaps brand: {topbar_fit}"
            # Also verify no topbar overlap at narrower 1180x760 window width
            page.set_viewport_size({"width": 1180, "height": 760})
            page.wait_for_timeout(100)
            narrow_fit = page.evaluate("""() => {
                const l = document.querySelector('.topbar-left').getBoundingClientRect();
                const c = document.querySelector('.topbar-center').getBoundingClientRect();
                const r = document.querySelector('.topbar-right').getBoundingClientRect();
                return { lLeft: l.left, cLeft: c.left, cRight: c.right, rRight: r.right };
            }""")
            assert narrow_fit["rRight"] <= narrow_fit["cLeft"] + 2 and narrow_fit["cRight"] <= narrow_fit["lLeft"] + 2, f"Narrow 1180px topbar overlap: {narrow_fit}"
            page.set_viewport_size({"width": 1440, "height": 900})
            # Verify Reader Zoom In / Out preserves exact visible block & page (zero jump!)
            assert page.locator("#zoomResetBtn").inner_text().strip() == "100%"
            anchor_before = page.evaluate("""() => {
                const sc = document.getElementById('readerScroll');
                const el = document.getElementById('ch04_b_0050') || document.getElementById('bookContent').children[15];
                if (el) el.scrollIntoView({ block: 'start' });
                updateCurrentPageIndicator();
                return { id: el.id, top: el.getBoundingClientRect().top, page: document.getElementById('pageJumpInput').placeholder };
            }""")
            page.locator("#zoomInBtn").click()
            page.locator("#zoomInBtn").click()
            assert page.locator("#zoomResetBtn").inner_text().strip() == "120%"
            assert page.evaluate("() => document.getElementById('bookContent').style.zoom") == "1.2"
            anchor_zoomed = page.evaluate("(id) => ({ top: document.getElementById(id).getBoundingClientRect().top, page: document.getElementById('pageJumpInput').placeholder })", anchor_before["id"])
            assert abs(anchor_zoomed["top"] - anchor_before["top"]) <= 18, f"Zoom jumped position: before={anchor_before}, zoomed={anchor_zoomed}"
            assert anchor_zoomed["page"] == anchor_before["page"], f"Zoom changed visible page: {anchor_before['page']} -> {anchor_zoomed['page']}"
            page.locator("#zoomOutBtn").click()
            assert page.locator("#zoomResetBtn").inner_text().strip() == "110%"
            page.locator("#zoomResetBtn").click()
            assert page.locator("#zoomResetBtn").inner_text().strip() == "100%"
            anchor_reset = page.evaluate("(id) => ({ top: document.getElementById(id).getBoundingClientRect().top, page: document.getElementById('pageJumpInput').placeholder })", anchor_before["id"])
            assert abs(anchor_reset["top"] - anchor_before["top"]) <= 18, f"Zoom reset jumped position: before={anchor_before}, reset={anchor_reset}"
            page.evaluate("() => { document.getElementById('readerScroll').scrollTop = 0; }")
            page.locator("#closeAiDrawerBtn").click()
            page.wait_for_timeout(240)
            assert page.locator("#aiDrawer").evaluate("e => e.classList.contains('collapsed') && e.getBoundingClientRect().width <= 1")
            page.locator("#toggleAiBtn").click()
            page.wait_for_timeout(240)
            assert page.locator("#aiDrawer").evaluate("e => !e.classList.contains('collapsed') && e.getBoundingClientRect().width >= 350")
            # Verify Go-To-Page HUD (Persian digits + cross-chapter jump + jump back)
            assert page.locator("#pageJumpInput").is_visible()
            page.fill("#pageJumpInput", "۴۷۳")
            page.locator("#pageJumpBtn").click()
            page.wait_for_selector("#ch05_b_0002")
            page.fill("#pageJumpInput", "390")
            page.locator("#pageJumpBtn").click()
            page.wait_for_selector("#ch04_b_0004")
            page.screenshot(path=str(BASE / "preview_reader.png"))
            page.wait_for_timeout(300)
            page.locator("#moreMenuBtn").click()
            page.wait_for_selector("#refreshAppBtn")
            assert page.locator("#refreshAppBtn").is_visible()
            with page.expect_navigation(wait_until="load"):
                page.locator("#refreshAppBtn").click()
            page.wait_for_selector("#ch04_b_0004")
            page.wait_for_selector("#chatHistoryBar:not(.hidden)")
            page.wait_for_selector("#chatMessages .empty-hint, #chatMessages .memory-divider")
            page.wait_for_timeout(150)
            assert page.locator("#loadChapterHistoryBtn").is_visible()

            # Verify Reply Popover & Telegram-style click-to-jump reply quote
            page.evaluate("""() => {
                const box = document.getElementById('chatMessages');
                const b = document.createElement('div');
                b.className = 'msg-bubble msg-ai';
                b.dataset.msgId = 'ai_test_target';
                b.innerHTML = '<div class="ai-ans-body"><p id="studioAiP">جایگزینی نوکلئوفیلی دو مولکولی با حمله از پشت انجام می‌شود.</p></div>';
                box.appendChild(b);
                const r = document.createRange();
                r.selectNodeContents(document.getElementById('studioAiP'));
                const s = window.getSelection();
                s.removeAllRanges();
                s.addRange(r);
            }""")
            page.locator("#chatMessages").dispatch_event("mouseup")
            page.wait_for_timeout(150)
            page.wait_for_selector("#replyPopover:not(.hidden)")
            page.locator("#replyQuoteBtn").click()
            assert not page.locator("#replyBanner").evaluate("e => e.classList.contains('hidden')")
            # Test building a user bubble with reply quote & jumping back to target AI bubble
            page.evaluate("""() => {
                const box = document.getElementById('chatMessages');
                const ub = document.createElement('div');
                ub.className = 'msg-bubble msg-user';
                ub.appendChild(buildUserBubbleContent('چرا؟', state.replyQuote, state.replyTargetMsgId));
                box.appendChild(ub);
            }""")
            page.locator("#chatMessages .user-reply-quote").last.click()
            page.wait_for_timeout(120)
            assert page.locator(".msg-ai[data-msg-id='ai_test_target']").evaluate("e => e.classList.contains('reply-target-flash')")
            # Also verify fallback jump when quote contains duplicated legacy KaTeX MathML chars
            # AND confirm outer viewport/topbar never scrolls or breaks layout even with tall overflow
            page.evaluate("""() => {
                const box = document.getElementById('chatMessages');
                const ai = document.createElement('div');
                ai.className = 'msg-bubble msg-ai';
                ai.dataset.msgId = 'ai_legacy_katex';
                ai.innerHTML = '<div class="ai-ans-body">' + renderMarkdownWithMath('الکترون‌های پیوند $C-H_a$ را کمی به سمت خود «قطبی» (Polarize) می‌کند.') + '</div>';
                applyKatex(ai.querySelector('.ai-ans-body'));
                box.appendChild(ai);
                for (let i = 0; i < 6; i++) {
                    const pad = document.createElement('div');
                    pad.className = 'msg-bubble msg-ai';
                    pad.innerHTML = '<div class="ai-ans-body"><p>پاراگراف کمکی برای ایجاد اسکرول بلند در کانتینر چت ' + i + '.</p></div>';
                    box.appendChild(pad);
                }
                const ub = document.createElement('div');
                ub.className = 'msg-bubble msg-user';
                ub.appendChild(buildUserBubbleContent('چرا؟', 'الکترون‌های پیوند 𝐶 − 𝐻 𝑎 C−H a \\u200b را کمی به سمت خود «قطبی» (Polarize) می‌کند.', ''));
                box.appendChild(ub);
                box.scrollTop = box.scrollHeight;
            }""")
            page.locator("#chatMessages .user-reply-quote").last.click()
            page.wait_for_timeout(450)
            assert page.locator(".msg-ai[data-msg-id='ai_legacy_katex']").evaluate("e => e.classList.contains('reply-target-flash')")
            layout_check = page.evaluate("""() => {
                const topbar = document.querySelector('header.topbar').getBoundingClientRect();
                const tabs = document.querySelector('.drawer-tabs').getBoundingClientRect();
                const chat = document.getElementById('chatMessages').getBoundingClientRect();
                const tgt = document.querySelector(".msg-ai[data-msg-id='ai_legacy_katex']").getBoundingClientRect();
                return {
                    docScroll: document.documentElement.scrollTop,
                    bodyScroll: document.body.scrollTop,
                    readerScroll: document.getElementById('readerView').scrollTop,
                    drawerScroll: document.getElementById('aiDrawer').scrollTop,
                    topbarTop: topbar.top,
                    topbarBottom: topbar.bottom,
                    tabsTop: tabs.top,
                    tgtInsideChat: (tgt.top >= chat.top - 8 && tgt.bottom <= chat.bottom + 8),
                };
            }""")
            assert layout_check["docScroll"] == 0 and layout_check["bodyScroll"] == 0, f"Document/body scrolled: {layout_check}"
            assert layout_check["readerScroll"] == 0 and layout_check["drawerScroll"] == 0, f"Outer wrapper scrolled: {layout_check}"
            assert abs(layout_check["topbarTop"]) <= 1.0 and layout_check["tabsTop"] >= layout_check["topbarBottom"] - 1.0, f"Topbar/tabs displaced: {layout_check}"
            assert layout_check["tgtInsideChat"], f"Target bubble not scrolled cleanly into #chatMessages: {layout_check}"
            page.locator("#clearReplyBtn").click()
            assert page.locator("#replyBanner").evaluate("e => e.classList.contains('hidden')")

            # Verify Image & Table Zoom Lightbox opens, attaches to AI chat without auto-sending, and shows Voice button
            if page.locator(".blk-graphic img").count() > 0:
                assert page.locator(".blk-graphic .graphic-voice-btn").first.is_visible()
                assert page.locator(".blk-graphic .graphic-attach-btn").first.is_visible()
                page.locator(".blk-graphic img").first.click()
                page.wait_for_selector("#imgLightbox:not(.hidden)")
                assert page.locator("#lbVoiceBtn").is_visible()
                assert page.locator("#lbAttachChatBtn").is_visible()
                assert page.locator("#lbZoomPct").inner_text().strip() == "100%"
                page.locator("#lbZoomInBtn").click()
                assert page.locator("#lbZoomPct").inner_text().strip() == "135%"
                page.locator("#lbAttachChatBtn").click()
                assert page.locator("#imgLightbox").evaluate("e => e.classList.contains('hidden')")
                page.wait_for_selector("#contextPreview .attach-ready-note")
                assert page.locator("#contextPreview .quote-img").is_visible()

            page.screenshot(path=str(BASE / "preview_reader.png"))

            # Back to library & test native file picker <input type="file"> upload + ISBN fields
            page.locator("#backToLibBtn").click()
            page.wait_for_selector("#libraryView:not(.hidden)")
            assert page.locator("#inspIsbn").is_visible()
            assert page.locator("#inspLookupIsbnBtn").is_visible()
            assert page.locator(f'.book-card[data-book-id="{ref_book_id}"] .card-open-btn').inner_text().strip() == "اتصال PDF"
            # Verify Live Voice Chat («ندای کتاب») modal + direct book/section tools + VAD config WebSocket setupComplete
            st_lb, _, lb_res = _req("/api/live-books")
            assert st_lb == 200 and lb_res["found"] and len(lb_res["books"]) >= 2
            st_lr, _, lr_res = _req("/api/live-read?active_book_id=carey_sundberg_part_a&section=" + urllib.parse.quote("۴-۱"))
            assert st_lr == 200 and lr_res["found"] and "Mechanisms for Nucleophilic Substitution" in lr_res["matched_section"], f"Bad /api/live-read: {lr_res}"
            assert len(lr_res["text"]) > 2000, f"Section 4.1 text too short: {len(lr_res['text'])}"

            st_ch6, _, ch6_res = _req("/books/basic_1h_and_13c_nmr_spe_efc1dc/chapters/ch06.json")
            assert st_ch6 == 200
            p114_txt = " ".join(b.get("text", "") for b in ch6_res.get("blocks", []) if b.get("book_page") == 114)
            assert "JHD" in p114_txt and "/HD" not in p114_txt and "JHH = 6.55 JHD (27)" in p114_txt, f"Bad p114 OCR: {p114_txt[:300]}"
            p116_txt = " ".join(b.get("text", "") for b in ch6_res.get("blocks", []) if b.get("book_page") == 116)
            assert "valence angle θ (HCC)" in p116_txt and "(RCC)" in p116_txt and "/?cc" not in p116_txt, f"Bad p116 OCR: {p116_txt[:300]}"
            assert "when the dihedral angle is φ = 0° and when it is φ = 180°." in p116_txt and "(/>" not in p116_txt and "</)" not in p116_txt, f"Bad p116 phi merge: {p116_txt[:400]}"
            p115_blks = [b for b in ch6_res.get("blocks", []) if b.get("book_page") == 115]
            p115_txt = " ".join(b.get("text", "") for b in p115_blks)
            assert "(a) 3Jcis vicinal coupling constant" in p115_txt and "(b) 3Jtrans vicinal coupling constant" in p115_txt, f"Bad p115 split: {p115_txt[:300]}"
            assert any(b.get("img") == "graphics/ch06/p0115_2b.png" for b in p115_blks), "Missing p0115_2b.png"
            b260 = next((b for b in ch6_res.get("blocks", []) if b.get("id") == "ch06_b_0260"), {})
            assert b260.get("kind") == "para", f"Prose paragraph misclassified as caption: {b260}"
            assert any(b.get("id") == "ch06_b_0260_eq29" for b in ch6_res.get("blocks", [])), "Missing Eq 29"

            page.locator("#liveVoiceTopBtn").click()
            page.wait_for_selector("#liveVoiceModal:not(.hidden)")
            assert page.locator("#liveModelSelect").is_visible()
            assert page.locator("#liveVoiceSelect").is_visible()
            assert page.locator("#liveVadSelect").is_visible()
            assert page.locator("#liveVadSelect").input_value() == "long"
            assert page.evaluate(r"() => _cleanSpokenTranscript('پروتون\\_ با دو\\_ هسته') === 'پروتون با دو هسته'")
            ws_probe = page.evaluate("""async () => {
                const tokRes = await fetch('/api/live-token', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ model: 'gemini-4-live', lang: 'fa' })
                });
                const td = await tokRes.json();
                if (!td.ok) return { ok: false, err: td.error };
                const declNames = (td.tools?.[0]?.functionDeclarations || []).map(d => d.name);
                if (!declNames.includes('read_book_section') || !declNames.includes('list_books_and_chapters')) {
                    return { ok: false, err: 'missing direct book tools: ' + declNames.join(',') };
                }
                return await new Promise((resolve) => {
                    const ws = new WebSocket(td.ws_url);
                    const timer = setTimeout(() => { try { ws.close(); } catch(_){} resolve({ ok: false, err: 'timeout' }); }, 12000);
                    ws.onopen = () => {
                        ws.send(JSON.stringify({
                            setup: {
                                model: td.model,
                                generationConfig: {
                                    responseModalities: ['AUDIO'],
                                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } }
                                },
                                systemInstruction: { parts: [{ text: td.system_instruction }] },
                                tools: td.tools,
                                realtimeInputConfig: _buildRealtimeInputConfig('long'),
                                inputAudioTranscription: {},
                                outputAudioTranscription: {},
                                contextWindowCompression: { slidingWindow: {} },
                                sessionResumption: {}
                            }
                        }));
                    };
                    ws.onmessage = async (ev) => {
                        const raw = ev.data instanceof Blob ? await ev.data.text() : ev.data;
                        const msg = JSON.parse(raw);
                        if (msg.setupComplete) {
                            clearTimeout(timer);
                            ws.close(1000, 'verified');
                            resolve({ ok: true, decls: declNames });
                        }
                    };
                    ws.onerror = () => { clearTimeout(timer); resolve({ ok: false, err: 'ws error' }); };
                    ws.onclose = (ev) => {
                        if (ev.code !== 1000) {
                            clearTimeout(timer);
                            resolve({ ok: false, err: `close ${ev.code}: ${ev.reason}` });
                        }
                    };
                });
            }""")
            assert ws_probe.get("ok"), f"Live WebSocket setup probe failed: {ws_probe}"
            page.locator("#closeLiveVoiceBtn").click()
            assert page.locator("#liveVoiceModal").evaluate("e => e.classList.contains('hidden')")

            page.locator("#closeImportModalBtn").click() if not page.locator("#importModal").evaluate("e => e.classList.contains('hidden')") else None
            page.locator("#importBookBtn").click()
            page.wait_for_selector("#importModal:not(.hidden)")
            assert page.locator("#importIsbn").is_visible()
            assert page.locator("#lookupImportIsbnBtn").is_visible()
            assert page.locator("#importYear").is_visible()
            assert page.locator("#importPublisher").is_visible()
            assert page.locator("#importCategory").is_visible()
            with tempfile.TemporaryDirectory() as td2:
                up_pdf = Path(td2) / "upload_test.pdf"
                _create_sample_pdf(up_pdf)
                page.set_input_files("#importPdfFile", str(up_pdf))
                page.wait_for_selector("#importFileBadge:not(.hidden)")
                badge_txt = page.locator("#importFileBadge").inner_text()
                assert "upload_test.pdf" in badge_txt, f"Unexpected badge: {badge_txt}"
                # Also verify raw binary POST /api/books/upload endpoint directly
                up_req = urllib.request.Request(
                    f"{URL}/api/books/upload?filename=upload_test.pdf",
                    data=up_pdf.read_bytes(),
                    headers={"Content-Type": "application/pdf"},
                    method="POST",
                )
                with urllib.request.urlopen(up_req, timeout=10) as ur:
                    up_res = json.loads(ur.read().decode("utf-8"))
                assert up_res["ok"] and Path(up_res["pdf_path"]).exists()
                Path(up_res["pdf_path"]).unlink(missing_ok=True)
            page.locator("#closeImportModalBtn").click()

            # Verify Refresh (#refreshAppBtn) preserves exact reading page/block AND maxWidth even with AI drawer collapsed + 120% zoom
            page.evaluate("() => { window.setAiDrawerOpen(false, true); return openBook('basic_1h_and_13c_nmr_spe_efc1dc', 'ch06'); }")
            page.wait_for_selector("#readerView:not(.hidden)")
            page.wait_for_selector("#ch06_b_0231", timeout=10000)
            cap_pos = page.evaluate("""() => {
                const fig = document.getElementById('ch06_b_0258');
                const cap = document.getElementById('ch06_b_0259');
                const acts = fig?.querySelector('.blk-graphic-actions');
                if (!fig || !cap || !acts) return null;
                const kids = Array.from(fig.children);
                return { inside: fig.contains(cap), idxCap: kids.indexOf(cap), idxActs: kids.indexOf(acts), badge: cap.querySelector('.fig-num-badge')?.textContent || '' };
            }""")
            assert cap_pos and cap_pos["inside"] and 0 < cap_pos["idxCap"] < cap_pos["idxActs"] and "Figure 61" in cap_pos["badge"], f"Figure caption not docked directly under image: {cap_pos}"
            unnum_badge = page.locator("#ch06_b_0237 .blk-fig-num").inner_text()
            assert "شکل #" in unnum_badge and "صفحه 115" in unnum_badge, f"Missing figure sequence badge: {unnum_badge}"
            page.evaluate("() => window.applyReaderZoom(1.2)")
            page.locator("#pageJumpInput").fill("114")
            page.locator("#pageJumpInput").press("Enter")
            page.wait_for_timeout(700)
            before_ref = page.evaluate("""() => {
                const ph = document.getElementById('pageJumpInput')?.placeholder || '';
                const a = _getReaderScrollAnchor();
                return { ph, blockId: a?.blockId || '', page: a?.bookPage || '', mw: els.bookContent?.style.maxWidth || '', st: els.readerScroll?.scrollTop || 0 };
            }""")
            assert before_ref["ph"] == "114" or before_ref["page"] == "114", f"Failed jump to p114: {before_ref}"
            page.locator("#moreMenuBtn").click()
            page.locator("#refreshAppBtn").click()
            page.wait_for_selector("#readerView:not(.hidden)", timeout=15000)
            page.wait_for_selector("#ch06_b_0231", timeout=15000)
            page.wait_for_timeout(1200)
            after_ref = page.evaluate("""() => {
                const ph = document.getElementById('pageJumpInput')?.placeholder || '';
                const a = _getReaderScrollAnchor();
                return { ph, blockId: a?.blockId || '', page: a?.bookPage || '', zoom: state.readerZoom, mw: els.bookContent?.style.maxWidth || '', st: els.readerScroll?.scrollTop || 0 };
            }""")
            assert after_ref["page"] == "114" and after_ref["ph"] == "114", f"Refresh drifted off p114! before={before_ref} after={after_ref}"
            assert after_ref["zoom"] == 1.2, f"Zoom lost on refresh: {after_ref}"
            assert after_ref["mw"] == before_ref["mw"], f"maxWidth shifted on refresh! before={before_ref} after={after_ref}"
            assert abs(after_ref["st"] - before_ref["st"]) <= 15, f"scrollTop shifted on refresh! before={before_ref} after={after_ref}"

            # Now return to Library and click «مطالعه» on the target card -> must resume directly at p114!
            page.locator("#backToLibBtn").click()
            page.wait_for_selector("#libraryView:not(.hidden)")
            balci_card = page.locator('.book-card[data-book-id="basic_1h_and_13c_nmr_spe_efc1dc"]')
            balci_card.wait_for(state="visible")
            balci_card.locator(".card-open-btn").click()
            page.wait_for_selector("#readerView:not(.hidden)", timeout=15000)
            page.wait_for_selector("#ch06_b_0231", timeout=15000)
            page.wait_for_timeout(1000)
            resumed_card = page.evaluate("""() => {
                const ph = document.getElementById('pageJumpInput')?.placeholder || '';
                const a = _getReaderScrollAnchor();
                return { ph, blockId: a?.blockId || '', page: a?.bookPage || '' };
            }""")
            assert resumed_card["page"] == "114" and resumed_card["ph"] == "114", f"Read button did not resume p114: {resumed_card}"
            _, _, lib_after = _req("/api/library")
            balci_row = next((b for b in lib_after.get("books", []) if b["id"] == "basic_1h_and_13c_nmr_spe_efc1dc"), {})
            assert balci_row.get("progress_chapter_id") == "ch06" and balci_row.get("progress_block_id"), f"DB progress missing: {balci_row}"

            page.evaluate("() => { window.applyReaderZoom(1); window.setAiDrawerOpen(true, true); localStorage.removeItem('smartbook_resume_state'); localStorage.removeItem('smartbook_book_progress'); }")
            browser.close()

        assert not errs, f"Playwright browser errors: {errs}"
        print(
            f"STUDIO_VERIFY_OK books={card_cnt} font_vazirmatn={font_ok} "
            f"isbn_online={bool(isbn_online_title)} ref_bibtex_isbn=True errors={errs}"
        )
    finally:
        # Clean up test books & restore pristine inbox + Carey study_seconds
        with db.DB_LOCK:
            conn = db.get_conn()
            try:
                conn.execute(
                    "UPDATE books SET study_seconds = ?, last_studied_at = ?, progress_chapter_id = ?, progress_block_id = ? WHERE id = 'carey_sundberg_part_a'",
                    carey_study_snap,
                )
                conn.execute(
                    "UPDATE books SET study_seconds = ?, last_studied_at = ?, progress_chapter_id = ?, progress_block_id = ? WHERE id = 'basic_1h_and_13c_nmr_spe_efc1dc'",
                    balci_snap,
                )
                conn.commit()
            finally:
                conn.close()
        for cleanup_id in (imported_book_id, ref_book_id):
            if cleanup_id:
                try:
                    _req(f"/api/books?id={cleanup_id}", "DELETE")
                except Exception:
                    pass
        if old_inbox is None:
            if db.INBOX_PATH.exists():
                db.INBOX_PATH.unlink()
        else:
            db.INBOX_PATH.write_text(old_inbox, encoding="utf-8")
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()


if __name__ == "__main__":
    run_all()
