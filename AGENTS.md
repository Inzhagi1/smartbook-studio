# SmartBook Studio — Project Rules & Auto-Roster

This is **SmartBook Studio**, a Persian (RTL) Windows desktop library & academic reader:
Python (`pywebview` + local HTTP `app_server.py` + SQLite/FTS5 `db.py`/`library.db` + PyMuPDF `pdf_ingestor.py` + `router_memory.py` Gemini router & Live Voice) and vanilla HTML/CSS/JS frontend (`web/`).

## Automatic Skill Usage (no need to name skills in chat)

For every task in this project, automatically select the matching `agency-*` skill(s) from the
project-local `.claude/skills/<slug>/SKILL.md` (checked into the repo so cloud sessions see them
too). If that folder is absent, fall back to the user-global
`~/.gemini/config/skills/<slug>/SKILL.md`. Read the relevant `SKILL.md` before editing.
The user will not list skill names; pick them from this routing table:

| Task area | Skills to consult automatically |
| --- | --- |
| UI / CSS / layout / components / visual polish | `agency-frontend-developer`, `agency-ui-designer`, `agency-ux-architect`, `agency-ui-finish-gate-reviewer` |
| Persian RTL, mixed fa/en text, digits, i18n | `agency-internationalization-engineer` |
| Accessibility, contrast, keyboard/focus | `agency-accessibility-auditor` |
| `app_server.py`, local APIs, architecture | `agency-backend-architect` |
| SQLite schema, FTS5, queries, indexes | `agency-database-optimizer` |
| PDF/OCR extraction bugs, text cleanup rules | `agency-ai-data-remediation-engineer`, `agency-pdf-engine-architect` |
| Windows packaging, webview, updates | `agency-desktop-app-engineer` |
| Gemini models, router, prompts, memory | `agency-ai-engineer`, `agency-prompt-engineer`, `agency-rag-pipeline-engineer`, `agency-autonomous-optimization-architect` |
| Live Voice / audio / transcription | `agency-voice-ai-integration-engineer` |
| Highlights, notes, knowledge memory | `agency-zk-steward` |
| Tests, Playwright, QA evidence, release gate | `agency-test-automation-engineer`, `agency-evidence-collector`, `agency-reality-checker` |
| Code review, small safe diffs, onboarding | `agency-code-reviewer`, `agency-minimal-change-engineer`, `agency-codebase-onboarding-engineer` |
| Secrets, local server, prompt injection, vibe-code audit | `agency-ai-generated-code-security-auditor`, `agency-secrets-credential-hygiene-engineer` |
| README / CHANGELOG / release docs | `agency-technical-writer`, `agency-git-workflow-master` |

Rules:
- Read only the 1–3 matching `SKILL.md` files per task; do not load all skills at once.
- For UI redesign work, also apply the `unslop` skill and `ponytail` minimal-change discipline.
- If a task spans several areas, handle it in order: architecture/data → implementation → tests/evidence → review.

## Project Guardrails

- Keep the running desktop app (`SmartBook_Studio.pyw`) open during updates; never kill it.
- After code changes run `py verify_studio.py` and report the real result (zero failures required before release).
- GitHub releases (`Inzhagi1/smartbook-studio`, **public repository**): RTL release notes, code-only descriptions — never mention private book titles, authors, or chapter names in commits/CHANGELOG/releases.
- Release batching policy: do **NOT** push or release to GitHub after every single small change; keep changes local, track pending updates, and proactively suggest publishing a new release only once 2–3+ meaningful improvements/fixes accumulate (or when the user explicitly asks).
- UI conventions: `dir="rtl" lang="fa"` root, warm paper/ink palette, Vazirmatn + mono for figures, Western digits, line icons (no emoji), named transitions only.
