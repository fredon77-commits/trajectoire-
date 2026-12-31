// Un seul chemin : trois niveaux (contenu/lecons.js), huit paliers, et un grade par palier. Autour, facultatif : des quêtes pour découvrir le site, et un coffre à trois clés. Les comptes sont dans calculs/niveaux.js.
// Rien ne se gagne pour acheter, vendre, verser plus, posséder plus, importer un relevé, inviter quelqu'un ou laisser un avis.
/** On part Mousse, puis chaque palier donne son grade, toujours le même : le premier palier franchi fait un Matelot, le dernier un Amiral. */
export const GRADES = [
  { nom: "Mousse", icone: "life-buoy", dit: "Tu montes à bord." },
  { nom: "Matelot", icone: "anchor", dit: "Tu connais déjà ton bateau." },
  { nom: "Gabier", icone: "telescope", dit: "Tu vois plus loin que la fin du mois." },
  { nom: "Timonier", icone: "ship-wheel", dit: "Tu tiens la barre de ton budget." },
  { nom: "Bosco", icone: "ship", dit: "Tu connais chaque cordage." },
  { nom: "Second", icone: "map", dit: "Tu sais quoi faire quand le vent tourne." },
  { nom: "Capitaine", icone: "compass", dit: "Tu choisis ton cap." },
  { nom: "Commodore", icone: "sailboat", dit: "Tu mènes plusieurs navires à la fois." },
  { nom: "Amiral", icone: "crown", dit: "Tu navigues à ta façon, et ça se voit." },
];
/** Le coffre de Pépite : trois clés l'ouvrent, et il contient deux mois du parcours complet. Apprendre, découvrir, revenir : on peut les gagner toutes sans rien acheter. */
export const MOIS_OFFERTS = 2;
export const CLES = [
  { id: "savoir", nom: "La clé du savoir", dit: "Franchis 3 paliers", sur: 3, icone: "book-open", mot: ["palier", "paliers"] },
  { id: "curiosite", nom: "La clé de la curiosité", dit: "Réussis 6 quêtes", sur: 6, icone: "telescope", mot: ["quête", "quêtes"] },
  { id: "constance", nom: "La clé de la constance", dit: "Viens à bord 7 jours, même pas à la suite", sur: 7, icone: "calendar-days", mot: ["jour", "jours"] },
];

/** Le rôle ne change qu'une chose : les quêtes proposées en premier. */
export const ROLES = [
  { id: "vigie", nom: "La vigie", icone: "telescope", dit: "Je veux voir venir la fin du mois." },
  { id: "cuistot", nom: "Le cuistot", icone: "chef-hat", dit: "Je veux dépenser mieux, sans me priver." },
  { id: "cartographe", nom: "Le cartographe", icone: "compass", dit: "Je veux comprendre comment ça marche." },
  { id: "gardien", nom: "Le gardien de phare", icone: "lighthouse", dit: "Je veux parer aux imprévus." },
];

/** Les pages qui comptent comme une escale, la première fois qu'on les ouvre. */
export const ESCALES = ["mes-abos", "bilan", "recherche", "scan", "baguette", "aide", "impots", "simuler", "frais", "fiscalite", "mes-chiffres", "boussole", "revoir"];

// Une quête fait découvrir un outil, une seule fois. Ce que demandent déjà les paliers (générer, noter, le matelas, la démo) n'est pas redit ici.
// cachee : plus proposée, mais gardée si elle est déjà faite. de : le parcours à partir duquel elle existe (0 budget, 1 épargne, 2 patrimoine). a : [action, données].
export const QUETES = [
  { id: "role", nom: "Choisis ton rôle à bord", dit: "Il décide des quêtes que je te propose.", icone: "ship-wheel", roles: [], a: ["roles", {}] },
  { id: "dates", nom: "Donne un jour à trois charges", dit: "Je sais alors ce qui doit encore partir.", icone: "clock", roles: ["vigie"], a: ["etape", { v: "charges" }] },
  { id: "abos", nom: "Passe tes abonnements en revue", dit: "Tu gardes ou tu arrêtes ? Une première réponse suffit.", icone: "repeat", roles: ["cuistot"], a: ["aller", { v: "mes-abos" }] },
  { id: "bilan", nom: "Fais le point en un écran", dit: "Tout est dans ton Bilan.", icone: "scale", roles: ["vigie"], a: ["aller", { v: "bilan", racine: 1 }] },
  { id: "mes-chiffres", nom: "Regarde où va ton argent", dit: "Tes mois, tes habitudes, tes endroits.", icone: "chart-column", roles: ["vigie", "cuistot"], a: ["aller", { v: "mes-chiffres" }] },
  { id: "scan", nom: "Passe un scan", dit: "Il cherche les doublons et les oublis.", icone: "scan-line", roles: ["gardien"], a: ["scan", {}] },
  { id: "baguette", nom: "Rencontre la baguette magique", dit: "Ton IA remplit, toi tu valides.", icone: "wand-sparkles", roles: ["cuistot", "vigie"], a: ["baguette", {}] },
  { id: "recherche", nom: "Essaie la loupe", dit: "Un mot, et tu trouves tout.", icone: "search", roles: ["cartographe"], cachee: 1, a: ["aller", { v: "recherche" }] },
  { id: "boussole", nom: "Réveille ta boussole des prix", dit: "Dis-lui un prix d’avant : tu avances ou tu recules ?", icone: "signpost", roles: ["vigie", "cartographe"], a: ["aller", { v: "boussole" }] },
  { id: "revoir", nom: "Revois une charge", dit: "Touche une charge : voir ce qui se fait ailleurs ne t’engage à rien.", icone: "scale", roles: ["cuistot", "gardien"], a: ["aller", { v: "revoir" }] },
  { id: "sauver", nom: "Fais une sauvegarde", dit: "Un fichier à garder en lieu sûr.", icone: "download", roles: ["gardien"], a: ["sauver", {}] },
  { id: "aide", nom: "Pioche dans les questions fréquentes", dit: "Il y a sûrement la tienne.", icone: "circle-question-mark", roles: ["cartographe"], cachee: 1, a: ["aller", { v: "aide" }] },
  { id: "impots", nom: "Ouvre « Mes impôts »", dit: "Ta tranche, tes cases, les dates.", icone: "landmark", roles: ["cartographe", "gardien"], a: ["aller", { v: "impots" }] },
  { id: "frais", nom: "Regarde tes frais", dit: "Par contrat, et au total.", icone: "badge-percent", roles: ["gardien", "cuistot"], de: 2, a: ["aller", { v: "frais" }] },
  { id: "quiz", nom: "Réponds à trois questions d’impôt", dit: "Elles sont en bas de chaque règle.", icone: "lightbulb", roles: ["cartographe"], de: 2, a: ["fiscalite", {}] },
];
