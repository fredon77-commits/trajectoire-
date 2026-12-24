import { test } from "node:test";
import assert from "node:assert/strict";
import "./pepite-aide.js";
const F = await import("../app/js/services/conversations.js"), moi = (texte) => ({ de: "moi", texte }), elle = (texte, o = {}) => ({ de: "pepite", texte, ...o }), CLE = "mon-patrimoine:pepite";
const pure = () => F.oublier();

test("une conversation se garde, se relit et se supprime", () => {
  pure(); F.garder("a", [moi("Ajoute 40 € d'essence"), { de: "pepite", faits: [{ nom: "depense-noter", phrase: "40 €, dans Essence", avant: null }], annuler: () => {}, suite: { action: ["generer", {}] } }]);
  const c = JSON.parse(localStorage.getItem(CLE))[0]; assert.equal(F.titre(c), "Ajoute 40 € d'essence"); assert.equal(c.fil[1].faits[0].phrase, "40 €, dans Essence"); assert.ok(!("annuler" in c.fil[1]) && !("suite" in c.fil[1]), "un vieux bouton Annuler ne revient pas");
  F.retirer("a"); assert.equal(F.toutes().length, 0); F.garder("b", [moi("Bonjour")]); F.oublier(); assert.equal(localStorage.getItem(CLE), null);
});
test("un échange grave et la phrase qui l'amène ne sont jamais gardés", () => {
  for (const o of [{ urgence: true }, { appui: true }, { secours: "violence", muet: true }]) { pure(); F.garder("a", [moi("Bonjour"), elle("Salut"), moi("phrase intime"), elle("Tu peux appeler", o), moi("Combien il me reste ?"), elle("325 €")]); const t = localStorage.getItem(CLE); assert.ok(!t.includes("phrase intime") && !t.includes("Tu peux appeler")); assert.equal(F.toutes()[0].fil.length, 4); }
  pure(); F.garder("a", [moi("phrase intime"), elle("Tu peux appeler", { urgence: true })]); assert.equal(F.toutes().length, 0);
});
test("un numéro de carte ou un IBAN est masqué, pas un montant", () => {
  pure(); F.garder("a", [moi("ma carte 4970 1012 3456 7890 et FR76 3000 4000 0312 3456 7890 143"), moi("mets 1 250 000 € et 22 950 €")]); const t = localStorage.getItem(CLE), dit = t.replace(/"(?:debut|maj)":\d+/g, ""); assert.ok(!/4970|7890/.test(dit), t); /* l'heure peut contenir ces chiffres par hasard */ assert.ok(t.includes("1 250 000 €") && t.includes("22 950 €"));
});
test("la conversation du jour reprend seule, sauf si on l'a close", () => {
  pure(); const hier = Date.now() - 864e5; F.garder("vieux", [moi("hier")], hier); assert.equal(F.enCours(), null); F.garder("jour", [moi("aujourd'hui")]); assert.equal(F.enCours().id, "jour"); F.clore("jour"); assert.equal(F.enCours(), null); F.rouvrir("vieux"); assert.equal(F.enCours().id, "vieux");
});
test("les 40 dernières restent, les plus vieilles partent", () => { pure(); for (let i = 0; i < 45; i++) F.garder(`c${i}`, [moi(`n ${i}`)], 1e12 + i); assert.equal(F.toutes().length, F.MAX); assert.equal(F.toutes()[0].id, "c44"); assert.equal(F.une("c0"), null); });
