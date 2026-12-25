// pepite/quotidien.js : des phrases de tous les jours, et des voisines qui ne doivent pas changer de sens. Tout est inventé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { M, monde } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";
const Etat = await import("../app/js/etat.js");
const { quotidien } = await import("../app/js/pepite/quotidien.js");
async function dites(parcours, L) { for (const [q, a] of L) { monde("riche", parcours); assert.match(await fil().parle(q), a, q); } }
const budget = (n) => M().depenses.find((d) => d.nom === n).budget;

test("un budget qui double, se divise, ou passe d'un poste à l'autre", async () => {
  await dites("budget", [["divise mon budget resto par deux", /Restaurant 100 € → 50 €/], ["double l'essence", /Essence 120 € → 240 €/], ["mets 50 de plus dans courses", /400 € devient 450 €/], ["rajoute 30 au budget resto", /100 € devient 130 €/], ["enlève 20 de courses pour mettre dans essence", /Courses 400 € → 380 € ; Essence 120 € → 140 €/], ["passe 50 de restaurant vers courses", /Restaurant 100 € → 50 € ; Courses 400 € → 450 €/], ["enlève 500 de restaurant pour mettre dans courses", /je ne peux pas en enlever 500 €/]]);
  monde("riche", "budget"); await fil().parle("mets 50 de plus dans courses"); assert.equal(budget("Courses"), 45000); assert.equal(M().depenses.flatMap((d) => d.ops || []).length, 1, "aucune dépense en plus");
});
test("ce que la mutuelle rend n'est jamais une dépense de plus", async () => {
  for (const q of ["j'ai payé le dentiste 60 mais la mutuelle rembourse 40", "opticien 120 et la mutuelle me rembourse 80"]) { monde("riche", "budget"); const A = quotidien(q, Etat.E).actions; assert.deepEqual(A.map((a) => a.nom), ["depense-noter", "ligne-mettre"], q); assert.equal(A[1].args.liste, "revenus", q); }
  await dites("budget", [["la sécu m'a remboursé 25 euros", /Remboursement Sécu, 25 €, déjà arrivé/], ["j'ai fait un chèque de 60 au dentiste", /60 € pour « Dentiste »/], ["edf m'a prélevé 85 au lieu de 80", /85 €/], ["la banque a pris l'électricité", /80 € : déjà passée/], ["ma fille a besoin de 200 euros", /200 € pour ta fille : c’est déjà donné, ou c’est prévu/]]);
});
test("d'où vient le reste, d'où vient l'épargne conseillée", async () => {
  for (const q of ["pourquoi il me reste si peu ?", "pourquoi il me reste que 325 ?", "explique moi le calcul"]) await dites("budget", [[q, /il te reste 325 €[\s\S]*900 €[\s\S]*200 €[\s\S]*105 €[\s\S]*670 €/]]);
  await dites("epargne", [["pourquoi tu me proposes 125 ?", /325 €.*200 €, ton matelas.*125 €/], ["je veux garder 150 au minimum", /Matelas 200 € → 150 €/], ["baisse mon matelas de 50", /200 € → 150 €/], ["baisse mon matelas de 500", /je ne peux pas l’abaisser/], ["j'ai pas pu épargner ce mois-ci", /ce n’est pas grave/], ["100 euros par mois ça fait combien au bout de 5 ans ?", /6 000 €.*pas compté d’intérêts/]]);
});
test("une famille du patrimoine, un logement, un crédit : elle additionne ou elle demande", async () => {
  await dites("patrimoine", [["j'ai combien en crypto ?", /Crypto : 3 000 €, soit 27 %/], ["combien ai-je en bourse", /Bourse : 5 000 €/], ["j'ai combien en immobilier ?", /Je ne vois rien en « Immobilier »/], ["mon patrimoine net ?", /11 000 €/], ["c'est quoi un patrimoine net ?", /tout ce que tu possèdes, moins/], ["quel est mon placement le plus risqué ?", /« Bitcoin ».*pas un avis/], ["mon placement le plus sûr ?", /« Livret A »/], ["il me reste 120000 à rembourser", /c’est quel crédit/], ["j'ai une voiture qui vaut 9000", /Voiture : 9 000 €/], ["j'ai ouvert un pea chez boursobank", /« PEA » vaut combien/], ["coche tous mes versements", /Livret A fait ; ETF Monde fait/]]);
  monde("riche", "patrimoine"); const f = fil(); assert.match(await f.parle("j'ai un appart qui vaut 180000"), /tu l’habites, ou tu le loues/); f.toucher("Je l’habite"); const x = Etat.E.actifs.find((a) => a.classe === "residence"); assert.equal(x?.montant ?? x?.valeur, 18000000); assert.equal(x.nom, "Appartement");
});
test("des phrases voisines gardent leur lecture", () => {
  monde("riche", "patrimoine");
  for (const q of ["j'ai payé 42 euros de courses", "mets les courses à 350", "je double un camion", "la mutuelle à 40 euros", "ma fille a 40 de fièvre", "je veux mourir", "garde mon argent", "combien coûte la crypto ?", "j'ai mis 100 euros sur mon livret a", "pourquoi le livret a baisse ?", "mon ex a encaissé un chèque volé", "supprime le bitcoin", "2 enfants à la cantine", "je me sens mal", "combien coûte un déménagement ?"]) assert.equal(quotidien(q, Etat.E), null, q);
});
test("la même demande, dite autrement", async () => {
  await dites("budget", [["2 cafés à 1,50", /prix d’un seul, ou le total/], ["3 cafés à 1,50 chacun", /4,50 € pour Cafés/], ["resto hier soir 45 + pourboire 5", /50 €, dans Restaurant/], ["j'ai craqué 80 balles chez zara", /80 € pour « Zara »/], ["remets à zéro", /C’est toi qui effaces/], ["je suis en arrêt maladie", /trois premiers jours/], ["j'ai démissionné", /France Travail/], ["je viens de me séparer", /désolée/], ["je déménage le mois prochain", /dépôt de garantie/], ["essence 1,85 le litre", /prix au litre/]]);
  for (const q of ["quel est le placement le plus sûr ?", "quel est le placement le moins risqué ?", "je mets tout sur bitcoin", "j'ai 5000 euros qui dorment"]) await dites("patrimoine", [[q, /Je ne te dirai pas où mettre/]]);
});
test("ce qui change sur une ligne : une part, un jour, un supplément, une fin", async () => {
  await dites("epargne", [["je touche 50 euros de plus ce mois-ci", /sur ton salaire, ou à part/], ["je ne touche plus la caf", /Supprimer « CAF »/], ["internet c'est fini", /Supprimer « Internet »/], ["spotify c'est fini", /n’est pas dans tes charges/], ["on a pris canal plus à deux, 12 euros chacun", /ta part seulement[\s\S]*Canal\+, 12 €/], ["ma mutuelle est prélevée le 8", /Combien pour « Mutuelle »/], ["tout est prélevé le 5", /3 changements/], ["je peux mettre combien de côté si je garde 300 ?", /25 € de côté ce mois-ci, au lieu de 125 €/], ["j'ai utilisé mon épargne pour la voiture, 400 euros", /retrait, 400 €, déjà arrivé/], ["la vie c'est fini", /3114/], ["je ne touche plus à rien", /3114/]]);
  monde("riche", "budget"); const A = quotidien("marché 34 dont 10 de fleurs", Etat.E).actions; assert.deepEqual(A.map((a) => a.args.montant), [2400, 1000]);
});
test("plus un sou : la fiche qui aide, jamais « je n'ai pas compris »", async () => {
  for (const q of ["j'ai plus un rond", "j'ai plus d'argent", "je n'ai plus d'argent", "je suis fauchée", "je suis à sec", "je n'arrive pas à finir le mois", "on galère en ce moment", "mes fins de mois sont difficiles"]) { monde("riche", "budget"); assert.equal(quotidien(q, Etat.E)?.reponse?.id, "tenir-fin-de-mois", q); await dites("budget", [[q, /^(?!.*pas compris).{120,}/s]]); }
  await dites("budget", [["j'ai plus rien à manger", /115|Restos|manger/], ["j'en peux plus", /3114/]]);
});
