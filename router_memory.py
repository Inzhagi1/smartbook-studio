"""SQLite-backed Multi-Model Free-Tier Quota Router + Cross-Book Adaptive Memory."""

from __future__ import annotations

import json
import math
import re
import threading
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone

import db

STATE_LOCK = threading.RLock()
DISTILL_SEMAPHORE = threading.Semaphore(1)

AVAILABLE_MODELS = [
    {"id": "auto", "label": "هوشمند (تقسیم کار خودکار بین همه مدل‌ها — پیشنهادی)"},
    {"id": "gemma-4-31b-it", "label": "Gemma 4 31B (پرسرعت و متنی — ۱۴٬۴۰۰/روز)"},
    {"id": "gemma-4-26b-a4b-it", "label": "Gemma 4 26B MoE (سبک و سریع — ۱۴٬۴۰۰/روز)"},
    {"id": "gemini-3.5-flash-lite", "label": "Gemini 3.5 Flash-Lite (متعادل و تصویری — ۵۰۰/روز)"},
    {"id": "gemini-3.1-flash-lite", "label": "Gemini 3.1 Flash-Lite (چندمنظوره و تصویری — ۵۰۰/روز)"},
    {"id": "gemini-3.8-flash", "label": "Gemini 3.8 Flash (تحلیل عمیق و تصویر — ۲۰/روز)"},
    {"id": "gemini-3.6-flash", "label": "Gemini 3.6 Flash (تحلیل مکانیسم و تصویر — ۲۰/روز)"},
    {"id": "gemini-3-flash-preview", "label": "Gemini 3 Flash (تحلیل علمی و تصویر — ۲۰/روز)"},
    {"id": "gemini-4-hydrogen", "label": "Gemini 4 Hydrogen (استدلال پیشرفته — ۲۰/روز)"},
]

MODEL_SPECS: dict[str, dict] = {
    "gemma-4-31b-it": {
        "role": "ترجمه و مفاهیم متنی پرظرفیت",
        "rpm": 28,
        "rpd": 14400,
        "tpm": 16000,
        "multimodal": False,
        "thinking_levels": (),
        "max_context_chars": 5200,
    },
    "gemma-4-26b-a4b-it": {
        "role": "ترجمه سریع و یادگیری پروفایل در پس‌زمینه",
        "rpm": 28,
        "rpd": 14400,
        "tpm": 16000,
        "multimodal": False,
        "thinking_levels": (),
        "max_context_chars": 5000,
    },
    "gemini-3.5-flash-lite": {
        "role": "توضیح عمومی، متن‌های طولانی و تصویر",
        "rpm": 14,
        "rpd": 500,
        "tpm": 250000,
        "multimodal": True,
        "thinking_levels": ("minimal", "low", "medium", "high"),
        "max_context_chars": 16000,
    },
    "gemini-3.1-flash-lite": {
        "role": "توضیح مفهومی، متون و تصویر",
        "rpm": 14,
        "rpd": 500,
        "tpm": 250000,
        "multimodal": True,
        "thinking_levels": ("minimal", "low", "medium", "high"),
        "max_context_chars": 16000,
    },
    "gemini-3.8-flash": {
        "role": "تحلیل عمیق مکانیسم‌ها و شکل‌ها",
        "rpm": 5,
        "rpd": 20,
        "tpm": 250000,
        "multimodal": True,
        "thinking_levels": ("low", "medium", "high"),
        "max_context_chars": 20000,
    },
    "gemini-3.6-flash": {
        "role": "مکانیسم، استریوشیمی و شکل‌ها",
        "rpm": 5,
        "rpd": 20,
        "tpm": 250000,
        "multimodal": True,
        "thinking_levels": ("minimal", "low", "medium", "high"),
        "max_context_chars": 20000,
    },
    "gemini-3-flash-preview": {
        "role": "مکانیسم و تحلیل تصاویر",
        "rpm": 5,
        "rpd": 20,
        "tpm": 250000,
        "multimodal": True,
        "thinking_levels": ("minimal", "low", "medium", "high"),
        "max_context_chars": 20000,
    },
    "gemini-4-hydrogen": {
        "role": "مسائل پیچیده و اوربیتال مولکولی",
        "rpm": 5,
        "rpd": 20,
        "tpm": 250000,
        "multimodal": True,
        "thinking_levels": ("low", "medium", "high", "xhigh"),
        "max_context_chars": 22000,
    },
    "gemini-decision-1": {
        "role": "مسیریاب هوشمند نوع سؤال",
        "rpm": 190,
        "rpd": 10000,
        "tpm": 50000,
    },
    "gemini-embedding-2": {
        "role": "حافظه معنایی بین همه کتاب‌ها",
        "rpm": 95,
        "rpd": 1000,
        "tpm": 30000,
    },
}

