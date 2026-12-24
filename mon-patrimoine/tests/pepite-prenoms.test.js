// Un prénom composé ou un signe spécial dans un prénom ne doit jamais empêcher Pépite de répondre.
import { test } from "node:test"; import assert from "node:assert/strict"; import { monde } from "./pepite-aide.js";
const { comprendre } = await import("../app/js/pepite/comprendre.js");
for (const nom of ["Marie-Laure", "Marie Laure", "D’Arcy", "Zoé & Léo", "<b>x</b>", "Jean (papa)", "A.B+C*[d]\\"]) test(`Pépite répond avec le prénom ${nom}`, () => {
  const E = monde("couple"); E.personnes[0].nom = nom;
  assert.equal(comprendre("j'ai payé 42 euros de courses", { E, page: "mois" }).actions[0]?.nom, "depense-noter");
  assert.doesNotThrow(() => comprendre(`${nom} a viré 50 € sur le compte joint`, { E, page: "mois" }));
});
