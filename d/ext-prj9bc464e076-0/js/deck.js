// Copyright (c) 2026 Yu Chen. All rights reserved.
// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0

// SpatialArena talk: the presentation engine. A 1440 x 900 design canvas scaled to fill the window, step builds within a
// slide ([data-s]), fly-through transitions between slides over a faint star field, page numbers, overview, laser,
// fullscreen, print. Slides announce themselves with "slideenter" / "slideleave" events so the live visuals (LiDAR
// replay, depth and trajectory fits, video) run only while their slide is shown.
// Keys: → PageDown Space next · ← PageUp previous · Home End · O overview · L laser · F fullscreen · B blank.

(function () {
    "use strict";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const params = new URLSearchParams(location.search);
    if (params.get("anon") === "1") document.body.classList.add("anon");
    const $ = id => document.getElementById(id);
    const stage = $("stage");
    const slides = [...stage.querySelectorAll(".slide")];
    const T = 820;
    let current = -1, step = 0, busy = false, laser = false, overview = false, timers = [];

    // ---------------------------------------------------------------- fit the canvas to the window, filling it
    // Slides are designed on a 1440 x 900 canvas. Instead of letterboxing, the canvas takes the window's aspect ratio
    // (between 1.2:1 and 2.4:1) and is scaled to fill it. Full-bleed elements (spanning the whole slide on an axis:
    // backgrounds, 3D scenes, bands) grow with the canvas; every other element keeps its designed size and moves as
    // one block, so the composition stays centred. The overview and print use the designed canvas.
    const BASE_W = 1440, BASE_H = 900, root = document.documentElement;
    let canvas = "", base = null;
    const parts = () => [...stage.querySelectorAll(":scope > .slide > *")];
    const setCanvas = (w, h) => { root.style.setProperty("--deck-w", w + "px"); root.style.setProperty("--deck-h", h + "px"); };
    const box = el => [el.offsetLeft, el.offsetWidth, el.offsetTop, el.offsetHeight];   // layout box, ignores transforms
    function unfill() {
        parts().forEach(el => {
            if (!el.dataset.fill) return;
            el.style.translate = "";
            if ("fillW" in el.dataset) { el.style.width = el.dataset.fillW; delete el.dataset.fillW; }
            if ("fillH" in el.dataset) { el.style.height = el.dataset.fillH; delete el.dataset.fillH; }
            delete el.dataset.fill;
        });
        setCanvas(BASE_W, BASE_H); canvas = "";
    }
    function place(w, h) {
        unfill();
        if (!base) base = new Map();
        for (const el of parts()) if (!base.has(el)) base.set(el, box(el));      // measured on the designed canvas
        setCanvas(w, h);
        const dx = (w - BASE_W) / 2, dy = (h - BASE_H) / 2;
        if (!dx && !dy) return;
        for (const el of parts()) {
            const pos = getComputedStyle(el).position;
            if (pos !== "absolute" && pos !== "fixed") continue;
            const b = base.get(el);
            let sx = 0, sy = 0;
            if (dx && !(b[0] <= 1 && b[1] >= BASE_W - 2)) {
                if (Math.abs(el.offsetWidth - b[1]) >= 1) { el.dataset.fillW = el.style.width; el.style.width = b[1] + "px"; }
                sx = dx - (el.offsetLeft - b[0]);
            }
            if (dy && !(b[2] <= 1 && b[3] >= BASE_H - 2)) {
                if (Math.abs(el.offsetHeight - b[3]) >= 1) { el.dataset.fillH = el.style.height; el.style.height = b[3] + "px"; }
                sy = dy - (el.offsetTop - b[2]);
            }
            if (sx || sy || "fillW" in el.dataset || "fillH" in el.dataset) { el.style.translate = `${sx}px ${sy}px`; el.dataset.fill = "1"; }
        }
        canvas = w + "x" + h;
    }
    function fit() {
        if (overview) return;
        const aspect = innerWidth / innerHeight, design = BASE_W / BASE_H;
        let w = BASE_W, h = BASE_H;
        if (aspect > design) w = Math.round(BASE_H * Math.min(aspect, 2.4));
        else if (aspect < design) h = Math.round(BASE_W / Math.max(aspect, 1.2));
        if (w + "x" + h !== canvas) place(w, h);
        stage.style.transform = `scale(${Math.min(innerWidth / w, innerHeight / h)})`;
    }
    addEventListener("resize", fit);
    addEventListener("beforeprint", unfill);
    addEventListener("afterprint", fit);

    // ---------------------------------------------------------------- page numbers (every slide but the title)
    slides.forEach((slide, i) => {
        if (i === 0) return;   // every slide but the title
        const pn = document.createElement("div");
        pn.className = "pn"; pn.textContent = String(i + 1);
        slide.appendChild(pn);
    });
    fit();   // after the page numbers exist, so they are placed too
    const maxStep = slides.map(slide => Math.max(0, ...[...slide.querySelectorAll("[data-s]")].map(el => Number(el.dataset.s))));

    function applySteps(i, n) {
        slides[i].querySelectorAll("[data-s]").forEach(el => el.classList.toggle("shown", Number(el.dataset.s) <= n));
        slides[i].querySelectorAll("[data-dim-at]").forEach(el => el.classList.toggle("dimmed", Number(el.dataset.dimAt) <= n));
    }

    // ---------------------------------------------------------------- faint star field that warps on every move
    const warp = (() => {
        const canvas = $("warp"), ctx = canvas.getContext("2d");
        const colors = ["67,97,238", "63,55,201", "247,37,133", "76,201,240"];
        const stars = Array.from({ length: 520 }, () => ({}));
        let w = 0, h = 0, boost = 0, dir = 1, last = performance.now();
        const spawn = (s, z) => {
            s.x = (Math.random() * 2 - 1) * 1.7; s.y = (Math.random() * 2 - 1) * 1.1; s.z = z ?? Math.random();
            s.c = colors[(Math.random() * colors.length) | 0]; s.px = null;
        };
        stars.forEach(s => spawn(s));
        function resize() {
            const dpr = Math.min(devicePixelRatio || 1, 2); w = innerWidth; h = innerHeight;
            canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        addEventListener("resize", resize); resize();
        function frame(now) {
            requestAnimationFrame(frame);
            const dt = Math.min(0.05, (now - last) / 1000); last = now;
            boost *= Math.pow(0.03, dt);
            if (boost < 0.01 && !overview) { if (boost > 0) { ctx.clearRect(0, 0, w, h); boost = 0; } return; }
            ctx.clearRect(0, 0, w, h);
            const f = Math.min(w, h) * 0.6, cx = w / 2, cy = h / 2, speed = boost + (overview ? 0.03 : 0);
            const fade = Math.min(1, boost * 1.5 + (overview ? 0.6 : 0));
            for (const s of stars) {
                s.z -= dir * speed * dt;
                if (s.z < 0.04) spawn(s, 1); else if (s.z > 1) spawn(s, 0.05);
                const x = cx + (s.x / s.z) * f, y = cy + (s.y / s.z) * f, near = 1 - s.z;
                const a = Math.min(0.5, near * near * 0.7 + 0.04) * fade;
                if (s.px !== null && boost > 0.1) {
                    ctx.strokeStyle = `rgba(${s.c},${a})`; ctx.lineWidth = 0.5 + near * 1.8;
                    ctx.beginPath(); ctx.moveTo(s.px, s.py); ctx.lineTo(x, y); ctx.stroke();
                }
                ctx.fillStyle = `rgba(${s.c},${a})`; ctx.beginPath(); ctx.arc(x, y, 0.4 + near * 1.8, 0, 7); ctx.fill();
                s.px = x; s.py = y;
            }
        }
        requestAnimationFrame(frame);
        return { kick(d) { dir = d; boost = reducedMotion ? 0 : 1.5; } };
    })();

    // ---------------------------------------------------------------- navigation
    function finalize() {
        timers.forEach(clearTimeout); timers = [];
        slides.forEach((slide, i) => {
            slide.classList.remove("enter-fwd", "enter-back", "leave-fwd", "leave-back");
            slide.classList.toggle("active", i === current);
        });
        busy = false;
    }

    function go(index, { atEnd = false, instant = false } = {}) {
        const next = Math.max(0, Math.min(slides.length - 1, index));
        if (next === current) return;
        if (busy) finalize();
        const prev = current, dir = next > prev ? 1 : -1, from = slides[prev], to = slides[next];
        current = next;
        step = atEnd ? maxStep[next] : 0;
        applySteps(next, step);
        if (from) from.dispatchEvent(new CustomEvent("slideleave"));
        if (from && !instant && !reducedMotion && !overview) {
            busy = true;
            from.classList.remove("active");
            from.classList.add(dir > 0 ? "leave-fwd" : "leave-back");
            to.classList.add(dir > 0 ? "enter-fwd" : "enter-back");
            warp.kick(dir);
            const sweep = $("sweep");
            sweep.classList.remove("run", "back"); void sweep.offsetWidth;
            sweep.classList.add("run"); if (dir < 0) sweep.classList.add("back");
            timers.push(setTimeout(() => { finalize(); to.dispatchEvent(new CustomEvent("slideenter")); }, T));
        } else {
            if (from) from.classList.remove("active");
            to.classList.add("active");
            to.dispatchEvent(new CustomEvent("slideenter"));
        }
        $("sideNav").querySelectorAll(".side-dot").forEach((d, i) => d.classList.toggle("active", i === current));
        $("progress").style.width = `${(100 * (current + 1)) / slides.length}%`;
        const hash = `#${current + 1}`;
        if (location.hash !== hash) history.replaceState(null, "", location.search + hash);
    }
    function next() {
        if (overview) return;
        if (step < maxStep[current]) { step += 1; applySteps(current, step); } else go(current + 1);
    }
    function prev() {
        if (overview) return;
        if (step > 0) { step -= 1; applySteps(current, step); } else go(current - 1, { atEnd: true });
    }

    slides.forEach((slide, i) => {
        const dot = document.createElement("button");
        dot.className = "side-dot"; dot.dataset.title = `${i + 1}. ${slide.dataset.title}`;
        dot.addEventListener("click", () => go(i, { atEnd: true }));
        $("sideNav").appendChild(dot);
        slide.addEventListener("click", () => { if (overview) { setOverview(false); go(i, { atEnd: true, instant: true }); } });
    });

    function setOverview(on) {
        overview = on;
        document.body.classList.toggle("overview", on);
        $("overviewToggle").classList.toggle("active", on);
        if (on) { unfill(); stage.style.transform = "none"; slides.forEach((s, i) => applySteps(i, maxStep[i])); }
        else { slides.forEach((s, i) => applySteps(i, i === current ? step : 0)); fit(); }
        warp.kick(on ? -1 : 1);
    }

    // ---------------------------------------------------------------- keys, wheel, touch, chrome
    function setLaser(on) { laser = on; document.body.classList.toggle("laser-on", on); $("laserToggle").classList.toggle("active", on); }
    function toggleFullscreen() { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.(); }
    let blank = null;
    function toggleBlank() {
        if (blank) { blank.remove(); blank = null; return; }
        blank = document.createElement("div");
        Object.assign(blank.style, { position: "fixed", inset: "0", background: "#000", zIndex: 90 });
        document.body.appendChild(blank);
    }
    addEventListener("keydown", e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const k = e.key;
        if (["ArrowRight", "PageDown", " ", "ArrowDown"].includes(k)) { e.preventDefault(); next(); }
        else if (["ArrowLeft", "PageUp", "ArrowUp"].includes(k)) { e.preventDefault(); prev(); }
        else if (k === "Home") go(0);
        else if (k === "End") go(slides.length - 1, { atEnd: true });
        else if (k === "o" || k === "O") setOverview(!overview);
        else if (k === "Escape" && overview) setOverview(false);
        else if (k === "l" || k === "L") setLaser(!laser);
        else if (k === "f" || k === "F") toggleFullscreen();
        else if (k === "b" || k === "B" || k === ".") toggleBlank();
    });
    let touchX = 0;
    addEventListener("touchstart", e => { touchX = e.touches[0].clientX; }, { passive: true });
    addEventListener("touchend", e => { const dx = e.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 50) (dx < 0 ? next : prev)(); }, { passive: true });
    let chromeTimer = 0;
    addEventListener("pointermove", e => {
        if (laser) $("laserDot").style.transform = `translate3d(${e.clientX - 8}px, ${e.clientY - 8}px, 0)`;
        document.body.classList.add("show-chrome");
        clearTimeout(chromeTimer); chromeTimer = setTimeout(() => document.body.classList.remove("show-chrome"), 1600);
    });
    $("prevSlide").addEventListener("click", prev);
    $("nextSlide").addEventListener("click", next);
    $("overviewToggle").addEventListener("click", () => setOverview(!overview));
    $("laserToggle").addEventListener("click", () => setLaser(!laser));
    $("fullscreenToggle").addEventListener("click", toggleFullscreen);
    $("pdfExport").addEventListener("click", () => window.print());
    addEventListener("hashchange", () => { const n = parseInt(location.hash.slice(1), 10); if (n) go(n - 1, { atEnd: true }); });

    // ---------------------------------------------------------------- leaderboard (paper, Table 3: top 12)
    // per cell: [value, rank] (rank 1–3 colored gold / silver / bronze, larger ranks printed small)
    const BOARD = [
        ["VGGT-Ω", 87.6, 3.4, [96.3, 2], [96.4, 1], [84.0, 7], [94.7, 1], [66.8, 6]],
        ["π³-X", 85.9, 5.6, [94.7, 5], [92.1, 2], [90.3, 3], [89.0, 9], [63.3, 9]],
        ["Déjà View", 84.4, 6.2, [88.0, 13], [87.3, 5], [88.3, 4], [93.1, 2], [65.6, 7]],
        ["IGGT4D", 82.1, 8.2, [89.4, 11], [85.9, 6], [84.1, 6], [90.5, 8], [60.8, 10]],
        ["DA3-L", 80.3, 10.4, [87.1, 17], [85.1, 7], [86.1, 5], [87.9, 10], [55.3, 13]],
        ["DA3-G", 80.1, 6.6, [93.5, 7], [88.0, 4], [92.1, 1], [92.4, 4], [34.5, 17]],
        ["DA3-NGL", 80.0, 7.0, [92.1, 9], [89.0, 3], [91.9, 2], [92.7, 3], [34.3, 18]],
        ["OmniVGGT", 70.4, 14.4, [85.5, 18], [78.1, 10], [76.3, 8], [82.5, 13], [29.7, 23]],
        ["VGGT", 69.1, 12.8, [87.7, 14], [75.9, 12], [61.3, 13], [90.7, 5], [30.0, 20]],
        ["RobustVGGT", 69.1, 13.0, [87.7, 14], [75.9, 12], [61.3, 14], [90.7, 5], [30.0, 20]],
        ["FastVGGT", 64.5, 16.6, [54.2, 35], [75.9, 12], [72.0, 9], [90.6, 7], [30.0, 20]],
        ["AMB3R", 63.3, 15.6, [92.8, 8], [72.7, 16], [70.3, 10], [51.4, 20], [29.3, 24]],
    ];
    const cell = ([v, r]) => r <= 3 ? `<td class="g${r}">${v.toFixed(1)}</td>` : `<td>${v.toFixed(1)}<span class="rk">${r}</span></td>`;
    $("boardBody").innerHTML = BOARD.map((row, i) => `<tr${i >= 3 ? ` data-s="${i < 7 ? 1 : 2}"` : ""}>
        <td>${i + 1}</td><td class="l">${row[0]}</td><td${i < 3 ? ` class="g${i + 1}"` : ""}><b>${row[1].toFixed(1)}</b></td>
        <td>${row[2].toFixed(1)}</td>${row.slice(3).map(cell).join("")}</tr>`).join("");
    maxStep[slides.findIndex(s => s.contains($("boardBody")))] = 2;

    // ---------------------------------------------------------------- video depth clips
    const clipSlide = document.querySelector(".clip-video")?.closest(".slide");
    if (clipSlide) {
        const video = clipSlide.querySelector(".clip-video"), tabs = clipSlide.querySelector(".clip-tabs");
        const clips = [["StPancrasCorridor_full_cam1", "Corridor"], ["NationalScotlandMuseum6_clip02_cam0", "Museum"],
            ["ChrispMarket_clip00_cam2", "Market"]];
        const show = k => {
            video.src = `assets/media/${clips[k][0]}.mp4`;
            [...tabs.children].forEach((b, i) => b.setAttribute("aria-selected", String(i === k)));
            if (clipSlide.classList.contains("active")) video.play().catch(() => {});
        };
        clips.forEach(([, name], k) => {
            const b = document.createElement("button"); b.textContent = name; b.addEventListener("click", () => show(k)); tabs.appendChild(b);
        });
        show(0);
        clipSlide.addEventListener("slideenter", () => video.play().catch(() => {}));
        clipSlide.addEventListener("slideleave", () => video.pause());
    }

    window.deck = { go, next, prev, get current() { return current; }, slides };
    const start = parseInt(location.hash.slice(1), 10);
    go(Number.isFinite(start) && start > 0 ? start - 1 : 0, { instant: true, atEnd: Number.isFinite(start) && start > 1 });
})();
