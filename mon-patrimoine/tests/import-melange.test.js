// Plusieurs fichiers d'un coup, tous types mélangés : chacun est reconnu seul, aucun n'arrête les autres. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, E, M, propres, CLE } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { importer } = await import("../app/js/ecrans/importer.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), dit = () => nu(importer()), [AN, MM] = CLE.split("-"), j = (n) => `${String(n).padStart(2, "0")}/${MM}/${AN}`;
const F = (name, x) => { const b = typeof x === "string" ? new TextEncoder().encode(x) : x; return { name, size: b.length, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; }, vrai = (p) => new Uint8Array(readFileSync(new URL(p, import.meta.url)));
const attendre = async () => { for (let i = 0; i < 300 && (i < 4 || /imp-attente/.test(importer())); i++) await new Promise((ok) => setTimeout(ok, 25)); };
const partir = (v = "releve") => { nav.feuilles = []; nav.pile = []; nav.page = "importer"; nav.p = { v }; faire("imp-autre"); }, donner = async (L, a = "imp-fichier") => { faire(a, {}, { files: L, value: "" }); await attendre(); };
const RELEVE = `Date;Libellé;Montant\n${j(3)};CARTE CARREFOUR MARKET;-54,30\n${j(5)};PRLV LOYER AGENCE DU PARC;-720,00\n${j(8)};VIR SALAIRE SOCIETE EXEMPLE;2180,00\n`, SUITE = `Date;Libellé;Montant\n${j(3)};CARTE CARREFOUR MARKET;-54,30\n${j(12)};PRLV ELECTRICITE;-68,00\n`, LIGNES = "Nom;ISIN;Quantité;PRU;Cours\nETF Exemple;FR0011869353;12;30,5;35,25\n";
const PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]);

test("relevé, liste de placements, photo et PDF protégé ensemble : chacun à sa place, rien n’est perdu", async () => {
  monde("simple", "patrimoine"); partir(); const avant = E().actifs.length; await donner([F("releve.csv", RELEVE), F("placements.csv", LIGNES), F("photo.jpg", PHOTO), F("protege.pdf", vrai("./import-lecture/mdp.pdf")), F("placements-2.csv", LIGNES.replace("ETF Exemple", "Fonds Exemple").replace("FR0011869353", "FR0000120073"))]);
  assert.match(dit(), /Un mot de passe \? Fichier 4 sur 5 : protege\.pdf/); assert.match(dit(), /Passer ce fichier/); faire("imp-passer"); await attendre();
  assert.match(dit(), /photo\.jpg .*photo ou une image/); assert.match(dit(), /3 fichiers lus dont 2 listes de placements, juste après/); assert.match(dit(), /Ajouter un autre fichier/); assert.match(dit(), /3 opérations/);
  faire("imp-ok", {}, null); assert.ok(M().releves?.length, "le relevé est dans le mois"); assert.equal(nav.page, "importer"); assert.match(dit(), /ligne dans placements\.csv/, "la première liste s’ouvre juste après"); assert.match(dit(), /Passer, voir la suivante \(1\)/);
  faire("imp-env", { v: "cto" }); faire("imp-lignes-ok"); assert.equal(E().actifs.length, avant + 1); assert.match(dit(), /ligne dans placements-2\.csv/); faire("imp-env", { v: "pea" }); faire("imp-lignes-ok"); assert.equal(E().actifs.length, avant + 2); assert.equal(nav.page, "patrimoine");
});
test("un fichier ajouté ensuite s’additionne, le même jour n’est pas compté deux fois, et un fichier se retire", async () => {
  monde("simple", "budget"); E().abo = { actif: true, formule: "mensuel" }; partir(); await donner([F("a.csv", RELEVE)]); assert.match(dit(), /3 opérations/); assert.doesNotMatch(dit(), /fichiers lus/);
  await donner([F("b.csv", SUITE)], "imp-encore"); assert.match(dit(), /2 fichiers lus/); const puces = [...importer().matchAll(/data-a="imp-compte" data-g="([^"]+)" data-v="([^"]+)"/g)].map((m) => ({ g: m[1], v: m[2] })), compte = M().comptes[0].id;
  for (const g of new Set(puces.map((p) => p.g))) faire("imp-compte", { g, v: compte }); assert.match(dit(), /J’ai rangé 4 opérations|Tout est rangé : 4 opérations|4 opérations/, "3 + 2, moins le même achat vu deux fois");
  const b = importer().match(/data-a="imp-oter" data-v="([^"]+)" aria-label="Retirer b\.csv"/)[1]; faire("imp-oter", { v: b }); assert.doesNotMatch(dit(), /fichiers lus/); assert.doesNotMatch(dit(), /b\.csv/);
});
test("le compte déjà choisi le reste quand on ajoute un fichier", async () => {
  monde("simple", "budget"); M().comptes.push({ id: "c-bis", nom: "Compte joint", solde: 1000 }); partir(); await donner([F("a.csv", RELEVE)]); const g = importer().match(/data-a="imp-compte" data-g="([^"]+)" data-v="c-bis"/)[1]; faire("imp-compte", { g, v: "c-bis" });
  await donner([F("b.csv", SUITE)], "imp-encore"); assert.match(importer(), /class="puce on" aria-pressed="true" data-a="imp-compte" data-g="[^"]+" data-v="c-bis"/, "la réponse donnée n’est pas redemandée");
});
test("sans le parcours patrimoine, les listes de placements sont expliquées en une seule carte, et le relevé passe quand même", async () => {
  monde("simple", "budget"); partir(); await donner([F("placements.csv", LIGNES), F("releve.csv", RELEVE), F("autres.csv", LIGNES)]); assert.match(dit(), /placements\.csv, autres\.csv Ce sont des listes de placements, pas des relevés de compte\. Elles se rangent dans le parcours « Tout mon patrimoine »/); assert.equal((importer().match(/Voir ce parcours/g) || []).length, 1); assert.match(dit(), /3 opérations/);
});
test("depuis l’onglet des placements : un relevé glissé par erreur est reconnu, et un fichier inconnu ne parle pas de colonnes de banque", async () => {
  monde("simple", "patrimoine"); partir("portefeuille"); await donner([F("releve.csv", RELEVE)]); assert.match(dit(), /Ton relevé/); assert.match(dit(), /3 opérations/);
  partir("portefeuille"); await donner([F("placements.csv", LIGNES)]); assert.match(dit(), /1 ligne dans placements\.csv/); partir("portefeuille"); await donner([F("note.txt", "bonjour\nceci est une note\n")]); assert.match(dit(), /note\.txt/); assert.doesNotMatch(dit(), /undefined|\bnull\b/);
});
