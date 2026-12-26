// Ce que des personnes simulées ont vraiment écrit à Pépite, sur plusieurs mois : du SMS, du français du Québec, plusieurs nouvelles d'un coup.
import test from "node:test";
import assert from "node:assert/strict";
import { monde } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";
import { lisible } from "../app/js/pepite/sms.js";
import { melange, morceaux } from "../app/js/pepite/morceaux.js";

const suite = async (parcours, phrases) => { monde("simple", parcours); const f = fil(), R = []; for (const x of phrases) R.push(await f.parle(x)); return R; };
const dit = async (parcours, phrase) => (await suite(parcours, [phrase]))[0];
const passe = async (parcours, L) => { for (const [q, r] of L) { const x = await dit(parcours, q); assert.match(x, r, `« ${q} » : ${x}`); } };

test("le SMS devient du français, et le français ne bouge pas", () => {
  for (const [a, b] of [["g un loyer de 390", /j’ai un loyer de 390/i], ["jai recu lapl", /j’ai re[cç]u l’apl/i], ["le jean ct 30", /c’était 30/], ["papa ma viré 50", /papa m’a vir/i], ["j'ai pogné un café, 6 piasses et 50", /pris un café, 6,50 euros/], ["J'ai fait 22 piasses de tip", /reçu 22 (?:euros|piasses) de pourboire/]]) assert.match(lisible(a), b, a);
  for (const x of ["J’ai payé 42 euros de courses", "500 g de farine", "Mon loyer est à 600 euros", "ma paye est arrivée", "Combien il me reste ce mois-ci ?", "le ct 78"]) assert.equal(lisible(x).trim(), x);
  const aide = "jveu plu vivre"; assert.equal(lisible(aide), aide); // un appel à l'aide n'est jamais retouché
});

test("supprimer une ligne en disant sa somme", async () => {
  await passe("budget", [["supprime la caf de 200", /Supprimer « CAF »/], ["supprime caf 200", /Supprimer « CAF »/], ["jai 2 fois la caf enleve celle a 200", /Supprimer « CAF »/], ["supprime la caf de 340", /Je n’ai pas de « caf » à 340 €.*Je n’ai rien supprimé/]]);
  const R = await suite("budget", ["jai pris un tacos 11 et 2 cafes a 1,80", "oui", "supprime les cafes a 3,60"]); assert.match(R[2], /Supprimer « Cafés » \?.*3,60 €/);
});

test("« supprime … » pendant qu'une question attend : une demande, jamais la réponse", async () => {
  const R = await suite("budget", ["apl 212", "supprime la caf"]); assert.match(R[1], /Je n’ai pas noté « APL ».*Supprimer « CAF »/);
});

test("« ça revient tous les mois », juste après", async () => {
  for (const q of ["ca revient tt les mois", "les 150 de papa ca revient chaque mois", "oui c'est tous les mois"]) { const R = await suite("budget", ["papa ma envoye 150", "oui", q]); assert.match(R[2], /^\[noté\] Papa, 150 €, déjà arrivé$/, `${q} : ${R[2]}`); }
});

test("plusieurs nouvelles dans une phrase", async () => {
  await passe("budget", [
    ["jai depense 52 a carrefour et 18 au bar avec les copines et mon frere ma rendu 20", /3 changements.*Carrefour 52 € Courses.*18 €.*Remboursement Frere 20 €/],
    ["Hier on est allés au resto, 58, pis ma blonde m'a remboursé 30", /2 changements.*58 €.*30 €/],
    ["Mon loyer monte à 745 pis j'attends 1100 de livraisons", /1 100 € de « Livraisons » encore à recevoir/],
    ["J'ai 1180 piasses dans mon compte chèque pis 2300 dans mon compte épargne", /ne compte pas dans ton mois.*1 180 € sur « Compte courant »/],
    ["Ma paye est rentrée, 340, pis j'ai 1000 dans mon compte", /340 €, c’est une deuxième paye/],
  ]);
  const R = await suite("budget", ["loyer parti bourse et apl arrivees et papa ma envoye 150", "454", "212"]); assert.match(R[0], /Combien pour « Bourse d’études »/); assert.match(R[1], /Combien pour « APL »/); assert.match(R[2], /3 revenus, 816 €/);
  const S = await suite("budget", ["la bourse 454 tombe le 5 et g 212 dapl et mon pere me donne 150", "oui"]); assert.match(S[0], /« Bourse d’études », c’est déjà arrivé/); assert.match(S[1], /c’est déjà arrivé/);
});

test("une phrase qui se lit d'un bloc n'est pas coupée", () => {
  for (const x of ["J’ai payé 42 euros de courses", "loyer 600 et box 25", "combien il me reste et pourquoi ?"]) assert.equal(melange(x), false, x);
  assert.equal(morceaux("combien il me reste et pourquoi ?"), null);
});

