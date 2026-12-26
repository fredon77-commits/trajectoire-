// Annulé par erreur ? Tout se remet d'un toucher, et s'annule encore. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { calme, champ, dire, E, ecran, faire, M, ouvrir, texte, ui } from "./pepite-dictee.js";
const Etat = await import("../app/js/etat.js"), { executer, peutAnnuler } = await import("../app/js/pepite/actions.js"), etat = () => JSON.stringify([M().depenses, M().charges, M().comptes, E().actifs]);
const bouton = (nom) => ecran().match(new RegExp(`data-a="${nom}" data-n="(\\d+)"`))?.[1];

test("une carte annulée garde un bouton « Remettre » : la somme revient, puis s'annule encore, autant de fois qu'on veut", async () => {
  await ouvrir("simple", "budget"); const vide = etat(); await dire("j'ai payé 63 euros de courses"); const plein = etat(); assert.notEqual(plein, vide); assert.equal(bouton("pep-refaire"), undefined);
  for (let i = 0; i < 3; i++) {
    await faire("pep-defaire", { n: bouton("pep-defaire") }); assert.equal(etat(), vide, "annulé"); assert.match(texte(), /Annulé, tout est comme avant.*Remettre/); assert.equal(bouton("pep-defaire"), undefined);
    await faire("pep-refaire", { n: bouton("pep-refaire") }); assert.equal(etat(), plein, "remis"); assert.match(texte(), /C’est noté/); assert.equal(bouton("pep-refaire"), undefined);
  }
  assert.ok(peutAnnuler()); await dire("annule"); assert.equal(etat(), vide, "« annule » dit après avoir remis");
});
test("« annule » écrit à Pépite se remet aussi depuis la carte", async () => {
  await ouvrir("simple", "budget"); const vide = etat(); await dire("j'ai payé 27 euros de restaurant"); const plein = etat(); await dire("annule"); assert.equal(etat(), vide); const n = bouton("pep-refaire"); assert.ok(n, "le bouton est là"); await faire("pep-refaire", { n }); assert.equal(etat(), plein);
});
test("remettre ne touche à rien d'autre : ce qui a été noté entre-temps reste", async () => {
  await ouvrir("simple", "budget"); await dire("j'ai payé 63 euros de courses"); await faire("pep-defaire", { n: bouton("pep-defaire") }); const n = bouton("pep-refaire"); await dire("j'ai payé 18 euros de restaurant"); await faire("pep-refaire", { n }); assert.match(etat(), /6300/); assert.match(etat(), /1800/);
  Etat.maj((x) => { x.mois[x.courant].comptes[0].solde += 500; }); const solde = M().comptes[0].solde; await faire("pep-defaire", { n }); assert.doesNotMatch(etat(), /6300/); assert.match(etat(), /1800/); assert.equal(M().comptes[0].solde, solde);
});
test("deux touches de suite, ou une carte d'un autre monde : rien ne se note deux fois", async () => {
  await ouvrir("simple", "budget"); await dire("j'ai payé 63 euros de courses"); const plein = etat(); await faire("pep-defaire", { n: bouton("pep-defaire") }); const n = bouton("pep-refaire"); await Promise.all([faire("pep-refaire", { n }), faire("pep-refaire", { n })]); assert.equal(etat(), plein);
  const r = executer([{ nom: "depense-ajouter", args: { poste: M().depenses[0].id, montant: 900 } }]); if (r.annuler) { const remettre = r.annuler(); assert.equal(r.annuler(), null, "déjà défait"); assert.equal(typeof remettre, "function"); }
});
test("la bulle « Annuler » propose de remettre, puis d'annuler encore", async () => {
  await ouvrir("simple", "budget"); ui.taire(); ui.nav.feuilles = []; const avant = etat(), defaire = Etat.photo(); Etat.maj((x) => { x.mois[x.courant].charges.shift(); }); const apres = etat(); assert.notEqual(apres, avant);
  ui.dire("Charge supprimée", { annuler: defaire }); await faire("bulle-annuler"); assert.equal(etat(), avant); assert.match(ui.bulleVue(), /C’est annulé.*>Remettre</); await faire("bulle-annuler"); assert.equal(etat(), apres); assert.match(ui.bulleVue(), /C’est remis.*>Annuler</); await faire("bulle-annuler"); assert.equal(etat(), avant); ui.taire();
  ui.dire("Fait ailleurs", { annuler() {} }); await faire("bulle-annuler"); assert.doesNotMatch(ui.bulleVue(), /Remettre/, "rien à remettre : pas de bouton"); ui.taire(); assert.ok(calme && champ);
});
