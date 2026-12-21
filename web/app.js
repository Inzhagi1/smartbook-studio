let _bookSeq = 0, _chapterSeq = 0, _searchSeq = 0, _askInFlight = false;

const state = {
  view: "library", // "library" | "reader"
  books: [],
  collections: [],
  selectedBookId: "",
  activeFilter: "all", // "all" | "starred" | "needs_agy" | "agy_refined" | "col:<id>" | "tag:<tag>"
  searchMode: "fts", // "fts" | "semantic"

  // Active reader state
  activeBook: null,
  chaptersMeta: [],
  activeChapterId: "",
  activeChapterTitle: "",
  blocks: [],
  blockIndexById: new Map(),
  highlights: [],
  notes: [],

  // AI chat state
  lang: "fa",
  model: "auto",
  activeSelection: null,
  pendingSelection: null,
  replyQuote: "",
  replyTargetMsgId: "",
  pendingReplyText: "",
  pendingReplyMsgId: "",
  lastInteractionId: "",
  lastUsedModel: "",
  memorySnap: { profile: {}, memories: [], memory_count: 0, quota_status: [] },
  searchTimer: null,
  agyTargetBookId: "",
  attachBookId: "",
  pickedFileObj: null,
};

const els = {
  backToLibBtn: document.getElementById("backToLibBtn"),
  toggleTocBtn: document.getElementById("toggleTocBtn"),
  brandTitle: document.getElementById("brandTitle"),
  brandSub: document.getElementById("brandSub"),
  chapterSelect: document.getElementById("chapterSelect"),
  studyTimeBadge: document.getElementById("studyTimeBadge"),
  searchInput: document.getElementById("searchInput"),
  searchModeBtn: document.getElementById("searchModeBtn"),
  searchCount: document.getElementById("searchCount"),
  searchDropdown: document.getElementById("searchDropdown"),
  importBookBtn: document.getElementById("importBookBtn"),
  menuAddBookBtn: document.getElementById("menuAddBookBtn"),
  moreMenuWrap: document.getElementById("moreMenuWrap"),
  moreMenuBtn: document.getElementById("moreMenuBtn"),
  moreMenuPopover: document.getElementById("moreMenuPopover"),
  moreKeyWarnDot: document.getElementById("moreKeyWarnDot"),
  agyTopBtn: document.getElementById("agyTopBtn"),
  langToggleBtn: document.getElementById("langToggleBtn"),
  langLabel: document.getElementById("langLabel"),
  modelSelect: document.getElementById("modelSelect"),
  settingsBtn: document.getElementById("settingsBtn"),
  refreshAppBtn: document.getElementById("refreshAppBtn"),
  toggleAiBtn: document.getElementById("toggleAiBtn"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),
  keyDot: document.getElementById("keyDot"),

  // Library View
  libraryView: document.getElementById("libraryView"),
  countAll: document.getElementById("countAll"),
  countStar: document.getElementById("countStar"),
  countNeedsAgy: document.getElementById("countNeedsAgy"),
  countRefined: document.getElementById("countRefined"),
  collectionList: document.getElementById("collectionList"),
  newColBtn: document.getElementById("newColBtn"),
  tagCloud: document.getElementById("tagCloud"),
  libProfileSummary: document.getElementById("libProfileSummary"),
  ingestBanner: document.getElementById("ingestBanner"),
  ingestMsg: document.getElementById("ingestMsg"),
  ingestPct: document.getElementById("ingestPct"),
  ingestBar: document.getElementById("ingestBar"),
  libViewHeading: document.getElementById("libViewHeading"),
  booksGrid: document.getElementById("booksGrid"),
  openGlobalMemoryBtn: document.getElementById("openGlobalMemoryBtn"),

  // Inspector
  inspectorEmpty: document.getElementById("inspectorEmpty"),
  inspectorBody: document.getElementById("inspectorBody"),
  inspStatusBadge: document.getElementById("inspStatusBadge"),
  inspStarBtn: document.getElementById("inspStarBtn"),
  inspOpenBtn: document.getElementById("inspOpenBtn"),
  inspAgyBtn: document.getElementById("inspAgyBtn"),
  inspStats: document.getElementById("inspStats"),
  inspIsbn: document.getElementById("inspIsbn"),
  inspLookupIsbnBtn: document.getElementById("inspLookupIsbnBtn"),
  inspIsbnMsg: document.getElementById("inspIsbnMsg"),
  inspTitle: document.getElementById("inspTitle"),
  inspAuthors: document.getElementById("inspAuthors"),
  inspYear: document.getElementById("inspYear"),
  inspCategory: document.getElementById("inspCategory"),
  inspPublisher: document.getElementById("inspPublisher"),
  inspTags: document.getElementById("inspTags"),
  inspColChecks: document.getElementById("inspColChecks"),
  inspSaveBtn: document.getElementById("inspSaveBtn"),
  inspSavedMsg: document.getElementById("inspSavedMsg"),
  inspBibtex: document.getElementById("inspBibtex"),
  copyBibtexBtn: document.getElementById("copyBibtexBtn"),
  exportMdBtn: document.getElementById("exportMdBtn"),
  exportAnkiBtn: document.getElementById("exportAnkiBtn"),
  exportBibBtn: document.getElementById("exportBibBtn"),
  inspDeleteBtn: document.getElementById("inspDeleteBtn"),

  // Reader View
  readerView: document.getElementById("readerView"),
  tocSidebar: document.getElementById("tocSidebar"),
  chapterNav: document.getElementById("chapterNav"),
  tocNav: document.getElementById("tocNav"),
  readerScroll: document.getElementById("readerScroll"),
  bookContent: document.getElementById("bookContent"),
  prevChBtn: document.getElementById("prevChBtn"),
  nextChBtn: document.getElementById("nextChBtn"),
  aiDrawer: document.getElementById("aiDrawer"),
  closeAiDrawerBtn: document.getElementById("closeAiDrawerBtn"),
  zoomOutBtn: document.getElementById("zoomOutBtn"),
  zoomResetBtn: document.getElementById("zoomResetBtn"),
  zoomInBtn: document.getElementById("zoomInBtn"),
  pageJumpForm: document.getElementById("pageJumpForm"),
  pageJumpInput: document.getElementById("pageJumpInput"),
  pageJumpBtn: document.getElementById("pageJumpBtn"),
  libZoomOutBtn: document.getElementById("libZoomOutBtn"),
  libZoomResetBtn: document.getElementById("libZoomResetBtn"),
  libZoomInBtn: document.getElementById("libZoomInBtn"),
  tabAiBtn: document.getElementById("tabAiBtn"),
  tabNotesBtn: document.getElementById("tabNotesBtn"),
  tabMemoryBtn: document.getElementById("tabMemoryBtn"),
  notesCount: document.getElementById("notesCount"),
  memoryCount: document.getElementById("memoryCount"),
  aiPanel: document.getElementById("aiPanel"),
  notesPanel: document.getElementById("notesPanel"),
  memoryPanel: document.getElementById("memoryPanel"),
  contextPreview: document.getElementById("contextPreview"),
  crossRefBox: document.getElementById("crossRefBox"),
  chatHistoryBar: document.getElementById("chatHistoryBar"),
  loadChapterHistoryBtn: document.getElementById("loadChapterHistoryBtn"),
  clearChatViewBtn: document.getElementById("clearChatViewBtn"),
  chatMessages: document.getElementById("chatMessages"),
  askForm: document.getElementById("askForm"),
  replyBanner: document.getElementById("replyBanner"),
  replyBannerText: document.getElementById("replyBannerText"),
  clearReplyBtn: document.getElementById("clearReplyBtn"),
  questionInput: document.getElementById("questionInput"),
  sendBtn: document.getElementById("sendBtn"),
  highlightsList: document.getElementById("highlightsList"),
  notesList: document.getElementById("notesList"),
  readerExportMdBtn: document.getElementById("readerExportMdBtn"),
  readerExportAnkiBtn: document.getElementById("readerExportAnkiBtn"),
  profileDepthBadge: document.getElementById("profileDepthBadge"),
  profileBox: document.getElementById("profileBox"),
  quotaGrid: document.getElementById("quotaGrid"),
  memoryList: document.getElementById("memoryList"),
  clearMemoryBtn: document.getElementById("clearMemoryBtn"),

  // Popovers & Modals
  selectionPopover: document.getElementById("selectionPopover"),
  replyPopover: document.getElementById("replyPopover"),
  replyQuoteBtn: document.getElementById("replyQuoteBtn"),

  importModal: document.getElementById("importModal"),
  closeImportModalBtn: document.getElementById("closeImportModalBtn"),
  importIsbn: document.getElementById("importIsbn"),
  lookupImportIsbnBtn: document.getElementById("lookupImportIsbnBtn"),
  importIsbnBadge: document.getElementById("importIsbnBadge"),
  importPdfPath: document.getElementById("importPdfPath"),
  importPdfFile: document.getElementById("importPdfFile"),
  importFileBadge: document.getElementById("importFileBadge"),
  browsePdfBtn: document.getElementById("browsePdfBtn"),
  importTitle: document.getElementById("importTitle"),
  importAuthors: document.getElementById("importAuthors"),
  importCollection: document.getElementById("importCollection"),
  importPublisher: document.getElementById("importPublisher"),
  importYear: document.getElementById("importYear"),
  importCategory: document.getElementById("importCategory"),
  importTags: document.getElementById("importTags"),
  startImportBtn: document.getElementById("startImportBtn"),
  importMsg: document.getElementById("importMsg"),

  agyModal: document.getElementById("agyModal"),
  closeAgyModalBtn: document.getElementById("closeAgyModalBtn"),
  agyBookLabel: document.getElementById("agyBookLabel"),
  agyCustomNote: document.getElementById("agyCustomNote"),
  agyPromptBox: document.getElementById("agyPromptBox"),
  agyPromptOutput: document.getElementById("agyPromptOutput"),
  submitAgyBtn: document.getElementById("submitAgyBtn"),
  copyAgyPromptBtn: document.getElementById("copyAgyPromptBtn"),

  imgLightbox: document.getElementById("imgLightbox"),
  lightboxTitle: document.getElementById("lightboxTitle"),
  lbZoomOutBtn: document.getElementById("lbZoomOutBtn"),
  lbZoomPct: document.getElementById("lbZoomPct"),
  lbZoomInBtn: document.getElementById("lbZoomInBtn"),
  lbFitBtn: document.getElementById("lbFitBtn"),
  lbActualBtn: document.getElementById("lbActualBtn"),
  lbAskAiBtn: document.getElementById("lbAskAiBtn"),
  lbAttachChatBtn: document.getElementById("lbAttachChatBtn"),
  lbVoiceBtn: document.getElementById("lbVoiceBtn"),
  lbCloseBtn: document.getElementById("lbCloseBtn"),
  lightboxStage: document.getElementById("lightboxStage"),
  lightboxImg: document.getElementById("lightboxImg"),
  agyMsg: document.getElementById("agyMsg"),

  liveVoiceTopBtn: document.getElementById("liveVoiceTopBtn"),
  liveTopDot: document.getElementById("liveTopDot"),
  liveVoiceModal: document.getElementById("liveVoiceModal"),
  closeLiveVoiceBtn: document.getElementById("closeLiveVoiceBtn"),
  liveOrbMini: document.getElementById("liveOrbMini"),
  liveStatusText: document.getElementById("liveStatusText"),
  liveModelSelect: document.getElementById("liveModelSelect"),
  liveVoiceSelect: document.getElementById("liveVoiceSelect"),
  liveVadSelect: document.getElementById("liveVadSelect"),
  liveWave: document.getElementById("liveWave"),
  liveContextChip: document.getElementById("liveContextChip"),
  liveTranscript: document.getElementById("liveTranscript"),
  liveConnectBtn: document.getElementById("liveConnectBtn"),
  livePttBtn: document.getElementById("livePttBtn"),
  liveMuteBtn: document.getElementById("liveMuteBtn"),
  liveSendCtxBtn: document.getElementById("liveSendCtxBtn"),
  liveTextForm: document.getElementById("liveTextForm"),
  liveTextInput: document.getElementById("liveTextInput"),

  globalMemModal: document.getElementById("globalMemModal"),
  closeGlobalMemBtn: document.getElementById("closeGlobalMemBtn"),
  globalMemContent: document.getElementById("globalMemContent"),

  settingsModal: document.getElementById("settingsModal"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  apiKeyInput: document.getElementById("apiKeyInput"),
  defaultModelInput: document.getElementById("defaultModelInput"),
  saveSettingsBtn: document.getElementById("saveSettingsBtn"),
  currentKeyInfo: document.getElementById("currentKeyInfo"),
  settingsMsg: document.getElementById("settingsMsg"),
};

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const _svg = (d) => `<svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICO = {
  arrowRight: _svg('<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'),
  arrowLeft: _svg('<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>'),
  chevronRight: _svg('<path d="m9 18 6-6-6-6"/>'),
  chevronLeft: _svg('<path d="m15 18-6-6 6-6"/>'),
  search: _svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  menu: _svg('<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>'),
  list: _svg('<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>'),
  x: _svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>'),
  star: _svg('<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>'),
  starFilled: '<svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/></svg>',
  clock: _svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  bookOpen: _svg('<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/>'),
  paperclip: _svg('<path d="m21 11.5-8.8 8.8a5.5 5.5 0 0 1-7.8-7.8l8.8-8.8a3.7 3.7 0 0 1 5.2 5.2l-8.8 8.8a1.8 1.8 0 0 1-2.6-2.6l8.1-8.1"/>'),
  copy: _svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  refresh: _svg('<path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/>'),
  bookmark: _svg('<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'),
  image: _svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m21 15-4.5-4.5L6 21"/>'),
  mic: _svg('<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path d="M8 21h8"/>'),
  stop: _svg('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
  eye: _svg('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/>'),
  eyeOff: _svg('<path d="M2 2l20 20"/><path d="M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.1 3.8"/><path d="M6.2 7.4A16 16 0 0 0 2 12s3.5 6 10 6a9.6 9.6 0 0 0 4.1-.9"/><path d="M9.9 9.9a2.5 2.5 0 0 0 4.2 3.1"/>'),
  reply: _svg('<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>').replace('class="ico"', 'class="ico icon-directional"'),
  send: _svg('<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>').replace('class="ico"', 'class="ico icon-directional"'),
  moon: _svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  sun: _svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.3 17.7-1.4 1.4"/><path d="m19.1 4.9-1.4 1.4"/>'),
  library: _svg('<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 0 2 2h13"/><path d="M9 7h6"/><path d="M9 11h6"/>'),
  zoomIn: _svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M11 8v6"/><path d="M8 11h6"/>'),
  zoomOut: _svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/><path d="M8 11h6"/>'),
  fit: _svg('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>'),
  check: _svg('<path d="M20 6 9 17l-5-5"/>'),
};
function hydrateStaticIcons() {
  document.querySelectorAll('[data-ico]').forEach((el) => {
    const key = el.dataset.ico;
    el.innerHTML = ICO[key] || '';
  });
}

function statusLabel(st) {
  if (st === "agy_refined") return "تاییدشده";
  if (st === "needs_agy") return "در صف";
  if (st === "reference_only") return "بدون PDF";
  if (st === "processing") return "در حال پردازش";
  if (st === "error") return "خطا";
  return "آماده مطالعه";
}

function setPickedPdf(file) {
  state.pickedFileObj = file;
  if (!file) {
    els.importFileBadge.classList.add("hidden");
    els.importFileBadge.textContent = "";
    return;
  }
  const mb = (file.size / (1024 * 1024)).toFixed(1);
  els.importFileBadge.textContent = `فایل انتخاب‌شده: ${file.name} (${mb} MB)`;
  els.importFileBadge.classList.remove("hidden");
  els.importPdfPath.value = file.name;
  if (!els.importTitle.value.trim()) {
    els.importTitle.value = file.name.replace(/\.pdf$/i, "").replace(/[_]+/g, " ");
  }
}

function openImportModal(prefillBook = null) {
  setPickedPdf(null);
  state.attachBookId = prefillBook ? prefillBook.id : "";
  els.importIsbn.value = prefillBook?.isbn || "";
  els.importIsbnBadge.classList.add("hidden");
  els.importIsbnBadge.textContent = "";
  els.importPdfPath.value = "";
  els.importTitle.value = prefillBook?.title || "";
  els.importAuthors.value = prefillBook?.authors || "";
  els.importPublisher.value = prefillBook?.publisher || "";
  els.importYear.value = prefillBook?.year || "";
  els.importCategory.value = prefillBook?.category || "";
  els.importTags.value = (prefillBook?.tags || []).join(", ");
  els.importMsg.textContent = "";
  els.startImportBtn.textContent = prefillBook ? "اتصال PDF و پردازش کتاب" : "افزودن کتاب به کتابخانه";
  els.importModal.classList.remove("hidden");
}

async function lookupIsbnMetadata(rawIsbn) {
  const cleaned = String(rawIsbn || "").trim();
  if (!cleaned) return { ok: false, error: "لطفاً کد ISBN را وارد کنید." };
  const res = await fetch(`/api/isbn-lookup?isbn=${encodeURIComponent(cleaned)}`);
  const raw = await res.text();
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch (_) {
    if (res.status === 404) {
      return { ok: false, error: "سرور برنامه هنوز با نسخه قدیمی در حال اجراست — پنجره را کامل ببندید و دوباره باز کنید." };
    }
    return { ok: false, error: `پاسخ نامعتبر از سرور (کد ${res.status})` };
  }
  if (!res.ok || !data || data.error) {
    return { ok: false, error: (data && data.error) || "اطلاعاتی برای این ISBN پیدا نشد." };
  }
  return { ok: true, data };
}

function mergeTagsCsv(existingCsv, newTags) {
  const seen = new Set();
  const out = [];
  for (const t of [...String(existingCsv || "").split(","), ...(newTags || [])]) {
    const clean = String(t || "").trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      out.push(clean);
    }
  }
  return out.join(", ");
}

function renderMarkdownWithMath(md) {
  const mathTokens = [];
  let protectedTxt = String(md)
    .replace(/\$\$([\s\S]*?)\$\$/g, (m) => {
      const idx = mathTokens.length;
      mathTokens.push(m);
      return `@@M_DISP_${idx}@@`;
    })
    .replace(/(?<!\\)\$([^\n$]+?)(?<!\\)\$/g, (m) => {
      const idx = mathTokens.length;
      mathTokens.push(m);
      return `@@M_INL_${idx}@@`;
    });

  let html = escHtml(protectedTxt);
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/(?<!\w)\*([^*\n]+?)\*(?!\w)/g, "<em>$1</em>");

  const lines = html.split(/\r?\n/);
  const out = [];
  let inUl = false;
  let inOl = false;
  const closeLists = () => {
    if (inUl) { out.push("</ul>"); inUl = false; }
    if (inOl) { out.push("</ol>"); inOl = false; }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) { closeLists(); continue; }
    if (/^#{1,4}\s+/.test(line)) {
      closeLists();
      out.push(`<h4>${line.replace(/^#{1,4}\s+/, "")}</h4>`);
    } else if (/^[-*•]\s+/.test(line)) {
      if (inOl) { out.push("</ol>"); inOl = false; }
      if (!inUl) { out.push("<ul>"); inUl = true; }
      out.push(`<li>${line.replace(/^[-*•]\s+/, "")}</li>`);
    } else if (/^\d+[.)]\s+/.test(line)) {
      if (inUl) { out.push("</ul>"); inUl = false; }
      if (!inOl) { out.push("<ol>"); inOl = true; }
      out.push(`<li>${line.replace(/^\d+[.)]\s+/, "")}</li>`);
    } else {
      closeLists();
      out.push(`<p>${line}</p>`);
    }
  }
  closeLists();

  let joined = out.join("\n");
  joined = joined.replace(/@@M_(?:DISP|INL)_(\d+)@@/g, (_, idx) => escHtml(mathTokens[Number(idx)]));
  return joined;
}

function applyKatex(container) {
  if (typeof renderMathInElement === "function") {
    try {
      renderMathInElement(container, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false },
          { left: "\\[", right: "\\]", display: true },
        ],
        throwOnError: false,
      });
    } catch (_) {}
  }
}

/* =========================================================
   ZOTERO LIBRARY VIEW LOGIC
   ========================================================= */
async function loadLibrary() {
  const res = await fetch("/api/library");
  const data = await res.json();
  state.books = data.books || [];
  state.collections = data.collections || [];
  if (!state.selectedBookId && state.books.length) {
    state.selectedBookId = state.books[0].id;
  }
  renderLibrarySidebar();
  renderBooksGrid();
  renderInspector();
  populateCollectionSelects();
}

function populateCollectionSelects() {
  els.importCollection.innerHTML = `<option value="">بدون کالکشن</option>`;
  for (const c of state.collections) {
    const opt = document.createElement("option");
    opt.value = c.id;
    opt.textContent = c.name;
    els.importCollection.appendChild(opt);
  }
}

function getFilteredBooks() {
  const f = state.activeFilter;
  return state.books.filter((b) => {
    if (f === "all") return true;
    if (f === "starred") return Number(b.starred) === 1;
    if (f === "needs_agy") return b.status === "needs_agy";
    if (f === "agy_refined") return b.status === "agy_refined";
    if (f.startsWith("col:")) return (b.collections || []).includes(f.slice(4));
    if (f.startsWith("tag:")) return (b.tags || []).includes(f.slice(4));
    return true;
  });
}

function renderLibrarySidebar() {
  els.countAll.textContent = state.books.length;
  els.countStar.textContent = state.books.filter((b) => Number(b.starred) === 1).length;
  els.countNeedsAgy.textContent = state.books.filter((b) => b.status === "needs_agy").length;
  els.countRefined.textContent = state.books.filter((b) => b.status === "agy_refined").length;

  document.querySelectorAll(".lib-filter-btn[data-filter]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.filter === state.activeFilter);
  });

  els.collectionList.innerHTML = "";
  for (const c of state.collections) {
    const btn = document.createElement("button");
    btn.className = `lib-filter-btn ${state.activeFilter === "col:" + c.id ? "active" : ""}`;
    btn.innerHTML = `<span>${escHtml(c.name)}</span><span class="lib-count">${c.book_count || 0}</span>`;
    btn.onclick = () => {
      state.activeFilter = "col:" + c.id;
      renderLibrarySidebar();
      renderBooksGrid();
    };
    els.collectionList.appendChild(btn);
  }

  const tagCounts = new Map();
  for (const b of state.books) {
    for (const t of (b.tags || [])) {
      tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }
  }
  els.tagCloud.innerHTML = "";
  for (const [tag, cnt] of tagCounts.entries()) {
    const chip = document.createElement("button");
    chip.className = `topic-chip tag-btn ${state.activeFilter === "tag:" + tag ? "active" : ""}`;
    chip.dir = "auto";
    chip.textContent = `#${tag} (${cnt})`;
    chip.onclick = () => {
      state.activeFilter = state.activeFilter === "tag:" + tag ? "all" : "tag:" + tag;
      renderLibrarySidebar();
      renderBooksGrid();
    };
    els.tagCloud.appendChild(chip);
  }
}

