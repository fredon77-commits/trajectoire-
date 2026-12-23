import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assembler, SORTIE } from "../assembler.mjs";
import { CONNAISSANCES } from "../base-de-connaissances.js";

const script = assembler();

test("a-coller/Code.gs est à jour", () => {
  assert.equal(readFileSync(SORTIE, "utf8"), script, "relance : node agent-mail/assembler.mjs");
});

test("le script est autonome et sans secret", () => {
  assert.doesNotMatch(script, /^\s*(import|export)\s/m);
  assert.doesNotMatch(script, /sk-ant-[a-z0-9]{4,}/i);
  const adresses = new Set(script.match(/[\w.+-]+@[\w-]+\.[\w.]+/g));
  assert.deepEqual([...adresses], CONNAISSANCES.adressesAutorisees);
});

test("tous les liens de la base sont dans la liste blanche", () => {
  const texte = CONNAISSANCES.faits.flatMap((f) => f.lignes).join("\n");
  for (const lien of texte.match(/https:\/\/[^\s)]+/g)) {
    assert.ok(CONNAISSANCES.liensAutorises.includes(lien.replace(/[.,]$/, "")), lien);
  }
});

test("les prix de la base sont ceux de l’appli", async () => {
  const { CONFIG } = await import("../../app/js/config.js");
  const texte = CONNAISSANCES.faits.flatMap((f) => f.lignes).join("\n");
  for (const { prix } of [CONFIG.abonnement.mensuel, CONFIG.abonnement.annuel]) {
    assert.ok(texte.includes(`${prix.toFixed(2).replace(".", ",")} €`));
  }
});

test("le manifeste demande seulement les accès utiles", () => {
  const manifeste = JSON.parse(readFileSync(new URL("../appsscript.json", import.meta.url), "utf8"));
  assert.equal(manifeste.timeZone, "Europe/Paris");
  assert.equal(manifeste.oauthScopes.length, 4);
});
