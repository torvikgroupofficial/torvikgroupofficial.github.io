// Torvik admin panel. Reads the site from GitHub, keeps changes as a draft on this device, publishes them as one commit.
import { esc, attrOf, digits, showPhone, find, words, apply, adjCss } from "./core.js";
const REPO = "torvikgroupofficial/torvikgroupofficial.github.io", API = "https://api.github.com/repos/" + REPO, ROOT = window.TORVIK_SITE || new URL("..", location.href).href;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const copy = (o) => JSON.parse(JSON.stringify(o)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const NAMES = { "index.html": "Home", "about.html": "About", "services.html": "Services", "web-development.html": "Web Development", "app-development.html": "App Development", "software-development.html": "Software Development", "shop.html": "Shop", "contact.html": "Contact", "privacy.html": "Privacy", "404.html": "404 (page not found)" };
const BAR = ".frame .bar span";
let token = "", src = {}, live = null, C = null, photos = {}, urls = {}, file = "index.html", tab = "page", baseSha = "", busy = false;

/* ---------- small helpers ---------- */
let mt; const say = (t, bad = false, stay = false) => { const m = $("#msg"); m.textContent = t; m.className = bad ? "bad" : ""; m.hidden = false; clearTimeout(mt); if (!stay) mt = setTimeout(() => (m.hidden = true), bad ? 9000 : 4000); };
const db = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open("torvik-admin", 1); o.onupgradeneeded = () => o.result.createObjectStore("s"); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction("s", mode), r = fn(t.objectStore("s")); t.oncomplete = () => { ok(r.result); o.result.close(); }; t.onerror = () => no(t.error); }; });
const keep = () => db("readwrite", (s) => (changes() ? s.put({ C, photos, baseSha }, "draft") : s.delete("draft"))).catch(() => say("This browser cannot save drafts. Publish before you close this page.", true));
async function gh(path, { method = "GET", body, raw } = {}) {
  let r; try { r = await fetch(API + path, { method, cache: "no-store", headers: { Authorization: "Bearer " + token, Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json" }, body: body && JSON.stringify(body) }); } catch { throw new Error("No internet connection. Please try again."); }
  if (r.ok) return raw ? r.text() : r.json();
  if (r.status === 401) { const e = new Error("This key is wrong or has expired. Please create a new one."); e.auth = true; throw e; }
  if (r.status === 403 || r.status === 404) throw new Error(r.headers.get("x-ratelimit-remaining") === "0" ? "GitHub is limiting requests for now. Please try again in a while." : "This key does not have permission. Choose the right repository and set Contents to Read and write.");
  const e = new Error("GitHub returned an error (" + r.status + "). Please try again."); e.status = r.status; throw e;
}

/* ---------- load the site ---------- */
async function load() {
  const head = (await gh("/git/ref/heads/main")).object.sha, tree = (await gh("/git/trees/" + head)).tree;
  const cj = tree.find((t) => t.path === "content.json"); if (!cj) throw new Error("The website is not ready for the admin panel yet (content.json is missing).");
  const got = await Promise.all(tree.filter((t) => t.path === "content.json" || NAMES[t.path]).map(async (t) => [t.path, await gh("/git/blobs/" + t.sha, { raw: true })]));
  const all = Object.fromEntries(got), content = { adj: {}, ...JSON.parse(all["content.json"]) }; delete all["content.json"];
  return { head, sha: cj.sha, content, pages: all };
}
async function enter() {
  const s = await load(); src = s.pages; live = s.content; baseSha = s.sha; C = copy(live); photos = {};
  const d = await db("readonly", (x) => x.get("draft")).catch(() => null);
  if (d?.baseSha === baseSha) { C = { adj: {}, ...d.C }; photos = d.photos; for (const [n, b] of Object.entries(photos)) urls[n] = URL.createObjectURL(b); say("Your unpublished changes are back."); }
  else if (d) { await db("readwrite", (x) => x.put(d, "draft-old")); say("The website was changed from somewhere else, so your old draft was not opened.", true); }
  $("#pg").replaceChildren(...Object.keys(NAMES).filter((f) => src[f]).map((f) => new Option(NAMES[f], f))); $("#pg").value = file;
  $("#login").hidden = true; $("#app").hidden = false; show("page"); count();
}

/* ---------- draft ---------- */
const MAPS = ["texts", "imgs", "links", "hide", "adj"];
const changes = () => MAPS.reduce((n, g) => n + [...new Set([...Object.keys(C[g]), ...Object.keys(live[g])])].filter((k) => !same(C[g][k], live[g][k])).length, 0) + (same(C.products, live.products) ? 0 : 1) + (same(C.biz, live.biz) ? 0 : 1);
const count = () => { const n = changes(); $("#pub").disabled = !n || busy; $("#pub").textContent = n ? `Publish (${n})` : "Publish"; };
const touched = () => { count(); keep(); };
const page = (f = file) => apply(src[f], C, live.biz);
const put = (g, k, n, o) => { const was = C[g][k]?.o ?? o; if (same(n, was) && !live[g][k]) delete C[g][k]; else C[g][k] = { n, o: was }; };
const imgUrl = (s) => urls[s.replace("img/", "")] || ROOT + s;

/* ---------- preview ---------- */
const fr = $("#fr");
function draw(keepY = true) {
  if (tab !== "page") return; // the site scripts need a visible page
  const y = keepY ? fr.contentWindow?.scrollY || 0 : 0;
  let h = page().replace("<head>", `<head><base href="${ROOT}">`).replace(/<base href="\/">/, "");
  h = h.replace(/img\/(up-[a-z0-9]+\.\w+)/g, (m, n) => urls[n] || m);
  h = h.replace("</head>", '<style>[data-k]:not(section),[data-p]{cursor:pointer}@media(hover:hover){[data-k]:not(section):hover,article[data-p]:hover{outline:2px dashed #f2a33a;outline-offset:3px}}[data-now]{outline:2px dashed #f2a33a!important;outline-offset:6px}</style></head>');
  fr.onload = () => { const d = fr.contentDocument; for (const e of ["click", "submit"]) d.addEventListener(e, tap, true); if (y) fr.contentWindow.scrollTo({ top: y, behavior: "instant" }); if (aj) adjReady(); };
  fr.srcdoc = h;
}
function tap(e) {
  if (!e.isTrusted && e.type !== "click") return; const t = e.target;
  if (e.type === "click" && t.closest?.(".burger,.nav>button")) return;
  e.preventDefault(); e.stopImmediatePropagation(); if (e.type !== "click") return; adjEnd();
  const d = fr.contentDocument, x = e.clientX, y = e.clientY, under = d.elementsFromPoint(x, y);
  const hit = (s, near = true) => under.map((n) => n.closest(s)).find((n) => n && !n.matches(BAR)) || (near ? $$(s, d) : []).filter((n) => { const r = n.getBoundingClientRect(); return !n.matches(BAR) && n.checkVisibility?.({ opacityProperty: true }) !== false && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }).sort((a, b) => a.offsetWidth * a.offsetHeight - b.offsetWidth * b.offsetHeight)[0];
  const p = under.map((n) => n.closest("[data-p]")).find(Boolean) || (t.closest?.(".pic") && $(".whl .on [data-p]", d)); if (p) return product(C.products.findIndex((q) => q.id === p.dataset.p));
  const text = hit("[data-k]:not(img):not(section)"), img = hit("img[data-k]", !text), sec = t.closest?.("section[data-k]");
  if (t.closest?.("[data-s]")) return show("info");
  if (!text && !img && !sec) return say("Nothing to edit here. Try the List tab.");
  sheet({ text: text?.dataset.k, img: img?.dataset.k, sec: sec?.dataset.k });
}

/* ---------- edit sheet ---------- */
const dg = $("#dg"), df = $("#df");
const openSheet = (html, save) => { df.innerHTML = html; df.onsubmit = async (e) => { e.preventDefault(); const bad = $(".err", df); if (bad) bad.hidden = true; try { if ((await save()) === false) return; dg.close(); } catch (x) { if (bad) { bad.textContent = x.message; bad.hidden = false; bad.scrollIntoView({ block: "nearest" }); } } }; const c = $("[data-x]", df); if (c) c.onclick = () => dg.close(); if (!dg.open) dg.showModal(); dg.scrollTop = 0; };
dg.addEventListener("click", (e) => { if (e.target === dg && !$("[data-dirty]", df)) dg.close(); }); df.addEventListener("input", () => (df.firstElementChild.dataset.dirty = 1));
const END = '<p class="err" role="alert" hidden></p><div class="btns"><button class="b">Save</button><button class="b o" type="button" data-x>Cancel</button></div>';
const holder = (inner) => { const t = document.createElement("template"); t.innerHTML = inner; return t; };
const parts = (t) => { const w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT), a = []; while (w.nextNode()) if (w.currentNode.data.trim() && !w.currentNode.parentElement?.closest("svg")) a.push(w.currentNode); return a; };
const plain = (inner) => holder(inner).content.textContent.replace(/\s+/g, " ").trim();
const imgNow = (x) => ({ src: attrOf(x.open, "src"), w: attrOf(x.open, "width"), h: attrOf(x.open, "height"), style: attrOf(x.open, "style") || "" });
function sheet({ text, img, sec }) {
  let toAdj = false;
  const h = page(), T = text && find(h, text), I = img && find(h, img), S = sec && find(h, sec); let html = "<h2>Edit</h2>", t, ns = [], isWords, href, shot = null;
  if (T) {
    isWords = T.open.includes(" data-words"); t = holder(T.inner); ns = isWords ? [] : parts(t);
    const vals = isWords ? [plain(T.inner)] : ns.map((n) => n.data.trim());
    html += vals.map((v, i) => `<label for="t${i}">${vals.length > 1 ? "Text " + (i + 1) : "Text"}</label><textarea class="f" id="t${i}" rows="${Math.min(8, Math.ceil(v.length / 38) + 1)}">${esc(v)}</textarea>`).join("");
    if (find(src[file], text) && Object.keys(src).filter((f) => src[f].includes(`data-k="${text}"`)).length > 1) html += '<p class="hint" style="margin-top:8px">This changes on every page.</p>';
    if (T.tag === "a") { const u = holder(T.open).content.firstChild.getAttribute("href") || ""; if (/^https?:/.test(u) && !/wa\.me|google\.com\/maps/.test(u)) { href = u; html += `<label for="hr">Link</label><input class="f" id="hr" inputmode="url" value="${esc(u)}">`; } }
  }
  if (I) html += photoField(attrOf(I.open, "src"));
  if (S) html += '<label class="ck" style="margin:22px 0 0"><input type="checkbox" id="hd">Hide this whole section from the website</label>';
  if (T) html += '<div class="btns" style="margin-top:14px"><button class="b o" type="button" id="aj-go">Size and position</button></div>';
  openSheet(html + END, async () => {
    const go = toAdj; toAdj = false;
    if (T) {
      let inner; if (isWords) { const v = $("#t0").value.trim(); if (!v) throw new Error("The text cannot be empty."); inner = plain(T.inner) === v ? T.inner : words(v); }
      else { let diff = false; ns.forEach((n, i) => { const v = $("#t" + i).value.replace(/\s+/g, " ").trim(), old = n.data.trim(); if (v === old) return; if (!v && ns.length === 1) throw new Error("The text cannot be empty."); diff = true; n.data = n.data.match(/^\s*/)[0] + v + n.data.match(/\s*$/)[0]; }); inner = diff ? t.innerHTML : T.inner; }
      if (href !== undefined) { const u = $("#hr").value.trim(); if (!/^https?:\/\/[^\s"<>]+\.[^\s"<>]+$/.test(u)) throw new Error("The link must start with https://"); if (u !== href) put("links", text, u, href); }
      if (inner !== T.inner) put("texts", text, inner, T.inner);
    }
    if (I) { shot = await takePhoto(); if (shot) put("imgs", img, { src: "img/" + shot.name, w: shot.w, h: shot.h, style: "" }, imgNow(I)); }
    if (S && $("#hd").checked) { C.hide[sec] = true; say("Section hidden. You can show it again from the List tab."); }
    refresh(); if (go) adjust(text);
  });
  if (T) $("#aj-go").onclick = () => { toAdj = true; df.requestSubmit(); };
}
const refresh = () => { draw(); if (tab === "list") list(); if (tab === "shop") shopTab(); touched(); };

/* ---------- size and position: sliders under the page, shown live ---------- */
let aj = null; const box = $("#aj"), adjEl = () => $(`[data-k="${aj.k}"]`, fr.contentDocument);
function adjust(k) { show("page"); aj = { k, was: C.adj[k] && copy(C.adj[k]) }; }
function adjReady() {
  const el = adjEl(); if (!el) return adjEnd();
  const v = C.adj[aj.k] || {}, cs = fr.contentWindow.getComputedStyle(el), px = (s) => Math.max(-40, Math.min(160, Math.round(parseFloat(s) || 0)));
  aj.base = { z: 100, t: px(cs.marginTop), b: px(cs.marginBottom) };
  const row = (id, name, min, max, step, unit) => `<div><label for="aj-${id}">${name}<output id="ao-${id}">${v[id] ?? aj.base[id]}${unit}</output></label><input type="range" id="aj-${id}" data-u="${unit}" min="${min}" max="${max}" step="${step}" value="${v[id] ?? aj.base[id]}"></div>`;
  $("#aj-in").innerHTML = row("z", "Size", 60, 150, 5, "%") + (cs.display === "inline" ? "" : row("t", "Space above", -40, 160, 2, "px") + row("b", "Space below", -40, 160, 2, "px")) + (cs.display.startsWith("inline") ? "" : `<div><span class="al" id="al-n">Align</span><div class="seg" role="group" aria-labelledby="al-n">${[["l", "Left"], ["c", "Center"], ["r", "Right"]].map(([a, n]) => `<button type="button" data-a="${a}" aria-pressed="${v.a === a}">${n}</button>`).join("")}</div></div>`);
  box.hidden = false; $("#tip").hidden = true; el.dataset.now = ""; el.scrollIntoView({ block: "center", behavior: "instant" });
}
function adjSet(ch) {
  const v = { ...C.adj[aj.k], ...ch }; if (v.z === 100) delete v.z; for (const k in v) if (v[k] === undefined) delete v[k];
  if (Object.keys(v).length) C.adj[aj.k] = v; else delete C.adj[aj.k];
  const el = adjEl(), { flags, vars } = adjCss(v); if (el) { if (flags) el.dataset.adj = flags; else delete el.dataset.adj; for (const k of ["z", "m", "t", "b"]) vars[k] === undefined ? el.style.removeProperty("--adj-" + k) : el.style.setProperty("--adj-" + k, vars[k]); }
  count();
}
function adjEnd() { if (!aj) return; const el = fr.contentDocument && adjEl(); if (el) delete el.dataset.now; aj = null; box.hidden = true; $("#tip").hidden = false; touched(); }
box.addEventListener("input", (e) => { const id = e.target.id.slice(3), n = +e.target.value; $("#ao-" + id).textContent = n + e.target.dataset.u; adjSet({ [id]: n }); });
box.addEventListener("change", () => keep());
box.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.a) { const on = b.getAttribute("aria-pressed") === "true"; $$("[data-a]", box).forEach((x) => x.setAttribute("aria-pressed", x === b && !on)); adjSet({ a: on ? undefined : b.dataset.a }); keep(); }
  else if (b.id === "aj-ph") { const on = fr.classList.toggle("ph"); b.setAttribute("aria-pressed", on); setTimeout(() => aj && adjEl()?.scrollIntoView({ block: "center", behavior: "instant" }), 250); }
  else if (b.id === "aj-re") { adjSet({ z: undefined, t: undefined, b: undefined, a: undefined }); keep(); adjReady(); }
  else if (b.id === "aj-no") { adjSet({ z: undefined, t: undefined, b: undefined, a: undefined, ...aj.was }); adjEnd(); }
  else if (b.id === "aj-ok") { adjEnd(); say("Saved. Press Publish to put it on the website."); }
});

