// Défauts trouvés par les testeurs de la vague 1 : import, salon, historique. Noms et montants inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { nettoyer, classer, corriger } from "../app/js/calculs/classement.js";
import { lireReleve } from "../app/js/calculs/import.js";
import { examiner } from "../app/js/services/moderation.js";

const postes = [{ id: "c", nom: "Courses", icone: "cart", budget: null, ops: [] }, { id: "v", nom: "Voiture", icone: "car", budget: null, ops: [] }];
const op = (id, libelle, montant = -2000) => ({ id, date: "2026-11-10", montant, libelle });

test("28 : le commerçant écrit après le numéro de carte n'est pas perdu", () => {
  for (const [l, n] of [
    ["PAIEMENT PAR CARTE X1234 LA TABLE DU PORT 01/01", "La Table du Port"], ["PAIEMENT PAR CARTE X1234 ZEBULON 03/01", "Zebulon"], ["PAIEMENT PAR CARTE X1234 GARAGE DU LAC 02/01", "Garage du Lac"],
    ["CARTE 4974XXXXXXXX1234 ZEBULON", "Zebulon"], ["ACHAT CB N° 1234 ZEBULON 03/01", "Zebulon"], ["CB X1234 LE PETIT ZINC 12/11", "Le Petit Zinc"],
  ]) assert.equal(nettoyer(l).toLowerCase(), n.toLowerCase(), l);
  // Le numéro à la fin s'efface toujours, avec ce qui le suit.
  assert.equal(nettoyer("CARTE 12/12 CARREFOUR CITY 75011 PARIS CB*1234"), "Carrefour City"); assert.equal(nettoyer("ZEBULON CARTE 1234 PAIEMENT 03/01"), "Zebulon");
});
test("28 : répondre à une question ne déplace pas les lignes déjà bien rangées", () => {
  const L = classer([op("a", "PAIEMENT PAR CARTE X1234"), op("b", "PAIEMENT PAR CARTE X1234")], { postes }), sure = { ...L[1], sur: true, poste: "v", genre: "depense" };
  const R = corriger([L[0], sure], L[0], { genre: "depense", nom: "Courses", poste: "Courses" }, { toutes: true, flous: true }); assert.equal(R[0].poste, "Courses"); assert.equal(R[1].poste, "v");
  assert.equal(corriger([L[0], sure], L[0], { genre: "depense", nom: "Courses", poste: "Courses" }, { toutes: true })[1].poste, "Courses", "choisir « toutes les lignes » les prend toutes");
});
test("42 : une date impossible n'empêche pas de lire le reste du relevé", async () => {
  for (const faux of ["30/02/2026", "31/11/2026"]) {
    const t = `Date;Libellé;Montant\n16/11/2026;CARTE ZEBULON;-12,00\n20/11/2026;CARTE CARREFOUR;-34,20\n${faux};CARTE FANTOME;-5,00\n27/11/2026;VIR SALAIRE;1500,00\n`;
    const r = await lireReleve(new TextEncoder().encode(t), "releve.csv", { aujourdhui: "2026-12-01" }); assert.ok(r.ok, faux + " " + r.erreur); const O = r.comptes.flatMap((x) => x.ops);
    assert.equal(O.length, 3); assert.ok(!O.some((o) => /FANTOME/.test(o.libelle))); assert.match(JSON.stringify(r.avis), /ligne n.a pas pu être lue/, "la ligne laissée de côté se voit");
  }
});
test("40 : le salon refuse les appels à se faire du mal, à partir ailleurs, et les liens espacés", () => {
  for (const t of ["tu devrais te tuer", "Tu ferais mieux de te tuer", "personne te regrettera, fais-le", "le monde irait mieux sans toi", "mets fin à tes jours", "tu ne manquerais à personne"]) assert.equal(examiner(t).regle, "suicide", t);
  for (const t of ["Rejoins mon telegram @richesse", "viens sur mon whatsapp", "mon telegram @richesse", "ajoute mon snap"]) assert.equal(examiner(t).regle, "arnaques", t);
  for (const t of ["visite bit . ly / gagner", "va voir mon-site . com"]) assert.equal(examiner(t).regle, "liens", t);
});
test("40 : les phrases ordinaires passent toujours", () => {
  for (const t of ["Je me tue au travail pour 1 400 €", "tu vas te tuer à la tâche avec deux emplois", "On a un groupe telegram familial pour les courses", "Regarde sur service-public . fr", "J’ai supprimé mon telegram", "Mon solde est de 12 . 5 €", "Personne ne regrettera cette banque", "Tu ferais mieux de tuer ce crédit en premier", "Ta famille ira mieux avec un budget", "Tu devrais te tuer un peu moins au boulot."]) assert.deepEqual(examiner(t), { ok: true }, t);
});
test("39 : un numéro de carte suivi d'une ponctuation est masqué", async () => {
  const S = new Map(); globalThis.localStorage = { getItem: (k) => S.get(k) ?? null, setItem: (k, v) => S.set(k, String(v)), removeItem: (k) => S.delete(k) };
  const { trier } = await import("../app/js/services/conversations.js"), dit = (t) => trier([{ de: "moi", texte: t }])[0].texte;
  for (const t of ["Mon numéro de carte est 4970 1012 3456 7890.", "Ma carte est 4970 1012 3456 7890, elle est sûre ?", "carte:4970101234567890!", "(4970-1012-3456-7890)"]) assert.ok(!/7890|4970/.test(dit(t)), dit(t));
  for (const t of ["Loyer 600 €, box 25 €.", "Le 12/11/2026, 1 250,50 €."]) assert.equal(dit(t), t);
});
test("45 : un compteur d'imports négatif ou faux ne donne pas des imports gratuits", async () => {
  const { readFileSync } = await import("node:fs"), t = readFileSync(new URL("../app/js/ecrans/importer.js", import.meta.url), "utf8");
  assert.equal([...t.matchAll(/E\.vus\.imports/g)].length, [...t.matchAll(/Math\.max\(0, Math\.round\(\+E\.vus\.imports\) \|\| 0\)/g)].length + 1); // le « + 1 » est l'endroit où l'on écrit
});
