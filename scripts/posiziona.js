// Posizione sulla mappa: centro del comune, poi a spirale finché il punto non è libero
// (come per le strutture già presenti, che stanno a pochi passi dal centro del loro comune).
const m = require("../campania.json");
function cen(d) {
  let A = 0, X = 0, Y = 0;
  for (const ring of d.split("M").filter(Boolean)) {
    const p = ring.replace(/Z/g, "").split("L").map(q => q.split(",").map(Number));
    for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, e] = p[(i + 1) % p.length], f = a * e - c * b; A += f; X += (a + c) * f; Y += (b + e) * f; }
  }
  return [X / (3 * A), Y / (3 * A)];
}
const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]/g, "");
const C = {}, NAME = {};
m.cn.forEach((n, i) => { C[norm(n)] = cen(m.comuni[i]); NAME[norm(n)] = n; });
function comune(n) { const k = norm(n); if (!C[k]) throw new Error("Comune non trovato sulla mappa: " + n); return NAME[k]; }
function place(name, taken) {
  const [cx, cy] = C[norm(name)];
  for (let j = 1; j < 400; j++) {
    const r = 1.2 * Math.sqrt(j), a = j * 2.39996;
    const x = +(cx + r * Math.cos(a)).toFixed(1), y = +(cy + r * Math.sin(a)).toFixed(1);
    if (taken.every(t => Math.hypot(t.x - x, t.y - y) >= 2.6)) return { x, y };
  }
  return { x: +cx.toFixed(1), y: +cy.toFixed(1) };
}
module.exports = { comune, place };
