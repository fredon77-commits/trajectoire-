// Lecture des relevés : formats, encodages, colonnes, vérification par le solde. Et la liste hors ligne de sw.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const APP = fileURLToPath(new URL("../app/", import.meta.url)), lire = (f) => readFileSync(join(APP, f), "utf8");

// --- hors ligne -------------------------------------------------------------------------------------
test("hors ligne : sw.js garde exactement les fichiers dont l'appli a besoin", () => {
  const bac = vm.createContext({ self: { addEventListener() {} }, URL }); vm.runInContext(lire("sw.js") + "\n;globalThis.LISTE = F;", bac);
  const liste = new Set([...bac.LISTE]), vus = new Set(), suivre = (f) => { if (vus.has(f)) return; vus.add(f); const s = lire(f).replace(/^\s*\/\/.*$/gm, ""); for (const [, a, b] of s.matchAll(/(?:from\s*|import\s*)["'](\.[^"']+)["']|import\(\s*["'](\.[^"']+)["']\s*\)/g)) suivre(relative(APP, join(APP, dirname(f), a || b))); };
  suivre("js/main.js"); const code = [...vus].filter((f) => !f.startsWith("lib/"));
  assert.deepEqual(code.filter((f) => !liste.has(f)), [], "importés par l'appli mais absents de sw.js : page blanche hors ligne");
  assert.deepEqual([...liste].filter((f) => f.startsWith("js/") && !vus.has(f)), [], "listés dans sw.js mais plus importés");
  for (const f of liste) assert.ok(f === "./" || existsSync(join(APP, f)), `${f} est dans sw.js mais n'existe pas : l'installation hors ligne échouerait en entier`);
  for (const [, f] of lire("index.html").matchAll(/(?:href|src)="([^":]+)"/g)) assert.ok(liste.has(f), `${f} (index.html) absent de sw.js`);
});
