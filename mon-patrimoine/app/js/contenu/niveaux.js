// Les niveaux, les quêtes et les rôles : un jeu facultatif autour de ce que la personne apprend et découvre. Les comptes sont dans calculs/niveaux.js.
// Aucun mille pour acheter, vendre, verser plus, posséder plus, importer un relevé, inviter quelqu'un ou laisser un avis.
export const GRADES = [
  { nom: "Mousse", des: 0, icone: "life-buoy", dit: "Tu montes à bord." },
  { nom: "Matelot", des: 75, icone: "anchor", dit: "Tu connais déjà ton bateau." },
  { nom: "Gabier", des: 200, icone: "telescope", dit: "Tu vois plus loin que la fin du mois." },
  { nom: "Timonier", des: 400, icone: "ship-wheel", dit: "Tu tiens la barre de ton budget." },
  { nom: "Bosco", des: 700, icone: "ship", dit: "Tu connais chaque cordage." },
  { nom: "Second", des: 1100, icone: "map", dit: "Tu sais quoi faire quand le vent tourne." },
  { nom: "Capitaine", des: 1600, icone: "compass", dit: "Tu choisis ton cap." },
  { nom: "Amiral", des: 2200, icone: "crown", dit: "Tu navigues à ta façon, et ça se voit." },
];
/** Le coffre de Pépite : trois clés l'ouvrent, et il contient deux mois du parcours complet. On peut les gagner toutes sans rien acheter. */
export const CADEAU = 5, MOIS_OFFERTS = 2;
export const CLES = [
  { id: "savoir", nom: "La clé du savoir", dit: "Réponds juste à 10 leçons", sur: 10, icone: "book-open" },
  { id: "constance", nom: "La clé de la constance", dit: "Viens à bord 7 jours, même pas à la suite", sur: 7, icone: "calendar-days" },
  { id: "grade", nom: "La clé du niveau", dit: `Atteins le niveau ${CADEAU}, ${GRADES[CADEAU - 1].nom}`, sur: CADEAU, icone: GRADES[CADEAU - 1].icone },
];

/** Ce qui rapporte des milles. d : dit à la personne. */
export const MILLES = {
  lecon: { n: 20, d: "Ta première leçon du jour" }, encore: { n: 5, d: "Chaque leçon de plus le même jour" }, palier: { n: 50, d: "Les cinq leçons d’un palier" }, geste: { n: 30, d: "Un petit geste fait" },
  quete: { n: 15, d: "Une quête réussie" }, mois: { n: 50, d: "Un mois généré" }, jour: { n: 5, d: "Un jour où tu notes une dépense, dix par mois au plus" }, quiz: { n: 10, d: "Une question d’impôt, juste ou pas", de: 2 },
};
export const JOURS_PAR_MOIS = 10;

/** Le rôle ne change qu'une chose : les quêtes proposées en premier. */
export const ROLES = [
  { id: "vigie", nom: "La vigie", icone: "telescope", dit: "Je veux voir venir la fin du mois." },
  { id: "cuistot", nom: "Le cuistot", icone: "chef-hat", dit: "Je veux dépenser mieux, sans me priver." },
  { id: "cartographe", nom: "Le cartographe", icone: "compass", dit: "Je veux comprendre comment ça marche." },
  { id: "gardien", nom: "Le gardien de phare", icone: "lighthouse", dit: "Je veux parer aux imprévus." },
];

/** Les pages qui comptent comme une escale, la première fois qu'on les ouvre. */
export const ESCALES = ["mes-abos", "bilan", "recherche", "scan", "baguette", "aide", "impots", "simuler", "frais", "fiscalite", "mes-chiffres"];

