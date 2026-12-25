// Deuxième semaine d'essais, lot 2 : un compte bien nommé, « déjà payé », « pour les enfants », une paye à l'heure, un jour d'arrivée demandé.
// semaine22(phrase, E) -> { reponse: { texte } | actions | redit }, ou null. Le moindre doute rend null. Rien n'est écrit ici.
import { parcours, moisReel, auj } from "../etat.js";
import { eur as ecrire } from "../ui.js";
import { nu, propre, reconnaitre } from "./mots.js";
import { montants, sans } from "./nombres.js";
import { trouverLignes } from "./actions.js";
import { memePaye } from "./paye.js";

const eur = (c) => ecrire(c, { clair: true }), A = (nom, args = {}) => ({ nom, args }), mois = (E) => E?.mois?.[E.courant];
const DEVANT = "(?:(?:et|mais|alors|ok|bon|dis|dis moi|pepite|du coup|donc|euh|la|normalement|est ce que|tu sais si|c est vrai que|au fait) )*", N = "\\d+(?: \\d{1,3})*(?: ?(?:euros?|e|balles))?";

/* --- « ajd » et « ce matin », devant une dépense --- */
const AJD = /(?<![\p{L}\d'’])(?:ajd|ajrd|ajdh|aujd|aujrd|ojd|ojdui|ojourd['’ ]?hui|aujourdhui|aujourdui|aujoud['’ ]?hui|auj)(?![\p{L}\d'’])/giu;
const DEBUT = /^(\s*(?:(?:bon|alors|et|euh|tiens)[\s,]+)*)(?:aujourd['’ ]?hui|ce\s+matin|ce\s+midi|ce\s+soir)[\s,:]+(?=(?:j['’ ]?\s*ai|on\s+a)\s+(?:re)?(?:pris|pay[ée]?|achet[ée]|mang[ée]|bu|d[ée]pens[ée]|command[ée]|claqu[ée]|l[âa]ch[ée])(?!\p{L}))/iu;
const ACCENTS = { cafe: "café", cafes: "cafés", pates: "pâtes", gateau: "gâteau", gateaux: "gâteaux", gouter: "goûter", gouters: "goûters", cinema: "cinéma", epicerie: "épicerie", legumes: "légumes", medicaments: "médicaments", vetements: "vêtements", eponges: "éponges", piqure: "piqûre" }, SANS = new RegExp(`(?<![\\p{L}\\d'’])(?:${Object.keys(ACCENTS).join("|")})(?![\\p{L}\\d])`, "gu");
/** « ajd jai pris un kebab 7 euros » : le mot « aujourd'hui » n'est jamais un nom, et une dépense sans date est déjà celle du jour. */
export function abreger(phrase, E) {
  const p = phrase.replace(AJD, "aujourd’hui").replace(/^(\s*aujourd’hui[\s,]+)jai(?=\s)/iu, "$1j’ai"); if (/\?|(?<!\p{L})(?:combien|cb|cmb|quoi)(?!\p{L})/iu.test(p) || montants(p).length < 1 || E?.courant !== moisReel()) return p;
  return p.replace(DEBUT, "$1").replace(SANS, (w) => ACCENTS[w]);
}

