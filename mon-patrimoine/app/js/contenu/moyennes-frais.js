// Les frais moyens en France, tels que l'AMF les écrit. Les mêmes pour tout le monde : jamais comparés aux frais d'une personne.
// t : en % par an. an : l'année du chiffre. ou : le territoire, quand ce n'est pas la France. Chaque chiffre a été lu dans le document en lien, le 28 décembre 2026.
const LETTRE = { url: "https://www.amf-france.org/sites/institutionnel/files/private/2026-04/loe-65_1.pdf", nom: "AMF, Lettre de l’Observatoire de l’épargne, avril 2026" }, NON_COTE = { url: "https://www.amf-france.org/sites/institutionnel/files/private/2025-01/publication_performance_fonds_actifs_non_cotes_retails_012025.pdf", nom: "AMF, étude sur les fonds non cotés, janvier 2025" };
export const MOYENNES = [
  { id: "contrat-av", nom: "Contrat d’assurance vie", dit: "sur les unités de compte, en plus des frais des supports", t: 0.82, an: 2023, src: NON_COTE },
  { id: "garde", nom: "Garde des titres dans une banque de réseau", dit: "PEA ou compte-titres de 60 000 €, 10 lignes d’actions. Plus élevé pour un petit portefeuille, souvent rien en ligne", t: 0.35, an: 2026, src: LETTRE },
  { id: "etf", nom: "ETF d’actions", dit: "les fonds qui suivent un indice, cotés en bourse", t: 0.33, an: 2025, src: LETTRE },
  { id: "indiciel", nom: "Fonds d’actions indiciel, non coté", dit: "il suit aussi un indice", t: 0.75, an: 2025, src: LETTRE },
  { id: "actions", nom: "Fonds d’actions", dit: "tous les fonds d’actions, sans la commission de surperformance", t: 1.32, an: 2025, src: LETTRE },
  { id: "diversifie", nom: "Fonds diversifié", dit: "un mélange d’actions et d’obligations", t: 1.28, an: 2025, src: LETTRE },
  { id: "obligations", nom: "Fonds d’obligations", dit: "moyenne de l’Union européenne", t: 0.81, an: 2024, src: LETTRE },
  { id: "non-cote", nom: "Fonds non coté en assurance vie", dit: "private equity et dette privée. La moitié des fonds sont au-dessus, la moitié au-dessous", t: 2.7, an: 2023, src: NON_COTE },
];
// Ce que l'AMF ne donne pas : on le dit, on n'estime pas.
export const SANS_MOYENNE = "Pour les SCPI, je n’ai pas trouvé de moyenne officielle.";
export const MISES_A_JOUR = "2026-12-28";
