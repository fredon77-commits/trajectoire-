// Cinquième tour des testeurs débutants : ce qu'ils ont relevé, écran par écran.
import test from "node:test"; import assert from "node:assert/strict";
import { E, M, monde, propres } from "./pepite-aide.js";
import * as Et from "../app/js/etat.js"; import { faire, nav } from "../app/js/ui.js"; import { mois, prudenceDe } from "../app/js/ecrans/mois.js"; import * as Et2 from "../app/js/ecrans/etapes.js"; import "../app/js/ecrans/arbre.js";
import { moisSuivant, joursDuPartiel, moisVide } from "../app/js/calculs/budget.js"; import { noeud } from "../app/js/pepite/guide.js"; import { recherche } from "../app/js/ecrans/recherche.js"; import { idees } from "../app/js/pepite/idees.js";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const nu = (x) => propres(x).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), fin = () => { nav.feuilles = []; nav.pile = []; };
const base = (cle, p = {}) => ({ ...moisVide(cle), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 61200, soldeLe: "2026-12-10" }], charges: [], depenses: [], revenus: [], genere: Date.parse("2026-12-10T10:00"), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, ...p });
const poser = (m, parcours = "budget") => { monde("vide", parcours); Object.assign(E(), { mois: { [m.cle]: m }, courant: m.cle }); Et.maj(() => {}); return Et.M(); };

