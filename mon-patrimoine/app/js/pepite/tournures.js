// Des demandes de tous les jours que les autres lectures prenaient de travers : « tout est passé sauf le loyer », « le mois prochain le loyer augmente de 15 euros », « ma mère m'a donné 100 euros ».
// redresser(phrase) -> la phrase sans ses fautes de clavier les plus courantes. tournure(phrase, E, contexte) -> comme puisje() : { reponse | redit | question | actions, oui, apres, sur }, ou null.
// Rien n'est supposé : un nom doit être une ligne ou un compte de la personne, une somme vient de sa phrase. Le moindre doute rend null, ou une question.
import * as Budget from "../calculs/budget.js";
import { moisNom, moisReel, compteNom, parcours } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { nu, propre, reconnaitre } from "./mots.js";
import { montants } from "./nombres.js";
import { trouverLignes, trouverComptes, dernieres } from "./actions.js";
import { comprendre, rectifie } from "./comprendre.js";
import { DEMANDE, FIN } from "./puisje.js";
import { PROCHE } from "./ensuite.js";
import { banque, CITE } from "./banques.js";
import { enorme } from "./ordres.js";
import { mieux, directe } from "./phrases.js";
import { hausseAVenir } from "./charges.js";
import { MAGASINS } from "./semaine2-10.js";
import { abreger } from "./semaine2-2.js";

