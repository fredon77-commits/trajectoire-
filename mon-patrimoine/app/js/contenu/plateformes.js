// Où ouvrir quoi. Critères de classement publics : frais d'abord, puis largeur de l'offre. Aucun lien rémunéré.
//
// frais   texte court relevé sur la grille publique de l'acteur, null si inconnu ou contradictoire.
// coutAn  ce que la plateforme prélève la première année pour 12 achats programmés de 100 € d'ETF, en euros :
//         frais d'ordre + frais de gestion propres au contrat ou au plan (sur 650 € investis en moyenne dans l'année).
//         Les frais internes de l'ETF ne sont pas comptés, ils existent partout. null si pas d'achat programmé d'ETF confirmé.
// Le détail des calculs, des contradictions et des acteurs laissés dehors est dans play-store/SOURCES.md.
const V = "2026-12-23";

export const PLATEFORMES = [
  // Bourse
  { id: "bourse-direct", nom: "Bourse Direct", enveloppes: ["pea", "cto"],
    frais: { ordre: "Achat programmé : 0 € sur une sélection d’ETF. Sinon 0,99 € jusqu’à 500 €, 1,90 € jusqu’à 1 000 €", garde: "0 €", gestion: null, versement: null }, coutAn: 0,
    bon: "Achat programmé sans frais d’ordre, dans un PEA comme dans un compte-titres.", attention: "La gratuité ne vaut que pour une sélection d’ETF qui peut changer : vérifie que le tien est dedans.",
    source: "https://www.boursedirect.fr/fr/investissements-programmes", verifie: V },
  { id: "trade-republic", nom: "Trade Republic", enveloppes: ["pea", "cto", "crypto"],
    frais: { ordre: "Achat programmé : 0 €. Ordre ponctuel : 1 €", garde: "0 €", gestion: null, versement: null }, coutAn: 0,
    bon: "Achats programmés gratuits, dès de très petites sommes.", attention: "Un écart entre prix d’achat et prix de vente s’ajoute aux frais affichés. Des clients signalent des transferts de PEA longs de plusieurs mois.",
    source: "https://traderepublic.com/fr-fr/pea", verifie: V },
  { id: "boursobank", nom: "BoursoBank, la bourse", enveloppes: ["pea", "cto"],
    frais: { ordre: "Plan programmé : 0 €. Ordre ponctuel dans un PEA : 0,5 % au plus", garde: "0 €", gestion: "0,59 % par an sur le plan programmé", versement: null }, coutAn: 3.8,
    bon: "Plan automatique dès 10 € par mois, au même endroit que le compte courant.", attention: "Pas de frais d’achat, mais 0,59 % par an tant que tu gardes le plan, et seulement 8 fonds au choix.",
    source: "https://www.boursobank.com/bourse/plan-epargne", verifie: V },
  { id: "xtb", nom: "XTB", enveloppes: ["pea", "cto"],
    frais: { ordre: "0 % jusqu’à 100 000 € par mois, puis 0,2 %", garde: "0 € jusqu’à 250 000 €", gestion: null, versement: null }, coutAn: null,
    bon: "Pas de commission sur les actions et les ETF aux montants courants.", attention: "Pas d’achat programmé confirmé dans le PEA. L’appli propose aussi des CFD, des produits très risqués à ne pas confondre avec des ETF.",
    source: "https://www.xtb.com/fr/pea", verifie: V },

  // Assurance vie et PER, puis les courtiers aux frais variables. À coutAn inconnu, l'ordre du tableau sert de classement.
  { id: "lucya", nom: "Lucya Cardif (assurancevie.com)", enveloppes: ["assurance-vie", "per"],
    frais: { ordre: "0,10 % au plus sur les ETF", garde: null, gestion: "0,50 % par an sur les unités de compte, 0,70 % sur le fonds euros", versement: "0 %" }, coutAn: 4.5,
    bon: "Frais de gestion parmi les plus bas et versements programmés sur ETF dès 50 € par mois.", attention: "Les 0,50 % par an s’ajoutent aux frais de chaque ETF : sur 20 ans, cela compte.",
    source: "https://www.assurancevie.com/nos-contrats/assurance-vie/lucya-cardif/", verifie: V },
  { id: "linxea", nom: "Linxea Spirit 2 et Spirit PER", enveloppes: ["assurance-vie", "per"],
    frais: { ordre: "0,06 % sur les ETF", garde: null, gestion: "0,50 % par an sur les unités de compte, jusqu’à 2 % sur les fonds euros", versement: "0 %" }, coutAn: null,
    bon: "Frais bas et choix large : ETF, SCPI, plusieurs fonds.", attention: "Les versements programmés sur ETF ne sont pas confirmés : demande avant d’ouvrir. Les frais du fonds euros peuvent monter à 2 %.",
    source: "https://www.linxea.com/assurance-vie/linxea-spirit-2/", verifie: V },
  { id: "boursobank-vie", nom: "BoursoBank, assurance vie et PER", enveloppes: ["assurance-vie", "per"],
    frais: { ordre: null, garde: null, gestion: "Assurance vie : 0,75 % par an au plus sur les unités de compte. PER Matla : 0,50 %", versement: null }, coutAn: null,
    bon: "PER à 0,50 % par an, suivi dans la même appli que la banque.", attention: "L’assurance vie coûte 0,75 % par an sur les unités de compte, contre 0,50 % chez les moins chers.",
    source: "https://www.boursobank.com/brochure-tarifaire/epargne-et-placements-financiers", verifie: V },
  { id: "placement-direct", nom: "Placement-direct", enveloppes: ["assurance-vie", "per"],
    frais: { ordre: "0,10 % sur les ETF", garde: null, gestion: "0,50 % par an sur les fonds, 0,80 % sur les ETF, 0,60 % dans le PER", versement: null }, coutAn: null,
    bon: "Contrat ouvert à beaucoup de supports, avec un PER à 0,60 % par an.", attention: "Les ETF y coûtent plus cher que les fonds classiques : 0,80 % par an au lieu de 0,50 %.",
    source: "https://www.placement-direct.fr/assurance-vie/placement-direct-vie", verifie: V },
  { id: "fortuneo", nom: "Fortuneo", enveloppes: ["pea", "cto", "assurance-vie", "per"],
    frais: { ordre: "Un ordre gratuit par mois jusqu’à 500 €, puis 0,35 %", garde: "0 €", gestion: "Assurance vie : 0,75 % par an sur les unités de compte", versement: null }, coutAn: null,
    bon: "Un achat mensuel de 100 € peut ne rien coûter, et toutes les enveloppes sont au même endroit.", attention: "Pas d’achat programmé d’ETF trouvé : il faut penser à passer l’ordre soi-même chaque mois.",
    source: "https://www.fortuneo.fr/bourse/tarifs", verifie: V },
  { id: "saxo", nom: "Saxo", enveloppes: ["pea", "cto"],
    frais: { ordre: "0,08 %, 2 € au moins, 0,5 % au plus dans un PEA. Plan programmé : 0 € à l’achat", garde: "0 €", gestion: null, versement: null }, coutAn: null,
    bon: "Très large choix de marchés et plan programmé sans commission d’achat.", attention: "Le plan programmé n’est pas confirmé pour le PEA, et la vente reste payante. L’outil s’adresse plutôt à des habitués.",
    source: "https://www.home.saxo/fr-fr/products/autoinvest-b", verifie: V },
  { id: "yomoni", nom: "Yomoni", enveloppes: ["assurance-vie", "pea", "cto", "per"],
    frais: { ordre: "0 €", garde: null, gestion: "1,6 % par an au plus, tout compris. PER : jusqu’à 2,2 %", versement: "0 €" }, coutAn: null,
    bon: "Quelqu’un gère à ta place, selon ton profil.", attention: "La gestion déléguée coûte plus cher que de choisir soi-même. Il faut 1 000 € pour l’assurance vie et 5 000 € pour le PEA.",
    source: "https://www.yomoni.fr/tarifs", verifie: V },

  // Crypto : seulement des prestataires présents sur la liste blanche de l'AMF (agrément européen MiCA)
  { id: "bitpanda", nom: "Bitpanda", enveloppes: ["crypto"],
    frais: { ordre: "0,99 % sur le bitcoin, 1,49 % sur les autres, 2,49 % sur les plus petites", garde: "0 €", gestion: null, versement: "0 €" }, coutAn: null,
    bon: "Choix large et achat programmé dès 10 €. Agrément autrichien valable en France.", attention: "Les frais sont déjà dans le prix affiché, donc faciles à oublier. Compte à l’étranger à déclarer chaque année.",
    source: "https://support.bitpanda.com/hc/en-us/articles/360000902525", verifie: V },
  { id: "coinhouse", nom: "Coinhouse", enveloppes: ["crypto"],
    frais: { ordre: "Achat 0,99 % par virement, 1,99 % par carte. Vente 1,29 %", garde: "0 €", gestion: null, versement: "0 €" }, coutAn: null,
    bon: "Société française agréée par l’AMF, avec achats récurrents.", attention: "La carte bancaire double les frais d’achat, et retirer ses cryptos ailleurs coûte 0,29 % plus les frais de réseau.",
    source: "https://cms-www.coinhouse.com/wp-content/uploads/2026/08/CH_-GrilleTarifaire_Web_FR_AUG26.pdf", verifie: V },
  { id: "kraken", nom: "Kraken", enveloppes: ["crypto"],
    frais: { ordre: "Achat simple 1 %. Version Pro : 0,40 à 0,80 %", garde: null, gestion: null, versement: null }, coutAn: null,
    bon: "Version Pro moins chère pour qui sait passer un ordre. Agrément irlandais valable en France.", attention: "La version Pro demande de l’habitude. Compte à l’étranger à déclarer chaque année.",
    source: "https://www.kraken.com/en-fr/features/fee-schedule", verifie: V },
  { id: "paymium", nom: "Paymium", enveloppes: ["crypto"],
    frais: { ordre: "Achat immédiat 1,49 %. Ordre à prix limité : 0,40 à 0,60 %", garde: null, gestion: null, versement: "Carte : jusqu’à 3,5 %" }, coutAn: null,
    bon: "Plateforme française agréée par l’AMF, moins chère avec un ordre à prix limité.", attention: "Payer par carte peut coûter jusqu’à 3,5 % : le virement évite ces frais.",
    source: "https://www.paymium.com/en/pricing", verifie: V },
  { id: "bitstack", nom: "Bitstack", enveloppes: ["crypto"],
    frais: { ordre: "1,50 % sous 250 € par mois, puis 1,25 % et 1 %", garde: null, gestion: null, versement: "Carte : 0,70 % en plus" }, coutAn: null,
    bon: "Très simple pour acheter un peu de bitcoin régulièrement. Société française agréée par l’AMF.", attention: "Pour de petites sommes, 1,50 % à chaque achat est parmi les tarifs les plus élevés de cette liste.",
    source: "https://www.bitstack-app.com/en-FR/pricing", verifie: V },

  // Crowdfunding immobilier : agréés par l'AMF comme prestataires de financement participatif
  { id: "la-premiere-brique", nom: "La Première Brique", enveloppes: ["crowdfunding"],
    frais: { ordre: "0 € pour celui qui prête", garde: null, gestion: null, versement: null }, coutAn: null,
    bon: "Accessible dès 1 €, ce qui permet de répartir sur beaucoup de projets.", attention: "Des projets remboursent avec plus de 6 mois de retard, et une perte totale reste possible. Lis la page des indicateurs avant de prêter.",
    source: "https://www.lapremierebrique.fr/indicateurs-de-performance", verifie: V },
  { id: "homunity", nom: "Homunity", enveloppes: ["crowdfunding"],
    frais: { ordre: "0 € pour celui qui prête", garde: null, gestion: null, versement: null }, coutAn: null,
    bon: "Beaucoup de projets financés depuis 2016, donc du recul pour juger.", attention: "Il faut 1 000 € par projet, ce qui rend la répartition difficile. Les retards sont fréquents et la perte totale est possible.",
    source: "https://www.homunity.com/faq/risque-et-securite", verifie: V },

  // SCPI en direct
  { id: "iroko-zen", nom: "Iroko Zen", enveloppes: ["scpi"],
    frais: { ordre: null, garde: null, gestion: "14,4 % des loyers encaissés", versement: "0 % à l’entrée" }, coutAn: null,
    bon: "Pas de frais d’entrée : tout ton argent est investi dès le départ.", attention: "Sortir avant 6 ans coûte 6 % du capital retiré, et la commission sur les loyers est plus élevée qu’ailleurs. Capital non garanti.",
    source: "https://www.iroko.eu/nos-frais", verifie: V },
  { id: "corum-origin", nom: "Corum Origin", enveloppes: ["scpi"],
    frais: { ordre: null, garde: null, gestion: "12,4 % des loyers encaissés", versement: "11,96 % à l’entrée, compris dans le prix de la part" }, coutAn: null,
    bon: "Plan d’épargne dès 50 € par mois une fois la première part achetée.", attention: "Les frais d’entrée mangent environ deux ans de loyers : à garder 8 à 10 ans. La première part coûte 1 135 €. Capital non garanti.",
    source: "https://www.corum.fr/nos-scpi/corum-origin/frais", verifie: V },

  // Or et métaux
  { id: "bullionvault", nom: "BullionVault", enveloppes: ["metaux"],
    frais: { ordre: "0,5 % au plus par transaction", garde: "Or : 0,12 % par an, 4 dollars par mois au moins", gestion: null, versement: null }, coutAn: null,
    bon: "Frais d’achat bas, or stocké dans des coffres professionnels.", attention: "Le minimum de 4 dollars par mois pèse lourd sur les petites sommes, et le métal est gardé loin de chez toi.",
    source: "https://or.bullionvault.fr/help/QuickStart.html", verifie: V },
  { id: "veracash", nom: "VeraCash", enveloppes: ["metaux"],
    frais: { ordre: "Achat : 3 % sur l’or, 7 % sur l’argent", garde: "0,15 % par an", gestion: null, versement: null }, coutAn: null,
    bon: "Petites sommes possibles, et revente en payant avec la carte.", attention: "Sans aucune opération pendant 12 mois, des frais de 0,02 % par jour s’appliquent, 1 € par mois au moins.",
    source: "https://www.veracash.com/fr/tarifs", verifie: V },
];
