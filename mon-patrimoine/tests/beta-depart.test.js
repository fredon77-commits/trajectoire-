// La liste de charges préparée pour le propriétaire de la page d'essai (outils/beta/depart.js). Toutes les lignes sont inventées.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, monde } from "./pepite-aide.js";
const { lireListe, manquantes, compteDe, enActions, ajouter, brancherDepart, proposer, etatDepart: S } = await import("../outils/beta/depart.js"), { nav } = await import("../app/js/ui.js"), { CONDITIONS } = await import("../app/js/contenu/risque.js");
const LISTE = { groupes: [{ nom: "Alix", lignes: [{ nom: "Crédit vélo", montant: 4010 }, { nom: "Eau (Rivière)", montant: 2500 }, { nom: "Chauffe-eau, entretien", montant: 1200 }] }, { nom: "Noa", lignes: [{ nom: "Assurance du prêt immo", montant: 3000 }, { nom: "Prêt immo, capital", montant: 9000 }] }] };
const base = (d) => { globalThis.claude = { use: async (n) => (n === "db" ? { doc: () => ({ get: async () => ({ exists: d !== null, data: () => d }) }) } : null) }; };
test("la liste lue garde seulement ce qui a la bonne forme", () => {
  assert.deepEqual(lireListe(null), []); assert.deepEqual(lireListe({ groupes: "x" }), []);
  assert.deepEqual(lireListe({ groupes: [{ nom: "A", lignes: [{ nom: " Eau ", montant: 100 }, { nom: "", montant: 5 }, { nom: "B", montant: 1.5 }, { nom: "C", montant: -4 }, { montant: 3 }, null] }, { nom: "vide", lignes: [] }] }), [{ nom: "A", lignes: [{ nom: "Eau", montant: 100 }] }]);
});
test("chaque groupe va sur le compte de sa personne, toutes les lignes passent, et ça s'annule d'un geste", async () => {
  monde("couple"); M().genere = null; M().charges = []; base(LISTE); assert.equal(await brancherDepart(), true); assert.equal(compteDe(S.groupes[0], M(), E()), "cc"); assert.equal(compteDe(S.groupes[1], M(), E()), "cn");
  assert.equal(enActions(S.groupes, ["cc", "cn"], true).filter((a) => a.args.passee).length, 5); const r = await ajouter(); assert.equal(r.rates.length, 0, JSON.stringify(r.rates.map((x) => x.phrase)));
  assert.deepEqual(M().charges.map((c) => [c.nom, c.montant, c.compte]), LISTE.groupes.flatMap((g, i) => g.lignes.map((x) => [x.nom, x.montant, ["cc", "cn"][i]]))); assert.deepEqual(manquantes(S.groupes, M()), [], "rien n'est proposé deux fois");
  r.annuler(); assert.equal(M().charges.length, 0);
});
test("rien ne s'ouvre avant les comptes, ni ailleurs que sur le mois ou les charges, ni sans liste", async () => {
  monde("vide"); M().charges = []; base(LISTE); await brancherDepart(); S.vue = false; nav.feuilles = []; document.documentElement.hasAttribute ??= () => false; Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true }); nav.page = "etape"; nav.p = { v: "charges" }; assert.equal(proposer(), false, "comptes pas encore remplis"); E().accord = null; M().comptes[0].solde = 100000; assert.equal(proposer(), false, "jamais par-dessus les conditions à accepter"); E().accord = { version: CONDITIONS.version, date: "2026-12-26" };
  nav.p = { v: "comptes" }; assert.equal(proposer(), false); nav.p = { v: "charges" }; assert.equal(proposer(), true); assert.equal(nav.feuilles.at(-1).cle, "depart"); const t = nav.feuilles.at(-1).vue(); assert.match(t, /Crédit vélo/); assert.match(t, /Ajouter 5 charges/); nav.feuilles = []; assert.equal(proposer(), false, "une seule fois par visite");
  base(null); assert.equal(await brancherDepart(), false); globalThis.claude = { use: async () => null }; assert.equal(await brancherDepart(), false); delete globalThis.claude; assert.equal(await brancherDepart(), false);
});
