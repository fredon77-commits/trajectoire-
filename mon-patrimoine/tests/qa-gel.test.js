// Geler l'épargne proposée. Chaque attendu est calculé à la main, à part du code.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Bu from "../app/js/calculs/budget.js";
const { bilan, moisVide, moisSuivant, nouvellePhoto, estimation, tenable, parJour } = Bu;
const tenir = new Map(), stock = { getItem: (k) => tenir.get(k) ?? null, setItem: (k, v) => tenir.set(k, v), removeItem: (k) => tenir.delete(k) };
Object.assign(globalThis, { window: { localStorage: stock }, addEventListener() {}, document: { addEventListener() {} } });
const Etat = await import("../app/js/etat.js");
const S = (L, f = (x) => x) => L.reduce((t, x) => t + f(x), 0);

// 1 000 € sur le compte, 1 500 € de paye à venir, 1 200 € de loyer, 730 € de courses prévues : il reste 570 €. Matelas 200 €, donc 370 € conseillés.
const base = (x = {}) => ({ ...moisVide("2026-12"), genere: 1, matelas: 20000, comptes: [{ id: "a", nom: "A", solde: 100000 }], revenus: [{ id: "r", montant: 150000, compte: "a", etat: "avenir" }], charges: [{ id: "l", montant: 120000, compte: "a", etat: "avenir" }], depenses: [{ id: "c", budget: 73000, compte: "a", ops: [] }], ...x });

