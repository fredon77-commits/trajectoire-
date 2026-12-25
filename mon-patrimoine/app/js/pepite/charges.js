// Des phrases sur les charges, les revenus, les comptes et les virements que les autres fichiers lisaient de travers.
// charges(phrase, E) -> { redit } la même demande plus simple, { actions }, { question }, { reponse }, ou null. Appelé par cerveau.js, avant les fiches.
// Dans le doute, une question. Une question, un projet, l'argent d'un autre : rien n'est écrit.
import { duJour } from "./lectures.js";
import { nu, propre, reconnaitre } from "./mots.js";
import { trouverLignes, trouverComptes } from "./actions.js";
import { jetons, comprendre } from "./comprendre.js";
import { compteNom, moisNom, moisReel, deMois, bilanDe } from "../etat.js";
import { decaler } from "../calculs/budget.js";
import { citer } from "./placements.js";
import { PROCHE } from "./ensuite.js";
import { eur } from "../ui.js";

const A = (nom, args = {}) => ({ nom, args }), net = (c) => eur(c, { clair: true }), q = (texte, choix) => ({ question: { texte, choix } }), dit = (texte) => ({ reponse: { texte } });
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : ""), somme = (L, f) => L.reduce((t, x) => t + (f(x) || 0), 0), suite = (L) => (L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0] || "");
const LE = "(?:(?:le|la|les|l|mon|ma|mes|notre|nos|un|une|du|de|d|des|au) )*", AMORCE = "(?:(?:et|bon|alors|ok|super|voila|enfin|ca y est|donc|du coup|coucou|salut|bonjour|pepite|note(?:r|z)?(?: que)?|dis|normalement) )*";
const QUAND = "(?:aujourd hui|hier(?: soir| matin)?|ce matin|ce midi|ce soir|cet aprem|cet apres midi|cette nuit|a l instant|la|sur (?:mon|le|notre) compte)";

/* ---- Les noms des comptes ---- */
const court = (nom) => nu(nom).replace(/^comptes? /, "");
/** « Compte courant 5231 », « Compte 2 » : ces chiffres font partie du nom, ce n'est jamais une somme. */
export const nomsGardes = (E) => [...E.actifs.map((x) => x.nom), ...(E.mois[E.courant]?.comptes || []).filter((c) => /\d/.test(c.nom || "")).flatMap((c) => [c.nom, `compte ${nu(c.nom).split(" ").at(-1)}`])];
const lu = (phrase, E) => { const { t, rep } = jetons(phrase, nomsGardes(E)); return { s: nu(t.s).replace(/\s+/g, " ").trim(), R: rep, n: (t.s.match(/xm\d+x/g) || []).length }; };
// Le mot tel que la personne l'a écrit, accents compris.
const ecrit = (nom, phrase) => { const W = String(phrase).match(/[\p{L}\d]+/gu) || []; return nom.split(" ").map((w) => W.find((x) => nu(x) === w) || w).join(" "); };
const deNom = (qui) => `${/^[aeiouyhéèêâîô]/i.test(qui.nom) ? "d’" : "de "}${qui.nom}`;
const gens = (E) => E.personnes.filter((p) => !p.commun && nu(p.nom).length > 1), quelquun = (s, E) => (E.personnes.length > 1 ? gens(E).find((p) => ` ${s} `.includes(` ${nu(p.nom)} `)) : null) || null, commun = (c, E) => !!E.personnes.find((p) => p.id === c.personne)?.commun || /\b(?:joint|commun)\b/.test(nu(c.nom));
/** Le compte qu'une personne nomme parmi les siens : « son compte auto », « son courant », « le joint ». */
function compteDe(nom, p, m, E) {
  const s = court(nom).replace(/^(?:son|sa|ses|mon|ma|le|la|l|notre) /, "").replace(/^comptes? ?/, ""); if (/^(?:joint|commun)$/.test(s)) { const J = m.comptes.filter((c) => commun(c, E)); return J.length === 1 ? J[0] : null; }
  const L = m.comptes.filter((c) => c.personne === p.id), T = L.filter((c) => court(c.nom) === s); if (T.length === 1) return T[0]; const V = s ? L.filter((c) => s.split(" ").every((w) => court(c.nom).split(" ").includes(w))) : L; return V.length === 1 ? V[0] : null;
}
const principal = (p, m) => { const L = m.comptes.filter((c) => c.personne === p.id); return L.find((c) => /\bcourant\b/.test(nu(c.nom))) || L[0] || null; };

/* ---- Une hausse dite sans « de » ---- */
const RADICAL = /\b(?:(?:re)?(?:augment|mont|hauss|gonfl|baiss|diminu|redui|descend|grimp)\w*|chut\w*) (?:encore |maintenant |c est )?x(?:m\d+|s)x/, SANS_DE = { test: (s) => RADICAL.test(s) };
// Ce que veut dire la somme, comparée à ce que vaut la ligne : « net » en tout, « plus » d'écart, « ? » on ne sait pas.
const lireHausse = (v, c, sens) => { const r = v ? c / v : 1.5; return sens > 0 ? (r <= 0.5 ? "plus" : r > 1 && r <= 2 ? "net" : "?") : r < 0.34 ? "plus" : r >= 0.5 && r < 1 ? "net" : "?"; };
const vaut = ({ l, x }) => (l === "depenses" ? x.budget : x.montant) || 0;
const demandeHausse = (nom, v, c, sens, tout, ecart) => { const peut = sens > 0 || !v || v > c; return { texte: `« ${nom} »${v ? `, ${eur(v)} aujourd’hui` : ""} : ${peut ? `ce sera ${net(c)} en tout, ou ${net(c)} de ${sens > 0 ? "plus" : "moins"} ?` : `je le mets à ${net(c)} ?`}`, choix: [{ texte: `${net(c)} en tout`, actions: tout }, ...(peut ? [{ texte: `${net(c)} de ${sens > 0 ? "plus" : "moins"}`, actions: ecart }] : [])] }; };
/** « Mon loyer augmente, 760 en février » (tournures.js, aVenir) : rend sa réponse, ou null si c'est bien un écart. */
export function hausseAVenir(s, c, y, faire) {
  if (!c.plus || !SANS_DE.test(s)) return null; const v = vaut(y), somme0 = Math.abs(c.plus), sens = Math.sign(c.plus), g = lireHausse(v, somme0, sens); if (g === "plus") return null;
  const tout = faire(y, { montant: somme0 }); return g === "net" ? { actions: tout } : { question: demandeHausse(y.x.nom, v, somme0, sens, tout, faire(y, c)) };
}
/** « Mon loyer augmente, 795 » : 795 € en tout. « Augmente 20 euros » : 20 € de plus. Entre les deux, on demande. Rend un plan de comprendre.js, ou null. */
export function hausseNette(nom, y, sens, s, m) {
  if (y?.type !== "montant" || !SANS_DE.test(s) || /\b(?:aurai[st]|pourrait|pouvait|devait|allait|failli|si|peut etre)\b/.test(s)) return null; const T = trouverLignes(nom, m), S = T.filter((z) => z.sur), L = S.length ? S : T; if (!L.length) return null;
  const c = y.centimes, G = new Set(L.map((z) => lireHausse(vaut(z), c, sens))), g = G.size === 1 ? [...G][0] : "?"; if (g === "plus") return null;
  const cible = L.length === 1 ? { id: L[0].x.id, liste: L[0].l, nom: L[0].x.nom } : { nom: propre(nom) }, tout = A("ligne-mettre", { ...cible, montant: c }), ecart = A("ligne-mettre", { ...cible, plus: sens * c }); if (g === "net") return { actions: [tout] };
  return { actions: [], question: { attend: null, ...demandeHausse(cible.nom, L.length === 1 ? vaut(L[0]) : 0, c, sens, [tout], [ecart]) } };
}

