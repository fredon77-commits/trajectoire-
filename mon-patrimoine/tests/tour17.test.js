// Dix-septième tour des testeurs : l'argent qui reste fait monter d'un parcours, le virement de chaque mois se note d'avance, et les mots d'un placement se lisent le jour où on l'ajoute. Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { E, monde, propres } from "./pepite-aide.js";
import * as Et from "../app/js/etat.js"; import { nav, faire } from "../app/js/ui.js"; import { mois } from "../app/js/ecrans/mois.js"; import { moisVide, virementsFixes } from "../app/js/calculs/budget.js";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { chargerTard } = await import("../app/js/services/moteur.js"); await chargerTard();
const nu = (x) => propres(x).replace(/<[^>]+>/g, " ").replace(/[\s\u202f\u00a0]+/g, " ").trim(), fin = () => { nav.feuilles = []; nav.pile = []; }, vue = () => nu(nav.feuilles.filter((x) => !x.sort).at(-1).vue()), saisie = (v) => ({ value: String(v), dataset: {}, classList: { toggle() {} }, closest: () => ({ classList: { toggle() {} } }) });
const ETAPES = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, C = (id, nom, montant, jour, compte = "cc", etat = "avenir") => ({ id, nom, icone: "house", montant, jour, compte, etat });
const base = (cle, p = {}, solde = 30000, le = `${cle}-28`) => ({ ...moisVide(cle), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde, soldeLe: le }], charges: [], depenses: [{ id: "d1", nom: "Courses", budget: 8000, ops: [] }], revenus: [C("r1", "Salaire", 141000, 31)], genere: Date.parse(`${cle}-10T10:00`), etapes: { ...ETAPES }, ...p });
const poser = (L, parcours = "epargne") => { monde("vide", parcours); const T = [L].flat(); Object.assign(E(), { mois: Object.fromEntries(T.map((m) => [m.cle, m])), courant: T[0].cle }); Et.maj(() => {}); return Et.M(); };
const COUPLE = [{ id: "p1", nom: "Pierre", couleur: 0 }, { id: "p7", nom: "Julie", couleur: 1 }, { id: "co", nom: "Commun", couleur: 5, commun: true }], TROIS = (a, b, c) => [["ca", "p1", a], ["cb", "p7", b], ["cj", "co", c]].map(([id, personne, solde]) => ({ id, personne, nom: "Compte courant", solde, soldeLe: "2026-12-28" }));

test("de l’argent qui reste un mois fini et ce mois-ci : le parcours suivant se propose, avec ses chiffres, même quand un palier attend d’être fêté", () => {
  poser([base("2026-12", { revenus: [C("r1", "Salaire", 141000, 5, "cc", "inclus")] }, 90000), base("2026-11", { depenses: [], revenus: [] }, 50000)], "budget"); E().abo = { ...E().abo, actif: false }; const t = nu(mois());
  assert.match(t, /Il te reste de l’argent, ce mois-ci aussi Environ 500 € fin novembre, et 820 € prévus fin décembre\. Le parcours suivant te dit combien tu peux mettre à part/); assert.doesNotMatch(t, /épargne|placement|livret/i);
  Et.maj((e) => { e.mois["2026-12"].comptes[0].solde = 9000; }); assert.doesNotMatch(mois(), /ap-monter/, "un mois juste : rien"); fin();
});

test("la fin des 2 mois offerts se dit aussi quand le mois attend encore son solde", () => {
  poser(base("2026-11", { depenses: [], revenus: [] }, 50000), "epargne"); E().abo = { ...E().abo, actif: false }; E().chemin.cadeau = { le: "2026-09-01T10:00:00.000Z", sorte: "seul", fin: "2026-11-01T10:00:00.000Z" };
  assert.match(nu(mois()), /Décembre attend ton solde.*Tes 2 mois offerts sont terminés Rien n’a été prélevé/); faire("fin-notee", { v: "fini" }); assert.doesNotMatch(nu(mois()), /sont terminés/); fin();
});