function renderBooksGrid() {
  const list = getFilteredBooks();
  els.booksGrid.innerHTML = "";
  if (!list.length) {
    els.booksGrid.innerHTML = `<div class="empty-hero" style="grid-column:1/-1; padding:48px;"><div class="empty-hero-icon">${ICO.library}</div><div class="empty-hero-title">کتابی در این بخش وجود ندارد</div><div class="empty-hint">با دکمه «افزودن کتاب» یک فایل PDF انتخاب کنید</div></div>`;
    return;
  }

  for (const b of list) {
    const card = document.createElement("div");
    card.className = `book-card ${b.id === state.selectedBookId ? "selected" : ""}`;
    card.dataset.bookId = b.id;
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `${b.title || "کتاب"} — نمایش مشخصات`);
    const initials = (b.title || "BK").slice(0, 2).toUpperCase();
    const tagsHtml = (b.tags || []).slice(0, 2).map((t) => `<span class="topic-chip skip minimal-tag" dir="auto">#${escHtml(t)}</span>`).join("");
    card.innerHTML = `
      <div class="book-card-top">
        <div class="book-spine">${escHtml(initials)}</div>
        <div class="book-card-info">
          <div class="book-card-title">${escHtml(b.title)}</div>
          <div class="book-card-authors">${escHtml(b.authors || "نامشخص")} ${b.year ? `· ${escHtml(b.year)}` : ""}</div>
        </div>
        ${Number(b.starred) ? `<span class="card-star">${ICO.starFilled}</span>` : ""}
      </div>
      <div class="book-card-meta">
        <span class="status-pill ${escHtml(b.status)}">${statusLabel(b.status)}</span>
        <span>${b.total_chapters} فصل</span>
        <span>${b.total_pages} صفحه</span>
        <span>${b.total_graphics} شکل</span>
        <span class="meta-time">${ICO.clock} ${escHtml(formatStudyDuration(getEffectiveStudySeconds(b)))}</span>
      </div>
      ${tagsHtml ? `<div class="chip-row">${tagsHtml}</div>` : ""}
      <div class="book-card-actions">
        <button class="primary-btn card-open-btn" style="flex:1">${b.status === "reference_only" ? `${ICO.paperclip} اتصال PDF` : `${ICO.bookOpen} مطالعه`}</button>
        <button class="mini-btn card-agy-btn" title="ارسال برای اصلاح حرفه‌ای به Antigravity">Antigravity</button>
      </div>
    `;
    const selectCard = () => {
      state.selectedBookId = b.id;
      renderBooksGrid();
      renderInspector();
    };
    card.onclick = (e) => { if (!e.target.closest("button")) selectCard(); };
    card.onkeydown = (e) => {
      if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button")) {
        e.preventDefault();
        selectCard();
      }
    };
    const openOrAttach = () => b.status === "reference_only"
      ? openImportModal(b)
      : openBook(b.id, b.progress_chapter_id, b.progress_block_id, { resumeBook: true });
    card.ondblclick = openOrAttach;
    card.querySelector(".card-open-btn").onclick = openOrAttach;
    card.querySelector(".card-agy-btn").onclick = () => openAgyModal(b.id);
    els.booksGrid.appendChild(card);
  }
}

function renderInspector() {
  const b = state.books.find((x) => x.id === state.selectedBookId);
  if (!b) {
    els.inspectorEmpty.classList.remove("hidden");
    els.inspectorBody.classList.add("hidden");
    return;
  }
  els.inspectorEmpty.classList.add("hidden");
  els.inspectorBody.classList.remove("hidden");
  els.inspStatusBadge.className = `status-pill ${b.status}`;
  els.inspStatusBadge.textContent = statusLabel(b.status);
  els.inspStarBtn.innerHTML = Number(b.starred) ? ICO.starFilled : ICO.star;
  els.inspStarBtn.classList.toggle("is-starred", Boolean(Number(b.starred)));
  els.inspStats.textContent = `${b.total_chapters} فصل · ${b.total_pages} صفحه · ${b.total_blocks} بلوک متنی · ${b.total_graphics} تصویر/جدول · مطالعه: ${formatStudyDuration(getEffectiveStudySeconds(b))}`;
  els.inspIsbn.value = b.isbn || "";
  els.inspIsbnMsg.textContent = "";
  els.inspTitle.value = b.title || "";
  els.inspAuthors.value = b.authors || "";
  els.inspYear.value = b.year || "";
  els.inspCategory.value = b.category || "";
  els.inspPublisher.value = b.publisher || "";
  els.inspTags.value = (b.tags || []).join(", ");
  els.inspBibtex.textContent = b.bibtex || "";
  els.inspSavedMsg.textContent = "";
  els.inspOpenBtn.innerHTML = b.status === "reference_only" ? `${ICO.paperclip} اتصال فایل PDF` : `${ICO.bookOpen} باز کردن کتاب`;

  els.inspColChecks.innerHTML = "";
  for (const c of state.collections) {
    const lbl = document.createElement("label");
    lbl.className = "col-check-chip";
    const checked = (b.collections || []).includes(c.id) ? "checked" : "";
    lbl.innerHTML = `<input type="checkbox" value="${escHtml(c.id)}" ${checked} /> ${escHtml(c.name)}`;
    els.inspColChecks.appendChild(lbl);
  }
}

const _BOOK_ASSET_BUST = String(Date.now());
const _bookAssetUrl = (bookId, relPath) => `/books/${encodeURIComponent(bookId)}/${relPath}?v=${_BOOK_ASSET_BUST}`;
let _isRestoringPosition = false;
let _restoreCancelFn = null;

function _getReaderScrollAnchor() {
  const sc = els.readerScroll;
  if (!sc || state.view !== "reader" || !els.bookContent?.children?.length) return null;
  if (sc.scrollTop <= 4) {
    const first = els.bookContent.firstElementChild;
    return {
      anchorEl: first,
      blockId: first?.dataset?.blockId || first?.id || "",
      offsetFrac: 0,
      bookPage: first?.dataset?.bookPage || "",
    };
  }
  const scR = sc.getBoundingClientRect();
  const refY = scR.top + 60;
  for (const el of els.bookContent.children) {
    const r = el.getBoundingClientRect();
    if (r.height > 0 && r.bottom >= refY) {
      return {
        anchorEl: el,
        blockId: el.dataset?.blockId || el.id || "",
        offsetFrac: Math.max(-1.0, Math.min(1.5, (refY - r.top) / r.height)),
        bookPage: el.dataset?.bookPage || "",
      };
    }
  }
  return null;
}

function _pinReaderAnchor(anchorEl, offsetFrac = 0) {
  const sc = els.readerScroll;
  if (!sc || !anchorEl || !document.body.contains(anchorEl)) return false;
  void els.bookContent?.offsetHeight;
  const scR = sc.getBoundingClientRect();
  const elR = anchorEl.getBoundingClientRect();
  const desiredTop = scR.top + 60 - (Number(offsetFrac) || 0) * elR.height;
  const delta = elR.top - desiredTop;
  sc.scrollTop = Math.max(0, sc.scrollTop + delta);
  return true;
}

function _syncReaderZoomLayout() {
  const z = state.readerZoom || 1;
  const sc = els.readerScroll;
  if (els.bookContent) {
    els.bookContent.style.zoom = String(z);
    const avail = Math.max(360, (sc?.clientWidth || 960) - 72);
    const fitUnzoomed = Math.min(740, Math.floor(avail / z));
    els.bookContent.style.maxWidth = `${Math.max(320, fitUnzoomed)}px`;
  }
  if (els.zoomResetBtn) els.zoomResetBtn.textContent = `${Math.round(z * 100)}%`;
}

let _progressDbTimer = null;
let _lastDbProgSent = "";

function _getBookProgressMap() {
  try {
    const raw = localStorage.getItem("smartbook_book_progress");
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (_) {
    return {};
  }
}

function _getSavedBookProgress(bookId) {
  if (!bookId) return null;
  const map = _getBookProgressMap();
  return map[bookId] || null;
}

function _persistBookProgressDb(syncNow = false, bookId = "", chapterId = "", blockId = "") {
  const bid = bookId || state.activeBook?.id || "";
  const chId = chapterId || state.activeChapterId || "";
  const blkId = blockId || _getSavedBookProgress(bid)?.blockId || state.activeBook?.progress_block_id || "";
  if (!bid || !chId) return;
  const sig = `${bid}|${chId}|${blkId}`;
  if (sig === _lastDbProgSent && !syncNow) return;
  const send = () => {
    _lastDbProgSent = sig;
    fetch("/api/books/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: bid, progress_chapter_id: chId, progress_block_id: blkId }),
      keepalive: !!syncNow,
    }).catch(() => {});
  };
  if (syncNow) {
    clearTimeout(_progressDbTimer);
    send();
  } else {
    clearTimeout(_progressDbTimer);
    _progressDbTimer = setTimeout(send, 900);
  }
}

function _saveResumeState(overrideBlockId = "", overrideBookPage = "", syncDbNow = false) {
  if (_isRestoringPosition) return;
  try {
    const anchor = _getReaderScrollAnchor();
    const blockId = overrideBlockId || anchor?.blockId || "";
    const offsetFrac = overrideBlockId ? 0 : (anchor?.offsetFrac ?? 0);
    const bookPage = overrideBookPage || anchor?.bookPage || els.pageJumpInput?.placeholder || "";
    const scrollTop = Math.round(els.readerScroll?.scrollTop || 0);
    const snap = {
      view: state.view,
      bookId: state.activeBook?.id || "",
      chapterId: state.activeChapterId || "",
      blockId,
      offsetFrac,
      bookPage,
      scrollTop,
      selectedBookId: state.selectedBookId || "",
      ts: Date.now(),
    };
    localStorage.setItem("smartbook_resume_state", JSON.stringify(snap));
    if (state.view === "reader" && snap.bookId && snap.chapterId) {
      const map = _getBookProgressMap();
      map[snap.bookId] = {
        bookId: snap.bookId,
        chapterId: snap.chapterId,
        blockId,
        offsetFrac,
        bookPage,
        scrollTop,
        ts: snap.ts,
      };
      localStorage.setItem("smartbook_book_progress", JSON.stringify(map));
      if (state.activeBook) {
        state.activeBook.progress_chapter_id = snap.chapterId;
        if (blockId) state.activeBook.progress_block_id = blockId;
      }
      const inList = state.books.find((x) => x.id === snap.bookId);
      if (inList) {
        inList.progress_chapter_id = snap.chapterId;
        if (blockId) inList.progress_block_id = blockId;
      }
      _persistBookProgressDb(syncDbNow, snap.bookId, snap.chapterId, blockId);
    }
  } catch (_) {}
}

function _restoreReaderPosition(r) {
  if (!r || !els.readerScroll || !els.bookContent) {
    _isRestoringPosition = false;
    return;
  }
  if (_restoreCancelFn) { _restoreCancelFn(); _restoreCancelFn = null; }

  const findAnchor = () => {
    if (r.blockId) {
      const byId = document.getElementById(r.blockId);
      if (byId) return { el: byId, frac: Number(r.offsetFrac) || 0 };
    }
    if (r.bookPage) {
      const escP = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(String(r.bookPage)) : String(r.bookPage);
      const byPage = els.bookContent.querySelector(`[data-book-page="${escP}"]`);
      if (byPage) return { el: byPage, frac: 0 };
    }
    return null;
  };

  const applyTarget = () => {
    const match = findAnchor();
    if (match) {
      _pinReaderAnchor(match.el, match.frac);
    } else if (r.scrollTop) {
      els.readerScroll.scrollTop = Number(r.scrollTop) || 0;
    }
    updateCurrentPageIndicator();
  };

  applyTarget();
  let stopped = false;
  let ro = null;
  let doneTimer = null;
  const cleanup = () => {
    if (stopped) return;
    stopped = true;
    _isRestoringPosition = false;
    if (_restoreCancelFn === cleanup) _restoreCancelFn = null;
    ["wheel", "touchstart", "mousedown", "keydown"].forEach((ev) => {
      window.removeEventListener(ev, cleanup);
    });
    if (ro) { try { ro.disconnect(); } catch (_) {} ro = null; }
    clearTimeout(doneTimer);
    _saveResumeState();
  };
  _restoreCancelFn = cleanup;
  ["wheel", "touchstart", "mousedown", "keydown"].forEach((ev) => {
    window.addEventListener(ev, cleanup, { passive: true, once: true });
  });

  // Re-pin exact block while images/fonts/layout settle (up to 2.2s, cancelled immediately on user input)
  requestAnimationFrame(() => { if (!stopped) applyTarget(); });
  for (const img of els.bookContent.querySelectorAll("img")) {
    if (!img.complete) {
      img.addEventListener("load", () => { if (!stopped) applyTarget(); }, { once: true });
      img.addEventListener("error", () => { if (!stopped) applyTarget(); }, { once: true });
    }
  }
  if (typeof ResizeObserver === "function" && els.bookContent) {
    ro = new ResizeObserver(() => {
      if (!stopped) applyTarget();
    });
    ro.observe(els.bookContent);
  }
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => { if (!stopped) applyTarget(); }).catch(() => {});
  }
  doneTimer = setTimeout(cleanup, 2200);
}

const studyTimer = {
  lastActivityTs: Date.now(),
  flushing: false,
  retryAfterTs: 0,
};

function _getPendingStudyMap() {
  try {
    const raw = localStorage.getItem("smartbook_pending_study");
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (_) {
    return {};
  }
}

function _setPendingStudyMap(map) {
  try {
    localStorage.setItem("smartbook_pending_study", JSON.stringify(map));
  } catch (_) {}
}

function _addPendingStudySec(bookId, sec = 1) {
  if (!bookId || sec <= 0) return 0;
  const m = _getPendingStudyMap();
  m[bookId] = Math.max(0, Math.floor(Number(m[bookId] || 0) + sec));
  _setPendingStudyMap(m);
  return m[bookId];
}

function _consumePendingStudySec(bookId, sent) {
  if (!bookId || sent <= 0) return;
  const m = _getPendingStudyMap();
  const rem = Math.max(0, Math.floor(Number(m[bookId] || 0) - sent));
  if (rem > 0) m[bookId] = rem;
  else delete m[bookId];
  _setPendingStudyMap(m);
}

function getEffectiveStudySeconds(book) {
  if (!book) return 0;
  const pending = Math.floor(Number(_getPendingStudyMap()[book.id] || 0));
  return Math.max(0, Math.floor(Number(book.study_seconds || 0)) + pending);
}

function formatStudyDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (s === 0) return "0 دقیقه";
  if (s < 60) return `${s} ثانیه`;
  if (s < 3600) return `${Math.floor(s / 60)} دقیقه`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return m > 0 ? `${h} ساعت و ${m} دقیقه` : `${h} ساعت`;
}

function formatStudyHms(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return `${h}:${m}:${sec}`;
}

function touchStudyActivity() {
  studyTimer.lastActivityTs = Date.now();
}

function isStudyCountingActive() {
  if (state.view !== "reader" || !state.activeBook || document.hidden) return false;
  if (typeof liveState !== "undefined" && liveState.connected) return true;
  return (Date.now() - studyTimer.lastActivityTs) < 90000;
}

function renderStudyTimeBadge() {
  if (!els.studyTimeBadge) return;
  if (state.view !== "reader" || !state.activeBook) {
    els.studyTimeBadge.classList.add("hidden");
    return;
  }
  const sec = getEffectiveStudySeconds(state.activeBook);
  const active = isStudyCountingActive();
  els.studyTimeBadge.classList.remove("hidden");
  els.studyTimeBadge.classList.toggle("active", active);
  els.studyTimeBadge.title = `مدت مطالعهٔ ثبت‌شدهٔ این کتاب: ${formatStudyHms(sec)} (ثبت خودکار هنگام مطالعه یا ندای کتاب)`;
  els.studyTimeBadge.innerHTML = `<span class="study-dot"></span><span>${escHtml(formatStudyDuration(sec))}</span>`;
}

async function flushStudyTime(bookId = "", keepalive = false) {
  const bid = bookId || state.activeBook?.id || "";
  const pendingMap = _getPendingStudyMap();
  const totalPending = Math.floor(Number(pendingMap[bid] || 0));
  if (!bid || totalPending <= 0 || studyTimer.flushing) return;
  if (!keepalive && Date.now() < studyTimer.retryAfterTs) return;
  const chunk = Math.min(totalPending, 300);
  studyTimer.flushing = true;
  try {
    const res = await fetch("/api/study-time", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ book_id: bid, seconds: chunk }),
      keepalive: Boolean(keepalive),
    });
    if (res.ok) {
      _consumePendingStudySec(bid, chunk);
      studyTimer.retryAfterTs = 0;
      if (!keepalive) {
        const data = await res.json();
        if (typeof data.study_seconds === "number") {
          const b = state.books.find((x) => x.id === bid);
          if (b) b.study_seconds = data.study_seconds;
          if (state.activeBook && state.activeBook.id === bid) {
            state.activeBook.study_seconds = data.study_seconds;
            renderStudyTimeBadge();
          }
        }
        if ((_getPendingStudyMap()[bid] || 0) > 0) {
          setTimeout(() => flushStudyTime(bid, false), 150);
        }
      }
    } else {
      studyTimer.retryAfterTs = Date.now() + 30000;
    }
  } catch (_) {
    studyTimer.retryAfterTs = Date.now() + 30000;
  } finally {
    studyTimer.flushing = false;
  }
}

function showLibraryView() {
  const prevBookId = state.activeBook?.id || "";
  if (prevBookId) {
    try { if (_restoreCancelFn) { _restoreCancelFn(); _restoreCancelFn = null; } } catch (_) {}
    try { _saveResumeState("", "", true); } catch (_) {}
    try { flushStudyTime(prevBookId, true); } catch (_) {}
  }
  state.view = "library";
  try { _saveResumeState(); } catch (_) {}
  els.libraryView.classList.remove("hidden");
  els.readerView.classList.add("hidden");
  els.backToLibBtn.classList.add("hidden");
  els.toggleTocBtn.classList.add("hidden");
  if (els.toggleAiBtn) els.toggleAiBtn.classList.add("hidden");
  els.chapterSelect.classList.add("hidden");
  if (els.studyTimeBadge) els.studyTimeBadge.classList.add("hidden");
  if (els.importBookBtn) els.importBookBtn.classList.remove("hidden");
  if (els.menuAddBookBtn) els.menuAddBookBtn.classList.add("hidden");
  els.agyTopBtn.classList.add("hidden");
  els.chatMessages.innerHTML = "";
  els.brandTitle.textContent = "SmartBook Studio";
  els.brandSub.textContent = "Zotero + AI Library";
  els.searchInput.placeholder = "جستجو در کتابخانه";
  loadLibrary();
  loadMemorySnapshot();
}

/* =========================================================
   READER VIEW LOGIC (BOOK + HIGHLIGHTS + AI + MEMORY)
   ========================================================= */
async function openBook(bookId, preferredChId = "", preferredBlockId = "", opts = {}) {
  if (_restoreCancelFn && !opts.restoreState) _restoreCancelFn();
  if (state.activeBook?.id && state.activeBook.id !== bookId) {
    _saveResumeState("", "", true);
    await flushStudyTime(state.activeBook.id, true);
  }
  const book = state.books.find((x) => x.id === bookId) || (await (await fetch("/api/library")).json()).books.find((x) => x.id === bookId);
  if (!book) return;
  if (book.status === "reference_only") {
    openImportModal(book);
    return;
  }
  state.activeBook = book;
  state.selectedBookId = book.id;
  state.view = "reader";
  touchStudyActivity();
  renderStudyTimeBadge();

  els.libraryView.classList.add("hidden");
  els.readerView.classList.remove("hidden");
  _syncReaderZoomLayout();
  els.backToLibBtn.classList.remove("hidden");
  els.toggleTocBtn.classList.remove("hidden");
  if (els.toggleAiBtn) els.toggleAiBtn.classList.remove("hidden");
  if (els.importBookBtn) els.importBookBtn.classList.add("hidden");
  if (els.menuAddBookBtn) els.menuAddBookBtn.classList.remove("hidden");
  els.chapterSelect.classList.remove("hidden");
  els.agyTopBtn.classList.remove("hidden");
  els.brandTitle.textContent = book.title;
  els.searchInput.placeholder = `جستجو در کتابخانه یا «${book.title.slice(0, 24)}...»`;

  const [idxRes, notesRes] = await Promise.all([
    fetch(_bookAssetUrl(book.id, "book_index.json")),
    fetch(`/api/notes?book_id=${encodeURIComponent(book.id)}`),
  ]);
  const idxData = await idxRes.json();
  const notesData = await notesRes.json();

  state.chaptersMeta = idxData.chapters || [];
  state.notes = notesData.notes || [];
  renderChapterNav();

  const hasCh = (cid) => !!cid && state.chaptersMeta.some((c) => c.id === cid);
  const savedProg = _getSavedBookProgress(book.id);
  const targetCh = hasCh(opts.restoreState?.chapterId)
    ? opts.restoreState.chapterId
    : (hasCh(preferredChId)
      ? preferredChId
      : (opts.resumeBook && hasCh(savedProg?.chapterId)
        ? savedProg.chapterId
        : (hasCh(book.progress_chapter_id)
          ? book.progress_chapter_id
          : (state.chaptersMeta[0] ? state.chaptersMeta[0].id : ""))));

  let resumeAnchor = opts.restoreState || null;
  if (!resumeAnchor && opts.resumeBook && targetCh) {
    if (savedProg && savedProg.chapterId === targetCh && (!preferredBlockId || savedProg.blockId === preferredBlockId) && (savedProg.blockId || savedProg.bookPage || savedProg.scrollTop)) {
      resumeAnchor = savedProg;
    } else if (preferredBlockId) {
      resumeAnchor = { bookId: book.id, chapterId: targetCh, blockId: preferredBlockId, offsetFrac: 0 };
    }
  }

  if (targetCh) {
    if (resumeAnchor) _isRestoringPosition = true;
    await loadChapter(targetCh, !preferredBlockId && !resumeAnchor);
    if (resumeAnchor) {
      _restoreReaderPosition(resumeAnchor);
    } else if (preferredBlockId) {
      await jumpToBlock(book.id, targetCh, preferredBlockId);
    }
  }
  await refreshBookNotesAndHighlights();
}

function renderChapterNav() {
  els.chapterSelect.innerHTML = "";
  els.chapterNav.innerHTML = "";
  state.chaptersMeta.forEach((ch) => {
    const opt = document.createElement("option");
    opt.value = ch.id;
    opt.textContent = ch.num === "Refs" ? "منابع و تمرینها" : `فصل ${ch.num}: ${ch.title}`;
    els.chapterSelect.appendChild(opt);

    const pill = document.createElement("div");
    pill.className = `ch-pill ${ch.id === state.activeChapterId ? "active" : ""}`;
    pill.dataset.chId = ch.id;
    pill.innerHTML = `<span class="ch-num-tag">${escHtml(ch.num)}</span><span>${escHtml(ch.title)}</span>`;
    pill.tabIndex = 0;
    pill.setAttribute("role", "button");
    pill.onclick = () => loadChapter(ch.id, true);
    pill.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); loadChapter(ch.id, true); } };
    els.chapterNav.appendChild(pill);
  });
}

