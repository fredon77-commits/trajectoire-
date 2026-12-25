// Base de connaissances de l’agent mail de Mon Cap.
//
// Ce fichier contient TOUT ce que l’agent a le droit d’affirmer sur l’appli.
// Une information absente d’ici : l’agent dit qu’il ne sait pas et passe la main.
// Source : CONTRAT.md. Si l’appli change, on corrige ici, puis on relance
//   node agent-mail/assembler.mjs
// et on recolle a-coller/Code.gs dans Apps Script.

export const CONNAISSANCES = {
  misAJour: "2026-12-25",

  faits: [
    {
      sujet: "L’appli",
      lignes: [
        "Mon Cap est une appli Android de budget et de patrimoine pour les particuliers en France.",
        "Elle est créée par Fred, un particulier, qui lit lui-même les messages quand il faut un humain.",
        "Aucune version iPhone n’est annoncée.",
        "Le parcours se choisit à l’entrée et se change ensuite dans l’onglet Plus, « Changer de parcours ».",
      ],
    },
    {
      sujet: "Les trois parcours",
      lignes: [
        "Parcours 1, budget : comptes, charges, dépenses, revenus, puis un reste de fin de mois clair. Gratuit. Il ne parle jamais d’épargne.",
        "Parcours 2, épargne : le parcours 1, plus le matelas de fin de mois choisi, l’épargne possible ce mois-ci et un petit guide des placements qui existent, sans en choisir un. Gratuit.",
        "Parcours 3, patrimoine : le parcours 2, plus les onglets Patrimoine et Simuler, un plan de versements que la personne compose elle-même, sa liste à cocher chaque mois et l’import de relevés. Sur abonnement.",
        "Tout se modifie, s’ajoute et se supprime : comptes, charges, dépenses, revenus.",
      ],
    },
    {
      sujet: "L’abonnement",
      lignes: [
        "Il concerne seulement le parcours 3. Les parcours 1 et 2 sont gratuits.",
        "Prix en France : 2,99 € par mois, ou 24,99 € par an payés en une fois.",
        "Il n’y a pas d’essai gratuit. Un mode démo gratuit montre le parcours 3 avec des chiffres d’exemple.",
        "L’achat, le renouvellement et la résiliation passent par Google Play. Nous ne voyons jamais la carte bancaire.",
        "L’abonnement se renouvelle tout seul jusqu’à la résiliation.",
        "Désinstaller l’appli ne résilie pas l’abonnement.",
        "Résilier : ouvrir Google Play, page Abonnements (https://play.google.com/store/account/subscriptions), choisir Mon Cap, puis Résilier l’abonnement. L’accès reste ouvert jusqu’à la fin de la période déjà payée.",
        "Demander un remboursement : la demande se fait dans Google Play, sur la commande, avec « Signaler un problème ». La marche à suivre de Google est ici : https://support.google.com/googleplay/answer/15575720?hl=fr",
        "La décision de remboursement revient à Google ou à Fred. L’assistant ne peut ni l’accorder, ni la promettre, ni la refuser.",
      ],
    },
    {
      sujet: "La synchronisation avec les banques",
      lignes: [
        "L’appli ne se connecte pas aux banques. Aucune connexion automatique n’est annoncée.",
        "Elle n’est pas une raison de s’abonner aujourd’hui.",
        "En attendant : saisie à la main, ou import de relevés dans le parcours 3.",
      ],
    },
    {
      sujet: "Les données",
      lignes: [
        "Les données financières restent sur le téléphone. Rien ne part sans un geste de la personne.",
        "Sauvegarde : dans l’onglet Plus, « Sauvegarder mes données » donne un fichier à ranger en lieu sûr. « Restaurer » le recharge, par exemple sur un nouveau téléphone. Sans sauvegarde, un téléphone perdu veut dire des données perdues : nous n’en avons aucune copie.",
        "Nous ne demandons jamais d’identifiants bancaires, de mot de passe ni de code.",
        "Protection : dans l’onglet Plus, « Protéger mon appli » propose un mot de passe, un code à 4 chiffres, l’empreinte ou le visage si le téléphone en a, et une double authentification. Avec un mot de passe, les données sont chiffrées sur le téléphone. Le code seul protège des regards, ce n’est pas un coffre-fort. Mot de passe ou code oublié : on peut restaurer une sauvegarde ou tout effacer. Nous ne les connaissons pas et ne pouvons pas les retrouver.",
        "Seuls trois services passent par internet : la communauté, l’assistante en ligne Pépite et la vérification d’un achat.",
        "Avec Pépite en ligne, la question part vers notre serveur, puis vers Anthropic, qui fournit l’intelligence artificielle. Nous ne gardons pas les conversations. Les chiffres de la personne ne sont joints que si elle l’accepte.",
        "Dans la communauté, nous gardons le pseudo, l’avatar et les messages. Le journal de modération est gardé 6 mois.",
        "Supprimer son compte de communauté : onglet Salon, avatar en haut, « Supprimer mon profil et mes messages ». L’effacement est immédiat. On peut aussi le demander par mail.",
        "Une demande sur les données personnelles est traitée par un humain, dans un délai d’un mois au plus.",
      ],
    },
    {
      sujet: "La communauté",
      lignes: [
        "Elle s’appelle le Salon dans l’appli. Elle est réservée aux personnes de 18 ans et plus. On y participe avec un pseudo.",
        "Des groupes avec leurs sujets, créés par les membres. Chacun peut signaler un contenu et effacer ses propres messages.",
        "Une modération automatique relit les messages. Selon la gravité : avertissement, pause de 24 heures, pause de 7 jours, puis suppression du profil. Pour les faits les plus graves (menaces, haine, exploitation, incitation au suicide) : pause immédiate de 7 jours, puis suppression dès que la faute est confirmée.",
        "Un message de détresse n’est jamais puni : il n’est pas publié, et l’appli donne le 3114.",
        "On peut supprimer soi-même un groupe que l’on a créé.",
        "Chaque refus est expliqué, et chaque sanction se conteste par mail, avec le pseudo, la date et la référence affichée. C’est toujours un humain qui réexamine.",
        "Quand l’écran affiche « mode essai », la communauté en ligne n’est pas ouverte : les messages restent sur le téléphone et personne d’autre ne les lit.",
      ],
    },
    {
      sujet: "Pépite",
      lignes: [
        "Pépite est l’assistante de l’appli, une intelligence artificielle. Elle répond par écrit, d’abord depuis le téléphone, puis en ligne si la personne l’a accepté. Elle propose aussi une idée de temps en temps : sa présence se règle ou se coupe dans l’onglet Plus.",
        "Elle peut se tromper. Chaque réponse a un bouton « Signaler », dans l’appli.",
      ],
    },
    {
      sujet: "Les limites sur l’argent",
      lignes: [
        "Mon Cap n’est ni une banque, ni un conseiller en investissement.",
        "L’appli ne propose ni répartition ni placement : la personne choisit elle-même. Elle montre des critères comme les frais, les plafonds et la fiscalité, et ne dit jamais quoi acheter ou vendre.",
        "Tout placement peut baisser, sauf les livrets réglementés dont le capital est garanti. Les performances passées ne disent rien des performances futures.",
      ],
    },
    {
      sujet: "Les aides en cas de coup dur",
      lignes: [
        "Idées suicidaires, pour soi ou pour un proche : le 3114, gratuit, confidentiel, jour et nuit, partout en France (https://3114.fr). Danger immédiat : le 15 ou le 112.",
        "Budget qui dérape : les Points conseil budget, gratuits et confidentiels. Carte : https://www.mesquestionsdargent.fr/se-faire-aider/points-conseil-budget-pcb",
        "Dettes impossibles à rembourser : le dossier de surendettement de la Banque de France, gratuit et confidentiel. Téléphone 34 14, ou https://www.banque-france.fr/fr/a-votre-service/particuliers/dossier-surendettement",
      ],
    },
  ],

  // Ce que l’agent ne sait pas : il le dit et passe la main.
  inconnu: [
    "la date de toute nouveauté",
    "le contenu du compte, des achats ou des messages d’une personne précise : l’assistant n’y a pas accès",
    "les taux, plafonds et règles fiscales du moment : l’appli les affiche avec leur source et leur date",
  ],

  // Seuls liens qu’une réponse peut contenir. Tout autre lien bloque l’envoi.
  liensAutorises: [
    "https://play.google.com/store/account/subscriptions",
    "https://support.google.com/googleplay/answer/15575720?hl=fr",
    "https://support.google.com/googleplay/answer/7018481?hl=fr",
    "https://3114.fr",
    "https://www.mesquestionsdargent.fr/se-faire-aider/points-conseil-budget-pcb",
    "https://www.banque-france.fr/fr/a-votre-service/particuliers/dossier-surendettement",
    "https://www.cnil.fr",
  ],

  // Seule adresse mail qu’une réponse peut contenir.
  adressesAutorisees: ["contactmonpatrimoine1@gmail.com"],
};
