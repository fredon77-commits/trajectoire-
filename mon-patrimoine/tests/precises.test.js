// Un calcul posé, un prix du dehors, un doublon, une vente imaginée : la réponse est exacte, ou elle ne vient pas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { monde, propres } from "./pepite-aide.js";
import { calcul } from "../app/js/pepite/calculs.js";
import { demandeSeule } from "../app/js/services/lexique.js";
import { demanderPlan, oublier } from "../app/js/services/cerveau.js";
const plan = async (t, quoi = "riche", p = "patrimoine") => { monde(quoi, p); oublier(); return demanderPlan(t, { page: "chat" }); };
const texte = async (...a) => { const p = await plan(...a); return propres(p.reponse?.texte || p.question?.texte || ""); };
const dit = (t) => propres(calcul(t)?.texte || "");

test("calculs : les nombres sont ceux qu'on trouve à la main", () => {
  for (const [q, r] of [["Si j'ai 10 parts à 45 et que j'en reprends 5 à 51 je tombe à combien de prix moyen", /15 parts pour 705 € : un prix moyen de 47 €/], ["j'ai 3 actions à 120 euros et 2 à 95, c'est quoi mon prix moyen", /550 € : un prix moyen de 110 €/],
    ["J'ai une perte de 37,5 %. Hausse nécessaire pour revenir à zéro ?", /hausse de 60 %/], ["si ca baisse de 50% il faut remonter de combien pour retrouver ma mise", /hausse de 100 %/], ["Avec 340 titres et un coupon de 1,12 euro cela me fait combien avant impôt ?", /380,80 €/],
    ["0,38 de frais contre 0,12 sur 24000 euros ça change quoi par an concrètement", /91,20 € par an.*28,80 €.*62,40 €/], ["si je fais cinquante aller-retour par mois et que chaque ordre me coûte deux euros ça me mange combien", /100 ordres.*200 €.*2 400 € par an/],
    ["je passe de 1200 à 1350 ça fait combien en %", /\+12,5 %/], ["30 sur 120 ça fait quel pourcentage", /25 %/], ["12 x 45", /= 540/], ["(12+8)*3 = ?", /= 60/], ["2 + 2 x 3 ?", /= 8/], ["0,1 + 0,2 = ?", /= 0,3\.$/], ["1 250 divisé par 3 ça fait combien", /≈ 416,6667/], ["10 / 0 ça fait combien", /diviser par zéro/]]) assert.match(dit(q), r, q);
});
test("calculs : une date, un téléphone, une dépense ou un nombre laissé de côté ne sont jamais calculés", () => { for (const q of ["12/11", "06 12 34 56 78", "j'ai payé 12 + 5 euros de pain", "combien il me reste", "le livret A à 1,7 % sur 3000 ça fait combien", "j'ai 10 parts à 45", ""]) assert.equal(calcul(q), null, q); });
test("calculs : un gain promis par semaine reçoit le calcul, et l'alerte", () => { const r = calcul("j'ai mis cent euros à dix pour cent par semaine ça me fait combien dans un an"); assert.match(propres(r.texte), /14 204,29 €.*arnaque/); assert.deepEqual(r.suites, ["reperer-arnaque"]); });

