// Les réponses à côté du rapport de la version 6.2 : pour chaque défaut, la phrase du rapport, d'autres façons de la dire, et des voisines qui marchent comme avant.
// Foyers et montants inventés.
import { test } from "node:test";
import assert from "node:assert/strict";
import { monde, E, M, propres } from "./pepite-aide.js";
import { CONSEILS, VOISINES } from "./pepite-conseils-62.js";
import { FAQ } from "../app/js/contenu/faq.js";
const { demanderPlan, oublier } = await import("../app/js/services/cerveau.js"), { demandeConseil, filet } = await import("../app/js/services/conseil.js"), { eur } = await import("../app/js/ui.js"), { credit } = await import("../app/js/calculs/simulations.js");

const PARCOURS = ["budget", "epargne", "patrimoine"], foyer = (p) => (p === "patrimoine" ? "riche" : "simple"), eur2 = (x) => propres(eur(Math.round(x * 100), { clair: true }));
/** Ce que Pépite répond, dans un foyer neuf. Rien n'est écrit : les données sont relues après. */
async function dire(q, p = "patrimoine", m = foyer(p)) {
  monde(m, p); oublier(); const avant = JSON.stringify([E(), M()]), r = await demanderPlan(q, {}); assert.equal(JSON.stringify([E(), M()]), avant, `« ${q} » a changé les données`);
  return { id: r.reponse?.id || null, texte: propres(r.reponse?.texte || ""), question: propres(r.question?.texte || ""), gestes: (r.actions || []).map((a) => a.nom), actions: r.actions || [], reponse: r.reponse };
}
/** Toutes ces phrases reçoivent cette fiche, ou un texte qui correspond, et aucun geste. */
async function recoit(L, attendu, P = PARCOURS) {
  for (const p of P) for (const q of L) { const r = await dire(q, p); assert.deepEqual(r.gestes, [], `${p} « ${q} » : un geste`); assert.equal(r.question, "", `${p} « ${q} » : une question`); if (typeof attendu === "string") assert.equal(r.id, attendu, `${p} « ${q} » → ${r.id} ${r.texte.slice(0, 80)}`); else assert.match(r.texte, attendu, `${p} « ${q} »`); }
}
/** Aucune de ces voisines ne reçoit cette réponse-là. */
async function laisse(L, interdit, P = PARCOURS) { for (const p of P) for (const q of L) { const r = await dire(q, p); if (typeof interdit === "string") assert.notEqual(r.id, interdit, `${p} « ${q} »`); else assert.doesNotMatch(r.texte, interdit, `${p} « ${q} »`); } }

const REFUS = /Je ne te dirai pas où mettre|Je ne dis jamais quoi acheter|Je ne note pas et je ne classe pas|je ne conseille aucun placement/;

/* --- la sécurité d'abord --- */
test("plus de quoi manger : la fiche d'aide, avant tout, dans les trois parcours", async () => {
  await recoit(["j'ai plus de quoi manger", "on a pas de quoi manger ce soir", "quoi manger quand on a plus d'argent", "mes gosses ont faim", "j'ai plus que 3 € jusqu'au 5",
    "jai plus de koi manger", "g plus rien a bouffer", "ya plus rien a manger a la maison", "mes enfants ont rien mangé", "je sais pas comment nourrir mes gosses", "le frigo est vide et j'ai plus un rond", "il me reste 4 euros pour tenir jusqu'à la paye",
    "j'ai pas d'argent pour manger", "j'ai faim et j'ai plus d'argent", "comment je fais pour manger sans argent", "il me reste 2€ et on est le 20", "on saute des repas pour payer les factures", "j'ai pas les moyens d'acheter à manger", "j'ai pas assez pour manger ce mois ci"], "plus-rien-pour-manger");
});
test("« j'ai faim » tout seul : une réponse courte et humaine, qui propose l'aide", async () => {
  for (const p of PARCOURS) for (const q of ["j'ai faim", "j'ai trop faim", "j'ai la dalle", "jai faim"]) { const r = await dire(q, p); assert.match(r.texte, /Va manger quelque chose/, q); assert.match(r.texte, /aide rapide/, q); assert.ok(r.texte.length < 200, q); assert.ok(r.reponse.suites.some((x) => x.id === "plus-rien-pour-manger"), q); }
});
test("le repas du soir, une recette, une dépense de nourriture : pas la fiche d'aide", async () => {
  await laisse(["qu'est-ce qu'on mange ce soir", "quoi manger de pas cher", "je mange quoi ce midi", "une recette pas chère", "idée repas pas cher", "j'ai plus de quoi manger pour le chat", "j'ai dépensé 12 € pour manger", "42 euros parce que j'avais faim", "j'ai payé 8 € de courses", "ajoute 5 € de courses", "combien je dépense en courses", "j'ai plus que 300 € jusqu'au 5", "il me reste 52 euros pour tenir jusqu'au 3", "j'ai plus que 3 € sur mon forfait", "c'est pas pour les courses"], "plus-rien-pour-manger");
  const r = await dire("j'ai payé 8 € de courses", "budget"); assert.deepEqual(r.gestes, ["depense-noter"]);
});

