// « D'où ça vient ? » et les fins de mois : chaque morceau est juste, et leur somme fait exactement le total.
import test from "node:test";
import assert from "node:assert/strict";
import "./date-figee.mjs";
import { bouge, finsDeMois, reperes, versementsDca } from "../app/js/calculs/total.js";
import { possede } from "../app/js/calculs/possede.js";
import { archiver, synthese } from "../app/js/calculs/patrimoine.js";
import { valoriser, seauDe } from "../app/js/calculs/mouvements.js";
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
  assert.equal(r.credits, 10000); assert.equal(r.gagne, 5000); assert.equal(r.neuve, 200000); assert.equal(r.L.find((x) => x.cle === "neuve").nom, "Livret Exemple"); assert.equal(r.reste, undefined); assert.equal(r.manquent, 0);
});

test("un dividende versé sur le compte a sa ligne à lui, une seule fois, que le prix ait été revu ou non", () => {
  const a = etf({ ops: [...etf().ops, { id: "o3", t: "revenu", d: "2026-12-05", montant: 1200 }] }), r = b(monde([a], 101200, [{ d: "2026-11-28", net: 105000, brut: 105000, comptes: 100000 }]));
  assert.deepEqual([r.gagne, r.revenus, r.verse, r.comptes, r.total], [5000, 1200, undefined, undefined, 6200]);
  const vieux = b(monde([{ ...a, prix: 10500, maj: "2026-11-28" }], 101200, [{ d: "2026-11-28", net: 105000, brut: 105000, comptes: 100000 }])), revu = b(monde([{ ...a, prix: 10500 }], 101200, [{ d: "2026-11-28", net: 105000, brut: 105000, comptes: 100000 }])); assert.deepEqual([vieux.revenus, vieux.L.length], [1200, 1]); assert.deepEqual(vieux.L, revu.L);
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

test("une vente gardée chez le courtier, un dividende et deux achats : les versements se lisent, la vente ne se voit pas", () => {
  const a = etf({ id: "a2", nom: "Fonds Beta", enveloppe: "cto", plateforme: "Courtier Exemple", quantite: 9, prix: 10500, maj: "2026-11-28", ops: [...etf().ops, { id: "o2", t: "achat", d: "2026-12-10", q: 2, prix: 10500, montant: 21000 }, { id: "o3", t: "vente", d: "2026-12-12", q: 3, prix: 10500, montant: 31500 }, { id: "o4", t: "revenu", d: "2026-12-14", montant: 850 }] });
  const e = { id: "e1", nom: "Espèces en attente", classe: "especes-titres", enveloppe: "cto", plateforme: "Courtier Exemple", compte: true, valeur: 32350, maj: "2026-12-14", suivi: [["2026-12-12", 31500], ["2026-12-14", 32350]] };
  const r = b(monde([a, e], 79000, [{ d: "2026-11-28", net: 105000, brut: 105000, comptes: 100000 }])); assert.deepEqual([r.gagne, r.revenus, r.verse, r.comptes, r.reste, r.neuve], [undefined, 850, 21000, -21000, undefined, undefined]); assert.equal(r.total, 850);
});

test("une ligne dont la valeur n'a pas bougé n'est pas une ligne qui manque", () => {
  const maison = { id: "m1", nom: "Maison Exemple", classe: "residence-principale", valeur: 25000000, maj: "2026-11-28", suivi: [["2026-11-28", 25000000]] }, lep = { id: "l2", nom: "LEP Exemple", classe: "lep", valeur: 300000, maj: "2026-12-20", suivi: [["2026-12-20", 300000]] };
  const r = b(monde([etf(), maison, lep], 100000, [{ d: "2026-11-28", net: 25105000, brut: 25105000, comptes: 100000 }])); assert.equal(r.manquent, 0); assert.deepEqual(r.L.map((x) => [x.cle, x.v]), [["gagne", 5000], ["neuve", 300000]]);
});

test("un prix revu tous les jours pendant deux ans : jamais une ligne inventée, quel que soit le jour et la période", () => {
  const J = (n) => new Date(Date.UTC(2025, 0, 1) + n * 864e5).toISOString().slice(0, 10); let g = 7; const hasard = () => (g = (g * 16807) % 2147483647) / 2147483647;
  let a = { id: "a1", nom: "Fonds Alpha", classe: "etf", enveloppe: "pea", quantite: 100, prix: 50000, prixAchat: 50000, depuis: J(0), maj: J(0), ops: [{ id: "o1", t: "achat", d: J(0), q: 100, prix: 50000, montant: 5000000 }] }, histo = [], vus = 0, faux = [];
  for (let n = 0; n < 727; n++) {
    const jour = J(n); if (n % 7 === 3) continue; a = n ? valoriser(a, Math.round(a.prix * (0.985 + hasard() * 0.031)), jour) : a; const E = { ...monde([a], 0, histo), mois: {} }, s = possede(E, { jour });
    if (n > 60 && n % 5 === 0) for (const cle of ["1m", "3m", "6m", "an", "1a", "achat"]) { const r = bouge(E, s, cle, { maintenant: Date.parse(`${jour}T12:00:00`) }); if (!r) continue; vus++; if (r.L.length !== 1 || r.L[0].cle !== "gagne") faux.push([jour, cle, r.depuis, JSON.stringify(r.L)]); }
    histo = archiver(histo, s, jour, synthese([a]));
  }
  assert.ok(vus > 500, `${vus} contrôles`); assert.deepEqual(faux.slice(0, 3), []); assert.ok(a.suivi.length < 140, `${a.suivi.length} prix gardés`);
  assert.equal(seauDe("2026-12-20", JOUR), "2026-12-20"); assert.notEqual(seauDe("2026-07-31", JOUR), seauDe("2026-08-01", JOUR), "la fin d'un mois reste, même en milieu de semaine");
});