test("le virement de chaque mois se retient avant d’être fait, avec son jour, et rien ne bouge avant « C’est fait »", () => {
  poser(base("2026-12", { matelas: 0, comptes: TROIS(200000, 150000, 60000), revenus: [] })); Et.maj((e) => { e.personnes = structuredClone(COUPLE); }); const avant = Et.M().comptes.map((c) => c.solde);
  assert.match(nu(mois()), /Noter un virement entre mes comptes/); faire("virement-neuf"); faire("virement-montant", {}, saisie("850")); faire("virement-de", { v: "ca" }); faire("virement-vers", { v: "cj" }); assert.doesNotMatch(vue(), /Pas encore/); faire("virement-tous"); assert.match(vue(), /Celui de décembre \? Déjà fait Pas encore Quel jour du mois \?/); faire("virement-fait", { v: "0" }); faire("virement-jour", {}, saisie("3")); assert.match(vue(), /Le retenir/); faire("virement-ok", {}, saisie(""));
  assert.deepEqual(Et.M().comptes.map((c) => c.solde), avant); assert.match(nu(mois()), /Mon virement de chaque mois 850 € de Pierre · Compte courant vers Commun · Compte courant , le 3 Ne plus le proposer C’est fait/);
  const v = virementsFixes(E().mois, Et.M())[0]; faire("fixe-ok", { v: v.id }); assert.deepEqual(Et.M().comptes.map((c) => c.solde), [115000, 150000, 145000]); assert.doesNotMatch(nu(mois()), /Mon virement de chaque mois/); assert.equal(Et.M().virementsFaits.at(-1).jour, 3);
  // Le mois d'après, il revient avec son jour, qu'il ait été fait ou seulement retenu.
  const jan = { ...base("2027-01"), comptes: TROIS(1, 1, 1) }; for (const dec of [Et.M(), { ...Et.M(), virementsFaits: [] }]) assert.deepEqual(virementsFixes({ "2026-12": dec, "2027-01": jan }, jan, "2027-01").map((x) => [x.de, x.vers, x.montant, x.jour]), [["ca", "cj", 85000, 3]]);
  const relu = Et.relire(JSON.parse(JSON.stringify(E()))).mois["2026-12"]; assert.deepEqual(relu.fixesNeufs.map((x) => [x.de, x.vers, x.montant, x.jour, x.tous]), [["ca", "cj", 85000, 3, true]], "gardé à la réouverture"); fin();
});

test("« Ne plus le proposer » oublie aussi un virement seulement retenu", () => {
  const m = poser(base("2026-12", { matelas: 0, comptes: TROIS(200000, 150000, 60000), revenus: [], fixesNeufs: [{ id: "f", de: "cb", vers: "cj", montant: 50000, tous: true }] })); assert.equal(virementsFixes(E().mois, m).length, 1); faire("fixe-non", { v: "f", o: "2026-12" }); assert.equal(virementsFixes(E().mois, Et.M()).length, 0); assert.equal("fixesNeufs" in Et.M(), false); fin();
});

test("« J’ai mis de côté » propose le compte de la dernière fois, et les comptes gardent leur place dans « Noter une dépense »", () => {
  poser([base("2026-12", { matelas: 0, comptes: TROIS(200000, 150000, 60000), revenus: [], depenses: [{ id: "d1", nom: "Courses", budget: 8000, compte: "cj", comptes: ["cj"], ops: [] }, { id: "d2", nom: "Sorties", budget: 8000, compte: "cb", comptes: ["cb"], ops: [] }] }), base("2026-11", { comptes: TROIS(1, 1, 1), versements: [{ id: "v", nom: "Livret A", montant: 5000, compte: "cb", date: "2026-11-05", inclus: true }] })]); Et.maj((e) => { e.personnes = structuredClone(COUPLE); });
  faire("mis-neuf"); assert.match(nav.feuilles.at(-1).vue(), /data-a="mis-compte" data-v="cb" aria-pressed="true"/); fin();
  const ordre = () => [...nav.feuilles.at(-1).vue().matchAll(/data-a="op-compte" data-v="(\w+)"/g)].map((x) => x[1]); faire("op-neuve", { v: "d1" }); assert.deepEqual(ordre(), ["ca", "cb", "cj"]); assert.match(nav.feuilles.at(-1).vue(), /data-v="cj" aria-pressed="true"/, "le compte de la catégorie reste proposé"); faire("op-env", { v: "d2" }); assert.deepEqual(ordre(), ["ca", "cb", "cj"]); fin();
});

