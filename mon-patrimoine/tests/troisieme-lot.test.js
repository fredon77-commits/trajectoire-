// Ce que les testeurs ont demandé ensuite : comparer deux mois, savoir qui paie quoi, voir ses rentrées qui changent, et une page de récompenses plus courte.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const X = await import("../app/js/etat.js"), U = await import("../app/js/ui.js"), T = await import("../app/js/calculs/tendances.js"), C = await import("../app/js/calculs/classement.js"), { mesChiffres } = await import("../app/js/ecrans/mes-chiffres.js"), { recompenses } = await import("../app/js/ecrans/recompenses.js"), { somme } = await import("../app/js/calculs/budget.js");
const nu = (s) => String(s).replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " "), lus = () => T.moisLus(X.E, X.auj()), fin = () => { U.nav.feuilles = []; U.nav.pile = []; };
const passe = (cle, f = {}) => ({ cle, comptes: [{ id: "a", personne: "p1", nom: "Banque A", solde: 100000, soldeLe: `${cle}-01` }, { id: "b", personne: "p2", nom: "Banque B", solde: 50000, soldeLe: `${cle}-01` }], charges: [{ id: "c1", nom: "Loyer", montant: 60000, compte: "a", jour: 5 }, { id: "c2", nom: "Internet", montant: 3000, compte: "b", jour: 8 }], depenses: [{ id: "d1", nom: "Courses", icone: "shopping-cart", budget: 30000, compte: "a", ops: [{ id: `${cle}1`, montant: 20000, date: `${cle}-04` }, { id: `${cle}2`, montant: 10000, date: `${cle}-14`, compte: "b" }] }], revenus: [{ id: "r1", nom: "Paye", montant: f.paye ?? 200000, compte: "a", etat: "inclus" }, { id: "r2", nom: "Paye 2", montant: 100000, compte: "b", etat: "inclus" }], versements: [], virementsFaits: [], releves: [], matelas: 0, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, genere: 1 });