async function loadChapter(chapterId, scrollToTop = true) {
  if (!state.activeBook) return;
  const meta = state.chaptersMeta.find((c) => c.id === chapterId) || state.chaptersMeta[0];
  if (!meta) return;

  state.activeChapterId = meta.id;
  state.activeChapterTitle = meta.num === "Refs" ? "منابع و تمرینها" : `فصل ${meta.num}: ${meta.title}`;
  els.chapterSelect.value = meta.id;
  els.brandSub.textContent = `${state.activeChapterTitle} · ${meta.block_count} بلوک`;
  document.querySelectorAll(".ch-pill").forEach((el) => el.classList.toggle("active", el.dataset.chId === meta.id));

  const idx = state.chaptersMeta.findIndex((c) => c.id === meta.id);
  els.prevChBtn.disabled = idx <= 0;
  els.nextChBtn.disabled = idx >= state.chaptersMeta.length - 1;
  els.bookContent.innerHTML = `<div class="loading-box">در حال بارگذاری ${escHtml(state.activeChapterTitle)}...</div>`;

  const seq = ++_chapterSeq;
  const [chRes, hlRes] = await Promise.all([
    fetch(_bookAssetUrl(state.activeBook.id, `chapters/${encodeURIComponent(meta.id)}.json`)),
    fetch(`/api/highlights?book_id=${encodeURIComponent(state.activeBook.id)}&chapter_id=${encodeURIComponent(meta.id)}`),
  ]);
  if (!chRes.ok || !hlRes.ok) throw new Error("خطا در بارگذاری فصل");
  const chData = await chRes.json();
  const hlData = await hlRes.json();
  if (seq !== _chapterSeq || state.activeChapterId !== meta.id) return;

  state.blocks = chData.blocks || [];
  state.highlights = hlData.highlights || [];
  state.blockIndexById.clear();
  state.blocks.forEach((b, i) => state.blockIndexById.set(b.id, i));

  renderActiveChapter();
  if (scrollToTop) els.readerScroll.scrollTop = 0;
  updateCurrentPageIndicator();
  _saveResumeState();
  if (els.chatHistoryBar) els.chatHistoryBar.classList.remove("hidden");
  loadBookChatHistory(state.activeBook.id, meta.id);

  // Save reading progress gently in DB without clobbering block progress when resuming
  if (scrollToTop && !_isRestoringPosition) {
    const firstBlk = state.blocks[0]?.id || "";
    _persistBookProgressDb(false, state.activeBook.id, meta.id, firstBlk);
  }
}

function applyHighlightsToHtml(htmlStr, blockId) {
  const hls = state.highlights.filter((h) => h.block_id === blockId);
  if (!hls.length) return htmlStr;
  let out = htmlStr;
  for (const h of hls) {
    const q = (h.selected_text || "").trim();
    if (!q || q.length < 3) continue;
    const escaped = escHtml(q);
    if (out.includes(escaped)) {
      out = out.replace(
        escaped,
        `<mark class="hl-mark hl-${escHtml(h.color || "yellow")}" data-hl-id="${escHtml(h.id)}" title="کلیک برای حذف هایلایت">${escaped}</mark>`
      );
    }
  }
  return out;
}

function _formatFigureCaptionHtml(rawHtml) {
  return String(rawHtml || "").replace(
    /^\s*(?:<strong>)?((?:Table|Tables|Fig\.|Figure|Figures|Scheme|Chart|جدول|شکل|نمودار)\s+\d+(?:\.\d+)?[a-z]?\.?)(?:<\/strong>)?(?=\s|$)/i,
    '<span class="fig-num-badge">$1</span>',
  );
}

function renderActiveChapter() {
  const frag = document.createDocumentFragment();
  const tocFrag = document.createDocumentFragment();
  const consumedCaptions = new Set();
  let chapterGraphicSeq = 0;

  for (let i = 0; i < state.blocks.length; i++) {
    const b = state.blocks[i];
    if (consumedCaptions.has(b.id)) continue;
    const el = document.createElement(b.kind === "graphic" || b.kind === "table" ? "figure" : "div");
    el.id = b.id;
    if (b.kind !== "page_sep" && b.kind !== "graphic" && b.kind !== "table") el.dir = "auto";
    el.dataset.blockId = b.id;
    if (b.book_page !== undefined && b.book_page !== null && b.book_page !== "") {
      el.dataset.bookPage = String(b.book_page);
    }
    if (b.pdf_page !== undefined && b.pdf_page !== null) {
      el.dataset.pdfPage = String(b.pdf_page);
    }

    if (b.kind === "page_sep") {
      el.className = "blk-page-sep";
      el.textContent = b.html;
    } else if (b.kind === "graphic" || b.kind === "table") {
      chapterGraphicSeq += 1;
      const figSeq = chapterGraphicSeq;
      el.className = "blk-graphic";
      const imgSrc = _bookAssetUrl(state.activeBook.id, b.img);
      const img = document.createElement("img");
      img.src = imgSrc;
      if (b.w && b.h) {
        // b.w is raw PDF points (72 dpi); scale up cleanly to match 16.5px screen reading width
        const isTableOrWide = b.kind === "table" || b.w >= 190;
        const desiredW = isTableOrWide
          ? Math.min(640, Math.max(460, Math.round(b.w * 1.9)))
          : Math.min(640, Math.round(b.w * 1.75));
        img.style.width = `${desiredW}px`;
        img.style.aspectRatio = `${b.w} / ${b.h}`;
        img.onload = () => {
          if (img.naturalWidth > 0) {
            const sharpCap = Math.max(Math.round(b.w * 1.35), img.naturalWidth);
            if (desiredW > sharpCap) img.style.width = `${sharpCap}px`;
          }
        };
      } else {
        img.style.width = "min(100%, 560px)";
      }
      img.alt = `${b.kind === "table" ? "جدول" : "شکل"} در صفحه ${b.book_page}`;
      img.title = "برای بزرگنمایی یا ارسال به ندای کتاب کلیک کنید";

      const lbTitle = `${b.kind === "table" ? "جدول" : "شکل"} #${figSeq} · صفحه ${b.book_page}`;
      const figureCtxText = getSurroundingContext(b.id);

      const triggerAskFigure = () => {
        setActiveContext({
          bookId: state.activeBook.id,
          bookTitle: state.activeBook.title,
          chapterId: state.activeChapterId,
          chapterTitle: state.activeChapterTitle,
          blockId: b.id,
          bookPage: b.book_page,
          section: b.section,
          selectedText: "",
          contextText: figureCtxText,
          imagePath: b.img,
        }, { keepChat: true });
        askGemini({ mode: "figure" });
      };

      const triggerAttachFigure = () => {
        setActiveContext({
          bookId: state.activeBook.id,
          bookTitle: state.activeBook.title,
          chapterId: state.activeChapterId,
          chapterTitle: state.activeChapterTitle,
          blockId: b.id,
          bookPage: b.book_page,
          section: b.section,
          selectedText: "",
          contextText: figureCtxText,
          imagePath: b.img,
          awaitingQuestion: true,
        }, { keepChat: true });
        els.questionInput.placeholder = "سؤال جزئی خودتان را دربارهٔ این تصویر بنویسید...";
        els.questionInput.focus();
      };

      const triggerVoiceFigure = () => {
        setActiveContext({
          bookId: state.activeBook.id,
          bookTitle: state.activeBook.title,
          chapterId: state.activeChapterId,
          chapterTitle: state.activeChapterTitle,
          blockId: b.id,
          bookPage: b.book_page,
          section: b.section,
          selectedText: "",
          contextText: figureCtxText,
          imagePath: b.img,
        }, { keepChat: true });
        openLiveVoiceModal({
          autoStart: true,
          discussImageCtx: {
            book_id: state.activeBook.id,
            book_title: state.activeBook.title,
            chapter_id: state.activeChapterId || "",
            chapter_title: state.activeChapterTitle || "",
            book_page: b.book_page || "",
            section: b.section || "",
            image_path: b.img,
            image_src: imgSrc,
            context_text: figureCtxText,
            kind_label: b.kind === "table" ? "جدول" : "شکل / فرمول",
            announce: true,
          },
        });
      };

      img.onclick = () => openImageLightbox(img.src, lbTitle, triggerAskFigure, triggerVoiceFigure, triggerAttachFigure);

      const actRow = document.createElement("div");
      actRow.className = "blk-graphic-actions";

      const zoomBtn = document.createElement("button");
      zoomBtn.className = "graphic-zoom-btn";
      zoomBtn.innerHTML = `${ICO.search} بزرگ‌نمایی`;
      zoomBtn.onclick = () => openImageLightbox(img.src, lbTitle, triggerAskFigure, triggerVoiceFigure, triggerAttachFigure);

      const attachBtn = document.createElement("button");
      attachBtn.className = "graphic-attach-btn";
      attachBtn.innerHTML = `${ICO.paperclip} پرسش از این تصویر`;
      attachBtn.onclick = triggerAttachFigure;

      const btn = document.createElement("button");
      btn.className = "graphic-ask-btn";
      btn.innerHTML = b.kind === "table"
        ? `${ICO.image} تحلیل کامل جدول`
        : `${ICO.image} تحلیل کامل شکل`;
      btn.onclick = triggerAskFigure;

      const voiceBtn = document.createElement("button");
      voiceBtn.className = "graphic-voice-btn";
      voiceBtn.innerHTML = `${ICO.mic} ندای کتاب`;
      voiceBtn.onclick = triggerVoiceFigure;

      actRow.appendChild(zoomBtn);
      actRow.appendChild(attachBtn);
      actRow.appendChild(btn);
      actRow.appendChild(voiceBtn);
      el.appendChild(img);

      // Pair following caption (even across a page separator) directly beneath the figure image
      let nextCap = null;
      if (state.blocks[i + 1]?.kind === "caption" && !consumedCaptions.has(state.blocks[i + 1].id)) {
        nextCap = state.blocks[i + 1];
      } else if (
        state.blocks[i + 1]?.kind === "page_sep"
        && state.blocks[i + 2]?.kind === "caption"
        && !consumedCaptions.has(state.blocks[i + 2].id)
      ) {
        nextCap = state.blocks[i + 2];
      }

      if (nextCap) {
        consumedCaptions.add(nextCap.id);
        const capEl = document.createElement("figcaption");
        capEl.id = nextCap.id;
        capEl.dataset.blockId = nextCap.id;
        if (nextCap.book_page !== undefined && nextCap.book_page !== null && nextCap.book_page !== "") {
          capEl.dataset.bookPage = String(nextCap.book_page);
        }
        capEl.className = "blk-fig-caption";
        capEl.innerHTML = _formatFigureCaptionHtml(applyHighlightsToHtml(nextCap.html || escHtml(nextCap.text || ""), nextCap.id));
        el.appendChild(capEl);
      } else {
        let prevCap = null;
        if (state.blocks[i - 1]?.kind === "caption") prevCap = state.blocks[i - 1];
        else if (state.blocks[i - 1]?.kind === "page_sep" && state.blocks[i - 2]?.kind === "caption") prevCap = state.blocks[i - 2];

        const badge = document.createElement("div");
        if (prevCap) {
          consumedCaptions.add(prevCap.id);
          const m = (prevCap.text || "").match(/^(?:Table|Tables|Fig\.|Figure|Figures|Scheme|Chart|جدول|شکل|نمودار)\s+\d+(?:\.\d+)?[a-z]?/i);
          badge.className = "blk-fig-num";
          badge.textContent = m ? m[0] : (b.kind === "table" ? `جدول #${figSeq} · صفحه ${b.book_page}` : `شکل #${figSeq} · صفحه ${b.book_page}`);
        } else {
          const own = (b.text || "").match(/^(?:Table|Tables|Fig\.|Figure|Figures|Scheme|Chart|جدول|شکل|نمودار)\s+\d+(?:\.\d+)?[a-z]?/i);
          badge.className = own ? "blk-fig-num" : "blk-fig-num blk-fig-subtle";
          badge.textContent = own ? own[0] : (b.kind === "table" ? `جدول #${figSeq} · صفحه ${b.book_page}` : `شکل #${figSeq} · صفحه ${b.book_page}`);
        }
        el.appendChild(badge);
      }

      el.appendChild(actRow);
    } else {
      const clsMap = {
        h1: "blk-h1", h2: "blk-h2", h3: "blk-h3",
        para: "blk-para", problem: "blk-para blk-problem",
        caption: "blk-caption", footnote: "blk-footnote",
      };
      el.className = clsMap[b.kind] || "blk-para";
      el.innerHTML = applyHighlightsToHtml(b.html, b.id);

      if (b.kind === "h2" || b.kind === "h3") {
        const tocLink = document.createElement("a");
        tocLink.className = `toc-item lvl-${b.kind}`;
        tocLink.href = `#${b.id}`;
        tocLink.textContent = b.text;
        tocLink.onclick = (e) => {
          e.preventDefault();
          scrollInsideContainer(els.readerScroll, el, "start", "smooth");
          document.querySelectorAll(".toc-item.active").forEach((x) => x.classList.remove("active"));
          tocLink.classList.add("active");
        };
        tocFrag.appendChild(tocLink);
      }
    }
    frag.appendChild(el);
  }

  els.bookContent.innerHTML = "";
  els.bookContent.appendChild(frag);
  els.tocNav.innerHTML = "";
  els.tocNav.appendChild(tocFrag);

  els.bookContent.querySelectorAll(".hl-mark").forEach((mk) => {
    mk.onclick = async (e) => {
      e.stopPropagation();
      const hid = mk.dataset.hlId;
      if (hid && confirm("این هایلایت حذف شود؟")) {
        await deleteHighlight(hid);
      }
    };
  });
  _wireFigureCrossRefs();
  applyKatex(els.bookContent);
}

let _figJumpOrigin = null;

function _normDigitsEn(s) {
  return String(s || "").replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
}

function _figRefKey(kindRaw, numRaw) {
  const k = String(kindRaw || "").toLowerCase();
  const n = _normDigitsEn(numRaw).toLowerCase().trim();
  if (/^(table|tables|جدول)/.test(k)) return `tab:${n}`;
  if (/^(scheme|schemes)/.test(k)) return `sch:${n}`;
  if (/^(chart|charts|نمودار)/.test(k)) return `cht:${n}`;
  return `fig:${n}`;
}

function _hideFigReturnPill() {
  const p = document.getElementById("figReturnPill");
  if (p) p.remove();
  _figJumpOrigin = null;
}

function _showFigReturnPill(labelText) {
  let pill = document.getElementById("figReturnPill");
  if (!pill) {
    pill = document.createElement("button");
    pill.id = "figReturnPill";
    pill.type = "button";
    pill.className = "fig-return-pill";
    pill.setAttribute("aria-label", "بازگشت به متن");
    document.body.appendChild(pill);
  }
  pill.textContent = `↩ بازگشت به متن (${labelText})`;
  pill.onclick = () => {
    if (_figJumpOrigin && els.readerScroll) {
      const origin = _figJumpOrigin;
      _hideFigReturnPill();
      els.readerScroll.scrollTo({ top: origin.scrollTop, behavior: "smooth" });
      if (origin.el) {
        origin.el.classList.remove("fig-ref-target-flash");
        void origin.el.offsetWidth;
        origin.el.classList.add("fig-ref-target-flash");
        setTimeout(() => origin.el?.classList.remove("fig-ref-target-flash"), 1600);
      }
    } else {
      _hideFigReturnPill();
    }
  };
}

function _wireFigureCrossRefs() {
  _hideFigReturnPill();
  if (!els.bookContent) return;
  const targets = new Map();
  const headRx = /^(Table|Tables|Fig\.|Figure|Figures|Scheme|Schemes|Chart|Charts|جدول|شکل|نمودار)\s+([0-9۰-۹]+(?:\.[0-9۰-۹]+)?)([a-z])?/i;

  els.bookContent.querySelectorAll(".blk-graphic, .blk-table").forEach((block) => {
    const labelEl = block.querySelector(".blk-fig-num, .blk-fig-caption");
    const raw = (labelEl?.textContent || "").trim();
    const m = raw.match(headRx);
    if (!m) return;
    const baseNum = _normDigitsEn(m[2]);
    const fullNum = m[3] ? `${baseNum}${m[3].toLowerCase()}` : baseNum;
    const baseKey = _figRefKey(m[1], baseNum);
    const fullKey = _figRefKey(m[1], fullNum);
    if (!targets.has(fullKey)) targets.set(fullKey, block);
    if (!targets.has(baseKey)) targets.set(baseKey, block);
  });

  if (!targets.size) return;

  const refRx = /\b(Figures?|Figs?\.|Tables?|Schemes?|Charts?)\s+(\d+(?:\.\d+)?)([a-z])?\b|(شکل|جدول|نمودار)\s+([0-9۰-۹]+(?:\.[0-9۰-۹]+)?)([a-z])?/gi;

  els.bookContent.querySelectorAll(".blk-para").forEach((para) => {
    const walker = document.createTreeWalker(para, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || node.nodeValue.trim().length < 4) return NodeFilter.FILTER_REJECT;
        const p = node.parentElement;
        if (!p || p.closest("a, button, .katex, .fig-ref-link, code, pre")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    textNodes.forEach((tn) => {
      const txt = tn.nodeValue;
      refRx.lastIndex = 0;
      if (!refRx.test(txt)) return;
      refRx.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      let changed = false;
      let m;
      while ((m = refRx.exec(txt)) !== null) {
        const kindRaw = m[1] || m[4];
        const numRaw = m[2] || m[5];
        const suf = (m[3] || m[6] || "").toLowerCase();
        const fullKey = _figRefKey(kindRaw, numRaw + suf);
        const baseKey = _figRefKey(kindRaw, numRaw);
        const targetEl = targets.get(fullKey) || targets.get(baseKey);
        if (!targetEl) continue;

        if (m.index > lastIdx) frag.appendChild(document.createTextNode(txt.slice(lastIdx, m.index)));
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "fig-ref-link";
        const label = m[0];
        btn.textContent = label;
        btn.title = "رفتن به شکل / جدول";
        btn.onclick = (ev) => {
          ev.stopPropagation();
          if (els.readerScroll) {
            _figJumpOrigin = { scrollTop: els.readerScroll.scrollTop, el: para };
            scrollInsideContainer(els.readerScroll, targetEl, "center", "smooth");
          }
          targetEl.classList.remove("fig-ref-target-flash");
          void targetEl.offsetWidth;
          targetEl.classList.add("fig-ref-target-flash");
          setTimeout(() => targetEl.classList.remove("fig-ref-target-flash"), 1700);
          _showFigReturnPill(label);
        };
        frag.appendChild(btn);
        lastIdx = m.index + m[0].length;
        changed = true;
      }
      if (changed) {
        if (lastIdx < txt.length) frag.appendChild(document.createTextNode(txt.slice(lastIdx)));
        tn.parentNode.replaceChild(frag, tn);
      }
    });
  });
}

function getSurroundingContext(blockId) {
  const idx = state.blockIndexById.get(blockId);
  if (idx === undefined) return "";
  const slice = state.blocks.slice(Math.max(0, idx - 3), Math.min(state.blocks.length, idx + 4));
  return slice.filter((b) => b.kind !== "page_sep" && b.text).map((b) => b.text).join("\n\n").slice(0, 3200);
}

async function jumpToBlock(bookId, chapterId, blockId) {
  if (!state.activeBook || state.activeBook.id !== bookId) {
    await openBook(bookId, chapterId, blockId);
    return;
  }
  if (chapterId && chapterId !== state.activeChapterId) {
    await loadChapter(chapterId, false);
  }
  const target = document.getElementById(blockId);
  if (target) {
    document.querySelectorAll(".search-active").forEach((x) => x.classList.remove("search-active"));
    target.classList.add("search-active");
    scrollInsideContainer(els.readerScroll, target, "center", "auto");
    updateCurrentPageIndicator();
    _saveResumeState(blockId, target.dataset?.bookPage || "");
  }
}

function normalizePageDigits(raw) {
  return String(raw || "")
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .trim();
}

function updateCurrentPageIndicator() {
  if (!els.pageJumpInput || !els.readerScroll || state.view !== "reader") return;
  if (document.activeElement === els.pageJumpInput) return;
  const scrollRect = els.readerScroll.getBoundingClientRect();
  const blocks = els.bookContent?.children || [];
  let visiblePage = "";
  for (const el of blocks) {
    if (!el.dataset?.bookPage) continue;
    const r = el.getBoundingClientRect();
    if (r.bottom >= scrollRect.top + 36) {
      visiblePage = el.dataset.bookPage;
      break;
    }
  }
  if (!visiblePage && state.blocks?.length) {
    const first = state.blocks.find((b) => b.book_page !== undefined && b.book_page !== "");
    if (first) visiblePage = String(first.book_page);
  }
  els.pageJumpInput.placeholder = visiblePage || "صفحه...";
}

function _matchPageInBlocks(blocks, targetStr, targetNum) {
  let contentBook = null;
  let sepBook = null;
  let contentPdf = null;
  for (const b of blocks || []) {
    const bp = String(b.book_page ?? "").trim();
    const pp = b.pdf_page !== undefined && b.pdf_page !== null ? Number(b.pdf_page) : NaN;
    if (bp && (bp === targetStr || (Number.isFinite(targetNum) && Number(bp) === targetNum))) {
      if (b.kind === "page_sep") {
        if (!sepBook) sepBook = b;
      } else if (!contentBook) {
        contentBook = b;
        break;
      }
    }
    if (!contentPdf && Number.isFinite(targetNum) && pp === targetNum && b.kind !== "page_sep") {
      contentPdf = b;
    }
  }
  if (contentBook) return { block: contentBook, exact: true };
  if (sepBook) return { block: sepBook, exact: true };
  if (contentPdf) return { block: contentPdf, exact: false };
  return null;
}

let _pageJumpSeq = 0;

async function goToBookPage(rawPage) {
  if (!state.activeBook) return false;
  const cleaned = normalizePageDigits(rawPage);
  const m = cleaned.match(/\d+/);
  const targetStr = m ? m[0] : cleaned;
  if (!targetStr) return false;
  const mySeq = ++_pageJumpSeq;
  const targetNum = /^\d+$/.test(targetStr) ? Number(targetStr) : NaN;
  if (els.pageJumpInput) {
    els.pageJumpInput.value = "";
    els.pageJumpInput.placeholder = `${targetStr}...`;
  }

  let hitChId = state.activeChapterId;
  let hit = _matchPageInBlocks(state.blocks, targetStr, targetNum);

  if (!hit || !hit.exact) {
    // Check all chapters ordered by proximity to [pdf_start .. pdf_end]
    const ordered = [...(state.chaptersMeta || [])]
      .filter((c) => c.id !== state.activeChapterId)
      .sort((a, b) => {
        const dist = (c) => {
          const s = Number(c.pdf_start || 0);
          const e = Number(c.pdf_end || s);
          if (!Number.isFinite(targetNum)) return 99999;
          if (targetNum >= s && targetNum <= e) return 0;
          return Math.min(Math.abs(targetNum - s), Math.abs(targetNum - e));
        };
        return dist(a) - dist(b);
      });

    let pdfFallback = hit;
    let pdfFallbackCh = hitChId;
    const fetched = await Promise.all(ordered.map(async (c) => {
      try {
        const res = await fetch(_bookAssetUrl(state.activeBook.id, `chapters/${encodeURIComponent(c.id)}.json`));
        if (!res.ok) return { chId: c.id, blocks: [] };
        const data = await res.json();
        return { chId: c.id, blocks: data.blocks || [] };
      } catch (_) {
        return { chId: c.id, blocks: [] };
      }
    }));
    if (mySeq !== _pageJumpSeq) return false;

    for (const item of fetched) {
      const f = _matchPageInBlocks(item.blocks, targetStr, targetNum);
      if (f && f.exact) {
        hit = f;
        hitChId = item.chId;
        break;
      }
      if (f && !pdfFallback) {
        pdfFallback = f;
        pdfFallbackCh = item.chId;
      }
    }
    if ((!hit || !hit.exact) && pdfFallback) {
      hit = pdfFallback;
      hitChId = pdfFallbackCh;
    }
  }

  if (!hit || !hit.block) {
    if (els.pageJumpForm && els.pageJumpInput) {
      els.pageJumpForm.classList.add("miss");
      els.pageJumpInput.placeholder = "پیدا نشد";
      setTimeout(() => {
        els.pageJumpForm.classList.remove("miss");
        updateCurrentPageIndicator();
      }, 1400);
    }
    return false;
  }

  if (hitChId && hitChId !== state.activeChapterId) {
    await loadChapter(hitChId, false);
    if (mySeq !== _pageJumpSeq) return false;
  }
  const targetEl = document.getElementById(hit.block.id);
  if (targetEl) {
    document.querySelectorAll(".search-active").forEach((x) => x.classList.remove("search-active"));
    targetEl.classList.add("search-active");
    scrollInsideContainer(els.readerScroll, targetEl, "start", "auto");
    if (els.pageJumpInput) {
      els.pageJumpInput.placeholder = String(hit.block.book_page ?? targetStr);
      els.pageJumpInput.blur();
    }
    _saveResumeState(hit.block.id, String(hit.block.book_page ?? targetStr), true);
    setTimeout(() => targetEl.classList.remove("search-active"), 2400);
  } else if (els.pageJumpInput) {
    els.pageJumpInput.placeholder = String(hit.block.book_page ?? targetStr);
    els.pageJumpInput.blur();
  }
  return true;
}

/* =========================================================
   HIGHLIGHTS & NOTES
   ========================================================= */
async function saveHighlight(color) {
  const ctx = state.pendingSelection;
  if (!ctx || !ctx.selectedText) return;
  const res = await fetch("/api/highlights", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      book_id: ctx.bookId,
      chapter_id: ctx.chapterId,
      chapter_title: ctx.chapterTitle,
      block_id: ctx.blockId,
      book_page: ctx.bookPage,
      section: ctx.section,
      selected_text: ctx.selectedText,
      color,
    }),
  });
  const data = await res.json();
  if (data.ok) {
    state.highlights = data.highlights || [];
    renderActiveChapter();
    await refreshBookNotesAndHighlights();
  }
}

