// Brut, impôt, net : les exemples des pages officielles refaits sur un patrimoine, puis des centaines de patrimoines tirés au hasard.
import test from "node:test";
import assert from "node:assert/strict";
import { contexte, vendre, detail, parLigne, regimeDe } from "../app/js/calculs/net.js";
import { retraitPea, rachatsAssurance, sortiePer, gainDuRetrait } from "../app/js/calculs/impot-contrat.js";
import { foyers, noterProfil } from "../app/js/calculs/profil.js";
import { trancheEstimee } from "../app/js/calculs/revenus-impot.js";
import { CLASSES } from "../app/js/contenu/classes.js";

const JOUR = "2026-12-28", e = (x) => Math.round(x * 100);
// Un patrimoine : [classe, valeur en euros, prix payé en euros, le reste].
const monde = (L, o = {}) => ({ personnes: [{ id: "p1", nom: "Alix" }, ...(o.deux ? [{ id: "p2", nom: "Noa" }] : [])], actifs: L.map(([classe, v, cout, x = {}], i) => ({ id: `a${i}`, nom: `Ligne ${i}`, classe, valeur: e(v), ...(cout === null || cout === undefined ? {} : { cout: e(cout) }), maj: JOUR, qui: "p1", ...x })), contrats: o.contrats || [], fiscal: o.fiscal, mois: {}, histo: [] });
const contrat = (enveloppe, ouverture, verse, x = {}) => ({ id: `c${enveloppe}${x.plateforme || ""}`, enveloppe, plateforme: "", qui: "p1", ...(ouverture ? { ouverture } : {}), ...(verse === undefined ? {} : { verse: e(verse) }), ...x });
const tout = (E, filtre = () => true) => { const C = contexte(E, { jour: JOUR }); return { C, ...detail(C, C.P.filter(filtre)) }; }, AV = { enveloppe: "assurance-vie" }, PEA = { enveloppe: "pea" }, CTO = { enveloppe: "cto" };

