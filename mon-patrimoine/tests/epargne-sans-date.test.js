// L'épargne conseillée : la fin du mois moins le matelas, rien d'autre (demande de Fred, 28/12). Que le jour de la paye soit connu ou non. Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
const { bilan, moisVide, recevoirPartie } = await import("../app/js/calculs/budget.js"), { prudent } = await import("../app/js/calculs/epargne.js");
const L = (id, montant, x = {}) => ({ id, nom: id, montant, etat: "avenir", compte: "cc", ...x }), jour = (j) => new Date(2027, 1, j, 10);
const mois = (x = {}) => ({ ...moisVide("2027-02"), genere: 1, matelas: 15000, comptes: [{ id: "cc", nom: "Compte", solde: 190500 }], charges: [L("Charges", 80700)], revenus: [L("Salaire", 172000)], depenses: [{ id: "c", nom: "Courses", budget: 48000, compte: "cc", ops: [] }], ...x });
const voir = (m, j = 1) => prudent(bilan(m), m, { jour: jour(j) });
test("le jour de la paye ne change pas le total, seulement ce qui est possible tout de suite", () => {
  const b = voir(mois()), c = voir(mois({ revenus: [L("Salaire", 172000, { jour: 2 })] })), d = voir(mois({ revenus: [L("Salaire", 172000, { jour: 28 })] }));
  for (const x of [b, c, d]) { assert.equal(x.fin, 233800); assert.equal(x.epargne, 218800); assert.equal(x.resteAPlacer, 218800); assert.equal(x.maintenant + x.attend, 218800); }
  assert.equal(b.maintenant, 46800); assert.deepEqual(b.paye, { nom: "Salaire", jour: null }); assert.equal(d.maintenant, 48500); assert.deepEqual(d.paye, { nom: "Salaire", jour: 28 }); assert.ok(d.maintenant >= b.maintenant);
});
test("une paye reçue en deux fois : le conseil ne bouge pas", () => {
  const m = mois({ revenus: [L("Salaire", 170000, { jour: 5 })] }), n = recevoirPartie(m, "Salaire", 100000, "p"), avant = voir(m, 6), apres = voir(n, 6); assert.equal(apres.fin, avant.fin); assert.equal(apres.epargne, avant.epargne);
  const fini = recevoirPartie(n, "Salaire", 70000, "q"); assert.equal(voir(fini, 8).fin, avant.fin); assert.equal(voir(fini, 8).epargne, avant.epargne);
});
test("mis de côté puis la paye arrivée : ni alerte « de trop », et le reste jusqu’au matelas est encore possible", () => {
  const m = mois({ revenus: [L("Salaire", 172000, { etat: "passe" })], versements: [{ id: "v", montant: 90100, inclus: false }] }), b = voir(m, 26); assert.equal(b.trop, 0); assert.ok(!b.tot); assert.equal(b.dejaPlace + b.resteAPlacer, b.epargne);
});
test("800 foyers : la fin du mois garde le matelas, et ce qui part aujourd’hui ne met jamais le compte dessous avant la paye", () => {
  let g = 7; const r = (n) => { g = (g * 48271) % 2147483647; return g % n; }; let n = 0;
  for (let i = 0; i < 800; i++) {
    const j = 1 + r(28), m = mois({ matelas: r(50000), comptes: [{ id: "cc", nom: "C", solde: r(500000) }], charges: [L("a", r(120000)), L("b", r(30000), { jour: 1 + r(28) })], revenus: [L("Salaire", 1 + r(300000), r(3) ? { jour: 1 + r(28) } : {})], depenses: [{ id: "c", nom: "Courses", budget: r(90000), compte: "cc", ops: [] }] }), b = voir(m, j);
    if (b.epargne) n++; assert.equal(b.maintenant + b.attend, b.resteAPlacer, `foyer ${i}`); assert.ok(!b.epargne || b.fin - b.epargne >= m.matelas, `foyer ${i} : fin ${b.fin}, épargne ${b.epargne}, matelas ${m.matelas}`);
    const apres = voir({ ...m, versements: [{ id: "v", montant: b.maintenant, inclus: false }] }, j); assert.ok(!b.maintenant || !(apres.trop > 0) && !apres.tot, `foyer ${i} : verser ce qui est proposé n’alerte pas`); assert.ok(apres.maintenant <= 100, `foyer ${i} : encore ${apres.maintenant}`);
  }
  assert.ok(n > 300, `${n} foyers peuvent épargner`);
});
test("un montant à son choix : le conseil reste le même, ce qui reste à mettre suit le choix", () => {
  const b = voir(mois({ voulu: 30000 })); assert.equal(b.epargne, 218800); assert.equal(b.voulu, 30000); assert.equal(b.aMettre, 30000); const c = voir(mois({ voulu: 30000, versements: [{ id: "v", montant: 20000, inclus: false }] })); assert.equal(c.aMettre, 10000); assert.equal(voir(mois()).aMettre, 218800); assert.equal(voir(mois({ voulu: 30000, gel: 10000 })).voulu, undefined);
});
