// Une liste de charges dite d'un trait ou collée : chaque ligne garde son nom, sa somme et son jour. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, monde } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";
const { aPlat, enListe } = await import("../app/js/pepite/liste.js"), lue = (q) => enListe(q, E())?.map((a) => [a.args.nom, a.args.montant, a.args.jour ?? null]) ?? null;

test("une liste annoncée se lit élément par élément, même avec des mots qui font penser à autre chose", () => {
  monde("vide", "budget"); const L = "prêt immo 90, assurance du prêt immo 88, garantie décès Alix 7, tenue de compte 2, accidents de la vie 8, cours de dessin 31";
  for (const t of ["Mes charges fixes :", "voici mes charges fixes :", "Ajoute mes abonnements :", "Mes charges du mois :", "mes prélèvements :"]) { const r = lue(`${t} ${L}`); assert.deepEqual(r?.map((x) => x[1]), [9000, 8800, 700, 200, 800, 3100], t); assert.deepEqual(r.map((x) => x[0]).slice(2), ["Garantie décès Alix", "Tenue de compte", "Accidents de la vie", "Cours de dessin"]); }
  assert.deepEqual(lue("Mes charges : loyer 600 le 5, box 25€/mois le 12, crédit auto 1 230,50 et eau 20"), [["Loyer", 60000, 5], ["Box", 2500, 12], ["Crédit auto", 123050, null], ["Eau", 2000, null]]);
  assert.deepEqual(enListe("mes revenus : salaire 1500, caf 200, pension 100", E()).map((a) => a.args.liste), ["revenus", "revenus", "revenus"]); assert.equal(enListe("mes charges : loyer 600, loyer 20, frais bancaires 2", E())[2].args.passee, undefined, "une charge qui revient, pas une dépense déjà passée");
});
test("ce qui n'est pas une liste nette suit le chemin habituel", () => {
  monde("vide", "budget"); for (const q of ["loyer 600, box 25, eau 20", "mes charges : loyer 600, box 25", "mes charges : c'est cher, 600 de loyer, tu trouves pas ?", "mes comptes : perso 600, joint 25, livret 20", "mes charges fixes : loyer 600, box, eau 20", "combien font mes charges : loyer 600, box 25, eau 20", "supprime mes charges : loyer 600, box 25, eau 20", "mes charges fixes", ""]) assert.equal(enListe(q, E()), null, q);
});
test("des lignes collées : un retour à la ligne sépare toujours", () => {
  assert.equal(aPlat("mes charges fixes\nCrèche 140\nAssurance chat 18,20\nEau 50"), "mes charges fixes : Crèche 140, Assurance chat 18,20, Eau 50"); assert.equal(aPlat("- Loyer : 600 €\n• Box : 25 €"), "Loyer : 600 €, Box : 25 €"); for (const q of ["loyer 600", "bonjour\nça va ?", "j'ai payé 20 euros\nmerci"]) assert.equal(aPlat(q), q); assert.equal(aPlat(null), null);
});
test("collée à Pépite, la liste passe entière, d'un seul oui", async () => {
  monde("vide", "budget"); M().charges = []; let f = fil(); assert.match(await f.parle("mes charges fixes\nCrèche des Lilas 140\nAssurance chat 18,20\nEau 50"), /3 charges, 208,20 €/); await f.parle("oui"); assert.deepEqual(M().charges.map((c) => c.montant), [14000, 1820, 5000]);
  monde("vide", "budget"); f = fil(); await f.parle("remplis mes charges"); assert.match(await f.parle("loyer 600\ncrèche des lilas 140\nassurance chat 18,20"), /Loyer 600 €, Crèche des lilas 140 €, Assurance chat 18,20 €/);
  monde("vide", "budget"); f = fil(); await f.parle("remplis mes comptes"); assert.match(await f.parle("crédit agricole 75,30\nboursorama 340"), /75,30 €, Boursorama 340 €/);
});
test("deux comptes : une seule question pour toute la liste, et « sur le compte joint » change toute la carte", async () => {
  monde("couple", "budget"); M().charges = []; M().genere = null; const f = fil(), Q = await f.parle("Mes charges fixes : loyer 600, box 25, tenue de compte 2"); assert.match(Q, /Ces 3 lignes partent de quel compte/); assert.match(await f.parle("compte joint"), /3 charges, 627 €/); await f.parle("oui"); const C = new Set(M().charges.map((c) => c.compte)); assert.equal(C.size, 1); assert.match(M().comptes.find((c) => C.has(c.id)).nom, /joint/i);
});
test("ce qui se ressemble reste séparé : le prêt et son assurance, l'eau et le chauffe-eau", async () => {
  monde("vide", "budget"); M().charges = []; const f = fil(); await f.parle("Mes charges fixes : prêt immo 90, assurance du prêt immo 88, eau 20"); await f.parle("oui"); assert.equal(M().charges.length, 3); await f.parle("ajoute la charge chauffe-eau 14"); await f.parle("oui"); assert.deepEqual(M().charges.map((c) => c.montant), [9000, 8800, 2000, 1400]);
});