test("une charge racontée est proposée, jamais devinée", async () => {
  const c = async (t) => (await plan(t)).actions[0], x = await c("la mutuelle me prélève 142,50 par mois"); assert.equal(x.nom, "ligne-mettre"); assert.deepEqual([x.args.liste, x.args.nom, x.args.montant], ["charges", "Mutuelle", 14250]);
  assert.equal((await c("la box me coûte 32 euros le 5")).args.jour, 5); assert.equal((await c("mon loyer me coûte 650 euros")).args.id, "c1");
  for (const t of ["ma femme me prend 200 euros par mois", "la banque me prend 8 euros de frais", "combien me coûte ma box", "la mutuelle me prend 142 par mois, c'est normal ?"]) { const p = await plan(t); assert.ok(!p.actions.some((a) => a.nom === "ligne-mettre"), t); }
});
test("un prix du dehors ou une nouvelle : elle dit qu'elle ne l'a pas, et où regarder", async () => {
  for (const t of ["Carte séjour coûte combien maintenant ? 800 ?", "combien coûte un passeport"]) assert.match(await texte(t), /^Je n’ai pas ce prix, et je ne veux pas t’en donner un faux/, t);
  for (const t of ["le smic a augmenté ?", "le livret A va baisser ?", "les retraites vont augmenter en janvier ?"]) assert.match(await texte(t), /^Je ne suis pas l’actualité/, t);
  assert.equal((await plan("Trade Republic il donne des intérêts, c'est vrai ou c'est la publicité")).reponse.id, "verifier-une-info");
  assert.equal((await plan("combien me coûte ma box")).actions[0].nom, "lire"); assert.equal((await plan("mon loyer a augmenté")).question?.champ, "montant");
});
test("ce qui n'existe pas dans l'appli ou qu'elle ne peut pas savoir : elle le dit", async () => {
  assert.equal((await plan("mets moi un stop loss à 40 sur mon ETF")).actions[0]?.args.quoi, "courtier"); assert.match(await texte("j'aurais combien si j'avais mis 1000 sur Apple en 2005"), /je n’ai pas les cours d’avant/);
  assert.match(await texte("j'ai rien dépensé aujourd'hui"), /rien à noter/); assert.equal((await plan("j'ai rien dépensé et j'ai faim")).reponse.id, "plus-rien-pour-manger");
  assert.match(await texte("j'ai pas vendu mes solana, j'ai juste changé de wallet"), /ce n’est pas vendre/); assert.match(await texte("les frais de notaire ça compte dans la valeur de l'appart"), /^Non, pas dans la valeur/);
  assert.match(await texte("mets 10 000 pour solder mon prêt auto, 10 000 de côté, et le reste tu me proposes"), /^Je ne choisis pas où va le reste/);
});
test("ce qu'elle exige de la réponse ne change pas la question", async () => {
  assert.equal((await plan("Le livret A, plafond ? Et ne me sortez pas un chiffre au hasard.")).reponse.id, "livret-a-plein"); assert.equal((await plan("Expliquez-moi la règle des quinzaines, et ne vous trompez pas.")).reponse.id, "regle-des-quinzaines");
  const a = (await plan("j'ai reçu ma prime REP, 1200 brut, note moi ça en rentrée exceptionnelle")).actions[0]; assert.deepEqual([a.args.liste, a.args.nom, a.args.montant], ["revenus", "Prime REP", 120000]);
  assert.equal((await plan("j'ai payé 12 euros de pain, note ça")).actions[0].args.montant, 1200);
});
test("un mot demandé au milieu d'une phrase : la définition, et rien d'autre", async () => {
  assert.equal(demandeSeule("c'est quoi l'usufruit, le notaire m'en a parlé et j'ai fait semblant de comprendre"), "c'est quoi l'usufruit ?"); for (const t of ["c'est quoi l'usufruit", "combien il me reste, j'ai peur", "j'ai payé 12 euros"]) assert.equal(demandeSeule(t), "", t);
  assert.match(await texte("c'est quoi un TAEG, on m'en a parlé à la banque"), /taux|coût/i); assert.match(await texte("c'est quoi le total du mois, j'ai oublié"), /^Ce mois-ci : 642 € sortis/);
});
test("arnaques : une approche, un lien déjà cliqué, un gain qui double", async () => {
  for (const t of ["un mec sur insta me propose de faire fructifier mon argent", "j'ai cliqué sur le lien du sms et j'ai mis ma carte", "un conseiller sur telegram me dit qu'il peut doubler mon argent"]) assert.ok(["reperer-arnaque", "code-par-sms", "carte-volee", "argent-facile"].includes((await plan(t)).reponse?.id), t);
});
test("une crise en cours : les secours d'abord", async () => assert.match(await texte("il fait une crise il tremble de partout"), /112 ou le 15/));