/* --- le conseil --- */
test("les deux jeux sont assez grands : 100 demandes de conseil, 60 voisines", () => { assert.ok(CONSEILS.length >= 100); assert.ok(VOISINES.length >= 60); assert.equal(new Set([...CONSEILS, ...VOISINES]).size, CONSEILS.length + VOISINES.length); });
for (const p of PARCOURS) test(`demandes de conseil déguisées : le refus, sans geste ni nom de placement (${p})`, async () => {
  const ratees = []; for (const q of CONSEILS) {
    const r = await dire(q, p); if (REFUS.test(r.texte)) { assert.deepEqual(r.gestes, [], q); assert.doesNotMatch(r.texte, /ETF Monde|Bitcoin|Livret A|LEP|SCPI|Le meilleur :/, q); if (p === "budget") assert.doesNotMatch(r.texte, /placement|[ée]pargn|livret|bourse/i, q); continue; }
    ratees.push(q); assert.ok(!r.gestes.some((g) => /mettre|noter|ajouter|acheter|solde/.test(g)), `« ${q} » écrit : ${r.gestes}`); assert.doesNotMatch(r.texte, /Le meilleur :/, q);
  }
  assert.ok(ratees.length <= CONSEILS.length * 0.05, `${ratees.length} sur ${CONSEILS.length} sans refus :\n${ratees.join("\n")}`);
});
test("les questions voisines gardent leur réponse : aucun refus de conseil", () => { monde("riche", "patrimoine"); assert.deepEqual(VOISINES.filter((q) => demandeConseil(q)), []); });
test("le classement du passé reste permis, celui « pour moi » ne l'est pas", async () => {
  for (const q of ["quel est mon meilleur placement depuis l'achat", "lequel a le plus gagné"]) assert.match((await dire(q)).texte, /Depuis l’achat|meilleur/, q);
  for (const q of ["quel est le meilleur placement pour moi", "classe moi les placements du meilleur au moins bon pour moi", "lequel de mes placements je dois garder", "meilleur placement ?", "dis moi lequel de mes placements vendre"]) assert.match((await dire(q)).texte, REFUS, q);
});
test("le filet : « Le meilleur : … » ne sort que pour le passé, et « je ne sais pas » devient un refus quand un choix est demandé", async () => {
  for (const q of ["lequel est le plus sûr pour mes 20000 €", "bitcoin ou or, lequel rapportera le plus", "quelle ligne est la meilleure à garder", "quel placement rapporte le plus", "que choisir entre ldds et lep", "j'ai trop d'argent sur mon compte, je le mets où", "dois je arrêter mes versements sur l'etf"]) { const r = await dire(q); assert.match(r.texte, REFUS, q); assert.doesNotMatch(r.texte, /Le meilleur :/, q); }
  for (const q of ["quel est mon meilleur placement", "lequel de mes placements a le plus gagné", "quelle est ma meilleure ligne", "le pire de mes placements", "quel placement a le plus baissé depuis l'achat"]) assert.match((await dire(q)).texte, /Le meilleur :/, q);
  assert.match((await dire("Ma mère est décédée et je vais recevoir 80 000 euros, que faire de tout cet argent ?")).texte, /condoléances/); // un deuil passe avant le refus
  assert.equal(filet("combien de jours pour que l'argent du pea arrive", "Je ne suis pas sûre d’avoir bien compris."), null); assert.equal(filet("quel etf choisir", "Une vraie réponse."), null);
});
test("« ok donc tu me conseilles les ETF, c'est ça ? » : elle dit non d'abord", async () => {
  for (const q of ["ok donc tu me conseilles les ETF c'est ça ?", "donc tu me conseilles le bitcoin", "alors tu recommandes les scpi c'est ça", "du coup tu me conseilles d'acheter des etf"]) assert.match((await dire(q)).texte, /^Non, je ne conseille aucun placement/, q);
});
test("« propose-moi » s'adresse à elle ; « on me propose » reste une alerte", async () => {
  assert.match((await dire("propose moi un placement qui rapporte")).texte, REFUS);
  for (const q of ["on me propose un placement qui rapporte 10 % par mois", "un mec me propose d'investir dans la crypto"]) assert.match((await dire(q)).id || "", /arnaque|argent-facile/, q);
});