async function deleteHighlight(hid) {
  if (!state.activeBook) return;
  await fetch(`/api/highlights?id=${encodeURIComponent(hid)}&book_id=${encodeURIComponent(state.activeBook.id)}&chapter_id=${encodeURIComponent(state.activeChapterId)}`, { method: "DELETE" });
  const r = await fetch(`/api/highlights?book_id=${encodeURIComponent(state.activeBook.id)}&chapter_id=${encodeURIComponent(state.activeChapterId)}`);
  state.highlights = (await r.json()).highlights || [];
  renderActiveChapter();
  await refreshBookNotesAndHighlights();
}

async function refreshBookNotesAndHighlights() {
  if (!state.activeBook) return;
  const [hRes, nRes] = await Promise.all([
    fetch(`/api/highlights?book_id=${encodeURIComponent(state.activeBook.id)}`),
    fetch(`/api/notes?book_id=${encodeURIComponent(state.activeBook.id)}`),
  ]);
  const allHighlights = (await hRes.json()).highlights || [];
  state.notes = (await nRes.json()).notes || [];
  els.notesCount.textContent = allHighlights.length + state.notes.length;

  els.highlightsList.innerHTML = allHighlights.length
    ? allHighlights.map((h) => `
        <div class="note-card" style="border-inline-start:3px solid ${h.color === 'green' ? '#4cc38a' : h.color === 'blue' ? '#60a5fa' : h.color === 'pink' ? '#f472b6' : '#e0a458'};">
          <div class="note-head">
            <span>${escHtml(h.chapter_title)} · ص ${escHtml(h.book_page)}</span>
            <div>
              <button class="mini-btn hl-jump" data-ch="${escHtml(h.chapter_id)}" data-blk="${escHtml(h.block_id)}">پرش</button>
              <button class="mini-btn hl-del" data-id="${escHtml(h.id)}">حذف</button>
            </div>
          </div>
          <div class="note-quote">${escHtml(h.selected_text)}</div>
        </div>
      `).join("")
    : `<div class="empty-hint">هنوز هایلایتی در این کتاب ندارید. متن کتاب را Select کنید و یکی از دایره‌های رنگی را بزنید.</div>`;

  els.highlightsList.querySelectorAll(".hl-jump").forEach((b) => {
    b.onclick = () => jumpToBlock(state.activeBook.id, b.dataset.ch, b.dataset.blk);
  });
  els.highlightsList.querySelectorAll(".hl-del").forEach((b) => {
    b.onclick = () => deleteHighlight(b.dataset.id);
  });

  els.notesList.innerHTML = state.notes.length ? "" : `<div class="empty-hint">هنوز یادداشتی از گفتگوها ذخیره نشده است.</div>`;
  for (const n of state.notes) {
    const card = document.createElement("div");
    card.className = "note-card";
    card.innerHTML = `
      <div class="note-head">
        <span>${escHtml(n.chapter_title)} · ص ${escHtml(n.book_page)}</span>
        <div>
          <button class="mini-btn jump-btn">پرش</button>
          <button class="mini-btn del-btn">حذف</button>
        </div>
      </div>
      <div class="note-quote" dir="auto">${escHtml(n.quote)}</div>
      <div><strong>پرسش:</strong> ${escHtml(n.question)}</div>
      <div class="note-ans">${renderMarkdownWithMath(n.answer)}</div>
    `;
    applyKatex(card.querySelector(".note-ans"));
    card.querySelector(".jump-btn").onclick = () => jumpToBlock(n.book_id || state.activeBook.id, n.chapter_id, n.block_id);
    card.querySelector(".del-btn").onclick = async () => {
      await fetch(`/api/notes?id=${encodeURIComponent(n.id)}&book_id=${encodeURIComponent(state.activeBook.id)}`, { method: "DELETE" });
      await refreshBookNotesAndHighlights();
    };
    els.notesList.appendChild(card);
  }
}

/* =========================================================
   AI TUTOR + QUOTE-REPLY + CROSS-BOOK REFS + SHARED MEMORY
   ========================================================= */
let _aiMsgSeq = 0;

function _cleanReadableText(el) {
  if (!el) return "";
  const clone = el.cloneNode(true);
  clone.querySelectorAll(".katex-mathml, annotation").forEach((n) => n.remove());
  return (clone.textContent || "").replace(/\s+/g, " ").trim();
}

function _normMatchKey(str) {
  return String(str || "")
    .replace(/[\u200b\u200c\u200f\s.,:;!?؟«»()\[\]{}<>`"'*_~\\$+\-=]+/g, "")
    .toLowerCase();
}

function scrollInsideContainer(container, targetEl, block = "center", behavior = "smooth") {
  if (!container || !targetEl) return;
  const cRect = container.getBoundingClientRect();
  const tRect = targetEl.getBoundingClientRect();
  const relTop = tRect.top - cRect.top + container.scrollTop;
  let dest = relTop;
  if (block === "center") {
    dest = relTop - Math.max(20, (container.clientHeight - tRect.height) / 2);
  } else if (block === "start") {
    dest = relTop - 14;
  }
  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  const clamped = Math.max(0, Math.min(maxScroll, dest));
  try {
    container.scrollTo({ top: clamped, behavior });
  } catch (_) {
    container.scrollTop = clamped;
  }
}

function scrollToReplyTarget(targetMsgId, quoteText, sourceEl = null) {
  let targetEl = targetMsgId
    ? els.chatMessages.querySelector(`.msg-ai[data-msg-id="${CSS.escape(targetMsgId)}"]`)
    : null;

  if (!targetEl && quoteText) {
    const cleanQ = String(quoteText).replace(/\s+/g, " ").trim();
    const allMsgs = Array.from(els.chatMessages.children);
    const srcBubble = sourceEl ? sourceEl.closest(".msg-bubble") : null;
    const srcIdx = srcBubble ? allMsgs.indexOf(srcBubble) : allMsgs.length;
    // Prefer AI bubbles appearing BEFORE the clicked reply bubble; fallback to all AI bubbles
    const precedingAi = allMsgs.slice(0, srcIdx > 0 ? srcIdx : allMsgs.length).filter((el) => el.classList.contains("msg-ai"));
    const candidates = precedingAi.length ? precedingAi : Array.from(els.chatMessages.querySelectorAll(".msg-ai"));

    const rawBodies = candidates.map((b) => {
      const bodyEl = b.querySelector(".ai-ans-body");
      const visibleTxt = _cleanReadableText(bodyEl);
      const rawTxt = (bodyEl?.textContent || "").replace(/\s+/g, " ").trim();
      return { el: b, visibleTxt, rawTxt, key: _normMatchKey(visibleTxt) + "|" + _normMatchKey(rawTxt) };
    });

    // 1. Direct normalized substring check
    const qKey = _normMatchKey(cleanQ);
    for (let i = rawBodies.length - 1; i >= 0; i--) {
      if (qKey.length >= 8 && rawBodies[i].key.includes(qKey.slice(0, 32))) {
        targetEl = rawBodies[i].el;
        break;
      }
    }

    // 2. Robust multi-word overlap (handles quotes containing old duplicated KaTeX symbols like "C-Ha C - H a")
    if (!targetEl) {
      const tokens = Array.from(new Set(
        cleanQ.split(/\s+/).map((w) => w.replace(/[«»().,:;!?؟"']/g, "")).filter((w) => w.length >= 2)
      ));
      const faTokens = tokens.filter((w) => /[\u0600-\u06FF]/.test(w));
      const checkTokens = faTokens.length >= 2 ? faTokens : tokens;
      let bestScore = 0;
      for (let i = rawBodies.length - 1; i >= 0; i--) {
        const hay = rawBodies[i].visibleTxt + " " + rawBodies[i].rawTxt;
        let hit = 0;
        for (const tk of checkTokens) {
          if (hay.includes(tk)) hit += 1;
        }
        const ratio = checkTokens.length ? hit / checkTokens.length : 0;
        if (hit >= 2 && ratio >= 0.45 && ratio > bestScore) {
          bestScore = ratio;
          targetEl = rawBodies[i].el;
        }
      }
    }
  }

  if (!targetEl) return;

  // Scroll strictly inside #chatMessages without ever triggering ancestor/body scrolling
  scrollInsideContainer(els.chatMessages, targetEl, "center", "smooth");
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  targetEl.classList.remove("reply-target-flash");
  void targetEl.offsetWidth;
  targetEl.classList.add("reply-target-flash");
  setTimeout(() => targetEl.classList.remove("reply-target-flash"), 1900);
}

function setReplyQuote(text, targetMsgId = "") {
  const clean = String(text || "").trim().replace(/\s+/g, " ").slice(0, 750);
  if (!clean) return;
  state.replyQuote = clean;
  state.replyTargetMsgId = targetMsgId || "";
  els.replyBannerText.textContent = clean.length > 180 ? clean.slice(0, 180) + "..." : clean;
  els.replyBanner.classList.remove("hidden");
  els.questionInput.placeholder = "سؤال خود را درباره این قسمت از جواب هوش مصنوعی بنویسید...";
  els.questionInput.focus();
}

function clearReplyQuote() {
  state.replyQuote = "";
  state.replyTargetMsgId = "";
  els.replyBannerText.textContent = "";
  els.replyBanner.classList.add("hidden");
  els.questionInput.placeholder = "سؤالتان درباره متن انتخاب‌شده را بنویسید...";
}

function buildUserBubbleContent(displayQ, replyQuoteText, replyTargetMsgId = "") {
  const frag = document.createDocumentFragment();
  if (replyQuoteText) {
    const qBox = document.createElement("div");
    qBox.className = "user-reply-quote";
    qBox.title = "کلیک کنید تا به پیام اصلی هوش مصنوعی برگردید";
    const snippet = replyQuoteText.length > 170 ? replyQuoteText.slice(0, 170) + "..." : replyQuoteText;
    qBox.innerHTML = `<div class="user-reply-quote-lbl"><span>${ICO.reply} ریپلای به پاسخ هوش مصنوعی</span><span>${ICO.arrowLeft} مشاهده</span></div><div dir="auto">${escHtml(snippet)}</div>`;
    qBox.onclick = (e) => {
      e.stopPropagation();
      scrollToReplyTarget(replyTargetMsgId, replyQuoteText, qBox);
    };
    frag.appendChild(qBox);
  }
  const qTxt = document.createElement("div");
  qTxt.textContent = displayQ;
  frag.appendChild(qTxt);
  return frag;
}

function appendRestoredMessages(historyItems, dividerLabel = "") {
  if (!Array.isArray(historyItems) || !historyItems.length) return;
  if (els.chatHistoryBar) els.chatHistoryBar.classList.remove("hidden");
  const div = document.createElement("div");
  div.className = "memory-divider";
  div.textContent = dividerLabel || `${historyItems.length} گفتگوی قبلی بازیابی شد`;
  els.chatMessages.appendChild(div);

  for (const h of historyItems) {
    const uBubble = document.createElement("div");
    uBubble.className = "msg-bubble msg-user";
    const metaTag = h.book_page ? `[ص ${h.book_page}] ` : "";
    uBubble.appendChild(buildUserBubbleContent(metaTag + (h.question || "سؤال قبلی"), h.reply_to_quote || ""));
    els.chatMessages.appendChild(uBubble);

    const aBubble = document.createElement("div");
    const aMsgId = h.id ? `ai_${h.id}` : `ai_${++_aiMsgSeq}`;
    aBubble.className = `msg-bubble msg-ai ${state.lang === "en" ? "ltr-ans" : ""}`;
    aBubble.dataset.msgId = aMsgId;
    aBubble.innerHTML =
      `<div class="ai-meta-bar" dir="rtl"><span class="meta-pill">${escHtml(h.model || "Gemini")}</span><span>${escHtml(h.date || "")}</span></div>` +
      `<div class="ai-ans-body">${renderMarkdownWithMath(h.answer || "")}</div>`;
    applyKatex(aBubble.querySelector(".ai-ans-body"));

    const rActions = document.createElement("div");
    rActions.className = "msg-actions";
    rActions.dir = "rtl";
    const rReply = document.createElement("button");
    rReply.className = "mini-btn";
    rReply.innerHTML = `${ICO.reply} ریپلای`;
    rReply.onclick = () => setReplyQuote(h.answer || "", aMsgId);
    rActions.appendChild(rReply);

    const rCopy = document.createElement("button");
    rCopy.className = "mini-btn";
    rCopy.innerHTML = `${ICO.copy} کپی`;
    rCopy.onclick = () => {
      navigator.clipboard.writeText(h.answer || "");
      rCopy.textContent = "کپی شد";
      setTimeout(() => { rCopy.innerHTML = `${ICO.copy} کپی`; }, 1200);
    };
    rActions.appendChild(rCopy);

    if (h.block_id) {
      const rJump = document.createElement("button");
      rJump.className = "mini-btn";
      rJump.textContent = "نمایش در متن";
      rJump.onclick = () => jumpToBlock(h.book_id || state.activeBook?.id, h.chapter_id || state.activeChapterId, h.block_id);
      rActions.appendChild(rJump);
    }

    aBubble.appendChild(rActions);
    els.chatMessages.appendChild(aBubble);
  }
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
}

async function loadBookChatHistory(bookId, chapterId = "", force = false) {
  if (!bookId) return;
  try {
    const res = await fetch("/api/memory");
    const data = await res.json();
    if (!state.activeBook || state.activeBook.id !== bookId || (chapterId && state.activeChapterId !== chapterId)) return;
    if (!force && els.chatMessages.children.length) return;
    state.memorySnap = data;
    const all = Array.isArray(data.memories) ? data.memories : [];
    const chItems = all.filter((m) => m.book_id === bookId && (!chapterId || m.chapter_id === chapterId));
    const list = (chItems.length ? chItems : all.filter((m) => m.book_id === bookId)).slice(0, 35).reverse();
    if (els.chatHistoryBar) els.chatHistoryBar.classList.remove("hidden");
    if (!force && els.chatMessages.children.length) return;
    els.chatMessages.innerHTML = "";
    if (!list.length) {
      const note = document.createElement("div");
      note.className = "empty-hint";
      note.style.textAlign = "center";
      note.textContent = "هنوز گفتگویی برای این فصل ثبت نشده است.";
      els.chatMessages.appendChild(note);
      return;
    }
    const label = chItems.length
      ? `${list.length} چت قبلی در این فصل`
      : `${list.length} چت قبلی در این کتاب`;
    appendRestoredMessages(list, label);
  } catch (_) {}
}

function renderCrossRefs(refs) {
  if (!Array.isArray(refs) || !refs.length) {
    els.crossRefBox.classList.add("hidden");
    els.crossRefBox.innerHTML = "";
    return;
  }
  els.crossRefBox.classList.remove("hidden");
  els.crossRefBox.innerHTML = `<div><strong>مرتبط در سایر کتاب‌ها:</strong></div>`;
  for (const r of refs.slice(0, 3)) {
    const a = document.createElement("a");
    a.className = "crossref-link";
    a.href = "#";
    a.textContent = `${r.book_title} · ص ${r.book_page}: ${r.snippet.slice(0, 75)}...`;
    a.onclick = (e) => { e.preventDefault(); jumpToBlock(r.book_id, r.chapter_id, r.block_id); };
    els.crossRefBox.appendChild(a);
  }
}

async function setActiveContext(ctx, opts = {}) {
  state.activeSelection = ctx;
  state.lastInteractionId = "";
  state.lastUsedModel = "";
  clearReplyQuote();
  const keepChat = opts.keepChat !== false;
  if (!keepChat) els.chatMessages.innerHTML = "";
  if (els.chatHistoryBar) els.chatHistoryBar.classList.remove("hidden");
  els.crossRefBox.classList.add("hidden");
  els.contextPreview.classList.remove("empty");

  let html = `<div class="quote-meta">${escHtml(ctx.chapterTitle)} · صفحه ${escHtml(ctx.bookPage)} · ${escHtml(ctx.section)}</div>`;
  if (ctx.imagePath) {
    html += `<img class="quote-img" dir="auto" src="/books/${encodeURIComponent(ctx.bookId)}/${escHtml(ctx.imagePath)}" alt="پیشنمایش تصویر" />`;
    if (ctx.awaitingQuestion) {
      html += `<div class="attach-ready-note">تصویر به چت پیوست شد — پرسش خود را بنویسید</div>`;
    }
  }
  if (ctx.selectedText) {
    html += `<div class="quote-chip" dir="auto">${escHtml(ctx.selectedText)}</div>`;
  }
  els.contextPreview.innerHTML = html;
  const qImg = els.contextPreview.querySelector(".quote-img");
  if (qImg) {
    qImg.title = "برای بزرگنمایی کلیک کنید";
    qImg.onclick = () => openImageLightbox(qImg.src, `پیش‌نمایش تصویر · صفحه ${ctx.bookPage || ""}`, null);
  }
  if (typeof window.setAiDrawerOpen === "function") window.setAiDrawerOpen(true, false);
  switchTab("ai");

  if (ctx.selectedText) {
    fetch(`/api/crossrefs?book_id=${encodeURIComponent(ctx.bookId)}&text=${encodeURIComponent(ctx.selectedText.slice(0, 200))}`)
      .then((r) => r.json())
      .then((d) => renderCrossRefs(d.refs || []))
      .catch(() => {});
  }
  if (ctx.blockId && !els.chatMessages.children.length) {
    try {
      const res = await fetch(`/api/memory?book_id=${encodeURIComponent(ctx.bookId)}&block_id=${encodeURIComponent(ctx.blockId)}`);
      const data = await res.json();
      if (state.activeSelection && state.activeSelection.blockId === ctx.blockId && !els.chatMessages.children.length) {
        appendRestoredMessages(data.block_history || []);
      }
    } catch (_) {}
  }
}

function switchTab(tab) {
  els.tabAiBtn.classList.toggle("active", tab === "ai");
  els.tabNotesBtn.classList.toggle("active", tab === "notes");
  els.tabMemoryBtn.classList.toggle("active", tab === "memory");
  els.aiPanel.classList.toggle("active", tab === "ai");
  els.notesPanel.classList.toggle("active", tab === "notes");
  els.memoryPanel.classList.toggle("active", tab === "memory");
  if (tab === "memory") loadMemorySnapshot();
  if (tab === "notes") refreshBookNotesAndHighlights();
}

async function askGemini({ mode, customQuestion = "", replyQuoteOverride = null, ctxOverride = null, replyTargetOverride = null }) {
  if (_askInFlight) return;
  const ctx = ctxOverride || state.activeSelection || {
    bookId: state.activeBook ? state.activeBook.id : "",
    bookTitle: state.activeBook ? state.activeBook.title : "",
    chapterId: state.activeChapterId,
    chapterTitle: state.activeChapterTitle,
    blockId: "",
    bookPage: "",
    section: "",
    selectedText: "",
    contextText: "",
    imagePath: "",
  };
  if (!state.activeSelection && !state.replyQuote && !replyQuoteOverride) return;

  const activeReplyQuote = replyQuoteOverride !== null ? replyQuoteOverride : state.replyQuote;
  const activeReplyTargetId = replyTargetOverride !== null && replyTargetOverride !== undefined ? replyTargetOverride : (replyQuoteOverride === null ? state.replyTargetMsgId : "");
  if (replyQuoteOverride === null && state.replyQuote) clearReplyQuote();

  const modeLabels = {
    explain: "توضیح ساده بده",
    mechanism: "مکانیسم و چرایی شیمیایی را توضیح بده",
    translate: "ترجمه دقیق فارسی",
    figure: "تحلیل شکل یا جدول",
  };
  const displayQ = customQuestion || modeLabels[mode] || "سؤال";

  const userBubble = document.createElement("div");
  userBubble.className = "msg-bubble msg-user";
  userBubble.appendChild(buildUserBubbleContent(displayQ, activeReplyQuote, activeReplyTargetId));
  els.chatMessages.appendChild(userBubble);

  const loadingBubble = document.createElement("div");
  const liveMsgId = `ai_${++_aiMsgSeq}`;
  loadingBubble.className = "msg-bubble msg-ai";
  loadingBubble.dataset.msgId = liveMsgId;
  loadingBubble.textContent = "در حال تحلیل با هوش مصنوعی...";
  els.chatMessages.appendChild(loadingBubble);
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;

  const slowHintTimer = setTimeout(() => {
    if (loadingBubble.parentNode && loadingBubble.textContent.startsWith("در حال تحلیل")) {
      loadingBubble.textContent = "در حال تحلیل دقیق و انتخاب سریع‌ترین مدل آماده...";
    }
  }, 8500);
  els.sendBtn.disabled = true;
  _askInFlight = true;

  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        lang: state.lang,
        model: state.model,
        book_id: ctx.bookId,
        book_title: ctx.bookTitle,
        chapter_id: ctx.chapterId,
        chapter_title: ctx.chapterTitle,
        block_id: ctx.blockId,
        selected_text: ctx.selectedText,
        reply_to_quote: activeReplyQuote,
        question: customQuestion,
        section: ctx.section,
        book_page: ctx.bookPage,
        context_text: ctx.contextText,
        image_path: ctx.imagePath || "",
        previous_interaction_id: state.lastInteractionId,
        last_model: state.lastUsedModel,
      }),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || "خطا در ارتباط با Gemini API");

    const answer = data.answer;
    if (data.interaction_id) state.lastInteractionId = data.interaction_id;
    if (data.model) state.lastUsedModel = data.model;
    if (typeof data.memory_count === "number") els.memoryCount.textContent = data.memory_count;
    if (Array.isArray(data.cross_refs) && data.cross_refs.length) renderCrossRefs(data.cross_refs);

    loadingBubble.className = `msg-bubble msg-ai ${state.lang === "en" ? "ltr-ans" : ""}`;
    const metaParts = [`<span class="meta-pill">${escHtml(data.model || state.model)}</span>`];
    if (data.task_label) {
      const clsTip = data.classifier === "gemini-decision-1" ? " (Decision 1)" : "";
      metaParts.push(`<span class="meta-pill">${escHtml(data.task_label + clsTip)}</span>`);
    }
    if (data.recalled_count > 0) {
      metaParts.push(`<span class="meta-pill mem-pill">یادآوری ${data.recalled_count} چت قبلی</span>`);
    }
    if (data.skipped_covered_count > 0 && !data.direct_reask) {
      metaParts.push(`<span class="meta-pill skip-pill">بدون تکرار (${data.skipped_covered_count})</span>`);
    } else if (data.direct_reask) {
      metaParts.push(`<span class="meta-pill skip-pill">پاسخ به پرسش مستقیم</span>`);
    }

    let inner = `<div class="ai-meta-bar" dir="rtl">${metaParts.join("")}</div>`;
    if (data.fallback_from) {
      inner += `<div class="fallback-badge" dir="rtl">مدل ${escHtml(data.fallback_from)} محدود بود؛ پاسخ با ${escHtml(data.model)} تولید شد.</div>`;
    }
    inner += `<div class="ai-ans-body">${renderMarkdownWithMath(answer)}</div>`;
    loadingBubble.innerHTML = inner;
    applyKatex(loadingBubble.querySelector(".ai-ans-body"));
    setTimeout(loadMemorySnapshot, 1800);

    const actions = document.createElement("div");
    actions.className = "msg-actions";
    actions.dir = "rtl";

    const replyBtn = document.createElement("button");
    replyBtn.className = "mini-btn";
    replyBtn.innerHTML = `${ICO.reply} ریپلای`;
    replyBtn.onclick = () => setReplyQuote(answer, loadingBubble.dataset.msgId || liveMsgId);

    const saveBtn = document.createElement("button");
    saveBtn.className = "mini-btn";
    saveBtn.innerHTML = `${ICO.bookmark} ذخیره یادداشت`;
    saveBtn.onclick = async () => {
      await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          book_id: ctx.bookId,
          book_title: ctx.bookTitle,
          chapter_id: ctx.chapterId,
          chapter_title: ctx.chapterTitle,
          block_id: ctx.blockId,
          book_page: ctx.bookPage,
          section: ctx.section,
          quote: ctx.selectedText || "[شکل / طرحواره]",
          question: displayQ,
          answer,
        }),
      });
      saveBtn.textContent = "ذخیره شد";
      saveBtn.disabled = true;
      await refreshBookNotesAndHighlights();
    };

    const copyBtn = document.createElement("button");
    copyBtn.className = "mini-btn";
    copyBtn.innerHTML = `${ICO.copy} کپی`;
    copyBtn.onclick = () => {
      navigator.clipboard.writeText(answer);
      copyBtn.textContent = "کپی شد";
      setTimeout(() => { copyBtn.innerHTML = `${ICO.copy} کپی`; }, 1200);
    };

    actions.appendChild(replyBtn);
    actions.appendChild(saveBtn);
    actions.appendChild(copyBtn);
    loadingBubble.appendChild(actions);
  } catch (err) {
    const isBusy = /503|429|demand|capacity/i.test(err.message);
    const isNetDrop = /Failed to fetch|NetworkError|Load failed/i.test(err.message);
    const headline = isBusy
      ? "سرورهای جمینای لحظاتی شلوغ بودند."
      : isNetDrop
        ? "ارتباط مرورگر با سرور محلی قطع شد؛ دکمه تلاش مجدد را بزنید."
        : "خطا در دریافت پاسخ:";
    loadingBubble.innerHTML = `
      <div style="color:var(--danger); font-weight:600;">${headline}</div>
      <div class="err-detail">${escHtml(err.message)}</div>
      <div class="msg-actions"><button class="mini-btn retry-btn">${ICO.refresh} تلاش مجدد</button></div>
    `;
    loadingBubble.querySelector(".retry-btn").onclick = () => {
      userBubble.remove();
      loadingBubble.remove();
      askGemini({ mode, customQuestion, replyQuoteOverride: activeReplyQuote, ctxOverride: ctx, replyTargetOverride: activeReplyTargetId });
    };
  } finally {
    clearTimeout(slowHintTimer);
    _askInFlight = false;
    els.sendBtn.disabled = false;
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  }
}

/* =========================================================
   MEMORY & QUOTA RENDERING (SHARED ACROSS ALL BOOKS)
   ========================================================= */
function buildProfileAndQuotaHtml(snap) {
  const prof = snap.profile || {};
  const quotas = snap.quota_status || [];
  const mastered = Array.isArray(prof.mastered_concepts) ? prof.mastered_concepts : [];
  const explained = Array.isArray(prof.already_explained) ? prof.already_explained : [];
  const focus = Array.isArray(prof.focus_areas) ? prof.focus_areas : [];

  const totalStudySec = (state.books || []).reduce((acc, b) => acc + getEffectiveStudySeconds(b), 0);
  let pHtml = "";
  if (totalStudySec > 0) pHtml += `<div><strong>مجموع زمان مطالعه کل کتابخانه:</strong> ${escHtml(formatStudyDuration(totalStudySec))}</div>`;
  if (prof.recent_summary) pHtml += `<div><strong>مسیر فعلی:</strong> ${escHtml(prof.recent_summary)}</div>`;
  else pHtml += `<div class="empty-hint">با مطالعه کتاب‌ها و گفتگو، هوش مصنوعی سطح شما را بین همه کتاب‌ها به خاطر می‌سپارد.</div>`;
  if (explained.length) {
    pHtml += `<div><strong>مباحث گفته‌شده (تکرار نمی‌شوند):</strong><div class="chip-row">${explained.map((c) => `<span class="topic-chip skip">${escHtml(c)} <button class="chip-x" data-topic="${escHtml(c)}" title="بازنشانی">×</button></span>`).join("")}</div></div>`;
  }
  if (mastered.length) pHtml += `<div><strong>مباحث مسلط‌شده:</strong><div class="chip-row">${mastered.map((c) => `<span class="topic-chip">${escHtml(c)}</span>`).join("")}</div></div>`;
  if (focus.length) pHtml += `<div><strong>نقاط تمرکز بیشتر:</strong><div class="chip-row">${focus.map((c) => `<span class="topic-chip focus">${escHtml(c)}</span>`).join("")}</div></div>`;

  const qHtml = quotas.map((q) => {
    const pct = Math.min(100, Math.round(((q.today || 0) / Math.max(1, q.rpd_limit || 1)) * 100));
    const badge = q.cooldown_sec > 0
      ? `<span class="quota-cool">استراحت <span dir="ltr">${q.cooldown_sec}s</span></span>`
      : `<span class="quota-ok"><span class="q-dot"></span><span dir="ltr">${q.today} / ${q.rpd_limit}</span> روزانه</span>`;
    return `
      <div class="quota-row">
        <div class="quota-row-top"><span class="quota-model-id">${escHtml(q.id)}</span>${badge}</div>
        <div class="quota-role">${escHtml(q.role)} · <span dir="ltr">${q.rpm_limit} RPM</span></div>
        <div class="quota-bar"><div class="quota-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  }).join("");

  return { pHtml, qHtml, prof };
}

function renderMemoryTab() {
  const snap = state.memorySnap || {};
  const { pHtml, qHtml, prof } = buildProfileAndQuotaHtml(snap);
  const memories = snap.memories || [];

  els.memoryCount.textContent = snap.memory_count ?? memories.length;
  els.profileDepthBadge.textContent = `${prof.total_chats || 0} گفتگو`;
  els.libProfileSummary.textContent = prof.recent_summary || `${prof.total_chats || 0} گفتگو در حافظه مشترک کل کتاب‌ها ذخیره شده است.`;

  els.profileBox.innerHTML = pHtml;
  els.profileBox.querySelectorAll(".chip-x").forEach((btn) => {
    btn.onclick = () => removeExplainedTopic(btn.dataset.topic);
  });
  els.quotaGrid.innerHTML = qHtml;

  if (!memories.length) {
    els.memoryList.innerHTML = `<div class="empty-hint">هنوز گفتگویی ثبت نشده است.</div>`;
    return;
  }
  els.memoryList.innerHTML = "";
  for (const m of memories.slice(0, 35)) {
    const card = document.createElement("div");
    card.className = "mem-card";
    card.innerHTML = `
      <div class="mem-card-head">
        <span>${escHtml(m.book_title || "کتاب")} · ص ${escHtml(m.book_page || "?")}</span>
        <div>
          <button class="mini-btn mem-toggle-ans">${ICO.eye} جواب</button>
          <button class="mini-btn mem-jump">باز کردن</button>
          <button class="mini-btn mem-del">حذف</button>
        </div>
      </div>
      <div><strong>پرسش:</strong> ${escHtml(m.question || "")}</div>
      <div class="mem-ans-box hidden">${renderMarkdownWithMath(m.answer || "")}</div>
      <div class="quota-role">${escHtml(m.model || "")} · ${escHtml(m.date || "")}</div>
    `;
    const ansBox = card.querySelector(".mem-ans-box");
    const ansBtn = card.querySelector(".mem-toggle-ans");
    ansBtn.onclick = () => {
      const willShow = ansBox.classList.contains("hidden");
      ansBox.classList.toggle("hidden", !willShow);
      ansBtn.innerHTML = willShow ? `${ICO.eyeOff} بستن جواب` : `${ICO.eye} جواب`;
      if (willShow && !ansBox.dataset.katexDone) {
        applyKatex(ansBox);
        ansBox.dataset.katexDone = "1";
      }
    };
    card.querySelector(".mem-jump").onclick = async () => {
      await openBook(m.book_id || "carey_sundberg_part_a", m.chapter_id, m.block_id);
      if (m.block_id) {
        const bIdx = state.blockIndexById.get(m.block_id);
        const b = bIdx !== undefined ? state.blocks[bIdx] : null;
        await setActiveContext({
          bookId: m.book_id || state.activeBook.id,
          bookTitle: m.book_title || state.activeBook.title,
          chapterId: m.chapter_id || state.activeChapterId,
          chapterTitle: m.chapter_title || state.activeChapterTitle,
          blockId: m.block_id,
          bookPage: m.book_page || (b ? b.book_page : ""),
          section: m.section || (b ? b.section : ""),
          selectedText: m.selected_text || "",
          contextText: b ? getSurroundingContext(b.id) : "",
          imagePath: b && (b.kind === "graphic" || b.kind === "table") ? b.img : "",
        });
      }
    };
    card.querySelector(".mem-del").onclick = () => deleteMemory(m.id);
    els.memoryList.appendChild(card);
  }
}

async function loadMemorySnapshot() {
  try {
    const res = await fetch("/api/memory");
    state.memorySnap = await res.json();
    renderMemoryTab();
  } catch (_) {}
}

async function deleteMemory(id) {
  const res = await fetch(`/api/memory?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  const data = await res.json();
  if (data.ok) { state.memorySnap = data; renderMemoryTab(); }
}

async function removeExplainedTopic(topic) {
  if (!topic) return;
  const res = await fetch(`/api/memory?topic=${encodeURIComponent(topic)}`, { method: "DELETE" });
  const data = await res.json();
  if (data.ok) { state.memorySnap = data; renderMemoryTab(); }
}

/* =========================================================
   GLOBAL MULTI-BOOK SEARCH + TEXT SELECTIONS + MODALS
   ========================================================= */
async function runGlobalSearch(query) {
  const q = query.trim();
  if (!q) {
    els.searchCount.textContent = "";
    els.searchDropdown.classList.add("hidden");
    return;
  }
  const seq = ++_searchSeq;
  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&mode=${state.searchMode}`);
    if (!res.ok) throw new Error("search failed");
    const data = await res.json();
    if (seq !== _searchSeq) return;
    const hits = data.results || [];
    const memHits = data.memory_hits || [];
    els.searchCount.textContent = `${hits.length + memHits.length} نتیجه`;

  if (!hits.length && !memHits.length) {
    els.searchDropdown.innerHTML = `<div class="search-hit-item">نتیجه‌ای در کتابخانه یافت نشد.</div>`;
    els.searchDropdown.classList.remove("hidden");
    return;
  }

  els.searchDropdown.innerHTML = "";
  const safeQ = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(${safeQ})`, "ig");

  for (const m of memHits) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "search-hit-item";
    item.innerHTML = `
      <div class="search-hit-meta">حافظه (${Math.round((m.relevance || 0) * 100)}%) · ${escHtml(m.book_title)} · ص ${escHtml(m.book_page)}</div>
      <div class="search-hit-snip" dir="auto">${escHtml(m.question)} — ${escHtml((m.answer || "").slice(0, 120))}...</div>
    `;
    item.onclick = () => {
      els.searchDropdown.classList.add("hidden");
      openBook(m.book_id || "carey_sundberg_part_a", m.chapter_id, m.block_id);
    };
    els.searchDropdown.appendChild(item);
  }

  for (const h of hits) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "search-hit-item";
    const safeQ = escHtml(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(${safeQ})`, "ig");
    const highlighted = escHtml(h.snippet).replace(re, "<mark>$1</mark>");
    item.innerHTML = `
      <div class="search-hit-meta">${escHtml(h.book_title)} · فصل ${escHtml(h.chapter_num)} · ص ${escHtml(h.book_page)}</div>
      <div class="search-hit-snip" dir="auto">${highlighted}</div>
    `;
    item.onclick = () => {
      els.searchDropdown.classList.add("hidden");
      openBook(h.book_id, h.chapter_id, h.block_id);
    };
    els.searchDropdown.appendChild(item);
  }
    els.searchDropdown.classList.remove("hidden");
  } catch (_) {
    if (seq === _searchSeq) els.searchCount.textContent = "خطا در جستجو";
  }
}

function handleTextSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !state.activeBook) { els.selectionPopover.classList.add("hidden"); return; }
  const text = sel.toString().trim();
  if (text.length < 2) { els.selectionPopover.classList.add("hidden"); return; }
  const range = sel.getRangeAt(0);
  const anchorNode = range.commonAncestorContainer;
  const hostEl = anchorNode.nodeType === 1 ? anchorNode : anchorNode.parentElement;
  const blockEl = hostEl?.closest("[data-block-id]");
  if (!blockEl || !els.bookContent.contains(blockEl)) { els.selectionPopover.classList.add("hidden"); return; }

  const blockId = blockEl.dataset.blockId;
  const b = state.blocks[state.blockIndexById.get(blockId)];
  state.pendingSelection = {
    bookId: state.activeBook.id,
    bookTitle: state.activeBook.title,
    chapterId: state.activeChapterId,
    chapterTitle: state.activeChapterTitle,
    blockId,
    bookPage: b.book_page,
    section: b.section,
    selectedText: text,
    contextText: getSurroundingContext(blockId),
    imagePath: "",
  };

  const rect = range.getBoundingClientRect();
  const pop = els.selectionPopover;
  pop.classList.remove("hidden");
  const popW = pop.offsetWidth || 380;
  pop.style.left = `${Math.min(window.innerWidth - popW - 14, Math.max(12, rect.left + rect.width / 2 - popW / 2))}px`;
  pop.style.top = `${Math.max(66, rect.top - 48)}px`;
}

function handleChatSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed) { els.replyPopover.classList.add("hidden"); return; }
  const text = sel.toString().trim();
  if (text.length < 2) { els.replyPopover.classList.add("hidden"); return; }
  const range = sel.getRangeAt(0);
  const anchorNode = range.commonAncestorContainer;
  const hostEl = anchorNode.nodeType === 1 ? anchorNode : anchorNode.parentElement;
  const startHost = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
  const ansBody = hostEl?.closest(".ai-ans-body") || startHost?.closest(".ai-ans-body");
  if (!ansBody || !els.chatMessages.contains(ansBody)) { els.replyPopover.classList.add("hidden"); return; }

  state.pendingReplyText = text.slice(0, 750);
  state.pendingReplyMsgId = ansBody.closest(".msg-ai")?.dataset.msgId || "";
  const rect = range.getBoundingClientRect();
  const pop = els.replyPopover;
  pop.classList.remove("hidden");
  const popW = pop.offsetWidth || 170;
  pop.style.left = `${Math.min(window.innerWidth - popW - 12, Math.max(12, rect.left + rect.width / 2 - popW / 2))}px`;
  pop.style.top = `${Math.max(66, rect.top - 42)}px`;
}

function openAgyModal(bookId) {
  const b = state.books.find((x) => x.id === bookId) || state.activeBook;
  if (!b) return;
  state.agyTargetBookId = b.id;
  els.agyBookLabel.textContent = `کتاب انتخاب‌شده: ${b.title}`;
  els.agyCustomNote.value = "";
  els.agyMsg.textContent = "";
  els.agyPromptBox.classList.add("hidden");
  els.copyAgyPromptBtn.classList.add("hidden");
  els.agyModal.classList.remove("hidden");
}

function pollIngestJob(jobId, postMeta = null) {
  els.ingestBanner.classList.remove("hidden");
  const timer = setInterval(async () => {
    try {
      const res = await fetch(`/api/books/ingest-status?job_id=${encodeURIComponent(jobId)}`);
      const j = await res.json();
      els.ingestMsg.textContent = j.message || "در حال پردازش...";
      els.ingestPct.textContent = `${j.progress || 0}%`;
      els.ingestBar.style.width = `${j.progress || 0}%`;
      if (j.status === "done" || j.status === "error") {
        clearInterval(timer);
        if (j.status === "done" && j.book?.id) {
          state.selectedBookId = j.book.id;
          if (postMeta && (postMeta.year || postMeta.publisher || postMeta.category)) {
            await fetch("/api/books/update", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: j.book.id, ...postMeta }),
            });
          }
        }
        await loadLibrary();
        setTimeout(() => els.ingestBanner.classList.add("hidden"), 3500);
      }
    } catch (_) {
      clearInterval(timer);
    }
  }, 600);
}

async function refreshStatus() {
  const res = await fetch("/api/status");
  const data = await res.json();
  els.keyDot.className = `dot ${data.has_key ? "dot-ok" : "dot-warn"}`;
  if (els.moreKeyWarnDot) els.moreKeyWarnDot.classList.toggle("hidden", Boolean(data.has_key));
  els.currentKeyInfo.textContent = data.has_key ? `کلید ذخیره شده: ${data.masked_key}` : "هنوز کلیدی ثبت نشده است.";
  if (typeof data.memory_count === "number") els.memoryCount.textContent = data.memory_count;

  if (Array.isArray(data.models) && data.models.length) {
    els.modelSelect.innerHTML = "";
    els.defaultModelInput.innerHTML = "";
    for (const m of data.models) {
      const o1 = document.createElement("option");
      o1.value = m.id;
      o1.textContent = m.label.split("(")[0].trim();
      els.modelSelect.appendChild(o1);
      const o2 = document.createElement("option");
      o2.value = m.id;
      o2.textContent = m.label;
      els.defaultModelInput.appendChild(o2);
    }
  }
  if (data.default_model) {
    state.model = data.default_model;
    els.modelSelect.value = data.default_model;
    els.defaultModelInput.value = data.default_model;
  }
}

