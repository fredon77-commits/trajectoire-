// Les règles d'impôt qui dépendent de l'année, de la durée ou de la famille. Les taux simples (31,4 %, 18,6 %, 17,2 %…) sont dans taux.js.
// Relues le 30 décembre 2026. vote : adopté par le Parlement le 18 décembre 2026, pas encore publié : le site le dit à côté du chiffre.
// Tout est en euros et en pourcentages, comme sur les pages officielles.
const SP = "https://www.service-public.gouv.fr/particuliers/vosdroits/", IMPOTS = "https://www.impots.gouv.fr/", BOFIP = "https://bofip.impots.gouv.fr/bofip/", ECO = "https://www.economie.gouv.fr/particuliers/";
export const RELU = "2026-12-30";

/** L'impôt sur le revenu, par année de revenus. tranches : [jusqu'à, taux], par part. */
export const REVENU = {
  2025: {
    vote: false, tranches: [[11600, 0], [29579, 11], [84577, 30], [181917, 41], [null, 45]], demiPart: 1807, premierIsole: 4262, seulEleve: 1079,
    decote: { seul: 897, couple: 1483, taux: 45.25 }, salaires: { taux: 10, minimum: 509, maximum: 14555 }, pensions: { taux: 10, minimum: 454, maximum: 4439 },
    age: { des: 65, montants: [[17670, 2822], [28430, 1411]] }, source: `${SP}F1419`,
  },
  2026: {
    vote: true, tranches: [[11855, 0], [30230, 11], [86438, 30], [185919, 41], [null, 45]], demiPart: 1847, premierIsole: 4356, seulEleve: 1103,
    decote: { seul: 915, couple: 1513, taux: 45.25 }, salaires: { taux: 10, minimum: 509, maximum: 14555 }, pensions: { taux: 10, minimum: 454, maximum: 1000, ancien: 4439 }, // ancien : gardé un an par les foyers qui avaient déjà une pension en 2025 et aucun impôt sur 2025
    age: { des: 65, montants: [[17670, 2822], [28430, 1411]] }, source: `${SP}F1419`,
  },
};
export const DERNIER_BAREME = 2026, RECOUVREMENT = 61;
/** Le barème d'une année. Celui d'une année à venir n'existe pas encore : le dernier connu le remplace, et repris le dit. */
export const revenuDe = (annee) => (REVENU[annee] ? { ...REVENU[annee], annee, repris: false } : { ...REVENU[annee < 2025 ? 2025 : DERNIER_BAREME], annee, repris: true });

/** Garde d'un enfant de moins de 6 ans et emploi à domicile : la moitié de ce qui est payé, dans ces limites. */
export const CREDITS = { taux: 50, garde: 3500, gardeAlternee: 1750, domicile: 12000, parEnfant: 1500, domicileMax: 15000, source: `${IMPOTS}www2/fichiers/documentation/brochure/ir_2026/pdf_som/13-RICI_2042_237a256.pdf` };