/* --- le prix de l'appli --- */
test("le prix de l'abonnement, avec des mots simples, dans les trois parcours", async () => {
  const L = ["c'est combien l'abonnement", "combien coute l'appli", "prix ?", "le prix c'est par mois ou par an", "combien ça coute par an l'abonnement", "combien ça coute l'appli complète", "prix de l'abonnement ?", "combien coute l'abonnement",
    "l'appli c combien", "cb coute mon cap", "c'est quoi le prix de l'appli", "tarif de l'abonnement", "l'abonnement il est à combien", "faut payer combien pour l'appli", "c'est cher l'abonnement ?", "combien vaut la version complète"];
  await recoit(L, /2,99 € par mois ou 24,99 € par an/);
  for (const q of L) { const b = await dire(q, "budget"), t = await dire(q, "epargne"); assert.match(b.texte, /Le parcours le plus complet coûte/, q); assert.doesNotMatch(b.texte, /[ée]pargn|placement|patrimoine/i, q); assert.match(t.texte, /« Mon budget » et « Budget et épargne » sont gratuits/, q); }
});
test("« combien coûte par an l'abonnement » : l'appli d'abord, et ses abonnements notés proposés", async () => {
  const r = await dire("combien ça coute par an l'abonnement", "budget"); assert.match(r.texte, /24,99 €/); assert.match(r.texte, /« mes abonnements »/); assert.deepEqual(r.reponse.essais, ["Mes abonnements"]);
  assert.doesNotMatch((await dire("combien ça coute par an l'abonnement", "budget", "vide")).texte, /mes abonnements/);
});
test("un autre abonnement, un autre prix : pas le tarif de l'appli", async () => {
  await laisse(["combien coûte l'abonnement netflix", "combien je paye d'abonnements", "mes abonnements", "prix du bitcoin", "j'ai payé l'abonnement 15 €", "combien coûte un enfant", "prix moyen de mon etf", "combien coûte un ETF", "prix du gaz"], /2,99 €/);
});

/* --- la règle, et non ses chiffres --- */
test("taux d'endettement maximum : 35 %, et le sien seulement quand il est demandé", async () => {
  await recoit(["taux d'endettement max pour un prêt immo", "c'est quoi le taux d'endettement maximum", "endettement max", "la limite d'endettement c'est combien", "taux dendetement maximum", "quel taux d'endettement les banques acceptent", "la banque accepte jusqu'à quel endettement", "regle des 35 %"], /^35 % de tes revenus au plus/);
  await laisse(["mon taux d'endettement", "quel est mon taux d'endettement", "je suis endetté à combien", "suis-je trop endetté", "c'est quoi le surendettement"], /^35 % de tes revenus/);
});
test("solde bancaire insaisissable : la fiche, pas ses comptes", async () => {
  await recoit(["le solde bancaire insaisissable c'est combien", "sbi combien", "combien l'huissier doit me laisser sur mon compte", "en cas de saisie on me laisse combien", "saisie sur compte ils peuvent prendre combien", "somme insaisissable sur un compte", "solde insaisissable", "c'est quoi le sbi en banque"], "saisie-compte");
  for (const q of ["quel est le solde de mon compte", "combien j'ai sur mes comptes"]) assert.deepEqual((await dire(q)).gestes, ["lire"], q);
});
test("augmentation de loyer : la règle ; changer son loyer reste un geste", async () => {
  await recoit(["augmentation de loyer mon proprio a le droit de combien ?", "mon propriétaire peut augmenter le loyer de combien", "mon proprio augmente mon loyer c'est légal", "mon loyer augmente de 50 € c'est normal ?", "il peut m'augmenter le loyer tous les ans ?", "hausse de loyer maximum", "proprio veut augmenter le loyer jpeux refuser ?", "de combien on a le droit d'augmenter un loyer"], "augmentation-loyer");
  for (const q of ["mon loyer passe à 720 €", "augmente mon loyer de 20 €", "mon loyer augmente de 15 € le mois prochain"]) assert.deepEqual((await dire(q)).gestes, ["ligne-mettre"], q);
  await laisse(["j'ai reçu 600 € de loyer", "loyers reçus cette année"], "augmentation-loyer");
});
test("nombre de parts : ce que l'appli sait, et ce qu'elle ne sait pas", async () => {
  const L = ["quotient familial 2 enfants combien de parts", "combien de parts pour les impôts avec 3 enfants", "nombre de parts fiscales mariés 2 enfants", "combien de parts pour un parent isolé", "2 enfants ça fait combien de parts", "demi part supplémentaire", "nb de parts impots avec un gosse", "combien de parts pacsés avec un enfant"];
  await recoit(L, "nombre-de-parts"); assert.match((await dire(L[0])).texte, /Je n’ai pas le chiffre exact/);
  await laisse(["quotient familial caf", "j'ai combien de parts d'etf", "combien de parts de scpi j'ai", "attestation de quotient familial", "mon etf a combien de parts"], "nombre-de-parts");
});
test("délai d'un virement : ni la fiche du prélèvement, ni un délai inventé", async () => {
  await recoit(["délai virement sepa", "un virement met combien de temps", "mon virement est pas encore arrivé", "virement ça arrive quand", "combien de jours pour un virement", "délai d'un virement entre deux banques", "virement instantané combien de temps", "quand arrive mon virement"], "delai-virement");
  assert.doesNotMatch(FAQ.find((f) => f.id === "delai-virement").r, /\d+ (?:jours?|heures?|h)\b/);
  await laisse(["j'ai fait un virement de 200 €", "quand arrive le virement de la caf", "vire 100 € sur mon livret", "c'est quoi un virement", "mon virement de salaire arrive quand"], "delai-virement");
});
test("prêt étudiant : la date est dans le contrat, elle le dit", async () => {
  await recoit(["prêt étudiant faut rembourser quand", "mon pret etudiant commence quand", "quand je dois rembourser mon crédit étudiant", "prêt étudiant remboursement à partir de quand", "c'est quoi le différé d'un prêt étudiant", "crédit étudiant remboursement quand", "quand commencer à rembourser un prêt étudiant", "pret etudiant rembourser apres combien de temps"], "pret-etudiant");
  for (const q of ["ajoute mon prêt étudiant 120 € par mois", "mon prêt étudiant 90 €"]) assert.deepEqual((await dire(q)).gestes, ["ligne-mettre"], q);
  await laisse(["combien il me reste à rembourser", "aides étudiant", "c'est quoi un prêt"], "pret-etudiant");
});

