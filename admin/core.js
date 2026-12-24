// Shared by build.mjs (Node) and the admin panel (browser), so both produce the same pages.
export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const TAG = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
const VOID = new Set("img br input meta link hr source base".split(" "));
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
export const attrOf = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? null;
export const setAttr = (tag, name, val) => {
  const t = tag.replace(new RegExp(`\\s${name}(="[^"]*")?(?=[\\s>])`), "");
  return val === null ? t : t.replace(/>$/, () => ` ${name}${val === "" && name === "hidden" ? "" : `="${val}"`}>`);
};

/* ---------- phone ---------- */
export const digits = (p) => { let d = String(p).replace(/\D/g, ""); if (d.startsWith("00")) d = d.slice(2); if (d.startsWith("0")) d = "92" + d.slice(1); return d; };
export const showPhone = (p) => { const d = digits(p); return /^92\d{10}$/.test(d) ? `+92 ${d.slice(2, 5)} ${d.slice(5)}` : "+" + d; };
const wa = (biz, m) => `https://wa.me/${digits(biz.phone)}?text=${encodeURIComponent(m)}`;

/* ---------- shop: everything drawn from the product list ---------- */
const ARR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M4 12h16m-6-6 6 6-6 6"/></svg>';
const price = (p) => p.price || "Price on request";
const order = (p, biz) => wa(biz, `Hello Torvik Group, I'd like to order: ${p.name}.`);
const at = (p) => (p.pos ? ` style="object-position:${esc(p.pos)}"` : "");
const SHOP = {
  wheel: (P) => `<ul>${P.map((p, i) => `<li class="${i ? "" : "on"}"><button type="button" data-p="${p.id}" data-open="${p.id}">${esc(p.name)}</button></li>`).join("")}</ul>
<div class="pic">${P.map((p, i) => `<img class="${i ? "" : "on"}" data-p="${p.id}" src="img/${p.img}" alt="" width="1200" height="800"${at(p)}>`).join("")}<div class="cap"><p id="sh-t">${esc(P[0].text)}</p><button class="btn" type="button" id="sh-b" data-open="${P[0].id}">See what is included</button></div></div>`,
  goods: (P, biz) => { const n = P.length, wide = n % 3 === 2 ? 2 : n % 3 === 1 ? 4 : 0; return P.map((p, i) => `<article class="good${i >= n - wide ? " h" : ""}" id="${p.id}" data-p="${p.id}" data-r="${i % 3 + 1}"><img src="img/${p.img}" alt="${esc(p.alt)}" width="1200" height="800" loading="lazy"><div class="b"><h3>${esc(p.name)}</h3><p>${esc(p.text)}</p><p class="pr">${esc(price(p))}</p><div class="btns"><a class="btn" href="${order(p, biz)}" target="_blank" rel="noopener">Order</a><button class="btn line" type="button" data-open="${p.id}">Details</button></div></div></article>`).join(""); },
  data: (P, biz) => `<div id="goods" hidden data-items="${esc(JSON.stringify(P.map((p) => ({ ...p, price: price(p), order: order(p, biz) }))))}"></div>`,
  packs: (P) => P.slice(0, 3).map((p) => `<li><a href="shop.html#${p.id}" data-p="${p.id}"><h3>${esc(p.name)}</h3><p>${esc(p.text)}</p><span class="lnk">See what is included ${ARR}</span></a></li>`).join(""),
};
export const shop = (name, P, biz) => `<!--shop:${name}-->${SHOP[name](P, biz)}<!--/shop-->`;

/* ---------- give every text, photo and section a stable key (build time only) ---------- */
export function annotate(html, file) {
  const nodes = [], stack = [], put = []; let last = 0, inShop = false, off = 0, scope = "", m;
  const text = (a, b) => { if (!inShop && !off && scope && stack.length && html.slice(a, b).trim()) stack[stack.length - 1].text = true; };
  TAG.lastIndex = 0;
  while ((m = TAG.exec(html))) {
    text(last, m.index); last = TAG.lastIndex;
    if (m[0].startsWith("<!--")) { if (m[0].startsWith("<!--shop:")) inShop = true; else if (m[0] === "<!--/shop-->") inShop = false; continue; }
    const tag = m[2].toLowerCase();
    if (m[1]) { const n = stack.pop(); if (!n || n.tag !== tag) throw new Error(`${file}: <${n?.tag}> closed by </${tag}>`); n.close = m.index; if (n.off) off--; if (n.scope !== undefined) scope = n.scope; continue; }
    const n = { tag, raw: m[0], s: m.index, e: last, up: stack[stack.length - 1] };
    if (tag === "header" || tag === "footer") { n.scope = scope; scope = "*"; } else if (tag === "main") { n.scope = scope; scope = file; }
    n.sc = scope; n.live = !inShop && !off && !!scope;
    if (/\sdata-words[\s>]/.test(m[0])) n.text = true;
    if (/^(img|section)$/.test(tag) || n.live) nodes.push(n);
    if (VOID.has(tag) || m[0].endsWith("/>")) continue;
    if (/^(svg|script|style)$/.test(tag)) { n.off = true; off++; if (tag !== "svg") { const end = html.indexOf(`</${tag}>`, last); TAG.lastIndex = last = end; } }
    stack.push(n);
  }
  const seen = {}, key = (s) => { const c = (seen[s] = (seen[s] || 0) + 1); return hash(`${s}|${c}`); };
  for (const n of nodes) {
    if (!n.live) continue;
    if (n.tag === "img") { const src = attrOf(n.raw, "src"); if (src?.startsWith("img/")) put.push([n, key(`${n.sc}|img|${src}`)]); continue; }
    if (n.tag === "section") { const inner = html.slice(n.e, n.close); if (!inner.includes("<h1")) put.push([n, key(`${n.sc}|sec|${attrOf(n.raw, "class")}`)]); continue; }
    if (!n.text) continue;
    let u = n.up, inside = false; while (u) { if (u.text) inside = true; u = u.up; }
    if (!inside) put.push([n, key(`${n.sc}|txt|${html.slice(n.e, n.close)}`)]);
  }
  put.sort((a, b) => b[0].e - a[0].e);
  for (const [n, k] of put) html = html.slice(0, n.e - 1) + ` data-k="${k}"` + html.slice(n.e - 1);
  return html;
}