/* ---------- photos ---------- */
const photoField = (s) => `<label>Photo</label><img class="pv" id="pv" src="${esc(imgUrl(s))}" alt=""><label class="file">Choose a new photo<input type="file" id="ph" accept="image/*"></label>`;
df.addEventListener("change", (e) => { if (e.target.id === "ph" && e.target.files[0]) $("#pv").src = URL.createObjectURL(e.target.files[0]); });
async function takePhoto() {
  const f = $("#ph")?.files[0]; if (!f) return null;
  let b; try { b = await createImageBitmap(f, { imageOrientation: "from-image" }); } catch { throw new Error("This photo could not be opened. Choose a JPG or PNG."); }
  const k = Math.min(1, 1600 / b.width, 3600 / b.height), w = Math.max(1, Math.round(b.width * k)), h = Math.max(1, Math.round(b.height * k)), c = document.createElement("canvas"); c.width = w; c.height = h;
  const make = (type, bg) => new Promise((ok) => { const x = c.getContext("2d"); x.clearRect(0, 0, w, h); if (bg) { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); } x.drawImage(b, 0, 0, w, h); c.toBlob(ok, type, 0.84); });
  let o = await make("image/webp"); if (o?.type !== "image/webp") o = await make("image/jpeg", true); if (!o) throw new Error("The photo could not be prepared. Choose a smaller one.");
  const name = `up-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${o.type === "image/webp" ? "webp" : "jpg"}`; photos[name] = o; urls[name] = URL.createObjectURL(o); return { name, w, h };
}

