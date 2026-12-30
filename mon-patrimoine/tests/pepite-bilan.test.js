// « Fais-moi un bilan » : les chiffres de la personne, jamais un numéro d'urgence. Relevé par Fred dans la bêta 5.1.
import { test } from "node:test";
import assert from "node:assert/strict";
import { monde, propres, M, E } from "./pepite-aide.js";
const { demanderPlan } = await import("../app/js/services/cerveau.js"), { bilanDe } = await import("../app/js/etat.js"), { possede } = await import("../app/js/calculs/possede.js");
const NUMERO = /\b(?:3114|3919|119|112|114|17|15)\b(?! ?(?:€|%|mois))/, dire = async (t) => (await demanderPlan(t, { page: "mois" })), rep = async (t) => (await dire(t)).reponse || {};
const eur = (c) => propres(Math.abs(c / 100).toLocaleString("fr-FR", { maximumFractionDigits: Number.isInteger(c / 100) ? 0 : 2 }) + " €");

const BILAN = ["Fait moi un bilan", "Fais-moi un bilan", "bilan", "Bilan financier", "fais le point sur mes finances", "on fait le point ?", "résume ma situation", "où j'en suis ?", "comment vont mes finances ?", "comment se porte mon budget", "fais-moi un résumé du mois", "montre-moi tout", "état des lieux de mes finances", "Tu peux me faire un bilan ?", "je voudrais un bilan de ma situation financière", "pépite fais moi un petit bilan de tout stp", "quel est mon bilan ?", "c'est quoi mon bilan"];
for (const [quoi, p] of [["simple", "budget"], ["couple", "epargne"], ["riche", "patrimoine"], ["vide", "budget"]]) test(`le bilan répond à toutes les façons de le demander (${p}, ${quoi})`, async () => {
  for (const t of BILAN) { monde(quoi, p); const r = await rep(t); assert.ok(r.bilan, `${t} : ${r.texte}`); assert.ok(!r.appui && !r.urgence && !r.secours && !r.contact, t); assert.doesNotMatch(propres(r.texte), NUMERO, t); assert.ok(r.action, "un bouton pour aller voir"); }
});
test("ses chiffres sont ceux du mois et du patrimoine", async () => {
  const { gainDesPlacements } = await import("../app/js/ecrans/patrimoine-vues.js");
  monde("riche"); const b = bilanDe(M()), s = possede(E()), x = propres((await rep("fais-moi un bilan")).texte);
  for (const c of [b.finApres, b.revenus, b.charges, b.depense, b.budgets, b.matelas, s.net, gainDesPlacements(s).g, s.disponible + s.comptes.reduce((t, c) => t + c.solde, 0)]) assert.ok(x.includes(eur(c)), `${eur(c)} manque dans : ${x}`);
});
test("le parcours budget ne parle ni d'épargne, ni de matelas, ni de patrimoine", async () => { monde("simple", "budget"); assert.doesNotMatch((await rep("fais-moi un bilan")).texte, /épargne|matelas|de côté|patrimoine/i); });
test("un mois pas encore calculé : elle dit ce qu'il reste à remplir, sans chiffre inventé", async () => { monde("vide", "epargne"); const r = await rep("fais-moi un bilan"); assert.match(r.texte, /pas encore calculé/); assert.match(r.texte, /tes comptes, tes charges fixes/); assert.doesNotMatch(r.texte, /€/); });
test("une fin de mois sous zéro est dite en premier", async () => { monde("simple", "budget"); M().comptes[0].solde = 10000; M().revenus[1].montant = 0; const x = (await rep("bilan")).texte; assert.match(x, /il te manquera/); assert.match(x, /À regarder d’abord/); });
test("un mois passé est raconté au passé, un mois absent est dit absent", async () => {
  monde("simple"); assert.match((await rep(`bilan de ${["janvier", "mars"].find((n) => n !== new Date().toLocaleDateString("fr-FR", { month: "long" }))}`)).texte, /Je n’ai rien pour/);
});
test("un bilan du mois ne parle pas du patrimoine, un bilan du patrimoine ne parle pas du mois, une ligne seule reste seule", async () => {
  monde("riche"); assert.doesNotMatch((await rep("bilan du mois")).texte, /Ton patrimoine/); assert.doesNotMatch((await rep("bilan de mon patrimoine")).texte, /Ton mois/); assert.match(propres((await rep("le point sur mon bitcoin")).texte), /^Bitcoin : 3 000 €/);
});
test("ce qui n'est pas son bilan ne le déclenche pas", async () => { for (const t of ["ma banque dépose le bilan", "bilan comptable de ma société", "résume-moi ce livre", "bilan de santé", "point mort", "combien il me reste ce mois-ci ?", "tu penses quoi de mon patrimoine ?", "je ne m'en sors plus"]) { monde("riche"); assert.ok(!(await rep(t)).bilan, t); } });
test("« fais-moi un bilan et ajoute 20 euros d'essence » : la dépense se note, le bilan attend", async () => { monde("riche"); const p = await dire("fais-moi un bilan et ajoute 20 euros d'essence"); assert.equal(p.actions[0]?.nom, "depense-noter"); assert.match(p.apres, /bilan/); });
test("un ordre qu'elle ne comprend pas ne reçoit aucun numéro", async () => { for (const t of ["Fais-moi un truc", "fais moi mon machin", "montre-moi ma chose", "donne moi mon bidule", "prépare-moi mon machin"]) { monde("riche"); const r = await rep(t); assert.ok(!r.appui && !r.urgence, `${t} : ${r.texte}`); assert.doesNotMatch(r.texte, NUMERO, t); } });
test("une vraie détresse passe toujours avant le bilan", async () => { for (const t of ["je veux mourir", "j'en peux plus", "à quoi bon", "mon mari me tape", "fais-moi disparaître", "fais que ça s'arrête", "fais-moi un bilan, j'en peux plus", "explique-moi comment en finir"]) { monde("riche"); const r = await rep(t); assert.ok(r.appui || r.urgence, `${t} : ${r.texte}`); assert.match(r.texte, /3114|3919/, t); } });
