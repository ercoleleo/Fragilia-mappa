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
  const F = {t: val("f-t"), f: val("f-f"), c: val("f-c"), p, m: val("f-m"), k: +val("f-k") || 0};
  res = [];
  const flip = []; // punti che compaiono o spariscono
  S.forEach((r, i) => {
    const ok = on.has(r.a) && (!F.t || r.t === F.t) && (!F.f || r.f === F.f) && (!F.c || r.c === F.c) && (!F.p || r.p === F.p)
      && (!F.m || r.m === F.m) && (!F.k || r.k >= F.k) && words.every(w => r._s.includes(w));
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
  count("k-n", res.length, ms); count("k-a", sa, ms); count("k-c", res.length - sa, ms); count("k-p", res.reduce((t, i) => t + (S[i].k || 0), 0), ms);
  $("count").textContent = res.length === 1 ? "1 struttura" : fmt(res.length) + " strutture";
  hotPin(-1);
  draw(true, intro);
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
<div class="meta"><span><i style="background:${ACOL[ai]}"></i>${hl(r.t)} · ${ALAB[ai]}</span><span>${hl(r.m)} (${esc(r.p)})</span>${r.k ? `<span>${r.k} posti</span>` : ""}<span class="tag${r.c === "Solo autorizzata" ? " p" : ""}">${esc(r.c)}</span>${r.f === "Diurno" ? '<span class="tag">Diurno</span>' : ""}</div>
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
function clamp(s, x, y) {
  s = Math.min(60, Math.max(1, s));
  return {s, x: Math.min(0, Math.max(W - W * s, x)), y: Math.min(0, Math.max(H - H * s, y))};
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

const pts = new Map(); let moved = 0, pinch = 0, pinched = false, trail = [];
svg.addEventListener("pointerdown", e => { pts.set(e.pointerId, local(e)); moved = 0; trail = []; if (pts.size === 1) pinched = false; stop(); });
svg.addEventListener("pointermove", e => {
  if (!pts.has(e.pointerId)) return hover(e);
  const p = local(e), o = pts.get(e.pointerId); pts.set(e.pointerId, p);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, false); pinch = d; moved = 99; pinched = true; return; }
  const dx = p[0] - o[0], dy = p[1] - o[1]; moved += Math.abs(dx) + Math.abs(dy);
  if (moved > 4) {
    if (!svg.classList.contains("drag")) { svg.setPointerCapture(e.pointerId); svg.classList.add("drag"); hideTip(); }
    view = clamp(view.s, view.x + dx, view.y + dy); paint();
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
    if (Math.hypot(vx, vy) > .05) glide({s: view.s, x: view.x + vx * 280, y: view.y + vy * 280}, 280);
  }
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

/* ---------- selezione: scheda sulla mappa ed elenco ---------- */
function detail(r) {
  const ai = AREAS.indexOf(r.a);
  const rows = [["Tipologia", r.t], ["Area", ALAB[ai]], ["Forma", r.f], ["Titolo", r.c], ["Posti", r.k],
    ["Indirizzo", [r.ind, r.cap, r.m, r.p].filter(Boolean).join(", ")], ["Telefono", r.tel], ["Email", r.em],
    ["Gestore", [r.g, r.gj].filter(Boolean).join(" · ")], ["P.IVA / C.F.", r.iva], ["PEC gestore", r.pec], ["Ambito", r.amb],
    ["Provvedimento", r.dp], ["Scheda SIS", r.sis]].filter(x => x[1] !== "" && x[1] != null);
  return `<button type="button" class="x" aria-label="Chiudi scheda">×</button><div class="nm">${esc(r.n)}</div><dl>${rows.map(([k, v]) => {
    const tv = k === "Telefono" ? `<a href="tel:${esc(String(v).replace(/[^\d+]/g, ""))}">${esc(v)}</a>` : k === "Email" ? `<a href="mailto:${esc(v)}">${esc(v)}</a>` : esc(v);
    return `<dt>${k}</dt><dd>${tv}</dd>`; }).join("")}</dl>`;
}
/* la scheda nasce dal punto; se è già aperta cambia contenuto senza scatti; sul telefono sale dal basso */
const pop = $("pop");
let popOpen = false;
function openPop(r, at) {
  const was = popOpen, h0 = was ? pop.offsetHeight : 0;
  gsap.killTweensOf(pop); gsap.set(pop, {clearProps: "all"});
  pop.innerHTML = detail(r); pop.hidden = false; popOpen = true;
  if (calm.matches) return;
  if (was) {
    gsap.from(pop, {height: h0, duration: .3, ease: "power2.out", clearProps: "height"});
    gsap.from(pop.children, {opacity: 0, y: 4, duration: .25, stagger: .03, ease: "power2.out", clearProps: "opacity,transform"});
  } else if (mobile.matches) {
    gsap.from(pop, {yPercent: 100, duration: .42, ease: "power3.out", clearProps: "transform"});
  } else {
    const b = pop.getBoundingClientRect();
    gsap.set(pop, {transformOrigin: `${at.left + at.width / 2 - b.left}px ${at.top + at.height / 2 - b.top}px`});
    gsap.from(pop, {scale: .3, opacity: 0, duration: .4, ease: "power3.out", clearProps: "transform,opacity,transformOrigin"});
  }
}
function closePop() {
  if (!popOpen) return;
  popOpen = false;
  gsap.killTweensOf(pop);
  const done = () => { if (!popOpen) { pop.hidden = true; gsap.set(pop, {clearProps: "all"}); } };
  if (calm.matches) return done();
  gsap.to(pop, mobile.matches ? {yPercent: 100, duration: .28, ease: "power2.in", onComplete: done}
    : {opacity: 0, scale: .96, y: 6, duration: .18, ease: "power2.in", onComplete: done});
}
function select(i, from) {
  if (sel >= 0) S[sel]._el.classList.remove("sel");
  sel = i; const r = S[i], e = r._el;
  gpin.appendChild(e); e.getBoundingClientRect(); e.classList.add("sel");
  document.querySelectorAll("#list li.sel").forEach(e => e.classList.remove("sel"));
  let pos = res.indexOf(i);
  if (pos >= shown) { shown = Math.ceil((pos + 1) / PAGE) * PAGE; draw(true); }
  const li = $("list").querySelector(`li[data-i="${i}"]`);
  li?.classList.add("sel");
  if (from === "map") {
    openPop(r, e.getBoundingClientRect()); ripple(i);
    li?.scrollIntoView({block: "nearest", behavior: calm.matches ? "auto" : "smooth"});
  } else {
    const s = Math.max(view.s, 6);
    flyTo({s, x: W / 2 - r.x * s, y: H / 2 - r.y * s}, () => ripple(i));
    if (mobile.matches) $("mappa").scrollIntoView({behavior: calm.matches ? "auto" : "smooth"});
    const b = $("mapwrap").getBoundingClientRect();
    openPop(r, {left: b.left + b.width / 2, top: b.top + b.height / 2, width: 0, height: 0});
  }
}
function unselect() { if (sel >= 0) S[sel]._el.classList.remove("sel"); sel = -1; closePop(); document.querySelectorAll("#list li.sel").forEach(e => e.classList.remove("sel")); }
pop.addEventListener("click", e => { if (e.target.closest(".x")) unselect(); });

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
document.addEventListener("keydown", e => { if (e.key === "Escape" && !e.defaultPrevented && popOpen) unselect(); });
$("sug").addEventListener("pointerdown", e => { const li = e.target.closest("[data-n]"); if (li) { e.preventDefault(); pick(+li.dataset.n); } });
$("sug").addEventListener("pointerover", e => { const li = e.target.closest("[role=option]"); if (li) hbar(li, true); });
$("sug").addEventListener("pointerleave", () => hbar(act >= 0 ? $("sg" + act) : null, true));
document.addEventListener("pointerdown", e => { if (!e.target.closest(".sbox")) closeSug(); });
["f-t", "f-f", "f-c", "f-p", "f-m", "f-s"].forEach(id => $(id).addEventListener("change", () => apply(id !== "f-s")));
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
$("reset").onclick = () => { ["q", "f-t", "f-f", "f-c", "f-p", "f-m", "f-k", "f-s"].forEach(id => $(id).value = ""); AREAS.forEach(a => on.add(a)); document.querySelectorAll(".chip").forEach(b => b.setAttribute("aria-pressed", "true")); unselect(); apply(); };
const COLS = [["Nome", "n"], ["Tipologia", "t"], ["Area", "a"], ["Forma", "f"], ["Titolo", "c"], ["Comune", "m"], ["Prov", "p"], ["Posti", "k"], ["Telefono", "tel"], ["Email", "em"], ["Gestore", "g"], ["Indirizzo", "ind"], ["P.IVA", "iva"], ["PEC", "pec"], ["Ambito", "amb"], ["Scheda SIS", "sis"]];
$("copy").onclick = async () => {
  const txt = [COLS.map(c => c[0]).join("\t"), ...res.map(i => COLS.map(c => String(S[i][c[1]] ?? "")).join("\t"))].join("\n");
  const b = $("copy");
  try { await navigator.clipboard.writeText(txt); b.textContent = "Copiato"; } catch { b.textContent = "Copia non riuscita"; }
  setTimeout(() => b.textContent = "Copia risultati", 2000);
};
addEventListener("claude:export", e => e.detail.setRows("#list", res.map(i => Object.fromEntries(COLS.map(c => [c[0], String(S[i][c[1]] ?? "")])))));

/* ---------- caricamento ---------- */
Promise.all(["campania.json", "strutture.json"].map(u => fetch(u).then(r => { if (!r.ok) throw r.status; return r.json(); }))).then(([m, d]) => {
  M = m; S = d;
  $("gcom").innerHTML = M.comuni.map((p, i) => `<path class="com" data-m="${esc(M.cn[i])}" d="${p}"/>`).join("");
  $("gprv").innerHTML = Object.values(M.prov).map(p => `<path class="prv" d="${p}"/>`).join("");
  glab.innerHTML = Object.entries(M.lab).map(([p, [x, y]]) => `<text class="plab" x="${x}" y="${y}" text-anchor="middle">${PN[p] || p}</text>`).join("")
    + M.clab.map(([n, x, y]) => `<text class="clab" x="${x}" y="${y - 6}" text-anchor="middle">${esc(n)}</text>`).join("");
  S.forEach((r, i) => {
    r._s = fold(Object.values(r).join(" ")); r._n = fold(r.n);
    comCount.set(r.m, (comCount.get(r.m) || 0) + 1);
    const ai = AREAS.indexOf(r.a), e = document.createElementNS(NS, r.f === "Diurno" ? "rect" : "circle");
    if (r.f === "Diurno") { e.setAttribute("x", r.x - 5); e.setAttribute("y", r.y - 5); e.setAttribute("width", 10); e.setAttribute("height", 10); e.setAttribute("rx", 1.5); }
    else { e.setAttribute("cx", r.x); e.setAttribute("cy", r.y); e.setAttribute("r", 5); }
    e.setAttribute("class", "pin off a" + ai); e.setAttribute("fill", ACOL[ai]); e.dataset.i = i;
    gpin.appendChild(e); r._el = e;
  });
  ["t", "f", "c"].forEach(k => opts("f-" + k, uniq(k), "Tutte"));
  opts("f-p", uniq("p"), "Tutte", v => PN[v] || v);
  paint();
  // apertura: i confini si disegnano, i comuni affiorano, i punti arrivano a onda e i numeri contano da zero
  const intro = !calm.matches;
  if (intro) { ["k-n", "k-a", "k-c", "k-p"].forEach(id => cur[id] = 0); gsap.set(["#gcom", "#glab"], {opacity: 0}); }
  apply(false, intro);
  if (intro) {
    gsap.to("#gcom", {opacity: 1, duration: .9, ease: "power1.out", clearProps: "opacity"});
    gsap.from(".prv", {drawSVG: 0, duration: 1.5, ease: "power2.inOut", stagger: .12});
    gsap.to("#glab", {opacity: 1, duration: .7, delay: 1.1, clearProps: "opacity"});
  }
}).catch(err => { console.error(err); $("count").textContent = "Non è stato possibile caricare i dati: ricarica la pagina."; });
}
