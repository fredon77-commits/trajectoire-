// La règle d'impôt de chaque enveloppe, dite simplement. Les clés sont les régimes de calculs/net.js.
// Ces explications sont les mêmes pour tout le monde : elles disent ce qui se passe, jamais de vendre, de garder ou d'attendre.
import { FISCAL } from "./taux.js";
import { IMMO, MEUBLES, SOURCES, RELU } from "./fiscalite.js";

const p = (x) => `${String(x).replace(".", ",")}\u00a0%`, e = (x) => `${x.toLocaleString("fr-FR").replace(/\s/g, "\u202f")}\u00a0€`, T = (k) => p(FISCAL[k].valeur), somme = (a, b) => Math.round((a + b) * 10) / 10;
const A = FISCAL.assuranceVieAbattement.valeur, A8 = FISCAL.assuranceVieApres8Ans.valeur, ANS = FISCAL.reportMoinsValues.valeur, SEUIL = e(FISCAL.cryptoSeuil.valeur), PETIT = e(FISCAL.objetsSeuil.valeur);
export const JOUR = new Date(`${RELU}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

/** À écrire en haut de chaque page qui donne un net. */
export const PRUDENCE = `C’est une estimation, faite avec ce que tu as noté et les règles connues le ${JOUR}. Ce n’est ni ta déclaration, ni un conseil fiscal ou en placement. Le montant officiel est sur ton avis d’impôt.`;
export const PRUDENCE_COURTE = "Estimation, avec ce que tu as noté. Ni une déclaration, ni un conseil.";
export const POUR_TOUS = "Cette explication est la même pour tout le monde. Elle ne te dit pas de vendre, ni de garder.";
export const DEUX_DATES = "Même contrat, même valeur, deux dates. Ce calcul ne regarde que l’impôt. Il ne dit pas s’il faut attendre : d’ici là, la valeur et les règles peuvent changer.";

// nom : le titre. etiquette : la règle en deux ou trois mots, à côté d'un montant. gestes : ce qu'on peut faire, et ce que ça change. zero : le geste ne coûte aucun impôt. calcul : le simulateur chiffre ce geste.
const vendre = (dit) => ({ id: "vendre", nom: "Vendre", icone: "hand-coins", calcul: true, dit }), rien = (id, nom, icone, dit) => ({ id, nom, icone, zero: true, dit });
export const FICHES = {
  pea: {
    nom: "Le PEA", etiquette: "règle du PEA", icone: "trending-up", source: SOURCES.pea, chez: "service-public.gouv.fr",
    gestes: [rien("arbitrer", "Vendre dedans", "repeat", "Tu vends une ligne et l’argent reste dans le PEA. Tu peux acheter autre chose avec."), { id: "vendre", nom: "Retirer", icone: "hand-coins", calcul: true, dit: `L’argent part sur ton compte. Avant ${FISCAL.peaDuree.valeur} ans, un retrait ferme le plan, sauf dans quelques cas prévus par la loi.` }],
    passe: "Tant que l’argent reste dans le plan, rien n’est taxé : ni tes ventes, ni tes dividendes.", taxe: "La part de gain comprise dans ton retrait. Ce que tu as versé ressort sans impôt.",
    temps: `Avant ${FISCAL.peaDuree.valeur} ans : ${T("pfu")} du gain. Après : ${T("prelevementsSociaux")} de prélèvements sociaux, et plus d’impôt sur le revenu.`,
    limite: "Sur un PEA ouvert avant 2018, les gains les plus anciens peuvent garder un taux plus bas : ce que je calcule est alors un maximum.",
    quiz: ["Vendre une action dans un PEA déclenche un impôt.", false, "Tant que l’argent reste dans le PEA, rien n’est taxé."],
  },
  assurance: {
    nom: "L’assurance vie", etiquette: "assurance vie", icone: "shield-check", source: SOURCES.av, chez: "economie.gouv.fr",
    gestes: [rien("arbitrer", "Arbitrer", "repeat", "Un arbitrage déplace l’argent d’un support à l’autre, dans le contrat. Ton contrat peut prendre des frais pour ça."), { id: "vendre", nom: "Racheter", icone: "hand-coins", calcul: true, dit: "Un rachat sort l’argent du contrat. S’il est partiel, le contrat continue et garde sa date d’ouverture. S’il est total, le contrat se ferme." }],
    passe: "Tant que l’argent reste dans le contrat, tes supports ne sont pas taxés quand ils montent. Sur un fonds euros, les prélèvements sociaux sont déjà pris chaque année.", taxe: "La part de gain comprise dans ton rachat. Ce que tu as versé ressort sans impôt.",
    temps: `Avant 8 ans : ${T("assuranceVieAvant8Ans")} du gain. Après 8 ans, il existe un abattement par an : ${e(A.seul)} de gains, ou ${e(A.couple)} pour un couple qui déclare ensemble. Le reste est taxé à ${p(A8.taux)}, et à ${p(A8.audela)} pour la part au-dessus de ${e(A8.jusqua)} de versements. S’y ajoutent ${T("prelevementsSociauxReduits")} de prélèvements sociaux.`,
    limite: "Ces règles valent pour les versements faits depuis le 27 septembre 2017. Avant, d’autres taux existent.",
    quiz: ["Passer d’un fonds à l’autre dans une assurance vie déclenche un impôt.", false, "C’est un arbitrage : l’argent ne sort pas du contrat, donc rien n’est taxé."],
  },
  per: {
    nom: "Le PER", etiquette: "règle du PER", icone: "hourglass", source: SOURCES.per, chez: "service-public.gouv.fr",
    gestes: [rien("arbitrer", "Arbitrer", "repeat", "Tu changes de support sans sortir l’argent du plan. Ton plan peut prendre des frais pour ça."), { id: "vendre", nom: "Débloquer", icone: "hand-coins", calcul: true, dit: "À la retraite, ou avant pour acheter ta résidence principale ou après un accident de la vie. Ici, je calcule une sortie en une fois, à la retraite." }],
    passe: "L’argent est bloqué jusqu’à la retraite, sauf dans les cas prévus par la loi.", taxe: `Si tu as déduit tes versements de tes impôts, ils sont taxés à la sortie, selon ta tranche. Les gains sont taxés à part, à ${T("pfu")}.`,
    temps: "La durée ne change pas la règle. Ce qui compte, c’est ta tranche l’année où tu sors l’argent.", limite: "L’impôt sur tes versements tombe l’année suivante : tu reçois d’abord un peu plus que le net écrit ici.",
    quiz: ["À la sortie d’un PER, seuls les gains sont taxés.", false, "Si tu as déduit tes versements, ils sont taxés aussi, selon ta tranche."],
  },
  salariale: {
    nom: "L’épargne salariale", etiquette: "épargne salariale", icone: "users", source: SOURCES.salariale, chez: "economie.gouv.fr",
    gestes: [rien("arbitrer", "Changer de fonds", "repeat", "Tu passes d’un fonds à l’autre sans sortir l’argent du plan."), { id: "vendre", nom: "Débloquer", icone: "hand-coins", calcul: true, dit: "Un PEE se débloque au bout de 5 ans, un PERCO à la retraite, ou avant dans les cas prévus : mariage, naissance d’un troisième enfant, achat de ta résidence principale…" }],
    passe: "L’argent est bloqué un temps, puis tu le retires quand tu veux.", taxe: `Le gain seulement, avec ${T("prelevementsSociaux")} de prélèvements sociaux. Pas d’impôt sur le revenu.`, temps: "Une fois débloqué, la durée ne change plus rien.",
    quiz: ["L’argent retiré d’un PEE est soumis à l’impôt sur le revenu.", false, "Seul le gain paie des prélèvements sociaux."],
  },
  titres: {
    nom: "Les titres hors PEA", etiquette: "titres, taux unique", icone: "chart-line", source: SOURCES.cto, chez: "impots.gouv.fr",
    gestes: [vendre("Le gain, c’est ton prix de vente moins ton prix d’achat, frais compris."), { id: "arbitrer", nom: "Remplacer une ligne", icone: "repeat", calcul: true, dit: "Vendre une ligne pour en acheter une autre, c’est une vente. Son gain compte, même si l’argent reste chez ton courtier." }],
    passe: "Tant que tu ne vends pas, la hausse n’est pas taxée. Les dividendes, eux, sont taxés quand tu les reçois.", taxe: `Le gain, à ${T("pfu")}. Une perte se retire des gains de la même année, puis des ${ANS} années suivantes.`, temps: "La durée ne change pas le taux.",
    limite: "Sur ta déclaration, tu peux choisir le barème à la place du taux unique. Ce choix vaut pour tous tes placements de l’année.",
    quiz: ["Une perte sur une action peut réduire l’impôt sur le gain d’une autre.", true, `Elle se retire des gains de l’année, puis des ${ANS} années suivantes.`],
  },
  crypto: {
    nom: "Les cryptos", etiquette: "règle des cryptos", icone: "bitcoin", source: SOURCES.crypto, chez: "impots.gouv.fr",
    gestes: [vendre(`Vendre contre des euros, ou payer un achat en crypto. Si toutes tes ventes de l’année ne dépassent pas ${SEUIL}, il n’y a rien à payer.`), rien("arbitrer", "Échanger", "repeat", "Une crypto contre une autre, même une crypto stable : pas d’impôt ce jour-là.")],
    passe: "Le gain se calcule sur toutes tes cryptos réunies, pas seulement sur celle que tu vends.", taxe: `Le gain, à ${T("pfu")}, dès que tes ventes de l’année dépassent ${SEUIL}.`, temps: "La durée ne change rien. Une perte ne se garde pas pour l’année suivante.",
    quiz: ["Échanger du bitcoin contre une crypto stable déclenche un impôt.", false, "Un échange entre cryptos n’est pas taxé ce jour-là."],
  },
  metaux: {
    nom: "L’or et l’argent", etiquette: "taxe sur le prix", icone: "gem", source: SOURCES.metaux, chez: "economie.gouv.fr",
    gestes: [vendre("La taxe porte sur tout le prix de vente, même si tu vends à perte.")],
    passe: "Rien n’est taxé tant que tu gardes tes pièces ou tes lingots.", taxe: `${T("metauxTaxe")} du prix de vente. Avec une facture et une date d’achat, tu peux choisir l’impôt sur le gain à la place : ${p(somme(MEUBLES.impot, MEUBLES.sociaux))} du gain.`,
    temps: `Avec l’impôt sur le gain, ${MEUBLES.parAn}\u00a0% s’enlèvent par année au-delà de la deuxième. Après ${MEUBLES.exonere} ans, il n’y a plus rien à payer.`,
    quiz: ["Vendre une pièce d’or à perte peut quand même être taxé.", true, "La taxe porte sur le prix de vente, pas sur le gain."],
  },
  immobilier: {
    nom: "Un logement ou un terrain", etiquette: "plus-value immobilière", icone: "house", source: SOURCES.immo, chez: "service-public.gouv.fr",
    gestes: [vendre("Ton notaire calcule l’impôt et le paie pour toi, sur le prix de vente.")],
    passe: "Le gain, c’est le prix de vente moins le prix d’achat, avec les frais et les travaux en plus dans le prix d’achat.", taxe: `Le gain : ${p(IMMO.impot)} d’impôt et ${p(IMMO.sociaux)} de prélèvements sociaux. Une surtaxe s’ajoute quand il reste plus de ${e(50000)} de gain, une fois l’abattement pour la durée retiré.`,
    temps: "Un abattement grandit chaque année après 5 ans. Plus d’impôt sur le revenu après 22 ans, plus de prélèvements sociaux après 30 ans.", limite: `Je prends les forfaits : ${p(IMMO.fraisForfait)} du prix d’achat pour les frais, et ${p(IMMO.travauxForfait)} pour les travaux après ${IMMO.travauxApres} ans sur un bien bâti.`,
    quiz: ["Après 30 ans, le gain sur la vente d’un logement n’est plus taxé.", true, "L’abattement atteint 100 % : 22 ans pour l’impôt, 30 ans pour les prélèvements sociaux."],
  },
  parts: {
    nom: "Les parts de SCPI ou de SCI", etiquette: "plus-value immobilière", icone: "building-2", source: SOURCES.immo, chez: "service-public.gouv.fr",
    gestes: [vendre("La règle est celle des logements, sans les forfaits de frais et de travaux.")],
    passe: "Les loyers versés sont taxés chaque année. Vendre tes parts, c’est autre chose : seul le gain compte.", taxe: `Le gain : ${p(IMMO.impot)} d’impôt et ${p(IMMO.sociaux)} de prélèvements sociaux.`, temps: "Un abattement grandit chaque année après 5 ans. Plus d’impôt sur le revenu après 22 ans, plus de prélèvements sociaux après 30 ans.",
    limite: "Des parts dans une assurance vie suivent la règle de l’assurance vie.", quiz: ["Des parts de SCPI dans une assurance vie suivent la règle des logements.", false, "Elles suivent la règle de l’assurance vie."],
  },
  residence: {
    nom: "La résidence principale", etiquette: "pas d’impôt sur le gain", icone: "house", source: SOURCES.immo, chez: "service-public.gouv.fr", gestes: [rien("vendre", "Vendre", "hand-coins", "Le gain sur le logement où tu habites n’est pas taxé.")],
    passe: "La loi met la résidence principale à part.", taxe: "Rien, si tu y habites jusqu’à la vente.", temps: "La durée ne change rien. Si tu as déménagé, le bien doit se vendre dans un délai normal, environ un an.", quiz: ["Le gain sur la vente de ta résidence principale est taxé.", false, "Le logement où tu habites est exonéré."],
  },
  libre: {
    nom: "Les livrets sans impôt", etiquette: "pas d’impôt", icone: "piggy-bank", source: SOURCES.livrets, chez: "economie.gouv.fr", gestes: [rien("vendre", "Retirer", "hand-coins", "Tu retires quand tu veux, et tu gardes tout.")],
    passe: "Livret A, LDDS, LEP, Livret jeune : les intérêts arrivent une fois par an.", taxe: "Rien : ni les intérêts, ni les retraits.", temps: "La durée ne change rien.", quiz: ["Les intérêts d’un Livret A sont à payer aux impôts.", false, "Aucun impôt et aucun prélèvement social."],
  },
  compte: { nom: "Un compte ou des espèces", etiquette: "pas d’impôt", icone: "wallet", source: SOURCES.livrets, chez: "economie.gouv.fr", gestes: [rien("vendre", "Retirer", "hand-coins", "C’est déjà ton argent.")], passe: "Rien à vendre ici.", taxe: "Rien.", temps: "La durée ne change rien." },
  interets: {
    nom: "Livret bancaire et compte à terme", etiquette: "intérêts déjà taxés", icone: "piggy-bank", source: SOURCES.interets, chez: "economie.gouv.fr", gestes: [rien("vendre", "Retirer", "hand-coins", "Retirer n’ajoute aucun impôt.")],
    passe: "Les intérêts sont taxés quand la banque te les verse.", taxe: `Les intérêts, à ${T("pfu")}. La banque en prend déjà l’essentiel.`, temps: "La durée ne change rien.", quiz: ["Retirer de l’argent d’un livret bancaire est taxé.", false, "Seuls les intérêts le sont, quand ils tombent."],
  },
  logement: {
    nom: "PEL et CEL", etiquette: "intérêts taxés à part", icone: "house", source: SOURCES.livrets, chez: "economie.gouv.fr", gestes: [rien("vendre", "Fermer", "hand-coins", "Récupérer ton argent n’ajoute pas d’impôt sur ce que tu as versé.")],
    passe: "Ce sont les intérêts qui sont taxés, pas l’argent que tu récupères.", taxe: `Ouvert depuis 2018 : ${T("assuranceVieAvant8Ans")} des intérêts. Avant, la règle dépend de la date d’ouverture.`, temps: "Un retrait ferme le PEL. Avant 4 ans, le taux d’intérêt peut baisser.", quiz: ["Un PEL ouvert depuis 2018 a des intérêts sans impôt.", false, "Ils sont taxés, comme ceux d’un CEL ouvert depuis 2018."],
  },
  pret: {
    nom: "Les prêts et le crowdfunding", etiquette: "intérêts déjà taxés", icone: "handshake", source: SOURCES.interets, chez: "economie.gouv.fr", gestes: [rien("vendre", "Être remboursé", "hand-coins", "Quand on te rend ton argent, ce n’est pas un gain : rien n’est taxé.")],
    passe: "Tu prêtes, on te verse des intérêts, puis on te rend ton argent.", taxe: `Les intérêts, à ${T("pfu")}, l’année où tu les reçois.`, temps: "La durée ne change rien. Un projet peut rembourser en retard, ou pas du tout.", quiz: ["Le capital rendu par un projet de crowdfunding est taxé.", false, "Seuls les intérêts le sont."],
  },
  objet: {
    nom: "Les objets de valeur", etiquette: "règle des objets", icone: "watch", source: SOURCES.objets, chez: "bofip.impots.gouv.fr", gestes: [vendre(`Jusqu’à ${PETIT} par vente, il n’y a rien à payer.`)],
    passe: "Chaque vente se regarde à part.", taxe: `Au-dessus de ${PETIT} : bijoux, art et collections paient ${p(MEUBLES.precieux)} du prix. Les autres objets, ${p(somme(MEUBLES.impot, MEUBLES.sociaux))} du gain.`, temps: `Pour l’impôt sur le gain, ${MEUBLES.parAn}\u00a0% s’enlèvent par année au-delà de la deuxième. Plus rien après ${MEUBLES.exonere} ans.`,
    quiz: [`Vendre un bijou ${e(3000)} est taxé.`, false, `Jusqu’à ${PETIT} par vente, il n’y a rien à payer.`],
  },
  usage: { nom: "Voiture, meubles, matériel", etiquette: "pas d’impôt", icone: "car", source: SOURCES.objets, chez: "bofip.impots.gouv.fr", gestes: [rien("vendre", "Vendre", "hand-coins", "Revendre ta voiture ou tes meubles n’est pas taxé.")], passe: "Ce sont des biens de tous les jours.", taxe: "Rien.", temps: "La durée ne change rien." },
  "sans-contrat": { nom: "Un support sans contrat", etiquette: "à ranger", icone: "circle-question-mark", source: SOURCES.av, chez: "economie.gouv.fr", gestes: [], passe: "Ce support est dans une assurance vie ou un PER, mais je ne sais pas lequel.", taxe: "La règle est celle du contrat où il se trouve.", temps: "Range-le dans son contrat, et son impôt s’affiche." },
  inconnu: { nom: "Un cas à part", etiquette: "pas calculé", icone: "circle-question-mark", source: "https://www.impots.gouv.fr/", chez: "impots.gouv.fr", gestes: [], passe: "La règle dépend de ton dossier, ou je ne la connais pas assez bien.", taxe: "Je préfère ne pas donner de chiffre.", temps: "Les impôts répondent gratuitement à ta question." },
};
export const ficheDe = (r) => FICHES[r] || FICHES.inconnu;

/** Ce que le calcul a supposé, faute de mieux. Dit en clair sous le chiffre. */
export const SUPPOSE = {
  verse: "J’ai pris tes prix d’achat comme total versé.", foyer: "J’ai compté l’abattement d’une personne seule.", euros: "Sur ton fonds euros, les prélèvements sociaux sont déjà pris chaque année. Il me manque son prix d’achat pour savoir combien : je compte au plus haut. Note ce que tu as versé dessus, et l’estimation sera plus juste.", deduit: "Je suppose que tu as déduit tes versements de tes impôts.",
  titres: "Je prends la règle des titres hors PEA.", fractionne: "Un bien fractionné suit la règle des titres, sauf contrat particulier.", fonds: "Certains fonds non cotés ont une règle plus douce, sous conditions.", crypto: "Il me manque un prix pour tes ventes d’avant : je pars du prix d’achat de ce qu’il te reste.", travaux: "Je prends les forfaits de frais et de travaux, pas tes factures.", sci: "Je suppose une SCI à l’impôt sur le revenu.",
};
