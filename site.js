// Runs the studio's own front end (app.js) read-only on GitHub Pages. app.js asks window.JY_STATIC for data instead of
// the local server: GET /api/... is answered from db.json files (public: next to this page; "Shared" / "Only me": in
// private repos, read through sw.js with the visitor's GitHub token), and studio asset paths are mapped to the files.
(function () {
  "use strict";
  const TOKEN_KEY = "jayus.viewer.token";
  const token = () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || "";
  // studio views keep paths that start with "/" as they are, so every published path is rooted at the site folder
  const ROOT = new URL(".", location.href).pathname;
  const BASE = { public: ROOT };
  const LEVEL = { material: {}, note: {}, blog: {}, deck: {} };   // item id → level (decides where its files are)
  const DB = { projects: [], materials: {}, notes: { collections: [], notes: [] }, blogs: [], decks: [] };
  let SITE = {}, USER = null, AUTH_ERR = "", INVITES = [];
  const enc = p => p.split("/").map(encodeURIComponent).join("/");
  const bad = (status, m) => Object.assign(new Error(m), { status });

  // ---------------------------------------------------------------- service worker + GitHub sign-in
  let swReady = Promise.resolve(false);
  function tellWorker() {
    if (!navigator.serviceWorker) return;
    const msg = { type: "auth", token: token(), owner: SITE.owner };
    if (navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage(msg);
    navigator.serviceWorker.ready.then(r => r.active && r.active.postMessage(msg)).catch(() => {});
  }
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.type === "need-auth" && e.ports[0]) e.ports[0].postMessage({ token: token(), owner: SITE.owner }); });
    swReady = navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(() => navigator.serviceWorker.controller ? true
      : new Promise(r => { navigator.serviceWorker.addEventListener("controllerchange", () => r(true), { once: true }); setTimeout(() => r(!!navigator.serviceWorker.controller), 4000); }))
      .then(ok => { tellWorker(); return ok; }).catch(() => false);
  }
  async function ghUser() {
    const r = await fetch("https://api.github.com/user", { headers: { Authorization: "Bearer " + token(), Accept: "application/vnd.github+json" }, cache: "no-store" });
    if (r.status === 401) throw bad(401, "The token was rejected (expired or mistyped).");
    if (!r.ok) throw bad(r.status, "GitHub said " + r.status);
    const u = await r.json(); u.scopes = r.headers.get("X-OAuth-Scopes"); return u;
  }
  // why a signed-in visitor may still not see Shared items, in words they can act on
  const FINE_GRAINED = "Fine-grained tokens (github_pat_…) can't read repositories you were added to. Create a classic token with the repo scope instead.";
  function tokenProblem(u) {
    if (token().startsWith("github_pat_")) return FINE_GRAINED;
    if (u.scopes != null && !u.scopes.split(/,\s*/).includes("repo")) return "This token has no repo scope, so it can't read private repositories. Create a classic token and tick repo.";
    return "";
  }
  // private files: straight from the GitHub API with the visitor's token (no service worker needed for data);
  // the service worker is still used for images, web pages and decks shown in <img> / <iframe>
  function fetchFile(url) {
    const m = url.startsWith(ROOT + "_p/") && url.slice(ROOT.length + 3).match(/^([^/]+)\/(.*)$/);
    if (!m || !token()) return fetch(url, { cache: "no-store" });
    return fetch(`https://api.github.com/repos/${SITE.owner}/${m[1]}/contents/${m[2]}`, { headers: { Authorization: "Bearer " + token(), Accept: "application/vnd.github.raw", "X-GitHub-Api-Version": "2022-11-28" }, cache: "no-store" });
  }

  // ---------------------------------------------------------------- data
  function merge(db, lv) {
    const base = BASE[lv];
    for (const p of db.projects) if (!DB.projects.some(x => x.id === p.id)) DB.projects.push(p);
    // an item shared with several of the viewer's groups arrives once per group: keep the first
    for (const [pid, list] of Object.entries(db.materials)) for (const m of list) {
      if ((DB.materials[pid] || []).some(x => x.id === m.id)) continue;
      LEVEL.material[pid + "~" + m.id] = lv;
      (DB.materials[pid] = DB.materials[pid] || []).push({ ...m, url: base + `m/${pid}/${m.id}/` + enc(m.entry), originalUrl: m.original ? base + `m/${pid}/${m.id}/` + enc(m.original) : undefined });
    }
    for (const c of db.notes.collections) if (!DB.notes.collections.some(x => x.id === c.id)) DB.notes.collections.push(c);
    for (const n of db.notes.notes) { if (LEVEL.note[n.id]) continue; LEVEL.note[n.id] = lv; DB.notes.notes.push(n.cover && n.cover.startsWith("/") ? { ...n, cover: asset(n.cover) } : n); }
    for (const b of db.blogs) { if (LEVEL.blog[b.id]) continue; LEVEL.blog[b.id] = lv; DB.blogs.push(b); }
    db.decks = db.decks.filter(d => !LEVEL.deck[d.name]);
    for (const d of db.decks) { LEVEL.deck[d.name] = lv; DB.decks.push({ ...d, url: base + `d/${enc(d.dir || d.name)}/${enc(d.entry || "index.html")}` }); }
    for (const d of db.decks) {
      const o = d.owner, p = o && o.type === "project" && DB.projects.find(x => x.id === o.id); if (!p || d.entry) continue;
      const rec = { url: `/decks/${d.name}/index.html`, slides: d.slides, at: d.updated };
      if (o.lang && o.lang !== "en") p.deckI18n = { ...(p.deckI18n || {}), [o.lang]: rec }; else p.deck = rec;
    }
  }
  const ready = (async () => {
    SITE = await (await fetch("site.json", { cache: "no-store" })).json();
    tellWorker();
    merge(await (await fetch("db.json", { cache: "no-store" })).json(), "public");
    if (token()) {
      try { USER = await ghUser(); } catch (e) { AUTH_ERR = e.message; if (e.status === 401) { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); } }
      if (USER) {
        AUTH_ERR = tokenProblem(USER);
        const sw = await Promise.race([swReady, new Promise(r => setTimeout(() => r(false), 5000))]);
        let got = 0; const empty = [];
        // General, Only me, then each group repo; GitHub decides which of them this account can read
        const R = SITE.repos || {}, sources = [["private", R.private], ["me", R.me], ...(R.groups || []).map(r => ["g:" + r, r])];
        for (const [lv, repo] of sources) {
          if (!repo) continue;
          BASE[lv] = `${ROOT}_p/${repo}/`;
          try {
            const r = await fetchFile(BASE[lv] + "db.json");
            if (r.ok) { merge(await r.json(), lv); got++; }
            else if (lv !== "me") {   // a member of a group with nothing published in it yet, or not a member at all?
              const q = await fetch(`https://api.github.com/repos/${SITE.owner}/${repo}`, { headers: { Authorization: "Bearer " + token(), Accept: "application/vnd.github+json" }, cache: "no-store" });
              if (q.ok) empty.push(repo);
            }
          } catch { /* not shared with this account */ }
        }
        // invitations to this studio's repos that the viewer has not accepted yet (they can accept here)
        try {
          const mine = new Set([R.private, ...(R.groups || [])].filter(Boolean).map(x => x.toLowerCase()));
          const r = await fetch("https://api.github.com/user/repository_invitations", { headers: { Authorization: "Bearer " + token(), Accept: "application/vnd.github+json" }, cache: "no-store" });
          if (r.ok) INVITES = (await r.json()).filter(i => i.repository && i.repository.owner && i.repository.owner.login.toLowerCase() === String(SITE.owner).toLowerCase() && mine.has(i.repository.name.toLowerCase()));
        } catch { /* not important */ }
        if (INVITES.length) AUTH_ERR = "";
        else if (!got && empty.length && !AUTH_ERR) AUTH_ERR = `You have access, but ${SITE.owner} hasn't published any files to your group yet. Check back later.`;
        else if (!got && !AUTH_ERR) AUTH_ERR = `Signed in as ${USER.login}, but nothing is shared with this account. Ask ${SITE.owner} to add ${USER.login} to a group, then reload.`;
        if (got && !sw) AUTH_ERR = "This browser has no service worker here (private window?), so figures and slides in shared items can't load. Use a normal Chrome, Edge or Safari window.";
      }
    }
  })();

  // studio asset paths → published files
  function asset(p) {
    let m;
    if ((m = p.match(/^\/mat\/([^/]+)\/([^/]+)\/(.*)$/))) return (BASE[LEVEL.material[m[1] + "~" + m[2]]] || ROOT) + `m/${m[1]}/${m[2]}/${m[3]}`;
    if ((m = p.match(/^\/note-assets\/([^/]+)\/(.*)$/))) return (BASE[LEVEL.note[m[1]]] || ROOT) + `n/${m[1]}/assets/${m[2]}`;
    if ((m = p.match(/^\/blog-assets\/([^/]+)\/(.*)$/))) return (BASE[LEVEL.blog[m[1]]] || ROOT) + `b/${m[1]}/assets/${m[2]}`;
    if ((m = p.match(/^\/decks\/([^/]+)\/(.*)$/))) return (BASE[LEVEL.deck[m[1]]] || ROOT) + `d/${m[1]}/${m[2]}`;
    return ROOT + p.replace(/^\//, "");
  }

  // GET /api/... from the published data; anything else is refused (the site is read-only)
  async function api(method, url) {
    await ready;
    if (method !== "GET") throw bad(405, "This is the published, read-only copy of the studio.");
    const u = new URL(url, location.href), p = u.pathname.replace(/^.*?\/api\//, "/api/");
    let m;
    if (p === "/api/state") return { owner: SITE.studioOwner || SITE.owner || "", config: { owner: SITE.studioOwner || "" }, agents: { list: [], default: "" }, modes: {}, avatar: SITE.avatar || null, avatarIcon: !!SITE.avatarIcon, proposalTemplate: "" };
    if (p === "/api/projects") return DB.projects;
    if ((m = p.match(/^\/api\/projects\/([^/]+)\/materials$/))) return DB.materials[m[1]] || [];
    if ((m = p.match(/^\/api\/projects\/([^/]+)\/materials\/([^/]+)$/))) {
      const x = (DB.materials[m[1]] || []).find(y => y.id === m[2]); if (!x) throw bad(404, "Not found");
      if (x.kind !== "md") return { ...x, pid: m[1], content: "" };
      const r = await fetchFile(x.url); if (!r.ok) throw bad(r.status, "Could not load this material");
      return { ...x, pid: m[1], content: await r.text() };
    }
    if (p === "/api/notes") {
      const q = (u.searchParams.get("q") || "").toLowerCase().split(/\s+/).filter(Boolean);
      return q.length ? { ...DB.notes, notes: DB.notes.notes.filter(n => q.every(t => (n.title + " " + (n.excerpt || "")).toLowerCase().includes(t))) } : DB.notes;
    }
    if ((m = p.match(/^\/api\/notes\/([^/]+)$/))) {
      const lv = LEVEL.note[m[1]]; if (!lv) throw bad(404, "Not found");
      const r = await fetchFile(BASE[lv] + `n/${m[1]}/item.json`); if (!r.ok) throw bad(r.status, "Could not load this note");
      return r.json();
    }
    if (p === "/api/blogs") return DB.blogs;
    if (p === "/api/decks") return DB.decks;
    if (p === "/api/publish/vis") return { vis: {}, rest: "unpublished" };
    if (/^\/api\/(jobs|chats|skills|papers)/.test(p)) return /papers/.test(p) ? { papers: [], sections: [] } : [];
    if (/scan-decks/.test(p)) return [];
    return {};
  }

  // edit / admin routes have no meaning here: show the reading view instead
  function route(h) {
    const [a, b, c, d] = h.split("/");
    if (!a || ["papers", "agents", "skills", "settings"].includes(a)) return "projects";
    if (a === "note" && b) return `read/note/${b}`;
    if (a === "blog" && b) return `read/blog/${b}`;
    if (a === "material" && d === "edit") return `material/${b}/${c}`;
    if (a === "project" && b && c !== "materials" && c !== "slides") return `project/${b}/materials`;
    return h;
  }

  // ---------------------------------------------------------------- sign-in box in the sidebar
  function signin() {
    const foot = document.querySelector(".side-foot"); if (!foot) return;
    const box = document.createElement("div"); box.className = "site-auth";
    box.innerHTML = USER ? `<span class="tiny muted" title="Signed in to GitHub">${esc(USER.login)}</span><button class="btn sm ghost" data-site="out">Disconnect</button>`
        + (INVITES.length ? `<div class="site-auth-inv"><p class="tiny">${esc(SITE.owner)} shared ${INVITES.length === 1 ? "a group" : INVITES.length + " groups"} with you. Accept to see ${INVITES.length === 1 ? "its" : "their"} files.</p><button class="btn sm primary" data-site="accept">Accept invitation${INVITES.length === 1 ? "" : "s"}</button>
          <p class="tiny muted">Or on GitHub: ${INVITES.map(i => `<a href="${esc(i.html_url || "https://github.com/notifications")}" target="_blank" rel="noopener">${esc(i.repository.name)}</a>`).join(", ")}</p></div>` : "")
        + (AUTH_ERR ? `<p class="site-auth-err tiny">${esc(AUTH_ERR)}</p>` : "")
      : `<button class="btn sm primary" data-site="in" title="See items shared with you: needs a GitHub token">🔒 Connect GitHub</button>`;
    foot.before(box);
    box.addEventListener("click", e => {
      const t = e.target.closest("[data-site]"); if (!t) return;
      if (t.dataset.site === "accept") {
        t.disabled = true; t.textContent = "Accepting…";
        Promise.all(INVITES.map(i => fetch(`https://api.github.com/user/repository_invitations/${i.id}`, { method: "PATCH", headers: { Authorization: "Bearer " + token(), Accept: "application/vnd.github+json" } })))
          .then(rs => { if (rs.every(r => r.ok)) location.reload(); else { t.disabled = false; t.textContent = "Accept invitations"; alert("GitHub refused: open github.com/notifications and accept the invitation there, then reload."); } });
        return;
      }
      if (t.dataset.site === "out") { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); tellWorker(); location.reload(); }
      else openDialog();
    });
    if (AUTH_ERR) setTimeout(() => { const ts = document.getElementById("toasts"); if (ts) { const d = document.createElement("div"); d.className = "toast bad"; d.textContent = AUTH_ERR; ts.appendChild(d); setTimeout(() => d.remove(), 6000); } }, 600);
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function openDialog() {
    const wrap = document.getElementById("modal");
    wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="Connect GitHub"><div class="modal-h"><h3>Connect GitHub</h3><button class="icon-btn" id="siteX" aria-label="Close">✕</button></div><div class="modal-b">
      <p class="small muted">Private items live in private GitHub repositories. If the owner shared them with you (or you are the owner), a GitHub token lets this page read them. GitHub checks your access; the token is sent only to <span class="mono">api.github.com</span>.</p>
      <ol class="small muted"><li><a href="https://github.com/settings/tokens/new?scopes=repo&description=${encodeURIComponent((SITE.title || "Studio") + " viewer")}" target="_blank" rel="noopener">Create a classic token</a> with the <b>repo</b> scope and a short expiry. Signing in on github.com is not enough, and fine-grained tokens (github_pat_…) don't work.</li><li>If you were invited, you can accept the invitation here after connecting.</li><li>Paste the token here.</li></ol>
      <input type="password" id="siteTok" placeholder="ghp_…" class="mono" autocomplete="off" spellcheck="false" style="width:100%">
      <label class="row small muted" style="margin-top:8px"><input type="checkbox" id="siteRemember"> Remember on this device (otherwise until this tab closes)</label>
      <p class="small" id="siteErr" style="color:var(--rose);min-height:1em"></p></div>
      <div class="modal-f"><button class="btn" id="siteCancel">Cancel</button><button class="btn primary" id="siteGo">Connect</button></div></div>`;
    wrap.hidden = false;
    const close = () => { wrap.hidden = true; wrap.innerHTML = ""; };
    wrap.querySelector("#siteCancel").onclick = close;
    wrap.querySelector("#siteX").onclick = close;
    wrap.onclick = e => { if (e.target === wrap) close(); };
    wrap.querySelector("#siteGo").onclick = async () => {
      const t = wrap.querySelector("#siteTok").value.trim(); if (!t) return;
      if (t.startsWith("github_pat_")) { wrap.querySelector("#siteErr").textContent = FINE_GRAINED; return; }
      const store = wrap.querySelector("#siteRemember").checked ? localStorage : sessionStorage;
      sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); store.setItem(TOKEN_KEY, t);
      wrap.querySelector("#siteErr").textContent = "Checking…";
      try { const u = await ghUser(); const why = tokenProblem(u); if (why) { store.removeItem(TOKEN_KEY); wrap.querySelector("#siteErr").textContent = why; return; } tellWorker(); location.reload(); }
      catch (e) { store.removeItem(TOKEN_KEY); wrap.querySelector("#siteErr").textContent = e.message; }
    };
    setTimeout(() => wrap.querySelector("#siteTok").focus(), 50);
  }

  window.JY_STATIC = { api, asset, route, ready, title: () => SITE.title, signin: () => ready.then(signin) };
})();
