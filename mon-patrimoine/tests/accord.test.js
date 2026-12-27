import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.window = globalThis; globalThis.addEventListener ??= () => {}; globalThis.document ??= { addEventListener() {} };
const Etat = await import("../app/js/etat.js"), { CONDITIONS, RISQUE } = await import("../app/js/contenu/risque.js"), { accord, accorde, aDemander, ligneAccord } = await import("../app/js/ecrans/accord.js");
const page = readFileSync(new URL("../app/legal/conditions.html", import.meta.url), "utf8").replace(/\u00a0/g, " ");

test("les conditions en vigueur portent la même version et la même phrase de risque que l’appli", () => {
  assert.match(page, new RegExp(`Version ${CONDITIONS.version}, en vigueur`)); assert.ok(page.includes(RISQUE));
  for (const mot of ["médiateur de la consommation", "14 jours", "Rien dans cette page ne limite les droits que la loi te donne", "force majeure", "une intelligence artificielle qui te répond, pas une personne"]) assert.ok(page.includes(mot), mot);
  // une exclusion totale de responsabilité serait nulle, et abusive envers un consommateur
  assert.doesNotMatch(page, /en aucun cas|quelle qu’en soit la cause|aucune responsabilité|renonce[sz]? à (?:tout|agir)/i);
});
test("l’accord est demandé après la visite, une seule fois, et redemandé quand le texte change", () => {
  const x = Etat.neuf(); Etat.remplacer(x); assert.equal(aDemander(), false, "pendant la visite");
  Etat.maj((E) => { E.intro = true; }); assert.equal(aDemander(), true);
  Etat.maj((E) => { E.accord = { version: CONDITIONS.version, date: "2026-12-24" }; }); assert.equal(aDemander(), false); assert.match(ligneAccord(), new RegExp(`version ${CONDITIONS.version} acceptées le`));
  Etat.maj((E) => { E.accord.version = "0"; }); assert.equal(accorde(), false); assert.equal(aDemander(), true);
});
test("un accord abîmé est redemandé, un accord valable est relu", () => {
  const lire = (accord) => Etat.relire(JSON.stringify({ v: 1, mois: {}, actifs: [], accord })).accord;
  assert.deepEqual(lire({ version: "1", date: "2026-12-24" }), { version: "1", date: "2026-12-24" });
  for (const faux of [null, true, "oui", {}, { version: 1, date: "2026-12-24" }, { version: "1", date: "hier" }]) assert.equal(lire(faux), null);
});
test("refuser un nouveau texte : l’ancien s’applique 30 jours, ou jusqu’au bout de la période payée, puis on redemande", async () => {
  const { faire } = await import("../app/js/ui.js"), jour = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return Etat.auj(d); };
  const x = Etat.neuf(); x.intro = true; x.parcours = "budget"; x.accord = { version: "1", date: "2026-12-24" }; Etat.remplacer(x); assert.equal(aDemander(), true); assert.match(accord(), /Je refuse/); assert.match(accord(), /Sauvegarder mes données/);
  faire("accord-non-ok", {}); assert.equal(aDemander(), false); assert.equal(Etat.E.accord.version, "1", "l’ancien accord reste la preuve"); assert.equal(Etat.E.accord.refus.fin, jour(30)); assert.match(ligneAccord(), new RegExp(`version 1 .*refusé la version ${CONDITIONS.version}`));
  faire("accord-relire", {}); assert.equal(aDemander(), true); faire("accord-non-ok", {});
  Etat.maj((E) => { E.accord.refus.fin = jour(-1); }); assert.equal(aDemander(), true); assert.doesNotMatch(accord(), /Je refuse/); assert.match(accord(), /Sauvegarder mes données/);
  Etat.maj((E) => { delete E.accord.refus; E.abo = { actif: true, source: "stripe", base: "annuel", expire: new Date(Date.now() + 200 * 864e5).toISOString() }; }); faire("accord-non-ok", {}); assert.equal(Etat.E.accord.refus.fin, jour(200));
  Etat.maj((E) => { delete E.accord.refus; }); assert.equal(aDemander(), true); faire("accord-case", {}); faire("accord-ok", {}); assert.equal(aDemander(), false); assert.equal(Etat.E.accord.version, CONDITIONS.version); assert.ok(Date.parse(Etat.E.accord.quand));
});
test("à la première ouverture, pas de bouton pour refuser : on accepte ou on n’utilise pas l’appli", () => { const x = Etat.neuf(); x.intro = true; Etat.remplacer(x); assert.doesNotMatch(accord(), /Je refuse/); });

test("le premier du mois s’écrit « 1er »", async () => {
  const { dateLongue, dateCourte, premier } = await import("../app/js/ui.js");
  assert.equal(dateLongue("2026-10-01"), "1er octobre 2026"); assert.equal(dateLongue("2026-10-11"), "11 octobre 2026"); assert.match(dateCourte("2027-01-01"), /^1er janv/); assert.equal(premier("vendredi 1 janvier"), "vendredi 1er janvier"); assert.equal(premier("jeudi 21 janvier"), "jeudi 21 janvier"); assert.equal(premier("1 000 €"), "1 000 €");
});
