// Neuvième tour des débutants simulés. Données inventées.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
import { E, M, monde, propres } from "./pepite-aide.js";
import { leMois } from "../app/js/calculs/en-vrac.js"; import { dormeurs, tombe } from "../app/js/calculs/rythme.js";
const U = await import("../app/js/ui.js"), Etat = await import("../app/js/etat.js"), Mois = await import("../app/js/ecrans/mois.js"), Et = await import("../app/js/ecrans/etapes.js"), Budget = await import("../app/js/calculs/budget.js");
await import("../app/js/ecrans/traite.js"); await import("../app/js/ecrans/accueil.js"); await (await import("../app/js/services/moteur.js")).chargerFiches();
mock.timers.enable({ apis: ["Date"], now: new Date("2026-09-10T10:00:00") });
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= () => 0; globalThis.scrollY ??= 0; const tm = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = tm(...a); t?.unref?.(); return t; };
const { faire, nav } = U, le = (a, m, j) => mock.timers.setTime(+new Date(a, m - 1, j, 10)), net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), scrollIntoView() {} });
const feuille = () => net(nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || ""), mois = () => net(Mois.mois()), fin = () => Etat.B().finApres;
const R = (id, nom, montant, jour, x = {}) => ({ id, nom, icone: "banknote", montant, compte: "cc", ...(jour ? { jour } : {}), etat: "avenir", ...x }), D = (id, nom, budget, ops = []) => ({ id, nom, icone: "tag", budget, ops, compte: "cc" });
const M0 = (cle, x = {}) => ({ cle, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 74200, soldeLe: `${cle}-10` }], charges: [], depenses: [], revenus: [], versements: [], virementsFaits: [], virementsGeles: [], releves: [], matelas: 0, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, genere: +new Date(`${cle}-10T10:00:00`), ...x });
const poser = (L, parcours = "budget") => { monde("vide", parcours); E().mois = Object.fromEntries(L.map((x) => [x.cle, x])); E().courant = L.at(-1).cle; nav.page = "mois"; nav.p = {}; nav.pile = []; nav.feuilles = []; U.taire(); };
const finir = () => { nav.feuilles = []; nav.pile = []; }, lire = (t, x = {}) => leMois(t, { cle: "2026-09", ici: 12, jours: 19, dernier: 30, ...x });

test("une taxe datée d’un autre mois attend son mois, et ne compte pas ici", () => {
  for (const t of ["taxe foncière 864 le 15 octobre", "taxe foncière 864 en octobre", "taxe foncière 864 par an, le 15/10".replace(",", ""), "864 € de taxe foncière le 15 octobre"]) { const [x] = lire(t).lignes; assert.deepEqual([x.nom, x.montant, x.tous, x.duMois], ["Taxe foncière", 86400, 12, "2026-10"], t); }
  assert.equal(lire("assurance moto 220 par an en mars").lignes[0].duMois, "2027-03"); assert.deepEqual(lire("taxe foncière 864 par an").reste, ["taxe foncière 864 par an"], "sans mois, on demande");
  le(2026, 9, 3); poser([M0("2026-09", { etapes: {}, genere: null })]); faire("traite-ouvrir"); faire("traite", {}, el("1240 sur mon compte, loyer 495 le 5, taxe foncière 864 le 15 octobre, courses 200, le reste du mois"));
  assert.match(feuille(), /Taxe foncière le 15 octobre, une fois par an : pas compté en septembre/); faire("traite", {}, el("1240 sur mon compte, loyer 495 le 5, taxe foncière 864 le 15 octobre")); faire("traite-ok", {}, el());
  assert.deepEqual(M().charges.map((c) => c.nom), ["Loyer"]); assert.equal(fin(), 74500); const [y] = dormeurs(M(), "charges"); assert.equal(tombe(y, "2026-10"), true); assert.equal(tombe(y, "2026-09"), false);
  Object.assign(M(), { genere: +new Date("2026-09-03T10:00:00"), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 } }); assert.match(mois(), /Taxe foncière en octobre · une fois par an/); assert.deepEqual(Budget.moisSuivant(M(), "2026-10").charges.map((c) => [c.nom, c.montant]), [["Loyer", 49500], ["Taxe foncière", 86400]]);
  assert.equal(Budget.moisSuivant(Budget.moisSuivant(M(), "2026-10"), "2026-11").charges.length, 1, "une seule fois dans l’année"); finir();
});