// Une quête ne se fait qu'une fois. cachee : plus proposée, mais gardée si elle est déjà faite. de : le parcours à partir duquel elle existe (0 budget, 1 épargne, 2 patrimoine). jusqu : le dernier. a : [action, données].
export const QUETES = [
  { id: "mois", nom: "Génère ton mois", dit: "Remplis tes étapes, puis touche Générer.", icone: "calendar-days", roles: ["vigie", "gardien"], a: ["aller", { v: "mois", racine: 1 }] },
  { id: "role", nom: "Choisis ton rôle à bord", dit: "Il décide des quêtes que je te propose.", icone: "ship-wheel", roles: [], a: ["roles", {}] },
  { id: "dates", nom: "Donne un jour à trois charges", dit: "Je sais alors ce qui doit encore partir.", icone: "clock", roles: ["vigie"], a: ["etape", { v: "charges" }] },
  { id: "cinq", nom: "Note cinq jours à la main", dit: "Sans relevé, et pas forcément à la suite.", icone: "notebook-pen", roles: ["vigie", "cuistot"], a: ["op-neuve", {}] },
  { id: "lecons", nom: "Lis trois leçons", dit: "Une minute chacune.", icone: "book-open", roles: ["cartographe"], a: ["lecon-suivante", {}] },
  { id: "abos", nom: "Passe tes abonnements en revue", dit: "On en oublie souvent un.", icone: "repeat", roles: ["cuistot"], a: ["aller", { v: "mes-abos" }] },
  { id: "geste", nom: "Fais un petit geste", dit: "Choisis-en un dans une leçon.", icone: "leaf", roles: ["cuistot"], a: ["lecon", { v: "abonnements" }] },
  { id: "bilan", nom: "Fais le point en un écran", dit: "Tout est dans ton Bilan.", icone: "scale", roles: ["vigie"], a: ["aller", { v: "bilan", racine: 1 }] },
  { id: "mes-chiffres", nom: "Regarde où va ton argent", dit: "Tes mois, tes habitudes, tes endroits.", icone: "chart-column", roles: ["vigie", "cuistot"], a: ["aller", { v: "mes-chiffres" }] },
  { id: "scan", nom: "Passe un scan", dit: "Il cherche les doublons et les oublis.", icone: "scan-line", roles: ["gardien"], a: ["scan", {}] },
  { id: "baguette", nom: "Rencontre la baguette magique", dit: "Ton IA remplit, toi tu valides.", icone: "wand-sparkles", roles: ["cuistot", "vigie"], a: ["baguette", {}] },
  { id: "recherche", nom: "Essaie la loupe", dit: "Un mot, et tu trouves tout.", icone: "search", roles: ["cartographe"], cachee: 1, a: ["aller", { v: "recherche" }] },
  { id: "matelas", nom: "Choisis ton matelas", dit: "La somme que tu gardes toujours sur ton compte.", icone: "shield-check", roles: ["gardien"], de: 1, a: ["etape", { v: "matelas" }] },
  { id: "sauver", nom: "Fais une sauvegarde", dit: "Un fichier à garder en lieu sûr.", icone: "download", roles: ["gardien"], a: ["sauver", {}] },
  { id: "aide", nom: "Pioche dans les questions fréquentes", dit: "Il y a sûrement la tienne.", icone: "circle-question-mark", roles: ["cartographe"], cachee: 1, a: ["aller", { v: "aide" }] },
  { id: "impots", nom: "Ouvre « Mes impôts »", dit: "Ta tranche, tes cases, les dates.", icone: "landmark", roles: ["cartographe", "gardien"], a: ["aller", { v: "impots" }] },
  { id: "palier", nom: "Finis les leçons d’un palier", dit: "Cinq leçons, à ton rythme.", icone: "graduation-cap", roles: ["cartographe"], a: ["lecon-suivante", {}] },
  { id: "gestes", nom: "Fais trois petits gestes", dit: "Un par semaine, c’est très bien.", icone: "leaf", roles: ["cuistot", "gardien"], a: ["lecon", { v: "deux-jours" }] },
  { id: "demo", nom: "Visite la démo du patrimoine", dit: "Chiffres inventés, rien à payer.", icone: "play", roles: ["cartographe"], jusqu: 1, a: ["lancer-demo", {}] },
  { id: "simuler", nom: "Fais une simulation", dit: "Brut, impôt estimé et net.", icone: "chart-line", roles: ["cartographe"], de: 2, a: ["aller", { v: "simuler", racine: 1 }] },
  { id: "frais", nom: "Regarde tes frais", dit: "Par contrat, et au total.", icone: "badge-percent", roles: ["gardien", "cuistot"], de: 2, a: ["aller", { v: "frais" }] },
  { id: "fiscalite", nom: "Ouvre « Ma fiscalité »", dit: "L’impôt possible de chaque portefeuille.", icone: "receipt", roles: ["cartographe", "gardien"], de: 2, a: ["fiscalite", {}] },
  { id: "quiz", nom: "Réponds à trois questions d’impôt", dit: "Elles sont en bas de chaque règle.", icone: "lightbulb", roles: ["cartographe"], de: 2, a: ["fiscalite", {}] },
];