/* ---- Une demande polie, une fin de liste ---- */
const GESTE = "(?:noter?z?|enregistrer?|changer?|mettre(?: à jour)?|modifier?|ajouter?|corriger?|prendre en compte|le faire|faire)", QUEUE = new RegExp(`[\\s,;.:]*(?:et\\s+)?(?:(?:est[- ]ce que\\s+)?(?:tu|vous)\\s+(?:peux|peut|pouvez|pourrais|pourriez|veux bien|voulez bien)|(?:peux|pourrais|pouvez|pourriez|veux|voulez)[- ](?:tu|vous)(?:\\s+bien)?|merci de)\\s+(?:me\\s+|nous\\s+)?(?:l[ea]s?\\s+|l['’]\\s*)?${GESTE}(?:\\s+(?:[çc]a|cela|s['’ ]?il (?:te|vous) pla[iî]t|stp|svp|merci|pour moi))*[\\s?!.]*$`, "iu");
const TETE = /^\s*(?:(?:bonjour|bonsoir|coucou|salut)[\s,!.]+)?(?:(?:est[- ]ce que\s+)?(?:tu|vous)\s+(?:peux|pouvez|pourrais|pourriez)|(?:peux|pourrais|pouvez|pourriez)[- ](?:tu|vous))\s+(?:me\s+)?noter\s+(?:que\s+|qu['’]\s*)/iu;
/** « …, pouvez-vous le noter ? » : la question n'est qu'une politesse, l'ordre est devant. */
function poli(p) { const y = QUEUE.test(p) ? p.replace(QUEUE, "") : TETE.test(p) ? p.replace(TETE, "").replace(/[\s?]+$/, "") : p; return y !== p && /\d/.test(y) && !/\?/.test(y) && y.trim().split(/\s+/).length > 2 ? y.trim() : null; }
const FAIT = "(?:pass[ée]|pay[ée]|pr[ée]lev[ée]|r[ée]gl[ée]|d[ée]bit[ée]|parti)e?s?", TOUT = new RegExp(`^(.*\\d.*?)[\\s,;:.]+(?:et\\s+|voil[àa]\\s+)?(?:tout|tous|toutes|le\\s+tout|l['’]ensemble)(?:\\s+(?:[çc]a|cela))?\\s+(?:(?:est|sont|a\\s+[ée]t[ée]|ont\\s+[ée]t[ée])\\s+)?(?:(?:d[ée]j[àa]|bien)\\s+)*${FAIT}(?:\\s+d[ée]j[àa])?[\\s.!]*$`, "iu");
/** « Loyer 980, EDF 72, tout est déjà passé » : la précision vaut pour toutes les lignes. */
const TOUS = /^(.*\d.*?)[\s,;:.]+(?:(?:d[ée]j[àa]|bien|sont|toutes|tous)\s+)+(?:pass|pay|pr[ée]lev|r[ée]gl|d[ée]bit)(?:[ée]s|[ée]es)[\s.!]*$/iu; // « … internet 35, déjà passés » : au pluriel, c'est toute la liste
function toutPasse(p, n) { const x = n > 1 && !/\?/.test(p) && (TOUT.exec(p) || TOUS.exec(p)); return x ? x[1].trim() : null; }

// « Ma box, c'est 32,99 maintenant » : un nouveau prix, pas la date d'un paiement.
const PRIX = /\b(?:c est|cout\w*|(?:re)?pass\w+ a|(?:est|sera|seront|sont) a|augment\w*|baiss\w*|diminu\w*|au lieu d[eu]?)\b/, enPlace = (p, s) => (/\bmaintenant\b/.test(s) && PRIX.test(s) && !/\bpas maintenant\b/.test(s) && !/\?/.test(p) ? p.replace(/\s*,?\s*(?<!\p{L})(?:à partir de |a partir de |dès |des )?maintenant(?!\p{L})\s*,?/iu, " ").trim() : null);

// « La pension est arrivée, le reste pas encore » : elle note la pension, le reste ne bouge pas.
const RESTE_NON = /[\s,;.]*(?:mais\s+|et\s+)?(?:pas\s+(?:encore\s+)?(?:le\s+reste|les\s+autres|l['’]autre)|(?:le\s+reste|les\s+autres|l['’]autre)\s+(?:n['’]?\s*(?:est|sont)\s+|est\s+|sont\s+)?(?:non|pas\s+encore|toujours\s+pas|pas)(?:\s+(?:arriv|tomb|pass|pay)[ée]e?s?)?)[\s.!]*$/iu, sansReste = (p) => { const y = p.replace(RESTE_NON, ""); return y !== p && y.trim().split(/\s+/).length > 1 ? y.trim() : null; };
// « Mon électricité passe à 99 euros, est-ce normal ? » : une question, rien n'est écrit.
const NORMAL = /(?<!\p{L})(?:(?:est[- ]ce|c['’]est)\s+(?:que\s+c['’]est\s+)?(?:bien\s+)?(?:normal|l[ée]gal|autoris[ée]|possible)|ils\s+ont\s+le\s+droit)\s*\?\s*$/iu;

/* ---- « Mets mon salaire à 2180 et mon matelas à 200 » ---- */
function matelasEtReste(p, E, contexte) {
  if (!/matelas/i.test(p) || /\?|(?<!\p{L})(?:si|pas|jamais|plut[ôo]t|au lieu)(?!\p{L})/iu.test(p)) return null;
  if (/(?<!\p{L})(?:achet|pay|command|ikea|sommier|lit(?!\p{L}))/iu.test(p)) return null;
  const B = p.replace(/(\d\s*(?:€|euros?)?)\s+(?=(?:mon\s+|le\s+)?matelas(?!\p{L}))/giu, "$1, ").replace(/((?<!\p{L})matelas\s+(?:(?:à|a|de|est|c['’]est)\s+)*\d[\d ]*(?:[.,]\d+)?\s*(?:€|euros?)?)\s+(?=(?!euros?|de\s|en\s)\p{L})/giu, "$1, ").split(/\s*(?:[;\n]|,(?!\d)|(?<!\p{L})(?:et|puis|ensuite)(?!\p{L}))\s*/iu).filter((x) => x.trim()), C = B.map((x) => ({ x: x.trim(), ...lu(x, E) })), M = C.filter((c) => /\bmatelas\b/.test(c.s)); if (C.length < 2 || M.length !== 1 || C.some((c) => c.n !== 1) || !/^(?:(?:mets?|met|mettre|passe|note|et|avec|garde|mon|le|un|de|a|au|est|sera|c est) )*matelas(?: (?:de|a|est|c est|sera|pour|minimum|mini))* xm\d+x$|^(?:(?:mets?|met|garde|je|veux) )*xm\d+x (?:de |pour le |en |sur le |dans le |comme )?(?:mon )?matelas$/.test(M[0].s)) return null;
  const v = M[0].R.find((x) => x.type === "montant").centimes, matelas = A("matelas", { montant: v }), reste = C.filter((c) => c !== M[0]).map((c) => c.x).join(", "), r = comprendre(/^(?:re)?(?:mets?|passe|note|ajoute|change)/i.test(reste) || !/^(?:re)?(?:mets?|passe|note|ajoute|change)/i.test(p) ? reste : `mets ${reste}`, { E, ...contexte, element: null });
  if (E.parcours === "budget") return r.actions.length && !r.question && !r.reste ? { actions: r.actions, apres: "Dans « Mon budget », il n’y a pas de matelas à régler : je ne l’ai pas noté." } : null;
  if (r.question?.choix?.length && !r.actions.length && !r.question.attend) return q(r.question.texte, r.question.choix.map((c) => ({ texte: c.texte, actions: [...c.actions, matelas] })));
  return r.actions.length && !r.question && !r.reste ? { actions: [...r.actions, matelas] } : { actions: [matelas], apres: `Le reste, redis-le-moi à part : « ${reste} ».` };
}

/* ---- « Mon forfait free mobile passe à 12,99 » : la ligne qui existe déjà ---- */
const PLACE = /\b(?:livrets?|ldd\w*|lep|pel|cel|pea|per|etf|scpi|crypto\w*|bitcoins?|btc|eth\w*|actions?|titres?|bourse|cto|assurances? vie|fonds|obligations?|or|patrimoine|maison|appart\w*|credit)\b/; // sa valeur monte : c'est dans « Tout mon patrimoine »
const MARQUES = /\b(?:free|orange|sfr|bouygues(?: telecom)?|sosh|red(?: by sfr)?|b et you|bandyou|prixtel|lebara|lycamobile|syma|youprice|coriolis|nrj|la poste mobile|auchan telecom|numericable)\b/g; // « forfait free mobile » : le téléphone
const PASSE_A = new RegExp(`^${AMORCE}${LE}([a-z][a-z0-9 ]*?) (?:(?:est|vient de|va|vient d|a) )?(?:pass(?:e|er|ee?)|augmente\\w*|baisse\\w*|monte\\w*|descend\\w*|chang(?:e|er|ee?)) (?:a|pour|en) xm(\\d+)x(?: (?:au lieu d[eu]? xm\\d+x|par mois|maintenant|desormais))*$`);
function memeLigne(s, p, R, E) {
  const x = PASSE_A.exec(s); if (!x || /^(?:je|j|on|ca|il|elle|tu|ce|c|tout|solde|compte|a)\b|\b(?:partir|prochaine?|mois|annee|depuis|quand|si|je|j|on|suis|baisse|augmente|x[a-z]\d+x)\b/.test(x[1]) || x[1].split(" ").length > 5 || PLACE.test(x[1]) || citer(x[1], E).L.length) return null; const m = E.mois[E.courant], sansMarque = x[1].replace(MARQUES, " ").replace(/\s+/g, " ").trim(), T0 = trouverLignes(x[1], m), T = T0.length || !sansMarque ? T0 : trouverLignes(sansMarque, m), v = R[+x[2]].centimes, deux = T0.length > 1 && T0.every((y) => y.sur && y.l === "charges"), mettre = (y) => A("ligne-mettre", { liste: y.l, id: y.x.id, nom: y.x.nom, montant: v }); if ((!deux && T0.some((y) => y.sur)) || trouverComptes(x[1], m, E).length) return null;
  if (deux) return q(`Laquelle passe à ${net(v)} ?`, T0.slice(0, 6).map((y) => ({ texte: y.x.nom, actions: [mettre(y)] })));
  const nom = propre(ecrit(x[1], p)), r = reconnaitre(x[1]);
  if (T.length === 1) return { actions: [mettre(T[0])] }; if (E.parcours === "patrimoine" && r?.liste !== "charges") return null;
  const famille = r?.liste ? m[r.liste].filter((y) => { const z = reconnaitre(y.nom, r.liste); return z && (z.sorte === r.sorte || z.sorte === r.parent || (z.parent && z.parent === r.parent)); }).map((y) => ({ l: r.liste, x: y })) : [], L = T.length ? T : famille; if (L.length === 1 && r?.exact === false) return { actions: [mettre(L[0])] };
  const C = (L.length ? L : m.charges.map((y) => ({ l: "charges", x: y }))).slice(0, 6); if (!C.length) return null;
  return q(`Je ne trouve pas « ${nom} » dans ton mois. Laquelle passe à ${net(v)} ?`, [...C.map((y) => ({ texte: y.x.nom, actions: [mettre(y)] })), { texte: `Une nouvelle, ${nom}`, actions: [A("ligne-mettre", { liste: r?.liste || "charges", nom, montant: v, nouveau: true })] }]);
}

/* ---- « En janvier ma prime sera de 64 », janvier affiché ---- */
const mois0 = (R, k, E) => { const o = R[+k]; if (!o?.mois) return null; const n = String(o.mois).padStart(2, "0"), an = +E.courant.slice(0, 4); if (o.annee) return `${o.annee}-${n}`; const cle = `${an}-${n}`; return cle >= E.courant ? cle : `${an + 1}-${n}`; };
const SERA = "(?:sera|seront|est|sont|fera|c est|ce sera|passe|passera)", DANS_LE_MOIS = [`en xo(\\d+)x ${LE}(.+?) ${SERA} (?:de |a )?xm(\\d+)x`, `${LE}(.+?) (?:de|d|du mois de) xo(\\d+)x (?:${SERA} )?(?:de |a )?xm(\\d+)x`, `${LE}(.+?) (?:de |a )?xm(\\d+)x en xo(\\d+)x`, `${LE}(.+?) ${SERA} (?:de |a )?xm(\\d+)x en xo(\\d+)x`].map((x) => new RegExp(`^${AMORCE}${x}$`));
function ceMois(s, p, R, E) {
  if (/\?/.test(p)) return null; let y = null, ici = false; DANS_LE_MOIS.some((M, i) => { const x = M.exec(s); ici = i > 2; if (x && i === 2 && new RegExp(` ${SERA}$`).test(x[1])) return false; return x && (y = i === 0 ? [x[2], x[1], x[3]] : i === 1 ? [x[1], x[2], x[3]] : [x[1], x[3], x[2]]); }); if (!y || y[0].split(" ").length > 4 || /\b(?:\w*augment\w*|\w*baiss\w*|monte\w*|hauss\w*|diminu\w*|descend\w*|pass\w+|arriv\w*|tomb\w*|ajoute\w*|retir\w*|enlev\w*|mets?|note\w*|pay\w*|aur\w+|et|si|pas|j|je|x[a-z]\d+x)\b/.test(y[0].replace(/^pa[iy]es?\b/, ""))) return null;
  const des = mois0(R, y[1], E); if (!des || des > decaler(E.courant, 6) || (ici && des !== E.courant)) return null; const T = trouverLignes(y[0], E.mois[E.courant], ["charges", "revenus"]).filter((z) => z.sur); if (T.length !== 1) return null; const { l, x } = T[0], v = R[+y[2]].centimes;
  return { actions: [A("ligne-mettre", { liste: l, id: x.id, nom: x.nom, montant: v, ...(des === E.courant ? {} : { des }) })] };
}

// « Le 31 novembre » n'existe pas : comprendre.js le dit.
const existe = (j, des) => !j?.jour || j.jour <= new Date(+des.slice(0, 4), +des.slice(5, 7), 0).getDate();

/* ---- Arrivé, payé ---- */
const ARRIVE = "(?:arrive|tombe|verse|vire|rentre|credite)(?:e|s|es)?", RENTREE = /\b(?:pa[iy]es?|salaires?|retraites?|pensions?|allocations?|allocs?|primes?|remboursements?|indemnites?|bourses?|caf|rsa|apl|aah|chomage|are|rentes?|loyers? (?:percu|recu)|acompte|treizieme mois|bonus)\b/;
const ARRIVEE = new RegExp(`^${AMORCE}${LE}([a-z][a-z0-9 ]*?)(?: (?:de |d )?xm(\\d+)x)?( (?:est|sont|(?:(?:m|nous) )?(?:a|ont) (?:(?:bien|enfin|deja) )*ete|vient de?|viennent de?))? (?:(?:bien|enfin|deja|etre) )*(?:${ARRIVE}|arriver|tomber)(?: ${QUAND})*(?: (?:(?:c est|c etait|pour|de|d|il y a|ca fait|un montant|avec|soit|en tout) )*xm(\\d+)x)?(?: ${QUAND})*$`);
// La paye de Noa n'est jamais celle d'une autre personne : son compte, ou son prénom dans le nom de la ligne.
const duSien = (T, qui, m) => (qui ? T.filter(({ x }) => ` ${nu(x.nom)} `.includes(` ${nu(qui.nom)} `) || m.comptes.find((c) => c.id === x.compte)?.personne === qui.id) : T);
const neufPour = (qui, m, nom, v) => { const c = principal(qui, m); return A("ligne-mettre", { liste: "revenus", nom, montant: v, passee: true, nouveau: true, libre: true, ...(c ? { compte: c.id } : {}) }); };
const FINI = /(?<!\p{L})(?:arriv|tomb|vers|vir|rentr|cr[ée]dit)(?:ée?s?|ees?)(?!\p{L})/iu; // « paye tombée », pas « ma paye arrive »
function arrivee(s, p, R, E) {
  const x = ARRIVEE.exec(s); if (!x || (x[2] && x[4]) || (!x[3] && !(RENTREE.test(x[1]) && FINI.test(p))) || /\?/.test(p) || /\b(?:si|quand|que|pas|jamais|mais|et|aucune?s?|rien|tout|toutes?|tous|n|ni|seul|sauf|encore|sera|seront|serait|va|vont|doit|devrait|etre|m|me|t|te|l|nous|vous|on|je|j|ai|as|x[a-z]\d+x)\b| (?:a|ont)$/.test(x[1])) return null; const m = E.mois[E.courant], v = R[+(x[2] ?? x[4])]?.centimes, qui = quelquun(x[1], E), T = duSien(trouverLignes(x[1], m, ["revenus"]), qui, m), S = T.filter((y) => y.sur), L = S.length ? S : T;
  if (qui && !L.length) return !RENTREE.test(x[1]) ? null : v ? { actions: [neufPour(qui, m, propre(ecrit(x[1], p)), v)] } : dit(`Je ne trouve pas « ${propre(ecrit(x[1], p))} » dans ton mois. Dis-moi la somme, par exemple « ${ecrit(x[1], p)} est arrivé, 1 500 », et je le note.`);
  const plus = v ? { montant: v } : {}, note = (y) => (v ? A("ligne-mettre", { liste: "revenus", id: y.x.id, nom: y.x.nom, montant: v, passee: true }) : A("ligne-passee", { liste: "revenus", id: y.x.id, nom: y.x.nom, passee: true }));
  const juste = v && L.length > 1 ? L.filter((y) => y.x.montant === v) : []; if (juste.length === 1) return { actions: [note(juste[0])] };
  if (L.length === 1) return { actions: [note(L[0])] }; if (L.length > 1) return q("Lequel est arrivé ?", L.slice(0, 6).map((y) => ({ texte: y.x.nom, actions: [note(y)] })));
  if (!v || !RENTREE.test(x[1]) || trouverLignes(x[1], m, ["charges"]).length) return null; const r = reconnaitre(x[1], "revenus"), neuf = [A("ligne-mettre", { liste: "revenus", nom: r?.exact ? r.nom : propre(ecrit(x[1], p)), ...plus, passee: true })];
  const pareil = m.revenus.filter((y) => y.montant === v); return pareil.length === 1 ? q(`« ${pareil[0].nom} », ${eur(v)}, c’est bien ce revenu-là ?`, [{ texte: "Oui, il est arrivé", actions: [note({ x: pareil[0] })] }, { texte: "Non, un autre", actions: neuf }]) : { actions: neuf };
}
// « Léo a reçu sa paye » : le revenu de Léo, jamais celui de l'autre.
function recuPar(s, p, R, E) {
  const x = new RegExp(`^${AMORCE}([a-z]+) a (?:(?:bien|enfin|deja|aussi) )*(?:recu|touche|eu|encaisse) (?:sa|son|ses) ([a-z][a-z ]*?)(?: ${QUAND})*(?: (?:(?:de|c est|soit) )*xm(\\d+)x)?(?: ${QUAND})*$`).exec(s), qui = x && gens(E).find((y) => nu(y.nom) === x[1]); if (!qui || E.personnes.length < 2 || /\?/.test(p)) return null;
  const m = E.mois[E.courant], v = x[3] ? R[+x[3]].centimes : null, siens = m.comptes.filter((c) => c.personne === qui.id).map((c) => c.id), T = trouverLignes(`${x[2]} ${x[1]}`, m, ["revenus"]).concat(trouverLignes(x[2], m, ["revenus"])).map((y) => y.x), L = [...new Set(T)].filter((y) => siens.includes(y.compte) || ` ${nu(y.nom)} `.includes(` ${x[1]} `));
  if (L.length === 1) return { actions: [v ? A("ligne-mettre", { liste: "revenus", id: L[0].id, nom: L[0].nom, montant: v, passee: true }) : A("ligne-passee", { liste: "revenus", id: L[0].id, nom: L[0].nom, passee: true })] };
  if (L.length || !v || !RENTREE.test(x[2])) return null; return { actions: [neufPour(qui, m, `${propre(ecrit(x[2], p))} ${deNom(qui)}`, v)] };
}
// « La garderie est payée » : une charge du mois, sans somme.
function payee(s, p, E) {
  const x = new RegExp(`^${AMORCE}${LE}([a-z][a-z0-9 ]*?) (?:n )?(?:est|sont|a ete|ont ete) (?:(?:bien|enfin|deja|aussi) )*((?:toujours |encore )?pas (?:encore )?)?(?:paye|regle|passe|preleve|debite)(?:e|s|es)?(?: ${QUAND})*$`).exec(s); if (!x || /\?/.test(p) || /\b(?:et|si|quand|que|pas|jamais|tout|toutes?|mes|charges?)\b/.test(x[1])) return null;
  const T = trouverLignes(x[1], E.mois[E.courant], ["charges"]).filter((y) => y.sur); return T.length === 1 ? { actions: [A("ligne-passee", { liste: "charges", id: T[0].x.id, nom: T[0].x.nom, passee: !x[2] })] } : null;
}

// « Mon salaire arrive lundi 28, 2180 euros » : un revenu, son jour et sa somme.
const LE_JOUR = new RegExp(`^${AMORCE}${LE}([a-z][a-z0-9 ]*?)(?: (?:de |d )?xm(\\d+)x)? (?:arriv\\w+|tomb\\w+|est (?:verse|vire|paye)e?|sera (?:verse|vire|paye)e?|va (?:arriver|tomber)) (?:(?:sur mon compte|toujours|bien) )*(?:(?:le|au|tous les|chaque) )*xj(\\d+)x(?: (?:(?:c est|pour|de|du mois|chaque mois|du mois prochain) )*xm(\\d+)x)?$`);
// « Le salaire c'est 2180, il arrive lundi 28 »
const PUIS_LE_JOUR = new RegExp(`^${AMORCE}${LE}([a-z][a-z0-9 ]*?) (?:(?:c est|est|de|a|sera) )*xm(\\d+)x (?:et )?(?:il|elle|ca|qui|c est)(?: est)? (?:arriv\\w+|tomb\\w+|verse|vire|paye)e? (?:(?:le|au|tous les|chaque) )*xj(\\d+)x()$`);
function leJour(s, p, R, E) {
  const x = PUIS_LE_JOUR.exec(s) || LE_JOUR.exec(s); if (!x || !!x[2] === !!x[4] || /\?/.test(p) || /\b(?:si|quand|que|pas|et|mais|x[a-z]\d+x)\b/.test(x[1])) return null; const j = R[+x[3]]; if (!j.jour || (j.mois && mois0([j], 0, E) !== E.courant) || !existe(j, E.courant)) return null;
  const m = E.mois[E.courant], T = trouverLignes(x[1], m, ["revenus"]), S = T.filter((y) => y.sur), L = S.length ? S : T, v = R[+(x[2] ?? x[4])].centimes; if (L.length === 1) return { actions: [A("ligne-mettre", { liste: "revenus", id: L[0].x.id, nom: L[0].x.nom, montant: v, jour: j.jour })] };
  if (L.length || !RENTREE.test(x[1]) || trouverLignes(x[1], m, ["charges"]).length) return null; const r = reconnaitre(x[1], "revenus"); return { actions: [A("ligne-mettre", { liste: "revenus", nom: r?.exact ? r.nom : propre(ecrit(x[1], p)), montant: v, jour: j.jour })] };
}

/* ---- Un revenu qui arrive un autre mois ---- */
const TARD = new RegExp(`^${AMORCE}${LE}([a-z][a-z0-9 ]*?) (?:(?:ne |me |nous |m ) ?)*(?:paier?a|payera|paie|paye|reglera|regle|versera|virera|arrivera|arrive|tombera|tombe|sera (?:verse|paye|la)e?|va (?:me |nous )?(?:payer|arriver|tomber|regler|verser|etre versee?)|est (?:repoussee?|decalee?|reportee?)) (?:(?:qu|que|pas avant|seulement|plutot|a|en|au|le|debut|fin|courant|vers) )*(?:xo(\\d+)x|xj(\\d+)x|(mois prochain))$`);
function plusTard(s, p, R, E) {
  const x = TARD.exec(s); if (!x || /(?<!\p{L})(?:si|peut[- ]?[êe]tre)(?!\p{L})/iu.test(p)) return null; const j = x[3] ? R[+x[3]] : null; if (j && !j.mois) return null;
  const des = x[4] ? decaler(E.courant < moisReel() ? moisReel() : E.courant, 1) : j ? mois0([j], 0, E) : mois0(R, x[2], E); if (!des || des <= E.courant || !existe(j, des)) return null;
  const T = trouverLignes(x[1], E.mois[E.courant], ["revenus"]), S = T.filter((y) => y.sur), L = S.length ? S : T;
  if (!L.length && x[2] && !/\?/.test(p) && / (?:paiera|payera|reglera|versera|virera) /.test(` ${s} `) && x[1].split(" ").length < 4 && !/^(?:on|ca|il|elle|ils|je|tu|qui|etat|banque|employeur|france|gouvernement|pays)$/.test(x[1])) return dit(`Je ne trouve pas « ${propre(ecrit(x[1], p))} » dans tes revenus ${deMois(E.courant)}. Dis-moi la somme, par exemple « j’attends 500 euros de ${ecrit(x[1], p)} », puis redis-moi le mois.`);
  if (L.length !== 1 || !L[0].x.montant) return null;
  if (/\?/.test(p)) return dit(`« ${L[0].x.nom} », ${eur(L[0].x.montant)} : c’est noté pour ${moisNom(E.courant)}${["inclus", "passe"].includes(L[0].x.etat) ? ", déjà arrivé" : ", pas encore arrivé"}. Je ne vois pas ta banque. Si ça arrive en ${moisNom(des)}, dis-moi « ${L[0].x.nom} arrive en ${moisNom(des)} ».`);
  return { actions: [A("revenu-reporter", { id: L[0].x.id, nom: L[0].x.nom, des, ...(j ? { jour: j.jour } : {}) })] };
}

/* ---- L'argent qu'un client doit ---- */
const DUN_PROCHE = new RegExp(`(?:^| )(?:mon |ma |mes |de |d |un |une )(?:ex|${PROCHE})(?: |$)`);
const ATTENDS = new RegExp(`^${AMORCE}(?:j attends|nous attendons|on attend|je dois (?:encore )?(?:recevoir|toucher|encaisser)|il me reste a (?:recevoir|encaisser|toucher)|on (?:me|nous) doit(?: encore)?)\\b(.*)$`), DE = "(?:de |d |par |chez |du |des )";
function factures(s, p, R, n, E) {
  const du = /^(?:mon |ma |le |la |les )?([a-z][a-z0-9 ]*?) (?:me|nous) doi(?:t|vent) (?:encore |toujours )?xm(\d+)x$/.exec(s), deja = du && !/\?/.test(p) ? trouverLignes(du[1], E.mois[E.courant], ["revenus"]).filter((y) => y.sur) : []; if (deja.length === 1) return { actions: [A("ligne-mettre", { liste: "revenus", id: deja[0].x.id, nom: deja[0].x.nom, montant: R[+du[2]].centimes, passee: false })] };
  const x = ATTENDS.exec(s); if (!x || !n || /\?/.test(p) || /\b(?:livret|pea|dividendes?|pas|depuis|enfant|bebe)\b/.test(s)) return null; const m = E.mois[E.courant];
  let r = x[1].trim(), compte = null; const ou = /^(.*?) sur (?:le |mon |notre )?((?:compte )?[a-z0-9 ]+)$/.exec(r); if (ou) { const C = trouverComptes(ou[2], m, E); if (C.length !== 1) return null; compte = C[0].id; r = ou[1]; }
  const rend = /^(?:encore )?(?:un |mon |le )?remboursement (?:de )?xm(\d+)x (?:de |d |du |par )(?:la |le |l |ma |mon )?([a-z][a-z ]{1,24})$/.exec(r); if (rend) return { actions: [A("ligne-mettre", { liste: "revenus", nom: `Remboursement ${ecrit(rend[2], p)}`, montant: R[+rend[1]].centimes, passee: false, unefois: true, nouveau: true, libre: true, ...(compte ? { compte } : {}) })] };
  r = r.replace(/^(?:encore |aussi |toujours )*(?:x[nm]\d+x |deux |trois |quatre |cinq |une |un |des |mes |le |la |les )?(?:factures?|paiements?|reglements?|virements?|rentrees?)(?: (?:clients?|impayees?))?(?: (?:de|a|:))?(?= xm| )/, "").trim(); if (DUN_PROCHE.test(r)) return null; const F = [], bouts = r.split(/ et (?=xm|(?:de |la |le |une? )*[a-z]+ .*xm)/);
  for (const b of bouts) { const y = new RegExp(`^(?:encore |de |d )*xm(\\d+)x ${DE}(?:la |le |l |les |mon |ma |mes |un |une )?([a-z][a-z0-9 ]*?)(?: (?:bientot|ce mois(?: ci)?|encore))?$`).exec(b.trim()) || new RegExp(`^${LE}([a-z][a-z0-9 ]*?)(?: (?:de|a|pour))? xm(\\d+)x$`).exec(b.trim()); if (!y) return null; const [k, nom] = /^\d+$/.test(y[1]) ? [y[1], y[2]] : [y[2], y[1]]; if (/x[a-z]\d+x/.test(nom) || nom.split(" ").length > 5) return null; F.push({ v: R[+k].centimes, nom: /^(?:mutuelle|secu|securite sociale|assurances?|cpam|ameli)\b/.test(nom) && !/\bfactures?\b/.test(s) ? `remboursement ${nom}` : nom }); }
  if (F.length + (/xm\d+x/.test(r) ? 0 : 1) < 1 || F.length < bouts.length) return null; const sort = F.length === 1 && /\bfactures?\b/.test(s) && reconnaitre(F[0].nom)?.liste === "charges" && trouverLignes(F[0].nom, m, ["charges"]).filter((y) => y.sur); if (sort) return { actions: [A("ligne-mettre", { liste: "charges", ...(sort.length === 1 ? { id: sort[0].x.id, nom: sort[0].x.nom } : { nom: propre(ecrit(F[0].nom, p)) }), montant: F[0].v, passee: false })] };
  if (F.some(({ nom }) => reconnaitre(nom)?.liste === "charges" || (trouverLignes(nom, m, ["charges"]).length && !trouverLignes(nom, m, ["revenus"]).length))) return null; // « une facture EDF de 80 » : elle sort, elle ne rentre pas
  if (F.length === 1) { const { v, nom } = F[0], T = trouverLignes(nom, m, ["revenus"]).filter((y) => y.sur), k = T.length === 1 ? T[0].x : null; if (k?.montant && k.montant !== v) return q(`« ${k.nom} » est déjà noté, ${eur(k.montant)}. Ces ${net(v)} le remplacent, ou c’est en plus ?`, [{ texte: "Ça le remplace", actions: [A("ligne-mettre", { liste: "revenus", id: k.id, nom: k.nom, montant: v, passee: false })] }, { texte: "C’est en plus", actions: [A("ligne-mettre", { liste: "revenus", nom: `${k.nom} 2`, montant: v, passee: false, unefois: true, nouveau: true, libre: true, compte: k.compte })] }]); }
  return { actions: F.map(({ v, nom }) => { const T = trouverLignes(nom, m, ["revenus"]).filter((y) => y.sur), k = T.length === 1 ? T[0].x : null, r0 = reconnaitre(nom, "revenus"); return A("ligne-mettre", { liste: "revenus", ...(k ? { id: k.id, nom: k.nom } : { nom: r0?.exact ? r0.nom : propre(ecrit(nom, p)), unefois: true, nouveau: true, libre: true }), montant: v, passee: false, ...(compte ? { compte } : {}) }); }) };
}
const CLIENT = new RegExp(`^${AMORCE}(?:(?:j ai|il y a) )?(?:un|une|mon|ma|mes|des|le|la|les) (clients?|clientes?)(?: qui)? (?:(?:me|nous) (?:doi[tv]\\w*)|(?:ne |n )?(?:m |nous )?(?:a|ont) (?:toujours |encore )?pas (?:encore |toujours )?(?:paye|regle|verse)\\w*)(?: (?:encore|toujours|sa facture|la facture|une facture|ma facture|de|d))*(?: xm(\\d+)x)?$`);
function client(s, p, R, E) {
  const x = CLIENT.exec(s); if (!x || /\?/.test(p)) return null; const v = x[2] ? R[+x[2]].centimes : null, m = E.mois[E.courant], K = m.revenus.filter((y) => !["inclus", "passe"].includes(y.etat) && y.montant && (!v || y.montant === v));
  const neuf = { texte: v ? "Une autre facture, à venir" : "Une facture, à venir", actions: [A("ligne-mettre", { liste: "revenus", nom: "Facture client", ...(v ? { montant: v } : {}), passee: false, unefois: true, nouveau: true, libre: true })] }, des = decaler(E.courant, 1);
  if (K.length) return q(K.length === 1 ? `« ${K[0].nom} », ${eur(K[0].montant)}, est noté à venir ce mois-ci. C’est lui ?` : "C’est lequel, dans tes revenus à venir ?", [...K.slice(0, 5).map((y) => ({ texte: K.length === 1 ? "Oui, il paiera ce mois-ci" : y.nom, actions: [A("ligne-passee", { liste: "revenus", id: y.id, nom: y.nom, passee: false })] })), ...(K.length === 1 ? [{ texte: `Oui, mais en ${moisNom(des)}`, actions: [A("revenu-reporter", { id: K[0].id, nom: K[0].nom, des })] }] : []), neuf]);
  return q(v ? `Un client te doit ${net(v)}. Je le note comme un revenu à venir ?` : "Un client ne t’a pas encore réglé. Je note un revenu à venir ?", [{ ...neuf, texte: "Oui, à venir ce mois-ci" }]);
}

/* ---- Les loyers reçus ---- */
function loyers(s, p, R, E) {
  const m = E.mois[E.courant], RECU = "(?:percus?|recus?|encaisses?|touches?)", OU = "(?: (?:sur|vers) (?:le |mon )?([a-z0-9 ]+))?$", tete = "^(?:(?:j ai|on a|mon|mes|le|un|et) )*";
  const recu = new RegExp(`${tete}loyers? ${RECU} (?:(?:du|de la|de|d|pour le|pour|le|la) )?([a-z0-9 ]*?) ?xm(\\d+)x${OU}`).exec(s) || new RegExp(`${tete}loyers? (?:du |de la |de l |de |d )([a-z0-9 ]+?) ${RECU} (?:de )?xm(\\d+)x${OU}`).exec(s); // « loyer perçu T2 690 sur le compte locatif »
  if (recu && !/\?/.test(p)) {
    const C = recu[3] ? trouverComptes(recu[3], m, E) : [], bien = recu[1].trim(), v = R[+recu[2]].centimes; if ((recu[3] && C.length !== 1) || bien.split(" ").length > 4) return null;
    const K = m.revenus.filter((y) => /\bloyer/.test(nu(y.nom)) && (bien ? bien.split(" ").every((w) => nu(y.nom).split(" ").includes(w)) : y.montant === v)), k = K.length === 1 ? K[0] : null; if (!recu[3] && !k) return null;
    return { actions: [A("ligne-mettre", { liste: "revenus", ...(k ? { id: k.id, nom: k.nom } : { nom: bien ? `Loyer ${ecrit(bien, p)}` : "Loyer reçu", nouveau: true, libre: true }), montant: v, passee: true, ...(C.length ? { compte: C[0].id } : {}) })] };
  }
  const x = /^(.*?)(?:(?:^| )(?:et|puis))? ?(?:mes|les|nos|(?:je|on) (?:touche|recois|recoit|percois|percoit|encaisse) (?:(?:mes|les|nos) )?(?:xn\d+x |deux )?) ?loyers (?:sont |c est |font )?(?:de |a |d )?xm(\d+)x (?:et |puis |plus )?(?:de |a )?xm(\d+)x$/.exec(s); if (!x || /\?/.test(p)) return null; // « mon salaire est de 2900 et mes loyers 480 et 690 »
  const V = [R[+x[2]].centimes, R[+x[3]].centimes], avant = x[1].trim() ? comprendre(p.slice(0, p.search(/(?:(?:et|puis)\s+)?(?:mes|les|nos|(?:je|on)\s+(?:touche|re[çc]oi[st]|per[çc]oi[st]|encaisse)\s+(?:(?:mes|les|nos)\s+)?(?:deux\s+|2\s+)?)\s*loyers/i)).replace(/[\s,;]+$/, ""), { E }) : { actions: [] }; if (avant.question || avant.reste || (x[1].trim() && !avant.actions.length)) return null;
  const K = m.revenus.filter((y) => /\bloyer/.test(nu(y.nom))), pris = V.map((v) => K.find((y) => y.montant === v)), autres = K.filter((y) => !pris.includes(y)), touche = /\b(?:touche|recois|recoit|percois|percoit|encaisse) .*loyers\b/.test(s), pose = (liste) => V.map((v, i) => A("ligne-mettre", { liste, nom: `Loyer ${i + 1}`, montant: v, nouveau: true, libre: true }));
  if (K.length === V.length && V[0] !== V[1]) return { actions: [...avant.actions, ...V.map((v, i) => { const y = pris[i] || autres.shift(); return A("ligne-mettre", { liste: "revenus", id: y.id, nom: y.nom, montant: v }); })] };
  if (touche && !K.length) return { actions: [...avant.actions, ...pose("revenus")] };
  return q(`Tes loyers, ${suite(V.map(net))} : tu les reçois, ou tu les paies ?`, [{ texte: "Je les reçois", actions: [...avant.actions, ...pose("revenus")] }, { texte: "Je les paie", actions: [...avant.actions, ...pose("charges")] }]);
}

/* ---- Les soldes dits par le nom des comptes ---- */
const LIANT = /\b(?:j ai|il y a|y a|on a|il me reste|il reste|est|sont|a|c est|mon|ma|le|la|les|mes|notre|sur|dans|et|puis|soldes?|du|de|des|d|maintenant|aujourd hui|actuellement|en ce moment|exactement|pile|alors|bon|ok|dessus|dedans|l autre|vers|environ)\b/g;
function soldes(s, p, R, n, E) {
  const m = E.mois[E.courant], N = new Map(); if (/\?/.test(p) || m.comptes.length < 2 || (n < 2 && !/\bcomptes?\b/.test(s))) return null; const rouge = n === 1 && /\b(?:a|en|de|dans) (?:decouvert|negatif|moins|le rouge)\b/.test(s);
  for (const c of m.comptes) { const qui = E.personnes.length > 1 && E.personnes.find((y) => y.id === c.personne && !y.commun), t = court(c.nom), F = [nu(c.nom), t, `compte ${t}`, ...(/ \d+$/.test(t) ? [`compte ${t.split(" ").at(-1)}`] : [])]; if (qui?.nom) F.push(...F.map((f) => `${f} de ${nu(qui.nom)}`)); for (const f of new Set(F)) if (f) N.set(f, N.has(f) ? null : c); }
  let z = s; const C = []; for (const [f, c] of [...N].sort((a, b) => b[0].length - a[0].length)) z = z.replace(new RegExp(`(?<![a-z0-9])${f}(?![a-z0-9])`, "g"), () => (c ? (C.push(c), `xc${C.length - 1}x`) : "xx")); if (!C.length ) return null;
  const T = z.replace(rouge ? /\b(?:a|en|de|dans) (?:decouvert|negatif|moins|le rouge)\b/ : /$^/, " ").replace(LIANT, " ").split(" ").filter(Boolean); if (T.length !== n * 2 || C.length !== n || T.some((w, i) => !(((i % 2 === 0) === /^xc/.test(T[0])) ? /^xc\d+x$/ : /^xm\d+x$/).test(w))) return null; if (new Set(C).size !== n) return null;
  const F = []; for (let i = 0; i < T.length; i += 2) { const [c, v] = /^xc/.test(T[i]) ? [T[i], T[i + 1]] : [T[i + 1], T[i]], x = R[+v.slice(2, -1)]; F.push(A("solde", { compte: C[+c.slice(2, -1)].id, montant: x.moins || rouge ? -Math.abs(x.centimes) : x.centimes })); } return { actions: F };
}

/* ---- Les virements ---- */
const VIRE = "(?:vire|transfere|envoye|bascule|verse|depose|passe)\\w*";
// « J'ai viré » ne dit pas qui parle : les deux comptes le disent, sinon Pépite demande depuis lequel.
function virement(s, p, R, E) {
  if (E.personnes.length < 2 || /\?/.test(p)) return null; const m = E.mois[E.courant], x = new RegExp(`^${AMORCE}(?:([a-z]+) a|(j ai)) (?:(?:bien|deja|encore) )*${VIRE} xm(\\d+)x (?:(?:de|du|depuis|a partir de) (?:(?:son|mon|le|sa) )?(.+?) )?(?:vers|sur|a|au|dans) (?:(?:son|mon|le|notre|la) )?(.+?)(?: ${QUAND})*$`).exec(s); if (!x) return null;
  const possibles = x[2] && x[4] ? gens(E).filter((y) => { const a = compteDe(x[4], y, m, E), b = compteDe(x[5], y, m, E); return a && b && a.id !== b.id; }) : [], qui = x[2] ? (possibles.length === 1 ? possibles[0] : null) : gens(E).find((y) => nu(y.nom) === x[1]); if (!qui) return null; const vers = compteDe(x[5], qui, m, E); let de = x[4] ? compteDe(x[4], qui, m, E) : null; if (!vers || (x[4] && !de)) return null; if (!de) { const L = m.comptes.filter((c) => c.personne === qui.id && c.id !== vers.id); if (L.length !== 1) return null; de = L[0]; }
  return de.id === vers.id ? null : { actions: [A("virement-noter", { de: de.id, vers: vers.id, montant: R[+x[3]].centimes })] };
}
// « Je verse 500 par mois sur le compte joint et Léo aussi » : l'appli note un virement fait. Pépite demande s'il l'est.
function verse(s, p, R, E) {
  const x = new RegExp(`^${AMORCE}(?:je|on|nous|chacun) (?:on )?(?:(?:vais|va|allons|dois|doit|devons) (?:verser|virer|mettre|envoyer|transferer)|(?:vers|vir|envoi|envoy|enverr|transfer|donn)\\w+|mets?|mettons|mettrai|mettra|mettrons) (?:chacun )?xm(\\d+)x (?:chacun )?(?:(?:par|chaque|tous les) mois )?(?:sur|vers|au|dans) (?:le |notre |l )?((?:compte )?(?:joint|commun))(?: (?:par|chaque|tous les) mois)?(?: (?:(?:et|avec) )?([a-z]+|(?:mon|ma) [a-z]+) (?:aussi|pareil|idem|fait pareil|egalement|verse pareil))?$`).exec(s); if (!x || /\?/.test(p)) return null;
  const m = E.mois[E.courant], J = m.comptes.filter((c) => commun(c, E)), v = R[+x[1]].centimes, G = gens(E); if (J.length !== 1) return J.length || !/\b(?:par|chaque|tous les) mois\b/.test(s) ? null : dit("Je ne vois pas de compte commun dans ton mois. Dis-moi « ajoute un compte joint », et je pourrai noter tes virements vers lui.");
  const autre = x[3] ? G.find((y) => nu(y.nom) === x[3]) || (/^(?:mon|ma) /.test(x[3]) && G.length === 2 ? G[1] : null) : /\bchacun\b/.test(s) && G.length === 2 ? G[1] : null, noter = (y) => { const c = principal(y, m); return c ? A("virement-noter", { de: c.id, vers: J[0].id, montant: v }) : null; }, moi = G.find((y) => y !== autre) || G[0], M = noter(moi), U = autre && autre !== moi ? noter(autre) : null, seuls = U ? [] : G.map((y) => [y, noter(y)]).filter(([, a]) => a); if (!M) return null;
  return q(`${net(v)}${U ? " chacun" : ""} vers « ${compteNom(J[0].id, m)} » : je note un virement quand il est fait. ${U ? "Ils sont déjà partis" : "Il est déjà parti"} ce mois-ci ?`, [...(U ? [{ texte: "Oui, les deux", actions: [M, U] }, { texte: `Seulement celui ${deNom(moi)}`, actions: [M] }, { texte: `Seulement celui ${deNom(autre)}`, actions: [U] }] : seuls.map(([, a]) => ({ texte: `Oui${seuls.length > 1 ? `, depuis ${compteNom(a.args.de, m)}` : ", note-le"}`, actions: [a] })))]);
}
const RESTANTS = /^(?:(?:et|dis moi|bon|alors) )*(?:(?:quels?|combien de|quoi comme|c est quoi (?:les )?|(?:il )?y a(?: t il)?|est ce qu il (?:y a|reste)|il reste|reste t il|il me reste|il nous reste|on a|j ai) )+(?:encore )?(?:quels |des |les |de |d autres |un |mes )?virements? (?:(?:il|qu il|qui|je|on|nous|me|m|y|encore|a|que je|qu on|entre (?:nos|mes) comptes) )*(?:reste\w*|faire|dois|doit|faut|manque\w*|sont pas faits)(?: .{0,24})?$/;

const A_VIRER = /^(?:(?:et|dis moi|bon|alors) )*(?:(?:combien|quoi|qu est ce qu|est ce qu) )*il (?:me |nous )?(?:reste|manque) (?:encore )?(?:(?:combien|quoi) )?a (?:virer|transferer)(?: (?:quoi|combien|encore|entre (?:nos|mes) comptes|ce mois(?: ci)?))*$/;

/* ---- Le foyer : une personne, un compte ---- */
let sujet = null; const TOUR = 6e5, QUESTION = /\b(?:combien|quels?|quelles?|c est quoi|dis moi|donne moi|montre moi)\b/;
const theme = (s) => (/\bcharges?\b|\bprelevements?\b|\bfactures?\b/.test(s) ? "charges" : /\b(?:gagne|touche|revenus?|rentrees?)\b/.test(s) ? "revenus" : /\breste(?:ra|rait|ront)\w*\b|\bfin (?:de |du |d )?(?:mois|xo\d+x)\b|\baura\b/.test(s) ? "fin" : /\bil y a\b|\by a\b|\bsoldes?\b|\bcombien (?:sur|a|ai)\b|\breste\b|\bactuellement\b/.test(s) ? "solde" : null);
function foyer(s0, p, E) {
  const m = E.mois[E.courant]; if (E.personnes.length < 2 || !m.comptes.length || /x[mnt]\d+x/.test(s0)) return null; const s = s0.replace(/\b(?:dis|donne|montre|rappelle|explique) (?:moi|nous)\b/g, "combien");
  const court0 = /^(?:et |mais )?(?:pour |chez |sur |du |de |a |celles de |ceux de |le |la |cote )*(?:(?:le |la |notre )?(?:compte )?(joint|commun)|([a-z]+))$/.exec(s), suivi = /^et /.test(s) && court0 && (court0[1] || gens(E).some((y) => nu(y.nom) === court0[2])), demande = QUESTION.test(s) || /\?\s*$/.test(p), dite = theme(s), t = dite || (suivi && sujet && Date.now() - sujet.quand < TOUR ? sujet.t : null);
  if (!suivi || dite) sujet = dite && demande ? { t: dite === "solde" && /\b(?:me|nous) reste\b/.test(s) && !/\b(?:compte|joint|commun)\b/.test(s) ? "fin" : dite, quand: Date.now() } : null; // « et Noa ? » reprend la dernière question, et elle seule
  if (/\b(?:depens\w*|courses|livret|epargn\w*|pea|patrimoine|virer|virements?|si|devrait|conseil\w*|budgets?|impots?|sans|apres|par an|annee|a (?:payer|passer|venir|prelever)|pa[iy]es? (?:de|arrive))\b/.test(s)) return null;
  if (!suivi && !(demande && t)) return null; const J = /\b(?:joint|commun)\b/.test(s), qui = J ? null : quelquun(s, E), C0 = J ? m.comptes.filter((c) => commun(c, E)) : qui ? m.comptes.filter((c) => c.personne === qui.id) : [], dits = qui ? C0.filter((c) => ` ${s} `.includes(` ${court(c.nom)} `)) : [], C = dits.length ? dits : C0; if (!C.length) return null; if (qui && !suivi && !new RegExp(`\\b(?:${nu(qui.nom)})\\b`).test(s)) return null;
  const nom = J ? (C.length === 1 ? `« ${compteNom(C[0].id, m)} »` : "les comptes communs") : C.length === 1 ? `« ${compteNom(C[0].id, m)} »` : `les comptes ${deNom(qui)}`, id = new Set(C.map((c) => c.id)), K = m.charges.filter((x) => id.has(x.compte ?? m.comptes[0].id)), total = somme(K, (x) => x.montant), ch = (n) => `${n} charge${n > 1 ? "s" : ""}`, detail = (L) => suite(L.slice(0, 6).map((x) => `${x.nom} ${eur(x.montant || 0)}`)), petit = (c) => c.nom;
  const V = m.revenus.filter((x) => id.has(x.compte ?? m.comptes[0].id) && x.montant), parle = { revenus: () => (V.length ? `${qui && !dits.length ? `${qui.nom} reçoit` : `Sur ${nom} :`} ${eur(somme(V, (x) => x.montant))} ce mois-ci : ${detail(V)}.` : `Aucun revenu noté sur ${nom}.`), charges: () => { const co = J || dits.length ? [] : m.charges.filter((x) => m.comptes.some((c) => c.id === x.compte && commun(c, E))); return K.length ? `${qui && !dits.length ? `${qui.nom} paie` : `Sur ${nom} :`} ${ch(K.length)}${qui && !dits.length ? " sur ses comptes" : ""}, ${eur(total)} en tout${K.length > 6 ? "" : ` : ${detail(K)}`}.${co.length ? ` Et le compte commun en paie ${co.length}, pour ${eur(somme(co, (x) => x.montant))}.` : ""}` : `Aucune charge notée sur ${nom}.`; },
    fin: () => { if (!m.genere) return "Ton mois n’est pas encore généré. Remplis les étapes avec moi, et je te donne le chiffre."; const B = bilanDe(m).parCompte.filter((c) => id.has(c.id)), v = somme(B, (c) => c.apres); return `Fin ${moisNom(m.cle)}, ${v < 0 ? `il manquera ${eur(-v)}` : `il restera ${eur(v)}`} sur ${nom}${B.length > 1 ? ` : ${suite(B.map((c) => `${petit(C.find((y) => y.id === c.id))} ${eur(c.apres)}`))}` : ""}.`; },
    solde: () => { const L = C.filter((c) => c.solde !== null); const J = duJour(m, L); return L.length ? `D’après ${J.bouge ? "ce qui est noté" : L.length > 1 ? "les derniers soldes" : "le dernier solde"}, il y a ${eur(somme(L, (c) => J.V[c.id]))} sur ${nom}${J.bouge ? " aujourd’hui" : ""}${L.length > 1 ? ` : ${suite(L.map((c) => `${petit(c)} ${eur(J.V[c.id])}`))}` : ""}.` : `Le solde n’est pas encore rempli sur ${nom}.`; } };
  if (t === "fin" && C.length === 1) return { actions: [A("lire", { quoi: "compte-fin", nom: C[0].id })] };
  return dit(t ? parle[t]() : [parle.solde(), parle.charges(), ...(m.genere ? [parle.fin()] : [])].join(" "));
}

/* ---- « Mon forfait tel 12 euros le 15 et celui de Léo 16 le 20 » ---- */
function celuiDe(s, p, R, E) {
  const J = "(?: (?:(?:le|au|tous les|chaque) )?xj(\\d+)x)?", x = new RegExp(`^${AMORCE}(?:(?:ajoute|note|mets) )?${LE}([a-z][a-z0-9 ]*?)(?: (?:c est|est|de|a|coute))* xm(\\d+)x${J} (?:et )?cel(?:ui|le) (?:de |d )(?:(?:mon|ma) )?([a-z]+)(?: (?:c est|est|de|a|coute))* xm(\\d+)x${J}$`).exec(s); if (!x || /\?/.test(p) || E.personnes.length < 2) return null;
  const qui = gens(E).find((y) => nu(y.nom) === x[4]) || (gens(E).length === 2 && /^(?:mari|femme|conjointe?|copain|copine|compagne|compagnon)$/.test(x[4]) ? gens(E)[1] : null); if (!qui) return null; const m = E.mois[E.courant], moi = gens(E).find((y) => y !== qui), siens = (y) => new Set(m.comptes.filter((c) => c.personne === y.id).map((c) => c.id)), r = reconnaitre(x[1]), liste = r?.liste === "revenus" || RENTREE.test(x[1]) ? "revenus" : r?.liste === "charges" ? "charges" : null; if (!liste) return null;
  const T = trouverLignes(x[1], m, [liste]).map((y) => y.x), meme = (y) => { const z = reconnaitre(nu(y.nom).split(" ").filter((w) => w !== x[4] && w !== "de").join(" "), liste); return T.includes(y) || (z && r && (z.sorte === r.sorte || z.nom === r.nom)) || (RENTREE.test(x[1]) && /\b(?:pa[iy]e|salaire)\b/.test(nu(y.nom)) && /\b(?:pa[iy]e|salaire)\b/.test(x[1])) || trouverLignes(`${x[1]} ${x[4]}`, m, [liste]).some((w) => w.x === y); }, L = m[liste].filter(meme), aLui = L.filter((y) => siens(qui).has(y.compte) || ` ${nu(y.nom)} `.includes(` ${x[4]} `)), aMoi = L.filter((y) => !aLui.includes(y));
  const base = r?.exact ? r.nom : propre(ecrit(x[1], p)), pose = (L0, nom, y, k, j) => { const c = principal(y, m), o = { liste, montant: R[+k].centimes, ...(j ? { jour: R[+j].jour } : {}) }; return L0.length === 1 ? A("ligne-mettre", { ...o, id: L0[0].id, nom: L0[0].nom }) : A("ligne-mettre", { ...o, nom, nouveau: true, libre: true, ...(c ? { compte: c.id } : {}) }); };
  if (aLui.length > 1 || aMoi.length > 1) return null; return { actions: [pose(aMoi, base, moi, x[2], x[3]), pose(aLui, `${propre(ecrit(x[1], p))} ${deNom(qui)}`, qui, x[5], x[6])] };
}

/** La dernière question portait sur une personne ou sur le compte commun : la suite est à lire ici. Une autre question l'efface. */
export const foyerEnCours = (E) => !!sujet && Date.now() - sujet.quand < TOUR && E.personnes.length > 1;
export const quitterFoyer = () => { sujet = null; };
/** « Et le compte commun ? » : la suite de sa question, pas la définition du mot. */
export const suiteFoyer = (phrase, E) => E.personnes.length > 1 && /^et (?:sur |pour |cote )?(?:(?:le |la |notre )?(?:compte )?)(?:joint|commun)$/.test(nu(phrase).trim()) && !!E.mois[E.courant]?.comptes.some((c) => commun(c, E));

/** La demande, si elle est de celles-là. */
export function charges(phrase, E, contexte = {}) {
  const p = String(phrase ?? "").trim(), m = E?.mois?.[E.courant]; if (!m || !p || p.length > 320) return null; const { s, R, n } = lu(p, E); if (!s) return null;
  const liste = toutPasse(p, n), r = liste && comprendre(liste, { E, ...contexte, element: null }); if (r && r.actions.length === n && !r.question && !r.reste && r.actions.every((a) => a.nom === "ligne-mettre" && a.args.liste !== "depenses")) return { actions: r.actions.map((a) => A(a.nom, { ...a.args, passee: true })) };
  const dite = poli(p) || (liste && `${liste} déjà passés`) || sansReste(p) || (n ? enPlace(p, s) : null); if (dite && dite !== p && !((contexte.tour ?? 0) > 3)) return charges(dite, E, { ...contexte, tour: (contexte.tour ?? 0) + 1 }) || { redit: dite }; // jamais la même phrase deux fois
  if (n && NORMAL.test(p) && PRIX.test(s) && !/\b(?:loyers?|bail|proprio\w*)\b/.test(s)) return dit("Je ne peux pas te dire si c’est normal : je ne vois pas ton contrat. Regarde ta dernière facture, ou appelle le service client. Je n’ai rien noté. Pour que je le note, redis-le-moi sans la question.");
  if (/^(?:non|si|pardon|en fait|finalement)\b/.test(s)) return null;
  if (!/\b(?:livrets?|epargne|pea)\b/.test(s) && (RESTANTS.test(s) || A_VIRER.test(s))) return { actions: [A("lire", { quoi: "virer" })] };
  const f = foyer(s, p, E); if (f) return f; if (p.length > 200) return n > 1 ? matelasEtReste(p, E, contexte) : null;
  return (n > 1 && matelasEtReste(p, E, contexte)) || (n && (memeLigne(s, p, R, E) || ceMois(s, p, R, E))) || arrivee(s, p, R, E) || (n === 1 && leJour(s, p, R, E)) || recuPar(s, p, R, E) || (!n && payee(s, p, E)) || (!n && plusTard(s, p, R, E)) || (n && factures(s, p, R, n, E)) || client(s, p, R, E) || (n && loyers(s, p, R, E)) || (n && soldes(s, p, R, n, E)) || (n === 1 && (virement(s, p, R, E) || verse(s, p, R, E))) || (n === 2 && celuiDe(s, p, R, E)) || null;
}
