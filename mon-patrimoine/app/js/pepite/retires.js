// Ce que l'appli ne fait pas, ou ne fait plus : elle le dit simplement, sans renvoyer vers un écran qui n'existe pas. Une question de connaissance (« c'est quoi l'inflation ? ») garde sa réponse.
// retire(phrase, riche) -> une clé d'ABSENTS | null. L'action « impossible » écrit la phrase (actions.js).
import { nu } from "./mots.js";

export const ABSENTS = {
  bouclier: "Il n’y a pas de bouclier dans l’appli : je ne calcule pas la part de ta mise déjà récupérée. Je peux te dire ce que tes placements ont gagné depuis l’achat.",
  frais: "Je ne calcule pas les frais de tes placements. Tu les trouves chez ton courtier, ta banque ou ton assureur.",
  comparateur: "L’appli ne compare pas les banques, les courtiers ni leurs tarifs.",
  projets: "L’appli ne suit pas de projets. Donne-moi la somme et la date, par exemple « mets un objectif de 900 euros pour juin » : je calcule combien mettre chaque mois.",
  capital: "Je ne calcule pas combien de temps ton capital te ferait vivre.",
  prix: "Je ne calcule pas l’effet de la hausse des prix sur ton argent.",
  equilibre: "L’appli ne fait pas de rééquilibrage, et je ne dis pas quoi acheter ou vendre. Je peux te montrer comment ton argent est réparti.",
  meteo: "Il n’y a pas de météo du patrimoine dans l’appli. Je peux te dire combien tu possèdes, et ce que tes placements ont gagné.",
  voix: "Je réponds à l’écrit. Si un micro s’affiche à côté du champ, il sert à dicter ta phrase.",
  jour: "Je ne suis pas tes placements au jour le jour. Demande-moi sur un mois, sur un an, ou depuis l’achat.",
};
/** Ce qu'elle propose à la place ne se dit que là où c'est vrai : sans parcours patrimoine, il n'y a ni placement ni répartition. */
export const absent = (cle, parcours) => (parcours === "patrimoine" ? ABSENTS[cle] : ABSENTS[cle].replace(/ (?:Je peux te |Demande-moi sur ).*$/, ""));
const SAVOIR = /\b(?:c est quoi|ca veut dire|veut dire|signifie|definition|pourquoi|difference|a quoi (?:ca )?sert|explique\w*|faut il|dois je|doit on|risque\w*)\b/, SIENS = "(?:mon|ma|mes|notre|nos)";
const VOIR = /^(?:(?:et|alors|pepite|stp|svp|tu|je|on|peux|veux|voudrais|ouvre\w*|montre\w*|affiche\w*|voir|vois|va|aller|donne\w*|calcule\w*|lance\w*|trouve\w*|ou|est|sont|quel|quelle|moi|me|a|sur|dans|la|le|les|l|mon|ma|mes|un|une|du|de|des|d|page|ecran|outil|simulateur|il|y|en|c|se) )*/;
const R = [
  ["bouclier", (s) => (/\bbouclier\b(?! (?:tarifaire|social|fiscal|sanitaire|anti|energ\w*|loyers?|thermique|des? (?:prix|tarifs?|loyers?|energ\w*|l energ\w*)))/.test(s) && !/\b(?:etat|gouvernement|electricite|gaz|energie|loyers?)\b/.test(s)) || (/\brecuper\w*\b/.test(s) && /\b(?:ma|la|mes) mises?\b/.test(s))],
  ["voix", (s) => /^(?:(?:tu|peux|pepite|stp|est ce que|tu peux) )*(?:parle|parler|reponds|repondre|repond|lis|lire|dis|cause|causer)(?: (?:moi|me|ta reponse|tes reponses|ca|le|la))* (?:a haute voix|a voix haute|a l oral|en vocal|avec (?:ta|une) voix|de vive voix)$|^(?:(?:tu peux|peux tu|est ce que tu peux|stp) )*(?:me )?(?:lis|lire)(?: moi)? (?:l |cet |mon )?ecran(?: stp| svp)?$|^(?:(?:tu peux|peux tu|stp) )*parler?(?: un peu)?(?: plus fort)?(?: \?)?$|^(?:j|je t|je n|on t) ?entends? (?:pas|rien)(?: du tout)?$|^(?:parle(?: moi)?|chut|silence|muet|(?:lis|lire) (?:moi )?(?:ta|la|tes|les) reponses?|arrete de parler)$|^(?:(?:tu peux|peux tu|stp) )*(?:coup\w*|arret\w*|desactiv\w*|enlev\w*|remet\w*|activ\w*|met\w*|allum\w*|baiss\w*|mont\w*) (?:moi )?(?:la|ta|le|ton) (?:voix|son)$/.test(s)],
  ["comparateur", (s) => /\bcomparateurs?\b/.test(s) && !/\b(?:assurances?|mutuelles?|energie|electricite|gaz|forfaits?|internet|credits?|prets?|prix|courses|voyages?|vols?|hotels?)\b/.test(s)],
  ["meteo", (s) => /\bmeteo\b/.test(s) && /\b(?:patrimoine|portefeuille|placements?|argent|finances?|bourse)\b/.test(s)],
  ["prix", (s) => !SAVOIR.test(s) && (/^effets? (?:des|de la hausse des) prix\b/.test(s.replace(VOIR, "")) || /\bsimul\w* (?:l |une |d )?(?:inflation|hausse des prix)\b/.test(s))],
  ["capital", (s) => new RegExp(`\\bvivre (?:de|sur|avec) ${SIENS} (?:capital|rentes?|placements?|patrimoine|interets|dividendes)\\b`).test(s)],
  ["equilibre", (s) => /\breequilibr\w*\b/.test(s) && !SAVOIR.test(s)],
  ["projets", (s) => /^(?:pepite |stp )*(?:ajoute|rajoute|cree|note|enregistre|mets)\w* (?:moi )?(?:un |mon |ce )?(?:nouveau |nouvel )?(?:projet|objectif)\b/.test(s) && !/\bd ici\b|\b(?:pour|en|avant) (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|noel|l ete|\d)|\bdans \d/.test(s)],
  ["frais", (s, riche) => riche && /\bfrais\b/.test(s) && !/\d/.test(s) && !SAVOIR.test(s) && new RegExp(`\\b${SIENS} (?:placements?|pea|cto|compte titres?|per|assurances? vie|portefeuille|etfs?|fonds|scpi|investissements?)\\b`).test(s) && !/\b(?:vendre|vends|succession|sortir|sortie|retrait|transfer\w*|change\w*|normal|trop|donn\w*|herit\w*)\b/.test(s)],
];
export function retire(phrase, riche = true) { const s = nu(phrase); return s.split(" ").length > 16 ? null : R.find(([, lit]) => lit(s, riche))?.[0] ?? null; }
