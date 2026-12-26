// L'épargne conseillée quand le jour de la paye n'est pas connu : l'appli le demande avant de donner un montant, et « ça change » compte au plus prudent. Chiffres inventés (essai « d » de l'armée, 26/12/2026).
import test from "node:test"; import assert from "node:assert/strict";
const { bilan, moisVide, recevoirPartie } = await import("../app/js/calculs/budget.js"), { aMettre, prudent } = await import("../app/js/calculs/epargne.js");
const L = (id, montant, x = {}) => ({ id, nom: id, montant, etat: "avenir", compte: "cc", ...x }), jour = (j) => new Date(2027, 1, j, 10);
const mois = (x = {}) => ({ ...moisVide("2027-02"), genere: 1, matelas: 15000, comptes: [{ id: "cc", nom: "Compte", solde: 190500 }], charges: [L("Charges", 80700)], revenus: [L("Salaire", 172000)], depenses: [{ id: "c", nom: "Courses", budget: 48000, compte: "cc", ops: [] }], ...x });
const voir = (m, j = 1) => prudent(bilan(m), m, { jour: jour(j) });
const flou = { jourFlou: true };
test("sans jour de paye : aucun montant, l’appli demande le jour", () => {
  const b = voir(mois()); assert.equal(b.fin, 233800); assert.deepEqual([b.sansJour.nom, b.epargne, b.resteAPlacer, b.maintenant, b.attend, b.trop], ["Salaire", 0, 0, 0, 0, 0]);
  assert.equal(voir(mois({ comptes: [{ id: "cc", nom: "Compte", solde: 1000 }], revenus: [L("Salaire", 100000)] })).sansJour, null, "rien à épargner de toute façon : on ne demande rien");
});
test("« ça change » : la paye est comptée tout à la fin, le matelas reste intact", () => {
  const b = voir(mois({ revenus: [L("Salaire", 172000, flou)] })); assert.equal(b.sansJour, null); assert.ok(b.epargne >= 90100 && b.epargne <= 92000, `${b.epargne}`); assert.ok(233800 - b.epargne - 80700 - 48000 >= 15000 - 2000);
  const c = voir(mois({ revenus: [L("Salaire", 172000, { jour: 2 })] })); assert.equal(c.sansJour, null); assert.ok(c.epargne >= b.epargne, "donner le jour ne baisse jamais le montant");
});
test("deux revenus : le plus gros d’abord, puis l’autre, et un petit ne se demande pas", () => {
  const A = (x, y) => voir(mois({ revenus: [L("Salaire", 162000, x), L("Pension", 130000, y)] }));
  assert.equal(A({}, {}).sansJour.nom, "Salaire"); assert.equal(A({ jour: 27 }, {}).sansJour.nom, "Pension"); const z = A({ jour: 27 }, { jour: 5 }), f = A({ jour: 27 }, flou), g = A(flou, flou); assert.equal(z.sansJour, null); assert.ok(z.epargne >= f.epargne && f.epargne >= g.epargne, `${z.epargne} ${f.epargne} ${g.epargne}`);
  assert.equal(voir(mois({ revenus: [L("Salaire", 172000, { jour: 28 }), L("CAF", 10000)] })).sansJour, null);
});
test("une paye reçue en deux fois garde son jour : le conseil ne bouge pas", () => {
  const m = mois({ revenus: [L("Salaire", 170000, { jour: 5 })] }), n = recevoirPartie(m, "Salaire", 100000, "p"), avant = voir(m, 6), apres = voir(n, 6); assert.equal(apres.sansJour, null); assert.equal(apres.fin, avant.fin);
  const fini = recevoirPartie(n, "Salaire", 70000, "q"); assert.equal(voir(fini, 8).sansJour, null); assert.equal(voir(fini, 8).fin, avant.fin);
});
test("mis de côté puis la paye arrivée : ni alerte « de trop », ni nouveau conseil", () => {
  const m = mois({ revenus: [L("Salaire", 172000, { etat: "passe" })], versements: [{ id: "v", montant: 90100, inclus: false }] }), b = voir(m, 26); assert.equal(b.trop, 0); assert.ok(!b.tot); assert.equal(b.resteAPlacer, 0);
});
test("500 foyers dont la paye change de jour : verser le conseil laisse toujours payer le mois d’après", () => {
  let g = 7; const r = (n) => { g = (g * 48271) % 2147483647; return g % n; }; let n = 0;
  for (let i = 0; i < 500; i++) {
    const m = mois({ matelas: r(50000), comptes: [{ id: "cc", nom: "C", solde: r(500000) }], charges: [L("a", r(120000)), L("b", r(30000), { jour: 1 + r(28) })], revenus: [L("Salaire", 1 + r(300000), flou)], depenses: [{ id: "c", nom: "Courses", budget: r(90000), compte: "cc", ops: [] }] }), b = voir(m, 1 + r(28)), coute = b.charges + b.budgets;
    const apres = b.fin - b.epargne; if (b.epargne) n++; assert.ok(b.epargne === 0 || (apres >= m.matelas - 100 && apres - coute + Math.ceil(b.budgets / 31) >= m.matelas - 100), `foyer ${i}`);
  }
  assert.ok(n > 100, `${n} foyers peuvent épargner`);
});
