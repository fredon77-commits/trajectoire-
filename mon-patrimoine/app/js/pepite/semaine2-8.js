// Les placements, les titres, les espèces chez le courtier et le PEA : ce que la personne demande, ou note, avec ses mots à elle.
//   placementsDits(dit, E)       -> { reponse: { texte } } | { question } | { actions } | { redit, revoir }, ou null
//   suiteDite(dit, E, sujet)     -> pareil, juste après une réponse sur un placement : « et si je vends la moitié ? », « et en pourcentage ? »
//   payeDepuis(q, phrase, E)     -> le choix visé par « mon compte-titres », à « Tu as payé depuis où ? ». undefined : elle n'en parle pas. null : ce n'est pas ce compte-là
// Seulement dans le parcours patrimoine. Rien n'est écrit ici : une réponse, ou une action que Pépite relit avant de noter.
import { parcours, auj, moisNom } from "../etat.js";
import { eur as ecrire, pluriel } from "../ui.js";
import { FISCAL } from "../contenu/taux.js";
import { classeDe, mesurer } from "../calculs/patrimoine.js";
import { aParts, clePortefeuille, enveloppeDe } from "../calculs/mouvements.js";
import { positions, periode, portefeuilles } from "../calculs/performance.js";
import { simuler } from "../calculs/effets.js";
import { somme } from "../calculs/budget.js";
import { instantane } from "../services/cours.js";
import { nu, bien } from "./mots.js";
import { montants } from "./nombres.js";
import { citer } from "./placements.js";
import { trouverActifs } from "./actions.js";
import { courtier, motsCourtier, PLATEFORMES } from "./titre.js";
import { connu, nommes } from "./titres-connus.js";