test("à recevoir, mis de côté, payé deux fois : elle demande avant de noter", async () => {
  await passe("budget", [
    ["J'attends encore 1050 de paye d'ici la fin du mois", /1 050 € de « Paye » encore à recevoir.*\[Oui, pour ce mois-ci \| Oui, chaque mois \| Non\]/],
    ["jai mis 50 de cote", /50 € mis de côté.*Je le note dans ton mois \? \[Oui, note-le \| Non\]/], ["g paye le loyer 2 fois", /« Loyer » est compté une fois, 600 €.*\[Oui, 600 € de plus \| Non, ne note rien\]/],
    ["J'ai aussi 2300 dans mon compte épargne", /je ne note rien ici.*« Tout mon patrimoine »/],
  ]);
  await passe("epargne", [["Je veux jamais descendre en bas de 200", /Matelas : jamais moins de 200 €/]]);
});

test("la même chose, dite autrement", async () => {
  await passe("budget", [["apl 212", /« APL », c’est déjà arrivé/], ["j’ai 212 d’apl", /« APL », c’est déjà arrivé/], ["Baisse la caf à 375", /CAF 200 € → 375 €/], ["c koi mes revenus de fevrier", /Je n’ai rien pour février/], ["c koi mes revenus de decembre", /2 000 €/], ["Ma paye est rentrée, 410, mais ça change chaque semaine", /410 €, c’est une deuxième paye/], ["J'ai fait 22 piasses de tip aujourd'hui", /Pourboire, 22 €/], ["nan mon frere il ma rendu 20 euros c pas une depense", /Remboursement Frere, 20 €/]]);
  await passe("budget", [["madame Petit me donne 240 chaque mois", /« Madame Petit », c’est déjà arrivé/], ["mcdo me paye 385,60 le 31", /« Salaire »/], ["efface tt mais garde tt", /je ne touche à rien/]]);
  await passe("patrimoine", [["jai un compte en espagne jlai jamais declaré", /tu déclares chaque compte/], ["j’ai un compte en suisse que je n’ai pas déclaré", /tu déclares chaque compte/]]);
});

test("le français de qui l'apprend encore", async () => {
  await passe("budget", [
    ["envoyer argent maman 100 chaque mois", /\[noté\] Maman, 100 €/], ["j’envoie 100 à maman chaque mois", /\[noté\] Maman, 100 €/], ["travail menage donne 980 le 8", /« Travail menage », c’est déjà arrivé/], ["caf 180 deja venu", /CAF 200 € → 180 € déjà arrivé/],
    ["madame Petit donne 60 chaque semaine", /environ 260 € par mois/], ["madame Petit 240 chaque mois", /dans quel sens \? \[Je les reçois \| Je les paye\]/], ["salaire pas encore", /Salaire, 1 800 € : pas encore arrivé/], ["caf 200 venu", /CAF, 200 € : arrivé/], ["caf venu", /CAF, 200 € : arrivé/],
    ["compte 610", /610 € sur « Compte courant »/], ["610 sur compte", /610 € sur « Compte courant »/], ["moi avoir 1100 dans compte", /1 100 € sur « Compte courant »/], ["caf enlever", /Supprimer « CAF »/], ["viande poisson 47", /47 € pour « Viande et poisson »/], ["quoi faire", /Il ne manque rien/], ["par quoi je commence ?", /Il ne manque rien/],
  ]);
});

test("les placements : « un bitcoin vaut » n'en ajoute jamais un, et un bout de crypto se compte en tout", async () => {
  await passe("patrimoine", [["un bitcoin vaut 84167 euros", /je ne note rien/], ["le bitcoin est à 84167", /ce que tu possèdes en « Bitcoin », ou le prix d’un seul \? \[Ce que je possède \| Le prix d’un seul\]/], ["mon bitcoin vaut 1200 euros", /Bitcoin : 1 200 €/], ["ma maison vaut 210000", /Résidence principale : 210 000 €/]]);
  const riche = async (L) => { monde("riche", "patrimoine"); const f = fil(), R = []; for (const x of L) R.push(await f.parle(x)); return R; };
  let R = await riche(["j'ai 0,02 ethereum achetés 50 euros", "non j'ai tout gardé", "ça vaut 61 euros", "oui"]); assert.match(R[1], /Tes 0,02 « Ethereum » valent combien en tout/); assert.match(R[2], /Ethereum 61 €/); assert.match(R[3], /Plus-value en cours : 11 €/);
  R = await riche(["j'ai 0,02 ethereum achetés 50 euros", "non", "un ethereum vaut 2900 euros", "non c'est 61 pas 58", "oui"]); assert.match(R[2], /Ethereum 58 €/); assert.match(R[3], /Ethereum 61 €/); assert.match(R[4], /Plus-value en cours : 11 €/);
  R = await riche(["j'ai 10 actions air liquide achetées 180 euros l'une, dans mon pea, elles valent 172", "non j'ai tout gardé", "oui", "je perds combien sur air liquide", "air liquide a fait combien", "bitcoin gain"]); for (const i of [3, 4]) assert.match(R[i], /Air Liquide, depuis l’achat : moins-value de 80 €/); assert.match(R[5], /Bitcoin, depuis l’achat : plus-value de 500 €/);
  R = await riche(["j'ai une voiture qui vaut 7500 euros et 15000 sur mon livret A", "oui"]); assert.match(R[1], /Voiture : 7 500 €.*Livret A : 15 000 €/);
});
