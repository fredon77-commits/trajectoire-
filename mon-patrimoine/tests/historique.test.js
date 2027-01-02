// L'historique : où en étaient le total, un portefeuille ou un placement, et ce qui a bougé de jour en jour. Données inventées.
import "./pepite-aide.js";
import test from "node:test";
import assert from "node:assert/strict";
import { positions, periode } from "../app/js/calculs/performance.js";
import { ouEnEtait, ouEnEtaitTout, connuDes, connuLe, jours, joursTout, paquets, marquants, etatLe } from "../app/js/calculs/historique.js";
import { histoVrai } from "../app/js/calculs/total.js";
import { possede } from "../app/js/calculs/possede.js";

const JOUR = "2026-12-28", mois = (solde) => ({ "2026-12": { cle: "2026-12", comptes: [{ id: "cc", nom: "Banque A", personne: "p1", solde, soldeLe: JOUR }], charges: [], depenses: [], revenus: [], versements: [], virementsFaits: [], etapes: {}, plan: { lignes: [] } } });
const monde = (actifs, solde = 0, histo = []) => ({ personnes: [{ id: "p1", nom: "Alix" }], actifs, mois: mois(solde), histo });
const un = (o = {}) => ({ id: "a1", nom: "ETF Exemple", classe: "etf", enveloppe: "cto", plateforme: "Courtier A", quantite: 10, prix: 11000, maj: JOUR, suivi: [["2026-11-27", 10000], ["2026-12-21", 10900], ["2026-12-24", 10700], ["2026-12-27", 10800]], ops: [{ id: "o1", t: "achat", d: "2026-11-27", q: 10, prix: 10000, montant: 100000 }], ...o });
const deux = (o = {}) => ({ id: "a2", nom: "Société Alpha", classe: "action", enveloppe: "cto", plateforme: "Courtier A", quantite: 2, prix: 5000, maj: JOUR, suivi: [["2026-12-20", 4500], ["2026-12-27", 5200]], ops: [], ...o });
const trouve = (T, c) => T.find((x) => x.cle === c);

test("où j’en étais : la valeur de ce jour-là, le gain depuis, et jamais zéro pour une date inconnue", () => {
  const L = positions(monde([un()])), T = ouEnEtait(L, periode);
  assert.deepEqual([trouve(T, "1j").v, trouve(T, "1j").g], [108000, 2000]); assert.deepEqual([trouve(T, "7j").d, trouve(T, "7j").v, trouve(T, "7j").g], ["2026-12-21", 109000, 1000]);
  assert.deepEqual(trouve(T, "1a"), { cle: "1a", d: "2025-12-28", avant: true }, "pas encore achetée"); assert.equal(trouve(T, "10a").avant, true);
  const K = positions(monde([deux()])), U = ouEnEtait(K, periode); assert.equal(trouve(U, "1m").inconnu, true, "sans date d’achat ni prix : inconnu"); assert.equal(trouve(U, "1m").v, undefined); assert.equal(trouve(U, "7j").v, 9000);
});

test("un livret : de combien il a changé, pas un gain, et seulement depuis qu’il est connu", () => {
  const L = positions(monde([{ id: "l1", nom: "Livret Exemple", classe: "livret-a", valeur: 150000, maj: JOUR, suivi: [["2026-12-20", 100000], ["2026-12-26", 150000]], ops: [{ id: "v", t: "achat", d: "2026-12-26", montant: 50000 }] }]), { vue: "biens" }), T = ouEnEtait(L, periode, { ecart: true });
  assert.deepEqual([trouve(T, "1j").g, trouve(T, "7j").v, trouve(T, "7j").g, trouve(T, "7j").p], [0, 100000, 50000, null]); assert.equal(trouve(T, "1m").inconnu, true);
});

test("de l’argent prêté en plus n’est pas un gain ; un placement qui monte, si", () => {
  const faire = (classe, cout) => positions(monde([{ id: "c1", nom: "Ligne Exemple", classe, valeur: 120000, cout, maj: JOUR, suivi: [["2026-12-20", 100000], ["2026-12-26", 120000]] }]), { vue: "biens" });
  const g = (L, c) => trouve(ouEnEtait(L, periode), c); assert.deepEqual([g(faire("crowdfunding-immo", 120000), "7j").v, g(faire("crowdfunding-immo", 120000), "7j").g], [100000, 0]);
  assert.equal(g(faire("crowdlending", 110000), "7j").g, 20000, "une mise à part de la valeur : la hausse est bien un gain"); assert.equal(g(faire("assurance-vie", 120000), "7j").g, 20000);
});

