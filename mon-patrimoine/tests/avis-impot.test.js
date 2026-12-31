// L'avis d'impôt : noté une fois, retiré du patrimoine et de la performance, payé sur un relevé sans être compté deux fois. Données inventées.
import { test } from "node:test"; import assert from "node:assert/strict";
import { lesAvis, avisDe, avisAttendu, noterAvis, retirerAvis, repondreAvis, accorderAvis, paiementsDe, lignesImpot, impotPlaces } from "../app/js/calculs/avis-impot.js";
let n = 0; const id = () => `i${++n}`, F = "foyer1";
const mois = (cle, o = {}) => [cle, { cle, comptes: [], charges: [], depenses: [], revenus: [], releves: [], ...o }];
const etat = (...M) => ({ personnes: [{ id: "foyer1", nom: "Alix" }, { id: "foyer2", nom: "Noa" }], actifs: [{ id: "pea", classe: "etf", nom: "Fonds Alpha", valeur: 500000 }], mois: Object.fromEntries(M), fiscal: { profil: { situation: "celibataire" } } });
const op = (idOp, montant, date, note = "") => ({ id: idOp, montant, date, note }), poste = (ops, nom = "Impôts") => ({ id: "dep", nom, ops });
const dette = (E) => E.actifs.filter((a) => a.classe === "impots-dus").reduce((t, a) => t + a.valeur, 0);
const noter = (E, reste, o = {}) => noterAvis(E, { annee: 2026, foyer: F, reste, places: 0, ...o }, { jour: "2027-07-28", id });

