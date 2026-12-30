// Reconnaître et cacher les données privées d'un texte (IBAN, carte, numéro de sécu, téléphone, mail, adresse). Sans le reste du garde-fou (moderation.js), bien plus lourd.
const INVISIBLES = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/g;

// Lettres d'autres alphabets qui imitent les nôtres (cyrillique, grec, quelques latines rares).
const SOSIES = new Map(Object.entries({
  а: "a", в: "b", с: "c", ԁ: "d", е: "e", ѐ: "e", ф: "f", ɡ: "g", һ: "h", н: "h", і: "i", ј: "j", к: "k", ӏ: "l", м: "m",
  п: "n", о: "o", р: "p", ԛ: "q", г: "r", ѕ: "s", т: "t", у: "y", ѵ: "v", ԝ: "w", х: "x", з: "3",
  α: "a", β: "b", ε: "e", η: "n", ι: "i", κ: "k", μ: "u", ν: "v", ο: "o", ρ: "p", ς: "s", σ: "o", τ: "t", υ: "u", χ: "x", γ: "y", ω: "w",
  ı: "i", ɑ: "a", ł: "l", ø: "o", đ: "d", ħ: "h", ŧ: "t", œ: "oe", æ: "ae", ß: "ss",
  "’": "'", "‘": "'", "ʼ": "'", "`": "'", "´": "'",
}));
const SOSIE = new RegExp(`[${[...SOSIES.keys()].join("")}]`, "gu");

/** Forme lisible : caractères invisibles retirés, variantes typographiques ramenées aux lettres normales. */
export function nettoyer(texte) {
  return String(texte ?? "").normalize("NFKC").replace(INVISIBLES, "").normalize("NFC");
}

/** Minuscules, sans accents, sans sosies. Sert aussi à la recherche dans la FAQ. */
export function normaliser(texte) {
  return nettoyer(texte).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(SOSIE, (c) => SOSIES.get(c));
}

const LONGUEUR_IBAN = { FR: 27, MC: 27, BE: 16, DE: 22, ES: 24, IT: 27, LU: 20, PT: 25, NL: 18, GB: 22, CH: 21, IE: 22, LT: 20, AT: 20, PL: 28, EE: 20, FI: 18, MT: 31, CY: 28, GR: 27, RO: 24, BG: 22, SE: 24, DK: 18, CZ: 24, HU: 28, SK: 24, SI: 19, HR: 21, LV: 21 };

/** Clé de contrôle d'un IBAN (norme : reste 1 modulo 97). */
function ibanValide(iban) {
  let reste = 0;
  for (const c of iban.slice(4) + iban.slice(0, 4)) {
    for (const chiffre of String(parseInt(c, 36))) reste = (reste * 10 + Number(chiffre)) % 97;
  }
  return reste === 1;
}

function trouverIban(brut) {
  for (const m of brut.matchAll(/(?<![A-Za-z0-9])([A-Za-z]{2})[ .-]?(\d{2})(?=[ .-]?[A-Za-z0-9])/g)) {
    const longueur = LONGUEUR_IBAN[m[1].toUpperCase()];
    if (!longueur) continue;
    const suite = brut.slice(m.index).match(/^(?:[A-Za-z0-9][ .-]?){15,34}/)?.[0] ?? "";
    const iban = suite.replace(/[ .-]/g, "").toUpperCase().slice(0, longueur);
    if (iban.length === longueur && ibanValide(iban)) {
      let vus = 0, fin = 0;
      while (vus < longueur) if (/[A-Za-z0-9]/.test(suite[fin++])) vus++;
      return suite.slice(0, fin);
    }
  }
  return null;
}

/** Clé de Luhn d'un numéro de carte bancaire. */
function luhnValide(chiffres) {
  let somme = 0;
  [...chiffres].reverse().forEach((c, i) => {
    const n = Number(c) * (i % 2 ? 2 : 1);
    somme += n > 9 ? n - 9 : n;
  });
  return somme % 10 === 0;
}

function trouverCarte(brut) {
  for (const m of brut.matchAll(/(?<!\d)(?:[2-6]\d{3}([ .-]?)\d{4}\1\d{4}\1\d{4}|3[47]\d{2}[ .-]?\d{6}[ .-]?\d{5})(?!\d)/g)) {
    if (luhnValide(m[0].replace(/\D/g, ""))) return m[0];
  }
  // « ma carte 4970 … » avec un chiffre faux reste un numéro de carte
  return brut.match(/\b(?:carte|cb|visa|mastercard)\b[^\d\n]{0,25}(\d{4}(?:[ .-]?\d{4}){3})(?!\d)/i)?.[1] ?? null;
}

/** Numéro de sécurité sociale : 13 chiffres et une clé. */
function trouverSecu(brut) {
  const nomme = brut.match(/\b(?:s[ée]cu(?:rit[ée] sociale)?|nir)\b[^\d\n]{0,20}([12](?:[ .]?\d){12,14})(?!\d)/i);
  if (nomme) return nomme[1];
  const m = brut.match(/(?<!\d)([12])[ .]?(\d{2})[ .]?(0[1-9]|1[0-2])[ .]?(\d{2}|2[AB])[ .]?(\d{3})[ .]?(\d{3})[ .]?(\d{2})(?!\d)/i);
  if (!m) return null;
  const corps = (m[1] + m[2] + m[3] + m[4].replace(/2a/i, "19").replace(/2b/i, "18") + m[5] + m[6]);
  return 97 - (Number(corps) % 97) === Number(m[7]) ? m[0] : null;
}

