/* =========================================================
   Torvik Group — site script
   Effects adapted for plain HTML from React Bits:
   Aurora + Particles (canvas), SplitText, rotating word,
   SpotlightCard, Magnet, Tilt, CountUp, typed terminal.
   The project list is read live from the GitHub API.
   ========================================================= */
(function () {
  "use strict";

  var GITHUB_USER = "torvikgroupofficial";
  var HIDE_REPOS = [GITHUB_USER.toLowerCase() + ".github.io", "torvik-github-site", "torvik-group.github.io", ".github"];
  var CACHE_KEY = "torvik-repos-v2";
  var CACHE_MS = 60 * 60 * 1000; // 1 hour, keeps visitors under GitHub's 60 requests/hour limit
  var WHATSAPP = "923232921715";

  var LANG_COLORS = {
    JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572A5", PHP: "#4F5D95",
    HTML: "#e34c26", CSS: "#563d7c", Java: "#b07219", "C#": "#178600", "C++": "#f34b7d",
    Dart: "#00B4AB", Kotlin: "#A97BFF", Swift: "#F05138", Go: "#00ADD8", Shell: "#89e051",
    Vue: "#41b883", Ruby: "#701516"
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // ---------- Basics ----------
  var yr = $("#yr");
  if (yr) yr.textContent = String(new Date().getFullYear());

  // Header: solid background after scrolling + scroll progress bar
  var nav = $(".nav");
  var bar = $(".progress");
  var ticking = false;
  function onScroll() {
    var y = window.scrollY || 0;
    if (nav) nav.classList.toggle("scrolled", y > 20);
    if (bar) {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (h > 0 ? Math.min(1, y / h) : 0) + ")";
    }
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  // Mobile menu
  var burger = $(".nav__burger");
  var menu = $("#menu");
  function setMenu(open) {
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.classList.toggle("open", open);
    if (open) nav.classList.add("scrolled"); else onScroll();
  }
  if (burger && menu) {
    burger.addEventListener("click", function () { setMenu(burger.getAttribute("aria-expanded") !== "true"); });
    $$("a", menu).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
  }

  // ---------- Reveal on scroll ----------
  var io = null;
  if (!reduce && "IntersectionObserver" in window) {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });
  }
  function observe(el) {
    if (io) io.observe(el); else el.classList.add("in");
  }
  $$("[data-reveal]").forEach(function (el) {
    el.classList.add("reveal");
    if (el.dataset.reveal) el.style.setProperty("--d", el.dataset.reveal);
    observe(el);
  });
  $$(".process, .photo").forEach(observe);

  // ---------- SplitText (word by word) ----------
  $$("[data-split]").forEach(function (el) {
    var i = 0;
    function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            var w = document.createElement("span"); w.className = "w";
            var inner = document.createElement("span"); inner.textContent = part; inner.style.setProperty("--i", i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          child.parentNode.replaceChild(frag, child);
        } else if (child.nodeType === 1 && !child.classList.contains("rotator")) {
          walk(child);
        } else if (child.nodeType === 1) {
          // keep the rotator as one animated word
          var w2 = document.createElement("span"); w2.className = "w";
          var inner2 = document.createElement("span"); inner2.style.setProperty("--i", i++);
          child.parentNode.replaceChild(w2, child); inner2.appendChild(child); w2.appendChild(inner2);
        }
      });
    }
    if (!el.hasAttribute("aria-label")) el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    walk(el);
    el.classList.add("split");
    $$(".w", el).forEach(function (w) { w.setAttribute("aria-hidden", "true"); });
    if (reduce) el.classList.add("in");
    else requestAnimationFrame(function () { setTimeout(function () { observe(el); }, 120); });
  });

  // ---------- Rotating word ----------
  $$(".rotator").forEach(function (r) {
    var items = $$("span", r);
    if (items.length < 2 || reduce) return;
    var idx = 0;
    setInterval(function () {
      var cur = items[idx];
      cur.classList.remove("on"); cur.classList.add("out");
      setTimeout(function () { cur.classList.remove("out"); }, 600);
      idx = (idx + 1) % items.length;
      items[idx].classList.add("on");
    }, 2600);
  });

  // ---------- Typed terminal ----------
  $$("[data-type]").forEach(function (el) {
    var text = el.getAttribute("data-type");
    if (reduce || !("IntersectionObserver" in window)) { el.textContent = text; return; }
    el.textContent = "";
    el.classList.add("typed");
    var obs = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return;
      obs.disconnect();
      var n = 0;
      (function step() {
        el.textContent = text.slice(0, ++n);
        if (n < text.length) setTimeout(step, 28 + Math.random() * 40);
      })();
    });
    obs.observe(el);
  });

  // ---------- SpotlightCard + Tilt + Magnet (desktop only) ----------
  function bindSpot(el) {
    if (el.__spot) return; el.__spot = true;
    el.addEventListener("pointermove", function (e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", (e.clientX - r.left) + "px");
      el.style.setProperty("--my", (e.clientY - r.top) + "px");
      if (el.hasAttribute("data-tilt") && finePointer && !reduce) {
        var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = "perspective(900px) rotateX(" + (-py * 6).toFixed(2) + "deg) rotateY(" + (px * 6).toFixed(2) + "deg) translateY(-6px)";
      }
    });
    el.addEventListener("pointerleave", function () { if (el.hasAttribute("data-tilt")) el.style.transform = ""; });
  }
  $$(".spot").forEach(bindSpot);

  if (finePointer && !reduce) {
    $$(".magnet").forEach(function (el) {
      var strength = 0.28;
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        el.style.transform = "translate(" + (x * strength).toFixed(1) + "px," + (y * strength).toFixed(1) + "px)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });

    var glow = document.createElement("div");
    glow.className = "cursor-glow"; glow.setAttribute("aria-hidden", "true");
    document.body.appendChild(glow);
    var gx = 0, gy = 0, tx = 0, ty = 0, moving = false;
    window.addEventListener("pointermove", function (e) {
      tx = e.clientX; ty = e.clientY;
      document.body.classList.add("has-cursor");
      if (!moving) { moving = true; requestAnimationFrame(follow); }
    }, { passive: true });
    document.addEventListener("pointerleave", function () { document.body.classList.remove("has-cursor"); });
    function follow() {
      gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12;
      glow.style.transform = "translate(" + gx.toFixed(1) + "px," + gy.toFixed(1) + "px)";
      if (Math.abs(tx - gx) > 0.5 || Math.abs(ty - gy) > 0.5) requestAnimationFrame(follow); else moving = false;
    }
  }

  // ---------- Aurora + gold particles (canvas) ----------
  $$("canvas.aurora").forEach(function (cv) {
    var ctx = cv.getContext("2d");
    if (!ctx) return;
    var small = window.innerWidth < 700;
    var dpr = Math.min(window.devicePixelRatio || 1, small ? 1 : 1.5);
    var W = 0, H = 0, t = Math.random() * 100, raf = 0, visible = true;
    var blobs = [
      { c: "206,166,92", r: 0.55, sx: 0.00021, sy: 0.00017, ox: 0.78, oy: 0.25, a: 0.30 },
      { c: "40,80,170", r: 0.65, sx: 0.00013, sy: 0.00019, ox: 0.20, oy: 0.30, a: 0.45 },
      { c: "120,60,170", r: 0.45, sx: 0.00017, sy: 0.00011, ox: 0.55, oy: 0.70, a: 0.22 },
      { c: "240,213,149", r: 0.30, sx: 0.00025, sy: 0.00022, ox: 0.88, oy: 0.65, a: 0.16 }
    ];
    var parts = [];
    var count = small ? 34 : 80;
    function size() {
      var r = cv.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      parts = [];
      for (var i = 0; i < count; i++) {
        parts.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.6 + 0.3, v: Math.random() * 0.25 + 0.05, p: Math.random() * Math.PI * 2 });
      }
    }
    function frame(dt) {
      t += dt;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#070f24";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      var m = Math.max(W, H);
      blobs.forEach(function (b) {
        var x = W * (b.ox + Math.sin(t * b.sx * 6) * 0.12);
        var y = H * (b.oy + Math.cos(t * b.sy * 6) * 0.14);
        var rad = m * b.r;
        var g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, "rgba(" + b.c + "," + b.a + ")");
        g.addColorStop(1, "rgba(" + b.c + ",0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      });
      ctx.globalCompositeOperation = "source-over";
      parts.forEach(function (p) {
        p.y -= p.v; p.x += Math.sin(t * 0.0006 + p.p) * 0.15;
        if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; }
        var tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.0012 + p.p));
        ctx.fillStyle = "rgba(240,213,149," + (0.55 * tw).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });
    }
    var last = 0;
    function loop(now) {
      var dt = last ? Math.min(50, now - last) : 16; last = now;
      frame(dt);
      raf = visible ? requestAnimationFrame(loop) : 0;
    }
    size();
    window.addEventListener("resize", function () { size(); if (reduce) frame(0); });
    if (reduce) { frame(0); return; }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) {
        visible = en[0].isIntersecting;
        if (visible && !raf) { last = 0; raf = requestAnimationFrame(loop); }
      }).observe(cv);
    }
    document.addEventListener("visibilitychange", function () {
      visible = !document.hidden;
      if (visible && !raf) { last = 0; raf = requestAnimationFrame(loop); }
    });
    raf = requestAnimationFrame(loop);
  });

  // ---------- CountUp ----------
  function countUp(el, to) {
    if (reduce || !to) { el.textContent = String(to); return; }
    var start = null, dur = 1400;
    (function step(now) {
      if (!start) start = now;
      var k = Math.min(1, (now - start) / dur);
      el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step);
    })(performance.now());
  }

  // ---------- Contact form -> WhatsApp ----------
  var form = $("#contact-form");
  if (form) {
    var params = new URLSearchParams(location.search);
    var pre = params.get("service");
    if (pre && form.service) {
      Array.prototype.forEach.call(form.service.options, function (o) { if (o.value === pre) form.service.value = pre; });
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var lines = ["Hello Torvik Group, I'd like to discuss a project.", "", "Name: " + form.name.value.trim()];
      if (form.business.value.trim()) lines.push("Business: " + form.business.value.trim());
      lines.push("Service: " + form.service.value, "", form.message.value.trim());
      window.open("https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(lines.join("\n")), "_blank", "noopener");
    });
  }

  // ---------- GitHub projects ----------
  var grid = $("#repos");
  if (!grid) return;
  var limit = parseInt(grid.getAttribute("data-limit") || "0", 10);
  var tools = $(".tools");
  var chipsBox = $("#langs");
  var q = $("#q");
  var emptyBox = $("#empty");
  var errorBox = $("#error");
  var allRepos = [];
  var activeLang = "All";

  function niceName(name) { return name.replace(/[-_]+/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }

  function timeAgo(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var days = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (days < 1) return "today";
    if (days === 1) return "yesterday";
    if (days < 30) return days + " days ago";
    var months = Math.floor(days / 30);
    if (months < 12) return months === 1 ? "1 month ago" : months + " months ago";
    var years = Math.floor(days / 365);
    return years === 1 ? "1 year ago" : years + " years ago";
  }

  function safeUrl(u) {
    if (!u) return "";
    var url = /^https?:\/\//i.test(u) ? u : "https://" + u;
    try { return /^https?:$/.test(new URL(url).protocol) ? url : ""; } catch (e) { return ""; }
  }

  function card(r, i) {
    var topics = (r.topics || []).filter(function (t) { return t !== "featured"; }).slice(0, 4);
    var featured = (r.topics || []).indexOf("featured") !== -1;
    var demo = safeUrl(r.homepage);
    var color = LANG_COLORS[r.language] || "#cea65c";
    return '' +
      '<article class="card spot" data-tilt style="--d:' + (i % 3) + '">' +
        '<div class="card__top">' +
          '<h3><a href="' + esc(r.html_url) + '" target="_blank" rel="noopener">' + esc(niceName(r.name)) + '</a></h3>' +
          (featured ? '<span class="card__badge">Featured</span>' : (r.fork ? '<span class="card__badge">Fork</span>' : '')) +
        '</div>' +
        '<p>' + esc(r.description || "Open the project on GitHub to read what it does.") + '</p>' +
        (topics.length ? '<div class="card__topics">' + topics.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join("") + '</div>' : '') +
        '<div class="card__meta">' +
          (r.language ? '<span><i class="dot" style="background:' + color + '"></i>' + esc(r.language) + '</span>' : '') +
          '<span title="Stars"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>' + (r.stargazers_count ?? 0) + '</span>' +
          '<span>Updated ' + esc(timeAgo(r.pushed_at || r.updated_at)) + '</span>' +
          (demo ? '<a class="card__demo" href="' + esc(demo) + '" target="_blank" rel="noopener">Live demo →</a>' : '') +
        '</div>' +
      '</article>';
  }

  function render() {
    var term = (q && q.value || "").trim().toLowerCase();
    var list = allRepos.filter(function (r) {
      if (activeLang !== "All" && r.language !== activeLang) return false;
      if (!term) return true;
      return [r.name, r.description, (r.topics || []).join(" ")].join(" ").toLowerCase().indexOf(term) !== -1;
    });
    if (limit) list = list.slice(0, limit);
    grid.innerHTML = list.length ? list.map(card).join("") : '<p class="noresult">No project matches that search.</p>';
    $$(".spot", grid).forEach(bindSpot);
  }

  function buildChips() {
    if (!chipsBox) return;
    var langs = {};
    allRepos.forEach(function (r) { if (r.language) langs[r.language] = (langs[r.language] ?? 0) + 1; });
    var names = Object.keys(langs).sort(function (a, b) { return langs[b] - langs[a]; });
    if (names.length < 2) { chipsBox.innerHTML = ""; return; }
    chipsBox.innerHTML = ["All"].concat(names).map(function (n) {
      return '<button type="button" class="chip" aria-pressed="' + (n === activeLang) + '" data-lang="' + esc(n) + '">' + esc(n) + '</button>';
    }).join("");
    $$(".chip", chipsBox).forEach(function (b) {
      b.addEventListener("click", function () {
        activeLang = b.getAttribute("data-lang");
        $$(".chip", chipsBox).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        render();
      });
    });
  }

  function fillStats() {
    var box = $(".stats");
    if (!box) return;
    var stars = 0, langs = {}, latest = 0;
    allRepos.forEach(function (r) {
      stars += r.stargazers_count ?? 0;
      if (r.language) langs[r.language] = true;
      var t = new Date(r.pushed_at || r.updated_at).getTime();
      if (t > latest) latest = t;
    });
    box.hidden = false;
    var set = function (k, v) { var el = $('[data-stat="' + k + '"]', box); if (el) countUp(el, v); };
    set("repos", allRepos.length);
    set("stars", stars);
    set("langs", Object.keys(langs).length);
    var up = $('[data-stat="updated"]', box);
    if (up) up.textContent = latest ? timeAgo(new Date(latest).toISOString()) : "–";
  }

  function show(repos) {
    allRepos = repos
      .filter(function (r) { return !r.private && !r.archived && HIDE_REPOS.indexOf(String(r.name).toLowerCase()) === -1; })
      .sort(function (a, b) {
        var fa = (a.topics || []).indexOf("featured") !== -1 ? 1 : 0;
        var fb = (b.topics || []).indexOf("featured") !== -1 ? 1 : 0;
        if (fa !== fb) return fb - fa;
        var sa = a.stargazers_count ?? 0, sb = b.stargazers_count ?? 0;
        if (sa !== sb) return sb - sa;
        return new Date(b.pushed_at) - new Date(a.pushed_at);
      });
    if (!allRepos.length) { grid.hidden = true; if (emptyBox) emptyBox.hidden = false; return; }
    if (tools) tools.hidden = false;
    buildChips();
    fillStats();
    render();
  }

  function fail() { grid.hidden = true; if (errorBox) errorBox.hidden = false; }

  function readCache(allowStale) {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (c && c.user === GITHUB_USER && Array.isArray(c.repos) && (allowStale || Date.now() - c.t < CACHE_MS)) return c.repos;
    } catch (e) { /* storage blocked or corrupt */ }
    return null;
  }

  if (q) q.addEventListener("input", render);
  var cached = readCache(false);
  if (cached) { show(cached); return; }
  fetch("https://api.github.com/users/" + encodeURIComponent(GITHUB_USER) + "/repos?per_page=100&sort=pushed", {
    headers: { Accept: "application/vnd.github+json" }
  })
    .then(function (res) { if (!res.ok) throw new Error("GitHub API " + res.status); return res.json(); })
    .then(function (repos) {
      if (!Array.isArray(repos)) throw new Error("Unexpected response");
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), user: GITHUB_USER, repos: repos })); } catch (e) { /* ignore */ }
      show(repos);
    })
    .catch(function () { var stale = readCache(true); if (stale) show(stale); else fail(); });
})();
