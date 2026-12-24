// Alertes de budget : un seuil par poste, orange puis rouge, une phrase courte. Chiffres inventés, vérifiés à la main.
import test from "node:test"; import assert from "node:assert/strict";
import { seuilDe, etatPoste, franchi, phrase, aSurveiller, vues, poserSeuil, prevenir } from "../app/js/calculs/alertes.js"; import { moisSuivant, moisVide } from "../app/js/calculs/budget.js";
const o = (montant, date = "2026-12-05", id = `o${montant}${date}`) => ({ id, montant, date }), d = (budget, ops, plus = {}) => ({ id: "d1", nom: "Courses", budget, ops, ...plus }), eur = (c) => `${(c / 100).toFixed(2).replace(".", ",")} €`;

test("80 % au départ : orange pile au seuil, rouge seulement au-dessus du budget", () => {
  assert.equal(etatPoste(d(10000, [o(7999)])).cl, ""); assert.equal(etatPoste(d(10000, [o(8000)])).cl, "orange"); assert.equal(etatPoste(d(10000, [o(10000)])).cl, "orange"); assert.equal(etatPoste(d(10000, [o(10001)])).cl, "rouge");
  assert.equal(etatPoste(d(10000, [])).part, 0); assert.equal(etatPoste(d(null, [o(500)])).cl, "rouge"); assert.equal(etatPoste(d(null, [])).cl, ""); assert.equal(etatPoste(d(10000, [o(-2000)])).niveau, "");
});
test("un seuil choisi, coupé ou abîmé", () => {
  assert.equal(etatPoste(d(10000, [o(5000)], { seuil: 50 })).niveau, "seuil"); assert.equal(etatPoste(d(10000, [o(9900)], { seuil: 0 })).niveau, ""); assert.equal(etatPoste(d(10000, [o(10100)], { seuil: 0 })).niveau, "trop"); for (const s of [undefined, null, "90", 400, -3, 55.5, NaN]) assert.equal(seuilDe({ seuil: s }), 80);
});
test("la phrase arrive quand la dépense fait franchir le seuil, pas aux suivantes", () => {
  const a = o(7000), b = o(1500, "2026-12-06"), c = o(500, "2026-12-07"), e = o(2000, "2026-12-08"); assert.equal(franchi(d(10000, [a]), a), ""); assert.equal(franchi(d(10000, [a, b]), b), "seuil"); assert.equal(franchi(d(10000, [a, b, c]), c), ""); assert.equal(franchi(d(10000, [a, b, c, e]), e), "trop"); const r = o(-3000); assert.equal(franchi(d(10000, [a, b, c, e, r]), r), "");
  assert.equal(phrase(d(10000, [a, b]), eur, 8), "85 % utilisés, reste 15,00 € pour 8 jours"); assert.equal(phrase(d(10000, [a, b, c, e]), eur, 8), "10,00 € de trop"); assert.equal(phrase(d(10000, [o(10000)]), eur, 8), "Le budget est utilisé"); assert.equal(phrase(d(100000, [o(99990)]), eur), "99 % utilisés, reste 0,10 €", "jamais 100 % tant qu’il reste quelque chose");
});
test("la carte : dépassés d’abord, et « J’ai vu » se tait jusqu’au niveau suivant", () => {
  let m = { ...moisVide("2026-12"), depenses: [d(10000, [o(8500)]), { ...d(5000, [o(6000)]), id: "d2", nom: "Loisirs" }, { ...d(9000, []), id: "d3" }] }; assert.deepEqual(aSurveiller(m).map((x) => x.d.id), ["d2", "d1"]); m = vues(m); assert.equal(aSurveiller(m).length, 0); m.depenses[0].ops.push(o(2000)); assert.deepEqual(aSurveiller(m).map((x) => x.niveau), ["trop"]); assert.equal(aSurveiller({ ...m, alertesVues: "x" }).length, 2);
});
test("le seuil se règle pour un poste ou pour tous, et passe au mois suivant", () => {
  const m = { ...moisVide("2026-12"), genere: 1, depenses: [d(10000, [o(8500)]), { ...d(5000, []), id: "d2" }], alertesVues: { d1: "seuil" } }, un = poserSeuil(m, "d1", 60); assert.deepEqual(un.depenses.map((x) => x.seuil), [60, undefined]); assert.deepEqual(poserSeuil(m, "d1", 0, true).depenses.map((x) => x.seuil), [0, 0]);
  const s = moisSuivant(un, "2027-01"); assert.equal(s.depenses[0].seuil, 60); assert.equal(aSurveiller(s).length, 0); assert.equal(s.alertesVues, undefined, "les alertes vues ne suivent pas");
});
test("la notification : le lendemain du franchissement, une fois, sans montant ni poste, avec accord", () => {
  const m = { ...moisVide("2026-12"), genere: 1, depenses: [d(10000, [o(9000, "2026-12-10"), o(500, "2026-12-11"), o(100, "2026-12-02")])] }, E = (r) => ({ mois: { "2026-12": m }, reglages: r }), le = (j, h = 12) => new Date(2026, 11, j, h);
  assert.deepEqual(prevenir(E({}), le(10)), []); const L = prevenir(E({ notifBudget: true }), le(10)); assert.equal(L.length, 1); assert.deepEqual(L[0].quand, new Date(2026, 11, 11, 18, 30)); assert.doesNotMatch(L[0].titre, /\d|€|Courses/); assert.equal(prevenir(E({ notifBudget: true }), le(11, 19)).length, 0, "déjà passée"); assert.equal(prevenir(E({ notifBudget: true }), le(12)).length, 0);
  m.depenses[0].ops.push(o(-8000, "2026-12-10", "r")); assert.equal(prevenir(E({ notifBudget: true }), le(10)).length, 0, "remboursé, plus rien à dire"); m.depenses[0].ops = [o(9900, "2026-12-31")]; assert.equal(prevenir(E({ notifBudget: true }), le(31)).length, 0, "pas dans le mois suivant");
});
