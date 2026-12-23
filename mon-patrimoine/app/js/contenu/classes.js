// Toutes les familles d'actifs. saisie : "valeur" (un montant) ou "quantite" (nombre x prix), les deux restent possibles.
export const GROUPES = [
  { id: "disponible", nom: "Argent disponible", phrase: "Comptes et livrets", icone: "piggy-bank", serie: 1 },
  { id: "assurance", nom: "Assurance vie et épargne longue", phrase: "Fonds euros, unités de compte, PEL", icone: "umbrella", serie: 2 },
  { id: "bourse", nom: "Bourse", phrase: "PEA, compte-titres, ETF, actions", icone: "chart-line", serie: 3 },
  { id: "metaux", nom: "Or et métaux", phrase: "Pièces, lingots, or papier", icone: "gem", serie: 4 },
  { id: "projets", nom: "Prêts et entreprises", phrase: "Crowdfunding, parts de société", icone: "rocket", serie: 5 },
  { id: "immobilier", nom: "Immobilier", phrase: "Logement, locatif, SCPI, terrain", icone: "house", serie: 6 },
  { id: "retraite", nom: "Retraite et salariale", phrase: "PER, PEE, PERCO", icone: "palmtree", serie: 7 },
  { id: "crypto", nom: "Crypto", phrase: "Bitcoin, Ethereum et les autres", icone: "bitcoin", serie: 8 },
  { id: "objets", nom: "Objets de valeur", phrase: "Voiture, montres, art, vins…", icone: "watch", serie: 0 },
  { id: "dettes", nom: "Crédits et dettes", phrase: "Ce qu’il reste à rembourser", icone: "receipt", serie: 0 },
];

const c = (groupe, dispo, risque, liste, extra = {}) => liste.map(([id, nom, icone, plus = {}]) => ({ id, nom, groupe, icone, dispo, risque, financier: true, saisie: "valeur", ...extra, ...plus }));

export const CLASSES = [
  ...c("disponible", "immediate", 1, [
    ["compte-courant", "Compte courant", "wallet"], ["livret-a", "Livret A", "piggy-bank", { taux: "livret-a" }], ["ldds", "LDDS", "leaf", { taux: "ldds" }],
    ["lep", "LEP", "heart", { taux: "lep" }], ["livret-jeune", "Livret Jeune", "graduation-cap", { taux: "livret-jeune" }], ["livret-bancaire", "Livret bancaire", "landmark"],
    ["cel", "CEL", "house-plus", { taux: "cel" }], ["especes", "Espèces", "banknote"], ["compte-a-terme", "Compte à terme", "calendar-clock", { dispo: "annees" }], ["neobanque", "Cagnotte ou néobanque", "smartphone"],
  ]),
  ...c("assurance", "jours", 1, [
    ["fonds-euros", "Fonds euros", "umbrella"], ["unites-de-compte", "Unités de compte", "layers", { risque: 3 }], ["assurance-vie", "Assurance vie (contrat entier)", "shield", { risque: 2 }],
    ["capitalisation", "Contrat de capitalisation", "file-text", { risque: 2 }], ["pel", "PEL", "house-plus", { dispo: "annees", taux: "pel" }], ["assurance-vie-lux", "Assurance vie luxembourgeoise", "globe", { risque: 2 }], ["structure", "Produit structuré", "blocks", { risque: 4 }],
  ]),
  ...c("bourse", "jours", 4, [
    ["etf", "ETF (tracker)", "chart-line", { saisie: "quantite" }], ["action", "Action", "chart-column", { saisie: "quantite", risque: 5 }], ["fonds", "Fonds ou SICAV", "chart-pie", { saisie: "quantite", risque: 3 }],
    ["obligations", "Obligations", "scroll-text", { risque: 2 }], ["monetaire", "Fonds monétaire", "droplets", { risque: 1 }], ["pea", "PEA (montant global)", "folder"], ["pea-pme", "PEA-PME (montant global)", "folder", { risque: 5 }],
    ["cto", "Compte-titres (montant global)", "folder-open"], ["especes-titres", "Espèces en attente", "banknote", { risque: 1 }], ["siic", "Foncière cotée (SIIC)", "building-2", { saisie: "quantite" }], ["derives", "Options, turbos, CFD", "zap", { risque: 5 }],
  ]),
  ...c("metaux", "jours", 3, [
    ["or", "Or physique", "gem", { saisie: "quantite", unite: "pièces ou grammes" }], ["or-papier", "Or papier (ETC)", "file-text", { saisie: "quantite" }], ["argent", "Argent métal", "medal", { saisie: "quantite", risque: 4 }], ["platine", "Platine, palladium", "diamond", { saisie: "quantite", risque: 4 }],
  ]),
  ...c("projets", "annees", 5, [
    ["crowdfunding-immo", "Crowdfunding immobilier", "building"], ["crowdlending", "Prêt à des entreprises", "hand-coins"], ["crowdequity", "Parts de start-up", "rocket"], ["parts-societe", "Parts de ma société", "briefcase", { risque: 4 }],
    ["compte-courant-associe", "Compte courant d’associé", "handshake", { risque: 4 }], ["private-equity", "Capital-investissement (FCPR, FCPI)", "trending-up"], ["stock-options", "Actions gratuites, BSPCE", "award"], ["pret-proche", "Prêt à un proche", "users", { risque: 3 }],
  ]),
  ...c("immobilier", "annees", 3, [
    ["residence", "Résidence principale", "house", { financier: false }], ["secondaire", "Résidence secondaire", "tent-tree", { financier: false }], ["locatif", "Appartement ou maison en location", "key-round", { financier: false }],
    ["parking", "Parking, box, cave", "car", { financier: false }], ["terrain", "Terrain", "land-plot", { financier: false }], ["foret", "Forêt, vigne, terres", "trees", { financier: false }], ["commerce", "Local commercial", "store", { financier: false }],
    ["scpi", "SCPI", "building-2"], ["sci", "Parts de SCI", "users", { financier: false }], ["opci", "OPCI", "layers"], ["nue-propriete", "Nue-propriété, usufruit", "scissors", { financier: false }], ["viager", "Viager", "hourglass", { financier: false }], ["fractionne", "Immobilier fractionné", "blocks"],
  ]),
  ...c("retraite", "annees", 3, [
    ["per", "PER individuel", "palmtree"], ["per-entreprise", "PER d’entreprise", "briefcase"], ["pee", "PEE", "gift"], ["perco", "PERCO", "sunset"], ["madelin", "Madelin, PERP", "file-text"], ["prefon", "Autre contrat retraite", "archive"],
  ]),
  ...c("crypto", "immediate", 5, [
    ["bitcoin", "Bitcoin", "bitcoin", { saisie: "quantite" }], ["ethereum", "Ethereum", "diamond", { saisie: "quantite" }], ["stablecoin", "Stablecoin", "circle-dollar-sign", { saisie: "quantite", risque: 3 }], ["altcoin", "Autre crypto", "coins", { saisie: "quantite" }], ["staking", "Staking", "lock", { saisie: "quantite" }], ["nft", "NFT", "image"],
  ]),
  ...c("objets", "annees", 0, [
    ["voiture", "Voiture", "car"], ["moto", "Moto, scooter, vélo", "bike"], ["bateau", "Bateau, camping-car", "sailboat"], ["montre", "Montre", "watch"], ["bijoux", "Bijoux", "gem"], ["art", "Œuvre d’art", "palette"], ["vin", "Vins et spiritueux", "wine"],
    ["mode", "Sac, basket, mode", "shopping-bag"], ["collection", "Cartes, jouets, collection", "sparkles"], ["musique", "Instrument de musique", "music"], ["meubles", "Meubles, antiquités", "armchair"], ["materiel", "Matériel, outillage", "wrench"], ["droits", "Droits d’auteur, brevet, site web", "copyright"], ["creance", "On me doit de l’argent", "hand-coins"], ["autre", "Autre bien", "package"],
  ], { financier: false }),
  ...c("dettes", null, 0, [
    ["credit-immo", "Crédit immobilier", "house"], ["credit-conso", "Crédit conso", "credit-card"], ["credit-auto", "Crédit auto, LOA", "car"], ["credit-etudiant", "Prêt étudiant", "graduation-cap"], ["revolving", "Crédit renouvelable", "refresh-cw"], ["decouvert", "Découvert", "wallet"], ["pret-familial", "Prêt familial", "users"], ["impots-dus", "Impôts à payer", "landmark"], ["autre-dette", "Autre dette", "receipt"],
  ], { dette: true, financier: false }),
];

