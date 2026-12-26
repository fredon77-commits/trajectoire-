// L'épargne conseillée quand le jour de la paye n'est pas connu : jamais l'argent dont le mois d'après a besoin. Chiffres inventés (essai « d » de l'armée, 26/12/2026).
import test from "node:test"; import assert from "node:assert/strict";
const { bilan, moisVide } = await import("../app/js/calculs/budget.js"), { aMettre, prudent } = await import("../app/js/calculs/epargne.js");
const L = (id, montant, x = {}) => ({ id, nom: id, montant, etat: "avenir", compte: "cc", ...x }), jour = (j) => new Date(2027, 1, j, 10);
const mois = (x = {}) => ({ ...moisVide("2027-02"), genere: 1, matelas: 15000, comptes: [{ id: "cc", nom: "Compte", solde: 190500 }], charges: [L("Charges", 80700)], revenus: [L("Salaire", 172000)], depenses: [{ id: "c", nom: "Courses", budget: 48000, compte: "cc", ops: [] }], ...x });
const voir = (m, j = 1) => prudent(bilan(m), m, { jour: jour(j) });
test("sans jour de paye, le conseil laisse de quoi payer le mois d’après en entier", () => {
  const b = voir(mois()); assert.equal(b.fin, 233800); assert.equal(b.epargne, 90100, "2 338 − 150 de matelas − 1 287 pour mars"); assert.deepEqual([b.sansJour.nom, b.sansJour.retenu], ["Salaire", 128700]);
  assert.equal(233800 - b.epargne - 80700 - 48000, 15000, "au pire, la paye de mars arrive à la fin de mars : le matelas est intact");
});
test("avec un petit compte, le conseil est ce que le mois laisse en plus, pas zéro", () => {
  const b = voir(mois({ comptes: [{ id: "cc", nom: "Compte", solde: 40000 }] })); assert.equal(b.epargne, 43300, "1 720 − 1 287"); assert.ok(b.sansJour);
  assert.equal(voir(mois({ comptes: [{ id: "cc", nom: "Compte", solde: 0 }] })).epargne, 28300, "jamais plus que ce qui reste au-dessus du matelas");
});
test("un mois qui coûte plus qu’il ne rapporte : seulement ce qui dépasse un mois entier", () => {
  const m = mois({ revenus: [L("Salaire", 100000)] }), b = voir(m); assert.equal(b.epargne, Math.max(0, 190500 + 100000 - 128700 - 15000 - 128700)); 
});
test("le jour donné, le calcul au jour près reprend la main et rien n’est retenu pour rien", () => {
  const b = voir(mois({ revenus: [L("Salaire", 172000, { jour: 2 })] })); assert.equal(b.sansJour, null); assert.ok(b.epargne > 90100);
  const c = voir(mois({ revenus: [L("Salaire", 172000, { jour: 28 })] })); assert.equal(c.sansJour, null); assert.ok(c.epargne >= 90100 && c.epargne <= 100000, `${c.epargne}`);
});
test("une petite rentrée datée ne fait pas croire que la paye est connue", () => {
  const b = voir(mois({ revenus: [L("Salaire", 172000), L("CAF", 10000, { jour: 5 })] })); assert.equal(b.sansJour.nom, "Salaire"); assert.ok(b.epargne <= 100100);
});
test("mis de côté puis la paye arrivée : ni alerte « de trop », ni nouveau conseil", () => {
  const m = mois({ revenus: [L("Salaire", 172000, { etat: "passe" })], versements: [{ id: "v", montant: 90100, inclus: false }] }), b = voir(m, 26); assert.equal(b.trop, 0); assert.ok(!b.tot); assert.equal(b.resteAPlacer, 0);
});
test("500 foyers sans date : verser le conseil laisse toujours payer le mois d’après, ou ne prend que le surplus du mois", () => {
  let g = 7; const r = (n) => { g = (g * 48271) % 2147483647; return g % n; };
  for (let i = 0; i < 500; i++) {
    const m = mois({ matelas: r(50000), comptes: [{ id: "cc", nom: "C", solde: r(500000) }], charges: [L("a", r(120000)), L("b", r(30000), { jour: 1 + r(28) })], revenus: [L("Salaire", r(300000))], depenses: [{ id: "c", nom: "Courses", budget: r(90000), compte: "cc", ops: [] }] }), b = voir(m, 1 + r(28)), coute = b.charges + b.budgets;
    const apres = b.fin - b.epargne; assert.ok(b.epargne === 0 || apres >= m.matelas - 100, "matelas gardé"); assert.ok(b.epargne === 0 || apres - coute >= m.matelas - 100 || b.epargne <= b.revenus - coute, `foyer ${i}`);
  }
});
