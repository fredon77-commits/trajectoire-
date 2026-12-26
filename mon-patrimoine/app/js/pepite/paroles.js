// Ce que la dictée et l'oral ajoutent à une phrase, et quelques façons de dire nées des essais simulés. Des lectures étroites, comme cible.js.
//
// depouille(phrase)      la phrase sans ses « euh », ses « attends », ses mots mal entendus, et avec la dernière somme quand elle se reprend.
// parole(r, E, m, ctx)   null, ou un morceau de plan. r : la phrase réduite par recit.js.
import { montants } from "./nombres.js";
import { nu, propre, reconnaitre } from "./mots.js";
import { trouverLignes } from "./actions.js";
import { miens } from "./recit.js";
import { estPassee, leJour } from "../calculs/budget.js";
import { auj } from "../etat.js";
import { PLACEMENTS } from "../contenu/taux.js";
import { decalerJour } from "./periodes.js";
import { eur } from "../ui.js";
import { detresse } from "../services/moderation.js";

const D = "(?<!\\p{L})", F = "(?!\\p{L})", r = (s) => new RegExp(s, "giu"), SUIT = "(?=\\s*(?:\\d|z[ée]ro|,|$))";
// Un mot que la dictée colle ou entend mal. Chacun n'est lu ainsi que là où il n'a pas d'autre sens.
const DICTEE = [
  [r(`${D}l['’ ]?oyer${F}`), "loyer"], [r(`${D}([dl])(essence|[ée]lectricit[ée]|[ée]picerie|assurance|internet)${F}`), "$1’$2"],
  [r(`${D}(?:les|l['’ ]?) ?sens${SUIT}`), "l’essence"], [r(`(?<=\\d(?: ?(?:€|euros?|balles?))? )de sens${SUIT}`), "d’essence"], [r(`${D}sens(?=\\s+(?:\\d|z[ée]ro))`), "essence"],
  [r(`${D}gaz (?:pour le|du|dans le) char${F}`), "essence"], [r(`${D}(j['’ ]?ai|on a) mis du gaz${F}`), "$1 payé de l’essence"], [r(`${D}(j['’ ]?ai|on a) repris (?=(?:du|de la|des|une?) )`), "$1 acheté "],
  [r(`${D}(?:aux|(?:toutes|tous|à toutes|a toutes) les) (?:(?:deux|2) semaines|(?:quinze|15) jours)${F}`), "toutes les deux semaines"], [r(`(?<=\\d(?: ?(?:€|euros?|balles?))?) (?:[àa] )?la banque(?=\\s*(?:,|$))`), " à la banque"],
  [r("^\\s*(?:(?:et|bon|alors)[\\s,]+)*(?:j['’ ]?ai|on a) (?:aussi |encore )?un (?:autre )?(compte (?!en |aux? |à |épargne|epargne|titres?|joint|commun|pea|cto|per|livret|crypto|bitcoin|retraite|netflix|client)[\\p{L}\\d ]{2,25}?) (?:avec|où il y a|ou il y a|et dessus) (?=\\d[\\d ,.]*(?:€|euros?|balles?)?(?: dessus)?\\s*$)"), "ajoute un $1 "],
  [r("^\\s*(?:(?:et|alors|dis)[\\s,]+)*(je|on) (poss[èe]de) combien"), "combien $1 $2"],
  [r(`(?:(?<=(?:re[çc]u|touch[ée]|eu) )(?:le reste|la fin) de|${D}(?:le reste|la fin) de(?=[^?\\d]*(?:arriv|tomb|vers)[ée])) (?=(?:la|le|ma|mon) (?:paye|paie|salaire|pension|retraite|bourse)${F})`), ""],
  // « la paye de Karim est arrivée et la caf aussi », « mon salaire 1650 et celui de Karim 2300 » : le mot qui manque se répète
  [r("((?:est|sont) (?:(?:bien|d[ée]j[àa]|enfin) )?(?:arriv[ée]e?s?|tomb[ée]e?s?|pass[ée]e?s?|pay[ée]e?s?))([\\s,]+et )((?:l['’]|(?:la|le|les|mon|ma|mes) )[\\p{L}'’ ]{3,30}?) (?:aussi|pareil|[ée]galement)(?=\\s*[.!]*$)"), "$1$2$3 $1"],
  [r(`(${D}(?:mon|ma|le|la) (salaire|paye|paie|retraite|pension)${F}[^?]*?)${D}cel(?:ui|le) (?=d(?:e |['’]))`), (_, avant, mot) => `${avant}${/^s/i.test(mot) ? "le" : "la"} ${mot} `],
  [r("^\\s*(?:(?:et|bon|alors)[\\s,]+)*(?:est[- ]ce que )?je (?:dois|devrais) (?=d[ée]clarer (?:un|mon|mes|ce|le) comptes?\\b)"), "dois-je "],
  [r(`${D}(d[ée]clarer (?:un|mon|mes|ce|le) comptes?) (?:bancaires? )?(?:en|au|aux) (?:suisse|belgique|allemagne|espagne|italie|portugal|luxembourg|andorre|maroc|alg[ée]rie|tunisie|s[ée]n[ée]gal|angleterre|[ée]tats[- ]unis)${F}`), "$1 à l’étranger"],
];
const RIEN = r(`(?<![\\p{L}'’])(?<!\\b(?:je|tu|on)\\s)(?:euh+|heu+|hum+|hein|attends|attendez|voyons|(?:disons|on va dire|je dirais)(?!\\s+qu)|je crois(?!\\s*[.!]*\\s*$|\\s+(?:qu|en|[àa]${F})))${F}(?:\\s*,)?`), SALUT = r(`^\\s*(?:(?:bonjour|bonsoir|salut|coucou|hello|wesh|alors|bon|ben|bah|dis|donc|du coup)(?:\\s+(?:p[ée]pite|ma (?:petite|belle|grande|ch[ée]rie)|toi))?[\\s,!.]+)+(?=(?:sur|dans|j|on|il|mon|ma|mes|le|la|les|l|pour|aujourd)[\\s'’])`);
const OUBLI = r(`^\\s*(?:(?:ah|oh|mais|non|et|tiens|mince)[\\s,]+)*j['’ ]?(?:ai|avais) oubli(?:é|e|er)[\\s,]+(?=(?:l['’]|le |la |les |mon |ma |mes )?\\p{L}+(?: \\p{L}+)?\\s+(?:(?:c['’ ]est|[àa]|de)\\s+)?\\d)`), DEUXFOIS = r(`${D}((?:l['’]|le |la |les )\\p{L}{3,})[\\s,]+\\1${F}`);
// « 300 euros, enfin 320 plutôt » : la dernière somme est la bonne. « Vingt euros, oui vingt euros » : une seule.
const REPRIS = /^[\s,]*(?:(?:euros?|€)[\s,]+)?(?:(?:ah|mais|ou|euh)[\s,]+)*(?:non|enfin|plut[ôo]t|pardon|je veux dire)(?:[\s,]+(?:non|c['’ ]est|plut[ôo]t|pardon|enfin))*[\s,]+$/iu, REDIT = /^[\s,]*(?:oui|c['’ ]est [çc]a|voil[àa])[\s,]+$/iu;
// « 8 euros de courses le 12 puis 3 le 14 », « resto 20 hier et 15 lundi » : chaque somme a son jour, et le même poste.
const SOMME = "\\d+(?:[.,]\\d{1,2})?(?: ?(?:€|euros?|balles?))?", LE = "(?:le (?:1er|\\d{1,2})|avant[- ]hier|hier|aujourd['’ ]?hui|(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: dernier)?)", POSTE = "\\p{L}{3,}(?: \\p{L}{4,})?";
const AUTRES = `((?:\\s*(?:,|puis|et puis|et encore|et)\\s*${SOMME} ${LE})+)\\s*\\.?$`, SERIES = [`^((?:j['’ ]?ai|on a) (?:pay[ée]|d[ée]pens[ée]|mis|fait|eu|pris) )?(?<un>${SOMME}) (?:d['’]|(?:de|en|pour les|pour|du|des) )(?<nom>${POSTE}) (${LE})(?<suite>${AUTRES})`, `^((?:j['’ ]?ai|on a) (?:pay[ée]|fait) )?(?<nom>${POSTE}) ?:? (?<un>${SOMME}) (${LE})(?<suite>${AUTRES})`].map((s) => new RegExp(s, "iu"));
const AVANT = new RegExp(`^(${POSTE}) ?:? ${LE} ${SOMME}(?:\\s*(?:,|puis|et puis|et)\\s*${LE} ${SOMME})+\\s*\\.?$`, "iu"), RETOURNE = new RegExp(`(${LE}) (${SOMME})`, "giu"); // « essence le 2 40 euros et le 9 45 euros »
function memePoste(p0) {
  const p = AVANT.test(p0) ? p0.replace(RETOURNE, "$2 $1") : p0;
  const x = SERIES.map((s) => s.exec(p)).find(Boolean); if (!x || ["charges", "revenus"].includes(reconnaitre(x.groups.nom)?.liste)) return p; const { nom, un, suite } = x.groups, bout = (v, le) => `${v}${/\d$/.test(v) ? " euros" : ""} pour ${nom} ${le}`, premier = new RegExp(`${LE}$`, "iu").exec(p.slice(0, p.length - suite.length).trim())[0];
  return [(x[1] || "") + bout(un, premier), ...[...suite.matchAll(new RegExp(`(${SOMME}) (${LE})`, "giu"))].map((y) => bout(y[1], y[2]))].join(", ");
}
export function depouille(phrase) {
  let p = String(phrase ?? ""); if (p.length > 400 || /\n/.test(p) || detresse(p) > 0) return phrase; for (const [x, y] of DICTEE) p = p.replace(x, y); if (!/\d|z[ée]ro/i.test(p) && !montants(p).length) return p === String(phrase) ? phrase : p;
  if (!/(?<!\p{L})(?:enl[èe]ve|supprime|efface|retire|annule|laisse)(?!\p{L})/iu.test(p)) p = p.replace(RIEN, " "); p = p.replace(SALUT, ""); if (/^\s*(?:non|nan)\b/i.test(p) === false) { const L = montants(p); for (let i = L.length - 1; i > 0; i--) { const entre = p.slice(L[i - 1].fin, L[i].debut); if (REPRIS.test(entre)) p = `${p.slice(0, L[i - 1].debut)}${p.slice(L[i].debut)}`.replace(/((?:\d|€|euros?))\s+plut[ôo]t(?!\p{L})/iu, "$1"); else if (REDIT.test(entre) && L[i].centimes === L[i - 1].centimes) p = `${p.slice(0, L[i - 1].fin)}${p.slice(L[i].fin)}`; } }
  p = p.replace(DEUXFOIS, "$1").replace(OUBLI, "").replace(/\s+/g, " ").replace(/\s+,(?!\d)/g, ",").trim();
  if (!/\d|\?|janvier|f[ée]vrier|mars|avril|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre/i.test(p)) { const x = montants(p); if (x.length === 1 && x[0].fin >= p.length - 1 && x[0].centimes >= 500 && !x[0].devise && /\p{L}{3,}\s$/u.test(p.slice(0, x[0].debut)) && !/(?:les|mes|des|ces|nos|tous|toutes|cent|mille)\s$/i.test(p.slice(0, x[0].debut))) p = `${p.slice(0, x[0].debut)}${(x[0].centimes / 100).toFixed(2).replace(".", ",").replace(/,00$/, "")} euros`; } // « macdo treize quatre-vingt-dix »
  p = memePoste(p); return p && p !== String(phrase).trim() ? p : phrase;
}

const A = (nom, args) => ({ nom, args }), clair = (c) => eur(c, { clair: true }), seul = (L) => (L.length === 1 ? L[0] : null), dire = (texte, plus = {}) => ({ reponse: { texte, ...plus } }), demande = (texte, ...choix) => ({ question: { texte, attend: null, choix: choix.map(([t, ...actions]) => ({ texte: t, actions })) } });
const dits = (nom, m) => { const W = nom.split(" ").filter((w) => w.length > 2), R = m.revenus.filter((y) => W.length && W.every((w) => nu(y.nom).split(" ").includes(w))); return seul(R.filter((y) => nu(y.nom) === nom)) || seul(R); };
const ligne = (nom, m, l) => seul(trouverLignes(nom, m, l).filter((x) => x.sur)), sien = (E, m) => (miens(E, m, "")[0] || m.comptes[0]).id, estPaye = (x) => /\b(?:payes?|paies?|salaires?)\b/.test(nu(x.nom)) && !x.partDe, rentre = (nom, m) => dits(nom, m) || ligne(nom, m, ["revenus"])?.x || (/^(?:cheque de )?(?:payes?|paies?|salaires?)$/.test(nom) ? seul(m.revenus.filter(estPaye)) : null);
const un = (S) => S.length === 1 && !S[0].moins && !S[0].autre, QUAND = "(?:avant hier|hier(?: (?:soir|matin|midi))?|aujourd hui|ce (?:matin|midi|soir))";

// « Le restaurant, l'essence et le transport, c'est zéro », « zéro pour l'essence, j'ai pas de voiture » : zéro est un budget, jamais une dépense.
function zeros({ t, S, J }, E, m) {
  if (J.length || S.some((x) => x.centimes || x.moins) || (!S.length && !/\brien (?:pantoute|du tout)$/.test(t)) || /\?|\b(?:paye|depense|achete|solde|compte|combien|reste)\b/.test(t)) return null;
  let W = ` ${t} `.replace(/ (?:,|car|parce que|puisque|vu que)? ?(?:je|j|on) .*\b(?:pas|plus|jamais)\b.*$/, " ").replace(/ (?:#\d+#|euros?|c est|ca (?:sera|fait)|ce sera|ce mois(?: ci)?|rien|pantoute|du tout|par mois|je mets|mets|pour|et|,|le|la|les|l|mes|mon|ma|de|d|a|sont|est|alors|aussi|prevus?|non)(?= )/g, "").trim().split(/\s+/).filter(Boolean), R = [], absent = []; if (!W.length) return dire("Zéro, pour quoi ? Dis-moi par exemple « zéro pour l’essence ».");
  while (W.length) { const tete = (k) => W.slice(0, k).join(" "), k = [3, 2, 1].find((i) => m.depenses.some((d) => nu(d.nom) === tete(i))) || [1, 2].find((i) => W.length >= i && ligne(tete(i).replace(/s$/, ""), m, ["depenses"])), l = k && (seul(m.depenses.filter((d) => nu(d.nom) === tete(k)).map((x) => ({ x }))) || ligne(tete(k).replace(/s$/, ""), m, ["depenses"])); if (!l) { if ([3, 2, 1].some((j) => W.length >= j && ligne(tete(j), m, ["charges", "revenus"]))) return null; const i = [2, 1].find((j) => W.length >= j && reconnaitre(tete(j), "depenses")?.exact); if (!i) return null; W = W.slice(i); absent.push(1); continue; } /* un poste absent est déjà à zéro */ if (!R.some((x) => x.args.id === l.x.id)) R.push(A("ligne-mettre", { liste: "depenses", id: l.x.id, nom: l.x.nom, montant: 0 })); W = W.slice(k); }
  return R.length ? { actions: R } : absent.length ? dire("À zéro, il n’y a rien à ajouter dans tes dépenses prévues.") : null;
}
// « La paye oui, les allocations non » : chacune à sa place.
const DET = "(?:(?:pour|et|alors|,) )*(?:(?:le|la|les|l|mon|ma|mes) )", FAIT = "(oui|non|pas encore|toujours pas|c est bon|est arrivee?|est la)", DEUX = new RegExp(`^${DET}([a-z][a-z ]*?) ${FAIT}(?: (?:,|et|mais))* ${DET}([a-z][a-z ]*?) ${FAIT}$`);
function ouiNon({ t, S, J }, E, m) {
  const x = !S.length && !J.length && DEUX.exec(t); if (!x) return null; const L = [[x[1], x[2]], [x[3], x[4]]].map(([nom, dit]) => { const rev = rentre(nom, m), l = rev ? { l: "revenus", x: rev } : ligne(nom, m, ["charges"]); return l && { ...l, passee: !/^(?:non|pas|toujours)/.test(dit) }; }); if (L.some((y) => !y) || L[0].x === L[1].x) return null;
  const R = L.filter((y) => estPassee(y.x) !== y.passee).map((y) => A("ligne-passee", { liste: y.l, id: y.x.id, nom: y.x.nom, passee: y.passee })); return R.length ? { actions: R } : dire("C’est déjà noté comme ça, je n’ai rien à changer.");
}
// « L'allocation et l'aide au logement arrivent aujourd'hui » : le jour prévu. « Mes deux aides sont arrivées » : toutes les deux.
const JOURS = /^(?:(?:et|alors) )*((?:(?:le|la|les|l|mon|ma|mes|et|,) )+[a-z][a-z ,]*?) (?:arrive(?:nt)?|tombe(?:nt)?|viennent|vient|sera la|seront la)(?: (?:normalement|surement))? (aujourd hui|demain|apres demain)$/;
function arriveLe({ t, S, J }, E, m) {
  const x = !S.length && !J.length && JOURS.exec(t); if (!x) return null; const L = x[1].split(/ (?:et|,) /).map((b) => rentre(b.replace(/^(?:(?:le|la|les|l|mon|ma|mes|et|,) )+/, ""), m)); if (L.some((y) => !y || estPassee(y)) || new Set(L).size !== L.length) return null;
  const d = decalerJour(auj(), { "aujourd hui": 0, demain: 1, "apres demain": 2 }[x[2]]); return d.slice(0, 7) === m.cle ? { actions: L.map((y) => A("ligne-mettre", { liste: "revenus", id: y.id, nom: y.nom, jour: +d.slice(8) })) } : null;
}
const AIDE = /\b(?:aides?|allocations?|apl|caf|aah|rsa|prime d activite|pension|bourse)\b/;
function toutesArrivees({ t, S, J }, E, m) {
  const x = S.length < 2 && !J.length && /^(?:(?:et|ca y est|alors) )*(?:mes|les|nos) (?:(#0#) )?(aides|allocations|payes|paies|salaires|revenus|retraites) sont (?:(?:bien|toutes|tous|enfin|deja|les deux) )*(?:arrivee?s|tombee?s|rentree?s|recue?s|la)$/.exec(t); if (!x) return null; const k = x[2], L = m.revenus.filter((y) => k === "revenus" || (k === "retraites" ? /\bretraite\b/.test(nu(y.nom)) : /^(?:pa|sal)/.test(k) ? estPaye(y) : AIDE.test(nu(y.nom)))), R = L.filter((y) => !estPassee(y));
  return R.length && L.length > 1 && (!x[1] || [L.length, R.length].includes(S[0].centimes / 100)) ? { actions: R.map((y) => A("ligne-passee", { liste: "revenus", id: y.id, nom: y.nom, passee: true })) } : null;
}
// « L'allocation adulte handicapé est pas arrivée » : elle reste à venir.
const ATTEND = /^(?:(?:non|nan|et|mais|,) )*(?:(?:le|la|les|l|mon|ma|mes) )([a-z][a-z ]*?) (?:(?:il|elle|ils|elles|n|ne|est|sont|a|ont) )*(?:toujours )?pas (?:encore |toujours )?(?:arrivee?s?|tombee?s?|recue?s?|versee?s?|la)(?: encore)?$/;
function pasArrivee({ t, S, J }, E, m) { const x = !S.length && !J.length && ATTEND.exec(t), l = x && rentre(x[1], m); return !l ? null : estPassee(l) ? { actions: [A("ligne-passee", { liste: "revenus", id: l.id, nom: l.nom, passee: false })] } : estPaye(l) ? null : dire(`« ${l.nom} », c’est déjà noté comme pas encore arrivé.`); }
// « Tout est payé » : ses charges, et elle confirme.
const toutPaye = ({ t, S, p }, E, m) => (!S.length && /^(?:(?:oui|c est bon|voila|et|ca y est|,) )*tout (?:est|a ete) (?:deja |bien )?(?:paye|regle)(?: ce mois(?: ci)?)?$/.test(t) && !/paye(?![ée])\b/.test(p) && m.charges.some((c) => !estPassee(c)) ? demande("Toutes tes charges du mois sont passées ?", ["Oui, toutes", A("lignes-passees", { liste: "charges", passee: true })], ["Non, pas toutes"]) : null);
// « On a mis 60 euros d'essence chacun » : à deux, ça fait deux dépenses.
const CHACUN = new RegExp(`^(?:(?:et|alors|,) )*(?:(${QUAND}) )?(?:on a|nous avons) (?:chacune? )?(?:mis|paye|depense|laisse|sorti|donne) (?:chacune? )?#0#(?: euros?)?(?: chacune?)?(?: (?:de|d|du|pour|en|au|a) (?:(?:l|la|le|les) )?([a-z][a-z ]*?))?(?: chacune?)?(?: (${QUAND}))?(?: chacune?)?$`);
function chacun({ t, S, dire: ecrit }, E, m) {
  const x = un(S) && /\bchacune?\b/.test(t) && CHACUN.exec(t.replace(/ \? /g, " ")), G = E.personnes.filter((y) => !y.commun), v = S[0]?.centimes; if (!x || !x[2] || G.length > 2) return null; const q = x[1] || x[3], date = q && /hier/.test(q) ? decalerJour(auj(), /^avant/.test(q) ? -2 : -1) : null, dep = (compte) => A("depense-noter", { montant: v, note: propre(ecrit(x[2])), ...(compte ? { compte, encore: true } : {}), ...(date ? { date } : {}) }); if (G.length < 2) return { actions: [dep(null)] };
  const C = G.map((g) => m.comptes.find((c) => c.personne === g.id)?.id), moi = sien(E, m); if (C.some((c) => !c)) return null; return demande(`${clair(v)} chacun, ça fait ${clair(v * 2)} à vous deux. Je note quoi ?`, ["Les deux", ...C.map(dep)], ["Seulement la mienne", dep(moi)]);
}
// « 950 toutes les deux semaines » : deux payes dans un mois. 
function quinzaine({ t, S, dire: ecrit }, E, m) {
  if (!un(S) || !/\btoutes les deux semaines\b/.test(t) || /\?|\b(?:combien|si|courses|depense)\b|^paye #/.test(t)) return null; const nom = ` ${t} `.replace(/ (?:#0#|euros?|toutes les deux semaines|je|j|on|me|recois|touche|gagne|ai|suis|c est|est|mon|ma|mes|le|la|l|de(?! paye| paie)|du|,|et|alors|environ|payee)(?= )/g, "").trim(), l = rentre(nom || "paye", m), paye = /^(?:cheque de )?(?:paye|paie|salaire)$/.test(nom); if (!l && !paye) return null; const v = S[0].centimes, f = (c) => A("ligne-mettre", { liste: "revenus", ...(l ? { id: l.id, nom: l.nom } : { nom: propre(ecrit(nom)), nouveau: true }), montant: c });
  return demande(`${clair(v)} toutes les deux semaines, ça fait deux payes dans le mois : ${clair(v * 2)}. Je note ça ?`, [`Oui, ${clair(v * 2)}`, f(v * 2)], [`Non, ${clair(v)} ce mois-ci`, { ...f(v), args: { ...f(v).args, unefois: true } }]);
}
// « Mes petits-enfants, je leur donne 50 euros tous les mois » : ce qui sort chaque mois.
const DONNE = [/^(?:(?:et|puis|alors|aussi) )*(?:mes|mon|ma) ([a-z][a-z ]*?) (?:, )?je (?:leur|lui) (?:donne|verse|envoie|vire) #0#(?: euros?)? (?:tous les mois|chaque mois|par mois)$/, /^(?:(?:et|puis|alors|aussi) )*je (?:donne|verse|envoie) (?:(?:tous les mois|chaque mois) )?#0#(?: euros?)? (?:(?:tous les mois|chaque mois|par mois) )?a (?:mes|mon|ma) ([a-z][a-z ]*?)(?: (?:tous les mois|chaque mois|par mois))?$/];
function donne({ t, S, dire: ecrit }, E, m) {
  const x = un(S) && /\bmois\b/.test(t) && DONNE.map((y) => y.exec(t)).find(Boolean); if (!x || x[1].split(" ").length > 3 || /\b(?:livret|pea|compte|banque|proprio\w*)\b/.test(x[1])) return null; const l = ligne(x[1], m, ["charges", "depenses"]), args = l ? { liste: l.l, id: l.x.id, nom: l.x.nom } : { liste: "charges", nom: propre(ecrit(x[1])), nouveau: true, libre: true, ...(m.comptes.length === 1 ? { compte: m.comptes[0].id } : {}) }; return { actions: [A("ligne-mettre", { ...args, montant: S[0].centimes })] };
}
// « La TVA 980 à payer le 20, juste ce mois-ci » : une charge à venir.
const DU = /^(?:(?:et|il y a|j ai|on a|aussi) )*(?:(?:le|la|les|l|ma|mon|mes) )?([a-z][a-z ]{1,24}?) (?:c est )?#0#(?: euros?)? (?:qui est )?a (?:payer|regler)(?:(?: le)? @0@)?(?: (?:juste|seulement|que|,|pour))*( ce mois(?: ci)?)?$/;
function aPayer({ t, S, J, p, dire: ecrit }, E, m) {
  const c0 = m.comptes.length > 1 && / sur (?:le |mon |la )?(?:compte )?([a-z]+)$/.exec(t), C = c0 && seul(m.comptes.filter((c) => nu(c.nom).split(" ").includes(c0[1]))); if (c0 && !C) return null; const x = un(S) && J.length < 2 && DU.exec(c0 ? t.slice(0, c0.index) : t); if (!x || /\b(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/.test(nu(p)) || /\b(?:reste|encore|maison|credit|il|ca)\b/.test(x[1]) || reconnaitre(x[1], "depenses")?.exact || trouverLignes(x[1], m).length) return null;
  return { sur: 0.6, actions: [A("ligne-mettre", { liste: "charges", nom: propre(ecrit(x[1])), montant: S[0].centimes, passee: false, nouveau: true, libre: true, compte: C?.id || sien(E, m), ...(J.length ? { jour: J[0] } : {}), ...(x[2] ? { unefois: true } : {}) })] };
}
// « Je vais avoir 3900 de courses Uber ce mois-ci » : de l'argent attendu. En plus de ce qui est prévu, ou à la place ? Elle le dit.
const VAIS = /^(?:(?:et|alors|normalement) )*(?:je vais|on va) (?:avoir|recevoir|toucher|encaisser|gagner) #0#(?: euros?)?(?: (?:de|d|du|des|avec|pour) (?:(?:mes|la|le|l|les) )?([a-z][a-z ]*?))?(?: ce mois(?: ci)?)?$/;
function attendu({ t, S, dire: ecrit }, E, m) {
  const c0 = m.comptes.length > 1 && / sur (?:le |mon |la )?(?:compte )?([a-z]+)$/.exec(t), C = c0 && seul(m.comptes.filter((c) => nu(c.nom).split(" ").includes(c0[1]))); if (c0 && !C) return null; const x = un(S) && VAIS.exec(c0 ? t.slice(0, c0.index) : t); if (!x?.[1] || /\b(?:frais|agios|depenses?|retard|amende|impots?|remise|reduction)\b/.test(x[1])) return null; const v = S[0].centimes, l = rentre(x[1], m); if (l) return { actions: [A("ligne-mettre", { liste: "revenus", id: l.id, nom: l.nom, montant: v })] };
  const compte = C?.id || sien(E, m), plus = A("ligne-mettre", { liste: "revenus", nom: propre(ecrit(x[1])), montant: v, passee: false, unefois: true, nouveau: true, libre: true, compte }), L = m.revenus.filter((y) => !estPassee(y) && y.montant && y.compte === compte); if (!L.length) return { actions: [plus] }; const y = L.length === 1 ? L[0] : null;
  return demande(`Tu attends déjà ${y ? `« ${y.nom} », ${clair(y.montant)}` : `${L.length} revenus`}. ${clair(v)}, c’est en plus ?`, ["Oui, en plus", plus], ...(y ? [["Non, à la place", A("ligne-mettre", { liste: "revenus", id: y.id, nom: y.nom, montant: v })]] : [["Non, ne note rien"]]));
}
// « Qu'est-ce que tu as noté ce mois-ci ? » : le mois en trois lignes, et les dernières dépenses.
const NOTE = /^(?:(?:et|alors|dis|pepite|dis moi|dit moi) )*(?:(?:qu est ce que|qu est ce qu|c est quoi ce que|ce que|montre moi ce que) (?:tu as|t as|j ai|vous avez|on a) (?:deja |bien )?(?:note|enregistre|mis)|(?:tu as|t as|j ai|vous avez) (?:deja )?(?:note|enregistre) quoi)(?: (?:ce mois(?: ci)?|aujourd hui|pour l instant|jusqu ici|pour le moment|deja))*(?: \?)?$/;
function dejaNote({ t, S }, E, m) {
  if (S.length || !NOTE.test(t)) return null; const somme = (L, f) => L.reduce((n, x) => n + (f(x) || 0), 0), O = m.depenses.flatMap((d) => (d.ops || []).map((o) => ({ d, o }))).sort((a, b) => b.o.date.localeCompare(a.o.date)), part = (L, mot) => `${eur(somme(L, (x) => x.montant))}, dont ${eur(somme(L.filter(estPassee), (x) => x.montant))} ${mot}`;
  return dire(`Ce mois-ci, j’ai noté :\n- Tes revenus : ${part(m.revenus, "déjà arrivés")}\n- Tes charges : ${part(m.charges, "déjà payés")}\n- Tes dépenses : ${eur(somme(O, (x) => x.o.montant))}${O.length ? `\n\nTes dernières dépenses :\n${O.slice(0, 5).map(({ d, o }) => `- ${o.note || d.nom} : ${clair(o.montant)}, ${leJour(+o.date.slice(8))}`).join("\n")}` : "\n\nTu n’as pas encore noté de dépense."}`);
}
// « Mes actions Apple sont en dollars, je fais comment ? »
const monnaie = ({ t, S }) => (!S.length && /\b(?:actions?|titres?|etf|pea|compte titres?|bourse)\b.*\ben (?:dollars?|livres|francs|yens|couronnes)\b/.test(t) && /\b(?:comment|quoi|probleme|faire|convert\w*)\b/.test(t) ? dire("Je tiens tout en euros, et je ne convertis pas les monnaies. Ton courtier affiche la valeur de tes actions en euros, et le prix payé en euros sur l’avis d’opération. Dis-moi ces montants-là, et je note tout.") : null);
// « Remets le KFC à 32 » : la dépense du KFC, pas le budget des restaurants.
const ENSEIGNE = /^(?:kfc|mc ?do\w*|mac ?do\w*|burger king|quick|subway|starbucks|lidl|aldi|leclerc|auchan|carrefour|intermarche|monoprix|franprix|casino|super u)$/;
function remets({ t, S }, E, m) {
  const x = un(S) && /^(?:(?:non|et|ah|oups) )*(remets?|mets?|passe|corrige|change) (?:(?:le|la|les|l|mon|ma) )?([a-z][a-z ]*?) (?:a|en) #0#(?: euros?)?$/.exec(t); if (!x) return null; const O = m.depenses.flatMap((d) => (d.ops || []).map((o) => ({ d, o }))).filter(({ o }) => o.note && nu(o.note) === x[2]), refait = /^(?:corr|chan)/.test(x[1]); if ((refait && O.length) || (!ENSEIGNE.test(x[2]) && !(O.length && /^(?:\w+ )*remets? /.test(t)))) return null;
  if (!O.length) return trouverLignes(x[2], m).some((y) => nu(y.x.nom) === x[2]) ? null : dire(`Je ne trouve pas de dépense « ${propre(x[2])} » ce mois-ci, alors je ne change rien.`); return { actions: [A("depense-corriger", { ligne: O.at(-1).o.id, montant: S[0].centimes })] };
}
// « 742 par mois, encore 13 ans » : ce qui reste à payer. Le capital restant dû est plus bas : la banque le donne.
export function encoreAns(phrase, E) {
  const s = nu(phrase), x = /\b(\d[\d ]*(?:,\d+)?) ?(?:euros?|€)? par mois\b.*?\b(?:encore|pendant|reste|pour) (\d{1,2}) ans\b/.exec(s), v = x && montants(phrase)[0]?.centimes; if (!v || E.parcours !== "patrimoine" || !/\b(?:credit|pret|emprunt|maison|appart\w*|rembours\w*|reste a payer)\b/.test(s) || /\b(?:place|epargne|livret|pea|verse|rapporte|gagne)\b/.test(s)) return null; const tout = v * 12 * +x[2];
  return dire(`${clair(v)} par mois pendant ${x[2]} ans, ça fait ${eur(tout)} de mensualités, intérêts et assurance compris. Pour ton patrimoine, il faut le capital restant dû : il est plus bas, et il est écrit sur ton tableau d’amortissement ou dans l’appli de ta banque. Dis-moi ensuite « il me reste » et la somme « à rembourser sur la maison ».`);
}
// « 150 par mois sur un livret A, ça rapporte combien au bout de 5 ans ? » : le calcul au taux garanti d'aujourd'hui.
const LIVRETS = [["livret-a", /\blivret a\b/], ["ldds", /\bldds?\b/], ["lep", /\blep\b/]];
export function livretAns(phrase, E) {
  const s = nu(phrase), n = +/\b(\d{1,2}) ans\b/.exec(s)?.[1], S = montants(phrase), L = LIVRETS.filter(([, y]) => y.test(s)), x = L.length === 1 && PLACEMENTS.find((y) => y.id === L[0][0]); if (!n || n > 30 || S.length !== 1 || !x || !(x.taux > 0) || x.estime || E.parcours === "budget" || !/\b(?:rapport\w*|combien|cb|gagne\w*|interets?)\b/.test(s) || /\b(?:retir|avais|avait|il y a)\w*\b/.test(s)) return null;
  const v = S[0].centimes, mois = /\b(?:par|chaque|tous les) mois\b/.test(s), k = x.taux / 100; let c = mois ? 0 : v; for (let a = 0; a < n; a++) c = c * (1 + k) + (mois ? v * 12 + (v * k * 66) / 12 : 0); const verse = mois ? v * 12 * n : v, trop = x.plafond && verse > x.plafond * 100; // le versement du mois 1 travaille 11 mois, le dernier 0
  return dire(`${eur(v)}${mois ? " par mois" : ""} sur un ${x.nom} pendant ${n} an${n > 1 ? "s" : ""} : ${mois ? `${eur(verse)} versés, et ` : ""}environ ${eur(Math.round((c - verse) / 100) * 100)} d’intérêts, au taux d’aujourd’hui, ${x.taux.toLocaleString("fr-FR")} %. Ce taux peut changer, alors c’est une estimation.${trop ? ` Et son plafond de versements est à ${eur(x.plafond * 100)}.` : ""}`);
}
// « j'ai eu la caf » : elle est arrivée.
const JAIEU = /^(?:(?:ca y est|bon|alors|et|voila|hier|ce matin) )*(?:j ai|on a) (?:(?:enfin|bien|deja) )*eu (?:la|le|les|l|ma|mon|mes|notre|nos) (.+?)(?: (?:ce matin|hier|aujourd hui|ce mois ci))?$/;
function jaiEu({ t, S, J }, E, m) { const x = !S.length && !J.length && !/\?/.test(t) && JAIEU.exec(t), l = x && ligne(x[1], m, ["revenus"])?.x; return l && !estPassee(l) ? { actions: [A("ligne-passee", { liste: "revenus", id: l.id, nom: l.nom, passee: true })] } : null; }
// « j'ai reçu une partie de ma paye, 300 » : le reste est encore à venir. Sans la somme, elle la demande.
const MORCEAU = /\b(?:(?:une|la) (?:(?:petite|premiere|bonne|grosse|autre) )*(?:partie|moitie)|un (?:petit |premier )?(?:bout|morceau)|le debut) (?:de |d |du )(?:la |le |l |mon |ma |mes |notre )?([a-z][a-z ]*?)(?= (?:est|a|sont|ont|hier|ce|aujourd|,|#)| *$)|#0# sur (?:la |le |mon |ma |notre )([a-z][a-z ]*?)(?= (?:hier|ce|aujourd|,)| *$)/, VENU = /\b(?:recue?s?|touche\w*|eue?s?|arrive\w*|tombee?s?|versee?s?|viree?s?|encaisse\w*|(?:m|nous) (?:a|ont) (?:paye|donne))\b/;
function morceau({ t, S, J }, E, m) {
  const x = S.length < 2 && !J.length && !/\?|\b(?:pas|plus|jamais|attends?|manque|va|vais|aura\w*|sera|acomptes?|avances?)\b/.test(t) && VENU.test(t) && MORCEAU.exec(t), l = x && ligne((x[1] || x[2]).trim(), m, ["revenus"])?.x; if (!l || estPassee(l)) return null;
  return S.length ? { actions: [A("revenu-partie", { id: l.id, nom: l.nom, montant: S[0].centimes })] } : dire(`Combien est arrivé ? Dis-moi par exemple « j’ai reçu une partie de ${/^(?:pa[iy]e|pension|retraite|bourse|caf)/i.test(l.nom) ? "ma" : "mon"} ${l.nom.toLowerCase()}, 300 € ».`);
}
export function parole(x, E, m, ctx) { for (const f of [zeros, jaiEu, morceau, ouiNon, arriveLe, pasArrivee, toutesArrivees, toutPaye, chacun, quinzaine, donne, aPayer, attendu, dejaNote, monnaie, remets]) { const y = f(x, E, m, ctx); if (y) return y; } return null; }
