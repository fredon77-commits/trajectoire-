// L'épargne conseillée et le gel, comptés et dits de la même façon par l'écran et par Pépite. Et de petites aides partagées : fusion d'effets, accords.
import { bilanDe, moisNom, parcours } from "../etat.js";
import { eur } from "../ui.js";
import { geler, somme } from "../calculs/budget.js";
import { leRelais } from "./moisparle.js"; import { quelJour } from "./epargnedite.js";
import { nu } from "./mots.js";
import { montants } from "./nombres.js";

const A = (nom, args = {}) => ({ nom, args }), dire = (texte) => ({ reponse: { texte } });
/** « et 1 autre », « et 3 autres ». */
export const etAutres = (n) => `et ${n} autre${n > 1 ? "s" : ""}`;

/* --- geler --- */
// Le gel d'un mois se garde en total (calculs/budget.js), mais une personne gèle ce qui est encore sur son compte : ce qui est déjà mis de côté s'y ajoute.
export const dejaMis = (m) => somme(m.versements || [], (v) => v.montant);
/** Geler v en plus de ce qui est déjà mis de côté : la fin de mois baisse vraiment de v. */
export const gelerReste = (m, v) => (v > 0 ? geler(m, dejaMis(m) + v) : m);
/** La somme encore gelée après « 300 », « 300 de plus » ou « 300 de moins ». b : bilanDe(m). */
export const resteGele = ({ montant, plus, moins }, b) => (plus ? b.gelReste + montant : moins ? b.gelReste - montant : montant);
const LE_GEL = "(?:(?:mon |l |le |la |ma |cette |de l |de mon |du |a l |a mon |au |dans le |dans mon |sur le |sur mon )?(?:(?:epargne|somme|argent|montant)(?: deja)? gelee?|gel))", PLUS_DE = "(?:(?:de|en) plus|supplementaires?|encore)";
const POLI = /^(?:(?:et|bon|alors|ok|oui|stp|svp|pepite|du coup|finalement|en fait) )*(?:(?:je (?:veux|voudrais|souhaite)|j aimerais|tu (?:peux|pourrais)|peux tu|pourrais tu|il faut|faut)(?: que tu)? )?(?:(?:me|m) )?/, FIN = /(?: (?:stp|svp|s il te plait|merci|maintenant|ce mois(?: ci)?|du mois|pour ce mois(?: ci)?))+$/;
const forme = (x) => new RegExp(`^(?:${x})$`), GELE = "(?:re)?gel(?:e|es|er|ez)(?: moi)?(?: en)?", AJOUTE = "(?:r?ajoute[rsz]?|remets?|remettre|mets?|mettre)(?: moi)?", MONTE = "(?:augmente[rsz]?|monte[rsz]?|rallonge[rsz]?)", BAISSE = "(?:baisse[rsz]?|diminue[rsz]?|reduis|reduire|descends?|descendre)", OTE = "(?:enleve[rsz]?|retire[rsz]?|sors|sortir)";
const EN_PLUS = forme(`${GELE} (?:encore|aussi) xsomme(?: ${PLUS_DE})?|${GELE} xsomme(?: d epargne)? ${PLUS_DE}(?: d epargne)?|${GELE} ${PLUS_DE} xsomme|(?:encore )?xsomme (?:${PLUS_DE} )?(?:a geler(?: ${PLUS_DE})?|${LE_GEL} ${PLUS_DE})|${AJOUTE} (?:encore )?xsomme (?:${PLUS_DE} )?${LE_GEL}(?: ${PLUS_DE})?|${AJOUTE} (?:encore )?xsomme ${PLUS_DE} a geler|${MONTE} ${LE_GEL} (?:de|d) xsomme(?: ${PLUS_DE})?`);
const EN_MOINS = forme(`degel(?:e|es|er|ez)(?: moi)? (?:seulement |juste |que )?xsomme(?: (?:seulement|(?:sur|de|d) ${LE_GEL}))?|${GELE} xsomme de moins|${BAISSE} ${LE_GEL} (?:de|d) xsomme|${OTE} xsomme ${LE_GEL}`), FIXE = forme(`${GELE} xsomme(?: d epargne)?|(?:${MONTE}|${BAISSE}|passe[rsz]?|change[rsz]?|mets?|mettre) ${LE_GEL} a xsomme`);
// « Je peux geler 300 de plus ? » : ce que ça donnerait, sans rien toucher.
const QUESTION = new RegExp(`^(si je gele|(?:est ce que )?(?:je peux|je pourrais|on peut|puis je)(?: encore)? geler) xsomme( ${PLUS_DE})?(?: (?:il me reste\\w*|ca me laisse|ca fait|il restera\\w*)(?: (?:combien|quoi))?(?: (?:a la )?fin (?:de|du) mois)?)?$`);
function peutGeler(m, v, plus, si) {
  const b0 = bilanDe(m), tout = plus ? b0.gelReste + v : v, b = bilanDe(gelerReste(m, tout)), dis = `Dis « gèle ${eur(v)}${plus ? " de plus" : ""} »`;
  if (b.gelManque) return dire(`C’est trop juste : avec ${eur(tout)} gelés, il te manquerait ${eur(b.gelManque)} à la fin du mois.${b.gelPossible > b.dejaPlace ? ` Tu peux aller jusqu’à ${eur(b.gelPossible - b.dejaPlace)}.` : ""}`);
  const court = b.finApres < b.matelas; return dire(`${si || court ? "" : "Oui. "}Avec ${eur(tout)} gelés, il te resterait ${eur(b.finApres)} à la fin du mois${court ? `, moins que ton matelas de ${eur(b.matelas)}` : ""}. ${dis} et je le fais.`);
}
/** « Gèle 300 de plus », « ajoute 300 à mon épargne gelée », « dégèle 300 » : la phrase entière, ou null. Une question, un projet ou un regret n'en sont pas. */
export function gelPhrase(phrase, E) {
  const m = E.mois?.[E.courant], M = m?.genere && parcours() !== "budget" ? montants(phrase) : []; if (M.length !== 1 || !(M[0].centimes > 0)) return null;
  const s = nu(`${phrase.slice(0, M[0].debut)} xsomme ${phrase.slice(M[0].fin)}`).replace(POLI, "").replace(FIN, ""), v = M[0].centimes, geste = (x = {}) => ({ sur: 1, actions: [A("epargne-geler", { montant: v, ...x })] });
  const q = QUESTION.exec(s); if (q && (q[2] || q[1] !== "si je gele")) return peutGeler(m, v, !!q[2], q[1] === "si je gele");
  if (/^(?:je (?:vais|compte|pense) )?gel(?:e|er)\b.*\b(?:le |au )?mois (?:prochain|d apres)$/.test(s)) return dire("Je gèle seulement l’épargne du mois en cours. Redis-le-moi le mois prochain, et je le fais.");
  return EN_PLUS.test(s) ? geste({ plus: true }) : EN_MOINS.test(s) ? geste({ moins: true }) : FIXE.test(s) ? geste() : null;
}
/** La même chose au milieu d'une phrase qui dit plusieurs gestes. s : le morceau, sans accents. */
export const gelDit = (s, v) => (!(v > 0) ? null : /\bdegel\w* (?:moi )?xm\d/.test(s) ? A("epargne-geler", { montant: v, moins: true }) : /\bgel(?:e|es|er|ez)\b.*\b(?:(?:de|en) plus|supplementaires?|encore)\b/.test(s) && !/\bplus (?:besoin|envie)\b/.test(s) ? A("epargne-geler", { montant: v, plus: true }) : null);

