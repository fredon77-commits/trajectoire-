// Ce que l'appli ne fait pas, ou ne fait plus : elle le dit simplement, sans renvoyer vers un écran qui n'existe pas. Une question de connaissance (« c'est quoi l'inflation ? ») garde sa réponse.
// retire(phrase, riche) -> une clé d'ABSENTS ou de MONTRES | null. L'action « impossible » écrit la phrase (actions.js) ; ce qui est dans MONTRES se lit sur la page Patrimoine, et l'action « lire » y répond.
import { nu } from "./mots.js";

export const ABSENTS = {
  frais: "Je ne calcule pas les frais de tes placements. Tu les trouves chez ton courtier, ta banque ou ton assureur.",
  comparateur: "Le site ne compare pas les banques, les courtiers ni leurs tarifs.",
  projets: "Le site ne suit pas de projets. Donne-moi la somme et la date, par exemple « mets un objectif de 900 euros pour juin » : je calcule combien mettre chaque mois.",
  capital: "Je ne devine pas combien de temps ton capital te ferait vivre. Je peux te montrer « Me verser un revenu » : tu écris tes chiffres, et le calcul se fait. Un calcul, pas une promesse.",
  prix: "Je ne calcule pas l’effet de la hausse des prix sur ton argent.",
  equilibre: "Je ne dis pas quoi acheter ou vendre. Je peux te montrer « Répartir » : tu écris les parts que toi tu veux, et tu vois comment un versement t’en rapproche.",
  voix: "Je réponds à l’écrit. Si un micro s’affiche à côté du champ, il sert à dicter ta phrase.",
  jour: "Je n’ai pas de prix assez récents pour te parler d’un jour ou d’une semaine. Demande-moi sur un mois, sur un an, ou depuis l’achat.",
};
export const MONTRES = ["bouclier", "hausses", "repartition"];
/** Ce qu'elle propose à la place ne se dit que là où c'est vrai : sans parcours patrimoine, il n'y a ni placement ni répartition. */
/** Ces deux-là ont leur calcul dans « Simuler » : dans le parcours patrimoine, il s'ouvre avec la réponse. */
export const CALCULS = { capital: "revenu", equilibre: "equilibre" };
export const absent = (cle, parcours) => (parcours === "patrimoine" ? ABSENTS[cle] : ABSENTS[cle].replace(/ (?:Je peux te |Demande-moi sur ).*$/, ""));
const SAVOIR = /\b(?:c est quoi|ca veut dire|veut dire|signifie|definition|pourquoi|difference|a quoi (?:ca )?sert|explique\w*|faut il|dois je|doit on|risque\w*)\b/, SIENS = "(?:mon|ma|mes|notre|nos)";
const VOIR = /^(?:(?:et|alors|pepite|stp|svp|tu|je|on|peux|veux|voudrais|ouvre\w*|montre\w*|affiche\w*|voir|vois|va|aller|donne\w*|calcule\w*|lance\w*|trouve\w*|ou|est|sont|quel|quelle|moi|me|a|sur|dans|la|le|les|l|mon|ma|mes|un|une|du|de|des|d|page|ecran|outil|simulateur|il|y|en|c|se) )*/;
const R = [
  ["bouclier", (s) => (/\bbouclier\b(?! (?:tarifaire|social|fiscal|sanitaire|anti|energ\w*|loyers?|thermique|des? (?:prix|tarifs?|loyers?|energ\w*|l energ\w*)))/.test(s) && !/\b(?:etat|gouvernement|electricite|gaz|energie|loyers?)\b/.test(s)) || (/\brecuper\w*\b/.test(s) && /\b(?:ma|la|mes) mises?\b/.test(s)) || /\bargent deja recupere\b/.test(s)],
  ["voix", (s) => /^(?:(?:tu|peux|pepite|stp|est ce que|tu peux) )*(?:parle|parler|reponds|repondre|repond|lis|lire|dis|cause|causer)(?: (?:moi|me|ta reponse|tes reponses|ca|le|la))* (?:a haute voix|a voix haute|a l oral|en vocal|avec (?:ta|une) voix|de vive voix)$|^(?:(?:tu peux|peux tu|est ce que tu peux|stp) )*(?:me )?(?:lis|lire)(?: moi)? (?:l |cet |mon )?ecran(?: stp| svp)?$|^(?:(?:tu peux|peux tu|stp) )*parler?(?: un peu)?(?: plus fort)?(?: \?)?$|^(?:j|je t|je n|on t) ?entends? (?:pas|rien)(?: du tout)?$|^(?:parle(?: moi)?|chut|silence|muet|(?:lis|lire) (?:moi )?(?:ta|la|tes|les) reponses?|arrete de parler)$|^(?:(?:tu peux|peux tu|stp) )*(?:coup\w*|arret\w*|desactiv\w*|enlev\w*|remet\w*|activ\w*|met\w*|allum\w*|baiss\w*|mont\w*) (?:moi )?(?:la|ta|le|ton) (?:voix|son)$/.test(s)],
  ["comparateur", (s) => /\bcomparateurs?\b/.test(s) && !/\b(?:assurances?|mutuelles?|energie|electricite|gaz|forfaits?|internet|credits?|prets?|prix|courses|voyages?|vols?|hotels?)\b/.test(s)],
  ["hausses", (s) => /\bmeteo\b/.test(s) && /\b(?:patrimoine|portefeuille|placements?|argent|finances?|bourse)\b/.test(s)],
  // « Où est mon argent ? », « qu'est-ce qui baisse ? » : les titres de la page Patrimoine, posés tels quels.
  ["repartition", (s, riche) => riche && /^(?:(?:et|alors|pepite|dis moi|montre moi) )*(?:il )?(?:ou|c est ou) (?:il )?(?:est|sont|se trouve|se trouvent|est range|est place)? ?(?:mon|mes|l|tout mon|tout l) ?(?:argent|sous|economies|epargne)(?: (?:est|se trouve|est range|est place))?(?: (?:exactement|en ce moment|aujourd hui|stp|svp))*$/.test(s)],
  ["hausses", (s, riche) => riche && !SAVOIR.test(s) && /^(?:(?:et|alors|pepite|dis moi|montre moi|montre|voir) )*(?:(?:qu est ce qui|qu est ce que|c est quoi qui|quoi qui|ce qui)|(?:quel\w*|lequel|laquelle|lesquel\w*)(?: (?:est|sont|de|des|mes|mon|ma|parmi|placements?|lignes?|actions?|cryptos?|etfs?|fonds|actifs?|investissements?|le|la|les|qui))*) (?:(?:me |m )?(?:baiss\w*|mont\w*|perd\w*|gagn\w*|descend\w*|chut\w*|grimp\w*)|(?:est|sont) (?:en )?(?:baisse|hausse|rouge|vert|positi\w*|negati\w*|perte|gain)|en (?:baisse|hausse|perte|gain))(?: (?:le plus|chez moi|dans mon patrimoine|dans mes placements|en ce moment|aujourd hui|depuis l achat|mes placements|stp|svp))*$/.test(s)],
  ["prix", (s) => !SAVOIR.test(s) && (/^effets? (?:des|de la hausse des) prix\b/.test(s.replace(VOIR, "")) || /\bsimul\w* (?:l |une |d )?(?:inflation|hausse des prix)\b/.test(s))],
  ["capital", (s) => new RegExp(`\\bvivre (?:de|sur|avec) ${SIENS} (?:capital|rentes?|placements?|patrimoine|interets|dividendes)\\b`).test(s)],
  ["equilibre", (s) => /\breequilibr\w*\b/.test(s) && !SAVOIR.test(s)],
  ["projets", (s) => /^(?:pepite |stp )*(?:ajoute|rajoute|cree|note|enregistre|mets)\w* (?:moi )?(?:un |mon |ce )?(?:nouveau |nouvel )?(?:projet|objectif)\b/.test(s) && !/\bd ici\b|\b(?:pour|en|avant) (?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|noel|l ete|\d)|\bdans \d/.test(s)],
  ["frais", (s, riche) => riche && /\bfrais\b/.test(s) && !/\d/.test(s) && !SAVOIR.test(s) && new RegExp(`\\b${SIENS} (?:placements?|pea|cto|compte titres?|per|assurances? vie|portefeuille|etfs?|fonds|scpi|investissements?)\\b`).test(s) && !/\b(?:vendre|vends|succession|sortir|sortie|retrait|transfer\w*|change\w*|normal|trop|donn\w*|herit\w*)\b/.test(s)],
];
/** « Qu'est-ce qui baisse ? » ne parle que d'un côté. */
export const sensDe = (phrase) => { const s = nu(phrase), bas = /\b(?:bais|perd|pert|descend|chut|rouge|negati)/.test(s), haut = /\b(?:mont|gagn|gain|grimp|hauss|vert|positi)/.test(s); return bas === haut ? {} : { sens: bas ? "moins" : "plus" }; };
export function retire(phrase, riche = true) { const s = nu(phrase); return s.split(" ").length > 16 ? null : R.find(([, lit]) => lit(s, riche))?.[0] ?? null; }
