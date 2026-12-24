import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.window = globalThis; globalThis.addEventListener ??= () => {}; globalThis.document ??= { addEventListener() {} };
const Etat = await import("../app/js/etat.js"), { CONDITIONS, RISQUE } = await import("../app/js/contenu/risque.js"), { accorde, aDemander, ligneAccord } = await import("../app/js/ecrans/accord.js");
const page = readFileSync(new URL("../app/legal/conditions.html", import.meta.url), "utf8");

test("les conditions en vigueur portent la même version et la même phrase de risque que l’appli", () => {
  assert.match(page, new RegExp(`Version ${CONDITIONS.version}, en vigueur`)); assert.ok(page.includes(RISQUE));
  for (const mot of ["médiateur de la consommation", "14 jours", "Rien dans cette page ne limite les droits que la loi te donne", "force majeure", "intelligences artificielles, pas des personnes"]) assert.ok(page.includes(mot), mot);
  // une exclusion totale de responsabilité serait nulle, et abusive envers un consommateur
  assert.doesNotMatch(page, /en aucun cas|quelle qu’en soit la cause|aucune responsabilité|renonce[sz]? à (?:tout|agir)/i);
});
test("l’accord est demandé après la visite, une seule fois, et redemandé quand le texte change", () => {
  const x = Etat.neuf(); Etat.remplacer(x); assert.equal(aDemander(), false, "pendant la visite");
  Etat.maj((E) => { E.intro = true; }); assert.equal(aDemander(), true);
  Etat.maj((E) => { E.accord = { version: CONDITIONS.version, date: "2026-12-24" }; }); assert.equal(aDemander(), false); assert.match(ligneAccord(), /version 1 acceptées le/);
  Etat.maj((E) => { E.accord.version = "0"; }); assert.equal(accorde(), false); assert.equal(aDemander(), true);
});
test("un accord abîmé est redemandé, un accord valable est relu", () => {
  const lire = (accord) => Etat.relire(JSON.stringify({ v: 1, mois: {}, actifs: [], accord })).accord;
  assert.deepEqual(lire({ version: "1", date: "2026-12-24" }), { version: "1", date: "2026-12-24" });
  for (const faux of [null, true, "oui", {}, { version: 1, date: "2026-12-24" }, { version: "1", date: "hier" }]) assert.equal(lire(faux), null);
});
