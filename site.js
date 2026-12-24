(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a)), ease = (t) => t * t * (3 - 2 * t);
  const small = matchMedia("(max-width:640px)");

  /* ---------- scroll scenes: fn(progress 0..1), smoothed ---------- */
  const scenes = []; let run = 0;
  const pin = (el, fn, mode = "pin") => el && scenes.push({ el, fn, mode, cur: null });
  const target = (s) => {
    const r = s.el.getBoundingClientRect();
    if (s.mode === "pass") return clamp((innerHeight * 0.75 - r.top) / (r.height + innerHeight * 0.35));
    return s.mode === "pin" ? clamp(-r.top / Math.max(1, r.height - innerHeight)) : clamp((innerHeight - r.top) / (innerHeight * 0.85));
  };
  const tick = () => {
    let busy = false;
    for (const s of scenes) {
      const t = target(s);
      if (s.cur === null || calm) { if (s.cur !== t) { s.cur = t; s.fn(t); } continue; }
      if (s.cur === t) continue;
      s.cur += (t - s.cur) * 0.16;
      if (Math.abs(t - s.cur) < 0.0004) s.cur = t; else busy = true;
      s.fn(s.cur);
    }
    run = busy ? requestAnimationFrame(tick) : 0;
  };
  const kick = () => { if (!run) run = requestAnimationFrame(tick); };
  addEventListener("scroll", kick, { passive: true });
  addEventListener("resize", () => { scenes.forEach((s) => (s.cur = null)); kick(); });

  /* ---------- header ---------- */
  const hd = $(".hd"), nav = $("#nav"), bg = $(".burger"), mb = $(".nav>button"), mega = $("#mega");
  let lastY = scrollY;
  const setMega = (o) => { mega.classList.toggle("on", o); mb.setAttribute("aria-expanded", o); };
  const setNav = (o) => { nav.classList.toggle("on", o); bg.setAttribute("aria-expanded", o); document.body.style.overflow = o ? "hidden" : ""; if (!o) setMega(false); };
  addEventListener("scroll", () => { const y = scrollY; if (Math.abs(y - lastY) < 8) return; hd.classList.toggle("up", y > lastY && y > 200 && !mega.classList.contains("on")); lastY = y; }, { passive: true });
  hd.addEventListener("focusin", () => hd.classList.remove("up"));
  bg.onclick = () => setNav(!nav.classList.contains("on"));
  const wide = matchMedia("(min-width:1001px)"), mouse = matchMedia("(hover:hover)"); let mt, openedAt = 0;
  const show = () => { if (!mega.classList.contains("on")) openedAt = Date.now(); setMega(true); };
  mb.onclick = () => { if (mega.classList.contains("on")) { if (Date.now() - openedAt > 350) setMega(false); } else show(); };
  for (const e of [mb, mega]) {
    e.addEventListener("pointerenter", (ev) => { if (wide.matches && mouse.matches && ev.pointerType === "mouse") { clearTimeout(mt); show(); } });
    e.addEventListener("pointerleave", (ev) => { if (wide.matches && ev.pointerType === "mouse") mt = setTimeout(() => setMega(false), 220); });
  }
  addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if (mega.classList.contains("on")) { setMega(false); mb.focus(); } else if (nav.classList.contains("on")) { setNav(false); bg.focus(); } });
  document.addEventListener("click", (e) => { if (wide.matches && !e.target.closest(".mega,.nav>button")) setMega(false); });
  mega.addEventListener("focusout", (e) => { if (wide.matches && e.relatedTarget && !mega.contains(e.relatedTarget) && e.relatedTarget !== mb) setMega(false); });
  wide.addEventListener("change", () => setNav(false));

  /* ---------- reveal ---------- */
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
  $$("[data-r],[data-in]").forEach((e) => io.observe(e));

  /* ---------- long names on the About page shrink to fit ---------- */
  const fitN = () => $$(".swap h2").forEach((h) => { h.style.fontSize = ""; const fs = parseFloat(getComputedStyle(h).fontSize), room = Math.min(h.parentElement.clientWidth, innerWidth) - 60, n = Math.max(...h.textContent.trim().split(/\s+/).map((x) => x.length)); if (n * fs * 0.6 > room) h.style.fontSize = room / (n * 0.6) + "px"; });
  if ($(".swap h2")) { fitN(); addEventListener("resize", fitN); }

  /* ---------- magnetic buttons ---------- */
  if (!calm && mouse.matches) $$("[data-mag]").forEach((b) => {
    b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px,${(e.clientY - r.top - r.height / 2) * 0.3}px)`; });
    b.addEventListener("pointerleave", () => (b.style.transform = ""));
  });

  /* ---------- canvas loop that only runs on screen ---------- */
  const loop = (cv, draw) => {
    let on = false, id = 0;
    const f = (t) => { id = 0; if (!on || document.hidden) return; draw(t); id = requestAnimationFrame(f); };
    const go = () => { if (on && !id && !calm) id = requestAnimationFrame(f); };
    new IntersectionObserver(([e]) => { on = e.isIntersecting; go(); }).observe(cv);
    document.addEventListener("visibilitychange", go);
  };
  const fit = (cv, max = 1.5) => { const d = Math.min(devicePixelRatio || 1, max), w = cv.clientWidth, h = cv.clientHeight; cv.width = w * d; cv.height = h * d; const c = cv.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); return [c, w, h, d]; };

  /* ---------- home: light fibres ---------- */
  const fibre = $("#fibre");
  if (fibre) {
    let c, w, h, d, cy, base, S = [], mx = 0, sx = 0; const go = $(".hero .go"), goY = () => go.offsetTop + go.offsetHeight / 2;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const at = (s, t) => { const u = 1 - t; return [u * u * s.x0 + 2 * u * t * s.x1 + t * t * s.x2, u * u * s.y0 + 2 * u * t * s.y1 + t * t * s.y2]; };
    const init = () => {
      [c, w, h, d] = fit(fibre); cy = goY(); const cx = w / 2, n = w < 700 ? 90 : 170; S = [];
      for (let i = 0; i < n; i++) {
        const top = i % 5 < 3, L = i % 2 ? 1 : -1, k = Math.random(), j = rnd(-1, 1);
        S.push({ top, x0: cx + L * (w / 2 + 50), y0: top ? h * (0.02 + k * 0.42) - (w < 700 ? 0 : 30) : h * (1.12 - k * 0.24), x1: cx + L * w * rnd(0.16, 0.24), y1: cy + (top ? -1 : 1) * h * (0.015 + k * 0.05), x2: cx + j * 9, y2: cy + j * 3, a: rnd(0.08, 0.5), lw: rnd(0.4, 1.7), t: Math.random(), v: rnd(0.0012, 0.004), len: rnd(0.05, 0.16) });
      }
      base = document.createElement("canvas"); base.width = fibre.width; base.height = fibre.height;
      const b = base.getContext("2d"); b.setTransform(d, 0, 0, d, 0, 0); b.globalCompositeOperation = "lighter";
      for (const s of S) { const g = b.createLinearGradient(s.x0, s.y0, s.x2, s.y2), col = s.top ? "214,158,78" : "232,66,22"; g.addColorStop(0, `rgba(${col},${s.a * 0.75})`); g.addColorStop(0.75, `rgba(${col},${s.a})`); g.addColorStop(1, s.top ? "rgba(255,238,205,.85)" : "rgba(255,206,160,.75)"); b.strokeStyle = g; b.lineWidth = s.lw; b.beginPath(); b.moveTo(s.x0, s.y0); b.quadraticCurveTo(s.x1, s.y1, s.x2, s.y2); b.stroke(); }
      const gl = b.createRadialGradient(cx, cy, 0, cx, cy, Math.max(190, w * 0.17)); gl.addColorStop(0, "rgba(255,240,212,.85)"); gl.addColorStop(0.14, "rgba(255,212,146,.42)"); gl.addColorStop(0.5, "rgba(170,150,150,.1)"); gl.addColorStop(1, "rgba(0,0,0,0)"); b.fillStyle = gl; b.fillRect(0, 0, w, h);
      draw(0);
    };
    const draw = (t) => {
      c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, w, h); sx += (mx - sx) * 0.05;
      c.globalAlpha = 0.86 + Math.sin(t / 1500) * 0.14; c.drawImage(base, sx * 12, 0, w, h); c.globalAlpha = 1; c.globalCompositeOperation = "lighter"; c.lineCap = "round";
      if (calm) return;
      for (const s of S) {
        s.t += s.v * (0.5 + s.t * 1.2); if (s.t > 1 + s.len) s.t = -rnd(0, 0.5);
        const a = clamp(s.t - s.len), b = clamp(s.t); if (b <= a) continue;
        c.strokeStyle = s.top ? "rgba(255,226,170,.75)" : "rgba(255,140,84,.75)"; c.lineWidth = s.lw + 0.5; c.beginPath();
        for (let i = 0; i <= 6; i++) { const [x, y] = at(s, a + (b - a) * i / 6); i ? c.lineTo(x + sx * 12, y) : c.moveTo(x + sx * 12, y); } c.stroke();
      }
    };
    init(); loop(fibre, draw); let lw = innerWidth, lh = fibre.clientHeight;
    addEventListener("resize", () => { if (innerWidth !== lw || Math.abs(fibre.clientHeight - lh) > 90) { lw = innerWidth; lh = fibre.clientHeight; init(); } });
    new ResizeObserver(() => { if (fibre.clientHeight && fibre.clientWidth && Math.abs(goY() - cy) > 2) init(); }).observe($(".hero .in")); // keep the light behind the button
    addEventListener("pointermove", (e) => (mx = e.clientX / innerWidth * 2 - 1), { passive: true });
  }

  /* ---------- home: words, tablet, case stack ---------- */
  const words = $(".words"), sp = $$(".words p span");
  pin(words, (p) => { const n = calm ? sp.length : p * 1.15 * sp.length + 3; sp.forEach((s, i) => s.classList.toggle("on", i < n)); });
  const dev = $("[data-tilt]");
  pin(dev, (p) => { if (calm) return; const e = ease(p); dev.style.transform = `rotateX(${(1 - e) * 42}deg) scale(${0.86 + e * 0.14})`; }, "enter");
  const cs = $("[data-cases]");
  if (cs) {
    const f = $$(".deck figure", cs), info = $$(".cnow>div", cs), n = f.length; f.forEach((x, i) => (x.style.zIndex = n - i));
    pin(cs, (p) => {
      const q = p * (n - 1), b = Math.min(n - 2, Math.floor(q)), at = b + ease(seg(q - b, 0.25, 0.95)), m = innerWidth < 1001, gap = m ? 21 : 40;
      f.forEach((x, i) => { const k = i - at; x.style.transform = k >= 0 ? `translateY(${-k * gap}px) scale(${1 - k * 0.055})` : `translateY(${-k * innerHeight * 1.05}px) rotateX(${k * 26}deg)`; x.style.opacity = k > 4.5 ? clamp(5.5 - k) : 1; x.style.visibility = k < -0.99 ? "hidden" : ""; });
      const c = Math.round(at); info.forEach((x, i) => x.classList.toggle("on", i === c));
    });
  }

  /* ---------- home: service cards turn past as you scroll ---------- */
  const rg = $("[data-ring]");
  if (rg) {
    const cd = $$(".card", rg), run = $(".run", rg), n = cd.length;
    pin(rg, (p) => {
      const q = p * (n - 1), b = Math.min(n - 2, Math.floor(q)), at = b + ease(seg(q - b, 0.18, 0.82)), W = innerWidth, step = Math.min(W * 0.4, 520) + (W < 700 ? W * 0.32 : 0);
      cd.forEach((x, i) => { const k = i - at, a = Math.abs(k); x.style.transform = `translate3d(${k * step}px,0,${-Math.min(a, 2) * 190}px) rotateY(${clamp(k, -1.4, 1.4) * -52}deg)`; x.style.zIndex = 20 - Math.round(a * 4); x.style.filter = a > 0.02 ? `brightness(${1 - Math.min(a, 1) * 0.35})` : ""; x.style.visibility = a > 2.2 ? "hidden" : ""; x.style.pointerEvents = a < 0.5 ? "" : "none"; });
      run.style.transform = `translateX(${W * 0.12 - p * Math.max(0, run.offsetWidth - W * 0.76)}px)`;
    });
    cd.forEach((x, i) => x.addEventListener("focus", () => { if (x.matches(":focus-visible")) scrollTo({ top: rg.offsetTop + (rg.offsetHeight - innerHeight) * i / (n - 1), behavior: "instant" }); }));
  }
  const fl = $("[data-strip]");
  if (fl) { const f = $(".film", fl); scenes.push({ el: fl, mode: "pass", cur: null, fn: (p) => { f.style.transform = `translateX(${-(calm ? 0 : p) * Math.max(0, f.offsetWidth - innerWidth + 20)}px)`; } }); }

  /* ---------- about: photo opens up, people swap, words, cards ---------- */
  const ou = $("[data-openup]");
  if (ou) { const g = $(".big", ou), im = $("img", g); pin(ou, (p) => { const e = ease(seg(p, 0, 0.8)), x = (1 - e) * (small.matches ? 5 : 27), y = (1 - e) * 17; g.style.clipPath = `inset(${(1 - e) * 3}% ${x}% ${y * 2}% ${x}% round ${(1 - e) * 30}px)`; im.style.transform = `scale(${1.16 - e * 0.16})`; }); }
  const sw = $("[data-swap]");
  if (sw) {
    const im = $$(".pics img", sw), bi = $$(".bios>div", sw);
    pin(sw, (p) => {
      const e = ease(seg(p, 0.3, 0.7));
      im[1].style.clipPath = `inset(${(1 - e) * 100}% 0 0 0)`; im[0].style.transform = `translateY(${e * -12}%)`;
      const o0 = 1 - seg(p, 0.32, 0.46), o1 = seg(p, 0.54, 0.68);
      bi[0].style.opacity = o0; bi[0].style.transform = `translateY(${(1 - o0) * -70}px)`; bi[0].style.visibility = o0 ? "" : "hidden";
      bi[1].style.opacity = o1; bi[1].style.transform = `translateY(${(1 - o1) * 70}px)`; bi[1].style.visibility = o1 ? "" : "hidden";
    });
  }
  const dz = $("[data-does]");
  if (dz) { const ln = $$("p", dz); pin(dz, (p) => ln.forEach((l, i) => { const e = calm ? 1 : ease(seg(p, 0.04 + i * 0.24, 0.36 + i * 0.24)); l.children[1].style.width = `${e * (innerWidth < 1001 ? 1.2 : 1.5)}em`; l.style.opacity = 0.2 + e * 0.8; })); }
  const dl = $("[data-deal]");
  if (dl) { const li = $$("li", dl), n = li.length; pin(dl, (p) => { if (!wide.matches) { li.forEach((x) => (x.style.transform = "")); return; } const e = calm ? 1 : ease(seg(p, 0.1, 0.72)), gap = li[0].offsetWidth + 16; li.forEach((x, i) => { const k = i - (n - 1) / 2; x.style.zIndex = n - i; x.style.transform = `translate(${k * gap * e}px,${(1 - e) * i * 7}px) rotate(${(1 - e) * (i * 5 - 6)}deg)`; }); }); }

  /* ---------- services: photo panels open one by one, steps pile up ---------- */
  const fo = $("[data-fold]");
  if (fo) {
    const pn = $$(".pn", fo), n = pn.length;
    pin(fo, (p) => { const q = p * (n - 1), b = Math.min(n - 2, Math.floor(q)), at = b + ease(seg(q - b, 0.2, 0.8)); pn.forEach((x, i) => { const o = clamp(1 - Math.abs(i - at)); x.style.flexGrow = 1 + o * 6; x.style.setProperty("--o", o.toFixed(3)); $(".tx", x).style.opacity = seg(o, 0.7, 1); }); });
    pn.forEach((x, i) => x.addEventListener("focus", () => { if (x.matches(":focus-visible")) scrollTo({ top: fo.offsetTop + (fo.offsetHeight - innerHeight) * i / (n - 1), behavior: "instant" }); }));
  }
  $$("[data-lit]").forEach((l) => { const li = $$("li", l); scenes.push({ el: l, mode: "pass", cur: null, fn: () => li.forEach((x) => x.classList.toggle("on", calm || x.getBoundingClientRect().top < innerHeight * 0.72)) }); });
  const pi = $("[data-pile]");
  if (pi) { const li = $$("li", pi), n = li.length; pin(pi, (p) => li.forEach((x, i) => { x.style.transform = calm ? "" : `scale(${1 - clamp(p * (n - 1) - i) * 0.07})`; })); }

  /* ---------- web: the wall of client sites ---------- */
  const wl = $("[data-wall]");
  if (wl) { const g = $(".cols", wl), c = $$(".cols>div", wl); pin(wl, (p) => { const e = calm ? 0 : ease(p); g.style.transform = `rotateX(${38 - e * 30}deg) rotateZ(${-14 + e * 14}deg) scale(${1 + e * 0.08})`; c.forEach((x, i) => { x.style.transform = `translateY(${(i % 2 ? -16 : 6) + e * (i % 2 ? 15 : -22)}%)`; }); }); }

  /* ---------- web: client sites scroll inside the browser ---------- */
  const ro = $("[data-roll]");
  if (ro) {
    const v = $(".view", ro), ims = $$("img", v), li = $$(".sites li", ro), url = $(".bar span", ro), n = ims.length;
    pin(ro, (p) => { const at = p * n, k = Math.min(n - 1, Math.floor(at)); ims.forEach((m, i) => { m.classList.toggle("on", i === k); m.style.transform = `translateY(${-clamp((at - i) * 1.15) * Math.max(0, m.offsetHeight - v.clientHeight)}px)`; }); if (url.textContent !== ims[k].dataset.d || !p) { li.forEach((l, i) => l.classList.toggle("on", i === k)); url.textContent = ims[k].dataset.d; const u = li[k].parentElement; u.scrollTo({ left: li[k].offsetLeft - u.offsetLeft, behavior: calm ? "auto" : "smooth" }); } });
  }

  /* ---------- app: phones ---------- */
  const tr = $("[data-trio]");
  if (tr) {
    const f = $$(".fone", tr), hh = $(".hh", tr);
    pin(tr, (p) => {
      if (calm) p = 1;
      const H = innerHeight, W = innerWidth, e = ease(seg(p, 0, 0.55)), s = ease(seg(p, 0.45, 0.95)), side = Math.min(W * 0.27, 380), y = (1 - e) * (H * (W < 641 ? 0.38 : 0.55)) + e * 30;
      hh.style.opacity = 1 - seg(p, 0.22, 0.46); hh.style.transform = `translateY(${-seg(p, 0.1, 0.5) * 90}px)`;
      f[1].style.transform = `translateY(${y}px) rotateX(${(1 - e) * 26}deg)`;
      [f[0], f[2]].forEach((x, i) => { const d = i ? 1 : -1; x.style.transform = `translate(${d * side * s}px,${y + s * 26}px) scale(${0.92 - s * 0.06}) rotate(${d * s * 9}deg)`; x.style.opacity = seg(p, 0.36, 0.5); });
    });
  }
  const sk = $("[data-stick]");
  if (sk) { const li = $$("li", sk), sc = $$(".side .scr", sk); pin(sk, () => { const m = innerHeight * (innerWidth < 1001 ? 0.84 : 0.5); let k = 0; li.forEach((l, i) => { if (l.getBoundingClientRect().top < m) k = i; }); sk.dataset.tone = k; li.forEach((l, i) => l.classList.toggle("on", i === k)); sc.forEach((s, i) => s.classList.toggle("on", i === k)); }); }

  /* ---------- software: the laptop opens, loose notes come together ---------- */
  const ld = $("[data-lid]");
  if (ld) {
    const mac = $(".mac", ld), scn = $(".scn", ld), hh = $(".hh", ld);
    pin(ld, (p) => { if (calm) p = 1; const e = ease(seg(p, 0, 0.72)); scn.style.transform = `rotateX(${-(1 - e) * 58}deg)`; mac.style.transform = `scale(${0.72 + e * 0.28})`; hh.style.opacity = 1 - seg(p, 0.2, 0.42); hh.style.transform = `translateY(${-seg(p, 0.1, 0.45) * 80}px)`; });
  }
  const me = $("[data-mess]");
  if (me) {
    const b = $$(".bits p", me), one = $(".one", me), h = $$("h2 span", me), at = [[-0.36, -0.16, -8], [0.02, -0.17, 5], [0.34, -0.12, 9], [-0.2, 0.02, 6], [0.2, 0.05, -7], [-0.38, 0.17, 4], [0.03, 0.21, -4], [0.37, 0.2, -9]];
    pin(me, (p) => {
      if (calm) p = 1;
      const W = Math.min(innerWidth, 1500), H = innerHeight, m = innerWidth < 641;
      b.forEach((x, i) => { const t = ease(seg(p, 0.18 + i * 0.035, 0.5 + i * 0.035)), [a, c, r] = at[i], X = (m ? (i % 2 ? 0.225 : -0.225) : a) * W * (1 - t), Y = (m ? (Math.floor(i / 2) - 1.4) * 0.145 : c) * H * (1 - t); x.style.transform = `translate(-50%,-50%) translate(${X}px,${Y}px) rotate(${r * (1 - t) + t * 30}deg) scale(${1 - t * 0.85})`; x.style.opacity = 1 - seg(t, 0.82, 1); });
      const o = ease(seg(p, 0.55, 0.85)); one.style.transform = `scale(${o * 1.35})`; h[0].style.opacity = 1 - seg(p, 0.42, 0.54); h[1].style.opacity = seg(p, 0.58, 0.72);
    });
  }

  /* ---------- shop ---------- */
  const gd = $("#goods");
  if (gd) {
    const items = JSON.parse(gd.dataset.items), n = items.length, dlg = $("#dlg"), wh = $("[data-whl]"), ul = $("ul", wh), li = $$("li", ul), im = $$(".pic img", wh); let cur = 0; wh.style.setProperty("--n", n);
    const pick = (k) => { if (k === cur) return; im.forEach((x, i) => { x.classList.toggle("was", i === cur); x.classList.toggle("on", i === k); }); li.forEach((x, i) => x.classList.toggle("on", i === k)); cur = k; $("#sh-t").textContent = items[k].text; $("#sh-b").dataset.open = items[k].id; };
    pin(wh, (p) => { const q = p * (n - 1), b = Math.min(n - 2, Math.floor(q)), at = b + ease(seg(q - b, 0.2, 0.8)), h = li[0].offsetHeight, mid = innerWidth < 1001 ? innerHeight * 0.44 + 156 + (innerHeight * 0.56 - 156) * 0.42 : innerHeight * 0.55; ul.style.transform = `translateY(${mid - (at + 0.5) * h}px)`; pick(Math.round(at)); });
    const to = (i) => scrollTo({ top: wh.offsetTop + (wh.offsetHeight - innerHeight) * i / (n - 1), behavior: calm ? "instant" : "smooth" });
    const open = (id) => { const p = items.find((x) => x.id === id); if (!p) return; $("#dl-i").src = "img/" + p.img; $("#dl-i").alt = p.alt; $("#dl-i").style.objectPosition = p.pos || ""; $("#dl-n").textContent = p.name; $("#dl-t").textContent = p.text; $("#dl-p").textContent = p.price; $("#dl-o").href = p.order; $("#dl-l").replaceChildren(...p.items.map((t) => Object.assign(document.createElement("li"), { textContent: t }))); dlg.showModal(); };
    $$("[data-open]").forEach((b) => b.addEventListener("click", () => { const i = li.indexOf(b.parentElement); if (i > -1 && i !== cur) return to(i); open(b.dataset.open); }));
    li.forEach((x, i) => $("button", x).addEventListener("focus", (e) => { if (e.target.matches(":focus-visible")) to(i); }));
    $(".x", dlg).onclick = () => dlg.close(); dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  }

  /* ---------- contact ---------- */
  const cf = $("#cf");
  if (cf) {
    const nm = $("#nm"), er = $("#nm-e"), bad = (b) => { er.hidden = !b; nm.setAttribute("aria-invalid", b); };
    nm.addEventListener("input", () => nm.value.trim() && bad(false));
    cf.addEventListener("submit", (e) => { e.preventDefault(); const f = new FormData(cf), name = (f.get("name") || "").trim(), need = $$(".chips input:checked", cf).map((i) => i.nextElementSibling.textContent.trim()).join(", "), msg = (f.get("msg") || "").trim(); if (!name) { bad(true); nm.focus(); return; } window.open($('a[href^="https://wa.me/"]').href.split("?")[0] + "?text=" + encodeURIComponent([`Hello Torvik Group, my name is ${name}.`, need && `I need: ${need}.`, msg].filter(Boolean).join("\n")), "_blank", "noopener"); });
  }
  const gl = $("#globe");
  if (gl) import(new URL("vendor/cobe.js", document.baseURI)).then(({ default: make }) => {
    const rad = Math.PI / 180, home = Math.PI - (67.01 * rad - Math.PI / 2), size = gl.clientWidth, d = Math.min(devicePixelRatio || 1, 2);
    const from = home - 3.4, t0 = performance.now();
    make(gl, { devicePixelRatio: d, width: size * d, height: size * d, phi: from, theta: 0.36, dark: 1, diffuse: 1.3, mapSamples: 15000, mapBrightness: 7, baseColor: [0.62, 0.27, 0.12], markerColor: [1, 0.78, 0.4], glowColor: [0.36, 0.13, 0.05], markers: [{ location: [24.86, 67.01], size: 0.11 }], onRender: (s) => { const t = (performance.now() - t0) / 1000, k = calm ? 1 : clamp(t / 3.6); s.phi = home + (from - home) * Math.pow(1 - k, 3) + (calm || k < 1 ? 0 : Math.sin((t - 3.6) * 0.45) * 0.14); } });
  }).catch(() => { gl.closest(".globe").hidden = true; });

  /* ---------- footer: TORVIK in dots ---------- */
  const mk = $("#mark");
  if (mk) {
    let c, w, h, D = [], px = -999, py = -999, still = 0;
    const init = () => {
      [c, w, h] = fit(mk); const o = document.createElement("canvas"); o.width = w; o.height = h; const x = o.getContext("2d", { willReadFrequently: true });
      let fs = h * 1.2; x.font = `600 ${fs}px Schibsted Grotesk,sans-serif`; fs = Math.min(fs, fs * w * 0.95 / x.measureText("TORVIK").width); x.font = `600 ${fs}px Schibsted Grotesk,sans-serif`; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillText("TORVIK", w / 2, h / 2 + fs * 0.36);
      const a = x.getImageData(0, 0, w, h).data, g = w < 700 ? 4.5 : w < 1200 ? 7 : 9; D = []; let r = 0;
      for (let y = g / 2; y < h; y += g * 0.87, r++) for (let X = (r % 2) * g / 2 + g / 2; X < w; X += g) if (a[((y | 0) * (w | 0) + (X | 0)) * 4 + 3] > 120) D.push({ x: X, y, ox: X, oy: y, vx: 0, vy: 0, r: g * (0.22 + 0.2 * (1 - y / h)) });
      draw(true);
    };
    const draw = (force) => {
      if (force !== true && still > 90) return; let mv = 0; c.clearRect(0, 0, w, h); c.fillStyle = "#f2a33a"; c.beginPath();
      for (const p of D) { const dx = p.x - px, dy = p.y - py, q = dx * dx + dy * dy; if (q < 9000) { const f = (1 - q / 9000) * 2.6 / (Math.sqrt(q) + 0.1); p.vx += dx * f; p.vy += dy * f; } p.vx = (p.vx + (p.ox - p.x) * 0.05) * 0.84; p.vy = (p.vy + (p.oy - p.y) * 0.05) * 0.84; p.x += p.vx; p.y += p.vy; mv += Math.abs(p.vx) + Math.abs(p.vy); c.moveTo(p.x + p.r, p.y); c.arc(p.x, p.y, p.r, 0, 7); }
      c.fill(); still = mv < 1 ? still + 1 : 0;
    };
    const start = () => { init(); loop(mk, draw); let lw = innerWidth; addEventListener("resize", () => { if (innerWidth !== lw) { lw = innerWidth; still = 0; init(); } }); };
    new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); document.fonts.load("600 40px Schibsted Grotesk").then(start, start); } }, { rootMargin: "400px" }).observe(mk);
    mk.addEventListener("pointermove", (e) => { const r = mk.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; still = 0; }); mk.addEventListener("pointerleave", () => { px = py = -999; still = 0; });
  }
  tick(); addEventListener("load", () => { scenes.forEach((s) => (s.cur = null)); kick(); });
})();
/* Designed and built by Torvik Group, Karachi. https://torvikgroupofficial.github.io | (c) 2026 Torvik Group. All rights reserved. */
