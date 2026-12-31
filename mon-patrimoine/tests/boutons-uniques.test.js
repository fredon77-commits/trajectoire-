// Deux boutons ne portent jamais le même nom interne : le deuxième prendrait la place du premier, sans rien dire. Site public et version d'essai ensemble.
import { test } from "node:test"; import assert from "node:assert/strict"; import { readdirSync } from "node:fs";
import "./pepite-aide.js";
test("chaque bouton du site a son nom à lui, version d’essai comprise", async () => {
  const doubles = [], avant = console.warn; console.warn = (...x) => { if (/en double/.test(String(x[0]))) doubles.push(x.slice(1).join(" ")); }; globalThis.sansVeille = true; let n = 0; const rate = [];
  for (const d of ["../app/js/ecrans/", "../app/js/pepite/", "../outils/beta/"]) for (const f of readdirSync(new URL(d, import.meta.url)).filter((x) => x.endsWith(".js"))) try { await import(new URL(d + f, import.meta.url)); n++; } catch (e) { rate.push(`${f} ${e.message}`); }
  console.warn = avant; assert.deepEqual(doubles, []); assert.ok(n > 60, `${n} fichiers lus. ${rate.join(" ; ").slice(0, 600)}`); assert.deepEqual(rate, []);
});
