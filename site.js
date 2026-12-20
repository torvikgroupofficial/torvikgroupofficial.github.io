/* Torvik Group — GitHub site
   The project list is read live from the GitHub API.
   To point the site at another account or organisation, change GITHUB_USER. */
(function () {
  "use strict";

  var GITHUB_USER = "torvikgroupofficial";
  // Repos that should never be listed on the site (for example this website itself).
  var HIDE_REPOS = [GITHUB_USER.toLowerCase() + ".github.io", "torvik-github-site", "torvik-group.github.io", ".github"];
  var CACHE_KEY = "torvik-repos-v1";
  var CACHE_MS = 60 * 60 * 1000; // 1 hour: keeps visitors well under GitHub's 60 requests/hour limit

  var LANG_COLORS = {
    JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572A5", PHP: "#4F5D95",
    HTML: "#e34c26", CSS: "#563d7c", Java: "#b07219", "C#": "#178600", "C++": "#f34b7d",
    Dart: "#00B4AB", Kotlin: "#A97BFF", Swift: "#F05138", Go: "#00ADD8", Shell: "#89e051",
    Vue: "#41b883", Ruby: "#701516"
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---------- Basic page behaviour ----------
  var yr = $("#yr");
  if (yr) yr.textContent = String(new Date().getFullYear());

  $$("[data-gh-user]").forEach(function (el) { el.textContent = GITHUB_USER; });
  $$("[data-gh-link]").forEach(function (el) {
    el.href = el.href.replace(/github\.com\/[^/?#]+/, "github.com/" + GITHUB_USER);
  });

  var burger = $(".nav__burger");
  var menu = $("#menu");
  if (burger && menu) {
    burger.addEventListener("click", function () {
      var open = burger.getAttribute("aria-expanded") === "true";
      burger.setAttribute("aria-expanded", String(!open));
      burger.setAttribute("aria-label", open ? "Open menu" : "Close menu");
      menu.classList.toggle("open", !open);
    });
    $$("a", menu).forEach(function (a) {
      a.addEventListener("click", function () {
        burger.setAttribute("aria-expanded", "false");
        burger.setAttribute("aria-label", "Open menu");
        menu.classList.remove("open");
      });
    });
  }

  // Reveal on scroll (skipped when the visitor prefers reduced motion)
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var revealTargets = $$(".head, .steps li, .services article, .about, .cta__in");
  if (!reduce && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    revealTargets.forEach(function (el) { el.classList.add("reveal"); io.observe(el); });
  }

  // ---------- Projects ----------
  var grid = $("#repos");
  var tools = $(".tools");
  var chipsBox = $("#langs");
  var q = $("#q");
  var emptyBox = $("#empty");
  var errorBox = $("#error");
  var statsBox = $(".stats");

  var allRepos = [];
  var activeLang = "All";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function niceName(name) {
    return name.replace(/[-_]+/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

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
    try { return new URL(url).protocol.indexOf("http") === 0 ? url : ""; } catch (e) { return ""; }
  }

  function card(r) {
    var topics = (r.topics || []).filter(function (t) { return t !== "featured"; }).slice(0, 4);
    var featured = (r.topics || []).indexOf("featured") !== -1;
    var demo = safeUrl(r.homepage);
    var color = LANG_COLORS[r.language] || "#cea65c";
    return '' +
      '<article class="card">' +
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
      var langOk = activeLang === "All" || r.language === activeLang;
      if (!langOk) return false;
      if (!term) return true;
      var hay = [r.name, r.description, (r.topics || []).join(" ")].join(" ").toLowerCase();
      return hay.indexOf(term) !== -1;
    });
    grid.innerHTML = list.length
      ? list.map(card).join("")
      : '<p class="noresult">No project matches that search.</p>';
  }

  function buildChips() {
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
    var stars = 0, langs = {}, latest = 0;
    allRepos.forEach(function (r) {
      stars += r.stargazers_count ?? 0;
      if (r.language) langs[r.language] = true;
      var t = new Date(r.pushed_at || r.updated_at).getTime();
      if (t > latest) latest = t;
    });
    var set = function (k, v) { var el = $('[data-stat="' + k + '"]'); if (el) el.textContent = v; };
    set("repos", allRepos.length);
    set("stars", stars);
    set("langs", Object.keys(langs).length);
    set("updated", latest ? timeAgo(new Date(latest).toISOString()) : "–");
    statsBox.hidden = false;
  }

  function show(repos) {
    allRepos = repos
      .filter(function (r) { return !r.private && !r.archived && HIDE_REPOS.indexOf(r.name.toLowerCase()) === -1; })
      .sort(function (a, b) {
        var fa = (a.topics || []).indexOf("featured") !== -1 ? 1 : 0;
        var fb = (b.topics || []).indexOf("featured") !== -1 ? 1 : 0;
        if (fa !== fb) return fb - fa;
        if ((b.stargazers_count ?? 0) !== (a.stargazers_count ?? 0)) return (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0);
        return new Date(b.pushed_at) - new Date(a.pushed_at);
      });

    if (!allRepos.length) {
      grid.hidden = true;
      emptyBox.hidden = false;
      return;
    }
    tools.hidden = false;
    buildChips();
    fillStats();
    render();
  }

  function fail() {
    grid.hidden = true;
    errorBox.hidden = false;
  }

  function readCache(allowStale) {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (c && c.user === GITHUB_USER && Array.isArray(c.repos) && (allowStale || Date.now() - c.t < CACHE_MS)) return c.repos;
    } catch (e) { /* storage blocked or corrupt: ignore */ }
    return null;
  }

  function load() {
    var cached = readCache(false);
    if (cached) { show(cached); return; }

    fetch("https://api.github.com/users/" + encodeURIComponent(GITHUB_USER) + "/repos?per_page=100&sort=pushed", {
      headers: { Accept: "application/vnd.github+json" }
    })
      .then(function (res) {
        if (!res.ok) throw new Error("GitHub API " + res.status);
        return res.json();
      })
      .then(function (repos) {
        if (!Array.isArray(repos)) throw new Error("Unexpected response");
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), user: GITHUB_USER, repos: repos })); } catch (e) { /* ignore */ }
        show(repos);
      })
      .catch(function () {
        var stale = readCache(true);
        if (stale) show(stale); else fail();
      });
  }

  if (q) q.addEventListener("input", render);
  if (grid) load();
})();