TASK_CLASS_LABELS_FA = {
    "translation_vocab": "ترجمه / واژگان",
    "concept_explain": "توضیح مفهومی",
    "deep_mechanism": "مکانیسم / تحلیل عمیق",
    "figure_analysis": "تحلیل شکل / جدول",
}


def resolve_model(model: str | None) -> str:
    allowed = {m["id"] for m in AVAILABLE_MODELS}
    if model and model in allowed:
        return model
    return "auto"


def _utc_today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


_GREETING_LINE_RE = re.compile(
    r"^\s*(?:"
    r"سلام(?:\s*(?:و\s*وقت\s*بخیر|علیکم|دوست\s*عزیز|دانشجوی\s*عزیز|بر\s*شما|عزیز|همراه|گرامی))?|"
    r"درود(?:\s*بر\s*شما)?|"
    r"وقت\s*بخیر|صبح\s*بخیر|عصر\s*بخیر|شب\s*بخیر|خوش\s*آمدید|"
    r"Hello(?:\s+there)?|Hi(?:\s+there)?|Greetings|Welcome|"
    r"Sure[!,.]?|Of\s+course[!,.]?|Certainly[!,.]?|Great\s+question[!,.]?"
    r")\s*[!،,.:؛\-]*\s*$",
    flags=re.IGNORECASE,
)
_GREETING_PREFIX_RE = re.compile(
    r"^\s*(?:"
    r"سلام(?:\s*(?:و\s*وقت\s*بخیر|علیکم|دوست\s*عزیز|دانشجوی\s*عزیز|بر\s*شما|عزیز|گرامی))?|"
    r"درود(?:\s*بر\s*شما)?|Hello(?:\s+there)?|Hi(?:\s+there)?|Great\s+question"
    r")\s*[!،,:؛\-]+\s*",
    flags=re.IGNORECASE,
)


def strip_leading_greeting(text: str) -> str:
    if not text:
        return ""
    lines = text.splitlines()
    while lines and (not lines[0].strip() or _GREETING_LINE_RE.match(lines[0])):
        lines.pop(0)
    cleaned = "\n".join(lines).lstrip()
    cleaned = _GREETING_PREFIX_RE.sub("", cleaned, count=1).lstrip()
    return cleaned or text.strip()