/* ---------- list: every text, photo and section of the page ---------- */
function list() {
  const h = page(), keys = [...h.matchAll(/ data-k="([^"]+)"/g)].map((m) => m[1]), box = $("#p-list .in"), S = [], T = [], P = [];
  const mark = (g, k) => (same(C[g][k], live[g][k]) ? "" : '<span class="ch">Edited</span>');
  const bar = h.match(/class="bar">[\s\S]*?data-k="([^"]+)"/)?.[1];
  for (const k of keys) {
    const x = find(h, k); if (k === bar) continue;
    if (x.tag === "section") { const on = !/\shidden[\s>]/.test(x.open), n = plain(x.inner.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1] || x.inner).slice(0, 60); S.push(`<div class="row"><span class="t">${esc(n)}</span>${mark("hide", k)}<button class="sw" role="switch" aria-checked="${on}" aria-label="${esc(n)}" data-sec="${k}"></button></div>`); }
    else if (x.tag === "img") P.push(`<button class="row" data-img="${k}"><img src="${esc(imgUrl(attrOf(x.open, "src")))}" alt="" loading="lazy"><span class="t">${attrOf(x.open, "alt") || "Photo"}</span>${mark("imgs", k)}</button>`);
    else { const v = plain(x.inner); if (v) T.push(`<button class="row" data-text="${k}"><span class="t">${esc(v)}</span>${mark("texts", k) || mark("links", k) || mark("adj", k)}</button>`); }
  }
  const q = $("#q")?.value || "";
  box.innerHTML = `<h1>${NAMES[file]}</h1><label for="q">Search</label><input class="f" id="q" type="search" value="${esc(q)}">${S.length ? `<h2 class="sec">Sections</h2><p class="hint">Turn a section off to hide it from the website.</p>${S.join("")}` : ""}${P.length ? `<h2 class="sec">Photos</h2>${P.join("")}` : ""}<h2 class="sec">Text</h2>${T.join("")}${file === "shop.html" ? '<p class="hint" style="margin-top:16px">Edit packages and prices in the Shop tab.</p>' : ""}`;
  const filter = () => { const v = $("#q").value.toLowerCase(); $$(".row", box).forEach((r) => (r.hidden = !r.textContent.toLowerCase().includes(v))); }; $("#q").oninput = filter; filter();
}
$("#p-list").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const { sec, img, text } = b.dataset; if (sec) { if (b.getAttribute("aria-checked") === "true") C.hide[sec] = true; else if (live.hide[sec]) C.hide[sec] = false; else delete C.hide[sec]; const y = $("#p-list").scrollTop; refresh(); $("#p-list").scrollTop = y; } else if (img || text) sheet({ img, text }); });

