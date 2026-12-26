import { test } from "node:test";
import assert from "node:assert/strict";
import { monde } from "./pepite-aide.js";
import { LEXIQUE } from "../app/js/contenu/lexique.js";
import { FAQ } from "../app/js/contenu/faq.js";
import { lexique, motDeFinance } from "../app/js/services/lexique.js";
import { demanderPlan } from "../app/js/services/cerveau.js";
const dire = async (t, p = "patrimoine") => { monde("riche", p); return demanderPlan(t, { page: "mois" }); };

test("lexique : chaque mot est écrit une seule fois, sans accent, et sa réponse tient en quelques phrases", () => {
  const vus = new Set();
  for (const [noms, titre, texte, lien] of LEXIQUE) {
    assert.ok(!lien || FAQ.some((f) => f.id === lien), `${titre} → ${lien}`);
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
test("notions : les mots de base ont tous leur réponse, dite de cinq façons, dans les trois parcours", async () => {
  const { NOTIONS } = await import("../app/js/contenu/lexique.js"), { FAQ } = await import("../app/js/contenu/faq.js");
  for (const [noms, id] of NOTIONS) assert.ok(FAQ.some((f) => f.id === id), `${noms} → ${id}`);
  for (const m of ["le livret A", "le PEA", "l'assurance vie", "le LDDS", "la bourse", "le découvert", "un crédit conso", "la TVA", "la CAF", "un compte joint", "le chômage", "une fiche de paie"]) for (const t of [`c'est quoi ${m}`, `${m} c'est quoi ?`, `ça marche comment ${m} ?`, `explique-moi ${m}`]) for (const p of ["budget", "epargne", "patrimoine"]) { const r = (await dire(t, p)).reponse; assert.ok(r, `${t} (${p})`); assert.doesNotMatch(r.texte, /pas sûre d’avoir|pas compris|ne sais pas|habilitée|définitions/, `${t} (${p}) → ${r.texte}`); }
  assert.equal((await dire("c'est quoi le PEA")).reponse.id, "cest-quoi-pea"); assert.equal((await dire("c'est quoi le PEA", "budget")).reponse.id, "cest-quoi-pea", "une question de finance a sa réponse dans tous les parcours");
  assert.equal((await dire("découvert ?")).actions[0]?.nom, "lire"); assert.equal((await dire("c'est quoi Pépite ?")).reponse.id, "qui-est-pepite");
});
test("un mot qu'elle n'a pas : elle le dit, sans l'inventer ni refuser un mot d'argent", async () => {
  const { motInconnu } = await import("../app/js/services/lexique.js");
  const r = (await dire("c'est quoi un zorglub fiscal ?")).reponse; assert.match(r.texte, /^« zorglub fiscal » n’est pas dans mes définitions, et je préfère ne pas inventer\./); assert.ok(r.contact);
  assert.match((await dire("c'est quoi la photosynthèse")).reponse.texte, /Pour tout autre sujet, je ne suis pas habilitée/); assert.match((await dire("c'est quoi l'amour")).reponse.texte, /habilitée/);
  for (const t of ["c'est quoi mon solde", "c'est quoi ce prélèvement", "c'est quoi le mieux entre PEA et CTO", "c'est quoi le PEA", "explique moi", "combien il me reste"]) assert.equal(motInconnu(t), "", t);
});
test("une définition propose la fiche qui va plus loin, sans sortir du parcours", async () => {
  const r = (await dire("c'est quoi une saisie sur compte", "budget")).reponse; assert.match(r.texte, /^C’est quand un commissaire de justice/); assert.equal(r.suites[0].id, "saisie-compte");
  assert.deepEqual((await dire("c'est quoi un ETF à effet de levier", "budget")).reponse.suites, []); assert.equal((await dire("abonnements ?")).actions[0]?.nom, "lire");
  for (const t of ["c'est quoi l'art", "c'est quoi un lego"]) assert.doesNotMatch((await dire(t)).reponse.texte, /prix|valeur/, t);
});
