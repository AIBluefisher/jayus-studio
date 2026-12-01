// Read-only viewer for a published JaYus studio.
// Public materials are plain files next to this page. Private materials live in a private GitHub repo and are read
// through the GitHub API with the visitor's own token: GitHub decides who may read them, so no backend is needed.
(function () {
  "use strict";
  const $ = s => document.querySelector(s);
  const esc = MD.esc;
  const view = $("#view");
  const TOKEN_KEY = "jayus.viewer.token";
  const S = { pub: null, priv: null, user: null, privErr: "" };

  const token = () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || "";
  function setToken(t, remember) {
    sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY);
    if (t) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t);
  }

  // ---------------------------------------------------------------- GitHub API (private repo)
  const enc = p => p.split("/").map(encodeURIComponent).join("/");
  async function gh(url, accept = "application/vnd.github+json") {
    const r = await fetch("https://api.github.com/" + url, { headers: { Authorization: "Bearer " + token(), Accept: accept, "X-GitHub-Api-Version": "2022-11-28" }, cache: "no-store" });
    if (!r.ok) throw Object.assign(new Error(r.status === 401 ? "The token was rejected (expired or mistyped)." : r.status === 404 ? "No access: the owner has not shared the private materials with this account, or the invitation is not accepted yet." : `GitHub said ${r.status}.`), { status: r.status });
    return r;
  }
  const privRaw = p => gh(`repos/${S.pub.owner}/${S.pub.privateRepo}/contents/${enc(p)}`, "application/vnd.github.raw");

  async function loadPrivate() {
    S.priv = null; S.user = null; S.privErr = "";
    if (!token()) return;
    try {
      S.user = await (await gh("user")).json();
      S.priv = await (await privRaw("manifest.json")).json();
    } catch (e) { S.privErr = e.message; if (e.status === 401) setToken(""); }
  }

  // ---------------------------------------------------------------- data
  function projects() {
    const by = new Map();
    for (const [src, list] of [["public", S.pub.projects], ["private", (S.priv && S.priv.projects) || []]])
      for (const p of list) {
        const cur = by.get(p.id) || { ...p, materials: [] };
        cur.materials.push(...p.materials.map(m => ({ ...m, src })));
        by.set(p.id, cur);
      }
    return [...by.values()];
  }
  const findMat = (pid, mid) => { const p = projects().find(x => x.id === pid); return p && { p, m: p.materials.find(x => x.id === mid) }; };

  // a path inside the material's folder: "m/<pid>/<mid>/" + entry dir + ref, with ".." resolved
  function resolve(m, ref) {
    const parts = (m.path + m.entry).split("/"); parts.pop();
    for (const seg of decodeURIComponent(ref.split(/[?#]/)[0]).split("/")) {
      if (seg === "..") { if (parts.length > 3) parts.pop(); } else if (seg && seg !== ".") parts.push(seg);
    }
    return parts.join("/");
  }
  const MIME = { svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif" };
  const isAbs = ref => /^([a-z]+:|\/|#|data:)/i.test(ref);

  // ---------------------------------------------------------------- header
  function renderWho() {
    const el = $("#who");
    if (S.user) el.innerHTML = `<img src="${esc(S.user.avatar_url)}" alt=""><span>${esc(S.user.login)}</span><button class="btn" id="signout">Disconnect</button>`;
    else el.innerHTML = S.pub.privateRepo ? `<button class="btn" id="signin" title="See private materials shared with you">🔒 Connect GitHub</button>` : "";
    const so = $("#signout"); if (so) so.onclick = async () => { setToken(""); await loadPrivate(); route(); };
    const si = $("#signin"); if (si) si.onclick = openConnect;
  }
  function openConnect() {
    $("#tokLink").href = "https://github.com/settings/tokens/new?scopes=repo&description=" + encodeURIComponent((S.pub.title || "Studio") + " viewer");
    $("#tok").value = ""; $("#tokErr").textContent = ""; $("#connect").showModal();
  }
  $("#tokGo").onclick = async e => {
    e.preventDefault();
    const t = $("#tok").value.trim(); if (!t) return;
    setToken(t, $("#remember").checked); $("#tokErr").textContent = "Checking…";
    await loadPrivate();
    if (S.privErr && !S.user) { $("#tokErr").textContent = S.privErr; return; }
    $("#connect").close(); route();
  };

  // ---------------------------------------------------------------- pages
  function home() {
    const ps = projects();
    view.innerHTML = (ps.length ? ps.map(p => `<section class="proj"><h2>${esc(p.icon || "")} ${esc(p.name)}</h2>${p.description ? `<p>${esc(p.description)}</p>` : ""}
      <div class="mlist">${p.materials.map(m => `<a class="mitem" href="#/m/${esc(p.id)}/${esc(m.id)}"><span class="k">${m.kind === "html" ? "🌐" : "📄"}</span><span>${esc(m.name)}<small>${m.src === "private" ? '<span class="lock">🔒 private · </span>' : ""}${esc((m.updated || "").slice(0, 10))}</small></span></a>`).join("")}</div></section>`).join("")
      : `<div class="empty">Nothing is published yet.</div>`)
      + (S.privErr ? `<p class="hint">🔒 ${esc(S.privErr)}</p>` : !S.user && S.pub.privateRepo ? `<p class="hint">Some materials may be private. If they were shared with you, use <b>Connect GitHub</b>.</p>` : "");
  }

  async function material(pid, mid) {
    const f = findMat(pid, mid);
    if (!f || !f.m) { view.innerHTML = `<div class="empty">Not found${S.user ? "" : ", or private: connect GitHub if it was shared with you"}. <a href="#/">Back</a></div>`; return; }
    const { p, m } = f, priv = m.src === "private";
    const crumb = `<div class="crumb"><a href="#/">${esc(S.pub.title || "Studio")}</a> › ${esc(p.name)}${priv ? " · 🔒 private" : ""}</div>`;
    document.title = m.name;
    view.innerHTML = crumb + `<div class="empty">Loading…</div>`;
    const entry = m.path + m.entry;
    try {
      if (m.kind === "html") {
        if (!priv) { view.innerHTML = crumb + `<iframe class="frame" src="${esc(entry)}"></iframe>`; return; }
        const html = await (await privRaw(entry)).text();
        view.innerHTML = crumb + `<iframe class="frame" sandbox="allow-scripts"></iframe>`;
        view.querySelector("iframe").srcdoc = html;   // linked files of a private page are not loaded
        return;
      }
      const text = priv ? await (await privRaw(entry)).text() : await (await fetch(entry, { cache: "no-store" })).text();
      const html = MD.render(text, { asset: ref => isAbs(ref) ? ref : priv ? "#priv:" + resolve(m, ref) : resolve(m, ref) });
      view.innerHTML = crumb + `<div class="reader"><nav class="toc"></nav><article class="doc">${html}</article></div>`;
      const doc = view.querySelector(".doc");
      if (priv) for (const img of doc.querySelectorAll('img[src^="#priv:"]')) {
        const pth = img.getAttribute("src").slice(6); img.removeAttribute("src");
        // GitHub sends raw files untyped; an SVG only renders from a blob that says it is one
        const type = MIME[(pth.match(/\.(\w+)$/) || [])[1]?.toLowerCase()] || "";
        privRaw(pth).then(r => r.arrayBuffer()).then(b => { img.src = URL.createObjectURL(new Blob([b], { type })); }).catch(() => { img.alt = "(image unavailable)"; });
      }
      for (const a of doc.querySelectorAll("a[href]")) { const h = a.getAttribute("href"); if (!isAbs(h) && !h.startsWith("#")) a.removeAttribute("href"); }
      toc(doc); typeset(doc, text);
    } catch (e) { view.innerHTML = crumb + `<div class="empty">${esc(e.message)}</div>`; }
  }

  function toc(doc) {
    const hs = [...doc.querySelectorAll("h2, h3, h4")], nav = view.querySelector(".toc");
    nav.innerHTML = hs.map(h => `<a class="l${h.tagName[1]}" data-id="${esc(h.id)}">${esc(h.textContent)}</a>`).join("");
    nav.onclick = e => { const a = e.target.closest("a[data-id]"); if (a) document.getElementById(a.dataset.id).scrollIntoView({ behavior: "smooth" }); };
    const io = new IntersectionObserver(es => { for (const x of es) if (x.isIntersecting) { nav.querySelectorAll("a").forEach(a => a.classList.toggle("on", a.dataset.id === x.target.id)); } }, { rootMargin: "0px 0px -75% 0px" });
    hs.forEach(h => io.observe(h));
  }
  let mjLoading = null;
  function typeset(el, text) {
    if (!MD.hasMath(text)) return;
    mjLoading = mjLoading || new Promise(r => { const s = document.createElement("script"); s.src = "vendor/tex-svg-full.js"; s.onload = r; document.head.appendChild(s); });
    mjLoading.then(() => window.MathJax && MathJax.typesetPromise && MathJax.typesetPromise([el]).catch(() => {}));
  }

  // click a figure to see it large
  view.addEventListener("click", e => { const img = e.target.closest(".doc img"); if (!img || !img.src) return; const z = $("#zoom"); z.querySelector("img").src = img.src; z.hidden = false; });
  $("#zoom").onclick = () => { $("#zoom").hidden = true; };
  document.addEventListener("keydown", e => { if (e.key === "Escape") $("#zoom").hidden = true; });

  function route() {
    renderWho();
    const h = location.hash.replace(/^#\/?/, "").split("/");
    if (h[0] === "m" && h[1] && h[2]) material(h[1], h[2]); else { document.title = S.pub.title || "Studio"; home(); }
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  (async () => {
    try { S.pub = await (await fetch("manifest.json", { cache: "no-store" })).json(); }
    catch { view.innerHTML = `<div class="empty">This site has no manifest yet.</div>`; return; }
    $("#siteTitle").textContent = S.pub.title || "Studio";
    await loadPrivate();
    route();
  })();
})();