export const ENVELOPPES = [
  { id: "pea", nom: "PEA" }, { id: "cto", nom: "Compte-titres" }, { id: "assurance-vie", nom: "Assurance vie" }, { id: "per", nom: "PER" }, { id: "livret", nom: "Livret" },
  { id: "crypto", nom: "Compte crypto" }, { id: "crowdfunding", nom: "Crowdfunding" }, { id: "scpi", nom: "SCPI en direct" }, { id: "metaux", nom: "Métaux précieux" }, { id: "autre", nom: "Autre" },
];

// Suggestions en un geste pour les étapes du mois.
export const IDEES = {
  charges: [["Loyer", "house"], ["Crédit immobilier", "house"], ["Électricité, gaz", "zap"], ["Eau", "droplets"], ["Internet", "wifi"], ["Téléphone", "smartphone"], ["Assurance logement", "shield"], ["Assurance auto", "car"], ["Mutuelle", "heart-pulse"], ["Crédit auto", "car"], ["Crédit conso", "credit-card"], ["Transports (abonnement)", "train-front"], ["Streaming", "tv"], ["Garde d’enfant", "baby"], ["Cantine", "utensils"], ["Impôts", "landmark"], ["Pension versée", "users"], ["Sport", "dumbbell"], ["Charges de copropriété", "building"], ["Frais bancaires", "landmark"]],
  depenses: [["Santé", "heart-pulse"], ["Vêtements", "shirt"], ["Loisirs", "ticket"], ["Enfants", "baby"], ["Animaux", "paw-print"], ["Maison", "sofa"], ["Beauté", "scissors"], ["Cadeaux", "gift"], ["Vacances", "plane"], ["Tabac", "cigarette"], ["Café, bar", "coffee"], ["Voiture", "wrench"], ["Culture", "book-open"], ["Impôts ponctuels", "landmark"]],
  revenus: [["Salaire", "banknote"], ["Prime", "sparkles"], ["CAF", "baby"], ["Chômage", "briefcase"], ["Retraite", "palmtree"], ["Pension reçue", "users"], ["Loyer perçu", "key-round"], ["Activité indépendante", "store"], ["Bourse d’études", "graduation-cap"], ["Remboursement", "refresh-cw"], ["Vente d’occasion", "shopping-bag"]],
};
export const DEPENSES_DEPART = [["Courses", "shopping-cart"], ["Restaurant", "utensils"], ["Essence", "fuel"], ["Transport", "train-front"], ["Autres dépenses", "package"]];
