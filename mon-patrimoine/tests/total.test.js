// « D'où ça vient ? » et les fins de mois : chaque morceau est juste, et leur somme fait exactement le total.
import test from "node:test";
import assert from "node:assert/strict";
import "./date-figee.mjs";
import { bouge, finsDeMois, histoVrai, versementsDca } from "../app/js/calculs/total.js";
import { totalDepuis, periode, positions, PERIODES } from "../app/js/calculs/performance.js";
import { possede } from "../app/js/calculs/possede.js";
import { archiver, synthese } from "../app/js/calculs/patrimoine.js";
import { suivre, valoriser, seauDe } from "../app/js/calculs/mouvements.js";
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
  assert.deepEqual([r.total, r.credits, r.gagne, r.reste, r.manquent], [15000, 10000, 5000, undefined, 0]); assert.deepEqual(r.hors.neuves, [{ id: "l1", nom: "Livret Exemple", v: 200000 }], "compté dès le départ, à son premier montant connu"); assert.equal(r.hors.plus, 200000);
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
  const r = b(monde([etf(), maison, lep], 100000, [{ d: "2026-11-28", net: 25105000, brut: 25105000, comptes: 100000 }])); assert.equal(r.manquent, 0); assert.deepEqual(r.L.map((x) => [x.cle, x.v]), [["gagne", 5000]]); assert.deepEqual(r.hors.neuves.map((x) => x.nom), ["LEP Exemple"]);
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

test("remplir le site en plusieurs jours ne fait pas monter la courbe : un logement et son crédit notés le lendemain comptent dès le départ", () => {
  const maison = { id: "m1", nom: "Maison Exemple", classe: "residence-principale", valeur: 25000000, maj: "2026-12-22", suivi: [["2026-12-22", 25000000]], depuis: "2020-05-01", ops: [{ id: "x", t: "achat", d: "2020-05-01", montant: 20000000 }] }, pret = { id: "d1", nom: "Prêt Exemple", classe: "credit-immo", valeur: 15000000, mensualite: 90000, maj: "2026-12-22" };
  const E = monde([etf({ suivi: [["2026-12-21", 10900]] }), maison, pret], 100000, [{ d: "2026-12-21", net: 109000, brut: 109000, comptes: 100000 }, { d: "2026-12-22", net: 10109000, brut: 25109000, comptes: 100000 }]), s = possede(E, { jour: JOUR }), H = histoVrai(E, s);
  assert.equal(totalDepuis(E.histo, s, "7j").g, 10001000, "sans correction : dix millions de centimes tombés du ciel"); assert.equal(totalDepuis(H, s, "7j").g, 1000, "la hausse du fonds, et rien d'autre"); assert.equal(H[0].plus, H[0].net - 109000); assert.deepEqual(b(E, "7j").L.map((x) => [x.cle, x.v]), [["gagne", 1000]]);
});

test("un crédit pris pour un bien acheté pendant la période : ni l'un ni l'autre n'existait avant", () => {
  const auto = { id: "v1", nom: "Voiture Exemple", classe: "voiture", valeur: 1500000, maj: "2026-12-10", depuis: "2026-12-10", suivi: [["2026-12-10", 1500000]], ops: [{ id: "x", t: "achat", d: "2026-12-10", montant: 1500000 }] }, pret = { id: "d1", nom: "Prêt Exemple", classe: "credit-auto", valeur: 1500000, mensualite: 30000, maj: "2026-12-10" };
  const E = monde([etf({ prix: 10500 }), auto, pret], 100000, [{ d: "2026-11-28", net: 105000, brut: 105000, comptes: 100000 }]), s = possede(E, { jour: JOUR }); assert.equal(totalDepuis(histoVrai(E, s), s, "1m").g, 0);
});

test("le reste d'un crédit se garde jour après jour, et un remboursement se lit sur la courbe", () => {
  let d = { id: "d1", nom: "Prêt Exemple", classe: "credit-conso", valeur: 100000, maj: "2026-11-28" }; d = suivre(d, "2026-11-28"); assert.deepEqual(d.suivi, [["2026-11-28", 100000]]); d = suivre({ ...d, valeur: 40000 }, "2026-12-15"); assert.deepEqual(d.suivi, [["2026-11-28", 100000], ["2026-12-15", 40000]]);
  const E = monde([etf({ prix: 10500 }), d], 40000, [{ d: "2026-11-28", net: 5000, brut: 105000, comptes: 100000 }, { d: "2026-12-20", net: 65000, brut: 105000, comptes: 40000 }]), r = b(E); assert.equal(r, null, "soixante mille de moins sur le compte, autant de moins à rembourser");
  assert.equal(b({ ...E, mois: mois(100000) }).credits, 60000);
});

test("la courbe finit toujours sur le gain écrit au-dessus, sur chaque durée, même quand des frais ont été payés à l'achat", () => {
  const frais = { id: "a3", nom: "Obligation Exemple", classe: "etf", enveloppe: "cto", quantite: 10, prix: 10000, maj: JOUR, suivi: [["2026-10-01", 10000]], ops: [{ id: "o1", t: "achat", d: "2026-09-01", q: 10, prix: 10000, montant: 104000 }] }, E = monde([etf(), frais], 0, []), P = positions(E), faux = [];
  for (const L of [P, [P[0]], [P[1]]]) for (const [c] of PERIODES) { const r = periode(L, c); if (r.g === null || !r.serie.length) continue; if (r.serie.at(-1).g !== r.g) faux.push([L.length, c, r.g, r.serie.at(-1).g]); } assert.deepEqual(faux, []);
  assert.equal(periode([P[1]], "1a").g, -4000); assert.equal(periode([P[1]], "1a").serie[0].g, -4000, "les frais d'achat se voient dès le premier jour");
});

test("achetée avant son premier prix connu, une ligne vaut ce qu'elle a coûté : la courbe ne commence pas par une perte de tout", () => {
  const a = { id: "a4", nom: "Société Alpha", classe: "etf", enveloppe: "cto", quantite: 2, prix: 9000, maj: JOUR, suivi: [["2026-10-01", 9500]], ops: [{ id: "o1", t: "achat", d: "2026-08-01", q: 1, prix: 10000, montant: 10000, auto: true }, { id: "o2", t: "achat", d: "2026-09-01", q: 1, prix: 10000, montant: 10000, auto: true }] }, r = periode(positions(monde([a], 0, [])), "1a");
  assert.equal(r.g, -2000); assert.deepEqual(r.serie.slice(0, 3).map((x) => x.v), [10000, 20000, 19000]); assert.deepEqual([r.serie[0].g, r.serie[2].g], [0, -1000]); assert.ok(r.serie.every((x) => x.g <= 0 && x.g >= -2000)); assert.equal(r.serie.at(-1).g, -2000);
});