/* ---------- shop ---------- */
function shopTab() {
  const P = C.products; $("#p-shop .in").innerHTML = `<h1>Shop</h1><p class="hint" style="margin-top:8px">The first three packages also appear on the Web Development page.</p><div style="margin-top:18px">${P.map((p, i) => `<div class="row"><img src="${esc(imgUrl("img/" + p.img))}" alt=""><span class="t"><b>${esc(p.name)}</b><small>${esc(p.price || "Price on request")}</small></span><button class="ic" data-up="${i}" aria-label="Move ${esc(p.name)} up"${i ? "" : " disabled"}>↑</button><button class="b o" data-ed="${i}">Edit</button></div>`).join("")}</div><div class="btns"><button class="b" data-ed="-1">New package</button></div>`;
}
$("#p-shop").addEventListener("click", (e) => { const d = e.target.closest("button")?.dataset; if (!d) return; if (d.up) { const i = +d.up, P = C.products; [P[i - 1], P[i]] = [P[i], P[i - 1]]; refresh(); } else if (d.ed) product(+d.ed); });
function product(i) {
  const p = C.products[i] || { id: "", name: "", price: "", img: "studio-desk.webp", alt: "", text: "", items: [] }, isNew = !p.id; let sure = false;
  openSheet(`<h2>${isNew ? "New package" : "Edit package"}</h2><label for="p-n">Name</label><input class="f" id="p-n" maxlength="40" value="${esc(p.name)}"><label for="p-p">Price</label><input class="f" id="p-p" maxlength="40" value="${esc(p.price)}" placeholder="Rs 25,000"><p class="hint" style="margin-top:6px">Leave empty to show "Price on request".</p><label for="p-t">Short description</label><textarea class="f" id="p-t" rows="2">${esc(p.text)}</textarea><label for="p-i">What is included (one item per line)</label><textarea class="f" id="p-i" rows="6">${esc(p.items.join("\n"))}</textarea>${photoField("img/" + p.img)}${END}${isNew ? "" : '<div class="btns" style="margin-top:12px"><button class="b o r" type="button" id="p-x">Delete package</button></div>'}`, async () => {
    const name = $("#p-n").value.trim(), text = $("#p-t").value.trim(); if (!name) throw new Error("Enter a package name."); if (!text) throw new Error("Enter a short description.");
    const shot = await takePhoto(), n = { ...p, name, text, price: $("#p-p").value.trim(), items: $("#p-i").value.split("\n").map((s) => s.trim()).filter(Boolean) };
    if (shot) { n.img = shot.name; n.alt = name; delete n.pos; } if (isNew) { n.alt = name; n.id = "p-" + Date.now().toString(36); C.products.push(n); } else C.products[i] = n; refresh();
  });
  if (!isNew) $("#p-x").onclick = (e) => { if (C.products.length < 3) return say("Keep at least two packages.", true); if (!sure) { sure = true; e.target.textContent = "Sure? Press again to delete"; return; } C.products.splice(i, 1); dg.close(); refresh(); };
}

