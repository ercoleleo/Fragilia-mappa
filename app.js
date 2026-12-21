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

let S = [], M = null, res = [], shown = PAGE, sel = -1, words = [];
const on = new Set(AREAS);
let view = {s: 1, x: 0, y: 0}, anim = 0;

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

function apply(fit = true) {
  words = fold($("q").value).trim().split(/\s+/).filter(Boolean);
  const p = val("f-p");
  opts("f-m", uniq("m", p ? S.filter(r => r.p === p) : S), "Tutti");
  const F = {t: val("f-t"), f: val("f-f"), c: val("f-c"), p, m: val("f-m"), k: +val("f-k") || 0};
  res = [];
  S.forEach((r, i) => {
    const ok = on.has(r.a) && (!F.t || r.t === F.t) && (!F.f || r.f === F.f) && (!F.c || r.c === F.c) && (!F.p || r.p === F.p)
      && (!F.m || r.m === F.m) && (!F.k || r.k >= F.k) && words.every(w => r._s.includes(w));
    r._el.classList.toggle("off", !ok);
    if (ok) res.push(i);
  });
  const s = val("f-s");
  const byName = (a, b) => S[a].n.localeCompare(S[b].n, "it");
  if (words.length && !s) res.sort((a, b) => rank(S[a]) - rank(S[b]) || a - b);
  if (s === "n") res.sort(byName);
  if (s === "m") res.sort((a, b) => S[a].m.localeCompare(S[b].m, "it") || byName(a, b));
  if (s === "k") res.sort((a, b) => (S[b].k || 0) - (S[a].k || 0));
  shown = PAGE;
  const sa = res.filter(i => S[i].c === "Solo autorizzata").length;
  count("k-n", res.length); count("k-a", sa); count("k-c", res.length - sa); count("k-p", res.reduce((t, i) => t + (S[i].k || 0), 0));
  $("count").textContent = res.length === 1 ? "1 struttura" : fmt(res.length) + " strutture";
  draw(true);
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

/* contatori che scorrono fino al nuovo valore */
const cur = {};
function count(id, to) {
  const el = $(id), from = cur[id] ?? to; cur[id] = to;
  if (calm.matches || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / 400), e = 1 - (1 - k) ** 3; el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1 && cur[id] === to) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- elenco ---------- */
function card(i, n) {
  const r = S[i], ai = AREAS.indexOf(r.a);
  const tel = r.tel ? `<a href="tel:${esc(r.tel.replace(/[^\d+]/g, ""))}">${hl(r.tel)}</a>` : "";
  const em = r.em ? `<a href="mailto:${esc(r.em)}">${hl(r.em)}</a>` : "";
  const d = n < 12 ? ` class="rise" style="animation-delay:${n * 25}ms"` : "";
  return `<li data-i="${i}"${d}><div class="nm">${hl(r.n)}</div>
<div class="meta"><span><i style="background:${ACOL[ai]}"></i>${hl(r.t)} · ${ALAB[ai]}</span><span>${hl(r.m)} (${esc(r.p)})</span>${r.k ? `<span>${r.k} posti</span>` : ""}<span class="tag${r.c === "Solo autorizzata" ? " p" : ""}">${esc(r.c)}</span>${r.f === "Diurno" ? '<span class="tag">Diurno</span>' : ""}</div>
${tel || em ? `<div class="ct">${[tel, em].filter(Boolean).join(" · ")}</div>` : ""}</li>`;
}
function draw(fresh) {
  const from = fresh ? 0 : Math.max(0, shown - PAGE);
  const html = res.slice(from, shown).map((i, n) => card(i, fresh ? n : 99)).join("");
  if (fresh) $("list").innerHTML = html || `<li class="empty">Nessuna struttura con questi criteri.</li>`;
  else $("list").insertAdjacentHTML("beforeend", html);
  $("list").querySelector(`li[data-i="${sel}"]`)?.classList.add("sel");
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
  let html = "", n = 0;
  const head = {s: "Strutture", m: "Comuni", g: "Gestori"};
  let last = "";
  for (const s of sug) {
    if (s.kind !== last) { html += `<li class="h" role="presentation">${head[s.kind]}</li>`; last = s.kind; }
    html += `<li role="option" id="sg${n}" data-n="${n}" aria-selected="${n === act}">${hl(s.label)}<small>${esc(s.side)}</small></li>`; n++;
  }
  $("sug").innerHTML = html; $("sug").hidden = false; $("q").setAttribute("aria-expanded", "true");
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
}

/* ---------- mappa ---------- */
const svg = $("map"), vp = $("vp");
function paint() {
  vp.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.s})`);
  const r = Math.max(1, 5 / Math.sqrt(view.s)), sw = 1 / view.s;
  for (const p of S) {
    const e = p._el;
    if (p.f === "Diurno") { e.setAttribute("x", p.x - r); e.setAttribute("y", p.y - r); e.setAttribute("width", r * 2); e.setAttribute("height", r * 2); e.setAttribute("rx", r * .3); }
    else e.setAttribute("r", r);
    e.style.strokeWidth = sw;
  }
  svg.style.setProperty("--sw", sw);
  document.querySelectorAll(".com").forEach(e => e.style.strokeWidth = .6 * sw);
  document.querySelectorAll(".prv").forEach(e => e.style.strokeWidth = 1.2 * sw);
  svg.classList.toggle("close", view.s > 3.5);
  $("glab").querySelectorAll(".clab").forEach(t => t.setAttribute("font-size", 11 * sw));
}
function clamp(s, x, y) {
  s = Math.min(60, Math.max(1, s));
  return {s, x: Math.min(0, Math.max(W - W * s, x)), y: Math.min(0, Math.max(H - H * s, y))};
}
function go(s, x, y, ms = 450) {
  const to = clamp(s, x, y), from = {...view}, t0 = performance.now(), id = ++anim;
  if (calm.matches || ms === 0) { view = to; paint(); return; }
  const step = t => {
    if (id !== anim) return;
    const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3;
    view = {s: from.s + (to.s - from.s) * e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e};
    paint(); if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function fitTo(ids) {
  if (!ids) return go(1, 0, 0);
  const xs = ids.map(i => S[i].x), ys = ids.map(i => S[i].y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const s = Math.min(12, Math.max(1, 0.75 * Math.min(W / Math.max(x1 - x0, 1), H / Math.max(y1 - y0, 1))));
  go(s, W / 2 - (x0 + x1) / 2 * s, H / 2 - (y0 + y1) / 2 * s);
}
function zoomAt(f, cx, cy, ms) { const s = clamp(view.s * f, 0, 0).s, k = s / view.s; go(s, cx - (cx - view.x) * k, cy - (cy - view.y) * k, ms); }
const local = e => { const b = svg.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; };

svg.addEventListener("wheel", e => { e.preventDefault(); const [x, y] = local(e); zoomAt(e.deltaY < 0 ? 1.3 : 1 / 1.3, x, y, 180); }, {passive: false});
const pts = new Map(); let moved = 0, pinch = 0;
svg.addEventListener("pointerdown", e => { pts.set(e.pointerId, local(e)); moved = 0; });
svg.addEventListener("pointermove", e => {
  if (!pts.has(e.pointerId)) return hover(e);
  const p = local(e), o = pts.get(e.pointerId); pts.set(e.pointerId, p);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); pinch = d; moved = 99; return; }
  const dx = p[0] - o[0], dy = p[1] - o[1]; moved += Math.abs(dx) + Math.abs(dy);
  if (moved > 4) { if (!svg.classList.contains("drag")) { svg.setPointerCapture(e.pointerId); svg.classList.add("drag"); hideTip(); } anim++; view = clamp(view.s, view.x + dx, view.y + dy); paint(); }
});
const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; svg.classList.remove("drag"); };
svg.addEventListener("pointerup", e => { const t = e.target; up(e); if (moved < 5 && t.classList.contains("pin")) select(+t.dataset.i, "map"); });
svg.addEventListener("pointercancel", up);
svg.addEventListener("pointerleave", hideTip);
svg.addEventListener("dblclick", e => { const [x, y] = local(e); zoomAt(2, x, y); });
$("zin").onclick = () => zoomAt(1.8, W / 2, H / 2);
$("zout").onclick = () => zoomAt(1 / 1.8, W / 2, H / 2);
$("zfit").onclick = () => go(1, 0, 0);

/* etichetta al passaggio del mouse */
const tip = $("tip");
let comCount = new Map();
function hover(e) {
  const t = e.target, b = $("mapwrap").getBoundingClientRect();
  let html = "";
  if (t.classList.contains("pin")) {
    const r = S[+t.dataset.i];
    html = `<b>${esc(r.n)}</b><span>${esc(r.t)} · ${esc(r.m)}${r.k ? ` · ${r.k} posti` : ""}</span>`;
  } else if (t.classList.contains("com")) {
    const n = comCount.get(t.dataset.m) || 0;
    html = `<b>${esc(t.dataset.m)}</b><span>${n ? (n === 1 ? "1 struttura" : n + " strutture") : "nessuna struttura"}</span>`;
  }
  if (!html) return hideTip();
  tip.innerHTML = html; tip.classList.add("on");
  const x = e.clientX - b.left, y = e.clientY - b.top, w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(b.width - w - 8, Math.max(8, x + 14)) + "px";
  tip.style.top = (y - h - 12 < 8 ? y + 16 : y - h - 12) + "px";
}
function hideTip() { tip.classList.remove("on"); }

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
function select(i, from) {
  if (sel >= 0) S[sel]._el.classList.remove("sel");
  sel = i; const r = S[i];
  r._el.classList.add("sel"); $("gpin").appendChild(r._el);
  $("pop").innerHTML = detail(r); $("pop").hidden = false;
  document.querySelectorAll("#list li.sel").forEach(e => e.classList.remove("sel"));
  let pos = res.indexOf(i);
  if (pos >= shown) { shown = Math.ceil((pos + 1) / PAGE) * PAGE; draw(true); }
  const li = $("list").querySelector(`li[data-i="${i}"]`);
  li?.classList.add("sel");
  if (from === "map") li?.scrollIntoView({block: "nearest", behavior: calm.matches ? "auto" : "smooth"});
  else {
    const s = Math.max(view.s, 6); go(s, W / 2 - r.x * s, H / 2 - r.y * s);
    if (innerWidth <= 920) $("mappa").scrollIntoView({behavior: calm.matches ? "auto" : "smooth"});
  }
}
function unselect() { if (sel >= 0) S[sel]._el.classList.remove("sel"); sel = -1; $("pop").hidden = true; document.querySelectorAll("#list li.sel").forEach(e => e.classList.remove("sel")); }
$("pop").addEventListener("click", e => { if (e.target.closest(".x")) unselect(); });

/* ---------- eventi ---------- */
$("q").addEventListener("input", () => { act = -1; apply(); suggest(); });
$("q").addEventListener("focus", suggest);
$("q").addEventListener("keydown", e => {
  if ($("sug").hidden) return;
  if (e.key === "ArrowDown") { e.preventDefault(); mark(act + 1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); mark(act - 1); }
  else if (e.key === "Enter") { e.preventDefault(); act >= 0 ? pick(act) : closeSug(); }
  else if (e.key === "Escape") closeSug();
});
$("sug").addEventListener("pointerdown", e => { const li = e.target.closest("[data-n]"); if (li) { e.preventDefault(); pick(+li.dataset.n); } });
document.addEventListener("pointerdown", e => { if (!e.target.closest(".sbox")) closeSug(); });
["f-t", "f-f", "f-c", "f-p", "f-m", "f-s"].forEach(id => $(id).addEventListener("change", () => apply(id !== "f-s")));
$("f-k").addEventListener("input", () => apply());
$("areas").addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; const a = AREAS[+b.dataset.a]; on.has(a) ? on.delete(a) : on.add(a); b.setAttribute("aria-pressed", on.has(a)); apply(); });
$("list").addEventListener("click", e => { const li = e.target.closest("li[data-i]"); if (li && !e.target.closest("a")) select(+li.dataset.i, "list"); });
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
  $("glab").innerHTML = Object.entries(M.lab).map(([p, [x, y]]) => `<text class="plab" x="${x}" y="${y}" text-anchor="middle">${PN[p] || p}</text>`).join("")
    + M.clab.map(([n, x, y]) => `<text class="clab" x="${x}" y="${y - 6}" text-anchor="middle">${esc(n)}</text>`).join("");
  const g = $("gpin");
  S.forEach((r, i) => {
    r._s = fold(Object.values(r).join(" ")); r._n = fold(r.n);
    comCount.set(r.m, (comCount.get(r.m) || 0) + 1);
    const e = document.createElementNS(NS, r.f === "Diurno" ? "rect" : "circle");
    if (r.f !== "Diurno") { e.setAttribute("cx", r.x); e.setAttribute("cy", r.y); }
    e.setAttribute("class", "pin"); e.setAttribute("fill", ACOL[AREAS.indexOf(r.a)]); e.dataset.i = i;
    g.appendChild(e); r._el = e;
  });
  ["t", "f", "c"].forEach(k => opts("f-" + k, uniq(k), "Tutte"));
  opts("f-p", uniq("p"), "Tutte", v => PN[v] || v);
  paint(); apply(false);
}).catch(() => { $("count").textContent = "Non è stato possibile caricare i dati: ricarica la pagina."; });
}