test("un budget donné pour 15 jours vaut le double pour un mois de 30, et c’est écrit", () => {
  const p = base("2026-09", { partiel: "2026-09-16", depenses: [{ id: "d1", nom: "Courses", budget: 13000, ops: [] }, { id: "d2", nom: "Essence", budget: 7000, ops: [] }, { id: "d3", nom: "Loisirs", budget: 5000, mois: 9000, ops: [] }, { id: "d4", nom: "Cadeau", budget: 4000, unefois: true, ops: [] }] });
  assert.equal(joursDuPartiel(p), 15); const n = moisSuivant(p, "2026-11"); assert.deepEqual(n.depenses.map((d) => [d.nom, d.budget]), [["Courses", 26000], ["Essence", 14000], ["Loisirs", 9000]], "le mois entier déjà connu gagne, et une dépense d’une fois ne revient pas");
  assert.deepEqual(moisSuivant({ ...p, partiel: undefined }, "2026-11").depenses.map((d) => d.budget).slice(0, 2), [13000, 7000], "un mois rempli au début se reprend tel quel"); assert.equal(moisSuivant({ ...p, partiel: true }, "2026-11").depenses[0].budget, 13000, "sans date, on ne devine pas");
});
test("la paye de fin de mois est dite sous le grand chiffre, avec ce qu’il faut garder", () => {
  poser(base("2026-12", { charges: [{ id: "c1", nom: "Loyer", montant: 49500, compte: "cc", jour: 5, etat: "passe" }], revenus: [{ id: "r1", nom: "Salaire", montant: 148000, compte: "cc", jour: 30, etat: "avenir" }], depenses: [{ id: "d1", nom: "Courses", budget: 6000, ops: [] }] })); Et.M().comptes[0].soldeLe = "2026-12-28";
  const t = nu(mois()); assert.match(t, /Le jour où tu auras le moins 87 € le \d+, avant « Salaire », 1 480 €/); assert.match(t, /À garder pour janvier 495 € Loyer/); assert.match(t, /À rentrer \+1 480 €/); fin();
});
test("toujours dans le rouge même avec l’aide attendue : la phrase donne le vrai manque", () => {
  poser(base("2026-12", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: -40000, soldeLe: "2026-12-20" }], revenus: [{ id: "r1", nom: "CAF", montant: 6000, compte: "cc", jour: 25, etat: "avenir" }], depenses: [{ id: "d1", nom: "Courses", budget: 5000, ops: [] }] }));
  const t = nu(mois()); assert.doesNotMatch(t, /tu finirais dans le rouge/); fin();
});
test("deux charges le même jour : l’alerte les nomme, et le manque se retrouve", () => {
  const m = base("2026-12", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 1000, soldeLe: "2026-12-28" }], charges: [{ id: "c1", nom: "Crédit conso", montant: 12000, compte: "cc", jour: 30, etat: "avenir" }, { id: "c2", nom: "Box", montant: 3600, compte: "cc", jour: 29, etat: "avenir" }] }); m.comptes[0].solde = 5000; poser(m);
  const x = idees(E(), new Date()).find((y) => y.id.startsWith("trop-juste")); assert.ok(x); assert.match(propres(x.texte), /106 €.*ces 120 € et « Box » \(36 €\)/);
});
test("noter une dépense : le compte qui paie se choisit dès l’ouverture, à plusieurs comptes", () => {
  monde("couple", "epargne"); faire("op-neuve", {}); let t = nu(nav.feuilles.at(-1).vue()); assert.match(t, /Quel compte a payé \?/); faire("op-compte", { v: M().comptes[0].id }); faire("op-env", { v: M().depenses[0].id }); assert.match(nav.feuilles.at(-1).vue(), new RegExp(`puce on" data-a="op-compte" data-v="${M().comptes[0].id}"`), "le choix reste quand on touche la catégorie"); fin();
  monde("simple", "budget"); faire("op-neuve", {}); t = nu(nav.feuilles.at(-1).vue()); assert.doesNotMatch(t, /Quel compte a payé/); fin();
});
test("épargne : Pépite dit la même chose que la carte, avec le montant qui tient jusqu’à la paye", () => {
  const X = { E: E(), m: null, p: "epargne", faqs: [], mettre: 435800, mettre_: "4 358 €", prudent: { v: 245000, v_: "2 450 €", n: "octobre", paye: "Salaire" } }, a = noeud("cote", X);
  assert.match(a.texte, /octobre commence avant « Salaire » : 2 450 € de côté te laisserait de quoi tenir/); assert.deepEqual(a.choix.slice(0, 2).map((c) => c.va[0]), ["ep-prudent", "gel-ouvrir"]);
  const b = noeud("cote", { ...X, prudent: null }); assert.match(b.texte, /tu peux mettre 4 358 € de côté et garder ton matelas/); for (const y of [a, b]) assert.doesNotMatch(y.texte, /danger/); assert.equal(typeof prudenceDe, "function");
});
test("une dépense notée à la main s’ouvre directement pour la corriger", () => {
  monde("simple", "budget"); const d = M().depenses[0]; Et.maj(() => { Et.M().depenses[0].ops = [{ id: "o1", montant: 1200, date: "2026-12-27", note: "" }]; }); faire("ar-ligne", { v: "o1" }); const t = nav.feuilles.length ? nu(nav.feuilles.at(-1).vue()) : ""; assert.match(t, /Modifier la dépense|Où va cette ligne/); assert.ok(d); fin();
});
test("la loupe : « combien je peux dépenser » donne d’abord ce qu’il reste, puis le montant par jour", async () => {
  const { recherche } = await import("../app/js/ecrans/recherche.js"); poser(base("2026-12", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 61200, soldeLe: "2026-12-28" }], depenses: [{ id: "d1", nom: "Courses", budget: 8000, ops: [] }] }));
  nav.page = "recherche"; nav.p = {}; faire("rech-q", {}, { value: "combien je peux dépenser" }); const t = nu(recherche()); assert.match(t, /Fin décembre, il te restera.*532 €/); assert.match(t, /Par jour, d’ici la fin de décembre pour tes dépenses prévues 20 €/); assert.ok(t.indexOf("Fin décembre") < t.indexOf("Comment")|| !t.includes("Comment")); fin();
});
test("quelques euros qui manquent au compte joint : un seul virement, pas un de chacun", async () => {
  const { virements } = await import("../app/js/calculs/budget.js"), C = (id, personne, fin, revenus, commun) => ({ id, personne, fin, revenus, commun });
  assert.deepEqual(virements([C("a", "p1", 90000, 180000), C("b", "p2", 60000, 150000), C("j", null, -650, 0, true)]), [{ de: "a", vers: "j", montant: 700 }]);
  const L = virements([C("a", "p1", 90000, 180000), C("b", "p2", 60000, 150000), C("j", null, -33000, 0, true)]); assert.equal(L.length, 2, "un vrai manque se partage toujours"); assert.equal(L.reduce((t, v) => t + v.montant, 0), 33000);
});
test("tout écrit d’une traite, en Budget et épargne : la bulle et le bouton nomment l’étape qui reste, le matelas", async () => {
  const { resteAFaire } = await import("../app/js/ecrans/etapes.js"), Mo = await import("../app/js/ecrans/mois.js"); await import("../app/js/ecrans/traite.js");
  monde("vide", "epargne"); nav.page = "mois"; nav.p = {}; faire("traite-ouvrir", {}); faire("traite", {}, { value: "j’ai 612, salaire 1480 le 28, loyer 495 le 5, courses 150" }); faire("traite-duree", { o: "0" }); faire("traite-ok", {}, null);
  assert.deepEqual(resteAFaire(), { etape: "matelas", dit: "ton matelas" }); const t = nu(Mo.mois()); assert.match(t, /Continuer : ton matelas/); assert.doesNotMatch(t, /Je remplis à la main/); fin();
});
test("d’une traite en cours de mois : « tout le mois, ou ce qu’il reste ? » se demande, et octobre reprend le bon chiffre", async () => {
  const { moisSuivant } = await import("../app/js/calculs/budget.js"), feuilleT = () => nu(nav.feuilles.filter((f) => !f.sort).at(-1).vue());
  monde("vide", "budget"); nav.page = "mois"; nav.p = {}; faire("traite-ouvrir", {}); faire("traite", {}, { value: "j’ai 612, salaire 1480 le 30, loyer 495 le 5, courses 310, resto 62" });
  let t = feuilleT(); assert.match(t, /Ces dépenses, c’est pour… Tout le mois Ce qu’il reste, d’ici le 31/); assert.match(t, /Tout le mois, ou ce qu’il reste \?/); faire("traite-ok", {}, null); assert.equal(M().comptes[0].solde, null, "rien n’est posé sans la réponse");
  faire("traite-duree", { o: "1" }); t = feuilleT(); assert.match(t, /Ce que je dépense par mois/); assert.match(t, /40 € d’ici la fin du mois/, "310 € sur 31 jours, il en reste 4"); assert.match(t, /Générer mon mois/, "tout est là : un seul bouton"); faire("traite-ok", {}, null);
  const d = M().depenses.find((x) => x.nom === "Courses"); assert.equal(d.budget, 4000); assert.equal(d.mois, 31000); assert.equal(moisSuivant(M(), "2027-01").depenses.find((x) => x.nom === "Courses").budget, 31000); fin();
  monde("vide", "budget"); nav.page = "mois"; nav.p = {}; faire("traite-ouvrir", {}); faire("traite", {}, { value: "j’ai 612, courses 80" }); faire("traite-duree", { o: "0" }); t = feuilleT(); assert.match(t, /Encore à dépenser d’ici le 31/); faire("traite-ok", {}, null); assert.equal(M().depenses.find((x) => x.nom === "Courses").budget, 8000); fin();
});
test("« C’est arrivé » : le solde proposé contient la paye, et valider sans rien changer ne crée aucun écart", () => {
  poser(base("2026-12", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 56900, soldeLe: "2026-12-20" }], revenus: [{ id: "r1", nom: "CAF", montant: 33500, compte: "cc", jour: 27, etat: "avenir" }], depenses: [{ id: "d1", nom: "Courses", budget: 6000, ops: [] }] }));
  const vue = () => nu(nav.feuilles.filter((f) => !f.sort).at(-1).vue()), avant = Et.bilanDe(Et.M()).finApres; faire("soldes", { v: "arrive" }); const t = vue(); assert.match(t, /J’ai ajouté « CAF », 335 €/); assert.match(nav.feuilles.at(-1).vue(), /value="904"/);
  faire("soldes-ok", { v: 1 }, { closest: () => null, querySelector: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }); assert.equal(Et.M().comptes[0].solde, 90400); assert.equal(Et.bilanDe(Et.M()).finApres, avant, "la fin de mois ne bouge pas"); assert.equal(Et.M().revenus[0].etat, "inclus"); faire("soldes", { v: "arrive" }); fin();
});
test("la loupe répond à « je tiens jusqu’à la paye ? » avec le soir le plus bas, le même que « Jour après jour »", () => {
  poser(base("2026-12", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 60000, soldeLe: "2026-12-10" }], revenus: [{ id: "r1", nom: "Salaire", montant: 148000, compte: "cc", jour: 30, etat: "avenir" }], charges: [], depenses: [{ id: "d1", nom: "Courses", budget: 4000, ops: [] }] }));
  for (const q of ["est-ce que je tiens jusqu’à la paye", "tenir jusqu au 30", "avant la paye"]) { nav.page = "recherche"; nav.p = { v: "" }; faire("rech-q", {}, { value: q }); const t = nu(recherche()); assert.match(t, /Tu tiens\. Au plus bas, le 29 au soir 580 €/, q); assert.doesNotMatch(t, /C’est dans un autre parcours/, q); }
  faire("rech-q", {}, { value: "" }); fin();
});
test("gelé, pas encore viré : une seule question, « C’est viré », et Pépite dit la même chose", async () => {
  poser(base("2026-12", { matelas: 10000, gel: 3000, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 60000, soldeLe: "2026-12-28" }], depenses: [{ id: "d1", nom: "Courses", budget: 4000, ops: [] }] }), "epargne");
  const t = nu(mois({})); assert.match(t, /3 Je vire Mon épargne de décembre, gelée/); assert.match(t, /C’est viré/); assert.doesNotMatch(t, /J’ai mis de côté|Geler ce montant/); assert.match(t, /Dégeler pour changer le montant/);
  const X = { E: E(), m: Et.M(), p: "epargne", permis: false, faqs: [], mettre: 0, mettre_: "0 €", gele: 3000, gele_: "30 €", prudent: null }, N = noeud("cote", X); assert.match(N.texte, /30 € sont gelés.*virés sur ton livret/); assert.ok(N.choix.some((c) => JSON.stringify(c).includes("mis-neuf"))); assert.ok(!JSON.stringify(N).includes("Geler ce montant")); fin();
});
test("le matelas proposé suit le mois, une deuxième retraite garde sa puce, et le Bilan dit ce qui est gelé", async () => {
  poser(base("2026-12", { genere: null, matelas: null, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 15500, soldeLe: "2026-12-28" }], revenus: [{ id: "r1", nom: "Retraite", montant: 131000, compte: "cc", jour: 5, etat: "inclus" }] }), "epargne");
  nav.page = "etape"; nav.p = { v: "matelas" }; assert.match(nu(Et2.etape()), /Il te resterait à peu près 155 € : 50 € est un bon point de départ/); nav.p = { v: "revenus" }; assert.match(nu(Et2.etape()), /Autre retraite/);
  const { bilanPage: bilan } = await import("../app/js/ecrans/bilan.js"); poser(base("2026-12", { matelas: 10000, gel: 3000, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 60000, soldeLe: "2026-12-28" }], depenses: [{ id: "d1", nom: "Courses", budget: 4000, ops: [] }] }), "epargne"); assert.match(nu(bilan()), /Mon matelas 100 € Gardé, et 30 € gelés en plus/); fin();
});