const eur = (c) => ecrire(c, { clair: true }), A = (nom, args = {}) => ({ nom, args }), dit = (texte) => ({ reponse: { texte } }), r = (t) => new RegExp(t);
const taux = (v) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`, signe = (v) => `${v > 0 ? "+" : ""}${taux(v)}`, nbr = (q) => q.toLocaleString("fr-FR", { maximumFractionDigits: 8 });
const cap = (s) => s[0].toUpperCase() + s.slice(1), enListe = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || "");
const net = (t) => t.replace(/ a (?=\d)/g, " à ").replace(/(\d|€|euros?) (?:lune|lun|l une)(?![\p{L}’'])/giu, "$1 l’une"); // « 4 apple a 228 lune »
const hier = () => auj(new Date(Date.now() - 864e5));
const jourDit = (d) => `${+d.slice(8) === 1 ? "1er" : +d.slice(8)} ${moisNom(d.slice(0, 7)).toLowerCase().replace(/ \d{4}$/, "")}${d.slice(0, 4) === auj().slice(0, 4) ? "" : ` ${d.slice(0, 4)}`}`;
// La phrase en minuscules, sans accents, lettre pour lettre : une place ici est la même place dans la phrase d'origine. Les décimales et le % restent.
const plat = (t) => String(t).replace(/[^\x00-\x7f]/g, (c) => { const x = c.normalize("NFD")[0].toLowerCase(); return /[a-z€]/.test(x) ? x : " "; }).toLowerCase().replace(/[^a-z0-9%€.,]/g, " ").replace(/[.,](?!\d)|(?<!\d)[.,]/g, " ");
const fautes = (s) => s.replace(/\ben? at+[ea]n?te?s?\b/g, "en attente").replace(/\bj(?=(?:re)?(?:vends?|vendais|vendrais|retires?|sors) )/g, "j ").replace(/\bmoit(?:ier|iee|iees|ies)\b/g, "moitie");
const serre = (t) => fautes(plat(t).replace(/ +/g, " ").trim());

const DEB = "(?:(?:et|bon|alors|dis|dis moi|donne moi|pepite|donc|ok|mais|en fait|au fait|du coup|stp|salut|bonjour|hello|euh|ben|bah|aujourd hui|en ce moment|actuellement) )*", CB = "(?:combien|combiens|combi1|conbien|konbien|kombien|combein|cbien|cmb|cb)", LE = "(?:(?:le|la|les|l|mon|ma|mes|notre|nos|du|de|d) )*";
const FIN = "(?: (?:stp|svp|merci|pepite|maintenant|aujourd hui|actuellement|du coup|en ce moment|a peu pres|environ|exactement|en gros|pour l instant|s il te plait|en tout|au total|total|en euros?|a ce jour|la|deja))*", QUI = "([a-z0-9][a-z0-9 ]{1,40}?)";

// --- ce qu'elle a ---------------------------------------------------------------------------------------------------------
const places = (E) => positions(E, { vue: "tout", cours: instantane() }).filter((p) => p.valeur > 0);
const PORTE = { pea: "PEA", cto: "compte-titres", "assurance-vie": "assurance vie", per: "PER", crypto: "compte crypto" }, ta = (e) => (e === "assurance-vie" ? "ton assurance vie" : `ton ${PORTE[e] || "portefeuille"}`);
const porteDe = (a) => `${PORTE[enveloppeDe(a)] || "portefeuille"}${a.plateforme ? ` ${a.plateforme}` : ""}`;
const nomme = (p, P) => (p.a.classe === "especes-titres" || P.some((x) => x !== p && nu(x.nom) === nu(p.nom)) ? `${p.nom} (${porteDe(p.a)})` : p.nom);
/** Ce qui n'est pas compté avec les placements : « ton logement et ton crédit ». */
function dehors(E) {
  const ids = new Set(places(E).map((p) => p.id)), H = E.actifs.filter((a) => !ids.has(a.id) && mesurer(a).valeur > 0), n = (f) => H.filter(f).length, dire = (k, un, des) => k && (k > 1 ? des : un);
  return enListe([n((a) => classeDe(a).groupe === "disponible" && !["compte-courant", "especes", "neobanque"].includes(a.classe)) ? "ton épargne" : "", dire(n((a) => classeDe(a).groupe === "immobilier" && !classeDe(a).dette), "ton logement", "tes logements"), dire(n((a) => classeDe(a).groupe === "objets"), "tes objets", "tes objets"), dire(n((a) => ["compte-courant", "especes", "neobanque"].includes(a.classe)), "ton compte courant", "tes comptes courants"), dire(n((a) => classeDe(a).dette), "ton crédit", "tes crédits")].filter(Boolean));
}
const VIDE = () => dit("Tu n’as pas encore de placement noté. Dis-moi par exemple « j’ai 500 euros de Bitcoin », et je l’ajoute.");
const LOGE = /^(?:appart\w*|maison|logement|studio|residence(?: principale)?|baraque|immo\w*|bien immo\w*)$/;
/** Les lignes que ce nom désigne, sans jamais en prendre une au hasard. */
function lignes(n, E) {
  const s = n.trim().replace(/^(?:(?:le|la|les|l|mon|ma|mes|notre|nos|ligne|action|actions|titres?|parts?|placement|de|d|du) )+(?=[a-z0-9])/, ""); if (!s || s.length < 2 || /^(?:un|une|des|ca|tout|tous|toutes|rien|moitie)\b/.test(s)) return [];
  const L = trouverActifs({ nom: s }, E); if (L.some((x) => nu(x.nom) === s)) return L; const c = citer(s, E); if (L.length && c.L.length && !c.porte && !c.reste && (c.forts.length || L.length === 1)) return L;
  const I = LOGE.test(s) ? E.actifs.filter((a) => classeDe(a).groupe === "immobilier" && !classeDe(a).dette) : [], P = I.filter((a) => a.classe === "residence"); return P.length === 1 && /maison|residence|baraque|logement/.test(s) ? P : I;
}

// --- « Combien valent mes placements ? » : le grand chiffre de la page Patrimoine, sans la maison ni le crédit ---------------------------
const PLAC = "(?:placements?|placemens|plassements?|investissements?|investissement)", VAL = "(?:valent|vaut|vale|vallent|valen|vaux|pesent?|representent?|font|fait|sont a|totalisent?)", SANS = "(?: (?:sans|hors|en dehors de|a part|sans compter) (?:(?:la|ma|mon|le|l|les|mes|et|ni) )*(?:maison|appart\\w*|logement|immo\\w*|residence|credits?|pret)(?: (?:et|ni) (?:(?:la|ma|mon|le|l|les|mes) )*(?:maison|appart\\w*|credits?|pret|immo\\w*))?)?";
const VALENT = [r(`^${DEB}${CB} (?:est ce que )?(?:ca )?${VAL} (?:tous |toutes )?(?:mes|nos) ${PLAC}${FIN}${SANS}${FIN}$`), r(`^${DEB}(?:tous )?(?:mes|nos) ${PLAC} (?:ca |ils |elles )?${VAL} ${CB}${FIN}${SANS}${FIN}$`), r(`^${DEB}(?:quelle? est |c est quoi |c est combien |${CB} fait )?(?:la |le |l )?(?:valeur|total|montant|somme)(?: totale?| actuelle?| globale?)? (?:de |d )?(?:tous )?(?:mes|nos) ${PLAC}${FIN}${SANS}${FIN}$`),
  r(`^${DEB}(?:(?:j ai|on a) ${CB} (?:de |d argent |de sous |d euros )?(?:en |dans mes |sur mes )?(?:place|${PLAC})|${CB} (?:d argent |de sous |d euros )?(?:j ai|on a|ai je|est ce que j ai) (?:deja |d argent )?(?:en |dans mes |sur mes |de )?(?:place|places|${PLAC}))${FIN}${SANS}${FIN}$`)];
function valeurs(s, E) {
  if (!VALENT.some((x) => x.test(s))) return null; const P = places(E); if (!P.length) return VIDE(); const h = dehors(E);
  return dit(`Tes placements valent ${eur(somme(P, (p) => p.valeur))}, sur ${pluriel(P.length, "ligne")}.${h ? ` C’est sans compter ${h}.` : ""}`);
}

// --- « Quel est mon plus gros placement ? » : ses lignes par taille. Un constat, jamais un avis ------------------------------------------
const TAILLE = "(gros|grosse|grosses|gro|grand|grande|grands|grandes|important|importante|importants|importantes|petit|petite|petits|petites)", CHOSE = "(?:placements?|plassements?|lignes?|positions?|investissements?|actifs?)", NB = { deux: 2, trois: 3, quatre: 4, cinq: 5, dix: 10 };
const GROS = [r(`\\b(?:mon|ma|mes|nos)(?: (\\d+|deux|trois|quatre|cinq|dix))? (?:plus |\\+ ?)${TAILLE}(?: (\\d+|deux|trois|quatre|cinq|dix))? ${CHOSE}\\b`), r(`\\b(?:mes|nos) ${CHOSE}(?: classes| tries| ranges)? (?:par (?:taille|valeur|montant|ordre de taille)|d[ue]s? plus (gros|grand|petit) au plus (?:petit|gros|grand))`), r(`\\b(?:classe|trie|range|liste)(?: moi)? (?:mes|nos) ${CHOSE} (?:par (?:taille|valeur|montant)|d[ue]s? plus (gros|grand|petit))`), /\b(?:dans|sur) (?:quoi|quel placement|quelle ligne) (?:est ce que )?(?:j ai|ai je|on a) (?:mis |place |investi )?le plus(?: d argent| de sous| place| investi| mis)?$/, r(`^${DEB}(?:ou|dans quoi) (?:est ce que )?(?:j ai|ai je) (?:mis |place )?le plus d argent (?:place|investi)$`), r(`\\bmon ${CHOSE} (?:le|la) plus ${TAILLE}\\b`)];
function parTaille(s, E) {
  const i = GROS.findIndex((x) => x.test(s)); if (i < 0 || /\b(?:gains?|pertes?|perf\w*|frais|impots?|risque\w*|vendre|vends?|choisir|augmenter|diminuer)\b/.test(s)) return null; const P = places(E).sort((a, b) => b.valeur - a.valeur); if (!P.length) return VIDE();
  const m = GROS[i].exec(s), petit = /\bplus (?:petit|petite|petits|petites)\b/.test(s) && !/\bau plus petit\b/.test(s), T = somme(P, (p) => p.valeur), L = petit ? [...P].reverse() : P, un = (p) => `${nomme(p, P)} : ${eur(p.valeur)}, soit ${taux((p.valeur / T) * 100)}`, n = i === 0 && +(NB[m[1] || m[3]] || m[1] || m[3] || 0), tri = i === 1 || i === 2, seul = !tri && !n && !/\bmes\b/.test(m[0]);
  if (L.length === 1) return dit(`Tu n’as qu’un placement noté : ${nomme(P[0], P)}, ${eur(P[0].valeur)}.`); const mot = petit ? "petit" : "gros", K = L.slice(0, n || (seul ? 5 : 10)), reste = L.length - K.length, fin = reste > 0 && !n ? `\n- Et ${pluriel(reste, "autre ligne", "autres lignes")}` : "";
  return dit(seul ? `Ton plus ${mot} placement : ${nomme(K[0], P)}, ${eur(K[0].valeur)}, soit ${taux((K[0].valeur / T) * 100)} de tes placements.\nEnsuite :\n${K.slice(1).map((p) => `- ${un(p)}`).join("\n")}${fin}` : `Tes ${n ? `${K.length} plus ${petit ? "petits" : "gros"} placements` : `placements, du plus ${mot} au plus ${petit ? "gros" : "petit"}`} :\n${K.map((p) => `- ${un(p)}`).join("\n")}${fin}`);
}
// « Combien j'ai investi en tout ? » : ce qu'elle a payé pour ses lignes qui bougent, et ce que ça vaut.
const INVESTI = [r(`^${DEB}${CB} (?:d argent |de sous |d euros )?(?:est ce que )?(?:j ai|ai je|on a) (?:deja |bien )?(?:investi|investie?s?|mis en bourse|mis dans mes ${PLAC}|verse sur mes ${PLAC})${FIN}(?: depuis le debut)?${FIN}$`), r(`^${DEB}(?:j ai|on a) (?:deja )?(?:investi|mis dans mes ${PLAC}) ${CB}(?: d argent| de sous)?${FIN}(?: depuis le debut)?$`), r(`^${DEB}(?:quel est |c est quoi |quelle est )?(?:le |la |mon )?(?:total|montant|somme|argent)(?: total)? (?:que j ai )?investie?s?${FIN}$`)];
function investi(s, E) {
  if (!INVESTI.some((x) => x.test(s))) return null; const P = places(E); if (!P.length) return VIDE(); const V = P.filter((p) => !/^garanti/.test(p.nature)), su = V.filter((p) => p.cout !== null), S = P.filter((p) => !V.includes(p)), dort = S.length ? ` À côté, tu as ${eur(somme(S, (p) => p.valeur))} sur ${enListe([...new Set(S.map((p) => p.nom))].map((n) => `« ${n} »`))}.` : "";
  if (!V.length) return dit(`Tu n’as rien noté qui monte ou qui baisse, comme la bourse ou la crypto.${dort.replace(" À côté, tu", " Tu")}`); if (!su.length) return dit(`Tes lignes qui bougent valent ${eur(somme(V, (p) => p.valeur))}, mais il me manque ce que tu as payé. Note-le sur la fiche de chaque ligne et je te dis le total investi.`);
  const c = somme(su, (p) => p.cout), v = somme(su, (p) => p.valeur), g = v - c, trou = V.length - su.length;
  return dit(`Tu as investi ${eur(c)} dans tes ${su.length > 1 ? `${su.length} lignes qui bougent` : "placements qui bougent"}. Aujourd’hui, ça vaut ${eur(v)}, soit ${eur(Math.abs(g))} de ${g < 0 ? "moins" : "plus"}.${trou ? ` Il me manque ton prix d’achat pour ${pluriel(trou, "ligne")}.` : ""}${dort}`);
}

// --- « Combien j'ai de cash sur mon compte-titres ? » : les espèces en attente, jamais le compte courant ---------------------------------
const CASH = "(?:cash|kash|especes?|liquidites?|liquide|(?:argent|sous|thunes?|fric|pognon) (?:en attente|qui (?:attend\\w*|dort|traine)|dispo\\w*|libre|non investie?|pas investie?|pas place)|non investie?|en attente)", ENVS = [[/\bpea\b/, "pea"], [/\b(?:comptes?|compt|cptes?|conte) (?:de )?(?:titres?|tires?|titr|bourse)\b|\bcto\b/, "cto"], [/\b(?:compte|portefeuille|plateforme) crypto\b/, "crypto"]];
const chezCourtier = (s) => /\b(?:courtiers?|brokers?|plateformes? (?:de bourse|de trading)|portefeuilles? titres?)\b/.test(s), enveloppeDite = (s) => ENVS.find(([x]) => x.test(s))?.[1] || null;
function especes(s, phrase, E) {
  const enAttente = /\b(?:especes?|cash|kash|argent|liquidites?|sous|thunes?|fric)\b.*\ben attente\b|\ben attente\b.*\b(?:courtier|cto|pea|titres)\b/.test(s), c = courtier(s, true), env = enveloppeDite(s); if (!r(`\\b${CASH}\\b`).test(s) || !(enAttente || env || c || chezCourtier(s))) return null;
  if (montants(phrase).length) return cashDit(s, phrase, E, env, c); if (!/\?\s*$/.test(phrase) && !r(`\\b${CB}\\b|\\b(?:quel|quelle|quels|quelles|montant|total|solde|reste|y a|il y a|est ce que j ai|ai je|ou est|ou sont|c est quoi)\\b|^${DEB}(?:mes |mon |l |le )?${CASH}`).test(s) || /\b(?:garder|laisser|acheter|vendre|vends|achete|investir|sert|pourquoi|comment|risque|garantie?|rapporte\w*|dois je|faut il|faire|placer|devrais|conseil\w*|mieux)\b/.test(s)) return null;
  const T = E.actifs.filter((a) => a.classe === "especes-titres"), L = T.filter((a) => (!env || enveloppeDe(a) === env) && (!c || nu(a.plateforme) === nu(c.nom))), V = L.filter((a) => mesurer(a).valeur > 0), ou = c ? ` chez ${c.nom}` : env ? ` sur ${ta(env)}` : " chez ton courtier";
  if (!V.length) return dit(L.length ? `Il n’y a plus d’espèces en attente${ou} : tout est investi ou sorti.` : `Je ne vois pas d’espèces en attente${ou} dans ce que tu as noté.${T.some((a) => mesurer(a).valeur > 0) ? ` J’en vois ailleurs : ${enListe(T.filter((a) => mesurer(a).valeur > 0).map((a) => `${eur(mesurer(a).valeur)} sur ton ${porteDe(a)}`))}.` : ""}`);
  const quoi = /\bc est quoi (?:les|des|une|ce|ces) /.test(s) ? "C’est l’argent resté chez ton courtier, après une vente par exemple. " : ""; return dit(quoi + (V.length === 1 ? `Sur ton ${porteDe(V[0])}, tu as ${eur(mesurer(V[0]).valeur)} d’espèces en attente.` : `Tu as ${eur(somme(V, (a) => mesurer(a).valeur))} d’espèces en attente :\n${V.map((a) => `- ${cap(porteDe(a))} : ${eur(mesurer(a).valeur)}`).join("\n")}`));
}
// « J'ai 500 € en attente sur mon compte-titres » : la ligne d'espèces de ce portefeuille, jamais le solde du compte courant.
function cashDit(s, phrase, E, env, c) {
  const M = montants(phrase); if (M.length !== 1 || M[0].autre || /\?/.test(phrase) || !r(`^${DEB}(?:(?:j ai|on a|il y a|y a|il me reste|il reste|mets|note|passe) |(?:mes |mon |l |le |les )?${CASH} )`).test(s) || /\b(?:retire\w*|sorti\w*|verse\w*|vire\w*|achete\w*|vendu\w*|paye\w*|recu\w*|depense\w*|courant|livret|poche|chez moi|si|voudrais|veux|vais)\b/.test(s)) return null;
  const v = Math.abs(M[0].centimes), L = E.actifs.filter((a) => a.classe === "especes-titres" && (!env || enveloppeDe(a) === env) && (!c || nu(a.plateforme) === nu(c.nom))), pose = (a) => A("actif-mettre", { id: a.id, nom: a.nom, montant: v, sens: "versement" });
  if (L.length === 1) return { actions: [pose(L[0])] }; if (L.length) return { question: { texte: "Sur quel portefeuille ?", attend: null, choix: L.map((a) => ({ texte: cap(porteDe(a)), actions: [pose(a)] })) } };
  if (!env) return { question: { texte: `${eur(v)} en attente${c ? ` chez ${c.nom}` : ""}, c’est sur quel portefeuille ?`, attend: null, choix: ["cto", "pea"].map((e) => ({ texte: cap(PORTE[e]), actions: [A("actif-mettre", { nom: "Espèces en attente", classe: "especes-titres", enveloppe: e, plateforme: c?.nom || seulePlace(e, E), montant: v, nouveau: true })] })) } };
  return { actions: [A("actif-mettre", { nom: "Espèces en attente", classe: "especes-titres", enveloppe: env, plateforme: c?.nom || seulePlace(env, E), montant: v, nouveau: true })] };
}

// « Combien j'ai sur Trade Republic ? » : ce qu'elle y a rangé, sauf si un de ses comptes porte ce nom.
function chezLui(s, E) {
  const c = courtier(s, true); if (!c || !r(`^${DEB}(?:${CB} (?:d argent |de sous |d euros )?(?:j ai|ai je|il y a|on a|est ce que j ai|vaut)|(?:j ai|il y a|on a) ${CB}(?: d argent| de sous)?) (?:sur|chez|dans)? ?(?:(?:mon|le|la|l|ma) )?(?:(?:compte|appli) )?${c.cle}${FIN}$`).test(s) || (E.mois[E.courant]?.comptes || []).some((k) => nu(k.nom).includes(c.cle))) return null;
  const P = positions(E, { vue: "tout", cours: instantane() }).filter((p) => p.valeur > 0 && (nu(p.a.plateforme) === nu(c.nom) || motsCourtier(nu(p.nom)).join(" ") === c.cle)).sort((a, b) => b.valeur - a.valeur); if (!P.length) return null;
  return dit(`Chez ${c.nom}, tu as ${eur(somme(P, (p) => p.valeur))}${P.length > 1 ? ` :\n${P.slice(0, 8).map((p) => `- ${p.nom} : ${eur(p.valeur)}`).join("\n")}` : ` : ${P[0].nom}.`}`);
}

// --- « Combien vaut Air Liquide ? », « combien vaut ma maison ? » ------------------------------------------------------------------------
const VAUT = [r(`^${DEB}${CB} (?:est ce que )?(?:ca |il |elle )?(?:vaut|vaux|vau|vo|valent|vale|pese) ${QUI}${FIN}$`), r(`^${DEB}(?:quelle est |c est quoi |quel est )?(?:la |le )?(?:valeur|montant|estimation)(?: actuelle?)? (?:de |du |d |des )${QUI}${FIN}$`), r(`^${DEB}${QUI} (?:ca |il |elle |ils )?(?:vaut|vaux|vau|valent) ${CB}${FIN}$`)];
function vaut(s, E) {
  const x = VAUT.map((v) => v.exec(s)).find(Boolean); if (!x || /^(?:un|une|des|\d+)\b|\b(?:patrimoine|si|apres|dans|quand|en \d|avant|gagne|perd|credit|pret|action moyenne)\b/.test(x[1])) return null; const L = lignes(x[1], E), un = /^(?:l |une? |la |le (?:cours |prix )?(?:de |d )?(?:l )?)(?:action|part|cours)\b/.test(x[1]);
  if (L.length === 1 && classeDe(L[0]).groupe === "crypto" && /^(?:le|un|l) /.test(x[1])) return null; // « le bitcoin » : le prix d'un seul (avoirs.js)
  if (L.length === 1 && un && aParts(L[0])) { const p = positions({ ...E, actifs: [L[0]] }, { vue: "biens", cours: instantane() })[0]; return p.prix > 0 ? dit(`Au dernier prix noté${p.prixJour ? `, le ${jourDit(p.prixJour)}` : ""}, une part « ${L[0].nom} » vaut ${eur(p.prix)}. Ta ligne de ${nbr(p.quantite)} vaut ${eur(p.valeur)}.`) : null; }
  if (!L.length && /^(?:mon|ma|mes|notre) /.test(x[1])) { const n = x[1].replace(/^\w+ /, ""); if (LOGE.test(n)) return dit("Je ne vois pas ce logement dans ton patrimoine. Dis-moi ce qu’il vaut, par exemple « mon appartement vaut 180 000 euros », et je l’ajoute."); }
  if (!L.length) { const n = connu(x[1].replace(/^(?:l|la|le|mon|ma|mes) /, "")); return n?.genre === "action" ? dit(`Je ne vois pas « ${n.nom} » dans ton patrimoine, et je n’ai pas les cours en direct.`) : null; }
  if (L.length > 6) return null; return L.length === 1 ? { actions: [A("lire", { quoi: "patrimoine", id: L[0].id, nom: L[0].nom })] } : { question: { texte: "Laquelle ?", attend: null, choix: L.map((a) => ({ texte: `${a.nom}${a.plateforme ? ` (${a.plateforme})` : ""}`, actions: [A("lire", { quoi: "patrimoine", id: a.id, nom: a.nom })] })) } };
}

// --- « Combien mes placements ont pris depuis le 1er janvier ? » : la période « Janv. » de la page Patrimoine --------------------------------
const JANVIER = /\b(?:depuis|a partir d[ue]|au) (?:le )?(?:1er|1 er|premier|1) janvier\b|\bdepuis (?:debut |le debut de |le debut |mi )?janvier\b|\bdepuis (?:le )?debut (?:de |d |de l |l )?annee\b|\bdepuis le nouvel an\b/, QUAND = [[JANVIER, "an"], [/\b(?:cette annee|c t annee)\b/, "an"], [/\baujourd hui\b|\bdepuis hier\b|\bcette semaine\b|\b(?:en|sur) (?:une|1) semaine\b|\bsur 7 jours\b/, "court"], [/\bce mois(?: ci)?\b|\b(?:en|sur) (?:un|1) mois\b|\bsur 30 jours\b/, "1m"], [/\b(?:en|sur) (?:trois|3) mois\b/, "3m"], [/\b(?:en|sur) (?:un|1) an\b/, "1a"], [/\bdepuis (?:l |mon |mes )?achats?\b/, "achat"]];
const BOUGE = /\b(?:pris|gagne|gagnes|perdu|fait|rapporte|monte|progresse|evolue|augmente|baisse|bouge|grimpe|plus value|performance|perf|gains?|donne)\b/;
function depuis(s, E) {
  const k = QUAND.find(([x]) => x.test(s))?.[1]; if (!k || !BOUGE.test(s) || !r(`\\b${CB}\\b|\\b(?:quel|quelle|est ce que|c est quoi|comment|de combien)\\b|^${DEB}(?:la |ma |mes |mon |le )?(?:performance|perf|plus value|gains?|evolution)\\b`).test(s) || /\b(?:impots?|declarer|dividendes?|interets?|loyers?|salaire|paye|revenus?|vendu\w*|depense\w*|epargne\w*|cote|patrimoine|budget)\b/.test(s)) return null;
  const tous = r(`\\b(?:mes|nos|mon) ${PLAC}\\b|\\ben bourse\\b|\\bma bourse\\b`).test(s), z = s.replace(JANVIER, " ").replace(/\b(?:cette annee|aujourd hui|depuis|hier|cette semaine|ce mois(?: ci)?|sur|en|un|une|\d+|jours?|mois|semaine|an)\b/g, " ").replace(r(`\\b${CB}\\b|\\b(?:pris|perdu|fait|plus|value|performance|perf|quelle?|est|ce|que|c|quoi|comment|a|ont|ai|on|j|t il|gagne\\w*|monte|bouge|evolue)\\b`, "g"), " ").replace(/ +/g, " ").trim();
  if (!tous && /\b(?:mes|la|en|les) cryptos?\b/.test(s) && (k === "an" || /\bpris\b/.test(s))) return { actions: [A("lire", { quoi: "gain", periode: k, classe: "crypto" })] };
  if (tous) return k === "an" || /\bpris\b/.test(s) ? { actions: [A("lire", { quoi: "gain", periode: k })] } : null; if (k !== "an" && !/\bpris\b/.test(s)) return null; const c = citer(z, E), X = c.porte ? c.L : z ? lignes(z.replace(/^(?:mon|ma|mes|le|la|l) /, ""), E) : []; if (!X.length) return null;
  return { actions: [A("lire", { quoi: "gain", periode: k, ...(X.length === 1 ? { id: X[0].id, nom: X[0].nom } : c.porte ? { ids: X.map((a) => a.id), nom: `Ton ${c.porte.nom}`.replace("Compte", "compte").replace("Assurance", "assurance"), porte: true } : { ids: X.map((a) => a.id), nom: c.nom }) })] };
}

// --- « Et si je vends la moitié ? » : le montant et l'impôt, au dernier prix noté. Rien n'est vendu ----------------------------------------
const PART = "(?:\\d[\\d ]*(?:[.,]\\d+)? ?(?:€|euros?|balles)|tout(?:e|es)?|la totalite|(?:la |une? )?moitie|(?:le |un )?tiers|(?:le |un )?quart|la moitier|\\d+(?:[.,]\\d+)? ?%|\\d+(?:[.,]\\d+)? ?pour ?cents?|\\d+(?:[.,]\\d+)?(?: parts?| actions?| titres?)?|une?|deux|trois|quatre|cinq|dix)", VENDS = "(?:re)?(?:vends?|vendais|vendait|vendrais|ven|liquide|liquidais)", ETSI = "(?:(?:et|mais|alors|ok|bon|du coup|donc) )*", TOUCHE = `(?: (?:(?:et )?(?:ca|je|j|il|combien|cb|touche\\w*|recupere\\w*|gagne\\w*|recois|fait|ferait|donne|donnerait|paye|paie|aurais?|quoi|d impots?|impots?|comme impot|me|reste\\w*|ca fait|net|aurai|encaisse|que se passe t|se passe quoi|est ce que|quel|et|de|maintenant|aujourd hui|stp)))*`;
const JE = "(?:je |j |on |jen |jle |jla |j )?(?:(?:en|la|le|les) )?";
const SUITE = [r(`^${ETSI}(?:si|quand|imagine|admettons|et) (?:que )?${JE}${VENDS} (?:en )?(${PART})${TOUCHE}$`), r(`^${ETSI}(?:combien |cb )?(?:je |ca |j )?(?:touche\\w*|fait\\w*|recupere\\w*|ferait|paye|paie|aurais|donne)?(?: combien| cb)?(?: d impots?)? ?(?:si|quand) ${JE}${VENDS} (${PART})${TOUCHE}$`), r(`^(?=.*\\b(?:combien|cb|quoi)\\b)${ETSI}${JE}${VENDS} (${PART})${TOUCHE}$`), r(`^(?:et |mais )(?:pour |si c est |si je fais )?((?:la |une? )?moitie|(?:le |un )?(?:tiers|quart)|\\d+(?:[.,]\\d+)? ?%)$`)];
const DIRECT = r(`\\b(?:si|quand|imagine) (?:que )?(?:je |j |on )?${VENDS} (${PART}) (?:de |d |du |des )?(?:mes |mon |ma |l |la |le )?([a-z][a-z0-9 ]{1,40}?)${TOUCHE}$`), NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, dix: 10 };
function combienDe(t) {
  if (/moitie/.test(t)) return { part: 0.5, dit: "la moitié" }; if (/tiers/.test(t)) return { part: 1 / 3, dit: "un tiers" }; if (/quart/.test(t)) return { part: 0.25, dit: "un quart" }; if (/^(?:tout|la totalite)/.test(t)) return { part: 1, dit: "tout" };
  if (/€|euros?$|balles$/.test(t)) { const m = Math.round(parseFloat(t.replace(/[^\d.,]/g, "").replace(",", ".")) * 100); return m > 0 ? { montant: m, dit: eur(m) } : null; }
  const n = NOMBRES[t.split(" ")[0]] ?? parseFloat(t.replace(",", ".")); if (!(n > 0)) return null; return /%|cent/.test(t) ? (n <= 100 ? { part: n / 100, dit: taux(n) } : null) : { quantite: n, dit: nbr(n) };
}
const PRIX_VIEUX = 7;
function vente(x, t, E) {
  const g = combienDe(t), p = positions({ ...E, actifs: [x] }, { vue: "biens", cours: instantane() })[0]; if (!g || !p || classeDe(x).dette) return null; if (!(p.valeur > 0)) return dit(`Il ne te reste rien sur « ${x.nom} ».`);
  const parts = aParts(x), non = (n) => dit(`Tu as ${n} ${!g.quantite ? "de " : classeDe(x).groupe === "crypto" ? "" : p.quantite < 2 ? "part de " : "parts de "}« ${x.nom} » : je ne peux pas compter une vente de ${g.dit}.`); if (g.quantite && !parts) return null; if (g.quantite > p.quantite) return non(nbr(p.quantite)); if (g.montant > p.valeur) return non(eur(p.valeur));
  const s = simuler(E, parts ? { type: "vente", actif: x.id, ...(g.quantite ? { quantite: g.quantite } : g.montant ? { montant: g.montant } : { part: g.part }), prix: p.prix, argent: "courtier" } : { type: "retrait", actif: x.id, montant: g.montant || Math.round(p.valeur * g.part), argent: "rien" }, { cours: instantane() }); if (!s.ok) return s.refus ? dit(s.refus) : null;
  const o = s.operation || {}, v = o.montant ?? g.montant ?? Math.round(p.valeur * g.part), i = s.lignes.find((l) => l.cle === "impot"), du = i && Number.isFinite(i.apres) ? i.ecart ?? i.apres - (i.avant || 0) : null, vieux = parts && p.prixJour && (Date.parse(auj()) - Date.parse(p.prixJour)) / 864e5 > PRIX_VIEUX, note = i?.note || "";
  const nb = parts && o.q > 0 ? `${classeDe(x).groupe === "crypto" ? nbr(o.q) : (Math.round(o.q * 1e4) / 1e4).toLocaleString("fr-FR", { maximumFractionDigits: 4 })} ${classeDe(x).groupe === "crypto" ? "" : o.q >= 2 ? "parts " : "part "}`.trim() : "", tete = g.part === 1 ? `Tout « ${x.nom} »` : g.part ? `${cap(g.dit)} de « ${x.nom} »` : g.montant ? `${g.dit} de « ${x.nom} »` : `${nb} de « ${x.nom} »`, combien = `${tete}, c’est ${g.montant ? nb || eur(v) : `${g.part && nb ? `${nb}, soit ` : ""}${eur(v)}`}${parts ? ` au dernier prix noté (${eur(p.prix)} l’unité${p.prixJour ? `, le ${jourDit(p.prixJour)}` : ""})` : ""}.`;
  const taxe = !i ? "" : du === null ? ` ${note.replace(/^Je ne peux pas le calculer/, "Pour l’impôt, je ne peux pas le calculer") || "Je ne peux pas calculer l’impôt."}` : du > 0 ? ` Compte environ ${eur(du)} d’impôt, il te resterait ${eur(v - du)}. C’est une estimation, pas un conseil.${note ? ` ${note}` : ""}` : ` Je ne vois pas d’impôt à prévoir.${note && !/^(?:Rien )?à prévoir/i.test(note) ? ` ${note}` : ""}`;
  return dit(`${combien}${taxe}${vieux ? " Ce prix date un peu : dis-moi le nouveau, et je recalcule." : ""}${/je ne retire rien/.test(note) ? "" : " Je n’ai rien noté."}`);
}
const demanderQui = (t, E) => { const L = places(E).filter((p) => p.parts).sort((a, b) => b.valeur - a.valeur).slice(0, 6), g = combienDe(t); if (!L.length || !g) return null; return { question: { texte: `${cap(g.dit)} de quelle ligne ?`.replace(/^Tout de/, "Tout, sur"), attend: null, choix: L.map((p) => ({ texte: nomme(p, L), actions: [A("lire", { quoi: "impot", id: p.id, nom: p.nom, ...(g.part ? { part: g.part * 100 } : { quantite: g.quantite }) })] })) } }; };
function siJeVends(p, E) { const x = DIRECT.exec(p); if (!x || (/\bimpots?\b/.test(p) && (combienDe(x[1])?.montant || /^(?:tout|la totalite)/.test(x[1])))) return null; const L = lignes(x[2], E), e = { pea: "pea", per: "per", "assurance vie": "assurance-vie", "assurances vie": "assurance-vie" }[x[2].trim()], g = e && combienDe(x[1]); return g && (g.part || g.montant) ? retirer(e, g.part, g.montant, x[2], E) : L.length === 1 ? vente(L[0], x[1], E) : null; }

// --- « Si je retire 2 000 de mon PEA, je paie combien d'impôt ? » : la part de gain du retrait, avec la date et le total versé -----------------
const RETIRE = "(?:retir\\w*|sor[st]\\w*|recuper\\w*|enlev\\w*|prend\\w*|prel\\w*|debloqu\\w*|rachet\\w*|rachat|retrait)", POCHE = /\b(?:de |du |sur |d |dans |l )*(?:mon |ma |le |l |notre )?(pea|assurances? vie|av|per)\b/;
function retrait(s, phrase, E) {
  const x = POCHE.exec(s), M = montants(phrase), tout = /\b(?:tout|toute|la totalite)\b/.test(s), moitie = /\bmoitie\b/.test(s); if (!x || !r(`\\b${RETIRE}\\b`).test(s) || (M.length !== 1 && !tout && !moitie) || /\b(?:j ai|on a|je viens de) (?:deja )?(?:retire|sorti|recupere|pris)\b/.test(s) || !r(`\\b(?:impots?|impot|taxe\\w*|impose\\w*|fiscal\\w*|prelevements?|coute\\w*)\\b|\\b(?:touche|paye|paie|reste|recupere|recois|payer)\\w* ${CB}\\b|\\b${CB} (?:je |ca |il me )?(?:d impots? )?(?:touche|paye|paie|reste|recupere|recois|payer|vais payer|dois)`).test(s)) return null;
  return retirer(x[1] === "pea" || x[1] === "per" ? x[1] : "assurance-vie", tout ? 1 : moitie ? 0.5 : null, M[0] && Math.abs(M[0].centimes), s, E);
}
let dernierRetrait = null; // « et si je retire 3 000 ? », juste après
function retirer(e, part, montant, s, E) {
  const K = portefeuilles(places(E)).filter((p) => p.enveloppe === e); if (!K.length) return dit(`Je ne vois pas ${ta(e).replace(/^ton /, "de ").replace("de assurance", "d’assurance").replace("de PEA", "de PEA").replace("de PER", "de PER")} dans ton patrimoine.`);
  const c = courtier(s, true), k = K.length === 1 ? K[0] : K.find((p) => c && nu(p.plateforme) === nu(c.nom)); if (!k) return dit(`Tu as ${K.length} portefeuilles de ce type : ${enListe(K.map((p) => `${p.nom}${p.plateforme ? ` ${p.plateforme}` : ""}`))}. Redis-moi ta question avec le nom du bon.`);
  const mon = ta(e), m = part ? Math.round(k.valeur * part) : montant; if (!(m > 0)) return null; dernierRetrait = { e, s, quand: Date.now() }; if (m > k.valeur) return dit(`Il y a ${eur(k.valeur)} sur ${mon} : tu ne peux pas en sortir ${eur(m)}.`);
  // Toutes les lignes de l'enveloppe vues comme une seule somme : l'impôt d'un retrait ne dépend pas de la ligne vendue.
  const a = { ...k.positions[0].a, id: "essai-retrait", classe: "especes-titres", nom: k.nom, enveloppe: e, quantite: null, prix: null, prixAchat: null, ops: null, valeur: k.valeur, cout: null, ref: null }, ids = new Set(k.positions.map((p) => p.id)), F = structuredClone({ ...E, reglages: null, actifs: [...E.actifs.filter((y) => !ids.has(y.id)), a] }), z = simuler(F, { type: "retrait", actif: a.id, montant: m, argent: "rien" }), i = z.lignes?.find((l) => l.cle === "impot"); if (!z.ok || !i) return null;
  const tete = `Si tu retires ${eur(m)} de ${mon}`, contrat = (E.contrats || []).find((y) => y && clePortefeuille({ classe: "autre", ...y }, E.personnes?.[0]?.id) === k.cle), sans = [!contrat?.ouverture && e !== "per" && "sa date d’ouverture", !Number.isFinite(contrat?.verse) && "le total que tu y as versé"].filter(Boolean);
  if (!Number.isFinite(i.apres)) return dit(`${tete}, ${sans.length ? `je ne peux pas encore calculer l’impôt : il me manque ${enListe(sans)}. Dis-moi par exemple « ${!contrat?.ouverture && e !== "per" ? `${e === "pea" ? "mon PEA est ouvert" : "mon assurance vie est ouverte"} depuis le 12 mars 2018, j’ai versé 5 000 euros dessus` : `j’ai versé 5 000 euros en tout sur ${mon.replace("ton", "mon")}`} ».` : `je ne donne pas de chiffre. ${i.note}`}`);
  const v = i.apres, dont = e === "pea" ? ` (${taux(FISCAL.prelevementsSociaux.valeur)} de la part de gain)` : ""; return dit(v > 0 ? `${tete}, compte environ ${eur(v)} d’impôt${dont}. Il te resterait ${eur(m - v)}. ${i.note} C’est une estimation, pas un conseil. Je n’ai rien noté.` : `${tete}, je ne vois pas d’impôt à prévoir. ${i.note} Je n’ai rien noté.`);
}

// --- « Nvidia 178,40 la part » : le prix du jour d'une ligne qu'elle a déjà ---------------------------------------------------------------
const PRIXPART = r(`^${DEB}(?:l |le |la |les |mon |ma |mes |action |actions |cours |prix |de |d |du )*([a-z][a-z0-9 ]{1,30}?) (?:(?:est|sont|cote|passe|maintenant|vaut) )*(?:a )?(\\d[\\d ]*(?:[.,]\\d+)?) ?(?:€|euros?|e)? ?(?:(?:pour )?(?:la|l|le|une|par|chaque|de la|1) )?(?:part|action|unite|titre|piece|token|(?<=l )une)${FIN}$`);
function prixPart(p, phrase, E) {
  const x = PRIXPART.exec(p), M = x && montants(phrase); if (!x || M.length !== 1 || /\?/.test(phrase) || /\b(?:achete|vendu|vends|achat|vente|dividende|frais|a|ai|si|quand|paye|pris)\b/.test(x[1])) return null; const L = lignes(x[1], E).filter(aParts), v = Math.round(parseFloat(x[2].replace(/ /g, "").replace(",", ".")) * 1e4) / 100;
  return L.length === 1 && v > 0 ? { actions: [A("actif-mettre", { id: L[0].id, nom: L[0].nom, montant: v, unite: true })] } : null;
}

// --- « Ajoute 10 € de frais sur ma vente de Nvidia » : des frais, pas un achat ------------------------------------------------------------
const NOTE = "(?:(?:ajoute|rajoute|note|mets?|enregistre|inscris|compte|rentre|j ai (?:eu|paye|oublie)|il y a(?: eu)?|y a(?: eu)?|oublie pas|prends en compte) (?:moi |les |mes |aussi )*)?", FR = "(?:frais|commissions?|courtage|frai)(?: de (?:courtage|transaction|bourse|vente|achat|commission|passage d ordre))?", SOMME = "\\d[\\d ]*(?:[.,]\\d+)? ?(?:€|euros?|balles|e)?", QUOI = `(?:sur|pour|de|d|du|a|avec|dans)(?: (?:la|le|les|l|ma|mon|mes|ligne|vente|achat|action|actions|derniere?|de|d|du|des|parts?))* ([a-z][a-z0-9 ]{1,30}?)`;
const FRAIS = [r(`^${DEB}${NOTE}${SOMME} (?:de |d |en )?${FR} ${QUOI}${FIN}$`), r(`^${DEB}${NOTE}(?:des |les )?${FR} (?:de |d |a )?${SOMME} ${QUOI}${FIN}$`), r(`^${DEB}${NOTE}(?:sur|pour) (?:(?:la|ma|mon|vente|achat|de|d) )*([a-z][a-z0-9 ]{1,30}?) ${SOMME} (?:de |d )?${FR}${FIN}$`)];
function frais(p, phrase, E) { const x = FRAIS.map((f) => f.exec(p)).find(Boolean), M = x && montants(phrase); if (!x || M.length !== 1 || /\?|%/.test(phrase)) return null; const L = lignes(x[1], E).filter((a) => classeDe(a).financier && aParts(a)); return L.length === 1 ? { actions: [A("actif-mouvement", { id: L[0].id, nom: L[0].nom, sens: "frais", montant: Math.abs(M[0].centimes) })] } : null; }

// --- d'où vient l'argent d'un achat : « avec l'argent de mon compte-titres », « mon compte-titres » ---------------------------------------
let SOURCE = null, CHEZ = null; // écrites au premier besoin : la liste des courtiers vient de titre.js
const COURT = () => `(?:${PLATEFORMES.map(([k]) => k).join("|")})`;
function lireSource(t) {
  const SAC = `(?:(?:(?:mon|le|la|ma|notre) )?(?:(?:(?:compte|conte|compt) (?:de )?titres?|compte crypto|portefeuille crypto|cto|pea|courtier|broker)(?: (?:chez |de )?${COURT()})?|${COURT()}))`, ATT = "(?: en attente| dispo\\w*| qui (?:attend\\w*|dor\\w*|train\\w*|rest\\w*))?", PAYE = "(?:(?:je l ai |je les ai |c est |c etait |tout )?(?:paye\\w*|regle\\w*|finance\\w*) )";
  SOURCE ??= r(` (?:et )?${PAYE}?(?:avec|depuis|via|par|sur|en prenant|en utilisant|grace a) (?:l ?argent|les sous|(?:les |mes |des )?(?:especes|liquidites)|(?:le |du |mon )?cash|la thune)${ATT} (?:de|du|sur|dans|chez|d) ${SAC}(?= |$)| (?:et )?${PAYE}(?:avec|sur|via|par|depuis|chez) ${SAC}(?= |$)| depuis ${SAC}(?= |$)| (?:et )?${PAYE}?(?:avec|depuis|sur) (?:les |mes |du |le )?(?:especes en attente|liquidites|cash|especes)${ATT}(?=$)`); return SOURCE.exec(t);
}
const lireChez = (t) => (CHEZ ??= r(` (?:sur|chez|via|dans|avec|a|par) (?:(?:mon|ma|le|la|l) )?(?:(?:compte|appli|courtier|broker) )?${COURT()}(?= |$)|(?<= (?:compte (?:de )?titres?|cto|pea|courtier|broker))(?: chez| de| du| sur)? ${COURT()}(?= |$)`)).exec(t);
const ACHETE = /\b(?:j ai|on a|jai|j en ai|je viens d|je viens de) (?:(?:hier|re|encore|aussi) )?(?:r?achete\w*|pris|repris|r?acheter|prendre|renforce\w*|investi)\b/;
// La phrase serrée, et la place de chaque lettre dans la phrase d'origine : de quoi en ôter un bout sans toucher au reste.
function carte(phrase) { let t = "", I = []; [...plat(phrase)].forEach((c, i) => { if (c !== " " || (t && !t.endsWith(" "))) { t += c; I.push(i); } }); return { t: t.trimEnd(), ou: (k) => I[k] ?? phrase.length }; }
const oter = (phrase, x, ou) => `${phrase.slice(0, ou(x.index))} ${phrase.slice(ou(x.index + x[0].length))}`.replace(/\s+/g, " ").trim();
function source(phrase, s, E) {
  if (!(ACHETE.test(s) || ACHATDIT.test(s)) || /\?/.test(phrase)) return null; const { t, ou } = carte(phrase), x = lireSource(t); if (!x) return null; const redit = net(oter(phrase, x, ou)), env = enveloppeDite(x[0]), c = courtier(x[0], true); if (nu(redit).split(" ").length < 4) return null;
  const chez = achatChez(redit, nu(redit), E), revoir = (a) => { if (a.nom !== "actif-mouvement" || a.args.sens !== "achat" || a.args.argent) return a; const [y] = trouverActifs(a.args, E), e = y ? enveloppeDe(y) : a.args.enveloppe; const ici = y ? y.plateforme : a.args.plateforme ?? c?.nom, ou = caisse(e, ici, env, c, E); return !ou ? a : { ...a, args: { ...a.args, argent: ou, ...(!y && env && !e ? { enveloppe: env, plateforme: a.args.plateforme ?? c?.nom ?? seulePlace(env, E) } : {}) } }; };
  return chez ? { ...chez, revoir: (a) => revoir(chez.revoir(a)) } : { redit, revoir };
}
// « J'ai retiré 300 € de mon compte-titres vers mon compte courant » : ce sont les espèces en attente qui sortent, pas une dépense.
const SORT = /^(?:(?:et|bon|alors|hier|ce matin|aujourd hui|donc) )*(?:j ai|on a|je viens de) (?:hier )?(?:retire|vire|sorti|transfere|rapatrie|recupere|bascule|retirer|virer|sortir|transferer) .*\b(?:de|du|depuis|d) (?:mon |ma |le |chez )?(.+?)(?: (?:vers|sur|a|au|dans) (?:mon |ma |le |la )?(.+?))?(?: (?:hier|ce matin|aujourd hui))?$/;
function sortie(s, phrase, E) {
  const x = SORT.exec(s), M = x && montants(phrase); if (!x || M.length !== 1 || /\?/.test(phrase)) return null; const env = enveloppeDite(x[1]), c = courtier(x[1], true); if (env === "pea" || !(env || c || chezCourtier(x[1])) || (x[2] && !/\b(?:compte|courant|banque|joint)\b/.test(x[2])) || enveloppeDite(x[2] || "")) return null;
  const L = E.actifs.filter((a) => a.classe === "especes-titres" && mesurer(a).valeur > 0 && (!env || enveloppeDe(a) === env) && (!c || nu(a.plateforme) === nu(c.nom))), K = E.mois[E.courant]?.comptes || [], vers = x[2] ? { argent: K.length === 1 ? K[0].id : "compte" } : {}, pose = (a) => A("actif-mouvement", { id: a.id, nom: a.nom, sens: "vente", montant: Math.abs(M[0].centimes), ...vers, ...(/\bhier\b/.test(s) ? { date: hier() } : {}) });
  return !L.length ? null : L.length === 1 ? { actions: [pose(L[0])] } : { question: { texte: "Les espèces de quel portefeuille ?", attend: null, choix: L.map((a) => ({ texte: `${cap(porteDe(a))}, ${eur(mesurer(a).valeur)}`, actions: [pose(a)] })) } };
}
// « J'ai acheté 10 Airbus à 145 € sur Trade Republic » : le courtier se met de côté, le titre garde son vrai nom, et la ligne est rangée au bon endroit.
const ACHATDIT = /^(?:(?:et|bon|alors|hier|ce matin|donc|aujourd hui) )*(?:achete\w*|achat)\b/;
function achatChez(phrase, s, E) {
  if (!(ACHETE.test(s) || ACHATDIT.test(s)) || /\?/.test(phrase) || !/\d/.test(s)) return null; const { t, ou } = carte(phrase), x = lireChez(t); if (!x) return null; const c = courtier(x[0], true), redit = net(oter(phrase, x, ou)), n = nu(redit), N = nommes(n.split(" ")), chez = (y) => nu(y.plateforme) === nu(c.nom) || motsCourtier(nu(y.nom)).join(" ") === c.cle; if (!c || !(N.length || /\b(?:actions?|titres?|parts?|etfs?|bitcoins?|ethereum|cryptos?)\b/.test(n))) return null;
  const deja = N[0] ? trouverActifs({ nom: N[0].dit }, E) : [], autre = deja.length === 1 && deja[0].plateforme && !chez(deja[0]) ? deja[0] : null; // la même action, rangée chez un autre courtier : c'est elle qui tranche
  const revoir = (a) => {
    if (a.nom !== "actif-mouvement" || a.args.sens !== "achat") return a; const L = trouverActifs(a.args, E), ici = L.filter(chez); if (ici.length === 1) return { ...a, args: { ...a.args, id: ici[0].id, ids: null, nom: ici[0].nom } }; if (L.length) return a;
    const su = connu(a.args.nom), crypto = ["altcoin", "bitcoin", "ethereum"].includes(a.args.genre || su?.genre), S = new Set(E.actifs.filter((y) => chez(y) && ["pea", "cto"].includes(enveloppeDe(y))).map(enveloppeDe)); return { ...a, args: { ...a.args, plateforme: c.nom, ...(!a.args.enveloppe && !crypto && S.size === 1 ? { enveloppe: [...S][0] } : {}), ...(!a.args.genre && (su?.genre || /\bactions?\b/.test(n)) ? { genre: su?.genre || "action" } : {}) } };
  };
  const choisir = autre && (([a]) => (a?.nom !== "actif-mouvement" || a.args.sens !== "achat" ? null : { texte: `Tu as déjà « ${autre.nom} » chez ${autre.plateforme}. Je note cet achat où ?`, attend: null, choix: [{ texte: `Une ligne à part, chez ${c.nom}`, actions: [A("titre-ajouter", { nom: autre.nom, genre: autre.classe === "action" ? "action" : N[0].genre, plateforme: c.nom, nouveau: true, vendu: "non", achatVaut: true, ...Object.fromEntries(["quantite", "prix", "montant", "flou", "date", "enveloppe", "frais"].filter((k) => a.args[k] !== undefined && a.args[k] !== null).map((k) => [k, a.args[k]])) })] }, { texte: `Sur la ligne ${autre.plateforme}`, actions: [a] }] }));
  return { redit, revoir, ...(choisir && { choisir }) };
}
// Le courtier de cette enveloppe, quand elle n'en a qu'un.
const seulePlace = (env, E) => { const S = new Set(E.actifs.filter((a) => enveloppeDe(a) === env && !classeDe(a).dette).map((a) => a.plateforme || "")); return S.size === 1 ? [...S][0] : ""; };
const BANQUE = /\b(?:comptes?|cpte|carte) (?:courant|joint|commun|bancaire|bleue|perso\w*|cheques?|principal)\b|\b(?:cb|ma carte|livret|ma banque)\b/;
export function payeDepuis(q, phrase, E) {
  const s = fautes(nu(phrase)), env = enveloppeDite(s), c = courtier(s, true); if (q.champ !== "argent" || BANQUE.test(s) || /\?/.test(phrase)) return undefined; const cash = /\b(?:especes?|cash|kash|liquidites?|en attente)\b/.test(s); if (!env && !c && !cash) return undefined; if (/\b(?:pas|sauf|ni)\b/.test(s) && !/\b(?:sais|suis) pas\b/.test(s)) return null;
  const chez = q.choix.find((x) => x.args?.argent === "courtier"), a = q.choix.find((x) => x.args)?.args || {}, L = a.id || a.nom ? trouverActifs(a, E) : [], x = L.length === 1 ? L[0] : null, e = x ? enveloppeDe(x) : a.enveloppe || null;
  if (c && !env && q.choix.some((y) => nu(y.texte).includes(nu(c.nom)) && y !== chez)) return undefined; const ou = caisse(e, x ? x.plateforme : a.plateforme, env, c, E);
  return ou === "courtier" ? chez || (["pea", "cto", "crypto", "per", "assurance-vie"].includes(e) ? { args: { argent: "courtier" } } : null) : ou ? { args: { argent: ou } } : null;
}
/** Où prendre l'argent : « courtier » pour les espèces rangées avec la ligne, l'identifiant d'une autre poche d'espèces, ou null si ça ne colle pas. */
function caisse(e, chezElle, env, c, E) {
  if (c && nu(chezElle) !== nu(c.nom)) { const L = E.actifs.filter((a) => a.classe === "especes-titres" && nu(a.plateforme) === nu(c.nom) && (!env || enveloppeDe(a) === env)); if (L.length === 1) return L[0].id; if (nu(chezElle) || !env) return null; }
  return env && e && env !== e ? null : "courtier";
}

// --- tout ensemble -------------------------------------------------------------------------------------------------------------------------
export function placementsDits(phrase, E) {
  if (parcours() !== "patrimoine" || !phrase || phrase.length > 200) return null; const s = fautes(nu(phrase)), p = serre(phrase);
  return sortie(s, phrase, E) || source(phrase, s, E) || achatChez(phrase, s, E) || frais(p, phrase, E) || prixPart(p, phrase, E) || retrait(s, phrase, E) || siJeVends(p, E) || valeurs(s, E) || parTaille(s, E) || investi(s, E) || especes(s, phrase, E) || chezLui(s, E) || depuis(s, E) || vaut(s, E) || null;
}
const POURCENT = r(`^${ETSI}(?:(?:ca fait|c est|ca donne|ca represente|fait) )?(?:(?:combien|quoi|cb) )?(?:en |le |quel |au |de )*(?:pourcentages?|pourcents?|pour cents?|%)(?: (?:ca fait|c est|ca donne))?(?: (?:combien|cb|quoi))?${FIN}$`), EUROS = r(`^${ETSI}(?:(?:ca fait|c est|ca donne|fait) )?(?:(?:combien|cb) )?en (?:euros?|€|argent|somme)(?: (?:ca fait|c est|ca donne))?(?: (?:combien|cb))?$`), LONG = { court: "au jour le jour", "1m": "sur un mois", "3m": "sur trois mois", "6m": "sur six mois", an: "depuis janvier", "1a": "sur un an", "5a": "sur cinq ans", "10a": "sur dix ans", achat: "depuis l’achat" };
const RETRAITBIS = r(`^${ETSI}(?:(?:si|quand|pour|et si) )?${JE}(?:${RETIRE} )?(?:que )?\\d[\\d ]*(?:[.,]\\d+)? ?(?:€|euros?|balles)?${TOUCHE}$`);
export function suiteDite(phrase, E, sujet) {
  if (parcours() !== "patrimoine" || !phrase || phrase.length > 100) return null; const p = serre(phrase), l = sujet?.lecture, gain = l && ["gain", "patrimoine"].includes(l.quoi) ? l : null, pc = POURCENT.test(p);
  if (gain && (pc || EUROS.test(p))) {
    const T = positions(E, { cours: instantane() }), nom = gain.id || gain.ids || gain.nom, L = nom ? trouverActifs(gain, E) : null, P = L ? T.filter((x) => L.some((a) => a.id === x.id)) : gain.classe === "crypto" ? T.filter((x) => x.groupe === "crypto") : gain.quoi === "gain" ? T : []; if (!P.length) return null; const k = gain.periode || "achat", g = periode(P, k), qui = P.length === 1 ? P[0].nom : gain.nom || (gain.classe === "crypto" ? "Tes cryptos" : "Tes placements");
    if ((pc ? g.p : g.g) === null) return dit(`Je ne peux pas le calculer pour ${P.length === 1 ? `« ${qui} »` : "ces lignes"} : il me manque ${k === "achat" ? "ce que tu as payé" : "des prix plus anciens"}.`); return dit(`${qui} : ${pc ? signe(g.p) : `${g.g < 0 ? "moins-value" : "plus-value"} de ${eur(Math.abs(g.g))}`} ${LONG[k]}.`);
  }
  const w = RETRAITBIS.exec(p), M = w && dernierRetrait && Date.now() - dernierRetrait.quand < 6e5 ? montants(phrase) : []; if (M.length === 1) return retirer(dernierRetrait.e, null, Math.abs(M[0].centimes), dernierRetrait.s, E);
  const x = SUITE.map((v) => v.exec(p)).find(Boolean); if (!x) return null; const a = sujet?.element?.type === "actif" && E.actifs.find((y) => y.id === sujet.element.id); if (a && !classeDe(a).dette) return vente(a, x[1], E); return demanderQui(x[1], E);
}