class QuotaRouter:
    def _ensure_state(self, state: dict) -> dict:
        today = _utc_today()
        if not isinstance(state, dict):
            state = {}
        if state.get("date") != today:
            old_models = state.get("models") or {}
            new_models = {}
            for mid in MODEL_SPECS:
                prev = old_models.get(mid) or {}
                new_models[mid] = {
                    "today": 0,
                    "total": int(prev.get("total") or 0),
                    "recent_ts": [],
                    "cooldown_until": 0.0,
                    "last_used": float(prev.get("last_used") or 0.0),
                    "last_error": "",
                }
            state = {"date": today, "models": new_models}
        else:
            models = state.setdefault("models", {})
            for mid in MODEL_SPECS:
                models.setdefault(mid, {
                    "today": 0, "total": 0, "recent_ts": [],
                    "cooldown_until": 0.0, "last_used": 0.0, "last_error": "",
                })
        return state

    def record_call(self, model: str, ok: bool, http_code: int = 200, err_msg: str = "") -> None:
        now = time.time()
        with STATE_LOCK:
            state = self._ensure_state(db.get_kv("quota_state", {}))
            entry = state["models"].setdefault(model, {
                "today": 0, "total": 0, "recent_ts": [],
                "cooldown_until": 0.0, "last_used": 0.0, "last_error": "",
            })
            recent = [t for t in (entry.get("recent_ts") or []) if t > now - 65.0]
            recent.append(now)
            entry["recent_ts"] = recent
            entry["last_used"] = now
            entry["today"] = int(entry.get("today") or 0) + 1
            entry["total"] = int(entry.get("total") or 0) + 1

            if ok:
                entry["cooldown_until"] = 0.0
                entry["last_error"] = ""
            elif http_code in (429, 500, 502, 503, 504):
                low = (err_msg or "").lower()
                if http_code == 429 and any(k in low for k in ("per_day", "rpd", "daily", "limit: 0", "requests per day")):
                    entry["cooldown_until"] = max(float(entry.get("cooldown_until") or 0.0), now + 3600.0)
                elif http_code == 429:
                    entry["cooldown_until"] = max(float(entry.get("cooldown_until") or 0.0), now + 90.0)
                else:
                    entry["cooldown_until"] = max(float(entry.get("cooldown_until") or 0.0), now + 75.0)
                entry["last_error"] = f"HTTP {http_code}: {err_msg[:140]}"
            db.set_kv("quota_state", state)

    def is_healthy(self, model: str, now: float | None = None) -> bool:
        now = now or time.time()
        spec = MODEL_SPECS.get(model)
        if not spec:
            return False
        with STATE_LOCK:
            state = self._ensure_state(db.get_kv("quota_state", {}))
            entry = state["models"].get(model) or {}
            if float(entry.get("cooldown_until") or 0.0) > now:
                return False
            if int(entry.get("today") or 0) >= int(spec["rpd"]):
                return False
            recent = [t for t in (entry.get("recent_ts") or []) if t > now - 60.0]
            if len(recent) >= int(spec["rpm"]):
                return False
        return True

    def _sort_pool(self, models: list[str], now: float) -> list[str]:
        with STATE_LOCK:
            state = self._ensure_state(db.get_kv("quota_state", {}))
            m_map = state["models"]

        def key_fn(mid: str):
            spec = MODEL_SPECS[mid]
            e = m_map.get(mid) or {}
            cd = float(e.get("cooldown_until") or 0.0)
            recent_cnt = len([t for t in (e.get("recent_ts") or []) if t > now - 60.0])
            today = int(e.get("today") or 0)
            in_cd = 1 if (cd > now or today >= spec["rpd"] or recent_cnt >= spec["rpm"]) else 0
            rpd_ratio = today / max(1, spec["rpd"])
            last_used = float(e.get("last_used") or 0.0)
            return (in_cd, round(rpd_ratio, 3), recent_cnt, last_used)

        return sorted(models, key=key_fn)

    def plan_candidates(self, requested_model: str, task_class: str, has_image: bool) -> list[str]:
        now = time.time()
        req = resolve_model(requested_model)

        if has_image:
            fast_vision = self._sort_pool(
                ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-3-flash-preview"],
                now,
            )
            deep_vision = self._sort_pool(["gemini-3.8-flash", "gemini-4-hydrogen"], now)
            pool = fast_vision + deep_vision
        elif task_class == "translation_vocab":
            light_pool = self._sort_pool(
                ["gemma-4-31b-it", "gemma-4-26b-a4b-it", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"],
                now,
            )
            heavy_pool = self._sort_pool(
                ["gemini-3.6-flash", "gemini-3-flash-preview", "gemini-3.8-flash", "gemini-4-hydrogen"],
                now,
            )
            pool = light_pool + heavy_pool
        elif task_class == "concept_explain":
            mid_pool = self._sort_pool(
                ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemma-4-31b-it"],
                now,
            )
            extra_light = self._sort_pool(["gemma-4-26b-a4b-it"], now)
            heavy_pool = self._sort_pool(
                ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3-flash-preview", "gemini-4-hydrogen"],
                now,
            )
            pool = mid_pool + extra_light + heavy_pool
        else:
            deep_pool = self._sort_pool(
                ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3-flash-preview", "gemini-4-hydrogen"],
                now,
            )
            lite_pool = self._sort_pool(
                ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemma-4-31b-it", "gemma-4-26b-a4b-it"],
                now,
            )
            pool = deep_pool + lite_pool

        if req != "auto":
            if not (has_image and not MODEL_SPECS.get(req, {}).get("multimodal", True)):
                pool = [req] + [m for m in pool if m != req]
        return pool

    def get_status_summary(self) -> list[dict]:
        now = time.time()
        with STATE_LOCK:
            state = self._ensure_state(db.get_kv("quota_state", {}))
            m_map = state["models"]
        out = []
        for mid, spec in MODEL_SPECS.items():
            e = m_map.get(mid) or {}
            cd = max(0, int(float(e.get("cooldown_until") or 0.0) - now))
            out.append({
                "id": mid,
                "role": spec["role"],
                "today": int(e.get("today") or 0),
                "total": int(e.get("total") or 0),
                "rpd_limit": spec["rpd"],
                "rpm_limit": spec["rpm"],
                "cooldown_sec": cd,
            })
        return out


ROUTER = QuotaRouter()


def classify_query_details(
    api_key: str,
    mode: str,
    has_image: bool,
    question: str,
    selected_text: str,
    reply_to_quote: str = "",
) -> dict:
    if has_image or mode == "figure":
        return {"task_class": "figure_analysis", "source": "rule", "direct_reask": False}
    if mode == "translate":
        return {"task_class": "translation_vocab", "source": "rule", "direct_reask": False}
    if mode == "explain":
        return {"task_class": "concept_explain", "source": "rule", "direct_reask": False}
    if mode == "mechanism":
        return {"task_class": "deep_mechanism", "source": "rule", "direct_reask": False}

    combined = (
        f"Selected excerpt: {selected_text[:350]}\n"
        + (f"Quoted AI reply: {reply_to_quote[:250]}\n" if reply_to_quote else "")
        + f"Student question: {question[:450]}"
    )
    if api_key and ROUTER.is_healthy("gemini-decision-1"):
        body = {
            "model": "gemini-decision-1",
            "input": combined,
            "questions": {
                "task_class": {
                    "type": "choice",
                    "instructions": "Classify the academic student request into the required reasoning depth.",
                    "criteria": {
                        "translation_vocab": "Direct translation to Persian, term definition, or short glossary lookup.",
                        "concept_explain": "Conceptual intuition, comparing trends, properties, or summarizing a paragraph.",
                        "deep_mechanism": "Step-by-step mechanisms, derivations, orbital theory, proofs, or problem solving.",
                    },
                },
                "direct_reask": {
                    "type": "noul",
                    "instructions": (
                        "Is the student explicitly asking to explain, define, or revisit a specific concept named "
                        "directly in their own question or quoted reply?"
                    ),
                },
            },
        }
        req = urllib.request.Request(
            "https://generativelanguage.googleapis.com/v1beta/decisions",
            data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=8) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            answers = data.get("answers") or {}
            choice = (answers.get("task_class") or {}).get("choice")
            reask_prob = float((answers.get("direct_reask") or {}).get("noul") or 0.0)
            if choice in ("translation_vocab", "concept_explain", "deep_mechanism"):
                ROUTER.record_call("gemini-decision-1", ok=True)
                return {
                    "task_class": choice,
                    "source": "gemini-decision-1",
                    "direct_reask": reask_prob >= 0.65 or bool(reply_to_quote.strip()),
                }
        except urllib.error.HTTPError as e:
            ROUTER.record_call("gemini-decision-1", ok=False, http_code=e.code, err_msg=str(e.reason))
        except Exception:
            pass

    low = (question + " " + selected_text).lower()
    reask_h = bool(reply_to_quote.strip()) or any(
        k in low for k in ("دوباره", "باز هم", "چیه", "چیست", "یعنی چی", "توضیح بده", "explain", "what is", "why does")
    )
    if any(k in low for k in ("ترجمه", "translate", "معنی", "یعنی چی", "meaning")):
        return {"task_class": "translation_vocab", "source": "heuristic", "direct_reask": reask_h}
    if any(k in low for k in ("مکانیسم", "mechanism", "استریو", "stereochem", "اوربیتال", "orbital", "اثبات", "مسئله", "solve", "transition state")):
        return {"task_class": "deep_mechanism", "source": "heuristic", "direct_reask": reask_h}
    return {"task_class": "concept_explain", "source": "heuristic", "direct_reask": reask_h}


def embed_text(api_key: str, text: str) -> list[float] | None:
    snippet = (text or "").strip()[:1800]
    if not snippet or not api_key or not ROUTER.is_healthy("gemini-embedding-2"):
        return None
    body = {"model": "models/gemini-embedding-2", "content": {"parts": [{"text": snippet}]}}
    req = urllib.request.Request(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:embedContent",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        vals = (data.get("embedding") or {}).get("values")
        if isinstance(vals, list) and vals:
            ROUTER.record_call("gemini-embedding-2", ok=True)
            return [round(float(x), 5) for x in vals]
    except urllib.error.HTTPError as e:
        ROUTER.record_call("gemini-embedding-2", ok=False, http_code=e.code, err_msg=str(e.reason))
    except Exception:
        pass
    return None


def _cosine_sim(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def _lexical_sim(q_text: str, doc_text: str) -> float:
    q_tokens = {t for t in re.findall(r"[a-zA-Z0-9\u0600-\u06FF]{3,}", q_text.lower())}
    d_tokens = {t for t in re.findall(r"[a-zA-Z0-9\u0600-\u06FF]{3,}", doc_text.lower())}
    return len(q_tokens & d_tokens) / max(1, len(q_tokens | d_tokens)) if (q_tokens and d_tokens) else 0.0


def find_cross_book_references(current_book_id: str, selected_text: str, question: str = "", limit: int = 4) -> list[dict]:
    """Find related passages inside OTHER books of the library via FTS5."""
    src = f"{selected_text} {question}"
    stop = {"that", "this", "with", "from", "have", "were", "which", "when", "into", "their", "about", "what", "why", "the", "and", "for"}
    words = [w for w in re.findall(r"[A-Za-z\u0600-\u06FF]{4,}", src) if w.lower() not in stop]
    # Prefer capitalized or technical multi-letter tokens first
    words.sort(key=lambda w: (0 if (w[0].isupper() or len(w) >= 8) else 1, -len(w)))
    if not words:
        return []
    hits = []
    seen_books = set()
    for term in words[:4]:
        for h in db.search_library_fts(term, book_id="", limit=15):
            if h["book_id"] == current_book_id:
                continue
            key = (h["book_id"], h["block_id"])
            if key in seen_books:
                continue
            seen_books.add(key)
            hits.append(h)
            if len(hits) >= limit:
                return hits
    return hits


class AdaptiveMemory:
    def load_memories(self, limit: int = 350) -> list[dict]:
        return db.load_all_memories(include_embeddings=True, limit=limit)

    def load_profile(self) -> dict:
        with STATE_LOCK:
            data = db.get_kv("learner_profile", db.DEFAULT_PROFILE)
            if not isinstance(data, dict):
                return dict(db.DEFAULT_PROFILE)
            merged = dict(db.DEFAULT_PROFILE)
            merged.update(data)
            return merged

    def delete_memory(self, mem_id: str) -> None:
        db.delete_memory_entry(mem_id)

    def remove_explained_topic(self, topic: str) -> None:
        t_clean = (topic or "").strip()
        if not t_clean:
            return
        with STATE_LOCK:
            cur = self.load_profile()
            cur["already_explained"] = [x for x in (cur.get("already_explained") or []) if x != t_clean]
            cur["mastered_concepts"] = [x for x in (cur.get("mastered_concepts") or []) if x != t_clean]
            db.set_kv("learner_profile", cur)

    def semantic_search_memories(self, api_key: str, query: str, top_k: int = 12) -> list[dict]:
        memories = self.load_memories(limit=350)
        if not memories:
            return []
        q_vec = embed_text(api_key, query)
        scored = []
        for m in memories:
            if q_vec and isinstance(m.get("embedding"), list):
                sc = _cosine_sim(q_vec, m["embedding"])
            else:
                doc = f"{m.get('book_title','')} {m.get('chapter_title','')} {m.get('selected_text','')} {m.get('question','')} {m.get('answer','')[:200]}"
                sc = _lexical_sim(query, doc)
            if sc >= 0.38:
                copy = {k: v for k, v in m.items() if k != "embedding"}
                copy["relevance"] = round(float(sc), 3)
                scored.append((sc, copy))
        scored.sort(key=lambda x: x[0], reverse=True)
        return [x[1] for x in scored[:top_k]]

    def recall_relevant(
        self,
        api_key: str,
        book_id: str,
        block_id: str,
        selected_text: str,
        question: str,
        chapter_title: str,
        top_k: int = 3,
    ) -> list[dict]:
        memories = self.load_memories(limit=350)
        if not memories:
            return []
        query_str = f"{chapter_title} | {selected_text[:300]} | {question[:300]}"
        q_vec = embed_text(api_key, query_str)
        scored = []
        for m in memories:
            same_block = bool(block_id and m.get("block_id") == block_id and (m.get("book_id") in (book_id, "")))
            if q_vec and isinstance(m.get("embedding"), list):
                sc = _cosine_sim(q_vec, m["embedding"])
            else:
                doc = f"{m.get('book_title','')} {m.get('chapter_title','')} {m.get('section','')} {m.get('selected_text','')} {m.get('question','')}"
                sc = _lexical_sim(query_str, doc)
            if same_block:
                sc += 0.35
            if sc >= 0.42 or same_block:
                scored.append((sc, m))
        scored.sort(key=lambda p: (p[0], p[1].get("ts", 0)), reverse=True)
        out = []
        for sc, m in scored[:top_k]:
            copy = {k: v for k, v in m.items() if k != "embedding"}
            copy["relevance"] = round(float(sc), 3)
            out.append(copy)
        return out

    def get_block_history(self, book_id: str, block_id: str) -> list[dict]:
        return db.get_block_memories(book_id, block_id, limit=8)

    def record_interaction(self, api_key: str, item: dict) -> dict:
        reply_quote = (item.get("reply_to_quote") or "").strip()[:500]
        raw_ans = (item.get("answer") or "").strip()
        first_sentence = re.split(r"(?<=[.!؟\n])\s+", raw_ans, maxsplit=1)[0].strip()
        covered_gist = re.sub(r"\s+", " ", first_sentence)[:160]
        embed_input = (
            f"{item.get('book_title','')} | {item.get('chapter_title','')} | {item.get('section','')} | "
            f"{(item.get('selected_text') or '')[:300]} | {reply_quote[:200]} | "
            f"{item.get('question','')} | {raw_ans[:400]}"
        )
        vec = embed_text(api_key, embed_input)
        rec = {
            "id": uuid.uuid4().hex[:12],
            "ts": int(time.time()),
            "date": datetime.now().strftime("%Y-%m-%d %H:%M"),
            "book_id": item.get("book_id", ""),
            "book_title": item.get("book_title", ""),
            "chapter_id": item.get("chapter_id", ""),
            "chapter_title": item.get("chapter_title", ""),
            "block_id": item.get("block_id", ""),
            "book_page": str(item.get("book_page", "")),
            "section": item.get("section", ""),
            "mode": item.get("mode", "custom"),
            "selected_text": (item.get("selected_text") or "")[:600],
            "reply_to_quote": reply_quote,
            "question": item.get("question", ""),
            "covered_gist": covered_gist,
            "answer": raw_ans,
            "model": item.get("model", ""),
            "task_class": item.get("task_class", ""),
            "embedding": vec,
        }
        db.insert_memory_row(rec)

        with STATE_LOCK:
            profile = self.load_profile()
            profile["total_chats"] = int(profile.get("total_chats") or 0) + 1
            studied = profile.setdefault("studied_chapters", {})
            ch_lbl = f"{item.get('book_title', '')} · {item.get('chapter_title') or item.get('chapter_id') or 'General'}".strip(" ·")
            studied[ch_lbl] = int(studied.get(ch_lbl) or 0) + 1
            already = list(profile.get("already_explained") or [])
            sec_tag = (item.get("section") or item.get("chapter_title") or "").strip()
            q_tag = (item.get("question") or "").strip()[:55]
            instant_tag = f"{sec_tag}: {q_tag}" if sec_tag and q_tag else (q_tag or sec_tag)
            if instant_tag and instant_tag not in already and len(already) < 25:
                already.append(instant_tag[:90])
                profile["already_explained"] = already
            profile["last_updated"] = int(time.time())
            db.set_kv("learner_profile", profile)

        t = threading.Thread(target=self._distill_profile_async, args=(api_key, rec), daemon=True)
        t.start()
        return {k: v for k, v in rec.items() if k != "embedding"}

    def _distill_profile_async(self, api_key: str, latest: dict) -> None:
        if not api_key or not DISTILL_SEMAPHORE.acquire(blocking=False):
            return
        try:
            profile = self.load_profile()
            memories = db.load_all_memories(include_embeddings=False, limit=5)
            recent_lines = [
                f"- ({m.get('book_title','')}, {m.get('chapter_title','')}) Q: {m.get('question','')[:130]}"
                for m in memories
            ]
            prompt = (
                "Update a student's cross-book persistent learning profile as compact JSON ONLY.\n"
                "Current profile:\n"
                + json.dumps({
                    "mastered_concepts": profile.get("mastered_concepts", [])[:15],
                    "already_explained": profile.get("already_explained", [])[:18],
                    "focus_areas": profile.get("focus_areas", [])[:10],
                    "preferred_style": profile.get("preferred_style", ""),
                    "recent_summary": profile.get("recent_summary", ""),
                }, ensure_ascii=False)
                + "\n\nRecent interactions:\n"
                + "\n".join(recent_lines)
                + f"\n\nLatest excerpt: {latest.get('selected_text','')[:250]}"
                + f"\nLatest Q: {latest.get('question','')[:200]}"
                + f"\nLatest AI summary: {latest.get('answer','')[:420]}"
                + "\n\nReturn strictly valid JSON (no markdown fences) with keys:\n"
                '{"mastered_concepts": [up to 12 concise concepts], '
                '"already_explained": [up to 20 specific concepts/rules ALREADY explained to skip repeating], '
                '"focus_areas": [up to 8 concepts the student keeps exploring], '
                '"preferred_style": "short Persian sentence describing preferred style", '
                '"recent_summary": "1-2 short Persian sentences summarizing cross-book study progress"}'
            )

            candidates = [
                m for m in ("gemma-4-26b-a4b-it", "gemma-4-31b-it", "gemini-3.5-flash-lite")
                if ROUTER.is_healthy(m)
            ]
            for model in candidates:
                body = {
                    "model": model,
                    "input": [{"type": "text", "text": prompt}],
                    "generation_config": {"max_output_tokens": 650},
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
                try:
                    with urllib.request.urlopen(req, timeout=20) as resp:
                        data = json.loads(resp.read().decode("utf-8"))
                    ROUTER.record_call(model, ok=True)
                    text = ""
                    for step in data.get("steps") or []:
                        if step.get("type") == "model_output":
                            for item in step.get("content") or []:
                                if item.get("type") == "text":
                                    text += item.get("text", "")
                    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip()).strip()
                    m_json = re.search(r"\{[\s\S]*\}", raw)
                    if not m_json:
                        continue
                    parsed = json.loads(m_json.group(0))
                    with STATE_LOCK:
                        cur = self.load_profile()
                        if isinstance(parsed.get("mastered_concepts"), list):
                            cur["mastered_concepts"] = [str(x)[:70] for x in parsed["mastered_concepts"][:12]]
                        if isinstance(parsed.get("already_explained"), list):
                            cur["already_explained"] = [str(x)[:95] for x in parsed["already_explained"][:20] if str(x).strip()]
                        if isinstance(parsed.get("focus_areas"), list):
                            cur["focus_areas"] = [str(x)[:70] for x in parsed["focus_areas"][:8]]
                        if isinstance(parsed.get("preferred_style"), str) and parsed["preferred_style"].strip():
                            cur["preferred_style"] = parsed["preferred_style"].strip()[:220]
                        if isinstance(parsed.get("recent_summary"), str) and parsed["recent_summary"].strip():
                            cur["recent_summary"] = parsed["recent_summary"].strip()[:400]
                        cur["last_updated"] = int(time.time())
                        db.set_kv("learner_profile", cur)
                    return
                except urllib.error.HTTPError as e:
                    ROUTER.record_call(model, ok=False, http_code=e.code, err_msg=str(e.reason))
                except Exception:
                    continue
        finally:
            DISTILL_SEMAPHORE.release()

    def public_snapshot(self, limit: int = 40) -> dict:
        memories = db.load_all_memories(include_embeddings=False, limit=max(limit, 1))
        total_cnt = len(db.load_all_memories(include_embeddings=False, limit=400))
        return {
            "profile": self.load_profile(),
            "memories": memories[:limit] if limit > 0 else [],
            "memory_count": total_cnt,
            "quota_status": ROUTER.get_status_summary(),
        }


MEMORY = AdaptiveMemory()