/* ---------- phone, address, social ---------- */
function info() {
  const b = C.biz; $("#p-info .in").innerHTML = `<h1>Contact details</h1><p class="hint" style="margin-top:8px">Changes here apply to the whole website.</p><form id="bf" novalidate><label for="b-p">Phone and WhatsApp number</label><input class="f" id="b-p" inputmode="tel" value="${esc(b.phone)}"><label for="b-a">Address</label><input class="f" id="b-a" value="${esc(b.address)}"><h2 class="sec">Social links</h2><p class="hint">Leave a link empty to remove its icon from the website.</p>${Object.keys(b.social).map((n) => `<label for="b-${n}">${n}</label><input class="f" id="b-${n}" inputmode="url" value="${esc(b.social[n])}">`).join("")}<p class="err" role="alert" hidden style="margin-top:14px"></p><div class="btns"><button class="b">Save</button></div></form><h2 class="sec">Phone app</h2><div id="app-box"></div><div class="sec"><button class="b o" id="out">Log out on this device</button></div>`;
  $("#bf").onsubmit = (e) => { e.preventDefault(); const er = $("#bf .err"), bad = (t) => { er.textContent = t; er.hidden = false; }; er.hidden = true;
    const d = digits($("#b-p").value), address = $("#b-a").value.trim(), social = {}; if (d.length < 10 || d.length > 15) return bad("Enter the full phone number, for example 0323 2921715."); if (address.length < 5) return bad("Enter the address.");
    for (const n of Object.keys(b.social)) { const u = $("#b-" + n).value.trim(); if (u && !/^https:\/\/[^\s"<>]+\.[^\s"<>]+$/.test(u)) return bad(n + " link must start with https://"); social[n] = u; }
    const phone = showPhone(d), old = C.biz; for (const v of Object.values(C.texts)) v.n = v.n.split(showPhone(old.phone)).join(phone).split(esc(old.address)).join(esc(address)); C.biz = { phone, address, social }; draw(); touched(); info(); say("Saved. Press Publish to put it on the website."); };
  appBox();
  $("#out").onclick = () => { localStorage.removeItem("torvik-key"); sessionStorage.removeItem("torvik-key"); location.reload(); };
}

