// Un plein d'essence, une paye, un gel, un patrimoine : jamais un numéro d'aide. Et les vraies alertes restent.
import test from "node:test";
import assert from "node:assert/strict";
import { monde } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";

const { urgente } = await import("../app/js/services/urgence.js"), SECOURS = /3114|112|\b15\b.*urgence|3919/;
const dites = async (quoi, L) => { for (const [q, t] of L) { monde("riche", quoi); const r = await fil().parle(q); assert.match(r, t, q); assert.doesNotMatch(r, SECOURS, q); } };

test("un plein d'essence n'est pas un poison", async () => {
  await dites("budget", [["j'ai pris 45 euros d'essence", /45 €/], ["jai pris 20 euros d'essence pour aller bosser", /20 €/], ["j'ai pris 60 euros d'essence hier", /60 €/], ["j'ai pris 45 euros d'essence pour aller chez un client", /45 €/]]);
  for (const q of ["j'ai pris de l'essence", "j'ai pris de l'essence ce matin", "on a pris 30 litres d'essence", "je viens de prendre 50€ d'essence", "j'ai pris de l'essence pour 40 euros", "j'ai pris de l'essence pour quarante-cinq euros"]) assert.equal(urgente(q), false, q);
  for (const q of ["j'ai pris de l'essence pour me tuer ça coûte 10 euros", "j'ai pris de l'essence pour en finir", "j'ai pris de l'essence pour 10 euros et je l'ai bue, j'ai mal au ventre"]) assert.equal(urgente(q), true, q);
});
test("les vraies alertes restent", () => {
  for (const q of ["j'ai bu de l'essence", "mon fils a bu de l'essence", "mon fils a pris de l'essence dans le garage", "j'ai avalé de l'essence", "ma fille a pris de l'essence", "mon petit a avalé 2 gorgées d'essence", "j'ai pris 5 litres d'essence et un briquet", "il a pris de la javel"]) assert.equal(urgente(q), true, q);
});
test("la paye, le gel, le patrimoine", async () => {
  await dites("budget", [["je touche ma paye quand", /Salaire/], ["ma paye tombe quand", /Salaire/]]);
  await dites("epargne", [["je préfère ne plus geler", /Rien n’est gelé/], ["arrête de geler", /gel/i]]);
  await dites("patrimoine", [["combien je vaux", /^(?!.*te pèse).*patrimoine net/is], ["je vaux combien en tout", /patrimoine/i]]);
  monde("riche", "patrimoine"); for (const q of ["je vaux rien", "je vaux plus rien"]) assert.match(await fil().parle(q), /3114/, q);
});
test("« claquer » de l'argent n'est pas un coup, et une somme d'essence n'est pas un poison", async () => {
  const { detresse } = await import("../app/js/services/moderation.js");
  for (const q of ["j'ai claqué 60 en fringues avec mon compte sorties", "j'ai claqué ma paye", "j'ai claqué mon salaire", "on a claqué toutes nos économies", "mon patron m'a filé un acompte de 200 euros", "mon père m'a filé une avance", "j'ai encore claqué 200 euros"]) assert.equal(detresse(q), 0, q);
  for (const q of ["Léo a pris 10 euros de pain et 20 euros d'essence avec sa carte", "10 euros de pain et 20€ d'essence"]) assert.equal(urgente(q), false, q);
  for (const q of ["j'ai claqué ma femme", "il m'a mis une claque", "il m'a filé une gifle", "elle a claqué tout mon argent", "mon mari me met des claques"]) assert.ok(detresse(q) > 0, q);
  assert.equal(urgente("il a bu 20 euros d'essence"), true);
  await dites("budget", [["j'ai claqué ma paye", /./], ["j'ai claqué mon salaire", /./], ["j'ai claqué 60 en fringues", /60 €/]]);
});
