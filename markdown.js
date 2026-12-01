// Small Markdown renderer shared by the browser (live preview) and the server (blog publishing, slides).
// Supports: headings, paragraphs, **bold**, *italic*, `code`, links, images, ul/ol (nested by indent), task lists,
// blockquotes, fenced code, tables, hr, $$math$$ blocks and \( \) / $..$ inline math (left for MathJax), raw HTML
// blocks (lines starting with a tag). Also exports `blocks()` so slides can be built from the same structure.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MD = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function inline(s, opt = {}) {
    const keep = [];
    const stash = html => "\u0000" + (keep.push(html) - 1) + "\u0000";
    // a code span opens and closes with the same number of backticks (`a`, ``a ` b``, ```a```)
    s = s.replace(/(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g, (_, f, c) => stash("<code>" + esc(c.length > 2 && c[0] === " " && c[c.length - 1] === " " ? c.slice(1, -1) : c) + "</code>"));
    s = s.replace(/\$\$([^$]+)\$\$/g, (_, m) => stash("\\[" + esc(m) + "\\]"));
    s = s.replace(/\\\((.+?)\\\)/g, (_, m) => stash("\\(" + esc(m) + "\\)"));
    s = s.replace(/(^|[^\\$])\$([^$\n]+?)\$/g, (_, pre, m) => pre + stash("\\(" + esc(m) + "\\)"));
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_, alt, src, t) =>
      stash(`<img src="${esc(opt.asset ? opt.asset(src) : src)}" alt="${esc(alt)}"${t ? ` title="${esc(t)}"` : ""}>`));
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, href) =>
      stash(`<a href="${esc(href)}"${/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : ""}>`) + txt + stash("</a>"));
    s = s.replace(/<(https?:\/\/[^>\s]+)>/g, (_, u) => stash(`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a>`));
    s = esc(s);
    s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/__(.+?)__/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, "$1<em>$2</em>").replace(/(^|\W)_([^_\s][^_]*?)_(?=\W|$)/g, "$1<em>$2</em>");
    s = s.replace(/~~(.+?)~~/g, "<del>$1</del>");
    s = s.replace(/&lt;br\s*\/?&gt;/gi, "<br>");   // a line break inside a table cell
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i]);
  }

  // block structure: [{type, ...}]
  function blocks(src) {
    const lines = String(src || "").replace(/\r\n?/g, "\n").split("\n");
    const out = [];
    let i = 0;
    const isList = l => /^\s*([-*+]|\d+[.)])\s+/.test(l);
    // a code fence: 3+ backticks or tildes; after backticks the rest of the line may not hold a backtick
    // (CommonMark), so "```CUDA``` is…" is inline code, not the start of a block
    const fenceOf = l => { const f = l.match(/^(`{3,}|~{3,})(.*)$/); return f && !(f[1][0] === "`" && f[2].includes("`")) ? f : null; };
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      let m;
      if ((m = fenceOf(l))) {
        const fence = m[1], lang = (m[2].trim().match(/^[\w+#.-]*/) || [""])[0]; const body = []; i++;
        const closes = x => { const c = x.match(/^ {0,3}(`{3,}|~{3,})\s*$/); return c && c[1][0] === fence[0] && c[1].length >= fence.length; };
        while (i < lines.length && !closes(lines[i])) body.push(lines[i++]);
        i++; out.push({ type: "code", lang, text: body.join("\n") }); continue;
      }
      if (/^\$\$\s*$/.test(l.trim()) || /^\\\[\s*$/.test(l.trim())) {
        const close = l.trim() === "$$" ? "$$" : "\\]"; const body = []; i++;
        while (i < lines.length && lines[i].trim() !== close) body.push(lines[i++]);
        i++; out.push({ type: "math", text: body.join("\n") }); continue;
      }
      // a bare LaTeX display environment (\begin{align} … \end{align}) is one math block, left as it is for MathJax
      if ((m = l.trim().match(/^\\begin\{(align|equation|gather|multline|eqnarray|flalign|alignat)(\*?)\}/))) {
        const end = `\\end{${m[1]}${m[2]}}`; const body = [];
        while (i < lines.length) { const x = lines[i++]; body.push(x); if (x.includes(end)) break; }
        out.push({ type: "math", env: true, text: body.join("\n") }); continue;
      }
      if ((m = l.match(/^\$\$(.+)\$\$\s*$/))) { out.push({ type: "math", text: m[1] }); i++; continue; }
      if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) { out.push({ type: "h", level: m[1].length, text: m[2] }); i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push({ type: "hr" }); i++; continue; }
      if (/^\s*>/.test(l)) {
        const body = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ""));
        out.push({ type: "quote", text: body.join("\n"), children: blocks(body.join("\n")) }); continue;
      }
      if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
        const row = r => r.trim().replace(/^\||(?<!\\)\|$/g, "").split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, "|"));   // "\|" is a pipe inside a cell
        const head = row(l); const align = row(lines[i + 1]).map(c => c.endsWith(":") ? (c.startsWith(":") ? "center" : "right") : "left");
        i += 2; const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(row(lines[i++]));
        out.push({ type: "table", head, align, rows }); continue;
      }
      if (isList(l)) {
        const items = []; const ordered = /^\s*\d/.test(l);
        const base = l.match(/^\s*/)[0].length;
        while (i < lines.length && (isList(lines[i]) || (lines[i].trim() && /^\s{2,}/.test(lines[i])))) {
          const ind = lines[i].match(/^\s*/)[0].length;
          const lm = lines[i].match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
          if (lm && ind <= base + 1) {
            let text = lm[2], task = null;
            const t = text.match(/^\[( |x|X)\]\s+(.*)$/);
            if (t) { task = t[1] !== " "; text = t[2]; }
            items.push({ text, task, sub: [] });
          } else if (items.length) {
            items[items.length - 1].sub.push(lines[i].slice(Math.min(ind, base + 2)));
          }
          i++;
        }
        for (const it of items) it.children = it.sub.length ? blocks(it.sub.join("\n")) : [];
        out.push({ type: "list", ordered, items }); continue;
      }
      if (/^\s*<\/?(div|figure|video|iframe|table|details|section|p|img|blockquote|center|br)\b/i.test(l)) {
        const body = [];
        while (i < lines.length && lines[i].trim()) body.push(lines[i++]);
        out.push({ type: "html", text: body.join("\n") }); continue;
      }
      const body = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*>|\$\$|\s*\\begin\{(align|equation|gather|multline|eqnarray|flalign|alignat)\*?\})/.test(lines[i]) && !fenceOf(lines[i]) && !(isList(lines[i]) && body.length === 0)) {
        if (isList(lines[i])) break;
        body.push(lines[i++]);
      }
      const text = body.join("\n");
      const img = text.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
      out.push(img ? { type: "image", alt: img[1], src: img[2], caption: img[3] || img[1] } : { type: "p", text });
    }
    return out;
  }

  function render(src, opt = {}) {
    const ids = {};
    const html = bs => bs.map(b => {
      switch (b.type) {
        case "h": {
          let id = (b.text.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\w一-鿿]+/g, "-").replace(/^-|-$/g, "")) || "s";
          ids[id] = (ids[id] || 0) + 1; if (ids[id] > 1) id += "-" + ids[id];
          return `<h${b.level} id="${(opt.idPrefix || "") + id}">${inline(b.text, opt)}</h${b.level}>`;
        }
        case "p": return `<p>${inline(b.text, opt).replace(/\n/g, " ")}</p>`;
        case "image": return `<figure class="${opt.figureClass || "md-figure"}"><img src="${esc(opt.asset ? opt.asset(b.src) : b.src)}" alt="${esc(b.alt)}">${b.caption ? `<figcaption>${inline(b.caption, opt)}</figcaption>` : ""}</figure>`;
        case "code": return `<pre class="code"><code${b.lang ? ` class="lang-${esc(b.lang)}"` : ""}>${esc(b.text)}</code></pre>`;
        case "math": return `<div class="${opt.mathClass || "md-math"}">${b.env ? esc(b.text) : `\\[${esc(b.text)}\\]`}</div>`;
        case "hr": return "<hr>";
        case "quote": return `<blockquote class="${opt.quoteClass || ""}">${html(b.children)}</blockquote>`;
        case "html": return b.text;
        case "table": return `<div class="table-wrap"><table class="${opt.tableClass || "md-table"}"><thead><tr>${b.head.map((h, k) => `<th style="text-align:${b.align[k] || "left"}">${inline(h, opt)}</th>`).join("")}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map((c, k) => `<td style="text-align:${b.align[k] || "left"}">${inline(c, opt)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
        case "list": {
          const tag = b.ordered ? "ol" : "ul";
          return `<${tag}${b.items.some(x => x.task !== null) ? ' class="tasks"' : ""}>${b.items.map(it =>
            `<li>${it.task !== null ? `<input type="checkbox" disabled${it.task ? " checked" : ""}> ` : ""}${inline(it.text, opt)}${it.children.length ? html(it.children) : ""}</li>`).join("")}</${tag}>`;
        }
      }
      return "";
    }).join("\n");
    return html(blocks(src));
  }

  function plain(s) { return String(s || "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`#>]/g, "").replace(/\s+/g, " ").trim(); }
  function hasMath(s) { return /\$\$|\\\(|\\\[|(^|[^\\$])\$[^$\n]+\$/.test(String(s || "")); }

  return { render, blocks, inline, esc, plain, hasMath };
});