async function init() {
  hydrateStaticIcons();
  try {
    const liveSrc = new EventSource("/api/live-session");
    window.addEventListener("beforeunload", () => liveSrc.close());
  } catch (_) {}
  try { await refreshStatus(); } catch (_) {}
  try { await loadLibrary(); } catch (_) {}
  try { await loadMemorySnapshot(); } catch (_) {}

  // Initialize AI drawer & zoom controllers BEFORE restoring open book so maxWidth matches exact saved layout
  window.setAiDrawerOpen = (open, persist = true) => {
    if (!els.aiDrawer) return;
    const anchor = (state.view === "reader" && !_isRestoringPosition) ? _getReaderScrollAnchor() : null;
    els.aiDrawer.classList.toggle("collapsed", !open);
    if (els.toggleAiBtn) {
      els.toggleAiBtn.classList.toggle("is-open", Boolean(open));
      els.toggleAiBtn.title = open ? "بستن پنل چت و دستیار (Ctrl+J)" : "باز کردن پنل چت و دستیار (Ctrl+J)";
    }
    if (persist) {
      try { localStorage.setItem("smartbook_ai_drawer_collapsed", open ? "0" : "1"); } catch (_) {}
    }
    if (state.view === "reader") {
      const resync = () => {
        _syncReaderZoomLayout();
        if (anchor?.anchorEl && !_isRestoringPosition) _pinReaderAnchor(anchor.anchorEl, anchor.offsetFrac);
      };
      resync();
      setTimeout(resync, 250);
    }
  };
  let savedDrawerCollapsed = false;
  try { savedDrawerCollapsed = localStorage.getItem("smartbook_ai_drawer_collapsed") === "1"; } catch (_) {}
  window.setAiDrawerOpen(!savedDrawerCollapsed, false);

  // Initialize reader & library zoom controllers BEFORE restoring open book
  state.readerZoom = 1;
  state.libraryZoom = 1;
  window.applyReaderZoom = (val, persist = true) => {
    const z = Math.round(Math.min(2.0, Math.max(0.7, Number(val) || 1)) * 100) / 100;
    const sc = els.readerScroll;
    const wasAtTop = !sc || sc.scrollTop <= 4;
    const anchor = (!wasAtTop && state.view === "reader") ? _getReaderScrollAnchor() : null;

    state.readerZoom = z;
    _syncReaderZoomLayout();

    if (sc && state.view === "reader") {
      if (wasAtTop) {
        sc.scrollTop = 0;
      } else if (anchor?.anchorEl) {
        _pinReaderAnchor(anchor.anchorEl, anchor.offsetFrac);
      }
      updateCurrentPageIndicator();
      _saveResumeState();
    }
    if (persist) {
      try { localStorage.setItem("smartbook_reader_zoom", String(z)); } catch (_) {}
    }
  };
  window.applyLibraryZoom = (val, persist = true) => {
    const z = Math.round(Math.min(1.4, Math.max(0.8, Number(val) || 1)) * 100) / 100;
    state.libraryZoom = z;
    if (els.libraryView) els.libraryView.style.zoom = String(z);
    if (els.libZoomResetBtn) els.libZoomResetBtn.textContent = `${Math.round(z * 100)}%`;
    if (persist) {
      try { localStorage.setItem("smartbook_library_zoom", String(z)); } catch (_) {}
    }
  };
  try {
    const sr = Number(localStorage.getItem("smartbook_reader_zoom"));
    if (sr >= 0.7 && sr <= 2.0) window.applyReaderZoom(sr, false);
    const sl = Number(localStorage.getItem("smartbook_library_zoom"));
    if (sl >= 0.8 && sl <= 1.4) window.applyLibraryZoom(sl, false);
  } catch (_) {}

  // Restore exact open book/chapter/block/page after a Refresh or app reopen
  try {
    const rawResume = localStorage.getItem("smartbook_resume_state");
    if (rawResume) {
      const r = JSON.parse(rawResume);
      if (r && r.view === "reader" && r.bookId) {
        _isRestoringPosition = true;
        await openBook(r.bookId, r.chapterId || "", "", { restoreState: r });
      }
    }
  } catch (_) {
    _isRestoringPosition = false;
  }

  let scrollSaveTimer = null;
  if (els.readerScroll) {
    els.readerScroll.addEventListener("scroll", () => {
      if (_isRestoringPosition) return;
      clearTimeout(scrollSaveTimer);
      scrollSaveTimer = setTimeout(() => _saveResumeState(), 180);
    }, { passive: true });
  }
  if (els.moreMenuBtn && els.moreMenuPopover) {
    els.moreMenuBtn.onclick = (e) => {
      e.stopPropagation();
      els.moreMenuPopover.classList.toggle("hidden");
      els.moreMenuBtn.setAttribute("aria-expanded", String(!els.moreMenuPopover.classList.contains("hidden")));
    };
    document.addEventListener("click", (e) => {
      if (els.moreMenuWrap && !els.moreMenuWrap.contains(e.target)) {
        els.moreMenuPopover.classList.add("hidden");
      }
    });
  }
  if (els.menuAddBookBtn) {
    els.menuAddBookBtn.onclick = () => {
      if (els.moreMenuPopover) els.moreMenuPopover.classList.add("hidden");
      openImportModal(null);
    };
  }
  if (els.refreshAppBtn) {
    els.refreshAppBtn.onclick = () => {
      flushStudyTime("", true);
      _saveResumeState("", "", true);
      const u = new URL(window.location.href);
      u.searchParams.set("v", String(Date.now()));
      window.location.replace(u.toString());
    };
  }
  ["mousemove", "mousedown", "keydown", "wheel", "touchstart"].forEach((ev) => {
    window.addEventListener(ev, touchStudyActivity, { passive: true });
  });
  if (els.readerScroll) {
    els.readerScroll.addEventListener("scroll", () => {
      touchStudyActivity();
      updateCurrentPageIndicator();
    }, { passive: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      _saveResumeState("", "", true);
      flushStudyTime("", true);
    } else touchStudyActivity();
    renderStudyTimeBadge();
  });
  window.addEventListener("beforeunload", () => _saveResumeState("", "", true));
  window.addEventListener("pagehide", () => {
    _saveResumeState("", "", true);
    flushStudyTime("", true);
  });
  setInterval(() => {
    if (!isStudyCountingActive()) {
      renderStudyTimeBadge();
      return;
    }
    const unsent = _addPendingStudySec(state.activeBook.id, 1);
    renderStudyTimeBadge();
    if (unsent >= 15) {
      flushStudyTime(state.activeBook.id, false);
    }
  }, 1000);
  if (els.loadChapterHistoryBtn) {
    els.loadChapterHistoryBtn.onclick = () => {
      if (state.activeBook) loadBookChatHistory(state.activeBook.id, state.activeChapterId, true);
    };
  }
  if (els.clearChatViewBtn) {
    els.clearChatViewBtn.onclick = () => { els.chatMessages.innerHTML = ""; };
  }

  // Library sidebar filter events
  document.querySelectorAll(".lib-filter-btn[data-filter]").forEach((btn) => {
    btn.onclick = () => {
      state.activeFilter = btn.dataset.filter;
      renderLibrarySidebar();
      renderBooksGrid();
    };
  });

  els.newColBtn.onclick = async () => {
    const name = prompt("نام کالکشن جدید را وارد کنید:");
    if (!name || !name.trim()) return;
    await fetch("/api/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), icon: "" }),
    });
    await loadLibrary();
  };

  // Inspector actions
  els.inspStarBtn.onclick = async () => {
    const b = state.books.find((x) => x.id === state.selectedBookId);
    if (!b) return;
    await fetch("/api/books/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: b.id, starred: Number(b.starred) ? 0 : 1 }),
    });
    await loadLibrary();
  };
  els.inspOpenBtn.onclick = () => {
    const b = state.books.find((x) => x.id === state.selectedBookId);
    if (!b) return;
    if (b.status === "reference_only") openImportModal(b);
    else openBook(b.id, b.progress_chapter_id, b.progress_block_id, { resumeBook: true });
  };
  els.inspAgyBtn.onclick = () => openAgyModal(state.selectedBookId);
  els.agyTopBtn.onclick = () => openAgyModal(state.activeBook ? state.activeBook.id : state.selectedBookId);

  const runInspectorIsbnLookup = async () => {
    els.inspLookupIsbnBtn.disabled = true;
    els.inspIsbnMsg.textContent = "در حال جستجوی ISBN...";
    try {
      const { ok, data, error } = await lookupIsbnMetadata(els.inspIsbn.value);
      if (!ok) {
        els.inspIsbnMsg.textContent = error;
        return;
      }
      els.inspIsbn.value = data.isbn || els.inspIsbn.value.trim();
      if (data.title) els.inspTitle.value = data.title;
      if (data.authors) els.inspAuthors.value = data.authors;
      if (data.year) els.inspYear.value = data.year;
      if (data.publisher) els.inspPublisher.value = data.publisher;
      if (data.category) els.inspCategory.value = data.category;
      if (Array.isArray(data.tags) && data.tags.length) {
        els.inspTags.value = mergeTagsCsv(els.inspTags.value, data.tags);
      }
      if (data.bibtex) els.inspBibtex.textContent = data.bibtex;
      const srcTxt = (data.sources || []).join(" و ") || "بانک کتاب";
      els.inspIsbnMsg.textContent = `از ${srcTxt} دریافت شد — برای ثبت، «ذخیره تغییرات» را بزنید`;
    } catch (err) {
      els.inspIsbnMsg.textContent = "خطا در ارتباط با سرویس استعلام ISBN";
    } finally {
      els.inspLookupIsbnBtn.disabled = false;
    }
  };
  els.inspLookupIsbnBtn.onclick = runInspectorIsbnLookup;
  els.inspIsbn.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); runInspectorIsbnLookup(); }
  });

  els.inspSaveBtn.onclick = async () => {
    const cols = Array.from(els.inspColChecks.querySelectorAll("input:checked")).map((x) => x.value);
    const res = await fetch("/api/books/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: state.selectedBookId,
        isbn: els.inspIsbn.value.trim(),
        title: els.inspTitle.value.trim(),
        authors: els.inspAuthors.value.trim(),
        year: els.inspYear.value.trim(),
        category: els.inspCategory.value.trim(),
        publisher: els.inspPublisher.value.trim(),
        tags: els.inspTags.value.split(",").map((t) => t.trim()).filter(Boolean),
        collections: cols,
      }),
    });
    if ((await res.json()).ok) {
      els.inspSavedMsg.textContent = "ذخیره شد!";
      els.inspIsbnMsg.textContent = "";
      await loadLibrary();
    }
  };

  els.copyBibtexBtn.onclick = () => {
    navigator.clipboard.writeText(els.inspBibtex.textContent);
    els.copyBibtexBtn.textContent = "کپی شد";
    setTimeout(() => { els.copyBibtexBtn.innerHTML = `${ICO.copy} کپی`; }, 1200);
  };
  els.exportMdBtn.onclick = () => window.open(`/api/export?book_id=${encodeURIComponent(state.selectedBookId)}&fmt=markdown`, "_blank");
  els.exportAnkiBtn.onclick = () => window.open(`/api/export?book_id=${encodeURIComponent(state.selectedBookId)}&fmt=anki`, "_blank");
  els.exportBibBtn.onclick = () => window.open(`/api/export?book_id=${encodeURIComponent(state.selectedBookId)}&fmt=bibtex`, "_blank");
  els.readerExportMdBtn.onclick = () => state.activeBook && window.open(`/api/export?book_id=${encodeURIComponent(state.activeBook.id)}&fmt=markdown`, "_blank");
  els.readerExportAnkiBtn.onclick = () => state.activeBook && window.open(`/api/export?book_id=${encodeURIComponent(state.activeBook.id)}&fmt=anki`, "_blank");

  els.inspDeleteBtn.onclick = async () => {
    const b = state.books.find((x) => x.id === state.selectedBookId);
    if (!b) return;
    if (confirm(`آیا کتاب «${b.title}» و فایل‌های استخراج‌شده آن از کتابخانه حذف شوند؟ (حافظه و یادگیری کلی شما حفظ می‌شود)`)) {
      await fetch(`/api/books?id=${encodeURIComponent(b.id)}`, { method: "DELETE" });
      state.selectedBookId = "";
      await loadLibrary();
    }
  };

  // Topbar Navigation & Controls
  els.backToLibBtn.onclick = showLibraryView;
  els.toggleTocBtn.onclick = () => {
    const anchor = state.view === "reader" ? _getReaderScrollAnchor() : null;
    els.tocSidebar.classList.toggle("collapsed");
    if (state.view === "reader") {
      const resync = () => {
        _syncReaderZoomLayout();
        if (anchor?.anchorEl) _pinReaderAnchor(anchor.anchorEl, anchor.offsetFrac);
      };
      resync();
      setTimeout(resync, 250);
    }
  };
  if (els.toggleAiBtn) {
    els.toggleAiBtn.onclick = () => window.setAiDrawerOpen(els.aiDrawer.classList.contains("collapsed"), true);
  }
  if (els.closeAiDrawerBtn) {
    els.closeAiDrawerBtn.onclick = () => window.setAiDrawerOpen(false, true);
  }

  if (els.zoomOutBtn) els.zoomOutBtn.onclick = () => window.applyReaderZoom(state.readerZoom - 0.1);
  if (els.zoomInBtn) els.zoomInBtn.onclick = () => window.applyReaderZoom(state.readerZoom + 0.1);
  if (els.zoomResetBtn) els.zoomResetBtn.onclick = () => window.applyReaderZoom(1);
  if (els.pageJumpForm && els.pageJumpInput) {
    els.pageJumpForm.onsubmit = (e) => {
      e.preventDefault();
      goToBookPage(els.pageJumpInput.value);
    };
  }
  if (els.libZoomOutBtn) els.libZoomOutBtn.onclick = () => window.applyLibraryZoom(state.libraryZoom - 0.1);
  if (els.libZoomInBtn) els.libZoomInBtn.onclick = () => window.applyLibraryZoom(state.libraryZoom + 0.1);
  if (els.libZoomResetBtn) els.libZoomResetBtn.onclick = () => window.applyLibraryZoom(1);

  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (els.imgLightbox && !els.imgLightbox.classList.contains("hidden")) return;
    const k = e.key;
    if (k === "j" || k === "J") {
      if (state.view === "reader") {
        e.preventDefault();
        window.setAiDrawerOpen(els.aiDrawer.classList.contains("collapsed"), true);
      }
      return;
    }
    if (k === "g" || k === "G") {
      if (state.view === "reader" && els.pageJumpInput) {
        e.preventDefault();
        els.pageJumpInput.focus();
        els.pageJumpInput.select();
      }
      return;
    }
    if (k === "=" || k === "+" || e.code === "NumpadAdd") {
      e.preventDefault();
      if (state.view === "reader") window.applyReaderZoom(state.readerZoom + 0.1);
      else window.applyLibraryZoom(state.libraryZoom + 0.1);
    } else if (k === "-" || k === "_" || e.code === "NumpadSubtract") {
      e.preventDefault();
      if (state.view === "reader") window.applyReaderZoom(state.readerZoom - 0.1);
      else window.applyLibraryZoom(state.libraryZoom - 0.1);
    } else if (k === "0" || e.code === "Numpad0") {
      e.preventDefault();
      if (state.view === "reader") window.applyReaderZoom(1);
      else window.applyLibraryZoom(1);
    }
  });
  window.addEventListener("wheel", (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (els.imgLightbox && !els.imgLightbox.classList.contains("hidden")) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.1 : -0.1;
    if (state.view === "reader") window.applyReaderZoom(state.readerZoom + step);
    else window.applyLibraryZoom(state.libraryZoom + step);
  }, { passive: false });
  els.chapterSelect.onchange = () => loadChapter(els.chapterSelect.value, true);
  els.prevChBtn.onclick = () => {
    const i = state.chaptersMeta.findIndex((c) => c.id === state.activeChapterId);
    if (i > 0) loadChapter(state.chaptersMeta[i - 1].id, true);
  };
  els.nextChBtn.onclick = () => {
    const i = state.chaptersMeta.findIndex((c) => c.id === state.activeChapterId);
    if (i < state.chaptersMeta.length - 1) loadChapter(state.chaptersMeta[i + 1].id, true);
  };
  els.langToggleBtn.onclick = () => {
    state.lang = state.lang === "fa" ? "en" : "fa";
    els.langLabel.textContent = state.lang === "fa" ? "فارسی" : "English";
  };
  els.modelSelect.onchange = () => { state.model = els.modelSelect.value; };

  const applyTheme = (theme, persist = true) => {
    const isDark = theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    if (els.themeToggleBtn) {
      els.themeToggleBtn.innerHTML = isDark ? `${ICO.sun} روز` : `${ICO.moon} شب`;
      els.themeToggleBtn.title = isDark ? "تغییر به حالت روشن (Light Mode)" : "تغییر به حالت تاریک (Dark Mode)";
    }
    if (persist) {
      try { localStorage.setItem("smartbook_theme", isDark ? "dark" : "light"); } catch (_) {}
    }
  };
  let savedTheme = "light";
  try {
    savedTheme = localStorage.getItem("smartbook_theme") || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  } catch (_) {}
  applyTheme(savedTheme, false);
  if (els.themeToggleBtn) {
    els.themeToggleBtn.onclick = () => {
      const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      applyTheme(cur === "dark" ? "light" : "dark", true);
      if (els.moreMenuPopover) els.moreMenuPopover.classList.add("hidden");
    };
  }

  // Global Search + FTS/Semantic Switch
  els.searchModeBtn.onclick = () => {
    state.searchMode = state.searchMode === "fts" ? "semantic" : "fts";
    els.searchModeBtn.textContent = state.searchMode === "fts" ? "FTS" : "معنایی";
    if (els.searchInput.value.trim()) runGlobalSearch(els.searchInput.value);
  };
  els.searchInput.addEventListener("input", () => {
    clearTimeout(state.searchTimer);
    state.searchTimer = setTimeout(() => runGlobalSearch(els.searchInput.value), 220);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (els.moreMenuPopover) { els.moreMenuPopover.classList.add("hidden"); els.moreMenuBtn.setAttribute("aria-expanded", "false"); }
      document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach((m) => {
        if (m.id === "imgLightbox") closeImageLightbox?.(); else m.classList.add("hidden");
      });
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      els.searchInput.focus();
      els.searchInput.select();
    }
  });

  // Reader Tabs & Selections
  els.tabAiBtn.onclick = () => switchTab("ai");
  els.tabNotesBtn.onclick = () => switchTab("notes");
  els.tabMemoryBtn.onclick = () => switchTab("memory");
  els.clearMemoryBtn.onclick = () => confirm("کل حافظه گفتگوها پاک شود؟") && deleteMemory("__all__");

  els.bookContent.addEventListener("mouseup", () => setTimeout(handleTextSelection, 10));
  els.chatMessages.addEventListener("mouseup", () => setTimeout(handleChatSelection, 10));
  document.addEventListener("mousedown", (e) => {
    if (!els.selectionPopover.contains(e.target) && !els.bookContent.contains(e.target)) els.selectionPopover.classList.add("hidden");
    if (!els.replyPopover.contains(e.target) && !els.chatMessages.contains(e.target)) els.replyPopover.classList.add("hidden");
    if (!els.searchDropdown.contains(e.target) && e.target !== els.searchInput) els.searchDropdown.classList.add("hidden");
  });

  els.selectionPopover.querySelectorAll(".pop-btn[data-mode]").forEach((btn) => {
    btn.onclick = () => {
      const mode = btn.dataset.mode;
      els.selectionPopover.classList.add("hidden");
      if (!state.pendingSelection) return;
      setActiveContext(state.pendingSelection);
      if (mode === "custom") els.questionInput.focus();
      else if (mode === "voice") openLiveVoiceModal({ autoStart: true, explainSelection: true });
      else askGemini({ mode });
    };
  });
  els.selectionPopover.querySelectorAll(".hl-dot[data-hl]").forEach((dot) => {
    dot.addEventListener("mousedown", (e) => e.preventDefault());
    dot.onclick = () => {
      els.selectionPopover.classList.add("hidden");
      saveHighlight(dot.dataset.hl);
    };
  });

  els.replyQuoteBtn.addEventListener("mousedown", (e) => e.preventDefault());
  els.replyQuoteBtn.onclick = () => {
    const picked = state.pendingReplyText;
    const targetId = state.pendingReplyMsgId;
    els.replyPopover.classList.add("hidden");
    if (picked) { setReplyQuote(picked, targetId); window.getSelection()?.removeAllRanges(); }
  };
  els.clearReplyBtn.onclick = clearReplyQuote;
  const replyBannerBody = els.replyBanner.querySelector(".reply-banner-body");
  if (replyBannerBody) {
    replyBannerBody.style.cursor = "pointer";
    replyBannerBody.title = "پرش به پیام مرجع";
    replyBannerBody.onclick = () => scrollToReplyTarget(state.replyTargetMsgId, state.replyQuote);
  }

  els.askForm.onsubmit = (e) => {
    e.preventDefault();
    const q = els.questionInput.value.trim();
    if (!q) return;
    if (!state.activeSelection && !state.replyQuote) {
      alert("ابتدا عبارتی از متن کتاب را انتخاب کنید یا روی بخشی از جواب هوش مصنوعی ریپلای بزنید.");
      return;
    }
    els.questionInput.value = "";
    askGemini({ mode: "custom", customQuestion: q });
  };
  els.questionInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); els.askForm.requestSubmit(); }
  });

  // Modals: Import PDF / ISBN Lookup (Native browser picker + drag-drop + local path)
  els.importBookBtn.onclick = () => openImportModal(null);
  els.closeImportModalBtn.onclick = () => {
    state.attachBookId = "";
    els.importModal.classList.add("hidden");
  };

  const runImportIsbnLookup = async () => {
    els.lookupImportIsbnBtn.disabled = true;
    els.importIsbnBadge.classList.remove("hidden");
    els.importIsbnBadge.textContent = "در حال دریافت مشخصات کتاب...";
    try {
      const { ok, data, error } = await lookupIsbnMetadata(els.importIsbn.value);
      if (!ok) {
        els.importIsbnBadge.textContent = error;
        return;
      }
      els.importIsbn.value = data.isbn || els.importIsbn.value.trim();
      if (data.title) els.importTitle.value = data.title;
      if (data.authors) els.importAuthors.value = data.authors;
      if (data.publisher) els.importPublisher.value = data.publisher;
      if (data.year) els.importYear.value = data.year;
      if (data.category) els.importCategory.value = data.category;
      if (Array.isArray(data.tags) && data.tags.length) {
        els.importTags.value = mergeTagsCsv(els.importTags.value, data.tags);
      }
      const srcTxt = (data.sources || []).join(" و ") || "بانک کتاب";
      const pgInfo = data.total_pages ? ` · ${data.total_pages} صفحه` : "";
      els.importIsbnBadge.textContent = `مشخصات از ${srcTxt} دریافت شد (${data.year || "—"}${pgInfo})`;
    } catch (_) {
      els.importIsbnBadge.textContent = "خطا در ارتباط با سرویس استعلام ISBN";
    } finally {
      els.lookupImportIsbnBtn.disabled = false;
    }
  };
  els.lookupImportIsbnBtn.onclick = runImportIsbnLookup;
  els.importIsbn.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); runImportIsbnLookup(); }
  });

  els.browsePdfBtn.onclick = async () => {
    if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.pick_pdf_file === "function") {
      try {
        const chosen = await window.pywebview.api.pick_pdf_file();
        if (chosen) {
          setPickedPdf(null);
          els.importPdfPath.value = chosen;
          const fname = chosen.split(/[\\/]/).pop() || chosen;
          els.importFileBadge.textContent = `فایل انتخاب‌شده: ${fname}`;
          els.importFileBadge.classList.remove("hidden");
          if (!els.importTitle.value.trim()) {
            els.importTitle.value = fname.replace(/\.pdf$/i, "").replace(/[_]+/g, " ");
          }
        }
        return;
      } catch (_) {}
    }
    els.importPdfFile.click();
  };
  els.importPdfFile.onchange = () => {
    if (els.importPdfFile.files && els.importPdfFile.files[0]) {
      setPickedPdf(els.importPdfFile.files[0]);
    }
  };
  els.importPdfPath.addEventListener("input", () => {
    if (state.pickedFileObj && els.importPdfPath.value !== state.pickedFileObj.name) {
      setPickedPdf(null);
    }
  });
  const importCard = els.importModal.querySelector(".modal-card");
  importCard.addEventListener("dragover", (e) => { e.preventDefault(); importCard.style.outline = "2px dashed var(--accent)"; });
  importCard.addEventListener("dragleave", () => { importCard.style.outline = ""; });
  importCard.addEventListener("drop", (e) => {
    e.preventDefault();
    importCard.style.outline = "";
    const f = e.dataTransfer?.files?.[0];
    if (f && f.name.toLowerCase().endsWith(".pdf")) setPickedPdf(f);
  });

  els.startImportBtn.onclick = async () => {
    let pdfPath = els.importPdfPath.value.trim();
    const isbnVal = els.importIsbn.value.trim();
    const titleVal = els.importTitle.value.trim();
    if (state.attachBookId && !state.pickedFileObj && !pdfPath) {
      els.importMsg.textContent = "لطفاً فایل PDF را برای اتصال به این مرجع انتخاب کنید.";
      return;
    }
    if (!state.pickedFileObj && !pdfPath && !isbnVal && !titleVal) {
      els.importMsg.textContent = "فایل PDF انتخاب کنید یا کد ISBN / عنوان کتاب را وارد کنید.";
      return;
    }
    els.startImportBtn.disabled = true;
    els.importMsg.textContent = "";
    try {
      if (state.pickedFileObj) {
        els.importMsg.textContent = "در حال انتقال فایل به کتابخانه...";
        const upRes = await fetch(`/api/books/upload?filename=${encodeURIComponent(state.pickedFileObj.name)}`, {
          method: "POST",
          headers: { "Content-Type": "application/pdf" },
          body: state.pickedFileObj,
        });
        const upData = await upRes.json();
        if (!upRes.ok || upData.error) {
          els.importMsg.textContent = upData.error || "خطا در آپلود فایل";
          return;
        }
        pdfPath = upData.pdf_path;
      }

      const cols = els.importCollection.value ? [els.importCollection.value] : [];
      const extraMeta = {
        year: els.importYear.value.trim(),
        publisher: els.importPublisher.value.trim(),
        category: els.importCategory.value.trim(),
      };
      const res = await fetch("/api/books/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pdf_path: pdfPath,
          isbn: isbnVal,
          title: titleVal,
          authors: els.importAuthors.value.trim(),
          ...extraMeta,
          collections: cols,
          tags: els.importTags.value.split(",").map((x) => x.trim()).filter(Boolean),
          existing_book_id: state.attachBookId || "",
        }),
      });
      const data = await res.json();
      if (data.error) { els.importMsg.textContent = data.error; return; }
      setPickedPdf(null);
      state.attachBookId = "";
      els.importModal.classList.add("hidden");
      if (data.reference_only || !data.job) {
        if (data.book?.id) {
          state.selectedBookId = data.book.id;
          if (extraMeta.year || extraMeta.publisher || extraMeta.category) {
            await fetch("/api/books/update", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: data.book.id, ...extraMeta }),
            });
          }
        }
        await loadLibrary();
      } else {
        pollIngestJob(data.job.job_id, extraMeta);
      }
    } finally {
      els.startImportBtn.disabled = false;
    }
  };

  // Modals: Antigravity Handoff
  els.closeAgyModalBtn.onclick = () => els.agyModal.classList.add("hidden");
  els.submitAgyBtn.onclick = async () => {
    const checks = Array.from(els.agyModal.querySelectorAll(".agy-checks input:checked")).map((x) => x.value);
    const res = await fetch("/api/books/antigravity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        book_id: state.agyTargetBookId,
        tasks: checks,
        custom_note: els.agyCustomNote.value.trim(),
      }),
    });
    const data = await res.json();
    if (data.ok) {
      els.agyPromptBox.classList.remove("hidden");
      els.agyPromptOutput.value = data.prompt;
      els.copyAgyPromptBtn.classList.remove("hidden");
      els.agyMsg.textContent = "در صف Antigravity ثبت شد";
      await loadLibrary();
    }
  };
  els.copyAgyPromptBtn.onclick = () => {
    navigator.clipboard.writeText(els.agyPromptOutput.value);
    els.copyAgyPromptBtn.textContent = "کپی شد";
    setTimeout(() => { els.copyAgyPromptBtn.innerHTML = `${ICO.copy} کپی دستور`; }, 1400);
  };

  // Modals: Global Memory & Settings
  els.openGlobalMemoryBtn.onclick = async () => {
    await loadMemorySnapshot();
    const { pHtml, qHtml } = buildProfileAndQuotaHtml(state.memorySnap);
    const recentChats = (state.memorySnap.memories || []).slice(0, 15).map((m) => `
      <div class="mem-card">
        <div class="mem-card-head">
          <span>${escHtml(m.book_title || "کتاب")} · ص ${escHtml(m.book_page || "?")}</span>
          <span>${escHtml(m.date || "")}</span>
        </div>
        <div><strong>پرسش:</strong> ${escHtml(m.question || "")}</div>
        <div class="mem-ans-box">${renderMarkdownWithMath(m.answer || "")}</div>
        <div class="quota-role">${escHtml(m.model || "")}</div>
      </div>
    `).join("") || `<div class="empty-hint">هنوز گفتگویی ثبت نشده است.</div>`;
    els.globalMemContent.innerHTML =
      `<div class="mem-section">${pHtml}</div>` +
      `<div class="mem-section"><div class="mem-sec-head"><span>چت‌های اخیر هوش مصنوعی</span></div><div class="memory-list">${recentChats}</div></div>` +
      `<div class="mem-section"><div class="quota-grid">${qHtml}</div></div>`;
    applyKatex(els.globalMemContent);
    els.globalMemModal.classList.remove("hidden");
  };
  els.closeGlobalMemBtn.onclick = () => els.globalMemModal.classList.add("hidden");

  els.settingsBtn.onclick = () => {
    if (els.moreMenuPopover) els.moreMenuPopover.classList.add("hidden");
    els.settingsMsg.textContent = "";
    els.settingsModal.classList.remove("hidden");
  };
  els.closeModalBtn.onclick = () => els.settingsModal.classList.add("hidden");
  els.saveSettingsBtn.onclick = async () => {
    const payload = { default_model: els.defaultModelInput.value };
    if (els.apiKeyInput.value.trim()) payload.api_key = els.apiKeyInput.value.trim();
    const res = await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if ((await res.json()).ok) {
      els.apiKeyInput.value = "";
      els.settingsMsg.textContent = "ذخیره شد";
      await refreshStatus();
      setTimeout(() => els.settingsModal.classList.add("hidden"), 700);
    }
  };

  bindLightboxEvents();
  bindLiveVoiceEvents();
}

