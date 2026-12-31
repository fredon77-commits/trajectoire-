// Toutes les familles d'actifs. saisie : "valeur" (un montant) ou "quantite" (nombre x prix), les deux restent possibles.
export const GROUPES = [
  { id: "disponible", nom: "Comptes et épargne", phrase: "Comptes et livrets", icone: "piggy-bank", serie: 1 },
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

// nature, pour les conseils : garanti (le montant ne baisse pas), garanti-assureur, variable, peu-liquide (long à revendre), usage (on s'en sert).
// contrat : un montant global dont on ne connaît pas le contenu.
const c = (groupe, dispo, risque, liste, extra = {}) => liste.map(([id, nom, icone, plus = {}]) => ({ id, nom, groupe, icone, dispo, risque, financier: true, saisie: "valeur", ...extra, ...plus }));

export const CLASSES = [
  ...c("disponible", "immediate", 1, [
    ["compte-courant", "Compte courant", "wallet"], ["livret-a", "Livret A", "piggy-bank", { taux: "livret-a" }], ["ldds", "LDDS", "leaf", { taux: "ldds" }],
    ["lep", "LEP", "heart", { taux: "lep" }], ["livret-jeune", "Livret Jeune", "graduation-cap", { taux: "livret-jeune" }], ["livret-bancaire", "Livret bancaire", "landmark"],
    ["cel", "CEL", "house-plus", { taux: "cel" }], ["especes", "Espèces", "banknote"], ["compte-a-terme", "Compte à terme", "calendar-clock", { dispo: "annees" }], ["neobanque", "Cagnotte ou néobanque", "smartphone"],
  ], { nature: "garanti" }),
  ...c("assurance", "jours", 1, [
    ["fonds-euros", "Fonds euros", "umbrella", { nature: "garanti-assureur" }], ["unites-de-compte", "Unités de compte", "layers", { risque: 3 }], ["assurance-vie", "Assurance vie (contrat entier)", "shield", { risque: 2, contrat: true }],
    ["capitalisation", "Contrat de capitalisation", "file-text", { risque: 2, contrat: true }], ["pel", "PEL", "house-plus", { dispo: "annees", taux: "pel", nature: "garanti" }], ["assurance-vie-lux", "Assurance vie luxembourgeoise", "globe", { risque: 2, contrat: true }], ["structure", "Produit structuré", "blocks", { risque: 4 }],
  ], { nature: "variable" }),
  ...c("bourse", "jours", 4, [
    ["etf", "ETF (tracker)", "chart-line", { saisie: "quantite" }], ["action", "Action", "chart-column", { saisie: "quantite", risque: 5 }], ["fonds", "Fonds ou SICAV", "chart-pie", { saisie: "quantite", risque: 3 }],
    ["obligations", "Obligations", "scroll-text", { risque: 2 }], ["monetaire", "Fonds monétaire", "droplets", { risque: 1 }], ["pea", "PEA (montant global)", "folder", { contrat: true }], ["pea-pme", "PEA-PME (montant global)", "folder", { risque: 5, contrat: true }],
    ["cto", "Compte-titres (montant global)", "folder-open", { contrat: true }], ["especes-titres", "Espèces en attente", "banknote", { risque: 1, nature: "garanti" }], ["siic", "Foncière cotée (SIIC)", "building-2", { saisie: "quantite" }], ["derives", "Options, turbos, CFD", "zap", { risque: 5 }],
  ], { nature: "variable" }),
  ...c("metaux", "jours", 3, [
    ["or", "Or physique", "gem", { saisie: "quantite", unite: "pièces ou grammes" }], ["or-papier", "Or papier (ETC)", "file-text", { saisie: "quantite" }], ["argent", "Argent métal", "medal", { saisie: "quantite", risque: 4 }], ["platine", "Platine, palladium", "diamond", { saisie: "quantite", risque: 4 }],
  ], { nature: "variable" }),
  ...c("projets", "annees", 5, [
    ["crowdfunding-immo", "Crowdfunding immobilier", "building"], ["crowdlending", "Prêt à des entreprises (crowdlending)", "hand-coins"], ["crowdequity", "Parts de start-up", "rocket"], ["parts-societe", "Parts de ma société", "briefcase", { risque: 4 }],
    ["compte-courant-associe", "Compte courant d’associé", "handshake", { risque: 4 }], ["private-equity", "Private equity (non coté)", "trending-up"], ["obligations-non-cotees", "Obligations non cotées", "scroll-text"], ["stock-options", "Actions gratuites, BSPCE", "award"], ["pret-proche", "Prêt à un proche", "users", { risque: 3 }],
  ], { nature: "peu-liquide" }),
  ...c("immobilier", "annees", 3, [
    ["residence", "Résidence principale", "house", { financier: false }], ["secondaire", "Résidence secondaire", "tent-tree", { financier: false }], ["locatif", "Appartement ou maison en location", "key-round", { financier: false }],
    ["parking", "Parking, box, cave", "car", { financier: false }], ["terrain", "Terrain", "land-plot", { financier: false }], ["foret", "Forêt, vigne, terres", "trees", { financier: false }], ["commerce", "Local commercial", "store", { financier: false }],
    ["scpi", "SCPI", "building-2"], ["sci", "Parts de SCI", "users", { financier: false }], ["opci", "OPCI", "layers"], ["nue-propriete", "Nue-propriété, usufruit", "scissors", { financier: false }], ["viager", "Viager", "hourglass", { financier: false }], ["fractionne", "Immobilier fractionné", "blocks"],
  ], { nature: "peu-liquide" }),
  ...c("retraite", "annees", 3, [
    ["per", "PER individuel", "palmtree"], ["per-entreprise", "PER d’entreprise", "briefcase"], ["pee", "PEE", "gift"], ["perco", "PERCO", "sunset"], ["madelin", "Madelin, PERP", "file-text"], ["prefon", "Autre contrat retraite", "archive"],
  ], { nature: "variable", contrat: true }),
  ...c("crypto", "immediate", 5, [
    ["bitcoin", "Bitcoin", "bitcoin", { saisie: "quantite" }], ["ethereum", "Ethereum", "diamond", { saisie: "quantite" }], ["stablecoin", "Stablecoin", "circle-dollar-sign", { saisie: "quantite", risque: 3 }], ["altcoin", "Autre crypto", "coins", { saisie: "quantite" }], ["staking", "Staking", "lock", { saisie: "quantite" }], ["nft", "NFT", "image"],
  ], { nature: "variable" }),
  ...c("objets", "annees", 0, [
    ["voiture", "Voiture", "car"], ["moto", "Moto, scooter, vélo", "bike"], ["bateau", "Bateau, camping-car", "sailboat"], ["montre", "Montre", "watch"], ["bijoux", "Bijoux", "gem"], ["art", "Œuvre d’art", "palette"], ["vin", "Vins et spiritueux", "wine"],
    ["mode", "Sac, basket, mode", "shopping-bag"], ["collection", "Cartes, jouets, collection", "sparkles"], ["musique", "Instrument de musique", "music"], ["meubles", "Meubles, antiquités", "armchair"], ["materiel", "Matériel, outillage", "wrench"], ["droits", "Droits d’auteur, brevet, site web", "copyright"], ["creance", "On me doit de l’argent", "hand-coins"], ["autre", "Autre bien", "package"],
  ], { financier: false, nature: "usage" }),
  ...c("dettes", null, 0, [
    ["credit-immo", "Crédit immobilier", "house"], ["credit-conso", "Crédit conso", "credit-card"], ["credit-auto", "Crédit auto, LOA", "car"], ["credit-etudiant", "Prêt étudiant", "graduation-cap"], ["revolving", "Crédit renouvelable", "refresh-cw"], ["decouvert", "Découvert", "wallet"], ["pret-familial", "Prêt familial", "users"], ["impots-dus", "Impôts à payer", "landmark"], ["autre-dette", "Autre dette", "receipt"],
  ], { dette: true, financier: false }),
];

export const ENVELOPPES = [
  { id: "pea", nom: "PEA" }, { id: "cto", nom: "Compte-titres" }, { id: "assurance-vie", nom: "Assurance vie" }, { id: "per", nom: "PER" }, { id: "livret", nom: "Livret" },
  { id: "crypto", nom: "Compte crypto" }, { id: "crowdfunding", nom: "Crowdfunding" }, { id: "scpi", nom: "SCPI en direct" }, { id: "metaux", nom: "Métaux précieux" }, { id: "private-equity", nom: "Private equity" }, { id: "autre", nom: "Autre" },
];

// Suggestions en un geste pour les étapes du mois.
// Nom, icône, et montant par mois en euros au-delà duquel on demande « c'est bien ça ? ». Seuil très large, jamais affiché.
export const IDEES = {
  charges: [["Loyer", "house", 3000], ["Crédit immobilier", "house", 4000], ["Électricité, gaz", "zap", 500], ["Eau", "droplets", 200], ["Internet", "wifi", 100], ["Téléphone", "smartphone", 150], ["Assurance logement", "shield", 150], ["Assurance auto", "car", 300], ["Mutuelle", "heart-pulse", 400], ["Crédit auto", "car", 1200], ["Crédit conso", "credit-card", 1500], ["Transports (abonnement)", "train-front", 300], ["Streaming", "tv", 100], ["Garde d’enfant", "baby", 2000], ["Cantine", "utensils", 400], ["Impôts", "landmark", 3000], ["Taxe foncière", "landmark", 5000], ["Pension versée", "users", 1500], ["Sport", "dumbbell", 200], ["Charges de copropriété", "building", 1000], ["Frais bancaires", "landmark", 100]],
  depenses: [["Courses", "shopping-cart", 1500], ["Restaurant", "utensils", 800], ["Essence", "fuel", 600], ["Transport", "train-front", 500], ["Santé", "heart-pulse", 600], ["Vêtements", "shirt", 800], ["Loisirs", "ticket", 800], ["Enfants", "baby", 1000], ["Animaux", "paw-print", 400], ["Maison", "sofa", 2000], ["Beauté", "scissors", 400], ["Cadeaux", "gift", 1000], ["Vacances", "plane", 5000], ["Tabac", "cigarette", 600], ["Café, bar", "coffee", 400], ["Voiture", "wrench", 2000], ["Culture", "book-open", 400], ["Impôts ponctuels", "landmark"]],
  revenus: [["Salaire", "banknote", 10000], ["Prime", "sparkles"], ["Argent de poche", "hand-coins"], ["CAF", "baby", 2500], ["Chômage", "briefcase", 7000], ["Retraite", "palmtree", 8000], ["Pension reçue", "users", 5000], ["Loyer perçu", "key-round", 10000], ["Activité indépendante", "store"], ["Bourse d’études", "graduation-cap", 1500], ["Remboursement", "refresh-cw"], ["Vente d’occasion", "shopping-bag"]],
};
export const DEPENSES_DEPART = [["Courses", "shopping-cart"], ["Restaurant", "utensils"], ["Essence", "fuel"], ["Transport", "train-front"], ["Autres dépenses", "package"]];
// Le nom français d'une icône, pour le lecteur d'écran.
const NOMS_ICONES = { ...Object.fromEntries([...IDEES.charges, ...IDEES.depenses].reverse().map(([n, i]) => [i, n])), package: "Autre", tag: "Étiquette", music: "Musique", dumbbell: "Sport", wine: "Sorties", store: "Boutique", bike: "Vélo", "graduation-cap": "Études", house: "Maison", heart: "Cœur", laptop: "Ordinateur", sailboat: "Bateau", umbrella: "Parapluie", gift: "Cadeau", car: "Voiture", baby: "Enfant", plane: "Voyage" };
export const nomIcone = (i) => NOMS_ICONES[i] || "Icône";
