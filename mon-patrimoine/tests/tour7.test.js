// Septième tour des testeurs débutants : les mots de tous les jours dans la phrase, la question avant l'alerte, la loupe qui note, les impôts dits simplement.
import test from "node:test"; import assert from "node:assert/strict";
import { E, monde, propres } from "./pepite-aide.js";
import * as Et from "../app/js/etat.js"; import { faire, nav } from "../app/js/ui.js"; import { mois, etatMois } from "../app/js/ecrans/mois.js"; import { recherche } from "../app/js/ecrans/recherche.js"; import { mesChiffres } from "../app/js/ecrans/mes-chiffres.js"; import { impots } from "../app/js/ecrans/impots.js"; import "../app/js/ecrans/traite.js";
import { moisVide } from "../app/js/calculs/budget.js"; import { leMois, poserMois, depenseDite } from "../app/js/calculs/en-vrac.js"; import { noterRevenu } from "../app/js/calculs/revenus-impot.js"; import { noterProfil } from "../app/js/calculs/profil.js";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const nu = (x) => propres(x).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), fin = () => { nav.feuilles = []; nav.pile = []; }, haut = () => nav.feuilles.filter((f) => !f.sort).at(-1).vue();
const base = (cle, p = {}) => ({ ...moisVide(cle), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 61200, soldeLe: "2026-12-10" }], charges: [], depenses: [], revenus: [], genere: Date.parse("2026-12-10T10:00"), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, ...p });
const poser = (m, parcours = "budget") => { monde("vide", parcours); Object.assign(E(), { mois: { [m.cle]: m }, courant: m.cle }); Et.maj(() => {}); return Et.M(); };
const lire = (t) => { const V = leMois(t, { jours: 19, ici: 12, dernier: 30 }); return { s: V.solde === null || V.solde === undefined ? null : V.solde / 100, l: V.lignes.map((x) => `${x.l}:${x.nom} ${x.montant === null ? "?" : x.montant / 100}${x.jour ? ` le ${x.jour}` : ""}`), r: V.reste }; };