test("sans gel, rien ne change", () => {
  const b = bilan(base()); assert.equal(b.fin, 57000); assert.equal(b.finApres, 57000); assert.equal(b.epargne, 37000); assert.equal(b.conseil, 37000); assert.equal(b.gel, 0); assert.equal(b.gelReste, 0); assert.equal(b.gelManque, 0); assert.equal(b.parCompte[0].apres, 57000);
});
test("150 € gelés : fin de mois 420 €, et l'épargne est la somme gelée", () => {
  const b = bilan(base({ gel: 15000 })); assert.equal(b.fin, 57000); assert.equal(b.finApres, 42000); assert.equal(b.epargne, 15000); assert.equal(b.conseil, 37000); assert.equal(b.resteAPlacer, 15000); assert.equal(b.gelManque, 0);
  assert.equal(b.parCompte[0].fin, 57000); assert.equal(b.parCompte[0].apres, 42000); assert.equal(b.parMois + b.dejaLa, 15000);
});
test("le montant gelé ne bouge pas quand les dépenses changent, le reste oui", () => {
  const m = base({ gel: 15000 }); m.depenses[0].budget = 93000;                                // 200 € de plus
  const b = bilan(m); assert.equal(b.epargne, 15000); assert.equal(b.finApres, 22000); assert.equal(b.conseil, 17000);
});
test("le mois se dégrade : ce qui manque pour garder la somme gelée", () => {
  const m = base({ gel: 15000 }); m.depenses[0].budget = 118000;                               // il ne reste plus que 120 €
  const b = bilan(m); assert.equal(b.fin, 12000); assert.equal(b.finApres, -3000); assert.equal(b.gelManque, 3000); assert.equal(b.gelPossible, 12000);
  m.depenses[0].budget = 140000; const c = bilan(m); assert.equal(c.fin, -10000); assert.equal(c.gelManque, 25000); assert.equal(c.gelPossible, 0);     // rouge même sans le gel
});
test("un versement fait se déduit du gel, jamais compté deux fois", () => {
  const v = (montant, inclus) => ({ id: "v" + montant, montant, ...(inclus ? { inclus } : {}) });
  const partiel = bilan(base({ gel: 15000, versements: [v(5000)] })); assert.equal(partiel.gelReste, 10000); assert.equal(partiel.finApres, 42000); assert.equal(partiel.resteAPlacer, 10000);
  const tout = bilan(base({ gel: 15000, versements: [v(5000), v(10000)] })); assert.equal(tout.gelReste, 0); assert.equal(tout.finApres, 42000); assert.equal(tout.resteAPlacer, 0);
  const plus = bilan(base({ gel: 15000, versements: [v(20000)] })); assert.equal(plus.gelReste, 0); assert.equal(plus.finApres, 37000);
  // Soldes recopiés après le versement de 50 € : 950 € sur le compte, le reste de fin de mois ne bouge pas.
  const m = nouvellePhoto(base({ gel: 15000, versements: [v(5000)] }), { a: 95000 }), b = bilan(m); assert.equal(m.gel, 15000); assert.equal(b.fin, 52000); assert.equal(b.gelReste, 10000); assert.equal(b.finApres, 42000); assert.equal(b.conseil, 37000);
});
test("par compte : la somme gelée sort du compte le plus rempli, et la somme des comptes égale le reste", () => {
  const m = base({ gel: 40000, comptes: [{ id: "a", solde: 100000 }, { id: "b", solde: 30000 }, { id: "c", solde: 5000 }] });   // fins : 570, 300, 50
  const b = bilan(m); assert.equal(b.fin, 92000); assert.equal(b.finApres, 52000); assert.deepEqual(b.parCompte.map((c) => c.apres), [17000, 30000, 5000]);
  assert.deepEqual(bilan({ ...m, gel: 70000 }).parCompte.map((c) => c.apres), [0, 17000, 5000]);
  assert.deepEqual(estimation(m), { a: 57000, b: 30000, c: 5000 }, "l’argent gelé est encore sur le compte à la fin du mois");
});
test("par compte : ce qui doit couvrir un autre compte n'est pas gelé", () => {
  // Un compte à 500, un à −100, un à 100, et 450 gelés : 100 partent d'abord vers le compte à découvert, donc 400 gelés sur le premier et 50 sur le troisième.
  const m = { ...moisVide("2026-12"), genere: 1, matelas: 0, gel: 45000, comptes: [{ id: "a", personne: "p", solde: 50000 }, { id: "b", personne: "p", solde: -10000 }, { id: "c", personne: "p", solde: 10000 }] }, b = bilan(m);
  assert.deepEqual(b.virements, [{ de: "a", vers: "b", montant: 10000 }]); assert.deepEqual(b.parCompte.map((c) => c.apres), [10000, -10000, 5000]); assert.equal(b.finApres, 5000);
});
test("mille mois au hasard : comptes, reste et versements tombent toujours juste", () => {
  let g = 7; const alea = (n) => { g = (g * 1103515245 + 12345) & 0x7fffffff; return (g >> 8) % n; };
  for (let k = 0; k < 1000; k++) {
    const C = Array.from({ length: 1 + alea(4) }, (_, i) => ({ id: "c" + i, solde: alea(300000) - 60000 })), ou = () => "c" + alea(C.length), gel = alea(3) ? alea(90000) : 0;
    const m = { ...moisVide("2026-12"), genere: 1, matelas: alea(40000), gel, comptes: C, charges: [{ id: "x", montant: alea(90000), compte: ou(), etat: "avenir" }], depenses: [{ id: "d", budget: alea(90000), compte: ou(), ops: [{ id: "o", montant: alea(50000) }] }], versements: alea(2) ? [{ id: "v", montant: alea(60000), ...(alea(2) ? { inclus: true } : {}) }] : [] }, b = bilan(m), sans = bilan({ ...m, gel: undefined });
    const place = S(m.versements, (v) => v.montant), reste = Math.max(0, gel - place);
    assert.equal(S(b.parCompte, (c) => c.fin), b.fin); assert.equal(S(b.parCompte, (c) => c.apres), b.finApres); assert.equal(b.fin, sans.fin); assert.equal(b.finApres, sans.finApres - reste); assert.equal(b.sansDepenser, sans.sansDepenser - reste);
    assert.deepEqual(estimation(m), Object.fromEntries(sans.parCompte.map((c) => [c.id, c.apres]))); assert.equal(S(Object.values(estimation(m)), (x) => x), b.finApres + reste);
  }
});
test("par jour : on ne propose pas de dépenser l'argent gelé", () => {
  const j = new Date(2026, 11, 22), m = base({ gel: 15000 }); m.depenses[0].budget = 118000;   // 1 180 € de courses, 10 jours, il manquerait 30 €
  assert.equal(parJour(bilan({ ...m, gel: 0 }), "2026-12", j), 11800); assert.equal(parJour(bilan(m), "2026-12", j), 11500); assert.equal(tenable(bilan(m), "2026-12", j), 11500);
});
test("geler et dégeler rendent un nouveau mois, un montant sans sens ne change rien", () => {
  const m = base(), g = Bu.geler(m, 15000.4); assert.equal(g.gel, 15000); assert.ok(!("gel" in m)); assert.deepEqual(Bu.degeler(g), m); assert.equal(Bu.geler(g, 9000).gel, 9000);
  for (const faux of [0, -5, NaN, Infinity, null, undefined, "150", 0.2]) assert.equal(Bu.geler(m, faux), m, String(faux));
});
test("150 € gelés et 10 € de reste : la somme est bien sur les comptes, et l'épargne du plan est la somme gelée", () => {
  const m = base({ gel: 15000 }); m.depenses[0].budget = 114000; const b = bilan(m);           // 1 000 + 1 500 − 1 200 − 1 140 = 160 €
  assert.equal(b.finApres, 1000); assert.equal(b.gelManque, 0); assert.equal(b.epargne, 15000); assert.equal(b.finApres + b.dejaPlace + b.gelReste, 16000);
});
test("le gel reste dans son mois, et le parcours Budget ne le voit pas", () => {
  assert.equal(moisSuivant(base({ gel: 15000 }), "2027-01").gel, undefined);
  const e = (gel, parcours = "epargne") => Etat.relire(JSON.stringify({ v: 1, intro: true, parcours, courant: "2026-12", personnes: [], actifs: [], mois: { "2026-12": base({ gel }) } }));
  assert.equal(e(15000).mois["2026-12"].gel, 15000); for (const faux of ["150", -5, 0, null, {}, 1.5e300]) assert.ok(!("gel" in e(faux).mois["2026-12"]), String(faux));
  Etat.remplacer(e(15000)); assert.equal(Etat.B().finApres, 42000); Etat.remplacer(e(15000, "budget")); assert.equal(Etat.B().finApres, 57000); assert.equal(Etat.B().gel, 0);
});
test("un DCA validé et pas encore coché n’est pas parti : « Mettre à jour mes soldes » propose le vrai solde, et valider deux fois ne retire rien", () => {
  const m = base({ gel: null, revenus: [], charges: [], depenses: [] }), o = { dca: { montant: 20000, par: { a: 20000 } } }; assert.equal(bilan(m, o).finApres, 80000, "la fin de mois en tient compte"); assert.deepEqual(Bu.soldesDuJour(m, o), { a: 100000 }, "le solde du jour, non");
  assert.equal(Bu.nonNote(m, { a: 100000 }, [], o).montant, 0, "rien à expliquer"); const n = nouvellePhoto(m, Bu.soldesDuJour(m, o)); assert.equal(n.comptes[0].solde, 100000); assert.equal(bilan(n, o).finApres, 80000);
});
test("« week-end, passe lundi » ne se dit que tant que ce lundi n’est pas passé", () => {
  const m = { cle: "2026-12" }, x = { jour: 5 }; assert.equal(Bu.passeLundi(m, x, new Date(2026, 11, 4, 10)), "week-end, passe lundi 7"); assert.equal(Bu.passeLundi(m, x, new Date(2026, 11, 29, 10)), ""); assert.equal(Bu.passeLundi(m, { jour: 8 }, new Date(2026, 11, 4, 10)), "");
});