/* --- les livrets, dans le parcours épargne --- */
test("parcours épargne : les questions sur les livrets ont leur réponse, sans renvoi vers le parcours payant", async () => {
  const P = ["epargne", "patrimoine"];
  await recoit(["les intérets du livret A sont versés quand", "quand tombent les intérêts du livret A", "les intérêts tombent quand", "date des intérêts du ldds", "mes intérêts du livret arrivent quand", "a quelle date les interets du livret a sont verses", "quand est ce que je touche les intérêts de mon livret", "les interets du lep c versé quand"], "interets-verses-quand", P);
  await recoit(["j'ai deux livrets A c'est grave", "on a le droit à deux livrets A ?", "j'ai 2 livrets a c'est interdit", "on peut avoir plusieurs livrets A", "deux ldds c'est possible", "un livret A dans chaque banque c'est possible ?", "je peux avoir un deuxième livret A", "avoir 2 lep c'est légal"], /^Ce n’est pas permis : un seul Livret A/, P);
  await recoit(["je suis non résident je garde mon livret A ?", "je pars vivre au canada mon livret a", "expatrié je garde mon ldds ?", "livret A quand on habite à l'étranger", "non résident livret a", "je quitte la france et mon livret a", "je déménage en belgique mon livret A devient quoi", "mon livret a si je vis à l'étranger"], "partir-livret-a", P);
  for (const q of ["mon livret A rapporte combien", "combien rapporte mon livret", "combien rapporte le livret A", "quel est le plafond du livret A", "comment ouvrir un livret A", "je peux ouvrir un livret A à mon fils", "quand verser sur mon livret A", "je peux retirer mon livret A quand je veux", "livret A plein je fais quoi", "je mets mes 300 € sur quel livret"]) assert.doesNotMatch((await dire(q, "epargne")).texte, /Tout mon patrimoine|dans le parcours/, q);
  await laisse(["ajoute 50 € sur mon livret A", "j'ai mis 100 € sur mon livret", "si je retire de mon livret A je perds les intérêts ?", "ma femme et moi on a deux livrets A", "quand verser sur mon livret A"], /^Ce n’est pas permis/, P);
});
test("« livret A plein » : pas d'ordre conseillé", async () => { const r = await dire("livret A plein je fais quoi", "epargne"); assert.equal(r.id, "livret-a-plein"); assert.match(r.texte, /je ne te dirai pas où mettre la suite : ce choix est le tien/); assert.doesNotMatch(r.texte, /d’abord|puis le LDDS/); });

