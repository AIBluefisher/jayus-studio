// JaYus front end: a hash-routed single-page app. No framework: each view renders an HTML string into #view and
// user actions go through [data-act] (click) and [data-ch] (change/input) delegation.
(function () {
"use strict";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = MD.esc;
const DROP_TAGS = new Set(["SCRIPT", "STYLE", "LINK", "META", "BASE", "OBJECT", "EMBED", "APPLET", "FORM", "FRAME", "FRAMESET", "NOSCRIPT", "TEMPLATE"]);
const URL_ATTRS = ["href", "src", "xlink:href", "action", "formaction", "poster", "data", "background"];
function sanitizeHTML(html) {
  const t = document.createElement("template"); t.innerHTML = html;
  const walk = root => {
    for (const el of [...root.querySelectorAll("*")]) {
      if (DROP_TAGS.has(el.tagName.toUpperCase())) { el.remove(); continue; }
      for (const a of [...el.attributes]) {
        const n = a.name.toLowerCase(), v = a.value.replace(/[\s\u0000-\u001f]+/g, "").toLowerCase();
        if (n.startsWith("on") || n === "srcdoc" || n === "formaction") el.removeAttribute(a.name);
        else if (URL_ATTRS.includes(n) && (/^(javascript|vbscript):/.test(v) || (/^data:/.test(v) && !(el.tagName === "IMG" && /^data:image\/(png|jpe?g|gif|webp|avif|bmp)/.test(v))))) el.removeAttribute(a.name);
      }
      if (el.tagName === "IFRAME") el.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-presentation");
      if (el.tagName === "A" && /^https?:/i.test(el.getAttribute("href") || "")) el.setAttribute("rel", "noopener noreferrer");
      if (el.tagName === "TEMPLATE") walk(el.content);
    }
  };
  walk(t.content);
  return t.innerHTML;
}
{ const render = MD.render, inl = MD.inline;
  MD.render = (s, opt = {}) => sanitizeHTML(render(s, { idPrefix: "h-", ...opt }));
  MD.inline = (s, opt) => sanitizeHTML(inl(s, opt)); }
const md = (s, opt) => MD.render(s || "", opt);
const today = () => new Date().toISOString().slice(0, 10);
const fmt = d => d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const ago = d => {
  if (!d) return ""; const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return "just now"; if (s < 3600) return Math.floor(s / 60) + " min ago"; if (s < 86400) return Math.floor(s / 3600) + " h ago";
  if (s < 86400 * 7) return Math.floor(s / 86400) + " d ago"; return fmt(d);
};
const uid = (p = "") => p + Math.random().toString(16).slice(2, 12);
const STATUS = { todo: "To do", doing: "In progress", blocked: "Blocked", done: "Done" };
const PSTATUS = { active: "Active", paused: "Paused", done: "Completed", idea: "Idea" };

// ---------------------------------------------------------------- icons (one line-icon set, 24x24, stroke)
const ICON_PATHS = {
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/>',
  projects: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
  papers: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path d="M9 7.5h6"/>',
  blogs: '<path d="M4 20h4L19.5 8.5l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  slides: '<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="m10.5 7.8 3.8 2.45-3.8 2.45z"/><path d="M12 16.5V20M8.5 20h7"/>',
  agents: '<path d="M11 3.5 12.7 8.3 17.5 10l-4.8 1.7L11 16.5l-1.7-4.8L4.5 10l4.8-1.7z"/><path d="m18 14.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  skills: '<path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/><path d="m3.5 16.5 8.5 4.5 8.5-4.5"/>',
  settings: '<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  up: '<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/>',
  dl: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  person: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  doc: '<path d="M6.5 3h7.5l4.5 4.5V20a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M13.5 3v5h5M8.5 12.5h7M8.5 16h5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5s1.2-6.2 3.6-8.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  caret: '<path d="m7 10 5 5 5-5"/>',
  down: '<path d="M12 5v14M6.5 13.5 12 19l5.5-5.5"/>',
  edit: '<path d="M4 20h4L19.5 8.5l-4-4L4 16z"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.9 12.5h9.2L17.5 7"/>',
  link: '<path d="M14 4h6v6M20 4l-8.5 8.5"/><path d="M18 13.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5.5"/>',
  spark: '<path d="M12 3.5 13.9 9l5.6 2-5.6 2L12 18.5 10.1 13l-5.6-2 5.6-2z"/>',
  chat: '<path d="M4 5.5h16V16H9.5L5 19.5z"/>',
  check: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="m8 12.2 2.8 2.8L16 9.5"/>',
  gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="m12 16 3.5-4.5"/>',
  flag: '<path d="M5.5 21V4h11l-2 4 2 4h-11"/>',
};
const ico = (name, size = 16) => `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ""}</svg>`;

// ---------------------------------------------------------------- api
// static mode: the published site (GitHub Pages) runs this same front end read-only; site.js provides JY_STATIC,
// which answers GET requests from published data and maps studio asset paths to the published files
const STATIC = window.JY_STATIC || null;
const AU = p => STATIC ? STATIC.asset(p) : p;
async function api(method, url, body, raw) {
  if (STATIC) return STATIC.api(method, url, body);
  const opt = { method, headers: { "X-JaYus": "1" } };
  if (body !== undefined) {
    if (raw) opt.body = body; else { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; }
  }
  const r = await fetch(url, opt);
  const ct = r.headers.get("content-type") || "";
  const data = ct.includes("json") ? await r.json() : await r.text();
  if (!r.ok) throw Object.assign(new Error((data && data.error) || data || r.statusText), { status: r.status });
  return data;
}
// who may see a material once the studio is published (Settings › Publishing)
const VIS = { unpublished: { ico: "", label: "Not published" }, public: { ico: "🌐", label: "Public" }, private: { ico: "🔒", label: "Shared" }, me: { ico: "👤", label: "Only me" } };
// levels of notes / blogs / decks live in the publishing settings; unmarked items follow its default ("rest")
async function loadPubVis() { try { S.pubVis = await api("GET", "/api/publish/vis"); } catch { S.pubVis = { vis: {}, rest: "unpublished" }; } return S.pubVis; }
const visDefault = () => (S.pubVis && S.pubVis.rest === "me") ? "me" : "unpublished";
const visOf = m => VIS[m.visibility] ? m.visibility : visDefault();
const visOfKey = key => (S.pubVis && VIS[S.pubVis.vis[key]]) ? S.pubVis.vis[key] : visDefault();
const visOptions = cur => Object.entries(VIS).map(([k, v]) => `<option value="${k}"${cur === k ? " selected" : ""}>${v.ico ? v.ico + " " : ""}${v.label}</option>`).join("");
const VIS_TIP = "Who can see this on the published site: Public (everyone), Shared (people you add), Only me";
const visSelect = m => `<select class="vis-sel ${visOf(m)}" data-ch="mat-vis" title="${VIS_TIP}">${visOptions(visOf(m))}</select>`;
const visPicker = key => `<select class="vis-sel ${visOfKey(key)}" data-ch="pub-vis" data-key="${esc(key)}" title="${VIS_TIP}">${visOptions(visOfKey(key))}</select>`;
const visBadge = lv => lv !== "unpublished" ? `<span class="vis-badge" title="${VIS[lv].label} when published">${VIS[lv].ico}</span>` : "";
function toast(msg, bad) {
  const t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : ""); t.textContent = msg;
  $("#toasts").appendChild(t); setTimeout(() => t.remove(), bad ? 6000 : 2600);
}
const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); toast(e.message, true); } };
// code blocks: syntax colours from highlight.js (served from /vendor; the fence's language picks the grammar)
const HL_ALIAS = { cu: "cpp", cuda: "cpp", cuh: "cpp", hpp: "cpp", cc: "cpp", cxx: "cpp", "c++": "cpp", h: "c", sh: "bash", zsh: "bash", console: "bash", dockerfile: "bash",
  js: "javascript", mjs: "javascript", jsx: "javascript", ts: "typescript", tsx: "typescript", py: "python", py3: "python", ipython: "python", yml: "yaml", md: "markdown",
  html: "xml", htm: "xml", svg: "xml", vue: "xml", rs: "rust", rb: "ruby", kt: "kotlin", hlsl: "glsl", frag: "glsl", vert: "glsl", tex: "latex", jsonc: "json", json5: "json",
  toml: "ini", make: "makefile", txt: "", text: "", plain: "", plaintext: "", mermaid: "", none: "", output: "" };
function highlight(el) {
  if (!window.hljs || !el) return;
  for (const c of el.querySelectorAll("pre code[class*='lang-']:not(.hljs)")) {
    const raw = ((c.className.match(/\blang-([\w+#.-]+)/) || [])[1] || "").toLowerCase();
    const lang = Object.prototype.hasOwnProperty.call(HL_ALIAS, raw) ? HL_ALIAS[raw] : raw;
    if (!lang || !hljs.getLanguage(lang)) continue;
    try { c.innerHTML = hljs.highlight(c.textContent, { language: lang, ignoreIllegals: true }).value; c.classList.add("hljs"); } catch { /* leave it plain */ }
  }
}
document.addEventListener("DOMContentLoaded", () => highlight(document.body));   // a page rendered before the deferred script loaded
function typeset(el) { highlight(el); if (window.MathJax && MathJax.typesetPromise && el && el.isConnected) MathJax.typesetPromise([el]).catch(() => {}); }   // a preview replaced or left mid-way is skipped

// ---------------------------------------------------------------- state
const S = { state: null, projects: [], papers: null, blogs: [], chats: [], decks: [], skills: [], jobs: [],
  pq: "", pf: { status: "all", score: 0, sort: "file" }, pg: { page: 1, size: +localStorage.getItem("jayus-page-size") || 25 }, psec: null, showStats: true, dock: { chatId: null, ctxKey: null } };

async function loadProjects() { S.projects = (await api("GET", "/api/projects")).map(snapP); renderSideProjects(); }
// each project keeps a hidden copy of what the server last sent (_base), so saves send only the changed fields
const P_SKIP = new Set(["_base", "rev", "papers", "updated"]);
function snapP(p) { const b = {}; for (const k in p) if (!P_SKIP.has(k)) b[k] = JSON.stringify(p[k] ?? null); Object.defineProperty(p, "_base", { value: b, writable: true, configurable: true, enumerable: false }); return p; }
async function putP(p) {
  const base = p._base || {}, changes = {}, was = {};
  for (const k of new Set([...Object.keys(p), ...Object.keys(base)])) {
    if (P_SKIP.has(k)) continue;
    const now = JSON.stringify(p[k] ?? null);
    if (now !== (base[k] ?? "null")) { changes[k] = p[k] ?? null; was[k] = JSON.parse(base[k] ?? "null"); }
  }
  if (!Object.keys(changes).length) return p;
  try {
    const r = await api("PUT", "/api/projects/" + p.id, { changes, was });
    p.updated = r.updated; p.rev = r.rev;
    for (const k of Object.keys(changes)) p._base[k] = JSON.stringify(r[k] ?? null);
    return p;
  } catch (e) {
    if (e.status === 409) { await loadProjects(); if (location.hash.startsWith("#/project/")) route(); }
    throw e;
  }
}
async function loadPapers() { S.papers = await api("GET", "/api/papers"); }
async function loadBlogs() { S.blogs = await api("GET", "/api/blogs"); }
async function loadChats() { S.chats = await api("GET", "/api/chats"); }
async function loadNotes() { S.notes = await api("GET", "/api/notes"); return S.notes; }

const prog = p => { const ps = p.parts || []; return ps.length ? Math.round(ps.reduce((a, x) => a + (+x.progress || 0), 0) / ps.length) : 0; };
const getP = id => S.projects.find(p => p.id === id);
const saveTimers = {}, pendingSaves = {}, saveWaiters = {};
// run debounced saves now (before re-reading projects, and when the page is left)
async function flushSaves() { for (const [id, fn] of Object.entries(pendingSaves)) { clearTimeout(saveTimers[id]); await fn(); } }
function saveP(p, delay = 350) {
  clearTimeout(saveTimers[p.id]);
  return new Promise(res => {
    const waiting = (saveWaiters[p.id] = [...(saveWaiters[p.id] || []), res]);
    const run = async () => { delete pendingSaves[p.id]; const ws = saveWaiters[p.id] || waiting; delete saveWaiters[p.id];
      try { await putP(p); renderSideProjects(); } catch (e) { console.error(e); toast(e.message, true); } finally { ws.forEach(f => f()); } };
    pendingSaves[p.id] = run; saveTimers[p.id] = setTimeout(run, delay);
  });
}
function linkedPapers(p) {
  if (!S.papers) return [];
  const secs = new Set(p.paperSections || []);
  return S.papers.papers.filter(x => x.path.some(s => secs.has(s)) || ((x.notes || {}).projects || []).includes(p.id));
}

// ---------------------------------------------------------------- shell
function renderSideProjects() {
  const route = location.hash;
  $("#sideProjects").innerHTML = `<div class="k">Projects</div>` + S.projects.filter(p => p.status !== "done").map(p =>
    `<a href="#/project/${p.id}" title="${esc(p.name)}" class="${route.includes(p.id) ? "on" : ""}"><span>${esc(p.icon || "📁")}</span><span>${esc(p.name)}</span><em>${prog(p)}%</em></a>`).join("");
}
function crumbs(...parts) {
  $("#crumbs").innerHTML = parts.map((p, i) => i === parts.length - 1 ? `<b>${p}</b>` : p).join(`<span>›</span>`);
}
function setNav(name) { $$("#sideNav a, .top-nav a").forEach(a => a.classList.toggle("on", a.dataset.nav === name)); renderSideProjects(); }
const view = () => $("#view");

// ---------------------------------------------------------------- modal / confirm / prompt
function modal({ title, body, foot, wide, onMount }) {
  const m = $("#modal");
  m.onclick = null; m._onClose = null;
  if (m.hidden) m._returnFocus = document.activeElement;
  m._dirty = false;
  m.innerHTML = `<div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><div class="modal-h"><h3 id="modalTitle">${title}</h3><button class="icon-btn" data-act="modal-close" aria-label="Close" title="Close (Esc)">✕</button></div><div class="modal-b">${body}</div>${foot ? `<div class="modal-f">${foot}</div>` : ""}</div>`;
  m.hidden = false;
  const first = $("input,textarea,select", m); if (first) setTimeout(() => first.focus(), 30);
  onMount && onMount(m);
  return m;
}
function closeModal() {
  const m = $("#modal"); m.hidden = true; m.innerHTML = ""; m._dirty = false;
  if (m._onClose) { m._onClose(); m._onClose = null; }
  const r = m._returnFocus; m._returnFocus = null; if (r && r.isConnected && $("#modal").hidden) try { r.focus(); } catch { /* gone */ }
}
function confirmBox(msg, okLabel = "Delete", danger = true) {
  return new Promise(res => {
    const m = modal({ title: "Please confirm", body: `<p>${msg}</p>`, foot: `<button class="btn" data-x="no">Cancel</button><button class="btn ${danger ? "danger" : "primary"}" data-x="yes">${okLabel}</button>` });
    m.onclick = e => { const b = e.target.closest("[data-x]"); if (!b) return; m.onclick = null; m._onClose = null; closeModal(); res(b.dataset.x === "yes"); };
    m._onClose = () => res(false);
    // Enter answers the dialog: the safe choice for destructive actions, the action itself otherwise
    setTimeout(() => { const b = $(`[data-x="${danger ? "no" : "yes"}"]`, m); if (b) b.focus(); }, 0);
  });
}
function formModal({ title, fields, okLabel = "Save", wide, onMountAll }) {
  return new Promise(res => {
    const body = fields.map(f => {
      const v = f.value == null ? "" : f.value;
      if (f.type === "textarea") return `<label class="f">${f.label}${f.hint ? `<small>${f.hint}</small>` : ""}<textarea name="${f.name}" rows="${f.rows || 5}" class="${f.mono ? "mono" : ""}" ${f.attrs || ""} placeholder="${esc(f.placeholder || "")}">${esc(v)}</textarea></label>`;
      if (f.type === "select") return `<label class="f">${f.label}<select name="${f.name}">${f.options.map(o => `<option value="${esc(o.value)}"${String(o.value) === String(v) ? " selected" : ""}>${o.label}</option>`).join("")}</select></label>`;
      if (f.type === "checkbox") return `<label class="row"><input type="checkbox" name="${f.name}"${v ? " checked" : ""}> ${f.label}</label>`;
      if (f.type === "html") return f.html;
      return `<label class="f">${f.label}${f.hint ? `<small>${f.hint}</small>` : ""}<input type="${f.type || "text"}" name="${f.name}" value="${esc(v)}" placeholder="${esc(f.placeholder || "")}"${f.list ? ` list="${f.list}"` : ""}></label>`;
    }).join("");
    const m = modal({ title, body: `<form id="mform" class="stack">${body}<button type="submit" hidden></button></form>`, wide,
      foot: `<button class="btn" data-x="cancel">Cancel</button><button class="btn primary" data-x="ok">${okLabel}</button>` });
    const collect = () => { if (m._beforeCollect) m._beforeCollect(); const o = {}; for (const el of $$("[name]", $("#mform", m))) o[el.name] = el.type === "checkbox" ? el.checked : el.value; return o; };
    const finish = v => { m._onClose = null; closeModal(); res(v); };
    // required fields keep the dialog open (and what was typed) instead of closing with nothing saved
    const valid = () => {
      const bad = fields.filter(f => f.required).map(f => $(`[name="${f.name}"]`, m)).filter(el => el && !el.value.trim());
      for (const el of $$("[name]", m)) el.classList.toggle("invalid", bad.includes(el));
      if (bad.length) { bad[0].focus(); toast(`Fill in: ${bad.map(el => (fields.find(f => f.name === el.name) || {}).label || el.name).join(", ")}`, true); }
      return !bad.length;
    };
    const submit = () => { if (valid()) finish(collect()); };
    $("#mform", m).onsubmit = e => { e.preventDefault(); submit(); };
    m.onclick = e => { const b = e.target.closest("[data-x]"); if (!b) return; b.dataset.x === "ok" ? submit() : finish(null); };
    m._onClose = () => res(null);
    $("#mform", m).addEventListener("input", () => { m._dirty = true; });
    fields.forEach(f => f.onMount && f.onMount(m));
    onMountAll && onMountAll(m);
  });
}

// ---------------------------------------------------------------- presenter
// Present = full screen right away (the click that opened it allows that). F toggles full screen, Esc leaves it and
// a second Esc closes; the deck's own F key / button are routed here so the whole presenter goes full screen.
const ICON_FS = `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/></svg>`;
const ICON_FS_EXIT = `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5"/></svg>`;
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
function enterFullscreen(el = $("#presenter")) {
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  try { const r = req.call(el, { navigationUI: "hide" }); if (r && r.catch) r.catch(() => {}); } catch { /* not allowed now: the button still works */ }
}
// open the presenter (and go full screen) inside the click, before any await: browsers only allow full screen
// while the click is fresh, and generating a deck can take a moment
function presentOpen() { const pr = $("#presenter"); $("#presenterFrame").src = "about:blank"; pr.hidden = false; enterFullscreen(pr); }
function exitFullscreen() { const ex = document.exitFullscreen || document.webkitExitFullscreen; if (fsElement() && ex) { const r = ex.call(document); if (r && r.catch) r.catch(() => {}); } }
function toggleFullscreen() { fsElement() ? exitFullscreen() : enterFullscreen(); }
function presenterChrome() {
  const pr = $("#presenter"); pr.classList.add("chrome");
  clearTimeout(presenterChrome.t); presenterChrome.t = setTimeout(() => pr.classList.remove("chrome"), 2200);
}
function present(url, { fullscreen = true } = {}) {
  const pr = $("#presenter"), fr = $("#presenterFrame");
  fr.src = url; $("#presenterOpen").href = url;
  pr.hidden = false;
  if (fullscreen) enterFullscreen();
  presenterChrome();
  fr.onload = () => {
    let w; try { w = fr.contentWindow; w.document; } catch { return; }   // same origin only
    w.addEventListener("keydown", e => {
      const k = e.key;
      if ((k === "f" || k === "F") && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); toggleFullscreen(); }
      else if (k === "Escape" && !fsElement() && !w.document.body.classList.contains("overview")) { e.preventDefault(); closePresenter(); }
    }, true);
    w.addEventListener("click", e => { if (e.target.closest && e.target.closest("#fullscreenToggle")) { e.preventDefault(); e.stopImmediatePropagation(); toggleFullscreen(); } }, true);
    w.addEventListener("mousemove", presenterChrome);
    setTimeout(() => fr.focus(), 50);
  };
}
function closePresenter() { const pr = $("#presenter"); exitFullscreen(); pr.hidden = true; $("#presenterFrame").src = "about:blank"; }
const syncFsButton = () => {
  const fs = fsElement();
  const b = $('[data-act="present-full"]'); if (b) b.textContent = fs ? "⤡ Exit full screen" : "⤢ Full screen";
  const a = $('[data-act="app-full"]'); if (a) { a.innerHTML = fs === document.documentElement ? ICON_FS_EXIT : ICON_FS; a.title = fs === document.documentElement ? "Exit full screen" : "Full screen"; }
  $$(".ed-full").forEach(x => { const on = fs === x.closest(".editor"); x.innerHTML = on ? ICON_FS_EXIT : ICON_FS; x.title = on ? "Exit full screen" : "Full screen"; });
};
document.addEventListener("fullscreenchange", syncFsButton);
document.addEventListener("webkitfullscreenchange", syncFsButton);
$("#presenter").addEventListener("mousemove", presenterChrome);
syncFsButton();

// ---------------------------------------------------------------- job log (streamed)
function streamJob(jobId, { onEvent, onDone } = {}) {
  const es = new EventSource(`/api/jobs/${jobId}/stream`);
  es.onmessage = e => { const ev = JSON.parse(e.data); onEvent && onEvent(ev); if (ev.t === "done") { es.close(); onDone && onDone(ev); } };
  es.onerror = () => { es.close(); onDone && onDone({ t: "done", ok: false, lost: true }); };
  return es;
}
function jobModal(jobId, title, after) {
  const m = modal({ title: esc(title || "Agent job"), wide: true,
    body: `<div class="row between"><span class="chip" id="jstat">running…</span><span class="muted small" id="jcost"></span></div><div class="log" id="jlog"></div><div class="prose" id="jout"></div>`,
    foot: `<button class="btn danger" id="jcancel">Stop</button><button class="btn" data-act="modal-close">Close (keeps running)</button>` });
  const log = $("#jlog", m), out = $("#jout", m);
  let text = "";
  $("#jcancel", m).onclick = guard(async () => { await api("POST", `/api/jobs/${jobId}/cancel`); });
  const es = streamJob(jobId, {
    onEvent: ev => {
      if (!document.body.contains(log)) return;
      if (ev.t === "text") { text += ev.text; out.innerHTML = md(text); }
      else if (ev.t === "tool") log.insertAdjacentHTML("beforeend", `<div class="tool">▸ ${esc(ev.name)} ${esc(ev.detail || "")}</div>`);
      else if (ev.t === "error") log.insertAdjacentHTML("beforeend", `<div class="err">⚠ ${esc(ev.text)}</div>`);
      else if (ev.t === "status") log.insertAdjacentHTML("beforeend", `<div class="stat">· ${esc(ev.text)}</div>`);
      log.scrollTop = log.scrollHeight;
    },
    onDone: ev => {
      const st = $("#jstat", m); if (!st) return;
      st.textContent = ev.ok ? "done" : "failed"; st.className = "chip " + (ev.ok ? "ok" : "bad");
      if (ev.cost) $("#jcost", m).textContent = `$${ev.cost.toFixed(3)}`;
      const c = $("#jcancel", m); if (c) c.remove();
      typeset(out);
      after && after(ev);
    },
  });
  m._onClose = () => es.close();
}

// ---------------------------------------------------------------- HOME
function greet() { const h = new Date().getHours(); return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; }
async function viewHome() {
  setNav("home"); crumbs("Home");
  await Promise.all([loadProjects(), S.papers ? null : loadPapers().catch(() => null), loadBlogs(), api("GET", "/api/jobs").then(j => S.jobs = j)]);
  const act = S.projects.filter(p => p.status === "active");
  const openQ = S.projects.flatMap(p => (p.qa || []).filter(q => q.status !== "resolved").map(q => ({ ...q, p })));
  const pp = S.papers ? S.papers.papers : [];
  const queue = []; const seen = new Set();
  for (const p of act) for (const x of linkedPapers(p)) if (!x.read && !seen.has(x.id)) { seen.add(x.id); queue.push({ ...x, prj: p }); }
  const updates = S.projects.flatMap(p => (p.parts || []).flatMap(x => (x.updates || []).map(u => ({ ...u, part: x.name, p })))).sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 8);
  const avg = act.length ? Math.round(act.reduce((a, p) => a + prog(p), 0) / act.length) : 0;

  view().innerHTML = `
  <section class="hello">
    <p class="eyebrow">${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
    <h1>${greet()}, <span class="grad">${esc(S.state.owner || "there")}</span>.</h1>
    <div class="hstats"><span title="Average progress of active projects">${ico("gauge", 18)}<b>${avg}%</b></span><span title="Open issues">${ico("flag", 18)}<b>${openQ.length}</b></span><span title="Unread papers linked to your projects">${ico("papers", 18)}<b>${queue.length}</b></span></div>
    <div class="row">
      <button class="btn primary" data-act="new-project">＋ Project</button>
      <button class="btn" data-act="add-paper">＋ Paper</button>
      <button class="btn" data-act="new-blog">＋ Post</button>
    </div>
  </section>
  <div class="pcards">${act.map(projectCard).join("") || `<div class="empty"><button class="btn primary" data-act="new-project">＋ New project</button></div>`}</div>
  <div class="g2" style="margin-top:22px;align-items:start">
    <div class="card"><p class="eyebrow">Progress</p><div class="tl" style="margin-top:16px">${updates.map(u => `
      <div class="tl-item"><span class="tl-dot"></span><div><div class="meta">${fmt(u.date)} · <a href="#/project/${u.p.id}">${esc(u.p.icon || "")} ${esc(u.p.name)}</a> · ${esc(u.part)}</div><div class="txt prose">${MD.inline(u.text)}</div></div></div>`).join("") || `<p class="muted small">—</p>`}</div></div>
    <div class="stack">
      <div class="card"><p class="eyebrow">Open issues</p><div class="stack" style="margin-top:14px;gap:10px">${openQ.slice(0, 6).map(q => `
        <a href="#/project/${q.p.id}/qa" style="color:inherit"><div class="small muted">${esc(q.p.icon || "")} ${esc(q.p.name)}</div><div style="font-weight:650">${esc(q.question)}</div></a>`).join("") || `<p class="muted small">Nothing open. 🎉</p>`}</div></div>
      <div class="card"><div class="row between"><p class="eyebrow">To read</p><a class="small" href="#/papers">All →</a></div><div class="stack" style="margin-top:14px;gap:9px">${queue.slice(0, 6).map(x => `
        <div class="row" style="flex-wrap:nowrap;align-items:start"><input type="checkbox" data-act="paper-read" data-id="${x.id}" style="margin-top:3px"><div class="grow"><a data-act="paper-open" data-id="${x.id}" style="font-weight:600;color:var(--ink);cursor:pointer">${esc(x.title)}</a><div class="tiny muted">${esc(x.venue)} · ${esc(x.prj.name)}</div></div></div>`).join("") || `<p class="muted small">—</p>`}</div></div>
    </div>
  </div>
  <div class="card smap"><div class="row between"><p class="eyebrow">Studio map</p><button class="smap-all" data-act="smap-all" hidden></button></div><div class="smap-g" id="smap"><span class="small muted">Loading…</span></div></div>
  ${S.jobs.length ? `<div class="row between sublabel"><p class="eyebrow">Agent jobs</p><a class="small" href="#/agents/jobs">All →</a></div>
  <div class="stack" style="gap:8px">${S.jobs.slice(0, 4).map(jobRow).join("")}</div>` : ""}`;
  fillStudioMap().catch(e => { const m = $("#smap"); if (m) m.innerHTML = `<span class="small muted">Could not load the map: ${esc(e.message)}</span>`; });
}
// ---------------------------------------------------------------- studio map (home)
// Everything in the studio as one foldable tree: projects with their parts, materials and slides; notes by
// collection; blog posts; slide decks; the paper reading list by section. Folds are remembered.
const SMAP_KEY = "jy.smapOpen";
const smapOpen = () => { try { return new Set(JSON.parse(localStorage.getItem(SMAP_KEY)) || []); } catch { return new Set(); } };
async function fillStudioMap() {
  const [notes, decks] = await Promise.all([S.notes ? S.notes : loadNotes().catch(() => null), api("GET", "/api/decks").catch(() => []),
    ...S.projects.map(p => S.mats && S.mats[p.id] ? null : loadMats(p.id))]);
  const box = $("#smap"); if (!box) return;
  const open = smapOpen();
  const leaf = (href, label, meta = "", ext = false) => `<a class="sm-leaf" href="${href}"${ext ? ` target="_blank"` : ""} title="${esc(label)}"><span class="sm-t">${esc(label)}</span>${meta ? `<span class="sm-m">${meta}</span>` : ""}</a>`;
  const branch = (id, label, n, inner, href) => !inner ? "" : `<details class="sm-b" data-k="${esc(id)}"${open.has(id) ? " open" : ""}><summary>${ico("caret", 11)}<span class="sm-t">${href ? `<a href="${href}">${esc(label)}</a>` : esc(label)}</span>${n !== "" ? `<span class="sm-m">${n}</span>` : ""}</summary><div class="sm-in">${inner}</div></details>`;
  const group = (icon, title, href, n, inner) => `<div class="sm-g"><a class="sm-h" href="${href}">${ico(icon, 15)}<span>${title}</span><span class="sm-m">${n}</span></a><div class="sm-in sm-root">${inner || `<span class="tiny muted">Nothing yet</span>`}</div></div>`;
  const STATUS = { active: "", paused: "paused", done: "done", archived: "archived" };
  // projects
  const prjs = [...S.projects].sort((a, b) => (a.status === "active" ? 0 : 1) - (b.status === "active" ? 0 : 1));
  const projHtml = prjs.map(p => {
    const parts = (p.parts || []).map(x => leaf(`#/project/${p.id}`, x.name, `${+x.progress || 0}%`)).join("");
    const mats = matShown(p.id).map(m => leaf(`#/material/${p.id}/${m.id}`, m.name, matVariants(p.id, m).length > 1 ? matVariants(p.id, m).map(v => LANG_SHORT[v.lang] || v.lang).join(" · ") : "")).join("");
    const pd = decks.filter(d => d.project === p.id || (d.name || "").endsWith(p.id)).map(d => leaf(d.url, d.title || d.name, d.kind || "", true)).join("");
    const inner = branch(`${p.id}:parts`, "Parts", (p.parts || []).length, parts, `#/project/${p.id}`) + branch(`${p.id}:mats`, "Materials", (S.mats[p.id] || []).length, mats, `#/project/${p.id}/materials`) + branch(`${p.id}:slides`, "Slides", pd ? decks.filter(d => d.project === p.id || (d.name || "").endsWith(p.id)).length : 0, pd, `#/project/${p.id}/slides`);
    const st = STATUS[p.status] ?? (p.status || "");
    return branch(p.id, `${p.icon ? p.icon + " " : ""}${p.name}`, st, inner || `<span class="tiny muted sm-empty">Empty</span>`, `#/project/${p.id}`);
  }).join("");
  // notes, by collection
  const nn = notes ? notes.notes : [], cols = notes ? notes.collections : [];
  const noteLeaf = n => leaf(`#/read/note/${n.id}`, n.title || "Untitled");
  const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
  const notesHtml = cols.map(c => { const xs = nn.filter(n => n.collection === c.id).sort(byOrder); return branch(`nc:${c.id}`, c.name, xs.length, xs.map(noteLeaf).join("") || `<span class="tiny muted sm-empty">Empty</span>`, `#/notes/${c.id}`); }).join("")
    + (() => { const xs = nn.filter(n => !n.collection || !cols.some(c => c.id === n.collection)); return xs.length ? branch("nc:none", "Unfiled", xs.length, xs.map(noteLeaf).join(""), "#/notes/all") : ""; })();
  // blogs: posts in several languages are one entry
  const groups = new Map(); for (const b of S.blogs || []) { const g = b.group || b.id; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(b); }
  const blogHtml = [...groups.values()].map(v => { const b = v.find(x => x.lang === "en") || v[0]; return leaf(`#/read/blog/${b.id}`, b.title, v.map(x => (x.lang || "").toUpperCase()).filter(Boolean).join(" · ")); }).join("");
  // slides not tied to a project
  const freeDecks = decks.filter(d => !d.project && !S.projects.some(p => (d.name || "").endsWith(p.id)));
  const deckHtml = freeDecks.map(d => leaf(d.url, d.title || d.name, d.kind || "", true)).join("");
  // papers: the reading list's sections as a tree
  const secs = (S.papers && S.papers.sections) || [];
  const secTree = (path, lvl) => secs.filter(x => x.level === lvl && x.path.length === path.length + 1 && path.every((q, i) => x.path[i] === q)).map(x => {
    const kids = secTree(x.path, lvl + 1); const meta = `${x.read || 0}/${x.count}`;
    return kids ? branch(`ps:${x.id}`, x.title, meta, kids, `#/papers/${x.id}`) : leaf(`#/papers/${x.id}`, x.title, meta);
  }).join("");
  const root = secs.find(x => x.level === 1);
  const paperHtml = root ? secTree(root.path, 2) : secTree([], 1);
  box.innerHTML = group("projects", "Projects", "#/projects", S.projects.length, projHtml)
    + group("doc", "Notes", "#/notes/all", nn.length, notesHtml)
    + group("blogs", "Blogs", "#/blogs", groups.size, blogHtml)
    + group("slides", "Slides", "#/slides", decks.length, deckHtml ? branch("decks:free", "Not in a project", freeDecks.length, deckHtml) : `<span class="tiny muted">All slides belong to a project</span>`)
    + group("papers", "Papers", "#/papers", (S.papers && S.papers.papers.length) || 0, paperHtml);
  // folding is remembered; clicking a link in a branch title follows it instead of folding
  box.addEventListener("toggle", e => { const d = e.target; if (!d.matches || !d.matches("details.sm-b")) return; const o = smapOpen(); d.open ? o.add(d.dataset.k) : o.delete(d.dataset.k); localStorage.setItem(SMAP_KEY, JSON.stringify([...o])); smapAllLabel(); }, true);
  smapAllLabel();
}
function smapAllLabel() { const b = $(".smap-all"); if (!b) return; const ds = $$("#smap details.sm-b"); b.hidden = !ds.length; const any = ds.some(d => d.open); b.textContent = any ? "Fold all" : "Unfold all"; b.dataset.fold = any ? "1" : ""; }
function projectCard(p) {
  const v = prog(p); const open = (p.qa || []).filter(q => q.status !== "resolved").length;
  return `<a class="card pcard" href="#/project/${p.id}">
    <div class="head"><div class="ico">${esc(p.icon || "📁")}</div><div class="grow"><h3>${esc(p.name)}</h3><div class="small muted" title="Last updated">${ago(p.updated)}</div></div><div class="ring" style="--v:${v}" data-v="${v}"></div></div>
    <p>${esc(p.description || "")}</p>
    <div class="parts-mini">${(p.parts || []).slice(0, 5).map(x => `<div class="pm"><span>${esc(x.name)}</span><div class="prog ${x.status === "blocked" ? "blocked" : ""}"><i style="--v:${+x.progress || 0}%"></i></div><em>${+x.progress || 0}%</em></div>`).join("")}${(p.parts || []).length > 5 ? `<div class="tiny muted">+${p.parts.length - 5}</div>` : ""}</div>
    ${open ? `<div class="foot"><span class="chip bad" title="Open issues">${ico("flag", 13)} ${open}</span></div>` : ""}
  </a>`;
}
function jobRow(j) {
  return `<div class="card tight job" data-act="job-open" data-id="${j.id}" style="cursor:pointer"><span class="st ${j.status}" title="${j.status}"></span><div class="grow" style="min-width:0"><div style="font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(j.title || "")}</div><div class="tiny muted">${esc(j.agentName || j.agent)} · ${esc(j.kind)} · ${ago(j.started)}${j.cost ? ` · $${j.cost.toFixed(3)}` : ""}</div></div></div>`;
}

// ---------------------------------------------------------------- PROJECTS
async function viewProjects() {
  setNav("projects"); crumbs("Projects");
  await loadProjects();
  const groups = ["active", "idea", "paused", "done"];
  view().innerHTML = `<div class="pagebar">
    <button class="btn primary" data-act="new-project">＋ New project</button></div>
    ${groups.map(g => { const l = S.projects.filter(p => p.status === g); const many = new Set(S.projects.map(x => x.status)).size > 1; return l.length ? `${many ? `<div class="sublabel"><p class="eyebrow">${PSTATUS[g]}</p></div>` : ""}<div class="pcards">${l.map(projectCard).join("")}</div>` : ""; }).join("") || `<div class="empty"><b>No projects yet</b><button class="btn primary" data-act="new-project">Create your first project</button></div>`}`;
}

async function viewProject(id, tab = "progress") {
  setNav("projects");
  await flushSaves(); await loadProjects();   // always re-read: another window or an agent may have changed it
  if (!S.papers) await loadPapers().catch(() => null);
  const p = getP(id);
  if (p) await loadMats(p.id);
  if (!p) { view().innerHTML = `<div class="empty"><b>Project not found</b><a href="#/projects">Back to projects</a></div>`; return; }
  crumbs(`<a href="#/projects">Projects</a>`, esc(p.name));
  const open = (p.qa || []).filter(q => q.status !== "resolved").length;
  const papers = linkedPapers(p);
  const tabs = [["progress", "Progress", (p.parts || []).length], ["materials", "Materials", (S.mats[p.id] || []).length || ""], ["proposal", "Proposal", p.proposal && p.proposal.enabled && (p.proposal.content || "").trim() && (p.proposal.content || "").trim() !== (S.state.proposalTemplate || "").trim() ? "✓" : ""], ["slides", "Slides", ""], ["qa", "Troubleshooting", open || ""], ["settings", "Settings", ""]];
  const v = prog(p);
  view().innerHTML = `<div class="phead">
      <div class="ico" data-act="p-icon" title="Change icon">${esc(p.icon || "📁")}</div>
      <div class="grow"><h1 class="editable" contenteditable="true" data-ch="p-name" spellcheck="false">${esc(p.name)}</h1><p class="desc editable" contenteditable="true" data-ch="p-desc">${esc(p.description || "Add a one-line description…")}</p></div>
      <div class="ring lg" style="--v:${v}" data-v="${v}"></div>
    </div>
    <div class="row" style="margin:12px 0 6px">
      <select data-ch="p-status" class="pill-select" title="Status">${Object.entries(PSTATUS).map(([k, l]) => `<option value="${k}"${p.status === k ? " selected" : ""}>${l}</option>`).join("")}</select>
      <select data-ch="p-priority" class="pill-select" title="Priority">${[["high", "▲ High"], ["medium", "■ Medium"], ["low", "▼ Low"]].map(([k, l]) => `<option value="${k}"${p.priority === k ? " selected" : ""}>${l}</option>`).join("")}</select>
      ${(p.tags || []).map(t => `<span class="chip">${esc(t)}<button data-act="p-tag-del" data-t="${esc(t)}">✕</button></span>`).join("")}<button class="btn sm ghost" data-act="p-tag-add" title="Add tag">＋</button>
      <span class="grow"></span>
      <button class="icon-btn" data-act="p-ask" title="Ask about this project">${ico("chat")}</button>
      <button class="btn sm primary" data-act="p-present">▶ Present</button>
    </div>
    <nav class="tabs">${tabs.map(([k, l, n]) => `<a href="#/project/${p.id}/${k}" class="${tab === k ? "on" : ""}">${l}${n !== "" && n !== 0 ? `<span class="n">${n}</span>` : ""}</a>`).join("")}</nav>
    <div id="ptab"></div>`;
  view().dataset.pid = p.id;
  ({ progress: tabProgress, qa: tabQA, materials: tabMaterials, proposal: tabProposal, slides: tabSlides, settings: tabSettings }[tab] || tabProgress)(p);
}
const ptab = () => $("#ptab");

// ---------------------------------------------------------------- materials (notes & web pages kept in the studio)
async function loadMats(pid) { S.mats = S.mats || {}; [S.mats[pid]] = await Promise.all([api("GET", `/api/projects/${pid}/materials`).catch(() => []), S.pubVis ? null : loadPubVis()]); return S.mats[pid]; }
const matsOf = (p, x) => (x.materials || []).map(id => ((S.mats || {})[p.id] || []).find(m => m.id === id)).filter(Boolean);
const matIcon = (m, n = 16) => ico(m.kind === "html" ? "globe" : "doc", n);
// language versions of a material share a `group` (as blog posts do): one card, with a language switch in the reader
const matGroupOf = m => m.group || m.id;
const matVariants = (pid, m) => { const vs = (S.mats[pid] || []).filter(x => matGroupOf(x) === matGroupOf(m)); return vs.length > 1 ? vs.sort((a, c) => (a.lang === "en" ? -1 : 0) - (c.lang === "en" ? -1 : 0) || (a.created || "").localeCompare(c.created || "")) : [m]; };
function matShown(pid) {   // one material per language group, in the reader's preferred language
  const seen = new Set(), out = [];
  for (const m of S.mats[pid] || []) { const g = matGroupOf(m); if (seen.has(g)) continue; seen.add(g); out.push(pickVariant(matVariants(pid, m))); }
  return out;
}
function tabMaterials(p) {
  const lib = matShown(p.id);
  const usedBy = m => (p.parts || []).filter(x => matVariants(p.id, m).some(v => (x.materials || []).includes(v.id)));
  const langs = m => { const vs = matVariants(p.id, m); return vs.length < 2 ? "" : vs.map(v => v.id === m.id ? `<span class="chip">${esc(LANG_SHORT[v.lang] || v.lang)}</span>` : `<a class="chip gray" href="#/material/${p.id}/${v.id}" data-act="set-lang" data-lang="${esc(v.lang)}">${esc(LANG_SHORT[v.lang] || v.lang)}</a>`).join(""); };
  ptab().innerHTML = `<div class="mat-grid">${lib.map(m => `<div class="card mat-card ${m.kind}" data-mid="${m.id}">
      ${m.kind === "html" ? `<a class="thumb" href="#/material/${p.id}/${m.id}"><iframe src="${m.url}" tabindex="-1" loading="lazy"></iframe></a>` : `<a class="mc-doc" href="#/material/${p.id}/${m.id}">${m.excerpt ? `<span class="mc-x">${esc(m.excerpt.split("\n").map(MD.plain).filter(Boolean).join("\n").slice(0, 260))}</span>` : matIcon(m, 30)}</a>`}
      <div class="mc-b"><a class="mc-t" href="#/material/${p.id}/${m.id}">${visBadge(visOf(m))}${esc(m.name)}</a>
        <div class="row mc-parts">${langs(m)}${usedBy(m).map(x => `<span class="chip gray">${esc(x.name)}</span>`).join("")}<span class="tiny muted">${ago(m.updated)}</span></div></div>
      <div class="mc-acts"><button class="icon-btn sm" data-act="mat-rename" title="Rename">${ico("edit")}</button><button class="icon-btn sm" data-act="mat-del" title="Delete">${ico("trash")}</button></div>
    </div>`).join("")}<button class="add-card" data-act="mat-add" title="New note, import or upload">＋</button></div>`;
  fitThumbs();
}
// new note · link from the library · import from this Mac · upload
function matAddModal(p, partId) {
  const x = partId && p.parts.find(y => y.id === partId);
  const linked = new Set(x ? x.materials || [] : []);
  const free = (S.mats[p.id] || []).filter(m => !linked.has(m.id));
  const m = modal({ title: x ? esc(x.name) : "Materials", body: `<div class="stack mat-add">
    <form class="ma" data-ma="new"><span class="ma-i">${ico("edit", 18)}</span><input name="name" placeholder="New note"><button class="btn primary sm">Create</button></form>
    ${x && free.length ? `<form class="ma" data-ma="lib"><span class="ma-i">${ico("link", 18)}</span><select name="mid">${free.map(f => `<option value="${f.id}">${esc(f.name)}${f.lang && matVariants(p.id, f).length > 1 ? ` · ${esc(LANG_NAMES[f.lang] || f.lang)}` : ""}</option>`).join("")}</select><button class="btn sm">Link</button></form>` : ""}
    <form class="ma" data-ma="path"><span class="ma-i">${ico("dl", 18)}</span><input name="path" class="mono" placeholder="~/…/notes.md · page.html · site folder" list="matPaths"><button class="btn sm">Import</button></form>
    <datalist id="matPaths">${(p.paths || []).map(d => `<option value="${esc(d)}/">`).join("")}</datalist>
    <label class="ma drop"><span class="ma-i">${ico("up", 18)}</span><span class="grow muted">Upload or drop .md / .html</span><input type="file" accept=".md,.markdown,.txt,.html,.htm" multiple hidden></label>
    <p class="tiny muted">Imports are copied into the studio.</p></div>` });
  const done = async (items, open) => {
    for (const it of items) if (it.convertError) toast(`${it.name}: kept as a web page (${it.convertError})`, true);
    await loadMats(p.id);
    if (x) { x.materials = [...new Set([...(x.materials || []), ...items.map(i => i.id)])]; await saveP(p, 0); }
    closeModal();
    if (open && items.length === 1) location.hash = `#/material/${p.id}/${items[0].id}/edit`; else route();
    if (items.length) toast(items.length === 1 ? items[0].name : `${items.length} materials added`);
  };
  const busy = async (f, fn) => { const b = $("button", f); if (b) b.disabled = true; try { await fn(); } catch (e) { toast(e.message, true); } finally { if (b) b.disabled = false; } };
  $$("form.ma", m).forEach(f => f.onsubmit = e => { e.preventDefault(); busy(f, async () => {
    const kind = f.dataset.ma, v = $("[name]", f).value.trim();
    if (kind === "new") return done([await api("POST", `/api/projects/${p.id}/materials`, { name: v || "Untitled note" })], true);
    if (kind === "lib") return done([(S.mats[p.id] || []).find(y => y.id === v)]);
    if (!v) return;
    toast(/\.html?$/i.test(v) || !/\.\w+$/.test(v) ? "Copying in and converting the page to a note…" : "Copying into the studio…"); done([await api("POST", `/api/projects/${p.id}/materials`, { path: v })]);
  }); });
  const up = async files => { const out = []; for (const f of files) out.push(await api("POST", `/api/projects/${p.id}/materials/upload?name=${encodeURIComponent(f.name)}`, f, true)); return out; };
  const drop = $(".ma.drop", m), inp = $("input[type=file]", drop);
  inp.onchange = () => busy(drop, async () => done(await up([...inp.files])));
  drop.ondragover = e => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove("over"); busy(drop, async () => done(await up([...e.dataTransfer.files]))); };
}
// Markdown of a note: relative images / files resolve inside the note's folder
const matUrl = (pid, mid, rel) => AU(`/mat/${pid}/${mid}/${rel.replace(/^\.\//, "").split("/").map(encodeURIComponent).join("/")}`);
function mdM(text, pid, mid) {
  const map = src => /^([a-z]+:|\/|#)/i.test(src) ? src : matUrl(pid, mid, decodeURIComponent(src));
  return md(text, { asset: map }).replace(/(src|poster)="(?!(?:[a-z]+:|\/|#))([^"]+)"/gi, (_, a, f) => `${a}="${map(f)}"`)
    // relative links to files (data, archives…) resolve inside the note's folder too; .md / .html links stay relative so the click handler can open them as materials
    .replace(/href="(?!(?:[a-z]+:|\/|#))([^"#]+?\.(?!(?:md|markdown|html?)(?:[#"]))[a-z0-9]+)(#[^"]*)?"/gi, (_, f, h) => `href="${map(f)}${h || ""}" target="_blank"`);
}
async function viewMaterial(pid, mid) {
  setNav("projects");
  if (!S.projects.length) await loadProjects();
  const p = getP(pid); if (!p) { view().innerHTML = `<div class="empty"><b>Project not found</b></div>`; return; }
  let m; try { m = await api("GET", `/api/projects/${pid}/materials/${mid}`); } catch { view().innerHTML = `<div class="empty"><b>Material not found</b><a href="#/project/${pid}/materials">Back</a></div>`; return; }
  await Promise.all([loadMats(pid), loadPubVis()]);
  S.mat = m;
  const html = m.kind === "html";
  crumbs(`<a href="#/projects">Projects</a>`, `<a href="#/project/${p.id}/materials">${esc(p.name)}</a>`, ...(html ? [esc(m.name)] : [`<a href="#/material/${pid}/${mid}">${esc(m.name)}</a>`, "Edit"]));
  const parts = (p.parts || []).filter(x => (x.materials || []).includes(m.id));
  view().innerHTML = `<div class="row between mat-head">
      <div class="row grow" style="min-width:0;flex-wrap:nowrap"><span class="mat-ico">${matIcon(m, 20)}</span><input type="text" class="mat-name" data-ch="mat-name" value="${esc(m.name)}" spellcheck="false">
        ${parts.map(x => `<a class="chip solid" href="#/project/${p.id}/progress">${esc(x.name)}</a>`).join("")}${langSwitch(m, v => `#/material/${pid}/${v.id}/edit`, matVariants(pid, m))}</div>
      <div class="row">${html ? `<button class="btn sm primary" data-act="mat-convert" title="Read the page into a studio note (charts and diagrams become figures)">Convert to note</button><a class="btn sm" href="${m.url}" target="_blank" title="Open in a tab">↗</a>`
        : `<a class="btn sm" href="#/material/${pid}/${mid}" title="Reader mode: contents on the left, bookmarks">📖 Read</a><button class="btn sm" data-act="mat-export" data-fmt="pdf" title="Download a PDF">${ico("dl", 14)} PDF</button><button class="btn sm" data-act="mat-export" data-fmt="tex" title="Download the LaTeX source">${ico("dl", 14)} LaTeX</button>`}
        ${visSelect(m)}<button class="btn sm" data-act="ed-agent">✦ Edit with agent</button><button class="icon-btn sm" data-act="mat-del" title="Delete">${ico("trash")}</button></div></div>
    ${editorHTML({ value: m.content, ch: "mat-content", assets: html ? "" : `material:${pid}~${mid}`, previewId: "matPrev",
      previewHTML: html ? `<iframe class="page-frame" src="${m.url}" title="${esc(m.name)}"></iframe>` : mdM(m.content, pid, mid), kind: html ? "page" : "note", html })}`;
  const ed = $(".editor", view()); ed._agent = { kind: html ? "page" : "note", ctx: { type: "material", id: pid, mid } };
  if (!html) typeset($("#matPrev"));
}
const matTimers = {}, pendingMats = {};
function saveMat(m, delay = 600) {
  clearTimeout(matTimers[m.id]);
  const pid = m.pid || location.hash.split("/")[2];   // read now, not when the timer fires (the page may have changed)
  return new Promise(res => {
    const run = async () => {
      delete pendingMats[m.id];
      try { const r = await api("PUT", `/api/projects/${pid}/materials/${m.id}`, { content: m.content, base: m.rev }); m.updated = r.updated; if (r.rev) m.rev = r.rev; res(r); }
      catch (e) { toast(e.message, true); res(null); }
    };
    pendingMats[m.id] = run; matTimers[m.id] = setTimeout(run, delay);
  });
}
function flushMats() { for (const [id, fn] of Object.entries(pendingMats)) { clearTimeout(matTimers[id]); fn(); } }
// leaving a page runs debounced saves right away; closing the tab with unsaved edits asks first
window.addEventListener("hashchange", () => { flushMats(); flushSaves(); flushNote().catch(() => {}); if (S.blogPending) flushBlog(S.blogPending).catch(e => toast(e.message, true)); const p = $("#rdPop"); if (p) p.hidden = true; if (S.rdSpy && !/^#\/(read\/|material\/[^/]+\/[^/]+\/?$)/.test(location.hash)) { view().removeEventListener("scroll", S.rdSpy); S.rdSpy = null; } }, true);
window.addEventListener("beforeunload", e => {
  const note = S.note && S.note._pending;
  if (!Object.keys(pendingMats).length && !Object.keys(pendingSaves).length && !note && !S.blogPending) return;
  flushMats(); flushSaves(); flushNote().catch(() => {}); if (S.blogPending) flushBlog(S.blogPending).catch(() => {});
  e.preventDefault(); e.returnValue = "";
});
// reload the page preview after a save, keeping its scroll position
function reloadPage() {
  const f = $("#matPrev .page-frame"); if (!f) return;
  let y = 0; try { y = f.contentWindow.scrollY; } catch { /* cross-origin */ }
  f.onload = () => { try { f.contentWindow.scrollTo(0, y); } catch { /* ignore */ } };
  f.src = f.src.replace(/([?&])_r=\d+/, "").replace(/(\?|$)/, m => (m ? "?_r=" + Date.now() + "&" : "?_r=" + Date.now()));
}
// links between imported notes keep working: a relative link to another imported file opens that material
document.addEventListener("click", e => {
  const a = e.target.closest("#matPrev a[href], #rdBody a[href]"); if (!a || !S.mat || (a.closest("#rdBody") && !(S.reader && S.reader.type === "material"))) return;
  const href = a.getAttribute("href"); if (/^([a-z]+:|\/|#)/i.test(href)) return;
  e.preventDefault();
  const pid = location.hash.split("/")[2], m = S.mat, clean = decodeURIComponent(href.split("#")[0]);
  if (m.source) {
    const parts = m.source.split("/").slice(0, -1);
    for (const seg of clean.split("/")) seg === ".." ? parts.pop() : seg && seg !== "." && parts.push(seg);
    const abs = parts.join("/");
    const hit = (S.mats[pid] || []).find(x => x.source === abs || (x.source && x.source.replace(/\/[^/]+$/, "") === abs.replace(/\/$/, "")));
    if (hit) { location.hash = `#/material/${pid}/${hit.id}`; return; }
  }
  window.open(matUrl(pid, m.id, clean), "_blank");
});

function tabProgress(p) {
  const parts = p.parts || [];
  ptab().innerHTML = `<div class="parts">${parts.map((x, i) => partCard(p, x, i)).join("")}<button class="add-card" data-act="part-add" title="Add a part">＋ Part</button></div>`;
}
// ---------------------------------------------------------------- task people + dates
// A task may carry who: ["Name", …] and start / end ("YYYY-MM-DD"). Names are free text; the ones already used in
// any project are offered again. Each name gets a stable colour.
const hueOf = n => [...n.toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 17);
const nameInitials = n => n.trim().split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
const avatar = n => `<i class="av" style="--h:${hueOf(n)}" title="${esc(n)}">${esc(nameInitials(n))}</i>`;
const shortDate = d => new Date(d + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
function knownPeople() {
  const seen = new Map();
  for (const p of S.projects || []) for (const x of p.parts || []) for (const t of x.tasks || []) for (const n of t.who || []) seen.set(n.toLowerCase(), n);
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
function taskWhen(t) {
  if (!t.start && !t.end) return "";
  const now = today();
  const state = t.done ? "" : t.end && t.end < now ? "late" : t.start && t.start > now ? "" : "now";
  const label = t.start && t.end ? (t.start === t.end ? shortDate(t.start) : `${shortDate(t.start)} – ${shortDate(t.end)}`) : t.end ? `→ ${shortDate(t.end)}` : `${shortDate(t.start)} →`;
  const tip = [t.start && "Start " + fmt(t.start), t.end && "End " + fmt(t.end), state === "late" && "overdue"].filter(Boolean).join(" · ");
  return `<span class="tdate ${state}" title="${tip}">${label}</span>`;
}
function taskMeta(t) {
  const who = t.who || [], when = taskWhen(t);
  const empty = !who.length && !when;
  return `<button class="tmeta${empty ? " empty" : ""}" data-act="task-meta" title="${empty ? "Assign people and dates" : "Edit people and dates"}">${who.length ? `<span class="avs">${who.map(avatar).join("")}</span>` : ""}${when}${empty ? `${ico("person", 13)}${ico("cal", 13)}` : ""}</button>`;
}
async function taskMetaModal(p, x, t) {
  const people = knownPeople();
  let who = [...(t.who || [])];
  const chips = () => who.map((n, i) => `<span class="who-chip">${avatar(n)}${esc(n)}<button type="button" data-rm="${i}" aria-label="Remove ${esc(n)}">✕</button></span>`).join("");
  const sugg = () => people.filter(n => !who.some(w => w.toLowerCase() === n.toLowerCase())).map(n => `<button type="button" class="who-sug" data-add="${esc(n)}">${avatar(n)}${esc(n)}</button>`).join("");
  const v = await formModal({ title: "Task", okLabel: "Save", fields: [
    { name: "text", label: "Task", required: true, value: t.text },
    { type: "html", html: `<div class="f"><span class="flabel">Assigned to</span><div class="who-box"><span class="who-chips">${chips()}</span><input class="who-in" list="whoList" placeholder="${who.length ? "Add another…" : "Name, then Enter"}"><datalist id="whoList">${people.map(n => `<option value="${esc(n)}">`).join("")}</datalist></div><div class="who-sugs">${sugg()}</div><input type="hidden" name="who" value="${esc(JSON.stringify(who))}"></div>` },
    { type: "html", html: `<div class="g2"><label class="f">Start<input type="date" name="start" value="${esc(t.start || "")}"></label><label class="f">End<input type="date" name="end" value="${esc(t.end || "")}"></label></div>` },
  ], onMountAll: m => {
    const box = $(".who-box", m), inp = $(".who-in", m), hid = $("[name=who]", m);
    const draw = () => { $(".who-chips", m).innerHTML = chips(); $(".who-sugs", m).innerHTML = sugg(); hid.value = JSON.stringify(who); inp.placeholder = who.length ? "Add another…" : "Name, then Enter"; m._dirty = true; };
    const add = n => { n = n.replace(/\s+/g, " ").trim(); if (n && !who.some(w => w.toLowerCase() === n.toLowerCase())) { who.push(people.find(k => k.toLowerCase() === n.toLowerCase()) || n); draw(); } inp.value = ""; };
    inp.addEventListener("keydown", e => {
      if ((e.key === "Enter" || e.key === ",") && inp.value.trim()) { e.preventDefault(); e.stopPropagation(); add(inp.value); }
      else if (e.key === "Backspace" && !inp.value && who.length) { who.pop(); draw(); }
    });
    inp.addEventListener("change", () => { if (people.some(n => n === inp.value)) add(inp.value); });   // picked from the list
    box.addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (b) { who.splice(+b.dataset.rm, 1); draw(); } else inp.focus(); });
    $(".who-sugs", m).addEventListener("click", e => { const b = e.target.closest("[data-add]"); if (b) add(b.dataset.add); });
    m._beforeCollect = () => { if (inp.value.trim()) add(inp.value); };   // a name typed but not yet entered still counts
  } });
  if (!v) return;
  let { start, end } = v; if (start && end && end < start) [start, end] = [end, start];
  t.text = v.text.replace(/\s+/g, " ").trim() || t.text;
  t.who = JSON.parse(v.who || "[]"); if (!t.who.length) delete t.who;
  if (start) t.start = start; else delete t.start;
  if (end) t.end = end; else delete t.end;
  await saveP(p, 0); refreshPart(p, x);
}
function partCard(p, x, i) {
  const ups = (x.updates || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const tasks = x.tasks || [];
  const v = +x.progress || 0;
  return `<div class="card part ${x.status}" data-part="${x.id}">
    <div class="part-h"><span class="num-pill">${String(i + 1).padStart(2, "0")}</span>
      <div><h3>${esc(x.name)}</h3>${x.description ? `<div class="desc">${esc(x.description)}</div>` : ""}</div>
      <div class="part-acts"><button class="icon-btn sm" data-act="part-up" title="Move up">${ico("up")}</button><button class="icon-btn sm" data-act="part-down" title="Move down">${ico("down")}</button><button class="icon-btn sm" data-act="part-edit" title="Rename">${ico("edit")}</button><button class="icon-btn sm" data-act="part-del" title="Delete">${ico("trash")}</button></div>
    </div>
    <div class="part-ctl">
      <button class="status-pill ${x.status}" data-act="part-status-next" title="Status: click to change">${STATUS[x.status] || x.status}</button>
      <input type="range" class="prog-range" min="0" max="100" step="5" value="${v}" style="--v:${v}%" data-ch="part-progress" aria-label="Progress">
      <b class="pv">${v}%</b>
    </div>
    <div class="mats">${matsOf(p, x).map(m => `<span class="mat ${m.kind}"><a href="#/material/${p.id}/${m.id}" title="${esc(m.name)}">${ico(m.kind === "html" ? "globe" : "doc", 14)}<span>${esc(m.name)}</span></a><button data-act="mat-unlink" data-mid="${m.id}" title="Unlink from this part">✕</button></span>`).join("")}<button class="mat add" data-act="mat-add" title="Link a note or web page">${ico("doc", 14)}＋</button></div>
    <div class="part-body">
      <div>${tasks.length ? `<div class="ph" title="Tasks done">${ico("check", 14)}<span>${tasks.filter(t => t.done).length}/${tasks.length}</span></div>` : ""}
        <div class="tasks-l">${tasks.map(t => `<div class="task ${t.done ? "done" : ""}" data-task="${t.id}"><input type="checkbox"${t.done ? " checked" : ""} data-ch="task-toggle"><span class="editable" contenteditable="true" spellcheck="false" data-ch="task-text" data-raw="${esc(t.text)}" title="Click to edit">${MD.inline(t.text)}</span>${taskMeta(t)}<button class="x" data-act="task-del" title="Remove">✕</button></div>`).join("")}</div>
        <form class="inline-add" data-form="task-add"><input type="text" placeholder="＋ Task"><button class="enter" title="Add (Enter)">↵</button></form>
      </div>
      <div>
        <form class="inline-add" data-form="upd-add"><input type="date" class="date-chip" value="${today()}" title="Date"><input type="text" placeholder="＋ Update"><button class="enter" title="Log (Enter)">↵</button></form>
        <div style="margin-top:8px">${ups.slice(0, 4).map(updRow).join("")}${ups.length > 4 ? `<details class="collapse"><summary>${ups.length - 4} older</summary>${ups.slice(4).map(updRow).join("")}</details>` : ""}</div>
      </div>
    </div>
  </div>`;
}
const updRow = u => `<div class="upd" data-upd="${u.id}"><time>${fmt(u.date)}</time><div class="prose editable" contenteditable="true" spellcheck="false" data-ch="upd-text" data-raw="${esc(u.text)}" title="Click to edit">${MD.inline(u.text)}</div><button class="x" data-act="upd-del" aria-label="Delete log entry" title="Delete log entry">✕</button></div>`;

function tabQA(p, { listOnly: only } = {}) {
  const f = S.qaFilter || "open"; const q = (S.qaQuery || "").toLowerCase();
  let list = (p.qa || []).slice().sort((a, b) => (b.updated || "").localeCompare(a.updated || ""));
  if (f !== "all") list = list.filter(x => (f === "open") === (x.status !== "resolved"));
  if (q) list = list.filter(x => (x.question + " " + x.answer + " " + (x.tags || []).join(" ")).toLowerCase().includes(q));
  const partName = id => ((p.parts || []).find(x => x.id === id) || {}).name;
  const listOnly = only && $("#qaList");
  const head = `<div class="row" style="margin-bottom:16px">
    <div class="seg">${["open", "resolved", "all"].map(k => `<button class="${f === k ? "on" : ""}" data-act="qa-filter" data-f="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join("")}</div>
    <input type="search" class="grow" placeholder="Search…" value="${esc(S.qaQuery || "")}" data-ch="qa-search" style="max-width:420px">
    <span class="grow"></span><button class="btn primary sm" data-act="qa-add">＋ Q&amp;A</button></div>`;
  const body = `<div class="stack" id="qaList">${list.map(x => `<div class="card qa ${x.status === "resolved" ? "resolved" : ""}" data-qa="${x.id}">
      <div class="row between" style="flex-wrap:nowrap;align-items:start"><h3>${MD.inline(x.question)}</h3>
        <div class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm" data-act="qa-toggle">${x.status === "resolved" ? "Reopen" : "✓ Resolve"}</button><button class="icon-btn sm" data-act="qa-ask" title="Ask an agent">${ico("spark")}</button><button class="icon-btn sm" data-act="qa-edit" title="Edit">${ico("edit")}</button><button class="icon-btn sm" data-act="qa-del" title="Delete">${ico("trash")}</button></div></div>
      ${x.answer ? `<div class="prose">${mdA(x.answer, "project", p.id)}</div>` : `<div class="muted small">No answer yet.</div>`}
      <div class="meta"><span class="chip ${x.status === "resolved" ? "ok" : "bad"}">${x.status === "resolved" ? "Resolved" : "Open"}</span>${partName(x.part) ? `<span class="chip gray">${esc(partName(x.part))}</span>` : ""}${(x.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join("")}<span>updated ${ago(x.updated)}</span></div>
    </div>`).join("") || `<div class="empty">${q ? "No entries match the search" : f === "open" ? "No open issues" : "—"}</div>`}</div>`;
  if (listOnly) { listOnly.outerHTML = body; typeset($("#qaList")); return; }
  ptab().innerHTML = head + body;
  typeset(ptab());
}
async function qaForm(p, x = {}) {
  const v = await formModal({ title: x.id ? "Edit Q&A" : "New troubleshooting entry", wide: true, fields: [
    { name: "question", label: "Question / problem", required: true, value: x.question, placeholder: "e.g. COLMAP fails on the cathedral scans (too few matches)" },
    { name: "answer", label: "Answer / fix", type: "textarea", rows: 8, mono: true, value: x.answer, hint: "Markdown, code and math are fine. Paste or drop screenshots straight in.", attrs: `data-assets="project:${p.id}"` },
    { type: "html", html: `<div class="row" style="margin-top:-6px"><button type="button" class="btn sm" data-act="fig" data-target='#modal [name="answer"]'>🖼 Add figure</button></div>` },
    { name: "part", label: "Part", type: "select", value: x.part || "", options: [{ value: "", label: "— none —" }, ...(p.parts || []).map(y => ({ value: y.id, label: esc(y.name) }))] },
    { name: "tags", label: "Tags", value: (x.tags || []).join(", "), placeholder: "comma separated" },
    { name: "resolved", label: "Resolved", type: "checkbox", value: x.status === "resolved" },
  ] });
  if (!v || !v.question.trim()) return;
  const t = new Date().toISOString();
  const rec = { ...x, question: v.question.trim(), answer: v.answer, part: v.part, tags: v.tags.split(",").map(s => s.trim()).filter(Boolean), status: v.resolved ? "resolved" : "open", updated: t };
  if (!x.id) { rec.id = uid("q"); rec.created = t; p.qa = [rec, ...(p.qa || [])]; } else p.qa = p.qa.map(y => y.id === x.id ? rec : y);
  await saveP(p, 0); viewProject(p.id, "qa");
}

function tabProposal(p) {
  p.proposal = p.proposal || { enabled: false, content: "" };
  const on = p.proposal.enabled;
  ptab().innerHTML = `<div class="row between" style="margin-bottom:14px">
    <label class="row" title="Include the proposal in the project and its slides"><input type="checkbox" class="switch" data-ch="prop-enabled"${on ? " checked" : ""}> <b>Proposal</b></label>
    ${on ? `<div class="row"><button class="btn sm" data-act="ed-agent">✦ Edit with agent</button><button class="btn sm" data-act="prop-export" data-fmt="pdf" title="Download a PDF (compiled with XeLaTeX)">${ico("dl", 14)} PDF</button><button class="btn sm" data-act="prop-export" data-fmt="tex" title="Download the LaTeX source (.zip with figures)">${ico("dl", 14)} LaTeX</button></div>` : ""}</div>
  ${on ? editorHTML({ value: p.proposal.content, ch: "prop-content", assets: `project:${p.id}`, previewId: "propPrev", previewHTML: mdA(p.proposal.content, "project", p.id), kind: "proposal" })
    : ""}`;
  const ed = $(".editor", ptab()); if (ed) { ed._agent = { kind: "proposal", ctx: { type: "project", id: p.id } }; }
  typeset($("#propPrev"));
}
function editorHTML({ value, ch, assets, previewId, previewHTML, kind, extraBar = "", taId = "", html = false }) {
  const pref = localStorage.getItem("jayus-src-" + kind);
  const hidden = pref ? pref === "hidden" : html;   // pages open as the page itself
  return `<div class="editor${hidden ? " no-src" : ""}${html ? " html" : ""}" data-kind="${kind}"><div class="pane"><div class="bar">${html ? `<span class="k">HTML</span>` : `<span class="k">Markdown</span>${toolbar()}<button class="tb" data-act="fig" title="Add figure (or paste / drop images into the text)">🖼 Figure</button>`}</div>
      <textarea ${taId ? `id="${taId}"` : ""} data-ch="${ch}" data-assets="${assets}" spellcheck="true">${esc(value || "")}</textarea></div>
    <div class="pane"><div class="bar"><div class="seg"><button class="on" data-act="ed-tab" data-t="preview">Preview</button><button data-act="ed-tab" data-t="agent">✦ Agent</button></div><span class="grow"></span>${extraBar}<button class="tb ed-src" data-act="ed-src" title="Show / hide the Markdown editor (⌘E)">${hidden ? "✎ Show editor" : "✎ Hide editor"}</button><button class="tb ed-full" data-act="ed-full" title="Full screen">${ICON_FS}</button></div>
      <div class="preview${html ? " page" : " prose"}${kind === "blog" ? " post-like" : ""}" id="${previewId}">${previewHTML || ""}</div><div class="agentpane" hidden></div></div></div>`;
}
const toolbar = () => `<button class="tb" data-act="md" data-md="h2" title="Heading">H2</button><button class="tb" data-act="md" data-md="b" title="Bold"><b>B</b></button><button class="tb" data-act="md" data-md="i" title="Italic"><i>I</i></button><button class="tb" data-act="md" data-md="ul" title="List">•</button><button class="tb" data-act="md" data-md="task" title="Task">☐</button><button class="tb" data-act="md" data-md="link" title="Link">🔗</button><button class="tb" data-act="md" data-md="code" title="Code">{ }</button><button class="tb" data-act="md" data-md="math" title="Math">∑</button>`;


// a project has one deck: a linked deck folder when it has one, otherwise the deck made from project data
function tabSlides(p) {
  const langs = ["en", ...Object.keys(p.deckI18n || {})], cur = (S.deckLang || {})[p.id] || "en";
  // linked decks: the folder's index.html, plus other deck files of it (a short version, …) as tabs
  const lds = p.decks || [], li = Math.min(((S.deckLinkSel || {})[p.id]) || 0, Math.max(0, lds.length - 1));
  const deck = cur !== "en" && p.deckI18n && p.deckI18n[cur] ? p.deckI18n[cur] : p.deck, ln = lds[li];
  const one = ln ? { url: `/ext/${p.id}/${li}/${ln.entry || "index.html"}`, title: ln.title || p.name, meta: `Your deck folder · <span class="mono" title="${esc(ln.path)}">${esc(ln.path.replace(/^\/Users\/[^/]+/, "~"))}/${esc(ln.entry || "index.html")}</span>` }
    : deck ? { url: AU(deck.url), title: p.name, meta: `Made from project data · ${deck.slides} slides · ${ago(deck.at)}` } : null;
  ptab().innerHTML = `<div class="card stack"><div class="row between"><p class="eyebrow">Slides</p>
      <div class="row">${one ? `<button class="btn sm primary" data-act="present" data-url="${one.url}">▶ Present</button><a class="btn sm" href="${one.url}" target="_blank">Open ↗</a>` : ""}
        ${ln ? `<button class="btn sm" data-act="deck-link" title="Add another deck file of a folder, e.g. a short version of the talk">＋ Another deck</button><button class="btn sm" data-act="deck-unlink" data-i="${li}" title="Stop using this deck (the folder is kept)">Unlink</button>`
          : `<button class="btn sm${one ? "" : " primary"}" data-act="p-slides" title="Rebuild the deck from the project's proposal, parts and updates">⚡ ${deck ? "Update" : "Make"} from project data</button><button class="btn sm" data-act="deck-scan" title="Use a deck folder found in the project folders instead">⌕ Find a deck folder</button><button class="btn sm" data-act="deck-link" title="Use a deck folder instead">＋ Use a deck folder</button>`}</div></div>
    ${lds.length > 1 ? `<div class="seg deck-ver" role="tablist" style="align-self:flex-start;width:fit-content">${lds.map((d, i) => `<button class="${i === li ? "on" : ""}" data-act="deck-link-sel" data-i="${i}" title="${esc(d.title || "")}">${esc(d.label || (lds.some(x => x.label) ? "Full" : "Deck " + (i + 1)))}</button>`).join("")}</div>` : ""}
    ${!ln && langs.length > 1 ? `<div class="seg deck-ver" role="tablist" style="align-self:flex-start;width:fit-content">${langs.map(l => `<button class="${l === cur ? "on" : ""}" data-act="deck-lang" data-lang="${l}">${esc(LANG_NAMES[l] || l)}</button>`).join("")}</div>` : ""}
    ${ln ? "" : `<label class="row tiny muted" style="gap:6px;width:auto" title="The “Where each part stands” slides after the title"><input type="checkbox" data-ch="deck-overview"${p.deckOptions && p.deckOptions.overview === false ? "" : " checked"}> Progress overview slides</label>`}
    ${one ? `<div class="thumb card flat" data-act="present" data-url="${one.url}" style="max-width:860px"><iframe src="${one.url}" tabindex="-1" loading="lazy"></iframe><div class="play"><span>▶</span></div></div>
      <div class="tiny muted">${one.meta}</div>` : `<div class="empty"><b>No slides yet</b>Make them from the project data, or use a deck folder you already have.</div>`}</div>`;
  fitThumbs();
}
const enabledAgents = () => S.agents.list.filter(a => a.enabled);
const agentName = id => (S.agents.list.find(a => a.id === id) || { name: id || "agent" }).name;
const agentChoices = () => (enabledAgents().length ? enabledAgents() : S.agents.list).map(a => ({ value: a.id, label: esc(a.name) + (a.found ? "" : " (not found)") }));
function agentOptions(sel) {
  const l = enabledAgents().length ? enabledAgents() : S.agents.list;
  if (!l.some(a => a.id === sel)) sel = S.agents.default;
  return l.map(a => `<option value="${esc(a.id)}"${a.id === sel ? " selected" : ""}${a.found ? "" : " disabled"}>${esc(a.name)}${a.found ? "" : " (not found)"}</option>`).join("") + `<option value="__manage">Manage agents…</option>`;
}
function renderAgentDots() {
  $("#agentDots").innerHTML = enabledAgents().map(a => `<span class="${a.found ? "on" : ""}" title="${esc(a.name)}: ${a.found ? a.path : "not found on PATH"}${a.id === S.agents.default ? " (default)" : ""}">${esc(a.id)}</span>`).join("") || `<a href="#/settings" class="tiny">Pick agents</a>`;
}
function fitThumbs() { $$(".thumb iframe").forEach(f => { const w = f.parentElement.clientWidth; f.style.transform = `scale(${w / 1440})`; }); }
addEventListener("resize", fitThumbs);

function tabSettings(p) {
  const secs = S.papers ? S.papers.sections.filter(s => s.level >= 2) : [];
  const secId = t => (secs.find(s => s.title === t) || {}).id;
  const linked = linkedPapers(p), rd = linked.filter(x => x.read).length;
  ptab().innerHTML = `<div class="g2" style="align-items:start">
    <div class="card stack" style="grid-column:1/-1"><div class="row between"><p class="eyebrow" title="Papers in these reading-list sections feed Home's “To read” list and the slides">Reading-list sections</p>${linked.length ? `<span class="muted small">${rd}/${linked.length} read</span>` : ""}</div>
      <div class="row">${(p.paperSections || []).map(s => `<span class="chip solid"><a href="#/papers/${secId(s) || ""}" style="color:inherit">${esc(s)}</a><button data-act="psec-del" data-s="${esc(s)}" title="Unlink">✕</button></span>`).join("")}
        <select data-ch="psec-add" style="width:auto;max-width:340px"><option value="">＋ Section</option>${secs.map(s => `<option value="${esc(s.title)}">${"— ".repeat(Math.max(0, s.level - 2))}${esc(s.title)} (${s.count})</option>`).join("")}</select></div></div>
    <div class="card stack"><p class="eyebrow">Links</p>
      ${(p.links || []).map((l, i) => `<div class="row" style="flex-wrap:nowrap"><a class="grow" href="${esc(l.url)}" target="_blank" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(l.label)} <span class="muted small">${esc(l.url)}</span></a><button class="icon-btn sm" data-act="link-del" data-i="${i}">✕</button></div>`).join("") || ""}
      <form class="inline-add" data-form="link-add"><input type="text" placeholder="Label"><input type="url" placeholder="https://…"><button class="btn sm">Add</button></form>
    </div>
    <div class="card stack"><p class="eyebrow">Folders</p>
      ${(p.paths || []).map((l, i) => `<div class="row" style="flex-wrap:nowrap"><code class="grow mono small">${esc(l)}</code><button class="icon-btn sm" data-act="path-del" data-i="${i}">✕</button></div>`).join("") || ""}
      <form class="inline-add" data-form="path-add"><input type="text" placeholder="/Users/…/Projects/…"><button class="btn sm">Add</button></form>
    </div>
    <div class="card stack"><p class="eyebrow">Brief</p><div class="row"><a class="btn sm" href="/api/projects/${p.id}/brief" target="_blank" title="Markdown summary of the project, as agents see it">Open ↗</a></div></div>
    <div class="card stack" style="border-color:color-mix(in srgb,var(--rose) 40%,var(--line))"><p class="eyebrow" style="color:var(--rose)">Delete</p><div><button class="btn danger" data-act="p-delete">Delete project</button></div></div>
  </div>`;
}

// ---------------------------------------------------------------- PAPERS
function paperRow(x) {
  const q = S.pq.trim();
  const hlTerms = q ? q.split(/\s+/).filter(w => w.length > 1).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length) : [];
  const hlRe = hlTerms.length ? new RegExp("(" + hlTerms.join("|") + ")", "ig") : null;
  const hl = s => hlRe ? String(s ?? "").split(hlRe).map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part))).join("") : esc(s);
  return `<div class="paper ${x.read ? "read" : ""}" data-pid="${x.id}">
    <input type="checkbox" data-act="paper-read" data-id="${x.id}"${x.read ? " checked" : ""} title="Read" style="margin-top:3px">
    <div style="min-width:0"><div class="t" data-act="paper-open" data-id="${x.id}">${hl(x.title)}</div>
      <div class="m">${x.venue ? `<span class="chip">${hl(x.venue)}</span>` : ""}${S.psec ? "" : `<span>${esc(x.section)}</span>`}${x.notes && x.notes.summary ? `<span class="chip ok" title="Has an AI summary">${ico("spark", 12)}</span>` : ""}${x.note ? `<span>${esc(x.note)}</span>` : ""}
        <span class="stars${x.score ? " has" : ""}">${[1, 2, 3, 4, 5].map(n => `<button class="${n <= x.score ? "on" : ""}" data-act="paper-score" data-id="${x.id}" data-n="${n}" title="${n}/5">⭐</button>`).join("")}</span></div></div>
    <div class="acts">${x.url ? `<a class="icon-btn sm" href="${esc(x.url)}" target="_blank" title="Open link">${ico("link")}</a>` : ""}<button class="icon-btn sm" data-act="paper-sum" data-id="${x.id}" title="Summarise with agent">${ico("spark")}</button><button class="icon-btn sm" data-act="paper-edit" data-id="${x.id}" title="Edit">${ico("edit")}</button><button class="icon-btn sm" data-act="paper-del" data-id="${x.id}" title="Remove">${ico("trash")}</button></div>
  </div>`;
}
function filteredPapers() {
  const P = S.papers; let list = P.papers;
  if (S.psec) { const sec = P.sections.find(s => s.id === S.psec); if (sec) list = list.filter(p => sec.path.every((t, i) => p.path[i] === t)); }
  if (S.pf.status === "read") list = list.filter(p => p.read); else if (S.pf.status === "unread") list = list.filter(p => !p.read);
  if (+S.pf.score) list = list.filter(p => p.score >= +S.pf.score);
  const q = S.pq.trim().toLowerCase();
  if (q) {
    const terms = q.split(/\s+/);
    list = list.map(p => { const hay = (p.title + " " + p.venue + " " + p.path.join(" ") + " " + p.note + " " + ((p.notes || {}).summary || "") + " " + ((p.notes || {}).text || "")).toLowerCase();
      if (!terms.every(t => hay.includes(t))) return null; const score = terms.reduce((a, t) => a + (p.title.toLowerCase().includes(t) ? 3 : 1), 0); return { p, score }; })
      .filter(Boolean).sort((a, b) => b.score - a.score).map(x => x.p);
  }
  if (S.pf.sort === "year") list = list.slice().sort((a, b) => (b.year || "").localeCompare(a.year || ""));
  if (S.pf.sort === "score") list = list.slice().sort((a, b) => b.score - a.score);
  return list;
}
async function viewPapers(secId) {
  setNav("papers"); crumbs("Papers");
  await loadPapers();
  if ((secId || null) !== S.psec) S.pg.page = 1;
  S.psec = secId || null;
  const P = S.papers;
  // sections live in the filter row: indented by depth, with read / total
  const secOpts = `<option value=""${!S.psec ? " selected" : ""}>All sections · ${P.papers.filter(p => p.read).length}/${P.papers.length}</option>` +
    P.sections.filter(s => s.level >= 2).map(s => `<option value="${s.id}"${S.psec === s.id ? " selected" : ""}>${"\u00a0\u00a0\u00a0".repeat(s.level - 2)}${esc(s.title)} · ${s.read}/${s.count}</option>`).join("");
  view().innerHTML = `
  <div class="papers-page">
      <div class="filters"><input type="search" id="pq" placeholder="Search titles, venues, notes, summaries…" value="${esc(S.pq)}" data-ch="pq">
        <select data-ch="pf-section" class="sec-select" title="Section">${secOpts}</select>
        <select data-ch="pf-status" style="width:auto">${[["all", "All"], ["unread", "Unread"], ["read", "Read"]].map(([k, l]) => `<option value="${k}"${S.pf.status === k ? " selected" : ""}>${l}</option>`).join("")}</select>
        <select data-ch="pf-score" style="width:auto">${[0, 1, 2, 3, 4, 5].map(n => `<option value="${n}"${+S.pf.score === n ? " selected" : ""}>${n ? "≥ " + "⭐".repeat(n) : "Any score"}</option>`).join("")}</select>
        <select data-ch="pf-sort" style="width:auto">${[["file", "List order"], ["year", "Newest"], ["score", "Top scored"]].map(([k, l]) => `<option value="${k}"${S.pf.sort === k ? " selected" : ""}>${l}</option>`).join("")}</select>
        <button class="btn" data-act="add-section" title="New reading-list section">＋ Section</button><button class="btn primary" data-act="add-paper" title="Add paper">＋ Paper</button></div>
      <div id="pstats"></div>
      <div id="pcount"></div>
      <div class="plist" id="plist"></div>
      <div id="pfoot"></div>
  </div>`;
  renderPaperList();
  renderPaperStats();
}
function paginate(list, st, size) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  st.page = Math.min(Math.max(1, st.page || 1), pages);
  return { items: list.slice((st.page - 1) * size, st.page * size), pages, page: st.page, total: list.length, size };
}
function pagerHTML(scope, { pages, page, total, size }, label = "") {
  const want = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 4) [2, 3, 4, 5].forEach(n => want.add(n));
  if (page >= pages - 3) [pages - 1, pages - 2, pages - 3, pages - 4].forEach(n => want.add(n));
  const nums = [...want].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
  const btns = []; let prev = 0;
  for (const n of nums) { if (n - prev > 1) btns.push(`<span class="pg-gap">…</span>`); btns.push(`<button class="pg${n === page ? " on" : ""}" data-act="pg" data-p="${n}"${n === page ? ' aria-current="page"' : ""}>${n}</button>`); prev = n; }
  const from = total ? (page - 1) * size + 1 : 0, to = Math.min(total, page * size);
  return `<nav class="pager" data-scope="${scope}" aria-label="Pages">
    <span class="muted small">${label || `${from}–${to} of ${total}`}</span>
    ${pages > 1 ? `<div class="pg-btns"><button class="icon-btn sm" data-act="pg" data-p="${page - 1}" title="Previous page (←)"${page <= 1 ? " disabled" : ""}>‹</button>${btns.join("")}<button class="icon-btn sm" data-act="pg" data-p="${page + 1}" title="Next page (→)"${page >= pages ? " disabled" : ""}>›</button></div>` : ""}
    <select data-ch="pg-size" title="Papers per page">${[10, 25, 50, 100].map(n => `<option value="${n}"${n === size ? " selected" : ""}>${n} / page</option>`).join("")}</select>
  </nav>`;
}
function renderPaperList() {
  const list = filteredPapers();
  const pg = paginate(list, S.pg, S.pg.size);
  const from = pg.total ? (pg.page - 1) * pg.size + 1 : 0, to = Math.min(pg.total, pg.page * pg.size);
  const label = `${pg.total ? `${from}–${to} of ` : ""}${pg.total} paper${pg.total === 1 ? "" : "s"}${S.pq ? ` matching “${esc(S.pq)}”` : ""}`;
  $("#pcount").innerHTML = pagerHTML("papers", pg, label);
  $("#plist").innerHTML = pg.items.map(paperRow).join("") || `<div class="empty"><b>No papers match</b>Try fewer words or clear the filters.</div>`;
  $("#pfoot").innerHTML = pg.pages > 1 ? pagerHTML("papers", pg) : "";
}
function renderPaperStats() {
  const P = S.papers; const el = $("#pstats"); if (!el) return;
  const sec = S.psec && P.sections.find(s => s.id === S.psec);
  const list = sec ? P.papers.filter(p => sec.path.every((t, i) => p.path[i] === t)) : P.papers;
  const read = list.filter(p => p.read).length;
  const scored = list.filter(p => p.score);
  const years = {}; list.forEach(p => { if (p.year) years[p.year] = (years[p.year] || 0) + 1; });
  const ys = Object.keys(years).sort().slice(-8); const maxY = Math.max(1, ...ys.map(y => years[y]));
  const venues = {}; list.forEach(p => { if (p.conf) venues[p.conf] = (venues[p.conf] || 0) + 1; });
  const topV = Object.entries(venues).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const childLevel = sec ? sec.level + 1 : 2;
  const children = P.sections.filter(s => s.level === childLevel && (!sec || sec.path.every((t, i) => s.path[i] === t)) && s.count);
  const digest = sec && P.digests[sec.title];
  el.innerHTML = `<details class="card" style="margin-bottom:16px" ${S.showStats ? "open" : ""} data-ch="pstats-toggle"><summary style="cursor:pointer;list-style:none" class="row between"><b>${sec ? esc(sec.title) : "All papers"}</b><span class="muted small">${read}/${list.length} read · ${scored.length} scored</span></summary>
    <div class="g3" style="margin-top:16px;align-items:start">
      <div><div style="margin-top:22px" class="row"><div class="ring lg" style="--v:${list.length ? Math.round(read / list.length * 100) : 0}" data-v="${list.length ? Math.round(read / list.length * 100) : 0}"></div><div class="small muted">${list.length - read} unread<br>${scored.length ? `avg score ${(scored.reduce((a, p) => a + p.score, 0) / scored.length).toFixed(1)} ⭐` : "no scores yet"}</div></div>
        <div class="row" style="margin-top:12px;gap:6px">${topV.map(([v, n]) => `<span class="chip gray">${esc(v)} ${n}</span>`).join("")}</div></div>
      <div><div class="k">By year</div><div class="yearbars">${ys.map(y => `<div><b>${years[y]}</b><i style="height:${Math.round(years[y] / maxY * 80)}px"></i>${y}</div>`).join("")}</div></div>
      <div><div class="k">${sec ? "Subsections" : "Sections"}</div><div class="bars-mini" style="margin-top:10px">${children.slice(0, 7).map(s => `<a class="bm" href="#/papers/${s.id}" title="Show ${esc(s.title)}"><span>${esc(s.title)}</span><div class="prog"><i style="--v:${Math.round(s.read / s.count * 100)}%"></i></div><em>${s.read}/${s.count}</em></a>`).join("") || `<span class="muted small">—</span>`}</div></div>
    </div>
    ${sec ? `<div class="row" style="margin-top:16px"><button class="btn sm" data-act="digest" data-s="${esc(sec.title)}">✦ ${digest ? "Refresh" : "Write"} AI digest of this section</button>${digest ? `<span class="muted small">last ${ago(digest.at)} by ${esc(digest.by)}</span>` : ""}</div>${digest ? `<div class="prose" style="margin-top:14px;border-top:1px solid var(--line);padding-top:14px">${md(digest.text)}</div>` : ""}` : ""}
  </details>`;
  typeset(el);
}
function sectionOptions(sel) {
  return S.papers.sections.filter(s => s.level >= 2).map(s => ({ value: s.id, label: `${"&nbsp;&nbsp;".repeat(s.level - 2)}${esc(s.title)}` , sel }));
}
async function paperForm(x) {
  if (!S.papers) await loadPapers();
  const isNew = !x;
  x = x || { sectionId: S.psec || (S.papers.sections.find(s => s.level >= 2) || {}).id, read: false, score: 0 };
  const v = await formModal({ title: isNew ? "Add a paper" : "Edit paper", okLabel: isNew ? "Add to reading list" : "Save", fields: [
    { type: "html", html: `<div class="row" style="flex-wrap:nowrap"><label class="f grow">Link<input type="url" name="url" value="${esc(x.url || "")}" placeholder="https://arxiv.org/abs/…"></label><button class="btn" type="button" id="arxivBtn" style="align-self:end">Fetch arXiv info</button></div>` },
    { name: "title", label: "Title", value: x.title },
    { name: "venue", label: "Venue + year", value: x.venue, placeholder: "e.g. CVPR 2026 · arXiv 2026" },
    { name: "sectionId", label: "Section", type: "select", value: x.sectionId, options: sectionOptions() },
    { name: "score", label: "Score", type: "select", value: x.score || 0, options: [0, 1, 2, 3, 4, 5].map(n => ({ value: n, label: n ? "⭐".repeat(n) : "No score" })) },
    { name: "note", label: "Trailing note", value: x.note, placeholder: "optional, e.g. (Google DeepMind)" },
    { name: "read", label: "Already read", type: "checkbox", value: x.read },
  ].map(f => f.type === "html" ? { ...f, onMount: m => {
    $("#arxivBtn", m).onclick = guard(async () => {
      const btn = $("#arxivBtn", m), label = btn.textContent; btn.disabled = true; btn.textContent = "Fetching…";
      const url = $('[name="url"]', m).value;
      let r; try { r = await api("GET", "/api/arxiv?url=" + encodeURIComponent(url)); } finally { btn.disabled = false; btn.textContent = label; }
      if (r.title) $('[name="title"]', m).value = r.title;
      if (r.year && !$('[name="venue"]', m).value) $('[name="venue"]', m).value = "arXiv " + r.year;
      toast("Filled from arXiv");
    });
  } } : f) });
  return v;
}

// ---------------------------------------------------------------- paper drawer
async function paperOpen(id) {
  if (!S.papers) await loadPapers();
  const x = S.papers.papers.find(p => p.id === id); if (!x) return toast("Paper not found", true);
  const n = x.notes || {};
  const m = modal({ title: esc(x.title), wide: true, body: `<div class="drawer-paper stack">
    <div><div class="row small muted">${x.venue ? `<span class="chip">${esc(x.venue)}</span>` : ""}<span>${esc(x.path.slice(1).join(" › "))}</span>${x.url ? `<a href="${esc(x.url)}" target="_blank">${esc(x.url)} ↗</a>` : ""}</div></div>
    <div class="row"><label class="row"><input type="checkbox" data-act="paper-read" data-id="${x.id}"${x.read ? " checked" : ""}> Read</label>
      <span class="stars">${[1, 2, 3, 4, 5].map(k => `<button class="${k <= x.score ? "on" : ""}" data-act="paper-score" data-id="${x.id}" data-n="${k}">⭐</button>`).join("")}</span>
      <span class="grow"></span><select id="sumAgent" style="width:auto">${agentOptions()}</select><button class="btn primary sm" data-act="paper-sum" data-id="${x.id}">${ico("spark", 14)} ${n.summary ? "Re-summarise" : "Summarise"}</button><button class="icon-btn" data-act="paper-chat" data-id="${x.id}" title="Chat about this paper">${ico("chat")}</button></div>
    ${n.summary ? `<div><div class="summary prose">${md(n.summary)}</div><div class="tiny muted" style="margin-top:6px">${esc(agentName(n.summaryBy))} · ${ago(n.summaryAt)}</div></div>` : ""}
    <textarea id="pnotes" rows="5" class="mono" placeholder="Notes…" title="Markdown; saved when you leave the field">${esc(n.text || "")}</textarea>
    <div><div class="row" title="Linked projects">${S.projects.map(p => `<label class="row chip gray" style="cursor:pointer"><input type="checkbox" data-ch="paper-proj" data-id="${x.id}" data-p="${p.id}"${(n.projects || []).includes(p.id) ? " checked" : ""}> ${esc(p.icon || "")} ${esc(p.name)}</label>`).join("")}</div></div>
  </div>`, foot: `<button class="icon-btn" data-act="paper-del" data-id="${x.id}" title="Remove from the reading list">${ico("trash")}</button><span class="grow"></span><button class="icon-btn" data-act="paper-edit" data-id="${x.id}" title="Edit">${ico("edit")}</button>` });
  typeset(m);
  $("#pnotes", m).onblur = guard(async e => { await api("PUT", `/api/papers/${x.id}/notes`, { text: e.target.value }); x.notes = { ...(x.notes || {}), text: e.target.value }; toast("Notes saved"); });
}
async function paperSummarize(id, agent) {
  const x = S.papers.papers.find(p => p.id === id);
  const r = await api("POST", `/api/papers/${id}/summarize`, { agent: agent || S.agents.default });
  jobModal(r.jobId, "Summarising: " + x.title, async ev => { if (ev.ok) { await loadPapers(); toast("Summary saved to paper notes"); if (location.hash.startsWith("#/papers")) renderPaperList(); } });
}

// ---------------------------------------------------------------- BLOGS
// language versions of a post share a `group`; the reader / index show one post with a language switch
const LANG_NAMES = { en: "English", zh: "中文", ja: "日本語", ko: "한국어", fr: "Français", de: "Deutsch", es: "Español" };
const LANG_SHORT = { en: "EN", zh: "中文", ja: "日本語", ko: "한국어", fr: "FR", de: "DE", es: "ES" };
const blogGroupOf = b => b.group || b.id;
const blogVariants = b => S.blogs.filter(x => blogGroupOf(x) === blogGroupOf(b)).sort((a, c) => (a.lang === "en" ? -1 : 0) - (c.lang === "en" ? -1 : 0) || (a.created || "").localeCompare(c.created || ""));
const prefLang = () => localStorage.getItem("jayus-blog-lang") || "en";
function pickVariant(list) { return list.find(x => x.lang === prefLang()) || list.find(x => x.lang === "en") || list[0]; }
function langSwitch(b, hrefOf, vs = blogVariants(b)) {
  if (vs.length < 2) return "";
  return `<span class="lang-sw" role="group" aria-label="Language">${vs.map(v => v.id === b.id ? `<b>${esc(LANG_NAMES[v.lang] || v.lang)}</b>` : `<a href="${hrefOf(v)}" data-act="set-lang" data-lang="${esc(v.lang)}" lang="${esc(v.lang)}">${esc(LANG_NAMES[v.lang] || v.lang)}</a>`).join("")}</span>`;
}
async function viewBlogs() {
  setNav("blogs"); crumbs("Blogs");
  await loadBlogs();
  const cover = b => { const c = b.cover || ((b.content || "").match(/!\[[^\]]*\]\(([^)\s]+)/) || [])[1] || ""; return /^assets\//.test(c) ? AU(`/blog-assets/${b.id}/${c.slice(7)}`) : /^https?:/.test(c) ? c : ""; };
  const groups = new Map(); for (const b of S.blogs) { const g = blogGroupOf(b); groups.set(g, [...(groups.get(g) || []), b]); }
  const posts = [...groups.values()].map(pickVariant).sort((a, b) => (b.date || b.updated || "").localeCompare(a.date || a.updated || ""));
  view().innerHTML = `<div class="pagebar"><div class="row"><button class="btn" data-act="git-status">Repo status</button><button class="btn primary" data-act="new-blog">✎ New post</button></div></div>
    <header class="wl-head"><h1>Blog</h1><p class="wl-sub">Research notes and write-ups, published to your site.</p></header>
    <div class="wl-grid">${posts.map(b => wlCard({ href: `#/read/blog/${b.id}`, cover: cover(b), seed: b.category || b.id, big: titleInitials(b.title), small: b.category,
      meta: `<span>${fmtDay(b.date || b.updated)}</span><b>${esc(b.category || "Post")}</b><b class="${b.published ? "st ok" : "st"}">${b.published ? "Published" : "Draft"}</b>${blogVariants(b).length > 1 ? `<b class="st">${blogVariants(b).map(v => esc(LANG_SHORT[v.lang] || v.lang)).join(" · ")}</b>` : ""}`,
      title: b.title, excerpt: b.summary || MD.plain(b.content).slice(0, 160), more: "Read More",
      extra: `<div class="wl-acts"><a class="icon-btn sm" href="#/blog/${b.id}" title="Edit">${ico("edit")}</a>${b.deck ? `<button class="icon-btn sm" data-act="present" data-url="${b.deck.url}" title="Slides">▶</button>` : ""}</div>` })).join("")
      || `<div class="empty"><button class="btn primary" data-act="new-blog">✎ New post</button></div>`}</div>`;
}
async function viewBlog(id) {
  setNav("blogs");
  if (!S.blogs.length) await loadBlogs();
  const b = S.blogs.find(x => x.id === id);
  if (!b) { view().innerHTML = `<div class="empty"><b>Post not found</b><a href="#/blogs">Back</a></div>`; return; }
  await loadPubVis();
  crumbs(`<a href="#/blogs">Blogs</a>`, `<a href="#/read/blog/${b.id}">${esc(b.title)}</a>`, "Edit");
  view().innerHTML = `<div class="row between" style="margin-bottom:16px">
      <div class="row"><span class="chip ${b.published ? "ok" : "gray"}" id="bstate">${b.published ? "Published " + ago(b.published.at) : "Draft"}</span><span class="tiny muted" id="bsaved">saved</span></div>
      <div class="row"><a class="btn sm" href="#/read/blog/${b.id}" title="Reader mode">📖 Read</a><button class="btn sm" data-act="blog-ask">✦ Ask agent</button><button class="btn sm" data-act="blog-slides">▶ To slides</button><button class="btn sm" data-act="blog-export" data-fmt="md" title="Download the post as Markdown: a .zip with index.md (front matter) and the figures it uses in assets/">${ico("dl", 14)} Markdown</button><button class="btn sm" data-act="blog-export" data-fmt="pdf" title="Download a PDF (compiled with XeLaTeX)">${ico("dl", 14)} PDF</button><button class="btn sm" data-act="blog-export" data-fmt="tex" title="Download the LaTeX source (.zip with figures)">${ico("dl", 14)} LaTeX</button>
        ${b.published ? `<a class="btn sm" href="/site/blog-posts/${b.published.slug}.html" target="_blank">View page ↗</a><button class="btn sm" data-act="blog-unpublish">Unpublish</button>` : ""}
        <button class="btn sm primary" data-act="blog-publish">${b.published ? "Update published" : "Publish"}</button><button class="btn sm" data-act="git-push" title="Commit & push blog files">⇪ Push</button>${visPicker("blog:" + b.id)}<button class="icon-btn sm" data-act="blog-del" title="Delete">${ico("trash")}</button></div></div>
    <input type="text" data-ch="blog-f" data-f="title" value="${esc(b.title)}" style="font:900 30px/1.2 var(--sans);letter-spacing:-.03em;padding:10px 14px;margin-bottom:12px">
    <div class="g3" style="margin-bottom:12px">
      <label class="f">Summary (card excerpt)<input type="text" data-ch="blog-f" data-f="summary" value="${esc(b.summary)}"></label>
      <label class="f">Category<input type="text" data-ch="blog-f" data-f="category" value="${esc(b.category)}"></label>
      <label class="f">Tags<input type="text" data-ch="blog-f" data-f="tags" value="${esc((b.tags || []).join(", "))}" placeholder="comma separated"></label>
      <label class="f">Slug (URL)<input type="text" data-ch="blog-f" data-f="slug" value="${esc(b.slug)}"></label>
      <label class="f">Date<input type="date" data-ch="blog-f" data-f="date" value="${esc(b.date)}"></label>
      <label class="f">Cover image<input type="text" data-ch="blog-f" data-f="cover" value="${esc(b.cover || "")}" placeholder="assets/cover.png or URL"></label>
    </div>
    <div class="lang-row"><label class="f" style="margin:0">Language<select data-ch="blog-lang">${Object.entries(LANG_NAMES).map(([k, l]) => `<option value="${k}"${(b.lang || "en") === k ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      <div class="f" style="margin:0"><span>Versions</span><div class="row" style="gap:6px">
        ${blogVariants(b).map(v => v.id === b.id ? `<span class="chip">${esc(LANG_NAMES[v.lang] || v.lang)} · this</span>` : `<a class="chip gray" href="#/blog/${v.id}" title="${esc(v.title)}">${esc(LANG_NAMES[v.lang] || v.lang)}${v.published ? " ✓" : ""}</a>`).join("")}
        <button class="btn sm" data-act="blog-translate" title="Make a linked copy in another language, to translate">＋ Language</button>
        <button class="btn sm ghost" data-act="blog-link" title="Link an existing post as another language of this one">Link existing</button>
        ${blogVariants(b).length > 1 ? `<button class="btn sm ghost" data-act="blog-unlink" title="Make this a separate post again">Unlink</button>` : ""}</div></div></div>
    ${editorHTML({ value: b.content, ch: "blog-content", assets: `blog:${b.id}`, previewId: "blogPrev", kind: "blog", taId: "blogText", extraBar: `<label class="tiny row" style="gap:6px"><input type="checkbox" data-ch="blog-f-bool" data-f="featured"${b.featured ? " checked" : ""}> featured</label>` })}
    <label class="f" style="margin-top:14px">References<small>One per line; rendered as the numbered References list.</small><textarea data-ch="blog-f" data-f="references" rows="4" class="mono">${esc(b.references || "")}</textarea></label>`;
  const ed = $(".editor", view()); ed._agent = { kind: "blog", ctx: { type: "blog", id: b.id } };
  blogPreview(b);
}
function blogPreview(b) {
  const el = $("#blogPrev"); if (!el) return;
  el.innerHTML = `<p class="eyebrow">${esc(b.category || "")}</p><h1 style="font-size:32px;margin:8px 0 14px"><span class="grad">${esc(b.title)}</span></h1>` + mdA(b.content, "blog", b.id);
  clearTimeout(blogPreview.t); blogPreview.t = setTimeout(() => typeset(el), 400);
}
const blogTimers = {};
function saveBlog(b) {
  b.updated = new Date().toISOString();
  const st = $("#bsaved"); if (st) st.textContent = "saving…";
  clearTimeout(blogTimers[b.id]);
  S.blogPending = b;
  return new Promise(res => { blogTimers[b.id] = setTimeout(guard(async () => { if (S.blogPending === b) S.blogPending = null; const r = await api("PUT", "/api/blogs/" + b.id, b); Object.assign(b, r); const s2 = $("#bsaved"); if (s2) s2.textContent = "saved " + new Date().toLocaleTimeString(); res(); }), 600); });
}
// download a PDF / LaTeX export (proposal or blog) and keep the button busy meanwhile
async function exportDoc(el, base) {
  const fmt = el.dataset.fmt; el.disabled = true; const label = el.innerHTML; el.innerHTML = `<span class="spin" style="width:14px;height:14px;border-width:2px"></span> ${{ pdf: "PDF", md: "Markdown" }[fmt] || "LaTeX"}`;
  try {
    const r = await fetch(`${base}.${fmt}`);
    if (!r.ok) { let m = r.statusText; try { m = (await r.json()).error; } catch { /* not json */ } throw new Error(m); }
    const name = decodeURIComponent(((r.headers.get("content-disposition") || "").match(/filename\*=UTF-8''([^;]+)/) || [])[1] || `export.${fmt}`);
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    const miss = r.headers.get("x-jayus-missing");
    toast("Downloaded " + name + (miss ? ` (missing files skipped: ${decodeURIComponent(miss)})` : ""), !!miss);
  } finally { el.disabled = false; el.innerHTML = label; }
}
async function flushBlog(b) { clearTimeout(blogTimers[b.id]); if (S.blogPending === b) S.blogPending = null; const r = await api("PUT", "/api/blogs/" + b.id, b); Object.assign(b, r); }

// ---------------------------------------------------------------- NOTES
// Collections (a course, a book, a topic) hold ordered notes; labels cut across collections.
// Routes: #/notes (all) · #/notes/<collection id> · #/notes/unfiled · #/note/<id>
const noteCol = id => (S.notes.collections.find(c => c.id === id) || null);
const byOrder = (a, b) => (a.order || 0) - (b.order || 0) || a.title.localeCompare(b.title, undefined, { numeric: true });
function noteLabels() { const m = new Map(); for (const n of S.notes.notes) for (const l of n.labels || []) m.set(l, (m.get(l) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }
// ---- shared card grid (blog index, note collections, notes): cover · meta · title · excerpt · link, no card chrome
const hue = k => [...String(k)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;
function genCover(seed, big, small) {
  const h = hue(seed);
  return `<div class="wl-gen" style="--h1:${h};--h2:${(h + 48) % 360}"><b>${esc(big)}</b>${small ? `<small>${esc(small)}</small>` : ""}</div>`;
}
function wlCard({ href, cover, seed, big, small, meta, title, excerpt, more = "Read", extra = "", attrs = "" }) {
  return `<article class="wl-card" ${attrs}><a class="wl-link" href="${href}">
      <div class="wl-cover">${genCover(seed, big, small)}${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : ""}</div>
      <div class="wl-meta">${meta}</div><h3 class="wl-title">${esc(title)}</h3>${excerpt ? `<p class="wl-ex">${esc(excerpt)}</p>` : ""}
      <span class="wl-more">${more} →</span></a>${extra}</article>`;
}
const fmtDay = d => d ? new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "";
const titleInitials = t => (String(t).match(/\b[A-Z]{1,5}[-\s]?\d{2,4}[A-Z]?\b|\b\d+\.[A-Z]?\d+\b/) || [])[0]?.replace(/[-\s]/, "") || String(t).replace(/[^\w\s-]/g, " ").split(/[\s_-]+/).filter(Boolean).map(w => /\d/.test(w) ? w : w[0]).join("").slice(0, 4).toUpperCase();
const lectureNo = t => (String(t).match(/\b(?:lec(?:ture)?|lesson|chapter|ch|week|part)\.?\s*0*(\d+)/i) || [])[1];
function allBookmarks() { return S.notes.notes.flatMap(n => (n.bookmarks || []).map(b => ({ ...b, note: n }))).sort((a, b) => (b.created || "").localeCompare(a.created || "")); }

async function viewNotes(sel) {
  setNav("notes");
  sel = sel || "all"; S.nsel = sel;
  await loadNotes();
  if (sel !== "all" && sel !== "unfiled" && !noteCol(sel)) sel = S.nsel = "all";
  const col = noteCol(sel);
  crumbs(...(col ? [`<a href="#/notes/all">Notes</a>`, esc(col.name)] : sel === "unfiled" ? [`<a href="#/notes/all">Notes</a>`, "Unfiled"] : ["Notes"]));
  const count = id => S.notes.notes.filter(n => (id === "unfiled" ? !n.collection : n.collection === id)).length;
  const bar = `<div class="pagebar"><div class="row">
      <input type="search" placeholder="Search inside notes…" value="${esc(S.nq || "")}" data-ch="nq" style="width:260px">
      <button class="btn" data-act="note-import" title="Import Markdown notes from a local folder or file">⇣ Import</button>
      ${sel === "all" ? `<button class="btn" data-act="col-new">＋ Collection</button>` : ""}
      <button class="btn primary" data-act="note-new">✎ New note</button></div></div>`;

  // search: a plain list of matches across all notes
  if (S.nq) {
    const hits = (await api("GET", "/api/notes?q=" + encodeURIComponent(S.nq))).notes;
    view().innerHTML = bar + `<div class="row tiny muted" style="margin:0 0 10px">${hits.length} note${hits.length === 1 ? "" : "s"} match “${esc(S.nq)}”<button class="btn sm ghost" data-act="note-clear">Clear</button></div>
      <div class="rlist">${hits.map(n => `<a class="ritem" href="#/read/note/${n.id}"><span class="t">${esc(n.title)}</span><span class="m">${noteCol(n.collection) ? esc(noteCol(n.collection).name) + " · " : ""}${n.words} words · ${esc(n.excerpt.slice(0, 140))}</span></a>`).join("") || `<div class="empty"><b>No notes match</b></div>`}</div>`;
    return;
  }

  const notesOf = id => S.notes.notes.filter(n => (id === "unfiled" ? !n.collection : n.collection === id)).sort(byOrder);
  const noteCard = (n, i, inCol) => {
    const no = lectureNo(n.title);
    return wlCard({ href: `#/read/note/${n.id}`, cover: n.cover, seed: n.collection || n.id, big: no ? "L" + no.padStart(2, "0") : String(i + 1).padStart(2, "0"), small: noteCol(n.collection) ? noteCol(n.collection).name : "",
      meta: `<span>${inCol ? `${String(i + 1).padStart(2, "0")} · ` : ""}${fmtDay(n.updated)}</span><b>${n.words.toLocaleString()} words</b>${(n.bookmarks || []).length ? `<b class="bmc" title="Bookmarks">🔖 ${n.bookmarks.length}</b>` : ""}`,
      title: n.title, excerpt: n.excerpt, attrs: `data-note="${n.id}"`,
      extra: `<div class="wl-acts"><a class="icon-btn sm" href="#/note/${n.id}" title="Edit">${ico("edit")}</a>${inCol && S.nreorder ? `<button class="icon-btn sm" data-act="note-move" data-dir="up" title="Earlier" aria-label="Move earlier"${i ? "" : " disabled"}>←</button><button class="icon-btn sm" data-act="note-move" data-dir="down" title="Later" aria-label="Move later">→</button>` : ""}</div>` });
  };

  if (col || sel === "unfiled") {
    const list = notesOf(col ? col.id : "unfiled");
    view().innerHTML = bar + `<header class="wl-head"><p class="wl-kicker">${esc(col ? col.kind || "Collection" : "Notes")}</p><h1>${esc(col ? col.name : "Unfiled notes")}</h1>
        ${col && col.description ? `<p class="wl-sub">${esc(col.description)}</p>` : ""}
        <div class="wl-info">${list.length} note${list.length === 1 ? "" : "s"}${col && col.url ? ` · <a href="${esc(col.url)}" target="_blank" rel="noopener">${esc(col.url.replace(/^https?:\/\//, "").replace(/\/$/, ""))} ↗</a>` : ""}${col && col.source ? ` · from <span class="mono">${esc(col.source)}</span>` : ""}</div>
        <div class="row" style="gap:6px;margin-top:14px">
          ${list.length > 1 && col ? `<button class="btn sm ${S.nreorder ? "primary" : ""}" data-act="note-reorder">${S.nreorder ? "Done reordering" : "⇅ Reorder"}</button>` : ""}
          ${col && col.source ? `<button class="btn sm" data-act="col-reimport" title="Bring in new or changed files from the source folder (notes edited here are kept)">⟳ Re-import</button>` : ""}
          <button class="btn sm" data-act="col-localize" title="Download every web image in these notes into the studio">⇣ Save web images</button>
          <button class="btn sm" data-act="col-export" title="Download as Markdown: README index + one file per note + figures">${ico("dl", 14)} Export</button>
          ${col ? `<button class="icon-btn sm" data-act="col-edit" title="Edit collection">${ico("edit")}</button><button class="icon-btn sm" data-act="col-del" title="Delete collection">${ico("trash")}</button>` : ""}</div></header>
      <div class="wl-grid">${list.map((n, i) => noteCard(n, i, !!col)).join("") || `<div class="empty"><b>No notes here yet</b><button class="btn primary" data-act="note-new">✎ New note</button></div>`}</div>`;
    return;
  }

  // index: collections as cards, then bookmarks, then unfiled notes
  const cols = S.notes.collections.slice().sort((a, b) => a.name.localeCompare(b.name));
  const bms = allBookmarks();
  const unf = notesOf("unfiled");
  view().innerHTML = bar + `<header class="wl-head"><h1>Notes</h1><p class="wl-sub">Courses, books and topics you are learning, with bookmarks to come back to.</p></header>
    ${cols.length ? `<h2 class="wl-sec">Collections</h2><div class="wl-grid">${cols.map(c => {
      const ns = notesOf(c.id); const first = ns.find(n => n.cover);
      return wlCard({ href: `#/notes/${c.id}`, cover: first && first.cover, seed: c.id, big: titleInitials(c.name), small: c.kind,
        meta: `<span>${esc(c.kind || "Collection")}</span><b>${ns.length} note${ns.length === 1 ? "" : "s"}</b>`,
        title: c.name, excerpt: c.description || ns.map(n => n.title.replace(/^.*?(?:notes?\s*[-–:]\s*)/i, "")).slice(0, 4).join(" · "), more: "Open" });
    }).join("")}</div>` : `<div class="empty"><b>No notes yet</b>Import a folder of Markdown notes (for example a course) or write a new note.<div class="row" style="justify-content:center"><button class="btn primary" data-act="note-import">⇣ Import a folder</button><button class="btn" data-act="note-new">✎ New note</button></div></div>`}
    ${bms.length ? `<h2 class="wl-sec">Bookmarks</h2><div class="rlist">${bms.slice(0, 30).map(b => `<a class="ritem" href="#/read/note/${b.note.id}/${b.id}"><span class="t">🔖 ${esc(b.name || b.text || b.anchor)}</span><span class="m">${esc(b.note.title)}${noteCol(b.note.collection) ? " · " + esc(noteCol(b.note.collection).name) : ""} · ${ago(b.created)}</span></a>`).join("")}</div>` : ""}
    ${unf.length ? `<h2 class="wl-sec">Unfiled notes</h2><div class="wl-grid">${unf.map((n, i) => noteCard(n, i, false)).join("")}</div>` : ""}`;
}
async function viewNote(id) {
  setNav("notes");
  let n; try { n = await api("GET", "/api/notes/" + id); } catch (e) { if (e.status !== 404) throw e; view().innerHTML = `<div class="empty"><b>Note not found</b><a href="#/notes">Back to notes</a></div>`; return; }
  if (!S.notes) await loadNotes();
  await loadPubVis();
  S.note = n;
  const col = noteCol(n.collection);
  crumbs(`<a href="#/notes/all">Notes</a>`, ...(col ? [`<a href="#/notes/${col.id}">${esc(col.name)}</a>`] : []), `<a href="#/read/note/${n.id}">${esc(n.title)}</a>`, "Edit");
  const sib = S.notes.notes.filter(x => x.collection === n.collection).sort(byOrder), k = sib.findIndex(x => x.id === n.id);
  const prev = col && k > 0 ? sib[k - 1] : null, next = col && k >= 0 && k < sib.length - 1 ? sib[k + 1] : null;
  view().innerHTML = `<div class="row between" style="margin-bottom:14px">
      <div class="row">${prev ? `<a class="btn sm" href="#/note/${prev.id}" title="${esc(prev.title)}">← Previous</a>` : ""}${next ? `<a class="btn sm" href="#/note/${next.id}" title="${esc(next.title)}">Next →</a>` : ""}<span class="tiny muted" id="nsaved">saved</span></div>
      <div class="row">${/!\[[^\]]*\]\(https?:|<img\b[^>]*src="https?:/i.test(n.content) ? `<button class="btn sm" data-act="note-localize" title="Download the web images in this note into the studio (works offline; exports include them)">⇣ Save web images</button>` : ""}<a class="btn sm" href="#/read/note/${n.id}" title="Reader mode: contents on the left, bookmarks">📖 Read</a><button class="btn sm" data-act="note-ask">✦ Ask agent</button>
        <button class="btn sm" data-act="note-export" data-fmt="md" title="Download as Markdown (front matter + figures)">${ico("dl", 14)} Markdown</button><button class="btn sm" data-act="note-export" data-fmt="pdf" title="Download a PDF (compiled with XeLaTeX)">${ico("dl", 14)} PDF</button><button class="btn sm" data-act="note-export" data-fmt="tex" title="Download the LaTeX source">${ico("dl", 14)} LaTeX</button>
        ${visPicker("note:" + n.id)}<button class="icon-btn sm" data-act="note-del" title="Delete note">${ico("trash")}</button></div></div>
    <input type="text" data-ch="note-title" value="${esc(n.title)}" aria-label="Title" style="font:900 28px/1.2 var(--sans);letter-spacing:-.03em;padding:10px 14px;margin-bottom:12px">
    <div class="note-meta">
      <label class="f">Collection<select data-ch="note-col"><option value="">— Unfiled —</option>${S.notes.collections.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => `<option value="${c.id}"${c.id === n.collection ? " selected" : ""}>${esc(c.name)}</option>`).join("")}<option value="__new">＋ New collection…</option></select></label>
      <div class="f"><span>Bookmarks</span><div class="tiny muted" style="padding:10px 0">${(n.bookmarks || []).length ? `${n.bookmarks.length} bookmark${n.bookmarks.length === 1 ? "" : "s"} · <a href="#/read/note/${n.id}">open in reader</a>` : `None yet: open the note in the <a href="#/read/note/${n.id}">reader</a> and bookmark a heading or a selected passage.`}</div></div>
    </div>
    ${n.source && n.source.path ? `<p class="tiny muted" style="margin:-4px 0 10px">Imported from <span class="mono">${esc(n.source.path)}</span>${(n.editedAt !== undefined ? n.editedAt > n.source.importedAt : n.updated !== n.source.importedAt) ? " · edited here since (re-import keeps your edits)" : ""}</p>` : ""}
    ${editorHTML({ value: n.content, ch: "note-content", assets: `note:${n.id}`, previewId: "notePrev", kind: "studynote", taId: "noteText" })}`;
  const ed = $(".editor", view()); ed._agent = { kind: "studynote", ctx: { type: "note", id: n.id } };
  notePreview(n);
}
function notePreview(n) {
  const el = $("#notePrev"); if (!el) return;
  el.innerHTML = mdA(n.content, "note", n.id);
  clearTimeout(notePreview.t); notePreview.t = setTimeout(() => typeset(el), 400);
}
const noteTimers = {};
function saveNote(n, patch, delay = 600) {
  const st = $("#nsaved"); if (st) st.textContent = "saving…";
  n._pending = { ...(n._pending || {}), ...patch };
  clearTimeout(noteTimers[n.id]);
  return new Promise(res => { noteTimers[n.id] = setTimeout(guard(async () => {
    const body = n._pending; n._pending = null;
    const r = await api("PUT", "/api/notes/" + n.id, body); n.updated = r.updated;
    const i = S.notes ? S.notes.notes.findIndex(x => x.id === n.id) : -1; if (i >= 0) Object.assign(S.notes.notes[i], { title: r.title, labels: r.labels, collection: r.collection, order: r.order, updated: r.updated });
    const s2 = $("#nsaved"); if (s2) s2.textContent = "saved " + new Date().toLocaleTimeString(); res(r);
  }), delay); });
}
// label edits redraw only the label box (re-rendering the page would restart the math typesetting)
function renderNoteLabels(n) {
  const box = $("#noteLabels"); if (!box) return;
  const all = noteLabels().map(([l]) => l);
  $$(".chip", box).forEach(c => c.remove());
  $("#labelIn", box).insertAdjacentHTML("beforebegin", (n.labels || []).map(l => `<span class="chip">#${esc(l)}<button data-act="note-label-del" data-l="${esc(l)}" aria-label="Remove label ${esc(l)}">✕</button></span>`).join(""));
  $("#labelList", box).innerHTML = all.filter(l => !(n.labels || []).includes(l)).map(l => `<option value="${esc(l)}">`).join("");
}
const saveNoteNow = patch => { renderNoteLabels(S.note); return saveNote(S.note, patch, 0).then(() => loadNotes()).then(() => renderNoteLabels(S.note)); };
function addNoteLabel(v) { const n = S.note; const l = v.trim().replace(/^#/, "").replace(/,$/, ""); if (!l || n.labels.includes(l)) { $("#labelIn").value = ""; return; } n.labels = [...n.labels, l]; $("#labelIn").value = ""; saveNoteNow({ labels: n.labels }); $("#labelIn").focus(); }
async function flushNote() { const n = S.note; if (n && n._pending) { clearTimeout(noteTimers[n.id]); const r = await api("PUT", "/api/notes/" + n.id, n._pending); n._pending = null; n.updated = r.updated; } }
async function collectionForm(c = {}) {
  return formModal({ title: c.id ? "Edit collection" : "New collection", fields: [
    { name: "name", label: "Name", required: true, value: c.name, placeholder: "e.g. Stanford-CS336" },
    { name: "kind", label: "Kind", value: c.kind || "Course", list: "kindList", placeholder: "Course, Book, Topic…" },
    { type: "html", html: `<datalist id="kindList">${["Course", "Lesson", "Book", "Topic", "Talk series", "Project"].map(k => `<option value="${k}">`).join("")}</datalist>` },
    { name: "url", label: "Link (optional)", value: c.url, placeholder: "https://…" },
    { name: "repo", label: "GitHub repo (optional)", value: c.repo, placeholder: "owner/repo", hint: "Used to download images attached on GitHub in a private repo. Found automatically from an imported folder's git remote." },
    { name: "description", label: "Description (optional)", type: "textarea", rows: 2, value: c.description }] });
}
function importReport(r) {
  const parts = [r.created.length && `${r.created.length} imported`, r.updated.length && `${r.updated.length} updated`, r.unchanged.length && `${r.unchanged.length} unchanged`, r.kept.length && `${r.kept.length} kept (edited here)`].filter(Boolean);
  toast((r.collection ? r.collection.name + ": " : "") + (parts.join(", ") || "nothing to import") + (r.missingImages.length ? ` · ${r.missingImages.length} image link(s) not found` : ""), !!r.missingImages.length);
}

// ---------------------------------------------------------------- READER (notes and blog posts)
// Contents on the left (sticky, follows the section being read), the text in a single column. Bookmarks: hover a heading
// and click 🔖, or select a passage and click "Bookmark"; they are listed under the contents and on the Notes page.
const RD_BLOCKS = "p, li, h1, h2, h3, h4, h5, h6, pre, blockquote, td, th, figcaption";
const READERS = {
  material: { nav: "projects", scope: "material",
    get: async id => { const [pid, mid] = id.split("~"); if (!S.projects.length) await loadProjects();
      const m = await api("GET", `/api/projects/${pid}/materials/${mid}`); await loadMats(pid); S.mat = m;
      return { id, pid, mid, kind: m.kind, url: m.url, originalUrl: m.originalUrl, title: m.name, content: m.content, updated: m.updated, bookmarks: m.bookmarks || [] }; },
    save: (x, bookmarks, bmBase) => api("PUT", `/api/projects/${x.pid}/materials/${x.mid}`, { bookmarks, bmBase }), edit: id => `#/material/${id.replace("~", "/")}/edit` },
  note: { nav: "notes", scope: "note", get: id => api("GET", "/api/notes/" + id), save: (x, bookmarks, bmBase) => api("PUT", "/api/notes/" + x.id, { bookmarks, bmBase }), edit: id => `#/note/${id}` },
  blog: { nav: "blogs", scope: "blog", get: async id => { await loadBlogs(); const b = S.blogs.find(x => x.id === id); if (!b) throw Object.assign(new Error("Post not found"), { status: 404 }); return b; },
    save: (x, bookmarks, bmBase) => api("PUT", "/api/blogs/" + x.id, { bookmarks, bmBase }), edit: id => `#/blog/${id}` },
};
// published site: a web-page material is shown as the page itself
function viewPageStatic(x) {
  const p = getP(x.pid);
  crumbs(`<a href="#/projects">Projects</a>`, `<a href="#/project/${x.pid}/materials">${esc(p ? p.name : "Project")}</a>`, esc(x.title));
  view().innerHTML = `<div class="row end" style="margin-bottom:10px"><a class="btn sm" href="${esc(x.url)}" target="_blank">Open full page ↗</a></div><iframe class="page-frame" src="${esc(x.url)}" title="${esc(x.title)}" style="width:100%;height:calc(100vh - 170px)"></iframe>`;
}
async function viewReader(type, id, bmId, opts) {
  const R = READERS[type]; if (!R) return viewHome();
  setNav(R.nav);
  let x; try { x = await R.get(id); } catch (e) { if (e.status !== 404) throw e; view().innerHTML = `<div class="empty"><b>Not found</b><a href="#/${R.nav}">Back</a></div>`; return; }
  if (type === "material" && x.kind !== "md") return STATIC ? viewPageStatic(x) : viewMaterial(x.pid, x.mid);   // a web page keeps its own page view
  if (type === "note" && !S.notes) await loadNotes();
  const col = type === "note" ? noteCol(x.collection) : null;
  const proj = type === "material" ? getP(x.pid) : null;
  const keepY = opts && opts.keep ? view().scrollTop : null;
  S.reader = { type, id, x, bms: (x.bookmarks || []).slice(), base: (x.bookmarks || []).map(b => b.id) };
  crumbs(...(type === "note" ? [`<a href="#/notes/all">Notes</a>`, ...(col ? [`<a href="#/notes/${col.id}">${esc(col.name)}</a>`] : [])]
    : type === "material" ? [`<a href="#/projects">Projects</a>`, `<a href="#/project/${x.pid}/materials">${esc(proj ? proj.name : "Project")}</a>`] : [`<a href="#/blogs">Blogs</a>`]), esc(x.title));
  let sib = [], k = -1;
  const mvs = type === "material" ? matVariants(x.pid, (S.mats[x.pid] || []).find(m => m.id === x.mid) || { id: x.mid }) : [];
  if (mvs.length > 1) localStorage.setItem("jayus-blog-lang", (mvs.find(m => m.id === x.mid) || {}).lang || "en");
  if (type === "material") { sib = matShown(x.pid).filter(m => m.kind === "md").map(m => ({ id: x.pid + "~" + m.id, title: m.name, g: matGroupOf(m) })); const g = matGroupOf(mvs.find(m => m.id === x.mid) || { id: x.mid }); k = sib.findIndex(m => m.g === g); }
  else if (type === "note") { sib = S.notes.notes.filter(n => n.collection === x.collection).sort(byOrder); k = sib.findIndex(n => n.id === x.id); }
  else { sib = S.blogs.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")); k = sib.findIndex(b => b.id === x.id); }
  const prev = k > 0 ? sib[k - 1] : null, next = k >= 0 && k < sib.length - 1 ? sib[k + 1] : null;
  const body = String(x.content || "").replace(/^\s*#\s+.*\n/, "");   // the title is shown above
  const refs = type === "blog" && (x.references || "").trim() ? `<h2 id="references">References</h2><ol class="refs">${x.references.split("\n").map(r => r.trim()).filter(Boolean).map(r => `<li>${MD.inline(r.replace(/^\[?\d+\]?[.)]?\s+/, ""))}</li>`).join("")}</ol>` : "";
  const hero = type === "blog" && x.cover ? `<figure class="rd-hero"><img src="${esc(/^assets\//.test(x.cover) ? AU(`/blog-assets/${x.id}/${x.cover.slice(7)}`) : x.cover)}" alt=""></figure>` : "";
  if (type === "blog" && blogVariants(x).length > 1) localStorage.setItem("jayus-blog-lang", x.lang || "en");
  const meta = type === "material" ? `${fmtDay(x.updated)} · <a href="#/project/${x.pid}/materials">${esc(proj ? proj.name : "Project")}</a> · Material` : type === "note" ? `${fmtDay(x.updated)}${col ? ` · <a href="#/notes/${col.id}">${esc(col.name)}</a>` : ""}` : `${fmtDay(x.date || x.updated)} · ${esc(x.category || "Post")}${x.published ? "" : ` · <span class="muted">Draft</span>`}`;
  const rdHref = n => type === "material" ? `#/material/${n.id.replace("~", "/")}` : `#/read/${type}/${n.id}`;
  const navCard = (n, label) => n ? `<a class="rd-nav" href="${rdHref(n)}"><small>${label}</small><b>${esc(n.title)}</b></a>` : "<span></span>";
  view().innerHTML = `<div class="reader">
    <aside class="rd-side"><div class="rd-sticky">
      <a class="rd-back" href="${type === "material" ? `#/project/${x.pid}/materials` : type === "note" ? (col ? "#/notes/" + col.id : "#/notes/all") : "#/blogs"}">← ${esc(type === "material" ? (proj ? proj.name : "Project") : type === "note" ? (col ? col.name : "Notes") : "Blog")}</a>
      <nav class="rd-toc" id="rdToc" aria-label="Contents"></nav>
      <div class="rd-bms" id="rdBms"></div></div></aside>
    <article class="rd-main">
      <p class="rd-meta">${meta}${type === "blog" ? langSwitch(x, v => `#/read/blog/${v.id}`) : type === "material" ? langSwitch(mvs.find(m => m.id === x.mid) || { id: x.mid }, v => `#/material/${x.pid}/${v.id}`, mvs) : ""}</p>
      <h1 class="rd-title">${esc(x.title)}</h1>
      ${type === "blog" && x.summary ? `<p class="rd-dek">${esc(x.summary)}</p>` : ""}
      <div class="rd-acts"><a class="btn sm" href="${R.edit(x.id)}">${ico("edit", 14)} Edit</a>
        <button class="btn sm" data-act="rd-export" data-fmt="md">${ico("dl", 14)} Markdown</button><button class="btn sm" data-act="rd-export" data-fmt="pdf">${ico("dl", 14)} PDF</button>
        ${type === "blog" && x.published ? `<a class="btn sm" href="/site/blog-posts/${x.published.slug}.html" target="_blank">View page ↗</a>` : ""}
        ${type === "material" && x.originalUrl ? `<a class="btn sm" href="${x.originalUrl}" target="_blank" title="The web page this note was converted from">Original page ↗</a>` : ""}</div>
      ${hero}
      <div class="prose rd-body" id="rdBody">${type === "material" ? mdM(body, x.pid, x.mid) : mdA(body, R.scope, x.id)}${refs}</div>
      <div class="rd-pn">${navCard(prev, "← Previous")}${navCard(next, "Next →")}</div>
    </article>
    <aside class="rd-notes" id="rdNotes" aria-label="Comments"></aside></div>
    <div class="rd-pop" id="rdPop" hidden role="toolbar" aria-label="Selection">
      ${hlQuick().map(c => `<button class="hl-dot" style="${hcs(c)}" data-act="hl-new" data-c="${c}" title="Highlight (${hlName(c)})" aria-label="Highlight ${hlName(c)}"></button>`).join("")}<button class="hl-more" data-act="hl-more" title="More colours" aria-label="More colours" aria-expanded="false">${ico("plus", 12)}</button>
      <span class="sep"></span><button data-act="hl-unsel" class="hl-unsel" hidden title="Remove the highlights in the selection">${ico("trash", 15)}<span>Remove</span></button><button data-act="hl-comment" title="Highlight and comment">${ico("chat", 15)}<span>Comment</span></button>
      <button data-act="bm-sel" title="Bookmark this passage">🔖<span>Bookmark</span></button>
    </div>`;
  const bodyEl = $("#rdBody");
  if ($("h1", bodyEl)) for (const h of $$("h1, h2, h3, h4, h5", bodyEl).reverse()) {
    const n = document.createElement("h" + (+h.tagName[1] + 1)); for (const a of h.attributes) n.setAttribute(a.name, a.value); n.innerHTML = h.innerHTML; h.replaceWith(n); }
  // headings: ids for the contents, and a bookmark button on each
  const heads = $$("h2, h3, h4", bodyEl);
  heads.forEach((h, i) => { if (!h.id) h.id = "s-" + i; h.insertAdjacentHTML("afterbegin", `<button class="bm-h" data-act="bm-heading" data-h="${h.id}" title="Bookmark this section" aria-label="Bookmark this section">🔖</button>`); });
  // contents: a section with sub-sections can be folded; what is folded is remembered per page
  const par = {}, kids = {}; const stack = [];
  for (const h of heads) { const l = +h.tagName[1]; while (stack.length && stack[stack.length - 1].l >= l) stack.pop();
    const up = stack.length ? stack[stack.length - 1].id : ""; par[h.id] = up; if (up) kids[up] = true; stack.push({ l, id: h.id }); }
  S.toc = { key: `jy.toc.${type}:${id}`, par, kids };
  const anyKids = Object.keys(kids).length > 0;
  $("#rdToc").innerHTML = heads.length ? `${anyKids ? `<div class="toc-top"><button class="toc-all" data-act="toc-all"></button></div>` : ""}${heads.map(h => `<div class="toc-r l${h.tagName[1]}${kids[h.id] ? " has-kids" : ""}" data-h="${h.id}">${kids[h.id] ? `<button class="toc-c" data-act="toc-fold" data-h="${h.id}" aria-label="Fold or unfold this section">${ico("caret", 11)}</button>` : ""}<a class="l${h.tagName[1]}" data-act="toc-go" data-h="${h.id}">${esc(h.textContent.replace(/^🔖/, "").trim())}</a></div>`).join("")}` : `<span class="tiny muted">No sections</span>`;
  tocApply();
  applyBookmarks();
  // follow the section being read: the last heading above the top quarter of the view
  let raf = 0, cur = "";
  const spy = () => { raf = 0; if (!document.body.contains(bodyEl)) return;
    const lim = view().getBoundingClientRect().top + view().clientHeight * 0.25;
    let id = heads.length ? heads[0].id : ""; for (const h of heads) { if (h.getBoundingClientRect().top <= lim) id = h.id; else break; }
    if (id === cur) return; cur = id; tocMark(id);
    const on = $("#rdToc a.on"), box = $(".rd-sticky");
    if (on && box) { const r = on.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top - b.top - b.height / 3; } };
  if (S.rdSpy) view().removeEventListener("scroll", S.rdSpy);
  S.rdSpy = () => { if (!raf) raf = requestAnimationFrame(spy); };
  view().addEventListener("scroll", S.rdSpy, { passive: true }); spy();
  // selecting text offers highlight / comment / bookmark; clicking a highlight opens its card
  $("#rdPop").onmousedown = e => e.preventDefault();
  view().addEventListener("scroll", () => { const pop = $("#rdPop"); if (pop && !pop.hidden) { const sel = getSelection(); if (!sel.rangeCount || !sel.toString().trim()) { pop.hidden = true; return; } const r = sel.getRangeAt(0).getBoundingClientRect(); pop.style.top = (r.top > 60 ? r.top - 48 : r.bottom + 10) + "px"; } }, { passive: true });
  bodyEl.onclick = e => {
    const mk = e.target.closest("mark.hl"); if (!mk || e.target.closest("a")) return;
    const sel = getSelection(); if (sel && sel.toString().trim()) return;
    hlCard(mk.dataset.bmid);
  };
  if (S.rdNotesRO) S.rdNotesRO.disconnect();
  S.rdNotesRO = new ResizeObserver(() => layoutNotes()); S.rdNotesRO.observe(bodyEl);
  bodyEl.onmouseup = () => setTimeout(() => {
    const sel = getSelection(), pop = $("#rdPop"); if (!pop) return;
    const t = sel && sel.toString().trim();
    if (!t || t.length < 3 || !bodyEl.contains(sel.anchorNode)) { pop.hidden = true; return; }
    const r = sel.getRangeAt(0).getBoundingClientRect();
    // selecting over existing highlights offers to remove them
    const rg = sel.getRangeAt(0); const hit = [...new Set($$("mark.hl", bodyEl).filter(m => rg.intersectsNode(m)).map(m => m.dataset.bmid))];
    const un = $(".hl-unsel", pop); un.hidden = !hit.length; un.dataset.ids = hit.join(",");
    $("span", un).textContent = hit.length > 1 ? `Remove ${hit.length}` : "Remove";
    hlPalClose(); pop.hidden = false; const w = pop.offsetWidth;
    pop.style.left = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)) + "px"; pop.style.top = (r.top > 60 ? r.top - 48 : r.bottom + 10) + "px";
  }, 0);
  const natural = img => { if (/pagefig-[^/]*\.png/i.test(img.src) && img.naturalWidth) img.style.width = img.naturalWidth / 2 + "px"; };
  $$("img", bodyEl).forEach(img => { if (img.complete) natural(img); else img.addEventListener("load", () => natural(img), { once: true }); });
  $$("img", bodyEl).forEach(img => {
    const fail = () => { const gh = /github\.com\/user-attachments|githubusercontent/.test(img.src);
      img.replaceWith(Object.assign(document.createElement("span"), { className: "img-missing", innerHTML: `🖼 Image unavailable${gh ? " (private GitHub attachment)" : ""}${type === "note" ? ` · <a data-act="rd-localize">Save web images</a>` : ""}` })); };
    if (img.complete && img.naturalWidth === 0 && img.src) fail(); else img.addEventListener("error", fail, { once: true });
  });
  typeset(bodyEl);
  if (bmId) setTimeout(() => goBookmark(bmId), 350); else view().scrollTop = keepY ?? 0;
  startReaderSync();
}
function scrollViewTo(el, offset = 0) {
  tblReveal(el);   // a target inside a paged table: turn to its page first
  const v = view(); const top = el.getBoundingClientRect().top - v.getBoundingClientRect().top + v.scrollTop - offset;
  v.scrollTo({ top: Math.max(0, top), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function renderBookmarkList() {
  const el = $("#rdBms"); if (!el) return; const R = S.reader;
  const bms = R.bms.filter(b => b.kind !== "highlight"), hls = R.bms.filter(b => b.kind === "highlight");
  const hlList = hls.length ? `<p class="rd-h" style="margin-top:14px">Highlights</p>${hls.map(b => `<div class="rd-bm hl-row${b._lost ? " lost" : ""}" data-bm="${b.id}"${b._lost ? ` title="This passage is no longer in the text; its comment is kept"` : ""}><i class="hl-dot" style="${hcs(b.color)}"></i><a data-act="bm-go" data-bm="${b.id}" title="${esc(b.comment || b.text)}">${b.comment ? `${ico("chat", 12)} ` : ""}${esc(b.comment || b.text)}</a><button class="x" data-act="hl-del" data-bm="${b.id}" title="Remove" aria-label="Remove highlight">✕</button></div>`).join("")}` : "";
  layoutNotes();
  el.innerHTML = (bms.length ? `<p class="rd-h">Bookmarks</p>${bms.map(b => `<div class="rd-bm" data-bm="${b.id}"><a data-act="bm-go" data-bm="${b.id}" title="${esc(b.text || b.anchor)}">${esc(b.name || b.text || b.anchor)}</a><button class="x" data-act="bm-rename" data-bm="${b.id}" title="Rename" aria-label="Rename bookmark">✎</button><button class="x" data-act="bm-del" data-bm="${b.id}" title="Remove" aria-label="Remove bookmark">✕</button></div>`).join("")}`
    : `<p class="rd-h">Bookmarks</p><p class="tiny muted" style="margin:0">Select text to highlight, comment or bookmark it; or hover a heading and click 🔖.</p>`) + hlList;
}
const rdBlocks = () => $$(RD_BLOCKS, $("#rdBody")).filter(e => !e.closest(".bm-h"));
// ---------------------------------------------------------------- anchoring passages
// A passage is stored as its text plus where it sat: the section heading above it (sec) and up to 40 characters
// before and after it in its paragraph (pre / post). When the note changes (an edit here, an agent, a re-import)
// the passage is found again by that context, not by paragraph number, so it neither drifts to another paragraph
// with the same words nor gets lost when paragraphs are added above it. Matching ignores whitespace differences
// and runs across links, bold, code…; each text node it touches gets its own <mark>.
const normWs = t => String(t || "").replace(/\s+/g, " ").trim();
function blockText(block) {
  const map = []; let norm = "";
  const w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest("mjx-container, .katex, .bm-h, script, style") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  let n;
  while ((n = w.nextNode())) for (let i = 0; i < n.data.length; i++) {
    const ch = /\s/.test(n.data[i]) ? " " : n.data[i];
    if (ch === " " && (norm.endsWith(" ") || !norm)) continue;
    norm += ch; map.push([n, i]);
  }
  return { norm, map };
}
function sectionOf(el) {
  const body = $("#rdBody"); let h = null;
  for (const x of $$("h1, h2, h3, h4, h5", body)) { if (x === el || (x.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) h = x; else break; }
  return h ? normWs(h.textContent.replace(/^🔖/, "")) : "";
}
// every place the passage occurs, scored by how well its surroundings match what was saved
function findPassage(b) {
  const text = normWs(b.text); if (!text) return null;
  const blocks = rdBlocks(); const legacy = b.sec == null && b.pre == null;
  let best = null;
  blocks.forEach((blk, idx) => {
    const t = blockText(blk); let at = t.norm.indexOf(text);
    while (at >= 0) {
      const before = t.norm.slice(Math.max(0, at - 40), at).trimStart(), after = t.norm.slice(at + text.length, at + text.length + 40).trimEnd();
      let score = 0;
      if (!legacy) {
        if (b.sec && sectionOf(blk) === b.sec) score += 4;
        if (b.pre != null && before.endsWith(b.pre.slice(-20))) score += b.pre ? 2 : 1;
        if (b.post != null && after.startsWith(b.post.slice(0, 20))) score += b.post ? 2 : 1;
      } else if (idx === b.block) score += 3;   // old records: their saved paragraph number still counts most
      score -= Math.abs(idx - (b.block ?? idx)) / 100000;
      if (!best || score > best.score) best = { blk, idx, at, t, score, before, after };
      at = t.norm.indexOf(text, at + 1);
    }
  });
  return best;
}
function markText(block, text, id, b = {}, found) {
  const cls = b.kind === "highlight" ? `bm-mark hl${b.comment ? " has-note" : ""}` : "bm-mark";
  const t = found ? found.t : blockText(block); const want = normWs(text);
  const at = found ? found.at : t.norm.indexOf(want);
  if (at < 0) return null;
  const end = at + want.length - 1;
  const parts = new Map();   // text node -> [from, to)
  for (let k = at; k <= end; k++) { const [node, off] = t.map[k]; const q = parts.get(node); q ? (q[1] = off + 1) : parts.set(node, [off, off + 1]); }
  const marks = [];
  for (const [node, [a, z]] of [...parts].reverse()) {
    const r = document.createRange(); r.setStart(node, a); r.setEnd(node, z);
    const m = document.createElement("mark"); m.className = cls; m.dataset.bmid = id; if (b.kind === "highlight") m.style.setProperty("--hc", hlHex(b.color)); r.surroundContents(m); marks.unshift(m);
  }
  if (marks.length) marks[marks.length - 1].classList.add("end");
  return marks[0] || null;
}
// place one saved passage; returns true when its stored context had to be filled in or corrected
function placeOne(b) {
  const body = $("#rdBody");
  if (b.type === "heading") { const h = body.querySelector("#" + CSS.escape(b.anchor)) || body.querySelector("#h-" + CSS.escape(b.anchor)); if (h) { h.classList.add("bm-on"); h.dataset.bmid = b.id; } b._lost = !h; return false; }
  const f = findPassage(b);
  if (!f) { b._lost = true; return false; }
  b._lost = false; markText(f.blk, b.text, b.id, b, f);
  const sec = sectionOf(f.blk), pre = f.before, post = f.after;
  const changed = b.sec !== sec || b.pre !== pre || b.post !== post || b.block !== f.idx;
  Object.assign(b, { sec, pre, post, block: f.idx });
  return changed;
}
function applyBookmarks() {
  const body = $("#rdBody"); if (!body) return;
  let changed = false;
  for (const b of S.reader.bms) changed = placeOne(b) || changed;
  renderBookmarkList();
  if (changed) saveBookmarks({ quiet: true }).catch(() => {});   // keep the refreshed context so the next edit can't move them
}
function unmark(id) {
  for (const el of $$(`[data-bmid="${id}"]`, $("#rdBody"))) {
    if (el.tagName === "MARK") { const par = el.parentNode; el.replaceWith(...el.childNodes); par.normalize(); } else { el.classList.remove("bm-on", "bm-block"); delete el.dataset.bmid; }
  }
}
// ---------------------------------------------------------------- contents folding (reader)
const tocFolded = () => { try { return new Set(JSON.parse(localStorage.getItem(S.toc.key)) || []); } catch { return new Set(); } };
function tocApply() {
  const T = S.toc; if (!T) return; const f = tocFolded();
  const hidden = id => { for (let p = T.par[id]; p; p = T.par[p]) if (f.has(p)) return true; return false; };
  $$("#rdToc .toc-r").forEach(r => { const id = r.dataset.h; r.hidden = hidden(id);
    const c = $(".toc-c", r); if (c) { const open = !f.has(id); r.classList.toggle("folded", !open); c.setAttribute("aria-expanded", open); c.title = open ? "Fold" : "Unfold"; } });
  const all = $("#rdToc .toc-all"); if (all) { const some = Object.keys(T.kids).some(k => !f.has(k)); all.dataset.fold = some ? "1" : ""; all.textContent = some ? "Fold all" : "Unfold all"; }
  tocMark(T.cur || null);
}
// the section being read is marked; when it sits inside a folded section, that section is marked instead
function tocMark(id) {
  if (!S.toc) return; S.toc.cur = id; $$("#rdToc a").forEach(a => a.classList.remove("on", "on-in")); if (!id) return;
  let row = $(`#rdToc .toc-r[data-h="${CSS.escape(id)}"]`), deep = false;
  while (row && row.hidden) { deep = true; const p = S.toc.par[row.dataset.h]; row = p && $(`#rdToc .toc-r[data-h="${CSS.escape(p)}"]`); }
  const a = row && $("a", row); if (!a) return; a.classList.add("on"); if (deep) a.classList.add("on-in");
  const box = $(".rd-sticky");
  if (box) { const r = a.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += r.top - b.top - b.height / 3; }
}
function tocSave(f) { localStorage.setItem(S.toc.key, JSON.stringify([...f])); tocApply(); }
// ---------------------------------------------------------------- image zoom (reader)
// Clicking a picture in a blog / note / material opens it over the page, fitted to the screen. A picture larger than
// the screen can be clicked again to see it at full size (drag or scroll to look around); ← → step through the
// page's pictures; Esc, the ✕ or a click on the backdrop closes.
const zoomable = img => img.isConnected && !img.closest("a[href]") && img.naturalWidth > 0;
function closeZoom() { const z = $("#zoom"); if (!z) return; z.remove(); document.documentElement.classList.remove("zoom-open"); }
function openZoom(img) {
  closeZoom();
  const all = $$(".rd-main .rd-hero img, #rdBody img").filter(zoomable); let i = Math.max(0, all.indexOf(img));
  const z = document.createElement("div"); z.className = "zoom"; z.id = "zoom";
  z.setAttribute("role", "dialog"); z.setAttribute("aria-modal", "true"); z.setAttribute("aria-label", "Image");
  z.innerHTML = `<div class="zoom-stage"><img alt=""></div><p class="zoom-cap" hidden></p>
    <button class="zoom-x" data-z="close" title="Close (Esc)" aria-label="Close">✕</button>
    ${all.length > 1 ? `<button class="zoom-nav prev" data-z="prev" title="Previous (←)" aria-label="Previous image">‹</button><button class="zoom-nav next" data-z="next" title="Next (→)" aria-label="Next image">›</button><span class="zoom-n"></span>` : ""}`;
  const stage = $(".zoom-stage", z), im = $("img", stage), cap = $(".zoom-cap", z);
  const big = () => im.naturalWidth > im.clientWidth + 2 || im.naturalHeight > im.clientHeight + 2;   // shown smaller than it is
  const full = on => { z.classList.toggle("full", on); stage.scrollTo(on ? { left: (stage.scrollWidth - stage.clientWidth) / 2, top: 0 } : { left: 0, top: 0 }); };
  const show = k => {
    i = (k + all.length) % all.length; const src = all[i];
    z.classList.remove("full"); im.src = src.currentSrc || src.src; im.alt = src.alt || "";
    const fc = src.closest("figure") && $("figcaption", src.closest("figure"));
    const text = (fc ? fc.textContent : src.alt || src.title || "").trim(); cap.textContent = text; cap.hidden = !text;
    const n = $(".zoom-n", z); if (n) n.textContent = `${i + 1} / ${all.length}`;
    const upd = () => requestAnimationFrame(() => z.classList.toggle("can-full", big())); im.complete ? upd() : im.addEventListener("load", upd, { once: true });
  };
  z._step = d => show(i + d);
  // drag to pan at full size; a drag does not count as a click
  let drag = null, moved = false;
  stage.addEventListener("pointerdown", e => { moved = false; if (!z.classList.contains("full") || e.button) return; drag = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop }; stage.setPointerCapture(e.pointerId); e.preventDefault(); });
  stage.addEventListener("pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; stage.scrollLeft = drag.l - dx; stage.scrollTop = drag.t - dy; });
  stage.addEventListener("pointerup", () => { drag = null; });
  z.addEventListener("click", e => {
    if (moved) { moved = false; return; }
    const act = e.target.closest("[data-z]"); if (act) { const a = act.dataset.z; if (a === "close") closeZoom(); else show(i + (a === "prev" ? -1 : 1)); return; }
    if (e.target === im) { if (z.classList.contains("full")) full(false); else if (big()) full(true); else closeZoom(); return; }
    closeZoom();
  });
  document.body.appendChild(z); document.documentElement.classList.add("zoom-open"); show(i); $(".zoom-x", z).focus({ preventScroll: true });
}
document.addEventListener("click", e => {
  const img = e.target.closest && e.target.closest(".rd-main .rd-hero img, #rdBody img"); if (!img || !zoomable(img)) return;
  const sel = getSelection(); if (sel && sel.toString().trim()) return;
  e.preventDefault(); openZoom(img);
});
window.addEventListener("hashchange", closeZoom);
// ---------------------------------------------------------------- highlights + comments (reader)
// A highlight is a bookmark record with kind "highlight", a colour and an optional comment; it is stored with the
// blog / note / material like the bookmarks. Comments show in the right margin when there is room, and in the
// highlight's card (click it) otherwise.
// colours are a preset name or a "#rrggbb" picked with the custom picker; the four quick ones sit in the selection
// toolbar, the rest (and recently picked custom ones) open under the +
const HL_PAL = { yellow: "#facc15", orange: "#fb923c", red: "#ef4444", pink: "#f472b6", purple: "#c084fc", indigo: "#818cf8",
  blue: "#60a5fa", cyan: "#22d3ee", teal: "#2dd4bf", green: "#4ade80", lime: "#a3e635", gray: "#a8a29e" };
const hlHex = c => HL_PAL[c] || (/^#[0-9a-f]{6}$/i.test(c || "") ? c.toLowerCase() : HL_PAL.yellow);
const hlName = c => HL_PAL[c] ? c : hlHex(c);
const hcs = c => `--hc:${hlHex(c)}`;
const hlRecent = () => { try { return (JSON.parse(localStorage.getItem("jy.hlRecent")) || []).filter(c => /^#[0-9a-f]{6}$/.test(c)).slice(0, 6); } catch { return []; } };
const hlQuick = () => ["yellow", "red", "green", "blue", "pink"];
function hlRemember(c) {   // a custom colour goes to the front of the recent row
  if (HL_PAL[c]) return; const r = [c, ...hlRecent().filter(x => x !== c)].slice(0, 6); localStorage.setItem("jy.hlRecent", JSON.stringify(r));
}
// the full palette: presets, recent custom colours, then the system colour picker
function hlPalette(act, cur) {
  const dot = c => `<button class="hl-dot${cur && hlHex(cur) === hlHex(c) ? " on" : ""}" style="${hcs(c)}" data-act="${act}" data-c="${c}" title="${hlName(c)}" aria-label="${hlName(c)}"></button>`;
  const rec = hlRecent().filter(c => !Object.values(HL_PAL).includes(c));
  return `<div class="hl-pal" role="group" aria-label="Highlight colours">${Object.keys(HL_PAL).map(dot).join("")}${rec.map(dot).join("")}
    <label class="hl-dot hl-custom" title="Custom colour…" aria-label="Custom colour"><input type="color" data-hl-pick="${act}" value="${hlHex(cur || (rec[0] || "#facc15"))}"></label></div>`;
}
function hlPalClose() { const pop = $("#rdPop"); if (!pop) return; const pal = $(".hl-pal", pop); if (pal) pal.remove(); const mo = $(".hl-more", pop); if (mo) { mo.classList.remove("open"); mo.setAttribute("aria-expanded", "false"); } }
function selRecord(extra) {
  const sel = getSelection(); const pop = $("#rdPop"); if (pop) { pop.hidden = true; hlPalClose(); }
  const text = sel && sel.toString().replace(/\s+/g, " ").trim().slice(0, 2000); if (!text) return null;
  let node = sel.anchorNode; if (node && node.nodeType === 3) node = node.parentElement;
  const blk = node && node.closest(RD_BLOCKS); const blocks = rdBlocks();
  const b = { id: uid("bm"), type: "text", text, block: blk ? blocks.indexOf(blk) : null, name: "", created: new Date().toISOString(), ...extra };
  if (blk) {   // where in the paragraph the selection starts, so the right occurrence is marked and remembered
    const r0 = document.createRange(); r0.setStart(blk, 0); const rr = sel.getRangeAt(0); r0.setEnd(rr.startContainer, rr.startOffset);
    const lead = normWs(r0.toString()).length; const t = blockText(blk);
    let at = t.norm.indexOf(text, Math.max(0, lead - 2)); if (at < 0) at = t.norm.indexOf(text);
    if (at >= 0) Object.assign(b, { sec: sectionOf(blk), pre: t.norm.slice(Math.max(0, at - 40), at).trimStart(), post: t.norm.slice(at + text.length, at + text.length + 40).trimEnd() });
    sel.removeAllRanges(); S.reader.bms.push(b);
    if (at >= 0) markText(blk, text, b.id, b, { t, at }); else b._lost = true;
  } else { sel.removeAllRanges(); S.reader.bms.push(b); }
  return b;
}
function restyleHl(b) {
  for (const m of $$(`mark[data-bmid="${b.id}"]`, $("#rdBody"))) {
    m.className = `bm-mark hl${b.comment ? " has-note" : ""}${m.classList.contains("end") ? " end" : ""}`; m.style.setProperty("--hc", hlHex(b.color));
  }
}
function closeHlCard() { const c = $("#rdCard"); if (c) c.remove(); }
function hlCard(id, editing = false) {
  closeHlCard();
  const R = S.reader; const b = R.bms.find(y => y.id === id); const mk = $(`#rdBody mark[data-bmid="${CSS.escape(id)}"]`); if (!b || !mk) return;
  const host = $(".rd-main"); const marks = $$(`#rdBody mark[data-bmid="${CSS.escape(id)}"]`); const last = marks[marks.length - 1];
  const hr = host.getBoundingClientRect(), r = last.getBoundingClientRect();
  const c = document.createElement("div"); c.className = "rd-card"; c.id = "rdCard"; c.dataset.bm = id;
  const draw = () => {
    const typed = $(".rc-in", c) ? $(".rc-in", c).value : null;   // redrawing (palette open/close) keeps an unsaved comment
    const quick = hlQuick(); const curIn = quick.some(k => hlHex(k) === hlHex(b.color));
    c.innerHTML = `<div class="rc-top">${quick.map(k => `<button class="hl-dot${hlHex(b.color) === hlHex(k) ? " on" : ""}" style="${hcs(k)}" data-act="hl-color" data-c="${k}" aria-label="${hlName(k)}" title="${hlName(k)}"></button>`).join("")}${curIn ? "" : `<button class="hl-dot on" style="${hcs(b.color)}" data-act="hl-color" data-c="${b.color}" title="${hlName(b.color)}" aria-label="${hlName(b.color)}"></button>`}<button class="hl-more${c._pal ? " open" : ""}" data-act="hl-more" title="More colours" aria-label="More colours" aria-expanded="${!!c._pal}">${ico("plus", 12)}</button><span class="grow"></span>
      ${editing ? "" : `<button class="icon-btn sm" data-act="hl-edit" title="${b.comment ? "Edit comment" : "Add a comment"}">${ico("chat", 14)}</button>`}<button class="btn sm rc-rm" data-act="hl-del" data-bm="${id}" title="Remove this highlight${b.comment ? " and its comment" : ""}">${ico("trash", 13)} Remove</button></div>
      ${c._pal ? hlPalette("hl-color", b.color) : ""}
      ${editing ? `<textarea class="rc-in" rows="3" placeholder="Comment… (⌘↵ to save)">${esc(b.comment || "")}</textarea><div class="rc-f"><button class="btn sm" data-act="hl-cancel">Cancel</button><button class="btn sm primary" data-act="hl-save">Save</button></div>`
        : b.comment ? `<div class="rc-note prose">${MD.inline(b.comment)}</div>` : ""}`;
    if (editing) { const t = $(".rc-in", c); if (typed !== null) t.value = typed; t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length);
      t.onkeydown = e => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); hlSave(); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeHlCard(); } }; }
  };
  c._edit = v => { editing = v; draw(); }; c._draw = draw;
  // placed under the passage before anything inside it takes focus: focusing it while it still sat at the end of
  // the article made the page jump to the bottom
  c.style.top = (r.bottom - hr.top + 8) + "px"; c.style.visibility = "hidden";
  host.appendChild(c);
  c.style.left = Math.min(Math.max(0, r.left - hr.left - 20), host.clientWidth - c.offsetWidth) + "px";
  c.style.visibility = ""; draw();
}
async function hlSave() {
  const c = $("#rdCard"); if (!c) return; const b = S.reader.bms.find(y => y.id === c.dataset.bm); if (!b) return;
  b.comment = $(".rc-in", c).value.trim(); restyleHl(b); await saveBookmarks(); c._edit(false); if (!b.comment) closeHlCard();
}
async function hlSetColor(col, save = true) {
  const c = $("#rdCard"); const b = c && S.reader.bms.find(y => y.id === c.dataset.bm); if (!b) return;
  b.color = col; restyleHl(b); layoutNotes();
  $$(".hl-dot[data-c]", c).forEach(d => d.classList.toggle("on", hlHex(d.dataset.c) === hlHex(col)));
  if (save) { hlRemember(col); if (c._draw) c._draw(); await saveBookmarks(); }
}
// the system colour picker: in the toolbar it takes the selection with it (the picker steals focus, so the range is
// kept and put back); in a highlight's card it previews while dragging and saves when closed
document.addEventListener("pointerdown", e => { const i = e.target.closest && e.target.closest("input[data-hl-pick]"); const sel = getSelection();
  if (i && i.dataset.hlPick === "hl-new" && sel.rangeCount) S.hlRange = sel.getRangeAt(0).cloneRange(); }, true);
document.addEventListener("input", e => { const i = e.target; if (i.dataset && i.dataset.hlPick === "hl-color") hlSetColor(i.value, false); });
document.addEventListener("change", async e => {
  const i = e.target; if (!i.dataset || !i.dataset.hlPick) return; const col = i.value.toLowerCase();
  try {
    if (i.dataset.hlPick === "hl-color") { await hlSetColor(col); return; }
    const sel = getSelection(); if (S.hlRange && !sel.toString().trim()) { sel.removeAllRanges(); sel.addRange(S.hlRange); } S.hlRange = null;
    if (!selRecord({ kind: "highlight", color: col, comment: "" })) return; hlRemember(col); await saveBookmarks();
  } catch (er) { toast(er.message, true); }
});
// comments in the right margin, next to their passage, pushed down so they never overlap
function layoutNotes() {
  const col = $("#rdNotes"), body = $("#rdBody"); if (!col || !body || !S.reader) return;
  const items = S.reader.bms.filter(b => b.kind === "highlight" && b.comment).map(b => ({ b, el: $(`mark[data-bmid="${CSS.escape(b.id)}"]`, body) })).filter(x => x.el);
  const room = col.clientWidth >= 180 && getComputedStyle(col).display !== "none";
  $(".reader").classList.toggle("notes-in-margin", room);
  if (!room) { col.innerHTML = ""; return; }
  const top0 = col.getBoundingClientRect().top;
  items.forEach(x => { x.y = x.el.getBoundingClientRect().top - top0; }); items.sort((a, b) => a.y - b.y);
  col.innerHTML = items.map(({ b }) => `<button class="rd-note" style="${hcs(b.color)}" data-act="hl-open" data-bm="${b.id}" title="${esc(b.text)}">${MD.inline(b.comment)}</button>`).join("");
  let bottom = 0;
  $$(".rd-note", col).forEach((n, i) => { const y = Math.max(items[i].y - 4, bottom); n.style.top = y + "px"; bottom = y + n.offsetHeight + 8; });
}
// saves send the ids this page started from, so the server merges in passages added elsewhere meanwhile instead of
// dropping them; any that arrive this way are placed right away
async function saveBookmarks() {
  const R = S.reader; const local = new Set(R.bms.map(b => b.id));
  const clean = R.bms.map(({ _lost, ...b }) => b);
  const r = await READERS[R.type].save(R.x, clean, R.base);
  if (S.reader !== R) return;
  const lost = new Map(R.bms.map(b => [b.id, b._lost]));
  R.bms = (r.bookmarks || clean).map(b => ({ ...b, _lost: lost.get(b.id) })); R.base = R.bms.map(b => b.id); R.x.bookmarks = R.bms;
  for (const b of R.bms) if (!local.has(b.id)) placeOne(b);
  renderBookmarkList();
  if (S.notes && R.type === "note") { const n = S.notes.notes.find(y => y.id === R.x.id); if (n) n.bookmarks = R.bms; }
}
// the open reader follows changes made elsewhere (an agent editing the file, another tab): checked every 15 s and
// when the window regains focus; the page re-renders in place, keeping the scroll position
function startReaderSync() {
  clearInterval(S.rdSync);
  const R = S.reader; if (!R) return;
  const sig = x => (x.content || "") + "\u0000" + (x.bookmarks || []).map(b => b.id + (b.comment || "") + (b.color || "")).join(",");
  const check = async () => {
    if (S.reader !== R || document.hidden || $("#rdCard") || !$("#rdPop")?.hidden || (getSelection() + "").trim()) return;
    let x; try { x = await READERS[R.type].get(R.id); } catch { return; }
    if (S.reader !== R || sig(x) === sig({ content: R.x.content, bookmarks: R.bms })) return;   // compared with what this page shows now
    const textChanged = (x.content || "") !== (R.x.content || "");
    await viewReader(R.type, R.id, null, { keep: true });
    if (textChanged) toast("Updated: this page was changed elsewhere");
  };
  S.rdSync = setInterval(check, 15000);
  S.rdSyncFocus = check;
}
addEventListener("focus", () => { if (S.rdSyncFocus && S.reader && /^#\/(read\/|material\/[^/]+\/[^/]+\/?$)/.test(location.hash)) S.rdSyncFocus(); });
addEventListener("hashchange", () => { if (!/^#\/(read\/|material\/[^/]+\/[^/]+\/?$)/.test(location.hash)) { clearInterval(S.rdSync); S.rdSyncFocus = null; } });
function goBookmark(id) {
  const el = $(`#rdBody [data-bmid="${CSS.escape(id)}"]`);
  if (!el) { const b = S.reader && S.reader.bms.find(y => y.id === id); return toast(b && b.comment ? `Passage no longer in the text. Comment: ${b.comment.slice(0, 120)}` : "That passage is no longer in the text", true); }
  scrollViewTo(el, view().clientHeight / 3); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
}

// ---------------------------------------------------------------- SLIDES
async function viewSlides() {
  setNav("slides"); crumbs("Slides");
  [S.decks] = await Promise.all([api("GET", "/api/decks"), loadPubVis()]);
  // one card per project (the server lists only its deck); a blog post's decks, one per language, share a card
  const KIND = { designed: "Designed", linked: "Linked", instant: "Instant", blog: "", other: "" };
  // the same order as a project's Slides tab: your linked deck, then the one made from project data, then the agent's
  const RANK = { linked: 0, instant: 1, designed: 2, blog: 3, other: 4 };
  const groups = new Map();
  for (const d of S.decks) { const k = d.owner ? d.owner.type + ":" + d.owner.id : "deck:" + d.name; groups.set(k, [...(groups.get(k) || []), d]); }
  const cards = [...groups.values()].map(list => list.sort((a, b) => RANK[a.kind] - RANK[b.kind] || (a.label ? 1 : 0) - (b.label ? 1 : 0) || (a.owner && a.owner.type === "project" && a.owner.lang ? (a.owner.lang === "en" ? -1 : b.owner.lang === "en" ? 1 : 0) : 0) || (b.updated || "").localeCompare(a.updated || "")))
    .sort((a, b) => (b[0].updated || "").localeCompare(a[0].updated || ""));
  // a labelled linked deck (e.g. "2.5 min") sits next to the project's main linked deck, which is then the "Full" one
  const label = (d, list = []) => d.label ? d.label : d.kind === "linked" && list.some(x => x.label) ? "Full"
    : d.owner && d.owner.lang ? (LANG_NAMES[d.owner.lang] || d.owner.lang) : d.kind === "blog" ? "Deck" : KIND[d.kind] || "Deck";
  S.deckSel = S.deckSel || {};
  const card = (list, gi) => {
    const d = list.find(x => x.name === S.deckSel[gi]) || list[0]; const o = d.owner;
    const title = o && o.name ? (o.type === "blog" ? o.name : o.name) : d.title.replace(/ · JaYus$/, "");
    const where = o ? (o.type === "project" ? `<a href="#/project/${o.id}/slides">${esc(o.icon || "")} ${esc(o.name || "project")}</a>` : `<a href="#/read/blog/${o.post}">blog post</a>`) : "";
    return `<div class="card deck" data-gi="${gi}"><div class="thumb" data-act="present" data-url="${d.url}"><iframe src="${d.url}" tabindex="-1" loading="lazy"></iframe><div class="play"><span>▶</span></div></div>
      <div class="info"><h4 title="${esc(d.title)}">${esc(title)}</h4>
        ${list.length > 1 ? `<div class="seg deck-ver" role="tablist">${list.map(x => `<button class="${x === d ? "on" : ""}" data-act="deck-ver" data-gi="${gi}" data-name="${x.name}" title="${esc(x.title)}">${esc(label(x, list))}<small>${x.slides}</small></button>`).join("")}</div>` : ""}
        <div class="row between"><span class="tiny muted">${d.missing ? `<span style="color:var(--rose)">folder missing</span>` : `${d.slides} slides`} · ${ago(d.updated)}${list.length < 2 && label(d) ? " · " + esc(label(d).toLowerCase()) : ""}${where ? " · " + where : ""}</span>
        <div class="row" style="gap:4px">${visPicker("deck:" + d.name)}<a class="icon-btn sm" href="${d.url}" target="_blank" title="Open">${ico("link")}</a>${d.external ? "" : `<button class="icon-btn sm" data-act="deck-del" data-name="${d.name}" title="Delete this version">${ico("trash")}</button>`}</div></div></div></div>`;
  };
  view().innerHTML = `<div class="pagebar"></div><div class="decks">${cards.map(card).join("") || `<div class="empty">No decks</div>`}</div>`;
  fitThumbs();
}

// ---------------------------------------------------------------- AGENTS / CHAT
async function viewAgents(sub) {
  setNav("agents");
  if (sub === "jobs") return viewJobs();
  crumbs(`<a href="#/agents">Agents</a>`, "Chats");
  await loadChats();
  let id = sub || (S.chats[0] && S.chats[0].id);
  view().innerHTML = `<div class="chat-layout"><div class="card chat-list"><div class="row" style="padding:4px 4px 10px"><button class="btn primary sm grow" data-act="chat-new">＋ New chat</button><a class="btn sm" href="#/agents/jobs">Jobs</a></div>
    ${S.chats.map(c => `<a href="#/agents/${c.id}" class="${c.id === id ? "on" : ""}"><b>${esc(c.title)}</b><small>${c.agent} · ${c.count} msg · ${ago(c.updated)}</small><button class="icon-btn sm chat-del" data-act="chat-del" data-id="${c.id}" title="Delete chat">${ico("trash")}</button></a>`).join("") || `<p class="muted small" style="padding:10px">No chats yet.</p>`}</div>
    <div class="card chat" id="mainChat"></div></div>`;
  if (!id) { const c = await api("POST", "/api/chats", {}); id = c.id; await loadChats(); }
  mountChat($("#mainChat"), id);
}
async function viewJobs() {
  crumbs(`<a href="#/agents">Agents</a>`, "Jobs");
  S.jobs = await api("GET", "/api/jobs");
  view().innerHTML = `<div class="pagebar"><div class="row"><a class="btn" href="#/agents">Chats</a><button class="btn primary" data-act="task-new">✦ New task</button></div></div>
  <div class="stack" style="gap:8px">${S.jobs.map(j => `<div class="row jobrow" style="flex-wrap:nowrap"><div class="grow">${jobRow(j)}</div><button class="icon-btn sm" data-act="job-del" data-id="${j.id}" title="Delete log">${ico("trash")}</button></div>`).join("") || `<div class="empty"><b>No jobs yet</b></div>`}</div>`;
}

const CHAT_STREAMS = new WeakMap();
const fmtBytes = n => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(0) + " KB" : (n / 1048576).toFixed(1) + " MB";
async function mountChat(el, chatId, { compact } = {}) {
  let c;
  try { c = await api("GET", "/api/chats/" + chatId); }
  catch (e) { if (e.status !== 404) throw e; el.innerHTML = `<div class="empty"><b>This chat no longer exists</b><a href="#/agents">Back to chats</a></div>`; return; }
  const cwds = [...new Set([S.state.config.projectsRoot, ...S.projects.flatMap(p => p.paths || [])])];
  const ctxLabel = c.context ? ctxName(c.context) : "";
  el.innerHTML = `<div class="chat-h">
      ${compact ? "" : `<input type="text" value="${esc(c.title)}" data-ch="chat-title" style="flex:1;min-width:140px;font-weight:700">`}
      <select data-ch="chat-agent">${agentOptions(c.agent)}</select>
      <select data-ch="chat-mode" title="Permissions">${Object.entries(S.state.modes).map(([k, l]) => `<option value="${k}"${c.mode === k ? " selected" : ""}>${l}</option>`).join("")}</select>
      <input type="text" list="cwdList" value="${esc(c.cwd)}" data-ch="chat-cwd" title="Working directory" style="flex:1;min-width:160px;font-family:var(--mono);font-size:12px">
      <datalist id="cwdList">${cwds.map(d => `<option value="${esc(d)}">`).join("")}</datalist>
      ${ctxLabel ? `<span class="chip">📎 ${esc(ctxLabel)}</span>` : ""}
      ${Object.keys(c.sessions || {}).length ? `<span class="chip" title="Size of the agent's saved transcript on disk (screenshots and file reads make it grow). The agent compacts its own context, so a big file is not a big prompt.">Session ${fmtBytes(c.sessionBytes || 0)}</span><button class="btn sm ghost" data-act="chat-reset" title="Start a new agent session for this chat (messages stay here)">↺ New session</button>` : ""}
    </div>
    <div class="msgs"></div>
    <form class="composer"><textarea rows="2" placeholder="Message ${esc(agentName(c.agent))}…"></textarea><button class="btn primary">Send</button></form>`;
  el.dataset.chat = chatId;
  const msgs = $(".msgs", el);
  const renderMsg = m => m.role === "note" ? `<div class="msg note">${esc(m.text)}</div>` : m.role === "user" ? `<div class="msg user">${esc(m.text)}</div>`
    : `<div class="msg assistant" data-job="${m.jobId || ""}"><div class="who">${esc(agentName(m.agent || c.agent))}${m.cost ? ` · $${m.cost.toFixed(3)}` : ""}${m.status === "error" ? ` · <span style="color:var(--rose)">error</span>` : ""}${m.status === "stopped" ? ` · <span class="muted">stopped</span>` : ""}</div>${(m.tools || []).length ? `<details class="tools"><summary class="tiny muted" style="cursor:pointer">${m.tools.length} tool call${m.tools.length > 1 ? "s" : ""}</summary>${m.tools.map(t => `<div>${esc(t)}</div>`).join("")}</details>` : ""}<div class="bubble prose">${m.pending ? `<span class="typing"></span>` : m.text ? md(m.text) : `<span class="muted">${m.status === "stopped" ? "(stopped before replying)" : "(no reply)"}</span>`}</div></div>`;
  msgs.innerHTML = c.messages.map(renderMsg).join("") || `<div class="chat-hello">✦</div>`;
  msgs.scrollTop = msgs.scrollHeight;
  typeset(msgs);
  const attach = (jobId, node) => {
    let text = ""; const tools = document.createElement("div"); tools.className = "tools";
    node.insertBefore(tools, $(".bubble", node));
    const bubble = $(".bubble", node);
    let raf = 0;
    const es = streamJob(jobId, {
      onEvent: ev => {
        if (ev.t === "text") { text += ev.text; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { bubble.innerHTML = md(text) + `<span class="typing"></span>`; msgs.scrollTop = msgs.scrollHeight; }); }
        else if (ev.t === "tool") { tools.insertAdjacentHTML("beforeend", `<div>${esc(ev.name)}: ${esc(ev.detail || "")}</div>`); msgs.scrollTop = msgs.scrollHeight; }
        else if (ev.t === "error") tools.insertAdjacentHTML("beforeend", `<div class="err">${esc(ev.text)}</div>`);
      },
      onDone: ev => { cancelAnimationFrame(raf); if (jobId === current) setBusy(false);
        bubble.innerHTML = text ? md(text) : `<span class="muted">${ev.cancelled ? "(stopped before replying)" : ev.ok ? "(no reply)" : "⚠️ The agent stopped with an error (see above)."}</span>`; typeset(bubble);
        if (ev.cancelled) $(".who", node).insertAdjacentHTML("beforeend", ` · <span class="muted">stopped</span>`);
        if (ev.cost) $(".who", node).insertAdjacentText("beforeend", ` · $${ev.cost.toFixed(3)}`); },
    });
    const prev = CHAT_STREAMS.get(el); CHAT_STREAMS.set(el, [...(prev || []), es]);
  };
  const form = $(".composer", el), ta = $("textarea", form);
  ta.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  ta.oninput = () => { ta.style.height = "auto"; ta.style.height = Math.min(220, ta.scrollHeight) + "px"; };
  const btn = $("button", form);
  let current = null, stopping = false;   // the job whose reply is streaming now
  const idleHint = ta.placeholder;
  // while a reply streams the button stops it; typing turns it into "Stop & send" (Enter does the same)
  const paint = () => { const busy = !!el.dataset.busy, t = ta.value.trim();
    btn.disabled = stopping; btn.classList.toggle("danger", busy && !t); btn.classList.toggle("primary", !busy || !!t);
    btn.textContent = stopping ? "Stopping…" : busy ? (t ? "Stop & send" : "■ Stop") : "Send";
    btn.title = busy ? (t ? "Stop the current reply and send this message" : "Stop the current reply") : "";
    ta.placeholder = busy ? "Type to interrupt: Enter stops the reply and sends this" : idleHint; };
  const setBusy = b => { el.dataset.busy = b ? "1" : ""; if (!b) current = null; paint(); };
  const stop = guard(async () => { if (stopping) return; stopping = true; paint(); try { await api("POST", `/api/chats/${chatId}/stop`); } finally { stopping = false; paint(); } });
  for (const m of c.messages) if (m.pending && m.jobId) { const node = $(`[data-job="${m.jobId}"]`, msgs); if (node) { current = m.jobId; setBusy(true); attach(m.jobId, node); } }
  ta.addEventListener("input", paint);
  form.onsubmit = guard(async e => {
    e.preventDefault();
    const text = ta.value.trim(); if (stopping) return;
    const interrupt = !!el.dataset.busy;
    if (!text) { if (interrupt) stop(); return; }
    ta.value = ""; ta.style.height = "";
    if ($(".empty", msgs)) msgs.innerHTML = "";
    msgs.insertAdjacentHTML("beforeend", `<div class="msg user">${esc(text)}</div>`);
    setBusy(true); if (interrupt) { stopping = true; paint(); }
    let r;
    try { r = await api("POST", `/api/chats/${chatId}/send`, { text, interrupt }); } catch (err) { stopping = false; setBusy(!!current); ta.value = text; paint(); throw err; }
    stopping = false; current = r.jobId; setBusy(true);
    msgs.insertAdjacentHTML("beforeend", renderMsg({ role: "assistant", agent: r.chat.agent, jobId: r.jobId, pending: true }));
    msgs.scrollTop = msgs.scrollHeight;
    attach(r.jobId, $(`[data-job="${r.jobId}"]`, msgs));
  });
  if (!compact) setTimeout(() => ta.focus(), 50);
}
function ctxName(ctx) {
  if (ctx.type === "project") { const p = getP(ctx.id); return p ? p.name : "project"; }
  if (ctx.type === "blog") { const b = S.blogs.find(x => x.id === ctx.id); return b ? "Blog: " + b.title : "blog"; }
  if (ctx.type === "note") { const n = S.notes && S.notes.notes.find(x => x.id === ctx.id); return n ? "Note: " + n.title.slice(0, 40) : "note"; }
  if (ctx.type === "paper") { const x = S.papers && S.papers.papers.find(y => y.id === ctx.id); return x ? "Paper: " + x.title.slice(0, 40) : "paper"; }
  return "";
}
function pageContext() {
  const h = location.hash;
  let m = h.match(/^#\/project\/([^/]+)/); if (m) { const p = getP(m[1]); return { type: "project", id: m[1], cwd: p && p.paths && p.paths[0] }; }
  m = h.match(/^#\/blog\/([^/]+)/); if (m) return { type: "blog", id: m[1], cwd: S.state.config.blogRepo };
  m = h.match(/^#\/note\/([^/]+)/); if (m) { const n = S.note && S.note.id === m[1] ? S.note : null; return { type: "note", id: m[1], cwd: n && n.source ? n.source.path.replace(/\/[^/]*$/, "") : S.state.config.projectsRoot }; }
  return null;
}
async function openDock(ctx, firstMessage, { fresh } = {}) {
  ctx = ctx === undefined ? pageContext() : ctx;
  const key = ctx ? ctx.type + ":" + ctx.id : "general";
  const dock = $("#dock");
  if (!S.dock.chatId || S.dock.ctxKey !== key) {
    const c = await api("POST", "/api/chats", { resume: !fresh, mode: "read", cwd: (ctx && ctx.cwd) || S.state.config.projectsRoot, context: ctx ? { type: ctx.type, id: ctx.id } : null, title: ctx ? "About " + ctxName(ctx) : "New chat" });
    S.dock = { chatId: c.id, ctxKey: key, ctx };
  }
  dock.innerHTML = `<div class="dock-h"><span class="dock-glyph">✦</span><b>Ask JaYus</b><button class="btn sm" data-act="dock-new" title="New conversation">＋ New</button><a class="btn sm" href="#/agents/${S.dock.chatId}" data-act="dock-close">Expand</a><button class="icon-btn" data-act="dock-close">✕</button></div><div class="chat" id="dockChat"></div>`;
  dock.classList.add("open"); dock.setAttribute("aria-hidden", "false");
  await mountChat($("#dockChat"), S.dock.chatId, { compact: true });
  if (firstMessage) { const ta = $("#dockChat textarea"); ta.value = firstMessage; ta.focus(); }
}
function closeDock() { const d = $("#dock"); d.classList.remove("open"); d.setAttribute("aria-hidden", "true"); }

// ---------------------------------------------------------------- SKILLS
async function viewSkills() {
  setNav("skills"); crumbs("Skills");
  S.skills = await api("GET", "/api/skills");
  const icons = { "research-web-slides": "▶", "research-web-theme": "🎨", "research-pr-video": "🎬" };
  view().innerHTML = `<div class="pagebar"><button class="btn primary" data-act="task-new">✦ Task</button></div>
  <div class="grid">${S.skills.map(s => `<div class="card skill"><h3><span class="num-pill">${icons[s.name] || "✦"}</span>${esc(s.name)}</h3><p title="${esc(s.description)}">${esc(s.description)}</p>
    <div class="row"><button class="btn primary sm" data-act="skill-run" data-s="${esc(s.name)}">Run</button><button class="btn sm" data-act="skill-read" data-s="${esc(s.name)}">Details</button></div></div>`).join("") || `<div class="empty"><b>No skills found</b></div>`}</div>`;
}
async function skillRun(name) {
  const projectsRoot = S.state.config.projectsRoot;
  const defaults = { "research-web-slides": "slides", "research-web-theme": "web", "research-pr-video": "video" };
  const opts = S.projects.map(p => ({ value: ((p.paths || [])[0] || projectsRoot + "/" + p.name.replace(/\W+/g, "")) + "/" + (defaults[name] || "out"), label: esc(p.icon + " " + p.name) }));
  const v = await formModal({ title: "Run " + esc(name), wide: true, okLabel: "Start", fields: [
    { name: "target", label: "Target folder", value: opts[0] ? opts[0].value : projectsRoot + "/new-" + (defaults[name] || "out"), list: "targets", hint: "Created if missing. The agent works here." },
    { type: "html", html: `<datalist id="targets">${opts.map(o => `<option value="${esc(o.value)}">${o.label}</option>`).join("")}</datalist>` },
    { name: "instructions", label: "What should it make?", type: "textarea", rows: 6, placeholder: name === "research-pr-video" ? "e.g. A 3-minute PR video for SpatialArena 2.0 from the project page at …" : name === "research-web-theme" ? "e.g. A project page for SpatialArena 2.0 with the robustness track and TerraSky3D results" : "e.g. A 15-minute group-meeting talk on the Loop Transformer literature, from my reading list" },
    { name: "agent", label: "Agent", type: "select", value: S.agents.default, options: agentChoices() },
    { name: "mode", label: "Permissions", type: "select", value: "edit", options: Object.entries(S.state.modes).map(([k, l]) => ({ value: k, label: l })) },
  ] });
  if (!v) return;
  if (v.mode === "auto" && !(await confirmBox("Full auto lets the agent run any command without asking. Continue?", "Run in full auto", false))) return;
  const r = await api("POST", "/api/skills/run", { skill: name, ...v });
  jobModal(r.jobId, name + " → " + v.target);
}
async function taskNew() {
  const cwds = [...new Set([S.state.config.projectsRoot, ...S.projects.flatMap(p => p.paths || [])])];
  const v = await formModal({ title: "New agent task", wide: true, okLabel: "Run", fields: [
    { name: "prompt", label: "Task", type: "textarea", rows: 6, placeholder: "e.g. Read PROGRESS_DL3DV_DATA_ENGINE.md and list what is left to do" },
    { name: "cwd", label: "Working directory", value: cwds[0], list: "cwds2" },
    { type: "html", html: `<datalist id="cwds2">${cwds.map(d => `<option value="${esc(d)}">`).join("")}</datalist>` },
    { name: "agent", label: "Agent", type: "select", value: S.agents.default, options: agentChoices() },
    { name: "mode", label: "Permissions", type: "select", value: "read", options: Object.entries(S.state.modes).map(([k, l]) => ({ value: k, label: l })) },
  ] });
  if (!v || !v.prompt.trim()) return;
  if (v.mode === "auto" && !(await confirmBox("Full auto lets the agent run any command without asking. Continue?", "Run in full auto", false))) return;
  const r = await api("POST", "/api/agent/run", v);
  jobModal(r.jobId, v.prompt.slice(0, 80));
}

// ---------------------------------------------------------------- figures (assets)
const assetMap = (scope, id) => src => /^(https?:|data:|\/|#)/.test(src) ? src : AU(`/${scope}-assets/${id}/${src.replace(/^\.?\/?assets\//, "")}`);
function mdA(text, scope, id) {
  const map = assetMap(scope, id);
  // src/poster: figures and videos; href: links to attached files (e.g. a script or PDF next to the note)
  return md(text, { asset: map }).replace(/(src|poster|href)="(?:\.\/)?assets\/([^"]+)"/g, (_, a, f) => `${a}="${map("assets/" + f)}"`);
}
const isVideo = n => /\.(mp4|webm|mov|m4v)$/i.test(n);
function figureSnippet(r, caption) {
  if (isVideo(r.name)) return `\n<figure><video controls src="${r.md}"></video>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}</figure>\n`;
  if (/\.pdf$/i.test(r.name)) return `[${caption || r.name}](${r.md})`;
  return `\n![${(caption || "").replace(/[\[\]]/g, "")}](${r.md})\n`;
}
function insertAtCursor(ta, text) {
  ta.focus();
  ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
  ta.dispatchEvent(new Event("input", { bubbles: true }));
}
async function uploadFiles(ta, files) {
  const [scope, id] = (ta.dataset.assets || "").split(":");
  if (!scope) throw new Error("Figures are not available in this field");
  const out = [];
  for (const f of files) {
    let name = f.name || "figure.png";
    if (/^image\.(png|jpe?g|gif|webp)$/i.test(name)) name = `fig-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}.${name.split(".").pop()}`;
    out.push(await api("POST", `/api/assets/${scope}/${id}?name=${encodeURIComponent(name)}`, f, true));
  }
  return out;
}
const uploadInsert = guard(async (ta, files, caption = "") => {
  toast(`Uploading ${files.length} file${files.length > 1 ? "s" : ""}…`);
  const rs = await uploadFiles(ta, files);
  insertAtCursor(ta, rs.map(r => figureSnippet(r, caption)).join(""));
  toast(caption ? "Figure added" : "Figure added: write its caption inside ![ ]");
});
function closeModal2() { const w = $("#modal2"); w.hidden = true; w.innerHTML = ""; }
async function figureModal(ta) {
  const [scope, id] = (ta.dataset.assets || "").split(":");
  if (!scope) return toast("Figures are not available here", true);
  const w = $("#modal2");
  const draw = async () => {
    const list = await api("GET", `/api/assets/${scope}/${id}`);
    const cap = ($("#figCap", w) || {}).value || "";
    w.innerHTML = `<div class="modal wide" role="dialog"><div class="modal-h"><h3>Figures</h3><button class="icon-btn" data-x="close">✕</button></div>
      <div class="modal-b">
        <label class="f">Caption<input type="text" id="figCap" value="${esc(cap)}" placeholder="Figure 1: Overview of the pipeline"></label>
        <label class="drop" id="figDrop"><input type="file" id="figFile" multiple accept="image/*,video/*,.pdf,.svg" hidden><b>＋ Upload figures</b><span class="small muted">Click or drop images / videos here. You can also paste or drag files straight into the text.</span></label>
        <div class="figs">${list.map(f => `<div class="fig-it" data-name="${esc(f.name)}" data-md="${esc(f.md)}">${isVideo(f.name) ? `<video src="${f.url}" muted preload="metadata"></video>` : /\.pdf$/i.test(f.name) ? `<div class="pdf">PDF</div>` : `<img src="${f.url}" alt="" loading="lazy">`}<span title="${esc(f.name)}">${esc(f.name)}</span><div class="row"><button class="btn sm primary" data-x="ins">Insert</button><button class="icon-btn sm" data-x="del" title="Delete file">${ico("trash")}</button></div></div>`).join("") || `<p class="muted small">No figures uploaded for this ${scope} yet.</p>`}</div>
      </div></div>`;
    const inp = $("#figFile", w);
    inp.onchange = guard(async () => { if (!inp.files.length) return; const c = $("#figCap", w).value; const files = [...inp.files]; closeModal2(); await uploadInsert(ta, files, c); });
    const dz = $("#figDrop", w);
    dz.ondragover = e => { e.preventDefault(); dz.classList.add("over"); };
    dz.ondragleave = () => dz.classList.remove("over");
    dz.ondrop = guard(async e => { e.preventDefault(); const files = [...e.dataTransfer.files]; if (!files.length) return; const c = $("#figCap", w).value; closeModal2(); await uploadInsert(ta, files, c); });
  };
  w.hidden = false;
  await draw();
  w.onclick = guard(async e => {
    const x = e.target.closest("[data-x]");
    if (e.target === w || (x && x.dataset.x === "close")) return closeModal2();
    if (!x) return;
    const it = x.closest(".fig-it");
    if (x.dataset.x === "ins") { insertAtCursor(ta, figureSnippet({ name: it.dataset.name, md: it.dataset.md }, $("#figCap", w).value)); closeModal2(); toast("Figure inserted"); }
    if (x.dataset.x === "del" && !x.dataset.armed) { x.dataset.armed = "1"; x.classList.add("danger"); x.title = `Click again to delete ${it.dataset.name} (text that links to it will show a broken image)`; x.dataset.label = x.innerHTML; x.textContent = "Delete?"; setTimeout(() => { if (x.isConnected) { delete x.dataset.armed; x.classList.remove("danger"); x.innerHTML = x.dataset.label; } }, 3500); return; }
    if (x.dataset.x === "del") { await api("DELETE", `/api/assets/${scope}/${id}/${encodeURIComponent(it.dataset.name)}`); await draw(); }
  });
}
document.addEventListener("paste", e => {
  const ta = e.target.closest && e.target.closest("textarea[data-assets]"); if (!ta) return;
  const files = [...((e.clipboardData && e.clipboardData.files) || [])]; if (!files.length) return;
  e.preventDefault(); uploadInsert(ta, files);
});
document.addEventListener("dragover", e => { if (e.target.closest && e.target.closest("textarea[data-assets]") && [...e.dataTransfer.types].includes("Files")) e.preventDefault(); });
document.addEventListener("drop", e => {
  const ta = e.target.closest && e.target.closest("textarea[data-assets]"); if (!ta || !e.dataTransfer.files.length) return;
  e.preventDefault(); uploadInsert(ta, [...e.dataTransfer.files]);
});

// ---------------------------------------------------------------- edit with agent (proposal / blog editors)
const QUICK = [["Polish", "Polish the writing: clearer, tighter sentences; keep the meaning and structure."], ["Shorten", "Make it about 30% shorter without losing key points."], ["Expand", "Expand with more detail and concrete examples where it is thin. Do not invent results."],
  ["Fix grammar", "Fix grammar, spelling and punctuation only."], ["More technical", "Make it more precise and technical for an expert research audience."], ["Structure", "Improve the structure: headings, lists and paragraph order."],
  ["→ English", "Translate into fluent academic English."], ["→ 中文", "翻译成流畅的中文（保留术语、公式和图片链接）。"]];
function extractRevised(t) {
  const o = t.indexOf("<<<JAYUS");
  if (o < 0) return { note: "", text: t.trim(), partial: true, loose: true };
  const body = t.slice(o + 8).replace(/^[^\n]*\n/, "");
  const c = body.lastIndexOf("JAYUS>>>");
  return { note: t.slice(0, o).trim(), text: c >= 0 ? body.slice(0, c).replace(/\n$/, "") : body, partial: c < 0 };
}
function lineDiff(a, b) {
  const A = a.split("\n"), B = b.split("\n"), n = A.length, m = B.length;
  if (n * m > 600000) return null;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = []; let i = 0, j = 0;
  while (i < n && j < m) { if (A[i] === B[j]) { ops.push(["=", A[i]]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) ops.push(["-", A[i++]]); else ops.push(["+", B[j++]]); }
  while (i < n) ops.push(["-", A[i++]]); while (j < m) ops.push(["+", B[j++]]);
  return ops;
}
function diffHTML(a, b) {
  const ops = lineDiff(a, b);
  if (!ops) return `<div class="muted small">Too long to diff; see Preview.</div>`;
  if (!ops.some(o => o[0] !== "=")) return `<div class="muted small">No changes.</div>`;
  const out = []; let run = [];
  const flush = () => { if (run.length > 5) { out.push(...run.slice(0, 2).map(l => `<div class="d-eq">${esc(l) || "&nbsp;"}</div>`), `<div class="d-gap">… ${run.length - 4} unchanged lines</div>`, ...run.slice(-2).map(l => `<div class="d-eq">${esc(l) || "&nbsp;"}</div>`)); } else out.push(...run.map(l => `<div class="d-eq">${esc(l) || "&nbsp;"}</div>`)); run = []; };
  for (const [t, l] of ops) { if (t === "=") run.push(l); else { flush(); out.push(`<div class="${t === "+" ? "d-add" : "d-del"}">${esc(l) || "&nbsp;"}</div>`); } }
  flush();
  return out.join("");
}
function mountAgentPane(ed) {
  const pane = $(".agentpane", ed); if (pane.dataset.ready) return;
  pane.dataset.ready = "1";
  const ta = $("textarea[data-ch]", ed);
  const { kind, ctx } = ed._agent;
  const [scope, sid] = (ta.dataset.assets || ":").split(":");
  const st = { base: null, history: [], busy: false };
  pane.innerHTML = `<div class="ap">
    <div class="row ap-h"><select class="ap-agent" title="Agent">${agentOptions()}</select><span class="chip gray ap-scope">Whole document</span><span class="grow"></span><button class="btn sm ap-undo" hidden>↶ Undo</button></div>
    <div class="ap-quick">${QUICK.map(q => `<button class="qk" type="button" data-q="${esc(q[1])}">${q[0]}</button>`).join("")}</div>
    <div class="ap-refine" hidden></div>
    <form class="ap-form"><textarea rows="6" placeholder="What should change? Select text first to edit just that part."></textarea>
      <div class="row between"><span class="tiny muted">Enter to send · Shift+Enter for a new line</span><button class="btn primary sm">✦ Send</button></div></form>
    <div class="ap-rounds"></div></div>`;
  const scopeEl = $(".ap-scope", pane), input = $(".ap-form textarea", pane), rounds = $(".ap-rounds", pane), undo = $(".ap-undo", pane), refine = $(".ap-refine", pane);
  const updScope = () => {
    const n = ta.selectionEnd - ta.selectionStart;
    scopeEl.textContent = st.base ? "Refining a proposal" : n > 0 ? `Selection · ${n} chars` : "Whole document";
    scopeEl.className = "chip ap-scope" + (n > 0 || st.base ? "" : " gray");
  };
  ["select", "keyup", "mouseup", "input", "focus"].forEach(ev => ta.addEventListener(ev, updScope));
  const setRefine = r => {
    st.base = r; refine.hidden = !r;
    if (r) refine.innerHTML = `<span>↻ Refining: <i>${esc(r.instr.slice(0, 80))}</i></span><button class="icon-btn sm" type="button">✕</button>`;
    if (r) $("button", refine).onclick = () => setRefine(null);
    updScope(); if (r) input.focus();
  };
  const apply = (r, out) => {
    const prev = ta.value;
    if (r.sel) {
      const lead = r.sel.text.match(/^\s*/)[0], trail = r.sel.text.match(/\s*$/)[0];
      out = lead + out.trim() + trail;
      let at = r.sel.start;
      if (ta.value.slice(at, at + r.sel.text.length) !== r.sel.text) at = ta.value.indexOf(r.sel.text);
      if (at < 0) { toast("The selected passage changed since you asked; copy the proposal instead", true); return false; }
      ta.value = ta.value.slice(0, at) + out + ta.value.slice(at + r.sel.text.length);
      ta.setSelectionRange(at, at + out.length);
    } else ta.value = out.endsWith("\n") ? out : out + "\n";
    st.history.push(prev); undo.hidden = false;
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  };
  undo.onclick = () => { if (!st.history.length) return; ta.value = st.history.pop(); ta.dispatchEvent(new Event("input", { bubbles: true })); undo.hidden = !st.history.length; toast("Undone"); };
  const send = guard(async instr => {
    if (!instr.trim() || st.busy) return;
    let text, sel = null;
    if (st.base) { text = st.base.output; sel = st.base.sel; }
    else { const a = ta.selectionStart, b = ta.selectionEnd; if (b > a) { sel = { start: a, end: b, text: ta.value.slice(a, b) }; text = sel.text; } else text = ta.value; }
    if (!text.trim()) return toast("Write something first (or select a passage)", true);
    const agent = $(".ap-agent", pane).value;
    st.busy = true; input.value = ""; input.dispatchEvent(new Event("input"));
    const r = { instr, sel, before: st.base ? st.base.before : text, agent };
    const node = document.createElement("div"); node.className = "round";
    node.innerHTML = `<div class="ri"><b>${esc(instr)}</b><span class="tiny muted">${esc(agentName(agent))} · ${sel ? "selection" : "whole document"}${st.base ? " · refine" : ""}</span></div><div class="rs"><span class="typing"></span><pre class="raw"></pre></div>`;
    rounds.prepend(node);
    setRefine(null);
    let res;
    try { res = await api("POST", "/api/rewrite", { agent, kind, ctx, instruction: instr, text, selection: !!sel, fullText: sel ? ta.value : undefined }); }
    catch (e) { st.busy = false; node.remove(); throw e; }
    let raw = "";
    streamJob(res.jobId, {
      onEvent: ev => {
        if (ev.t === "text") { raw += ev.text; const x = extractRevised(raw); const pre = $(".raw", node); if (pre) { pre.textContent = x.text.slice(-600); pre.scrollTop = pre.scrollHeight; } }
        if (ev.t === "tool") { const rs = $(".rs", node); if (rs) rs.insertAdjacentHTML("beforeend", `<div class="tiny muted mono">▸ ${esc(ev.name)} ${esc(ev.detail || "")}</div>`); }
        if (ev.t === "error") { const rs = $(".rs", node); if (rs) rs.insertAdjacentHTML("beforeend", `<div class="tiny" style="color:var(--rose)">⚠ ${esc(ev.text)}</div>`); }
      },
      onDone: ev => {
        st.busy = false;
        const x = extractRevised(raw);
        if (!ev.ok || !x.text.trim()) { $(".rs", node).innerHTML = `<div class="small" style="color:var(--rose)">⚠ No revised text came back${ev.ok ? "" : " (the agent stopped with an error)"}. ${esc(raw.slice(0, 300))}</div>`; return; }
        r.output = x.text;
        node.innerHTML = `<div class="ri"><b>${esc(instr)}</b><span class="tiny muted">${esc(agentName(agent))} · ${sel ? "selection" : "whole document"}${ev.cost ? ` · $${ev.cost.toFixed(3)}` : ""}</span></div>
          ${x.note ? `<div class="small rnote">${MD.inline(x.note)}</div>` : ""}${x.loose ? `<div class="tiny" style="color:var(--gold)">The agent did not use the expected format; check the text before applying.</div>` : ""}
          <div class="seg rtabs"><button class="on" data-v="diff" type="button">Changes</button><button data-v="prev" type="button">Preview</button><button data-v="raw" type="button">Text</button></div>
          <div class="rbody"></div>
          <div class="row ract"><button class="btn primary sm" data-r="apply" type="button">✓ Apply</button><button class="btn sm" data-r="refine" type="button">↻ Refine</button><button class="btn sm" data-r="copy" type="button">Copy</button><button class="btn sm ghost" data-r="drop" type="button">Discard</button></div>`;
        const body = $(".rbody", node);
        const show = v => { $$(".rtabs button", node).forEach(b => b.classList.toggle("on", b.dataset.v === v));
          body.innerHTML = v === "diff" ? `<div class="diff">${diffHTML(r.before, r.output)}</div>` : v === "prev" ? `<div class="prose">${mdA(r.output, scope, sid)}</div>` : `<pre class="raw">${esc(r.output)}</pre>`;
          if (v === "prev") typeset(body); };
        show("diff");
        $(".rtabs", node).onclick = e => { const b = e.target.closest("button"); if (b) show(b.dataset.v); };
        $(".ract", node).onclick = async e => {
          const b = e.target.closest("[data-r]"); if (!b) return;
          if (b.dataset.r === "apply" && apply(r, r.output)) { node.classList.add("applied"); $(".ract", node).innerHTML = `<span class="chip ok">Applied</span><button class="btn sm" data-r="refine" type="button">↻ Refine further</button>`; toast("Applied to the editor"); }
          if (b.dataset.r === "refine") setRefine(r);
          if (b.dataset.r === "copy") { await navigator.clipboard.writeText(r.output); toast("Copied"); }
          if (b.dataset.r === "drop") node.remove();
        };
      },
    });
  });
  $(".ap-form", pane).onsubmit = e => { e.preventDefault(); send(input.value); };
  input.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(input.value); } };
  // grow with the text, up to half the window; shrinks back after sending
  const grow = () => { input.style.height = "auto"; input.style.height = Math.min(Math.max(input.scrollHeight + 2, 150), innerHeight * 0.5) + "px"; };
  input.addEventListener("input", grow);

  $(".ap-quick", pane).onclick = e => { const q = e.target.closest(".qk"); if (q) send(q.dataset.q); };
  updScope();
}
function editorTab(ed, t) {
  $$(".seg [data-act=ed-tab]", ed).forEach(b => b.classList.toggle("on", b.dataset.t === t));
  $(".preview", ed).hidden = t !== "preview"; $(".agentpane", ed).hidden = t !== "agent";
  if (t === "agent") { mountAgentPane(ed); setTimeout(() => $(".ap-form textarea", ed).focus(), 30); }
}

// ---------------------------------------------------------------- SETTINGS
async function viewSettings() {
  setNav("settings"); crumbs("Settings");
  S.agents = await api("GET", "/api/agents");
  const cfg = S.state.config;
  await loadPet(); setTimeout(renderPetCard, 0);
  const row = (a, i) => `<tr data-i="${i}">
    <td><input type="checkbox" data-k="enabled"${a.enabled ? " checked" : ""} title="Show this agent in JaYus"></td>
    <td><input type="text" data-k="name" value="${esc(a.name)}"><div class="tiny muted">${esc(a.kind === "generic" ? "generic CLI" : a.kind)}${a.note ? " · " + esc(a.note) : ""}</div></td>
    <td><input type="text" data-k="cmd" value="${esc(a.cmd)}" class="mono"><div class="tiny ${a.found ? "" : "muted"}">${a.found ? "✓ " + esc(a.path) : "not found on PATH"}</div></td>
    <td>${a.kind === "generic" ? `<input type="text" data-k="args" value="${esc(a.args || "{prompt}")}" class="mono" title="Arguments; {prompt} is replaced by the message"><input type="text" data-k="auto" value="${esc((a.modeArgs || {}).auto || "")}" class="mono" placeholder="extra args for Full auto" style="margin-top:6px">` : `<span class="tiny muted">built in</span>`}</td>
    <td style="text-align:center"><input type="radio" name="defagent" value="${esc(a.id)}"${S.agents.default === a.id ? " checked" : ""}></td>
    <td><div class="row" style="flex-wrap:nowrap;gap:4px"><button class="btn sm" data-act="agent-test" data-id="${esc(a.id)}"${a.found ? "" : " disabled"}>Test</button>${a.preset ? "" : `<button class="icon-btn sm" data-act="agent-del" title="Remove">${ico("trash")}</button>`}</div></td></tr>`;
  S.settingsDirty = new Set();
  view().innerHTML = `<div class="pagebar"></div>
  <div class="card stack" data-settings="agents"><div class="row between"><p class="eyebrow" title="Ticked agents appear in every agent menu. Other CLIs get the prompt via {prompt} in their arguments.">Agents</p>
    <div class="row"><button class="btn" data-act="agent-add">＋ Custom agent</button><button class="btn" data-act="agent-rescan">Rescan</button><span class="unsaved" hidden>● Unsaved changes</span><button class="btn primary" data-act="agent-save">Save agents</button></div></div>
    <div class="table-wrap"><table class="agents-t"><thead><tr><th>On</th><th>Name</th><th>Command</th><th>Arguments</th><th>Default</th><th></th></tr></thead><tbody>${S.agents.list.map(row).join("")}</tbody></table></div>
  </div>
  <div class="card stack" style="margin-top:18px" data-settings="studio"><p class="eyebrow">Studio</p>
    <div class="g2">
      <div class="row" style="grid-column:1/-1;gap:16px"><button class="avatar lg" data-act="avatar" title="Change your avatar">${avatarInner()}</button><div class="stack" style="gap:6px"><b>Avatar</b><div class="row"><button class="btn sm" data-act="avatar-upload">Upload…</button>${S.state.avatar ? `<button class="btn sm ghost" data-act="avatar-remove">Remove</button>` : ""}</div></div></div>
      <label class="f">Your name (greeting)<input type="text" data-cfg="owner" value="${esc(cfg.owner || "")}"></label>
      <label class="f">Blog author<input type="text" data-cfg="blogAuthor" value="${esc(cfg.blogAuthor || "")}"></label>
      <label class="f">Reading list (Markdown)<input type="text" data-cfg="readingList" value="${esc(cfg.readingList)}" class="mono"></label>
      <label class="f">Blog site repo<input type="text" data-cfg="blogRepo" value="${esc(cfg.blogRepo)}" class="mono"></label>
      <label class="f">Skills folder<input type="text" data-cfg="skillsDir" value="${esc(cfg.skillsDir)}" class="mono"></label>
      <label class="f">Projects root (default agent folder)<input type="text" data-cfg="projectsRoot" value="${esc(cfg.projectsRoot)}" class="mono"></label>
    </div><div class="row end"><span class="unsaved" hidden>● Unsaved changes</span><button class="btn primary" data-act="cfg-save">Save settings</button></div></div>
  <div class="card stack" id="pubCard" style="margin-top:18px"></div>
  <div class="card stack" id="filesCard" style="margin-top:18px"></div>
  <div class="card stack" id="petCard" style="margin-top:18px"></div>`;
  renderPublishCard(); renderFilesCard();
  const mark = e => { const card = e.target.closest("[data-settings]"); if (!card || e.target.closest("#petCard")) return; S.settingsDirty.add(card.dataset.settings); const u = $(".unsaved", card); if (u) u.hidden = false; };
  if (!view()._settingsMark) { view()._settingsMark = true; view().addEventListener("input", e => location.hash.startsWith("#/settings") && mark(e)); view().addEventListener("change", e => location.hash.startsWith("#/settings") && mark(e)); }
}
// ---------------------------------------------------------------- publishing (GitHub Pages + a private repo)
async function renderPublishCard() {
  const el = $("#pubCard"); if (!el) return;
  el.innerHTML = `<p class="eyebrow">Publishing</p><p class="tiny muted">Checking GitHub…</p>`;
  let st; try { st = await api("GET", "/api/publish"); } catch (e) { el.innerHTML = `<p class="eyebrow">Publishing</p><p class="tiny">${esc(e.message)}</p>`; return; }
  const c = st.config, n = st.counts;
  el.innerHTML = `<div class="row between"><p class="eyebrow" title="Public materials go to a GitHub Pages site; private ones to a private repo that only people you add can read">Publishing</p>
      <div class="row">${st.url ? `<a class="btn sm" href="${esc(st.url)}" target="_blank">Open site ↗</a>` : ""}<button class="btn primary" data-act="pub-run"${st.gh.ok ? "" : " disabled"}>Publish now</button></div></div>
    <div class="row pub-gh">${st.gh.ok ? `<span class="chip solid">GitHub: ${esc(st.gh.login)}</span>` : `<span class="chip gray">GitHub CLI not connected: run <code>gh auth login</code> in a terminal</span>`}
      <span class="chip">🌐 ${n.public} public</span><span class="chip">🔒 ${n.private} shared</span><span class="chip">👤 ${n.me} only me</span><span class="tiny muted">Set on each material, note, blog post or deck.</span></div>
    <div class="g2">
      <label class="f">Site title<input type="text" data-pub="title" value="${esc(c.title)}"></label>
      <label class="f">GitHub account<input type="text" data-pub="owner" value="${esc(c.owner)}" class="mono" placeholder="${esc(st.gh.login || "")}"></label>
      <label class="f">Site repo (public, GitHub Pages)<input type="text" data-pub="siteRepo" value="${esc(c.siteRepo)}" class="mono"></label>
      <label class="f">Shared repo (private, people you add)<input type="text" data-pub="privateRepo" value="${esc(c.privateRepo)}" class="mono"></label>
      <label class="f">Only-me repo (private)<input type="text" data-pub="meRepo" value="${esc(c.meRepo)}" class="mono"></label>
      <label class="f">Items not marked<select data-pub="rest"><option value="unpublished"${c.rest !== "me" ? " selected" : ""}>Not published (stay on this Mac)</option><option value="me"${c.rest === "me" ? " selected" : ""}>👤 Only me</option></select></label>
    </div><div class="row end"><button class="btn" data-act="pub-save">Save</button></div>
    <div class="stack" id="pubViewers"><p class="eyebrow" title="People who can read Shared items: read-only collaborators on the shared repo">Shared with</p><p class="tiny muted">${st.gh.ok && c.owner ? "Loading…" : "Publish once to create the repos."}</p></div>`;
  if (st.gh.ok && c.owner) renderViewers();
}
// groups: who can read which Shared items. Each group is a private repo; its collaborators are its members.
async function loadGroups() { try { S.groups = await api("GET", "/api/publish/groups"); } catch { S.groups = S.groups || [{ id: "general", name: "General", builtin: true, list: [], invited: [] }]; } return S.groups; }
const groupName = id => ((S.groups || []).find(g => g.id === id) || { name: id }).name;
async function renderViewers(refetch = true) {
  const el = $("#pubViewers"); if (!el) return;
  try { if (refetch || !S.groups) await loadGroups(); } catch (e) { el.innerHTML = `<p class="eyebrow">Groups</p><p class="tiny muted">${esc(e.message)}</p>`; return; }
  const shared = (S.files && S.files.items || []).filter(x => x.level === "private");
  // everyone in any group, with where they are: member, invited (not accepted yet) or not in it
  const people = {};
  for (const g of S.groups) {
    for (const u of g.list) (people[u.login.toLowerCase()] = people[u.login.toLowerCase()] || { login: u.login, in: {} }).in[g.id] = "member";
    for (const u of g.invited) if (u.login) (people[u.login.toLowerCase()] = people[u.login.toLowerCase()] || { login: u.login, in: {} }).in[g.id] = "invited";
  }
  const rows = Object.values(people).sort((a, b) => a.login.localeCompare(b.login, undefined, { sensitivity: "base" }));
  const cell = (p, g) => { const st = p.in[g.id];
    return `<td class="pp-c"><label title="${st === "invited" ? `Invited to ${esc(g.name)}: waiting for them to accept on GitHub` : st ? `In ${esc(g.name)}` : `Not in ${esc(g.name)}`}"><input type="checkbox" data-ch="grp-member" data-login="${esc(p.login)}" data-group="${esc(g.id)}"${st ? " checked" : ""}>${st === "invited" ? `<span class="tiny muted"> invited</span>` : ""}</label></td>`; };
  el.innerHTML = `<div class="row between"><p class="eyebrow" title="Each Shared file goes to the groups you pick in Files below; a person sees the files of every group they are in">Groups</p>
      <div class="row"><input type="text" id="grpName" placeholder="New group name" style="width:200px"><button class="btn sm" data-act="grp-add">＋ Group</button></div></div>
    <p class="tiny muted">A Shared file is readable by the people in its groups only. A group can be a single person. Pick each file's groups in Files below.</p>
    <div class="grp-list">${S.groups.map(g => {
      const n = shared.filter(x => (x.groups || ["general"]).includes(g.id)).length, m = g.list.length + g.invited.length;
      return `<div class="grp" data-group="${esc(g.id)}"><div class="row" style="gap:8px"><b>${esc(g.name)}</b><span class="tiny muted">${n} file${n === 1 ? "" : "s"} · ${m} ${m === 1 ? "person" : "people"}${g.builtin ? " · default" : ""}</span></div>
        ${g.error ? `<span class="tiny" style="color:var(--rose)">${esc(g.error)}</span>` : ""}
        ${grpWarn(g, n)}
        ${g.builtin ? "" : `<div class="row" style="gap:4px"><button class="btn sm ghost" data-act="grp-rename">Rename</button><button class="btn sm ghost" data-act="grp-del" title="Remove the group: its people lose access to its files">Remove</button></div>`}</div>`; }).join("")}</div>
    <p class="eyebrow" style="margin-top:6px" title="Tick the groups each person is in. To move someone, tick the new group and untick the old one, or use Move to">People</p>
    ${rows.length ? `<div class="table-wrap"><table class="agents-t people-t"><thead><tr><th>Person</th>${S.groups.map(g => `<th class="pp-c">${esc(g.name)}</th>`).join("")}<th></th></tr></thead>
      <tbody>${rows.map(p => `<tr data-login="${esc(p.login)}"><td class="mono">${esc(p.login)}</td>${S.groups.map(g => cell(p, g)).join("")}
        <td class="pp-act">${S.groups.length > 1 ? `<select data-ch="grp-move" title="Put ${esc(p.login)} in this group only"><option value="">Move to…</option>${S.groups.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}</select>` : ""}
          <button class="icon-btn sm" data-act="grp-forget" title="Remove ${esc(p.login)} from every group">${ico("trash")}</button></td></tr>`).join("")}</tbody></table></div>`
      : `<span class="tiny muted">Nobody yet.</span>`}
    <div class="row"><input type="text" class="mono" id="ppLogin" placeholder="GitHub username" style="width:200px"><span class="tiny muted">to</span>
      <select id="ppGroup">${S.groups.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}</select><button class="btn sm" data-act="pub-share">Add person</button></div>
    <span class="tiny muted">Adding someone to a group sends a GitHub invitation for that group; they accept it, then use “Connect GitHub” on the site. Leaving a group takes away only that group's files.</span>`;
}
// what still stands between a group's people and its files, in the order they'd hit it
function grpWarn(g, files) {
  const w = [], waiting = g.invited.length;
  if (m(g) && !files) w.push(`No files yet: add ${esc(g.name)} to files in Files below.`);
  if (!g.onSite && files) w.push("Not on the site yet: press Publish now.");
  else if (g.pending && files) w.push("File changes not published yet: press Publish now.");
  if (waiting) w.push(`${waiting} ${waiting === 1 ? "person hasn't" : "people haven't"} accepted the GitHub invitation yet: until then they can't see this group's files.`);
  return w.length ? `<ul class="grp-warn">${w.map(x => `<li>${x}</li>`).join("")}</ul>` : "";
}
const m = g => g.list.length + g.invited.length;
// add a person to a group; GitHub on a personal account can only give write access, so that is confirmed once
async function joinGroup(login, group) {
  try { await api("POST", "/api/publish/viewers", { login, group }); }
  catch (e) {
    if (e.status !== 409) throw e;
    if (!S.writeOk) { if (!confirm(e.message + "\n\nShare with write access anyway?")) return false; S.writeOk = true; }
    await api("POST", "/api/publish/viewers", { login, group, write: true });
  }
  return true;
}
const leaveGroup = (login, group) => api("DELETE", `/api/publish/viewers/${encodeURIComponent(login)}?group=${encodeURIComponent(group)}`);

// ---------------------------------------------------------------- files: every publishable item and who can see it
const FILE_TYPES = { all: "All", material: "Materials", note: "Notes", blog: "Blog posts", deck: "Slides" };
const FILE_ICO = { material: "▤", note: "✎", blog: "✐", deck: "▶" };
const fileHref = x => x.type === "material" ? `#/material/${x.pid}/${x.id.split("~")[1]}` : x.type === "note" ? `#/read/note/${x.id}` : x.type === "blog" ? `#/read/blog/${x.id}`
  : x.pid ? `#/project/${x.pid}/slides` : "#/slides";
async function renderFilesCard(reload = true) {
  const el = $("#filesCard"); if (!el) return;
  const F = S.files = S.files || { type: "all", level: "any", q: "", sel: new Set() };
  if (reload || !F.items) {
    if (!F.items) el.innerHTML = `<p class="eyebrow">Files</p><p class="tiny muted">Loading…</p>`;
    try { const r = await api("GET", "/api/publish/files"); F.items = r.items; F.rest = r.rest; await loadPubVis(); if (!S.groups) await loadGroups(); }
    catch (e) { el.innerHTML = `<p class="eyebrow">Files</p><p class="tiny">${esc(e.message)}</p>`; return; }
    const keys = new Set(F.items.map(x => x.key)); for (const k of [...F.sel]) if (!keys.has(k)) F.sel.delete(k);
    if ($("#pubViewers .grp-list")) renderViewers(false);   // file counts per group
  }
  const q = F.q.trim().toLowerCase();
  const shown = F.items.filter(x => (F.type === "all" || x.type === F.type) && (F.level === "any" || x.level === F.level)
    && (!q || `${x.name} ${x.group}`.toLowerCase().includes(q)));
  const count = lv => F.items.filter(x => (F.type === "all" || x.type === F.type) && (lv === "any" || x.level === lv)).length;
  const groups = {}; for (const x of shown) (groups[`${FILE_TYPES[x.type]} · ${x.group}`] = groups[`${FILE_TYPES[x.type]} · ${x.group}`] || []).push(x);
  const order = ["material", "deck", "note", "blog"];
  const gkeys = Object.keys(groups).sort((a, b) => order.indexOf(groups[a][0].type) - order.indexOf(groups[b][0].type) || a.localeCompare(b));
  const allSel = shown.length && shown.every(x => F.sel.has(x.key));
  const row = x => `<tr data-key="${esc(x.key)}"${F.sel.has(x.key) ? ' class="sel"' : ""}>
    <td><input type="checkbox" data-ch="file-pick"${F.sel.has(x.key) ? " checked" : ""} aria-label="Select"></td>
    <td class="fl-name"><span class="fl-ico">${FILE_ICO[x.type]}</span><a href="${fileHref(x)}">${esc(x.name || "Untitled")}</a>${x.lang ? ` <span class="chip gray sm">${x.lang === "en" ? "English" : x.lang === "zh" ? "中文" : esc(x.lang)}</span>` : ""}${x.slides ? ` <span class="tiny muted">${x.slides} slides</span>` : ""}</td>
    <td class="tiny muted nowrap">${esc(fmtDay(x.updated))}</td>
    <td class="nowrap"><select class="vis-sel ${x.level}" data-ch="file-vis" title="${VIS_TIP}">${visOptions(x.level)}</select>
      ${x.follows ? `<div class="tiny muted">follows the English deck</div>` : !x.explicit && x.level === "me" ? `<div class="tiny muted">by default</div>` : ""}
      ${x.level === "private" && !x.follows ? `<div class="fl-groups">${(x.groups || ["general"]).map(id => `<span class="chip sm">${esc(groupName(id))}${(x.groups || []).length > 1 ? `<button class="chip-x" data-act="file-ungroup" data-group="${esc(id)}" title="Stop sharing with ${esc(groupName(id))}">✕</button>` : ""}</span>`).join("")}
        ${(S.groups || []).length > (x.groups || []).length ? `<select class="fl-addgrp" data-ch="file-group" title="Also share with a group"><option value="">＋ group</option>${(S.groups || []).filter(g => !(x.groups || []).includes(g.id)).map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}</select>` : ""}</div>` : ""}</td></tr>`;
  el.innerHTML = `<div class="row between"><p class="eyebrow" title="Everything the studio can publish, and who can see it once published">Files</p>
      <span class="tiny muted">Changes take effect at the next publish.</span></div>
    <div class="row fl-bar">
      <div class="seg">${Object.entries(FILE_TYPES).map(([k, v]) => `<button data-act="files-type" data-v="${k}" class="${F.type === k ? "on" : ""}">${v}</button>`).join("")}</div>
      <div class="seg">${[["any", "Any"], ...Object.entries(VIS).filter(([k]) => k !== "unpublished").map(([k, v]) => [k, `${v.ico} ${v.label}`]), ["unpublished", "Not published"]].map(([k, v]) => `<button data-act="files-level" data-v="${k}" class="${F.level === k ? "on" : ""}">${v} <span class="muted">${count(k)}</span></button>`).join("")}</div>
      <input type="search" class="grow" placeholder="Search files…" value="${esc(F.q)}" data-ch="files-q" style="max-width:260px">
    </div>
    <div class="row fl-bulk"${F.sel.size ? "" : " hidden"}><b>${F.sel.size} selected</b>
      <span class="tiny muted">Set to</span>${Object.entries(VIS).map(([k, v]) => `<button class="btn sm" data-act="files-set" data-v="${k}">${v.ico ? v.ico + " " : ""}${v.label}</button>`).join("")}
      ${(S.groups || []).length > 1 ? `<select data-ch="files-group" title="Make the selected files Shared with this group only"><option value="">Share only with…</option>${S.groups.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}</select>` : ""}
      <button class="btn sm ghost" data-act="files-clear">Clear</button></div>
    ${shown.length ? `<div class="table-wrap fl-wrap"><table class="agents-t files-t"><thead><tr><th><input type="checkbox" data-ch="file-pick-all"${allSel ? " checked" : ""} aria-label="Select all shown"></th><th>Name</th><th>Updated</th><th>Visibility</th></tr></thead>
      <tbody>${gkeys.map(g => `<tr class="fl-group"><td colspan="4">${esc(g)} <span class="muted">${groups[g].length}</span></td></tr>${groups[g].map(row).join("")}`).join("")}</tbody></table></div>`
      : `<p class="tiny muted">No files match.</p>`}`;
}
async function setFilesVis(keys, level) {
  await api("PUT", "/api/publish/vis", keys.length === 1 ? { key: keys[0], visibility: level } : { keys, visibility: level });
  await renderFilesCard(); renderPublishCard();
  toast(`${keys.length === 1 ? "" : keys.length + " files: "}${VIS[level].label} · takes effect at the next publish`);
}

// ---------------------------------------------------------------- studio cat (setup)
const BEH_ICON = { idle: "🐈", walk: "🐾", run: "💨", jump: "⤴", sleep: "💤", roll: "🙃", eat: "🍖", drink: "💧", groom: "👅" };
async function loadPet() { S.pet = await api("GET", "/api/pet"); if (window.JayPet) JayPet.configure(S.pet); syncPetButton(); return S.pet; }
function syncPetButton() { const b = $('[data-act="pet-toggle"]'); if (b && S.pet) b.classList.toggle("on", !!S.pet.enabled); }
const petFrame = (c, n = 1) => `/pet/clips/${c.id}/f${String(n).padStart(4, "0")}.webp?v=${c.processed || ""}`;
function renderPetCard() {
  const el = $("#petCard"); if (!el || !S.pet) return;
  const P = S.pet, covered = new Set(P.clips.filter(c => c.status === "ready").map(c => c.behavior));
  el.innerHTML = `<div class="row between">
      <label class="row" title="Show the cat in the studio"><input type="checkbox" class="switch" data-ch="pet-enabled"${P.enabled ? " checked" : ""}><p class="eyebrow">Cat</p></label>
      <div class="row"><input type="text" data-ch="pet-name" value="${esc(P.name || "")}" placeholder="Name" style="width:140px">
        <input type="range" class="prog-range" min="60" max="240" step="10" value="${P.size || 120}" style="--v:${((P.size || 120) - 60) / 180 * 100}%;width:120px" data-ch="pet-size" title="Size">
        <button class="btn primary sm" data-act="pet-add">＋ Footage</button></div></div>
    <div class="row pet-cov">${P.behaviors.map(b => `<span class="chip ${covered.has(b) ? "solid" : "gray"}" title="${covered.has(b) ? "Has footage" : "No footage yet: borrows a similar clip"}">${BEH_ICON[b] || ""} ${b}</span>`).join("")}</div>
    ${P.clips.length ? `<div class="pet-clips">${P.clips.map(c => `<div class="pet-clip" data-clip="${c.id}">
      <div class="pc-prev${c.facing === "left" ? " flip" : ""}">${c.status === "ready" ? `<img src="${petFrame(c)}" alt="">` : c.status === "error" ? `<div class="err" title="${esc(c.error || "")}">${esc(c.error || "Failed")}</div>` : `<div class="spin" title="Cutting out…"></div>`}</div>
      <div class="row" style="flex-wrap:nowrap;gap:6px"><select data-ch="pet-behavior" title="Behavior">${P.behaviors.map(b => `<option value="${b}"${c.behavior === b ? " selected" : ""}>${BEH_ICON[b] || ""} ${b}</option>`).join("")}</select>
        <button class="icon-btn sm" data-act="pet-face" title="Facing (flip)">${c.facing === "left" ? "←" : "→"}</button><button class="icon-btn sm" data-act="pet-del" title="Delete">${ico("trash")}</button></div>
      ${c.status === "ready" ? `<div class="pc-tune"><span title="Size">⤢</span><input type="range" class="prog-range" min="0.4" max="2" step="0.05" value="${c.scale || 1}" style="--v:${((c.scale || 1) - 0.4) / 1.6 * 100}%" data-ch="pet-scale" title="Size">
        <span title="Ground: raise until the paws touch the floor">⊥</span><input type="range" class="prog-range" min="0" max="0.5" step="0.01" value="${c.baseline || 0}" style="--v:${(c.baseline || 0) / 0.5 * 100}%" data-ch="pet-ground" title="Ground: raise until the paws touch the floor"></div>` : ""}</div>`).join("")}</div>` : ""}`;
  // hover a clip to play it
  $$(".pet-clip", el).forEach(card => {
    const c = P.clips.find(x => x.id === card.dataset.clip); const img = $("img", card); if (!img || !c || c.frames < 2) return;
    let t = 0, n = 1, d = 1;
    card.onmouseenter = () => { clearInterval(t); t = setInterval(() => { if (n + d > c.frames || n + d < 1) d = -d; n += d; img.src = petFrame(c, n); }, 1000 / (c.fps || 12)); };
    card.onmouseleave = () => { clearInterval(t); img.src = petFrame(c); n = 1; d = 1; };
  });
  if (P.clips.some(c => c.status === "queued" || c.status === "processing")) { clearTimeout(renderPetCard.t); renderPetCard.t = setTimeout(async () => { await loadPet(); renderPetCard(); }, 2000); }
}
const petClip = el => S.pet.clips.find(c => c.id === el.closest("[data-clip]").dataset.clip);
// size / ground sliders: live in the studio while dragging, saved when released
const petTune = (el, key, min, span) => {
  const c = petClip(el); c[key] = +el.value; el.style.setProperty("--v", ((+el.value - min) / span * 100) + "%");
  if (window.JayPet) JayPet.configure(S.pet);
  clearTimeout(petTune.t); petTune.t = setTimeout(guard(() => api("PATCH", `/api/pet/clips/${c.id}`, { [key]: c[key] })), 300);
};
async function savePet(patch) { S.pet = await api("PATCH", "/api/pet", patch); if (window.JayPet) JayPet.configure(S.pet); syncPetButton(); }
async function petAddModal() {
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = "video/*,image/*";
  const file = await new Promise(res => { inp.onchange = () => res(inp.files[0]); inp.click(); });
  if (!file) return;
  toast("Uploading…");
  const src = await api("POST", `/api/pet/sources?name=${encodeURIComponent(file.name)}`, file, true);
  const dur = Math.max(0, Math.round((src.duration || 0) * 10) / 10);
  const m = modal({ title: "Footage", wide: true, body: `${src.kind === "video" ? `<video class="pet-src" src="${src.url}" muted loop playsinline autoplay></video>
      <div class="pet-trim"><span>Start</span><input type="range" class="prog-range" id="trimA" min="0" max="${dur}" step="0.1" value="0" style="--v:0%"><b id="trimAv">0.0 s</b></div>
      <div class="pet-trim"><span>End</span><input type="range" class="prog-range" id="trimB" min="0" max="${dur}" step="0.1" value="${dur}" style="--v:100%"><b id="trimBv">${dur.toFixed(1)} s</b></div>` : `<img class="pet-src" src="${src.url}" alt="">`}
    <div class="row">${S.pet.behaviors.map((b, i) => `<label class="chip gray" style="cursor:pointer"><input type="radio" name="petb" value="${b}"${i === 0 ? " checked" : ""} hidden> ${BEH_ICON[b] || ""} ${b}</label>`).join("")}</div>`,
    foot: `<button class="btn" data-act="modal-close">Cancel</button><button class="btn primary" id="petAddGo">${ico("spark", 14)} Cut out</button>`,
    onMount: mm => {
      const sync = () => $$('input[name="petb"]', mm).forEach(r => r.parentElement.className = "chip " + (r.checked ? "solid" : "gray"));
      mm.addEventListener("change", e => { if (e.target.name === "petb") sync(); });
      sync();
      const v = $("video", mm);
      if (v) for (const [id, lab] of [["trimA", "trimAv"], ["trimB", "trimBv"]]) {
        const r = $("#" + id, mm);
        r.oninput = () => {
          const a = $("#trimA", mm), b = $("#trimB", mm);
          if (+a.value > +b.value - 0.3) (id === "trimA" ? a : b).value = id === "trimA" ? +b.value - 0.3 : +a.value + 0.3;
          r.style.setProperty("--v", (r.value / (dur || 1) * 100) + "%"); $("#" + lab, mm).textContent = (+r.value).toFixed(1) + " s";
          v.currentTime = +r.value;
        };
      }
      if (v) v.ontimeupdate = () => {
        if (!mm.contains(v) || !$("#trimA", mm)) { v.pause(); v.ontimeupdate = null; return; }   // dialog closed
        const a = +$("#trimA", mm).value, b = +$("#trimB", mm).value; if (v.currentTime > b || v.currentTime < a - 0.05) v.currentTime = a;
      };
    } });
  $("#petAddGo", m).onclick = guard(async () => {
    const behavior = ($('input[name="petb"]:checked', m) || {}).value || "idle";
    const start = $("#trimA", m) ? +$("#trimA", m).value : 0, end = $("#trimB", m) ? +$("#trimB", m).value : 0;
    await api("POST", "/api/pet/clips", { source: src.source, behavior, start, end: end >= dur - 0.05 ? 0 : end });
    closeModal(); await loadPet(); renderPetCard();
    toast("Cutting out your cat… (on this Mac)");
  });
}

function readAgentTable() {
  const list = S.agents.list.map(a => ({ ...a }));
  $$(".agents-t tbody tr").forEach(tr => {
    const a = list[+tr.dataset.i]; const g = k => $(`[data-k="${k}"]`, tr);
    a.enabled = g("enabled").checked; a.name = g("name").value.trim() || a.id; a.cmd = g("cmd").value.trim();
    if (g("args")) { a.args = g("args").value.trim(); a.modeArgs = { ...(a.modeArgs || {}), auto: g("auto").value.trim() }; }
  });
  const d = $('input[name="defagent"]:checked');
  return { default: d ? d.value : S.agents.default, list };
}

// ---------------------------------------------------------------- paging
function gotoPage(scope, n) {
  S.pg.page = n; renderPaperList();
  const top = $("#pcount");
  if (top) { const r = top.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * 0.6) top.scrollIntoView({ block: "start", behavior: "smooth" }); }
}
document.addEventListener("keydown", e => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
  if (!$("#modal").hidden || !$("#modal2").hidden || !$("#palette").hidden || !$("#presenter").hidden) return;
  const pager = location.hash.startsWith("#/papers") ? $("#pcount .pager") : null;
  if (!pager) return;
  const btn = $(`.pg-btns .icon-btn:${e.key === "ArrowLeft" ? "first-child" : "last-child"}`, pager);
  if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
});

// ---------------------------------------------------------------- collapsible sidebar
function toggleSide(force) {
  const on = force === undefined ? !document.body.classList.contains("side-collapsed") : force;
  document.body.classList.toggle("side-collapsed", on);
  localStorage.setItem("jayus-side", on ? "collapsed" : "open");
  const b = $("#sideToggle"); if (b) { b.title = on ? "Expand sidebar (⌘\\)" : "Collapse sidebar (⌘\\)"; b.textContent = on ? "»" : "«"; }
  setTimeout(() => { fitThumbs(); if (window.JayPet) JayPet.place(); }, 320);
}
if (localStorage.getItem("jayus-side") === "collapsed") toggleSide(true);
document.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "\\") { e.preventDefault(); toggleSide(); } });

// ---------------------------------------------------------------- editor: show / hide the Markdown source
function toggleSource(ed, force) {
  if (!ed) return;
  const hide = force === undefined ? !ed.classList.contains("no-src") : force;
  ed.classList.toggle("no-src", hide);
  localStorage.setItem("jayus-src-" + ed.dataset.kind, hide ? "hidden" : "shown");
  const b = $(".ed-src", ed); if (b) b.textContent = hide ? "✎ Show editor" : "✎ Hide editor";
  if (!hide) setTimeout(() => $("textarea[data-ch]", ed).focus(), 30);
}
document.addEventListener("keydown", e => {
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "e") {
    const ed = $(".editor", view()); if (ed) { e.preventDefault(); toggleSource(ed); }
  }
});

// ---------------------------------------------------------------- avatar
const initials = () => (S.state.owner || "Me").trim().split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
const avatarInner = () => S.state.avatar ? `<img src="${AU("/avatar.png")}?v=${S.state.avatar}" alt="">` : `<span>${esc(initials())}</span>`;
function renderIdentity() {
  $("#avatarBtn").innerHTML = avatarInner() + `<i aria-hidden="true">✎</i>`;
  $("#ownerName").textContent = S.state.owner ? `${S.state.owner}'s studio` : "working studio";
  // the browser tab and installed app use the avatar too, when there is one
  const icon = $('link[rel="icon"]');
  if (icon) { icon.href = S.state.avatar ? `${AU("/avatar.png")}?v=${S.state.avatar}` : "icon.svg"; icon.type = S.state.avatar ? "image/png" : "image/svg+xml"; }
  const touch = $('link[rel="apple-touch-icon"]');
  if (touch) touch.href = S.state.avatar && S.state.avatarIcon ? `${AU("/avatar-icon-192.png")}?v=${S.state.avatar}` : "icon-192.png";
}
function avatarModal() {
  modal({ title: "Avatar", body: `<div class="row" style="gap:22px;flex-wrap:nowrap"><div class="avatar xl">${avatarInner()}</div>
    <div class="stack" style="gap:10px"><p class="small muted">Square crop, 256 × 256. Drop an image here or choose one.</p>
    <div class="row"><button class="btn primary" data-act="avatar-upload">Upload…</button>${S.state.avatar ? `<button class="btn ghost" data-act="avatar-remove">Remove</button>` : ""}</div></div></div>`,
    onMount: m => {
      m.ondragover = e => e.preventDefault();
      m.ondrop = e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) uploadAvatar(f); };
    } });
}
function pickAvatar() {
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
  inp.onchange = () => { if (inp.files[0]) uploadAvatar(inp.files[0]); };
  inp.click();
}
const loadImage = src => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error("Could not read that image")); i.src = src; });
const toPng = c => new Promise(ok => c.toBlob(ok, "image/png"));
// centre square crop of any image
function squareCanvas(img, N) {
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const c = document.createElement("canvas"); c.width = c.height = N;
  const ctx = c.getContext("2d"); ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, N, N);
  return c;
}
// app icon: the avatar in a rounded square with the standard margin, transparent outside (like other Mac app icons)
function iconCanvas(img, N) {
  const c = document.createElement("canvas"); c.width = c.height = N;
  const ctx = c.getContext("2d"); ctx.imageSmoothingQuality = "high";
  const pad = Math.round(N * 0.08), size = N - 2 * pad, r = size * 0.225;
  ctx.save(); ctx.beginPath(); ctx.roundRect(pad, pad, size, size, r); ctx.clip();
  ctx.drawImage(squareCanvas(img, size), pad, pad);
  ctx.restore();
  return c;
}
async function uploadAvatarIcons(img) {
  let r;
  for (const n of [512, 192]) r = await api("POST", `/api/avatar?kind=icon-${n}`, await toPng(iconCanvas(img, n)), true);
  S.state.avatarIcon = r.avatarIcon;
  const link = $('link[rel="manifest"]'); if (link) link.href = "manifest.webmanifest?v=" + Date.now();
}
const uploadAvatar = guard(async file => {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file");
  const url = URL.createObjectURL(file);
  const img = await loadImage(url);
  URL.revokeObjectURL(url);
  const r = await api("POST", "/api/avatar?kind=main", await toPng(squareCanvas(img, 512)), true);
  S.state.avatar = r.avatar;
  await uploadAvatarIcons(img);
  renderIdentity(); closeModal();
  if (location.hash === "#/settings") viewSettings();
  toast("Avatar updated");
});

// ---------------------------------------------------------------- command palette
function paletteItems(q) {
  q = q.trim().toLowerCase();
  const out = [];
  const act = [["＋", "New project", () => A["new-project"]()], ["＋", "Add paper", () => A["add-paper"]()], ["✎", "New blog post", () => A["new-blog"]()], ["✎", "New note", () => A["note-new"]()], ["⇣", "Import notes from a folder", () => A["note-import"]()], ["✦", "Ask JaYus", () => openDock()], ["✦", "New agent task", taskNew], ["◐", "Toggle dark mode", () => A.theme()]];
  for (const [i, t, fn] of act) if (!q || t.toLowerCase().includes(q)) out.push({ g: "Actions", i, t, fn });
  for (const p of S.projects) {
    if (!q || (p.name + " " + p.description + " " + (p.tags || []).join(" ")).toLowerCase().includes(q)) out.push({ g: "Projects", i: p.icon, t: p.name, s: `${prog(p)}%`, fn: () => location.hash = "#/project/" + p.id });
    if (q) {
      for (const x of p.parts || []) if ((x.name + " " + (x.description || "")).toLowerCase().includes(q)) out.push({ g: "Parts", i: "▦", t: x.name, s: p.name, fn: () => location.hash = "#/project/" + p.id });
      for (const x of p.qa || []) if ((x.question + " " + x.answer).toLowerCase().includes(q)) out.push({ g: "Troubleshooting", i: x.status === "resolved" ? "✓" : "?", t: x.question, s: p.name, fn: () => { S.qaFilter = "all"; S.qaQuery = q; location.hash = "#/project/" + p.id + "/qa"; } });
    }
  }
  if (q && S.notes) {
    const cn = id => ((S.notes.collections.find(c => c.id === id) || {}).name || "");
    for (const c of S.notes.collections) if (c.name.toLowerCase().includes(q)) out.push({ g: "Notes", i: "▤", t: c.name, s: c.kind, fn: () => location.hash = "#/notes/" + c.id });
    for (const n of S.notes.notes) if ((n.title + " " + n.labels.join(" ") + " " + cn(n.collection) + " " + n.excerpt).toLowerCase().includes(q)) out.push({ g: "Notes", i: "✎", t: n.title, s: cn(n.collection), fn: () => location.hash = "#/read/note/" + n.id });
    out.push({ g: "Notes", i: "⌕", t: `Search inside all notes for “${q}”`, fn: () => { S.nq = q; S.nsel = "all"; location.hash = "#/notes/all"; if (location.hash === "#/notes/all") route(); } });
  }
  if (q) {
    for (const b of S.blogs) if ((b.title + " " + b.content).toLowerCase().includes(q)) out.push({ g: "Blogs", i: "✎", t: b.title, s: b.published ? "published" : "draft", fn: () => location.hash = "#/blog/" + b.id });
    if (S.papers) {
      const terms = q.split(/\s+/);
      S.papers.papers.filter(p => { const h = (p.title + " " + p.venue + " " + p.section).toLowerCase(); return terms.every(t => h.includes(t)); }).slice(0, 12)
        .forEach(p => out.push({ g: "Papers", i: p.read ? "✓" : "❡", t: p.title, s: p.venue, fn: () => paperOpen(p.id) }));
      if (S.papers.papers.length) out.push({ g: "Papers", i: "⌕", t: `Search all papers for “${q}”`, fn: () => { S.pq = q; location.hash = "#/papers"; if (location.hash === "#/papers") route(); } });
    }
  }
  return out.slice(0, 40);
}
function openPalette() {
  const w = $("#palette"); w.hidden = false;
  w.innerHTML = `<div class="palette"><input type="text" placeholder="Search or run a command…" id="palQ"><div class="res" id="palR"></div></div>`;
  let sel = 0, items = [];
  const draw = () => {
    items = paletteItems($("#palQ").value); let g = "";
    $("#palR").innerHTML = items.map((it, i) => { const head = it.g !== g ? `<div class="grp">${it.g}</div>` : ""; g = it.g; return head + `<div class="it ${i === sel ? "sel" : ""}" data-i="${i}"><b>${esc(it.i || "")}</b><span>${esc(it.t)}</span><small>${esc(it.s || "")}</small></div>`; }).join("") || `<div class="muted small" style="padding:14px">No results</div>`;
    const s = $(".it.sel", w); if (s) s.scrollIntoView({ block: "nearest" });
  };
  const go = i => { const it = items[i]; closePalette(); if (it) it.fn(); };
  $("#palQ").oninput = () => { sel = 0; draw(); };
  $("#palQ").onkeydown = e => {
    if (e.key === "ArrowDown") { sel = Math.min(items.length - 1, sel + 1); draw(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
    else if (e.key === "Enter") go(sel);
    else if (e.key === "Escape") closePalette();
  };
  w.onclick = e => { const it = e.target.closest(".it"); if (it) go(+it.dataset.i); else if (e.target === w) closePalette(); };
  if (!S.papers) loadPapers().then(draw).catch(() => {});
  if (!S.notes) loadNotes().then(draw).catch(() => {});
  draw(); $("#palQ").focus();
}
function closePalette() { const w = $("#palette"); w.hidden = true; w.innerHTML = ""; }

// ---------------------------------------------------------------- markdown toolbar
function mdInsert(ta, kind) {
  const [a, b] = [ta.selectionStart, ta.selectionEnd]; const sel = ta.value.slice(a, b);
  const wrap = { b: ["**", "**", "bold"], i: ["*", "*", "italic"], code: ["`", "`", "code"], math: ["$", "$", "x^2"], link: ["[", "](https://)", "text"] }[kind];
  let ins;
  if (wrap) ins = wrap[0] + (sel || wrap[2]) + wrap[1];
  else if (kind === "h2") ins = "\n## " + (sel || "Heading") + "\n";
  else if (kind === "ul") ins = (sel || "item").split("\n").map(l => "- " + l).join("\n");
  else if (kind === "task") ins = (sel || "task").split("\n").map(l => "- [ ] " + l).join("\n");
  ta.setRangeText(ins, a, b, "end"); ta.focus(); ta.dispatchEvent(new Event("input", { bubbles: true }));
}

// ---------------------------------------------------------------- back to top (reader)
// Once a blog post, note or material has been scrolled a screen or so, a round ↑ button appears bottom-right.
const toTop = document.createElement("button");
toTop.id = "toTop"; toTop.className = "to-top"; toTop.title = "Back to top"; toTop.setAttribute("aria-label", "Back to top");
toTop.innerHTML = ico("up", 18); toTop.hidden = true;
document.body.appendChild(toTop);
const syncToTop = () => { const v = view(); toTop.hidden = !(v && v.querySelector(":scope > .reader") && v.scrollTop > Math.max(500, v.clientHeight * .6)); };
view().addEventListener("scroll", syncToTop, { passive: true });
addEventListener("hashchange", () => setTimeout(syncToTop, 50));
toTop.addEventListener("click", () => { view().scrollTo({ top: 0, behavior: "smooth" }); toTop.blur(); });

// ---------------------------------------------------------------- wide tables
// A rendered table whose columns don't fit gets .overflow (first column sticky, see app.css) and can be dragged
// sideways with the mouse; .at-start / .at-end drive the edge shadow and fade.
const tableEdges = w => {
  const over = w.scrollWidth > w.clientWidth + 1;
  w.classList.toggle("overflow", over);
  w.classList.toggle("at-start", w.scrollLeft <= 1);
  w.classList.toggle("at-end", !over || w.scrollLeft + w.clientWidth >= w.scrollWidth - 1);
};
const tableRO = new ResizeObserver(es => es.forEach(e => { const w = e.target.closest(".table-wrap"); if (w) tableEdges(w); }));
const watchTables = root => (root.matches?.(".prose .table-wrap") ? [root] : [...(root.querySelectorAll?.(".prose .table-wrap") || [])])
  .forEach(w => { if (w._watched) return; w._watched = true; tableRO.observe(w); if (w.firstElementChild) tableRO.observe(w.firstElementChild); tableEdges(w); paginateTable(w); });

// ---------------------------------------------------------------- long tables
// A rendered table with more than TBL_MIN (15) body rows gets a pager under it: a row filter, previous / next, and a
// rows-per-page choice (remembered). Rows off the current page get [hidden]; printing shows them all (app.css).
// tblReveal(el) turns to the page that holds el, so bookmark, highlight and outline jumps still land.
const TBL_MIN = 15, TBL_SIZES = [10, 25, 50, 100, 0];   // 0 = all rows; tables over TBL_MIN rows are paged
function paginateTable(w) {
  const tb = w.querySelector(":scope > table > tbody"); if (!tb || w._pg) return;
  const rows = [...tb.rows]; if (rows.length <= TBL_MIN) return;
  const raw = localStorage.getItem("jayus-tbl-size"), saved = raw === null ? NaN : +raw;   // nothing saved -> first size, not "all"
  const pg = w._pg = { rows, page: 0, size: TBL_SIZES.includes(saved) ? saved : TBL_SIZES[0], q: "", match: rows };
  const bar = document.createElement("div"); bar.className = "tbl-pager";
  bar.innerHTML = `<input type="search" class="tbl-q" placeholder="Filter ${rows.length} rows…" aria-label="Filter table rows">
    <span class="tbl-nav"><button type="button" class="icon-btn sm tbl-prev" aria-label="Previous page">‹</button><span class="tbl-info" aria-live="polite"></span><button type="button" class="icon-btn sm tbl-next" aria-label="Next page">›</button></span>
    <select class="tbl-size" aria-label="Rows per page">${TBL_SIZES.map(n => `<option value="${n}"${n === pg.size ? " selected" : ""}>${n ? n + " / page" : "All rows"}</option>`).join("")}</select>`;
  w.after(bar);
  const $q = bar.querySelector(".tbl-q"), $info = bar.querySelector(".tbl-info"), $prev = bar.querySelector(".tbl-prev"), $next = bar.querySelector(".tbl-next");
  const pages = () => pg.size ? Math.max(1, Math.ceil(pg.match.length / pg.size)) : 1;
  pg.render = () => {
    pg.page = Math.min(Math.max(0, pg.page), pages() - 1);
    const a = pg.size ? pg.page * pg.size : 0, b = pg.size ? Math.min(a + pg.size, pg.match.length) : pg.match.length;
    const on = new Set(pg.match.slice(a, b));
    for (const r of rows) r.hidden = !on.has(r);
    const n = pg.match.length, of = pg.q ? `${n} matches (${rows.length} rows)` : `${rows.length} rows`;
    $info.textContent = n ? (pages() > 1 ? `Page ${pg.page + 1} / ${pages()} · ${a + 1}–${b} of ${of}` : of) : "No rows match";
    $prev.disabled = pg.page === 0; $next.disabled = pg.page >= pages() - 1;
    tableEdges(w);
  };
  const turn = d => { pg.page += d; pg.render(); const r = w.getBoundingClientRect(); if (r.top < 0) scrollViewTo(w, 72); };
  $prev.addEventListener("click", () => turn(-1));
  $next.addEventListener("click", () => turn(1));
  bar.querySelector(".tbl-size").addEventListener("change", e => { pg.size = +e.target.value; localStorage.setItem("jayus-tbl-size", pg.size); pg.page = 0; pg.render(); });
  let t;
  $q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => {
    pg.q = $q.value.trim().toLowerCase();
    pg.match = pg.q ? rows.filter(r => r.textContent.toLowerCase().includes(pg.q)) : rows;
    pg.page = 0; pg.render();
  }, 120); });
  pg.render();
}
function tblReveal(el) {
  const tr = el?.closest?.("tr"); const w = tr?.closest(".table-wrap"); const pg = w?._pg;
  if (!pg || !tr.hidden) return;
  if (!pg.match.includes(tr)) { pg.q = ""; pg.match = pg.rows; const q = w.nextElementSibling?.querySelector(".tbl-q"); if (q) q.value = ""; }
  pg.page = pg.size ? Math.floor(pg.match.indexOf(tr) / pg.size) : 0; pg.render();
}
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && watchTables(n)))).observe(document.body, { childList: true, subtree: true });
watchTables(document.body);
document.addEventListener("scroll", e => { const w = e.target; if (w.classList?.contains("table-wrap")) tableEdges(w); }, { capture: true, passive: true });
document.addEventListener("pointerdown", e => {
  const w = e.target.closest?.(".prose .table-wrap.overflow");
  if (!w || e.button !== 0 || e.pointerType !== "mouse" || e.target.closest("a, button, input, textarea, select, [contenteditable=true]")) return;
  const x0 = e.clientX, s0 = w.scrollLeft; let moved = false;
  const move = ev => {
    const dx = ev.clientX - x0;
    if (!moved && Math.abs(dx) < 4) return;
    if (!moved) { moved = true; w.classList.add("dragging"); getSelection()?.removeAllRanges(); }
    w.scrollLeft = s0 - dx; ev.preventDefault();
  };
  const up = () => {
    removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
    w.classList.remove("dragging");
    if (!moved) return;   // the click that ends a drag is swallowed, so a drag over a link doesn't open it
    const eat = ev => { ev.stopPropagation(); ev.preventDefault(); };
    addEventListener("click", eat, { capture: true, once: true }); setTimeout(() => removeEventListener("click", eat, { capture: true }), 0);
  };
  addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
});

// ---------------------------------------------------------------- actions (click)
const ctxPart = el => { const p = getP(view().dataset.pid); const card = el.closest("[data-part]"); const x = card && p.parts.find(y => y.id === card.dataset.part); return { p, x, card }; };
const A = {
  "modal-close": closeModal,
  "skip": () => { const v = $("#view"); v.tabIndex = -1; v.focus(); },
  "present-close": closePresenter,
  "present-full": () => toggleFullscreen(),
  present: el => present(el.dataset.url),
  palette: openPalette,
  dock: () => openDock(),
  "dock-close": closeDock,
  "dock-new": async () => { const ctx = S.dock.ctx || null; S.dock.chatId = null; await openDock(ctx, undefined, { fresh: true }); },
  menu: () => innerWidth <= 820 ? document.body.classList.toggle("menu") : toggleSide(),
  "side-toggle": () => toggleSide(),
  theme: () => {
    const r = document.documentElement; const cur = r.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = cur === "dark" ? "light" : "dark"; r.setAttribute("data-theme", next); localStorage.setItem("jayus-theme", next);
  },
  "new-project": async () => {
    const v = await formModal({ title: "New project", okLabel: "Create", fields: [
      { name: "name", label: "Name", required: true, placeholder: "e.g. SpatialArena 2.0" }, { name: "icon", label: "Icon (emoji)", value: "📁" },
      { name: "description", label: "One-line description", type: "textarea", rows: 2 }, { name: "path", label: "Local folder (optional)", placeholder: "/Users/…/Projects/…" },
      { name: "parts", label: "Parts (one per line, optional)", type: "textarea", rows: 4, placeholder: "Data\nModel\nEvaluation\nPaper" }] });
    if (!v || !v.name.trim()) return;
    const p = await api("POST", "/api/projects", { name: v.name, icon: v.icon, description: v.description, paths: v.path ? [v.path] : [] });
    const parts = v.parts.split("\n").map(s => s.trim()).filter(Boolean);
    if (parts.length) { snapP(p); p.parts = parts.map(n => ({ id: uid("p"), name: n, description: "", status: "todo", progress: 0, updates: [], tasks: [] })); await putP(p); }
    await loadProjects(); location.hash = "#/project/" + p.id;
  },
  "p-icon": async () => { const p = getP(view().dataset.pid); const v = await formModal({ title: "Project icon", fields: [{ name: "icon", label: "Emoji", value: p.icon }] }); if (v) { p.icon = v.icon || "📁"; await saveP(p, 0); viewProject(p.id, curTab()); } },
  "p-tag-add": async () => { const p = getP(view().dataset.pid); const v = await formModal({ title: "Add tag", fields: [{ name: "t", label: "Tag" }] }); if (v && v.t.trim()) { p.tags = [...new Set([...(p.tags || []), v.t.trim()])]; await saveP(p, 0); viewProject(p.id, curTab()); } },
  "p-tag-del": async el => { const p = getP(view().dataset.pid); p.tags = (p.tags || []).filter(t => t !== el.dataset.t); await saveP(p, 0); viewProject(p.id, curTab()); },
  "p-ask": () => openDock(),
  "p-present": guard(async () => {
    const p = getP(view().dataset.pid); if ((p.decks || []).length) return present(`/ext/${p.id}/0/index.html`);
    presentOpen();
    try { await flushProject(p); const d = await api("POST", `/api/projects/${p.id}/slides`); p.deck = { url: d.url, at: new Date().toISOString(), slides: d.slides }; present(d.url); }
    catch (e) { closePresenter(); throw e; }
  }),
  "p-slides": guard(async () => { const p = getP(view().dataset.pid); await flushProject(p); const d = await api("POST", `/api/projects/${p.id}/slides`); p.deck = { url: d.url, at: new Date().toISOString(), slides: d.slides }; p.deckI18n = d.i18n || {}; toast(`Deck ready · ${d.slides} slides${Object.keys(p.deckI18n).length ? " · " + Object.keys(p.deckI18n).map(l => LANG_NAMES[l] || l).join(", ") + " too" : ""}`); tabSlides(p); }),
  "p-slides-agent": guard(async () => {
    const p = getP(view().dataset.pid); await flushProject(p);
    const r = await api("POST", `/api/projects/${p.id}/slides-agent`, { agent: $("#slideAgent").value, instructions: $("#slideInstr").value });
    jobModal(r.jobId, "Crafting slides: " + p.name, ev => { if (ev.ok) toast("Agent deck ready"); });
  }),
  "p-delete": guard(async () => { const p = getP(view().dataset.pid); if (!(await confirmBox(`Delete <b>${esc(p.name)}</b> and all its parts, logs and Q&amp;A?`))) return; await api("DELETE", "/api/projects/" + p.id); await loadProjects(); location.hash = "#/projects"; }),
  "part-status-next": el => {
    const { p, x } = ctxPart(el); const order = ["todo", "doing", "blocked", "done"];
    x.status = order[(order.indexOf(x.status) + 1) % order.length];
    if (x.status === "done") x.progress = 100;
    saveP(p, 0); refreshPart(p, x);
  },
  "part-add": async () => {
    const p = getP(view().dataset.pid);
    const v = await formModal({ title: "Add part", fields: [{ name: "name", label: "Name", required: true }, { name: "description", label: "Description", type: "textarea", rows: 2 }] });
    if (!v || !v.name.trim()) return;
    p.parts = [...(p.parts || []), { id: uid("p"), name: v.name.trim(), description: v.description, status: "todo", progress: 0, updates: [], tasks: [] }];
    await saveP(p, 0); viewProject(p.id, "progress");
  },
  "part-edit": async el => {
    const { p, x } = ctxPart(el);
    const v = await formModal({ title: "Edit part", fields: [{ name: "name", label: "Name", required: true, value: x.name }, { name: "description", label: "Description", type: "textarea", rows: 2, value: x.description }] });
    if (!v) return; x.name = v.name.trim() || x.name; x.description = v.description; await saveP(p, 0); viewProject(p.id, "progress");
  },
  "part-del": async el => { const { p, x } = ctxPart(el); if (!(await confirmBox(`Delete part <b>${esc(x.name)}</b> with its tasks and log?`))) return; p.parts = p.parts.filter(y => y !== x); await saveP(p, 0); viewProject(p.id, "progress"); },
  "part-up": async el => { const { p, x } = ctxPart(el); const i = p.parts.indexOf(x); if (i > 0) { [p.parts[i - 1], p.parts[i]] = [p.parts[i], p.parts[i - 1]]; await saveP(p, 0); tabProgress(p); } },
  "part-down": async el => { const { p, x } = ctxPart(el); const i = p.parts.indexOf(x); if (i < p.parts.length - 1) { [p.parts[i + 1], p.parts[i]] = [p.parts[i], p.parts[i + 1]]; await saveP(p, 0); tabProgress(p); } },
  "task-meta": el => { const { p, x } = ctxPart(el); const t = (x.tasks || []).find(y => y.id === el.closest("[data-task]").dataset.task); if (t) taskMetaModal(p, x, t); },
  "task-del": async el => { const { p, x } = ctxPart(el); const id = el.closest("[data-task]").dataset.task; x.tasks = x.tasks.filter(t => t.id !== id); syncFromTasks(x); await saveP(p, 0); refreshPart(p, x); },
  "upd-del": async el => { const { p, x } = ctxPart(el); const id = el.closest("[data-upd]").dataset.upd; if (!(await confirmBox("Delete this log entry?"))) return; x.updates = x.updates.filter(u => u.id !== id); await saveP(p, 0); refreshPart(p, x); },
  "qa-filter": el => { S.qaFilter = el.dataset.f; tabQA(getP(view().dataset.pid)); },
  "qa-add": () => qaForm(getP(view().dataset.pid)),
  "qa-edit": el => { const p = getP(view().dataset.pid); qaForm(p, p.qa.find(q => q.id === el.closest("[data-qa]").dataset.qa)); },
  "qa-toggle": async el => { const p = getP(view().dataset.pid); const q = p.qa.find(y => y.id === el.closest("[data-qa]").dataset.qa); q.status = q.status === "resolved" ? "open" : "resolved"; q.updated = new Date().toISOString(); await saveP(p, 0); tabQA(p); },
  "qa-del": async el => { const p = getP(view().dataset.pid); const id = el.closest("[data-qa]").dataset.qa; if (!(await confirmBox("Delete this Q&amp;A entry?"))) return; p.qa = p.qa.filter(q => q.id !== id); await saveP(p, 0); tabQA(p); },
  "qa-ask": el => { const p = getP(view().dataset.pid); const q = p.qa.find(y => y.id === el.closest("[data-qa]").dataset.qa); openDock({ type: "project", id: p.id, cwd: (p.paths || [])[0] }, `Help me troubleshoot this problem in the project:\n\n${q.question}${q.answer ? "\n\nWhat I know so far:\n" + q.answer : ""}`); },
  "prop-ai": () => { const p = getP(view().dataset.pid); openDock({ type: "project", id: p.id, cwd: (p.paths || [])[0] }, "Draft a concise project proposal in Markdown (## Motivation, ## Goals, ## Approach, ## Milestones, ## Risks) based on the project context. Output only the Markdown so I can paste it into the proposal editor."); },
  "psec-del": async el => { const p = getP(view().dataset.pid); p.paperSections = (p.paperSections || []).filter(s => s !== el.dataset.s); await saveP(p, 0); tabSettings(p); },
  digest: guard(async el => {
    const s = el.dataset.s;
    const r = await api("POST", "/api/papers/digest", { sectionTitle: s, agent: S.agents.default });
    jobModal(r.jobId, "Digest: " + s, async ev => { if (ev.ok) { await loadPapers(); route(); } });
  }),
  "link-del": async el => { const p = getP(view().dataset.pid); p.links.splice(+el.dataset.i, 1); await saveP(p, 0); tabSettings(p); },
  "path-del": async el => { const p = getP(view().dataset.pid); p.paths.splice(+el.dataset.i, 1); await saveP(p, 0); tabSettings(p); },
  md: el => { const ta = el.closest(".editor").querySelector("textarea"); mdInsert(ta, el.dataset.md); },

  // papers
  "add-paper": guard(async () => {
    if (!S.papers) await loadPapers();
    const v = await paperForm(null);
    if (!v) return;
    const r = await api("POST", "/api/papers", { ...v, score: +v.score });
    S.papers = r; toast("Added to the reading list"); if (location.hash.startsWith("#/papers")) viewPapers(S.psec);
  }),
  "add-section": guard(async () => {
    const v = await formModal({ title: "New section", fields: [{ name: "title", label: "Title" }, { name: "parentId", label: "Inside", type: "select", value: S.psec || "", options: [{ value: "", label: "— top level (##) —" }, ...sectionOptions()] }] });
    if (!v || !v.title.trim()) return;
    S.papers = await api("POST", "/api/papers/sections", v); viewPapers(S.psec);
  }),
  "paper-read": guard(async el => {
    const x = S.papers.papers.find(p => p.id === el.dataset.id);
    const r = await api("PATCH", "/api/papers/" + x.id, { read: !x.read });
    S.papers = r; refreshPaperViews(r.id);
  }),
  "paper-score": guard(async el => {
    const x = S.papers.papers.find(p => p.id === el.dataset.id); const n = +el.dataset.n;
    const r = await api("PATCH", "/api/papers/" + x.id, { score: x.score === n ? 0 : n });
    S.papers = r; refreshPaperViews(r.id);
  }),
  "paper-open": el => paperOpen(el.dataset.id),
  "paper-sum": guard(el => paperSummarize(el.dataset.id, ($("#sumAgent") || {}).value)),
  "paper-chat": el => { closeModal(); openDock({ type: "paper", id: el.dataset.id }, "Explain the key idea of this paper and how it relates to my projects."); },
  "paper-edit": guard(async el => {
    const x = S.papers.papers.find(p => p.id === el.dataset.id); closeModal();
    const v = await paperForm(x); if (!v) return;
    const r = await api("PATCH", "/api/papers/" + x.id, { ...v, score: +v.score });
    S.papers = r; toast("Saved"); refreshPaperViews();
  }),
  "paper-del": guard(async el => {
    const x = S.papers.papers.find(p => p.id === el.dataset.id);
    if (!(await confirmBox(`Remove <b>${esc(x.title)}</b> from the reading list?`, "Remove"))) return;
    S.papers = await api("DELETE", "/api/papers/" + x.id); toast("Removed (backup kept)"); refreshPaperViews();
  }),

  // blogs
  "new-blog": guard(async () => {
    const v = await formModal({ title: "New blog post", okLabel: "Create", fields: [{ name: "title", label: "Title" }, { name: "category", label: "Category", value: "Research" }, { name: "summary", label: "One-line summary" }] });
    if (!v) return;
    const b = await api("POST", "/api/blogs", v); await loadBlogs(); location.hash = "#/blog/" + b.id;
  }),
  "blog-publish": guard(async () => {
    const b = curBlog(); await flushBlog(b);
    if (!(await confirmBox(`Write <b>blog-posts/${esc(b.slug)}.html</b> into the site repo and list it on the homepage? (Nothing is pushed until you press ⇪ Push.)`, b.published ? "Update" : "Publish", false))) return;
    const r = await api("POST", `/api/blogs/${b.id}/publish`); Object.assign(b, r);
    toast(r.published.indexed ? "Published locally and added to the blog list" : "Published (could not update blog_pagination.js)");
    viewBlog(b.id); window.open(r.preview, "_blank");
  }),
  "blog-unpublish": guard(async () => { const b = curBlog(); if (!(await confirmBox("Remove the published page and its homepage entry from the site repo?", "Unpublish"))) return; Object.assign(b, await api("POST", `/api/blogs/${b.id}/unpublish`)); b.published = null; viewBlog(b.id); }),
  "blog-slides": guard(async () => {
    const b = curBlog(); presentOpen();
    try { await flushBlog(b); const d = await api("POST", `/api/blogs/${b.id}/slides`); b.deck = { url: d.url }; present(d.url); }
    catch (e) { closePresenter(); throw e; }
  }),
  "ed-src": el => toggleSource(el.closest(".editor")),
  "ed-full": el => { const ed = el.closest(".editor"); fsElement() === ed ? exitFullscreen() : enterFullscreen(ed); },
  "app-full": () => fsElement() ? exitFullscreen() : enterFullscreen(document.documentElement),
  "blog-del": guard(async () => { const b = curBlog(); if (!(await confirmBox(`Delete <b>${esc(b.title)}</b>${b.published ? " and unpublish it" : ""}?`))) return; await api("DELETE", "/api/blogs/" + b.id); await loadBlogs(); location.hash = "#/blogs"; }),
  "blog-ask": () => { const b = curBlog(); openDock({ type: "blog", id: b.id, cwd: S.state.config.blogRepo }, "Review this draft: point out unclear passages, missing context and a better title. Keep my voice."); },
  "git-status": guard(async () => { const r = await api("GET", "/api/blog-git/status"); modal({ title: "Site repo status", body: `<div class="log">${esc(r.out || "(clean)")}</div>` }); }),
  "git-push": guard(async () => {
    const st = await api("GET", "/api/blog-git/status");
    const v = await formModal({ title: "Commit & push blog files", okLabel: "Commit & push", fields: [
      { type: "html", html: `<p class="small muted">Only blog files are committed (blog-posts/, resources/blog/, resources/jayus-theme/, blog_pagination.js). Pushing publishes them on GitHub Pages.</p><div class="log">${esc(st.out || "(clean)")}</div>` },
      { name: "message", label: "Commit message", value: "Update blog posts" }] });
    if (!v) return;
    const r = await api("POST", "/api/blog-git/push", v);
    modal({ title: r.ok ? "Pushed ✓" : "Push failed", body: `<div class="log">${r.log.map(l => `$ ${esc(l.cmd)}\n${esc(l.out)}`).join("\n\n")}</div>` });
  }),

  // decks, jobs, chats, skills
  "deck-lang": el => { const p = getP(view().dataset.pid); S.deckLang = { ...(S.deckLang || {}), [p.id]: el.dataset.lang }; tabSlides(p); },
  "deck-ver": el => { S.deckSel[el.dataset.gi] = el.dataset.name; viewSlides(); },
  "deck-link-sel": el => { const p = getP(view().dataset.pid); S.deckLinkSel = { ...(S.deckLinkSel || {}), [p.id]: +el.dataset.i }; tabSlides(p); },
  "deck-del": guard(async el => { if (!(await confirmBox("Delete this deck folder?"))) return; await api("DELETE", "/api/decks/" + el.dataset.name); viewSlides(); }),
  "job-open": async el => { const j = await api("GET", "/api/jobs/" + el.dataset.id); jobModal(j.id, j.title); },
  "job-del": guard(async el => { await api("DELETE", "/api/jobs/" + el.dataset.id); viewJobs(); }),
  "chat-new": guard(async () => { const c = await api("POST", "/api/chats", {}); location.hash = "#/agents/" + c.id; }),
  "chat-del": guard(async (el, e) => {
    e && e.preventDefault(); e && e.stopPropagation();
    if (!(await confirmBox("Delete this chat? Its messages and the agent's saved session transcript are removed."))) return;
    await api("DELETE", "/api/chats/" + el.dataset.id);
    if (S.dock && S.dock.chatId === el.dataset.id) S.dock = {};
    const cur = location.hash.split("/")[2];
    if (cur === el.dataset.id) location.hash = "#/agents"; else viewAgents(cur);
    toast("Chat deleted");
  }),
  "chat-reset": guard(async el => {
    const box = el.closest("[data-chat]"); const id = box.dataset.chat;
    if (!(await confirmBox("Start a new agent session? The agent forgets this conversation (its saved transcript is deleted); the messages stay here and the project context is sent again.", "New session", false))) return;
    await api("POST", `/api/chats/${id}/reset`);
    mountChat(box, id, { compact: !$("[data-ch=chat-title]", box) });
    toast("New session: the next message starts fresh");
  }),
  "task-new": guard(taskNew),
  "skill-run": guard(el => skillRun(el.dataset.s)),
  "prop-export": guard(async el => { const p = getP(view().dataset.pid); await flushProject(p); await exportDoc(el, `/api/projects/${p.id}/proposal`); }),
  "blog-export": guard(async el => { const b = curBlog(); await flushBlog(b); await exportDoc(el, `/api/blogs/${b.id}/post`); }),
  "mat-add": el => { const p = getP(view().dataset.pid); matAddModal(p, el.closest("[data-part]") && el.closest("[data-part]").dataset.part); },
  "mat-unlink": guard(async el => { const { p, x } = ctxPart(el); x.materials = (x.materials || []).filter(id => id !== el.dataset.mid); await saveP(p, 0); refreshPart(p, x); }),
  "mat-rename": guard(async el => {
    const pid = view().dataset.pid, m = S.mats[pid].find(y => y.id === el.closest("[data-mid]").dataset.mid);
    const v = await formModal({ title: "Rename", fields: [{ name: "name", label: "Name", required: true, value: m.name }] }); if (!v || !v.name.trim()) return;
    await api("PUT", `/api/projects/${pid}/materials/${m.id}`, { name: v.name.trim() }); await loadMats(pid); tabMaterials(getP(pid));
  }),
  "mat-del": guard(async el => {
    const card = el.closest("[data-mid]"); const pid = card ? view().dataset.pid : location.hash.split("/")[2];
    const mid = card ? card.dataset.mid : S.mat.id; const m = (S.mats[pid] || []).find(y => y.id === mid) || S.mat;
    if (!(await confirmBox(`Delete <b>${esc(m.name)}</b> and its files from the studio?`))) return;
    await api("DELETE", `/api/projects/${pid}/materials/${mid}`);
    const p = getP(pid); for (const x of p.parts || []) if ((x.materials || []).includes(mid)) x.materials = x.materials.filter(y => y !== mid);
    await saveP(p, 0); await loadMats(pid);
    if (card) tabMaterials(p); else location.hash = `#/project/${pid}/materials`;
  }),
  "mat-convert": guard(async el => { const pid = location.hash.split("/")[2]; el.disabled = true; el.textContent = "Converting…";
    try { const r = await api("POST", `/api/projects/${pid}/materials/${S.mat.id}/convert`); await loadMats(pid); toast("Converted: " + r.name); location.hash = `#/material/${pid}/${r.id}`; }
    finally { el.disabled = false; el.textContent = "Convert to note"; } }),
  "mat-export": guard(async el => { const pid = location.hash.split("/")[2]; await saveMat(S.mat, 0); await exportDoc(el, `/api/projects/${pid}/materials/${S.mat.id}/doc`); }),
  "pet-add": guard(() => petAddModal()),
  "pet-toggle": guard(async () => {
    if (!S.pet) await loadPet();
    if (!S.pet.clips.some(c => c.status === "ready")) { location.hash = "#/settings"; toast("Add a video or photo of your cat"); return; }
    await savePet({ enabled: !S.pet.enabled }); renderPetCard();
  }),
  "pet-face": guard(async el => { const c = petClip(el); await api("PATCH", `/api/pet/clips/${c.id}`, { facing: c.facing === "left" ? "right" : "left" }); await loadPet(); renderPetCard(); }),
  "pet-del": guard(async el => { const c = petClip(el); if (!(await confirmBox("Delete this clip?"))) return; await api("DELETE", `/api/pet/clips/${c.id}`); await loadPet(); renderPetCard(); }),
  "deck-unlink": guard(async el => { const p = getP(view().dataset.pid); if (!(await confirmBox("Unlink this deck from the project? The folder itself is not touched.", "Unlink"))) return; Object.assign(p, await api("DELETE", `/api/projects/${p.id}/decks/${el.dataset.i}`)); tabSlides(p); }),
  "deck-link": guard(async () => {
    const p = getP(view().dataset.pid);
    const more = (p.decks || []).length > 0;   // adding a second deck (a short version, …) next to the linked one
    const v = await formModal({ title: more ? "Add another deck" : "Link an existing deck", okLabel: "Link", fields: [
      { name: "path", label: "Deck folder, or a deck file in it", value: more ? p.decks[0].path + "/" : (p.paths || [])[0] || "", hint: "A folder opens at its index.html; give a file (e.g. …/slides/short.html) for another deck of the same folder. Served in place and read-only." },
      { name: "title", label: "Title (optional)" }, ...(more ? [{ name: "label", label: "Tab label", value: "", hint: "Shown on the project's slides card, e.g. 2.5 min" }] : [])] });
    if (!v || !v.path.trim()) return;
    Object.assign(p, await api("POST", `/api/projects/${p.id}/decks`, v)); toast("Deck linked"); tabSlides(p);
  }),
  "deck-scan": guard(async () => {
    const p = getP(view().dataset.pid);
    const found = await api("GET", `/api/projects/${p.id}/scan-decks`);
    const m = modal({ title: "Decks found in project folders", wide: true, body: found.length ? `<div class="stack" style="gap:8px">${found.map((d, i) => `<div class="card tight row" style="flex-wrap:nowrap"><div class="grow" style="min-width:0"><b>${esc(d.title)}</b><div class="tiny muted mono">${esc(d.path)} · ${d.slides} slides · ${ago(d.updated)}</div></div>${d.linked ? `<span class="chip ok">linked</span>` : `<button class="btn sm primary" data-i="${i}">Link</button>`}</div>`).join("")}</div>`
      : `<p class="muted">No slide decks (index.html with slides) under ${esc((p.paths || []).join(", ") || "the project folders")}.</p>` });
    m.onclick = guard(async e => { const b = e.target.closest("button[data-i]"); if (!b) return; const d = found[+b.dataset.i]; Object.assign(p, await api("POST", `/api/projects/${p.id}/decks`, { path: d.path, title: d.title })); b.outerHTML = `<span class="chip ok">linked</span>`; tabSlides(p); });
  }),
  pg: el => gotoPage(el.closest(".pager").dataset.scope, +el.dataset.p),
  "ed-tab": el => editorTab(el.closest(".editor"), el.dataset.t),
  "ed-agent": () => { const ed = $(".editor", view()); if (ed) editorTab(ed, "agent"); },
  fig: el => { const ta = el.dataset.target ? $(el.dataset.target) : el.closest(".editor") && $("textarea[data-assets]", el.closest(".editor")); if (ta) figureModal(ta); },
  "agent-save": guard(async () => { S.settingsDirty && S.settingsDirty.delete("agents"); S.agents = await api("PUT", "/api/agents", readAgentTable()); S.state.agents = S.agents; renderAgentDots(); toast("Agents saved"); viewSettings(); }),
  "agent-rescan": guard(async () => { S.agents = await api("PUT", "/api/agents", readAgentTable()); renderAgentDots(); viewSettings(); toast("Rescanned PATH"); }),
  "agent-add": guard(async () => {
    const v = await formModal({ title: "Custom agent", okLabel: "Add", fields: [
      { name: "name", label: "Name", placeholder: "e.g. Gemini CLI" }, { name: "cmd", label: "Command", placeholder: "e.g. gemini or /path/to/agent" },
      { name: "args", label: "Arguments", value: "-p {prompt}", hint: "{prompt} is replaced by the message. The agent should print its reply to stdout." },
      { name: "auto", label: "Extra arguments for Full auto (optional)", placeholder: "e.g. --yolo" }] });
    if (!v || !v.cmd.trim()) return;
    const cur = readAgentTable();
    cur.list.push({ id: (v.name || v.cmd).toLowerCase().replace(/[^\w]+/g, "-"), name: v.name || v.cmd, cmd: v.cmd, kind: "generic", enabled: true, args: v.args, modeArgs: { auto: v.auto } });
    S.agents = await api("PUT", "/api/agents", cur); renderAgentDots(); viewSettings();
  }),
  "agent-del": guard(async el => { const cur = readAgentTable(); cur.list.splice(+el.closest("tr").dataset.i, 1); S.agents = await api("PUT", "/api/agents", cur); renderAgentDots(); viewSettings(); }),
  "agent-test": guard(async el => { const r = await api("POST", `/api/agents/${el.dataset.id}/test`); jobModal(r.jobId, "Test: " + agentName(el.dataset.id)); }),
  "files-type": el => { S.files.type = el.dataset.v; renderFilesCard(false); },
  "files-level": el => { S.files.level = el.dataset.v; renderFilesCard(false); },
  "files-clear": () => { S.files.sel.clear(); renderFilesCard(false); },
  "files-set": guard(async el => { const keys = [...S.files.sel]; if (!keys.length) return;
    if (el.dataset.v === "public" && !(await confirmBox(`Make ${keys.length} file${keys.length === 1 ? "" : "s"} public? Anyone on the internet will be able to read ${keys.length === 1 ? "it" : "them"} after the next publish.`, "Make public", false))) return;
    await setFilesVis(keys, el.dataset.v); S.files.sel.clear(); renderFilesCard(false); }),
  "pub-save": guard(async () => { const b = {}; $$("[data-pub]").forEach(i => b[i.dataset.pub] = i.value); await api("PUT", "/api/publish", b); toast("Publishing settings saved"); renderPublishCard(); }),
  "pub-run": guard(async el => {
    const b = {}; $$("[data-pub]").forEach(i => b[i.dataset.pub] = i.value); await api("PUT", "/api/publish", b);
    el.disabled = true; el.textContent = "Publishing…";
    try { const r = await api("POST", "/api/publish/run"); toast(`Published ${r.public} public, ${r.private} shared and ${r.me} only-me item${r.public + r.private + r.me === 1 ? "" : "s"}${r.pagesNew ? ". The site may take a minute to appear the first time" : ""}`); }
    finally { renderPublishCard(); }
  }),
  "pub-share": guard(async () => {
    const i = $("#ppLogin"), login = i.value.trim().replace(/^@/, ""), group = $("#ppGroup").value; if (!login) return i.focus();
    if (!(await joinGroup(login, group))) return;
    i.value = ""; await renderViewers(); toast(`Invited ${login} to ${groupName(group)}: they need to accept the invitation on GitHub`);
  }),
  "grp-forget": guard(async el => { const login = el.closest("tr").dataset.login;
    if (!(await confirmBox(`Remove ${esc(login)} from every group? They lose access to all your Shared files.`, "Remove"))) return;
    for (const g of S.groups) if ($(`tr[data-login="${CSS.escape(login)}"] input[data-group="${CSS.escape(g.id)}"]:checked`)) await leaveGroup(login, g.id);
    await renderViewers(); toast(`${login} removed`); }),
  "grp-add": guard(async () => { const i = $("#grpName"), name = i.value.trim(); if (!name) return i.focus();
    const g = await api("POST", "/api/publish/groups", { name }); i.value = ""; await renderViewers(); renderFilesCard(false); toast(`Group “${g.name}” created: add people, then pick it for files below`); }),
  "grp-rename": guard(async el => { const id = el.closest("[data-group]").dataset.group, name = prompt("Group name", groupName(id)); if (!name || !name.trim()) return;
    await api("PATCH", `/api/publish/groups/${encodeURIComponent(id)}`, { name }); await renderViewers(); renderFilesCard(false); }),
  "grp-del": guard(async el => { const id = el.closest("[data-group]").dataset.group;
    if (!(await confirmBox(`Remove the group “${esc(groupName(id))}”? Its people lose access right away. Files shared only with it go back to General at the next publish.`, "Remove group"))) return;
    await api("DELETE", `/api/publish/groups/${encodeURIComponent(id)}`); await loadGroups(); await renderFilesCard(); renderViewers(); toast("Group removed"); }),
  "file-ungroup": guard(async el => { const x = S.files.items.find(i => i.key === el.closest("tr").dataset.key); if (!x) return;
    await api("PUT", "/api/publish/share", { keys: [x.key], groups: x.groups.filter(g => g !== el.dataset.group) }); await renderFilesCard(); renderViewers(false); }),
  "cfg-save": guard(async () => { S.settingsDirty && S.settingsDirty.delete("studio"); $$('[data-settings="studio"] .unsaved').forEach(u => u.hidden = true); const b = {}; $$("[data-cfg]").forEach(i => b[i.dataset.cfg] = i.value); S.state.config = await api("PUT", "/api/config", b); S.state.owner = S.state.config.owner; S.papers = null; renderIdentity(); toast("Settings saved"); }),
  avatar: () => avatarModal(),
  "avatar-upload": () => pickAvatar(),
  "avatar-remove": guard(async () => { closeModal(); await api("DELETE", "/api/avatar"); S.state.avatar = null; S.state.avatarIcon = false; renderIdentity(); const link = $('link[rel="manifest"]'); if (link) link.href = "manifest.webmanifest?v=" + Date.now(); if (location.hash === "#/settings") viewSettings(); toast("Avatar removed"); }),
  "note-new": guard(async () => {
    const col = S.nsel && S.nsel !== "all" && S.nsel !== "unfiled" && S.notes && noteCol(S.nsel) ? S.nsel : null;
    const n = await api("POST", "/api/notes", { title: "Untitled note", collection: col, labels: S.nlabel ? [S.nlabel] : [], content: "" });
    await loadNotes(); location.hash = "#/note/" + n.id;
    setTimeout(() => { const t = $('[data-ch="note-title"]'); if (t) { t.focus(); t.select(); } }, 200);
  }),
  "note-import": guard(async () => {
    const v = await formModal({ title: "Import notes", okLabel: "Import", fields: [
      { name: "path", label: "Folder or Markdown file", required: true, placeholder: "/Users/…/LearnningNotes/courses/Stanford-CS336", hint: "Every .md file in a folder (and its subfolders) becomes a note, in file-name order. Images next to the files are copied in; web images stay links. Importing again brings in new or changed files and keeps notes you edited here." },
      { name: "collectionName", label: "Collection", placeholder: "default: the folder name", list: "colList" },
      { type: "html", html: `<datalist id="colList">${((S.notes || {}).collections || []).map(c => `<option value="${esc(c.name)}">`).join("")}</datalist>` },
      { name: "kind", label: "Kind (for a new collection)", value: "Course", list: "kindList2" },
      { type: "html", html: `<datalist id="kindList2">${["Course", "Lesson", "Book", "Topic", "Talk series", "Project"].map(k => `<option value="${k}">`).join("")}</datalist>` },
      { name: "labels", label: "Extra labels for every imported note (optional)", placeholder: "comma separated" },
      { name: "code", type: "checkbox", label: "Also bring in code files (.cu, .cpp, .py, CMakeLists.txt…) as code blocks in their folder's note" }] });
    if (!v) return;
    toast("Importing…");
    const r = await api("POST", "/api/notes/import", v); importReport(r);
    location.hash = r.collection ? "#/notes/" + r.collection.id : "#/notes/unfiled"; route();
  }),
  "col-new": guard(async () => { const v = await collectionForm(); if (!v) return; const c = await api("POST", "/api/note-collections", v); location.hash = "#/notes/" + c.id; }),
  "col-edit": guard(async () => { const c = noteCol(S.nsel); const v = await collectionForm(c); if (!v) return; await api("PUT", "/api/note-collections/" + c.id, v); route(); }),
  "col-del": guard(async () => {
    const c = noteCol(S.nsel); const k = S.notes.notes.filter(n => n.collection === c.id).length;
    const v = await formModal({ title: "Delete collection", okLabel: "Delete", fields: [{ type: "html", html: `<p>Delete the collection <b>${esc(c.name)}</b>?</p>` }, { name: "withNotes", type: "checkbox", label: `Also delete its ${k} note${k === 1 ? "" : "s"} (otherwise they move to Unfiled)` }] });
    if (!v) return;
    await api("DELETE", `/api/note-collections/${c.id}${v.withNotes ? "?notes=1" : ""}`); S.nsel = "all"; location.hash = "#/notes/all"; toast("Collection deleted");
  }),
  "col-reimport": guard(async () => { const c = noteCol(S.nsel); const r = await api("POST", "/api/notes/import", { path: c.source, collectionName: c.name, code: !!c.code }); importReport(r); route(); }),
  "col-export": guard(async el => { el.dataset.fmt = "md"; await exportDoc(el, `/api/note-collections/${S.nsel}/export`); }),
  "note-localize": guard(async el => {
    await flushNote(); el.disabled = true; el.textContent = "Downloading…";
    try { const r = await api("POST", `/api/notes/${S.note.id}/localize-images`); toast(`${r.saved} image${r.saved === 1 ? "" : "s"} saved${r.failed.length ? ` · ${r.failed.length} failed: ${r.failed[0]}` : ""}`, !!r.failed.length); }
    finally { el.disabled = false; }
    viewNote(S.note.id);
  }),
  "col-localize": guard(async el => {
    el.disabled = true; el.textContent = "Downloading…";
    try { const r = await api("POST", `/api/note-collections/${S.nsel}/localize-images`); toast(`${r.saved} image${r.saved === 1 ? "" : "s"} saved${r.failed.length ? ` · ${r.failed.length} failed: ${r.failed[0]}` : ""}`, !!r.failed.length); }
    finally { el.disabled = false; }
    route();
  }),
  "set-lang": el => { localStorage.setItem("jayus-blog-lang", el.dataset.lang); },
  "blog-translate": guard(async () => {
    const b = curBlog(); await flushBlog(b);
    const have = new Set(blogVariants(b).map(v => v.lang));
    const opts = Object.entries(LANG_NAMES).filter(([k]) => !have.has(k));
    const v = await formModal({ title: "Add a language version", okLabel: "Create", fields: [
      { name: "lang", label: "Language", type: "select", value: have.has("zh") ? opts[0][0] : "zh", options: opts.map(([k, l]) => ({ value: k, label: l })) },
      { type: "html", html: `<p class="small muted" style="margin:0">A linked copy of this post (text, figures, references) is created in the chosen language. Translate it in the editor, for example with ✦ Agent → the “→ 中文” / “→ English” quick actions. On your site, the versions link to each other and the homepage lists the post once.</p>` }] });
    if (!v) return;
    const n = await api("POST", `/api/blogs/${b.id}/translations`, { lang: v.lang }); await loadBlogs();
    location.hash = "#/blog/" + n.id; toast(`${LANG_NAMES[v.lang]} version created: translate it with ✦ Agent`);
  }),
  "blog-link": guard(async () => {
    const b = curBlog(); const g = blogGroupOf(b);
    const cands = S.blogs.filter(x => blogGroupOf(x) !== g);
    if (!cands.length) return toast("There is no other post to link", true);
    const v = await formModal({ title: "Link another language version", okLabel: "Link", fields: [
      { name: "other", label: "Post", type: "select", value: cands[0].id, options: cands.map(x => ({ value: x.id, label: `${esc(x.title)} · ${LANG_NAMES[x.lang] || x.lang}` })) }] });
    if (!v) return;
    await api("POST", `/api/blogs/${b.id}/link`, { other: v.other }); await loadBlogs(); viewBlog(b.id); toast("Linked");
  }),
  "blog-unlink": guard(async () => { const b = curBlog(); if (!(await confirmBox("Make this a separate post again? Its other language versions stay linked to each other.", "Unlink", false))) return; await api("POST", `/api/blogs/${b.id}/unlink`); await loadBlogs(); viewBlog(b.id); }),
  "note-reorder": () => { S.nreorder = !S.nreorder; route(); },
  "toc-fold": el => { const f = tocFolded(); const id = el.dataset.h; f.has(id) ? f.delete(id) : f.add(id); tocSave(f); },
  "smap-all": el => {   // unfolding everything opens projects, collections and the top paper sections, not every sub-section
    const fold = !!el.dataset.fold; const o = new Set();
    for (const d of $$("#smap details.sm-b")) { d.open = !fold && !(d.dataset.k.startsWith("ps:") && d.parentElement.closest("details.sm-b")); if (d.open) o.add(d.dataset.k); }
    localStorage.setItem(SMAP_KEY, JSON.stringify([...o])); smapAllLabel();
  },
  "toc-all": el => tocSave(el.dataset.fold ? new Set(Object.keys(S.toc.kids)) : new Set()),
  "toc-go": el => { const h = document.getElementById(el.dataset.h); if (h) scrollViewTo(h, 16); },
  "bm-go": el => goBookmark(el.dataset.bm),
  "bm-heading": guard(async el => {
    const R = S.reader; const id = el.dataset.h; const ex = R.bms.find(b => b.type === "heading" && b.anchor === id);
    if (ex) { R.bms = R.bms.filter(b => b !== ex); unmark(ex.id); await saveBookmarks(); toast("Bookmark removed"); return; }
    const h = document.getElementById(id); const b = { id: uid("bm"), type: "heading", anchor: id, text: h.textContent.replace(/^🔖/, "").trim(), name: "", created: new Date().toISOString() };
    R.bms.push(b); h.classList.add("bm-on"); h.dataset.bmid = b.id; await saveBookmarks(); toast("Bookmarked");
  }),
  "hl-new": guard(async el => { const c = el.dataset.c; if (!selRecord({ kind: "highlight", color: c, comment: "" })) return; hlRemember(c); await saveBookmarks(); }),
  "hl-comment": guard(async () => { const b = selRecord({ kind: "highlight", color: "yellow", comment: "" }); if (!b) return; await saveBookmarks(); hlCard(b.id, true); }),
  "hl-open": el => { const id = el.dataset.bm; const m = $(`#rdBody mark[data-bmid="${CSS.escape(id)}"]`); if (m) { m.classList.remove("flash"); void m.offsetWidth; m.classList.add("flash"); } hlCard(id); },
  "hl-color": guard(async el => { await hlSetColor(el.dataset.c); }),
  "hl-more": el => {
    const c = el.closest("#rdCard");
    if (c) { c._pal = !c._pal; c._draw(); return; }
    const pop = $("#rdPop"); let pal = $(".hl-pal", pop);
    if (pal) { hlPalClose(); return; }
    pop.insertAdjacentHTML("beforeend", hlPalette("hl-new")); pal = $(".hl-pal", pop);
    // opens away from the selected text, so the passage stays visible while choosing
    const sel = getSelection(); const sr = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
    pal.classList.toggle("up", !!sr && pop.getBoundingClientRect().top < sr.top); el.setAttribute("aria-expanded", "true"); el.classList.add("open");
  },
  "hl-edit": () => { const c = $("#rdCard"); if (c) c._edit(true); },
  "hl-cancel": () => { const c = $("#rdCard"); const b = c && S.reader.bms.find(y => y.id === c.dataset.bm); if (b && b.comment) c._edit(false); else closeHlCard(); },
  "hl-save": guard(() => hlSave()),
  "hl-unsel": guard(async el => {
    const ids = new Set((el.dataset.ids || "").split(",").filter(Boolean)); if (!ids.size) return;
    const R = S.reader; const withNote = R.bms.filter(b => ids.has(b.id) && b.comment).length;
    if (withNote && !(await confirmBox(`Remove ${ids.size > 1 ? "these highlights" : "this highlight"} and ${withNote > 1 ? `${withNote} comments` : "its comment"}?`, "Remove", true))) return;
    R.bms = R.bms.filter(b => !ids.has(b.id)); ids.forEach(unmark); getSelection().removeAllRanges(); $("#rdPop").hidden = true; closeHlCard(); layoutNotes();
    await saveBookmarks(); toast(ids.size > 1 ? `Removed ${ids.size} highlights` : "Highlight removed");
  }),
  "hl-del": guard(async el => { const R = S.reader; const id = el.dataset.bm; R.bms = R.bms.filter(b => b.id !== id); unmark(id); closeHlCard(); layoutNotes(); await saveBookmarks(); toast("Highlight removed"); }),
  "bm-sel": guard(async () => {
    if (!selRecord({})) return;
    await saveBookmarks(); toast("Bookmarked");
  }),
  "bm-del": guard(async el => { const R = S.reader; R.bms = R.bms.filter(b => b.id !== el.dataset.bm); unmark(el.dataset.bm); await saveBookmarks(); }),
  "bm-rename": guard(async el => {
    const R = S.reader; const b = R.bms.find(y => y.id === el.dataset.bm); if (!b) return;
    const v = await formModal({ title: "Rename bookmark", fields: [{ name: "name", label: "Name", value: b.name || b.text.slice(0, 80), placeholder: "e.g. RMSNorm vs LayerNorm" }] });
    if (!v) return; b.name = v.name.trim(); await saveBookmarks();
  }),
  "rd-localize": guard(async () => {
    const R = S.reader; toast("Downloading images…");
    const r = await api("POST", `/api/notes/${R.x.id}/localize-images`);
    toast(`${r.saved} image${r.saved === 1 ? "" : "s"} saved${r.failed.length ? ` · ${r.failed.length} failed: ${r.failed[0]}` : ""}`, !!r.failed.length);
    if (r.saved) viewReader("note", R.x.id);
  }),
  "rd-export": guard(async el => { const R = S.reader; await exportDoc(el, R.type === "material" ? `/api/projects/${R.x.pid}/materials/${R.x.mid}/doc` : R.type === "note" ? `/api/notes/${R.x.id}/note` : `/api/blogs/${R.x.id}/post`); }),
  "note-move": guard(async el => { await api("POST", `/api/notes/${el.closest("[data-note]").dataset.note}/move`, { dir: el.dataset.dir }); route(); }),
  "note-label-filter": el => { S.nlabel = S.nlabel === el.dataset.l ? null : el.dataset.l; route(); },
  "note-clear": () => { S.nq = ""; S.nlabel = null; route(); },
  "note-label-del": guard(async el => { const n = S.note; n.labels = n.labels.filter(l => l !== el.dataset.l); await saveNoteNow({ labels: n.labels }); }),
  "note-export": guard(async el => { await flushNote(); await exportDoc(el, `/api/notes/${S.note.id}/note`); }),
  "note-del": guard(async () => { const n = S.note; if (!(await confirmBox(`Delete <b>${esc(n.title)}</b> and its figures?`))) return; await api("DELETE", "/api/notes/" + n.id); S.note = null; await loadNotes(); location.hash = n.collection ? "#/notes/" + n.collection : "#/notes/all"; toast("Note deleted"); }),
  "note-ask": () => { const n = S.note; openDock({ type: "note", id: n.id, cwd: n.source ? n.source.path.replace(/\/[^/]*$/, "") : S.state.config.projectsRoot }, "Read this note. Point out unclear or wrong explanations, gaps worth filling, and suggest 3 self-test questions."); },
  "skill-read": el => { const s = S.skills.find(x => x.name === el.dataset.s); modal({ title: esc(s.name), wide: true, body: `<div class="prose">${md(s.body)}</div>` }); },
};
const curTab = () => (location.hash.split("/")[3] || "progress");
const curBlog = () => S.blogs.find(b => b.id === location.hash.split("/")[2]);
async function flushProject(p) { clearTimeout(saveTimers[p.id]); delete pendingSaves[p.id]; await putP(p); }
// a part with tasks follows them: progress = share of tasks done (the slider still overrides until the next task change)
function syncFromTasks(x) {
  const ts = x.tasks || []; if (!ts.length) return;
  const done = ts.filter(t => t.done).length;
  x.progress = Math.round(done / ts.length * 100);
  if (done === ts.length) x.status = "done";
  else if (x.status === "done" || (done && x.status === "todo")) x.status = done ? "doing" : "todo";
}
function refreshPart(p, x) {
  const card = $(`[data-part="${x.id}"]`); if (!card) return;
  const i = p.parts.indexOf(x); const tmp = document.createElement("div"); tmp.innerHTML = partCard(p, x, i);
  card.replaceWith(tmp.firstElementChild);
  const ring = $(".phead .ring"); if (ring) { const v = prog(p); ring.style.setProperty("--v", v); ring.dataset.v = v; }
  renderSideProjects();
}
function refreshPaperViews(openId) {
  const h = location.hash;
  if (h.startsWith("#/papers")) { renderPaperList(); renderPaperStats(); }
  else if (h.startsWith("#/project/")) route();
  else if (h === "#/" || h === "") viewHome();
  if (!$("#modal").hidden && openId) paperOpen(openId);
}

// ---------------------------------------------------------------- keyboard & accessibility
// clickable cards / titles / thumbnails that are not buttons still get focus and answer Enter / Space
const CLICKABLE = '[data-act]:not(button):not(input):not(select):not(textarea):not(a[href]):not(label)';
function tagClickables(root = document) { for (const el of root.querySelectorAll(CLICKABLE)) { if (!el.hasAttribute("tabindex")) el.tabIndex = 0; if (!el.getAttribute("role")) el.setAttribute("role", "button"); } }
new MutationObserver(() => tagClickables()).observe(document.body, { childList: true, subtree: true });
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(CLICKABLE) && !e.target.isContentEditable) { e.preventDefault(); e.target.click(); return; }
  if (e.key !== "Tab") return;
  // keep Tab inside the top-most open dialog
  const top = ["#modal2", "#palette", "#modal"].map(s => $(s)).find(w => w && !w.hidden);
  if (!top) return;
  const f = [...top.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null || x === document.activeElement);
  if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
});
window.addEventListener("hashchange", e => {
  if (S.settingsDirty && S.settingsDirty.size && /#\/settings/.test(e.oldURL) && !/#\/settings/.test(e.newURL)) {
    toast(`Settings not saved (${[...S.settingsDirty].join(", ")}): go back to Settings and press Save`, true);
    S.settingsDirty.clear();
  }
});
window.addEventListener("beforeunload", e => { if (S.settingsDirty && S.settingsDirty.size && location.hash.startsWith("#/settings")) { e.preventDefault(); e.returnValue = ""; } });

document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && t.closest(".wl-cover")) t.remove(); }, true);
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest('.prose a[href^="#"]:not([href^="#/"])');
  if (!a) return;
  e.preventDefault();
  const id = decodeURIComponent(a.getAttribute("href").slice(1)); const box = a.closest(".prose");
  const t = box.querySelector("#" + CSS.escape(id)) || box.querySelector("#h-" + CSS.escape(id));
  if (t) (box.closest("#view") ? scrollViewTo(t, 16) : (tblReveal(t), t.scrollIntoView({ behavior: "smooth", block: "start" })));
}, true);
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el) { if (e.target.closest(".side a")) document.body.classList.remove("menu"); return; }
  const fn = A[el.dataset.act]; if (!fn) return;
  if (el.tagName !== "INPUT" && !(el.tagName === "A" && (el.getAttribute("href") || "").startsWith("#"))) e.preventDefault();
  e.stopPropagation();
  guard(fn)(el, e);
});

// ---------------------------------------------------------------- change / input handlers
const C = {
  "blog-lang": guard(async el => { const b = curBlog(); const prev = b.lang; try { await flushBlog(b); const r = await api("PUT", "/api/blogs/" + b.id, { lang: el.value }); Object.assign(b, r); await loadBlogs(); viewBlog(b.id); } catch (e) { el.value = prev || "en"; throw e; } }),
  "note-title": el => { const n = S.note; if (!el.value.trim()) return; n.title = el.value; saveNote(n, { title: el.value.trim() }); },
  "note-content": el => { const n = S.note; n.content = el.value; saveNote(n, { content: el.value }); notePreview(n); },
  "note-col": guard(async el => {
    let c = el.value;
    if (c === "__new") { const v = await collectionForm(); if (!v) { el.value = S.note.collection || ""; return; } c = (await api("POST", "/api/note-collections", v)).id; await loadNotes(); }
    await saveNote(S.note, { collection: c || null }, 0); await loadNotes(); viewNote(S.note.id); toast(c ? "Moved to " + noteCol(c).name : "Moved to Unfiled");
  }),
  "nq": el => { clearTimeout(C.nq.t); C.nq.t = setTimeout(() => { S.nq = el.value.trim(); const pos = el.selectionStart; viewNotes(S.nsel).then(() => { const n = $('[data-ch="nq"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }); }, 300); },
  // tasks and log entries edit in place: the raw Markdown while focused, rendered again on blur (Enter saves, Esc cancels)
  "task-text": el => {
    const { p, x } = ctxPart(el); const t = (x.tasks || []).find(y => y.id === el.closest("[data-task]").dataset.task); if (!t) return;
    const v = el.textContent.replace(/\s+/g, " ").trim();
    if (v && v !== t.text && !el._cancel) { t.text = v; saveP(p, 0); }
    el._cancel = false; el.dataset.raw = t.text; el.innerHTML = MD.inline(t.text);
  },
  "upd-text": el => {
    const { p, x } = ctxPart(el); const u = (x.updates || []).find(y => y.id === el.closest("[data-upd]").dataset.upd); if (!u) return;
    const v = el.textContent.replace(/\s+/g, " ").trim();
    if (v && v !== u.text && !el._cancel) { u.text = v; saveP(p, 0); }
    el._cancel = false; el.dataset.raw = u.text; el.innerHTML = MD.inline(u.text);
  },
  "p-name": el => { const p = getP(view().dataset.pid); const v = el.textContent.trim(); if (v && v !== p.name) { p.name = v; saveP(p); } },
  "p-desc": el => { const p = getP(view().dataset.pid); const v = el.textContent.trim(); if (v === "Add a one-line description…" || v === p.description) return; p.description = v; saveP(p); },
  "p-status": el => { const p = getP(view().dataset.pid); p.status = el.value; saveP(p, 0); },
  "p-priority": el => { const p = getP(view().dataset.pid); p.priority = el.value; saveP(p, 0); },
  "part-status": el => {
    const { p, x } = ctxPart(el); x.status = el.value;
    if (x.status === "done") x.progress = 100;
    saveP(p, 0); refreshPart(p, x);
  },
  "part-progress": (el, e) => {
    const { p, x, card } = ctxPart(el); x.progress = +el.value; $(".pv", card).textContent = x.progress + "%"; el.style.setProperty("--v", x.progress + "%");
    if (e.type === "change") { if (x.progress === 100 && x.status !== "done") x.status = "done"; else if (x.progress > 0 && x.progress < 100 && x.status === "todo") x.status = "doing"; saveP(p, 0); refreshPart(p, x); }
  },
  "task-toggle": el => { const { p, x } = ctxPart(el); const t = x.tasks.find(y => y.id === el.closest("[data-task]").dataset.task); t.done = el.checked; syncFromTasks(x); saveP(p, 0); refreshPart(p, x); },
  "qa-search": (el, e) => { if (e && e.isComposing) return; S.qaQuery = el.value; tabQA(getP(view().dataset.pid), { listOnly: true }); },
  "prop-enabled": el => { const p = getP(view().dataset.pid); p.proposal.enabled = el.checked; saveP(p, 0); tabProposal(p); },
  "prop-content": el => { const p = getP(view().dataset.pid); p.proposal.content = el.value; saveP(p, 600); $("#propPrev").innerHTML = mdA(el.value, "project", p.id); clearTimeout(C.t); C.t = setTimeout(() => typeset($("#propPrev")), 500); },
  "mat-content": el => {
    const m = S.mat; if (!m) return; m.content = el.value;
    const pid = location.hash.split("/")[2];
    if (m.kind === "html") saveMat(m, 900).then(r => r && reloadPage());
    else { saveMat(m); $("#matPrev").innerHTML = mdM(el.value, pid, m.id); clearTimeout(C.t); C.t = setTimeout(() => typeset($("#matPrev")), 500); }
  },
  "file-vis": guard(async el => { const x = S.files.items.find(i => i.key === el.closest("tr").dataset.key); if (!x) return;
    if (el.value === "public" && !(await confirmBox(`Make “${esc(x.name)}” public? Anyone on the internet will be able to read it after the next publish.`, "Make public", false))) { el.value = x.level; return; }
    await setFilesVis([x.key], el.value); }),
  "grp-member": guard(async el => { const { login, group } = el.dataset;
    if (el.checked) { if (!(await joinGroup(login, group))) { el.checked = false; return; } toast(`Invited ${login} to ${groupName(group)}: they accept it on GitHub`); }
    else {
      const left = $$(`tr[data-login="${CSS.escape(login)}"] input[data-ch="grp-member"]:checked`).length;
      if (!left && !(await confirmBox(`${esc(login)} won't be in any group, so they lose access to all your Shared files. Continue?`, "Remove"))) { el.checked = true; return; }
      await leaveGroup(login, group); toast(`${login} left ${groupName(group)}`);
    }
    renderViewers(); }),
  "grp-move": guard(async el => { const to = el.value, login = el.closest("tr").dataset.login; el.value = ""; if (!to) return;
    const g = S.groups.find(x => x.id === to);
    const tFiles = ((S.files && S.files.items) || []).filter(x => x.level === "private" && (x.groups || ["general"]).includes(to)).length;
    if ((!tFiles || !g.onSite) && !(await confirmBox(`${esc(g.name)} ${!tFiles ? "has no files yet" : "isn't on the site yet"}. ${esc(login)} loses their current access now and sees nothing until ${!tFiles ? `you add files to ${esc(g.name)}, ` : ""}you publish and they accept the GitHub invitation. Move anyway?`, "Move", false))) return;
    const inTo = g.list.concat(g.invited).some(u => (u.login || "").toLowerCase() === login.toLowerCase());
    if (!inTo && !(await joinGroup(login, to))) return;
    for (const o of S.groups) if (o.id !== to && o.list.concat(o.invited).some(u => (u.login || "").toLowerCase() === login.toLowerCase())) await leaveGroup(login, o.id);
    await renderViewers(); toast(`${login} is now only in ${groupName(to)}${inTo ? "" : ": they need to accept the new invitation on GitHub"}`); }),
  "file-group": guard(async el => { if (!el.value) return; const x = S.files.items.find(i => i.key === el.closest("tr").dataset.key); if (!x) return;
    await api("PUT", "/api/publish/share", { keys: [x.key], groups: [...(x.groups || ["general"]), el.value] }); await renderFilesCard(); renderViewers(false); toast(`Also shared with ${groupName(el.value)} · takes effect at the next publish`); }),
  "files-group": guard(async el => { const g = el.value; el.value = ""; const keys = [...S.files.sel]; if (!g || !keys.length) return;
    await api("PUT", "/api/publish/share", { keys, groups: [g] }); S.files.sel.clear(); await renderFilesCard(); renderPublishCard();
    toast(`${keys.length} file${keys.length === 1 ? "" : "s"} shared only with ${groupName(g)} · takes effect at the next publish`); }),
  "file-pick": el => { const k = el.closest("tr").dataset.key; el.checked ? S.files.sel.add(k) : S.files.sel.delete(k); renderFilesCard(false); },
  "file-pick-all": el => { const shown = $$("#filesCard tbody tr[data-key]").map(tr => tr.dataset.key); shown.forEach(k => el.checked ? S.files.sel.add(k) : S.files.sel.delete(k)); renderFilesCard(false); },
  "files-q": (el, e) => { if (e && e.isComposing) return; S.files.q = el.value; clearTimeout(C.fq); C.fq = setTimeout(() => { renderFilesCard(false); const i = $('[data-ch="files-q"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); },
  "pub-vis": guard(async el => {
    const r = await api("PUT", "/api/publish/vis", { key: el.dataset.key, visibility: el.value });
    if (S.pubVis) S.pubVis.vis[r.key] = r.visibility; el.className = "vis-sel " + r.visibility;
    toast(`${VIS[r.visibility].label}: takes effect at the next publish`);
  }),
  "mat-vis": guard(async el => {
    const pid = location.hash.split("/")[2];
    const r = await api("PUT", `/api/projects/${pid}/materials/${S.mat.id}`, { visibility: el.value }); S.mat.visibility = r.visibility; el.className = "vis-sel " + visOf(r);
    await loadMats(pid); toast(`${VIS[visOf(r)].label}: takes effect at the next publish`);
  }),
  "mat-name": guard(async el => {
    const pid = location.hash.split("/")[2]; if (!el.value.trim()) return;
    const r = await api("PUT", `/api/projects/${pid}/materials/${S.mat.id}`, { name: el.value.trim() }); S.mat.name = r.name; await loadMats(pid);
    crumbs(`<a href="#/projects">Projects</a>`, `<a href="#/project/${pid}">${esc(getP(pid).name)}</a>`, esc(r.name));
  }),
  "deck-overview": guard(async el => { const p = getP(view().dataset.pid); p.deckOptions = { ...(p.deckOptions || {}), overview: el.checked }; await saveP(p, 0); toast("Takes effect when you update the deck"); }),
  "psec-add": el => { if (!el.value) return; const p = getP(view().dataset.pid); p.paperSections = [...new Set([...(p.paperSections || []), el.value])]; saveP(p, 0).then(() => tabSettings(p)); },
  pq: el => { S.pq = el.value; S.pg.page = 1; renderPaperList(); },
  "pet-enabled": guard(async el => { await savePet({ enabled: el.checked }); }),
  "pet-name": guard(async el => { await savePet({ name: el.value }); }),
  "pet-size": guard(async el => { el.style.setProperty("--v", ((+el.value - 60) / 180 * 100) + "%"); await savePet({ size: +el.value }); }),
  "pet-scale": el => petTune(el, "scale", 0.4, 1.6),
  "pet-ground": el => petTune(el, "baseline", 0, 0.5),
  "pet-behavior": guard(async el => { const c = petClip(el); await api("PATCH", `/api/pet/clips/${c.id}`, { behavior: el.value }); await loadPet(); renderPetCard(); }),
  "pf-section": el => { location.hash = el.value ? "#/papers/" + el.value : "#/papers"; },
  "pf-status": el => { S.pf.status = el.value; S.pg.page = 1; renderPaperList(); },
  "pf-score": el => { S.pf.score = +el.value; S.pg.page = 1; renderPaperList(); },
  "pf-sort": el => { S.pf.sort = el.value; S.pg.page = 1; renderPaperList(); },
  "pg-size": el => {
    const scope = el.closest(".pager").dataset.scope, st = S.pg;
    const first = (st.page - 1) * S.pg.size;              // keep the first visible paper on screen
    S.pg.size = +el.value; localStorage.setItem("jayus-page-size", S.pg.size);
    st.page = Math.floor(first / S.pg.size) + 1;
    gotoPage(scope, st.page);
  },
  "pstats-toggle": el => { S.showStats = el.open; },
  "paper-proj": guard(async el => {
    const x = S.papers.papers.find(p => p.id === el.dataset.id); const cur = new Set((x.notes || {}).projects || []);
    el.checked ? cur.add(el.dataset.p) : cur.delete(el.dataset.p);
    x.notes = await api("PUT", `/api/papers/${x.id}/notes`, { projects: [...cur] });
  }),
  "blog-f": el => { const b = curBlog(); const f = el.dataset.f; b[f] = f === "tags" ? el.value.split(",").map(s => s.trim()).filter(Boolean) : el.value; saveBlog(b); if (f === "title" || f === "category") blogPreview(b); },
  "blog-f-bool": el => { const b = curBlog(); b[el.dataset.f] = el.checked; saveBlog(b); },
  "blog-content": el => { const b = curBlog(); b.content = el.value; saveBlog(b); blogPreview(b); },
  "chat-title": guard(async el => { await api("PATCH", "/api/chats/" + el.closest("[data-chat]").dataset.chat, { title: el.value }); }),
  "chat-agent": guard(async el => { const box = el.closest("[data-chat]"); await api("PATCH", "/api/chats/" + box.dataset.chat, { agent: el.value }); const ta = $(".composer textarea", box); if (ta) ta.placeholder = `Message ${agentName(el.value)}…`; }),
  "chat-mode": guard(async el => {
    if (el.value === "auto" && !(await confirmBox("Full auto lets the agent run any command without asking. Use it only in folders you trust.", "Allow full auto", false))) { el.value = "read"; return; }
    await api("PATCH", "/api/chats/" + el.closest("[data-chat]").dataset.chat, { mode: el.value });
  }),
  "chat-cwd": guard(async el => { await api("PATCH", "/api/chats/" + el.closest("[data-chat]").dataset.chat, { cwd: el.value }); }),
};
const INPUT_LIVE = new Set(["note-content", "note-title", "nq", "part-progress", "prop-content", "mat-content", "pq", "blog-content", "blog-f", "qa-search", "pet-scale", "pet-ground", "files-q"]);
document.addEventListener("compositionend", e => { const el = e.target.closest && e.target.closest('[data-ch="qa-search"]'); if (el) C["qa-search"](el); });
document.addEventListener("input", e => { const el = e.target.closest("[data-ch]"); if (el && INPUT_LIVE.has(el.dataset.ch) && C[el.dataset.ch]) C[el.dataset.ch](el, e); });
document.addEventListener("change", e => {
  if (e.target.tagName === "SELECT" && e.target.value === "__manage") { e.stopImmediatePropagation(); e.target.value = S.agents.default; closeModal(); location.hash = "#/settings"; return; }
}, true);
document.addEventListener("change", e => { const el = e.target.closest("[data-ch]"); if (el && C[el.dataset.ch] && (!INPUT_LIVE.has(el.dataset.ch) || el.dataset.ch === "part-progress")) C[el.dataset.ch](el, e); });
document.addEventListener("toggle", e => { const el = e.target; if (el.dataset && el.dataset.ch === "pstats-toggle") C["pstats-toggle"](el); }, true);
// a link inside an editable task / log entry still opens on click (the text only enters editing elsewhere)
document.addEventListener("mousedown", e => { const a = e.target.closest && e.target.closest("[data-raw]:not(:focus) a[href]"); if (a) e.preventDefault(); });
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("[data-raw]:not(:focus) a[href]"); if (!a) return;
  e.preventDefault(); const h = a.getAttribute("href");
  /^https?:/i.test(h) ? window.open(h, "_blank", "noopener") : (location.href = h);
}, true);
document.addEventListener("mousedown", e => { const c = $("#rdCard"); if (c && !c.contains(e.target) && !e.target.closest("mark.hl, .rd-note, .rd-pop")) closeHlCard(); });
addEventListener("hashchange", closeHlCard);
document.addEventListener("focusin", e => {
  const el = e.target.closest && e.target.closest("[contenteditable][data-raw]");
  if (!el || el.textContent === el.dataset.raw) return;   // plain text: the caret stays where you clicked
  el.textContent = el.dataset.raw;                          // Markdown (links, bold…): show the source, caret at the end
  const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
});
document.addEventListener("focusout", e => { const el = e.target.closest("[contenteditable][data-ch]"); if (el) C[el.dataset.ch](el, e); });
document.addEventListener("keydown", e => {
  const ce = e.target.closest && e.target.closest("[contenteditable][data-ch]");
  if (ce && e.key === "Enter") { e.preventDefault(); ce.blur(); }
  if (ce && e.key === "Escape" && "raw" in ce.dataset) { e.preventDefault(); e.stopPropagation(); ce._cancel = true; ce.blur(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("#palette").hidden ? openPalette() : closePalette(); }
  if (e.key === "Escape" && $("#zoom")) { closeZoom(); return; }
  if ($("#zoom") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); $("#zoom")._step(e.key === "ArrowLeft" ? -1 : 1); return; }
  if (e.key === "Escape" && $("#rdCard") && $("#modal").hidden) { closeHlCard(); return; }
  if (e.key === "Escape") { if (!$("#modal2").hidden) closeModal2(); else if (!$("#palette").hidden) closePalette(); else if (!$("#modal").hidden) closeModal(); else if (!$("#presenter").hidden) closePresenter(); else if ($("#dock").classList.contains("open")) closeDock(); }
});
$("#modal").addEventListener("mousedown", e => {
  if (e.target.id !== "modal") return;
  const m = $("#modal");
  if (m._dirty) { const d = $(".modal", m); d.classList.remove("shake"); void d.offsetWidth; d.classList.add("shake"); toast("Unsaved changes: press Cancel or Esc to discard them"); return; }
  closeModal();
});

// inline forms (tasks, updates, links, paths)
document.addEventListener("submit", guard(async e => {
  const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault();
  const kind = f.dataset.form; const ins = $$("input", f);
  if (kind === "task-add" || kind === "upd-add") {
    const { p, x } = ctxPart(f);
    if (kind === "task-add") { const t = ins[0].value.trim(); if (!t) return; x.tasks = [...(x.tasks || []), { id: uid("t"), text: t, done: false }]; syncFromTasks(x); }
    else { const t = ins[1].value.trim(); if (!t) return; x.updates = [...(x.updates || []), { id: uid("u"), date: ins[0].value || today(), text: t }]; if (x.status === "todo") x.status = "doing"; }
    await saveP(p, 0); refreshPart(p, x);
    const nf = $(`[data-part="${x.id}"] [data-form="${kind}"] input[type=text]`); if (nf) nf.focus();
  } else if (kind === "link-add") {
    const p = getP(view().dataset.pid); const [l, u] = ins.map(i => i.value.trim()); if (!u) return;
    p.links = [...(p.links || []), { label: l || u, url: u }]; await saveP(p, 0); tabSettings(p);
  } else if (kind === "path-add") {
    const p = getP(view().dataset.pid); const v = ins[0].value.trim(); if (!v) return;
    p.paths = [...(p.paths || []), v]; await saveP(p, 0); tabSettings(p);
  }
}));

// ---------------------------------------------------------------- router
async function route() {
  if (STATIC) { const h0 = location.hash.replace(/^#\/?/, ""), to = STATIC.route(h0); if (to !== h0) { location.replace("#/" + to); return; } }
  const h = location.hash.replace(/^#\/?/, "");
  const [a, b, c, d] = h.split("/");
  document.body.classList.remove("menu");
  try {
    if (!a) await viewHome();
    else if (a === "projects") await viewProjects();
    else if (a === "project") await viewProject(b, c);
    else if (a === "papers") await viewPapers(b);
    else if (a === "blogs") await viewBlogs();
    else if (a === "blog") await viewBlog(b);
    else if (a === "notes") await viewNotes(b);
    else if (a === "note") await viewNote(b);
    else if (a === "read") await viewReader(b, c, d);
    else if (a === "material") await (d === "edit" ? viewMaterial(b, c) : viewReader("material", b + "~" + c, d));
    else if (a === "slides") await viewSlides();
    else if (a === "agents") await viewAgents(b);
    else if (a === "skills") await viewSkills();
    else if (a === "settings") await viewSettings();
    else await viewHome();
  } catch (e) { console.error(e); view().innerHTML = `<div class="empty"><b>Something went wrong</b>${esc(e.message)}</div>`; }
}
let lastRoute = "";
addEventListener("hashchange", () => {
  const base = location.hash.split("/").slice(0, 3).join("/");
  if (base !== lastRoute.split("/").slice(0, 3).join("/")) view().scrollTop = 0;
  lastRoute = location.hash; route();
});

(async function boot() {
  try { S.state = await api("GET", "/api/state"); }
  catch (e) { view().innerHTML = `<div class="empty"><b>JaYus server is not reachable</b>${esc(e.message)}</div>`; return; }
  S.agents = S.state.agents; renderAgentDots(); renderIdentity();
  if (STATIC) { document.body.classList.add("static"); document.title = (STATIC.title() || "Studio"); STATIC.signin(); }
  else loadPet().catch(() => {});
  if (S.state.avatar && !S.state.avatarIcon && !STATIC) loadImage(`/avatar.png?v=${S.state.avatar}`).then(uploadAvatarIcons).then(renderIdentity).catch(() => {});
  await loadProjects();
  lastRoute = location.hash;
  route();
})();
})();
