import "./pepite-aide.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { monde } from "./pepite-aide.js";
import * as Etat from "../app/js/etat.js";
const { placer } = await import("../app/js/ecrans/placer.js");
const { demanderPlan } = await import("../app/js/services/cerveau.js");
const texte = (h) => h.replace(/<[^>]+>/g, " ").replace(/&[a-z]+;|\s+/g, " ");

test("le guide des placements est le même pour tout le monde : ni l'épargne du mois, ni une phrase qui dit où mettre l'argent", () => {
  monde("riche", "epargne"); const a = texte(placer()); monde("simple", "epargne"); const b = texte(placer());
  assert.equal(a, b); assert.doesNotMatch(a, /ton épargne|cet argent|d’abord un livret|tu en auras besoin/i); assert.match(a, /exemple/); assert.match(a, /ne tient pas compte de ta situation/);
});
test("un placement qui peut baisser n'annonce jamais un gain à 1 an ou à 5 ans", async () => {
  monde("riche", "epargne"); const court = placer(); assert.match(court, /data-k="livret-a"/); assert.doesNotMatch(court, /data-k="pea-monde"/); assert.match(court, /Voir les \d+ autres/); // trois livrets d'abord
  const { faire } = await import("../app/js/ui.js"); globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); faire("placer-tout"); const h = placer(); assert.doesNotMatch(h, /Voir les \d+ autres/);
  for (const id of ["pea-monde", "cto-monde"]) { const i = h.indexOf(`data-k="${id}"`), bloc = texte(h.slice(i, h.indexOf("</button>", i))); assert.match(bloc, /Gain ou perte possible/, id); assert.doesNotMatch(bloc, /\+\d/, id); }
});
test("« salaire 1800 » pendant la question des comptes ajoute un revenu, sans toucher au solde", async () => {
  const D = await import("../app/js/pepite/dialogue.js"); monde("simple", "budget"); Etat.M().genere = null; const m = Etat.M(), c = m.comptes[0], avant = c.solde;
  for (const [phrase, liste] of [["salaire 1950", "revenus"], ["loyer 610", "charges"]]) { D.annuler(); D.ouvrir("comptes"); const e = D.entendre(phrase); assert.ok(!e.lignes.some((l) => l.liste === "comptes" && l.montant !== avant), phrase); assert.ok(e.lignes.some((l) => l.liste === liste), phrase); }
  D.annuler(); D.ouvrir("comptes"); assert.match(D.entendre("1800").dit, /^Compte courant 1\s800/, "un montant seul reste le solde");
});
test("« combien coûte l'abonnement ? » : celui de l'appli, dans les trois parcours", async () => {
  for (const p of ["budget", "epargne", "patrimoine"]) for (const q of ["combien coûte l'abonnement ?", "c'est combien l'abonnement", "l'abo coute combien"]) { monde("riche", p); const r = await demanderPlan(q, { essai: true }); const t = JSON.stringify(r).replace(/[\u00a0\u202f]/g, " "); assert.match(t, /2,99 €/, `${p} : ${q}`); assert.match(t, /24,99 €/, `${p} : ${q}`); }
});