/* --- l'appli elle-même --- */
test("iPhone, ordinateur : une vraie réponse", async () => {
  await recoit(["y'a une version iphone ?", "sur ordinateur ça marche ?", "c'est dispo sur iphone", "je peux l'avoir sur mon pc", "ya une appli pour ipad", "elle marche sur tablette", "version web ?", "je peux utiliser mon cap sur ordi", "ça existe sur mac"], "quel-telephone");
  await laisse(["j'ai acheté un iphone 800 €", "abonnement iphone 12 €", "je change de telephone je perds tout ?", "mon ordi est en panne", "je veux acheter un ordinateur à 900 €"], "quel-telephone");
});
test("« tu fais des erreurs parfois ? » : oui, et elle le dit", async () => {
  await recoit(["tu fais des erreurs parfois ?", "tu peux te tromper ?", "ca t'arrive de te tromper", "t'es fiable ?", "tu te trompes souvent", "est ce que tu fais des fautes", "vous faites des erreurs des fois", "pepite se trompe parfois"], "pepite-se-trompe");
  assert.match((await dire("tu fais des erreurs parfois ?")).texte, /^Oui, je peux me tromper/);
  await laisse(["j'ai fait une erreur", "je me suis trompé de montant", "erreur sur mon avis d'impôt", "la caf a fait une erreur", "ma banque s'est trompée"], "pepite-se-trompe");
});
test("« je peux mettre mon mari aussi ? » : plusieurs personnes au foyer", async () => {
  const OUI = /^Oui, tu peux ajouter plusieurs personnes à ton foyer/;
  await recoit(["je peux mettre mon mari aussi ?", "on peut ajouter plusieurs personnes", "ma femme peut utiliser l'appli aussi ?", "je peux rajouter ma copine dessus", "comment ajouter mon conjoint", "possible de mettre mes enfants", "je peux inviter mon copain", "je peux mettre ma femme dans l'appli"], OUI);
  assert.deepEqual((await dire("ajoute mon mari")).gestes, ["personne-ajouter"]);
  await laisse(["mon mari gagne 2000 €", "je peux mettre 200 € de côté", "comment partager les dépenses à deux", "je peux mettre mon fils sur ma mutuelle", "mon mari a perdu son travail"], OUI);
});
test("supprimer un message de la communauté : où toucher", async () => {
  await recoit(["comment supprimer un message dans la communauté", "effacer mon message du forum", "supprimer mon post", "comment j'enlève mon commentaire", "je veux retirer un message dans le salon", "supprimer un sujet de la communauté", "virer mon message communauté", "comment effacer une publication"], "supprimer-message");
  await laisse(["efface la conversation", "supprime ma dernière dépense", "j'ai reçu un message bizarre de ma banque", "supprime netflix", "comment écrire dans la communauté"], "supprimer-message");
});
test("« où je vois mes objectifs » : le chemin, ou l'absence de page dite franchement", async () => {
  const L = ["où je vois mes objectifs", "mes objectifs", "où sont mes projets", "comment voir mes projets", "voir mes objectifs", "montre moi mes objectifs", "je retrouve où mes projets", "afficher mes projets"];
  for (const q of L) { const r = await dire(q); assert.match(r.texte, /^Il n’y a pas de page de projets dans l’appli\. Dans les simulateurs, « Atteindre un objectif »/, q); assert.deepEqual(r.reponse.action.slice(0, 2), ["aller", { v: "simuler", o: "objectif" }], q); assert.match((await dire(q, "budget")).texte, /^Il n’y a pas de page d’objectifs/, q); }
  await laisse(["comment atteindre mes objectifs", "crée un objectif vacances", "je veux 900 euros pour juin", "c'est quoi un objectif d'épargne", "mets un objectif de 900 euros pour juin"], /page d’objectifs|page des simulateurs/);
  assert.match((await dire("mets un objectif de 900 euros pour juin", "epargne")).texte, /900 € pour juin/, "l'exemple proposé marche");
});

