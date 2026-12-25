// Des tournures sur les placements, redites comme le reste de Pépite les lit déjà. tourner(phrase, E) -> la phrase, redite ou telle quelle.
// Mêmes noms, mêmes nombres : rien n'est ajouté. La garde (prudence.js) juge toujours la phrase d'origine.
import { nu, reconnaitre } from "./mots.js";
import { connu } from "./titres-connus.js";
import { citer } from "./placements.js";
import { place } from "./prudence.js";
import { classeDe, aParts } from "../calculs/mouvements.js";

const r = (t, f = "iu") => new RegExp(t, f), FIN = "(?!\\p{L})", DEB = "(?<!\\p{L})";
const NB = "(?:\\d{1,3}(?:[ \\u00a0\\u202f.]\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d+)?)", DEVISE = `\\s*(?:€|euros?${FIN}|balles${FIN}|e${FIN}|k€?${FIN})`, SOMME = `${NB}(?:${DEVISE})?`;
const enEuros = (x) => (/[€a-z]\s*$/i.test(x) ? x.trim() : `${x.trim()} euros`);

// « 5 millions d'euros » : le nombre en chiffres, sans le « d' » qui coupait la lecture.
const FOIS = { mille: 1e3, million: 1e6, milliard: 1e9 }, GRAND = r(`${DEB}(\\d+(?:[.,]\\d+)?|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\\s+(mille|million|milliard)s?\\s+d(?:['’ ]\\s*|(?=e))(?:€|euros?)${FIN}`, "giu"), LETTRES = ["", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];
const grands = (p) => p.replace(GRAND, (x, n, u) => { const v = /\d/.test(n) ? parseFloat(n.replace(",", ".")) : LETTRES.indexOf(n.toLowerCase().replace("une", "un")); return `${Math.round(v * FOIS[u.toLowerCase()])} euros`; });

// « sur mon compte titre », « sur mon cto » : jamais le compte courant.
const cto = (p) => p.replace(r(`${DEB}comptes?[\\s-]+titres?${FIN}`, "giu"), "compte-titres").replace(r(`(?<=${DEB}(?:mon|le|notre|un|au|du)\\s)cto${FIN}`, "giu"), "compte-titres");

