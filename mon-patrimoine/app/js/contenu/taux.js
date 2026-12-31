// Taux, plafonds et règles fiscales en vigueur au 23 décembre 2026.
// Chaque valeur a sa source et sa date. Ce qui n'est pas confirmé vaut null et figure dans play-store/SOURCES.md.
//   taux       % par an, net de frais, avant impôt. null si le rendement n'est pas garanti ou pas connu.
//   estime     true = la fourchette est une hypothèse de travail, jamais une promesse.
//   fourchette [bas, haut] en % par an, seulement si estime vaut true.
export const VERIFIE = "2026-12-23";

const V = VERIFIE;
const ECO = "https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/";
const SP = "https://www.service-public.gouv.fr/particuliers/";
const IMPOTS = "https://www.impots.gouv.fr/particulier/";

export const PLACEMENTS = [
  { id: "livret-a", nom: "Livret A", phrase: "Le livret de base : ton argent est garanti et tu le reprends quand tu veux.",
    taux: 1.7, estime: false, fourchette: null, plafond: 22950, dispo: "immediate", risque: 1,
    impot: "Aucun impôt, aucun prélèvement social.", conditions: "Un seul par personne, enfants compris.", ou: "Dans presque toutes les banques, sans frais.",
    source: SP + "actualites/A18000", verifie: V },
  { id: "ldds", nom: "LDDS", phrase: "Le jumeau du Livret A, pour continuer quand le premier est plein.",
    taux: 1.7, estime: false, fourchette: null, plafond: 12000, dispo: "immediate", risque: 1,
    impot: "Aucun impôt, aucun prélèvement social.", conditions: "Avoir son domicile fiscal en France. Un seul par personne.", ou: "Dans la plupart des banques, sans frais.",
    source: ECO + "livret-de-developpement-durable-et-solidaire-ldds-comment-ca-marche", verifie: V },
  { id: "lep", nom: "LEP", phrase: "Un livret garanti, mieux payé que le Livret A, réservé aux revenus modestes.",
    taux: 2.5, estime: false, fourchette: null, plafond: 10000, limite: { annee: 2026, seul: 23028, deux: 35326, parent: 41475 }, dispo: "immediate", risque: 1,
    impot: "Aucun impôt, aucun prélèvement social.", conditions: "En 2026, en métropole : revenu fiscal de référence de 23 028 € au plus pour une part, 35 326 € pour deux parts, 41 475 € pour un parent seul avec deux enfants.", ou: "Dans la plupart des banques. La tienne vérifie si tu y as droit.",
    source: SP + "actualites/A18261", verifie: V },
  { id: "livret-jeune", nom: "Livret Jeune", phrase: "Un petit livret garanti pour les 12 à 25 ans, au moins aussi bien payé que le Livret A.",
    taux: 1.7, estime: false, fourchette: null, plafond: 1600, dispo: "immediate", risque: 1,
    impot: "Aucun impôt, aucun prélèvement social.", conditions: "Avoir entre 12 et 25 ans et habiter en France. Chaque banque fixe son taux : 1,7 % est le minimum.", ou: "En banque, en comparant les taux : ils changent d’une banque à l’autre.",
    source: SP + "vosdroits/F2904", verifie: V },
  { id: "cel", nom: "CEL", phrase: "Un livret garanti qui donne droit à un petit prêt immobilier, mais qui rapporte peu.",
    taux: 1.25, estime: false, fourchette: null, plafond: 15300, dispo: "immediate", risque: 1,
    impot: "30 % sur les intérêts, il reste environ 0,88 %.", conditions: "Un seul par personne, dans la même banque que le PEL si tu as les deux. Ouvert avant 2018, ses intérêts ne paient que 17,2 %.", ou: "Dans la plupart des banques.",
    source: ECO + "compte-epargne-logement-cel-comment-ca-fonctionne", verifie: V },
  { id: "pel", nom: "PEL ouvert en 2026", phrase: "Un taux connu d’avance et un droit à prêt, contre des versements réguliers et un argent bloqué.",
    taux: 2, estime: false, fourchette: null, plafond: 61200, dispo: "annees", risque: 1,
    impot: "30 % sur les intérêts, il reste 1,4 %.", conditions: "Un seul par personne. Un retrait ferme le plan. Chaque PEL garde le taux de son année : 2,5 % s’il est ouvert à partir du 1er janvier 2027.", ou: "Dans la plupart des banques.",
    source: ECO + "plan-epargne-logement-pel-comment-ca-marche", verifie: V },
  { id: "fonds-euros", nom: "Fonds euros", phrase: "La partie calme de l’assurance vie. En moyenne 2,63 % en 2025, mais le taux change chaque année.",
    taux: null, estime: true, fourchette: [2.1, 3.1], plafond: null, dispo: "jours", risque: 1,
    impot: "Dans une assurance vie : 17,2 % de prélèvements sociaux chaque année, puis un impôt au retrait, plus bas après 8 ans. Dans un PER, tout se paie à la sortie.", conditions: "Capital garanti par l’assureur, le plus souvent hors frais de gestion. Certains contrats imposent une part de placements risqués.", ou: "Dans un contrat d’assurance vie ou un PER. Regarde les frais sur versement et le taux des dernières années.",
    source: "https://acpr.banque-france.fr/system/files/2026-06/20260630_AS180_revalorisation_2025.pdf", verifie: V },
  { id: "pea-monde", nom: "Actions du monde dans un PEA", phrase: "Des centaines d’entreprises en une seule ligne. Ça secoue, donc c’est pour 8 ans ou plus.",
    taux: null, estime: true, fourchette: [4, 7], plafond: 150000, dispo: "jours", risque: 4,
    impot: "Rien tant que l’argent reste dans le PEA. Après 5 ans, 18,6 % de prélèvements sociaux sur les gains retirés.", conditions: "Être majeur et résident fiscal en France, un seul PEA par personne. Un retrait avant 5 ans ferme le plan. Capital non garanti.", ou: "Chez un courtier ou une banque. Compare les frais d’ordre et les droits de garde.",
    source: "https://www.msci.com/documents/10199/255599/msci-world-high-dividend-yield-index-eur-net.pdf", verifie: V },
  { id: "cto-monde", nom: "Actions du monde dans un compte-titres", phrase: "Le même moteur que le PEA, sans plafond, mais avec plus d’impôt.",
    taux: null, estime: true, fourchette: [4, 7], plafond: null, dispo: "jours", risque: 4,
    impot: "31,4 % sur les gains à la vente et sur les dividendes.", conditions: "Aucun plafond et aucune durée. Capital non garanti.", ou: "Chez un courtier ou une banque.",
    source: "https://www.msci.com/documents/10199/255599/msci-world-high-dividend-yield-index-eur-net.pdf", verifie: V },
  { id: "per", nom: "PER", phrase: "Une épargne retraite : tu baisses ton impôt aujourd’hui, tu en paies à la sortie.",
    taux: null, estime: false, fourchette: null, plafond: null, dispo: "annees", risque: 3,
    impot: "À la sortie en capital, les versements déduits passent au barème de l’impôt et les gains sont taxés à 31,4 %.", conditions: "Bloqué jusqu’à la retraite, sauf achat de la résidence principale, accidents de la vie ou enfant à charge gravement malade. Le rendement dépend de ce que tu mets dedans.", ou: "Chez un assureur, une banque ou un courtier. Les frais de gestion font la différence sur 20 ans.",
    source: ECO + "comment-fonctionne-le-plan-depargne-retraite-individuel", verifie: V },
  { id: "scpi", nom: "SCPI", phrase: "Tu achètes des parts d’immeubles et tu reçois des loyers. Le prix des parts peut baisser.",
    taux: null, estime: true, fourchette: [0, 5], plafond: null, dispo: "annees", risque: 3,
    impot: "Loyers taxés comme des revenus fonciers : ta tranche d’impôt plus 17,2 %. La part venue de l’étranger suit d’autres règles.", conditions: "Capital non garanti, revente parfois longue. Frais d’entrée souvent de 5 à 12 %. À prévoir pour dix ans au moins.", ou: "Auprès de la société de gestion, ou dans une assurance vie.",
    source: "https://www.aspim.fr/content/uploads/2026/02/ASPIM_CP-4T-2025_V4.pdf", verifie: V },
  { id: "or", nom: "Or", phrase: "Il ne verse aucun revenu : tu gagnes seulement si le prix monte.",
    taux: null, estime: false, fourchette: null, plafond: null, dispo: "jours", risque: 3,
    impot: "À la vente, 11,5 % du prix total, ou l’impôt sur la plus-value si tu as gardé la facture.", conditions: "Garde la facture : sans elle, il faut prouver plus de 22 ans de détention pour éviter la taxe de 11,5 %.", ou: "Chez un professionnel du métal précieux qui affiche ses prix d’achat et de rachat.",
    source: "https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/vente-dobjets-precieux-quelle", verifie: V },
  { id: "crowdfunding", nom: "Crowdfunding immobilier", phrase: "Tu prêtes à un promoteur. Le taux promis est élevé parce que le risque l’est aussi.",
    taux: null, estime: false, fourchette: null, plafond: null, dispo: "annees", risque: 5,
    impot: "31,4 % sur les intérêts.", conditions: "Environ 11 % promis en moyenne en 2025, avant retards et pertes : beaucoup de projets remboursent en retard, certains jamais.", ou: "Sur une plateforme agréée comme prestataire de financement participatif (liste blanche de l’AMF).",
    source: "https://www.forvismazars.com/fr/fr/a-propos/communiques-de-presse/communiques-de-presse-2026/cp-mars-2026-barometre-du-crowdfunding-2025", verifie: V },
  { id: "crypto", nom: "Crypto", phrase: "Le plus imprévisible : seulement une somme que tu peux perdre en entier.",
    taux: null, estime: false, fourchette: null, plafond: null, dispo: "immediate", risque: 5,
    impot: "Rien si tes ventes de l’année ne dépassent pas 305 €. Au-delà, 31,4 % sur les gains.", conditions: "Aucune garantie. Les comptes ouverts à l’étranger se déclarent chaque année.", ou: "Uniquement chez un prestataire agréé, à vérifier sur la liste blanche de l’AMF.",
    source: IMPOTS + "questions/comment-declarer-les-plus-ou-moins-values-sur-cessions-dactifs-numeriques", verifie: V },
];