/* ---------- install on the phone ---------- */
let ask = null; const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
function appBox() {
  for (const box of $$("#app-box,#app-box2")) {
    if (standalone || window.TORVIK_SITE) { box.hidden = box.previousElementSibling.hidden = true; continue; }
    box.innerHTML = ask ? '<p class="hint">Add this panel to your home screen and open it like any other app.</p><div class="btns" style="margin-top:14px"><button class="b" type="button">Install app</button></div>'
      : '<p class="hint"><b>Android:</b> open this page in Chrome, tap the menu (three dots), then "Add to Home screen" or "Install app".</p><p class="hint" style="margin-top:8px"><b>iPhone:</b> open this page in Safari, tap Share, then "Add to Home Screen".</p>';
    const b = $("button", box); if (b) b.onclick = async () => { const a = ask; ask = null; await a.prompt(); appBox(); };
  }
}
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ask = e; appBox(); }); addEventListener("appinstalled", () => { ask = null; appBox(); });

/* ---------- undo and history ---------- */
async function old() {
  const box = $("#p-old .in"), n = changes(); box.innerHTML = `<h1>History</h1><h2 class="sec">Not published yet</h2><p class="hint">${n ? n + (n > 1 ? " changes" : " change") + " saved only on this device." : "Everything is published."}</p>${n ? '<div class="btns"><button class="b o r" id="dis">Discard these changes</button></div>' : ""}<h2 class="sec">Earlier versions</h2><p class="hint">Pick a version, check it, then press Publish.</p><div id="hs"><p style="margin-top:14px">Loading...</p></div>`;
  let sure = false; if (n) $("#dis").onclick = (e) => { if (!sure) { sure = true; e.target.textContent = "Sure? Press again"; return; } C = copy(live); photos = {}; refresh(); old(); };
  try { const cs = await gh("/commits?path=content.json&per_page=20"); if (!$("#hs")) return; $("#hs").innerHTML = cs.map((c, i) => `<div class="row"><span class="t">${esc(new Date(c.commit.committer.date).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }))}<small>${i ? "" : "Live now"}</small></span>${i ? `<button class="b o" data-c="${c.sha}">Restore</button>` : ""}</div>`).join("");
    $("#hs").onclick = async (e) => { const s = e.target.dataset?.c; if (!s) return; e.target.disabled = true; try { restore(JSON.parse(await gh(`/contents/content.json?ref=${s}`, { raw: true }))); show("page"); say("Earlier version loaded. Check it, then press Publish."); } catch (x) { e.target.disabled = false; say(x.message, true); } };
  } catch (x) { if ($("#hs")) $("#hs").innerHTML = `<p class="err" style="margin-top:14px">${esc(x.message)}</p>`; }
}
function restore(o) { const n = { adj: {}, ...copy(o) }; for (const g of ["texts", "imgs", "links"]) for (const [k, v] of Object.entries(live[g])) if (!n[g][k]) n[g][k] = { n: v.o, o: v.o }; for (const k of Object.keys(live.hide)) if (!(k in n.hide)) n.hide[k] = false; C = n; refresh(); }