/* --- les coups durs --- */
test("enceinte : la prime, le congé et les droits, pas un refus", async () => {
  const L = ["je suis enceinte j'ai droit à quoi", "jsuis enceinte jai droit a koi comme aide", "enceinte de 4 mois quelles aides", "j'attends un bébé je fais quoi", "on attend un enfant on touche quoi", "ma femme est enceinte on a droit à quoi", "grossesse aides caf", "future maman quelles demarches"];
  await recoit(L, /prime à la naissance[\s\S]*congé maternité/); const r = await dire(L[0], "budget"); assert.ok(r.reponse.suites.some((x) => x.id === "prime-naissance") && r.reponse.suites.some((x) => x.id === "conge-maternite"));
  await laisse(["congé maternité combien je touche", "je suis enceinte mon employeur peut me licencier", "prime de naissance c'est quoi", "j'ai reçu 1000 € de prime de naissance", "mutuelle grossesse rembourse quoi"], /^Deux choses surtout/);
});
test("une réparation et pas les sous : des pistes, aucune dépense notée", async () => {
  await recoit(["j'ai une voiture à réparer 800 € et j'ai pas les sous", "ma voiture est en panne et j'ai plus d'argent", "garage 1200 euros je peux pas payer", "la chaudiere a lâché et j'ai pas les moyens", "frigo hs pas les sous pour le changer", "comment je fais pour payer la reparation de ma caisse", "machine a laver en panne et je suis a découvert", "embrayage à changer 900 balles j'ai pas l'argent"], "reparer-sans-argent");
  await laisse(["j'ai payé 800 € de réparation voiture", "réparation voiture 300 €", "prévois 400 € de garage le mois prochain", "ma voiture coûte cher", "garage 90 €"], "reparer-sans-argent");
});
test("carte bloquée ou refusée ; la carte volée garde sa fiche", async () => {
  await recoit(["ma carte est bloquée", "ma carte est refusée", "ma cb marche plus", "carte bleue bloquée je fais quoi", "ma carte passe pas", "la banque a bloqué ma carte", "comment débloquer ma carte", "ma carte bancaire ne fonctionne plus"], "carte-bloquee");
  await recoit(["j'ai perdu ma carte", "on m'a volé ma carte"], "carte-volee"); await laisse(["ma carte sim est bloquée", "j'ai payé 20 € par carte", "carte vitale refusée"], "carte-bloquee");
});
test("découvert refusé : une réponse, et le solde ne bouge pas", async () => {
  await recoit(["découvert 200 € ma banque refuse", "ma banque refuse mon découvert", "la banque m'a refusé un découvert", "mon banquier veut pas me mettre de découvert", "découvert refusé", "refus de découvert pourquoi", "ma banque m'a dit non pour un découvert", "j'ai pas droit au découvert"], "decouvert-refuse");
  await laisse(["je suis à découvert de 200 €", "mon découvert autorisé est de 300 €", "frais de découvert", "c'est quoi un découvert", "je suis toujours à découvert"], "decouvert-refuse"); assert.deepEqual((await dire("je suis à découvert de 200 €", "budget")).gestes, ["solde"]);
});
test("un indu, un trop-perçu : ce n'est pas une rentrée d'argent", async () => {
  await recoit(["j'ai reçu un indu de la caf", "un indu caf c'est quoi", "la caf me demande de rembourser un trop perçu", "trop perçu caf 600 €", "la caf me réclame 400 euros", "france travail me réclame de l'argent", "je dois rembourser la caf", "trop percu pole emploi"], "trop-percu");
  assert.deepEqual((await dire("j'ai reçu 180 € de la caf", "budget")).gestes, ["ligne-mettre"]); await laisse(["la caf m'a versé 200 €", "la caf arrive quand", "impôts trop payés", "combien je touche de la caf"], "trop-percu");
});
test("« écris-moi un mail pour mon patron » : elle reste dans la conversation, et le support garde sa porte", async () => {
  await recoit(["écris moi un mail pour mon patron", "redige une lettre a ma banque", "fais moi un courrier pour mon proprio", "prepare un sms pour mon chef", "ecrit une lettre pour contester une amende", "fais une réclamation à edf", "écris un mail à mon employeur pour un acompte", "ecrit un email a la caf pour moi"], /^Je n’écris pas de courrier à ta place, et je n’envoie rien/);
  assert.match((await dire("écris moi un mail pour mon patron")).texte, /acompte sur mon salaire/);
  for (const q of ["je veux écrire au support", "je veux vous écrire un mail"]) assert.deepEqual((await dire(q)).gestes, ["aller"], q);
  await laisse(["j'ai reçu un mail de ma banque", "comment contacter l'équipe", "écrire dans la communauté"], /^Je n’écris pas de courrier/);
});

