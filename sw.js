// Serves private files as if they were next to this page: ./_p/<repo>/<path> is fetched from the GitHub API with the
// visitor's token, so private notes' figures, private web pages and private slide decks (with their css / js / fonts)
// load normally in an <img> or <iframe>. GitHub checks access; the token never leaves api.github.com requests.
let TOKEN = "", OWNER = "";
const TYPES = { html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", mjs: "text/javascript", json: "application/json",
  md: "text/markdown; charset=utf-8", txt: "text/plain; charset=utf-8", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  webp: "image/webp", avif: "image/avif", ico: "image/x-icon", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", mp4: "video/mp4", webm: "video/webm", pdf: "application/pdf", wasm: "application/wasm" };

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("message", e => { if (e.data && e.data.type === "auth") { TOKEN = e.data.token || ""; OWNER = e.data.owner || OWNER; } });

// after a restart the worker has forgotten the token: ask an open page for it
async function auth() {
  if (TOKEN) return;
  for (const c of await self.clients.matchAll({ type: "window" })) {
    const got = await new Promise(res => { const ch = new MessageChannel(); ch.port1.onmessage = e => res(e.data); c.postMessage({ type: "need-auth" }, [ch.port2]); setTimeout(() => res(null), 1500); });
    if (got && got.token) { TOKEN = got.token; OWNER = got.owner; return; }
  }
}

self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  const scope = new URL(self.registration.scope);
  if (u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname + "_p/")) return;
  e.respondWith((async () => {
    await auth();
    const [repo, ...rest] = u.pathname.slice(scope.pathname.length + 3).split("/");
    let file = rest.join("/"); if (!file || file.endsWith("/")) file += "index.html";
    if (!TOKEN || !OWNER) return new Response("Connect GitHub to see private items.", { status: 401, headers: { "Content-Type": "text/plain" } });
    const r = await fetch(`https://api.github.com/repos/${OWNER}/${repo}/contents/${file}`, { headers: { Authorization: "Bearer " + TOKEN, Accept: "application/vnd.github.raw", "X-GitHub-Api-Version": "2022-11-28" }, cache: "no-store" });
    if (!r.ok) return new Response(r.status === 404 ? "Not found, or not shared with you." : "GitHub said " + r.status, { status: r.status, headers: { "Content-Type": "text/plain" } });
    const ext = (file.match(/\.(\w+)$/) || [])[1];
    return new Response(r.body, { status: 200, headers: { "Content-Type": TYPES[(ext || "").toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" } });
  })());
});
