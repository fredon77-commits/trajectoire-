// Le patrimoine dit comme à l'oral : chaque phrase a sa lecture, et ses voisines gardent la leur.
import test from "node:test";
import assert from "node:assert/strict";
import { monde } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";

const Etat = await import("../app/js/etat.js"), { patrimoineDit } = await import("../app/js/pepite/patrimoinedit.js"), dites = async (quoi, L) => { for (const [q, t] of L) { monde("riche", quoi); assert.match(await fil().parle(q), t, q); } };

test("une ligne qui a pris ou perdu quelques pour cent : elle montre le calcul et demande", async () => {
  await dites("patrimoine", [["mon livret a a pris 3%", /3 090 €\. C’est bien ça/], ["mon etf a perdu 4 %", /4 800 €/], ["mon appart a pris 5%", /Je ne vois pas ce logement/], ["mon assurance vie a fait 3%", /Je ne vois pas « Assurance vie »/]]);
  for (const q of ["mon loyer a pris 3%", "mon salaire a augmenté de 5%", "mon etf a pris combien ?", "mon livret a a pris 3% ?"]) { monde("riche", "patrimoine"); assert.equal(patrimoineDit(q, Etat.E), null, q); }
});
test("ce qu'on n'a plus, ce qu'on a vendu, ce qu'on doit", async () => {
  await dites("patrimoine", [["je n'ai plus de livret a", /Supprimer « Livret A »/], ["j'ai fermé mon livret a", /Supprimer « Livret A »/], ["bitcoin c'est fini, j'ai tout vendu à 61000", /Vente notée : Bitcoin, 0,05 pour 3 050 €/], ["mon crédit immo est à 98000, mensualité 720, taux 1,8", /Crédit immobilier : 98 000 €/], ["j'ai remboursé 5000 de mon crédit", /ce qu’il te reste à rembourser/]]);
});
test("espèces, PER, studio loué", async () => {
  await dites("patrimoine", [["j'ai 300 euros en liquide", /Espèces : 300 €/], ["ajoute 300 euros d'espèces dans mon patrimoine", /Espèces : 300 €/], ["mon per est à 8 400", /PER.* : 8 400 €/], ["loue mon studio 480 par mois", /à quelqu’un, ou c’est toi qui paies/]]);
});
test("un calcul sur ce qui est noté, jamais une prévision", async () => {
  await dites("patrimoine", [["si le bitcoin tombe à 30000 je perds combien ?", /1 500 € de moins[\s\S]*pas une prévision/], ["et si la bourse baisse de 20% ?", /4 000 €, soit 1 000 € de moins/], ["si la crypto chute de 50 % ?", /3 000 € en crypto/], ["si l'or monte de 10%", /Je ne vois rien en or/], ["combien me rapporte mon livret a par an ?", /51 € d’intérêts/], ["le lep rapporte combien par an ?", /Je ne vois pas de LEP/], ["mon patrimoine en 2030 ?", /Personne ne peut le savoir/], ["je veux 100000 euros dans 15 ans", /Avec quel rendement par an/]]);
});
test("les fiches d'à côté", async () => {
  await dites("patrimoine", [["quand est-ce que je pourrai sortir mon pea ?", /Avant 5 ans/], ["j'ai hérité de 20000 euros", /je suis désolée/], ["je suis exposé à quoi ?", /répartition/], ["si je perds mon travail", /Sans nouveau revenu/]]);
  for (const p of ["budget", "epargne"]) { monde("riche", p); assert.equal(patrimoineDit("si le bitcoin tombe à 30000 je perds combien ?", Etat.E), null, p); }
});
