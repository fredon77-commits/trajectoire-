// Les sommes, les dates et les durées dites à l'oral. L'attendu est écrit à la main.
import { test } from "node:test";
import assert from "node:assert/strict";
import { reperer, montants } from "../app/js/pepite/nombres.js";

const sommes = (t) => montants(t).map((x) => (x.moins ? -x.centimes : x.centimes));
test("les sommes en chiffres", () => {
  for (const [t, ...v] of [["loyer 600", 60000], ["loyer 600€", 60000], ["600 euros de loyer", 60000], ["box 25,50", 2550], ["41 euros 50", 4150], ["41€50", 4150], ["1 200,50 €", 120050], ["1.200 euros", 120000], ["1200", 120000], ["box =;25€", 2500], ["loyer = 600€, box =;25€", 60000, 2500], ["loyer 600 box 25 électricité 80", 60000, 2500, 8000], ["25 000 euros", 2500000], ["moins 80 euros", -8000], ["-80 €", -8000], ["12 euros et 5 centimes", 1205], ["13e mois 1500", 150000]]) assert.deepEqual(sommes(t), v, t);
});
test("les sommes en lettres, comme la dictée les écrit", () => {
  for (const [t, ...v] of [["six cents euros", 60000], ["six cent euro", 60000], ["vingt-cinq euros", 2500], ["vingt cinq", 2500], ["quatre-vingts euros", 8000], ["quatre vingt dix euros", 9000], ["quatre-vingt-dix-neuf", 9900], ["soixante et onze euros", 7100], ["mille deux cents", 120000], ["mille huit cent cinquante euros", 185000], ["deux mille euros", 200000], ["quarante et un euros cinquante", 4150], ["vingt-cinq quatre-vingt-dix-neuf", 2599], ["loyer six cent euro box vingt cinq", 60000, 2500], ["une centaine d'euros", 10000], ["septante euros", 7000]]) assert.deepEqual(sommes(t), v, t);
});
test("deux lectures possibles : la deuxième est donnée, jamais choisie en silence", () => {
  const [a] = montants("deux mille cinq"); assert.deepEqual([a.centimes, a.autre].sort(), [200500, 250000]);
  assert.deepEqual([montants("trente quatre vingt")[0].centimes, montants("trente quatre vingt")[0].autre].sort(), [3080, 3420]);
});
test("ce qui n'est pas une somme n'en devient pas une", () => {
  for (const t of ["en 2027", "j'ai 2 comptes", "le 12", "le 5 janvier", "dans 3 mois", "un loyer", "appelle le 06 12 34 56 78", "3,5 %"]) assert.deepEqual(sommes(t), [], t);
});
test("les jours, les mois, les durées et les taux", () => {
  const un = (t, type) => { const { type: _, debut, fin, texte, ...x } = reperer(t).find((y) => y.type === type); return x; };
  assert.equal(un("le 12", "jour").jour, 12); assert.equal(un("le premier", "jour").jour, 1); assert.equal(un("le 12 80 euros", "jour").jour, 12); assert.deepEqual(sommes("le 12 80 euros"), [8000]);
  assert.equal(un("le 5 janvier", "jour").mois, 1); assert.deepEqual([un("janvier 2027", "mois").mois, un("janvier 2027", "mois").annee], [1, 2027]);
  assert.deepEqual([un("sur 20 ans", "duree").valeur, un("sur vingt ans", "duree").unite], [20, "ans"]); assert.equal(un("à 3,5 %", "taux").valeur, 3.5); assert.equal(un("à trois pour cent", "taux").valeur, 3);
});
test("aucune phrase ne fait planter le repérage", () => { for (const t of ["", null, undefined, "€", "mille", "et", "- - 5", "😀 600", "0", "00012", "9".repeat(60), "un ".repeat(200)]) assert.doesNotThrow(() => reperer(t)); });
test("« un T2 », « ma N26 » : un nom, jamais une somme", async () => {
  const { reperer: lit } = await import("../app/js/pepite/nombres.js"), sommes = (t) => lit(t).filter((x) => x.type === "montant").map((x) => x.centimes / 100);
  assert.deepEqual(sommes("loyer du T3 à 700 euros"), [700]); assert.deepEqual(sommes("n26 80"), [80]); assert.deepEqual(sommes("un F4 à 180000"), [180000]); assert.deepEqual(sommes("courses 26 80"), sommes("courses 26,80")); assert.deepEqual(sommes("internet t 3 euros"), [3]);
});
