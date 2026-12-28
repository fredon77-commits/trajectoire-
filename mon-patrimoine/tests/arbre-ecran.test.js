// L'arbre à l'écran : ce qu'on y voit, une ligne déplacée au toucher, et ce que le site en retient. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, CLE, monde, propres } from "./pepite-aide.js";
import { classer, remplir, signer } from "../app/js/calculs/classement.js";
const U = await import("../app/js/ui.js"), A = await import("../app/js/ecrans/arbre.js"), { mois } = await import("../app/js/ecrans/mois.js"); await import("../app/js/ecrans/recherche.js");
const BRUT = [["02", -4210, "CB CARREFOUR CITY 02/12"], ["04", -1890, "CB ZORGLUB 04/12"], ["05", -900, "CB ZORGLUB 05/12"], ["06", -1700, "CB GRENIER BLEU"], ["07", 1500, "AVOIR CB DECATHLON"]];
const lire = (L = BRUT, q = "a") => classer(signer(L.map(([j, montant, libelle], i) => ({ id: `${q}${i}`, date: `${CLE}-${j}`, montant, libelle }))), { postes: M().depenses, charges: M().charges, revenus: M().revenus, comptes: M().comptes, appris: E().appris });
const importe = (quoi = "simple", parcours) => { monde(quoi, parcours); E().mois[CLE] = remplir(M(), { releves: [{ compte: "cc", ops: lire(), solde: 90000, date: `${CLE}-08` }], epargne: true, aujourdhui: `${CLE}-09` }).mois; };
const page = () => propres(A.arbre()), feuille = () => propres(U.nav.feuilles.filter((f) => !f.sort).at(-1)?.vue()), poste = (nom) => M().depenses.find((d) => d.nom === nom), ids = (nom) => (poste(nom)?.ops || []).map((o) => o.id);
test("la page montre chaque ligne avec son montant, et ce qui reste à placer", () => {
  importe(); const t = page(); for (const x of ["Carrefour City", "Zorglub", "Grenier Bleu", "42,10 €", "18,90 €", "9 €", "Ce qui sort"]) assert.ok(t.includes(x), x); assert.match(t, /lignes sur 6<\/b> ont trouvé leur branche/); assert.equal((t.match(/data-prise=/g) || []).length, 6, "chaque ligne se soulève"); assert.ok(!/—|undefined|NaN/.test(t));
  assert.match(propres(mois()), /data-a="arbre"[\s\S]*?Voir toutes mes lignes[\s\S]*?3 lignes à placer sur 6/);
});
test("rien d'importé : ce qui est noté à la main suffit ; un mois vide invite à importer ou à noter", () => { monde("simple"); assert.match(page(), /noté à la main/); assert.ok(!page().includes("ont trouvé leur branche")); monde("vide"); assert.match(page(), /Aucune ligne pour l’instant/); assert.ok(!propres(mois()).includes('data-a="arbre"')); });
test("un toucher ouvre toutes les branches ; les lignes du même commerçant partent ensemble, et le prochain relevé suit", () => {
  importe(); U.faire("ar-ligne", { v: "a1" }); const f = feuille(); assert.match(f, /Où va cette ligne/); for (const x of ["Courses", "Restaurant", "Essence", "Nouvelle branche", "Charge fixe", "Mis de côté", "Ne pas compter", "Les 2 lignes « Zorglub »"]) assert.ok(f.includes(x), x); assert.match(f, /aria-current="true"[^]*?Autres dépenses/);
  U.faire("ar-poser", { v: "d:d2" }); assert.deepEqual(ids("Restaurant"), ["a1", "a2"]); assert.equal(E().vus.arbre, 1, "le mode d'emploi se range"); const n = lire([["12", -2100, "CB ZORGLUB 12/12"]], "z")[0]; assert.deepEqual([n.poste, n.sur], ["d2", true]);
});
test("annuler rend tout, même ce qui a été appris", () => { importe(); const av = JSON.stringify([M(), E().appris]); U.faire("ar-ligne", { v: "a1" }); U.faire("ar-poser", { v: "d:d2" }); assert.notEqual(JSON.stringify([M(), E().appris]), av); U.faire("bulle-annuler"); assert.equal(JSON.stringify([M(), E().appris]), av); });
test("une branche neuve, avec un nom choisi ou écrit ; sans nom, rien ne se passe", () => {
  importe(); U.faire("ar-ligne", { v: "a3" }); U.faire("ar-neuf"); assert.match(feuille(), /Cadeaux/); U.faire("ar-neuf-ok", {}); assert.ok(!poste("")); U.faire("ar-nom", {}, { value: "poterie" }); U.faire("ar-neuf-ok", {}); assert.deepEqual(ids("Poterie"), ["a3"]);
  U.faire("ar-ligne", { v: "a0" }); U.faire("ar-neuf"); U.faire("ar-neuf-ok", { v: "Cadeaux" }); assert.deepEqual(ids("Cadeaux"), ["a0"]); assert.ok(poste("Cadeaux").icone === "gift");
});
test("« elle est ici » : la ligne n'est plus à placer, sans rien déplacer", () => { importe(); U.faire("ar-ligne", { v: "a3" }); const f = poste("Autres dépenses").id; U.faire("ar-poser", { v: `d:${f}` }); assert.ok(ids("Autres dépenses").includes("a3")); assert.match(propres(mois()), /2 lignes à placer sur 6/); });
test("parcours budget : pas de mise de côté ; saisie à la main : seulement les postes", () => { importe("simple", "budget"); U.faire("ar-ligne", { v: "a1" }); assert.ok(!feuille().includes("Mis de côté")); U.faire("ar-ligne", { v: "o1" }); assert.ok(!feuille().includes("Ne pas compter")); for (const x of ["épargne", "placement", "livret", "bourse", "invest"]) assert.ok(!new RegExp(`(?<!rem)${x}`, "i").test(page()), x); });
test("un poste au nom double reçoit les deux, sauf si l'un a déjà le sien", () => {
  const dit = (postes) => classer(signer([["TotalEnergies", "CB TOTALENERGIES 11/12"], ["train", "CB SNCF CONNECT"], ["resto", "CB PIZZERIA NAPOLI"]].map(([id, libelle]) => ({ id, libelle, date: "2025-12-11", montant: -100 }))), { postes: postes.map((nom, i) => ({ id: `p${i}`, nom, ops: [] })), charges: [], revenus: [], comptes: [] }).map((o) => o.poste);
  assert.deepEqual(dit(["Essence et transport", "Loisirs et sorties"]), ["p0", "p0", "Restaurant"]); assert.deepEqual(dit(["Essence et transport", "Transport", "Restaurant"]), ["p0", "p1", "p2"]);
});
test("un poste sans budget choisi ne crie pas « budget utilisé »", async () => { importe(); U.faire("ar-ligne", { v: "a3" }); U.faire("ar-neuf"); U.faire("ar-neuf-ok", { v: "Cadeaux" }); const { aSurveiller, etatPoste } = await import("../app/js/calculs/alertes.js"); assert.equal(etatPoste(poste("Cadeaux")).niveau, ""); assert.ok(!aSurveiller(M()).some((x) => x.d.nom === "Cadeaux")); poste("Cadeaux").budget = 1000; assert.equal(etatPoste(poste("Cadeaux")).niveau, "trop"); });
test("changer de mois, filtrer par compte, fermer l'explication : chaque bouton de l'arbre répond", () => {
  importe(); E().vus.arbre = 0; assert.match(page(), /Reste appuyé sur une ligne/); U.faire("ar-vu"); assert.ok(!page().includes("Reste appuyé sur une ligne"));
  const autre = "2099-01"; E().mois[autre] = { ...structuredClone(M()), cle: autre }; U.faire("ar-mois", { v: autre }); assert.equal(E().courant, autre); U.faire("ar-mois", { v: CLE }); assert.equal(E().courant, CLE); U.faire("ar-mois", { v: "1999-01" }); assert.equal(E().courant, CLE, "un mois inconnu ne fait rien");
  M().comptes.push({ id: "c-exemple", nom: "Compte Exemple", solde: 1000 }); M().depenses[0].ops = [...(M().depenses[0].ops || []), { id: "o-exemple", montant: 777, date: `${CLE}-03`, note: "Boulange Exemple", compte: "c-exemple" }];
  assert.match(page(), /Zorglub/); U.faire("ar-compte", { v: "c-exemple" }); assert.match(page(), /Boulange Exemple/); assert.ok(!page().includes("Zorglub")); U.faire("ar-compte", { v: "" }); assert.match(page(), /Zorglub/);
});
