// Aggiunge le strutture a gestione "Diretta" il cui gestore è privato (cooperative, fondazioni, società, enti religiosi),
// dagli elenchi regionali al 28/02/2026 (estratte in dati/dirette-private.json). Salta quelle già presenti con un codice
// più recente: stesso comune e tipologia, e stesso indirizzo o stesso nome. Uso: node scripts/dirette.js
const fs = require("fs"), path = require("path"), { comune, place } = require("./posiziona");
const root = path.join(__dirname, ".."), out = path.join(root, "strutture.json");
const rows = Object.values(JSON.parse(fs.readFileSync(path.join(root, "dati/dirette-private.json"), "utf8")));
const S = JSON.parse(fs.readFileSync(out, "utf8")).filter(r => r.L !== "d");
const clean = s => (s || "").replace(/\s+/g, " ").replace(/\uFFFD/g, "à").trim();
const key = s => clean(s).toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(VIA|CORSO|PIAZZA|VIALE)/, "").replace(/N(?=\d)/g, "");
const tipo = s => /Casa albergo/i.test(s) ? "Casa albergo" : /tutelare/i.test(s) ? "Comunità tutelare non autosufficienti" : /Gruppo appartamento/i.test(s) ? "Gruppo appartamento" : /alloggio/i.test(s) ? "Comunità alloggio" : "Centro sociale polifunzionale";
const area = (s, t) => t === "Comunità tutelare non autosufficienti" ? "Anziani e disabili non autosufficienti" : /disabilit/i.test(s) ? "Disabili adulti" : /mentale/i.test(s) ? "Salute mentale" : "Anziani";
let added = 0;
for (const r of rows) {
  const t = tipo(r.Servizio), m = comune(clean(r.Comune)), ind = clean(r.Indirizzo), n = clean(r.Denominazione);
  const dup = S.find(s => s.m === m && s.t === t && (key(s.ind).startsWith(key(ind).slice(0, 12)) || key(s.n) === key(n)));
  if (dup) { console.log("già presente:", r["Scheda SIS"], n, "→", dup.sis, dup.n); continue; }
  const rec = {
    n, t, a: area(r.Servizio, t), f: /^SEMI/i.test(r["Tipo di servizio"]) ? "Diurno" : "Residenziale", c: "Non indicato", m, p: clean(r.Prov),
    k: +r["Ricet tivit\uFFFD"] || +Object.entries(r).find(([h]) => /^Ricet/.test(h))[1] || 0,
    g: clean(r.Prestatore), gj: clean(r["Forma Giuridica Prestatore"]), tel: clean(r.Telefono).replace(/[^\d]/g, ""), em: clean(r.Email).replace(/\s/g, "").toLowerCase(),
    pec: clean(r["PEC Prestatore"]).replace(/\s/g, "").toLowerCase(), ind, cap: clean(r.Cap), amb: clean(r.Ambito), iva: clean(r["Cod Fisc / P IVA Prestatore"]),
    dp: clean(r["Data provvedimento"]), sis: r["Scheda SIS"], L: "d"
  };
  Object.assign(rec, place(m, S)); S.push(rec); added++;
  console.log("aggiunta:", rec.sis, rec.m, "|", rec.n, "|", rec.t, "|", rec.k, "posti");
}
fs.writeFileSync(out, JSON.stringify(S));
console.log("aggiunte", added, "· totale schede", S.length);