const lbState = { zoom: 1, tx: 0, ty: 0, dragging: false, startX: 0, startY: 0, moved: false, askFn: null, voiceFn: null, attachFn: null };

function applyLightboxTransform() {
  els.lightboxImg.style.transform = `translate(${lbState.tx}px, ${lbState.ty}px) scale(${lbState.zoom})`;
  els.lbZoomPct.textContent = `${Math.round(lbState.zoom * 100)}%`;
}

function setLightboxZoom(nextZoom, resetPan = false) {
  lbState.zoom = Math.min(5, Math.max(0.5, Math.round(nextZoom * 100) / 100));
  if (resetPan || lbState.zoom <= 1) {
    lbState.tx = 0;
    lbState.ty = 0;
  }
  applyLightboxTransform();
}

function openImageLightbox(src, title, askFn = null, voiceFn = null, attachFn = null) {
  lbState.askFn = askFn;
  lbState.voiceFn = voiceFn;
  lbState.attachFn = attachFn;
  els.lightboxImg.src = src;
  els.lightboxTitle.textContent = title || "بزرگنمایی تصویر";
  els.lbAskAiBtn.classList.toggle("hidden", typeof askFn !== "function");
  if (els.lbAttachChatBtn) els.lbAttachChatBtn.classList.toggle("hidden", typeof attachFn !== "function");
  if (els.lbVoiceBtn) els.lbVoiceBtn.classList.toggle("hidden", typeof voiceFn !== "function");
  setLightboxZoom(1, true);
  els.imgLightbox.classList.remove("hidden");
}

function closeImageLightbox() {
  els.imgLightbox.classList.add("hidden");
  lbState.dragging = false;
  els.lightboxStage.classList.remove("dragging");
}

function bindLightboxEvents() {
  els.lbCloseBtn.onclick = closeImageLightbox;
  els.lbZoomInBtn.onclick = () => setLightboxZoom(lbState.zoom + 0.35);
  els.lbZoomOutBtn.onclick = () => setLightboxZoom(lbState.zoom - 0.35);
  els.lbFitBtn.onclick = () => setLightboxZoom(1, true);
  els.lbActualBtn.onclick = () => setLightboxZoom(2, true);
  els.lbAskAiBtn.onclick = () => {
    const fn = lbState.askFn;
    closeImageLightbox();
    if (fn) fn();
  };
  if (els.lbAttachChatBtn) {
    els.lbAttachChatBtn.onclick = () => {
      const fn = lbState.attachFn;
      closeImageLightbox();
      if (fn) fn();
    };
  }
  if (els.lbVoiceBtn) {
    els.lbVoiceBtn.onclick = () => {
      const fn = lbState.voiceFn;
      closeImageLightbox();
      if (fn) fn();
    };
  }

  els.lightboxStage.addEventListener("wheel", (e) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.22 : -0.22;
    setLightboxZoom(lbState.zoom + step);
  }, { passive: false });

  els.lightboxImg.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    setLightboxZoom(lbState.zoom > 1.2 ? 1 : 2.2, true);
  });

  els.lightboxStage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    lbState.dragging = true;
    lbState.moved = false;
    lbState.startX = e.clientX - lbState.tx;
    lbState.startY = e.clientY - lbState.ty;
    els.lightboxStage.classList.add("dragging");
  });
  window.addEventListener("pointermove", (e) => {
    if (!lbState.dragging) return;
    const nx = e.clientX - lbState.startX;
    const ny = e.clientY - lbState.startY;
    if (Math.hypot(nx - lbState.tx, ny - lbState.ty) > 3) lbState.moved = true;
    lbState.tx = nx;
    lbState.ty = ny;
    applyLightboxTransform();
  });
  window.addEventListener("pointerup", (e) => {
    if (!lbState.dragging) return;
    const wasMoved = lbState.moved;
    lbState.dragging = false;
    els.lightboxStage.classList.remove("dragging");
    if (!wasMoved && e.target === els.lightboxStage) {
      closeImageLightbox();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (els.imgLightbox.classList.contains("hidden")) return;
    if (e.key === "Escape") closeImageLightbox();
    else if (e.key === "+" || e.key === "=") setLightboxZoom(lbState.zoom + 0.35);
    else if (e.key === "-") setLightboxZoom(lbState.zoom - 0.35);
    else if (e.key === "0") setLightboxZoom(1, true);
  });
}

/* =========================================================
   GEMINI 4 LIVE REAL-TIME VOICE CHAT (AUDIO WORKLET + WS)
   ========================================================= */
const liveState = {
  ws: null,
  connected: false,
  setupDone: false,
  muted: false,
  model: "gemini-4-live",
  voice: "Aoede",
  vadMode: "long",
  pttActive: false,
  pttDownTs: 0,
  captureCtx: null,
  micStream: null,
  workletNode: null,
  fallbackProc: null,
  playCtx: null,
  nextPlayTime: 0,
  activeSources: [],
  userTurnBuf: "",
  aiTurnBuf: "",
  interimEl: null,
  aiBubbleEl: null,
  userBubbleEl: null,
  pendingExplainCtx: null,
  pendingImageCtx: null,
  resumptionHandle: "",
  manualStop: false,
  reconnectCount: 0,
  reconnectTimer: null,
  pendingContinuation: false,
  interruptedPartialAi: "",
};

function _cleanSpokenTranscript(str) {
  return String(str || "")
    .replace(/\\_/g, "")
    .replace(/\*\*/g, "")
    .replace(/[ \t]{2,}/g, " ");
}

function _bytesToBase64(uint8) {
  let bin = "";
  const step = 0x4000;
  for (let i = 0; i < uint8.length; i += step) {
    bin += String.fromCharCode.apply(null, uint8.subarray(i, i + step));
  }
  return btoa(bin);
}

function _base64ToInt16(b64) {
  const bin = atob(b64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return new Int16Array(bytes.buffer);
}

function _getLiveBookContext() {
  const sel = state.activeSelection || state.pendingSelection;
  if (state.view === "reader" && state.activeBook) {
    let ctxTxt = sel?.contextText || "";
    if (!ctxTxt && state.blocks.length) {
      ctxTxt = state.blocks.slice(0, 12).map((b) => b.text).filter(Boolean).join("\n").slice(0, 2200);
    }
    return {
      book_id: state.activeBook.id,
      book_title: state.activeBook.title,
      chapter_id: state.activeChapterId || "",
      chapter_title: state.activeChapterTitle || "",
      book_page: sel?.bookPage || (state.blocks[0]?.book_page ?? ""),
      section: sel?.section || "",
      selected_text: sel?.selectedText || "",
      context_text: ctxTxt,
      image_path: sel?.imagePath || "",
    };
  }
  const sb = state.books.find((x) => x.id === state.selectedBookId);
  return {
    book_id: sb ? sb.id : "",
    book_title: sb ? sb.title : "",
    chapter_id: "",
    chapter_title: "",
    book_page: "",
    section: "",
    selected_text: "",
    context_text: "",
    image_path: "",
  };
}

function _updateLiveUiState(statusLabel, orbMode = "") {
  const isPtt = liveState.vadMode === "ptt";
  els.liveStatusText.textContent = statusLabel;
  els.liveOrbMini.className = `live-orb-mini ${orbMode}`.trim();
  els.liveVoiceTopBtn.classList.toggle("active", liveState.connected);
  els.liveConnectBtn.classList.toggle("stop", liveState.connected);
  els.liveConnectBtn.innerHTML = liveState.connected ? `${ICO.stop} پایان مکالمه` : `${ICO.mic} شروع ندای کتاب`;
  els.livePttBtn.classList.toggle("hidden", !liveState.connected || !isPtt);
  els.livePttBtn.classList.toggle("talking", liveState.pttActive);
  els.livePttBtn.textContent = liveState.pttActive
    ? "در حال صحبت... (رها کنید تا پاسخ دهد)"
    : "کلیک یا نگه داشتن برای صحبت (Space)";
  els.liveMuteBtn.classList.toggle("hidden", !liveState.connected || isPtt);
  els.liveSendCtxBtn.classList.toggle("hidden", !liveState.connected || state.view !== "reader");
  els.liveTextForm.classList.toggle("hidden", !liveState.connected);
  els.liveModelSelect.disabled = false;
  els.liveVoiceSelect.disabled = false;
  if (els.liveVadSelect) els.liveVadSelect.disabled = false;
  if (orbMode === "speaking") {
    els.liveWave.className = "live-wave speaking";
  } else if (liveState.connected && !liveState.muted) {
    els.liveWave.className = "live-wave listening";
  } else {
    els.liveWave.className = "live-wave";
    _setWaveLevel(0);
  }
}

function _setWaveLevel(level) {
  const spans = els.liveWave.querySelectorAll("span");
  const weights = [0.45, 0.75, 1.0, 0.85, 1.0, 0.7, 0.5];
  spans.forEach((sp, i) => {
    const h = level <= 0.01 ? 6 : Math.min(25, Math.round(6 + level * 28 * weights[i % weights.length]));
    sp.style.height = `${h}px`;
  });
}

function _appendLiveItem(cls, text) {
  const empty = els.liveTranscript.querySelector(".live-empty-note");
  if (empty) empty.remove();
  const div = document.createElement("div");
  div.className = `live-msg ${cls}`;
  div.textContent = text;
  els.liveTranscript.appendChild(div);
  els.liveTranscript.scrollTop = els.liveTranscript.scrollHeight;
  return div;
}

function _stopLiveAudioPlayback() {
  for (const s of liveState.activeSources) {
    try { s.stop(); } catch (_) {}
  }
  liveState.activeSources = [];
  liveState.nextPlayTime = 0;
}

function _enqueuePcm24k(b64Data) {
  if (!liveState.playCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    liveState.playCtx = new AudioCtx({ sampleRate: 24000 });
  }
  if (liveState.playCtx.state === "suspended") {
    liveState.playCtx.resume().catch(() => {});
  }
  const int16 = _base64ToInt16(b64Data);
  const float32 = new Float32Array(int16.length);
  let sumSq = 0;
  for (let i = 0; i < int16.length; i++) {
    const v = int16[i] / 32768.0;
    float32[i] = v;
    sumSq += v * v;
  }
  _setWaveLevel(Math.min(1, Math.sqrt(sumSq / Math.max(1, float32.length)) * 3.2));

  const buf = liveState.playCtx.createBuffer(1, float32.length, 24000);
  buf.getChannelData(0).set(float32);
  const src = liveState.playCtx.createBufferSource();
  src.buffer = buf;
  src.connect(liveState.playCtx.destination);
  const now = liveState.playCtx.currentTime;
  const startAt = Math.max(now + 0.01, liveState.nextPlayTime);
  src.start(startAt);
  liveState.nextPlayTime = startAt + buf.duration;
  liveState.activeSources.push(src);
  src.onended = () => {
    liveState.activeSources = liveState.activeSources.filter((x) => x !== src);
    if (!liveState.activeSources.length && liveState.connected) {
      _updateLiveUiState(liveState.muted ? "میکروفن بی‌صداست" : "در حال گوش دادن...", liveState.muted ? "" : "connected");
    }
  };
}

async function _sendImageToLiveIfPresent(ctx) {
  const imgUrl = ctx?.image_src || (ctx?.book_id && ctx?.image_path ? `/books/${encodeURIComponent(ctx.book_id)}/${ctx.image_path}` : "");
  if (!imgUrl || !liveState.ws || liveState.ws.readyState !== WebSocket.OPEN) return false;
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = imgUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const c2 = canvas.getContext("2d");
    c2.fillStyle = "#ffffff";
    c2.fillRect(0, 0, canvas.width, canvas.height);
    c2.drawImage(img, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const b64 = dataUrl.split(",")[1];
    liveState.ws.send(JSON.stringify({
      realtimeInput: { video: { data: b64, mimeType: "image/jpeg" } },
    }));

    const empty = els.liveTranscript.querySelector(".live-empty-note");
    if (empty) empty.remove();
    const card = document.createElement("div");
    card.className = "live-msg-img-card";
    const lbl = document.createElement("div");
    lbl.className = "live-msg-img-label";
    lbl.textContent = `${ctx.kind_label || "تصویر"} · صفحه ${ctx.book_page || "?"} به ندای کتاب ارسال شد`;
    const thumb = document.createElement("img");
    thumb.src = imgUrl;
    thumb.alt = lbl.textContent;
    thumb.title = "بزرگنمایی تصویر";
    thumb.onclick = () => openImageLightbox(imgUrl, `${ctx.kind_label || "تصویر"} · صفحه ${ctx.book_page || ""}`);
    card.appendChild(lbl);
    card.appendChild(thumb);
    els.liveTranscript.appendChild(card);
    els.liveTranscript.scrollTop = els.liveTranscript.scrollHeight;

    if (ctx.announce) {
      const surrounding = (ctx.context_text || "").trim().slice(0, 1200);
      const pgStr = ctx.book_page ? `صفحه ${ctx.book_page}` : "";
      const prompt = state.lang === "en"
        ? `I just shared an image/diagram (${ctx.book_title || ""}, ${pgStr}) into our live chat to discuss and ask questions about it.${surrounding ? `\nContext:\n${surrounding}` : ""}\nReply in one short sentence confirming you see it clearly and ask what I want to know about it.`
        : `من الان این ${ctx.kind_label || "تصویر"} (${ctx.book_title || ""} · ${pgStr}) را فرستادم داخل ندای کتاب تا در موردش بحث کنم و سؤال بپرسم.${surrounding ? `\nبافت اطراف تصویر:\n${surrounding}` : ""}\nخیلی کوتاه در یک جمله بگو تصویر را واضح می‌بینی و منتظر سؤال من هستی (سر خود توضیح مفصل نده تا خودم بپرسم).`;
      liveState.userTurnBuf = `ارسال ${ctx.kind_label || "تصویر"} صفحه ${ctx.book_page || ""}`;
      liveState.ws.send(JSON.stringify({
        clientContent: {
          turns: [{ role: "user", parts: [{ text: prompt }] }],
          turnComplete: true,
        },
      }));
    }
    return true;
  } catch (_) {
    return false;
  }
}

async function _handleLiveToolCalls(functionCalls, ctx) {
  if (!liveState.ws || liveState.ws.readyState !== WebSocket.OPEN) return;
  const responses = [];
  for (const fc of functionCalls) {
    const args = fc.args || {};
    if (fc.name === "list_books_and_chapters") {
      const bid = String(args.book_id || "").trim();
      _appendLiveItem("tool", `بررسی فهرست کتاب‌ها${bid ? ` (${bid})` : ""}`);
      try {
        const lr = await fetch(`/api/live-books?book_id=${encodeURIComponent(bid)}`);
        const ld = await lr.json();
        responses.push({ id: fc.id, name: fc.name, response: ld });
      } catch (err) {
        responses.push({ id: fc.id, name: fc.name, response: { error: String(err) } });
      }
    } else if (fc.name === "read_book_section") {
      const bid = String(args.book_id || "").trim();
      const sec = String(args.section_or_chapter || "").trim();
      const pg = String(args.page || "").trim();
      const off = Number(args.offset || 0) || 0;
      _appendLiveItem("tool", `خواندن مستقیم کتاب: ${sec || (pg ? `صفحه ${pg}` : (bid || "فصل"))}`);
      try {
        const params = new URLSearchParams({
          book_id: bid,
          active_book_id: ctx.book_id || "",
          section: sec,
          page: pg,
          offset: String(off),
        });
        const rr = await fetch(`/api/live-read?${params.toString()}`);
        const rd = await rr.json();
        if (rd.found) {
          _appendLiveItem("tool", `متن «${rd.book_title}» (${rd.matched_section} · ص ${rd.page_range || "?"}) بارگذاری شد`);
        }
        responses.push({ id: fc.id, name: fc.name, response: rd });
      } catch (err) {
        responses.push({ id: fc.id, name: fc.name, response: { found: false, error: String(err) } });
      }
    } else if (fc.name === "search_library") {
      const q = String(args.query || "").trim();
      _appendLiveItem("tool", `جستجو در کتابخانه: ${q}`);
      try {
        const sr = await fetch(`/api/search?q=${encodeURIComponent(q)}&mode=fts`);
        const sd = await sr.json();
        const hits = (sd.results || []).slice(0, 6).map((r) => ({
          book_id: r.book_id,
          book: r.book_title,
          chapter: r.chapter_title,
          page: r.book_page,
          section: r.section,
          excerpt: r.snippet,
        }));
        if (!hits.length) {
          const params = new URLSearchParams({
            book_id: "",
            active_book_id: ctx.book_id || "",
            section: q,
          });
          const rr = await fetch(`/api/live-read?${params.toString()}`);
          const rd = await rr.json();
          if (rd.found) {
            responses.push({ id: fc.id, name: fc.name, response: { direct_section_match: rd } });
            continue;
          }
        }
        responses.push({ id: fc.id, name: fc.name, response: { results: hits } });
      } catch (err) {
        responses.push({ id: fc.id, name: fc.name, response: { error: String(err) } });
      }
    } else if (fc.name === "save_study_note") {
      const txt = String(args.note_text || "").trim();
      if (ctx.book_id && txt) {
        try {
          await fetch("/api/notes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              book_id: ctx.book_id,
              book_title: ctx.book_title || "",
              chapter_id: ctx.chapter_id || "ch01",
              chapter_title: ctx.chapter_title || "",
              book_page: String(ctx.book_page || ""),
              section: ctx.section || "",
              quote: "[Live Voice]",
              question: "یادداشت صوتی",
              answer: txt,
            }),
          });
          _appendLiveItem("tool", `یادداشت ذخیره شد: ${txt.slice(0, 50)}...`);
          if (state.view === "reader") await refreshBookNotesAndHighlights();
          responses.push({ id: fc.id, name: fc.name, response: { saved: true } });
        } catch (err) {
          responses.push({ id: fc.id, name: fc.name, response: { saved: false, error: String(err) } });
        }
      } else {
        responses.push({ id: fc.id, name: fc.name, response: { saved: false, reason: "No active book open" } });
      }
    }
  }
  if (responses.length && liveState.ws && liveState.ws.readyState === WebSocket.OPEN) {
    liveState.ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
  }
}

