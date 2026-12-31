// « Je garde 1000 » parle de son matelas, jamais d'une garde d'enfant : la confusion ajoutait une charge fixe de 1 000 €. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E } from "./pepite-aide.js";
const { comprendre } = await import("../app/js/pepite/comprendre.js");
const dit = (t, p = "epargne") => { monde("simple", p); return comprendre(t, { E: E(), page: "mois" }); }, noms = (r) => r.actions.map((x) => [x.nom, x.args.montant, x.args.nom].filter((y) => y !== undefined));
test("ce qu’on garde devient le matelas, avec ou sans autre chose dans la phrase", () => {
  assert.deepEqual(noms(dit("j'ai 900 sur mon compte, je garde 1000")), [["solde", 90000], ["matelas", 100000]]); assert.deepEqual(noms(dit("loyer 600 et je garde 300")), [["ligne-mettre", 60000, "Loyer"], ["matelas", 30000]]);
  for (const t of ["je garde 300", "je veux garder 300 € à la fin du mois", "on garde au moins 300 euros en fin de mois"]) assert.deepEqual(noms(dit(t)), [["matelas", 30000]], t);
});
test("le verbe « garder » ne crée jamais une ligne ; une vraie garde d’enfant, si", () => {
  for (const t of ["je garde les 20 euros", "je garde 50 pour les vacances", "je garde 300 de côté"]) assert.ok(!dit(t).actions.some((x) => x.nom === "ligne-mettre"), t);
  assert.deepEqual(noms(dit("garde d'enfant 300")), [["ligne-mettre", 30000, "Garde d'enfant"]]); assert.equal(dit("la garde 300").actions[0].nom, "ligne-mettre");
});
