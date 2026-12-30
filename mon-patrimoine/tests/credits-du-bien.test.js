// Chaque crédit n'est retiré que d'un seul bien, et un logement peut en avoir deux.
import test from "node:test";
import assert from "node:assert/strict";
import { creditsDuBien } from "../app/js/calculs/credits.js";
const bien = (id, nom, valeur, classe = "residence") => ({ id, nom, classe, valeur }), credit = (id, nom, valeur, classe = "credit-immo") => ({ id, nom, classe, valeur });
const de = (A, id) => { const r = creditsDuBien({ actifs: A }, A.find((x) => x.id === id)); return [r.L.map((x) => x.id), r.ailleurs.map((x) => x.id)]; };

test("« Maison » ne prend pas le crédit de « Maison de campagne »", () => {
  const A = [bien("a", "Maison", 25000000), bien("b", "Maison de campagne", 12000000, "secondaire"), credit("k", "Crédit Maison de campagne", 9000000)]; assert.deepEqual([de(A, "a"), de(A, "b")], [[[], []], [["k"], []]]);
  const B = [bien("a", "Appartement", 21000000), bien("b", "Appartement Exemple", 12000000), credit("k", "Crédit Appartement Exemple", 6500000)]; assert.deepEqual([de(B, "a")[0], de(B, "b")[0]], [[], ["k"]]);
});
test("un prêt à taux zéro à côté du prêt principal : les deux sont retirés du seul logement", () => {
  const A = [bien("a", "Résidence principale", 25000000), credit("k", "Crédit Résidence principale", 18000000), credit("z", "Prêt à taux zéro", 4000000)]; assert.deepEqual(de(A, "a"), [["k", "z"], []]);
});
test("deux logements et un prêt sans nom : on ne devine pas, on le dit", () => {
  const A = [bien("a", "Résidence principale", 25000000), bien("b", "Studio Exemple", 9000000, "locatif"), credit("k", "Crédit Résidence principale", 18000000), credit("z", "Prêt à taux zéro", 4000000)]; assert.deepEqual([de(A, "a"), de(A, "b")], [[["k"], ["z"]], [[], ["z"]]]);
});
test("un crédit auto va à la voiture, un prêt perso à personne, un crédit soldé ne compte plus", () => {
  const A = [bien("v", "Voiture", 900000, "voiture"), bien("a", "Résidence principale", 25000000), credit("k", "Crédit Voiture", 300000, "credit-auto"), credit("c", "Prêt perso", 200000, "credit-conso"), credit("s", "Crédit Résidence principale", 0)]; assert.deepEqual([de(A, "v"), de(A, "a")], [[["k"], []], [[], []]]);
});