test("la paye arrivée, un solde plus bas que proposé se dit « de moins », jamais « de plus »", () => {
  poser(base("2026-12", { depenses: [{ id: "d1", nom: "Courses", budget: 24000, ops: [] }], revenus: [C("r1", "Salaire", 164000, 28)] }, 20000, "2026-12-15"), "budget"); faire("soldes", { v: "arrive" }); faire("solde-neuf", { v: "cc" }, saisie("1663")); faire("soldes-ok", {}, saisie("")); assert.match(vue(), /177 € de moins que prévu/); assert.doesNotMatch(vue(), /de plus que prévu/); fin();
});

test("le point le plus bas de chaque compte se lit sous « Jour après jour », sauf dans « Mon budget »", () => {
  const L = { matelas: 0, comptes: TROIS(200000, 150000, 60000), charges: [C("l", "Loyer", 50000, 30, "cj")], depenses: [], revenus: [] }; poser(base("2026-12", structuredClone(L))); Et.maj((e) => { e.personnes = structuredClone(COUPLE); }); const t = nu(mois());
  assert.match(t, /Au plus bas, compte par compte.*Commun · Compte courant, le 30 ≈ 100 €/); assert.match(mois(), /Commun · Compte courant : 600 €, fin de mois 100 €\. Modifier|fin de mois/); poser(base("2026-12", structuredClone(L)), "budget"); assert.doesNotMatch(nu(mois()), /Au plus bas, compte par compte/); fin();
});

test("ajouter un ETF ou un PEA dit d’abord ce que c’est et ce qu’on risque ; une fois la leçon réussie, plus rien", async () => {
  poser(base("2026-12"), "patrimoine"); await import("../app/js/ecrans/patrimoine.js"); for (const [c, dit] of [["etf", /Il suit le plus souvent un indice, quand il monte et quand il baisse\. La leçon, une minute/], ["pea", /Un PEA est une enveloppe.*peut baisser/], ["bitcoin", /tu peux perdre tout ce que tu as mis/]]) { faire("actif-classe", { v: c }); assert.match(vue(), dit); fin(); }
  Et.maj((e) => { e.chemin.justes = { ...e.chemin.justes, mots: "2026-12-20" }; }); faire("actif-classe", { v: "etf" }); assert.doesNotMatch(vue(), /La leçon, une minute/); fin();
});

test("une série de mois arrêtée ne se dit plus au présent, et un habitué choisit son niveau au lieu d’être « Débutant »", async () => {
  const { medailles } = await import("../app/js/ecrans/plus.js"), { motRecompenses, recompenses } = await import("../app/js/ecrans/recompenses.js"); poser(base("2026-12")); E().serie.mois = ["2026-05", "2026-06", "2026-07"]; assert.equal(medailles().suite, 0); E().serie.mois = ["2026-10", "2026-11"]; assert.equal(medailles().suite, 2);
  assert.match(motRecompenses(), /^Ton niveau de départ est à choisir/); assert.match(nu(recompenses()), /Choisis ton niveau de départ/); Et.maj((e) => { e.chemin.depart = "intermediaire"; }); assert.match(motRecompenses(), /^Niveau /); assert.match(nu(recompenses()), /palier \d sur 8 en cours.*Continuer mon palier/); fin();
});

test("la carte qui invite à monter dit la même fin de mois que la page du mois fini : ce qui était prévu et jamais noté est compté", () => {
  poser([base("2026-12", { revenus: [C("r1", "Salaire", 141000, 5, "cc", "inclus")] }, 90000), base("2026-11", { depenses: [{ id: "d1", nom: "Courses", budget: 24000, ops: [{ id: "o", montant: 13000, date: "2026-11-08", inclus: true }] }], revenus: [] }, 145200)], "budget"); E().abo = { ...E().abo, actif: false }; const t = nu(mois());
  assert.match(t, /Environ 1 342 € fin novembre/); Et.maj((e) => { e.courant = "2026-11"; }); assert.match(nu(mois()), /avec les 110 € prévus que tu n’as pas notés/); assert.match(mois(), /data-n="134200"/); fin();
});