// « jai 2 nvidia », « jai acheté 10 airbus a 145 euros » : un nombre collé au nom d'une société, ce sont des actions. Un nom qui se vend aussi en magasin prend sa majuscule : Pépite demande.
const MAGASIN = /^(?:orange|carrefour|casino|michelin|renault|peugeot|citroen|tesla|ferrari|bmw|mercedes\w*|volkswagen|porsche|toyota|ford|nike|adidas|puma|danone|coca\w*|pepsi\w*|bic|sony|nintendo|samsung|xiaomi|hermes|disney|netflix|starbucks|mcdonald\w*|mcdo|heineken|visa|seb|fnac|legrand|garmin|logitech|hp|dell|intel|deliveroo|uber|airbnb|spotify|total|free|engie|edf|accor|vinci|rexel|thales|gap|target|ralph lauren|levis?|crocs|amazon|apple|google|microsoft|meta|axa|allianz|generali|bnp\w*(?: \w+)?|societe generale|credit agricole|bouygues\w*|electronic arts|sodexo|air france\w*|ryanair|easyjet|fdj|louis vuitton|chanel|dior|gucci|loreal|l oreal|nestle|unilever|colgate\w*|henkel|ubisoft|amundi)$/, BOURSE = r(`${DEB}(?:compte-titres|pea|bourse|portefeuille)${FIN}`);
const MOTNB = "(?:\\d+(?:[.,]\\d+)?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|vingt|trente|cinquante|cent)", COMBIEN = r(`((?:^\\s*|${DEB}(?:j['’ ]?\\s*(?:ai|en\\s+ai)|jai|g|on\\s+a|je\\s+poss[èe]de|je\\s+d[ée]tiens|ajoute[rsz]?|rajoute[rsz]?|note[rsz]?|mets?|(?:achats?|ventes?)(?:\\s+de)?|r?achet[ée]e?s?|r?acheter|(?:re)?vendue?s?|(?:re)?vendre|pris|prendre|et|,)\\s+)(?:moi\\s+|aussi\\s+|d[ée]j[àa]\\s+|encore\\s+)*(?:mes\\s+|les\\s+)?${MOTNB})\\s+(\\p{L}[\\p{L}&'’.-]*(?:\\s+(?!et${FIN})\\p{L}[\\p{L}&'’.-]*){0,2})`, "giu");
// « ajoute 2 Nvidia à 160 € sur mon compte-titres » : tout est dit, titre.js le lit déjà et demande si c'est le prix d'une seule.
const DITTOUT = r(`${DEB}(?:r?ajoute[rsz]?|note[rsz]?|mets?)${FIN}.*\\s[àa]\\s+\\d.*${DEB}(?:pea|compte-titres|per|assurance vie)${FIN}`);
const actions = (p) => DITTOUT.test(p) ? p : p.replace(COMBIEN, (x, avant, suite) => {
  const W = suite.split(/\s+/); for (let n = W.length; n; n--) { const dit = W.slice(0, n).join(" "), k = nu(dit), c = k.length > 2 && !/^(?:euros?|balles|actions?|parts?|titres?|etfs?|trackers?|fonds)\b/.test(k) ? connu(dit) : null; if (c?.genre !== "action" || c.approche || /^(?:de |d ).*/.test(k) && reconnaitre(k.replace(/^de? /, ""))?.liste === "depenses") continue; const reste = suite.slice(suite.indexOf(W[n - 1], W.slice(0, n - 1).join(" ").length) + W[n - 1].length); return MAGASIN.test(k) && !BOURSE.test(p) ? `${avant} ${c.nom}${reste}` : `${avant} actions ${dit}${reste}`; } return x;
});
// « une action airbus 3 parts » : trois actions, pas une.
const PARTSAPRES = r(`${DEB}(?:une?|1|des|l['’])\\s*(actions?|etf|tracker|crypto)\\s+(\\p{L}[\\p{L}&'’ -]{1,28}?)\\s*[,:;]?\\s+(?:par\\s+|x\\s*)?(${MOTNB})\\s+(?:parts?|actions?|titres?|unit[ée]s?)${FIN}`);
const LUNE = r(`(\\s(?:[àa]\\s+)?)(${NB}(?:${DEVISE}))(?!\\s*(?:l['’ ]\\s*une?|chacune?|pi[èe]ce|la part|l['’]action|en tout|au total))(?=[^\\d]*${DEB}(?:elle|il|qui|chacune?)\\s+(?:en\\s+)?(?:vaut|cote|est)(?!\\p{L}))`);
const parts = (p) => { const y = p.replace(PARTSAPRES, (x, quoi, nom, n) => (/^actions?$/i.test(quoi) ? `${n} actions ${nom}` : `${n} parts de ${nom}`)); return y === p ? p : y.replace(LUNE, "$1$2 l’une"); }; // « … elle vaut 150 » : on parle d'une seule

// « j'ai eu 24 euros de dividende » : reçus.
const EU = r(`^(\\s*(?:(?:et|alors|bon|aujourd['’ ]hui|hier|ce matin)[\\s,]+)*)(?:j['’ ]?\\s*ai|jai|g|on\\s+a)\\s+(?:bien\\s+|encore\\s+|aussi\\s+)*eue?s?\\s+(?=.*\\d)(?=.*${DEB}(?:dividendes?|coupons?|int[ée]r[êe]ts?|staking)${FIN})`);
const revenu = (p) => p.replace(EU, (x, a) => `${a}j’ai reçu `);

