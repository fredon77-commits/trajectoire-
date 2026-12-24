// Comprend une phrase dite ou tapée, sans Internet. Rend un plan d'actions du registre (actions.js), ou une question courte.
//
// comprendre(phrase, { E, page, dialogue, maintenant }) -> {
//   actions: [{ nom, args }], question: null | { texte, choix: [{ texte, actions }], attend }, reste, sur: 0..1, rien? }
//   question.attend : le sujet à ouvrir dans le dialogue (« charges »…), ou null.
//   reste : les mots laissés de côté. sur : sous 0,75, on relit avec la personne avant d'écrire.
// Pur : rien n'est écrit, l'heure vient du contexte. Dans le doute, une question ; jamais une action au hasard.
import { reperer, sans } from "./nombres.js";
import { nu, serrer, reconnaitre, propre, bien } from "./mots.js";
import { trouverComptes, trouverLignes, trouverActifs, cleDuMois } from "./actions.js";

// --- le texte : deux copies de même longueur, l'une telle quelle, l'autre sans accents ni majuscules ----------------
const fixe = (s) => [...s].map((c) => (c.length > 1 ? "  " : /['’`\-_/"«»()!]/.test(c) ? " " : (sans(c)[0] ?? " "))).join("");
const T = (b) => ({ b, s: fixe(b) });
// Entre deux mots il peut y avoir plusieurs espaces, là où quelque chose a été effacé.
const ECART = new WeakMap(), libre = (re) => { if (!ECART.has(re)) ECART.set(re, new RegExp(re.source.replace(/ (?![*+?{])/g, "\\s+"), re.flags)); return ECART.get(re); };
const oter = (t, re) => { t.s = t.s.replace(libre(re), (x, ...r) => { const i = r.find((y) => typeof y === "number"); t.b = t.b.slice(0, i) + " ".repeat(x.length) + t.b.slice(i + x.length); return " ".repeat(x.length); }); return t; };
const couper = (t, a, z) => ({ b: t.b.slice(a, z), s: t.s.slice(a, z) });
const vide = (t) => !/[a-z0-9]/.test(t.s);
const GENRES = { montant: "m", jour: "j", duree: "d", taux: "t", nombre: "n", mois: "o" };
// Les nombres deviennent des jetons : « loyer xm0x ». rep[0] garde la valeur.
function jetons(phrase) {
  const p = String(phrase ?? "").slice(0, 1500).replace(/[\u2019\u02bc]/g, "'").replace(/([=:])\s*[;,:=]+/g, "$1"), rep = reperer(p); let b = "", i = 0;
  // « 3 chiens » se compte, « 3 euros » se paie
  rep.forEach((x) => { if (x.type === "montant" && !x.devise && x.centimes < 1000 && x.centimes % 100 === 0 && /^\s+\p{L}{3,}s(?!\p{L})/u.test(p.slice(x.fin))) Object.assign(x, { type: "nombre", valeur: x.centimes / 100, unite: "" }); });
  rep.forEach((x, k) => { b += `${p.slice(i, x.debut)} x${GENRES[x.type]}${k}x ${x.type === "nombre" ? x.unite === "etranger" ? "devise" : x.unite : ""} `; i = x.fin; }); return { t: T(b + p.slice(i)), rep };
}
const MONT = /x(m)(\d+)x/, val = (R, s, g) => { const m = new RegExp(`x${g}(\\d+)x`).exec(s); return m ? R[+m[1]] : null; };

const POLI = [/\b(?:(?:h?ey?|he|eh|ok|okay|dis|dit|salut|bonjour|coucou|allo|oh) )*(?:pepites?|pepitte|peppite)\b/g, /\b(?:s il (?:te|vous) plait|stp|svp|please|merci(?: beaucoup| d avance)?|bonjour|bonsoir|salut|coucou)\b/g, /\b(?:e+u+h+|h+e+u+|h+u+m+|hm+|be+n|bah|beh|hein|du coup|en fait|enfin bref|tu vois|tu sais|voila|alors|donc|genre|tiens|allez|quoi(?=\s*$)|franchement|eh|vas y|normalement|surement)\b/g,
  /\b(?:est ce que )?(?:tu (?:peux|pourrais|veux bien|vas|voudrais)|peux tu|pourrais tu|veux tu)(?: me| m| nous)?\b/g, /\b(?:je (?:voudrais|veux|souhaite)|j (?:aimerais|ai besoin)|il (?:faut|faudrait)|faut|faudrait)(?: que tu| te demander de?)?(?: me| m)?(?= +(?:mett|met|ajout|rajout|not|rempli|suppr|enlev|chang|modif|renomm|voir|savoir|ouvr|regl|valid|gener|prepar|coch|gel|degel|corrig|retir|annul|inscri|enregistr|compl|dire?\b|que))/g];
// Des tournures de tous les jours, ramenées à une façon de dire que la suite connaît déjà. Même ordre à chaque fois.
const REDIT = [
  [/\bdisney\s*(?:plus|\+)/gi, "Disney+"], [/\bcanal\s*(?:plus|\+)/gi, "Canal+"], [/(?<!\p{L})char[gj]e?s?(?!\p{L})(?=\s+fixe)/giu, "charges"], [/(?<!\p{L})loy[ée]s?(?!\p{L})/giu, "loyer"], [/(?<!\p{L})[ée]l[ée][ck]*tri[sc]+it[ée]e?(?!\p{L})/giu, "électricité"],
  [/(?<!\p{L})finalement(?!\p{L})/giu, " "], [/(?<!\p{L})pour\s+((?:le|la|les|l'|mon|ma|mes)\s*[\p{L}' ]+?),?\s+(?:tu\s+)?mets?\s+(?:plut[ôo]t\s+)?(?=\d)/giu, "mets $1 à "], [/(?<!\p{L})(mets?|passe|note)\s+plut[ôo]t(?!\p{L})/giu, "$1"], [/^\s*note[rz]?\s+que\s+/iu, ""], [/\bet\s+qu(?:e\s+|')(?=(?:il|elle|c'?)\s*est)/giu, "et "],
  [/^\s*(?:mes|les)\s+(charges|revenus|d[ée]penses)((?:\s+(?:fixes|pr[ée]vues|du mois))?)\s*[:=]/iu, "remplis mes $1$2 :"], [/\bte\s+(?:donner|dicter|dire|lister|donne|dicte)\s+(?=(?:mes|les)\s+(?:charges|revenus|d[ée]penses|comptes))/giu, "remplir "], [/\bune?\s+par\s+une?\b/giu, " "],
  [/(?<!\p{L})(?:(?:mon|ma|le|la|les|mes)\s+)?[\p{L}]+\s+(?:m'|nous\s+|l')?a\s+(?:mont[ée]|augment[ée]|baiss[ée]|pass[ée]|descendu|remont[ée])e?s?\s+(?=(?:le|la|les|mon|ma|mes)\s|l')/giu, "passe "], [/^\s*([\p{L}]+)\s+m'a\s+augment[ée]e?[\s,]+(?:je suis|c'est|on est)\s+(?:maintenant\s+)?(?:pass[ée]e?\s+)?à\s+/iu, "$1 "],
  [/\best\s+(?:descendu|mont|pass|remont|tomb|redescendu)[ée]?e?s?\s+à(?!\p{L})/giu, "est à"], [/(?<!\p{L})(?:me|nous|vous)\s+(?=co[ûu]te)/giu, ""], [/^.*?(?<!\p{L})(?:me|nous|m')\s*(?:verse|envoie|donne)(?:nt)?\s+(?=\d[\d\s,.]*(?:€|euros?)?\s*(?:de\s|d'))/iu, "je reçois "],
  [/^\s*(?:moi\s+)?je\s+suis\s+[\p{L}]+[\s,]+(?:et\s+)?(?=(?:j'|je\s|on\s))/iu, ""], [/(?<!\p{L})je\s+viens\s+de\s+faire\s+le\s+plein/giu, "j'ai payé le plein"], [/(?<!\p{L})pour\s+manger(?!\p{L})/giu, "pour les courses"], [/(?<!\p{L})(je|on)\s+compte\s+(?=\d)/giu, "je prévois "],
  [/^\s*(?:je\s+n'ai|on\s+n'a|j'ai|on\s+a)\s+plus\s+(?:de\s+|d'|le\s+|la\s+|l'|mon\s+|ma\s+)?([\p{L}' ]+?)[\s,;]+(?:tu peux\s+)?(?:supprimer?|enl[èe]ve[rz]?|retirer?)(?:[\s-]+(?:le|la|les))?\s*$/iu, "supprime $1"], [/^(\s*(?:supprime|enl[èe]ve|retire)\s[\p{L}' ]+?)[\s,]+(?:je|on)\s+(?:ne\s+|n')?(?:l'|la\s+|le\s+|les\s+|en\s+)?[\p{L}]+\s+plus\s*$/iu, "$1"],
  [/(?<!\p{L})en\s+noir\s*$/iu, "en mode sombre"], [/(?<!\p{L})en\s+blanc\s*$/iu, "en mode clair"],
];
const redire = (p) => REDIT.reduce((x, [re, y]) => x.replace(re, y), String(p ?? "").replace(/[\u2019\u02bc]/g, "'"));
const DEBUT = /^[\s,;:.]*(?:ok|okay|oui|d accord|bon|ah|oh|et|puis|aussi|moi)\b(?=.*[a-z])/;

// --- les verbes ---------------------------------------------------------------------------------------------------------
const PLUS = "r?ajout\\w*|note[rsz]?|inscri\\w*|enregistre\\w*|rentre[rsz]?|saisi[rs]?|cree[rsz]?", MET = "(?:re)?met(?:s|tre|tez)?|place[rs]?", CHANGE = "chang\\w*|modifi\\w*|corrig\\w*|augment\\w*|baiss\\w*|diminu\\w*|pass(?:e|es|er)|remplac\\w*|actualis\\w*", PREVOI = "prevoi\\w*|prevoyez|budgete\\w*", MOINS = "supprim\\w*|enlev\\w*|retir(?:e|es|er|ez)|effac\\w*|vire(?= (?:la|le|les|l|mon|ma|mes|cette|ce)\\b(?!.*xm))|degag\\w*|ote[rs]?|oublie", REMPLI = "r[ea]mpli\\w*|complet(?:e|es|er|ez|ons)|saisi[rs]?|renseign\\w*", OUVRE = "ouvr\\w*|montr\\w*|affich\\w*|va(?:s)?|aller|emmen\\w*|voir|retourn\\w*|revien\\w*|amen\\w*";
const VERBE = `(?:${[PLUS, MET, CHANGE, PREVOI, MOINS, REMPLI, OUVRE, "renomm\\w*", "appelle", "valid\\w*", "gener\\w*", "calcul\\w*", "prepar\\w*", "simul\\w*", "gel(?:e|es|er)", "degel\\w*", "coch\\w*", "annul\\w*", "cach\\w*", "masqu\\w*", "achet(?:e|er)", "vend(?:s|re)", "pai?ye?(?:r)?", "virer?"].join("|")})`;
const v = (x) => new RegExp(`(?:^|\\s)(?:${x})(?=\\s|$)`), DIT = { plus: v(PLUS), met: v(MET), change: v(CHANGE), prevoi: v(PREVOI), moins: v(MOINS), rempli: v(REMPLI), ouvre: v(OUVRE) };

// --- ce qui se dit autour d'une ligne ---------------------------------------------------------------------------------------
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const recule = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
const PASSE = "(?:passe|preleve|paye|parti|arrive|tombe|recu|encaisse|debite|verse|regle)(?:e|s|es)?", ENCORE = `(?:n )?(?:est |sont |a |ont )?pas (?:encore )?(?:ete )?${PASSE}|toujours pas(?: ${PASSE})?|pas encore|a venir|en attente|attendue?s?`;
const RYTHME = [[/\b(?:par|a l) ?an(?:nee)?\b|\bannuel\w*\b|\bchaque annee\b|\btous les ans\b/g, 1 / 12, "par an"], [/\bpar trimestre\b|\btrimestriel\w*\b|\bchaque trimestre\b/g, 1 / 3, "par trimestre"], [/\bpar semaine\b|\bchaque semaine\b|\btoutes les semaines\b|\bla semaine\b|\bhebdo\w*\b/g, 52 / 12, "par semaine"], [/\bpar jour\b|\bchaque jour\b|\btous les jours\b/g, 365 / 12, "par jour"]];
/** Relève les précisions (compte, jour, déjà passé…) et les efface du texte. Chacune garde sa place dans la phrase. */
function precisions(t, R, E, maintenant) {
  const P = [], m = E.mois[E.courant], pose = (re, f) => { const g = new RegExp(libre(re).source, "g"); for (let x; (x = g.exec(t.s)); g.lastIndex = x.index + 1) { const y = f(x); if (y) { const d = x.index + (y.de || 0), n = y.long ?? x[0].length - (y.de || 0); P.push({ i: d, f: d + n, ...y.v }); oter(t, new RegExp(`(?<=^[\\s\\S]{${d}})[\\s\\S]{${n}}`)); } } };
  // un compte : on prend le plus de mots possible qui désignent encore un compte de la personne
  pose(/\b(?:(?:qui )?(?:part|sort|arrive|tombe|est|payee?s?|prelevee?s?|versee?s?)\s+)?(?:sur|depuis|via|avec|a partir du?|du|de|par|chez|au|dans)\s+(?:(?:le|la|l|mon|ma|notre|ton|son|les|mes|nos)\s+)?((?:comptes?\s+)?(?:(?!x[mjdtno]\d)[a-z0-9]+)(?:\s+(?:(?!x[mjdtno]\d)[a-z0-9]+)){0,4})/g, (x) => {
    const deb = x[0].length - x[1].length, L = x[1].split(/(\s+)/), compte = /^comptes?$/.test(L[0]), avant = nu(x[0].slice(0, deb)), fort = /\b(?:sur|depuis|via|avec|partir)\b/.test(avant);
    for (let n = L.length; n > 0; n -= 2) { const nom = L.slice(0, n).join(""), mots = nom.split(/\s+/).filter((w) => !/^(comptes?|de|du|d|le|la|l|et|bancaire)$/.test(w)); if (!mots.length || /\b(?:de|du|d|le|la|l|et)$/.test(nom)) continue; const C = trouverComptes(nom, m, E); if (C.length && (compte || fort || mots.some((w) => /^(joint|commun)$/.test(w)))) return { long: deb + nom.length, v: { compte: C.length === 1 ? C[0].id : nom } }; }
    if (compte && fort) { const w = L[2]; return w && !reconnaitre(w) && !/^(et|de|du|le|la|les|a|est|j|il|pour|bancaire|en|c)$/.test(w) ? { long: deb + L.slice(0, 3).join("").length, v: { compte: w } } : { long: deb + L[0].length, v: { sien: true } }; } return null;
  });
  pose(/\b(?:(?:qui |c est |ca )?(?:passe|part|tombe|arrive|preleve\w*|debite\w*|verse\w*|du)?\s*(?:tous )?(?:le|les|chaque|au|vers le)\s+)xj(\d+)x(?:\s+(?:du mois|de chaque mois|chaque mois|tous les mois))?/g, (x) => ({ v: { jour: R[+x[1]] } })); pose(/\bxj(\d+)x/g, (x) => ({ v: { jour: R[+x[1]] } }));
  pose(new RegExp(`\\b(?:${ENCORE})\\b`, "g"), () => ({ v: { passee: false } })); pose(new RegExp(`\\b(?:(?:qui |c )?(?:est |sont |a ete |ont ete )?deja ${PASSE}|(?:qui |c )?(?:est|sont) ${PASSE}(?! (?:le|tous|chaque|vers|les)\\b)|(?:qui )?(?:a|ont) ete ${PASSE}|deja la)\\b`, "g"), () => ({ v: { passee: true } }));
  pose(/\b(?:(?:seulement|juste|uniquement|que) (?:pour )?ce mois(?: ci)?|(?:pour )?ce mois(?: ci)? (?:seulement|uniquement)|une seule fois|exceptionnel(?:le)?(?:ment)?)\b/g, () => ({ v: { unefois: true } }));
  for (const [re, k, dit] of RYTHME) pose(re, () => ({ v: { rythme: k, dit } })); pose(/\b(?:tous les|par) xd(\d+)x\b/g, (x) => { const d = R[+x[1]]; return d.unite === "mois" && d.valeur > 1 ? { v: { rythme: 1 / d.valeur, dit: `tous les ${d.valeur} mois` } } : null; });
  const jour = (n) => ({ v: { date: iso(recule(maintenant, n)) } });
  pose(/\bavant hier\b/g, () => jour(2)); pose(/\bhier(?: soir| midi| matin)?\b/g, () => jour(1)); pose(/\b(?:aujourd hui|ce matin|ce midi|ce soir|cet aprem|cet apres midi|tout a l heure|a l instant|maintenant)\b/g, () => jour(0)); pose(new RegExp(`\\b(?:${JOURS.join("|")})(?: dernier| passe)?\\b`, "g"), (x) => jour(((maintenant.getDay() - JOURS.indexOf(x[0].split(" ")[0]) + 7) % 7) || 7));
  oter(t, /\b(?:par mois|mensuel\w*|(?:de )?chaque mois|tous les mois|(?:pour |de |en )?ce mois(?: ci)?|(?:pour )?le mois(?! d)|en tout|au total|environ|a peu pres|et quelques|je crois|je pense)\b/g); return P.sort((a, b) => a.i - b.i);
}

// --- les lignes : « loyer 600 box 25 », « 600 de loyer et 25 de box » ----------------------------------------------------------
const TETE = libre(new RegExp(`^(?:[\\s,;:.=]+|(?:${VERBE}|j ai|on a|je|j|on|nous|tu|m|me|c est|c|ca|cela|fait|est|sont|sera|seront|il y a|y a|a|de|du|d|le|la|les|l|un|une|des|pour|en|et|mon|ma|mes|notre|nos|mets|mais|avec|aussi|encore|egalement|ensuite|apres|puis|comme|niveau|cote|au niveau|dans|que|qui|moi|nous|gagne|touche|recois|percois|donne\\w*|nouvelle?s?|autres?(?= (?:charge|revenu|depense)s?\\b)|(?:charges?|depenses?|revenus?)(?: (?:fixes?|prevues?|du mois|attendue?s?|mensuelles?))?(?= )|budget|poste|enveloppe|somme|montant)(?=\\s|$|x[mjdt]\\d))`)), QUEUE = libre(/(?:[\s,;:.=]+|\s(?:c est|c|ca|cela|fait|est|sont|sera|seront|coute\w*|vaut|a|as|de|du|d|le|la|les|l|pour|en|et|que|qui|j ai|je paye?|je paie|on paye?|on paie|je|on|me|m|mon|ma|mes|devient|plutot|aussi|maintenant|augmente|baisse|passe|pris|mis|au|avec|dans|sur|un|une|moi|par))$/);
/** Le nom d'une ligne, sans les mots qui l'entourent. */
function etiquette(t) { let a = 0, z = t.s.length; for (let m; (m = TETE.exec(t.s.slice(a, z)));) { if (!m[0].length) break; a += m[0].length; } for (let m; (m = QUEUE.exec(` ${t.s.slice(a, z)}`));) { if (!m[0].length || z <= a) break; z -= m[0].length; } return z > a ? propre(t.b.slice(a, z).replace(/x[a-z]\d+x/gi, " ")) : ""; }
// Remet les mots d'origine à la place des jetons.
const remettre = (b, R) => b.replace(/x[a-z](\d+)x/gi, (_, k) => (R[+k].type === "nombre" ? String(R[+k].valeur).replace(".", ",") : R[+k].texte) ?? "").replace(/\s+/g, " ").trim();
// Ces mots ne font jamais partie du nom d'une ligne, même au milieu : « mon loyer il est de 600 ».
const PARASITES = /\b(?:il|elle|ils|elles|va|vont|vais|aller|dois|doit|devrait|passer|payer|cout(?:e|ent|er|era)|trop|tres|assez|chere?s?|etait|serait|suis|nets?|nette|brut|presque|desormais|j en ai pour|en moyenne|qui)\b/g;
const NON = /\b(?:non|pardon|enfin|plutot|oups|je me (?:suis )?trompe|correction|erreur|je voulais dire|je veux dire)\b/g;
function lignes(t, R, P) {
  const C = []; let i = 0; // morceaux : { t, i, lien }
  for (const x of [...t.s.matchAll(/[,;.\n]+|\s(?:et|puis|ensuite|plus)(?=\s)/g), { index: t.s.length, 0: "" }]) { const m = couper(t, i, x.index); C.push({ ...m, i, lien: /et/.test(x[0]) ? "et" : "," }); i = x.index + x[0].length; }
  const L = [], reste = []; let attente = null; // attente : un nom dit sans sa somme
  const poser = (nom, k, i, o = {}) => { L.push({ nom, x: k === null ? null : R[k], i, d: i, ...o }); };
  const lacher = () => { if (attente) { if (reconnaitre(attente.nom)) poser(attente.nom, null, attente.i); else reste.push(attente.nom); attente = null; } };
  for (const c of C) {
    const M = [...c.s.matchAll(/x(m)(\d+)x/g)]; if (!M.length) { const n = etiquette(oter(c, NON)); if (!n) continue; const d = L.at(-1); if (d?.apres && d.lien === "et" && !reconnaitre(n)?.exact) { d.nom += ` et ${n.toLowerCase()}`; d.lien = c.lien; continue; } if (attente && attente.lien === "et") { attente.nom += ` et ${n.toLowerCase()}`; attente.lien = c.lien; } else { lacher(); attente = { nom: n, i: c.i, lien: c.lien }; } continue; }
    const morceau = (k) => couper(c, k ? M[k - 1].index + M[k - 1][0].length : 0, k < M.length ? M[k].index : c.s.length), nom = (k) => { const q = morceau(k), corrige = NON.test(q.s); NON.lastIndex = 0; return { n: etiquette(oter({ ...q }, NON)), corrige }; }, tete = nom(0);
    const avant = tete.n || (attente && attente.lien === "et"), J = []; for (let k = 0; k <= M.length; k++) J.push(nom(k));
    if (avant) { // nom, somme, nom, somme…
      for (let k = 0; k < M.length; k++) {
        let { n, corrige } = J[k], doute = false; if (!k && attente?.lien === "et") { const r = reconnaitre(attente.nom), q = reconnaitre(n); doute = !!(r?.exact && q?.exact && r.sorte !== q.sorte && !reconnaitre(`${attente.nom} ${n}`)?.exact); n = `${attente.nom}${n ? ` et ${n.toLowerCase()}` : ""}`; attente = null; } else if (!k) lacher();
        if (!n && corrige && L.length) { L.at(-1).x = R[+M[k][2]]; continue; } if (!n) { reste.push(`xm${M[k][2]}x`); continue; } const g = morceau(k); poser(n, +M[k][2], c.i + M[k].index, { doute, lien: c.lien, d: c.i + (k ? M[k - 1].index + M[k - 1][0].length : 0) + Math.max(0, g.s.search(/[a-z0-9]/)) });
      }
      if (J[M.length].n) { const n = J[M.length].n; if (reconnaitre(n)?.exact) attente = { nom: n, i: c.i + c.s.length, lien: c.lien }; else reste.push(n); }
    } else { // somme, nom, somme, nom…
      lacher(); for (let k = 0; k < M.length; k++) { const n = J[k + 1].n, corrige = J[k].corrige; if (!n && corrige && L.length) { L.at(-1).x = R[+M[k][2]]; continue; } if (!n && J[k + 1].corrige && k + 1 < M.length) continue; if (!n) { reste.push(`xm${M[k][2]}x`); continue; } if (corrige && L.length && nu(L.at(-1).nom) === nu(n)) L.pop(); poser(n, +M[k][2], c.i + M[k].index, { apres: true, lien: c.lien }); }
    }
  }
  lacher(); // la même ligne dite deux fois : la dernière fois compte
  const U = []; for (const l of L) { const k = U.findIndex((y) => serrer(y.nom) === serrer(l.nom)); if (k >= 0 && l.x) { if (U[k].x && !l.corrige) l.redite = true; U.splice(k, 1); } else if (k >= 0) continue; U.push(l); }
  // Chaque précision va à la ligne qui la précède ; dite avant toutes les autres, ou tout à la fin, elle vaut pour celles qui n'ont rien.
  const tout = {}, bouts = (l, k) => [l.i, U[k + 1]?.i ?? Infinity];
  const J = P.filter((p) => p.jour), devant = U.length && J.length === U.length && J[0].i < U[0].d; // « le 5 loyer 600, le 10 box 25 »
  for (const p of P) { const { i, f, ...q } = p; if (devant && p.jour) { const l = U[J.indexOf(p)]; if (i < l.d) { (l.p ??= {}).jour = p.jour; continue; } } const k = U.findIndex((l, n) => { const [a, z] = bouts(l, n); return i >= a && i < z; }), prem = k < 0; if (prem) Object.assign(tout, q); else { const l = U[k], suivant = U[k + 1], entre = suivant && !suivant.apres ? couper(t, i, suivant.i).s : ""; const vers = entre && !etiquette({ b: entre, s: entre.replace(/x[a-z]\d+x/g, " ") }) ? suivant : l; Object.assign((vers.p ??= {}), q); if (k === U.length - 1 && q.compte && U.length > 1 && !U.slice(0, -1).some((y) => y.p?.compte)) tout.compte = q.compte; } }
  U.forEach((l) => { l.p = { ...tout, ...l.p }; }); return { L: U, reste };
}

// --- les petites aides ----------------------------------------------------------------------------------------------------------
const A = (nom, args = {}) => ({ nom, args }), sommes = (x) => (x ? { montant: x.moins ? -x.centimes : x.centimes, ...(x.autre ? { autre: x.autre } : {}) } : {}), dire = (c) => (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0 }) + "\u00a0€";
const demande = (texte, choix = [], attend = null) => ({ question: { texte, choix, attend }, actions: [] }), fini = (...actions) => ({ actions });
const compteDit = (P) => P.find((p) => p.compte)?.compte;
const LISTE = [["charges", /\bcharges?(?: fixe?s?)?\b|\bprelevements?\b|\babonnements?$/], ["revenus", /\brevenue?s?\b|\brentrees?(?: d argent)?\b|\bce que je gagne\b/], ["depenses", /\bdepen[sc]es?(?: (?:prevues?|attendue?s?|du mois))?\b|\bbudgets?\b|\benveloppes?\b/], ["comptes", /\bcomptes?\b|\bsoldes?\b/], ["matelas", /\bmatelas\b/]];
const sujet = (s) => LISTE.find(([, r]) => r.test(s))?.[0] ?? null;
const DEMANDE = { comptes: "Je t’écoute : dis-moi chaque compte et ce qu’il y a dessus.", charges: "Je t’écoute : dis-moi chaque charge et son montant.", depenses: "Je t’écoute : dis-moi chaque dépense prévue et son montant.", revenus: "Je t’écoute : dis-moi chaque revenu et son montant.", matelas: "Tu veux garder combien au minimum en fin de mois ?" };
export { DEMANDE };

// --- comprendre un bout de phrase -----------------------------------------------------------------------------------------------------
function clause(t0, X) {
  const { R, E, maintenant } = X, m = E.mois[E.courant], t = { ...t0 }, s = ` ${nu(t.s)} `.replace(/\s+/g, " ").trim(), a = (re) => re.test(s), mont = val(R, s, "m"), duree = val(R, s, "d"), taux = val(R, s, "t"), nb = val(R, s, "n"), riche = E.parcours === "patrimoine";
  if (!s) return null; const flou = /\bentre\s+xm\d+x\s+et\s+xm\d+x|xm\d+x\s+ou\s+(?:bien\s+)?xm\d+x/.exec(t.s); // « entre 500 et 600 » : on demande
  if (flou && !a(/\b(?:combien|si)\b/)) { const n = etiquette(oter({ ...t }, PARASITES)); return n && !/ (?:et|puis) /.test(n) && reconnaitre(n) ? fini(A("ligne-mettre", { ...(X.liste ? { liste: X.liste } : {}), nom: n })) : null; }
  const apres = (re) => { const x = re.exec(t.s); return x ? couper(t, x.index + x[0].length) : T(""); }, texteApres = (re) => etiquette(apres(re));
  const hypo = a(/^(?:et )?si (?:je|j|on|tu)\b/), futur = a(/\b(?:je vais|on va|j irai|je compte|je pense|je prevois de|j aimerais|je voudrais|je veux|il faut que je|je dois|faut que je) (?:payer|acheter|depenser|faire|prendre|mettre|verser|placer)\b/), demandeQ = a(/^(?:est ce que? .*\bc est (?:trop|beaucoup|normal|cher|bien|assez|raisonnable)\b|comment|pourquoi|a quoi|ou (?:est|je|on|sont|trouver)|est ce que? (?:je|j|on|c|le|la|les|un|une|mon|ma|il)|(?:dois|puis|devrais) je|faut il|(?:c est|ca|c) (?:quoi|mieux|bien|grave|normal|sert)|tu (?:me )?conseill\w*|on peut|ca veut dire|qu est ce qu? ?(?:un|une|le|la|c est)\b|quelle? (?:est la|difference))|\bcomment (?:faire|on fait|je fais)\b|\bc est quoi (?:un|une|le|la|l)\b/), lit = a(/\b(?:combien|quels?|quelles?|qu est ce qui|dis moi|donne moi|c est quoi (?:mon|mes|ma)|il y a quoi|reste (?:t )?il|c est a combien)\b|\bquoi$/);

  // ----- lire : une question sur ses propres chiffres
  if (lit && !hypo) {
    const nom = texteApres(/\b(?:en|pour|dans|chez|de|d|sur|du|au|aux)\s+(?!combien|tout\b|cote|cette|ce mois|le mois|mois|semaine|jour)(?=[^]*$)/).replace(/\s+(?:(?:en |pour )?ce mois(?:[ -]ci)?|cette (?:semaine|ann[ée]e)|le mois dernier|en ce moment|jusqu\S+ (?:maintenant|pr[ée]sent)|depuis le d[ée]but\b.*)$/i, ""), b = bien(s), poste = nom && trouverLignes(nom, m, ["depenses"]).length;
    if (a(/\b(?:epargner|placer|mettre de cote|economiser)\b/)) return fini(A("lire", { quoi: "epargne" })); if (a(/\bmatelas\b/)) return fini(A("lire", { quoi: "matelas" }));
    if (a(/\bpar jour\b/) && !mont) return fini(A("lire", { quoi: "par-jour" }));
    if (a(/\b(?:qui (?:passe|part|tombe|arrive)|va (?:passer|partir|tomber)|(?:doit|doivent|reste|restent)\b.*\b(?:passer|payer|tomber|partir)|a venir|a payer|charges? .*(?:reste|venir|encore)|prelevements?)\b/) && !a(/\bdepense/)) { const j = a(/\bdemain\b/) ? 1 : a(/\bsemaine\b/) ? 7 : duree?.unite === "jours" ? duree.valeur : null; return fini(A("lire", { quoi: "a-venir", ...(j ? { jours: j } : {}) })); }
    if (a(/\bdepens\w*|\bclaque\w*|\bj ai (?:paye|mis|laisse)\b/)) return fini(A("lire", { quoi: "depense", ...(nom && !/^(d[ée]pens|ce |cette|tout)/i.test(nom) ? { nom } : {}) }));
    if (a(/\breste\w*\b|\bfin (?:de|du) mois\b/)) return fini(poste ? A("lire", { quoi: "depense", nom }) : a(/\bsur\b/) && compteDit(precisions({ ...t }, R, E, maintenant)) ? A("lire", { quoi: "soldes", nom: compteDit(precisions({ ...t }, R, E, maintenant)) }) : A("lire", { quoi: "reste" }));
    if (a(/\bpatrimoine\b|\bje (?:vaux|pese)\b|\bfortune\b/)) return fini(A("lire", { quoi: "patrimoine" })); if (b && !a(/\b(?:c est quoi un|loyer|assurance)\b/) && trouverActifs({ nom: s.slice(b.ou) }, E).length) return fini(A("lire", { quoi: "patrimoine", nom: b.nom }));
    if (a(/\bsoldes?\b|\bcomptes?\b/)) { const c = compteDit(precisions({ ...t }, R, E, maintenant)); return fini(A("lire", { quoi: "soldes", ...(c ? { nom: c } : {}) })); }
    if (a(/\bje (?:gagne|touche|recois)\b|\brevenus?\b/)) return fini(A("lire", { quoi: "revenus" })); if (a(/\bcharges?\b/)) return fini(A("lire", { quoi: "charges" }));
    const y = trouverLignes(etiquette(oter({ ...t }, /\b(?:combien|quel(?:le)?s?|c est|est|a|je paye?|je paie|coute|dis moi|donne moi|quoi|le montant|prix)\b/g)), m).filter((z) => z.sur); if (y.length === 1) return fini(A("lire", { quoi: y[0].l === "depenses" ? "depense" : "charges", nom: y[0].x.nom })); if (!mont) return null;
  }
  // ----- les questions générales sont pour les fiches ; une phrase négative ne fait rien
  if (demandeQ && !hypo) { const z = new RegExp(`^est ce que? (.+?) (?:est|sont|a ete|ont ete) (?:deja |bien )?${PASSE}$`).exec(s), y = z ? trouverLignes(z[1], m).filter((q) => q.sur) : []; return y.length === 1 ? fini(A("lire", { quoi: "charges", nom: y[0].x.nom })) : null; }
  if (a(new RegExp(`\\b(?:ne |n )?(?:${VERBE}|touche|fais|faire|paye|achete) (?:surtout |plus |moi |rien |plus rien )*(?:pas|rien)\\b(?! encore)|\\bn(?:e)? (?:\\w+ ){1,2}(?:pas|rien|plus)\\b(?! encore)`)) && !a(new RegExp(`\\b(?:${ENCORE})\\b`)) && !a(/\bc est pas\b/)) return { actions: [], rien: "negation" };
  if (mont && a(/\b(?:j|on|je|il|elle) (?:n )?(?:ai|a|avais) (?:pas|rien|jamais|plus)\b/)) return { actions: [], rien: "negation" }; if (a(/^je (?:te |lui |leur )?dois (?!pay|ajout|not|mett|regl|vers|encore)/)) return null;

  // ----- annuler, et ce que Pépite ne fait jamais elle-même
  if (a(/^(?:annule\w*|defai[st]|reviens|retour)(?: en)?(?: arriere)?(?: (?:ca|tout ca|cela|la derniere action|le dernier (?:changement|truc)|ce que tu (?:viens|as)(?: \w+)*|le|la|la derniere modification))?$|^(?:c est pas (?:bon|ca) )annule\w*$/)) return fini(A("annuler"));
  if (a(/\b(?:efface|supprime|vide|reinitialise|remets? a zero)\w*\b.*\b(?:tout(?:es)?(?: (?:mes|les) (?:donnees|chiffres))?|l appli(?:cation)?|mes donnees)$|\btout (?:effacer|supprimer)\b|^(?:remet\w*|mets?) (?:tout|l appli(?:cation)?|(?:les|mes) (?:compteurs|donnees|chiffres)) a (?:zero|xm\d+x)$/)) return fini(A("aller", { ecran: "effacer" }));
  if (a(/\b(?:abonne moi|m abonner|prends? l abonnement|passe(?:r)? (?:en |au )?premium|resilie\w* (?:mon )?abonnement(?: mon cap| a l appli)?)$/)) return fini(A("aller", { ecran: "abonnement" }));
  if (a(/\b(?:publi\w*|post(?:e|er)|ecri[st]|envoi\w*)\b.*\b(?:salon|communaute)\b/)) return fini(A("aller", { ecran: "salon" })); if (a(/\b(?:envoi\w*|ecri[st]?\w*|contact\w*)\b.*\b(?:mail|message|equipe|support)\b/)) return fini(A("aller", { ecran: "contact" })); if (a(/\bsauvegard\w*|\bexport\w*/)) return fini(A("aller", { ecran: "sauvegarde" }));
  const ordre = (x) => new RegExp(`(?:^|\\bet |\\bpuis )(?:${x})\\b`).test(s) && !hypo;
  if (ordre("vire(?:r|s)?(?! (?:la|le|les|l|ma|mon|mes) (?!\\w* ?(?:argent|somme))(?!.*\\bxm))|transfere\\w*|envoi(?:e|es|er)|fai(?:s|t|re)(?: moi)?(?: un| le| les| mes)? (?:virements?|transferts?)|depose\\w*")) return { ...fini(A("impossible", { quoi: "banque" })), resteDit: [] };
  if (ordre("achete[rs]?|vend(?:s|re)?|investi[srt]*|passe\\w* (?:un |l )?ordre|souscri\\w*") && !futur) return { ...fini(A("impossible", { quoi: "courtier" })), resteDit: [] }; if (ordre("pay(?:e|es|er|ez)|paie[rs]?|regle[rs]?(?= (?:ma|mon|mes|la|les|le) (?:facture|loyer|amende|impot|dette))|rembourse[rs]?")) return { ...fini(A("impossible", { quoi: "paiement" })), resteDit: [] };

  // ----- réglages
  if (a(/\b(?:montants?|chiffres|sommes|oeil|soldes)\b/) && !mont) { if (a(/\b(?:cach\w*|masqu\w*|ferme\w*|floute\w*|planque\w*)\b/)) return fini(A("reglage", { quoi: "discret", valeur: "oui" })); if (a(/\b(?:re)?(?:montr\w*|affich\w*|ouvre\w*|decach\w*)\b/) && !a(/\bcomptes?\b/)) return fini(A("reglage", { quoi: "discret", valeur: "non" })); }
  if (a(/\b(?:mode|theme|apparence|ecran)\b.*\b(?:sombre|nuit|noir|clair|jour|blanc|auto\w*)\b/)) return fini(A("reglage", { quoi: "theme", valeur: a(/\b(?:sombre|nuit|noir)\b/) ? "sombre" : a(/\bauto/) ? "auto" : "clair" }));
  if (a(/^(?:tais toi|chut|silence|(?:coupe|arrete|desactive|enleve)\w* (?:la voix|le son|de parler))$/)) return fini(A("reglage", { quoi: "voix", valeur: "non" })); if (a(/^(?:parle(?: moi)?|(?:active|remets?|mets?)\w* (?:la voix|le son))$/)) return fini(A("reglage", { quoi: "voix", valeur: "oui" })); if (a(/\bvibr/)) return fini(A("reglage", { quoi: "vibre", valeur: a(/\b(?:coupe|arrete|desactive|enleve|sans)\w*\b/) ? "non" : "oui" })); if (a(/\brappel/) && !mont) return fini(A("aller", { ecran: "rappel" }));

  // ----- les simulations
  if (hypo && !a(/\bplac\w*|\binteret|\bepargn|\bmet(?:s|tais|tait)?\b|\bvers(?:e|ais)\b|\bemprunt|\binvesti|\bde cote\b/) && !(duree && mont)) return null;
  if (hypo || a(/\bsimul\w*\b|\b(?:ca|cela) (?:fait|donne|ferait|donnerait)\b.*\bcombien\b|\bemprunt(?:e|er|ais)\b/)) {
    const L = [...s.matchAll(/xm(\d+)x/g)].map((x) => ({ i: x.index, x: R[+x[1]] })), ans = duree ? (duree.unite === "mois" ? Math.round((duree.valeur / 12) * 100) / 100 : duree.unite === "ans" ? duree.valeur : null) : null, base = { ...(ans ? { annees: ans } : {}), ...(taux ? { taux: taux.valeur } : {}) };
    if (a(/\bemprunt\w*\b|\bcredit\b|\bpret\b/)) return fini(A("simuler", { outil: "credit", ...(L[0] ? { montant: L[0].x.centimes } : {}), ...base }));
    if (L.length || duree || a(/\bplac\w*|\binteret|\bepargn|\bmets?\b|\bverse/)) { const cible = a(/\b(?:pour (?:avoir|atteindre|arriver a|obtenir)|objectif|atteindre|je vise)\b/), mois = (y) => /^xm\d+x (?:par|chaque|tous les|\/) ?mois/.test(s.slice(y.i)), M = L.filter(mois), U = L.filter((y) => !mois(y)); if (hypo && !cible && !L.length) return null; return fini(A("simuler", { outil: cible ? "objectif" : "projection", ...(cible && U[0] ? { cible: U[0].x.centimes } : !cible && U[0] ? { capital: U[0].x.centimes } : {}), ...(M[0] ? { versement: M[0].x.centimes } : {}), ...base })); }
    return a(/\bsimul/) ? fini(A("aller", { ecran: "simuler" })) : null;
  }

  // ----- l'épargne du mois
  if (a(/\bdegel\w*\b/)) return fini(A("epargne-degeler")); if (a(/\bgel(?:e|es|er|ez)\b|\bbloque\w* (?:l |mon )?(?:epargne|argent)\b/)) return fini(A("epargne-geler", mont ? { montant: mont.centimes } : {}));
  if (a(/\bmatelas\b|\bfilet de securite\b|\bjamais (?:descendre |passer |finir )?(?:sous|en dessous)\b/) && !DIT.moins.test(` ${s}`)) { if (mont) return fini(A("matelas", sommes(mont))); if (a(/\b(?:valid\w*|c est bon)\b/)) return fini(A("etape-valider", { etape: "matelas" })); if (!DIT.ouvre.test(` ${s}`)) return demande(DEMANDE.matelas, [], "matelas"); }
  const fait = a(/\b(?:j ai|on a|je viens de?|on vient de?|j avais|nous avons|c est) (?:deja |bien |encore |aussi |re)?(?:mis|mettre|verse\w*|place\w*|epargne\w*|investi\w*|ajoute\w*|depose\w*|economise\w*)\b/), cote = a(/\bde cote\b|\bepargne\b|\ba part\b/), livret = !a(/\bassurances? (?!vie)/) && bien(s.replace(/\bcomptes?\b/g, "")), actif = livret && (a(/\b(?:vaut|valent|estime\w*|valeur)\b/) || !["residence", "voiture", "moto", "especes", "credit-immo", "montre", "bijoux"].includes(livret.classe)) && !trouverComptes(livret.nom, m, E).length ? livret : null;
  if (fait && mont && (cote || actif)) { if (actif && riche) { const l = (m.plan?.lignes || []).find((x) => !x.fait && bien(x.nom)?.classe === actif.classe && x.montant === mont.centimes); return l ? fini(A("versement-cocher", { id: l.id, nom: l.nom })) : fini(A("epargne-noter", sommes(mont)), A("actif-mouvement", { nom: nomActif(t, actif), sens: "achat", ...sommes(mont) })); } return fini(A("epargne-noter", sommes(mont))); }
  if (cote && mont && !demandeQ && a(new RegExp(`\\b(?:${MET}|${PLUS}|epargne|garde\\w*)\\b`))) return E.parcours === "budget" ? fini(A("epargne-noter", sommes(mont))) : demande(`${dire(mont.centimes)} de côté : c’est déjà fait à ta banque, ou je les gèle dans ton mois ?`, [{ texte: "C’est déjà fait", actions: [A("epargne-noter", sommes(mont))] }, { texte: "Gèle-les", actions: [A("epargne-geler", { montant: mont.centimes })] }]);
  if (a(/\bcoche\w*\b/) || (a(/\bversement\b/) && a(/\bfait\b/))) { const nom = texteApres(/\bcoch\w*|\bversement(?: (?:sur|du|de))?/); return nom ? fini(A("versement-cocher", { nom: livret?.nom || nom })) : fini(A("aller", { ecran: "plan" })); }

  // ----- les virements déjà faits
  if (a(/\b(?:j ai|on a|je viens de|c est|j avais) (?:bien |deja )?(?:vire\w*|transfere\w*|bascule\w*|fait (?:le|un|mon|ce|les) virements?)\b|\bvirements? (?:est |sont )?(?:faits?|effectues?|ok)\b|\b(?:note|enregistre|ajoute)\w* (?:un |le )?virement\b/)) {
    if (actif && riche && mont) return fini(A("epargne-noter", sommes(mont)), A("actif-mouvement", { nom: nomActif(t, actif), sens: "achat", ...sommes(mont) })); if (actif && mont) return fini(A("epargne-noter", sommes(mont)));
    const mot = (re) => { const x = re.exec(s); if (!x) return; const L = s.slice(x.index + x[0].length).replace(/x[a-z]\d+x.*/, "").split(" ").slice(0, 5); for (let n = L.length; n; n--) { if (/^(?:vers|au|sur|depuis|du|de|a|le|la|et)$/.test(L[n - 1])) continue; const nom = L.slice(0, n).join(" "), C = trouverComptes(nom, m, E); if (C.length) return C.length === 1 ? C[0].id : nom; } };
    const de = mot(/\b(?:depuis|du|de mon|de ma|de notre|de chez|a partir d[eu]) /), vers = mot(/\b(?:vers|sur|au|dans) (?!le vers)/); return fini(A("virement-noter", { ...(de ? { de } : {}), ...(vers ? { vers } : {}), ...(mont ? sommes(mont) : {}) }));
  }

  // ----- le mois
  const mo = val(R, s, "o"), cle = mo ? cleDuMois(mo.mois, mo.annee, E, !a(/\bprepar|\bcree|\bcommence|\bnouveau/)) : a(/\bmois (?:prochain|suivant|d apres)\b/) ? "suivant" : a(/\bmois (?:dernier|precedent|passe|d avant)\b/) ? "precedent" : a(/\b(?:mois (?:actuel|en cours)|ce mois(?: ci)?)\b/) ? "actuel" : null;
  if (!mont && a(/\bprepar\w*\b|\b(?:cree\w*|commence\w*|nouveau|fais)\b.*\bmois\b/)) return fini(A("mois-preparer", cle && cle !== "actuel" ? { mois: cle } : {})); if (!mont && a(/\bgener\w*\b|\bcalcul\w* (?:mon|le|ce) mois\b|\blance\w* (?:mon|le) mois\b/)) return fini(A("mois-generer"));
  if (!mont && cle && (DIT.ouvre.test(` ${s}`) || a(/^(?:(?:le|au|on passe (?:au|a|en)|passe\w* (?:au|a|en)|reviens (?:au|a|en)|en)\s?)?(?:mois )?(?:de |d )?(?:xo\d+x|suivant|prochain|precedent|dernier|mois \w+|mois en cours|ce mois(?: ci)?)$/))) return fini(A("mois-aller", { mois: cle }));
  if (!mont && a(/\bvalid\w*\b|\bc est (?:bon|ok|fini|tout|complet) pour\b|\b(?:charges|revenus|depenses|comptes)\b.*\b(?:c est (?:bon|ok|fini|complet)|sont (?:bons?|bonnes?|ok|complets?|completes?))$/)) { const e = sujet(s); return e ? fini(A("etape-valider", { etape: e })) : null; }

  // ----- supprimer
  const ote = DIT.moins.test(` ${s}`) || (/^annul\w* ./.test(s) && (a(/\b(?:depense|achat)\b/) || trouverLignes(etiquette(oter({ ...t }, /\bannul\w*/g)), m).length > 0));
  if (ote && (!mont || a(/\bdepense\b/))) {
    if (a(/\b(?:toutes |tous )?(?:mes|les|nos) (?:charges?(?: fixes)?|depenses(?: prevues)?|revenus|lignes|comptes)$/)) { const e = sujet(s) || "charges"; return demande("Je n’efface pas toute une liste d’un coup. Dis-moi lesquelles enlever, ou ouvre la page.", [{ texte: "Ouvrir la page", actions: [A("aller", { ecran: e })] }]); }
    if (a(/\b(?:derniere?s?|la|une|cette) (?:depense|achat|operation|ticket)\b|\bderniere ligne\b|\bdepense de xm/) || (mont && a(/\bdepense\b/))) { const n = texteApres(/\b(?:depense|achat|operation|ligne)(?: (?:de|du|chez|a|au|pour))?(?: xm\d+x)?/); return fini(A("depense-supprimer", { ...(n ? { cherche: n } : {}), ...(mont ? { somme: mont.centimes } : {}) })); }
    const q = { ...apres(new RegExp(`\\b(?:${MOINS}|annul\\w*)\\b(?: moi)?`)) }; if (/\bcomptes?\b/.test(q.s) && !/\bsur (?:le|mon) compte\b/.test(q.s)) { const n = etiquette(oter({ ...q }, /\bcomptes?\b/g)); return fini(A("compte-supprimer", { compte: n || "compte" })); } const pp = precisions(q, R, E, maintenant), qui = pp.find((p) => p.compte)?.compte;
    const L = []; let bout = null; for (const x of couperNoms(q)) { const n = etiquette(x); if (n) L.push(n); } if (!L.length) return null; const entier = etiquette(q), u = trouverLignes(entier, m); if (u.length && u[0].sur) return fini(A("ligne-supprimer", { nom: entier }));
    const F = L.map((n) => { const l = trouverLignes(n, m); if (!l.length && bien(n) && trouverActifs({ nom: n }, E).length) return A("actif-supprimer", { nom: n }); return A("ligne-supprimer", { nom: n, ...(X.liste && LIGNES.has(X.liste) ? { liste: X.liste } : {}), ...(l.length > 1 && qui ? { id: l.find((y) => y.x.compte === qui)?.x.id } : {}) }); }); return fini(...F, ...(bout ? [bout] : []));
  }
  // ----- renommer, personnes, comptes
  let x = /\b(?:renomm\w*|rebaptis\w*)\s+(.+?)\s+(?:en|par|comme|a)\s+(.+)$/.exec(t.s) || /\b(?:chang\w*|modifi\w*)\s+le\s+nom\s+(?:de|du|d)\s*(.+?)\s+(?:en|par|pour)\s+(.+)$/.exec(t.s) || (!mont && /\b(?:remplac\w*)\s+(.+?)\s+par\s+(.+)$/.exec(t.s)) || /^\s*(?!je\b|j\b|tu\b)(.+?)\s+(?:s\s+appelle)\s+(?:maintenant\s+)?(.+)$/.exec(t.s);
  if (x && !/^\s*(?:on|elle|il)\b/.test(x[1])) { const p1 = t.s.indexOf(x[1], x.index), p2 = t.s.lastIndexOf(x[2]), de = etiquette(couper(t, p1, p1 + x[1].length)), en = propre(remettre(t.b.slice(p2, p2 + x[2].length), R)); if (/\bcompte\b/.test(x[1]) || (!trouverLignes(de, m).length && trouverComptes(de, m, E).length)) return fini(A("compte-renommer", { compte: de, nouveau: en })); const p = E.personnes.find((y) => nu(y.nom) === nu(de)); return fini(p ? A("personne-renommer", { personne: p.id, nouveau: en }) : A("ligne-renommer", { nom: de, nouveau: en })); }
  x = /\b(?:je m appelle|mon prenom (?:c est|est)|appelle moi|moi c est)\s+([a-z ]{2,24})$/.exec(t.s); if (x) return fini(A("prenom", { nom: propre(t.b.slice(-x[1].length)) }));
  x = /\b(?:r?ajoute\w*|inscri\w*)\s+([a-z]+)\s+(?:comme\s+personne|(?:au|dans\s+le|a\s+notre)\s+(?:budget|foyer|mois|groupe))/.exec(t.s); if (x && !mont && !reconnaitre(x[1])) { const i = t.s.indexOf(x[1], x.index + 5); return fini(A("personne-ajouter", { prenom: propre(t.b.slice(i, i + x[1].length)) })); }
  if (!mont && DIT.plus.test(` ${s}`) && a(/\b(?:personne|ma femme|mon mari|mon copain|ma copine|mon conjoint|ma conjointe|mon compagnon|ma compagne|coloc\w*)\b/)) { const q = apres(/\b(?:personne|femme|mari|copain|copine|conjointe?|compagnon|compagne|coloc\w*)\b(?:\s+(?:qui s appelle|nommee?|appelee?|c est))?/), n = etiquette(q); return fini(A("personne-ajouter", { prenom: n })); }
  x = /\b(?:un|une|le|nouveau|autre|mon|notre|deuxieme|second)?\s*(?:nouveau |autre |deuxieme |second )?comptes?\b/.exec(t.s); if (x && (DIT.plus.test(` ${s}`) || a(/\b(?:j ai|on a) (?:aussi )?un (?:autre |deuxieme |nouveau )?compte\b/)) && !a(/\b(?:sur|depuis|du|de) (?:le |mon |notre |l )?(?:autre )?compte\b/)) {
    const q = apres(/\bcomptes?\b/), commun = a(/\bcompte (?:joint|commun)\b/), pr = E.personnes.find((p) => nu(p.nom).length > 1 && new RegExp(`\\b(?:pour|de|a) ${nu(p.nom)}\\b`).test(s)); let z = oter(q, /x[a-z]\d+x|\b(?:avec|dessus|et|il y a|y a|dedans|solde|de euros?)\b/g); if (pr) z = oter(z, new RegExp(`\\b(?:pour|de|a) ${nu(pr.nom)}\\b`)); const pour = /\bpour ([a-z]+)\b/.exec(z.s), n = etiquette(pour ? oter({ ...z }, /\bpour [a-z]+\b/) : z);
    return fini(A("compte-ajouter", { nom: commun ? "Compte joint" : /^(courant|perso|cheque|cheques|pro)/i.test(n) ? `Compte ${n.toLowerCase()}` : n, ...(commun ? { commun: true } : pr ? { personne: pr.id } : pour && !/^(moi|les|le|la|mes)$/.test(pour[1]) ? { personne: propre(pour[1]) } : {}), ...sommes(mont) }));
  }

  // ----- arrivé, passé
  const TOUS = /\b(?:tou(?:s|tes)|l ensemble de) (?:mes |les |nos )?(charges|revenus|prelevements|rentrees)\b|\b(?:mes|les) (charges|revenus|prelevements) (?:sont|ont)\b/, tous = TOUS.exec(s);
  if (tous && new RegExp(`\\b${PASSE}\\b`).test(s) && !mont) return fini(A("lignes-passees", { liste: /rev|ren/.test(tous[1] || tous[2]) ? "revenus" : "charges", passee: !a(/\bpas\b/) }));
  if (!mont && !(a(/xj\d+x/) && !a(new RegExp(`\\b(?:ete|deja|pas|vient d)\\s(?:deja |bien |encore )?${PASSE}\\b|\\b(?:est|sont) (?:bien )?(?:arrive|tombe|passe)(?:e|s|es)?\\b`)))) {
    x = new RegExp(`^(.*?)\\s+(?:n )?(?:est|sont|vient d|viennent d|a ete|ont ete|a|c est|vont)?\\s*(pas encore |toujours pas |pas |bien |deja |enfin )?(?:etre |ete )?(?:arriver|tomber|passer|${PASSE}|la|a venir)(?: ce matin| hier| aujourd hui| le xj\\d+x)?$`).exec(s) || new RegExp(`^(?:j ai|on a|je viens de?|je n ai|on n a)\\s+(pas encore |toujours pas |pas |bien |deja |enfin )?(?:recu|recevoir|touche\\w*|paye|payer|regle|regler|eu|encaisse)(?: pas)?\\s+(.+)$`).exec(s);
    if (x) { const pre = /^(?:j|on|je)\b/.test(x[0]) && /\b(?:recu|recevoir|touche\w*|paye|payer|regle|regler|eu|encaisse)\b/.test(x[0]) && x[2] !== undefined && !/^(?:pas|toujours|bien|deja|enfin)/.test(x[2]), quoi = pre ? x[2] : x[1], nie = /\bpas\b/.test(s), rev = /\b(?:recu|touche\w*|eu|encaisse|arrive\w*|tombe\w*|recevoir)\b/.test(s), q = { b: quoi, s: quoi }, N = couperNoms(precisions2(q, R, E, maintenant)).map(etiquette).filter(Boolean); const L = N.map((n) => ({ n, l: trouverLignes(n, m, ["charges", "revenus"]) })); if (N.length && L.every((y) => y.l.length)) return fini(...L.map(({ n, l }) => A("ligne-passee", { nom: n, ...(l.length === 1 ? { id: l[0].x.id, liste: l[0].l } : {}), passee: !nie }))); if (N.length && !nie) { const r = reconnaitre(N[0], rev ? "revenus" : null); if (r?.liste === "revenus") return fini(...N.map((n) => A("ligne-mettre", { liste: "revenus", nom: n, passee: true }))); if (r?.liste && pre) return fini(...N.map((n) => (r.liste === "depenses" ? A("depense-noter", { note: n }) : A("ligne-mettre", { liste: r.liste, nom: n, passee: true })))); } }
  }

  // ----- acheté, vendu : une opération déjà faite
  const acheteVend = /\b(?:j ai|on a|je viens d[e ]?) ?(?:deja )?(achete\w*|vendu\w*|revendu\w*|vendre|retire\w*|repris)\b/.exec(s);
  if (acheteVend && (actif || (nb && riche)) ) { const vente = /vend|retir|repris/.test(acheteVend[1]), d = [...s.matchAll(/xm(\d+)x/g)].map((y) => R[+y[1]]), unite = /\bxm\d+x (?:l |la |le |par |chaque |piece|l unite)\s?(?:une?|part|action|unite|piece)?/.test(s), n = nomActif(t, actif); if (n && (actif || trouverActifs({ nom: n }, E).length)) return fini(A("actif-mouvement", { nom: n, sens: vente ? "vente" : "achat", ...(nb ? { quantite: nb.valeur } : {}), ...(d[0] ? (unite ? { prix: d[0].centimes } : { ...sommes(d[0]), ...(nb && nb.valeur !== 1 && !/\b(?:pour|total|tout)\b/.test(s) ? { flou: true } : {}) }) : {}) })); }
  // ----- un solde
  if (mont && !a(new RegExp(`\\b(?:${PREVOI}|loyer percu)\\b`))) {
    const q = { ...t }, P = precisions(q, R, E, maintenant), c = compteDit(P), sien = P.some((p) => p.sien), dec = a(/\b(?:decouvert|dans le rouge|a decouvert|negatif)\b/), sig = (y) => ({ ...sommes(y), ...(dec ? { montant: -Math.abs(y.centimes) } : {}) }), nbM = (s.match(/xm\d+x/g) || []).length;
    if (actif && a(/\b(?:j ai|il y a|y a|on a|est a|vaut|valent|reste)\b/) && !fait) return patrimoine();
    const seul = c && !etiquette(oter({ ...q }, /x[a-z]\d+x|\b(?:j ai|il y a|y a|il reste|dessus|dedans|soldes?|euros?|et|maintenant|aussi)\b/g)); // rien que des comptes et des sommes
    if (nbM === 1 && a(/\b(?:je suis|on est) (?:a )?xm\d+x/) && !X.liste) return fini(A("solde", sig(mont)));
    const etatDuCompte = a(/\b(?:il (?:y a|me reste|nous reste)|y a|j ai|on a|je suis|on est|me reste|reste)\b/) && !fait && !a(/\b(?:paye|depense|achete|recu|touche|gagne|pris|donne|retire|rembourse)\w*\b/);
    if (dec && nbM === 1) return fini(A("solde", { ...(c ? { compte: c } : {}), ...sig(mont) }));
    if ((a(/\bsoldes?\b/) || X.sujet === "comptes" || (etatDuCompte && (c || sien)) || (seul && !DIT.plus.test(` ${s}`)) || compteEst(t, m, E)) && !X.liste) { const L = soldes(t, R, m, E); if (L.length) return fini(...L); if (nbM === 1) return fini(A("solde", { ...(c ? { compte: c } : {}), ...sig(mont) })); }
  }

  // ----- le patrimoine
  function patrimoine() {
    const d = [...s.matchAll(/xm(\d+)x/g)].map((y) => R[+y[1]]), n = nomActif(t, actif || livret); if (nb && /^(?:bitcoins?|btc|ethereums?|eth|parts?|actions?|onces?|pieces?|grammes?|titres?)$/.test(nb.unite)) return fini(A("actif-mettre", { nom: n, quantite: nb.valeur, ...(d[0] ? { montant: d[0].centimes } : {}) })); return fini(A("actif-mettre", { nom: n, ...sommes(d[0]) }));
  }
  if (actif && (mont || nb) && (DIT.plus.test(` ${s}`) || DIT.met.test(` ${s}`) || DIT.change.test(` ${s}`) || !X.liste)) return patrimoine();
  if (riche && actif && !mont && (DIT.ouvre.test(` ${s}`) || a(/\bfiche\b/))) return fini(A("actif-fiche", { nom: nomActif(t, actif) }));

  // ----- corriger ou noter une dépense faite
  if (a(/\b(?:derniere depense|dernier achat)\b/) && (mont || DIT.change.test(` ${s}`) || DIT.met.test(` ${s}`) || a(/\brang\w*\b/))) { const vers = !mont && texteApres(/\b(?:en|dans|vers|sur)\b/); return fini(A("depense-corriger", { ...(mont ? sommes(mont) : {}), ...(vers ? { poste: vers } : {}) })); }
  const rendu = a(/\b(?:rembourse\w*|rendu)\b/) && a(/\b(?:m a|m ont|nous a|on m a|j ai (?:ete|eu))\b/), autrui = a(/\b(?:il|elle|ils|elles|mon (?:frere|pere|fils|ami|pote|copain|mari|voisin|patron|conjoint|compagnon)|ma (?:soeur|mere|fille|amie|copine|femme|voisine|conjointe|compagne))\b.*\b(?:a|ont) (?:paye|depense|achete|pris|mis)\b/) || E.personnes.some((p) => !p.commun && nu(p.nom).length > 2 && new RegExp(`\\b${nu(p.nom)} a (?:paye|depense|achete|pris)`).test(s));
  const depense = a(/\b(?:j ai|on a|j avais|je viens d[e ]?|on vient d[e ]?|nous avons) ?(?:deja |encore |aussi |re)?(?:paye\w*|depense\w*|achete\w*|claque\w*|pris|prendre|fait|laisse|donne|debourse|regle|mis|payer|depenser|acheter|prete|perdu|retire)\b|\b(?:une |ma |la |nouvelle )depense (?:de|a|chez)?\s?xm|\bdepense (?:faite|de xm|du jour)|\bje paye? (?:la|a l instant)\b|^paye xm|\bca m a coute\b|\bfait les courses\b/) || rendu || autrui || (/\bchez\b/.test(s) && mont && !a(/\b(?:abonnement|forfait|assurance|je suis|tous les)\b/) && !DIT.change.test(` ${s}`)) || (P0(t, R, E, maintenant).some((p) => p.date) && mont && !a(/\b(?:recu|gagne|touche)\b/));
  if (depense && mont && !futur && !X.liste) return faites(rendu, autrui);
  if (depense && !mont && !futur && !X.liste) { const n = texteApres(/\b(?:paye\w*|depense\w*|achete\w*|pris|fait|regle|regler)\b/); return n ? fini(A("depense-noter", { note: n })) : null; }
  function faites(rembourse, doute) {
    const q = { ...t }, P = precisions(q, R, E, maintenant); oter(q, /\b(?:j ai|on a|j avais|je viens d[e ]?|on vient d[e ]?|nous avons|(?:il|elle|on|ils) m(?:e)? ?(?:a|ont)|m a|m ont|ma femme a|mon mari a|elle a|il a|ca m a coute|coute|(?:une |ma |la )?(?:nouvelle )?depenses? (?:de|a|chez)?|deja|paye\w*|depense|achete\w*|claque\w*|pris|prendre|fait|laisse|donne|debourse|regle|prete|perdu|retire|rembourse\w*|rendu|acheter|payer|depenser)\b/g); for (const p of E.personnes) if (doute && nu(p.nom).length > 2) oter(q, new RegExp(`\\b${nu(p.nom)}\\b`));
    const { L, reste } = lignes(q, R, P); const seul = !L.length && reste.length === 1 && /^xm/.test(reste[0]) && mont; if (seul) return fini(A("depense-noter", { ...sommes(mont), ...(rembourse ? { rembourse: true } : {}), ...choisi(P) })); if (L.some((l) => !l.x)) { const u = L.filter((l) => l.x); if (!u.length) return null; }
    // « j'ai payé 600 de loyer » : c'est une charge du mois, pas une dépense à part
    for (const l of L) if (nu(l.nom) === "boulanger" && a(/\b(?:le|au|du|mon|un) boulanger\b/)) l.nom = "Boulangerie";
    const F = L.map((l) => { const charge = !rembourse && trouverLignes(l.nom, m, ["charges"]).find((y) => y.sur), r = reconnaitre(l.nom); if (l.x && (charge || (r?.exact && r.liste === "charges" && !r.garde && !trouverLignes(l.nom, m, ["depenses"]).length))) return A("ligne-mettre", { liste: "charges", nom: l.nom, ...(charge ? { id: charge.x.id } : {}), ...sommes(l.x), passee: true, ...choisi([l.p], ["compte", "jour"]) }); return A("depense-noter", { ...sommes(l.x), note: l.nom, ...(rembourse ? { rembourse: true } : {}), ...(a(/\b(?:prete|donne|perdu|rendu)\b/) ? { demander: true } : {}), ...choisi([l.p]) }); }); // « prêté 100 euros à Paul » : Paul n'est pas la boulangerie
    return { actions: F, resteDit: reste, doute };
  }

  // ----- ouvrir le dialogue, ou un écran
  const quoi = sujet(s);
  if (!mont && quoi && (DIT.rempli.test(` ${s}`) || (a(/\b(?:fai(?:s|re|sons)|on (?:fait|attaque|commence)|occupe toi|commence\w*|liste\w*|dicte\w*)\b/)) || (DIT.plus.test(` ${s}`) && a(/\b(?:mes|des|les|nos)\b/)) || (DIT.met.test(` ${s}`) && a(/\b(?:mes|les)\b/)))) return { ...demande(DEMANDE[quoi], [], quoi), ouvre: quoi };
  if (!mont && (DIT.plus.test(` ${s}`) || DIT.met.test(` ${s}`)) && a(/\b(?:une|un|d autres?|des)\b.*\b(?:charges?(?: fixes?)?|depenses?(?: prevues?)?|revenus?)$/)) return a(/\bdepense$/) ? fini(A("aller", { ecran: "noter" })) : { ...demande(DEMANDE[quoi], [], quoi), ouvre: quoi };
  if (!mont && DIT.rempli.test(` ${s}`) && /\bmois\b/.test(s)) return { ...demande(DEMANDE.comptes, [], "comptes"), ouvre: "comptes" };
  if (!mont && (DIT.ouvre.test(` ${s}`) || a(/^(?:mes |mon |ma |les |le |la |l )?[a-z]+(?: [a-z]+)?$/) || a(/\bimport\w*\b/))) { const e = ecranDit(s); if (e) return fini(A("aller", { ecran: e })); }
  if (!mont && a(/\b(?:met\w*|remet\w*|zero)\b.*\bzero\b/) && a(/\b(?:reste|autres|vides?|postes)\b/)) return fini(A("depenses-zero"));

  // ----- « charge : », « mes revenus » dits seuls : le sujet des mots qui suivent
  if (!mont && quoi && a(/^(?:(?:mes|mon|les|pour|en|cote|niveau|et|la|ma)\s)*(?:charges?|revenus?|depenses?|budgets?|comptes?)(?: fixes?| prevues?| attendue?s?| du mois)?$/)) return { ...demande(DEMANDE[quoi], [], quoi), ouvre: quoi };

  // ----- des lignes : charges, dépenses prévues, revenus
  const q = { ...t }, P = precisions(q, R, E, maintenant), gagne = a(/\b(?:je|on|j) (?:gagne\w*|touche\w*|recois|percois|suis paye\w*|ai (?:recu|touche|gagne|eu))\b/), paye = a(/\b(?:je|on|nous) (?:paye?\w*|paie\w*|rembourse\w*|donne)\b/), dite = X.liste || (gagne ? "revenus" : null) || (a(/\b(?:charges? (?:fixes?|de|pour)|nouvelles? charges?|comme charges?|en charges?|(?:une|la) charge)\b/) ? "charges" : a(/\brevenus?\b/) ? "revenus" : a(/\b(?:budgets?|enveloppes?|depenses? prevues?|poste)\b/) || DIT.prevoi.test(` ${s}`) ? "depenses" : null);
  oter(q, /\b(?:et non(?: pas)?|et pas|pas|au lieu d[eu]?|plutot que|contre|avant c etait|c etait) xm\d+x/g); oter(q, /\b(?:(?:vient d|a|ont|est|sont) )?(?:augmente\w*|baisse\w*|change|diminue\w*)\b(?= .*xm)|\b(?:il|elle|ils|elles) (?:est|sont|passe\w*|fait|coute\w*)(?: a| maintenant| desormais)*(?= +xm)/g);
  oter(q, /\b(?:je|on|nous|j) (?:gagne\w*|touche\w*|recois|percois|suis paye\w*|ai (?:recu|touche|gagne|eu)|paye?\w*|paie\w*|donne|prevois|depense)\b/g); if (dite) oter(q, dite === "charges" ? /\b(?:(?:mes|les|la|une|ma|nouvelles?|comme|en|dans) )*charges?(?: fixes?)?(?= (?!copro|de copro)|\s*[:,]|\s*$)/g : dite === "revenus" ? /\b(?:(?:mes|les|un|mon|nouveaux?|comme|en|dans) )*revenus?(?: du mois)?\b(?! locatif)/g : /\b(?:(?:mes|les|la|une|ma|un|mon|le|comme|en|dans|de) )*(?:depenses?(?: prevues?| du mois| attendues?)?|budgets?|enveloppes?|postes?)\b/g);
  const cote2 = DIT.plus.test(` ${s}`) ? "plus" : DIT.met.test(` ${s}`) || DIT.change.test(` ${s}`) ? "met" : "";
  if (!mont) { oter(q, PARASITES); // changer le jour, le compte, sans montant : « le loyer passe le 5 »
    const { L } = lignes(q, R, P), n = L.length === 1 ? L[0].nom : etiquette(q), l = n && trouverLignes(n, m, X.liste && LIGNES.has(X.liste) ? [X.liste] : undefined), c = choisi(P, ["compte", "jour", "passee", "unefois"]); if (l?.length && Object.keys(c).length) return fini(A("ligne-mettre", { nom: n, ...(l.length === 1 && l[0].sur ? { id: l[0].x.id, liste: l[0].l } : {}), ...c })); if (n && (cote2 || dite) && (reconnaitre(n) || dite) && n.split(" ").length < 6 && !sujet(nu(n))) return fini(...L.map((y) => A("ligne-mettre", { ...(dite && LIGNES.has(dite) ? { liste: dite } : {}), nom: y.nom, ...choisi([y.p], ["compte", "jour", "passee", "unefois"]) }))); return null;
  }
  oter(q, PARASITES); const { L, reste } = lignes(q, R, P); if (gagne) { // « je gagne 1800 et ma femme 1500 »
    const k = reste.findIndex((y) => /^xm\d+x$/.test(y)), qui = (n) => /^(?:femme|mari|copain|copine|conjointe?|compagnon|compagne)$/.test(nu(n)) || E.personnes.some((p) => !p.commun && nu(p.nom) === nu(n)); if (k >= 0 && (!L.length || L.every((l) => qui(l.nom)))) { L.unshift({ nom: "Salaire", x: R[+/\d+/.exec(reste[k])[0]], i: 0, apres: true, p: L.length ? {} : Object.assign({}, ...P.map(({ i, f, ...y }) => y)) }); reste.splice(k, 1); }
    for (const l of L) if (qui(l.nom)) l.nom = /^(?:femme|copine|conjointe|compagne)$/.test(nu(l.nom)) ? `Salaire de ma ${nu(l.nom)}` : /^(?:mari|copain|conjoint|compagnon)$/.test(nu(l.nom)) ? `Salaire de mon ${nu(l.nom)}` : `Salaire de ${l.nom}`; } if (!L.length) return reste.length ? { actions: [], resteDit: reste } : null;
  const F = [], Q = []; let doute = futur || hypo;
  for (const l of L) {
    const r0 = reconnaitre(l.nom), deja = trouverLignes(l.nom, m), ou = LIGNES.has(dite) ? dite : null; let liste = ou; if (ou && r0?.exact && r0.liste && r0.liste !== ou && !reconnaitre(l.nom, ou) && (r0.liste === "revenus" || ou === "revenus") && !gagne) { liste = r0.liste; doute = true; }
    const base = { ...(liste ? { liste } : {}), nom: l.nom, ...sommes(l.x), ...choisi([l.p], ["compte", "jour", "passee", "unefois"]) }; if (l.x?.moins) base.montant = l.x.centimes; if (l.doute || l.redite) base.doute = true;
    if (l.p.rythme && l.x) { const c = Math.round(l.x.centimes * l.p.rythme); if (l.p.rythme < 1) { Q.push(demande(`« ${l.nom} », ${dire(l.x.centimes)} ${l.p.dit} : je le compte comment ?`, [{ texte: `${dire(c)} chaque mois`, actions: [A("ligne-mettre", { ...base, montant: c })] }, { texte: `${dire(l.x.centimes)} ce mois-ci seulement`, actions: [A("ligne-mettre", { ...base, unefois: true })] }])); } else Q.push(demande(`« ${l.nom} », ${dire(l.x.centimes)} ${l.p.dit} : ça fait environ ${dire(Math.round(c / 100) * 100)} par mois. Je note ça ?`, [{ texte: `Oui, ${dire(Math.round(c / 100) * 100)}`, actions: [A("ligne-mettre", { ...base, montant: Math.round(c / 100) * 100 })] }])); continue; }
    const poste = !liste && (deja.length ? deja.every((y) => y.l === "depenses") : r0?.liste === "depenses");
    if (!liste && !deja.length && r0?.liste === "charges" && l.apres && m.genere && !paye && l.x && reconnaitre(l.nom, "depenses")?.exact) { Q.push(demande(`${dire(l.x.centimes)} pour « ${l.nom} » : déjà payé, ou une charge qui revient chaque mois ?`, [{ texte: "Déjà payé", actions: [A("depense-noter", { ...sommes(l.x), note: l.nom, ...choisi([l.p]) })] }, { texte: "Une charge qui revient", actions: [A("ligne-mettre", { ...base, liste: "charges" })] }])); continue; }
    if (poste && m.genere && l.x) { const faite = A("depense-noter", { ...sommes(l.x), note: l.nom, ...choisi([l.p]) }), prevue = A("ligne-mettre", { ...base, liste: "depenses" }); if (!l.apres && cote2 === "met" && !futur) F.push(prevue); else if (cote2 === "plus" && !futur) F.push(faite); else Q.push(demande(`${dire(l.x.centimes)} pour « ${l.nom} » : c’est déjà payé, ou c’est ce que tu prévois pour le mois ?`, [{ texte: "Déjà payé", actions: [faite] }, { texte: "Prévu pour le mois", actions: [prevue] }])); continue; }
    if (!liste && !deja.length && !r0 && (l.apres || cote2 === "") && !paye && l.x) { Q.push(demande(`${dire(l.x.centimes)} pour « ${l.nom} », c’est quoi pour toi ?`, [{ texte: "Une dépense déjà faite", actions: [A("depense-noter", { ...sommes(l.x), note: l.nom, ...choisi([l.p]) })] }, { texte: "Une charge qui revient", actions: [A("ligne-mettre", { ...base, liste: "charges" })] }, { texte: "Une dépense prévue", actions: [A("ligne-mettre", { ...base, liste: "depenses" })] }, { texte: "Un revenu", actions: [A("ligne-mettre", { ...base, liste: "revenus" })] }])); continue; }
    F.push(A("ligne-mettre", base));
  }
  // « électricité 80 et gaz 40 » : deux lignes de la même famille, chacune garde son nom
  for (const x of F) { const r1 = x.nom === "ligne-mettre" && reconnaitre(x.args.nom, x.args.liste), y = r1?.exact && F.find((z) => z !== x && z.nom === x.nom && nu(z.args.nom) !== nu(x.args.nom) && reconnaitre(z.args.nom, z.args.liste)?.sorte === r1.sorte); if (y) x.args.jumeau = y.args.jumeau = true; }
  return { actions: F, question: Q[0]?.question || null, resteDit: [...reste, ...Q.slice(1).map((y) => y.question.texte)], doute };
}
const LIGNES = new Set(["charges", "depenses", "revenus"]);
const choisi = (P, cles = ["compte", "jour", "date"]) => { const r = {}; for (const p of P) for (const k of cles) if (p?.[k] !== undefined) r[k] = k === "jour" ? p.jour.jour : p[k]; return r; };
const couperNoms = (t) => { const L = []; let i = 0; for (const x of [...t.s.matchAll(/[,;.]+|\s(?:et|puis|ainsi que)(?=\s)/g), { index: t.s.length, 0: "" }]) { L.push(couper(t, i, x.index)); i = x.index + x[0].length; } return L; };
const P0 = (t, R, E, d) => precisions({ ...t }, R, E, d), precisions2 = (t, R, E, d) => { precisions(t, R, E, d); return t; };
// Le nom d'un placement : celui de la classe, avec ce que la personne a précisé (« ETF Monde »).
function nomActif(t, b) { const s = oter({ ...t }, /x[a-z]\d+x|\b(?:j ai|on a|il y a|y a|deja|achete\w*|vendu\w*|verse\w*|mis|place\w*|investi\w*|retire\w*|vire\w*|transfere\w*|depose\w*|fait|un virement|valent|vaut|est|a|sur|dans|dessus|je viens de?|parts?|actions?(?= (?:de|d|du)\b)|montant|valeur|solde|aujourd hui|hier|maintenant|pour|depuis.*|piece|chacune?|euros?|de cote|en plus|aussi)\b/g), n = etiquette({ b: s.b.replace(/\s+/g, " "), s: s.s.replace(/\s+/g, " ") }); return !b ? n : bien(n)?.classe === b.classe && n.split(" ").length <= 5 ? n : b.nom; }
const ECRAN = [["importer", /\bimport\w*\b|\breleves?\b/], ["patrimoine", /\bpatrimoine\b/], ["simuler", /\bsimul\w*\b/], ["placer", /\b(?:placer|repartition|ou mettre mon epargne|epargne)\b/], ["charges", /\bcharges?\b/], ["depenses", /\bdepenses? prevues?\b|\bbudgets?\b/], ["revenus", /\brevenus?\b/], ["matelas", /\bmatelas\b/], ["soldes", /\bmettre a jour (?:mes )?soldes?\b|\bsoldes?\b/], ["comptes", /\bcomptes?\b/], ["categories", /\bcategories?\b/], ["historique", /\bhistorique\b|\bmes mois\b/], ["salon", /\bsalon\b|\bcommunaute\b|\bforum\b/], ["aide", /\baide\b|\bfaq\b/], ["reglages", /\breglages?\b|\bparametres?\b|\bpreferences\b/], ["abonnement", /\babonnement\b/], ["parcours", /\bparcours\b/], ["plan", /\bplan\b|\bversements\b/], ["mois", /\bmois\b|\baccueil\b|\bbilan\b/], ["noter", /\bnoter une depense\b/]];
const ecranDit = (s) => ECRAN.find(([, r]) => r.test(s))?.[0] ?? null;
// « le compte joint est à 300 », « compte courant 1250 » : la phrase commence par un compte.
const compteEst = (t, m, E) => { const x = /^[\s,]*(?:(?:mets?|met|note|change|passe|actualise|mets a jour) )?(?:sur )?(?:le |mon |notre |ton )?(compte(?: [a-z]+){0,4}?)(?:\s*(?:c est|est|a|as|=|:|il y a|j ai|passe a)(?=[\sx]))*\s*xm\d+x/.exec(t.s.replace(/\s+/g, " ")); return !!x && !/\b(?:prevoi|ajoute|avec)\b/.test(t.s) && (nu(x[1]) === "compte" || trouverComptes(x[1], m, E).length > 0 || /^compte (?:courant|joint|commun|perso)/.test(x[1])); };
// Plusieurs soldes dans une phrase : « 300 sur le joint et 1200 sur le perso », « joint 300 perso 1200 ».
function soldes(t, R, m, E) {
  const s = t.s.replace(/\s+/g, " "), M = [...s.matchAll(/xm(\d+)x/g)], L = [], nom = (x) => { const W = nu(x).split(" ").filter(Boolean); let mieux = null; for (let i = 0; i < W.length; i++) for (let j = Math.min(W.length, i + 4); j > i; j--) { const n = W.slice(i, j).join(" "); if (/^(?:compte|comptes|le|la|mon|sur|et|j|ai|il|y|a|de|du)$/.test(n) || /^(?:sur|et|a|il|j) | (?:sur|et|a|il|j)$/.test(n)) continue; const C = trouverComptes(n, m, E); if (C.length && (!mieux || C.length < mieux.C.length || (C.length === mieux.C.length && j - i > mieux.n))) mieux = { C, n: j - i, dit: n }; } return mieux ? (mieux.C.length === 1 ? mieux.C[0].id : mieux.dit) : null; };
  if (!M.length) return L; const avant = nom(s.slice(0, M[0].index)), bout = (k) => s.slice(k ? M[k - 1].index + M[k - 1][0].length : 0, k < M.length ? M[k].index : s.length);
  M.forEach((x, k) => { const c = nom(avant ? bout(k) : bout(k + 1)); if (c || M.length === 1) L.push(A("solde", { ...(c ? { compte: c } : {}), ...sommes(R[+x[1]]) })); }); return M.length > 1 && L.length < M.length ? [] : L;
}

// --- la phrase entière ----------------------------------------------------------------------------------------------------------------------
const VIDES = new Set("a ai alors apres as au aussi aux avec bien bon c ca car ce ces cet cette ci comme d dans de deja des dessus donc du elle elles en encore est et etait euro euros fait faut fixe fixes ici il ils j je mien mienne peux peut dois doit vais va veut voudrais jour l la le les leur lui m ma mais maintenant me mes meme moi mois mon n ne nos notre nous on ont ou oui par pas pour qu que qui quoi s sa se ses si son sont sur t ta te tes toi ton tous tout toute toutes tu un une vers veux y tant tellement vraiment juste petit petite plus somme montant total cote niveau truc chose nouvelle nouveau prevu prevue prevus attendu attendue charges charge depense depenses revenu revenus compte comptes budget".split(" "));
const CONNUS = new RegExp(`^(?:${VERBE}|x[a-z]\\d+x|${PASSE}|combien|reste\\w*|gagne|touche|recois|paye\\w*|paie|achete\\w*|vendu\\w*|viens|vient|verse|mis|chez|appelle|fait|semaine|demain|cette|dernier|derniere|prochain|suivant|precedent|solde|soldes|courant|joint|commun|virement\\w*|epargne|propose\\w*|parts?|monde|matelas|cote|patrimoine|vaut|montants?|chiffres|mode|theme|sombre|clair|voix|son|hier|matin|soir|midi|annee|an|ans|mensuel\\w*|venir|encore|seulement|exceptionnel\\w*|rembourse\\w*|emprunte?|interets?|objectif|atteindre|avoir|cout\\w*|dire|jamais|descendre|sous|envoi\\w*|ecri\\w*|messages?|mail|equipe|support|suis|pendant|fais|dis|donne|sais|savoir|personne|femme|mari|tomber|passer|partir|prevues?|attendue?s?|rouge|decouvert)$`);
const args = (L) => L.flatMap((a) => Object.values(a.args || {}).flat()).filter((x) => typeof x === "string").join(" ");
export function comprendre(phrase, contexte = {}) {
  phrase = redire(avantFin(phrase) ?? phrase); const E = contexte.E, maintenant = contexte.maintenant ? new Date(contexte.maintenant) : new Date(), rien = (o = {}) => ({ actions: [], question: null, reste: String(phrase ?? "").trim(), sur: 0, ...o }); if (!E || !String(phrase ?? "").trim()) return rien();
  const { t, rep: R } = jetons(phrase); if (!E.mois[E.courant]) return rien(); for (const re of POLI) oter(t, re); for (let k = 0; k < 3; k++) oter(t, DEBUT); if (vide(t)) return rien();
  t.s = t.s.replace(/\b(ma|la|une|de|sa)(\s+)paye\b/g, "$1$2paie"); // la paye, pas « payer »
  const X = { R, E, maintenant, liste: LIGNES.has(contexte.dialogue) ? contexte.dialogue : null, sujet: contexte.dialogue || null };
  // Une phrase peut porter plusieurs demandes : on coupe devant chaque nouveau verbe.
  const bords = [[0, 0]]; for (const x of t.s.matchAll(new RegExp(`(?:[.;\\n:?]+|,|\\s(?:et|puis|ensuite|apres|mais)(?=\\s))(\\s*(?:(?:et|puis|ensuite|apres|aussi|tu|moi)\\s+)*)(?=(?:${VERBE}|j ai|je|on a|il me|mon salaire|mes (?:charges|revenus|depenses|comptes))\\b)|[;\\n?]+|\\.(?=\\s)`, "g"))) bords.push([x.index, x.index + x[0].length]); bords.push([t.s.length]);
  let C = bords.slice(0, -1).map(([, a], i) => couper(t, a, bords[i + 1][0])).filter((c) => !vide(c)); if (/^\s*(?:et )?si /.test(t.s) || /\b(?:renomm|simul)/.test(t.s)) C = [t]; const F = [], reste = []; let question = null, doute = false, ouvre = null, rienDit = null, vus = 0;
  // Deux points et virgules : « remplis mes charges : loyer 600 » garde le sujet pour la suite.
  for (let c of C) {
    const d = /^(.*?\b(?:charges?(?: fixes?)?|revenus?(?: du mois)?|depenses?(?: prevues?| attendues?| du mois)?)\b)\s*[:,=]\s*(.*\bx?m?.*)$/.exec(c.s), morceaux = d && DIT.rempli.test(` ${nu(d[1])}`) && !/xm\d/.test(d[1]) ? [couper(c, 0, d[1].length), couper(c, c.s.length - d[2].length)] : [c];
    // « remplis mes charges loyer 600 box 25 » sans ponctuation
    const e = morceaux.length < 2 && /^(.*?\b(?:charges?(?: fixes?)?|revenus?(?: du mois| de ce mois)?|depenses?(?: prevues?| attendues?| du mois)?)\b)(\s+(?=.*xm\d).*)$/.exec(c.s); if (e && DIT.rempli.test(` ${nu(e[1])}`) && !/xm\d/.test(e[1])) morceaux.splice(0, 1, couper(c, 0, e[1].length), couper(c, e[1].length));
    for (const b of morceaux) {
      let r = clause(b, X); if ([...(r?.actions || []), ...(r?.question?.choix || []).flatMap((c) => c.actions || [])].some((a) => a.nom === "ligne-mettre" && PASUNNOM.test(` ${nu(a.args.nom)} `))) r = null; const mots = nu(b.s).split(" ").filter((w) => w && !VIDES.has(w)); if (!r) { if (mots.length) reste.push(b.b.trim()); continue; } vus++; if (r.rien) { rienDit = r.rien; reste.push(b.b.trim()); continue; }
      if (r.ouvre) { ouvre = r; X.liste = LIGNES.has(r.ouvre) ? r.ouvre : null; X.sujet = r.ouvre; continue; } if (r.question && !question) question = r.question; doute ||= !!r.doute; F.push(...r.actions); if (r.resteDit?.length) reste.push(...r.resteDit);
      if (r.actions.length && !r.resteDit) { const dit = nu(args(r.actions)), oublie = mots.filter((w) => !CONNUS.test(w) && !` ${dit} `.includes(` ${w} `) && !E.personnes.some((p) => nu(p.nom) === w) && !reconnaitre(w)); if (oublie.length) reste.push(oublie.join(" ")); }
    }
  }
  if (rienDit && !F.length) return rien({ rien: rienDit }); if (rienDit) return rien({ rien: rienDit });
  if (ouvre && !F.length && !question) return { actions: [], question: ouvre.question, reste: reste.join(" ").trim(), sur: reste.length ? 0.6 : 1 };
  const R2 = reste.map((x) => remettre(x, R)).filter(Boolean), n = nu(R2.join(" ")).split(" ").filter((w) => w && !VIDES.has(w)).length;
  // « mets 50 » : la somme est claire, il manque à quoi elle sert.
  if (!F.length && !question && !contexte.dialogue && R.length === 1 && /^xm\d+x$/.test(nu(t.s.replace(new RegExp(`\\b(?:${PLUS}|${MET}|${PREVOI})\\b`, "g"), " ")).split(" ").filter((w) => w && !VIDES.has(w)).join(" "))) return { actions: [A("ligne-mettre", sommes(R[0]))], question: null, reste: "", sur: 1 };
  if (!F.length && !question) return rien({ reste: R2.join(", ") || String(phrase).trim() });
  const incertain = F.some((a) => a.args.doute); return { actions: F, question, reste: R2.join(", "), sur: Math.max(0.1, Math.round((1 - Math.min(0.8, n * 0.2) - (doute || incertain ? 0.35 : 0)) * 100) / 100) };
}
// Un bout de phrase n'est pas un nom de charge : mieux vaut dire qu'on n'a pas compris.
const PASUNNOM = / (?:que|qu|soit|tu|vous|je|me|si|comme|pourquoi|comment|demande|pourrais|pourrait|faudrait|voudrais|etait|serait) |^(?: \S+){8,}/;
/** « oui », « c'est tout », « non » : ce que la personne répond à Pépite. */
export function reponse(phrase) {
  const s = nu(phrase).replace(/\b(?:euh+|pepite|merci|stp|s il te plait)\b/g, " ").replace(/\s+/g, " ").trim().replace(/^(?:(?:alors|ben|bah|bon) )+(?=.)/, "");
  if (/^(?:oui(?: oui)*|ouais?|ok|okay|d accord|vas y|c est (?:bon|ca|parfait|exact|juste)|parfait|exact(?:ement)?|je confirme|confirme|valide|note(?: (?:le|la|les|ca|tout))?|tu peux noter|go|impec\w*|nickel|top|super|bien sur|yes|si)(?: (?:oui|ok|c est (?:bon|ca|parfait)|note\w*(?: (?:ca|tout|le|les))?|vas y|parfait|valide|tu peux noter|nickel|merci))*$/.test(s)) return "oui";
  if (/^(?:non|nan|nope|non non|surtout pas|laisse(?: tomber)?|annule(?: tout)?|stop|oublie|pas ca|c est pas (?:ca|bon)|arrete|rien)(?: (?:merci|laisse tomber|annule|c est pas ca|oublie))*$/.test(s)) return /annule|laisse|oublie|stop|arrete/.test(s) ? "annuler" : "non";
  if (new RegExp(`^(?:(?:non|voila|bon|ben|et|la|donc|je crois(?: que)?|je pense(?: que)?) )*(?:${FINI})(?: (?:voila|${FINI}|pour (?:moi|l instant|le moment|ce mois(?: ci)?|aujourd hui)))*$|^voila(?: tout)?$`).test(s)) return "tout"; return null;
}
const FINI = "(?:c est|ce sera|ca sera) (?:tout|fini|termine|bon)|(?:j ai|on a) (?:tout )?(?:fini|termine|dit)|fini|termine|rien d autre|plus rien|stop|(?:il )?(?:n )?y a (?:plus rien|rien d autre|plus)";
/** « loyer 600, box 25 et c'est tout » : la phrase sans sa fin. null si elle ne se termine pas ainsi. */
export const avantFin = (phrase) => { const x = /^(.*?[\p{L}\d€].*?)[\s,;.]+(?:et |puis |voil[àa],? |ben |bon )*(?:c['’ ]?est (?:tout|fini|termin[ée])|ce sera tout|[çc]a sera tout|j['’ ]?ai (?:tout )?fini|voil[àa](?: c['’ ]?est)? tout)[\s.!]*$/iu.exec(String(phrase ?? "")); return x && !/(?:^|\s)(?:pas|que|quand|si|non|voil[àa]|bon|ben)\s*$/i.test(x[1]) ? x[1] : null; };