test("une fête de palier attend une semaine, pas trois mois, à partir du jour où on l’a vue", async () => {
  const { duJour } = await import("../app/js/calculs/chemin.js"), { LECONS } = await import("../app/js/contenu/lecons.js"), { passage } = await import("../app/js/ecrans/niveaux.js"); poser(base("2026-12")); const L = LECONS.filter((l) => l.palier === "voir").map((l) => l.id), D = Object.fromEntries(L.map((l) => [l, "2026-10-24"]));
  Et.maj((e) => { e.chemin.lues = D; e.chemin.justes = D; }); assert.equal(duJour(E(), "2026-12-28").quoi, "palier", "leçons anciennes, pas franchi aujourd’hui : la fête est neuve"); passage("mois"); assert.equal(E().vus.franchis.voir, "2026-12-28");
  assert.equal(duJour(E(), "2027-01-04").quoi, "palier"); assert.notEqual(duJour(E(), "2027-01-05")?.quoi, "palier"); assert.equal(Et.relire(JSON.parse(JSON.stringify(E()))).vus.franchis.voir, "2026-12-28", "gardé à la réouverture"); fin();
});

test("ce qu’on note amène la leçon qui va avec, et la quête des abonnements demande une réponse pour chacun", async () => {
  const { apprendre } = await import("../app/js/ecrans/apprendre.js"), { passage } = await import("../app/js/ecrans/niveaux.js"); poser(base("2026-12"), "patrimoine"); Et.maj((e) => { e.chemin.depart = "debutant"; e.actifs = [{ id: "x", classe: "livret-a", nom: "Livret A", valeur: 10000 }, { id: "y", classe: "etf", nom: "ETF Exemple", valeur: 10000 }]; });
  assert.match(nu(apprendre()), /La leçon qui va avec « ETF Exemple » Action, obligation, ETF/); Et.maj((e) => { e.chemin.justes = { mots: "2026-12-20" }; }); assert.match(nu(apprendre()), /La leçon qui va avec « Livret A » Les livrets garantis/);
  Et.maj((e) => { e.mois["2026-12"].charges = [C("n", "Netflix", 1399, 5), C("s", "Spotify", 1099, 6)]; }); const { reperer } = await import("../app/js/calculs/abonnements.js"), L = reperer(E()).surs; assert.equal(L.length, 2); assert.equal(passage("mes-abos"), false);
  faire("abo-choix", { v: L[0].cle, o: "garde" }); assert.equal(passage("mes-abos"), false, "un seul ne suffit pas"); faire("abo-choix", { v: L[1].cle, o: "garde" }); assert.equal(passage("mes-abos"), true); fin();
});

test("le compte d’une deuxième personne, pas encore noté, ne fait pas oublier les charges déjà parties du premier", () => {
  poser(base("2026-12", { matelas: 0, comptes: [{ id: "ca", personne: "p1", nom: "Compte courant", solde: 420000, soldeLe: "2026-12-02" }, { id: "cb", personne: "p7", nom: "Compte courant", solde: null }], charges: [C("l", "Crédit", 105000, 8, "ca", "passe"), C("e", "Énergie", 21000, 12, "ca", "passe")], depenses: [{ id: "d1", nom: "Courses", budget: 30000, ops: [] }], revenus: [C("r1", "Salaire", 290000, 5, "ca")] }), "budget"); Et.maj((e) => { e.personnes = structuredClone(COUPLE.slice(0, 2)); });
  const avant = Et.B().finApres; assert.equal(avant, 420000 + 290000 - 126000 - 30000); assert.match(nu(mois()), /Pierre · Compte courant fin de mois : 5 540 €.*2 940 €.*Julie · Compte courant À noter/);
  faire("soldes", { v: "arrive" }); assert.match(nav.feuilles.at(-1).vue(), /value="5[^"]*840"/, "4 200 − 1 050 − 210 + 2 900"); faire("solde-neuf", { v: "cb" }, saisie("0")); faire("soldes-ok", {}, saisie("")); assert.equal(Et.B().finApres, avant, "la fin du mois ne bouge pas"); assert.ok(Et.M().charges.every((c) => c.etat === "inclus")); fin();
});