test("la phrase comprend les mots de tous les jours, sans ligne fantôme", () => {
  for (const [t, L] of [
    ["ma paye arrive le 27, 1540", ["revenus:Paye 1540 le 27"]], ["la caf me verse 318 le 5", ["revenus:CAF 318 le 5"]], ["j'ai reçu mon salaire 1480", ["revenus:Salaire 1480"]], ["j'ai reçu 1480 de salaire", ["revenus:Salaire 1480"]],
    ["loyer 495 déjà débité, box 30 pas encore débitée", ["charges:Loyer 495", "charges:Box 30"]], ["mutuelle 45 prélevée le 10", ["charges:Mutuelle 45 le 10"]], ["rentrée scolaire 200", ["depenses:Rentrée scolaire 200"]], ["il me faut 200 pour les courses", ["depenses:Courses 200"]],
    ["essence environ 80, sorties environ 90", ["depenses:Essence 80", "depenses:Sorties 90"]], ["ma mère me donne 100", ["revenus:Mère 100"]], ["retraite 1240 et celle d'odile 870", ["revenus:Retraite 1240", "revenus:Retraite Odile 870"]], ["ma paye 1480 est tombée hier", ["revenus:Paye 1480 le 11"]],
    ["la paye arrive demain, 1540", ["revenus:Paye 1540 le 13"]], ["apl 210 le 5 normalement", ["revenus:APL 210 le 5"]],
  ]) { const x = lire(t); assert.deepEqual(x.l, L, t); assert.deepEqual(x.r, [], t); }
  assert.deepEqual(lire("je suis à découvert de 120, salaire 1480 le 28"), { s: -120, l: ["revenus:Salaire 1480 le 28"], r: [] });
  const v = lire("Mon salaire est de 1390 euros et tombe le 28, mon loyer est de 495 euros, il part le 5. La box c'est 30 le 20."); assert.deepEqual(v.l, ["revenus:Salaire 1390 le 28", "charges:Loyer 495 le 5", "charges:Box 30 le 20"]);
});
test("une ligne mal comprise se retire dans l’aperçu, et revient si on la retape", () => {
  monde("vide", "budget"); faire("traite-ouvrir", {}); const dire = (t) => faire("traite", {}, { value: t }); dire("loyer 495 le 5, truc bidule 12, courses 200"); let t = nu(haut()); assert.match(t, /Truc bidule/);
  const cle = /data-a="traite-oter" data-v="(truc bidule)"/.exec(haut())?.[1]; assert.ok(cle, "chaque ligne a son bouton Retirer"); faire("traite-oter", { v: cle }); t = nu(haut()); assert.doesNotMatch(t.replace(/<textarea.*?<\/textarea>/, ""), /Truc bidule/); assert.match(t, /Loyer/); faire("bulle-annuler"); assert.match(nu(haut()), /Truc bidule/); fin();
});
const attente = (p = {}) => base("2026-12", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 8000, soldeLe: "2026-12-20" }], revenus: [{ id: "r1", nom: "Retraite", montant: 124000, compte: "cc", jour: 27, etat: "avenir" }], depenses: [{ id: "d1", nom: "Courses", budget: 15000, ops: [] }], ...p });
test("une rentrée attendue hier : la question d’abord, pas l’alerte ni la courbe rouge", () => {
  const m = poser(attente()); assert.equal(etatMois(m).mots, "De l’argent à confirmer"); let t = nu(mois()); assert.match(t, /« Retraite » devait arriver le 27\. C’est fait \? Oui, c’est arrivé Pas encore/); assert.doesNotMatch(t, /te manquerait|Ton point le plus bas|Dans le rouge|a dû arriver/);
  faire("pas-encore"); t = nu(mois()); assert.doesNotMatch(t, /C’est fait \?/); assert.match(t, /Retraite/); assert.match(t, /« Retraite », c’est arrivé/, "le bouton reste à portée"); assert.equal(Et.M().revenus[0].pasEncore, "2026-12-28");
  Et.M().revenus[0].pasEncore = "2026-12-27"; assert.match(nu(mois()), /C’est fait \?/, "le lendemain, on redemande"); fin();
});
test("sans date de rentrée : son nom, ce qu’on peut dépenser, ce qu’on avait prévu, et le bouton", () => {
  poser(attente({ revenus: [{ id: "r1", nom: "CAF", montant: 31800, compte: "cc", etat: "avenir" }] })); const t = nu(mois()); assert.match(t, /Tant que « CAF », 318 €, n’est pas là, tu peux dépenser 80 € en tout\. Avec tes dépenses prévues, il te manquerait 70 €\./); assert.match(t, /« CAF », c’est arrivé/); assert.doesNotMatch(t, /de trop\b/); fin();
});
test("« C’est viré » dit le creux avant la paye", () => {
  poser(base("2026-12", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 60000, soldeLe: "2026-12-28" }], charges: [{ id: "c1", nom: "Loyer", montant: 50000, compte: "cc", jour: 29, etat: "avenir" }], revenus: [{ id: "r1", nom: "Salaire", montant: 148000, compte: "cc", jour: 31, etat: "avenir" }] }), "epargne");
  faire("mis-neuf"); faire("mis-montant", {}, { value: "300", closest: () => ({ classList: { toggle() {} } }) }); assert.match(nu(haut()), /Avec ce montant, il te manquerait 200 € le (?:29|30), avant « Salaire »\./); faire("mis-montant", {}, { value: "50", closest: () => ({ classList: { toggle() {} } }) }); assert.doesNotMatch(nu(haut()), /il te manquerait/); fin();
});
test("la loupe note une dépense dite comme on parle, déjà remplie", () => {
  poser(base("2026-12", { depenses: [{ id: "d1", nom: "Courses", icone: "shopping-cart", budget: 20000, ops: [] }, { id: "d2", nom: "Essence", budget: 8000, ops: [] }] })); nav.p = {}; faire("rech-q", {}, { value: "j'ai dépensé 42,30 aux courses hier" }); const h = recherche(), t = nu(h); assert.match(t, /Noter 42,30 € dans « Courses » le 27 Noter/); assert.doesNotMatch(h, /class="carte[^"]* vite"/, "le fond sombre de la carte du jour ne s’applique pas ici");
  const d = Object.fromEntries([...h.matchAll(/data-a="loupe-noter"([^>]*)>/g)][0][1].matchAll(/data-(\w+)="([^"]*)"/g).map((x) => [x[1], x[2]])); faire("loupe-noter", d); assert.match(haut(), /42,30/); assert.match(haut(), /puce on" data-a="op-env" data-v="d1"/); faire("op-ok", {}, { closest: () => null }); assert.deepEqual(Et.M().depenses[0].ops.map((o) => [o.montant, o.date]), [[4230, "2026-12-27"]]);
  const D = Et.M().depenses; for (const q of ["loyer 495 le 5", "salaire 1480", "480", "décembre 2026", "livret a 2000", "etf monde 200"]) assert.equal(depenseDite(q, D, 12), null, q); assert.deepEqual(depenseDite("j'ai payé 12 € de boulangerie", D, 12), { env: null, nom: null, montant: 1200, jour: 12, note: "Boulangerie" }); assert.equal(depenseDite("courses 20 le 25", D, 12), null, "pas de dépense dans le futur"); fin();
});
test("la loupe répond sur le LEP avec la limite et ses paies, sans décider ; rien dans « Mon budget »", () => {
  const m = base("2026-12", { revenus: [{ id: "r1", nom: "Salaire", montant: 150000, compte: "cc", jour: 28, etat: "avenir" }, { id: "r2", nom: "CAF", montant: 20000, compte: "cc", jour: 5, etat: "inclus" }] }); poser(m, "epargne"); nav.p = {}; faire("rech-q", {}, { value: "lep" }); const t = nu(recherche()); assert.match(t, /Limite 2026 : 23 028 € pour une part, 35 326 € pour deux/); assert.match(t, /à peu près 18 000 € sur un an/); assert.doesNotMatch(t, /tu y as droit\b/); poser(m, "budget"); assert.doesNotMatch(nu(recherche()), /23 028/); fin();
});
test("« J’ai quelque chose à te montrer » ouvre le mois de ces dépenses, pas un mois neuf", () => {
  const ops = [1, 2, 3, 4, 5].map((n) => ({ id: `o${n}`, montant: 1000 * n, date: `2026-11-${10 + n}` })); poser(base("2026-11", { depenses: [{ id: "d1", nom: "Courses", budget: 20000, ops }] })); Et.maj((e) => { e.mois["2026-12"] = base("2026-12", { depenses: [{ id: "d1", nom: "Courses", budget: 20000, ops: [] }] }); e.courant = "2026-12"; }); faire("cinq-voir"); assert.equal(nav.page, "mes-chiffres"); assert.match(nu(mesChiffres()), /novembre/i); fin();
});
test("deux retraites : le plafond du foyer est dit, les montants s’additionnent, et 0 € a sa raison", () => {
  monde("vide", "patrimoine"); const e = E(); noterProfil(e, { situation: "marie", enfants: 0, depuis: 2000 }); const seul = (n) => { noterRevenu(e, { annee: 2026, qui: "p1", pensions: n }); }; seul(1542000); noterRevenu(e, { annee: 2026, qui: "p2", pensions: 1081900 }); nav.p = { v: 2026 }; const t = nu(impots());
  assert.match(t, /26 239 €/); assert.match(t, /mais 1 000 € au plus pour les pensions d’un foyer/); assert.doesNotMatch(t, /Chacun a ses 10 %/); if (/Rien à payer, d’après tes réponses/.test(t)) assert.doesNotMatch(t.slice(0, 400), /Tranche estimée/); fin();
});
test("« déjà payé » compte aussi pour une charge déjà notée", () => {
  const m = base("2026-12", { charges: [{ id: "c1", nom: "Loyer", montant: 49500, compte: "cc", jour: 30, etat: "avenir" }], revenus: [{ id: "r1", nom: "Salaire", montant: 148000, compte: "cc", jour: 31, etat: "avenir" }] }), P = (t) => poserMois(m, leMois(t, { jours: 4, ici: 28, dernier: 31 }), { id: () => "n", jour: "2026-12-28", compte: "cc", budget: (d, v) => ({ ...d, budget: v }) }).mois;
  let r = P("loyer 495 déjà débité, salaire 1480 déjà reçu"); assert.equal(r.charges.length, 1); assert.equal(r.charges[0].etat, "passe"); assert.equal(r.revenus[0].etat, "inclus"); r = P("loyer 495, salaire 1480"); assert.equal(r.charges[0].etat, "avenir"); assert.equal(r.revenus[0].etat, "avenir", "rien de dit, rien ne change");
});
test("le solde du 1er referme le mois d’avant : repris d’un geste, sans le retaper", () => {
  poser(base("2026-11", { genere: Date.parse("2026-11-10T10:00"), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 61200, soldeLe: "2026-11-10" }], depenses: [{ id: "d1", nom: "Courses", budget: 20000, ops: [] }] })); Et.maj((e) => { e.mois["2026-12"] = base("2026-12", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 45000, soldeLe: "2026-12-01" }] }); });
  const h = mois(), t = nu(h); assert.match(t, /Ton solde du 1er décembre donne le vrai chiffre : je l’ai déjà\./); assert.match(h, /data-a="soldes" data-v="lendemain"/); assert.match(t, /Reprendre mon solde du 1er décembre/); faire("soldes", { v: "lendemain" }); assert.match(haut(), /value="450"/); assert.match(nu(haut()), /il t’est resté 450 € fin novembre/); fin();
  Et.M().comptes[0].soldeLe = "2026-11-10"; Et.E.mois["2026-12"].comptes[0].soldeLe = "2026-12-10"; assert.match(nu(mois()), /mets ton solde du 30/, "un solde du 10 ne dit rien de la fin du mois d’avant"); fin();
});
test("dit autrement, l’argent qui rentre est lu comme tel", () => {
  const lire = (t) => leMois(t, { jours: 21, ici: 10, dernier: 30 }), dits = (t) => lire(t).lignes.map((x) => [x.l, x.nom, x.montant / 100, x.jour, x.recu]);
  assert.deepEqual(dits("ma mission vers le 18 640, l'autre mission 520 je sais pas quand"), [["revenus", "Mission", 640, 18, undefined], ["revenus", "Autre mission", 520, null, false]]);
  assert.deepEqual(dits("on me doit 640 vers le 18 et encore 520 mais jsais pas quand"), [["revenus", "Revenu", 640, 18, false], ["revenus", "Revenu 2", 520, null, false]]);
  assert.deepEqual(dits("jattends 640 de ma mission vers le 18, lautre 520 plus tard"), [["revenus", "Mission", 640, 18, false], ["revenus", "Autre mission", 520, null, false]]);
  assert.deepEqual(dits("l'interim me doit 520, et 640 vers le 18"), [["revenus", "Interim", 520, null, false], ["revenus", "Interim 2", 640, 18, false]]);
  assert.deepEqual(dits("mon ex doit me verser 150 de pension le 8, pas encore reçu"), [["revenus", "Pension", 150, 8, false]]); assert.deepEqual(dits("la caf m'a versé 290 le 5"), [["revenus", "CAF", 290, 5, true]]); assert.deepEqual(dits("je suis payée 1390 le 28"), [["revenus", "Revenu", 1390, 28, undefined]]);
  assert.deepEqual(dits("loyer 495, autre 50, deuxième crédit 80 le 15").map((x) => x[0]), ["charges", "depenses", "charges"]); assert.deepEqual(dits("loyer 495 le 5, loyer 495 le 5").map((x) => x[1]), ["Loyer", "Loyer"], "la même chose redite n’est pas une deuxième ligne");
});
