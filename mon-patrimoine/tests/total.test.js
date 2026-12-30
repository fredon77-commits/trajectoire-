// « D'où ça vient ? » et les fins de mois : chaque morceau est juste, et leur somme fait exactement le total.
import test from "node:test";
import assert from "node:assert/strict";
import "./date-figee.mjs";
import { bouge, finsDeMois, reperes, versementsDca } from "../app/js/calculs/total.js";
import { possede } from "../app/js/calculs/possede.js";
import { synthese } from "../app/js/calculs/patrimoine.js";
import { somme } from "../app/js/calculs/budget.js";

const JOUR = "2026-12-28", qui = [{ id: "p1", nom: "Alix" }];
const mois = (solde) => ({ "2026-12": { cle: "2026-12", comptes: [{ id: "c1", personne: "p1", nom: "Banque A", solde, soldeLe: JOUR }], charges: [], depenses: [], revenus: [], versements: [] } });
const monde = (actifs, solde, histo) => ({ personnes: qui, actifs, mois: mois(solde), reglages: {}, histo });
const b = (E, cle = "1m") => { const s = possede(E, { jour: JOUR }), r = bouge(E, s, cle); if (r) assert.equal(somme(r.L, (x) => x.v), r.total, "les morceaux font le total, au centime"); return r && { ...r, ...Object.fromEntries(r.L.map((x) => [x.cle, x.v])) }; };
const etf = (o = {}) => ({ id: "a1", nom: "Fonds Alpha", classe: "etf", enveloppe: "pea", quantite: 10, prix: 11000, prixAchat: 10000, depuis: "2026-03-02", maj: JOUR, suivi: [["2026-11-28", 10500]], ops: [{ id: "o1", t: "achat", d: "2026-03-02", q: 10, prix: 10000, montant: 100000 }], ...o });

test("le prix monte et le compte baisse : chacun sa ligne", () => {
  const r = b(monde([etf()], 80000, [{ d: "2026-11-28", net: 105000, brut: 105000, comptes: 100000 }]));
  assert.deepEqual([r.total, r.gagne, r.comptes, r.verse, r.reste], [-15000, 5000, -20000, undefined, undefined]);
});

test("un achat sort du compte et entre dans le placement : le total ne bouge pas à cause de lui", () => {
  const a = etf({ quantite: 12, ops: [...etf().ops, { id: "o2", t: "achat", d: "2026-12-10", q: 2, prix: 10800, montant: 21600 }] });
  const r = b(monde([a], 78400, [{ d: "2026-11-28", net: 105000, brut: 105000, comptes: 100000 }]));
  assert.equal(r.verse, 21600); assert.equal(r.comptes, -21600); assert.equal(r.gagne, 5000 + 2 * 200); assert.equal(r.total, 5400); assert.equal(r.reste, undefined);
});

test("un crédit remboursé et une ligne ajoutée après coup ne sont jamais un gain", () => {
  const credit = { id: "d1", nom: "Prêt Exemple", classe: "credit-conso", valeur: 90000, maj: JOUR }, livret = { id: "l1", nom: "Livret Exemple", classe: "livret-a", valeur: 200000, maj: "2026-12-20" };
  const r = b(monde([etf(), credit, livret], 100000, [{ d: "2026-11-28", net: 5000, brut: 105000, comptes: 100000 }]));
  assert.equal(r.credits, 10000); assert.equal(r.gagne, 5000); assert.equal(r.reste, 200000); assert.equal(r.manquent, 1);
});

test("un dividende versé sur le compte est un gain, et il est sorti du placement", () => {
  const a = etf({ ops: [...etf().ops, { id: "o3", t: "revenu", d: "2026-12-05", montant: 1200 }] }), r = b(monde([a], 101200, [{ d: "2026-11-28", net: 105000, brut: 105000, comptes: 100000 }]));
  assert.deepEqual([r.gagne, r.verse, r.comptes, r.total], [6200, -1200, 1200, 6200]);
});

test("un solde recopié, ou rien qui bouge : pas de fausse explication", () => {
  assert.equal(b(monde([etf({ prix: 10500 })], 100000, [{ d: "2026-11-28", net: 105000, brut: 105000, comptes: 100000 }])), null);
  const r = b(monde([etf({ prix: 10500 })], 100700, [{ d: "2026-11-28", net: 105000, brut: 105000, comptes: 100000 }])); assert.deepEqual(r.L, [{ cle: "comptes", v: 700 }]);
  assert.equal(b(monde([etf()], 80000, [{ d: "2026-11-28", net: 105000, brut: 105000 }])), null, "une vieille photo sans les comptes ne se compare pas");
});

test("les fins de mois : la dernière photo de chaque mois, l'écart avec celle d'avant, et les mois sans photo", () => {
  const E = monde([etf()], 80000, [["2026-07-03", 80000], ["2026-07-30", 90000], ["2026-09-12", 95000], ["2026-11-28", 105000]].map(([d, net]) => ({ d, net, brut: net, comptes: 0 }))), s = possede(E, { jour: JOUR }), L = finsDeMois(E.histo, s, JOUR);
  assert.deepEqual(L.map((x) => [x.cle, x.d, x.v, x.ecart, x.sur]), [["2026-12", JOUR, 190000, 85000, null], ["2026-11", "2026-11-28", 105000, 10000, "2026-09"], ["2026-09", "2026-09-12", 95000, 5000, "2026-07"], ["2026-07", "2026-07-30", 90000, null, null]]);
  const R = reperes(E.histo, s, JOUR); assert.deepEqual([R.haut.d, R.an], [JOUR, null]);
  assert.deepEqual(reperes([{ d: "2025-12-20", net: 300000, brut: 300000, comptes: 0 }, ...E.histo], s, JOUR), { haut: { d: "2025-12-20", v: 300000 }, an: { d: "2025-12-20", v: 300000 } });
});

test("le DCA mois par mois : versé, prévu, et un mois sans DCA compte zéro", () => {
  const p = (...L) => ({ plan: { valide: true, lignes: L.map(([montant, fait, voulu], i) => ({ id: `l${i}`, montant, fait, ...(voulu ? { voulu } : {}) })) } });
  assert.deepEqual(versementsDca({ "2026-12": p([20000, true], [5000, false]) }, JOUR), [], "un seul mois ne se compare pas");
  assert.deepEqual(versementsDca({ "2026-09": p([10000, true]), "2026-10": { plan: null }, "2026-12": p([20000, true, 25000], [5000, false]) }, JOUR), [{ cle: "2026-09", fait: 10000, prevu: 10000 }, { cle: "2026-10", fait: 0, prevu: 0 }, { cle: "2026-11", fait: 0, prevu: 0 }, { cle: "2026-12", fait: 20000, prevu: 30000 }]);
});