/* --- pourquoi ce montant --- */
/** Ce que l'épargne conseillée laisse exprès sur le compte pour tenir jusqu'à la paye du mois d'après, en centimes. Zéro s'il n'y a rien à expliquer. */
export function pourLaSuite(b) {
  if (b.gel || !b.jusqua) return 0; const x = b.fin + (b.dejaPlace - b.aSortir) - b.matelas - b.repris - b.garde - b.epargne; return x >= 100 ? x : 0;
}
const jusque = (b) => `jusqu’à « ${b.jusqua.nom} », ${leRelais(b.jusqua)}`;
/** La phrase de la carte : « Le reste, 2 659 €, doit te servir jusqu’à « Salaire », le 28 février ». */
export const motSuite = (b) => (pourLaSuite(b) ? `Le reste, ${eur(pourLaSuite(b), { rond: true })}, doit te servir ${jusque(b)} : il paie ce qui passe avant.` : "");

/** En fin de mois, les budgets de quelques jours ne disent pas ce que coûte un mois entier : on compte le mois d'après au même rythme, et on le dit. */
export const motRythme = (b) => (b.auRythme && b.jusqua ? `J’ai compté tes dépenses des derniers jours comme si elles duraient tout ${moisNom(b.jusqua.cle)}. Prépare ${moisNom(b.jusqua.cle)}, et le montant sera plus juste.` : "");