// « je vais mettre 100 € sur mon livret A » : de l'argent ajouté, jamais la nouvelle valeur de la ligne.
const MOI = "(?:(?:je|j|on)\\s+(?:vais|vas|va|veux|veut|voudrais|dois|doit|souhaite|compte)|j['’ ]?\\s*aimerais|(?:il\\s+)?faut\\s+que\\s+(?:je|j['’]|tu)|je\\s+(?:voudrais|veux)\\s+que\\s+tu)", METTRE = "(?:re)?(?:mettre|mettes?|ajouter?|ajoutes|rajouter?|verser?|verses|placer?|places?|d[ée]poser?)";
const VAIS = r(`^\\s*(?:(?:ok|bon|alors|donc|et|p[ée]pite)[\\s,]+)*${MOI}\\s+(?:y\\s+|bien\\s+|aussi\\s+|encore\\s+)*${METTRE}\\s+(${SOMME})\\s+(?:de\\s+plus\\s+|en\\s+plus\\s+)?(sur|dans|en|[àa]|au)\\s+(.+)$`);
const verse = (p, E) => { const x = VAIS.exec(p); return x && place(nu(x[3])) ? `mets ${enEuros(x[1])} ${x[2]} ${x[3]}` : p; };
// « mets 100 euros en bitcoin », « j'ai investi 300 euros en bitcoin » : un achat de 100 €, quand la ligne existe et se compte en parts ou en cours.
const DEDANS = r(`^\\s*(?:(?:(?:re)?mets?|ajoute[rsz]?|rajoute[rsz]?|place[rsz]?|investis|note[rsz]?|${MOI}\\s+(?:${METTRE}|investir))(?:\\s+moi)?|(?:j['’ ]?\\s*ai|jai|on\\s+a|je\\s+viens\\s+d['’e]?)\\s*(?:re|r)?(?:investie?s?|investir|mis|plac[ée]|ajout[ée]|rajout[ée]))\\s+(?:pour\\s+)?(${NB}(?:${DEVISE})|${NB}(?=\\s+en\\s))\\s+(?:de\\s+plus\\s+|en\\s+plus\\s+)?(?:en|d['’]|de|dans|sur)\\s*(.+)$`);
const marche = (x) => !classeDe(x).dette && (aParts(x) || ["bourse", "crypto", "metaux"].includes(classeDe(x).groupe) || ["scpi", "opci"].includes(x.classe));
const achete = (p, E) => { const x = DEDANS.exec(p); if (!x || /\d|par mois|chaque mois|tous les mois|(?<!\p{L})(?:plan|frais|commissions?|courtage|dividendes?|int[ée]r[êe]ts?|coupons?)(?!\p{L})/iu.test(x[2])) return p; const c = citer(x[2], E); return c.L.length === 1 && !c.porte && !c.reste && marche(c.L[0]) ? `j’ai acheté ${enEuros(x[1])} de ${x[2].replace(/^(?:l['’]\s*|le\s+|la\s+|mon\s+|ma\s+)/iu, "")}` : p; };
// « actualise mon livret A à 3100 »
const ACTUALISE = r(`^\\s*(?:actualise|r[ée][ée]value|rafra[iî]chis)[rsz]?\\s+(\\D{3,40}?)\\s+(?:[àa]|=|:)\\s*(${SOMME})\\s*[.!]*$`), actualise = (p) => p.replace(ACTUALISE, (x, q, n) => `mets ${q} à ${enEuros(n)}`);

