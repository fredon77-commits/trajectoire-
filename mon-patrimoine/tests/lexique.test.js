import { test } from "node:test";
import assert from "node:assert/strict";
import { monde } from "./pepite-aide.js";
import { LEXIQUE } from "../app/js/contenu/lexique.js";
import { lexique, motDeFinance } from "../app/js/services/lexique.js";
import { demanderPlan } from "../app/js/services/cerveau.js";
const dire = async (t, p = "patrimoine") => { monde("riche", p); return demanderPlan(t, { page: "mois" }); };

test("lexique : chaque mot est écrit une seule fois, sans accent, et sa réponse tient en quelques phrases", () => {
  const vus = new Set();
  for (const [noms, titre, texte] of LEXIQUE) {
    assert.ok(titre && texte.length > 40 && texte.length < 330, `${titre} : ${texte.length} caractères`); assert.match(texte, /[.]$/, titre);
    assert.doesNotMatch(texte, /[—–·']/, titre); assert.doesNotMatch(texte, /\b(?:vous|votre|vos)\b(?! pouvez la partager)/, titre);
    for (const brut of noms.split("|")) { const n = brut.replace("~", ""); assert.match(n, /^[a-z0-9 ]+$/, n); assert.ok(!vus.has(n), `« ${n} » deux fois`); vus.add(n); }
  }
});
test("lexique : aucun taux, plafond ou année écrits ici, un chiffre vieillit", () => { for (const [, titre, texte] of LEXIQUE) for (const n of texte.replace(/CAC 40|Nasdaq 100/g, "").replace(/Exemple :[^.]*\./g, "").match(/\d+/g) || []) assert.fail(`${titre} : ${n}`); });
test("lexique : une demande de sens reçoit la définition, dite de plusieurs façons", async () => {
  for (const t of ["c'est quoi un ordre limite ?", "ça veut dire quoi TAEG", "un PTZ c'est quoi", "explique-moi le démembrement stp", "Qu'est-ce que la quotité ?", "comment marche un viager", "à quoi sert la quotité ?", "spread ?", "pépite c'est quoi la CSG exactement ?", "c koi un pee"]) assert.ok(lexique(t), t);
  for (const p of ["budget", "epargne", "patrimoine"]) assert.match((await dire("c'est quoi le taux d'usure ?", p)).reponse.texte, /taux maximum autorisé/);
  const d = (await dire("la différence entre taux nominal et TAEG")).reponse.texte; assert.match(d, /^Taux nominal : c’est/); assert.match(d, /\n\nTAEG : c’est/);
});
test("lexique : ses comptes, un geste ou un autre sujet ne deviennent jamais une définition", async () => {
  for (const t of ["c'est quoi mon solde", "mon solde", "c'est quoi ce prélèvement ?", "c'est quoi le plafond du CEL", "fais un virement de 50 euros", "virement 50 euros", "c'est quoi l'amour", "option", "je veux mourir", "c'est quoi le meilleur ordre limite pour Tesla"]) assert.equal(lexique(t), null, t);
  assert.equal((await dire("c'est quoi mon solde")).actions[0].nom, "lire");
});
test("lexique : un mot de finance n'est plus refusé, un mot à double sens ne prouve rien", async () => {
  for (const t of ["le démembrement ça vaut le coup ?", "faut-il prendre un Pinel"]) { assert.ok(motDeFinance(t), t); assert.doesNotMatch((await dire(t)).reponse?.texte || "", /habilitée/, t); }
  for (const t of ["quelle option de couleur pour mon salon", "un short pour la plage", "le lait d'avoine oat"]) assert.ok(!motDeFinance(t), t);
});
