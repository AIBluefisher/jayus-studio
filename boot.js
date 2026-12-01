// Runs before everything else: theme (no flash) and the MathJax configuration. Kept out of index.html so the page's
// Content-Security-Policy can forbid inline scripts and event-handler attributes.
(function () { var t = localStorage.getItem("jayus-theme"); if (t) document.documentElement.setAttribute("data-theme", t); })();
window.MathJax = { tex: { inlineMath: [["\\(", "\\)"]] }, svg: { fontCache: "global" }, startup: { typeset: false } };
