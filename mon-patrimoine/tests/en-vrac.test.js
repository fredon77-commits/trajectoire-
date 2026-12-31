// « D'une traite » : le mois écrit ou dicté comme on le dirait, sans IA. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { enVrac, leMois, poserMois, soldeDit } from "../app/js/calculs/en-vrac.js";
import { E, M, monde } from "./pepite-aide.js";
import { detailler } from "../app/js/calculs/budget.js";
import * as Et from "../app/js/etat.js";
import { faire, nav } from "../app/js/ui.js";
import "../app/js/ecrans/mois.js";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
const court = (V) => V.lignes.map((x) => `${x.nom}|${x.montant}|${x.jour}`), sorte = (V) => V.lignes.map((x) => `${x.l}|${x.nom}|${x.montant}|${x.jour}`);

test("des charges à la suite, tapées ou dictées : une ligne pour chacune, le jour à sa place", () => {
  assert.deepEqual(court(enVrac("loyer 495 le 5, box 29,99 le 20, téléphone 9,99")), ["Loyer|49500|5", "Box|2999|20", "Téléphone|999|null"]);
  assert.deepEqual(court(enVrac("loyer 495 euros le 5 électricité 42 euros le 12 téléphone 9 euros 99 le 15 et la box 29 euros 99 le 20")), ["Loyer|49500|5", "Électricité|4200|12", "Téléphone|999|15", "Box|2999|20"]);
  assert.deepEqual(court(enVrac("Loyer : 1 250 €\nMutuelle = 64€ le 1er\nFree 5G 19,99")), ["Loyer|125000|null", "Mutuelle|6400|1", "Free 5G|1999|null"]);
  assert.deepEqual(court(enVrac("loyer le 5 495 €")), ["Loyer|49500|5"], "la date ne se colle pas au montant"); assert.deepEqual(court(enVrac("le 5 loyer 495 le 12 électricité 42")), ["Loyer|49500|5", "Électricité|4200|12"]);
  assert.deepEqual(court(enVrac("je paie mon loyer 610 le 5 puis mon électricité 88 le 10")), ["Loyer|61000|5", "Électricité|8800|10"]); assert.deepEqual(court(enVrac("loyer, eau 31")), ["Loyer|null|null", "Eau|3100|null"]);
});
test("un revenu dit sans nom de métier rentre quand même, et un sigle garde ses majuscules", () => {
  for (const t of ["revenu 1 480", "revenus : 1480", "je gagne 1480", "ce qui rentre 1480 €", "rentrées 1480"]) { const [x] = leMois(t).lignes; assert.deepEqual([x.l, x.montant], ["revenus", 148000], t); }
  assert.deepEqual(court(enVrac("apl 210 le 5, edf 88 le 10")), ["APL|21000|5", "EDF|8800|10"]);
});
test("les chiffres de la page d'accueil : la phrase continue, et le revenu ne compte jamais deux fois", () => {
  globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; monde("vide");
  const neuf = () => Et.maj(() => { const m = M(); m.comptes = [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 61200, soldeLe: Et.auj() }]; m.charges = []; m.revenus = [{ id: "r", nom: "Revenu", icone: "banknote", compte: "cc", montant: 148000, etat: "avenir", essai: true }]; m.genere = null; m.etapes = {}; m.depenses = [{ id: "d", nom: "Courses", icone: "tag", budget: null, ops: [], compte: "cc" }]; });
  const vue = () => nav.feuilles.at(-1).vue(), el = { querySelector: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }, dits = (r) => r.map((x) => `${x.nom} ${x.montant} ${x.jour ?? ""}`);
  neuf(); faire("traite-ouvrir", {}); assert.match(vue(), /aria-pressed="true">Pas encore/, "l'accueil demandait ce qui va rentrer"); assert.match(vue(), /J’ai 612 € sur mon compte, revenu 1480 €, <\/textarea>/); faire("traite", {}, { value: "J’ai 612 € sur mon compte, Revenu 1480 €, loyer 495 le 30, courses 100" }); faire("traite-ok", {}, el);
  assert.deepEqual(dits(M().revenus), ["Revenu 148000 "], "le même revenu, une fois");
  neuf(); faire("traite-ouvrir", {}); faire("traite", {}, { value: "J’ai 612 € sur mon compte, Revenu 1480 €, salaire 1270 le 31, apl 210 le 31, loyer 495 le 30" }); assert.match(vue(), /il remplace le « revenu » de la page d’accueil/); faire("traite-ok", {}, el);
  assert.deepEqual(dits(M().revenus), ["Salaire 127000 31", "APL 21000 31"], "le détail remplace le total");
  neuf(); faire("traite-ouvrir", {}); faire("traite", {}, { value: "J’ai 612 € sur mon compte, Revenu 1480 €, apl 210 le 31, loyer 495 le 30" }); assert.doesNotMatch(vue(), /il remplace/); faire("traite-ok", {}, el); assert.deepEqual(dits(M().revenus), ["Revenu 148000 ", "APL 21000 31"], "une petite aide s'ajoute à la paye, elle ne la remplace pas");
  assert.equal(detailler([{ essai: true, nom: "Revenu", montant: 1000 }, { nom: "Prime", montant: 900, unefois: true }]).length, 2, "une prime n'est pas la paye"); assert.equal(detailler([{ nom: "Revenu", montant: 1000 }, { nom: "Salaire", montant: 900 }]).length, 2, "un revenu écrit par la personne ne s'efface jamais");
  neuf(); faire("idee", { l: "revenus", n: "Salaire", i: "banknote" }); assert.deepEqual(dits(M().revenus), ["Salaire 148000 "], "à la main non plus"); faire("idee", { l: "revenus", n: "Aides", i: "banknote" }); assert.equal(M().revenus.length, 2);
  neuf(); faire("traite-ouvrir", {}); faire("traite", {}, { value: "J’ai 612 €, pension 80 le 31" }); assert.match(vue(), /Ça rentre, ou ça part/); assert.match(vue(), /Touche la ligne à préciser/); faire("traite-sorte", { v: "pension", c1: "charges" }); assert.doesNotMatch(vue(), /Touche la ligne/); faire("traite-ok", {}, el); assert.deepEqual([M().charges.length, M().charges[0].montant], [1, 8000]);
  nav.feuilles = []; nav.pile = [];
});
test("la somme d'abord, une dictée sans virgule, un verbe : chaque montant reste à sa ligne", () => {
  assert.deepEqual(sorte(leMois("j'ai 612 euros sur mon compte je gagne 1480 euros par mois je paie 495 euros de loyer 42 euros d'électricité 30 euros de box et 200 euros de courses")), ["revenus|Revenu|148000|null", "charges|Loyer|49500|null", "charges|Électricité|4200|null", "charges|Box|3000|null", "depenses|Courses|20000|null"]);
  assert.deepEqual(sorte(leMois("je touche 1480 le 28, je paye 495 de loyer le 5, 42 d'électricité le 12, 200 € de courses")), ["revenus|Revenu|148000|28", "charges|Loyer|49500|5", "charges|Électricité|4200|12", "depenses|Courses|20000|null"]);
  const V = leMois("mon compte est à 340, je reçois 900 de chômage le 6 et 210 d'apl le 5"); assert.equal(V.solde, 34000); assert.deepEqual(sorte(V), ["revenus|Chômage|90000|6", "revenus|APL|21000|5"]);
  assert.deepEqual(sorte(leMois("Salaire de 1480 euros reçu le 28")), ["revenus|Salaire|148000|28"]); assert.deepEqual(sorte(leMois("Ma paye arrive le 28, 1320 euros. Loyer 610 le 5.")), ["revenus|Paye|132000|28", "charges|Loyer|61000|5"]);
  assert.deepEqual(leMois("loyer 610 le 5, 1320 euros").reste, ["1320 euros"], "une somme seule ne s'ajoute jamais à une ligne qui a déjà la sienne"); assert.equal(leMois("On a 1200 sur le compte commun").solde, 120000); assert.equal(leMois("j'ai 85 euros je touche 1320 le 28 je paie 610 euros de loyer").solde, 8500);
});
test("tant par semaine : le montant du mois suit les jours qu'il couvre, une charge à la semaine reste à préciser", () => {
  assert.deepEqual(sorte(leMois("courses 50 par semaine", { jours: 21 })), ["depenses|Courses|15000|null"]); assert.deepEqual(sorte(leMois("courses 50 € / semaine", { jours: 30 })), ["depenses|Courses|21400|null"]); assert.deepEqual(sorte(leMois("50 € de courses par semaine", { jours: 14 })), ["depenses|Courses|10000|null"]);
  assert.deepEqual(leMois("loyer 100 par semaine", { jours: 30 }).lignes, []); assert.deepEqual(leMois("courses 50 par semaine").lignes, [], "sans les jours, rien n'est inventé");
});
test("ce qui n'est pas clair reste écrit, rien n'est deviné", () => {
  for (const t of ["et 25", "loyer 495 500", "495", "loyer 0", "assurance auto 340 par an", "taxe foncière tous les 3 mois 200"]) { const V = enVrac(t); assert.deepEqual([V.lignes, V.reste], [[], [t]], t); }
  assert.deepEqual(enVrac(""), { lignes: [], reste: [] }); assert.deepEqual(court(enVrac("assurance auto 340 par an, loyer 495")), ["Loyer|49500|null"]);
});
test("le mois entier : le solde, ce qui rentre, ce qui part, ce que je dépense", () => {
  const V = leMois("j'ai 612 € sur mon compte, salaire 1480 le 28, loyer 495 le 5, transport 44 le 3, courses 220, sorties 90"); assert.equal(V.solde, 61200);
  assert.deepEqual(sorte(V), ["revenus|Salaire|148000|28", "charges|Loyer|49500|5", "charges|Transport|4400|3", "depenses|Courses|22000|null", "depenses|Sorties|9000|null"], "une dépense qui a son jour part toute seule");
  assert.deepEqual(sorte(leMois("j'ai 612 euros sur mon compte salaire 1480 euros le 28 loyer 495 euros le 5")), ["revenus|Salaire|148000|28", "charges|Loyer|49500|5"]);
  assert.equal(leMois("j'ai 100 €, pension 300 le 5").lignes[0].l, null, "une pension se reçoit ou se verse : on demande"); assert.equal(leMois("compte joint 1150, loyer 890").solde, 115000, "le seul compte dit est le compte joint"); { const D = leMois("compte joint 1150, compte courant 612, loyer 890"); assert.deepEqual([D.solde, D.reste], [61200, ["Compte joint"]], "deux comptes dits : le courant gagne, l’autre se signale"); } for (const t of ["virement compte commun 850 le 3", "compte joint 850 le 3", "je verse sur le compte commun 850"]) assert.equal(leMois(t).solde, null, t); assert.deepEqual(leMois("livret A 3000").lignes, [], "une épargne n'est pas une dépense");
});
test("le solde, à découvert ou non, et jamais les frais de compte", () => {
  for (const [t, v] of [["J'ai 1 250 €", 125000], ["je suis à découvert de 85 euros, loyer 610", -8500], ["-85 sur mon compte", -8500], ["solde : -85,40", -8540], ["il me reste 40 euros sur mon compte et loyer 495", 4000], ["compte 612, paye 1480", 61200], ["85 € de découvert sur mon compte", -8500], ["tenue de compte 2,50 le 3", null], ["j'ai un loyer de 495 le 5", null], ["loyer 495 le 5", null]]) assert.equal(soldeDit(t).solde, v, t);
});
test("poser deux fois la même phrase n'ajoute rien, et une ligne vide se remplit", () => {
  let k = 0; const o = { id: () => `n${k++}`, jour: "2026-12-28", compte: "cc", budget: (d, v) => ({ ...d, budget: v }) }, m = { cle: "2026-12", comptes: [{ id: "cc", solde: null }], charges: [{ id: "v", nom: "Loyer", montant: null, compte: "cc" }], revenus: [], depenses: [{ id: "d", nom: "Courses", budget: null, ops: [], compte: "cc" }, { id: "z", nom: "Autres dépenses", budget: null, ops: [], fin: true, compte: "cc" }] };
  const V = leMois("j'ai 200, loyer 495 le 5, box 30 le 29, paye 1480 le 27, courses 100, cinéma 20"), r = poserMois(m, V, o), M2 = r.mois; assert.equal(m.charges[0].montant, null, "le mois d'avant n'est pas touché");
  assert.deepEqual([M2.comptes[0].solde, M2.charges.length, M2.charges[0].id, M2.charges[0].montant, M2.charges[0].jour], [20000, 2, "v", 49500, 5]); assert.deepEqual([M2.revenus[0].etat, M2.revenus[0].jour], ["inclus", 27], "une paye du 27, on est le 28 : elle est dans le solde");
  assert.deepEqual(M2.depenses.map((d) => `${d.nom} ${d.budget}`), ["Courses 10000", "Cinéma 2000", "Autres dépenses null"], "la catégorie de secours reste à la fin"); const s = poserMois(M2, V, o); assert.deepEqual([s.mois.charges.length, s.mois.revenus.length, s.mois.depenses.length, s.deja], [2, 1, 3, 3]);
});
test("à l'écran : la phrase remplit le mois, tout passe au vert, et le mois se génère d’un seul geste", () => {
  globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
  globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; monde("vide", "budget"); const m0 = M(); Et.maj(() => { m0.comptes = [{ id: "cc", personne: "p1", nom: "Compte courant", solde: null }]; m0.charges = []; m0.revenus = []; m0.genere = null; m0.etapes = {}; m0.depenses = [["Courses"], ["Restaurant"], ["Autres dépenses"]].map(([nom], i) => ({ id: `d${i}`, nom, icone: "tag", budget: null, ops: [], compte: "cc", ...(i === 2 ? { fin: true } : {}) })); });
  faire("traite-ouvrir", {}); const vue = () => nav.feuilles.at(-1).vue(); assert.match(vue(), /J’attends ta première ligne/); faire("traite", {}, { value: "j'ai 612, paye 1480 le 31, loyer 495 le 30, courses 100" });
  const t = vue().replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); assert.match(t, /Il te resterait 1.497 €/, "612 + 1 480 − 495 − 100"); assert.match(t, /Rien dit pour Restaurant, Autres dépenses : je mets 0 €/); assert.doesNotMatch(t, /undefined|NaN|null/);
  faire("traite", {}, { value: "j'ai 612, courses 100, gazoil 60, resto 20" }); { const u = vue().replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); assert.match(u, /Restaurant « resto »/, "le nom de sa catégorie"); assert.match(u, /Rien dit pour Autres dépenses : je mets 0 €/, "resto, c'est Restaurant : pas 0 €"); }
  faire("traite", {}, { value: "j'ai 612, paye 1480 le 31, loyer 495 le 30, courses 100" });
  assert.match(vue(), /Tout le mois, ou ce qu’il reste \?/); faire("traite-duree", { o: "0" }); assert.match(vue(), /Générer mon mois/); faire("traite-ok", {}, { querySelector: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }); assert.equal(Et.bilanDe(M()).finApres, 149700); assert.deepEqual(["comptes", "charges", "depenses", "revenus"].map((e) => !!M().etapes[e]), [true, true, true, true]);
  assert.ok(M().genere, "un seul geste : rempli et généré"); nav.feuilles = []; nav.pile = []; void E;
});
test("« déjà arrivé », « pas encore payé » : c’est l’état de la ligne, jamais une ligne de plus", () => {
  const L = (t) => { const V = leMois(t); return [V.solde, V.lignes.map((x) => [x.l, x.nom, x.montant, x.recu ?? null, x.deja ?? null]), V.reste]; };
  assert.deepEqual(L("J'ai 1240 € sur mon compte, salaire 1390 déjà arrivé, loyer 610 le 5"), [124000, [["revenus", "Salaire", 139000, true, true], ["charges", "Loyer", 61000, null, null]], []]);
  assert.deepEqual(L("j'ai 500, salaire 1390, déjà arrivé, caf 335 (pas encore arrivée)")[1], [["revenus", "Salaire", 139000, true, true], ["revenus", "CAF", 33500, false, false]]);
  assert.deepEqual(L("j'ai 612 salaire 1390 déjà là loyer 495 le 5")[1], [["revenus", "Salaire", 139000, true, true], ["charges", "Loyer", 49500, null, null]]); assert.equal(L("j'ai déjà 300 euros, loyer 400 le 3")[0], 30000);
  const V = leMois("loyer 495 déjà payé, box 30 pas encore passé"), m = { cle: "2026-12", comptes: [{ id: "cc", solde: 0 }], charges: [], revenus: [], depenses: [] }, r = poserMois(m, V, { id: () => Math.random(), jour: "2026-12-28", compte: "cc", budget: (d, v) => ({ ...d, budget: v }) }).mois; assert.deepEqual(r.charges.map((c) => [c.nom, c.etat, !!c.main]), [["Loyer", "passe", false], ["Box", "avenir", true]]);
});