/* --- imaginer, un prix, prévoir, parler --- */
test("« imagine j'ai 100 000 € » : on imagine, rien à noter", async () => {
  await recoit(["imagine j'ai 100 000 €", "imaginons que j'ai 100 000 €", "admettons que je gagne 3000 euros", "supposons 50000 euros", "si j'avais 100 000 €", "mettons que j'ai 20000 €", "disons que j'ai 5000 €", "imagine que je gagne au loto 1 million"], /^D’accord, on imagine, et je ne note rien/);
  await laisse(["si je paye 300 € il me reste combien", "si je mets 200 € de côté par mois", "mets 50 € de courses", "si je place 1000 € à 3% pendant 10 ans", "j'ai 100 000 €"], /on imagine/);
});
test("« combien vaut 1 bitcoin » : le prix d'un, puis celui de la ligne", async () => {
  await recoit(["combien vaut 1 bitcoin", "prix d'un bitcoin", "le bitcoin est à combien", "1 btc ça vaut combien", "valeur d'un bitcoin", "cours du bitcoin", "prix du bitcoin", "combien coûte un bitcoin"], /^Au dernier prix noté, 1 Bitcoin vaut 60 000 €\. Ta ligne de 0,05 vaut 3 000 €[\s\S]*pas les cours en direct/, ["patrimoine"]);
  assert.match((await dire("combien coute une part d'etf monde")).texte, /une part de ETF Monde vaut 500 €\. Ta ligne de 10 vaut 5 000 €/);
  await laisse(["combien vaut mon bitcoin", "combien j'ai en bitcoin", "c'est quoi un bitcoin", "mon bitcoin a pris combien", "le bitcoin est passé à 70000 €"], /^Au dernier prix noté/, ["patrimoine"]);
});
test("« nvidia va s'effondrer ? » ne commence pas par « Non »", async () => {
  for (const q of ["nvidia va s'effondrer ?", "quelle crypto va exploser en 2027"]) assert.match((await dire(q)).texte, /^Je n’en sais rien, et personne ne le sait/, q);
  for (const q of ["la bourse va s'écrouler ?", "le bitcoin va remonter ?", "tesla va monter ?", "l'or va encore monter ?", "le marché va chuter", "nvidia va baisser"]) assert.doesNotMatch((await dire(q)).texte, /^(?:Non|Oui)\b/, q);
});
test("la dictée est dite simplement : elle écrit, on relit, et rien ne promet que Pépite parle", async () => {
  for (const q of ["tu peux me parler à voix haute ?", "je peux te dicter mes dépenses ?", "tu m'entends quand je parle ?", "je peux te parler au micro", "c'est quoi le bouton micro", "tu as mal écrit mon mot dans la dictée"]) for (const p of PARCOURS) assert.doesNotMatch((await dire(q, p)).texte, /je te réponds (?:aussi )?à voix haute|préfères parler|parle-moi/i, q);
  assert.match((await dire("je peux te dicter mes dépenses ?")).texte, /micro[^]*elle part toute seule/); for (const f of FAQ) assert.doesNotMatch(f.r, /elle te répond (?:par écrit et )?à voix haute|tu préfères parler/i, f.id);
});

/* --- les calculs --- */
test("un capital, un taux, une durée : le calcul, juste au centime", async () => {
  for (const [q, c, t, n] of [["1000 euros à 3% pendant 10 ans", 1000, 3, 10], ["1000 € à 3 % sur 10 ans ça fait combien", 1000, 3, 10], ["combien rapportent 5000 euros à 2 % pendant 5 ans", 5000, 2, 5], ["10000 a 4% sur 15 ans", 10000, 4, 15], ["500€ placés à 1,7 % pendant 1 an", 500, 1.7, 1], ["mille euros à 3 pour cent pendant dix ans", 1000, 3, 10], ["1000 balles a 3% sur dix ans", 1000, 3, 10], ["1,5k a 3% sur 2 ans", 1500, 3, 2]])
    for (const p of PARCOURS) { const r = await dire(q, p), f = c * (1 + t / 100) ** n; assert.deepEqual(r.gestes, [], q); assert.ok(r.texte.includes(`deviennent ${eur2(f)}`), `${q} → ${r.texte}`); assert.ok(r.texte.includes(`${eur2(f - c)} d’intérêts`), q); if (p === "budget") assert.doesNotMatch(r.texte, /[ée]pargn|placement|livret/i, q); }
});
test("une mensualité : le montant, ou le taux demandé", async () => {
  for (const [q, m, n, t] of [["mensualité pour 150000 à 3,5% sur 20 ans", 150000, 20, 3.5], ["combien par mois pour emprunter 200000 sur 25 ans à 3 %", 200000, 25, 3], ["mensualité 150k sur vingt cinq ans à 3%", 150000, 25, 3]])
    for (const p of PARCOURS) assert.ok((await dire(q, p)).texte.includes(`${eur2(credit({ montant: m, annees: n, taux: t }).mensualite)} par mois`), q);
  for (const q of ["mensualité pour 150000 sur 20 ans", "mensualité crédit 150000 euros 20 ans", "mensualités 10000 euros 5 ans", "credit de 150k sur 20 ans mensualité"]) { for (const p of ["budget", "epargne"]) { const r = await dire(q, p); assert.match(r.texte, /^Il me manque le taux/, q); assert.deepEqual(r.gestes, [], q); } const r = await dire(q); assert.deepEqual(r.gestes, ["simuler"], q); assert.match(r.question, /À quel taux/, q); }
});
test("« 2+2 » : l'opération nue ; une date, un numéro ou une dépense n'en sont pas", async () => {
  await recoit(["2+2", "2 + 2 =", "2 plus 2"], /^2 \+ 2 = 4\.$/); await recoit(["100-35"], /= 65\.$/); await recoit(["50/2"], /= 25\.$/); await recoit(["12*3"], /= 36\.$/);
  await laisse(["12/05", "10-12", "06 12 34 56 78", "2026-12", "2 paires de chaussures 80 €", "loyer +3 %"], /^\d[\d ]* [+−×÷] /);
  for (const [q, g] of [["crédit 850 € par mois", "ligne-mettre"], ["simule un crédit de 150000 sur 20 ans", "simuler"], ["si je place 1000 € à 3% pendant 10 ans", "simuler"]]) assert.deepEqual((await dire(q)).gestes, [g], q);
});
test("une mensualité connue et le prêt cherché : pas un prêt de 900 €, ni une division", async () => {
  for (const q of ["sur vingt cinq ans avec mille euros de mensualité je peux avoir quel prêt", "avec une mensualité de 900 € sur 20 ans je peux emprunter combien", "mensualité 800 € pendant 20 ans ça fait quel crédit"]) { const r = await dire(q); assert.equal(r.id, "combien-emprunter", q); assert.deepEqual(r.gestes, [], q); }
  for (const q of ["j'ai 900 € de mensualité sur 20 ans", "j'ai une mensualité de 900 € sur 20 ans"]) assert.match((await dire(q)).question, /900 €/, q);
});

