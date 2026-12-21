// Aggiunge le RSA private accreditate (strutture sanitarie, autorizzate e accreditate tramite ASL/Regione)
// da dati/fonti/Strutture-Private-Accreditate.csv a strutture.json. Rieseguibile: sostituisce le righe sanitarie.
// Uso: node scripts/sanitarie.js
const fs = require("fs"), path = require("path"), { comune, place } = require("./posiziona");
const root = path.join(__dirname, ".."), out = path.join(root, "strutture.json");
const rows = fs.readFileSync(path.join(root, "dati/fonti/Strutture-Private-Accreditate.csv"), "utf8").replace(/^\uFEFF/, "")
  .split(/\r?\n/).filter(Boolean).map(l => l.split(";"));
const H = rows.shift(), R = rows.map(r => Object.fromEntries(H.map((h, i) => [h, (r[i] || "").trim()])));
const S = JSON.parse(fs.readFileSync(out, "utf8")).filter(r => r.L !== "s");
const title = s => s.replace(/\s+/g, " ").trim();
const recs = new Map();
for (const r of R) {
  const dis = /disabili/i.test(r.ATTIVITA), m = comune(r.COMUNE_SEDE_OPERATIVA);
  const parts = [["Residenziale", +r.PL_RES || 0], ["Diurno", +r.PL_SEMIRES || 0]].filter(([, k]) => k);
  for (const [f, k] of parts) {
    // stessa struttura, stessa sede e stesso tipo (es. due moduli RSA): una sola scheda, posti sommati
    const key = [r.P_IVA, title(r.INDIRIZZO_SEDE_OPERATIVA).toLowerCase().replace(/[^a-z0-9]/g, ""), dis, f].join("|");
    if (recs.has(key)) { recs.get(key).k += k; continue; }
    recs.set(key, {
      n: /^rsa$/i.test(title(r.DENOMINAZIONE_STRUTTURA_OPERATIVA)) ? title(r.DENOMINAZIONE_GESTORE) + " – RSA" : title(r.DENOMINAZIONE_STRUTTURA_OPERATIVA), t: f === "Diurno" ? (dis ? "Centro diurno disabili (RSA)" : "Centro diurno anziani (RSA)") : (dis ? "RSA disabili" : "RSA anziani"),
      a: dis ? "Disabili adulti" : "Anziani e disabili non autosufficienti", f, c: "Accreditata", m, p: r.PROVINCIA, k,
      g: title(r.DENOMINAZIONE_GESTORE), gj: "", tel: "", em: "", pec: "", ind: title(r.INDIRIZZO_SEDE_OPERATIVA), cap: "",
      amb: `ASL ${r.ASL} · ${r.DISTRETTO}`, iva: r.P_IVA.padStart(11, "0"), dp: "",
      sis: `RSA-${r.CODICE_ASL}-${dis ? "D" : "A"}${r.ID}${f === "Diurno" ? "-CD" : ""}`, L: "s",
      dem: +r.RSA_DEMENZE || 0
    });
  }
}
for (const r of recs.values()) { if (!r.dem) delete r.dem; Object.assign(r, place(r.m, S)); S.push(r); }
fs.writeFileSync(out, JSON.stringify(S));
console.log("RSA aggiunte:", recs.size, "· totale schede:", S.length);