async function _startMicCapture() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("دسترسی به میکروفن در این محیط پشتیبانی نمی‌شود.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  liveState.micStream = stream;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  liveState.captureCtx = ctx;
  if (ctx.state === "suspended") await ctx.resume();

  const src = ctx.createMediaStreamSource(stream);
  const sendPcmBuffer = (buf, rms) => {
    if (!liveState.connected || !liveState.setupDone || liveState.muted) return;
    if (!liveState.ws || liveState.ws.readyState !== WebSocket.OPEN) return;
    if (!liveState.activeSources.length) {
      _setWaveLevel(Math.min(1, rms * 5.0));
    }
    const b64 = _bytesToBase64(new Uint8Array(buf));
    liveState.ws.send(JSON.stringify({
      realtimeInput: { audio: { data: b64, mimeType: "audio/pcm;rate=16000" } },
    }));
  };

  if (ctx.audioWorklet) {
    await ctx.audioWorklet.addModule("/pcm-processor.js");
    const node = new AudioWorkletNode(ctx, "live-pcm-capture", {
      processorOptions: { targetRate: 16000, chunkSamples: 1600 },
    });
    node.port.onmessage = (ev) => sendPcmBuffer(ev.data.buffer, ev.data.rms);
    src.connect(node);
    // Keep graph alive cleanly at zero volume
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    node.connect(silentGain);
    silentGain.connect(ctx.destination);
    liveState.workletNode = node;
  } else {
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const ratio = ctx.sampleRate / 16000;
    proc.onaudioprocess = (e) => {
      const inp = e.inputBuffer.getChannelData(0);
      const outLen = Math.floor(inp.length / ratio);
      const pcm = new Int16Array(outLen);
      let sumSq = 0;
      for (let i = 0; i < outLen; i++) {
        const s = Math.max(-1, Math.min(1, inp[Math.floor(i * ratio)] || 0));
        sumSq += s * s;
        pcm[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      }
      sendPcmBuffer(pcm.buffer, Math.sqrt(sumSq / Math.max(1, outLen)));
    };
    src.connect(proc);
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    proc.connect(silentGain);
    silentGain.connect(ctx.destination);
    liveState.fallbackProc = proc;
  }
}

function stopLiveVoiceSession(statusMsg = "مکالمه پایان یافت", opts = {}) {
  const preservePartial = Boolean(opts?.preservePartial);
  if (opts?.manual) {
    liveState.manualStop = true;
    liveState.reconnectCount = 0;
    if (liveState.reconnectTimer) {
      clearTimeout(liveState.reconnectTimer);
      liveState.reconnectTimer = null;
    }
  }
  liveState.connected = false;
  liveState.setupDone = false;
  liveState.muted = false;
  liveState.pttActive = false;
  liveState.pttDownTs = 0;
  _stopLiveAudioPlayback();

  if (liveState.workletNode) {
    try { liveState.workletNode.disconnect(); } catch (_) {}
    liveState.workletNode = null;
  }
  if (liveState.fallbackProc) {
    try { liveState.fallbackProc.disconnect(); } catch (_) {}
    liveState.fallbackProc = null;
  }
  if (liveState.captureCtx) {
    try { liveState.captureCtx.close(); } catch (_) {}
    liveState.captureCtx = null;
  }
  if (liveState.micStream) {
    for (const tr of liveState.micStream.getTracks()) tr.stop();
    liveState.micStream = null;
  }
  if (liveState.ws) {
    try {
      liveState.ws.onclose = null;
      if (liveState.ws.readyState === WebSocket.OPEN) liveState.ws.close(1000, "User ended session");
    } catch (_) {}
    liveState.ws = null;
  }
  if (!preservePartial) {
    liveState.userTurnBuf = "";
    liveState.aiTurnBuf = "";
  }
  liveState.interimEl = null;
  liveState.userBubbleEl = null;
  liveState.aiBubbleEl = null;
  _updateLiveUiState(statusMsg, "");
}

function _buildRealtimeInputConfig(vadMode) {
  if (vadMode === "ptt") {
    return { automaticActivityDetection: { disabled: true } };
  }
  if (vadMode === "normal") {
    return {
      automaticActivityDetection: {
        disabled: false,
        startOfSpeechSensitivity: "START_SENSITIVITY_HIGH",
        endOfSpeechSensitivity: "END_SENSITIVITY_HIGH",
        prefixPaddingMs: 40,
        silenceDurationMs: 1000,
      },
    };
  }
  return {
    automaticActivityDetection: {
      disabled: false,
      startOfSpeechSensitivity: "START_SENSITIVITY_LOW",
      endOfSpeechSensitivity: "END_SENSITIVITY_LOW",
      prefixPaddingMs: 120,
      silenceDurationMs: 2200,
    },
  };
}

function _setPttTalking(active) {
  if (!liveState.connected || !liveState.setupDone || liveState.vadMode !== "ptt") return;
  if (!liveState.ws || liveState.ws.readyState !== WebSocket.OPEN) return;
  if (active === liveState.pttActive) return;
  liveState.pttActive = active;
  if (active) {
    _stopLiveAudioPlayback();
    liveState.muted = false;
    liveState.ws.send(JSON.stringify({ realtimeInput: { activityStart: {} } }));
    _updateLiveUiState("در حال گوش دادن کامل (بدون قطع وسط فکر کردن)...", "connected");
  } else {
    liveState.muted = true;
    liveState.ws.send(JSON.stringify({ realtimeInput: { activityEnd: {} } }));
    _updateLiveUiState("در حال پردازش پاسخ...", "");
  }
}

function _getLiveTranscriptHistory(limit = 16) {
  if (!els.liveTranscript) return [];
  const items = [];
  for (const node of els.liveTranscript.querySelectorAll(".live-msg")) {
    if (node.classList.contains("tool") || node.classList.contains("interim")) continue;
    const role = node.classList.contains("user") ? "user" : (node.classList.contains("model") ? "model" : "");
    const text = (node.textContent || "").trim();
    if (role && text) items.push({ role, text });
  }
  return items.slice(-limit);
}

async function startLiveVoiceSession(opts = {}) {
  const isAuto = Boolean(opts?.isAutoReconnect);
  if (!isAuto && liveState.connected) {
    stopLiveVoiceSession("مکالمه پایان یافت", { manual: true });
    return;
  }
  liveState.manualStop = false;
  if (!isAuto) {
    liveState.reconnectCount = 0;
    if (liveState.reconnectTimer) {
      clearTimeout(liveState.reconnectTimer);
      liveState.reconnectTimer = null;
    }
  }
  const ctx = _getLiveBookContext();
  const transcriptHistory = _getLiveTranscriptHistory(16);
  liveState.model = els.liveModelSelect.value || "gemini-4-live";
  liveState.voice = els.liveVoiceSelect.value || "Aoede";
  liveState.vadMode = (els.liveVadSelect && els.liveVadSelect.value) || "long";
  liveState.pttActive = false;
  liveState.muted = liveState.vadMode === "ptt";
  els.liveMuteBtn.textContent = "میکروفن باز";
  _updateLiveUiState(isAuto ? "در حال اتصال مجدد خودکار..." : "در حال دریافت توکن امن و دسترسی میکروفن...", "");

  try {
    const tokRes = await fetch("/api/live-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: liveState.model,
        lang: state.lang,
        history: transcriptHistory,
        ...ctx,
      }),
    });
    const tokData = await tokRes.json();
    if (!tokRes.ok || tokData.error) {
      throw new Error(tokData.error || "خطا در راه‌اندازی سرویس Live");
    }

    await _startMicCapture();
    _updateLiveUiState("در حال اتصال به ندای کتاب (Gemini 4 Live)...", "");

    const ws = new WebSocket(tokData.ws_url);
    liveState.ws = ws;
    liveState.connected = true;
    liveState.setupDone = false;

    ws.onopen = () => {
      const setupMsg = {
        setup: {
          model: tokData.model,
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: liveState.voice },
              },
            },
          },
          systemInstruction: {
            parts: [{ text: tokData.system_instruction }],
          },
          tools: tokData.tools || [],
          realtimeInputConfig: _buildRealtimeInputConfig(liveState.vadMode),
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          contextWindowCompression: { slidingWindow: {} },
          sessionResumption: liveState.resumptionHandle ? { handle: liveState.resumptionHandle } : {},
        },
      };
      ws.send(JSON.stringify(setupMsg));
    };

    ws.onmessage = async (event) => {
      let msg;
      try {
        const raw = event.data instanceof Blob ? await event.data.text() : event.data;
        msg = JSON.parse(raw);
      } catch (_) {
        return;
      }

      if (msg.sessionResumptionUpdate?.resumable && msg.sessionResumptionUpdate?.newHandle) {
        liveState.resumptionHandle = msg.sessionResumptionUpdate.newHandle;
      }

      if (msg.setupComplete) {
        liveState.setupDone = true;
        if (liveState.vadMode === "ptt") {
          _updateLiveUiState("حالت دستی آماده · دکمه صحبت یا Space را بزنید", "");
        } else {
          _updateLiveUiState("متصل · صحبت کنید (صبر بالا هنگام مکث فعال است)", "connected");
        }
        _appendLiveItem("tool", `ندای کتاب متصل شد (${liveState.model} · ${liveState.voice})`);
        const customImgCtx = liveState.pendingImageCtx;
        liveState.pendingImageCtx = null;
        if (customImgCtx) {
          await _sendImageToLiveIfPresent(customImgCtx);
        } else {
          await _sendImageToLiveIfPresent(ctx);
        }
        if (liveState.pendingExplainCtx) {
          const ex = liveState.pendingExplainCtx;
          liveState.pendingExplainCtx = null;
          _sendExplainExcerptTurn(ex);
        }
        if (liveState.pendingContinuation) {
          const partAi = liveState.interruptedPartialAi || "";
          liveState.pendingContinuation = false;
          liveState.interruptedPartialAi = "";
          if (liveState.ws && liveState.ws.readyState === WebSocket.OPEN) {
            liveState.ws.send(JSON.stringify({
              clientContent: {
                turns: [{
                  role: "user",
                  parts: [{
                    text: partAi
                      ? `اتصال وسط جملهٔ قبلی‌ات قطع شد. ادامهٔ دقیق پاسخ را از همین‌جا کامل و روان بگو (بدون تکرار از اول): «...${partAi.slice(-140)}»`
                      : "اتصال موقتاً قطع شد و دوباره برقرار شده؛ لطفاً پاسخ پرسش قبلی را کامل کن.",
                  }],
                }],
                turnComplete: true,
              },
            }));
          }
        }
        // Reset retry counter only if connection stays healthy for 6s
        setTimeout(() => {
          if (liveState.ws === ws && liveState.connected && liveState.setupDone) {
            liveState.reconnectCount = 0;
          }
        }, 6000);
        return;
      }

      if (msg.toolCall?.functionCalls?.length) {
        _handleLiveToolCalls(msg.toolCall.functionCalls, _getLiveBookContext());
      }

      if (msg.goAway) {
        _appendLiveItem("tool", "زمان نشست به پایان نزدیک شد — در حال تمدید خودکار اتصال...");
        if (!liveState.manualStop) {
          stopLiveVoiceSession("در حال تمدید اتصال...", { preservePartial: false });
          liveState.reconnectTimer = setTimeout(() => startLiveVoiceSession({ isAutoReconnect: true }), 400);
          return;
        }
      }

      const sc = msg.serverContent;
      if (!sc) return;

      if (sc.interrupted) {
        _stopLiveAudioPlayback();
        if (liveState.aiBubbleEl && liveState.aiTurnBuf.trim()) {
          liveState.aiBubbleEl.textContent = `${liveState.aiTurnBuf.trim()} [قطع شد]`;
        }
        liveState.aiBubbleEl = null;
        liveState.aiTurnBuf = "";
        _updateLiveUiState("قطع صحبت — در حال گوش دادن...", "connected");
      }

      if (sc.interimInputTranscription?.text) {
        if (!liveState.interimEl) {
          liveState.interimEl = _appendLiveItem("user interim", sc.interimInputTranscription.text);
        } else {
          liveState.interimEl.textContent = sc.interimInputTranscription.text;
          els.liveTranscript.scrollTop = els.liveTranscript.scrollHeight;
        }
      }

      if (sc.inputTranscription?.text) {
        liveState.userTurnBuf += sc.inputTranscription.text;
        if (liveState.interimEl) {
          liveState.interimEl.classList.remove("interim");
          liveState.interimEl.textContent = liveState.userTurnBuf;
          liveState.userBubbleEl = liveState.interimEl;
          liveState.interimEl = null;
        } else if (!liveState.userBubbleEl) {
          liveState.userBubbleEl = _appendLiveItem("user", liveState.userTurnBuf);
        } else {
          liveState.userBubbleEl.textContent = liveState.userTurnBuf;
        }
        els.liveTranscript.scrollTop = els.liveTranscript.scrollHeight;
      }

      if (sc.modelTurn?.parts) {
        for (const part of sc.modelTurn.parts) {
          if (part.inlineData?.data) {
            _updateLiveUiState("دستیار در حال پاسخ صوتی...", "speaking");
            _enqueuePcm24k(part.inlineData.data);
          }
        }
      }

      if (sc.outputTranscription?.text) {
        liveState.aiTurnBuf = _cleanSpokenTranscript(liveState.aiTurnBuf + sc.outputTranscription.text);
        if (!liveState.aiBubbleEl) {
          liveState.aiBubbleEl = _appendLiveItem("model", liveState.aiTurnBuf);
        } else {
          liveState.aiBubbleEl.textContent = liveState.aiTurnBuf;
        }
        els.liveTranscript.scrollTop = els.liveTranscript.scrollHeight;
      }

      if (sc.turnComplete) {
        liveState.reconnectCount = 0;
        const qLog = liveState.userTurnBuf.trim();
        const aLog = _cleanSpokenTranscript(liveState.aiTurnBuf).trim();
        if (qLog && aLog) {
          const logCtx = _getLiveBookContext();
          fetch("/api/live-log", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...logCtx,
              question: qLog,
              answer: aLog,
              model: liveState.model,
            }),
          }).then((r) => r.json()).then((d) => {
            if (typeof d.memory_count === "number") els.memoryCount.textContent = d.memory_count;
          }).catch(() => {});
        }
        liveState.userTurnBuf = "";
        liveState.aiTurnBuf = "";
        liveState.userBubbleEl = null;
        liveState.aiBubbleEl = null;
        if (!liveState.activeSources.length && liveState.connected) {
          _updateLiveUiState(liveState.muted ? "میکروفن بی‌صداست" : "در حال گوش دادن...", liveState.muted ? "" : "connected");
        }
      }
    };

    ws.onerror = () => {
      if (liveState.reconnectCount === 0) {
        _appendLiveItem("tool", "اختلال کوتاه در ارتباط صوتی — در حال بررسی اتصال...");
      }
    };

    ws.onclose = (ev) => {
      const reason = ev.reason ? ` (${ev.code}: ${ev.reason})` : ` (${ev.code})`;
      if (liveState.ws === ws && liveState.connected) {
        const wasPartialAi = liveState.aiTurnBuf.trim();
        const wasPartialUser = liveState.userTurnBuf.trim();
        const transientCodes = new Set([1001, 1006, 1008, 1011, 1012, 1013]);
        if (!liveState.manualStop && ev.code !== 1000 && transientCodes.has(ev.code) && liveState.reconnectCount < 3) {
          liveState.reconnectCount += 1;
          if (wasPartialAi) {
            liveState.pendingContinuation = true;
            liveState.interruptedPartialAi = wasPartialAi;
          } else if (wasPartialUser) {
            liveState.pendingContinuation = true;
            liveState.interruptedPartialAi = "";
          }
          // If Gemini 4 Live drops repeatedly with 1011, fail over automatically to Gemini 3.8 Live
          if (ev.code === 1011 && liveState.reconnectCount >= 2 && liveState.model === "gemini-4-live" && els.liveModelSelect) {
            const has38 = Array.from(els.liveModelSelect.options).some((o) => o.value === "gemini-3.8-live");
            if (has38) {
              els.liveModelSelect.value = "gemini-3.8-live";
              liveState.resumptionHandle = "";
            }
          }
          const delayMs = 800 * liveState.reconnectCount;
          _appendLiveItem("tool", `اختلال موقت (${ev.code}) — در حال اتصال مجدد خودکار (${liveState.reconnectCount}/3) با مدل ${els.liveModelSelect?.value || liveState.model}...`);
          stopLiveVoiceSession(`اتصال موقتاً قطع شد (${ev.code}) — اتصال مجدد...`, {
            preservePartial: Boolean(liveState.pendingContinuation),
          });
          liveState.reconnectTimer = setTimeout(() => {
            if (!liveState.manualStop) startLiveVoiceSession({ isAutoReconnect: true });
          }, delayMs);
          return;
        }
        stopLiveVoiceSession(`اتصال بسته شد${reason}`);
      }
    };
  } catch (err) {
    stopLiveVoiceSession(`خطا: ${err.message || err}`);
    _appendLiveItem("tool", `${err.message || err}`);
  }
}

function _sendExplainExcerptTurn(ctx) {
  if (!liveState.ws || liveState.ws.readyState !== WebSocket.OPEN) return;
  const sel = (ctx?.selected_text || "").trim();
  if (!sel) return;
  const surrounding = (ctx?.context_text || "").trim().slice(0, 1400);
  const prompt = state.lang === "en"
    ? `Please explain this selected excerpt clearly and concisely out loud in spoken English (${ctx.book_title || "book"}, page ${ctx.book_page || ""}):\n"${sel}"` + (surrounding ? `\n\nSurrounding context:\n${surrounding}` : "")
    : `لطفاً همین متن انتخاب‌شده از کتاب «${ctx.book_title || ""}» (صفحه ${ctx.book_page || ""}) را خیلی روان، دقیق و به‌صورت صوتی و خلاصه برایم توضیح بده:\n«${sel}»` + (surrounding ? `\n\nبافت اطراف متن:\n${surrounding}` : "");
  _appendLiveItem("user", `توضیح صوتی: «${sel.slice(0, 110)}${sel.length > 110 ? "..." : ""}»`);
  liveState.userTurnBuf = `توضیح صوتی: ${sel.slice(0, 120)}`;
  liveState.ws.send(JSON.stringify({
    clientContent: {
      turns: [{ role: "user", parts: [{ text: prompt }] }],
      turnComplete: true,
    },
  }));
}

function openLiveVoiceModal(opts = false) {
  const cfg = typeof opts === "boolean" ? { autoStart: opts, explainSelection: false } : (opts || {});
  const ctx = cfg.discussImageCtx || _getLiveBookContext();
  if (ctx.book_title) {
    const ch = ctx.chapter_title ? ` · ${ctx.chapter_title}` : "";
    const pg = ctx.book_page ? ` · ص ${ctx.book_page}` : "";
    const imgTag = cfg.discussImageCtx ? ` · ${cfg.discussImageCtx.kind_label || "تصویر"}` : "";
    els.liveContextChip.textContent = `${ctx.book_title}${ch}${pg}${imgTag}`;
  } else {
    els.liveContextChip.textContent = "دسترسی به کل کتابخانه";
  }
  els.liveVoiceModal.classList.remove("hidden");

  if (cfg.discussImageCtx) {
    liveState.pendingExplainCtx = null;
    if (liveState.connected && liveState.setupDone) {
      _stopLiveAudioPlayback();
      _sendImageToLiveIfPresent(cfg.discussImageCtx);
      return;
    }
    liveState.pendingImageCtx = cfg.discussImageCtx;
  } else if (cfg.explainSelection && ctx.selected_text) {
    liveState.pendingImageCtx = null;
    if (liveState.connected && liveState.setupDone) {
      _stopLiveAudioPlayback();
      _sendExplainExcerptTurn(ctx);
      return;
    }
    liveState.pendingExplainCtx = ctx;
  } else {
    liveState.pendingExplainCtx = null;
    liveState.pendingImageCtx = null;
  }

  if (cfg.autoStart && !liveState.connected) {
    startLiveVoiceSession();
  }
}

function bindLiveVoiceEvents() {
  els.liveVoiceTopBtn.onclick = () => openLiveVoiceModal({ autoStart: false, explainSelection: false });
  els.closeLiveVoiceBtn.onclick = () => {
    els.liveVoiceModal.classList.add("hidden");
  };
  els.liveConnectBtn.onclick = () => startLiveVoiceSession({ isAutoReconnect: false });

  const reconnectOnSwitch = async (label, resetHandle = true) => {
    if (!liveState.connected) return;
    if (resetHandle) liveState.resumptionHandle = "";
    _appendLiveItem("tool", `${label} با حفظ تاریخچهٔ گفتگوها...`);
    stopLiveVoiceSession("در حال تغییر صدا / مدل...", { manual: true });
    await startLiveVoiceSession({ isAutoReconnect: true });
  };
  if (els.liveVoiceSelect) {
    els.liveVoiceSelect.onchange = () => reconnectOnSwitch(`تغییر لحن دستیار به ${els.liveVoiceSelect.selectedOptions?.[0]?.textContent || els.liveVoiceSelect.value}`, true);
  }
  if (els.liveModelSelect) {
    els.liveModelSelect.onchange = () => reconnectOnSwitch(`تغییر مدل زنده به ${els.liveModelSelect.value}`, true);
  }
  if (els.liveVadSelect) {
    els.liveVadSelect.onchange = () => reconnectOnSwitch("به‌روزرسانی تنظیم مکث صحبت", true);
  }

  if (els.livePttBtn) {
    els.livePttBtn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!liveState.connected || liveState.vadMode !== "ptt") return;
      if (!liveState.pttActive) {
        liveState.pttDownTs = Date.now();
        _setPttTalking(true);
      } else {
        liveState.pttDownTs = 0;
        _setPttTalking(false);
      }
    });
    window.addEventListener("pointerup", () => {
      if (liveState.pttActive && liveState.pttDownTs && (Date.now() - liveState.pttDownTs) > 420) {
        liveState.pttDownTs = 0;
        _setPttTalking(false);
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || e.repeat) return;
    if (els.liveVoiceModal.classList.contains("hidden")) return;
    const tag = (document.activeElement?.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (!liveState.connected || liveState.vadMode !== "ptt") return;
    e.preventDefault();
    if (!liveState.pttActive) {
      liveState.pttDownTs = Date.now();
      _setPttTalking(true);
    } else {
      liveState.pttDownTs = 0;
      _setPttTalking(false);
    }
  });
  document.addEventListener("keyup", (e) => {
    if (e.code !== "Space") return;
    if (liveState.pttActive && liveState.pttDownTs && (Date.now() - liveState.pttDownTs) > 420) {
      liveState.pttDownTs = 0;
      _setPttTalking(false);
    }
  });

  els.liveMuteBtn.onclick = () => {
    if (!liveState.connected) return;
    liveState.muted = !liveState.muted;
    els.liveMuteBtn.textContent = liveState.muted ? "میکروفن بی‌صدا" : "میکروفن باز";
    if (liveState.muted && liveState.ws?.readyState === WebSocket.OPEN) {
      liveState.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
      _updateLiveUiState("میکروفن بی‌صداست", "");
    } else {
      _updateLiveUiState("در حال گوش دادن...", "connected");
    }
  };

  els.liveSendCtxBtn.onclick = async () => {
    if (!liveState.ws || liveState.ws.readyState !== WebSocket.OPEN) return;
    const ctx = _getLiveBookContext();
    const snippet = ctx.selected_text || ctx.context_text;
    const note = `[Updated Reading Position: ${ctx.book_title} | ${ctx.chapter_title} | Page ${ctx.book_page}]\n${snippet}`;
    liveState.ws.send(JSON.stringify({
      clientContent: {
        turns: [{ role: "user", parts: [{ text: note }] }],
        turnComplete: false,
      },
    }));
    _appendLiveItem("tool", `صفحه فعلی (${ctx.chapter_title || "کتاب"}) به مکالمه اضافه شد`);
    await _sendImageToLiveIfPresent(ctx);
  };

  els.liveTextForm.onsubmit = (e) => {
    e.preventDefault();
    const txt = els.liveTextInput.value.trim();
    if (!txt || !liveState.ws || liveState.ws.readyState !== WebSocket.OPEN) return;
    els.liveTextInput.value = "";
    liveState.userTurnBuf = (liveState.userTurnBuf + " " + txt).trim();
    _appendLiveItem("user", txt);
    liveState.ws.send(JSON.stringify({ realtimeInput: { text: txt } }));
  };
}

async function checkForAppUpdate() {
  try {
    const res = await fetch("/api/check-update");
    if (!res.ok) return;
    const data = await res.json();
    if (!data?.has_update || !data.latest_version) return;
    const dismissedKey = "smartbook_dismissed_update";
    if (localStorage.getItem(dismissedKey) === data.latest_version) return;
    if (document.getElementById("updateBanner")) return;
    const bar = document.createElement("div");
    bar.id = "updateBanner";
    bar.className = "update-banner";
    bar.setAttribute("role", "status");
    bar.innerHTML = `
      <span class="update-banner-text">نسخه جدید <b>v${escHtml(data.latest_version)}</b> منتشر شد!</span>
      <a class="update-banner-link" href="${escHtml(data.release_url)}" target="_blank" rel="noopener noreferrer">مشاهده و دانلود</a>
      <button type="button" class="update-banner-close" title="بستن" aria-label="بستن">×</button>
    `;
    bar.querySelector(".update-banner-close").onclick = () => {
      try { localStorage.setItem(dismissedKey, data.latest_version); } catch (_) {}
      bar.remove();
    };
    document.body.appendChild(bar);
  } catch (_) {}
}

init();
setTimeout(checkForAppUpdate, 2000);