/* --- une paye à l'heure --- */
const HEURES = "(\\d{1,3})(?: ?h(?:eures?)? ?(\\d{2})(?!\\d)| ?h(?:eures?)?(?: et (demie?|quart))?|[.,](\\d{1,2}) ?h(?:eures?)?)(?![a-z0-9])", TAUX = "(\\d{1,3}(?:[.,]\\d{1,2})?) ?(?:€|euros?|e|balles)?(?![a-z0-9.,])(?: (?:brut|net))?", LHEURE = " ?(?:(?:de|par|a) ?l heure|l heure|par heure|(?:de|/|par) ?h(?:eure)?(?![a-z])|/ ?heure)", CHAQUE = "(?: (?:par|la|chaque|le) (?:jour|semaine|mois))?";
const TACHE = "(?:babysitting|baby sitting|menage|garde|cours|service|extras?|taf|travail|boulot|mission|jardinage|soutien|aide|repassage)", AVANT = `(?:(?:je|j|on|ai|jai|suis|si|et|bosse|bossais|bosser|travaille|travailler|taffe|fais|fait|bossent|payee?s?|pour|avec|du|de|des|ce mois(?: ci)?|cette semaine|hier|aujourd hui|calcule|combien|ca|sa|cb|cmb|dis|dis moi|alors|bon|c est|gagne|touche|environ|encore|a|${TACHE}) )*`;
const BOUTH = "(?: (?:brut|net|sup|supp|supplementaires?|en tout|au total|(?:par|la|cette) semaine|(?:par|ce|le|au) mois(?: ci)?|(?:par|la) journee|par jour|aujourd hui|ca|sa|cela|me|m|je|il|va|vais|vont|fait|fera|ferait|faire|font|donne|donnera|rapporte|gagne|gagner|touche|toucher|recois|recevoir|combien|cb|cmb|conbien|quoi|ma paye|ma paie|mon salaire|donc|du coup|stp|svp|merci|a la fin))*$";
const H1 = new RegExp(`^${AVANT}${HEURES}((?: (?:sup|supp|supplementaires?|(?:de |d )${TACHE}))?)${CHAQUE} (?:a |x |\\* |payee?s? (?:a )?|pour |au taux de |fois )?${TAUX}(${LHEURE})?${BOUTH}`), H2 = new RegExp(`^${AVANT}${TAUX}(${LHEURE})(?: (?:brut|net))?(?: (?:pour|fois|x|et|je fais|je bosse|je travaille|pendant|sur))* ${HEURES}()${CHAQUE}${BOUTH}`), H3 = new RegExp(`^(?:(?:je|j|on|me|suis|gagne|touche|bosse|travaille|payee?|paye|paie|est|mon|taux|horaire|de|a|c est) )*${TAUX}(${LHEURE})(?: (?:brut|net))?$`);
const lit = (x) => Math.round(parseFloat(x.replace(",", ".")) * 100);
/** « 12h à 11,88 de l'heure, ça fait combien ? » : une multiplication, et rien n'est noté. */
function heures(phrase) {
  const s = sans(phrase).replace(/[’']/g, " ").replace(/[?!;:]|,(?!\d)|\.(?!\d)/g, " ").replace(/\s+/g, " ").trim(); if (!/\d ?h|\bheure\b/.test(s)) return null; const z = H3.exec(s); if (z) return { reponse: { texte: `${eur(lit(z[1]))} de l’heure, c’est compris. Dis-moi combien d’heures, par exemple « 12h à ${z[1].replace(".", ",")} euros, ça fait combien ? », et je calcule. Je n’ai rien noté.` } };
  let x = H1.exec(s); if (!x) { const y = H2.exec(s); if (!y) return null; x = [null, y[3], y[4], y[5], y[6], y[7], y[1], y[2]]; }
  const [, h, min, part, dec, , taux, lh] = x, pose = /\b(?:combien|cb|cmb|conbien|quoi|calcule)\b/.test(s), sup = /\bsupp?(?:lementaires?)?\b/.test(s); if ((!lh && !sup && !pose) || (min && +min > 59)) return null;
  const m = +h * 60 + (min ? +min : part ? (part === "quart" ? 15 : 30) : dec ? Math.round(parseFloat(`0.${dec}`) * 60) : 0), c = lit(taux), t = Math.round((m * c) / 60); if (!m || !c || m > 400 * 60 || (!lh && c > 20000)) return null;
  const dure = `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`, fois = /\bpar (?:jour|journee)\b/.test(s) ? " par jour" : /\b(?:par|la) semaine\b/.test(s) ? " par semaine" : "", an = fois === " par semaine" && /\bmois\b/.test(s) && m <= 60 * 60;
  return { reponse: { texte: `${dure} à ${eur(c)}${fois} : ${eur(t)}.${an ? ` Sur un mois, en moyenne ${eur(Math.round((t * 52) / 12))}, en comptant 52 semaines sur 12 mois.` : ""}${/\bnet\b/.test(s) ? "" : " Si c’est du brut, il en arrivera moins sur ton compte."} Je n’ai rien noté.` } };
}

/* --- le jour d'une paye, demandé --- */
const JOUR = "(?:demain|apres demain|ce soir|aujourd hui|bientot|cette semaine|la semaine prochaine|ce week end|(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: prochain)?|le (?:\\d{1,2}|1er)|(?:dans )?\\d jours?)", TOMBE = new RegExp(`^${DEVANT}((?:mon|ma|mes|le|la|les|l) )([a-z]{3,16}(?: [a-z]{3,16})?)(?: (?:il|elle|ca|ils|elles))? (?:(?:va|vont|doit|doivent|devrait|est cense|est censee) )?(?:etre )?(?:tombe|arrive|rentre|part|passe|verse)(?:e|ee|es|ees|nt|r)? (?:bien |normalement |c est )?${JOUR}(?: (?:c est (?:ca|bien ca)|hein|non|ou pas|normalement|ou quoi|deja|nan))*$`), VERSE = new RegExp(`^${DEVANT}((?:mon|ma|mes|le|la|les|l) )([a-z]{3,16}(?: [a-z]{3,16})?) (?:est|sont|sera|seront) (?:bien )?(?:versee?s?|la|prelevee?s?|vire|viree) ${JOUR}$`);
const SEMAINE = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], SUITE = / (?:il|elle|ca|ils|elles|est|sont|sera|va|vont|doit|doivent|devrait)$/;
/** « Demain », « vendredi » : la date de ce jour-là, ou null. */
function leJourDit(s) { const d = new Date(`${auj()}T12:00`), k = /\bapres demain\b/.test(s) ? 2 : /\bdemain\b/.test(s) ? 1 : /\baujourd hui\b|\bce soir\b/.test(s) ? 0 : SEMAINE.findIndex((w) => new RegExp(`\\b${w}\\b`).test(s)) - d.getDay(); if (!/demain|aujourd hui|ce soir/.test(s)) { if (!SEMAINE.some((w) => s.includes(w))) return null; d.setDate(d.getDate() + ((k + 7) % 7 || 7)); } else d.setDate(d.getDate() + k); return d; }
// « Ma paye tombe quand ? », sans « elle » : une ligne qui a un jour noté répond par ce jour.
const QUAND2 = new RegExp(`^${DEVANT}((?:mon|ma|mes|le|la|les|l) )([a-z]{3,16}(?: [a-z]{3,16})?) (?:tombe|arrive|rentre|part|passe)(?:nt)? quand$`);
/** « Ma paye tombe demain ? » : la même question que « ma paye tombe quand ? ». Sans question, c'est une annonce : le jour est noté. */
function tombe(s, phrase, E) {
  const s1 = s.replace(/ ou (?:pas|non|quoi)$/, ""), demande = /\?/.test(phrase) || s1 !== s || /\b(?:est ce que|tu sais si|hein|nan|c est (?:ca|bien ca))\b/.test(s), q = QUAND2.exec(s1), x = q || TOMBE.exec(s1) || VERSE.exec(s1); if (!x || (q && SUITE.test(x[2])) || /\b(?:pas|plus|jamais|retard)\b/.test(s1)) return null;
  const nom = x[2].replace(SUITE, ""), T = ["revenus", "charges"].flatMap((l) => mois(E)[l].map((y) => ({ l, x: y }))), L = trouverLignes(/^(?:paye|paie)$/.test(nom) ? "salaire" : nom, mois(E), ["revenus", "charges"]).filter((y) => y.sur), P = memePaye(nom, T); if (L.length !== 1 && P.length !== 1) return null;
  if (q || demande) return (q || (!P.length && /\ble (?:\d|1er)/.test(s1))) && !(L[0] || P[0]).x.jour ? null : { redit: `${x[1]}${nom} elle tombe quand ?`, demande: true }; const d = !/\b(?:devrait|doit|cense)\b/.test(s1) && (L[0] || P[0]).l === "revenus" && leJourDit(s1); return d ? { redit: `${x[1]}${nom} arrive le ${d.getDate() === 1 ? "1er" : d.getDate()} ${d.toLocaleDateString("fr-FR", { month: "long" })}`, demande: true } : null;
}

/* --- « je mets 50 de côté, ça passe ? » --- */
const METS = "(?:je|j|on) (?:(?:me |en )?(?:mets?|mettais|mettrais|garde|gardais|veux mettre|voudrais mettre|vais mettre|pense mettre|peux mettre))(?: (?:juste|seulement|plutot|genre|disons|encore))*", MET50 = `(?:${METS} ${N}(?: (?:de cote|a gauche|sur mon epargne|en epargne))|(?:je|j|on) (?:epargne|epargnais|economise) ${N})`, PASSE = "(?:ca passe|ca le fait|ca va|c(?: est)? bon|c(?: est)? ok|ok|c est possible|possible|c est jouable|jouable|c est faisable|c est trop|je tiens|ca rentre|je peux|il me reste (?:quoi|combien)|ca craint|t en penses quoi|t en dis quoi|c est raisonnable|tranquille)", QUAND = "(?: (?:ce mois(?: ci)?|la|maintenant|tout de suite|aujourd hui|quand meme|ou pas|ou c est trop|pour moi|encore))*";
const CAPASSE = new RegExp(`^${DEVANT}(?:si )?${MET50}${QUAND} (?:est ce que |tu crois que |que )?${PASSE}${QUAND}$|^${DEVANT}${PASSE}${QUAND} si ${MET50}${QUAND}$`);
function capasse(s, phrase) { const M = montants(phrase); if (parcours() === "budget" || M.length !== 1 || !(M[0].centimes > 0) || !CAPASSE.test(s) || (!/\?/.test(phrase) && !/\bca (?:passe|le fait|rentre)\b/.test(s))) return null; return { actions: [A("lire", { quoi: "epargne", voulu: M[0].centimes })] }; }

/* --- « chips 2,30 déjà payé » --- */
const SOMME = "(\\d+(?:[.,]\\d{1,2})?)\\s*(?:€|euros?|e|balles)?", DEJA = "(?:c['’ ]?\\s*est\\s+)?(?:(?:d[ée]j[àa]|bien)\\s+(?=payer\\s*$)payer|(?:(?:d[ée]j[àa]|bien)\\s+)?(?:pay|r[ée]gl|achet)[ée]e?s?)(?:\\s+(?:hier|ce\\s+matin|ce\\s+midi|aujourd['’ ]?hui|d[ée]j[àa]))?";
const PAYE1 = new RegExp(`^\\s*(\\p{L}.*?)\\s+(?:[àa]\\s+|pour\\s+|:\\s*)?${SOMME}[\\s,]+${DEJA}[\\s.!]*$`, "iu"), PAYE2 = new RegExp(`^\\s*(\\p{L}.*?)[\\s,]+${DEJA}\\s+(?:[àa]\\s+|:\\s*)?${SOMME}[\\s.!]*$`, "iu"), PAYE3 = new RegExp(`^\\s*(?:d[ée]j[àa]|bien)\\s+(?:pay|r[ée]gl)[ée]e?s?\\s+(?:(?:le|la|les|du|de\\s+la|des)\\s+)?(\\p{L}.*?)\\s+(?:[àa]\\s+)?${SOMME}[\\s.!]*$`, "iu");
const LOURD = /\b(?:factures?|loyers?|abonnements?|abos?|assurances?|credits?|prets?|impots?|taxes?|prelevements?|cotisations?|mensualites?|forfaits?|echeances?|salaires?|payes?|paies?|charges?|virements?|pensions?|pas|plus|combien|si|je|j|on|tu|il|elle|ai|a|est|budget|prevu\w*|prevoi\w*|mets?|ajoute\w*|note\w*|moitie|reste|remboursee?s?|part|acompte|avance|deja|encore|toujours|sera|bientot|demain)\b/;
const FIN_DEJA = new RegExp(`[\\s,]+(?:tout\\s+(?:est\\s+)?|les\\s+deux\\s+)?${DEJA}[\\s.!]*$`, "iu"), UNE = new RegExp(`^\\s*(\\p{L}[^\\d]*?)\\s+(?:[àa]\\s+)?${SOMME}\\s*$`, "iu");
/** Ce nom n'est ni une charge ni un revenu, d'ici ou d'ailleurs. */
const simple = (n, E) => { const k = reconnaitre(n); return !(!n || /\d/.test(n) || n.split(" ").length > 6 || LOURD.test(n) || k?.vague || (k && k.liste !== "depenses") || trouverLignes(n, mois(E), ["charges", "revenus"]).length); };
// « Ma paye 1150 euros », « je paye 600 » : ici, « paye » ne dit pas que c'est déjà payé.
const NOM_PAYE = /\b(?:je|j|tu|il|elle|on|nous|vous|ils|elles|le|la|les|l|me|te|se|ma|ta|sa|une|cette|notre|votre|leur|de|fiche|bonne|grosse|petite|premiere|derniere|prochaine|ai|as|a|avons|avez|ont) (?:paye|paie|regle|achete)s?\b/;
/** Elle dit que c'est payé : une dépense faite, sauf si ce nom est celui d'une charge ou d'un revenu. */
function dejaPaye(phrase, E) {
  if (/\?/.test(phrase) || NOM_PAYE.test(nu(phrase))) return null; const M = montants(phrase); if (M.length > 1) { const tete = FIN_DEJA.test(phrase) && phrase.replace(FIN_DEJA, ""), L = tete ? tete.split(/\s*,\s+|\s+et\s+/iu).map((y) => UNE.exec(y)) : []; return L.length === M.length && L.every((y) => y && simple(nu(y[1]), E)) ? { redit: `j’ai payé ${tete.trim()}` } : null; }
  const x = PAYE1.exec(phrase) || PAYE2.exec(phrase) || PAYE3.exec(phrase); if (!x) return null; const n = nu(x[1]).replace(/^(?:hier|ce matin|ce midi) /, ""); if (!simple(n, E)) return null;
  const quand = /\b(?:hier|ce matin|ce midi)\b/.exec(nu(phrase))?.[0]; return { redit: `${quand ? `${quand} ` : ""}j’ai payé ${x[2]} euros de ${x[1].replace(/^\s*(?:hier|ce\s+matin|ce\s+midi)\s+/iu, "").trim()}` };
}

/** Appelé par services/cerveau.js, après quotidien(). brute : la phrase telle qu'elle est écrite, avec ses heures (« 8h30 »), que phrases.js enlève. */
export function semaine22(phrase, E, brute = phrase) {
  const s = nu(phrase); if (!s || s.length > 140 || !mois(E)) return null;
  return heures(brute) || tombe(s, phrase, E) || capasse(s, phrase) || dejaPaye(phrase, E);
}

/* --- « 8 euros de livres pour les enfants » --- */
const ENFANTS = /^(?:enfants?|gosses?|gamins?|gamines?|mioches?|momes?|petits|kids|marmots?|loulous)$/, POUR = /^(.*?\S)\s+(?:pour|des|aux?)\s+(?:(?:les?|la|l['’]|mes|mon|ma|nos|notre)\s*)?([\p{L}][\p{L}'’ -]{2,24})$/iu;
/** Le poste dit après « pour », quand rien d'autre ne le donne : { poste, note } ou null. Un seul poste de ce nom, sinon elle demande. */
export function pourPoste(note, m) {
  const x = POUR.exec(String(note || "").trim()); if (!x) return null; const qui = nu(x[2]), L = m.depenses.filter((d) => !d.fin && (nu(d.nom) === qui || (ENFANTS.test(qui) && /\benfants?\b/.test(nu(d.nom))))); return L.length === 1 && nu(x[1]) !== nu(L[0].nom) ? { poste: L[0].id, note: propre(x[1]) } : null;
}

/* --- « prépare janvier », à « je prépare janvier ? » --- */
const PREPARE = /^(?:(?:oui|ouais|ok|okay|d accord|dac|vas y|vazy|allez|allez y|go|bah|ben|bon|stp|bien sur|carrement|tu peux|peux tu|il faut|je veux que tu|alors|et) )*(?:me |le |la )?(?:prepar(?:e|es|er|ez)|cree[rsz]?|ouvre|ouvrir|fais|faire|lance[rsz]?|genere[rsz]?)(?: (?:le|la|moi|ca|donc|deja|bien))*(?: (?:mois )?(?:de |d )?(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?: (\d{4}))?| mois(?: prochain)?)?(?: (?:avec (?:ca|ce montant|la prime|le montant|ca dedans)(?: dedans)?|alors|stp|svp|merci|du coup|maintenant|quand meme))*$/;
/** Le bouton « Préparer janvier » qu'elle vient d'écrire à sa façon : le texte du choix, ou null. Un autre mois n'est pas un oui. */
export function ouiPrepare(phrase, q) {
  const s = nu(phrase), L = (q?.choix || []).filter((c) => /^(?:oui )?preparer /.test(nu(c.texte))); if (L.length !== 1 || nu(L[0].texte) === s) return null; const x = PREPARE.exec(s); if (!x || !(x[1] || /\bprepar/.test(s))) return null; const dit = nu(L[0].texte); return !x[1] || (dit.includes(x[1]) && (!x[2] || !/\d{4}/.test(dit) || dit.includes(x[2]))) ? L[0].texte : null;
}

/* --- le nom d'un compte, dit et compris --- */
/** Les mots des comptes que ces gestes visent : « vers lydia » n'est pas un mot perdu. */
export function motsDesComptes(actions, E) {
  const C = new Set(actions.flatMap((a) => [a.args?.compte, a.args?.de, a.args?.vers]).filter(Boolean)); return new Set((mois(E)?.comptes || []).filter((c) => C.has(c.id)).flatMap((c) => nu(c.nom).split(" ")));
}
