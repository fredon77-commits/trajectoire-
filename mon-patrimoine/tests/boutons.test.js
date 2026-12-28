// Aucun bouton muet : chaque geste écrit dans un écran a son action. Une action avalée par un commentaire, ou renommée à moitié, se voit ici.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import "./pepite-aide.js";
const RACINE = new URL("../app/js/", import.meta.url), U = await import("../app/js/ui.js");
const ECRANS = readdirSync(new URL("ecrans/", RACINE)).filter((f) => f.endsWith(".js")).map((f) => `ecrans/${f}`);
for (const f of ECRANS) await import(new URL(f, RACINE).href);
const lus = [...ECRANS, "ui.js", "pepite.js", "main.js"].map((f) => [f, readFileSync(new URL(f, RACINE), "utf8")]);
// Les actions posées par main.js, qui démarre le site et ne s'importe pas ici.
// confirmer() pose les siennes à chaque question.
const principales = new Set(["confirmer-oui", "confirmer-non", "confirmer-coche", ...[...lus.at(-1)[1].matchAll(/(?:^|[{,\s])"?([a-z][a-z0-9-]*)"?:\s*(?:async\s*)?(?:\(|function)/g)].map((m) => m[1])]);
test("chaque data-a et chaque data-i d'un écran mène à une action", () => {
  const muets = new Map(); let n = 0;
  for (const [f, t] of lus) for (const m of t.matchAll(/data-(?:a|i)="([a-z][a-z0-9-]*)"/g)) { n++; if (!U.connue(m[1]) && !principales.has(m[1])) muets.set(m[1], f); }
  assert.ok(n > 400, `${n} gestes lus`); assert.deepEqual([...muets], []);
});
test("chaque bouton() mène à une action", () => {
  const muets = new Map(); let n = 0;
  for (const [f, t] of lus) for (const m of t.matchAll(/\bbouton\((?:"[^"]*"|`[^`]*`|[^,()"`]+(?:\([^()]*\))?),\s*"([a-z][a-z0-9-]*)"/g)) { n++; if (!U.connue(m[1]) && !principales.has(m[1])) muets.set(m[1], f); }
  assert.ok(n > 200, `${n} boutons lus`); assert.deepEqual([...muets], []);
});