const eur = (c) => ecrire(c, { clair: true }), cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : ""), A = (nom, args = {}) => ({ nom, args }), dit = (texte, plus = {}) => ({ reponse: { texte, ...plus } });
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], LE = "(?:(?:le|la|les|l|mon|ma|mes|notre|nos|un|une|des|du|de|d) )*";
// Le nom tel que la personne l'a écrit, accents compris.
export const ecrit = (t, phrase) => { const W = String(phrase).match(/[\p{L}\d]+/gu) || []; const r = t.split(" ").map((w) => W.find((x) => nu(x) === w) || w).join(" "); return /['’]/.test(phrase) ? r.replace(/(?<!\p{L})(d|l|j|m|n|s|c|qu) (?=[\p{L}])/giu, "$1’") : r; };
const vaut = (l, x) => (l === "depenses" ? x.budget : x.montant);
const question = (texte, choix) => ({ question: { texte, choix } });
const questionne = (phrase, s) => /\?/.test(phrase) || /^(?:est ce|combien|cb|quand|comment|pourquoi|quel|quelle|qui|ou|si|c est quoi)\b|\bcombien\b/.test(s);

/* ---- Les fautes de clavier ---- */
const m = (t) => new RegExp(`(?<!\\p{L})${t}(?!\\p{L})`, "giu"), garde = (x, y) => (x[0] === x[0].toUpperCase() && x[0] !== x[0].toLowerCase() ? cap(y) : y);
const FAUTES = [
  [m("jai"), "j’ai"], [m("jaurai[st]?(?=.*\\d)"), "j’aurai"], [m("jaimerai[st]?"), "j’aimerais"], [m("jlai(?!\\s+jamais)"), "je l’ai"], [m("jla(?=\\s+(?:r[ée]sili|annul|arr[êe]t|supprim|stopp|coup|rendu|ferm))"), "je l’ai"], [m("jveux"), "je veux"], [m("jvoudrai[st]?"), "je voudrais"], [/^\s*jpeux?(?=\s)/giu, "je peux"], [m("jme"), "je me"],
  [m("abb?onn?ements"), "abonnements"], [m("abb?onn?ement"), "abonnement"], [m("(?:c|ces?t?|c['’ ]es)\\s+possible"), "c’est possible"], [m("d(ajouter|enlever|effacer|avoir|enregistrer|inscrire)"), (x, a) => `d’${a}`],
  [m("su(?:pp?r+|r)im+(?:e[rsz]?|é[es]?)?"), (x, i, t) => (/^supprim[eé]/iu.test(x) ? x : /(?:ai|a|as|été|ete)\s+$/iu.test(t.slice(0, i)) ? "supprimé" : "supprime")], [/^(\s*)supprimé(?=\s)/iu, (x, a) => `${a}supprime`],
  [/(?<!\p{L})(m[èe]re|p[èe]re|maman|papa|s(?:œ|oe)ur|fr[èe]re|tante|oncle|fils|fille|parents?|copine?|copain|mari|femme|ami\p{L}*|mamie|papi|papy|cousine?|patron|banque|caf|on(?=.*\d))\s+m(?:a|as|à)\s+(?=(?:donn|offer|fil|envoy|vir|vers|gliss|pr[êe]t|rembours|pay)\p{L}*)/giu, (x, a) => `${a} m’a `],
];
// « je me suis acheté des baskets 89 euros » : une dépense faite, jamais la question « est-ce que je peux ? ».
const POUR_SOI = /^(\s*(?:(?:bon|alors|et|euh|hier|ce matin|aujourd['’]hui|ce soir|tiens)[\s,]+)*)(?:je\s+me\s+suis|je\s+m['’]\s*suis|on\s+s['’ ]?\s*est)\s+(achet|pris|prise|offert|offerte|pay|command|fait)(?:[ée]e?s?)?\s+(?=(?:une?|des|du|de\s+la|de\s+l['’]|le|la|les|mon|ma|mes|deux|trois|\d)\s*\p{L}*[^?]*\d[^?]*$)/iu;
const PLOMBE = /\b(?:plomb(?:e|ee|ait|ent)|fusill\w*|ruin(?:e|ee|ent)|coul(?:e|ee|ent)|creus(?:e|ee|ent)|flingu\w*|bouff(?:e|ent))\b.{0,12}\b(?:mon|ce|notre|le) (?:mois|budget)\b/;
export function redresser(phrase, E) {
  let p = abreger(mieux(phrase, E), E); for (const [re, par] of FAUTES) p = p.replace(re, (...x) => garde(x[0], typeof par === "string" ? par : par(...x)));
  // « Enlève Netflix 13 euros » : la ligne à enlever, dite avec son prix. Rien n'est ajouté.
  p = p.replace(OTER, (x, v, n) => { const r = reconnaitre(n, "charges"); return r?.exact || (E && trouverLignes(nu(n), E.mois[E.courant], ["charges"]).some((y) => y.sur)) ? `${v} ${n}` : x; });
  if (/^(?:mais |et |alors )*(?:combien (?:m|nous) (?:a|ont) (?:pris|preleve\w*|facture\w*|coute\w*) (?:la|ma|notre|les) banques?|(?:la|ma|notre) banque (?:m|nous) (?:a|prend) (?:pris |preleve |facture |coute )?combien)(?: (?:ce mois ci|cette annee|en frais|de frais|en tout|au total))*$/.test(nu(p))) p = "Combien de frais bancaires j’ai payé ?";
  if (PLOMBE.test(nu(p)) && !/\b(?:placements?|portefeuille|actions?|etfs?|cryptos?|patrimoine|lignes?|epargne)\b/.test(nu(p))) p = "Qu’est-ce qui me coûte le plus ce mois-ci ?";
  for (const [re, par] of RENTREES) p = p.replace(re, par); // de l'argent qui rentre, dit comme on le dit : la même phrase, avec « je touche »
  return p.replace(POUR_SOI, (x, a, v) => `${a}j’ai ${/^achet/i.test(v) ? "acheté" : "payé"} `);
}
const CHAINES = /^(?:mc ?do|mac ?do|mc ?donald s?|burger king|bk|kfc|quick|subway|starbucks|amazon|gifi|decathlon|ikea|kiabi|h ?m|zara|uber eats|deliveroo|picard|la poste|tabac|bureau de tabac|pharmacie|boulangerie)$/;
const PAS_UN_NOM = /^(?:corrig|rectif|modif|chang|remplac|re?met|ajout|rajout|note|enlev|suppr|retir|annul|pass|prevu|budget)|^(?:mets?|non|pas|en|fait|c|ca|etait|est|j|je|ai|on|a|il|elle|plutot|finalement|encore|plus|moins|si|que|qui|pour)$/;
/** « Courses 32, café 2 », « lidl 34,75 », « clopes 12€ » : une fois le mois lancé, une petite somme notée en deux mots est une dépense faite. Elle se note, et « Annuler » reste là.
    Un gros montant, celui du budget entier, une ligne qui n'est pas une dépense, un mot inconnu : la phrase reste telle quelle, et elle demande. */
export function noteSeche(phrase, E) {
  const m = E.mois[E.courant]; if (!m?.genere || E.courant !== moisReel() || /[?!]|\dh\d|(?<!\p{L})(?:budget|prévu|prevu|pr[ée]vois|par mois|chaque|tous|solde|compte|charges?|revenus?)(?!\p{L})/iu.test(phrase)) return null;
  const L = String(phrase).trim().replace(/(\d)\s*€\s*(\d{2})(?!\d)/g, "$1,$2 €").replace(/\s*\.\s*$/, "").split(/\s*(?:;|\n|\+|,(?!\d)|(?<!\p{L})et(?!\p{L}))\s*/u).filter(Boolean); if (!L.length || L.length > 6) return null; const R = [];
  for (const brut of L) {
    const x = brut.replace(/^(\d{1,3}[.,]\d{1,2}|\d{1,3}(?=\s*(?:€|euros?|balles)))\s*(?:€|euros?|balles)?\s+(?:(?:de|du|des|chez|au|en)\s+|d['’])?(\p{L}[^\d]*)$/iu, "$2 $1"); // « 9,50 kebab » se lit pareil ; « 2 cafés » compte des cafés
    const y = /^(?:(?:le|la|les|un|une|des|du)\s+)?(\p{L}[\p{L}'’ -]{1,24}?)\s*[:=]?\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|euros?|balles)?(?:\s+(hier|ce matin|ce midi|ce soir|aujourd['’]hui))?$/iu.exec(x); if (!y) return null; const [, n, s, q = ""] = y, v = Math.round(+s.replace(",", ".") * 100), k = nu(n).replace(/[^a-z0-9]+/g, " ").trim();
    const T = trouverLignes(n, m), lieu = MAGASINS.test(k) || CHAINES.test(k), r = reconnaitre(n), mots = k.split(" "), sien = T.some((z) => nu(z.x.nom) === k); if (!v || v > 10000 || mots.length > 3 || mots.some((w) => PAS_UN_NOM.test(w)) || (!lieu && !sien && !r?.exact) || T.some((z) => z.l !== "depenses") || (!T.length && !lieu && !(r?.exact && r.liste === "depenses")) || /^(?:fin|reste|total|matelas|salaire|paye|paie)$/.test(k)) return null;
    const d = T.length === 1 ? T[0].x : null, b = d?.budget || 0; if (d && b && (v * 2 > b || v > b - Budget.depense(d))) return null; if (!b && v > 5000 && !lieu) return null;
    R.push(`${s.replace(".", ",")} euros ${lieu ? "chez" : "de"} ${n.trim()}${q ? ` ${q}` : ""}`);
  }
  return `j’ai payé ${R.join(" et ")}`;
}
// « Je vais toucher 180 euros de ménage le 30 », « on me paie 180 euros le 30 pour du ménage », « ajoute un revenu ménage 180 euros », « j'ai fait des ménages, 60 euros ». Une somme, une source : sinon la phrase reste telle quelle.
const SOMME_E = "(\\d+(?:[.,]\\d{1,2})?)\\s*(?:€|euros?|balles)", QUAND_E = "((?:\\s+(?:le\\s+\\d{1,2}(?:er)?|demain|(?:la semaine|le mois) prochaine?))?)", SOURCE_E = "(?:de\\s+la\\s+|de\\s+l['’]|des\\s+|du\\s+|de\\s+|d['’])?(?!d[eu]\\s+\\d)(\\p{L}[\\p{L}'’ -]{1,28}?)", BOUT_E = "\\s*[.!]?\\s*$";
const RENTREES = [
  [/^(?:les|mes)\s+(?:petits|enfants|gosses|gamins|filles|fils|gar[çc]ons)\s+ont\s+(mang[ée]|d[ée]jeun[ée]|d[îi]n[ée]|go[ûu]t[ée])(?=\s[^?]*\d)/iu, "on a $1"],
  [new RegExp(`^(?:je\\s+vais|je\\s+dois|on\\s+va)\\s+(?:toucher|recevoir|gagner|percevoir)\\s+${SOMME_E}\\s+(?:pour\\s+|gr[âa]ce\\s+[àa]\\s+)?${SOURCE_E}${QUAND_E}${BOUT_E}`, "iu"), "je touche $1 euros de $2$3"],
  [new RegExp(`^(?:je\\s+vais|je\\s+dois|on\\s+va)\\s+(?:toucher|recevoir|gagner|percevoir)\\s+(\\d{2,5})\\s+de\\s+${SOURCE_E}${QUAND_E}${BOUT_E}`, "iu"), "je touche $1 euros de $2$3"],
  [new RegExp(`^(?:je\\s+vais|je\\s+dois|on\\s+va)\\s+(?:toucher|recevoir|gagner|percevoir)\\s+${SOMME_E}${QUAND_E}${BOUT_E}`, "iu"), (x, s, q) => `ajoute un revenu de ${s} euros${/\d/.test(q) ? q.replace(/er$/i, "") : ""}`],
  [new RegExp(`^(?:on|ils?|elles?)\\s+(?:va\\s+|vont\\s+)?(?:me|m['’])\\s*(?:pa[iy]e(?:nt|r)?|donne(?:nt|r)?|vers\\p{L}+)\\s+${SOMME_E}${QUAND_E}\\s+pour\\s+${SOURCE_E}${BOUT_E}`, "iu"), "je touche $1 euros de $3$2"],
  [new RegExp(`^(?:je\\s+gagne|je\\s+touche|je\\s+re[çc]ois)\\s+${SOMME_E}${QUAND_E}\\s+(?:pour|avec)\\s+${SOURCE_E}${BOUT_E}`, "iu"), "je touche $1 euros de $3$2"],
  [new RegExp(`^(?:(?:ajoute|rajoute|note|mets|cr[ée]e)(?:[- ]moi)?\\s+)?(?:un\\s+)?(?:nouveau\\s+)?revenu\\s+${SOURCE_E}\\s*[:,]?\\s+(?:de\\s+)?${SOMME_E}${QUAND_E}${BOUT_E}`, "iu"), "je touche $2 euros de $1$3"],
  [new RegExp(`^j['’]?\\s*ai\\s+fait\\s+(?:un\\s+peu\\s+de\\s+|quelques\\s+|des\\s+|du\\s+|un\\s+)?(m[ée]nages?|baby[- ]?sitting|extras?|livraisons?|jardinage|cours\\s+particuliers|petits\\s+boulots)\\s*[:,]?\\s+(?:pour\\s+|[àa]\\s+)?${SOMME_E}${BOUT_E}`, "iu"), "j’ai touché $2 euros de $1"],
];
const OTER = /(?<!\p{L})(supprim\p{L}*|enl[èe]v\p{L}*|retir\p{L}*|vire[rsz]?|r[ée]sili\p{L}*)\s+(?:(?:mon|ma|mes|le|la|les|l['’])\s*)?([\p{L}][\p{L}'’ +-]{1,28}?)\s+(?:[àa]\s+|de\s+)?\d+(?:[.,]\d{1,2})?\s*(?:€|euros?|balles)(?:\s*(?:par|\/)\s*mois)?(?=\s*(?:$|[,.;!]|(?:et|puis|mais)\s))/giu;
/** « Je pense arrêter internet » : un abonnement connu, une envie, et rien d'autre. Rien ne change tant que ce n'est pas fait. */
export function envieArret(phrase, E) {
  const x = ENVIE.exec(nu(phrase)), M = E?.mois?.[E.courant]; if (!x || !M) return null; const n = x[1], r = reconnaitre(n, "charges"), L = trouverLignes(n, M, ["charges"]).filter((y) => y.sur); if (!L.length && !r?.exact) return null; const y = L[0]?.x, nom = y?.nom || r.nom;
  return { texte: y ? `Je ne change rien pour l’instant. « ${y.nom} », c’est ${eur(y.montant || 0)} dans ton mois. Quand ce sera fait, dis-moi « supprime ${y.nom} ».` : `D’accord. « ${nom} » n’est pas dans tes charges, alors il n’y a rien à enlever.` };
}
const ENVIE = /^(?:(?:bon|alors|la|euh) )*(?:je|on) (?:pense|songe|reflechis|hesite|envisage|compte)(?: serieusement| bien| peut etre)? (?:a |d |de )?(?:arret|resili|coup|suspend|stopp|supprim)\w* (?:(?:le|la|les|l|mon|ma|mes|notre|d|de|avec|chez|abonnement|abo|forfait) )*([a-z0-9+ ]{2,28}?)(?: (?:le mois prochain|bientot|un jour|ce mois ci|cette annee))?$/;
// « Bonjour Pépite, je voudrais que vous notiez que j'ai payé… merci » : la politesse n'est pas un nom.
const POLIE = /^\s*(?:(?:bonjour|bonsoir|salut|coucou|hello|p[ée]pite|stp|svp|s['’ ]?il\s+(?:te|vous)\s+pla[iî]t|est[- ]ce\s+que)[\s,!.]*)*(?:(?:je\s+(?:voudrais?|veux|souhaite(?:rais)?)|j['’ ]?\s*aimerais?|il\s+faudrait|(?:il\s+)?faut)\s+que\s+(?:tu|vous)\s+(?:not\p{L}*|marqu\p{L}*|ajout\p{L}*|enregistr\p{L}*|retien\p{L}*|reten\p{L}*|inscri\p{L}*|mett\p{L}*)|(?:(?:tu|vous)\s+(?:peux|pouvez|pourrais|pourriez)|(?:peux|pourrais)[- ]tu|(?:pouvez|pourriez)[- ]vous)\s+(?:noter|marquer|enregistrer|retenir|inscrire)|(?:notez|marquez|enregistrez|retenez))\s+(?:bien\s+)?que\s+/iu, MERCI = /[\s,;.!]+(?:merci(?:\s+(?:beaucoup|bien|d['’ ]?avance|p[ée]pite))?|svp|stp|s['’ ]?il\s+(?:te|vous)\s+pla[iî]t)[\s.!]*$/iu;

/* ---- Tout est passé, sauf… ---- */
const PASSE = "(?:passee?s?|prelevee?s?|debitee?s?|payee?s?|reglee?s?|partie?s?|sortie?s?|arrivee?s?|tombee?s?|encaissee?s?|versee?s?)", RENTRE = /^(?:arriv|tomb|encaiss|vers)/;
const TOUT = "(?:(?:absolument )?tout|toutes? (?:les |mes |nos |ces )?(?:charges?|factures?|depenses? fixes)(?: fixes)?|(?:mes|les|nos) (?:charges?|factures?|prelevements?|revenus?)(?: fixes)?|tous (?:les |mes |nos )?(?:prelevements?|revenus?|paiements?)|rien)", SAUF = "(?:sauf(?: que)?|a part|a l exception d(?:e|u|es)?|excepte|hormis|hors|en dehors d(?:e|u|es)?|moins|mais pas(?: encore)?|et pas(?: encore)?|pas(?: encore)?|(?:mais |et )?il (?:ne |n y |y )?(?:reste|manque|a)(?: plus)?(?: que| juste)?)";
const SEUL = new RegExp(`^(?:(?:ca y est|bon|alors|ok|et|donc) )*(${TOUT}) (?:(?:est|sont|a ete|ont ete|c est|n est|ne sont|n a ete|a|n a) )?(?:(?:deja|bien|toutes?|tous|enfin) )*(${PASSE}) (?:ce mois(?: ci)? )?(?:bien )?${SAUF} (.+)$`), DEVANT = new RegExp(`^(?:sauf|a part|hormis|excepte) (.+?) (${TOUT}) (?:(?:est|sont|a ete|ont ete|c est) )?(?:deja |bien )*(${PASSE})$`);
const ET_AUSSI = new RegExp(`^(?:(?:ca y est|bon|alors|ok) )*(.+?) (?:est|sont|a ete|ont ete|c est) (?:(?:deja|bien|enfin) )*(${PASSE})(?: (?:hier|aujourd hui|ce matin))? (?:(?:et|mais) )*(.+?) (aussi|egalement|pareil|non plus|(?:(?:n )?est |c est )?(?:toujours |encore )?(?:pas|non)(?: encore)?(?: ${PASSE})?)$`), MAIS_PAS = new RegExp(`^(?:(?:ca y est|bon|alors|ok) )*(.+?) (?:est|sont|a ete|ont ete|c est) (?:(?:deja|bien|enfin) )*(${PASSE}) (?:(?:mais|et) )?(?:toujours )?pas(?: encore)? (.+)$`);
// « le loyer, internet et la CAF » : chaque nom doit être une seule ligne. Sinon { perdu }.
export function lignes(texte, E, listes) {
  const L = [], noms = texte.split(/ (?:et|puis|ni|ou|avec) (?:aussi )?/).map((x) => x.replace(new RegExp(`^(?:aussi )?(?:pour )?${LE}`), "").trim()).filter(Boolean);
  for (const n of noms) { const T = trouverLignes(n, E.mois[E.courant], listes), S = T.filter((x) => x.sur), y = S.length === 1 ? S[0] : !S.length && T.length === 1 ? T[0] : null; if (!y) return { perdu: n }; if (!L.some((z) => z.x === y.x)) L.push(y); } return { L };
}
function etats(V, E) { // V : [ligne, passée ?]. Ce qui est déjà noté ainsi ne se renote pas.
  const F = V.filter(([y, oui]) => y.x.montant !== null && Budget.estPassee(y.x) !== oui); if (!F.length) return dit("C’est déjà noté comme ça, je ne change rien.");
  return { sur: 0.6, actions: F.map(([{ l, x }, oui]) => A("ligne-passee", { liste: l, id: x.id, nom: x.nom, passee: oui })) };
}
function passees(s, phrase, E) {
  if (/\d/.test(s) || questionne(phrase, s)) return null; if (new RegExp(`^(?:(?:non|mais|bon) )*(?:tout|tous|toutes) (?:(?:mes |les )?(?:charges|factures|revenus) )?(?:n |ne )?(?:est|sont|a|ont) pas (?:encore |ete |tout a fait )*${PASSE}(?: encore)?$`).test(s)) return dit("D’accord, je n’ai rien changé. Dis-moi ce qui n’est pas encore passé, par exemple « le loyer n’est pas passé »."); const M = E.mois[E.courant]; let x = SEUL.exec(s), noms, tout, mot; if (x) [, tout, mot, noms] = x; else if ((x = DEVANT.exec(s))) [, noms, tout, mot] = x;
  if (x) {
    const F = ["charges", "revenus"], r = lignes(noms, E, /revenus/.test(tout) ? ["revenus"] : /charges|factures|prelev|depenses/.test(tout) ? ["charges"] : F); if (r.perdu) return dit(`Je ne trouve pas « ${cap(ecrit(r.perdu, phrase))} » dans tes lignes du mois. Je n’ai rien changé. Dis-moi laquelle n’est pas passée, avec son nom dans l’appli.`);
    const L = new Set(r.L.map((y) => y.l)), l = /revenus/.test(tout) ? "revenus" : /charges|factures|prelev|depenses/.test(tout) || !RENTRE.test(mot) ? "charges" : L.size === 1 ? [...L][0] : "charges", rien = tout === "rien", dedans = new Set(r.L.map((y) => y.x.id));
    return etats([...M[l].map((y) => [{ l, x: y }, dedans.has(y.id) === rien]), ...r.L.filter((y) => y.l !== l).map((y) => [y, rien])], E);
  }
  const net = (t) => t.replace(/ (?:et|mais)$/, ""); if ((x = ET_AUSSI.exec(s))) { const a = lignes(net(x[1]), E, ["charges", "revenus"]), b = lignes(net(x[3]), E, ["charges", "revenus"]), oui = /^(?:aussi|egalement|pareil)$/.test(x[4]); return a.L && b.L ? etats([...a.L.map((y) => [y, true]), ...b.L.map((y) => [y, oui])], E) : null; }
  if ((x = MAIS_PAS.exec(s))) { const a = lignes(net(x[1]), E, ["charges", "revenus"]), b = lignes(x[3], E, ["charges", "revenus"]); return a.L && b.L ? etats([...a.L.map((y) => [y, true]), ...b.L.map((y) => [y, false])], E) : null; } return null;
}

/* ---- Arrêter, supprimer ---- */
const FINI = "(?:resili\\w*|arret\\w*|stopp\\w*|coup\\w*|annul\\w*|suspend\\w*|cess\\w*|ferm\\w*|clotur\\w*|mis fin|mis un terme|desabonn\\w*|desinscri\\w*)", OTE = "(?:supprim\\w*|enlev\\w*|enleve|retir\\w*|effac\\w*|vir(?:e|er|es|ez)|degag\\w*|jarte\\w*)", CONTRAT = "(?:(?:abonnements?|abo|contrat|forfait|prelevement|facture) )?(?:(?:a|au|aux|de|d|du|des|chez|pour) )?";
const ARRETE = new RegExp(`^(?:(?:bon|alors|voila|ca y est|et|du coup|finalement|enfin|tiens) )*(?:(?:j ai|on a|je viens d(?:e|)|on vient d(?:e|)|je me suis|on s est|j avais) (?:(?:enfin|bien|finalement|deja|aussi|de|me|nous) )*)(${FINI}) (?:(?:avec|de payer|de prendre|de|d|a|au|du) )?${LE}${CONTRAT}${LE}(.+)$`);
const RAISON = new RegExp(`^(.+?)(?: (?:car|parce que|vu que|puisque|comme|c est bon))? (?:je|j|on)(?: (?:l|les|m en|n en|en|y|ne|n|me|suis|ai|a|viens de|vient de|la|le))* (?:${FINI}|(?:veux|veut|paie|paye|utilise|prends|suis)(?: pas| plus)(?: abonnee?)?|ai plus|a plus)(?: (?:hier|ce mois(?: ci)?|la semaine derniere))?$`);
const ORDRE = new RegExp(`^(?:(?:stp|pepite|tu peux|peux tu|il faut|faut|je veux|je voudrais|j aimerais|on peut|je peux|peut on|bon|alors|et|aussi|est ce que|c est|possible|de|d|me|moi) )*(${OTE}|resili(?:e|er|ez)|arret(?:e|er|ez)|stopp(?:e|er|ez)|coup(?:e|er|ez)) (?:moi )?(.+)$`), QUEUE = / (?:(?:(?:donc|du coup|alors|tu peux|et) )*(?:enlev|supprim|suprim|retir|vir|effac)(?:e|er|ez)(?: (?:le|la|les|l|ca|moi ca))?|a partir d.*|le mois prochain|ce mois(?: ci)?|depuis .*|hier|aujourd hui|la semaine derniere|enfin|du coup|merci|stp|svp|s il te plait|definitivement|de mes charges|dans mes charges|de la liste|de mon budget)$/;
function arreter(s, phrase, E) {
  // « supprime tout sauf le loyer » : le loyer est ce qu'on garde
  const g = new RegExp(`^(?:(?:je veux|tu peux|stp|bon|alors) )*${OTE} (?:tout|toutes|tous) (?:sauf|a part|excepte|hormis) (.+)$`).exec(s); if (g) return lignes(g[1], E, ["charges"]).perdu ? dit("Je ne suis pas sûre de ce que tu veux garder, alors je ne touche à rien. Donne-moi le nom des lignes à enlever, par exemple « loyer et internet ».") : { redit: `supprime toutes mes charges sauf ${g[1].replace(/^(?!le |la |les |l |mon |ma |mes )/, "")}` };
  if (montants(phrase).length || /\?/.test(phrase) && !/\b(?:tu peux|peux tu|on peut|je peux|peut on|possible)\b/.test(s)) return null; const M = E.mois[E.courant]; let x = ARRETE.exec(s), nom = x?.[2].replace(QUEUE, "").replace(QUEUE, "");
  const une = (L, n, plus) => (L.length === 1 ? { actions: [A("ligne-supprimer", { id: L[0].x.id, liste: L[0].l, nom: L[0].x.nom, ...plus })] } : question("Laquelle j’arrête ?", L.slice(0, 8).map(({ l, x: y }) => ({ texte: `${y.nom}, ${eur(vaut(l, y) || 0)}`, actions: [A("ligne-supprimer", { id: y.id, liste: l, nom: y.nom, ...plus })] }))));
  // « le compte vacances » : un compte à elle, jamais son compte dans l'appli
  const compte = (n) => {
    const c = /^(?:(?:mon|le|ma|notre|l) )?compte (?:(?:de|du|d|a|chez|nomme|appele|bancaire) )*(.+)$/.exec(n.replace(/(?<=compte .+) (?:que j|que je|qui|car|parce|vu que) .*$/, "")); if (!c) return undefined; if (/^(?:mon cap|appli\w*|pepite|google|premium|utilisateur|client)$|^(?:et|ou|avec|dans|sur|que|qui) |\b(?:tout|toutes|donnees|appli\w*)\b/.test(c[1])) return null; const K = trouverComptes(c[1], M, E); if (K.length === 1) return { actions: [A("compte-supprimer", { compte: K[0].id })] };
    return K.length ? question("Lequel je supprime ?", K.map((k) => ({ texte: compteNom(k.id, M, E), actions: [A("compte-supprimer", { compte: k.id })] }))) : dit(`Je ne trouve pas de compte « ${propre(ecrit(c[1], phrase))} ». Tu as : ${M.comptes.map((k) => compteNom(k.id, M, E)).join(", ")}.`);
  };
  if (x) {
    const k = compte(nom); if (k !== undefined) return k; const tous = / et /.test(nom) && lignes(nom, E, ["charges"]).L; if (tous?.length > 1) return { actions: tous.map((y) => A("ligne-supprimer", { id: y.x.id, liste: y.l, nom: y.x.nom, fin: true })) };
    if (/^(?:ca|tout|parler|mon cap|l appli\w*|appli\w*|abonnement|starflit)$/.test(nom)) return null; const T = trouverLignes(nom, M, ["charges"]), S = T.filter((y) => y.sur), L = S.length ? S : T; if (L.length) return une(L, nom, { fin: true });
    return (/^(?:resil|desab|desin|annul|stopp)/.test(x[1]) || /\babo(?:nnement)?\b/.test(s)) && nom.split(" ").length < 4 && !/\b(?:cap|appli\w*)\b/.test(nom) ? dit(`Je ne trouve pas « ${propre(ecrit(nom, phrase))} » dans tes charges, alors il n’y a rien à retirer. Si elle porte un autre nom, dis-le-moi.`) : null;
  }
  const y = RAISON.exec(s), z = ORDRE.exec(y ? y[1] : s); if (!z) return null; nom = z[2].replace(QUEUE, "").replace(QUEUE, "").replace(/^(?:stp|svp) /, "");
  const c = compte(nom); if (c !== undefined) return c;
  const n = nom.replace(new RegExp(`^${LE}${CONTRAT}${LE}`), ""), S = trouverLignes(n, M).filter((k) => k.sur); return S.length === 1 && !/\b(?:depenses?|achats?|operations?|tickets?|lignes?)\b/.test(nom) && (y || /^(?:resil|arret|stopp|coup)/.test(z[1]) && S[0].l === "charges" || /^(?:(?:mon|le|l|cet) )?(?:abonnement|abo|contrat|forfait)\b/.test(nom)) ? une(S, n, S[0].l === "charges" && (y || !new RegExp(`^${OTE}$`).test(z[1])) ? { fin: true } : {}) : null;
}

/* ---- L'argent qu'on lui a donné ---- */
const DATE = "(?: (?:hier|aujourd hui|ce matin|ce soir|cette semaine|ce mois(?: ci)?|en cadeau|en liquide|en especes|par virement|la semaine derniere|comme ca|gentiment))*$", DEBUT = "^(?:(?:et|alors|ah|super|bon|tiens|hier|aujourd hui|ce matin) )*";
const FETES = "noel|anniversaire|anniv|fete|bapteme|mariage|diplome|bac|nouvel an|paques|naissance", DONNE = new RegExp(`${DEBUT}((?:ma |mon |mes |un |une |des |la |le |les |deux )?${PROCHE}(?: et (?:ma |mon |mes )?${PROCHE})?|on|quelqu un) (?:m a|nous a|m ont|nous ont) (donne|offert|file|envoye|vire|verse|glisse|passe|fait (?:un )?(?:cadeau|don|virement))\\w*(?: de| d)?(?: un (?:cadeau|billet|cheque|virement) de)? xsx(?: pour (?:mon |ma |mes |le |la |l |les |mes )?(?:(${FETES})|(?!(?:que|rembourser|ma|mon|son|leur)\\b)[a-z ]{3,30}))?${DATE}`), RECU = new RegExp(`${DEBUT}(?:j ai|on a) (?:recu|eu|touche)\\w*(?: un| en)?( cadeau| don| virement| cheque| billet)?(?: d| de)? ?xsx (en cadeau )?(?:de|par|d|de la part de|venant de) ((?:ma |mon |mes |un |une |la )?${PROCHE})${DATE}`), FETE = new RegExp(`${DEBUT}(?:j ai|on a) (?:recu|eu|touche)\\w* xsx (?:pour|a) (?:mon |ma |mes |le |la |l |les )?(${FETES})${DATE}`);
const JUSTE = { mere: "mère", meres: "mères", pere: "père", frere: "frère", freres: "frères", soeur: "sœur", soeurs: "sœurs", memee: "mémé", meme: "mémé", pepe: "pépé", cherie: "chérie", cheri: "chéri", collegue: "collègue", collegues: "collègues" }, parent = (qui, phrase) => ecrit(qui, phrase).split(" ").map((w) => JUSTE[nu(w)] || w).join(" ").replace(/(?<!\p{L})(grande?|petite?|beau|belle)s? (?=(?:mère|père|frère|sœur|parents|fils|fille)s?(?!\p{L}))/giu, (x) => `${x.trim()}-`);
const DE_QUI = (qui, phrase) => { const x = /^(ma|mon|mes|un|une|des|la|le|les|deux) (.+)$/.exec(qui); return x ? `${/^(?:ma|mon|mes|un|une|des)$/.test(x[1]) ? `${/^des/.test(x[1]) ? "d’" : x[1] === "un" || x[1] === "une" ? `d’${x[1]} ` : `de ${x[1]} `}` : "de "}${parent(x[2], phrase)}` : `de ${parent(qui, phrase)}`; };
const FETEE = "Je le compte pour ce mois-ci seulement. Un cadeau de fête, dans des montants habituels pour ta famille, ne se déclare pas.", NOTE = "Je le compte pour ce mois-ci seulement. Si ça revient chaque mois, dis-le-moi.";
/** La phrase où la seule somme est remplacée par « xsx » : { s, v }, ou null. */
function uneSomme(phrase) { const M = montants(phrase); if (M.length !== 1 || !(M[0].centimes > 0)) return null; const i = phrase.indexOf(M[0].texte); return i < 0 ? null : { v: M[0].centimes, s: nu(`${phrase.slice(0, i)} xsx ${phrase.slice(i + M[0].texte.length).replace(/^\s*(?:€|euros?|balles|e(?!\p{L}))/iu, " ")}`) }; }
function argentRecu(phrase, E) {
  const u = uneSomme(phrase); if (!u || questionne(phrase, u.s) || /\b(?:par mois|chaque|tous les|toutes les|mensuel\w*|pension|prete\w*|avance\w*)\b/.test(u.s)) return null; const M = E.mois[E.courant], revenu = (nom, fete) => ({ sur: 0.6, actions: [A("ligne-mettre", { liste: "revenus", nom, montant: u.v, recu: true, unefois: true, nouveau: true, libre: true })], apres: fete ? FETEE : NOTE }); let x;
  // « On m'a remboursé 25 euros » : personne n'est nommé. Un remboursement déjà noté n'est jamais remplacé sans le demander.
  if (new RegExp(`${DEBUT}(?:on (?:m|nous) a (?:enfin |bien )?rembourse\\w*|j ai (?:ete rembourse\\w*|recu un remboursement)|je me suis fait rembourser)(?: de| d)? xsx${DATE}`).test(u.s)) {
    const deja = trouverLignes("Remboursement", M, ["revenus"]).filter((y) => /^remboursement/.test(nu(y.x.nom))); if (!deja.length) return { ...revenu("Remboursement"), apres: "Je le compte comme de l’argent qui rentre, ce mois-ci seulement." }; const y = deja.at(-1).x;
    return question(`Tu as déjà « ${y.nom} », ${eur(y.montant || 0)}. Ces ${eur(u.v)}, c’est un autre remboursement ?`, [{ texte: "Ajouter un autre remboursement", actions: revenu("Remboursement").actions }, { texte: `Changer « ${y.nom} »`, actions: [A("ligne-mettre", { liste: "revenus", id: y.id, nom: y.nom, montant: u.v })] }]);
  }
  // « Le Crédit Agricole m'a pris 1 200 euros » : une banque prend un crédit, des frais, un virement. On demande.
  if ((x = /^(?:(?:et|bon|alors|hier|ce matin|aujourd hui) )*(.+?) (?:m|nous) (?:a|ont) (?:encore |deja )?(?:pris|preleve\w*|debite\w*|retire\w*|ponctionne\w*|facture\w*) xsx(?: (?:hier|aujourd hui|ce matin|ce mois(?: ci)?))*$/.exec(u.s)) && banque(x[1])) { const b = banque(x[1]); return question(`${eur(u.v)} pris par ${b}, c’est quoi ?`, [{ texte: "Une charge, chaque mois", actions: [A("ligne-mettre", { liste: "charges", nom: b, montant: u.v })] }, { texte: "Une dépense, juste cette fois", actions: [A("depense-noter", { montant: u.v, note: b })] }]); }
  const cadeau = (oui, qui) => (oui ? `Cadeau ${DE_QUI(qui, phrase)}` : / et /.test(qui) ? `Argent ${DE_QUI(qui, phrase)}` : cap(parent(qui.replace(/^(?:ma|mon|mes|un|une|des|la|le|les|deux) /, ""), phrase)));
  const fete = (f) => `Cadeau ${{ noel: "de Noël", anniversaire: "d’anniversaire", anniv: "d’anniversaire", paques: "de Pâques", naissance: "de naissance", "nouvel an": "du nouvel an", bapteme: "de baptême", diplome: "de diplôme", mariage: "de mariage", fete: "de fête" }[f] || `de ${f}`}`;
  // « On m'a versé 120 euros » : peut-être la paye. Elle le demande plus loin (precautions.js) quand la somme n'y ressemble pas.
  if ((x = DONNE.exec(u.s)) && /^(?:on|quelqu un)$/.test(x[1]) && !x[3] && /^(?:vers|vir|envoy)/.test(x[2])) return null;
  if (x) return revenu(/^(?:on|quelqu un)$/.test(x[1]) ? (x[3] ? fete(x[3]) : "Argent reçu") : cadeau(/^(?:donne|offert|glisse|fait (?:un )?(?:cadeau|don))/.test(x[2]) || /\bcadeau\b/.test(u.s), x[1]), !!x[3]);
  if ((x = RECU.exec(u.s))) return revenu(cadeau(/\bcadeau\b/.test(u.s), x[3]));
  if ((x = FETE.exec(u.s))) return revenu(fete(x[1]), true);
  return null;
}

/* ---- Le solde, dit autrement ---- */
function solde(phrase, s, E) {
  if (questionne(phrase, s)) return null; const M = montants(phrase), C = E.mois[E.courant].comptes; const compte = (t) => { const n = (t || "").trim(); if (!n) return {}; const L = trouverComptes(n, E.mois[E.courant], E); return L.length === 1 ? { compte: L[0].id } : null; }; let x;
  if (M.length === 1 && C.length === 1 && C[0].solde === null && /^(?:(?:alors|bon) )*(?:j ai|on a) (?:juste |seulement )?(?:un|1|qu un)(?: seul)? compte(?: (?:courant|bancaire|en banque))?(?: (?:avec|de|a|il y a|y a|dessus|et))* xsx(?: dessus)?$/.test(uneSomme(phrase)?.s || "")) return { sur: 0.6, actions: [A("solde", { montant: M[0].centimes })] };
  if (M.length === 1) {
    const u = uneSomme(phrase); if (!u) return null; x = /^(?:(?:bon|alors|la|en fait|du coup|aujourd hui) )*(?:(?:il )?(?:me |m |nous )?reste(?:nt)?|(?:j ai|on a|j en ai|y a|il y a)(?: encore| actuellement| en ce moment)?) (?:plus que |que |encore |environ )?xsx (?:a|sur|en|dans) (?:la |ma |mon |le |notre )?(?:banque|compte(?: en banque| bancaire)?)(?: (.+))?$/.exec(u.s); if (!x || !C.length) return null; const c = compte(x[1]); return c && { sur: 0.6, actions: [A("solde", { ...c, montant: u.v })] };
  }
  if (M.length !== 2) return null; let t = phrase; for (const y of [...M].reverse()) t = `${t.slice(0, t.lastIndexOf(y.texte))} xsx ${t.slice(t.lastIndexOf(y.texte) + y.texte.length).replace(/^\s*(?:€|euros?|balles|e(?!\p{L}))/iu, " ")}`; t = nu(t);
  const NOMME = "(?:(?:non|en fait|oups|pardon|et|sur|pour) )*(?:le |mon |ma |au |du )?(?:(?:solde|montant) (?:de |du |d )?(?:mon |le )?)?(?:compte|solde|banque)(?: (?!c\\b|est\\b|n\\b|ce\\b|il\\b|a\\b)([a-z]+(?: (?!c\\b|est\\b|n\\b|ce\\b|il\\b|a\\b)[a-z]+)?))?", LIE = "(?: (?:c|est|etait|n|ce|il|y|a|de|pas a|en fait|plutot|mais|juste))*";
  if ((x = new RegExp(`^${NOMME}${LIE} pas(?: a| de)? xsx${LIE} xsx$`).exec(t))) { const c = compte(x[1]); return c && { sur: 0.6, actions: [A("solde", { ...c, montant: M[1].centimes })] }; }
  if ((x = new RegExp(`^${NOMME}${LIE} xsx (?:et )?(?:pas|non|au lieu de|et non(?: pas)?)(?: a| de)? xsx$`).exec(t))) { const c = compte(x[1]); return c && { sur: 0.6, actions: [A("solde", { ...c, montant: M[0].centimes })] }; } return null;
}

/* ---- Plus tard : « le mois prochain… », « à partir de janvier… » ---- */
const M_ = MOIS.join("|"), QUAND = new RegExp(`(?<!\\p{L})(?:(?:(?:à|a)\\s+(?:partir|compter)\\s+(?:de|du|d['’])\\s*|d[èe]s\\s+|en\\s+|pour\\s+|(?:au|le)\\s+)?(?:(?:le\\s+|du\\s+)?(?:1\\s?er|premier|d[ée]but|mois\\s+de|mois\\s+d['’])\\s*)*(?:de\\s+)?(${M_}|fevrier|aout|decembre)(?!\\p{L})(?:\\s+(20\\d\\d))?(?!\\s+(?:dernier|pass[ée]))|(?:(?:à|a)\\s+partir\\s+(?:de|du)\\s+|d[èe]s\\s+|pour\\s+|au\\s+|du\\s+|d[ée]but\\s+(?:du\\s+)?)?(?:le\\s+)?mois\\s+(?:prochain|suivant|d['’ ]?\\s*apr[èe]s|qui\\s+vient)(?!\\p{L}))`, "iu");
/** Le premier mois visé : { cle, reste }, ou null si la phrase ne parle pas d'un mois à venir. */
function plusTard(phrase) {
  const x = QUAND.exec(phrase); if (!x) return null; const reel = moisReel(), [a, b] = reel.split("-").map(Number), n = x[1] ? MOIS.findIndex((y) => nu(y) === nu(x[1])) + 1 : 0, cle = n ? `${x[2] || (n < b ? a + 1 : a)}-${String(n).padStart(2, "0")}` : Budget.decaler(reel, 1);
  return cle > reel && cle <= Budget.decaler(reel, 24) ? { cle, reste: `${phrase.slice(0, x.index)} ${phrase.slice(x.index + x[0].length)}`.replace(/\s+/g, " ").replace(/^[\s,;:]+|[\s,;:]+$/g, "").replace(/^(?:et|que|bon|alors|donc)\s+/iu, "") } : null;
}
const VA = "(?:(?:va|vont|devrait|devraient|me|m|nous|il|elle|ils|elles|ca|bien|encore|doit|doivent) )*", HAUSSE = "(?:augment\\w*|mont\\w*|grimp\\w*|pren\\w*|prend|cout\\w*|gagn\\w*|passe\\w* de|est\\w*|sera\\w*|aura\\w*|fera\\w*)", BAISSE = "(?:baiss\\w*|diminu\\w*|descend\\w*|perd\\w*|recul\\w*)", LIEN = "(?:de |d |d environ |de l ordre de )?";
// { nom, plus | pour100 | montant } lu sur la phrase sans sa date, où la somme est « xsx » et le pourcentage « xpx ».
function changement(s, v, p) {
  let x; const val = (sens) => (p === null ? { plus: sens * v } : { pour100: sens * p }), X = "(?:xsx|xpx)";
  if ((x = new RegExp(`^${LE}(.+?) ${VA}(?:augment\\w*|mont\\w*|grimp\\w*) ${LIEN}${X}(?: (?:de plus|en plus|par mois|chaque mois))*$`).exec(s))) return { nom: x[1], ...val(1) };
  if ((x = new RegExp(`^${LE}(.+?) ${VA}${BAISSE} ${LIEN}${X}(?: (?:de moins|en moins|par mois|chaque mois))*$`).exec(s))) return { nom: x[1], ...val(-1) };
  if ((x = new RegExp(`^${LE}(.+?) ${VA}${HAUSSE} ${LIEN}${X} (?:de |en )?(plus|moins)(?: cher)?(?: par mois| chaque mois)?$`).exec(s)) && !/^(?:j|je|on)\b/.test(x[1])) return { nom: x[1], ...val(x[2] === "moins" ? -1 : 1) };
  if ((x = new RegExp(`^(?:je|j|on|il y|ce sera|ca fera) ?(?:(?:vais|va|aurai|aura|paierai|payerai|paye|paie|payer|avoir|toucherai|toucher|gagnerai|gagner|devrai|dois|recevrai|recevoir|ai|a) )*${X} (?:de |en )?(plus|moins) (?:(?:par|chaque) mois )?(?:sur|de|d|pour|en) ${LE}(.+?)(?: par mois| chaque mois)?$`).exec(s))) return { nom: x[2], ...val(x[1] === "moins" ? -1 : 1) };
  if ((x = new RegExp(`^(?:une )?(?:augmentation|hausse) (?:de |d )?${X} (?:sur|de|d|pour) ${LE}(.+)$`).exec(s))) return { nom: x[1], ...val(1) };
  if ((x = new RegExp(`^(?:on|j|je|ils?|elles?|(?:le|la|l|mon|ma|mes|les) [a-z]{3,14}) (?:(?:vais|va|vont|veut|veulent|doit|dois) )?(?:(?:me|m|nous) )?(?:va |vont )?(augment\\w*|mont\\w*|baiss\\w*|diminu\\w*|rajout\\w*|enlev\\w*|retir\\w*) ${LE}(.+?) de ${X}(?: par mois| chaque mois)?$`).exec(s))) return { nom: x[2], ...val(/^(?:aug|mon|raj)/.test(x[1]) ? 1 : -1) };
  if (p !== null) return null;
  if ((x = new RegExp(`^${LE}(.+?) ${VA}(?:pass\\w*|sera|seront|cout\\w*|fera|feront|est|sont|mont\\w*|descend\\w*|augment\\w*|baiss\\w*|diminu\\w*|devien\\w*|tomb\\w*) (?:a|de|d)? ?xsx(?: (?:par mois|chaque mois|au lieu de .*))?$`).exec(s)) && !/^(?:j|je|on|c|ce|ca)$|^(?:j|je|on) /.test(x[1])) return { nom: x[1], montant: v };
  if ((x = new RegExp(`^(?:mets?|met|passe|change|monte|baisse|mettre|passer) ${LE}(.+?) (?:a|de) xsx$`).exec(s))) return { nom: x[1], montant: v };
  if ((x = new RegExp(`^(?:je|j|on) (?:(?:vais|va|paierai|payerai|paiera|payer|payera|paye|paie|toucherai|toucher|gagnerai|gagner|aurai|aura|avoir|recevrai|recevoir) )+xsx (?:de|d|pour|en) ${LE}(.+?)(?: par mois| chaque mois)?$`).exec(s))) return { nom: x[1], montant: v, doux: true }; return null;
}
const AURAI = "(?:(?:(?:je|j|on|il|il y) (?:(?:vais|va|devrais|devrait|dois|doit|aurai|aura|toucherai|touchera|recevrai|recevra|avoir|toucher|recevoir|attends|attend|rentrer|gagner|gagnerai) )+)|(?:on (?:me|nous) (?:verse|versera|donne|donnera|doit|paye|paie|paiera|vire|virera) ))", DEVRAI = "(?:(?:je|j|on|il) (?:(?:vais|va|dois|doit|devrai|devra|devoir|faudra|faut|me faudra|me faut|que je|paierai|payerai|paiera|aurai|aura|a) ?)*(?:payer|paie|paye|regler|sortir|debourser)?)";
function aVenir(phrase, E) {
  const flou = !/\?/.test(phrase) && /\b(?:l[’'\s]?an(?:n[ée]e)?\s+prochaine?|d[’'\s]?ici\s+(?:quelques|un|deux|trois|six)\s+(?:mois|semaines)|dans\s+(?:quelques|deux|trois|six|\d)\s+mois)\b/iu.exec(phrase), t = plusTard(phrase) || (flou && { reste: phrase.replace(flou[0], " ").replace(/\s+/g, " ").replace(/^[\s,;:]+|[\s,;:]+$/g, "") }); if (!t || /\?/.test(phrase)) return null; const brut = t.reste, part = /(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:%|pour\s*cents?)/i.exec(brut), p = part ? parseFloat(part[1].replace(",", ".")) : null, u = part ? { s: nu(brut.replace(part[0], " xpx ")), v: 0 } : uneSomme(brut); if (!u) return null; const s = u.s.replace(/^(?:(?:et|bon|alors|donc|au fait|du coup|normalement|a priori|je crois que|je sais que|note que|on m a dit que) )+/, "");
  if (t.cle && /\b(?:peut etre|sans doute|si tout va bien)\b/.test(s) && /\b(?:aurai|aura|toucherai|recevrai|avoir|toucher|recevoir)\b/.test(s) && !/\?/.test(phrase)) return dit(`Ce n’est pas encore sûr, alors je ne note rien. Quand tu en es sûr, redis-le-moi avec la somme : ${eur(u.v)}, en ${moisNom(t.cle)}.`);
  if (questionne(brut, s) || /\b(?:j ai|on a|a augmente|avait|etait|si|epargn\w*|de cote|livret|placer|investir|pea|objectif|vacances? de|hesite|peut etre|voudrais|aimerais|envie)\b/.test(s)) return null;
  if (!t.cle) { const c = changement(s, u.v, p), L = c ? trouverLignes(c.nom, E.mois[E.courant]) : []; return L.length ? dit(`Ça change à partir de quel mois ? Redis-le-moi avec le mois, par exemple « à partir de mars, ${brut} ». Pour l’instant, je n’ai rien changé.`) : null; } // « l'année prochaine » : quel mois ?
  const M = E.mois[Object.keys(E.mois).filter((k) => k < t.cle).sort().pop()] || E.mois[E.courant], nom = moisNom(t.cle), c = changement(s, u.v, p);
  if (c) {
    const T = trouverLignes(c.nom.replace(/ (?:il|elle|ca|ils|elles|me|m)$/, ""), M), S = T.filter((y) => y.sur), L = S.length ? S : T, fin = ({ nom: _, doux, ...x }) => x, faire = ({ l, x }, c2 = c) => [A("ligne-mettre", { id: x.id, liste: l, nom: x.nom, des: t.cle, ...fin(c2) })], h = L.length === 1 && hausseAVenir(s, c, L[0], faire); if (h) return h;
    if (L.length === 1 && !S.length) return question(`Tu parles de « ${L[0].x.nom} » ?`, [{ texte: `Oui, ${L[0].x.nom}`, actions: faire(L[0]) }]); // « mon loyer d'atelier » : peut-être une autre ligne
    if (L.length === 1 && !(L[0].x.unefois && c.doux)) return { actions: faire(L[0]) }; if (L.length > 1) return question("Laquelle change ?", L.slice(0, 8).map((y) => ({ texte: y.x.nom, actions: faire(y) })));
    if (!c.doux) return dit(`Je ne trouve pas « ${propre(ecrit(c.nom, brut))} » dans ton mois. Je n’ai rien changé. Dis-moi le nom que porte la ligne dans l’appli.`);
  }
  if (/\b(?:augment|baiss|diminu)\w*\b.* (?:de|d) (?:xsx|xpx)/.test(s)) return dit(`Je n’ai pas bien compris ce qui change en ${nom}, alors je n’ai rien changé. Dis-moi par exemple « en ${nom}, le loyer augmente de 15 euros ».`);
  // Une somme qui n'arrive qu'une fois : « en janvier j'aurai 150 euros de prime », « en janvier je dois payer 300 euros de taxe ».
  const sort = new RegExp(`^${DEVRAI} xsx (?:de|d|pour) ${LE}(.+?)(?: a (?:payer|regler|sortir))?$`).exec(s), rentre = new RegExp(`^${AURAI}xsx (?:de|d|pour) ${LE}(.+)$`).exec(s) || new RegExp(`^${AURAI}${LE}(.+?) (?:de|d) xsx$`).exec(s), paye = sort && (/\b(?:payer|paie|paye|paierai|payerai|paiera|regler|sortir|debourser)\b/.test(s)), x = paye ? sort : rentre; if (!x) return null;
  const quoi = propre(ecrit(x[1], brut)), liste = paye ? "charges" : "revenus"; if (!quoi || quoi.split(" ").length > 5) return null;
  if (!E.mois[t.cle]) return dit(`${cap(nom)} n’est pas encore préparé, alors je ne note rien pour l’instant : ${eur(u.v)} ${/^[aeiouyhéèêâîô]/i.test(quoi) ? "d’" : "de "}${quoi.toLowerCase()}, ça ne doit pas compter ce mois-ci.\n\nDis-moi « prépare ${nom} », puis redis-moi la même phrase : je mettrai la somme au bon endroit.`, { essais: [`Prépare ${nom}`] });
  return { sur: 0.6, actions: [A("ligne-mettre", { liste, nom: reconnaitre(quoi, liste)?.exact ? reconnaitre(quoi, liste).nom : quoi, montant: u.v, mois: t.cle, unefois: true, nouveau: true, sur: true, ...(paye ? {} : { passee: false }) })] };
}
// « J'aurai 150 euros de prime » : de l'argent attendu ce mois-ci, pas encore arrivé.
function attendu(phrase, E) {
  if (plusTard(phrase)) return null; const u = uneSomme(phrase); if (!u || questionne(phrase, u.s)) return null; const x = /^(?:(?:et|bon|normalement|ce mois ci) )*(?:j aurai|on aura|je (?:vais|devrais|dois) (?:avoir|toucher|recevoir)|je (?:toucherai|recevrai)) xsx (?:de |d )(?:ma |mon |la |une )?(prime\w*|bonus|treizieme mois|13e mois|remboursement\w*|interessement|participation)(?: .{3,20})?$/.exec(u.s); if (!x) return null;
  const r = reconnaitre(x[1], "revenus"); return { sur: 0.6, actions: [A("ligne-mettre", { liste: "revenus", nom: r?.nom || cap(ecrit(x[1], phrase)), montant: u.v, unefois: true, passee: false, sur: true })] };
}

/* ---- Plusieurs comptes d'un coup ---- */
const DEUX = "D’accord. Dis-moi le nom de chacun et ce qu’il y a dessus, par exemple « La Poste 450, Crédit Agricole 1 200 ». Je les ajoute ensemble.", CITES = new RegExp(`^(?:(?:a|au|chez|sur|j ai|on a) )*(?:${CITE.source})$`);
function comptes(phrase, s, E) {
  if (questionne(phrase, s) || /\b(?:loyers?|frais|agios|paye\w*|rembours\w*|mensualites?|par mois|doit|dois|dette|credit (?:auto|conso\w*|immo\w*|voiture))\b/.test(s)) return null; const M = montants(phrase).filter((x) => x.centimes >= 0), n = (s.match(CITE) || []).length, m0 = E.mois[E.courant];
  // « Crédit agricole 1200 », tout court : une banque, et une somme qui peut être ce qu'il y a dessus.
  const u = M.length === 1 && uneSomme(phrase), seule = u && banque(u.s.replace(/ ?xsx ?/, " ")), dit0 = u && nu(phrase.replace(M[0].texte, " ").replace(/€|(?<!\p{L})euros?(?!\p{L})/giu, " "));
  if (seule && CITES.test(dit0) && !trouverLignes(seule, m0).some((y) => y.sur) && !trouverComptes(seule, m0, E).length) { const vide = m0.comptes.length === 1 && m0.comptes[0].solde === null ? m0.comptes[0] : null, somme = { montant: u.v }; return question(`${seule}, ${eur(u.v)} : c’est ce qu’il y a sur ce compte ?`, [{ texte: "Oui, sur ce compte", actions: vide ? [A("compte-renommer", { compte: vide.id, nouveau: seule }), A("solde", { compte: vide.id, ...somme })] : [A("compte-ajouter", { nom: seule, ...somme })] }, { texte: "Une dépense déjà faite", actions: [A("depense-noter", { note: seule, ...somme })] }, { texte: "Une charge du mois", actions: [A("ligne-mettre", { liste: "charges", nom: seule, ...somme })] }]); }
  const annonce = /\b(?:j ai|on a|nous avons|je possede|voici|voila) (?:\d|deux|trois|quatre|cinq|plusieurs|mes|nos) (?:autres )?comptes?\b|^(?:mes|nos) (?:\w+ )?comptes?\b/.test(s), unParUn = /\bun (?:compte )?(?:a|au|chez|sur) .+\b(?:un|l autre|et) (?:autre |compte )*(?:a|au|chez|sur)\b/.test(s);
  if (!M.length) return /\b(?:j ai|on a) (?:\d|deux|trois|quatre|plusieurs) comptes?(?: (?:bancaires?|en banque|differents?|courants?))?$/.test(s) && m0.comptes.length < 2 ? dit(DEUX) : null;
  if (!annonce && !(n >= 1 && /\bcomptes?\b/.test(s) && /\b(?:j ai|on a|avec|un autre)\b/.test(s)) && !(n >= 2 && (unParUn || m0.comptes.every((c) => c.solde === null)))) return null; if (M.length < 2 && !annonce && m0.comptes.some((c) => c.solde !== null)) return null;
  let p = phrase.replace(/(?<!\p{L})(?:comptes?\s+(?:bancaires?|en\s+banque)|bancaires?)(?!\p{L})/giu, (x) => (/^compte/i.test(x) ? x.split(/\s/)[0] : "")).replace(/(?<!\p{L})bourso(?!\p{L})/giu, "boursorama").replace(/(?<!\p{L})ing(?!\p{L})/giu, "ing");
  const r = comprendre(p, { E, dialogue: "comptes" }); if (!r.actions.length || r.question || r.reste || !r.actions.every((a) => /^(?:solde|compte-ajouter|compte-renommer)$/.test(a.nom)) || r.actions.filter((a) => a.nom !== "compte-renommer").length !== M.length) return annonce && !r.question ? dit(DEUX) : null;
  if (r.actions.length === 1 && r.actions[0].nom === "solde" && m0.comptes.length === 1 && m0.comptes[0].solde === null && (s.match(CITE) || []).length === 1) r.actions.unshift(A("compte-renommer", { compte: m0.comptes[0].id, nouveau: s.match(CITE)[0].replace(/^a la /, "la ") }));
  const net = (t) => banque(t) || t; return { sur: 0.6, actions: r.actions.map((a) => A(a.nom, { ...a.args, ...(a.args.nouveau ? { nouveau: net(a.args.nouveau) } : {}), ...(a.nom === "compte-ajouter" && a.args.nom ? { nom: net(a.args.nom) } : {}) })) };
}

/* ---- Rendre de l'argent à la Caf, à France Travail… ---- */
// « Je rembourse la CAF 50 € par mois » : une charge à part. Le revenu CAF ne change jamais sans l'avoir demandé.
const ORGANISME = "(caf|msa|cpam|secu\\w*|securite sociale|assurance maladie|urssaf|france travail|pole emploi|assedic|crous|cnav|mdph|tresor public|impots?)", SIGLE = { caf: "CAF", msa: "MSA", cpam: "CPAM", urssaf: "Urssaf", "france travail": "France Travail", "pole emploi": "France Travail", crous: "Crous", cnav: "Cnav", mdph: "MDPH", impot: "impôts", impots: "impôts", secu: "Sécu", "securite sociale": "Sécu", "assurance maladie": "Assurance maladie", "tresor public": "Trésor public" };
const RENDS = new RegExp(`\\b(?:je|j|on|nous) (?:(?:dois|doit|devons|vais|va|ai a|a|suis en train de) )?(?:rembours\\w*|rends?|rendre|rendons)\\b(?=.*\\b${ORGANISME}\\b)`), RETENUE = new RegExp(`\\b${ORGANISME} (?:me |m |nous )(?:prelev\\w*|retient|retire|reprend|enleve|ponctionne|deduit|prend)\\b`), MENSUEL = /\b(?:par|chaque|tous les|ts les|tout les|du) mois\b|\bmensuel\w*\b/;
function rendre(phrase, E) {
  const u = uneSomme(phrase); if (!u || questionne(phrase, u.s)) return null; const r = RENDS.exec(u.s), x = r || RETENUE.exec(u.s); if (!x) return null;
  const qui = SIGLE[x[1]] || cap(x[1]), nom = `Remboursement ${qui}`, M = E.mois[E.courant], charge = [A("ligne-mettre", { liste: "charges", nom, montant: u.v })], y = r ? null : trouverLignes(x[1], M, ["revenus"]).find((z) => z.sur && z.x.montant > u.v);
  if (y) return question(`${eur(u.v)} repris (${qui}) : ils sont enlevés de ce que tu reçois, ou tu les paies à part ?`, [{ texte: `Enlevés : je reçois ${eur(y.x.montant - u.v)}`, actions: [A("ligne-mettre", { liste: "revenus", id: y.x.id, nom: y.x.nom, montant: y.x.montant - u.v })] }, { texte: "Je les paie à part", actions: charge }]);
  return MENSUEL.test(u.s) ? { sur: 1, actions: charge } : question(`${eur(u.v)} à rendre (${qui}) : c’est chaque mois, ou juste cette fois ?`, [{ texte: "Chaque mois", actions: charge }, { texte: "Juste cette fois", actions: [A("depense-noter", { note: nom, montant: u.v })] }]);
}

/* ---- « Peut-on… ? », ce que puisje.js ne connaît pas ---- */
const NOTER = "(?:r?ajout\\w*|mettre|mets|note\\w*|inscri\\w*|rentr\\w*|entr\\w*|enregistr\\w*|creer|cree|marqu\\w*|saisir)", CORRIGER = "(?:corrig\\w*|modifi\\w*|chang\\w*|rectifi\\w*|mettre a jour|mets a jour|actualis\\w*|editer)", RENOMMER = "(?:renomm\\w*|changer (?:le )?nom d(?:e|u|))", UNE = "(?:(?:une?|des|d|l|le|la|les|mon|ma|mes|autre|autres|nouvelle|nouveau|derniere|dernier|petite|ancienne) )*";
const LIENS = "(?:fille|fils|femme|mari|conjointe?|compagne|compagnon|copine|copain|enfants?|bebe|coloc\\w*|mere|pere|maman|papa|soeur|frere|epoux|epouse|cherie?|personne|quelqu une?|membre)", FOYER = "(?: (?:au|dans (?:le|mon|notre)) (?:foyer|budget)| a (?:la|ma) famille| dans (?:la|ma) famille| (?:dans|sur) l appli\\w*)?";
const OPS = { vente: "vente", ventes: "vente", retrait: "vente", versement: "achat", versements: "achat", achat: "achat", achats: "achat", dividende: "revenu", dividendes: "revenu" };
const suppr = (l, x) => [A("ligne-supprimer", { id: x.id, liste: l, nom: x.nom })];
function demander(s, phrase, E) {
  if (montants(phrase).length) return null; const direct = !DEMANDE.exec(s)?.[0] && new RegExp(`^(?:r?ajoute[rz]?|inscris) (?:${UNE})(${LIENS})(?: ([a-z]{2,16}))??${FOYER}${FIN}`).exec(s); // « ajoute ma fille au foyer »
  if (direct && (direct[2] || /foyer|famille|budget|appli/.test(s) || /^(?:personne|quelqu|membre|femme|mari|conjoint|compagn|copain|copine|coloc|fils|fille|enfant)/.test(direct[1])) && !/^(?:enfants|colocs|personnes)$/.test(direct[1])) return { sur: 0.6, actions: [A("personne-ajouter", { prenom: direct[2] && !/^(?:au|dans|a|sur|en|aussi|ici|merci|stp|svp)$/.test(direct[2]) ? cap(ecrit(direct[2], phrase)) : "" })] };
  const d = DEMANDE.exec(s)?.[0] || "", r = s.slice(d.length), veut = !!d || /\?/.test(phrase); if (!veut || /^(?:comment|ou|pourquoi|quand)\b/.test(r)) return null; if (/\bderni\w*\b/.test(r)) return null; const oui = /\?/.test(phrase) || /\b(?:je|on|peut|puis|possible|moyen)\b/.test(d) ? "Oui. " : "", M = E.mois[E.courant], toutes = () => ["charges", "depenses", "revenus"].flatMap((l) => M[l].map((x) => ({ l, x }))); let x;
  // Quelqu'un du foyer
  if ((x = new RegExp(`^${NOTER} (?:${UNE})(${LIENS})(?: ([a-z]{2,16}))??${FOYER}${FIN}`).exec(r)) && (x[2] || /foyer|famille|budget|appli/.test(r) || /^(?:personne|quelqu|membre|femme|mari|conjoint|compagn|copain|copine|coloc|fils|fille|enfant)/.test(x[1]))) { const prenom = x[2] && !/^(?:au|dans|a|sur|en|aussi|ici|merci|stp|svp)$/.test(x[2]) ? cap(ecrit(x[2], phrase)) : ""; return { oui, actions: [A("personne-ajouter", { prenom })] }; }
  // Le matelas
  if (new RegExp(`^(?:${CORRIGER}|${NOTER}|regl\\w*|augment\\w*|baiss\\w*|choisir|definir|avoir) (?:le montant (?:de |du )?)?${UNE}matelas${FIN}`).test(r)) return parcours() === "budget" ? null : { oui, actions: [A("matelas")] };
  // Une dépense déjà faite
  const FAITE = "(?: (?:que )?(?:j ai|on a|je viens d) ?(?:e )?(?:deja |bien )?(?:faite?s?|faire|payee?s?|effectuee?s?|oubliee?s?(?: de noter)?|notee?s?)| (?:deja )?(?:faites?|payees?|passees?)| (?:d |de )?(?:hier|ce matin|aujourd hui))?"; if (new RegExp(`^${NOTER} ${UNE}(?:depenses?|achats?)${FAITE}${FIN}`).test(r) && new RegExp(`(?:que |j ai|deja|faite|payee|hier|matin)`).test(r)) return { oui, redit: "ajoute une dépense" };
  if ((x = new RegExp(`^(${OTE}|${CORRIGER}) ${UNE}(?:depenses?|achats?)${FAITE}${FIN}`).exec(r))) {
    const ote = new RegExp(`^${OTE}$`).test(x[1]), O = M.depenses.flatMap((k) => (k.ops || []).map((o) => ({ d: k, o }))).sort((a, b) => (b.o.date || "").localeCompare(a.o.date || "")).slice(0, 6); if (O.length) return question(`${oui}Laquelle ${ote ? "je supprime" : "je corrige"} ?`, O.map(({ d: k, o }) => ({ texte: `${o.note || k.nom}, ${eur(o.montant)}`, actions: [A(ote ? "depense-supprimer" : "depense-corriger", { ligne: o.id })] })));
    return M.depenses.length ? question(`Tu n’as pas encore noté de dépense ce mois-ci. Tu veux ${ote ? "enlever" : "changer"} une dépense prévue ? Laquelle ?`, M.depenses.slice(0, 8).map((k) => ({ texte: k.nom, actions: ote ? suppr("depenses", k) : [A("ligne-mettre", { id: k.id, liste: "depenses", nom: k.nom })] }))) : null;
  }
  // Une ligne, sans dire laquelle
  if ((x = new RegExp(`^(${RENOMMER}|${OTE}|${CORRIGER}) ${UNE}(?:lignes?|elements?|choses?|trucs?|noms?)(?: (?:du mois|de mon budget|de budget))?${FIN}`).exec(r))) { const T = toutes(), v = new RegExp(`^${RENOMMER}$`).test(x[1]) || /noms?\b/.test(r) ? "ligne-renommer" : new RegExp(`^${OTE}$`).test(x[1]) ? "ligne-supprimer" : "ligne-mettre"; return T.length ? question(`${oui}Laquelle ${{ "ligne-renommer": "je renomme", "ligne-supprimer": "je supprime", "ligne-mettre": "je modifie" }[v]} ?`, T.slice(0, 40).map(({ l, x: y }) => ({ texte: y.nom, actions: [A(v, { id: y.id, liste: l, nom: y.nom })] }))) : null; }
  // Le patrimoine : vente, versement, achat, ligne
  if ((x = new RegExp(`^(${NOTER}|${CORRIGER}|${OTE}|faire) ${UNE}(ventes?|versements?|retraits?|dividendes?|achats?(?= d)|actifs?|placements?)(?: (?:d |de |des |du |sur |dans )?(?:une? |mes |mon |ma |l |la |le )?(?:actions?|etfs?|cryptos?|parts?|titres?|actifs?|placements?|patrimoine|d occasion))*${FIN}`).exec(r))) {
    const v = new RegExp(`^${OTE}$`).test(x[1]) ? "ote" : new RegExp(`^${CORRIGER}$`).test(x[1]) ? "corrige" : "note", quoi = x[2].replace(/s$/, ""), sens = OPS[quoi]; if (parcours() !== "patrimoine") return quoi === "vente" && v === "note" ? { oui, actions: [A("ligne-mettre", { liste: "revenus", nom: "Vente d’occasion" })] } : quoi === "versement" && v === "note" && parcours() === "epargne" ? { oui, actions: [A("epargne-noter")] } : { actions: [A("actif-mettre", { nom: "" })] };
    const L = E.actifs, choisir = (T, f, fin = "Sur quelle ligne ?") => question(`${oui}${fin}`, T.slice(0, 20).map((a) => ({ texte: a.nom, actions: [f(a)] }))); if (!sens) return v === "note" ? { oui, actions: [A("aller", { ecran: "ajouter-actif" })] } : L.length ? choisir(L, (a) => A(v === "ote" ? "actif-supprimer" : "actif-mettre", { id: a.id, nom: a.nom }), v === "ote" ? "Lequel je supprime ?" : "Lequel je mets à jour ?") : dit("Tu n’as encore rien noté dans ton patrimoine.");
    if (v === "note") return !L.length && sens !== "achat" ? dit("Tu n’as encore rien noté dans ton patrimoine. Ajoute d’abord la ligne, puis dis-moi ce qui a été vendu ou reçu.") : quoi === "achat" ? question(`${oui}Sur quelle ligne ?`, [...L.filter((a) => a.quantite > 0).slice(0, 12).map((a) => ({ texte: a.nom, actions: [A("actif-mouvement", { id: a.id, nom: a.nom, sens })] })), { texte: "Une nouvelle", actions: [A("titre-ajouter", { nom: "" })] }]) : choisir(L, (a) => A("actif-mouvement", { id: a.id, nom: a.nom, sens }));
    const type = sens === "revenu" ? ["revenu", "dividende"] : [sens], O = L.filter((a) => (a.ops || []).some((o) => !o.initial && type.includes(o.t))); if (!O.length) return dit(`Je ne vois ${/^[aeiou]/.test(quoi) ? "aucun " : quoi === "vente" ? "aucune " : "aucun "}${quoi} noté${quoi === "vente" ? "e" : ""} dans ton patrimoine.`);
    return choisir(O, (a) => A("actif-fiche", { id: a.id, nom: a.nom }), `Sur quelle ligne ? J’ouvre sa fiche : tu touches l’opération, et tu la ${v === "ote" ? "supprimes" : "corriges"}.`);
  }
  return null;
}

/* ---- Renommer ---- */
function renommer(s, phrase, E) {
  const M = E.mois[E.courant]; let x;
  // « renomme internet », « change le nom de mon compte courant » : il ne manque que le nouveau nom
  if ((x = new RegExp(`^(?:(?:stp|pepite|tu peux|peux tu|je veux|je voudrais|j aimerais|il faut|on peut|je peux|peut on|est ce que) )*(?:renomm\\w*|(?:chang|modifi)\\w* (?:moi )?(?:le |l )?nom (?:de|du|d)) ${LE}(.+?)${FIN}`).exec(s)) && !/ (?:en|par|pour|avec) /.test(` ${x[1]} `)) {
    const c = /^compte (.+)$/.exec(x[1]), C = /^compte\b/.test(x[1]) || !trouverLignes(x[1], M).some((y) => y.sur) ? trouverComptes(c ? c[1] : x[1], M, E) : [], S = trouverLignes(x[1], M).filter((y) => y.sur); if (C.length === 1) return { actions: [A("compte-renommer", { compte: C[0].id })] }; return S.length === 1 ? { actions: [A("ligne-renommer", { id: S[0].x.id, liste: S[0].l, nom: S[0].x.nom })] } : null;
  }
  // « appelle mon compte courant Fortuneo » : le début est une chose à elle, le reste est le nouveau nom
  if (!(x = /^(?:(?:stp|pepite|tu peux|peux tu|je veux|je voudrais|il faut) )*(?:appel(?:le|ler|les)|nomm(?:e|er|es)|baptis\w*) (?:(mon|ma|mes|le|la|les|notre|l) )?(.+)$/.exec(s))) return null; const W = x[2].split(" ");
  for (let k = W.length - 1; k > 0; k--) {
    const avant = W.slice(0, k).join(" "), nom = W.slice(k).join(" "), c = /^compte(?: (.+))?$/.exec(avant); if (/^(?:banque|assurance|conseiller\w*|medecin|mere|pere)/.test(avant)) return null;
    if (c) { const C = c[1] ? trouverComptes(c[1], M, E) : M.comptes.length === 1 ? M.comptes : [], propreA = !c[1] || C.some((y) => c[1].split(" ").every((w) => nu(compteNom(y.id, M, E)).split(" ").includes(w))); if (C.length === 1 && propreA) return { sur: 0.6, actions: [A("compte-renommer", { compte: C[0].id, nouveau: banque(nom) || cap(ecrit(nom, phrase)) })] }; continue; }
    const S = trouverLignes(avant, M).filter((y) => y.sur); if (S.length === 1) return { sur: 0.6, actions: [A("ligne-renommer", { id: S[0].x.id, liste: S[0].l, nom: S[0].x.nom, nouveau: cap(ecrit(nom, phrase)) })] };
  } return null;
}

/* ---- Un livret, dans un parcours qui n'en parle pas ---- */
const LIVRET = /\b(?:livrets?(?: (?:a|jeune|bancaire|epargne))?|ldds?|lep|pel|cel|pea|per|cto|assurances? vie|compte titres?|actions?|etfs?|cryptos?|cryptomonnaies?|bitcoins?|scpi|placements?)\b/;
function livret(s, phrase, E) {
  if (parcours() === "patrimoine" || montants(phrase).length || /\b(?:creer|cree|ouvrir)\b/.test(s)) return null; const x = new RegExp(`^(?:${DEMANDE.source.replace(/^\^/, "")})?${NOTER} ${UNE}(.+?)${FIN}`).exec(s), quoi = x && LIVRET.exec(x.at(-1) ?? ""); if (!quoi || !new RegExp(`^${LIVRET.source.slice(2, -2)}$`).test(x.at(-1))) return null;
  if (parcours() === "budget") return question("Dans « Mon budget », je suis l’argent de tes comptes et tes dépenses du mois. Je peux ajouter un compte bancaire, si tu veux.", [{ texte: "Oui, un compte", actions: [A("compte-ajouter", { nom: "" })] }]);
  return { actions: [A("actif-mettre", { nom: "" })] };
}

/* ---- Le reste ---- */
// « Restaurant », « le resto » : un poste à elle, dit tout seul. Elle le regarde, on ne lui répond jamais « hors sujet ».
function nomSeul(phrase, E) {
  const s = nu(phrase), x = new RegExp(`^(?:(?:euh|voir|montre|montre moi|dis moi) )*${LE}(.+)$`).exec(s), M = E.mois?.[E.courant]; if (!x || !M || /\d|^mes |^et /.test(s) || x[1].split(" ").length > 4) return null;
  const L = trouverLignes(x[1], M).filter((y) => y.sur); if (L.length === 1) return { actions: [A("lire", { quoi: L[0].l === "depenses" ? "depense" : "charges", nom: L[0].x.nom })] }; const C = L.length ? [] : trouverComptes(x[1], M, E).filter((c) => nu(c.nom) === x[1]); return C.length === 1 ? { actions: [A("lire", { quoi: "soldes", nom: C[0].nom })] } : null;
}
/** Une phrase courte jugée hors sujet, mais qui nomme un de ses postes : « et le resto ? », « loisirs ça donne quoi ». On montre le poste, jamais le refus. */
const AUTOUR = /\b(?:et|euh|alors|sinon|pour|cote|niveau|sur|dans|en|de|du|des|l|le|la|les|mon|ma|mes|ca|c|est|donne|dit|quoi|ou|combien|reste|il|me|m|j|suis|on|a|budget|poste|stp|pepite)\b/g;
export function posteCite(phrase, E) {
  const M = E.mois?.[E.courant], x = nu(phrase).replace(AUTOUR, " ").replace(/\s+/g, " ").trim(); if (!M || !x || /\d/.test(x) || x.split(" ").length > 3) return null;
  const L = trouverLignes(x, M).filter((y) => y.sur); return L.length === 1 ? { actions: [A("lire", { quoi: L[0].l === "depenses" ? "depense" : "charges", nom: L[0].x.nom })] } : null;
}
/** « Le loyer augmente de 15 euros » : ce qu'il valait avant, pour comprendre « en fait 20 ». */
export function ecartDit(a, E) {
  if (!a.plus && !a.des) return {}; const L = lignesDe(a, E); return L.length === 1 ? { id: L[0].x.id, liste: L[0].l, avant: L[0].l === "depenses" ? L[0].x.budget : L[0].x.montant, plus: a.plus || 0, des: a.des || null } : {};
}
const lignesDe = (a, E) => { const M = E.mois[a.mois || E.courant]; if (!M) return []; if (a.id) return ["charges", "depenses", "revenus"].flatMap((l) => M[l].filter((x) => x.id === a.id).map((x) => ({ l, x }))); return trouverLignes(a.nom || "", M, a.liste ? [a.liste] : undefined); };
// « non, 430 » après un compte ajouté, un virement ou une hausse : la dernière chose écrite, si c'est bien elle.
function reprendre(phrase, element, E) {
  const ecart = element?.type === "ligne" && element.avant > 0; if (!ecart && !/^(?:compte|virement)$/.test(element?.type || "")) return null; const r = rectifie(phrase), M = E.mois[E.courant]; if (!r || r.nom || !(r.montant > 0)) return null;
  if (ecart) { const { id, liste, avant, plus, des } = element, petit = plus && r.montant < avant / 2; return { actions: [A("ligne-mettre", { id, liste, montant: petit ? avant + (plus < 0 ? -r.montant : r.montant) : r.montant, ...(des ? { des } : petit ? { relatif: true } : {}) })] }; }
  if (element.type === "compte") { const c = M.comptes.at(-1); return c && element.nb === M.comptes.length ? { actions: [A("solde", { compte: c.id, montant: r.montant })] } : null; }
  const v = (M.virementsFaits || []).at(-1); return v && element.nb === M.virementsFaits.length && !v.inclus ? { actions: [A("virement-noter", { corrige: v.id, de: v.de, vers: v.vers, montant: r.montant })] } : null;
}
function epargne(s, phrase) {
  if (/\?/.test(phrase)) return null; if (new RegExp(`^(?:(?:stp|pepite|tu peux|peux tu|je veux|je voudrais|bon|alors) )*(?:gele\\w*|bloque\\w*) (?:moi )?(?:(?:mon|l|mes|toute|la|cette) )*(?:epargne|economies)(?: (?:du mois|de ce mois|conseillee?|ce mois(?: ci)?|de decembre|maintenant|stp|svp|merci))*$`).test(s)) return { sur: 0.6, actions: [A("epargne-geler")] };
  const u = /\b(?:economiser?|epargner?)\b/.test(s) && uneSomme(phrase); return u && /^(?:(?:bon|alors|super|ce mois(?: ci)?) )*(?:j ai|on a) (?:deja |bien |reussi a )?(?:economiser?|epargner?) xsx(?: (?:ce mois(?: ci)?|aujourd hui|hier|cette semaine|en tout|deja|pour ce mois(?: ci)?))*$/.test(u.s) ? { redit: `j’ai mis ${String(u.v / 100).replace(".", ",")} euros de côté` } : null;
}
/** « 500 », sur l'étape « Mon matelas » : la seule somme que cet écran attend. */
export const etape = (phrase, contexte) => { const u = contexte.etape === "matelas" && parcours() !== "budget" && uneSomme(phrase); return u && /^(?:(?:euh|bon|alors|disons|mets?|note) )*xsx$/.test(u.s) ? { sur: 0.6, actions: [A("matelas", { montant: u.v })] } : null; };

export function tournure(phrase, E, contexte = {}) {
  if (!E?.mois?.[E.courant] || phrase.length > 180) return null; const net = phrase.replace(POLIE, "").replace(POLIE, ""), p = net !== phrase ? net.replace(MERCI, "") : phrase, s = nu(p.replace(/,/g, " et ")).replace(/\bet (?:et|puis) /g, "et "), t = nu(p); if (!s) return null;
  const r = etape(p, contexte) || directe(p, E, contexte) || reprendre(p, contexte.element, E) || passees(s, p, E) || arreter(t, p, E) || rendre(p, E) || argentRecu(p, E) || enorme(solde(p, t, E), E) || comptes(p, t, E) || aVenir(p, E) || attendu(p, E) || renommer(t, p, E) || livret(t, p, E) || demander(t, p, E) || epargne(t, p) || nomSeul(p, E); return r || (p !== phrase && p.trim() ? { redit: p } : null);
}