test("le montant noté devient une dette, une seule fois, et se corrige", () => {
  const E = etat(); noter(E, 84000, { places: 12000 }); assert.equal(dette(E), 84000); assert.equal(impotPlaces(E).montant, 12000);
  accorderAvis(E, "2027-07-29"); accorderAvis(E, "2027-07-30"); assert.equal(E.actifs.length, 2); noter(E, 90000); assert.equal(dette(E), 90000); assert.equal(E.actifs.length, 2); assert.equal(lesAvis(E).length, 1);
  retirerAvis(E, 2026, F); assert.equal(E.actifs.length, 1); assert.deepEqual(E.fiscal, { profil: { situation: "celibataire" } });
});
test("payé en une fois : la dette disparaît, l’avis garde la trace", () => {
  const E = etat(); noter(E, 24000); E.mois["2027-09"] = mois("2027-09", { depenses: [poste([op("a", 24000, "2027-09-25", "DGFIP impot sur le revenu")])] })[1];
  accorderAvis(E, "2027-09-26"); assert.equal(dette(E), 0); assert.equal(E.actifs.length, 1); const P = paiementsDe(E, avisDe(E, 2026, F)); assert.equal(P.paye, 24000); assert.equal(P.reste, 0);
});
test("payé en quatre fois : la dette baisse à chaque prélèvement", () => {
  const E = etat(); noter(E, 100000); [["2027-09", 75000], ["2027-10", 50000], ["2027-11", 25000], ["2027-12", 0]].forEach(([c, r], i) => { E.mois[c] = mois(c, { charges: [{ id: `c${i}`, nom: "Impôts", montant: 25000, jour: 25, etat: "passe" }] })[1]; accorderAvis(E, `${c}-26`); assert.equal(dette(E), r, c); });
});
test("une charge prévue mais pas encore passée ne paie rien", () => {
  const E = etat(); noter(E, 24000); E.mois["2027-09"] = mois("2027-09", { charges: [{ id: "c", nom: "Impôts", montant: 24000, jour: 25, etat: "avenir" }] })[1]; accorderAvis(E, "2027-09-10"); assert.equal(dette(E), 24000);
});
test("ni la taxe foncière, ni une amende, ni l’acompte de chaque mois ne paient l’impôt sur le revenu", () => {
  const E = etat(mois("2027-05", { charges: [{ id: "x5", nom: "DGFIP impot", montant: 24000, etat: "passe" }] }), mois("2027-06", { charges: [{ id: "x6", nom: "DGFIP impot", montant: 24000, etat: "passe" }] })); noter(E, 24000);
  E.mois["2027-09"] = mois("2027-09", { depenses: [poste([op("f", 24000, "2027-09-15", "DGFIP taxe fonciere"), op("a", 24000, "2027-09-16", "Tresor public amende")])], charges: [{ id: "x9", nom: "DGFIP impot", montant: 24000, etat: "passe" }] })[1]; accorderAvis(E, "2027-09-26"); assert.equal(dette(E), 24000);
});
test("un montant qui ne colle pas : la question est posée, la réponse est gardée", () => {
  const E = etat(); noter(E, 84000); E.mois["2027-08"] = mois("2027-08", { depenses: [poste([op("z", 31000, "2027-08-20", "DGFIP")])] })[1]; accorderAvis(E, "2027-08-21"); assert.equal(dette(E), 84000);
  const d = paiementsDe(E, avisDe(E, 2026, F)).doutes; assert.equal(d.length, 1); repondreAvis(E, 2026, F, d[0].id, true, "2027-08-21"); assert.equal(dette(E), 53000); repondreAvis(E, 2026, F, d[0].id, false, "2027-08-21"); assert.equal(dette(E), 84000); assert.equal(paiementsDe(E, avisDe(E, 2026, F)).doutes.length, 0);
});
test("un remboursement s’ajoute à ce qu’on te doit, puis disparaît quand il arrive", () => {
  const E = etat(); noter(E, -15000); assert.equal(E.actifs.at(-1).classe, "creance"); assert.equal(E.actifs.at(-1).valeur, 15000);
  E.mois["2027-08"] = mois("2027-08", { revenus: [{ id: "r", nom: "DGFIP remboursement impot", montant: 15000, etat: "passe", jour: 2 }] })[1]; accorderAvis(E, "2027-08-03"); assert.equal(E.actifs.length, 1);
});
test("la dette supprimée ou corrigée à la main n’est pas remise", () => {
  const E = etat(); noter(E, 84000); E.actifs = E.actifs.filter((a) => a.classe !== "impots-dus"); accorderAvis(E, "2027-08-01"); assert.equal(dette(E), 0); accorderAvis(E, "2027-08-02"); assert.equal(dette(E), 0);
  const G = etat(); noter(G, 84000); G.actifs = G.actifs.map((a) => (a.classe === "impots-dus" ? { ...a, valeur: 60000 } : a)); accorderAvis(G, "2027-08-01"); assert.equal(dette(G), 60000); accorderAvis(G, "2027-08-02"); assert.equal(dette(G), 60000);
});
test("deux avis : un paiement ne sert qu’une fois", () => {
  const E = etat(); noterAvis(E, { annee: 2026, foyer: F, reste: 24000 }, { jour: "2027-07-28", id }); noterAvis(E, { annee: 2026, foyer: "foyer2", reste: 24000 }, { jour: "2027-07-28", id }); E.mois["2027-09"] = mois("2027-09", { depenses: [poste([op("a", 24000, "2027-09-25", "Impôts")])] })[1]; accorderAvis(E, "2027-09-26"); assert.equal(dette(E), 24000);
});
test("rien à payer ne crée aucune ligne, et l’avis n’est demandé qu’à son arrivée", () => {
  const E = etat(); noter(E, 0, { places: 5000 }); assert.equal(E.actifs.length, 1); assert.equal(impotPlaces(E).montant, 5000); assert.equal(avisAttendu(2026, "2027-05-02"), false); assert.equal(avisAttendu(2026, "2027-07-25"), true); assert.equal(lignesImpot({ mois: {} }).length, 0);
});
test("à l’écran : noter son avis, le voir sortir du patrimoine et de la performance, puis payer sans double", async () => {
  const { monde, E, M, CLE } = await import("./pepite-aide.js"), U = await import("../app/js/ui.js"), etat = await import("../app/js/etat.js"), I = await import("../app/js/ecrans/impots.js"), V = await import("../app/js/ecrans/patrimoine-vues.js"), P = await import("../app/js/ecrans/patrimoine.js"); globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); document.documentElement.hasAttribute ??= () => false;
  const nu = (x) => String(x).replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " "), page = () => nu(I.impotsPage ? I.impotsPage() : I.impots()), haut = () => nu(U.nav.feuilles.at(-1).vue());
  await monde("riche", "patrimoine"); U.faire("impots", {}); U.faire("im-an", { v: "2026" }); assert.match(page(), /Ton avis arrive fin juillet 2027/); U.faire("im-an", { v: "2025" }); assert.match(page(), /Ton avis 2025 est arrivé/);
  const net = etat.avoir().net, gain = V.gainDesPlacements(etat.avoir())?.g; U.faire("av-noter", {}); assert.match(haut(), /Tu l’as déjà payé/); U.faire("av-paye", { o: "non" }); const el = (value) => ({ value, closest: () => ({ classList: { toggle() {} } }) }); U.faire("av-reste", {}, el("840")); U.faire("av-places", {}, el("120")); U.faire("av-ok", {});
  assert.equal(etat.avoir().net, net - 84000); if (gain !== undefined) assert.equal(V.gainDesPlacements(etat.avoir()).g, gain - 12000); assert.match(page(), /840 € à payer/); assert.match(nu(P.patrimoine()), /après 120 € d’impôt réel/); 
  U.faire("av-noter", {}); U.faire("av-paye", { o: "oui" }); U.faire("av-ok", {}); assert.equal(etat.avoir().net, net, "déjà payé : le compte a déjà bougé"); assert.match(page(), /Tout est payé/);
  U.faire("av-noter", {}); U.faire("av-suppr", {}); assert.equal(etat.avoir().net, net); assert.equal(E().actifs.some((a) => a.avis), false); assert.equal(V.gainDesPlacements(etat.avoir())?.g, gain); U.nav.feuilles = []; U.nav.pile = [];
});