// Changements annoncés mais pas encore officiels. À afficher comme tels, jamais comme une valeur en vigueur.
export const ANNONCES = [
  { id: "plafond-livret-a-2027", placement: "livret-a", date: "2027-02",
    texte: "Le Premier ministre a annoncé un plafond du Livret A relevé entre 25 000 et 30 000 € en février 2027. Le montant exact et le décret ne sont pas encore connus.",
    source: "https://lcp.fr/actualites/livret-a-lecornu-annonce-un-plafond-entre-25000-et-30000-euros-des-fevrier-2027-444677", verifie: V },
];

const PFU = "https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement-forfaitaire-unique-pfu";
const AV = ECO + "quelle-est-la-fiscalite-de-lassurance-vie";
const r = (valeur, unite, note, source) => ({ valeur, unite, note, source, verifie: V });

// valeur : un nombre, ou un petit objet quand la règle en a plusieurs. unite : "%", "€", "€/an", "ans"…
export const FISCAL = {
  pfu: r(31.4, "%", "Prélèvement forfaitaire unique : 12,8 % d’impôt et 18,6 % de prélèvements sociaux. Les intérêts et dividendes touchés en 2025 restent à 30 %.", PFU),
  impotForfaitaire: r(12.8, "%", "Part impôt du prélèvement forfaitaire unique.", PFU),
  prelevementsSociaux: r(18.6, "%", "Compte-titres, dividendes, intérêts, PEA, épargne salariale, gains du PER, crypto, location meublée.", "https://entreprendre.service-public.gouv.fr/actualites/A18796"),
  prelevementsSociauxReduits: r(17.2, "%", "Restent à l’ancien taux : assurance vie, contrat de capitalisation, PEL, CEL, loyers fonciers et plus-values immobilières.", "https://www.legifrance.gouv.fr/jorf/article_jo/JORFARTI000053226452"),
  exoneres: r(["livret-a", "ldds", "lep", "livret-jeune"], "liste", "Aucun impôt et aucun prélèvement social sur les intérêts.", ECO + "tout-savoir-sur-les-produits-depargne"),
  baremeRevenus2025: r([{ jusqua: 11600, taux: 0 }, { jusqua: 29579, taux: 11 }, { jusqua: 84577, taux: 30 }, { jusqua: 181917, taux: 41 }, { jusqua: null, taux: 45 }], "€ par part", "Barème de l’impôt payé en 2026 sur les revenus de 2025.", SP + "vosdroits/F1419"),
  abattementDividendes: r(40, "%", "Seulement si tu choisis le barème progressif.", PFU),
  reportMoinsValues: r(10, "ans", "Une perte sur titres réduit d’abord les gains de l’année, puis ceux des 10 années suivantes. Jamais les dividendes ni les cryptos.", IMPOTS + "questions/j-ai-realise-une-moins-value-mobiliere-comment-est-elle-prise-en-compte"),
  peaPlafond: r(150000, "€", "Plafond des versements, les gains peuvent le dépasser.", "https://www.banque-france.fr/system/files/2026-11/OPEF2026.pdf"),
  peaPmePlafondTotal: r(225000, "€", "PEA et PEA-PME réunis.", "https://www.banque-france.fr/system/files/2026-11/OPEF2026.pdf"),
  peaDuree: r(5, "ans", "Avant 5 ans, un retrait ferme le plan et les gains sont taxés à 31,4 %, sauf quelques cas prévus par la loi. Après, 18,6 % seulement.", IMPOTS + "questions/jai-un-plan-depargne-en-actions-pea-les-retraits-sont-ils-imposables"),
  assuranceVieAbattement: r({ seul: 4600, couple: 9200 }, "€/an", "Gains retirés sans impôt après 8 ans, hors prélèvements sociaux. Une fois par an, tous contrats réunis.", AV),
  assuranceVieApres8Ans: r({ taux: 7.5, jusqua: 150000, audela: 12.8 }, "%", "Impôt sur les gains après abattement. Le taux haut ne touche que la part des versements au-dessus de 150 000 €, tous contrats réunis. Ajouter 17,2 % de prélèvements sociaux.", AV),
  assuranceVieAvant8Ans: r(30, "%", "12,8 % d’impôt et 17,2 % de prélèvements sociaux sur les gains.", AV),
  assuranceVieDeces: r({ avant70: 152500, apres70: 30500 }, "€", "Avant 70 ans : par bénéficiaire. Après 70 ans : pour l’ensemble des bénéficiaires, sur les versements.", IMPOTS + "questions/je-suis-beneficiaire-dune-assurance-vie-comment-la-declarer"),
  perDeduction: r({ part: 10, maximum: 37680, minimum: 4710 }, "% et €/an", "Versements de 2026 : 10 % des revenus professionnels de 2025, dans ces bornes. En 2027 : de 4 806 à 38 448 €. Un versement fait à partir de 70 ans n’est plus déduit. Ton plafond exact est sur ton avis d’impôt.", IMPOTS + "epargne-retraite"),
  cryptoSeuil: r(305, "€/an", "Total des ventes du foyer, pas des gains, sous lequel rien n’est taxé. Échanger une crypto contre une autre ne compte pas.", IMPOTS + "questions/comment-declarer-les-plus-ou-moins-values-sur-cessions-dactifs-numeriques"),
  metauxTaxe: r(11.5, "%", "Taxe sur le prix de vente de l’or et des métaux précieux, même vendus à perte. Avec une facture, tu peux choisir 36,2 % du gain à la place.", "https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/vente-dobjets-precieux-quelle"),
  objetsSeuil: r(5000, "€ par vente", "Vente d’un bijou, d’une montre ou d’un objet d’art : rien à payer jusqu’à ce prix, 6,5 % du prix au-dessus. L’or a sa propre taxe. Les meubles et les voitures ordinaires ne sont pas taxés.", SP + "vosdroits/F31725"),
  microFoncier: r({ plafond: 15000, abattement: 30 }, "€/an et %", "Location vide : loyers bruts maximum et abattement forfaitaire.", SP + "vosdroits/F1991"),
  microBicMeuble: r({ revenus2025: 77700, revenus2026: 83600, revenus2027: 83600, abattement: 50, tourisme: { plafond: 15000, abattement: 30 } }, "€/an et %", "Location meublée de longue durée au régime micro. Un meublé de tourisme non classé : 15 000 € et 30 %.", "https://bofip.impots.gouv.fr/bofip/14765-PGP.html/ACTU-2025-00127"),
  plusValueImmobiliere: r({ impot: 19, sociaux: 17.2, exonerationImpot: 22, exonerationSociaux: 30 }, "% et ans", "Hors résidence principale, qui est exonérée.", SP + "vosdroits/F10864"),
  donEnfant: r({ montant: 100000, tousLes: 15 }, "€ et ans", "Par parent et par enfant, sans droits à payer.", IMPOTS + "questions/que-puis-je-donner-mes-enfants-petits-enfants-sans-avoir-payer-de-droits"),
  donArgent: r({ montant: 31865, tousLes: 15 }, "€ et ans", "Don d’argent en plus, si le donateur a moins de 80 ans et le bénéficiaire est majeur.", IMPOTS + "dons-exoneres"),
  ifi: r({ seuil: 1300000, abattementResidence: 30 }, "€ et %", "Patrimoine immobilier net. Le barème démarre à 800 000 € une fois le seuil dépassé.", IMPOTS + "calcul-de-lifi"),
  tauxEffort: r({ part: 35, duree: 25 }, "% et ans", "Mensualités de crédit, assurance comprise, rapportées aux revenus.", "https://www.economie.gouv.fr/hcsf/mesures/mesure-relative-loctroi-de-credits-immobiliers"),
  garantie: r({ depots: 100000, titres: 70000, assuranceVie: 70000 }, "€", "Par personne et par établissement. Livret A, LDDS et LEP sont garantis à part.", "https://www.economie.gouv.fr/particuliers/garantie-bancaire-des-depots"),
  fraisDecouvert: r({ parOperation: 8, parMois: 80, fragileParOperation: 4, fragileParMois: 20 }, "€", "Plafonds des commissions d’intervention.", "https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/compte-frais/les-frais-bancaires"),
  inflation: r(2.8, "%", "Hausse des prix sur un an en novembre 2026.", "https://www.insee.fr/fr/statistiques/9189458"),
};
