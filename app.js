{
const AREAS = ["Anziani", "Anziani e disabili non autosufficienti", "Disabili adulti", "Salute mentale"];
const ALAB = ["Anziani", "Non autosufficienti", "Disabili adulti", "Salute mentale"];
const ACOL = ["var(--a0)", "var(--a1)", "var(--a2)", "var(--a3)"];
const PN = {NA: "Napoli", SA: "Salerno", CE: "Caserta", AV: "Avellino", BN: "Benevento"};
const W = 1000, H = 979, PAGE = 50, NS = "http://www.w3.org/2000/svg";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const fold = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const fmt = n => n.toLocaleString("it-IT");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const mobile = matchMedia("(max-width: 920px)");
const D = s => calm.matches ? 0 : s; // durate GSAP: zero se l'utente preferisce meno movimento
gsap.registerPlugin(Flip, DrawSVGPlugin);

let S = [], M = null, res = [], shown = PAGE, sel = -1, words = [];
// punti di aggancio per collab.js (note e appuntamenti condivisi)
const hooks = {};
const on = new Set(AREAS);
let view = {s: 1, x: 0, y: 0};

/* ---------- testo: evidenziare le parole cercate ---------- */
function hl(text) {
  text = String(text ?? "");
  if (!words.length) return esc(text);
  let f = "", map = [];
  for (let i = 0; i < text.length; i++) { const c = fold(text[i]); for (const ch of c) { f += ch; map.push(i); } }
  const hit = new Array(text.length).fill(false);
  for (const w of words) { let p = f.indexOf(w); while (p > -1) { for (let k = p; k < p + w.length; k++) hit[map[k]] = true; p = f.indexOf(w, p + 1); } }
  let out = "", open = false;
  for (let i = 0; i < text.length; i++) {
    if (hit[i] && !open) { out += "<mark>"; open = true; }
    if (!hit[i] && open) { out += "</mark>"; open = false; }
    out += esc(text[i]);
  }
  return out + (open ? "</mark>" : "");
}

/* ---------- filtri ---------- */
$("areas").innerHTML = AREAS.map((a, i) => `<button type="button" class="chip" aria-pressed="true" data-a="${i}"><i style="background:${ACOL[i]}"></i>${ALAB[i]}</button>`).join("");
function opts(id, vals, all, label = v => v) {
  const el = $(id), cur = el.value;
  el.innerHTML = `<option value="">${all}</option>` + vals.map(v => `<option value="${esc(v)}">${esc(label(v))}</option>`).join("");
  el.value = vals.includes(cur) ? cur : "";
}
const uniq = (k, arr = S) => [...new Set(arr.map(r => r[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "it"));
const val = id => $(id).value;

function apply(fit = true, intro = false) {
  words = fold($("q").value).trim().split(/\s+/).filter(Boolean);
  const p = val("f-p");
  opts("f-m", uniq("m", p ? S.filter(r => r.p === p) : S), "Tutti");
  const F = {t: val("f-t"), f: val("f-f"), c: val("f-c"), l: val("f-l"), p, m: val("f-m"), k: +val("f-k") || 0};
  res = [];
  const flip = []; // punti che compaiono o spariscono
  S.forEach((r, i) => {
    const ok = on.has(r.a) && (!F.t || r.t === F.t) && (!F.f || r.f === F.f) && (!F.c || r.c === F.c) && (!F.p || r.p === F.p)
      && (!F.l || (r.L === "s") === (F.l === "s")) && (!F.m || r.m === F.m) && (!F.k || r.k >= F.k) && words.every(w => r._s.includes(w)) && (!hooks.filter || hooks.filter(r));
    if (r._el.classList.contains("off") === ok) flip.push(i);
    if (ok) res.push(i);
  });
  const s = val("f-s");
  const byName = (a, b) => S[a].n.localeCompare(S[b].n, "it");
  if (words.length && !s) res.sort((a, b) => rank(S[a]) - rank(S[b]) || a - b);
  if (s === "n") res.sort(byName);
  if (s === "m") res.sort((a, b) => S[a].m.localeCompare(S[b].m, "it") || byName(a, b));
  if (s === "k") res.sort((a, b) => (S[b].k || 0) - (S[a].k || 0));
  shown = PAGE;
  const sa = res.filter(i => S[i].c === "Solo autorizzata").length, ms = intro ? 1400 : 400;
  count("k-n", res.length, ms); count("k-a", sa, ms); count("k-c", res.filter(i => S[i].c === "Accreditata").length, ms); count("k-p", res.reduce((t, i) => t + (S[i].k || 0), 0), ms);
  $("count").textContent = res.length === 1 ? "1 struttura" : fmt(res.length) + " strutture";
  hotPin(-1);
  draw(true, intro);
  if (detOpen && sel >= 0) { const st = det.scrollTop; det.innerHTML = detail(sel); hooks.detail?.(det.querySelector(".cx"), S[sel]); det.scrollTop = st; }
  reveal(flip, intro);
  if (fit) fitTo(res.length && res.length < S.length ? res : null);
}
// le strutture il cui nome inizia con la ricerca vengono prima
function rank(r) {
  const q = words.join(" ");
  if (r._n.startsWith(q)) return 0;
  if (words.every(w => r._n.includes(w))) return 1;
  if (words.every(w => fold(r.m).includes(w))) return 2;
  return 3;
}

/* i punti entrano ed escono a onda, dal centro dei risultati verso l'esterno */
let revealT = 0;
function reveal(ids, intro) {
  if (!ids.length) return;
  const pool = res.length ? res : ids;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const i of pool) { const r = S[i]; x0 = Math.min(x0, r.x); x1 = Math.max(x1, r.x); y0 = Math.min(y0, r.y); y1 = Math.max(y1, r.y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let far = 1;
  const dist = ids.map(i => { const d = Math.hypot(S[i].x - cx, S[i].y - cy); far = Math.max(far, d); return d; });
  const base = intro ? 350 : 0, spread = intro ? 1100 : 260;
  ids.forEach((i, n) => {
    const e = S[i]._el;
    e.style.transitionDelay = calm.matches ? "" : Math.round(base + dist[n] / far * spread + (intro ? Math.random() * 120 : 0)) + "ms";
    e.classList.toggle("off");
  });
  clearTimeout(revealT);
  revealT = setTimeout(() => S.forEach(r => r._el.style.transitionDelay = ""), base + spread + 600);
}

/* contatori che scorrono fino al nuovo valore */
const cur = {};
function count(id, to, ms = 400) {
  const el = $(id), from = cur[id] ?? to; cur[id] = to;
  if (calm.matches || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3; el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1 && cur[id] === to) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- elenco ---------- */
function card(i) {
  const r = S[i], ai = AREAS.indexOf(r.a);
  const tel = r.tel ? `<a href="tel:${esc(r.tel.replace(/[^\d+]/g, ""))}">${hl(r.tel)}</a>` : "";
  const em = r.em ? `<a href="mailto:${esc(r.em)}">${hl(r.em)}</a>` : "";
  return `<li data-i="${i}" data-flip-id="${i}"><div class="nm">${hl(r.n)}</div>
<div class="meta"><span><i style="background:${ACOL[ai]}"></i>${hl(r.t)} · ${ALAB[ai]}</span><span>${hl(r.m)} (${esc(r.p)})</span>${r.k ? `<span>${r.k} posti</span>` : ""}<span class="tag${r.c === "Solo autorizzata" ? " p" : ""}">${esc(r.c)}</span>${r.f === "Diurno" ? '<span class="tag">Diurno</span>' : ""}<span class="xs" data-sis="${esc(r.sis)}">${hooks.tag ? hooks.tag(r) : ""}</span></div>
${tel || em ? `<div class="ct">${[tel, em].filter(Boolean).join(" · ")}</div>` : ""}</li>`;
}
function entrance(els, delay = 0) {
  if (calm.matches || !els.length) return;
  gsap.fromTo(els, {opacity: 0, y: 8}, {opacity: 1, y: 0, duration: .4, ease: "power2.out", delay, stagger: Math.min(.025, .4 / els.length), clearProps: "opacity,transform"});
}
let flipTl = null;
function draw(fresh, intro) {
  const list = $("list");
  const from = fresh ? 0 : Math.max(0, shown - PAGE);
  const html = res.slice(from, shown).map(card).join("");
  if (fresh) {
    // le voci che restano scivolano al nuovo posto, le nuove entrano in dissolvenza
    const state = !calm.matches && !intro && list.querySelector("li[data-i]") ? Flip.getState("#list li[data-i]") : null;
    list.innerHTML = html || `<li class="empty">Nessuna struttura con questi criteri.</li>`;
    flipTl?.kill();
    if (state) flipTl = Flip.from(state, {targets: "#list li[data-i]", duration: .45, ease: "power3.inOut", simple: true,
      onEnter: els => gsap.fromTo(els, {opacity: 0, y: 8}, {opacity: 1, y: 0, duration: .35, ease: "power2.out", delay: .12, stagger: Math.min(.02, .3 / els.length), clearProps: "opacity,transform"})});
    else entrance([...list.children].slice(0, 14), intro ? .45 : 0);
  } else {
    const before = list.children.length;
    list.insertAdjacentHTML("beforeend", html);
    entrance([...list.children].slice(before));
  }
  list.querySelector(`li[data-i="${sel}"]`)?.classList.add("sel");
  $("more").hidden = res.length <= shown;
  $("more").textContent = `Mostra altre ${Math.min(PAGE, res.length - shown)} (ne restano ${fmt(res.length - shown)})`;
}

/* ---------- suggerimenti di ricerca ---------- */
let sug = [], act = -1;
function suggest() {
  const ws = fold($("q").value).trim().split(/\s+/).filter(Boolean);
  if (!ws.length) return closeSug();
  const q = ws.join(" ");
  const hits = S.map((r, i) => [r, i]).filter(([r]) => ws.every(w => r._n.includes(w)))
    .sort((a, b) => (b[0]._n.startsWith(q) - a[0]._n.startsWith(q)) || a[0].n.localeCompare(b[0].n, "it")).slice(0, 6);
  const tally = k => { const m = new Map(); S.forEach(r => { if (ws.every(w => fold(r[k]).includes(w))) m.set(r[k], (m.get(r[k]) || 0) + 1); }); return [...m].sort((a, b) => (fold(b[0]).startsWith(q) - fold(a[0]).startsWith(q)) || b[1] - a[1]).slice(0, 3); };
  const com = tally("m"), ges = tally("g");
  sug = [...hits.map(([r, i]) => ({kind: "s", i, label: r.n, side: r.m})), ...com.map(([m, n]) => ({kind: "m", v: m, label: m, side: `${n} strutture`})), ...ges.map(([g, n]) => ({kind: "g", v: g, label: g, side: n === 1 ? "1 struttura" : `${n} strutture`}))];
  if (!sug.length) return closeSug();
  let html = `<li class="hb" role="presentation" aria-hidden="true"></li>`, n = 0;
  const head = {s: "Strutture", m: "Comuni", g: "Gestori"};
  let last = "";
  for (const s of sug) {
    if (s.kind !== last) { html += `<li class="h" role="presentation">${head[s.kind]}</li>`; last = s.kind; }
    html += `<li role="option" id="sg${n}" data-n="${n}" aria-selected="${n === act}"><span>${hl(s.label)}</span><small>${esc(s.side)}</small></li>`; n++;
  }
  const opening = $("sug").hidden;
  $("sug").innerHTML = html; $("sug").hidden = false; $("q").setAttribute("aria-expanded", "true");
  hbar(act >= 0 ? $("sg" + act) : null, false);
  if (opening && !calm.matches) gsap.from("#sug li:not(.hb)", {opacity: 0, y: -4, duration: .22, ease: "power2.out", stagger: .018, clearProps: "opacity,transform"});
}
function closeSug() { $("sug").hidden = true; act = -1; $("q").setAttribute("aria-expanded", "false"); $("q").removeAttribute("aria-activedescendant"); }
function pick(n) {
  const s = sug[n]; if (!s) return;
  closeSug();
  if (s.kind === "s") { $("q").value = ""; apply(false); select(s.i, "list"); return; }
  $("q").value = s.kind === "m" ? "" : s.v;
  if (s.kind === "m") { const r = S.find(x => x.m === s.v); $("f-p").value = r.p; apply(false); $("f-m").value = s.v; }
  apply();
}
function mark(n) {
  act = (n + sug.length) % sug.length;
  document.querySelectorAll("#sug [role=option]").forEach(li => li.setAttribute("aria-selected", +li.dataset.n === act));
  $("q").setAttribute("aria-activedescendant", "sg" + act);
  $("sg" + act)?.scrollIntoView({block: "nearest"});
  hbar($("sg" + act), true);
}
/* la barra evidenziata scivola da un suggerimento all'altro */
function hbar(li, smooth) {
  const b = $("sug").querySelector(".hb"); if (!b) return;
  if (!li) return gsap.to(b, {opacity: 0, duration: D(.15), overwrite: true});
  const to = {y: li.offsetTop, height: li.offsetHeight, opacity: 1};
  if (!smooth || +gsap.getProperty(b, "opacity") < .05) gsap.set(b, to);
  else gsap.to(b, {...to, duration: D(.2), ease: "power3.out", overwrite: true});
}

/* ---------- mappa ---------- */
const svg = $("map"), vp = $("vp"), gpin = $("gpin"), gprv = $("gprv"), glab = $("glab");
// un solo aggiornamento per fotogramma: le dimensioni di punti, bordi ed etichette seguono variabili CSS
function paint() {
  vp.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.s})`);
  const sw = 1 / view.s;
  gpin.style.setProperty("--k", Math.max(.2, 1 / Math.sqrt(view.s)));
  gprv.style.setProperty("--sw", sw);
  glab.style.setProperty("--sw", sw);
  glab.style.setProperty("--lz", Math.min(1, Math.max(0, (view.s - 2.6) / 1.8)));
}
// la regione può uscire dal riquadro fino al 30%: così anche la costa e i bordi arrivano al centro
const PAD = .3;
function clamp(s, x, y) {
  s = Math.min(60, Math.max(1, s));
  return {s, x: Math.min(W * PAD, Math.max(W - W * s - W * PAD, x)), y: Math.min(H * PAD, Math.max(H - H * s - H * PAD, y))};
}
// oltre il limite il trascinamento non si blocca: fa resistenza come un elastico
function stretch(v, lo, hi, L) {
  const band = d => L * (1 - 1 / (d / L * .55 + 1));
  return v > hi ? hi + band(v - hi) : v < lo ? lo - band(lo - v) : v;
}

/* tre modi di muovere la mappa: salto, scivolata (rotella, pulsanti, inerzia) e volo (verso un punto lontano) */
let fly = null, gliding = false, tgt = view, tau = 100;
function stop() { fly?.kill(); fly = null; if (gliding) { gsap.ticker.remove(follow); gliding = false; } }
function jump(v) { stop(); view = clamp(v.s, v.x, v.y); paint(); }
function glide(v, t) {
  if (calm.matches) return jump(v);
  fly?.kill(); fly = null;
  tgt = clamp(v.s, v.x, v.y); tau = t;
  if (!gliding) { gsap.ticker.add(follow); gliding = true; }
}
function follow(time, dt) {
  const a = 1 - Math.exp(-Math.min(dt, 50) / tau);
  view = {s: view.s + (tgt.s - view.s) * a, x: view.x + (tgt.x - view.x) * a, y: view.y + (tgt.y - view.y) * a};
  if (Math.abs(tgt.s - view.s) < 1e-4 * tgt.s && Math.abs(tgt.x - view.x) < .05 && Math.abs(tgt.y - view.y) < .05) { view = tgt; gsap.ticker.remove(follow); gliding = false; }
  paint();
}
// percorso "allontana, sposta, avvicina" (van Wijk e Nuij): si vede sempre dove si va
const RHO = Math.SQRT2;
function zoomPath([ux0, uy0, w0], [ux1, uy1, w1]) {
  const dx = ux1 - ux0, dy = uy1 - uy0, d2 = dx * dx + dy * dy;
  if (d2 < 1e-6) { const S = Math.log(w1 / w0) / RHO; return {S, at: t => [ux0 + t * dx, uy0 + t * dy, w0 * Math.exp(RHO * t * S)]}; }
  const d1 = Math.sqrt(d2), b0 = (w1 * w1 - w0 * w0 + 4 * d2) / (4 * w0 * d1), b1 = (w1 * w1 - w0 * w0 - 4 * d2) / (4 * w1 * d1);
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1), S = (r1 - r0) / RHO;
  return {S, at: t => { const s = t * S, ch = Math.cosh(r0), u = w0 / (2 * d1) * (ch * Math.tanh(RHO * s + r0) - Math.sinh(r0)); return [ux0 + u * dx, uy0 + u * dy, w0 * ch / Math.cosh(RHO * s + r0)]; }};
}
function flyTo(v, done) {
  const to = clamp(v.s, v.x, v.y);
  if (calm.matches) { jump(to); done?.(); return; }
  stop();
  const c = u => [(W / 2 - u.x) / u.s, (H / 2 - u.y) / u.s, W / u.s];
  const path = zoomPath(c(view), c(to)), o = {t: 0};
  fly = gsap.to(o, {t: 1, duration: Math.min(1.3, Math.max(.4, Math.abs(path.S) * .32 + .25)), ease: "power2.inOut",
    onUpdate() { const [ux, uy, w] = path.at(o.t), s = W / w; view = clamp(s, W / 2 - ux * s, H / 2 - uy * s); paint(); },
    onComplete() { fly = null; view = to; paint(); done?.(); }});
}
function fitTo(ids) {
  if (!ids) return flyTo({s: 1, x: 0, y: 0});
  const xs = ids.map(i => S[i].x), ys = ids.map(i => S[i].y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const s = Math.min(12, Math.max(1, 0.75 * Math.min(W / Math.max(x1 - x0, 1), H / Math.max(y1 - y0, 1))));
  flyTo({s, x: W / 2 - (x0 + x1) / 2 * s, y: H / 2 - (y0 + y1) / 2 * s});
}
function zoomAt(f, cx, cy, smooth = true) {
  const b = smooth && gliding ? tgt : view, s = clamp(b.s * f, 0, 0).s, k = s / b.s, v = {s, x: cx - (cx - b.x) * k, y: cy - (cy - b.y) * k};
  smooth ? glide(v, 110) : jump(v);
}
const local = e => { const b = svg.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; };

// rotella e trackpad: lo zoom segue la quantità di scorrimento e si assesta con dolcezza
svg.addEventListener("wheel", e => {
  e.preventDefault();
  const [x, y] = local(e), d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
  zoomAt(Math.exp(-d * (e.ctrlKey ? .01 : .0025)), x, y);
}, {passive: false});

const pts = new Map(); let moved = 0, pinch = 0, pinched = false, trail = [], raw = null;
svg.addEventListener("pointerdown", e => { pts.set(e.pointerId, local(e)); moved = 0; trail = []; raw = null; if (pts.size === 1) pinched = false; stop(); });
svg.addEventListener("pointermove", e => {
  if (!pts.has(e.pointerId)) return hover(e);
  const p = local(e), o = pts.get(e.pointerId); pts.set(e.pointerId, p);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, false); pinch = d; moved = 99; pinched = true; return; }
  const dx = p[0] - o[0], dy = p[1] - o[1]; moved += Math.abs(dx) + Math.abs(dy);
  if (moved > 4) {
    if (!svg.classList.contains("drag")) { svg.setPointerCapture(e.pointerId); svg.classList.add("drag"); hideTip(); }
    // la posizione "vera" segue il dito; quella mostrata cede oltre i bordi
    raw ??= {x: view.x, y: view.y};
    raw.x += dx; raw.y += dy;
    const k = view.s;
    view = {s: k, x: stretch(raw.x, W - W * k - W * PAD, W * PAD, W * .15), y: stretch(raw.y, H - H * k - H * PAD, H * PAD, H * .15)};
    paint();
    trail.push({t: e.timeStamp, x: view.x, y: view.y});
    while (trail.length > 2 && e.timeStamp - trail[0].t > 100) trail.shift();
  }
});
const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; svg.classList.remove("drag"); };
svg.addEventListener("pointerup", e => {
  const t = e.target, dragged = svg.classList.contains("drag");
  up(e);
  if (moved < 5 && t.classList.contains("pin")) return select(+t.dataset.i, "map");
  // inerzia: lasciata andare, la mappa continua a scorrere e rallenta
  const tr = trail.filter(p => e.timeStamp - p.t < 100);
  if (dragged && !pinched && !pts.size && tr.length > 1) {
    const a = tr[0], b = tr.at(-1), dt = Math.max(16, e.timeStamp - a.t), vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
    if (Math.hypot(vx, vy) > .05) return glide({s: view.s, x: view.x + vx * 280, y: view.y + vy * 280}, 280);
  }
  // lasciato oltre il bordo, torna dentro con una molla
  if (dragged) { const c = clamp(view.s, view.x, view.y); if (c.x !== view.x || c.y !== view.y) glide(c, 140); }
});
svg.addEventListener("pointercancel", up);
svg.addEventListener("pointerleave", hideTip);
svg.addEventListener("dblclick", e => { const [x, y] = local(e); zoomAt(2, x, y); });
$("zin").onclick = () => zoomAt(1.8, W / 2, H / 2);
$("zout").onclick = () => zoomAt(1 / 1.8, W / 2, H / 2);
$("zfit").onclick = () => flyTo({s: 1, x: 0, y: 0});

/* etichetta al passaggio del mouse: segue il puntatore con un leggero ritardo */
const tip = $("tip");
const tipX = gsap.quickTo(tip, "x", {duration: .22, ease: "power3"}), tipY = gsap.quickTo(tip, "y", {duration: .22, ease: "power3"});
let comCount = new Map();
function hover(e) {
  const t = e.target, b = $("mapwrap").getBoundingClientRect();
  let html = "", pin = -1;
  if (t.classList.contains("pin")) {
    const r = S[pin = +t.dataset.i];
    html = `<b>${esc(r.n)}</b><span>${esc(r.t)} · ${esc(r.m)}${r.k ? ` · ${r.k} posti` : ""}</span>`;
  } else if (t.classList.contains("com")) {
    const n = comCount.get(t.dataset.m) || 0;
    html = `<b>${esc(t.dataset.m)}</b><span>${n ? (n === 1 ? "1 struttura" : n + " strutture") : "nessuna struttura"}</span>`;
  }
  hotRow(pin);
  if (!html) return hideTip();
  if (tip.innerHTML !== html) tip.innerHTML = html;
  const x = e.clientX - b.left, y = e.clientY - b.top, w = tip.offsetWidth, h = tip.offsetHeight;
  const tx = Math.min(b.width - w - 8, Math.max(8, x + 14)), ty = y - h - 12 < 8 ? y + 16 : y - h - 12;
  if (tip.classList.contains("on") && !calm.matches) { tipX(tx); tipY(ty); } else { tipX(tx, tx); tipY(ty, ty); }
  tip.classList.add("on");
}
function hideTip() { tip.classList.remove("on"); hotRow(-1); }

/* elenco e mappa si rispondono: passando su una voce si accende il suo punto, e viceversa */
let hotP = -1, hotR = -1;
function hotPin(i) {
  if (i === hotP) return;
  if (hotP >= 0) S[hotP]._el.classList.remove("hot");
  hotP = i;
  svg.classList.toggle("hl", i >= 0 && !S[i]._el.classList.contains("off"));
  if (i >= 0) { const e = S[i]._el; gpin.appendChild(e); e.getBoundingClientRect(); e.classList.add("hot"); }
}
function hotRow(i) {
  if (i === hotR) return;
  hotR = i;
  $("list").querySelector("li.hot")?.classList.remove("hot");
  if (i >= 0) $("list").querySelector(`li[data-i="${i}"]`)?.classList.add("hot");
}

/* onda che parte dal punto selezionato */
function ripple(i) {
  if (calm.matches) return;
  const r = S[i], r0 = 5 * Math.max(.2, 1 / Math.sqrt(view.s)) * 1.9;
  for (let n = 0; n < 2; n++) {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("class", "ring"); c.setAttribute("cx", r.x); c.setAttribute("cy", r.y); c.setAttribute("r", r0); c.style.stroke = ACOL[AREAS.indexOf(r.a)];
    $("gfx").appendChild(c);
    gsap.fromTo(c, {attr: {r: r0}, opacity: .9}, {attr: {r: r0 * 4.5}, opacity: 0, duration: .9, delay: n * .18, ease: "power2.out", onComplete: () => c.remove()});
  }
}

/* ---------- selezione: scheda di dettaglio al posto dell'elenco ---------- */
// la scheda prende il posto dell'elenco (che resta dov'era, sotto); sul telefono sale dal basso
function detail(i) {
  const r = S[i], ai = AREAS.indexOf(r.a), pos = res.indexOf(i);
  const tel = r.tel ? r.tel.replace(/[^\d+]/g, "") : "", san = r.L === "s";
  const rows = [["Indirizzo", [r.ind, r.cap, r.m, r.p].filter(Boolean).join(", ")], ["Email", r.em], ["Gestore", [r.g, r.gj].filter(Boolean).join(" · ")],
    ["P.IVA / C.F.", r.iva], ["PEC gestore", r.pec], [san ? "ASL e distretto" : "Ambito", r.amb], ["Provvedimento", r.dp], ["Scheda SIS", san ? "" : r.sis],
    ["Fonte", san ? "Regione Campania, strutture sanitarie private accreditate (RSA). L'elenco non riporta telefono ed email." : r.L === "d" ? "Regione Campania, elenchi al 28/02/2026: struttura gestita direttamente dal titolare privato; il titolo (autorizzata o accreditata) non è indicato." : ""]].filter(x => x[1]);
  const find = `https://www.google.com/search?q=${encodeURIComponent(`${r.n} ${r.m} telefono`)}`;
  const near = S.map((s, j) => [j, Math.hypot(s.x - r.x, s.y - r.y)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 5);
  const auth = r.c === "Solo autorizzata", unk = r.c === "Non indicato";
  return `<div class="dh"><button type="button" class="back">← Elenco</button>${pos >= 0 && res.length > 1 ? `<span class="nav"><button type="button" class="prev" aria-label="Struttura precedente">‹</button><span>${fmt(pos + 1)} di ${fmt(res.length)}</span><button type="button" class="next" aria-label="Struttura successiva">›</button></span>` : ""}<button type="button" class="x" aria-label="Chiudi scheda">×</button></div>
<div class="dk"><i style="background:${ACOL[ai]}"></i>${ALAB[ai]} · ${esc(r.t)}</div>
<h2 class="dn">${esc(r.n)}</h2>
<p class="dm">${esc(r.m)} (${esc(PN[r.p] || r.p)})</p>
<div class="facts"><div><b>${r.k || "–"}</b><span>posti</span></div><div><b>${esc(r.f)}</b><span>forma</span></div><div><b>${unk ? "Non indicato" : auth ? "Autorizzata" : "Accreditata"}</b><span>${auth ? "solo autorizzata, retta privata" : san ? "con il servizio sanitario" : "titolo"}</span></div></div>
<div class="acts">${tel ? `<a class="btn" href="tel:${esc(tel)}">Chiama ${esc(r.tel)}</a>` : ""}${r.em ? `<a class="btn alt" href="mailto:${esc(r.em)}">Scrivi una email</a>` : ""}${!tel ? `<a class="btn alt" href="${esc(find)}" target="_blank" rel="noopener">Cerca i contatti ↗</a>` : ""}</div>
<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${k === "Email" ? `<a href="mailto:${esc(v)}">${esc(v)}</a>` : esc(v)}</dd>`).join("")}</dl>
<div class="cx" data-sis="${esc(r.sis)}"></div>
<div class="nearw"><h3>Nei dintorni</h3><ul class="near">${near.map(([j, d]) => { const s = S[j], a = AREAS.indexOf(s.a); return `<li data-i="${j}"><i style="background:${ACOL[a]}"></i><span class="nn">${esc(s.n)}</span><small>${d < .5 ? "stesso comune" : esc(s.m)}</small></li>`; }).join("")}</ul></div>`;
}
const det = $("det"), side = $("elenco");
let detOpen = false;
function openDet(i) {
  const was = detOpen;
  gsap.killTweensOf([det, side]);
  det.innerHTML = detail(i); det.hidden = false; det.scrollTop = 0; detOpen = true;
  hooks.detail?.(det.querySelector(".cx"), S[i]);
  if (!mobile.matches) { side.inert = true; gsap.to(side, {opacity: 0, x: -14, duration: D(.25), ease: "power2.in"}); }
  if (calm.matches) return;
  const parts = det.querySelectorAll(".dk,.dn,.dm,.facts,.acts,dl,.cx,.nearw");
  if (was) { gsap.from(parts, {opacity: 0, y: 6, duration: .3, stagger: .03, ease: "power2.out", clearProps: "opacity,transform"}); return; }
  if (mobile.matches) gsap.from(det, {yPercent: 100, duration: .42, ease: "power3.out", clearProps: "transform"});
  else {
    gsap.set(det, {clearProps: "all"});
    gsap.from(det, {opacity: 0, x: 24, duration: .4, delay: .08, ease: "power3.out", clearProps: "opacity,transform"});
    gsap.from(parts, {opacity: 0, y: 8, duration: .35, delay: .14, stagger: .035, ease: "power2.out", clearProps: "opacity,transform"});
  }
}
function closeDet() {
  if (!detOpen) return;
  detOpen = false; side.inert = false;
  gsap.killTweensOf([det, side]);
  const done = () => { if (!detOpen) { det.hidden = true; gsap.set(det, {clearProps: "all"}); } };
  gsap.to(side, {opacity: 1, x: 0, duration: D(.35), delay: D(.08), ease: "power2.out", clearProps: "opacity,transform"});
  gsap.to(det, mobile.matches ? {yPercent: 100, duration: D(.28), ease: "power2.in", onComplete: done} : {opacity: 0, x: 24, duration: D(.22), ease: "power2.in", onComplete: done});
}
function select(i, from) {
  if (sel >= 0) S[sel]._el.classList.remove("sel");
  sel = i; const r = S[i], e = r._el;
  gpin.appendChild(e); e.getBoundingClientRect(); e.classList.add("sel");
  document.querySelectorAll("#list li.sel").forEach(e => e.classList.remove("sel"));
  $("list").querySelector(`li[data-i="${i}"]`)?.classList.add("sel");
  openDet(i);
  if (from === "map") return ripple(i);
  const s = Math.max(view.s, 6);
  flyTo({s, x: W / 2 - r.x * s, y: H / 2 - r.y * s}, () => ripple(i));
  if (from === "list" && mobile.matches) $("mappa").scrollIntoView({behavior: calm.matches ? "auto" : "smooth"});
}
// frecce: si scorre tra i risultati senza tornare all'elenco
function step(d) { const p = res.indexOf(sel); if (p >= 0 && res.length > 1) select(res[(p + d + res.length) % res.length], "step"); }
function unselect() { if (sel >= 0) S[sel]._el.classList.remove("sel"); sel = -1; closeDet(); document.querySelectorAll("#list li.sel").forEach(e => e.classList.remove("sel")); }
det.addEventListener("click", e => {
  if (e.target.closest(".x,.back")) return unselect();
  if (e.target.closest(".prev")) return step(-1);
  if (e.target.closest(".next")) return step(1);
  const li = e.target.closest(".near li[data-i]"); if (li) select(+li.dataset.i, "near");
});
det.addEventListener("pointerover", e => { if (e.pointerType === "mouse") { const li = e.target.closest(".near li[data-i]"); hotPin(li ? +li.dataset.i : -1); } });
det.addEventListener("pointerleave", () => hotPin(-1));

/* ---------- eventi ---------- */
$("q").addEventListener("input", () => { act = -1; apply(); suggest(); });
$("q").addEventListener("focus", suggest);
$("q").addEventListener("keydown", e => {
  if ($("sug").hidden) return;
  if (e.key === "ArrowDown") { e.preventDefault(); mark(act + 1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); mark(act - 1); }
  else if (e.key === "Enter") { e.preventDefault(); act >= 0 ? pick(act) : closeSug(); }
  else if (e.key === "Escape") { e.preventDefault(); closeSug(); }
});
document.addEventListener("keydown", e => {
  if (!detOpen || e.defaultPrevented || e.target.closest("input,select,textarea")) return;
  if (e.key === "Escape") unselect();
  else if (e.key === "ArrowLeft") step(-1);
  else if (e.key === "ArrowRight") step(1);
});
$("sug").addEventListener("pointerdown", e => { const li = e.target.closest("[data-n]"); if (li) { e.preventDefault(); pick(+li.dataset.n); } });
$("sug").addEventListener("pointerover", e => { const li = e.target.closest("[role=option]"); if (li) hbar(li, true); });
$("sug").addEventListener("pointerleave", () => hbar(act >= 0 ? $("sg" + act) : null, true));
document.addEventListener("pointerdown", e => { if (!e.target.closest(".sbox")) closeSug(); });
["f-t", "f-f", "f-c", "f-l", "f-p", "f-m", "f-s"].forEach(id => $(id).addEventListener("change", () => apply(id !== "f-s")));
$("f-k").addEventListener("input", () => apply());
// passando su un'area, la mappa mette in evidenza i suoi punti
const preview = b => { if (b && on.has(AREAS[+b.dataset.a])) svg.dataset.f = b.dataset.a; else delete svg.dataset.f; };
$("areas").addEventListener("pointerover", e => { if (e.pointerType === "mouse") preview(e.target.closest(".chip")); });
$("areas").addEventListener("pointerleave", () => preview(null));
$("areas").addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; const a = AREAS[+b.dataset.a]; on.has(a) ? on.delete(a) : on.add(a); b.setAttribute("aria-pressed", on.has(a)); preview(e.pointerType === "mouse" ? b : null); apply(); });
$("list").addEventListener("click", e => { const li = e.target.closest("li[data-i]"); if (li && !e.target.closest("a")) select(+li.dataset.i, "list"); });
$("list").addEventListener("pointerover", e => { if (e.pointerType === "mouse") { const li = e.target.closest("li[data-i]"); hotPin(li ? +li.dataset.i : -1); } });
$("list").addEventListener("pointerleave", () => hotPin(-1));
$("more").onclick = () => { shown += PAGE; draw(false); };
$("reset").onclick = () => { ["q", "f-t", "f-f", "f-c", "f-l", "f-p", "f-m", "f-k", "f-s"].forEach(id => $(id).value = ""); AREAS.forEach(a => on.add(a)); document.querySelectorAll(".chip").forEach(b => b.setAttribute("aria-pressed", "true")); unselect(); apply(); };
const COLS = [["Nome", "n"], ["Tipologia", "t"], ["Area", "a"], ["Forma", "f"], ["Titolo", "c"], ["Comune", "m"], ["Prov", "p"], ["Posti", "k"], ["Telefono", "tel"], ["Email", "em"], ["Gestore", "g"], ["Indirizzo", "ind"], ["P.IVA", "iva"], ["PEC", "pec"], ["Ambito", "amb"], ["Scheda SIS", "sis"]];
$("copy").onclick = async () => {
  const txt = [COLS.map(c => c[0]).join("\t"), ...res.map(i => COLS.map(c => String(S[i][c[1]] ?? "")).join("\t"))].join("\n");
  const b = $("copy");
  try { await navigator.clipboard.writeText(txt); b.textContent = "Copiato"; } catch { b.textContent = "Copia non riuscita"; }
  setTimeout(() => b.textContent = "Copia", 2000);
};
window.Fragilia = {hooks, get S() { return S; }, get sel() { return sel; }, get open() { return detOpen; }, select, apply};
addEventListener("claude:export", e => e.detail.setRows("#list", res.map(i => Object.fromEntries(COLS.map(c => [c[0], String(S[i][c[1]] ?? "")])))));

/* ---------- caricamento ---------- */
// i dati prendono la stessa versione di app.js (?v=...), così dopo ogni pubblicazione il browser non usa la copia vecchia
const V = (document.currentScript?.src.match(/[?&]v=(\d+)/) || [])[1];
Promise.all(["campania.json", "strutture.json"].map(u => fetch(V ? `${u}?v=${V}` : u).then(r => { if (!r.ok) throw r.status; return r.json(); }))).then(([m, d]) => {
  M = m; S = d;
  $("gcom").innerHTML = M.comuni.map((p, i) => `<path class="com" data-m="${esc(M.cn[i])}" d="${p}"/>`).join("");
  $("gprv").innerHTML = Object.values(M.prov).map(p => `<path class="prv" d="${p}"/>`).join("");
  glab.innerHTML = Object.entries(M.lab).map(([p, [x, y]]) => `<text class="plab" x="${x}" y="${y}" text-anchor="middle">${PN[p] || p}</text>`).join("")
    + M.clab.map(([n, x, y]) => `<text class="clab" x="${x}" y="${y - 6}" text-anchor="middle">${esc(n)}</text>`).join("");
  S.forEach((r, i) => {
    r._s = fold(Object.values(r).join(" ")); r._n = fold(r.n);
    comCount.set(r.m, (comCount.get(r.m) || 0) + 1);
    const ai = AREAS.indexOf(r.a), e = document.createElementNS(NS, r.L === "s" ? "polygon" : r.f === "Diurno" ? "rect" : "circle");
    if (r.L === "s") e.setAttribute("points", `${r.x},${r.y - 6.5} ${r.x + 6.5},${r.y} ${r.x},${r.y + 6.5} ${r.x - 6.5},${r.y}`);
    else if (r.f === "Diurno") { e.setAttribute("x", r.x - 5); e.setAttribute("y", r.y - 5); e.setAttribute("width", 10); e.setAttribute("height", 10); e.setAttribute("rx", 1.5); }
    else { e.setAttribute("cx", r.x); e.setAttribute("cy", r.y); e.setAttribute("r", 5); }
    e.setAttribute("class", "pin off a" + ai + (r.L === "s" ? " san" : "")); e.setAttribute("fill", ACOL[ai]); e.dataset.i = i;
    gpin.appendChild(e); r._el = e;
  });
  ["t", "f", "c"].forEach(k => opts("f-" + k, uniq(k), "Tutte"));
  opts("f-p", uniq("p"), "Tutte", v => PN[v] || v);
  paint();
  // apertura: i confini si disegnano, i comuni affiorano, i punti arrivano a onda e i numeri contano da zero
  const intro = !calm.matches;
  if (intro) { ["k-n", "k-a", "k-c", "k-p"].forEach(id => cur[id] = 0); gsap.set(["#gcom", "#glab"], {opacity: 0}); }
  apply(false, intro);
  hooks.ready?.();
  if (intro) {
    gsap.to("#gcom", {opacity: 1, duration: .9, ease: "power1.out", clearProps: "opacity"});
    gsap.from(".prv", {drawSVG: 0, duration: 1.5, ease: "power2.inOut", stagger: .12});
    gsap.to("#glab", {opacity: 1, duration: .7, delay: 1.1, clearProps: "opacity"});
  }
}).catch(err => { console.error(err); $("count").textContent = "Non è stato possibile caricare i dati: ricarica la pagina."; });
}