const POURQUOI = /\b(?:pourquoi|pourkoi|prquoi|pq|pk|pkoi|comment|d ou (?:vien\w*|sor\w*)|explique\w*|quel (?:est le )?calcul|le calcul|c est quoi ce)\b/, COTE = /\b(?:epargne|epargner|(?:mettre|mets|mis) (?:\w+ ){0,5}de cote|de cote)\b/;
const CHIFFRE = /\b(?:conseill\w*|propos\w*|calcul\w*|affich\w*|trouv\w*|dis|dit|si peu|si bas\w*|si faible|seulement|pas plus|que \d|alors qu|montant|plus que ca|pas (?:mettre |epargner )?plus)\b|\d{2,}/;
const AILLEURS = /\b(?:livrets?|ldds?|lep|pel|cel|pea|per|cto|bourse|actions?|etf|cryptos?|bitcoin|or|assurance|scpi|placements?|placer|investi\w*|repartition|precaution|secours|salariale|retraite|gel\w*|degel\w*|taux|interets?|noel|vacances|enfants?)\b/;
const PEINE = /\b(?:j arrive|je n arrive|arrive jamais|pas reussi|du mal)\b/, EN_GENERAL = /^(?:(?:et|mais|bon|alors) )*comment (?:je (?:peux|pourrais|fais pour|dois) |on (?:peut|fait pour) |faire pour )?(?:bien |mieux )?(?:epargner|mettre)\b|^(?:(?:et|mais|bon|alors) )*(?:pourquoi|comment) (?:faut il |il faut |faire pour |on doit |bien |mieux |faire )?(?:epargner|mettre (?:de l argent |de cote ))/, PRIX = /\b(?:depens\w*|pay\w*|achet\w*|recu|touche)\b/;
/** « Pourquoi tu me conseilles 3 739 € d'épargne et pas plus ? » */
export function pourquoiEpargne(s, E) {
  if (parcours() === "budget" || s.length > 140 || !POURQUOI.test(s) || !COTE.test(s) || !CHIFFRE.test(s) || AILLEURS.test(s) || PEINE.test(s) || EN_GENERAL.test(s) || PRIX.test(s)) return null;
  const m = E.mois?.[E.courant]; return m?.genere && m.matelas !== null ? direPourquoi(m) : null;
}
export function direPourquoi(m) {
  const b = bilanDe(m), avant = b.fin + (b.dejaPlace - b.aSortir), suite = pourLaSuite(b), x = b.epargne;
  if (b.gel) return dire(`${eur(b.gelReste || b.gel)}, c’est la somme que tu as gelée toi-même. Dis « dégèle » et je recalcule l’épargne possible.`);
  if (b.sansJour) return dire(quelJour(b));
  return dire(`Sans rien mettre de côté, il te resterait ${eur(avant)} à la fin du mois. J’en garde ${eur(b.matelas)}, ton matelas.${b.repris ? ` J’enlève aussi ${eur(b.repris)}, que tu avais repris sur ton épargne.` : ""}${b.garde ? ` Ce mois-ci, il rentre peu : je garde encore ${eur(b.garde)} de réserve.` : ""}${suite ? ` Je garde aussi ${eur(suite)} pour payer ce qui passe avant « ${b.jusqua.nom} », ${leRelais(b.jusqua)}.` : ""} Le reste, c’est ce que tu peux mettre de côté : ${eur(x)}${b.dejaPlace ? `, dont ${eur(Math.min(x, b.dejaPlace))} déjà mis` : ""}. Si ton matelas change, ce chiffre change aussi.`);
}

/* --- les effets d'une carte, quand plusieurs gestes se suivent --- */
const TOTAUX = ["finMois", "net", "epargne", "impot", "seuil"], A_ELLE = ["gain", "encaisse", "revenus", "place"], est = (x) => x !== null && x !== undefined;
/** Une seule liste d'effets. Le gain d'une ligne ne se mélange jamais avec celui d'une autre : chacun garde son nom. */
export function fusionnerEffets(P) {
  const M = new Map(), sienne = (l) => A_ELLE.includes(l.cle) && l.de; for (const l of P.flat()) { const k = `${l.cle} ${TOTAUX.includes(l.cle) ? "" : sienne(l) ? l.de.id : l.nom}`, v = M.get(k); M.set(k, v ? { ...l, avant: v.avant, ecart: est(v.avant) && est(l.apres) ? l.apres - v.avant : l.ecart, estime: v.estime || l.estime } : l); }
  const L = [...M.values()], plusieurs = (cle) => new Set(L.filter((l) => l.cle === cle && l.de).map((l) => l.de.id)).size > 1;
  return L.map((l) => (sienne(l) && plusieurs(l.cle) && !l.nom.endsWith(`, ${l.de.nom}`) ? { ...l, nom: `${l.nom}, ${l.de.nom}` } : l)).filter((l) => l.avant !== l.apres || l.note || P.length < 2);
}

/* --- une période du patrimoine --- */
const leJourDit = (d) => { const x = new Date(`${d}T12:00:00`), n = x.getDate(); return `${n === 1 ? "1er" : n} ${x.toLocaleDateString("fr-FR", { month: "long", ...(Date.now() - x > 300 * 864e5 ? { year: "numeric" } : {}) })}`; };
/** « sur 7 jours », ou ce qui est vrai quand il manque un prix : « depuis le 28 décembre », comme l'écran. r : ce que rend periode(). */
export const dureeVraie = (r, k, mot) => (k === "achat" ? mot : r.melange ? `${mot}, avec un prix du ${leJourDit(r.melange)}` : !r.complet && r.depuis && ["cours", "recent"].includes(r.raison) ? `depuis le ${leJourDit(r.depuis)}` : mot);
