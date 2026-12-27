// Réparer un mois faussé par l'ancienne baguette (page d'essai) : les budgets du mois entier, les lignes en double, et rien d'autre.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
import { bilanDe, maj } from "../app/js/etat.js";
import { prevuVu, resteDe, partsVues, mettreComptes, mettrePart } from "../app/js/calculs/budget.js";
import { reparations, reparer } from "../outils/beta/reparer.js";

const op = (id, montant, compte) => ({ id, montant, compte, note: "Exemple", date: `${M().cle}-05`, avant: true, inclus: true, sig: `${M().cle}-05|-${montant}|EXEMPLE ${id}` });
// Un mois rempli en fin de mois, puis des budgets du mois entier posés par-dessus ce qui était déjà parti.
function fausse() {
  monde("riche", "patrimoine"); const m = M(); m.partiel = `${m.cle}-24`; m.comptes.push({ id: "c2", personne: "p1", nom: "Carte Exemple", solde: 10000 }); const [a, b, c] = m.depenses;
  Object.assign(a, { ops: [op("a1", 21000, "cc"), op("a2", 3000, "c2")] }); m.depenses[0] = mettrePart(mettrePart(mettreComptes({ ...a, budget: null }, ["cc", "c2"]), "cc", 30000), "c2", 30000);
  Object.assign(b, { budget: 4000, ops: [op("b1", 9000, "cc")] }); Object.assign(c, { budget: 20000, ops: [] }); return m;
}
test("un budget du mois entier compté en plus est retrouvé, et corrigé d’un geste", () => {
  fausse(); const R = reparations(M()), avant = bilanDe(M()).finApres; assert.deepEqual(R.budgets.map((x) => [x.nom, x.deja, x.montant, x.total]), [["Courses", 24000, 60000, true], ["Restaurant", 9000, 4000, false]]); assert.equal(prevuVu(M().depenses[0]), 84000);
  maj(() => reparer(E().mois, M().cle, { total: new Set(["d1"]), sans: new Set() })); const d = M().depenses[0]; assert.deepEqual([prevuVu(d), resteDe(d)], [60000, 36000]); assert.equal(Object.values(partsVues(d)).reduce((t, x) => t + x, 0), 60000); assert.equal(bilanDe(M()).finApres, avant + 24000); assert.deepEqual(reparations(M()).budgets.map((x) => x.nom), ["Restaurant"], "corrigé une fois, plus proposé"); assert.equal(prevuVu(M().depenses[1]), 13000);
});
test("les lignes en double sont montrées, cochées seulement quand c’est le même nom", () => {
  fausse(); const m = M(); m.charges.push({ id: "x1", nom: "Loyers", montant: 61000, etat: "avenir", compte: "cc", icone: "receipt" }, { id: "x2", nom: "Mutuelle Exemple", montant: 3000, etat: "avenir", compte: "cc" }); m.revenus.push({ id: "x3", nom: "Paye", montant: 182000, etat: "inclus", compte: "cc" }); m.comptes.push({ id: "c9", personne: "p1", nom: "Compte principal", solde: 50000, neuf: 1 });
  const R = reparations(m); assert.deepEqual(R.doubles.map((x) => [x.nom, x.autre, x.sur]), [["Loyers", "Loyer", true], ["Paye", "Salaire", true], ["Compte principal", "Compte courant", false]]);
  const avant = bilanDe(m).finApres; maj(() => reparer(E().mois, m.cle, { total: new Set(), sans: new Set(["x1", "x3", "c9"]) })); const n = M(); assert.ok(!n.charges.some((x) => x.id === "x1") && n.charges.some((x) => x.id === "x2") && !n.comptes.some((x) => x.id === "c9")); assert.equal(bilanDe(n).finApres, avant + 61000 - 50000); assert.deepEqual(reparations(n).doubles, []);
});
test("un mois juste, ou pas encore lancé, n’est jamais proposé", () => {
  monde("riche", "patrimoine"); assert.deepEqual(reparations(M()), { budgets: [], doubles: [] }); M().genere = null; assert.deepEqual(reparations(M()), { budgets: [], doubles: [] }); assert.deepEqual(reparations(undefined), { budgets: [], doubles: [] });
});
