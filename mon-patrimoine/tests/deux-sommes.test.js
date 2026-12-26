// Un nom et deux sommes, une fourchette, « c'est compris dedans », le bien d'un proche : rien ne se perd, rien ne se note à tort.
import { test } from "node:test"; import assert from "node:assert/strict";
import { monde, propres } from "./pepite-aide.js";
const C = await import("../app/js/services/cerveau.js");
const dire = async (q) => { monde("riche"); C.oublier(); const p = await C.demanderPlan(q, {}); return { ...p, texte: propres(p.question?.texte || p.reponse?.texte || ""), essais: p.reponse?.essais || [] }; };

test("un seul nom et deux sommes : l'addition se confirme, aucune somme ne disparaît", async () => {
  for (const [q, texte, essais] of [
    ["loyer 600 et 45", /« Loyer », 600 € et 45 € : ça fait 645 € en tout \?/, ["Loyer 645 euros", "Loyer 600 euros"]],
    ["l'épicerie 164 et 32,50", /« Épicerie », 164 € et 32,50 € : ça fait 196,50 € en tout \?/, ["Épicerie 196,50 euros", "Épicerie 164 euros"]],
    ["dépanneur 11 et 25", /ça fait 36 € en tout \?/, ["Dépanneur 36 euros", "Dépanneur 11 euros"]],
    ["essence 45 et 30 euros hier", /ça fait 75 € en tout \?/, ["Essence 75 euros hier", "Essence 45 euros hier"]],
  ]) { const p = await dire(q); assert.deepEqual(p.actions, [], q); assert.match(p.texte, texte, q); assert.deepEqual(p.essais, essais, q); }
  // Chaque phrase proposée se comprend à son tour
  for (const q of ["Loyer 645 euros", "Essence 75 euros hier", "Épicerie 196,50 euros"]) { const p = await dire(q); assert.ok(p.actions.length || p.question, q); }
  // Deux noms, deux sommes : rien ne change
  assert.equal((await dire("loyer 600 et box 25")).actions.length, 2); assert.equal((await dire("livret a 500 et 200")).reste, "200");
});

test("une fourchette : un seul montant est gardé, et c'est la personne qui choisit", async () => {
  const p = await dire("courses entre 300 et 400 par mois"); assert.deepEqual(p.actions, []); assert.match(p.texte, /je garde un seul montant/); assert.deepEqual(p.essais, ["Courses 400 euros", "Courses 300 euros"]);
  assert.doesNotMatch((await dire("quelle différence entre 20 et 30 ?")).texte, /un seul montant/);
});

test("« c'est compris dans… » : rien de plus à noter", async () => {
  for (const q of ["non c'est compris dans les 4200", "c'est inclus dans le loyer", "c'est compris dedans"]) { const p = await dire(q); assert.deepEqual(p.actions, [], q); assert.equal(p.question ?? null, null, q); assert.match(p.texte, /déjà compté/, q); }
});

test("le logement d'un proche : elle le dit, au lieu de sortir une fiche", async () => {
  for (const [q, qui] of [["la maison de ma soeur vaut 310000", "ta sœur"], ["l'appart de mes parents vaut 200000", "tes parents"], ["le studio de mon frère vaut 95000", "ton frère"]]) { const p = await dire(q); assert.deepEqual(p.actions, [], q); assert.equal(p.texte, `Je ne note rien : c’est l’argent de ${qui}, pas le tien.`, q); }
});