test("la démo a trois mois passés, et sa fin de mois ne change pas", async () => {
  await monde("vide", "epargne"); X.entrerDemo(); const L = lus(); assert.equal(L.length, 4); assert.ok(L.slice(0, 3).every((x) => x.entier && x.complet)); assert.equal(X.bilanDe(X.E.mois[X.E.courant]).fin, 80952);
  for (const m of Object.values(X.E.mois)) for (const d of m.depenses) for (const o of d.ops) { assert.ok(o.date.startsWith(m.cle) && o.date <= X.auj(), `${o.date} dans ${m.cle}`); assert.ok(o.montant > 0); }
  const t = nu(mesChiffres()); for (const s of ["Mois après mois", "Comparer deux mois", "Un mois normal chez toi", "Là où tu vas le plus", "Tes records"]) assert.match(t, new RegExp(s)); X.quitterDemo(); fin();
});
test("deux mois côte à côte : l'écart de chaque catégorie, le plus gros d'abord, et la somme fait le total", async () => {
  await monde("vide", "epargne"); X.entrerDemo(); const [a, b] = lus(), c = T.coteACote(a, b); assert.equal(somme(c.L, (l) => l.d), b.depenses - a.depenses); assert.equal(somme(c.L, (l) => l.b), b.depenses);
  for (let i = 1; i < c.L.length; i++) assert.ok(Math.abs(c.L[i - 1].d) >= Math.abs(c.L[i].d)); assert.equal(T.coteACote(a, a), null); assert.equal(T.coteACote(a, { ...b, entier: false }), null);
  mesChiffres(); U.faire("mc-comparer"); const v = nu(U.nav.feuilles.at(-1).vue()); assert.match(v, /^\s*Octobre et novembre/); assert.match(v, /Tes dépenses 7\d\d € 645 €/); U.faire("mc-avec", { v: a.cle }); assert.match(nu(U.nav.feuilles.at(-1).vue()), /^\s*Septembre et novembre/); X.quitterDemo(); fin();
});
test("qui paie quoi : d'après le compte, rien de perdu, et rien quand on est seul", async () => {
  await monde("vide", "epargne"); X.maj((e) => { e.personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }]; e.mois = { "2026-11": passe("2026-11"), "2026-12": passe("2026-12") }; e.courant = "2026-12"; });
  const Q = T.quiPaie(E(), E().mois["2026-11"], true), x = lus()[0]; assert.deepEqual(Q.P.map((p) => [p.nom, p.recoit, p.charges, p.depenses, p.part]), [["Alix", 200000, 60000, 20000, 86], ["Noa", 100000, 3000, 10000, 14]]); assert.equal(Q.sort, x.charges + x.depenses); assert.equal(Q.recoit, x.entre);
  U.nav.p = {}; assert.match(nu(mesChiffres()), /Qui paie quoi .* Alix 86 € sur 100 € payés Reçoit 2 000 € Paie 800 € Noa 14 € sur 100 € payés Reçoit 1 000 € Paie 130 €/);
  X.maj((e) => { e.personnes = e.personnes.slice(0, 1); }); assert.equal(T.quiPaie(E(), E().mois["2026-11"], true), null); fin();
});
test("ce qui rentre change : la moyenne, le plus petit et le plus gros mois, jamais avec une paye fixe", async () => {
  await monde("vide", "epargne"); const M = (P) => X.maj((e) => { e.personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }]; e.mois = Object.fromEntries(P.map((v, i) => [`2026-0${7 + i}`, passe(`2026-0${7 + i}`, { paye: v })])); e.courant = "2026-12"; });
  M([120000, 180000, 90000]); assert.deepEqual(T.rentrees(lus()), { n: 3, moyenne: 230000, bas: { cle: "2026-09", v: 190000 }, haut: { cle: "2026-08", v: 280000 } }); U.nav.p = {}; assert.match(nu(mesChiffres()), /Ce qui rentre change Sur 3 mois finis En moyenne 2 300 € par mois Ton plus petit mois 1 900 € Septembre Ton plus gros mois 2 800 € Août/);
  M([200000, 200000, 201000]); assert.equal(T.rentrees(lus()), null); M([200000]); assert.equal(T.rentrees(lus()), null); fin();
});
test("un remboursement qui nomme la boutique revient dans la catégorie de l'achat", () => {
  const O = [["2026-12-02", "CB AMAZON MARKETPLACE", -3347], ["2026-12-09", "REMBOURSEMENT AMAZON MARKETPLACE", 3347], ["2026-12-10", "REMBOURSEMENT TROP PERCU", 2000]].map(([date, libelle, montant], i) => ({ id: `l${i}`, date, libelle, montant })), R = C.classer(O, {}), L = R.ops || R;
  assert.equal(L[1].genre, "remboursement"); assert.equal(L[1].poste, L[0].poste); assert.ok(L[1].sur); assert.equal(L[2].genre, "remboursement"); assert.equal(L[2].poste, null);
});
test("Mes récompenses : le coffre et les trois clés d'abord, le reste replié, les badges ouverts à la demande", async () => {
  await monde("simple", "epargne"); const v = recompenses(); assert.equal((v.match(/class="rc-pli"/g) || []).length, 2); assert.equal((v.match(/rc-pli"[^>]* open/g) || []).length, 0); assert.match(nu(v), /Les trois clés.*Mon grade et mes quêtes.*Ton niveau de départ est à choisir.*Choisir mon niveau.*Mes badges/);
  U.faire("badge-tous"); assert.match(recompenses(), /data-k="rc-badges" open/); assert.doesNotMatch(recompenses(), /rc-pli"[^>]* open/); fin();
});
test("une paye qui change : les derniers montants se voient avant de générer, jamais pour une paye fixe", async () => {
  await monde("vide", "epargne"); const { etape } = await import("../app/js/ecrans/etapes.js");
  const rev = (v, x = {}) => ({ id: "s", nom: "Salaire", montant: v, compte: "a", etat: null, jour: 12, ...x });
  X.maj((e) => { e.mois = { "2026-10": { ...passe("2026-10"), revenus: [rev(148000)] }, "2026-11": { ...passe("2026-11"), revenus: [rev(113000)] }, "2026-12": { ...passe("2026-12"), revenus: [rev(113000)], genere: null } }; e.courant = "2026-12"; });
  U.nav.page = "etape"; U.nav.p = { v: "comptes" }; const t = () => nu(etape());
  assert.match(t(), /1 480 € en octobre, 1 130 € en novembre\. Mets le montant de ce mois\./); X.maj((e) => { e.mois["2026-10"].revenus[0].montant = 113000; }); assert.doesNotMatch(t(), /Mets le montant de ce mois/); fin();
});
test("un salaire de l'année tapé à la place du mois : le douzième est proposé, et s'annule ; une taxe annuelle, jamais", async () => {
  await monde("vide", "epargne"); const { etape } = await import("../app/js/ecrans/etapes.js"), sal = (v) => ({ id: "s", nom: "Salaire", montant: v, compte: "a", etat: null, jour: 12 });
  X.maj((e) => { e.mois = { "2026-12": { ...passe("2026-12"), revenus: [sal(1704000)], charges: [{ id: "t", nom: "Taxe foncière", montant: 980000, compte: "a", jour: 15 }], genere: null } }; e.courant = "2026-12"; });
  U.nav.page = "etape"; U.nav.p = { v: "comptes" }; assert.match(nu(etape()), /C’est par an : mettre 1 420 € par mois/); U.faire("montant-an", { l: "revenus", v: "s" }); assert.equal(X.E.mois["2026-12"].revenus[0].montant, 142000); assert.doesNotMatch(nu(etape()), /C’est par an/);
  U.faire("bulle-annuler"); assert.equal(X.E.mois["2026-12"].revenus[0].montant, 1704000); U.nav.p = { v: "charges" }; assert.doesNotMatch(nu(etape()), /C’est par an/); fin();
});
