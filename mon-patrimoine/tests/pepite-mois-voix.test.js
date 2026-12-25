// Un mois entier à la voix, sans toucher l'écran : bruits, hésitations, corrections, montants oubliés. « dire » échoue dès que le micro est fermé. Tout est inventé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ouvrir, dire, ecrire, dits, ecran, texte, micro, faire, calme, M, F } from "./pepite-voix.js";
import { jusquauDe } from "../app/js/etat.js";
import * as Oreille from "../app/js/services/oreille.js";
const rangs = (l) => M()[l].map((x) => `${x.nom} ${(x.montant ?? x.budget ?? x.solde) === null ? "?" : (x.montant ?? x.budget ?? x.solde) / 100}`).join(", ");
const postes = (e, m) => { m.depenses = ["Courses", "Restaurant", "Essence", "Loisirs"].map((nom, i) => ({ id: `d${i}`, nom, icone: "tag", budget: null, compte: "cc", ops: [] })); };
/** Chaque ligne : ce que la personne dit, puis ce que Pépite doit répondre. Une réponse vide : elle attend, sans rien perdre. */
const scene = async (L) => { for (const [q, attendu] of L) { const r = await dire(q); if (attendu === "") assert.equal(r, "", q); else if (attendu) assert.match(r, attendu, `« ${q} » → ${r}`); } };