test("le site dit depuis quand il connaît tout, et quand la prochaine date se remplira", () => {
  const L = positions(monde([un(), deux()])); assert.equal(connuDes(L), "2026-12-20"); assert.equal(connuLe("14j", "2026-12-26"), "2027-01-09"); assert.equal(connuLe("1m", "2026-12-31"), "2027-01-31"); assert.equal(connuLe("3m", "2026-11-30"), "2027-02-28"); assert.equal(connuLe("10a", "2026-12-26"), "2036-12-26");
});

test("jour après jour : les écarts s’additionnent, un achat n’est pas un gain", () => {
  const a = un({ quantite: 12, ops: [{ id: "o1", t: "achat", d: "2026-11-27", q: 10, prix: 10000, montant: 100000 }, { id: "o2", t: "achat", d: "2026-12-24", q: 2, prix: 10700, montant: 21400 }] }), L = positions(monde([a])), J = jours(L);
  assert.deepEqual(J.map((x) => x.d), ["2026-11-27", "2026-12-21", "2026-12-24", "2026-12-27", JOUR]); assert.deepEqual(J.map((x) => x.g), [null, 9000, -2000, 1200, 2400]); assert.deepEqual(J.map((x) => x.m), [null, 9000, 19400, 1200, 2400]); assert.equal(J[3].q, 12); assert.equal(J[1].prix, 10900);
  assert.equal(J.slice(1).reduce((t, x) => t + x.m, J[0].v), L[0].valeur); assert.equal(J.slice(1).reduce((t, x) => t + x.g, 0), L[0].latent, "tous les gains du jour font le gain depuis l’achat");
  for (const par of ["jours", "semaines", "mois", "annees"]) { const P = paquets(J, par), n = P.at(-1); assert.equal(P.reduce((t, x) => t + (x.g || 0), 0), L[0].latent, par); assert.equal(P[0].v, L[0].valeur); assert.equal(n.debut, true); }
  assert.deepEqual(paquets(J, "semaines").map((x) => x.cle), [JOUR, "2026-12-21", "2026-11-23"]); assert.deepEqual(paquets(J, "mois").map((x) => [x.cle, x.g]), [["2026-12", 10600], ["2026-11", null]]);
});

test("les repères : plus haut, plus bas, meilleur et pire jour, et rien avant cinq dates", () => {
  const J = jours(positions(monde([un()]))), R = marquants(J); assert.deepEqual([R.haut.d, R.bas.d, R.mieux.d, R.pire.d], [JOUR, "2026-11-27", JOUR, "2026-12-24"]); assert.equal(marquants(J.slice(1)), null); assert.deepEqual([R.plus, R.moins], [2, 1], "du 27 novembre au 21 décembre, ce n’est pas un jour");
  const P = marquants(J, "prix"); assert.deepEqual([P.haut.prix, P.bas.prix], [11000, 10000]);
});

test("l’état d’un jour : chaque ligne, sa valeur, et la somme fait le total", () => {
  const L = positions(monde([un(), deux(), deux({ id: "a3", nom: "Vega", depuis: "2026-12-26", ops: [{ id: "v", t: "achat", d: "2026-12-26", q: 2, prix: 5000, montant: 10000 }] })])), x = etatLe(L, "2026-12-21");
  assert.deepEqual(x.la.map((y) => [y.p.id, y.v, y.su, y.g]), [["a1", 109000, true, 1000], ["a2", 9000, true, 1000]]); assert.equal(x.total, 118000); assert.deepEqual(x.apres.map((p) => p.id), ["a3"]);
  const tot = etatLe(L, "2026-12-10"); assert.equal(tot.la.find((y) => y.p.id === "a2").su, false, "connue plus tard : son premier montant, et on le dit"); assert.equal(tot.la.find((y) => y.p.id === "a2").v, 9000);
});

test("le total, jour après jour : les écarts font le chemin, et la dernière date est aujourd’hui", () => {
  const E = monde([un()], 50000, [{ d: "2026-12-21", net: 109000, brut: 109000, comptes: 60000, cpt: ["cc"] }, { d: "2026-12-27", net: 108000, brut: 108000, comptes: 55000, cpt: ["cc"] }]), s = possede(E, { jour: JOUR }), H = histoVrai(E, s), L = positions(E, { vue: "biens" }), J = joursTout(H, s, L), T = ouEnEtaitTout(H, s);
  assert.deepEqual(J.map((x) => [x.d, x.v, x.m, x.g]), [["2026-12-21", 169000, null, null], ["2026-12-27", 163000, -6000, -1000], [JOUR, 160000, -3000, 2000]]); assert.deepEqual([trouve(T, "7j").v, trouve(T, "7j").g], [169000, -9000]); assert.equal(trouve(T, "1a").inconnu, true); assert.equal(trouve(T, "1a").v, undefined);
});