/* ---------- publish: one commit with every page ---------- */
const b64 = (b) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.onerror = no; r.readAsDataURL(b); });
async function publish() {
  adjEnd();
  busy = true; count(); say("Publishing...", false, true);
  try {
    const now = await load(); if (now.sha !== baseSha) throw new Error("The website was changed from another device. Reload this page and make your change again.");
    const snap = copy(C), text = JSON.stringify(snap, null, 1), files = {}; for (const [f, h] of Object.entries(now.pages)) { const n = apply(h, snap, now.content.biz); if (n !== h) files[f] = n; }
    const tree = [{ path: "content.json", content: text }, ...Object.entries(files).map(([path, content]) => ({ path, content }))].map((t) => ({ ...t, mode: "100644", type: "blob" }));
    for (const [n, b] of Object.entries(photos)) if (text.includes(n)) tree.push({ path: "img/" + n, mode: "100644", type: "blob", sha: (await gh("/git/blobs", { method: "POST", body: { content: await b64(b), encoding: "base64" } })).sha });
    const base = (await gh("/git/commits/" + now.head)).tree.sha, t = await gh("/git/trees", { method: "POST", body: { base_tree: base, tree } }), c = await gh("/git/commits", { method: "POST", body: { message: "Site updated from the admin panel", tree: t.sha, parents: [now.head] } });
    try { await gh("/git/refs/heads/main", { method: "PATCH", body: { sha: c.sha, force: false } }); } catch (x) { if (x.status === 422 || x.status === 409) throw new Error("Another change was made at the same moment. Press Publish again."); throw x; }
    src = { ...now.pages, ...files }; live = snap; baseSha = t.tree.find((x) => x.path === "content.json").sha; for (const n in photos) if (text.includes(n)) delete photos[n]; await keep(); if (tab === "list") list(); if (tab === "old") old(); say("Sent. It will show on the website in about a minute.", false, true); wait(text);
  } catch (x) { say(x.message, true); }
  busy = false; count();
}
async function wait(text) { for (let i = 0; i < 30; i++) { await new Promise((r) => setTimeout(r, 6000)); if (!same(JSON.parse(text), live)) return; try { if ((await (await fetch(ROOT + "content.json?" + Date.now(), { cache: "no-store" })).text()) === text) return say("Published! Your website is updated."); } catch {} } say("Your change is saved, but the website is taking longer than usual to update. Check again later."); }