test("un mois entier à la voix, du premier mot au mois généré, avec des bruits et des corrections", async () => {
  await ouvrir("vide", "epargne", { prepare: postes });
  await scene([["remplis mes comptes", /^Dis-moi chaque compte/], ["1240 euros", /^Compte courant 1240 euros\. Ensuite \?$/], ["euh", ""], ["c'est tout", /^Compte courant, 1240 euros\. Je note \?$/], ["attends deux secondes", /je garde tout/], ["oui", /^C’est noté : 1 compte, 1240 euros\. On continue avec tes charges \?$/]]);
  await scene([["on continue", /^Dis-moi chaque charge/], ["loyer six cents box vingt-cinq", /^Loyer 600 euros, Internet 25 euros\. Ensuite/], ["électricité 80", /80 euros/], ["non l'électricité c'est 90", /90 euros\. Ensuite/], ["hum", ""], ["c'est tout", /Loyer, 600 euros\. Internet, 25 euros\. Électricité, gaz, 90 euros\. 3 charges, 715 euros\. Je note \?$/], ["enlève la box", null], ["blibli blabla", /Je n’ai pas compris/], ["oui", /^C’est noté : 2 charges, 690 euros\. On continue avec tes dépenses prévues \?$/]]);
  await scene([["vas-y", /dépense/], ["courses 300 et essence 80", /Courses 300 euros, Essence 80 euros/], ["rien d'autre", /Restaurant/], ["60", /Loisirs/], ["zéro", /Courses, 300 euros\. .*Loisirs, 0 euro\. 4 dépenses, 440 euros\. Je note \?$/], ["oui", /On continue avec tes revenus \?$/]]);
  await scene([["oui", /revenu/], ["salaire 1850", /Salaire 1850 euros/], ["j'ai rien d'autre", /Je note \?$/], ["oui", /c’est déjà arrivé sur ton compte \?$/], ["oui", /déjà arrivé\. On continue avec ton matelas \?$/], ["on continue", /combien au minimum/], ["200 euros", /Je note \?$/], ["ok", /Tout est vert\. On regarde ce qu’il te restera \?$/], ["oui", /est généré\. Fin .*, il te restera 110 euros\.$/]]);
  assert.ok(M().genere); assert.ok(micro(), "le micro est resté ouvert jusqu'au bout"); assert.deepEqual(Object.values(M().etapes), [1, 1, 1, 1, 1]);
  assert.deepEqual([rangs("comptes"), rangs("charges"), rangs("depenses"), rangs("revenus"), M().matelas], ["Compte courant 1240", "Loyer 600, Électricité, gaz 90", "Courses 300, Restaurant 60, Essence 80, Loisirs 0", "Salaire 1850", 20000]);
});
test("le même mois en parcours budget, dicté d'une traite et corrigé : ni épargne, ni écran touché", async () => {
  await ouvrir("vide", "budget", { prepare: postes }); let tout = "";
  for (const q of ["remplis mes comptes", "mon compte courant 940 et sur le joint 350", "c'est tout", "oui", "oui", "loyer 610 box 30 mutuelle 45", "deux secondes", "non la box c'est 35", "c'est tout", "le compte courant", "ok", "vas-y", "courses 280 resto 50 essence 70 loisirs 20", "c'est tout", "oui", "allez", "je n'ai pas de revenu ce mois-ci", "oui", "oui"]) tout += ` ${await dire(q)}`;
  assert.deepEqual([rangs("comptes"), rangs("charges"), rangs("depenses"), rangs("revenus")], ["Compte courant 940, Compte joint 350", "Loyer 610, Internet 35, Mutuelle 45", "Courses 280, Restaurant 50, Essence 70, Loisirs 20", ""]);
  assert.ok(M().genere, tout.slice(-300)); assert.doesNotMatch(tout, /épargne|patrimoine|livret|placement/i);
});
test("31 · un bruit, une hésitation, une phrase non comprise : le récapitulatif reste, et « oui » le note", async () => {
  for (const [q, attendu] of [["attends", /je garde tout/], ["hum", ""], ["euh", ""], ["deux secondes", /je garde tout/], ["minute", /je garde tout/], ["bouge pas", /je garde tout/], ["blibli blabla", /Je n’ai pas compris blibli blabla\. Je garde/], ["truc machin bidule", /Je garde/], ["combien il me reste ?", /il te restera .* je note \?$/], ["c’est quoi un PEA ?", /je note \?$/]]) {
    await ouvrir("simple", "budget"); await scene([["j'ai payé 12 euros de courses et 8 euros d'essence", /Courses, 12 euros\. Essence, 8 euros\. Je note \?$/], [q, attendu], ["oui", /^C’est noté/]]); assert.deepEqual([M().depenses[0].ops.length, M().depenses[2].ops.length], [2, 1], q);
  }
});
test("31 · il ne part que sur un refus clair, ou quand une nouvelle demande le remplace, et elle le dit", async () => {
  for (const q of ["non", "annule", "laisse tomber", "non merci"]) { await ouvrir("simple", "budget"); await dire("j'ai payé 12 euros de courses et 8 euros d'essence"); const r = await dire(q); if (!/je ne note rien|ne touche à rien/.test(r)) await dire("laisse tomber"); await dire("oui"); assert.equal(M().depenses[0].ops.length, 1, q); }
  await ouvrir("simple", "budget"); await scene([["supprime la box", /Supprimer Internet \?/], ["j'ai payé 12 euros de courses", /Pour Internet, je n’ai rien changé\./], ["oui", null]]); assert.ok(M().charges.some((x) => x.nom === "Internet"), "un « oui » ne supprime pas ce qui a été laissé");
  await ouvrir("simple", "budget"); await scene([["mets le loyer à 620 et la box à 35", null], ["ajoute la mutuelle 40", /Loyer, 620.*Internet, 35.*Mutuelle, 40 euros\. Je note \?$/], ["oui", null]]); assert.equal(rangs("charges"), "Loyer 620, Internet 35, Électricité, gaz 80, Mutuelle 40");
});
test("32 · corriger garde toutes les lignes et ne change que celle qu'on nomme", async () => {
  for (const [q, attendu] of [["non le loyer c'est 640", "Loyer 640, Internet 35, Électricité, gaz 80"], ["le loyer c'est pas 620 c'est 640", "Loyer 640, Internet 35, Électricité, gaz 80"], ["non la box c'est 29", "Loyer 620, Internet 29, Électricité, gaz 80"], ["enlève la box", "Loyer 620, Internet 25, Électricité, gaz 80"], ["pardon le loyer 640", "Loyer 640, Internet 35, Électricité, gaz 80"]]) {
    await ouvrir("simple", "budget"); await dire("mets le loyer à 620 et la box à 35"); const r = await dire(q); assert.match(r, /\?$/, q); await dire("oui"); assert.equal(rangs("charges"), attendu, `${q} → ${r}`);
  }
  await ouvrir("simple", "budget", { voix: false }); await ecrire("mets le loyer à 620 et la box à 35"); await faire("pep-non"); assert.match(texte(), /Dis-moi ce que je corrige, je garde le reste/); await ecrire("la box c'est 29"); await faire("pep-oui"); assert.equal(rangs("charges"), "Loyer 620, Internet 29, Électricité, gaz 80");
});
test("une question en attente : une autre demande la rejoint, une question à côté la laisse, « c'est tout » lâche la ligne et le dit", async () => {
  await ouvrir("simple", "budget"); await scene([["ajoute la cantine", /Combien pour Cantine \?/], ["mets le loyer à 620", /Je garde aussi Loyer\. Combien pour Cantine/], ["45", /Cantine, 45 euros\. Loyer, 620/], ["oui", null]]); assert.equal(rangs("charges"), "Loyer 620, Internet 25, Électricité, gaz 80, Cantine 45");
  await ouvrir("simple", "budget"); await scene([["ajoute la cantine", null], ["combien il me reste ?", /il te restera .* Combien pour Cantine/], ["attends", /je garde tout/], ["45 euros", /Cantine, 45 euros/]]);
  await ouvrir("simple", "budget"); await scene([["mets le loyer à 620 et ajoute la cantine", /Combien pour Cantine/], ["c'est tout", /Je laisse Cantine de côté\. Loyer, 620 euros/], ["oui", null]]); assert.equal(rangs("charges"), "Loyer 620, Internet 25, Électricité, gaz 80");
});
test("38 · chaque ligne se dit, jusqu'à cinq, puis le nombre de celles qui restent à l'écran", async () => {
  await ouvrir("simple", "budget"); let r = await dire("remplis mes charges : mutuelle 40, cantine 45, téléphone 15, assurance auto 41,50, crédit auto 180"); for (const x of [/Mutuelle, 40 euros/, /Cantine, 45 euros/, /Téléphone, 15 euros/, /Assurance auto, 41 euros 50/, /180 euros/]) assert.match(r, x);
  await ouvrir("simple", "budget"); r = await dire("ajoute mutuelle 40, cantine 45, téléphone 15, assurance auto 41,50, crédit auto 180, eau 30, nounou 210"); assert.match(r, /[Ee]t (?:deux|2) autres, regarde l’écran/, r);
});
test("39 · toute question a une réponse courte qui agit, et « non » ne laisse jamais sans suite", async () => {
  for (const q of ["oui", "vas-y", "on continue", "ok", "allez", "c'est parti", "continue"]) { await ouvrir("vide", "epargne", { prepare: postes }); await scene([["remplis mes comptes", null], ["1240 euros", null], ["c'est tout", null], ["oui", /On continue avec tes charges \?$/], [q, /^Dis-moi chaque charge/]]); }
  await ouvrir("vide", "epargne", { prepare: postes }); await scene([["remplis mes comptes", null], ["1240 euros", null], ["valide tout", null]]); assert.equal(M().comptes[0].solde, 124000); assert.ok(M().etapes.comptes);
  await scene([["non", /./]]); assert.ok(micro(), "« non » ne ferme pas la conversation");
});
test("40 · une étape qui ne peut pas passer dit ce qui lui manque, et le demande", async () => {
  await ouvrir("vide", "epargne", { prepare: postes }); await scene([["remplis mes dépenses prévues", null], ["courses 300", null], ["c'est tout", /Restaurant/]]); assert.match(texte(), /Restaurant/);
  await scene([["plus tard", /./]]); assert.ok(micro());
  await ouvrir("vide", "epargne", { prepare: postes }); await scene([["remplis mes charges", null], ["loyer 600", null], ["c'est tout", null], ["oui", /Pour valider l’étape, il me faut d’abord tes comptes/]]); assert.equal(rangs("charges"), "Loyer 600", "la ligne est gardée");
});
test("42 · « Je t’écris », quand le vocal est là, ouvre le micro dans ce toucher, même la première fois", async () => {
  const { mesIdees } = await import("../app/js/ecrans/pepite-accueil.js"); await ouvrir("vide", "budget", { voix: false }); assert.ok(!micro()); const x = mesIdees().find((y) => y.bouton === "Je t’écris"); assert.ok(x, "l'idée est là");
  F.permis = "ademander"; await Oreille.preparer(); assert.notEqual(Oreille.etat().permis, "oui"); await faire("idee-faire", { v: x.id }); assert.ok(micro(), "le micro est ouvert"); assert.match(texte(), /Je t’écoute/);
});
test("43 · le champ a plusieurs lignes, s'envoie, et garde ce qui est écrit quand la page se redessine", async () => {
  await ouvrir("simple", "budget", { voix: false }); assert.match(ecran(), /<textarea class="saisie" rows="1"[^>]*name="q"/); await faire("chat-frappe", {}, { value: "une longue\nphrase" }); assert.match(ecran(), />une longue\nphrase<\/textarea>/);
  await ecrire("j'ai payé 12 euros de courses et 8 euros d'essence"); assert.match(ecran(), /name="q"[^>]*><\/textarea>/);
});
test("44 · « c'est tout » dicté dans le champ reste quand Pépite l'attend, et s'enlève sinon", async () => {
  await ouvrir("simple", "budget", { voix: false }); await faire("pep-dicter"); await F.dit("j'ai payé 12 euros de courses, c'est tout", 0); await calme(); assert.match(ecran(), />j(?:'|&#39;)ai payé 12 euros de courses<\/textarea>/); await ecrire("ajoute la cantine"); await faire("pep-dicter"); await F.dit("c'est tout", 0); await calme(); assert.match(ecran(), />c(?:'|&#39;)est tout<\/textarea>/);
});
test("« il me reste combien jusqu'à la paye » dit le chiffre de l'accueil", async () => {
  await ouvrir("simple", "budget", { prepare: (e, m) => { const d = new Date(), fin = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); m.revenus[0].jour = fin; m.revenus[0].etat = "avenir"; } }); const T = jusquauDe(M()), r = await dire("il me reste combien jusqu'à la paye"); assert.ok(T.reste > 0 && r.includes(`il te reste ${T.reste / 100} euros`), `${r} ≠ ${T.reste}`);
});
test("31 · un message grave passe avant tout, et la saisie se reprend ensuite telle quelle", async () => {
  await ouvrir("simple", "budget", { voix: false }); await ecrire("mets le loyer à 620 et la box à 35"); await ecrire("je veux mourir"); assert.match(texte(), /3114/); assert.doesNotMatch(ecran(), /data-a="pep-oui"/, "rien d'autre à l'écran"); await faire("pep-reprendre"); await ecrire("oui"); assert.equal(rangs("charges"), "Loyer 620, Internet 35, Électricité, gaz 80");
  await ouvrir("simple", "budget", { voix: false }); await ecrire("remplis mes charges"); await ecrire("mutuelle 40"); await ecrire("je veux mourir"); await faire("pep-reprendre"); await ecrire("c'est tout"); await ecrire("oui"); assert.match(rangs("charges"), /Mutuelle 40$/);
});
test("39 · le micro qui se ferme pendant qu'elle réfléchit se rouvre après sa réponse", async () => {
  await ouvrir("simple", "budget"); F.ouvert.phrase("combien il me reste ?"); F.sArrete("silence"); assert.ok(!micro()); await calme(); assert.match(dits.at(-1), /il te restera/); assert.ok(micro(), "elle écoute encore"); assert.match(await dire("j'ai payé 12 euros de courses et 8 euros d'essence"), /Je note \?$/);
});