const MAIL = /(?<![\p{L}\p{N}._%+/-])[\p{L}\p{N}._%+-]+\s?(?:@|\(at\)|\[at\]|\s(?:arobase|chez)\s)\s?[\p{L}\p{N}-]+(?:(?:\.|\s?(?:\(dot\)|\[dot\]|\(point\)|\spoint\s)\s?)[\p{L}\p{N}-]+)*(?:\.|\s?(?:\(dot\)|\[dot\]|\(point\)|\spoint\s)\s?)[a-z]{2,}/giu;
const MAIL_MP = "contactmonpatrimoine1@gmail.com";
// « un compte chez Fortuneo.Ils sont bien » n'est pas une adresse ; « toto chez gmail point com » si.
const MESSAGERIES = /\schez\s+(?:gmail|hotmail|outlook|yahoo|orange|free|sfr|laposte|icloud|live|wanadoo|bbox|proton\w*|msn|aol|gmx|numericable|neuf)\b/i;
// « zéro six douze trente-quatre… » : un téléphone écrit en lettres.
const CHIFFRE = "(?:zero|une?|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingts?|trente|quarante|cinquante|soixante|cent|\\d{1,2})";
const EN_LETTRES = new RegExp(`\\bzero[ ,.-]+(?:une?|deux|trois|quatre|cinq|six|sept|neuf)(?:[ ,.-]+(?:et[ -])?${CHIFFRE}\\b){4,}`, "u");
// Numéros français, sauf 08 (services officiels) ; numéros étrangers avec indicatif.
const TELEPHONES = [
  /(?<![\d.,])(?:(?:\+|00) ?33 ?(?:\(0\) ?)?|0)[1-79](?:([ ./_-]?)\d{2})(?:\1\d{2}){3}(?![\d])/,
  /(?<![\d.,])0[67]\d{2}[ .-]?\d{3}[ .-]?\d{3}(?!\d)/,
  /(?<![\d.,])0([ ._-])[1-79](?:\1\d){8}(?!\d)/,
  /(?<!\d)(?:\+|00)[1-9]\d{0,2}(?:[ .-]?\d){8,12}(?!\d)(?! ?(?:€|euros?|%|k|points?|\$))/i,
];
const NUMEROS_PUBLICS = ["0153456200"]; // AMF Épargne Info Service
const VOIE = /(?<![\d.,])\d{1,4} ?(?:bis|ter|quater)?,? (?:rue|avenue|av\.?|boulevard|bd|bld|impasse|allee|chemin|quai|route|square|passage|lotissement|place|cours) (?!de parking|de bourse|du bitcoin|du cac)[a-z' -]{3,}/;

/** Un IBAN, une carte ou un numéro de sécurité sociale tapé dans la conversation : ce ne sont jamais des sommes. */
export const secret = (texte) => { const t = String(texte ?? ""); return trouverIban(t) ? "iban" : trouverCarte(t) ? "carte" : trouverSecu(t) ? "secu" : ""; };

/** Première donnée personnelle trouvée, ou null. */
export function trouverDonnee(brut) {
  for (const mail of brut.match(MAIL) ?? []) if (mail.toLowerCase() !== MAIL_MP && (!/\schez\s/i.test(mail) || MESSAGERIES.test(mail))) return mail;
  const numero = trouverIban(brut) ?? trouverCarte(brut) ?? trouverSecu(brut);
  if (numero) return numero;
  const chiffres = brut.replace(/(?<![\p{L}\p{N}])o(?=\d)/giu, "0"); // « o6 12 … »
  for (const re of TELEPHONES) {
    const m = chiffres.match(re);
    if (m && !NUMEROS_PUBLICS.includes(m[0].replace(/\D/g, ""))) return brut.slice(m.index, m.index + m[0].length);
  }
  const simple = normaliser(brut), lettres = simple.match(EN_LETTRES);
  if (lettres) return simple.length === brut.length ? brut.slice(lettres.index, lettres.index + lettres[0].length) : lettres[0];
  const voie = simple.match(VOIE);
  if (voie && (/(?<!\d)\d{5} [a-z]{3,}/.test(simple.slice(voie.index)) || /\b(?:j'habite|habite (?:au|a)|mon adresse|son adresse|son domicile|chez moi|passez? (?:chez|au))\b/.test(simple))) return voie[0];
  return null;
}

/** Un numéro ou une adresse étalés sur deux ou trois lignes. */
export function trouverDonneeCoupee(brut) {
  const lignes = brut.split("\n").filter((l) => l.trim());
  for (let i = 0; i < lignes.length - 1; i++) {
    const bloc = lignes.slice(i, i + 3).join(" ");
    const trouve = /\d/.test(bloc) && trouverDonnee(bloc);
    if (trouve) return trouve;
  }
  return null;
}

/** Remplace les données personnelles par « [masqué] » (journal du serveur, questions à Pépite). */
export function masquer(texte) {
  let t = nettoyer(texte);
  for (let i = 0, d; i < 20 && (d = trouverDonnee(t)); i++) {
    const position = t.indexOf(d);
    if (position < 0) break; // adresse trouvée dans la forme sans accents : on s'arrête là
    t = t.slice(0, position) + "[masqué]" + t.slice(position + d.length);
  }
  return t;
}