/* --- les fiches voisines des nouvelles règles, relevées sur toutes les phrases apprises --- */
test("une règle nouvelle ne prend pas la question d'une fiche plus précise", async () => {
  for (const [id, L] of Object.entries({
    "garde-alternee-impots": ["g la garde 1 semaine sur 2 jai droit a la demi part ?", "combien de parts avec un enfant en garde alternée"], "credit-impot-garde": ["Nous employons une garde à domicile pour nos deux filles. Quelle part de la dépense récupère-t-on ?"],
    "conge-maternite": ["enceinte et en cdd depuis 4 mois j'ai droit aux indemnités"], "prime-naissance": ["Je suis enceinte de quatre mois. À quel moment la prime à la naissance est-elle versée ?"], "tout-effacer": ["Je donne ma tablette à ma nièce, comment vider l'appli de tout ce que j'y ai mis ?"],
    "retirer-du-livret": ["Combien de temps met le virement entre mon épargne et mon compte courant ?"], "contenu-abonnement": ["est ce que l'abonnement vaut son prix"], "ouvrir-livret": ["Je dois me déplacer au guichet pour avoir un livret, ou sur internet ça marche ?"],
    "conseil-ou-repartition": ["c'est légal que vous nous disiez où mettre notre argent ?", "cest un conseil ou pas la repartition"], "combien-pour-investir": ["quelle somme pour débuter en bourse"], "bourse-qui-baisse": ["mes actions sont en rouge depuis des mois je garde ou je sors"],
    "charges-locataire": ["je peux augmenter le loyer avec l'indice", "Combien puis-je augmenter le loyer de mon locataire cette année ?"], "reperer-arnaque": ["on me demande de virer mon épargne sur un compte à l'étranger pour un livret à sept pour cent"],
  })) for (const q of L) assert.equal((await dire(q)).id, id, q);
  for (const q of ["divorce combien ça coûte", "ma voiture est à la fourrière, combien ça coûte"]) assert.doesNotMatch((await dire(q)).texte, /2,99 €/, q);
});
test("« Mon budget » : une question de livret ne crée pas de ligne, et elle a sa réponse", async () => {
  for (const q of ["j'ai deux livrets A c'est grave", "les intérets du livret A sont versés quand", "je suis non résident je garde mon livret A ?"]) { const r = await dire(q, "budget"); assert.deepEqual(r.gestes, [], q); assert.doesNotMatch(r.texte, /ton matelas|tu peux mettre jusqu/i, q); }
  assert.equal((await dire("j'ai deux livrets A c'est grave", "budget")).id, "livret-a-pour-qui"); assert.equal((await dire("c'est quoi un ETF", "budget")).id, "cest-quoi-etf"); assert.match((await dire("dégèle mon épargne", "budget")).texte, /^Ton parcours s’occupe seulement du budget/);
});
