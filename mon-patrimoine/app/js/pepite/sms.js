// Le français des messages : « g 212 dapl », « jme suis trompée », « c koi », « papa ma viré 120 ».
// lisible(phrase) rend la même phrase en toutes lettres, pour que chaque lecteur la comprenne. Rien n'est jamais montré ainsi à l'écran.
// Un message de détresse n'est jamais touché : les mots exacts de la personne passent d'abord par les règles d'urgence.
import { detresse } from "../services/moderation.js";
import { ecrit } from "./oral.js";

const D = "(?<![\\p{L}\\d'’])", F = "(?![\\p{L}\\d])", r = (s, f = "giu") => new RegExp(s, f);
const MOTS = {
  mtn: "maintenant", mnt: "maintenant", slt: "salut", bjr: "bonjour", koi: "quoi", kwa: "quoi", pk: "pourquoi", pkoi: "pourquoi", pcq: "parce que", psk: "parce que", pr: "pour", ds: "dans", avc: "avec", bcp: "beaucoup", bcoup: "beaucoup", qd: "quand", tjrs: "toujours", tjs: "toujours", tjr: "toujours",
  dc: "donc", vrmt: "vraiment", ptet: "peut-être", kel: "quel", kels: "quels", kelle: "quelle", jsp: "je ne sais pas", chui: "je suis", chuis: "je suis", jlai: "je l’ai", jles: "je les", jme: "je me", jte: "je te", jsuis: "je suis", jsui: "je suis", jpeux: "je peux", jpeu: "je peux", jveux: "je veux", jveu: "je veux", jdois: "je dois", jdoi: "je dois",
  jvais: "je vais", jvai: "je vais", jfais: "je fais", jgagne: "je gagne", jtouche: "je touche", jmets: "je mets", jmet: "je mets", jpaye: "je paye", jpaie: "je paie", jpense: "je pense", jcrois: "je crois", jsais: "je sais", jcompte: "je compte", jprends: "je prends", jvoudrais: "je voudrais", jvoulais: "je voulais", jrecois: "je reçois", "jreçois": "je reçois", jprevois: "je prévois", "jprévois": "je prévois",
  jai: "j’ai", suprime: "supprime", suprimer: "supprimer", suprim: "supprime", sup: "supprime", enleves: "enlève",
};
const NOMS = "apl|aah|rsa|elec|[ée]lec|essence|assurance|abonnement|eau|hydro|internet|urssaf|auto|[ée]cole|appart|appartement|anniv|anniversaire|argent|imp[ôo]ts?|orthodontiste|orthophoniste|opticien|avance|acompte|[ée]pargne|allocation|allocs?";
const APRES_C = "(?!(?:est|[ée]tait|[ée]taient|sera|a|à|et|ou)(?!\\p{L}))(?=[\\p{L}\\d])";
const REGLES = [
  [r(`${D}(${Object.keys(MOTS).filter((w) => w !== "sup").join("|")})${F}`), (w) => MOTS[w.toLowerCase()]],
  [r(`${D}tt?s? les${F}`), "tous les"], [r(`${D}ttes? les${F}`), "toutes les"], [r(`${D}tt${F}`), "tout"],
  // « ma paye é tombé », « ma paye et arrivé », « son passé » : le verbe ; « 3438 sur le compte é jai eu ma paye » : et
  [r(`(?<=\\p{L}\\s+)(?:é|è|et|ai|es)\\s+(?=(?:(?:bien|enfin|d[ée]j[àa])\\s+)?(?:arriv|tomb|pass[ée]e?s?(?!\\p{L})|venue?s?(?!\\p{L})|rentr[ée]|r[ée]gl[ée]))`), "est "], [r(`${D}é${F}`), "et"], [r(`${D}son\\s+(?=(?:(?:bien|toutes?|tous|d[ée]j[àa])\\s+)?(?:arriv[ée]|tomb[ée]|pass[ée]|r[ée]gl[ée]|pay[ée])e?s?${F})`), "sont "],
  // les mots de tous les jours, écrits comme ils s'entendent
  [r(`${D}(?:nn|nan)${F}`), "non"], [r(`${D}en\\s?f(?:ai|e|é|è)tt?e?${F}`), "en fait"], [r(`${D}(?:ouai?s?|ou[ée]p?|wai?s?|ouep)${F}`), "oui"], [r(`${D}corr?ige${F}`), "corrige"], [r(`${D}laiss(?:e|ez|é)\\s+tomb[ée]${F}`), "laisse tomber"], [r(`${D}pa(?=\\s*[.!?,]*$|\\s+(?:\\d|[çcs]a${F}|assez|enc|tro|le${F}|la${F}|les${F}|mettre${F}|not\\p{L}+|enlev\\p{L}+))`), "pas"], [r(`${D}pass(?=\\s+[àa]\\s+\\d)`), "passe"], [r(`(${D}(?:mon|mes|le|les|sur)\\s+)compt(s?)${F}`), "$1compte$2"], [r(`(?<=${D}pas\\s)sa(?=\\s*[.!?,]*$)`), "ça"],
  [r(`${D}moi(?=\\s*(?:ci|prochain|dernier|pass[ée]|suivant)${F})`), "mois"], [r(`(?<=${D}ce\\s|\\d\\s*(?:€|euros?|balles?)?\\s+par\\s|${D}chaque\\s)moi(?=\\s*[.!?]*$)`), "mois"], [r(`${D}janvi[ée]r?${F}`), "janvier"], [r(`${D}f[ée]vri[ée]r?${F}`), "février"], [r(`${D}pr[ée]pare?(?=\\s+(?:moi\\s+)?(?:le\\s+mois|janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre))`), "prépare"],
  [r(`${D}j\\s?pe(?:u[xt]?)?${F}`), "je peux"], [r(`${D}j\\s?t\\s+voul\\p{L}*`), "je voulais"], [r(`(?<!il\\s)${D}y\\s?a(?=\\s+(?:\\d|deux|trois|une?|des|pas|plus)${F})`), "il y a"], [r(`${D}fo(?=\\s+(?:pas?|que|le|la|les|mettre|enlev\\p{L}*|supprim\\p{L}*|not\\p{L}*|chang|corrig))`), "faut"],
  // « cb g dépensé », « mettre cb de côté » : combien ; jamais « payé en cb », « ma cb »
  [r(`(?<!${D}(?:en|par|ma|la|sa|ta|avec|carte|de|une|sans|numéro)\\s)${D}cb(?=\\s+(?:g|j|je|tu|on|il|ça|ca|si|de\\s+c[ôo]t\\p{L}*|pour|en|dans|sur|me|par|d['’]|reste)(?!\\p{L}))`), "combien"], [r(`(?<=${D}d[ée]pens[ée]\\s+en\\s)course(?!\\p{L})`), "courses"], [r(`(${D}(?:j\\s?['’]?\\s?ai|g|on\\s+a)\\s+)mi(?=\\s+\\d)`), "$1mis"], [r(`(\\d)\\s*balle(?=\\s|$)`), "$1 balles"], [r(`${D}le\\s+t[ée]l${F}`), "le téléphone"],
  // « lapl », « dapl », « lelec » : l'apostrophe oubliée
  [r(`${D}([ld])(${NOMS})${F}`), "$1’$2"],
  // « g un loyer », « g 212 », « g payé » : jamais « 500 g de viande »
  [r(`(?<![\\p{L}\\d'’]|\\d\\s)g(?=\\s+[\\p{L}\\d])`), "j’ai"],
  // « c bon », « c koi », « c février » ; « le jean ct 30 », jamais « le ct 78 euros » (le contrôle technique)
  [r(`${D}c\\s+${APRES_C}`), "c’est "], [r(`((?:${D}(?:les?|la|mon|ma|mes)\\s+|${D}l['’])\\p{L}{3,}\\s+)ct(?=\\s+(?:\\d|pas|pour|en))`), "$1c’était"],
  // « papa ma viré 120 », « mon frère il ma rendu 20 » : quelqu'un a donné, jamais « ma paye »
  [r(`(?<=\\p{L}\\s)(?<!${D}(?:de|sur|à|a|pour|avec|dans|et|par|que|toute)\\s)ma(?=\\s+(?:(?:bien|d[ée]j[àa]|enfin|encore)\\s+)?(?:fait|vir[ée]|rendu|envoy[ée]|donn[ée]|vers[ée]|pr[êe]t[ée]|payé|rembours[ée]|co[ûu]t[ée]|pris|pr[ée]lev[ée]|d[ée]bit[ée]|fil[ée]|avanc[ée])${F})`), "m’a"],
  [r(`(?<=m['’]a\\s)fait\\s+que\\s+(?=\\d)`), "donné "],
  // les politesses autour d'un ordre : « veuillez retirer… , je vous prie, je me suis trompé », « il faudrait enlever… »
  [r(`^(?:veuillez|merci de|il\\s+(?:faudrait|faut)|je\\s+voudrais\\s+que\\s+vous)\\s+(?=(?:retirer|enlever|supprimer|effacer|noter|ajouter|mettre|corriger|changer|modifier)${F})`), ""],
  [r(`[\\s,]+(?:je\\s+vous\\s+(?:en\\s+)?prie|s['’]il\\s+(?:vous|te)\\s+pla[iî]t|je\\s+me\\s+suis\\s+tromp[ée]e?|c['’]est\\s+une\\s+erreur)(?=[\\s,.!]*$|\\s*,)`), ""],
  // « pour les charges de copropriété, je règle 140 » : le nom d'abord ; « je règle » n'est jamais un nom
  [r(`^pour\\s+(?:les?\\s+|la\\s+|l['’]|mes\\s+|mon\\s+|ma\\s+)(\\p{L}[\\p{L} '’]{2,30}?)\\s*,?\\s+(?:je|on)\\s+(?:r[èe]gle|paie|paye|verse|donne)\\s+(?=\\d)`), "$1 "], [r(`${D}(je|on)\\s+r[èe]gle\\s+(?=\\S)`), "$1 paie "],
  [r(`${D}je\\s+per[çc]ois\\s+(?:une?\\s+|ma\\s+|mon\\s+|la\\s+|le\\s+)?(?=(?:retraite|pension|salaire|paye|allocation|prime|loyer|rente)${F})`), "ma "],
  // « ma retraite de 1 120 et ma complémentaire de 480 » : la retraite complémentaire, pas la mutuelle
  [r(`(${D}(?:retraite|pension)${F}.*?${D}(?:ma|la)\\s+)(?=compl[ée]mentaire${F})`), "$1retraite "],
  // « un chèque de 100 euros à mon petit-fils » : de l'argent donné
  [r(`${D}((?:j['’]\\s?ai|on\\s+a))\\s+(?:fait|donn[ée]|sign[ée])\\s+un\\s+(?:ch[èe]que|virement)\\s+de\\s+(\\d[\\d\\s]*(?:[.,]\\d{1,2})?\\s*(?:€|euros?)?)\\s+[àa]\\s+`), "$1 donné $2 à "],
  // « c'est février, j'ai 790 sur mon compte » : le mois se voit tout seul
  [r(`^(?:c['’]est|on\\s+est\\s+en|nous\\s+sommes\\s+en)\\s+(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre)[\\s,]+(?=j['’]\\s?ai\\s+\\d)`), ""],
  // le français du Québec : « 6 piasses et 50 », « j'ai pogné un café », « 22 piasses de tip »
  [r(`(\\d+)\\s*(?:piass?es?|dollars?|\\$|euros?|€)\\s+(?:et|pis)\\s+(\\d\\d)(?![\\d.,]|\\s*(?:piass?es?|dollars?|\\$|euros?|€|%|de\\s|d['’]|pour\\s|en\\s))`), "$1,$2 euros"], [r(`${D}pogn[ée]${F}`), "pris"], [r("(?<=\\d\\s*)piass?es?(?![\\p{L}\\d])"), "euros"], [r(`${D}tips?${F}`), "pourboire"],
  [r(`(j\\s?['’]\\s?ai|on\\s+a)\\s+fait\\s+(?=\\d[\\d.,]*\\s*(?:piass?es?|dollars?|\\$|euros?|€|balles)?\\s*(?:de\\s+|en\\s+)pourboires?)`), "$1 reçu "],
  // « j'ai plus que 1022 sur mon compte » : c'est ce qu'il y a dessus
  [r(`(${D}(?:j\\s?['’]?\\s?ai|on\\s+a|il\\s+(?:me\\s+|nous\\s+)?reste))\\s+plus\\s+que\\s+(?=\\d[\\d\\s.,]*(?:€|euros?)?\\s+(?:sur|dans)\\s)`), "$1 "],
];
// Le français de qui l'apprend encore : « salaire venu », « moi donner 20 fille », « argent banque enlever ». Seulement dans une phrase courte, sans question.
const EUR = "\\s*(?:€|euros?)?", SOMME = "\\d[\\d\\s]*(?:[.,]\\d{1,2})?", FAMILLE = "maman|papa|m[èe]re|p[èe]re|fille|fils|fr[èe]re|s[œo]e?ur|mari|femme|tante|oncle|cousine?|enfants?|petits?-?\\s?(?:fils|enfants?)|petite-?\\s?fille|neveu|ni[èe]ce|famille", OTER = "enlever|supprimer|effacer|retirer", VIVRES = "viande|poisson|l[ée]gumes?|fruits?|pain|riz|lait|poulet|p[âa]tes|oeufs|œufs|eau|manger|nourriture";
const MA = (w) => (/^(?:maman|papa)$/i.test(w) ? w : /^(?:enfants)$/i.test(w) ? `mes ${w}` : /^(?:m[èe]re|fille|s|femme|tante|cousine|famille)/i.test(w) && !/^(?:fils)$/i.test(w) ? `ma ${w}` : `mon ${w}`);
const SIMPLES = [
  [r(`(^|[,;]\\s*|\\set\\s+)moi\\s+avoir\\s+`), "$1j’ai "], [r(`(^|[,;]\\s*|\\set\\s+)moi\\s+(donn|achet|pay|gagn|envoy|dépens|depens|touch)er\\s+`), "$1j’ai $2é "], [r(`(^|[,;]\\s*|\\set\\s+)moi\\s+recevoir\\s+`), "$1j’ai reçu "],
  [r(`^(j['’]ai\\s+${SOMME}${EUR}|${SOMME}${EUR})\\s+(?:dans|sur)\\s+(?:le\\s+|la\\s+)?(?:compte|banque)$`), (_, x) => `${/^j/i.test(x) ? "" : "j’ai "}${x.trim()} sur mon compte`],
  [r(`^(?:(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre)\\s+)?compte\\s+(\\d{2}[\\d\\s]*(?:[.,]\\d{1,2})?)${EUR}$`), "j’ai $1 euros sur mon compte"],
  [r(`^(?!(?:comment|pourquoi|quand|je|j|tu|il|on|faut|peux|tout|ne|pour|sans|que|qui)(?!\\p{L}))(\\p{L}+(?:\\s+\\p{L}+){0,2})\\s+(${OTER})$`), "$2 $1"],
  [r(`(\\d${EUR}|\\p{L}{3,})\\s+(?:(d[ée]j[àa])\\s+)?venue?s?(?=$|[,;]|\\s+et\\s)`), (_, x, y) => `${x} ${y ? "déjà " : ""}arrivé`],
  [r(`^((?:les?\\s+|la\\s+|mon\\s+|ma\\s+|l['’])?\\p{L}{3,})\\s+payer$`), "$1 payé"],
  // « argent banque 420 », « compte banque 420 », « solde 420 » : ce qu'il y a sur le compte, jamais un revenu
  [r(`^(?:j['’]ai\\s+)?(?:(?:mon\\s+|le\\s+)?(?:argent|solde|sous)(?:\\s+(?:dans\\s+|sur\\s+|de\\s+|en\\s+|[àa]\\s+)?(?:la\\s+|ma\\s+|le\\s+|mon\\s+)?(?:banque|compte))?|(?:compte\\s+)?banque)\\s+(\\d{2}[\\d\\s]*(?:[.,]\\d{1,2})?)${EUR}$`), "j’ai $1 euros sur mon compte"],
  [r(`^(j['’]ai\\s+${SOMME}${EUR})\\s+(?:dans|sur)\\s+(?:le\\s+|la\\s+|mon\\s+)?compte\\s+(?:de\\s+(?:la\\s+)?)?banque$`), "$1 sur mon compte"],
  // « gagner 240 ménage », « ménage 240 de revenu » : un revenu qui porte ce nom
  [r(`^gagner\\s+(${SOMME})${EUR}\\s+(\\p{L}[\\p{L} ]{2,24})$`), "ajoute un revenu $2 de $1 euros"], [r(`^(\\p{L}[\\p{L} ]{2,24}?)\\s+(${SOMME})${EUR}\\s+de\\s+revenus?$`), "ajoute un revenu $1 de $2 euros"],
  [r(`^argent\\s+(?:du\\s+|de\\s+la\\s+|de\\s+)?(?=\\p{L}{3,}\\s+(?:arriv|venu|re[çc]u))`), ""],
  // « papa 150 euros reçu » : c'est dit, on ne redemande pas
  [r(`^(?:mon\\s+|ma\\s+)?(${FAMILLE})\\s+(${SOMME})${EUR}\\s+re[çc]us?$`), (_, w, n) => `${MA(w)} m’a donné ${n.trim()} euros`],
  [r(`^(?:envoyer|donner|virer)\\s+(?:argent\\s+)?(?:[àa]\\s+)?(${FAMILLE})\\s+(${SOMME})${EUR}(?=\\s+(?:chaque|tous|par)\\s)`), (_, w, n) => `je donne ${n.trim()} euros à ${MA(w)}`],
  [r(`(j['’]ai\\s+donn[ée]\\s+${SOMME}${EUR})\\s+(?:[àa]\\s+)?(${FAMILLE})$`), (_, x, w) => `${x.trim()} à ${MA(w)}`],
  [r(`(j['’]\\s?ai\\s+)(?:envoy[ée]|vir[ée]|fait\\s+passer|fil[ée])\\s+(${SOMME}${EUR})\\s+[àa]\\s+(?=(?:ma\\s+|mon\\s+|mes\\s+)?(?:${FAMILLE})${F})`), "$1donné $2 à "],
  [r(`(${D}j['’]\\s?)envoie\\s+(?=${SOMME}${EUR}\\s+[àa]\\s)`), "je donne "], [r("j['’]\\s?je donne"), "je donne"],
  [r(`${D}(${VIVRES})\\s+(?=(?:${VIVRES})${F})`), "$1 et "], [r(`^(?:acheter\\s+(?=\\p{L}+\\s+\\d)|(?:acheter\\s+)?(?=\\p{L}+\\s+et\\s))((?:${VIVRES})(?:\\s+et\\s+(?:${VIVRES}))*)\\s+(${SOMME})${EUR}$`), "j’ai acheté $1 pour $2 euros"],
  [r(`(${SOMME}${EUR})\\s+pour\\s+(?:le\\s+)?mois\\s+(?=\\p{L})`), "$1 pour le mois, "],
];
// Des sommes en toutes lettres, ou une somme reprise (« 46 euros, non pardon, c'était 42 ») : la même lecture que la dictée.
const LETTRES = r(`${D}(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|cents?|mille)\\s+(?:euros?|balles)${F}`, "iu"), PARDON = /\d[^\d]*(?:pardon|excuse[sz]?[-\s]moi|me\s+(?:suis\s+)?tromp)[^\d]*\d/iu;
export function lisible(phrase) {
  const p = String(phrase ?? ""); if (!p || p.length > 400 || detresse(p) > 0) return phrase; let q = LETTRES.test(p) || (PARDON.test(p) && !/\?/.test(p)) ? ecrit(p) : p; for (const [t, y] of REGLES) q = q.replace(t, y); if (q.length < 90 && !/\?/.test(q)) for (const [t, y] of SIMPLES) q = q.trim().replace(t, y); return q === p ? phrase : q;
}
