// L'impôt sur le revenu : les cas des pages officielles et les nôtres, refaits à la main étape par étape.
import test from "node:test";
import assert from "node:assert/strict";
import { impotRevenu, partsDe, deuxCalculs, parPart } from "../app/js/calculs/impot-revenu.js";
import { revenuDe, REVENU } from "../app/js/contenu/fiscalite.js";
import { FISCAL } from "../app/js/contenu/taux.js";
const S = (...L) => L.map((salaires) => ({ salaires })), i = (situation, gens, o = {}) => impotRevenu({ annee: 2025, foyer: { situation, ...o }, gens });

test("le barème des revenus 2025 est le même que dans les taux", () => assert.deepEqual(REVENU[2025].tranches, FISCAL.baremeRevenus2025.valeur.map((t) => [t.jusqua, t.taux])));
test("les exemples de service-public : 30 000 €, 60 000 € à deux, un parent seul avec deux enfants", () => { const T = REVENU[2025].tranches, e = (x) => Math.round(x * 100) / 100; assert.equal(e(parPart(30000, T)), 2103.99); assert.equal(e(parPart(30000, T) * 2), 4207.98); assert.equal(e(parPart(12000, T) * 2.5), 110); });
test("le nombre de parts, famille par famille", () => {
  const B = REVENU[2025], p = (o) => partsDe(o, B).parts; assert.deepEqual([0, 1, 2, 3, 4].map((enfants) => p({ situation: "marie", enfants })), [2, 2.5, 3, 4, 5]); assert.deepEqual([1, 2, 3, 4].map((enfants) => p({ situation: "couple", enfants })), [1.5, 2, 3, 4]);
  assert.deepEqual([1, 2, 3, 4].map((enfants) => p({ situation: "divorce", enfants, isole: true })), [2, 2.5, 3.5, 4.5]); assert.deepEqual([1, 2].map((enfants) => p({ situation: "veuf", enfants })), [2.5, 3]); assert.equal(p({ situation: "marie", alternes: 1 }), 2.25); assert.equal(p({ situation: "divorce", alternes: 1, isole: true }), 1.5); assert.equal(p({ situation: "divorce", alternes: 2, isole: true }), 2);
  const f = (o) => partsDe(o, B).plafond; assert.deepEqual([1, 2, 3].map((enfants) => f({ situation: "pacse", enfants })), [1807, 3614, 7228]); assert.deepEqual([1, 2].map((enfants) => f({ situation: "celibataire", enfants, isole: true })), [4262, 6069]); assert.equal(f({ situation: "divorce", alternes: 1, isole: true }), 2131);
});
const CAS = [
  ["au salaire minimum", "celibataire", S(17716), {}, 0, 11], ["seul, 25 000 €, avec la décote", "celibataire", S(25000), {}, 845, 11], ["seul, 45 000 €", "celibataire", S(45000), {}, 5254, 30], ["seul, 90 000 €", "celibataire", S(90000), {}, 17404, 30],
  ["mariés, 25 000 € chacun", "marie", S(25000, 25000), {}, 2000, 11], ["mariés, un enfant", "marie", S(35000, 25000), { enfants: 1 }, 2511, 11], ["mariés, deux enfants, plafond atteint", "pacse", S(60000, 40000), { enfants: 2 }, 9594, 30], ["mariés, deux enfants, sous le plafond", "marie", S(40000, 25000), { enfants: 2 }, 2304, 11],
  ["trois enfants", "marie", S(45000, 35000), { enfants: 3 }, 2607, 11], ["trois enfants, plafond atteint", "marie", S(100000, 50000), { enfants: 3 }, 19480, 30], ["parent seul, un enfant", "divorce", S(35000), { enfants: 1, isole: true }, 429, 11], ["parent seul, deux enfants, plafond atteint", "celibataire", S(60000), { enfants: 2, isole: true }, 3235, 30],
  ["garde alternée", "marie", S(45000, 35000), { alternes: 1 }, 6904, 30], ["très haut revenu", "celibataire", S(320000), {}, 113974, 45], ["sous 61 €", "celibataire", S(19500), {}, 0, 11],
];
for (const [nom, situation, gens, o, impot, tranche] of CAS) test(`impôt sur les revenus 2025 : ${nom}`, () => { const x = i(situation, gens, o); assert.equal(x.impot, impot); assert.equal(x.tranche, tranche); });
test("sous 61 €, le site dit que l'impôt n'est pas réclamé", () => { assert.equal(i("celibataire", S(19500)).exempte, true); assert.equal(i("celibataire", S(17716)).exempte, false); });
test("retraités : l'abattement de l'âge, puis le plafond du foyer", () => {
  assert.equal(impotRevenu({ annee: 2025, foyer: { situation: "celibataire" }, gens: [{ pensions: 24000, naissance: 1958 }] }).impot, 475); assert.equal(impotRevenu({ annee: 2025, foyer: { situation: "celibataire" }, gens: [{ pensions: 24000 }] }).impot, 701);
  assert.equal(impotRevenu({ annee: 2025, foyer: { situation: "marie" }, gens: [{ pensions: 25000 }, { pensions: 20000 }] }).impot, 1291);
});
test("en couple sans être mariés, chacun déclare : 9 430 € contre 7 808 € mariés", () => { assert.equal(i("couple", S(60000)).impot + i("couple", S(20000)).impot, 9430); assert.equal(i("marie", S(60000, 20000)).impot, 7808); });
test("un versement sur un PER retire sa tranche", () => assert.equal(impotRevenu({ annee: 2025, foyer: { situation: "celibataire" }, gens: S(45000), deductions: 3000 }).impot, 4354));
test("une réduction ne se rembourse pas, un crédit oui", () => {
  const x = impotRevenu({ annee: 2025, foyer: { situation: "marie", enfants: 1 }, gens: S(35000, 25000), reductions: 198, credits: 1750 }); assert.equal(x.solde, 563); const y = impotRevenu({ annee: 2025, foyer: { situation: "divorce", enfants: 1, isole: true }, gens: S(35000), reductions: 594, credits: 500 }); assert.equal(y.impot, 0); assert.equal(y.solde, -500);
});
test("les revenus 2026 : le barème voté, dit comme tel", () => {
  const v = (situation, gens, o = {}) => impotRevenu({ annee: 2026, foyer: { situation, ...o }, gens }).impot; assert.equal(REVENU[2026].vote, true);
  assert.deepEqual([v("celibataire", S(25000)), v("celibataire", S(45000)), v("celibataire", S(90000)), v("marie", S(25000, 25000)), v("marie", S(35000, 25000), { enfants: 1 }), v("marie", S(60000, 40000), { enfants: 2 }), v("marie", S(40000, 25000), { enfants: 2 }), v("marie", S(45000, 35000), { enfants: 3 }), v("marie", S(100000, 50000), { enfants: 3 }), v("divorce", S(35000), { enfants: 1, isole: true }), v("divorce", S(60000), { enfants: 2, isole: true })], [786, 5102, 17252, 1889, 2380, 9211, 2151, 2414, 19017, 330, 2949]);
});
test("une année sans barème reprend le dernier connu et le dit", () => { assert.equal(revenuDe(2027).repris, true); assert.equal(revenuDe(2027).demiPart, 1847); assert.equal(revenuDe(2026).repris, false); });
test("dividendes et intérêts : les deux calculs, côte à côte", () => {
  const d = (t) => Math.round(deuxCalculs({ dividendes: 1000 }, t).bareme * 100) / 100, n = (t) => Math.round(deuxCalculs({ interets: 1000 }, t).bareme * 100) / 100; assert.equal(deuxCalculs({ dividendes: 1000 }, 11).fixe, 314); assert.deepEqual([0, 11, 30, 41].map(d), [186, 244.52, 345.6, 404.12]); assert.deepEqual([11, 30].map(n), [288.52, 465.6]);
});
test("à son compte : micro, versement libératoire et réel", async () => {
  const { aSonCompte } = await import("../app/js/calculs/impot-revenu.js"), un = { situation: "celibataire" }, c = (ca, regime, metier) => ({ compte: { ca, regime, metier } }), v = (foyer, ...gens) => impotRevenu({ annee: 2025, foyer, gens });
  assert.equal(v(un, c(40000, "micro", "liberal")).impot, 1468, "34 % d'abattement"); assert.equal(v(un, c(26400, "reel", "liberal")).impot, 1468, "le même bénéfice, au réel : pas d'abattement");
  assert.deepEqual(["vente", "services", "liberal"].map((m) => aSonCompte({ ca: 10000, metier: m }, 2025).net), [2900, 5000, 6600]); assert.equal(aSonCompte({ ca: 400, metier: "liberal" }, 2025).net, 95, "jamais moins de 305 €"); assert.equal(aSonCompte({ ca: 200 }, 2025).net, 0);
  assert.equal(aSonCompte({ ca: 40000, regime: "libere", metier: "liberal" }, 2025).verse, 880); assert.equal(v(un, c(40000, "libere", "liberal")).impot, 0, "seule, elle a déjà tout payé");
  const D = { situation: "marie" }, x = v(D, { salaires: 35000 }, c(50000, "libere", "liberal")), tout = v(D, { salaires: 35000 }, c(50000, "micro", "liberal")); assert.equal(x.imposable, 64500); assert.equal(x.impot, Math.round((tout.droits - tout.decote) * 31500 / 64500), "le taux de tout le foyer, sur les autres revenus"); assert.ok(x.impot < tout.impot);
  assert.equal(aSonCompte({ ca: 80000, metier: "services" }, 2025).trop, true); assert.equal(aSonCompte({ ca: 80000, metier: "services" }, 2026).trop, false); assert.equal(aSonCompte({ ca: 300000, regime: "reel" }, 2026).trop, false);
});