test("assurance vie de plus de 8 ans, tout sorti, une personne seule : 4 595 € d'impôt", () => {
  const E = monde([["unites-de-compte", 60000, 40000, AV]], { contrats: [contrat("assurance-vie", "2017-10-15", 40000)] }), { total } = tout(E); assert.equal(total.impot, e(4595)); assert.equal(total.net, e(55405)); assert.equal(total.gain, e(20000)); assert.deepEqual(total.parts[0].detail, { impot: e(1155), sociaux: e(3440), base: e(20000), abattu: e(4600) });
});
test("le même calcul pour un couple marié : l'abattement double", () => {
  const E = monde([["unites-de-compte", 150000, 100000, AV]], { deux: true, contrats: [contrat("assurance-vie", "2017-10-15", 100000)], fiscal: { profil: { situation: "marie" } } }), { total } = tout(E); assert.equal(total.net, e(138340));
});
test("au-dessus de 150 000 € versés, une partie passe à 12,8 %", () => {
  const [r] = rachatsAssurance([{ gain: e(15000), mur: true, part75: 0.6 }], e(4600)); assert.equal(r.impot, e(1098)); assert.equal(r.sociaux, e(2580));
  const E = monde([["unites-de-compte", 325000, 250000, AV]], { contrats: [contrat("assurance-vie", "2017-10-15", 250000)] }), { total } = tout(E); assert.equal(total.parts[0].detail.impot, Math.round((e(45000) - e(4600)) * 0.075 + e(30000) * 0.128)); // 75 000 € de gain, dont 60 % à 7,5 %
});
test("le fonds euros a déjà payé ses prélèvements sociaux", () => {
  const E = monde([["unites-de-compte", 42000, 30000, AV], ["fonds-euros", 11000, 10000, AV]], { contrats: [contrat("assurance-vie", "2017-10-15", 40000)] }), { total } = tout(E); assert.equal(total.net, e(50306));
});
test("assurance vie de moins de 8 ans, et en perte", () => {
  assert.equal(gainDuRetrait(e(5000), e(24000), e(20000)), 83333); const [r] = rachatsAssurance([{ gain: 83333, mur: false }], 0); assert.equal(r.impot + r.sociaux, e(250));
  const E = monde([["unites-de-compte", 18000, 20000, AV]]), { total } = tout(E); assert.equal(total.impot, 0); assert.equal(total.gain, -e(2000)); assert.equal(total.inconnus.length, 0); // une perte : la date ne change rien, on ne la demande pas
});
test("PEA : 7 440 € après 5 ans, 12 560 € avant, et rien d'inventé sans la date", () => {
  const E = (d) => monde([["etf", 100000, 60000, PEA]], { contrats: [contrat("pea", d, 60000)] }); assert.equal(tout(E("2019-03-01")).total.impot, e(7440)); assert.equal(tout(E("2024-03-01")).total.impot, e(12560)); assert.equal(retraitPea({ retrait: e(20000), valeur: e(100000), verse: e(60000), mur: true }).sociaux, e(1488));
  const x = tout(E(null)).total; assert.equal(x.impot, 0); assert.equal(x.inconnus.length, 1); assert.deepEqual(x.inconnus[0].manque.quoi, ["ouverture"]); assert.equal(x.inconnus[0].impot, null);
});
test("une réponse d'un doigt (« plus de 5 ans ? ») suffit, et un « non » se redemande un an plus tard", () => {
  const E = (x) => monde([["etf", 100000, 60000, PEA]], { contrats: [contrat("pea", null, 60000, x)] }); assert.equal(tout(E({ mur: true, murLe: "2020-01-01" })).total.impot, e(7440)); assert.equal(tout(E({ mur: false, murLe: "2026-06-01" })).total.impot, e(12560)); assert.equal(tout(E({ mur: false, murLe: "2025-06-01" })).total.inconnus.length, 1);
});
test("compte-titres : les pertes se retirent des gains, et l'écart le dit", () => {
  const E = monde([["action", 12000, 10000, { ...CTO, plateforme: "Courtier A" }], ["action", 4000, 5000, { ...CTO, plateforme: "Courtier B" }], ["or-papier", 12000, 10000, { ...CTO, plateforme: "Courtier C" }]]), { total, rangs, effet } = tout(E); assert.equal(total.gain, e(3000)); assert.equal(total.impot, e(942)); assert.deepEqual(rangs.map((r) => r.impot).sort((a, b) => a - b), [0, e(628), e(628)]); assert.equal(effet, -e(314));
});
test("deux assurances vie : l'abattement de l'année ne sert qu'une fois", () => {
  const E = monde([["unites-de-compte", 20000, 14000, { ...AV, plateforme: "Assureur A" }], ["unites-de-compte", 20000, 14000, { ...AV, plateforme: "Assureur B" }]], { contrats: [contrat("assurance-vie", "2015-01-01", 14000, { plateforme: "Assureur A" }), contrat("assurance-vie", "2015-01-01", 14000, { plateforme: "Assureur B" })] }), { total, rangs, effet } = tout(E);
  assert.deepEqual(rangs.map((r) => r.impot), [e(1137), e(1137)]); assert.equal(total.impot, e(2 * 6000 * 0.172 + (12000 - 4600) * 0.075)); assert.equal(effet, e(345));
});
test("un rachat déjà fait cette année a pris sa part d'abattement", () => {
  const E = monde([["unites-de-compte", 20000, 14000, AV]], { contrats: [contrat("assurance-vie", "2015-01-01", 14000, { retraits: [{ id: "r1", d: "2026-05-01", montant: e(9000), gain: e(4600) }] })] }); assert.equal(tout(E).total.impot, e(6000 * 0.247));
});
test("crypto : le gain se compte sur l'ensemble, et rien sous 305 € de ventes", () => {
  const E = monde([["bitcoin", 15000, 3000], ["ethereum", 5000, 2000]]), C = contexte(E, { jour: JOUR }), [a, b] = C.P; assert.equal(vendre(C, [a, b]).impot, e(4710)); assert.equal(vendre(C, [b]).gain, e(5000 - (5000 * 5000) / 20000)); assert.equal(parLigne(C, C.P).get("a1").impot, e(3750 * 0.314));
  const p = tout(monde([["bitcoin", 300, 200]])).total; assert.equal(p.impot, 0); assert.equal(p.parts[0].petit, true); assert.equal(tout(monde([["bitcoin", 310, 210]])).total.impot, e(31.4));
});
test("crypto : chaque vente a pris sa part du prix d'achat total, ce qui reste est taxé sur le vrai gain", () => {
  // 0,1 BTC acheté 30 000 l'unité, vaut 80 000 ; 2 ETH achetés 2 500, valent 1 500. Vendu 0,0035 puis 0,05 BTC. Il reste 6 720 € achetés 4 887 € au sens de la règle : 1 833 € de gain.
  const op = (id, t, d, q, prix) => ({ id, t, d, q, prix: prix * 100, montant: Math.round(q * prix * 100), ...(t === "vente" ? { contre: "euros" } : {}) }), E = monde([]); E.actifs = [
    { id: "b", nom: "Bitcoin", classe: "bitcoin", qui: "p1", quantite: 0.0465, prix: e(80000), prixAchat: e(30000), maj: JOUR, ops: [op("o1", "achat", "2024-01-10", 0.1, 30000), op("o2", "vente", "2026-12-28", 0.0035, 80000), op("o3", "vente", "2026-12-28", 0.05, 80000)] },
    { id: "t", nom: "Ethereum", classe: "ethereum", qui: "p1", quantite: 2, prix: e(1500), prixAchat: e(2500), maj: JOUR, ops: [op("o4", "achat", "2024-01-10", 2, 2500)] }];
  const C = contexte(E, { jour: JOUR }), r = vendre(C, C.P), k = [...C.deja.values()][0].crypto; assert.equal(r.brut, e(6720)); assert.equal(Math.round(k.cout / 100), 4887); assert.equal(Math.round(r.parts[0].gain / 100), 1833); assert.equal(Math.round(r.impot / 100), 575);
});
test("PER : les versements à la tranche, les gains à 31,4 %", () => {
  const c = (t) => monde([["per", 30000, 20000, { enveloppe: "per" }]], { contrats: [contrat("per", null, 20000, t === null ? {} : { tranche: t })] }); assert.equal(tout(c(11)).total.net, e(24660)); assert.equal(tout(c(30)).total.net, e(20860)); assert.deepEqual(tout(c(null)).total.inconnus[0].manque.quoi, ["tranche"]);
  const E = c(null); noterProfil(E, { situation: "celibataire", revenus: [{ annee: 2025, qui: "p1", salaires: e(45000) }] }); assert.deepEqual(trancheEstimee(E, "p1", 2026), { tranche: 30, annee: 2026, sur: false }); assert.equal(tout(E).total.net, e(20860)); // la tranche vient de ses revenus, sans la redemander
  assert.deepEqual(sortiePer({ retrait: e(30000), valeur: e(30000), verse: e(20000), tranche: 30, accident: true }), { gain: e(10000), impot: 0, sociaux: e(1860) });
});
test("épargne salariale, or, objets, logement", () => {
  assert.equal(tout(monde([["pee", 14000, 10000]])).total.net, e(13256)); assert.equal(tout(monde([["or", 10000, 8000]])).total.impot, e(1150)); assert.equal(tout(monde([["montre", 4000, 1000]])).total.impot, 0); assert.equal(tout(monde([["voiture", 9000, 12000]])).total.impot, 0); assert.equal(tout(monde([["residence", 300000, 100000]])).total.impot, 0);
  const x = tout(monde([["locatif", 200000, 150000, { depuis: "2016-01-10" }]])).total; assert.ok(x.impot > 0); assert.equal(x.parts[0].ans, 10); assert.deepEqual(tout(monde([["locatif", 200000, 150000]])).total.inconnus[0].manque, { quoi: ["cout"], actif: "a0", date: true }); assert.equal(tout(monde([["locatif", 100000, 150000]])).total.inconnus.length, 0);
});
test("livrets et comptes : le net est le brut", () => { const x = tout(monde([["livret-a", 10000], ["compte-courant", 500], ["ldds", 100], ["livret-bancaire", 1000], ["pel", 3000]])).total; assert.equal(x.impot, 0); assert.equal(x.net, x.brut); assert.equal(x.inconnus.length, 0); });
test("une ligne dont le prix d'achat manque se dit, et ne bloque pas les autres", () => { const x = tout(monde([["action", 12000, 10000, CTO], ["action", 3000, null, CTO]])).total; assert.equal(x.impot, e(628)); assert.equal(x.inconnus.length, 1); assert.deepEqual(x.inconnus[0].manque, { quoi: ["cout"], actif: "a1" }); assert.equal(x.gain, null); });
test("qui déclare avec qui", () => {
  const E = monde([["livret-a", 1]], { deux: true }); assert.deepEqual(foyers(E).map((f) => [f.gens.length, f.couple, f.sur]), [[1, false, false], [1, false, false]]); noterProfil(E, { situation: "pacse" }); assert.deepEqual(foyers(E).map((f) => [f.gens, f.couple, f.sur]), [[["p1", "p2"], true, true]]); noterProfil(E, { situation: "couple" }); assert.equal(foyers(E).length, 2);
  const X = monde([["action", 12000, 10000, { ...CTO, qui: "p1" }], ["action", 4000, 5000, { ...CTO, qui: "p2" }]], { deux: true }); assert.equal(tout(X).total.impot, e(628)); noterProfil(X, { situation: "marie" }); assert.equal(tout(X).total.impot, e(314)); // les pertes de l'un réduisent les gains de l'autre, dans la même déclaration
});
test("chaque type de bien a sa règle, ou dit qu'il n'en a pas", () => {
  const CONNUS = new Set(["pea", "per", "assurance", "libre", "compte", "logement", "interets", "residence", "inconnu", "sans-contrat", "salariale", "titres", "metaux", "crypto", "pret", "parts", "immobilier", "usage", "objet"]);
  for (const c of Object.values(CLASSES)) { if (c.dette) continue; const { C, total } = tout(monde([[c.id, 10000, 8000, { depuis: "2015-06-01" }]])); assert.ok(CONNUS.has(regimeDe(C.P[0])), c.id); assert.ok(total.impot >= 0 && total.impot <= total.brut, c.id); assert.equal(total.net, total.brut - total.impot); }
});
test("des centaines de patrimoines : les lignes et l'écart font le total, jamais plus d'impôt que d'argent", () => {
  let g = 7; const r = (n) => { g = (g * 48271) % 2147483647; return g % n; }, ids = Object.values(CLASSES).filter((c) => !c.dette).map((c) => c.id), ENV = ["pea", "cto", "assurance-vie", "per"];
  for (let i = 0; i < 400; i++) {
    const n = 1 + r(9), L = Array.from({ length: n }, () => [ids[r(ids.length)], r(90000), r(5) ? r(90000) : null, { qui: r(2) ? "p1" : "p2", plateforme: ["", "Banque A", "Courtier B"][r(3)], ...(r(3) ? { depuis: `20${10 + r(16)}-0${1 + r(9)}-15` } : {}), ...(r(3) ? { enveloppe: ENV[r(4)] } : {}) }]);
    const E = monde(L, { deux: true, contrats: ENV.flatMap((v) => (r(2) && v !== "cto" ? [contrat(v, r(3) ? `20${10 + r(16)}-0${1 + r(9)}-15` : null, r(3) ? r(90000) : undefined, { plateforme: "Banque A", ...(r(2) ? { tranche: [0, 11, 30, 41][r(4)] } : {}) })] : [])), fiscal: r(2) ? { profil: { situation: ["marie", "couple", "celibataire"][r(3)] } } : undefined });
    const { C, total, rangs, effet } = tout(E); assert.equal(somme(rangs, "impot") + effet, total.impot); assert.equal(somme(rangs, "brut"), total.brut); assert.ok(total.impot >= 0 && Number.isInteger(total.impot), `${i}`); for (const x of [total, ...rangs, ...parLigne(C, C.P).values()]) { assert.ok(x.net >= 0 && x.net <= x.brut, `${i} ${JSON.stringify(x).slice(0, 900)}`); }
  }
});
const somme = (L, k) => L.reduce((s, x) => s + x[k], 0);
test("l’or et l’argent physiques : la taxe sur le prix, puis plus rien après 22 ans de détention", async () => {
  const { venteMetal } = await import("../app/js/calculs/impot-vente.js"), jeune = venteMetal({ prix: 1000000, achat: 400000, ans: 21 }), vieux = venteMetal({ prix: 1000000, achat: null, ans: 22 }), sansDate = venteMetal({ prix: 1000000, achat: 400000, ans: null });
  assert.equal(jeune.libre, false); assert.ok(jeune.forfait > 0 && jeune.reel > 0 && jeune.reel < jeune.forfait); assert.equal(vieux.libre, true); assert.equal(vieux.reel, 0); assert.equal(sansDate.libre, false); assert.equal(sansDate.reel, null);
});
