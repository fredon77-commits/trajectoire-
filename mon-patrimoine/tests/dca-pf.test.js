// Les portefeuilles du DCA : tout ce qu'il y a dedans, à ajouter, changer, retirer, et que le site retient. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M, propres } from "./pepite-aide.js";
const { lieux, ranger, renommer, ouvrir: rouvrir, fermer: clore, ligneMienne, nomLieu } = await import("../app/js/calculs/lieux-dca.js"), { reporterPlan } = await import("../app/js/calculs/budget.js"), { ajuster, repartir } = await import("../app/js/calculs/repartition.js"), { lireTableau, comparer, ecrire, reunir, duProgramme } = await import("../app/js/calculs/dca.js"), { destination } = await import("../app/js/calculs/patrimoine.js"), Plan = await import("../app/js/ecrans/plan.js"), { faire, nav, taire } = await import("../app/js/ui.js"), { demande, lireTable } = await import("../app/js/calculs/table-ia.js");
await import("../app/js/ecrans/dca-pf.js"); await import("../app/js/ecrans/avec-ia.js"); const Imp = await import("../app/js/ecrans/importer-dca.js"); taire?.(true); globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), page = () => nu(Plan.plan()), fiche = () => nu(nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || ""), brut = () => nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || "", el = (value = "") => ({ value, closest: () => ({ classList: { toggle() {} } }), classList: { add() {}, remove() {} } });
const ligne = (nom, montant, x = {}) => ({ id: nom, nom, enveloppe: "cto", plateforme: "Courtier Exemple", montant, fait: false, actif: null, ...x });
const A = [{ id: "a1", nom: "Fonds Alpha", classe: "etf", enveloppe: "assurance-vie", plateforme: "Contrat Exemple", quantite: 10, prix: 1000 }, { id: "a2", nom: "Fonds Bêta", classe: "obligations", enveloppe: "assurance-vie", plateforme: "Contrat Exemple", quantite: 5, prix: 1000 }, { id: "a3", nom: "Action Gamma", classe: "action", enveloppe: "cto", plateforme: "Courtier Exemple", quantite: 2, prix: 5000 }];
const depart = (plan, actifs = A) => { monde("simple", "patrimoine"); E().actifs = JSON.parse(JSON.stringify(actifs)); M().plan = plan; M().versements = []; nav.feuilles = []; nav.pile = []; nav.page = "dca"; nav.p = {}; };
const plan = (lignes, x = {}) => ({ montant: lignes.reduce((t, l) => t + l.montant, 0), valide: false, ecrit: true, pas: 2, rythme: "mois", lignes, ...x });