/* ---------- find one keyed element in the page source ---------- */
export function find(html, k) {
  const i = html.indexOf(` data-k="${k}"`); if (i < 0) return null;
  const s = html.lastIndexOf("<", i), e = html.indexOf(">", i) + 1, tag = html.slice(s + 1).match(/^[\w-]+/)[0].toLowerCase();
  let close = e;
  if (!VOID.has(tag)) { const r = new RegExp(`<(/?)${tag}(?=[\\s>])[^>]*>`, "gi"); r.lastIndex = e; let d = 1, m; while (d && (m = r.exec(html))) { d += m[1] ? -1 : 1; close = m.index; } }
  return { s, e, close, tag, open: html.slice(s, e), inner: html.slice(e, close) };
}
export const words = (t) => t.trim().split(/\s+/).map((w) => `<span>${esc(w)}</span>`).join(" ");
export const pic = (open, v) => { let t = setAttr(open, "src", v.src); t = setAttr(t, "width", v.w); t = setAttr(t, "height", v.h); return setAttr(t, "style", v.style || null); };

/* ---------- size and position: z size %, t/b space above/below in px, a align l|c|r ---------- */
export const adjCss = (v) => ({ flags: [v.z && "z", v.t !== undefined && "t", v.b !== undefined && "b", v.a].filter(Boolean).join(" "), vars: { ...(v.z && { z: v.z / 100, m: (100 + v.z) / 200 }), ...(v.t !== undefined && { t: v.t + "px" }), ...(v.b !== undefined && { b: v.b + "px" }) } });
const adjOff = (t) => setAttr(setAttr(t, "data-adj", null), "style", (attrOf(t, "style") || "").replace(/--adj-\w+:[^;]*;?/g, "") || null);
const adjOn = (t, v) => { const { flags, vars } = adjCss(v), css = Object.entries(vars).map(([k, x]) => `--adj-${k}:${x};`).join(""), was = attrOf(t, "style") || ""; if (!flags) return t; t = setAttr(t, "data-adj", flags); return css ? setAttr(t, "style", css + was) : t; };

/* ---------- put the saved changes into a page; `from` is the contact info the page has now ---------- */
export function apply(html, C, from) {
  html = html.replace(/<!--shop:(\w+)-->[\s\S]*?<!--\/shop-->/g, (_, n) => shop(n, C.products, C.biz));
  const each = (set, fn) => { for (const [k, v] of Object.entries(set || {})) { const x = find(html, k); if (x) html = html.slice(0, x.s) + fn(x, v) + html.slice(x.close); } };
  html = html.replace(/<[a-z][^<>]*\sdata-adj="[^<>]*>/g, adjOff);
  each(C.texts, (x, v) => x.open + v.n);
  each(C.imgs, (x, v) => pic(x.open, v.n));
  each(C.links, (x, v) => setAttr(x.open, "href", esc(v.n)) + x.inner);
  each(C.hide, (x, v) => setAttr(x.open, "hidden", v ? "" : null) + x.inner);
  each(C.adj, (x, v) => adjOn(x.open, v) + x.inner);
  const a = from, b = C.biz, sw = (o, n) => { if (o !== n) html = html.split(o).join(n); };
  sw(showPhone(a.phone), showPhone(b.phone)); sw(digits(a.phone), digits(b.phone));
  sw(esc(a.address), esc(b.address)); sw(encodeURIComponent(a.address), encodeURIComponent(b.address));
  return html.replace(/<a\b[^>]*\sdata-s="(\w+)"[^>]*>/g, (t, n) => { const u = b.social[n] || ""; return setAttr(setAttr(t, "href", esc(u)), "hidden", u ? null : ""); });
}
export const blank = (biz, products) => ({ v: 1, biz, products, texts: {}, imgs: {}, links: {}, hide: {}, adj: {} });
/* Designed and built by Torvik Group, Karachi. https://torvikgroupofficial.github.io | (c) 2026 Torvik Group. All rights reserved. */