/* ---------- tabs and login ---------- */
function show(t) { adjEnd(); tab = t; $$("nav button").forEach((b) => b.setAttribute("aria-selected", b.dataset.t === t)); $$(".pane").forEach((p) => (p.hidden = p.id !== "p-" + t)); $("#pg").hidden = !["page", "list"].includes(t); if (t === "page") draw(); if (t === "list") list(); if (t === "shop") shopTab(); if (t === "info") info(); if (t === "old") old(); }
$("nav").onclick = (e) => { const t = e.target.dataset.t; if (t) show(t); };
$("#pg").onchange = (e) => { adjEnd(); file = e.target.value; draw(false); if (tab === "list") { if ($("#q")) $("#q").value = ""; list(); $("#p-list").scrollTop = 0; } };
$("#pub").onclick = publish; addEventListener("beforeunload", (e) => { if (busy) e.preventDefault(); });
const login = (m) => { appBox(); $("#app").hidden = true; $("#login").hidden = false; $("#le").hidden = !m; $("#le").textContent = m || ""; };
$("#mk").href = "https://github.com/settings/personal-access-tokens/new?name=Torvik+admin&target_name=torvikgroupofficial&expires_in=365&contents=write";
$("#lf").onsubmit = async (e) => { e.preventDefault(); token = $("#tk").value.trim(); if (!token) return login("Paste your key first."); $("#lb").disabled = true; try { await enter(); ($("#rm").checked ? localStorage : sessionStorage).setItem("torvik-key", token); $("#tk").value = ""; } catch (x) { login(x.message); } $("#lb").disabled = false; };
token = sessionStorage.getItem("torvik-key") || localStorage.getItem("torvik-key") || "";
if (token) enter().catch((x) => { if (x.auth) { localStorage.removeItem("torvik-key"); sessionStorage.removeItem("torvik-key"); } login(x.message); }); else login();
/* Designed and built by Torvik Group, Karachi. https://torvikgroupofficial.github.io | (c) 2026 Torvik Group. All rights reserved. */
