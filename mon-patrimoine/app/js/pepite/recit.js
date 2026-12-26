// Une journée racontée d'un trait : « j'ai reçu ma paye 3650, carrefour 212, essence 70 et 31,50 de dividende sur le PEA ».
// La phrase est lue mot après mot, et chaque mot doit trouver sa place. Un seul mot sans place, et ce fichier rend null : les autres lecteurs prennent la suite, et la garde (garde.js) veille.
//
// recit(phrase, E, { deja }) -> null, ou { actions, question, sur }
//   deja : elle vient de répondre « déjà payé » dans cette conversation. Une dépense dite sans verbe l'est aussi.
import { reperer, sans } from "./nombres.js";
import { nu, reconnaitre, propre } from "./mots.js";
import { trouverLignes, trouverComptes, trouverActifs, posteDe } from "./actions.js";
import { estPassee } from "../calculs/budget.js";
import { moi } from "../calculs/payeur.js";
import { auj } from "../etat.js";
import { decalerJour } from "./periodes.js";
import { ensemble, interroger } from "./comprendre.js";

const A = (nom, args) => ({ nom, args }), FIN = "(?= |$)", re = (s) => new RegExp(`^(?:${s})${FIN}`), JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
// Une question, une envie, un projet : rien n'est raconté.
const PAS = /^(?:si|combien|comment|pourquoi|quand|quel\w*|est ce|c est quoi|qui|que|ou) |\b(?:je (?:vais|veux|voudrais|dois|peux|pense|compte|me)|j aimerais|faut|faudrait|faudra|demain|bientot|prochaine?|tu peux|par (?:semaine|jour|an)|ans)\b/;
// Un prix, une nouvelle valeur, une correction, une quantité, une action encore à faire : un autre lecteur le sait mieux.
const AUTRE = /\ba (?:de |des )?#|\b(?:chacune?s?|l une?|lieu|place|pardon|erreur|nan|non|plutot|top|pourboires?|oups|habituel\w*|repartis?|prets?|appart\w*|mensualites?|taux|c etait|reste\w* #\d+# (?:de|d|a|pour|en courses)|a (?:payer|depenser|regler|recevoir)|me (?:pay\w*|pren\w*|cout\w*|doi\w*|rembours\w*)|rembourser)\b|\b(?:arrive|tombe|passe|part|vient|verse|vire) (?:le |lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|@|demain|dans)/;
// « J'ai oublié de vous dire », « ah oui, j'oubliais », « c'est fait » : ce qui vient avant le fait, et qui ne dit rien.
const LEGER = "(?:et|ah|oh|euh|bon|alors|donc|sinon|tiens|oui|ok|du coup|bonjour|salut|coucou|bonsoir|hello|pépite|pepite|dis|enfin|voil[àa]|aussi|oups|mince|zut)", FORT = "(?:au fait|[çc]a y es?t?|c['’ ]?est (?:fait|bon|ok)|j(?:e l)?['’ ]?(?:ai|avais) (?:compl[èe]tement )?oubli(?:é|e|er)(?: de (?:te|vous|le) (?:le )?dire?)?|j['’ ]?oubliais(?: de (?:te|vous) dire)?|j(?:e )?(?:te?|vous)?(?: l)?['’ ]?(?:ai|avais) pas (?:dit|noté|note)|pendant que j['’ ]?y pense|avant que j['’ ]?oublie|j['’ ]?ai (?:un truc|quelque chose) [àa] (?:te|vous) dire|il faut que je (?:te|vous) dise|j['’ ]?ai re[çc]u (?:un|le|mon) (?:courrier|relev[ée]|mail|papier)(?: de (?:la|ma) banque)?)";
const ENTREE = new RegExp(`^\\s*(?:${LEGER}[\\s,!.:]+)*(?:${FORT}[\\s,!.:;]+(?:que\\s+)?)+(?:${LEGER}[\\s,!.:]+)*(?=\\S+\\s+\\S)`, "iu");
const HESITE = /^\s*(?:(?:bon|ben|bah|euh|heu|hum|eh|hé)[\s,…]+)+(?=(?:j|on|y|il|mon|ma|mes|le|la|les|l|sur)(?:[\s'’]))/iu; // « bon ben j'ai 1 320 € »
export const sansEntree = (phrase) => { const p = String(phrase ?? "").replace(HESITE, ""), x = p.replace(ENTREE, ""); return !/c['’ ]?[ée]tait|\bnon\b|coût|cout/i.test(x) && /\d|arriv|tomb|pass|venu|vir|pr[ée]lev/i.test(x) ? x : p; };

// --- les mots, un par un, dans l'ordre où ils se cherchent ------------------------------------------------------------------------------------
const PREP = "(?:sur|avec|depuis|via|de|par|du|cote|dans|vers)", PART = "(?:compte|carte|cb)(?: bleue| bancaire| courant)?", AUX = "(?:elle|il|ils|elles|c|ca|cela|qui|m|me|nous|on|l|a|ont|est|sont|ete|vient|viennent|d|de|bien|deja|enfin|tout|toutes|tous|juste|etait|etaient)";
const MOTS = [
  ["#", /^#(\d+)#(?= |$)/], ["jour", /^(?:le )?@(\d+)@(?= |$)/], [",", /^,(?= |$)/],
  ["date", re("avant hier|hier(?: (?:soir|matin|midi|apres midi))?|aujourd hui|ce (?:matin|midi|soir)|cet apres midi|(?:dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)(?: (?:dernier|passe|soir|matin|midi))?")],
  ["mois", re("cette fois(?: ci)?|(?:tous les|chaque|par|ce) mois(?: ci)?|mensuel\\w*|du mois")],
  ["prevu", re("(?:(?:mes|les|mon|le|en|de) )*(?:depenses? prevue?s?|budgets?|previsions?|prevue?s?)")],
  ["dividende", re("(?:(?:de|du|des|d|un|mon|mes|le|les) )*dividendes?")],
  ["charges", re("toutes? (?:mes |les |nos )?charges?(?: fixes?)?|tous (?:mes |les |nos )?prelevements|(?:les|mes) charges(?: fixes)?")],
  ["matelas", re("(?:(?:mon|le|un|de|notre) )*matelas(?: de securite)?")],
  ["toutfait", new RegExp("^(?:c est |elles sont |ils sont |et )*(?:tout(?:es|s)?|tous|deja)(?: (?:est|sont|ca|c est|deja|bien|tout(?:es|s)?|tous))* (?:passee?s?|payee?s?|preleve\\w*|reglee?s?|partie?s?|debitee?s?)$")],
  ["tous", /^(?:(?:tout(?: ca)?|toutes|tous|le tout|les (?:deux|trois|quatre|cinq|six)) )(?:est |sont |c est )?(?=(?:sur|avec|depuis) )/],
  ["commun", re(`${PREP} (?:(?:le|la|notre|mon|nos|du|de|les) )*(?:${PART} )?(?:(?:du|de|le|la|notre|en) )*(?:compte )?(?:joint|commun|commune)`)],
  ["mien", re(`(?:payee?s? |reglee?s? )?${PREP} (?:(?:mon|ma|mes|le|la) )?(?:propre )?${PART} (?:a moi|perso(?:nnel(?:le)?)?)|${PREP} (?:mon|ma|mes) (?:propre )?${PART}(?: a moi)?|${PREP} l[ae] mien(?:ne)?|de ma poche`)],
  ["compte", new RegExp(`^${PREP} (?:(?:le|la) )?${PART} (?:(?:de|d|a|chez) )?([a-z]\\w+)${FIN}`)],
  ["lecompte", re("(?:sur|dans) le compte|en banque")],
  ["compte", new RegExp(`^(?:sur|avec|depuis|cote|dans) (?:(?:le|mon|la) )?(?:compte )?([a-z]\\w+)${FIN}`)],
  ["placement", /^(?:(?:sur|dans|vers|pour|a|au|du|de|des|d|le|la|les|l|mon|ma|mes|un|une|en) )*(livret a|livret jeune|livret bleu|livret|lep|ldds?|cel|pel|pea|pee|perco|per|assurance vie|comptes? titres?|csl)(?= |$)/],
  ["pasla", /^(?:mais |et )?(?:toujours )?pas (?=(?:le|la|les|l|mon|ma|mes) )/],
  ["pas", re(`(?:(?:elle|il|ils|elles|c|ca|mais|qui|n|est|sont|a|ont|encore|toujours|j ai) )*pas(?: (?:encore|toujours|ete|la))*(?: (?:arrive\\w*|tombe\\w*|recue?s?|passe\\w*|verse\\w*|vire\\w*|preleve\\w*|venue?s?|eue?s?|touche\\w*))?(?: encore)?`)],
  ["reste", re("(?:il )?(?:me |nous |m en )?reste(?:nt)?(?: que)?")],
  ["remis", re("(?:m |nous |on m )?(?:a |ont )?remboursee?s?(?: de)?")],
  ["mis", re("(?:j ai|jai|j|g|on a|je viens de) (?:(?:bien|deja|aussi|encore|juste) )*(?:mise?s?|mettre|versee?s?|verser|viree?s?|virer|placee?s?|placer|ajoutee?s?|ajouter|deposee?s?|transferee?s?)")],
  ["recuAv", re("(?:j ai|jai|j|g|on a|on|nous avons|je viens de) (?:(?:bien|deja|aussi|enfin|juste) )*(?:recue?s?|recevoir|touchee?s?|toucher|eue?s?|encaissee?s?|percue?s?)")],
  ["payeAv", re("(?:j ai|jai|j|g|ge|on a|on|nous avons|je viens de|j avais) (?:(?:bien|deja|aussi|encore|juste) )*(?:pay\\w*|paie\\w*|regl\\w*|depens\\w*|achet\\w*|claqu\\w*|sorti\\w*|pris|prit|prendre|debours\\w*|laiss\\w*|lach\\w*)|(?:j ai|on a) fait(?= (?:pour )?#)")],
  ["pris", /^(?:(?:il|elle|ils|on) )?(?:m |nous )?(?:a|ont) (?:pris|preleve)(?= (?:les )?#)/],
  ["paye", /^(?:(?:la|ma|sa|une|cette|notre|leur|de|l|du|le|mon) (?:payes?|paies?)(?= |$)|(?:payes?|paies?) (?=(?:recue?|arrivee?|tombee?|est|sont|de l interim|interim|#\d+# (?:est |a ete )?(?:recu|arriv|tomb)\w*)(?: |$)))/],
  ["donne", re("(?:m|nous) (?:a|ont) (?:(?:bien|deja|enfin) )*(?:versee?s?|viree?s?|payee?s?|envoyee?s?|donnee?s?)")],
  ["recu", re(`(?:${AUX} )*(?:recue?s?|arrive\\w*|arivee?s?|tombee?s?|tomber|rentree?s?|venue?s?|versee?s?|touchee?s?|encaissee?s?|percue?s?|creditee?s?)|(?:(?:elle|il|c|ca|bien|deja|enfin) )*(?:est|sont) (?:enfin |bien |deja )?la`)],
  ["passe", re(`(?:${AUX} )*(?:passee?s?|passer|partie?s?|prelevee?s?|viree?s?|debitee?s?|sorti|faite?s?|effectuee?s?)|(?:${AUX} )+sortie?s?`)],
  ["paye2", re(`(?:${AUX} )*(?:payee?s?|payer|reglee?s?|regler|depensee?s?|depenser|achetee?s?|acheter|claquee?s?|claquer|sorti)`)],
  ["virement", re("(?:(?:le|mon|un|du|les|mes) )*(?:virements?|versements?|prelevements?)(?: de| d)?")],
  ["aussi", re("aussi|pareil|idem|egalement")],
  ["ai", re("(?:j ai|jai|on a|il y a|y a|j avais|c est|cest|ca m a fait)(?: (?:pour|a))?")],
  ["mot", re("le|la|les|l|mon|ma|mes|nos|notre|de|du|des|d|un|une|en|au|aux|a|chez|pour|et|puis|mais|plus|ensuite|environ|dans|avec|euros?|eur|balles|elle|il|vrai|bien|m|ce|cette|total|merci|stp|svp|voila|hui")],
];
// Un mot qui n'est ni un nom, ni un verbe connu ici : la phrase dit autre chose.
const STOP = /^(?:je|tu|il|on|nous|vous|te|se|ne|n|pas|qui|que|qu|quoi|dont|si|car|parce|comme|vais|va|vas|veux|veut|dois|peux|peut|suis|es|sommes|etes|ser\w+|etai\w*|avai\w*|aur\w+|as|avons|avez|ont|moins|rien|non|ajout\w+|mets?|mettre|not\w+|supprim\w+|enlev\w+|retir\w+|chang\w+|corrig\w+|modifi\w+|remplac\w+|augment\w+|baiss\w+|semaines?|annees?|ans|avant|apres|encore|toujours|jamais|sans|contre|entre|rest\w+|manqu\w+|comptes?|solde|decouvert|banque|argent|tous|tout|toutes?|trop|deux|trois|fois|moitie|autre|vend\w*|vaut|valent|valeur|parts?|actions?|bitcoin|crypto|etf|perdu|gagne\w*|vole\w*|dette|doit|credit|pret\w*|cherch\w*|trouv\w*|fini\w*|commence\w*|mois|chaque|jusqu\w*|aide\w*|marre|peur|mal|lui|leur|eux|ceux|celui|celle|meme|avoir|etre|faire|fait|dit|dire|ecrit|bientot|partir|environ|nouvelle?|monsieur|madame|mr|mme|mlle|commissions?|frais|heures?|jours?|deuxieme|premiere?|doubles?|carte|liquide|especes)$/;

const VERBE = new RegExp(`^(?:recu|arriv|tomb|pass|part|preleve|vire|paye|regle|depens|achet|verse|touche|venu|sorti|debit|hier|aujourd|ce$|cette$|(?:${JOURS.join("|")})$)`), PETIT = /^(?:de|du|des|d|la|le|les|l|un|une|et|a|en|est|sont|sur|au|aux|avec|chez|pour|mais|puis|euros?|dans)$/;
// « Jeudi dernier » : le dernier jeudi passé. « jeudi », un jeudi : aujourd'hui.
export const jourDit = (d, ici) => { if (/^avant/.test(d)) return decalerJour(ici, -2); if (/^hier/.test(d)) return decalerJour(ici, -1); const k = JOURS.findIndex((j) => d.startsWith(j)); if (k < 0) return null; const n = (new Date(`${ici}T12:00`).getDay() - k + 7) % 7; return decalerJour(ici, -(n || 7)); }; // « lundi », un lundi : celui d’avant, comme partout ailleurs

/** La phrase réduite : sans accents, ses sommes en « #k# » (S), ses jours en « @k@ » (J). dire(mots) rend les mots comme elle les a écrits. */
// « Non pas encore, elle arrive la semaine prochaine », « nan toujours pas », à « c'est déjà arrivé ? ».
export const PASLA = /^(?:(?:non|nan|euh|ah|bah|mais|si|elle|il|ca|c|est|n|a|l) )*(?:pas (?:encore|arrivee?|tombee?|recue?|la|venue?)|toujours pas)(?: (?:arrivee?|tombee?|recue?|venue?|la|non|encore))*(?: (?:(?:elle|il|ca|c est|ce sera|mais|normalement) )*(?:arrive\w*|tombe\w*|vien\w*|sera|pour|prevue?|la semaine|en fin|fin|demain|bientot|plus tard|dans)(?: (?!le \d)[a-z]+)*)?$/;
export function reduire(phrase) {
  const p = String(phrase ?? "").normalize("NFC").replace(/œ/g, "oe").replace(/æ/g, "ae"), s = sans(p); if (s.length !== p.length || p.length > 400) return null; const R = reperer(p).filter((x) => x.type !== "nombre" || !/fois$|comptes$/.test(s.slice(x.debut, x.fin)) && !/^ ?comptes\b/.test(s.slice(x.fin))), S = [], J = []; if (R.some((x) => !["montant", "jour"].includes(x.type))) return null; let t = s;
  for (const x of [...R].reverse()) t = `${t.slice(0, x.debut)} ${x.type === "jour" ? `@${J.push(x.jour) - 1}@` : `#${S.push(x) - 1}#`} ${t.slice(x.fin)}`;
  t = t.replace(/[+&]/g, " et ").replace(/\?/g, " ? ").replace(/[.;:()!\n]/g, " , ").replace(/,/g, " , ").replace(/[^a-z0-9#@,?]+/g, " ").replace(/\s+/g, " ").replace(/\bjai\b/g, "j ai").replace(/\bjsuis\b/g, "je suis").trim(); const ecrit = {}, tous = {}; for (const w of p.split(/[^\p{L}\d]+/u)) if (w) { ecrit[sans(w)] ??= w; (tous[sans(w)] ||= []).push(w); }
  return { t, S, J, p, dire: (mots) => propre(mots.split(" ").map((w) => ecrit[w] || w).join(" ")), accent: (w) => ecrit[w] || "", variantes: (w) => tous[w] || [] };
}
function preparer(phrase) {
  if (/\?/.test(phrase)) return null; const r = reduire(phrase); if (!r) return null; const { t, S, p } = r; if (S.some((x) => x.moins || x.autre) || /\d/.test(t.replace(/[#@]\d+[#@]/g, "")) || PAS.test(t)) return null; const nus = AUTRE.exec(t); if (nus && !(/^(?:arrive|tombe|passe|verse|vire) /.test(nus[0]) && /(?:arriv|tomb|pass|vers|vir)ée?s?/i.test(p))) return null;
  return S.some((x) => x.centimes >= 1e8 || (!x.devise && !/\d/.test(p.slice(x.debut, x.fin))) || (!x.devise && x.centimes <= 1200 && !(x.centimes % 100) && S.some((y) => y.devise))) || /\ble #\d+#/.test(t) ? null : r;
}
const connu = (c, m) => { const T = trouverLignes(c, m).filter((x) => x.sur); if (T.length) return T[0].x.id; const r = reconnaitre(c); return r?.exact ? r.sorte : null; };
// Un nom : une ligne à elle, un mot que l'appli connaît, un magasin. Le plus long d'abord, mais jamais deux noms collés (« courses essence »).
function nommer(suite, m, E) {
  const W = /^[^,#@]*/.exec(suite)[0].trim().split(" ").filter(Boolean);
  for (let n = Math.min(4, W.length); n > 0; n--) {
    const c = W.slice(0, n).join(" ");
    if (n > 1 && (/ (?:de|du|d|la|le|les|l|et|a|en|est|sont|sur|au|avec|chez|pour|mais|puis|ma|mon|mes|m|nous)$/.test(c) || STOP.test(W[n - 1]) || / (?:sur|avec|et|chez|est|sont|a|depuis|ma|mon|mes) /.test(c))) continue;
    const U = trouverLignes(c, m), T = U.filter((x) => x.sur), entier = T.some((x) => nu(x.x.nom) === c);
    if (n > 1 && !entier && !/ (?:de|du|d) /.test(c)) { const un = connu(W[0], m), deux = connu(W.slice(1, n).filter((w) => !/^(?:de|du|d|la|le|l)$/.test(w)).join(" "), m); if (un && deux && un !== deux) continue; }
    if (T.length > 1 || (!T.length && U.length > 1 && n === 1)) return { ambigu: true }; if (T.length) return { n, l: T[0].l, x: T[0].x, dit: c };
    const r = reconnaitre(c), suite = n > 1 && !r?.exact && reconnaitre(W[0]); if (suite?.exact && suite.liste === "depenses" && !W.slice(1, n).some((w) => STOP.test(w) || VERBE.test(w) || PETIT.test(w) || connu(w, m)) && !posteDe(W.slice(1, n).join(" "), m, E)?.sur) return { n, l: "depenses", nom: suite.nom, dit: c, x: trouverLignes(W[0], m, ["depenses"]).find((x) => x.sur)?.x }; // « chaussures sécurité »
    const mere = r?.exact && r.parent && !Array.isArray(r.liste) ? m[r.liste]?.filter((y) => nu(y.nom).split(" ")[0] === nu(r.parent).split(" ")[0]) : null; if (mere?.length === 1 && !m[r.liste].some((y) => nu(y.nom).includes(c))) return { n, l: r.liste, x: mere[0], dit: c }; // « edf » est sa ligne « Électricité, gaz »
    if (r?.exact && r.liste) return { n, l: r.liste, nom: r.nom, dit: c, faute: r.faute, unefois: r.unefois };
    if (c.length > 2) { const d = n === 1 || !reconnaitre(W[0])?.exact ? posteDe(c, m, E) : null; if (d?.d && d.sur) return { n, l: "depenses", x: d.d, dit: c, chez: true }; }
  } return null;
}

/** Qui donne de l'argent sans être un travail ni un client : on demande, on ne range pas d'office. */
export const PROCHE = /\b(?:frere|soeur|mere|pere|maman|papa|parents?|fils|fille|enfants?|mari|femme|ex|copine?|copain|pote|amie?s?|oncle|tante|cousine?|voisine?|locataires?|coloc\w*|collegue|grand\w*|mamie|papi|quelqu un|on|il|elle|ils|elles|ca|banque|mutuelle|secu\w*|assurance|impots?|cpam)\b/;
/** « Mon compte », « ma carte à moi » : les comptes de la personne qui écrit. */
export const miens = (E, m, x) => { const je = moi(E), P = /perso/.test(x) ? trouverComptes("perso", m, E) : []; return m.comptes.length === 1 ? m.comptes : P.length === 1 ? P : je ? m.comptes.filter((y) => y.personne === je.id) : []; };
function lire(phrase, E, m) {
  const D = preparer(phrase); if (!D?.t) return null; const L = [], ici = auj(), vu = {}; let t = D.t, c = null, verbe = null, tete = null, quand = null, prevu = false, coupe = true, niPas = false, tous = false;
  const nomme = (x) => !!(x.l || x.lieu || x.div || x.charges || x.matelas || x.mots.length), plein = (x) => (x.montant !== undefined && (nomme(x) || !!x.compte)) || (nomme(x) && !!x.etat), avale = (n) => { t = t.slice(n).trim(); };
  const neuf = (o = {}) => { c = { mots: [], verbe, compte: tete, date: quand, prevu, ...o }; if (niPas) { c.etat = "pas"; niPas = false; } L.push(c); return c; }, separer = () => { if (c && (plein(c) || c.montant !== undefined)) c = null; coupe = true; };
  const compte = (id, x) => { if (tous) { tous = false; for (const y of L) y.compte = id; return true; } const y = c || (coupe && t && !/^(?:,|et )/.test(t) ? null : L.at(-1)); if (!y || y.compteDit) { tete = id; return true; } if (/\b(?:carte|cb|poche)\b/.test(x)) y.carte = vu.fait = true; y.compte = id; y.compteDit = true; return true; };
  // Le verbe est dit avant : il vaut pour la suite. Dit après, il vaut pour ce qui précède, et au pluriel pour toute la série.
  const avant = (v) => { if (c && !plein(c)) return false; verbe = v; c = null; vu.fait = true; return true; };
  const apres = (v, x) => {
    const y = c || (/\b(?:est|sont|a|ont) /.test(x) ? L.at(-1) : null); vu.fait = true; if (!y) { if ((v === "passe" && !/sorti/.test(x)) || (/^(?:paye|regle|achete)$/.test(x) && !/é/.test(D.accent(x)) && /^(?:#|moi |l[aes]? |mon |ma |mes )/.test(t))) return false; /* « paye 42 euros de courses » est un ordre */ vu.nu = true; verbe = /sorti/.test(x) ? "paye" : v; return true; }
    if ((v === "paye" && /\b(?:m|me|nous) (?:a|ont)\b/.test(x)) || (/vir|vers/.test(x) && libre(y)) || (y.l === "revenus" && /prelev|debit/.test(x))) return false; // « mon frère m'a viré 100 » : quelqu'un, pas une dépense
    if (y.etat || (!nomme(y) && !y.virement && y.montant === undefined)) return false; if (/\b(?:ont|sont)\b|^(?:deja )?(?:arrives|recus|tombes|passees|payees)$/.test(x)) for (let i = L.indexOf(y) - 1; i >= 0 && !L[i].etat && nomme(L[i]) && L[i].verbe === y.verbe; i--) L[i].etat = v; y.etat = v; return true;
  };
  // Chaque mot fait un geste, et rend faux quand il n'a pas sa place.
  const GESTES = {
    "#": (x) => { const suivant = /^(?:de|d|en|pour|chez|au) (?!l interim)[a-z]/.test(t); if (!c || c.montant !== undefined || (coupe && nomme(c) && suivant)) neuf(); c.montant = D.S[+x[1]].centimes; return true; },
    jour: (x) => { if (c && (nomme(c) || c.montant !== undefined)) c.jour = D.J[+x[1]]; else if (coupe) quand = { jour: D.J[+x[1]] }; else return false; return true; },
    ",": () => { separer(); return true; }, mot: (x) => { if (/^(?:et|puis|mais|plus|ensuite)$/.test(x[0])) separer(); return true; },
    date: (x) => { const d = jourDit(x[0], ici); if (!d) return true; const y = c || (coupe && t && !/^,/.test(t) ? null : L.at(-1)); if (!y) quand = { date: d }; else { y.date = { date: d }; if (!t) for (const z of L) z.date ??= y.date; } return true; },
    mois: (x) => { if (/^(?:ce|du)/.test(x[0])) return true; const y = c || L.at(-1); if (!y) return false; y.chaque = true; return true; },
    prevu: () => { if (c) c.prevu = true; else prevu = true; return true; },
    dividende: () => { vu.fait = true; if (!c || nomme(c)) neuf(); c.div = true; t = t.replace(/^(?:(?!sur |dans |du )[a-z]+ ){0,3}(?=sur |dans |du |#)/, ""); return true; },
    charges: () => { neuf({ charges: true }); return true; }, matelas: () => { if (!c || nomme(c)) neuf(); c.matelas = true; return true; },
    toutfait: () => { if (t || L.length < 2 || !L.every((x) => nomme(x) && !x.etat)) return false; for (const x of L) x.etat = "passe"; vu.fait = true; return true; },
    tous: () => { tous = true; return true; }, commun: (x) => { const C = trouverComptes("joint", m, E); return C.length === 1 && compte(C[0].id, x[0]); }, mien: (x) => { const C = miens(E, m, x[0]); vu.mien = true; return C.length === 1 && compte(C[0].id, x[0]); }, lecompte: () => m.comptes.length === 1 && compte(m.comptes[0].id, ""),
    placement: (x) => { if (verbe === "mis" && /^(?:de|du|depuis) /.test(x[0])) return false; if (!c || c.lieu || c.l || c.mots.length) neuf(); c.lieu = x[1]; return true; },
    pasla: () => { niPas = true; c = null; return true; }, pas: () => { const y = c || L.at(-1); if (!y || y.etat) return false; y.etat = "pas"; if (y.montant !== undefined) c = null; return true; },
    reste: () => { if (c && !plein(c)) return false; c = verbe = null; return true; }, remis: () => { if (!c || c.montant !== undefined || !(c.l || c.mots.length)) return false; c.rembourse = vu.fait = true; return true; },
    virement: () => { if (c && !plein(c)) return false; neuf({ virement: true }); return true; }, aussi: () => { const y = c || L.at(-1), a = L[L.indexOf(y) - 1]; if (y && !y.etat && a?.etat && nomme(y)) y.etat = a.etat; return true; },
    mis: () => avant("mis"), recuAv: () => avant("recu"), payeAv: () => avant("paye"), recu: (x) => apres("recu", x[0]), passe: (x) => apres("passe", x[0]), paye2: (x) => apres("paye", x[0]),
    paye: () => { if (!c || nomme(c) || coupe) neuf(); const T = trouverLignes("paye", m, ["revenus"]).filter((y) => y.sur), x = /^(?:de )?(?:l )?(interim)(?= |$)/.exec(t); if (x) avale(x[0].length); if (T.length !== 1) return false; Object.assign(c, { l: "revenus", x: T[0].x, dit: "paye" }); return true; },
    donne: () => { if (!c || c.etat || c.verbe || c.x || !(libre(c) || (c.l === "depenses" && c.dit))) return false; if (c.l) { c.mots = c.dit.split(" "); c.l = c.nom = c.dit = undefined; } c.etat = "recu"; c.donne = vu.fait = true; return true; },
    pris: () => { if (!c?.x || c.montant !== undefined || c.etat) return false; c.pris = true; c.etat = "passe"; vu.fait = true; return true; },
    ai: () => { if (c && plein(c)) c = null; return true; },
  };
  while (t) {
    let fait = false;
    for (const [g, r] of MOTS) {
      const x = r.exec(t); if (!x) continue;
      if (g === "compte") { const C = nu(x[1]).length > 2 && !/^(?:moi|sa|son|compte|mon)$/.test(x[1]) ? trouverComptes(x[1], m, E) : []; if (C.length !== 1) continue; avale(x[0].length); if (!compte(C[0].id, x[0])) return null; fait = true; break; }
      if (g === "paye" && D.variantes(/pay\w*|paie\w*/.exec(x[0])[0]).every((w) => /é/.test(w))) continue; // « j’ai payé 40, la paye est arrivée »
      avale(x[0].length); if (!GESTES[g](x)) return null; if (![",", "mot"].includes(g)) coupe = false; fait = true; break;
    }
    if (fait) continue; const N = nommer(t, m, E); if (N?.ambigu) return null;
    if (N) { avale(t.split(" ").slice(0, N.n).join(" ").length); if (!c || nomme(c) || (coupe && c.montant !== undefined)) neuf(); Object.assign(c, N); coupe = false; continue; }
    const w = t.split(" ")[0]; if (STOP.test(w) || !/^[a-z]{2,}$/.test(w)) return null; if (!c || c.l || c.lieu || c.div || c.charges || c.matelas || (c.mots.length && c.avant && c.montant !== undefined)) neuf(); if (!c.mots.length) c.avant = c.montant === undefined; c.mots.push(w); coupe = false; avale(w.length);
  }
  return tous || !L.length ? null : { L, vu, D };
}

// --- ce que chaque morceau veut dire ----------------------------------------------------------------------------------------------------------
const libre = (x) => x.mots.length > 0 && !x.l && !x.lieu && !x.div, dep = (x) => x.l === "depenses" || libre(x), seule = (x) => x.montant !== undefined && !x.l && !x.lieu && !x.div && !x.matelas && !x.virement && !x.mots.length;
// « … et la pension 360 euros, il a rattrapé » : ce qui explique, à la fin, est cité et ne bloque pas le reste.
const QUEUE = /^(.*\d.*?)[,\s]+((?:il|elle|ils|elles|parce qu|car|vu qu|puisqu)['’e]? (?:a|ont|est|sont|était|avait|je|il|elle|on|c['’ ]est) \P{N}{3,60})$/iu;
// « J’ai 3 250 € sur le livret A », « le livret A c’est 3 050 » : ce qu’il y a dessus, il n’y a rien à demander.
const DEDANS = /^(?:(?:et|alors|bon|la|la bas) )*(?:j ai|jai|on a|il y a|y a|il me reste|il reste).* (?:sur|dans) |\b(?:c est|est a|est de|est maintenant)\b/;
export function recit(phrase, E, c = {}) { const r = raconte(phrase, E, c), x = !r && !/\?/.test(phrase) && QUEUE.exec(phrase), y = x && raconte(x[1], E, c); return y?.actions?.length && !y.question ? { ...y, reste: x[2].trim(), sur: 0.6 } : r; }
function raconte(phrase, E, { deja = false } = {}) {
  const m = E.mois[E.courant]; if (!m?.genere) return null; const lu = lire(phrase, E, m); if (!lu) return null; const { L, vu, D } = lu;
  // « 230 de courses sur le joint et 60 avec ma carte » : la somme seule reprend le nom d'avant.
  L.forEach((x, i) => { const a = L[i - 1]; if (seule(x) && x.compteDit && a?.l === "depenses" && a.compteDit) Object.assign(x, { l: a.l, x: a.x, nom: a.nom, dit: a.dit, reprise: true, chaque: a.chaque || x.chaque, prevu: a.prevu || x.prevu }); });
  if (L.some((x) => x.montant === undefined && !x.charges && !(x.l && x.l !== "depenses" && !x.rembourse))) return null;
  if (L.some((x) => x.pris && !(x.montant >= x.x.montant / 2))) return null; // « mon loyer a pris 20 euros » : une hausse
  const parts = L.some((x) => x.reprise) && !vu.fait && !L.some((x) => x.carte || !dep(x));
  const plan = !parts && L.some((x) => x.matelas || (dep(x) && x.montant === 0) || (x.l === "revenus" && x.montant !== undefined && x.verbe !== "recu" && (x.etat === "pas" || (!x.etat && !vu.fait)))), sansVerbe = (x) => dep(x) && !x.verbe && !x.etat && !x.carte && !x.chaque && !x.prevu;
  const doute = !vu.fait && !plan && !parts && !deja && L.some(sansVerbe); if (doute && !(L.length > 1 && L.every(dep))) return null; const prevue = (x) => x.chaque || x.prevu || (plan && !x.chez && !x.verbe && !x.etat && !x.carte);
  const nomDe = (x) => D.dire(x.dit || x.mots.join(" ")), date = (x) => (x.jour ? { jour: x.jour } : x.date || {}), sur = (x) => (x.compte ? { compte: x.compte } : {}), R = [], Q = [];
  const noter = (x) => A("depense-noter", { montant: x.montant, note: nomDe(x), ...(x.x ? { poste: x.x.id } : {}), ...sur(x), ...date(x) }), prevoir = (x) => A("ligne-mettre", { liste: "depenses", ...(x.x ? { id: x.x.id, nom: x.x.nom } : { nom: x.nom || nomDe(x) }), montant: x.montant, ...sur(x) });
  if (parts) { const x = L[0], P = {}; for (const y of L) { if (!y.compte || y.x !== x.x) return null; P[y.compte] = (P[y.compte] || 0) + y.montant; } if (!x.x || Object.keys(P).length !== L.length) return null; return { actions: [A("ligne-mettre", { liste: "depenses", id: x.x.id, nom: x.x.nom, montant: Object.values(P).reduce((a, b) => a + b, 0), parts: P })], question: null, sur: 0.6 }; }
  for (const x of L) {
    const dit = x.etat || x.verbe;
    if (x.charges) { if (!["passe", "paye", "recu"].includes(dit)) return null; R.push(A("lignes-passees", { liste: "charges", passee: true })); continue; }
    if (x.matelas) { R.push(A("matelas", { montant: x.montant })); continue; }
    if (x.div || x.lieu) {
      const T = x.lieu ? trouverActifs({ nom: x.lieu }, E) : []; if (T.length !== 1 || x.etat === "pas" || !(x.montant > 0)) return null; const a = T[0], base = { id: a.id, nom: a.nom, montant: x.montant };
      if (x.div) { R.push(A("actif-mouvement", { ...base, sens: "revenu" })); continue; }
      if (x.verbe === "mis" || x.virement || ["passe", "recu"].includes(x.etat)) { // le virement prévu chaque mois est déjà une charge : elle passe, et l'argent n'est pas compté deux fois
        const p = m.charges.find((y) => y.montant === x.montant && !estPassee(y) && trouverActifs({ nom: y.nom.replace(/\s*\(.*\)$/, "") }, E).some((z) => z.id === a.id)); if (p) R.push(A("ligne-passee", { liste: "charges", id: p.id, nom: p.nom, passee: true })); R.push(A("actif-mouvement", { ...base, sens: "achat", ...(p ? { argent: "rien" } : { cote: true }) })); continue;
      }
      if (L.length < 2 && (x.verbe || x.etat || DEDANS.test(nu(phrase)))) return null; Q.push({ i: R.push(A("actif-mouvement", { ...base, sens: "achat", cote: true })) - 1, a, x }); continue;
    }
    if (x.virement) return null;
    if (seule(x)) { if (!x.compte || dit) return null; R.push(A("solde", { compte: x.compte, montant: x.montant, passes: [] })); continue; }
    if (x.rembourse) { R.push(A("ligne-mettre", { liste: "revenus", nom: `Remboursement ${nomDe(x)}`, montant: x.montant, unefois: true, nouveau: true, libre: true, passee: true, ...sur(x) })); continue; }
    if (x.l && x.l !== "depenses") {
      const rev = x.l === "revenus", v = x.montant, fait = x.etat || (rev ? x.verbe === "recu" && "recu" : x.verbe === "paye" && "paye"), qui = x.x ? { id: x.x.id, nom: x.x.nom } : { nom: x.nom }; if (rev && x.verbe === "paye") return null; if (fait === "pas" && v === undefined) continue; if (v === undefined && (!fait || !x.x)) return null;
      if (L.length === 1 && x.x && estPassee(x.x) && v === x.x.montant) return null; if (x.x && fait && fait !== "pas" && (v === undefined || v === x.x.montant)) { R.push(A("ligne-passee", { liste: x.l, ...qui, passee: true })); continue; }
      R.push(A("ligne-mettre", { liste: x.l, ...qui, montant: v, ...(x.compte && x.compte !== x.x?.compte ? sur(x) : {}), ...(fait ? { passee: fait !== "pas" } : {}), ...(x.jour && !(rev && fait) ? { jour: x.jour } : {}), ...(x.unefois && !x.x ? { unefois: true } : {}) })); continue;
    }
    if (x.donne && L.length > 1 && m.comptes.length === 1 && !PROCHE.test(x.mots.join(" "))) { R.push(A("ligne-mettre", { liste: "revenus", nom: nomDe(x), montant: x.montant, passee: true, unefois: true, nouveau: true, libre: true })); continue; }
    if (x.etat === "pas" || (libre(x) && [x.verbe, x.etat].includes("recu"))) return null; R.push(prevue(x) ? prevoir(x) : noter(x));
  }
  if (!R.length || Q.length > 1) return null; const rang = (a) => (a.nom === "solde" ? 2 : a.nom === "matelas" ? 1 : 0); R.sort((a, b) => rang(a) - rang(b)); // le solde contient déjà ce qui vient d'être dit
  const un = L.length === 1 && L[0]; if (un && !(Q.length || vu.mien || un.carte || (un.l === "depenses" && un.chaque) || (un.lieu && un.etat) || (un.l && un.l !== "depenses" && un.etat && un.etat !== "pas" && un.montant !== undefined) || (dep(un) && (un.etat || vu.nu || (deja && sansVerbe(un)))))) return null; // une seule chose, dite simplement : les autres lecteurs la connaissent déjà
  if (doute) return { actions: [], sur: 1, tard: true, question: ensemble(L.map((x) => ({ x: x.montant, nom: nomDe(x), o: { faite: noter(x), prevue: prevoir(x) }, q: interroger("", [{ texte: "Déjà payé", actions: [noter(x)] }, { texte: "Prévu pour le mois", actions: [prevoir(x)] }]).question }))) };
  if (Q.length) {
    const { i, a, x } = Q[0], autre = (b) => R.map((r, k) => (k === i ? b : r)), dit = (x.montant / 100).toLocaleString("fr-FR", { minimumFractionDigits: x.montant % 100 ? 2 : 0 });
    return { actions: [], sur: 1, question: { texte: `${dit}\u00a0€ sur « ${a.nom} », c’est quoi ?`, attend: null, choix: [{ texte: "De l’argent ajouté", actions: R }, { texte: "Ce qu’il y a dessus", actions: autre(A("actif-mettre", { id: a.id, nom: a.nom, montant: x.montant, sens: "gain" })) }, { texte: "De l’argent retiré", actions: autre(A("actif-mouvement", { id: a.id, nom: a.nom, montant: x.montant, sens: "vente" })) }] } };
  }
  return { actions: R, question: null, sur: L.some((x) => x.faute) ? 0.6 : 1 };
}