// « mets le ldds à 1900 et le livret a à 6400 » : deux noms, deux sommes, chacun la sienne.
const LIVRETS = ["livret\\s*a", "ldds?", "lep", "livret\\s+jeune", "livret\\s+bleu", "livret\\s+bancaire", "pel", "cel", "pea", "per", "assurance[\\s-]+vie", "compte-titres"], MENUS = r(`^[\\s,;:.]*(?:(?:${["le", "la", "l", "les", "mon", "ma", "mes", "notre", "un", "une", "mets?", "met", "mettre", "passe", "change", "corrige", "note", "ajoute", "rajoute", "verse", "est", "sont", "a", "à", "de", "du", "en", "d", "sur", "dans", "au", "et", "puis", "aussi", "pour", "il", "y", "j", "je", "ai", "jai", "on", "mis", "vers[ée]e?s?", "plac[ée]e?s?", "d[ée]pos[ée]e?s?", "vir[ée]e?s?", "ajout[ée]e?s?", "retir[ée]e?s?", "sorti", "pris", "maintenant", "aujourd", "hui", "actuellement", "contient", "vaut", "stp", "merci", "ce", "mois", "ci", "matin", "hier"].join("|")})(?:$|[\\s,;:.'’=+-]+))*$`);
const MIS = /(?<!\p{L})(?:mis|vers[ée]|plac[ée]|d[ée]pos[ée]|vir[ée]|ajout[ée])(?!\p{L})/iu, RETIRE = /(?<!\p{L})(?:retir[ée]|sorti|pris)(?!\p{L})/iu;
function chacun(p, E) {
  if (/[?%]/.test(p) || p.length > 200) return p; const miens = E.actifs.filter((x) => !aParts(x) && nu(x.nom).length > 2 && !/\d/.test(x.nom)).map((x) => x.nom.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"));
  const T = [...p.matchAll(r(`${DEB}(?<nom>${[...miens, ...LIVRETS].join("|")})(?![\\p{L}\\d])|(?<![\\p{L}\\d])(?<somme>${SOMME})`, "giu"))], noms = T.filter((x) => x.groups.nom); if (noms.length < 2 || noms.length * 2 !== T.length || new Set(noms.map((x) => nu(x.groups.nom))).size !== noms.length) return p;
  const avant = !!T[0].groups.nom; if (T.some((x, i) => !!x.groups.nom !== (i % 2 ? !avant : avant))) return p; const vides = T.map((x, i) => p.slice(i ? T[i - 1].index + T[i - 1][0].length : 0, x.index)); if (![...vides, p.slice(T.at(-1).index + T.at(-1)[0].length)].every((x) => MENUS.test(x.trim()))) return p;
  let mode = "etat"; const L = []; for (let i = 0; i < T.length; i += 2) {
    const dit = vides[i] + (avant ? "" : ` ${vides[i + 1]}`), n = T[i + (avant ? 0 : 1)].groups.nom, s = enEuros(T[i + (avant ? 1 : 0)].groups.somme); if (RETIRE.test(dit)) mode = "sorti"; else if (MIS.test(dit)) mode = "mis"; else if (!i && !avant && /^\s*(?:mets?|ajoute|rajoute|verse|note)(?!\p{L})/iu.test(p)) mode = "ordre";
    L.push({ etat: `mets le ${n} à ${s}`, mis: `j’ai mis ${s} sur le ${n}`, sorti: `j’ai retiré ${s} du ${n}`, ordre: `mets ${s} sur le ${n}` }[mode]);
  }
  return L.join(", ");
}

// « ajoute un deuxième livret A » : la ligne se lit sans le rang, precautions.js retient qu'il s'agit d'une autre.
const RANG = r(`(${DEB}(?:r?ajoute[rsz]?|cr[ée]e[rz]?|mets?|mettre|note[rsz]?)\\s+(?:moi\\s+)?)(?:encore\\s+une?|une?\\s+(?:deuxi[èe]me|troisi[èe]me|seconde?|autre|nouve\\p{L}+|2(?:e|[èe]me)))\\s+(?=(?:${LIVRETS.join("|")})(?!\\p{L}))`), rang = (p) => p.replace(RANG, "$1un ");

// « 3 parts de scpi a 190 » : un achat dit sans « euros », pas une question sur les SCPI.
const SECHES = r(`^\\s*(${MOTNB}\\s+parts?\\s+(?:de\\s+|d['’]\\s*)?\\D{2,30}?\\s+[àa]\\s+${NB})\\s*[.!]*$`), seches = (p) => p.replace(SECHES, "$1 €");

// « le 3 février 2025, j'ai acheté 0,12 bitcoin » : la virgule ne coupe pas la date de son achat.
const DATEE = r(`^(\\s*(?:le\\s+)?(?:\\d{1,2}(?:er)?\\s+\\p{L}{3,9}\\.?(?:\\s+\\d{4})?|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?|en\\s+\\p{L}{3,9}\\s+\\d{4}))\\s*,\\s*(?=(?:j['’]?\\s?ai|on\\s+a|je\\s+viens\\s+d)\\P{L}*(?:r?achet|pris|vendu))`), datee = (p) => p.replace(DATEE, "$1 ");
export function tourner(phrase, E) {
  const p0 = String(phrase ?? ""); if (!E || p0.length > 240 || !/\d|million|milliard|mille|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quinze|vingt/i.test(p0)) return phrase;
  let p = parts(actions(cto(revenu(grands(p0))))); if (E.parcours === "patrimoine") p = chacun(achete(verse(actualise(rang(seches(datee(p)))), E), E), E); return p === p0 ? phrase : p.replace(/(?<!\p{L})jai(?!\p{L})/giu, "j’ai");
}