test("une ligne d’un autre mois, sans savoir si elle revient, se montre et ne se compte pas", () => {
  const V = lire("cadeau 50 le 3 octobre, loyer 495 le 5"); assert.deepEqual(V.lignes.map((x) => x.nom), ["Loyer"]); assert.deepEqual(V.ailleurs, [{ nom: "Cadeau", montant: 5000, mois: 10 }]); assert.equal(lire("loyer 495 le 5 septembre").lignes[0].jour, 5, "le mois en cours, dit en toutes lettres"); assert.equal(lire("loyer 495 le 5/09").lignes[0].jour, 5);
  le(2026, 9, 3); poser([M0("2026-09", { etapes: {}, genere: null })]); faire("traite-ouvrir"); faire("traite", {}, el("cadeau 50 le 3 octobre, loyer 495 le 5")); assert.match(feuille(), /Pas en septembre : « Cadeau », octobre/); finir();
});

test("les fautes de frappe se corrigent, les mots de la personne restent", () => {
  assert.deepEqual(lire("sallaire 1610 le 28, elec 48 le 15, tel 12,99 le 18, loyé 400 le 3").lignes.map((x) => x.nom), ["Salaire", "Électricité", "Téléphone", "Loyer"]); assert.deepEqual(lire("mission 640 le 18, paye 1200 le 28, netflix 8,99 le 22, resto 60").lignes.map((x) => x.nom), ["Mission", "Paye", "Netflix", "Resto"]);
  const [p] = lire("mes parents me donnent 50 ce mois-ci").lignes; assert.deepEqual([p.nom, p.l, p.unefois], ["Parents", "revenus", true]); assert.equal(lire("mon salaire 1610 ce mois-ci").lignes[0].unefois, undefined, "un salaire revient");
});

test("au niveau facile, une grosse charge rare du mois d’après se voit venir, et dit si ça passe", () => {
  const dort = { charges: [{ id: "t", nom: "Taxe foncière", icone: "landmark", montant: 86400, compte: "cc", jour: 15, tous: 12, du: "2026-10", etat: "avenir" }], revenus: [] }, base = { charges: [{ id: "l", nom: "Loyer", icone: "house", montant: 50000, compte: "cc", jour: 5, etat: "inclus" }], revenus: [R("r", "Retraite", 128600, 9)], depenses: [D("d", "Courses", 30000)], dort };
  le(2026, 9, 10); base.charges[0].jour = 20; base.charges[0].montant = 50000; poser([M0("2026-09", { ...base, revenus: [R("r", "Retraite", 128600, 9, { etat: "inclus" })] })]); assert.equal(fin(), 44200); let t = mois(); // 442 + 1 286 − 500 − 864 − 300 = 64 ; au plus bas, tout à la fin
  assert.match(t, /Octobre : « Taxe foncière », 864 € D’après ce que tu as noté, ça passe : il te resterait environ 60 € fin octobre/);
  E().mois["2026-09"].comptes[0].solde = 60200; E().mois["2026-09"].depenses[0].budget = 40000; t = mois(); assert.match(t, /il te manquerait environ 280 € fin octobre\. Garde-les dès maintenant/); // 202 + 1 286 − 500 − 864 − 400 = −276
  E().mois["2026-09"].comptes[0].solde = 80200; E().mois["2026-09"].charges[0].jour = 5; assert.match(mois(), /il te manquerait environ 200 € le 8, avant « Retraite »/); // 402 − 500 − 8 jours de courses (103) = −201
  E().parcours = "epargne"; assert.doesNotMatch(mois(), /Octobre : « Taxe foncière »/); finir();
});