test("un portefeuille montre tout ce qu’il contient : ce qui reçoit un versement, et ce qu’on y a déjà", () => {
  const L = lieux(plan([ligne("Fonds Alpha", 5000, { enveloppe: "assurance-vie", plateforme: "contrat exemple", vers: "a1" })]), A, "p1"); assert.deepEqual(L.map((g) => [g.nom, g.lignes.map((l) => l.nom), g.miens.map((l) => l.nom)]), [["Assurance vie, contrat exemple", ["Fonds Alpha"], ["Fonds Bêta"]], ["Compte-titres, Courtier Exemple", [], ["Action Gamma"]]]);
  assert.equal(lieux(plan([ligne("Livret A", 100, { enveloppe: "livret", plateforme: "Ma banque" })]), [], "p1")[0].nom, "Livret"); assert.deepEqual(lieux(plan([ligne("Crédit", 100, { poche: "dette" })]), [], "p1").map((g) => [g.cle, g.nom]), [["dette", "Mes crédits"]]); assert.equal(lieux(null, A, "").length, 2);
  // Deux personnes au même endroit : deux portefeuilles.
  assert.equal(lieux(plan([ligne("Un", 100, { qui: "p1" }), ligne("Deux", 100, { qui: "p2" })]), [], "p1").length, 2);
});
test("à l’écran : le nom du portefeuille, même avec un seul support, et tous ses supports une fois ouvert", () => {
  depart(plan([ligne("Fonds Alpha", 5000, { enveloppe: "assurance-vie", plateforme: "Contrat Exemple", vers: "a1" })])); assert.match(page(), /Assurance vie, Contrat Exemple 2 supports .*?50 € Fonds Alpha .*?Fonds Bêta/, "un contrat montre tous ses supports, sans rien toucher"); const cle = Plan.plan().match(/data-a="dca-plier" data-v="([^"]+)"/)[1]; faire("dca-pf", { v: cle });
  assert.match(fiche(), /Fonds Alpha.*Aussi dans ce portefeuille.*Fonds Bêta Déjà dans ton patrimoine/); assert.match(fiche(), /Ajouter un support/);
  faire("plan-ligne-montant", { v: "m-a2" }, el("20")); assert.deepEqual(M().plan.lignes.map((l) => [l.nom, l.montant, l.vers, !!l.veille]), [["Fonds Alpha", 5000, "a1", false], ["Fonds Bêta", 2000, "a2", false]]); assert.match(fiche(), /20 € de trop/);
  faire("plan-ligne-montant", { v: "m-a2" }, el("")); assert.equal(M().plan.lignes[1].veille, true); assert.match(fiche(), /Le compte est bon/); faire("plan-ligne-montant", { v: "m-inconnu" }, el("20")); assert.equal(M().plan.lignes.length, 2);
});
test("un compte-titres garde ses autres lignes derrière un lien ; un contrat noté d’un bloc n’est pas un support", () => {
  depart(plan([ligne("Action Un", 5000)])); assert.match(page(), /Compte-titres, Courtier Exemple 1 support .*?Voir aussi 1 autre support de ton patrimoine/); assert.doesNotMatch(page(), /Action Gamma/); faire("dca-plus", { v: lieux(M().plan, E().actifs, E().personnes[0].id)[0].cle }); assert.match(page(), /Courtier Exemple 2 supports .*?Action Un.*Action Gamma/);
  const AV = { enveloppe: "assurance-vie", plateforme: "Contrat Exemple" }, entier = { id: "a9", nom: "Assurance vie (contrat entier)", classe: "assurance-vie", ...AV, valeur: 90000 }, miens = (p, L) => lieux(p, L, "p1")[0].miens.map((l) => l.nom);
  assert.deepEqual(miens(plan([ligne("Fonds Alpha", 5000, AV)]), [entier]), []); assert.deepEqual(miens(null, [entier, A[1]]), ["Fonds Bêta"]); assert.deepEqual(miens(null, [entier]), ["Assurance vie (contrat entier)"], "seul, il reste");
});
test("ajouter des supports à la suite, à 0 € aussi ; jamais deux fois le même", () => {
  depart(plan([ligne("Fonds Alpha", 5000, { enveloppe: "assurance-vie", plateforme: "Contrat Exemple", vers: "a1" })])); faire("dca-pf", { v: lieux(M().plan, E().actifs, E().personnes[0].id)[0].cle });
  faire("dca-neuf-nom", {}, el("Fonds Delta")); faire("dca-neuf-montant", {}, el("30")); faire("dca-neuf", {}, el()); faire("dca-neuf-nom", {}, el("Fonds Zéta")); faire("dca-neuf", {}, el()); faire("dca-neuf-nom", {}, el("fonds bêta")); faire("dca-neuf", {}, el());
  assert.deepEqual(M().plan.lignes.map((l) => [l.nom, l.montant, l.enveloppe, l.plateforme]), [["Fonds Alpha", 5000, "assurance-vie", "Contrat Exemple"], ["Fonds Delta", 3000, "assurance-vie", "Contrat Exemple"], ["Fonds Zéta", 0, "assurance-vie", "Contrat Exemple"]]);
  // Écrit mais pas ajouté : « C'est bon » l'ajoute au lieu de le perdre.
  faire("dca-neuf-nom", {}, el("Fonds Êta")); faire("dca-pf-ok", {}, el()); assert.equal(M().plan.lignes.at(-1).nom, "Fonds Êta");
});
test("valider garde les supports à 0 € de côté, et le mois d’après les retrouve", () => {
  depart(plan([ligne("Un", 5000), ligne("Deux", 0, { veille: true })])); assert.match(page(), /Un .*Deux/); faire("plan-valider", {}, el()); assert.deepEqual([M().plan.lignes.map((l) => l.nom), M().plan.garde.map((l) => l.nom), M().plan.valide], [["Un"], ["Deux"], true]); assert.match(page(), /1 versement pas encore coché/);
  faire("dca-pf", { v: Plan.plan().match(/data-a="dca-plier" data-v="([^"]+)"/)[1] }); assert.match(fiche(), /Deux Aucun versement ce mois-ci/); faire("dca-pf-changer"); assert.deepEqual([M().plan.valide, M().plan.lignes.length, M().plan.garde], [false, 2, undefined]); assert.match(brut(), /data-i="plan-ligne-montant"[^>]* data-v="Deux"/);
  const p = reporterPlan(clore(plan([ligne("Un", 5000, { fait: true }), ligne("Deux", 0, { veille: true })])), "2026-12", "2027-01"); assert.deepEqual(p.lignes.map((l) => [l.id, l.montant, !!l.veille, l.fait]), [["Un-2027-01", 5000, false, false], ["Deux-2027-01", 0, true, false]]); assert.equal(p.garde, undefined);
  assert.deepEqual(rouvrir(clore(plan([ligne("Un", 5000), ligne("Deux", 0)]))).lignes.map((l) => l.nom), ["Un", "Deux"]);
});
test("un support à 0 € ne prend jamais une part quand le montant monte", () => {
  const p = plan([ligne("Un", 5000), ligne("Deux", 0, { veille: true }), ligne("Trois", 5000)]); assert.deepEqual(repartir(p, 20000).lignes.map((l) => l.montant), [10000, 0, 10000]); assert.deepEqual(ajuster({ ...p, montant: 12000 }).lignes.map((l) => l.montant), [6000, 0, 6000]);
});
test("le maximum d’un geste : les montants fixés à la main ne bougent pas, les autres suivent", () => {
  depart(plan([ligne("Un", 5000, { fixe: true }), ligne("Deux", 4000, { fixe: true, fait: true })])); faire("dca-max", { v: "9900" }); assert.deepEqual([M().plan.montant, M().plan.lignes.map((l) => l.montant)], [9900, [5000, 4000]]); assert.match(page(), /Il manque 9 €/);
  depart(plan([ligne("Un", 5000), ligne("Deux", 5000)], { valide: true })); faire("dca-max", { v: "12000" }); assert.deepEqual(M().plan.lignes.map((l) => l.montant), [6000, 6000]); assert.equal(M().plan.valide, false);
});
test("un portefeuille sans nom : ses supports vont dans un autre d’un geste, et leur ligne du patrimoine suit", () => {
  const cree = { id: "c1", nom: "Fonds Oméga", classe: "etf", enveloppe: "assurance-vie", plateforme: "", valeur: 3000 }; depart(plan([ligne("Fonds Oméga", 3000, { enveloppe: "assurance-vie", plateforme: "", fait: true, cree: true, actif: "c1" }), ligne("Fonds Alpha", 5000, { enveloppe: "assurance-vie", plateforme: "Contrat Exemple", vers: "a1" })]), [...A, cree]);
  const L = lieux(M().plan, E().actifs, E().personnes[0].id), sans = L.find((g) => !g.plateforme), avec = L.find((g) => g.plateforme === "Contrat Exemple"); assert.equal(sans.lignes.length, 1); faire("dca-pf", { v: sans.cle }); assert.match(fiche(), /C’est chez qui \?.*Assurance vie, Contrat Exemple.*Écrire le nom/); faire("dca-pf-dans", { v: avec.cle });
  assert.equal(M().plan.lignes[0].plateforme, "Contrat Exemple"); assert.equal(E().actifs.find((a) => a.id === "c1").plateforme, "Contrat Exemple"); assert.match(fiche(), /Fonds Oméga.*Fonds Alpha|Fonds Alpha.*Fonds Oméga/); assert.equal(lieux(M().plan, E().actifs, E().personnes[0].id).filter((g) => g.enveloppe === "assurance-vie").length, 1);
});
test("renommer un portefeuille change aussi celui du patrimoine ; un support déplacé quitte son ancienne ligne", () => {
  depart(plan([ligne("Fonds Alpha", 5000, { enveloppe: "assurance-vie", plateforme: "Contrat Exemple", vers: "a1" })])); const q = E().personnes[0].id, cle = lieux(M().plan, E().actifs, q)[0].cle; faire("dca-pf", { v: cle }); faire("dca-pf-modifier"); faire("dpf-pf", {}, el("Contrat Neuf")); faire("dpf-ok", {}, el());
  assert.deepEqual([M().plan.lignes[0].plateforme, ...E().actifs.slice(0, 2).map((a) => a.plateforme)], ["Contrat Neuf", "Contrat Neuf", "Contrat Neuf"]); assert.match(fiche(), /Contrat Neuf/);
  ranger(E(), M().plan, ["Fonds Alpha"], { enveloppe: "cto", plateforme: "Courtier Exemple", qui: "" }); assert.equal(M().plan.lignes[0].vers, undefined, "la ligne du patrimoine d’avant garde son argent"); assert.equal(E().actifs[0].enveloppe, "assurance-vie"); assert.equal(renommer(E(), M().plan, "rien|du|tout", { enveloppe: "cto" }), 0);
});
test("créer un portefeuille, y mettre ses supports, le retirer du DCA", () => {
  depart(plan([ligne("Un", 5000)]), []); faire("dca-lieu-neuf"); faire("dpf-env", { v: "assurance-vie" }); faire("dpf-pf", {}, el("Contrat Tout Neuf")); faire("dpf-ok", {}, el()); assert.match(fiche(), /Assurance vie, Contrat Tout Neuf .*Ce portefeuille est vide/); faire("dca-neuf-nom", {}, el("Fonds Iota")); faire("dca-neuf-montant", {}, el("12,50")); faire("dca-neuf", {}, el()); assert.match(page(), /Assurance vie, Contrat Tout Neuf Fonds Iota/); assert.equal(M().plan.lignes[1].montant, 1250);
  faire("dca-pf-modifier"); faire("dpf-suppr", {}, el()); assert.match(fiche(), /Pour quand/); faire("dca-quitter-ok", { v: "tous" }); assert.deepEqual(M().plan.lignes.map((l) => l.nom), ["Un"]);
});
test("décocher pour changer : l’achat sort du patrimoine, l’argent revient, puis on recoche", () => {
  depart(plan([ligne("Fonds Alpha", 5000, { enveloppe: "assurance-vie", plateforme: "Contrat Exemple", vers: "a1" }), ligne("Action Gamma", 3000, { vers: "a3" })], { valide: true })); E().majAuto = true; const avant = JSON.stringify(E().actifs.map((a) => a.quantite)); E().payeur = Object.fromEntries(["", ...E().personnes.map((p) => p.id)].map((q) => [q, M().comptes[0].id])); const b = { closest: () => null, getBoundingClientRect: () => ({}), classList: { add() {}, remove() {} } }; faire("dca-tout", {}, b); assert.equal(M().plan.lignes.every((l) => l.fait), true); assert.equal(M().versements.length, 2);
  faire("plan-modifier"); faire("dca-pf", { v: lieux(M().plan, E().actifs, E().personnes[0].id)[0].cle }); assert.match(fiche(), /1 versement déjà coché Leur montant est verrouillé/); faire("dca-rouvrir", { v: lieux(M().plan, E().actifs, E().personnes[0].id)[0].cle }); assert.deepEqual(M().plan.lignes.map((l) => l.fait), [false, true]); faire("dca-rouvrir", { v: "Action Gamma" }); assert.equal(M().versements.length, 0); assert.equal(JSON.stringify(E().actifs.map((a) => a.quantite)), avant);
});
test("un support versé se renomme et change de portefeuille, son montant reste", () => {
  depart(plan([ligne("Fonds X", 5000, { fait: true })]), []); faire("plan-ligne", { v: "Fonds X" }); assert.match(fiche(), /50 € déjà versés/); assert.doesNotMatch(brut(), /data-i="pl-montant"/); faire("pl-nom", {}, el("Fonds Xi")); faire("pl-env", { v: "pea" }); faire("pl-pf", {}, el("Banque Exemple")); faire("pl-ok", {}, el()); assert.deepEqual(M().plan.lignes.map((l) => [l.nom, l.enveloppe, l.plateforme, l.montant, l.fait]), [["Fonds Xi", "pea", "Banque Exemple", 5000, true]]);
});
test("un contrat noté en entier reçoit ses supports sans redemander", () => {
  const T = [{ id: "c", nom: "Mon contrat", classe: "assurance-vie", plateforme: "Contrat Exemple", valeur: 100000 }]; assert.deepEqual(((d) => [d.cible, d.demander])(destination(ligne("Fonds Nu", 1000, { enveloppe: "assurance-vie", plateforme: "Contrat Exemple" }), T)), ["c", false]); assert.equal(destination(ligne("Fonds Nu", 1000, { enveloppe: "assurance-vie", plateforme: "Autre Contrat" }), T).demander, true);
});

// --- avec son IA ------------------------------------------------------------------------------------------------------------
const REPONSE = `MON CAP DCA
Nom | Montant | Fréquence | Compte | Courtier | ISIN | Titulaire
Fonds Alpha | 50 | chaque mois | Assurance vie | Contrat Exemple | | Alix
Fonds Bêta | 0 | | Assurance vie | Contrat Exemple | | Alix
Fonds Kappa | 0 | | Assurance vie | Contrat Exemple | | Alix
Fonds Lambda | 12,50 | chaque semaine | Compte-titres | Courtier Exemple | | Alix
Fonds Lambda | 20 | chaque mois | PEA | Courtier Exemple | | Alix
FIN`;
test("le message demande chaque portefeuille en entier, avec ce qui est déjà noté, jamais un montant", () => {
  const t = demande("dca", { jour: "2026-12-28", groupes: [{ nom: "Assurance vie, Contrat Exemple, Alix", supports: ["Fonds Alpha", "Fonds Bêta"] }] }); assert.match(t, /tous les supports qu’il contient/); assert.match(t, /- Assurance vie, Contrat Exemple, Alix : Fonds Alpha ; Fonds Bêta/); assert.match(t, /jamais une seule ligne pour tout le contrat/); assert.equal(lireTable(t), null);
  depart(plan([ligne("Fonds Alpha", 5000, { vers: "a1", enveloppe: "assurance-vie", plateforme: "Contrat Exemple" })])); faire("ia-prompt", { v: "dca" }); assert.match(fiche(), /tes portefeuilles : chaque support/);
});
test("la réponse de l’IA remplit tous les portefeuilles, sans doublon, à 0 € compris", () => {
  const lu = lireTableau(lireTable(REPONSE).rangs); assert.deepEqual(lu.lignes.map((l) => [l.nom, l.montant, l.enveloppe, l.titulaire]), [["Fonds Alpha", 5000, "assurance-vie", "Alix"], ["Fonds Bêta", 0, "assurance-vie", "Alix"], ["Fonds Kappa", 0, "assurance-vie", "Alix"], ["Fonds Lambda", 1250, "cto", "Alix"], ["Fonds Lambda", 2000, "pea", "Alix"]]); assert.equal(reunir(duProgramme(lu)).length, 5, "le même nom dans deux portefeuilles reste deux lignes");
  depart(plan([ligne("Fonds Alpha", 4000, { vers: "a1", enveloppe: "assurance-vie", plateforme: "Contrat Exemple" }), ligne("Fonds Lambda", 1000, { plateforme: "" })])); const n = Imp.poserDca({ programmes: [lu] }); assert.equal(n, 5); const t = nu(Imp.apercuDca()); assert.match(t, /Assurance vie, Contrat Exemple/); assert.match(t, /Aucun versement, il reste noté/); faire("dcai-ok", {}, null);
  const p = M().plan; assert.deepEqual(p.lignes.map((l) => [l.nom, l.montant, l.enveloppe, l.plateforme]), [["Fonds Alpha", 5000, "assurance-vie", "Contrat Exemple"], ["Fonds Lambda", 5000, "cto", "Courtier Exemple"], ["Fonds Lambda", 2000, "pea", "Courtier Exemple"]]); assert.deepEqual(p.garde.map((l) => l.nom), ["Fonds Kappa"], "Fonds Bêta est déjà dans son patrimoine : rien à ajouter");
  Imp.poserDca({ programmes: [lu] }); const C = comparer(M().plan, duProgramme(lu), E().actifs); assert.deepEqual(C.lignes.map((l) => l.etat), ["pareil", "la", "pareil", "pareil", "pareil"], "la même réponse une deuxième fois ne change rien");
});
test("un versement déjà coché garde son montant ; l’IA dit seulement chez qui il est", () => {
  const c = { id: "c1", nom: "Fonds Kappa", classe: "etf", enveloppe: "assurance-vie", plateforme: "", valeur: 3000 }, p = plan([ligne("Fonds Kappa", 3000, { enveloppe: "assurance-vie", plateforme: "", fait: true, cree: true, actif: "c1" })], { valide: true }), W = { actifs: [c], personnes: [{ id: "p1", nom: "Alix" }] }, C = comparer(p, [{ nom: "Fonds Kappa", montant: 9000, enveloppe: "assurance-vie", plateforme: "Contrat Exemple", sur: true }], W.actifs); assert.equal(C.lignes[0].etat, "range");
  const q = ecrire(p, C.lignes, { id: () => "n", E: W }); assert.deepEqual(q.lignes.map((l) => [l.montant, l.plateforme, l.fait]), [[3000, "Contrat Exemple", true]]); assert.equal(c.plateforme, "Contrat Exemple"); assert.equal(q.montant, 3000);
});
test("un tableau à soi sans portefeuille : un montant à zéro reste ignoré", () => { assert.deepEqual(lireTableau([["Nom", "Montant"], ["Exemple Un", "0"], ["Exemple Deux", "60"]]).lignes.map((l) => l.nom), ["Exemple Deux"]); assert.equal(nomLieu({ enveloppe: "pea", plateforme: "Ma banque" }), "PEA"); assert.equal(ligneMienne(A[0]).id, "m-a1"); });