/** À son compte. abattement : ce que l'administration enlève en micro-entreprise, jamais moins de 305 €. libere : le versement libératoire, payé avec les cotisations. max : au-delà deux ans de suite, plus de micro. cases : première puis deuxième personne, 2042 C PRO. */
export const ABATTEMENT_MINI = 305, METIERS = {
  vente: { nom: "Vente", dit: "Commerce, restauration, fabrication pour vendre", abattement: 71, libere: 1, max: { 2025: 188700, 2026: 203100 }, cases: { micro: ["5KO", "5LO"], libere: ["5TA", "5UA"], reel: ["5KC", "5LC"] } },
  services: { nom: "Services", dit: "Artisan, dépannage, coiffure, transport", abattement: 50, libere: 1.7, max: { 2025: 77700, 2026: 83600 }, cases: { micro: ["5KP", "5LP"], libere: ["5TB", "5UB"], reel: ["5KC", "5LC"] } },
  liberal: { nom: "Libéral", dit: "Conseil, soin, cours, création", abattement: 34, libere: 2.2, max: { 2025: 77700, 2026: 83600 }, cases: { micro: ["5HQ", "5IQ"], libere: ["5TE", "5UE"], reel: ["5QC", "5RC"] } },
}, REGIMES = { micro: "Micro-entreprise", libere: "Micro, versement libératoire", reel: "Au réel" };
/** Micro-entreprise : la part de ce qui est encaissé qui va à l’Urssaf, en %, hors formation et hors Acre. Fiche officielle « vérifiée le 1er janvier 2026 », relue le 31 décembre 2026. */
export const URSSAF_MICRO = { annee: 2026, vente: 12.3, services: 21.2, liberal: 25.6, cipav: 23.2, source: "https://entreprendre.service-public.gouv.fr/vosdroits/F36232" };
/** Sans TVA : [jusqu’à, limite majorée], en euros encaissés dans l’année. */
export const TVA_MICRO = { vente: [85000, 93500], services: [37500, 41250], liberal: [37500, 41250], source: "https://entreprendre.service-public.gouv.fr/vosdroits/F21746" };
export const SOURCE_COMPTE = "https://entreprendre.service-public.gouv.fr/vosdroits/F23267";

/** La vente d'un logement, d'un terrain ou de parts : abattements selon les années pleines, surtaxe, forfaits. */
export const IMMO = {
  impot: 19, sociaux: 17.2, fraisForfait: 7.5, travauxForfait: 15, travauxApres: 5, petitPrix: 15000, source: `${IMPOTS}sites/default/files/formulaires/2048-imm/2026/2048-imm_5458.pdf`,
  // Surtaxe sur tout le gain imposable à l'impôt : [jusqu'à, taux, part de l'écart au plafond de la bande à retirer].
  surtaxe: [[50000, 0, 0], [60000, 2, 1 / 20], [100000, 2, 0], [110000, 3, 1 / 10], [150000, 3, 0], [160000, 4, 0.15], [200000, 4, 0], [210000, 5, 0.2], [250000, 5, 0], [260000, 6, 0.25], [null, 6, 0]],
};
/** Or, argent, platine : 11,5 % du prix (taux.js), ou l'impôt sur le gain avec une facture. Les autres biens : seuil de 5 000 €, puis la règle de leur famille. */
export const MEUBLES = { impot: 19, sociaux: 17.2, parAn: 5, apres: 2, precieux: 6.5, exonere: 22, source: `${ECO}impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/vente-dobjets-precieux-quelle`, sourceMeubles: `${BOFIP}4151-PGP.html/identifiant=BOI-RPPM-PVBMC-20-10-20181231` };

/** Où lire la règle, page officielle par page officielle. */
export const SOURCES = {
  cto: `${IMPOTS}www2/fichiers/documentation/brochure/ir_2026/pdf_som/09-plus_values_137a156.pdf`, pertes: `${IMPOTS}particulier/questions/j-ai-realise-une-moins-value-mobiliere-comment-est-elle-prise-en-compte`, pea: `${SP}F2385`,
  av: `${ECO}gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quelle-est-la-fiscalite-de-lassurance-vie`, per: `${SP}F36526`, crypto: `${IMPOTS}particulier/questions/comment-declarer-les-plus-ou-moins-values-sur-cessions-dactifs-numeriques`,
  immo: `${SP}F10864`, metaux: MEUBLES.source, objets: MEUBLES.sourceMeubles, salariale: `${ECO}gerer-mon-argent/gerer-mon-budget-et-mon-epargne/plan-depargne-entreprise-pee-comment-ca-marche`,
  livrets: `${ECO}gerer-mon-argent/gerer-mon-budget-et-mon-epargne/tout-savoir-sur-les-produits-depargne`, interets: `${ECO}gerer-mon-argent/gerer-mon-budget-et-mon-epargne/le-livret-depargne-bancaire-comment-ca-marche`, foyer: `${SP}F2705`,
};
