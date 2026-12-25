// La réponse va-t-elle avec toute la phrase ? Le classeur reconnaît une demande à son air général. Ici, on vérifie qu'un vrai mot de cette demande est là, et qu'aucun autre ne parle d'autre chose.
// colle(phrase, id) -> "non" : jamais cette réponse ; "peu" : aucun mot de la demande, il faut une quasi-certitude ; "oui".
import { sans } from "./nombres.js";

const plat = (p) => ` ${sans(p).replace(/[^a-z0-9%]+/g, " ").replace(/\s+/g, " ").trim()} `;
// [ce que la phrase doit contenir, ce qu'elle ne doit pas contenir]
const FUTUR = "\\b(?:demain|l an prochain|annee prochaine|semaine prochaine|mois prochain|va t (?:il|elle|on)|vont ils|va (?:monter|baisser|remonter|descendre|exploser|augmenter|grimper|chuter))\\b", ON_DIT = "\\b(?:on m a (?:dit|assure|jure)|(?:nous|m) a (?:dit|assure|explique|jure)|parait qu\\w*|il parait|j ai (?:lu|entendu|vu) qu\\w*|c est vrai|vrai ou)\\b";
const SENS = {
  bilan: ["\\b(?:bilan|point|resum\\w*|recap\\w*|situation|en suis|en est|etat|ensemble|synthese|globale?\\w*|portent?|vont?|va|allure|topo|tour|analyse\\w*|forme|sante|finances?|sous|jen|sors|sort|mois|neuf|check|niveau|retenir|budget|argent|bon|nul)\\b", "\\bsi (?!(?:je|tu|j|on|t|c) )\\w+ (?:ferme|coule|fait faillite|saute|disparait)\\b|\\b\\d+ (?:euros? )?(?:devant moi|de cote et)\\b"],
  compare: ["\\b(?:compar\\w*|plus|moins|autant|pareil|differen\\w*|rapport|dernier|derniere|avant|preceden\\w*|augment\\w*|baiss\\w*|evol\\w*|contre|versus|vs|mieux|pire|passee?|hausse|ancien\\w*|monte\\w*|bouge\\w*|dessus|dessous|amelior\\w*|davantage|depuis|que)\\b", "\\b(?:partir?|part|pars|partons) (?:en|pour) (?:vacances|voyage|week)\\b|\\bvacances ou pas\\b"],
  frais: ["\\b(?:frais|agios?|commissions?|cotisations?|coute\\w*|preleve\\w*|tarif\\w*|ponctionn\\w*|pique\\w*|prend\\w*|mange\\w*|courtage|gestion|plum\\w*|com|coms|droits|factur\\w*|cout\\w*|comis\\w*|frai|pi[kq]\\w*)\\b", "\\bfich(?:e|er|ee?s?|age)\\b|\\bnotaire\\b"],
  endettement: ["\\b(?:endett\\w*|credits?|prets?|dettes?|mensualites?|rembours\\w*|emprunt\\w*|tiers|33|35|trente|taux|dendet\\w*|credis?|traites?)\\b", null],
  dette: ["\\b(?:credits?|prets?|dettes?|doi[st]|dois|devoir|rembours\\w*|emprunt\\w*|mensualites?|solder|capital|traites?|echeances?|ardoise|fini\\w*|reste|doi|credis?|cofidis|sofinco|cetelem|payer)\\b", "\\bpatrimoine net\\b|\\b(?:heures?|travaill\\w*|bosse\\w*)\\b"],
  corriger: ["\\b(?:corrig\\w*|chang\\w*|modif\\w*|remplac\\w*|rectif\\w*|tromp\\w*|erreur\\w*|faux|fausse|mets|met|mettre|passe|pardon|non|nan|plutot|lieu|pas|etait|voulais|mal|reprends?|ajust\\w*|baisse|monte|en fait|enfaite?|oups|confondu\\w*|compris|dit|dis|mis|mi|zeros?|nn|trop|tro)\\b", "\\b(?:repondu|cours d\\w|petrole)\\b"],
  renommer: ["\\b(?:renomm\\w*|appel\\w*|noms?|intitul\\w*|rebaptis\\w*|libelle|titre|changer?|remplace\\w*|affich\\w*|surnom\\w*|nomm\\w*|mets?|ecri[st]?|apel\\w*|maintenant|au lieu)\\b", "\\b(?:promis|juste le nom|x ?\\d+|prochaine?|coin)\\b"],
  rappel: ["\\b(?:rappel\\w*|previen\\w*|prevenir|alert\\w*|oubli\\w*|notif\\w*|pense\\w*|agenda|sonne\\w*|avert\\w*|relance\\w*|signal\\w*|rapel\\w*|signe|redis|redemande\\w*|souviens|zapper|dis|demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\b", "\\b(?:pdf|csv|excel|tableau)\\b"],
  "meilleur-pire": ["\\b(?:meilleure?s?|pires?|mieux|bons?|bonne|plus|moins|top|flop|perd\\w*|gagn\\w*|rapport\\w*|performan\\w*|cartonn\\w*|nulle?s?|plomb\\w*|marche\\w*|boulet|champion\\w*|classement|premier|dernier|monte\\w*|descend\\w*|melleur\\w*|lequel|laquelle|celui|tire|sort|canard?)\\b", "\\b(?:ordres? (?:au|a|limite)|protege\\w*|risque\\w*)\\b"],
  rapporte: ["\\b(?:rapport\\w*|dividendes?|loyers?|interets?|coupons?|vers\\w*|touch\\w*|recu\\w*|gagn\\w*|revenus?|staking|distribu\\w*|encaiss\\w*|raport\\w*|done\\w*|donne\\w*|lache\\w*|dividand\\w*|dinter\\w*|paye|paie)\\b", `\\b(?:capitalis\\w*|note\\w*|garantis?|detachement|c est quoi)\\b|${FUTUR}|${ON_DIT}`],
  gain: [null, `${FUTUR}|\\b(?:de ma poche|sans compter (?:ce|les)|mis combien|combien (?:j ai |ai je )?(?:mis|verse|investi|injecte)\\w*)\\b`],
  "epargne-rythme": [null, `${ON_DIT}|\\b(?:il faut|faudrait|regle des)\\b`],
  projet: ["\\b(?:econom\\w*|epargn\\w*|cote|projets?|objectifs?|vacances|voyage|apport|acheter|achat|combien de temps|combien par mois|d ici|avant|reunir|atteindre|pour|prepar\\w*|pecule|but|fond|fonds|reve|enveloppe|davance|caution)\\b", `\\b(?:une?|l) aides? de\\b|\\b(?:mytho|arnaque)\\b|${ON_DIT}`],
  decouvert: [null, "\\b(?:vendre|vente|ventes|vend|vendu|vad|short\\w*) (?:\\w+ )?a decouvert\\b|\\bbourse\\b"],
  achat: [null, "\\bon (?:vit|est|tient) (?:a|avec|sur) \\w+\\b|\\bbebe\\b"],
  "me-doit": [null, "\\b(?:heures?|travailler|travaill\\w* \\d+)\\b"],
  soldes: [null, "\\b(?:ajoute\\w*|rajoute\\w*) des (?:0|zeros?)\\b"], part: [null, "\\b(?:salaire|paye|paie|net par mois|charges)\\b"],
  deplacer: ["\\b(?:deplac\\w*|chang\\w*|met[sz]?|mettre|pass\\w*|basculer?|bascule|rang\\w*|bouge\\w*|transf\\w*|dans|vers|plutot|categorie|poste|compte\\w*|reclass\\w*|class\\w*|appartient|remettre|pas|pa|dan)\\b", "\\b(?:du|le) (?:1er|\\d{1,2}) au (?:1er|\\d{1,2})\\b"],
};
const TABLE = Object.fromEntries(Object.entries(SENS).map(([id, [faut, pas]]) => [id, [faut && new RegExp(faut), pas && new RegExp(pas)]]));
export function colle(phrase, id) {
  const x = TABLE[id]; if (!x) return "oui"; const s = plat(phrase); if (x[1]?.test(s)) return "non"; return x[0] && !x[0].test(s) ? "peu" : "oui";
}
