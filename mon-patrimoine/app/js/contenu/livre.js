// « Loin sans ramer », le livre de Pépite. Ce fichier ne se charge qu'à l'ouverture du livre. Les deux côtés sont dans livre-frugal.js et livre-fire.js.
// Chiffres et règles relevés le 30 décembre 2026. À revoir chaque année : SOURCES, puis les chapitres « gestes », « secu », « fuites » et « quatre ».
import { FRUGAL } from "./livre-frugal.js";
import { FIRE } from "./livre-fire.js";

export const TITRE = "Loin sans ramer", SOUS_TITRE = "Le frugalisme d’un côté, FIRE de l’autre", RELEVE = "30 décembre 2026";
export const COTES = [
  { id: "frugal", nom: "Côté frugal", dit: "Vivre bien avec ce qui compte pour toi.", icone: "leaf", chapitres: FRUGAL },
  { id: "fire", nom: "Côté FIRE", dit: "Comprendre l’indépendance financière, sans rêver les yeux fermés.", icone: "flame", chapitres: FIRE },
];
/** À lire avant : qui parle, et ce que le livre ne promet pas. Aussi en première page du fichier pour liseuse. */
export const AVANT = {
  titre: "Avant de larguer les amarres",
  corps: [
    "Bonjour, moi c’est Pépite. Je vis dans Mon Cap, je compte vite et je ne dors jamais. Ce livre est ta récompense : tu l’as fait apparaître en apprenant.",
    "Il a deux côtés, comme une pièce. Le côté frugal parle de la vie de tous les jours : dépenser mieux, garder ce qui compte. Le côté FIRE parle du temps long : que se passe-t-il quand on épargne beaucoup, pendant longtemps ? Commence par celui qui t’attire. Un chapitre se lit en une ou deux minutes.",
    { info: "Guide écrit avec une intelligence artificielle et signé Pépite, le personnage de Mon Cap. Pépite n’est pas une personne." },
    { info: "Ce guide raconte des idées. Il ne promet ni une retraite à 40 ans, ni un revenu. La règle des 4 % vient d’études sur le passé des marchés américains : elle peut échouer. Un placement peut perdre de la valeur, parfois tout." },
    "Les exemples avec Alix et Noa sont inventés. La plupart des autres chiffres ont leur source à la fin du livre. Certains viennent de résumés ou de sites commerciaux : ce sont des repères.",
  ],
};
export const LIVRES = {
  titre: "Les livres derrière ce livre",
  corps: [
    "J’ai travaillé à partir de ce qu’on dit et écrit de ces livres : présentations, articles, entretiens, critiques. J’ai redit leurs idées avec mes mots. Si l’une d’elles te plaît, va lire son auteur, il en dit bien plus.",
    { h: "Côté frugal" },
    { l: [
      "Vicki Robin et Joe Dominguez, Your Money or Your Life, 1992, revu en 2018. L’argent compté en heures de vie.",
      "Thomas Stanley et William Danko, The Millionaire Next Door, 1996, traduit sous le titre Le millionnaire d’à côté. Les fortunes discrètes.",
      "Dominique Loreau, L’Art de la simplicité, Robert Laffont, 2005. Moins de choses, mieux choisies.",
      "Pierre Rabhi, Vers la sobriété heureuse, Actes Sud, 2010. La modération comme choix de vie.",
      "Ramit Sethi, I Will Teach You to Be Rich, traduit sous le titre Devenez riche. Le droit au plaisir.",
      "Christian Junod, Ce que l’argent dit de vous, Eyrolles. Nos peurs et nos habitudes avec l’argent.",
      "Bill Perkins, Die With Zero, 2020. L’avis contraire : ne pas tout garder pour plus tard.",
      "Henry David Thoreau, Walden, 1854. La cabane et ses comptes.",
      "Épicure, Lettre à Ménécée ; Épictète, Manuel ; Sénèque, Lettres à Lucilius. Trois petits textes qui n’ont pas pris une ride.",
    ] },
    { h: "Côté FIRE" },
    { l: [
      "Jacob Lund Fisker, Early Retirement Extreme, 2010. L’école la plus radicale.",
      "Pete Adeney, le blog Mr. Money Mustache, et son billet de janvier 2012 sur la part épargnée.",
      "JL Collins, The Simple Path to Wealth, 2016, revu en 2025. La simplicité avant tout.",
      "Grant Sabatier, Financial Freedom, 2019. Agir aussi sur ses revenus.",
      "Kristy Shen et Bryce Leung, Quit Like a Millionaire, 2019. Se protéger des mauvaises premières années.",
      "Scott Rieckens, Playing with FIRE, 2019. Une décision de famille.",
      "Morgan Housel, La psychologie de l’argent, Valor, 2022 (en anglais, 2020). Le comportement avant le savoir.",
      "Victor Lora, La retraite à 40 ans, c’est possible !, Larousse. Un récit français.",
      "Marc Pittet, Libre à 40 ans en Suisse, 2020. Un récit suisse.",
      "Jean-Sébastien Pilotte, La retraite à 40 ans. Un récit québécois.",
    ] },
  ],
};
/** [ce que le chiffre dit, d'où il vient, adresse] */
export const SOURCES = [
  ["La frugalité contrainte, 2013", "CRÉDOC", "https://www.credoc.fr/download/pdf/4p/266.pdf"],
  ["Dépenses déjà engagées selon le niveau de vie, données 2011", "DREES", "https://drees.solidarites-sante.gouv.fr/sites/default/files/2020-08/dd25_depenses_pre-engagees_quel_poids_dans_le_budget_des_menages.pdf"],
  ["Parts du logement, des transports et de l’alimentation, 2025", "Insee", "https://www.insee.fr/fr/statistiques/2830276"],
  ["Dépenses déjà engagées, 1960 et 2025", "Insee", "https://www.insee.fr/fr/statistiques/8612566"],
  ["Épargne des ménages, troisième trimestre 2026", "Insee", "https://www.insee.fr/fr/statistiques/9165918"],
  ["Le coût d’une voiture, 2025", "Roole", "https://media.roole.fr/quotidien/au-volant/budget-auto-les-francais-consacrent-416-euros-par-mois-a-leur-voiture"],
  ["Une voiture d’occasion ou neuve", "Roole", "https://media.roole.fr/quotidien/au-volant/voiture-doccasion-une-economie-de-138-euros-par-mois-sur-le-budget-auto"],
  ["Chauffage, veilles, lavage", "ADEME", "https://infos.ademe.fr/magazine-octobre-2022/faits-et-chiffres/quelques-astuces-pour-economiser-lenergie/"],
  ["Thermostat et eau chaude", "Ministère de l’Écologie", "https://www.ecologie.gouv.fr/sites/default/files/documents/Eau%20-%20e%CC%81nergie%20-%20comment%20re%CC%81duire%20sa%20facture.pdf"],
  ["Sèche-linge, ampoules, eau en bouteille, forfaits mobiles", "Selectra, un comparateur commercial", "https://selectra.info/"],
  ["Nourriture jetée à la maison", "ADEME", "https://agirpourlatransition.ademe.fr/particuliers/reduire-dechets/eviter-gaspillage/reduire-gaspillage-alimentaire"],
  ["Rouler à 110 au lieu de 130", "UFC-Que Choisir", "https://www.quechoisir.org/conseils-automobile-pour-une-conduite-econome-n5395/"],
  ["Remboursement de l’abonnement de transport", "Ministère de l’Économie", "https://www.economie.gouv.fr/entreprises/gerer-ses-ressources-humaines-et-ses-salaries/frais-de-transport-des-salaries-quelles-sont-vos-obligations"],
  ["Assurance d’un crédit immobilier", "Comité consultatif du secteur financier", "https://www.banque-france.fr/system/files/import/ccsf/medias/documents/cp_bilan_ae_loi_lemoine_15012024.pdf"],
  ["Frais de banque, 2026", "CLCV", "https://www.clcv.org/storage/app/media/BANQUE%202026.pdf"],
  ["Prime d’activité et RSA non demandés", "DREES", "https://drees.solidarites-sante.gouv.fr/publications-communique-de-presse/etudes-et-resultats/260708-non-recours-prime-dactivite-2021"],
  ["Bonus réparation", "Ministère de l’Économie", "https://www.economie.gouv.fr/particuliers/bonus-reparation-comment-ca-marche"],
  ["Hausse des prix en France", "Insee", "https://www.insee.fr/fr/statistiques/8726461"],
  ["Douche courte et pommeau économe, étude wallonne", "écoconso", "https://ecoconso.be/fr/node/2168/printable/pdf"],
  ["Prix d’un déjeuner au restaurant, 2026", "Combien ça coûte, un site d’estimations", "https://www.combien-coute.net/restaurant/france/"],
  ["Prix des marques du magasin", "IntoTheMinds, un blog spécialisé", "https://www.intotheminds.com/blog/etude-marche-marques-distributeurs/"],
  ["Conduite douce", "Allopneus, un site commercial", "https://www.allopneus.com/guide-pratique/auto/conseils-pneu/eco-conduite-economie-carburant-plein"],
  ["Abonnements des foyers, 2026", "Tout sur mes finances", "https://www.toutsurmesfinances.com/actualites/a/netflix-canal-spotify-le-budget-des-abonnements-des-francais-marque-le-pas"],
  ["Téléphones reconditionnés, 2026", "Les Mobiles", "https://www.lesmobiles.com/actualite/le-marche-du-smartphone-reconditionne-a-change-de-visage-en-2026"],
  ["Les 4 % dans dix-sept pays", "Wade Pfau, Journal of Financial Planning, 2010", ""],
  ["Les 4 % en France", "Wade Pfau, entretien, 2011", "https://www.thinkadvisor.com/2011/04/22/the-4-rule-has-not-worked-out-so-well-pfau-answers"],
  ["Les 4,7 %", "William Bengen, A Richer Retirement, Wiley, 2025", "https://www.advisorperspectives.com/articles/2025/08/29/bill-bengen-boosts-the-4-rule-to-4-7"],
  ["Les taux de retrait, chaque année", "Morningstar", "https://www.morningstar.com/retirement/whats-safe-retirement-withdrawal-rate-2026"],
  ["Les 4 % dans trente-huit pays", "Anarkulova, Cederburg, O’Doherty et Sias, Journal of Pension Economics and Finance, 2025", ""],
  ["L’étude d’origine", "William Bengen, Journal of Financial Planning, octobre 1994", ""],
  ["L’étude de Trinity", "Cooley, Hubbard et Walz, AAII Journal, février 1998", ""],
  ["Âge légal et trimestres", "Loi du 30 décembre 2025, article 105", "https://www.info-retraite.fr/"],
  ["Gagner un trimestre en 2026", "Tout sur mes finances", "https://www.toutsurmesfinances.com/actualites/a/retraite-voila-ce-quil-faut-gagner-pour-valider-un-trimestre-en-2026"],
  ["Cotisation maladie sur les revenus du patrimoine", "Urssaf", "https://www.urssaf.fr/accueil/particulier/beneficiaire-puma.html"],
  ["Impôt sur les gains d’un compte-titres, 2026", "Ministère de l’Économie", "https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement"],
  ["La critique de Taylor et Davies, 2021", "Journal of Cultural Economy", "https://ideas.repec.org/a/taf/jculte/v14y2021i6p694-710.html"],
  ["Âge de départ et santé, cohorte GAZEL", "National Library of Medicine", "https://pmc.ncbi.nlm.nih.gov/articles/PMC9652296"],
  ["Le coût d’un enfant", "L’essentiel de l’éco, calcul de presse", "https://lessentieldeleco.fr/10066-combien-coute-un-enfant-a-ses-parents/"],
];
export const CHAPITRE = Object.fromEntries(COTES.flatMap((c) => c.chapitres.map((x, i) => [x.id, { ...x, cote: c.id, rang: i + 1 }])));
