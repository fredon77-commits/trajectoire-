import test from "node:test";
import assert from "node:assert/strict";
import { finCredit, gainsVentes, eclaircir, carreler } from "../app/js/calculs/fiche.js";
import { patrimoineExemple } from "../app/js/demo-patrimoine.js";
import { positions, periode, portefeuilles, bouclier } from "../app/js/calculs/performance.js";
import { mesurer, synthese } from "../app/js/calculs/patrimoine.js";
import { CLASSES } from "../app/js/contenu/classes.js";

const exemple = (jour = new Date(2026, 5, 15)) => { let n = 0; const E = { personnes: [{ id: "p1" }], actifs: [], histo: [] }; patrimoineExemple(E, () => `i${++n}`, jour); return E; };

test("crédit : la date de fin et les intérêts restants", () => {
  const f = finCredit(1200000, 100000, 0, new Date(2026, 0, 10)); assert.equal(f.mois, 12); assert.equal(f.interets, 0); assert.equal(f.jamais, false);
  const g = finCredit(1000000, 20000, 5, new Date(2026, 0, 10)); assert.equal(g.mois, 57); assert.ok(g.interets > 0 && Math.abs(g.interets - 124000) < 6000, String(g.interets));
  assert.ok(finCredit(10000000, 10000, 5).jamais, "une mensualité sous les intérêts ne rembourse jamais");
  assert.equal(finCredit(500000, null, 3).mois, null, "sans mensualité, aucune date inventée");
});
test("vente : le gain se calcule sur le prix d'achat moyen du moment", () => {
  const ops = [{ id: "a", d: "2026-01-01", t: "achat", q: 10, prix: 1000, montant: 10000 }, { id: "b", d: "2026-02-01", t: "achat", q: 10, prix: 2000, montant: 20000 }, { id: "c", d: "2026-03-01", t: "vente", q: 5, prix: 2500, montant: 12500 }];
  assert.equal(gainsVentes(ops, true).c, 12500 - 5 * 1500);
});
test("vente sans prix d'achat connu : pas de gain inventé", () => {
  assert.equal(gainsVentes([{ id: "a", d: "2026-01-01", t: "achat", q: 10, prix: null, montant: null }, { id: "c", d: "2026-03-01", t: "vente", q: 5, prix: 2500, montant: 12500 }], true).c ?? null, null);
});
test("courbe : allégée sans perdre ni les bouts ni les extrêmes", () => {
  const S = Array.from({ length: 900 }, (_, i) => ({ t: i, v: i === 431 ? 9999 : i === 700 ? -50 : 100 })), L = eclaircir(S);
  assert.ok(L.length < 300); assert.equal(L[0].t, 0); assert.equal(L.at(-1).t, 899); assert.ok(L.some((x) => x.v === 9999) && L.some((x) => x.v === -50));
  assert.ok(L.every((x, i) => !i || x.t > L[i - 1].t), "toujours dans l'ordre du temps");
});
test("météo : les cases remplissent le cadre, sans se chevaucher, à la taille de l'argent", () => {
  const L = [50, 30, 10, 5, 3, 2].map((valeur, i) => ({ id: i, valeur })), R = carreler(L, 100, 70); assert.equal(R.length, 6);
  assert.ok(Math.abs(R.reduce((t, c) => t + c.w * c.h, 0) - 7000) < 0.01);
  for (const c of R) { assert.ok(c.x >= -1e-9 && c.y >= -1e-9 && c.x + c.w <= 100.0001 && c.y + c.h <= 70.0001); assert.ok(Math.abs(c.w * c.h - c.valeur * 70) < 0.01); }
  for (const a of R) for (const b of R) if (a.id < b.id) assert.ok(a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y + 1e-6 || b.y + b.h <= a.y + 1e-6);
});
test("démo : des classes connues, et des montants qui sortent des mouvements", () => {
  const E = exemple(), C = new Set(CLASSES.map((c) => c.id));
  for (const a of E.actifs) { assert.ok(C.has(a.classe), a.classe); assert.ok(mesurer(a).valeur > 0, a.nom); }
  for (const p of positions(E, { vue: "biens" })) if (p.ops.length && p.parts) assert.ok(Math.abs(p.ops.reduce((t, o) => t + (o.t === "achat" ? o.q : o.t === "vente" ? -o.q : 0), 0) - p.quantite) < 1e-6, p.nom);
});
test("démo : toutes les périodes ont une réponse, un livret ne perd jamais", () => {
  for (const jour of [new Date(2026, 0, 1), new Date(2026, 5, 15), new Date(2027, 1, 28), new Date(2028, 1, 29)]) {
    const E = exemple(jour), L = positions(E), t = +new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), 14);
    for (const c of ["1j", "7j", "1m", "1a", "5a", "10a", "achat"]) { const r = periode(L, c, t); assert.notEqual(r.g, null, `${c} le ${jour.toDateString()}`); assert.ok(r.serie.length > 1, c); assert.ok(Math.abs(r.p) < 60, `${c} ${r.p}`); }
    for (const p of L.filter((x) => x.nature === "garanti")) for (const c of ["7j", "1a", "achat"]) assert.ok((periode([p], c, t).g ?? 0) >= 0, `${p.nom} ${c}`);
  }
});
test("démo : le total des portefeuilles est celui des placements, et l'historique suit le net", () => {
  const E = exemple(), L = positions(E), T = L.reduce((t, p) => t + p.valeur, 0), s = synthese(E.actifs);
  assert.equal(portefeuilles(L).reduce((t, x) => t + x.valeur, 0), T); const b = bouclier(L); assert.ok(b.part > 0 && b.part < 100);
  const net = s.net ?? s.brut - s.dette, dernier = E.histo.at(-1); assert.ok(Math.abs(dernier.net - net) / net < 0.03, `${dernier.net} contre ${net}`);
  assert.ok(E.histo.every((x, i) => !i || x.d > E.histo[i - 1].d) && E.histo.every((x) => Number.isInteger(x.net)));
});
