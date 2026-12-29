// Les corrections nées du grand audit (29/12/2026) : un seul geste, un chemin vers son épargne, les frais visibles. Données inventées.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M, CLE } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const U = await import("../app/js/ui.js"), Etat = await import("../app/js/etat.js"), Mois = await import("../app/js/ecrans/mois.js"), Pat = await import("../app/js/ecrans/patrimoine.js"), Frais = await import("../app/js/ecrans/frais.js"), Bilan = await import("../app/js/ecrans/bilan.js");
const net = (s) => String(s).replace(/<[^>]+>/g, " ").replace(/&#39;/g, "’").replace(/[\u202f\u00a0\s]+/g, " ").trim(), el = () => ({ closest: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }), classList: { add() {}, remove() {} } });
const feuille = () => net(U.nav.feuilles.at(-1)?.vue() || "");

test("tout est rempli : un seul geste valide et génère, au lieu de deux boutons", () => {
  monde("simple", "budget"); Etat.maj(() => { const m = M(); m.genere = null; m.etapes = {}; m.charges = m.charges.map((c) => ({ ...c, etat: "inclus" })); }); U.nav.page = "mois";
  const t = Mois.mois(); assert.match(net(t), /Tout est juste, générer mon mois/); assert.doesNotMatch(net(t), /Valider ce qui est déjà rempli/); assert.match(t, /data-a="tout-valider" data-g="1"/);
  Etat.maj(() => { M().comptes.forEach((c) => { c.solde = null; }); }); assert.doesNotMatch(net(Mois.mois()), /Tout est juste, générer/, "un solde manque : on ne génère pas");
});

test("un mois déjà généré reste généré quand on change de parcours, si le matelas est connu", () => {
  monde("simple", "budget"); Etat.maj(() => { const m = M(); m.genere = 1; m.matelas = 10000; m.etapes = { comptes: 1, revenus: 1, charges: 1, depenses: 1 }; }); assert.ok(Mois.pret(M()));
  Etat.maj(() => { E().parcours = "patrimoine"; }); assert.ok(Mois.pret(M()), "le matelas est déjà choisi"); Etat.maj(() => { M().matelas = null; }); assert.ok(!Mois.pret(M()), "sans matelas, on le demande");
});

test("quand l'argent manque, le livret de son patrimoine passe avant les appels", () => {
  monde("riche", "patrimoine"); U.faire("fiche-aide", { v: "solutions" }, el()); const t = feuille(), L = E().actifs.find((a) => a.classe === "livret-a"); assert.match(t, /D’abord, ton épargne Tu as 3 000 € sur « Livret A »/); assert.ok(t.indexOf("D’abord, ton épargne") < t.indexOf("1. "));
  U.faire("sol-livret", { v: L.id }, el()); assert.equal(U.nav.page, "actif"); assert.equal(U.nav.p.v, L.id);
  monde("riche", "budget"); U.faire("fiche-aide", { v: "solutions" }, el()); assert.doesNotMatch(feuille(), /épargne|livret/i);
});

test("Patrimoine dit ce que ses placements coûtent, sans doublon vers le DCA", () => {
  monde("riche", "patrimoine"); U.nav.page = "patrimoine"; const t = net(Pat.patrimoine()); assert.match(t, /Ce que mes placements me coûtent \d+ frais à trouver/); assert.doesNotMatch(t, /Mon DCA/); assert.match(Pat.patrimoine(), /data-v="frais"/);
  U.nav.page = "frais"; assert.doesNotMatch(net(Frais.frais()), /Et sur plusieurs années/, "rien à calculer tant qu’aucun frais n’est noté");
});
