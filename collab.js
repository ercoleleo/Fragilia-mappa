/* Note, stati e appuntamenti condivisi (Supabase).
   Chi non ha fatto l'accesso vede la mappa pubblica e nient'altro: le regole stanno nel database. */
{
const SB_URL = "https://ujqzlrypbhrdayujxfyf.supabase.co";
const SB_KEY = "sb_publishable_MwJTAdKVTydRGHPiTSJFIw_vhesBnGz"; // chiave pubblica per definizione: da sola non apre nulla
const F = window.Fragilia, H = F.hooks;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const sb = supabase.createClient(SB_URL, SB_KEY, {auth: {persistSession: true, detectSessionInUrl: true}});

const STATI = [["da_contattare", "Da contattare", "○"], ["contattata", "Contattata", "◐"], ["visita_fissata", "Visita fissata", "●"], ["scartata", "Scartata", "✕"]];
const SLAB = Object.fromEntries(STATI.map(([k, l, g]) => [k, {l, g}]));
const TIPI = {chiamata: "Chiamata", visita: "Visita", promemoria: "Promemoria"};

let me = null, member = false, members = [], channel = null;
const notes = new Map(), stati = new Map(), appts = new Map(); // note e appuntamenti per sis; stati per sis
let bySis = new Map();

/* ---------- aiuti ---------- */
const who = email => {
  if (!email) return "";
  if (me && email === me) return "Tu";
  const n = email.split("@")[0].split(/[._-]/)[0];
  return n.charAt(0).toUpperCase() + n.slice(1);
};
const dfmt = new Intl.DateTimeFormat("it-IT", {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
const nfmt = new Intl.DateTimeFormat("it-IT", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
const push = (map, k, v) => { const a = map.get(k) || []; a.push(v); map.set(k, a); };
const drop = (map, id) => { for (const [k, a] of map) { const i = a.findIndex(x => x.id === id); if (i > -1) { a.splice(i, 1); if (!a.length) map.delete(k); return k; } } };
const utc = d => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/* ---------- calendario ---------- */
function calText(a, r) {
  const title = `${TIPI[a.tipo]} – ${r.n}`;
  const where = [r.ind, r.cap, r.m, r.p].filter(Boolean).join(", ");
  const body = [a.testo, r.tel && `Tel. ${r.tel}`, r.em && `Email ${r.em}`, `Fissato da ${who(a.autore_email) === "Tu" ? "te" : who(a.autore_email)} su Fragilia`].filter(Boolean).join("\n");
  const s = new Date(a.inizio), e = new Date(s.getTime() + a.durata_min * 60000);
  return {title, where, body, s, e};
}
function gcal(a, r) {
  const c = calText(a, r);
  return "https://calendar.google.com/calendar/render?" + new URLSearchParams({action: "TEMPLATE", text: c.title, dates: `${utc(c.s)}/${utc(c.e)}`, details: c.body, location: c.where});
}
function ics(a, r) {
  const c = calText(a, r), t = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const txt = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Fragilia//IT", "BEGIN:VEVENT", `UID:${a.id}@fragilia`, `DTSTAMP:${utc(new Date())}`,
    `DTSTART:${utc(c.s)}`, `DTEND:${utc(c.e)}`, `SUMMARY:${t(c.title)}`, `LOCATION:${t(c.where)}`, `DESCRIPTION:${t(c.body)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const u = URL.createObjectURL(new Blob([txt], {type: "text/calendar"})), l = document.createElement("a");
  l.href = u; l.download = `${a.tipo}-${r.sis}.ics`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}

/* ---------- mappa ed elenco ---------- */
H.tag = r => { const s = member && stati.get(r.sis); return s ? `<span class="xt x-${s.stato}">${SLAB[s.stato].g} ${SLAB[s.stato].l}</span>` : ""; };
function paintSis(sis) {
  const i = bySis.get(sis); if (i == null) return;
  const r = F.S[i], s = member && stati.get(sis);
  r._el.classList.remove(...STATI.map(([k]) => "x-" + k));
  if (s) r._el.classList.add("x-" + s.stato);
  document.querySelectorAll(`.xs[data-sis="${CSS.escape(sis)}"]`).forEach(e => e.innerHTML = H.tag(r));
}
const paintAll = () => F.S.forEach(r => paintSis(r.sis));
H.filter = r => {
  const f = $("f-x").value; if (!f || !member) return true;
  if (f === "note") return notes.has(r.sis) || appts.has(r.sis);
  if (f === "nessuno") return !stati.has(r.sis);
  return stati.get(r.sis)?.stato === f;
};

/* ---------- scheda: stato, note, appuntamenti ---------- */
H.detail = (box, r) => {
  if (!box) return;
  if (!me) { box.innerHTML = `<div class="cx-off"><span>Note e appuntamenti sono riservati a chi lavora sull'elenco.</span><button type="button" class="lnk cx-login">Accedi</button></div>`; return; }
  if (!member) { box.innerHTML = `<div class="cx-off"><span>Questo account non è abilitato alle note.</span></div>`; return; }
  const s = stati.get(r.sis), ns = (notes.get(r.sis) || []).slice().sort((a, b) => b.creata_il.localeCompare(a.creata_il));
  const now = Date.now(), as = (appts.get(r.sis) || []).slice().sort((a, b) => a.inizio.localeCompare(b.inizio));
  const d = new Date(Date.now() + 86400000), day = d.toLocaleDateString("sv"); // domani, AAAA-MM-GG
  box.innerHTML = `<h3>Stato${s ? ` <small>· ${esc(who(s.aggiornato_da))}, ${nfmt.format(new Date(s.aggiornato_il))}</small>` : ""}</h3>
<div class="seg" role="radiogroup" aria-label="Stato">${STATI.map(([k, l, g]) => `<button type="button" role="radio" aria-checked="${s?.stato === k}" data-st="${k}"><span aria-hidden="true">${g}</span> ${l}</button>`).join("")}</div>
<h3>Appuntamenti</h3>
${as.length ? `<ul class="ap">${as.map(a => `<li class="${new Date(a.inizio).getTime() < now ? "past" : ""}"><div><b>${dfmt.format(new Date(a.inizio))}</b> · ${TIPI[a.tipo]}${a.testo ? `<p>${esc(a.testo)}</p>` : ""}<small>${esc(who(a.autore_email))}</small></div>
<div class="apx"><a href="${esc(gcal(a, r))}" target="_blank" rel="noopener">Google Calendar</a><button type="button" class="lnk ics" data-id="${a.id}">.ics</button>${a.autore_email === me ? `<button type="button" class="lnk del-a" data-id="${a.id}" aria-label="Elimina appuntamento">Elimina</button>` : ""}</div></li>`).join("")}</ul>` : ""}
<details class="newap"><summary>＋ Fissa appuntamento</summary>
<form class="apf"><div class="row"><label>Tipo<select name="tipo"><option value="visita">Visita</option><option value="chiamata">Chiamata</option><option value="promemoria">Promemoria</option></select></label>
<label>Giorno<input name="giorno" type="date" required value="${day}"></label><label>Ora<input name="ora" type="time" required value="10:00"></label>
<label>Durata<select name="durata"><option value="15">15 min</option><option value="30" selected>30 min</option><option value="60">1 ora</option><option value="120">2 ore</option></select></label></div>
<label>Nota<input name="testo" maxlength="2000" placeholder="Es. chiedere della retta e dei posti liberi"></label>
<div class="row end"><button class="btn" type="submit">Salva e aggiungi al calendario</button></div></form></details>
<h3>Note</h3>
<form class="nf"><textarea name="testo" rows="2" maxlength="4000" placeholder="Es. ho chiamato, richiamare lunedì dopo le 15" required></textarea><button class="btn" type="submit">Aggiungi nota</button></form>
${ns.length ? `<ol class="tl">${ns.map(n => `<li><div class="tm"><b>${esc(who(n.autore_email))}</b> · ${nfmt.format(new Date(n.creata_il))}${n.autore_email === me ? `<button type="button" class="lnk del-n" data-id="${n.id}" aria-label="Elimina nota">Elimina</button>` : ""}</div><p>${esc(n.testo)}</p></li>`).join("")}</ol>` : `<p class="empty-n">Ancora nessuna nota.</p>`}`;
};
const refresh = sis => {
  paintSis(sis);
  if (F.open && F.sel >= 0 && F.S[F.sel].sis === sis) {
    const box = document.querySelector("#det .cx");
    const open = box?.querySelector(".newap")?.open, draft = box?.querySelector(".nf textarea")?.value;
    H.detail(box, F.S[F.sel]);
    if (open) box.querySelector(".newap").open = true;
    if (draft) box.querySelector(".nf textarea").value = draft;
  }
  strip();
};
const fail = (el, e) => { console.error(e); el.insertAdjacentHTML("beforeend", `<p class="err">Non è stato possibile salvare: ${esc(e.message || e)}</p>`); };

$("det").addEventListener("click", async e => {
  if (e.target.closest(".cx-login")) return login();
  const r = F.S[F.sel]; if (!r) return;
  const st = e.target.closest("[data-st]");
  if (st) {
    const k = st.dataset.st, cur = stati.get(r.sis);
    if (cur?.stato === k) return;
    stati.set(r.sis, {sis: r.sis, stato: k, aggiornato_da: me, aggiornato_il: new Date().toISOString()}); refresh(r.sis);
    const {error} = await sb.from("stati").upsert({sis: r.sis, stato: k, aggiornato_da: me, aggiornato_il: new Date().toISOString()});
    if (error) { cur ? stati.set(r.sis, cur) : stati.delete(r.sis); refresh(r.sis); fail(e.target.closest(".cx"), error); }
    return;
  }
  const dn = e.target.closest(".del-n");
  if (dn && confirm("Eliminare questa nota?")) { const {error} = await sb.from("note").delete().eq("id", dn.dataset.id); if (error) return fail(dn.closest(".cx"), error); drop(notes, dn.dataset.id); refresh(r.sis); }
  const da = e.target.closest(".del-a");
  if (da && confirm("Eliminare questo appuntamento?")) { const {error} = await sb.from("appuntamenti").delete().eq("id", da.dataset.id); if (error) return fail(da.closest(".cx"), error); drop(appts, da.dataset.id); refresh(r.sis); }
  const ic = e.target.closest(".ics");
  if (ic) { const a = (appts.get(r.sis) || []).find(x => x.id === ic.dataset.id); if (a) ics(a, r); }
});
$("det").addEventListener("submit", async e => {
  e.preventDefault();
  const r = F.S[F.sel], f = e.target, b = f.querySelector("button[type=submit]"); if (!r) return;
  b.disabled = true;
  if (f.classList.contains("nf")) {
    const testo = f.testo.value.trim(); if (!testo) { b.disabled = false; return; }
    const {data, error} = await sb.from("note").insert({sis: r.sis, testo, autore_email: me}).select().single();
    b.disabled = false; if (error) return fail(f, error);
    if (!(notes.get(r.sis) || []).some(x => x.id === data.id)) push(notes, r.sis, data);
    f.reset(); refresh(r.sis);
  } else if (f.classList.contains("apf")) {
    const inizio = new Date(`${f.giorno.value}T${f.ora.value}`);
    // la finestra va aperta subito, nel gesto dell'utente, altrimenti il browser la blocca
    const win = window.open("about:blank", "_blank");
    const {data, error} = await sb.from("appuntamenti").insert({sis: r.sis, tipo: f.tipo.value, inizio: inizio.toISOString(), durata_min: +f.durata.value, testo: f.testo.value.trim(), autore_email: me}).select().single();
    b.disabled = false;
    if (error) { win?.close(); return fail(f, error); }
    if (!(appts.get(r.sis) || []).some(x => x.id === data.id)) push(appts, r.sis, data);
    if (win) win.location.href = gcal(data, r);
    refresh(r.sis);
  }
});

/* ---------- prossimi appuntamenti ---------- */
function strip() {
  const el = $("next");
  const up = member ? [...appts.values()].flat().filter(a => new Date(a.inizio).getTime() + a.durata_min * 60000 > Date.now()).sort((a, b) => a.inizio.localeCompare(b.inizio)).slice(0, 6) : [];
  if (!up.length) { el.hidden = true; el.innerHTML = ""; return; }
  el.hidden = false;
  el.innerHTML = `<h2>Prossimi appuntamenti</h2><ol>${up.map(a => { const i = bySis.get(a.sis), r = F.S[i]; return r ? `<li><button type="button" data-i="${i}"><b>${dfmt.format(new Date(a.inizio))}</b><span class="nm">${esc(r.n)}</span><small>${TIPI[a.tipo]} · ${esc(r.m)} · ${esc(who(a.autore_email))}</small></button></li>` : ""; }).join("")}</ol>`;
}
$("next").addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) F.select(+b.dataset.i, "list"); });

/* ---------- accesso ---------- */
const dlg = $("login");
function login() { dlg.querySelector(".msg").textContent = ""; dlg.showModal(); dlg.querySelector("input").focus(); }
dlg.addEventListener("submit", async e => {
  if (e.submitter?.value === "annulla") return;
  e.preventDefault();
  const email = dlg.querySelector("input").value.trim().toLowerCase(), msg = dlg.querySelector(".msg");
  msg.textContent = "Invio in corso…";
  const {error} = await sb.auth.signInWithOtp({email, options: {shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname}});
  msg.textContent = error ? (/signup|not found|not allowed/i.test(error.message) ? "Questa email non è abilitata." : "Non è stato possibile inviare il link: " + error.message)
    : "Fatto: controlla la posta e apri il link da questo browser.";
});
function acct() {
  $("acct").innerHTML = me ? `<span class="me">${esc(who(me) === "Tu" ? me.split("@")[0] : me)}</span><button type="button" class="lnk" id="logout">Esci</button>` : `<button type="button" class="lnk" id="dologin">Accedi</button>`;
}
$("acct").addEventListener("click", async e => {
  if (e.target.id === "dologin") login();
  if (e.target.id === "logout") { await sb.auth.signOut(); }
});

async function load() {
  const [m, n, s, a] = await Promise.all([sb.from("membri").select("email"), sb.from("note").select("*"), sb.from("stati").select("*"), sb.from("appuntamenti").select("*")]);
  member = !m.error && m.data.some(x => x.email === me);
  members = m.data || [];
  notes.clear(); stati.clear(); appts.clear();
  if (member) { n.data.forEach(x => push(notes, x.sis, x)); s.data.forEach(x => stati.set(x.sis, x)); a.data.forEach(x => push(appts, x.sis, x)); }
}
function live() {
  channel?.unsubscribe();
  channel = sb.channel("fragilia")
    .on("postgres_changes", {event: "*", schema: "public", table: "note"}, p => { if (p.eventType === "DELETE") { const k = drop(notes, p.old.id); if (k) refresh(k); } else if (!(notes.get(p.new.sis) || []).some(x => x.id === p.new.id)) { push(notes, p.new.sis, p.new); refresh(p.new.sis); } })
    .on("postgres_changes", {event: "*", schema: "public", table: "stati"}, p => { const k = p.new?.sis || p.old?.sis; p.eventType === "DELETE" ? stati.delete(k) : stati.set(k, p.new); refresh(k); })
    .on("postgres_changes", {event: "*", schema: "public", table: "appuntamenti"}, p => {
      if (p.eventType === "DELETE") { const k = drop(appts, p.old.id); if (k) refresh(k); return; }
      drop(appts, p.new.id); push(appts, p.new.sis, p.new); refresh(p.new.sis);
    })
    .subscribe();
}
async function session(s) {
  me = s?.user?.email?.toLowerCase() || null;
  acct();
  if (me) { await load(); if (member) live(); } else { member = false; channel?.unsubscribe(); channel = null; notes.clear(); stati.clear(); appts.clear(); }
  $("f-x").hidden = !member;
  if (!member) $("f-x").value = "";
  paintAll(); strip();
  if (F.open && F.sel >= 0) H.detail(document.querySelector("#det .cx"), F.S[F.sel]);
}

let started = false;
H.ready = () => {
  bySis = new Map(F.S.map((r, i) => [r.sis, i]));
  if (started) return; started = true;
  sb.auth.onAuthStateChange((ev, s) => { if (["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT"].includes(ev)) setTimeout(() => session(s)); });
};
$("f-x").addEventListener("change", () => F.apply());
acct();
}
