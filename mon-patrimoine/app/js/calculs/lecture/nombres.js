// Montants et dates de tous les pays. Une valeur ambiguë est signalée, jamais tranchée en silence.
import { sansAccents } from "./texte.js";
const ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xe50]; // chiffres arabes, persans, hindi, bengalis, thaïs
export function normal(t) {
  let s = String(t ?? "").slice(0, 60); if (/^[\x20-\x7e]*$/.test(s)) return s.trim();
  s = s.normalize("NFKC").replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u061c]/g, "").replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef\u0e50-\u0e59]/g, (c) => { const n = c.charCodeAt(0); return String(n - ZEROS.find((z) => n >= z && n < z + 10)); });
  return s.replace(/[\u2010-\u2015\u2212\ufe58\ufe63\uff0d]/g, "-").replace(/[\u2018\u2019\u00b4\u0060\u066c]/g, "'").replace(/\u066b/g, ".").replace(/\s+/g, " ").trim();
}
export const ISO = new Set("AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HRK HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XOF XPF YER ZAR ZMW ZWL BTC ETH USDT USDC".split(" "));
export const SANS_CENTIMES = new Set("XOF XAF XPF JPY KRW CLP VND ISK PYG UGX RWF BIF DJF GNF KMF VUV IDR COP HUF LAK MGA IRR IQD LBP MMK KHR".split(" ")), TROIS_DECIMALES = new Set("TND BHD KWD OMR JOD LYD IQD".split(" "));
// Signes et noms courants. « $ », « ¥ » et « kr » désignent plusieurs monnaies : « ? » demande un indice de plus.
const SIGNES = { "€": "EUR", euros: "EUR", euro: "EUR", "£": "GBP", "us$": "USD", $us: "USD", "r$": "BRL", "ca$": "CAD", "c$": "CAD", "$ca": "CAD", "cad$": "CAD", "usd$": "USD", "a$": "AUD", "au$": "AUD", "nz$": "NZD", "hk$": "HKD", "s$": "SGD", "mx$": "MXN", "mex$": "MXN", $: "USD?", "¥": "JPY?", "円": "JPY", "元": "CNY", "人民币": "CNY", "₹": "INR", "rs.": "INR", rs: "INR", "₽": "RUB", "руб.": "RUB", "руб": "RUB", "р.": "RUB", "₺": "TRY", tl: "TRY", "zł": "PLN", zl: "PLN", "kč": "CZK", kc: "CZK", ft: "HUF", lei: "RON", leu: "RON", "лв.": "BGN", "лв": "BGN", "kr.": "SEK?", kr: "SEK?", "₴": "UAH", "грн": "UAH", "₪": "ILS", "₩": "KRW", "원": "KRW", "฿": "THB", "₫": "VND", "₦": "NGN", "₵": "GHS", "f cfa": "XOF", fcfa: "XOF", cfa: "XOF", dhs: "MAD", dh: "MAD", "د.م.": "MAD", "د.م": "MAD", "درهم": "MAD", da: "DZD", "د.ج": "DZD", "دج": "DZD", dt: "TND", "د.ت": "TND", "ر.س": "SAR", "fr.": "CHF", sfr: "CHF", rp: "IDR", rm: "MYR", "₱": "PHP", "s/": "PEN" };
export function deviseDe(t) { const s = normal(t).toLowerCase(); if (!s || s.length > 14) return null; const c = s.toUpperCase().replace(/[^A-Z]/g, ""); return ISO.has(c) && s.replace(/[^a-z]/g, "") === s.replace(/[\s.()[\]]/g, "") ? c : SIGNES[s] || null; }
const ech = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"), NOMS = [...Object.keys(SIGNES), "[a-z]{3}"].sort((a, b) => b.length - a.length).map((s) => (s === "[a-z]{3}" ? s : ech(s))).join("|");
const AVANT = new RegExp(`^(${NOMS}) ?(?=[-+(\\d.,])`, "i"), APRES = new RegExp(`(?<=[\\d.,)' +-])(${NOMS})$`, "i"), nomDevise = (x) => { const s = x.toLowerCase(), c = s.toUpperCase(); return SIGNES[s] || (ISO.has(c) ? c : null); };

// « 1 234,56 € » → { v: 1234560 (millièmes), dec: ",", … }. amb : « 1,234 » peut valoir 1 234 ou 1,234 ; seul le reste du fichier le dira.
// marque : -1 débit, +1 crédit écrits à côté du nombre (D/C, DR/CR, S/H).
export function montant(t, dec = null) {
  let s = normal(t); if (!s || s.length > 40 || !/\d/.test(s)) return null;
  let neg = false, dev = null, marque = 0, m;
  for (let i = 0; i < 6; i++) {
    const a = s;
    if ((m = s.match(/^(.*\d)[.,]-{1,2}$/))) s = m[1]; // « 1234,- »
    if ((m = s.match(/^\((.*)\)$/)) || (m = s.match(/^\((.*\d)\)(?= ?\D{1,5}$)/))) { neg = true; s = (m[1] + s.slice(m[0].length)).trim(); }
    if (/^[-+]/.test(s)) { if (s[0] === "-") neg = true; s = s.slice(1).trim(); } else if (/[-+]$/.test(s)) { if (s.endsWith("-")) neg = true; s = s.slice(0, -1).trim(); }
    if ((m = s.match(/^(dr|cr|db)\.? ?(?=[\d(-])/i)) || (m = s.match(/(?<=[\d.,) ])(dr|cr|db|d|c|s|h)\.?$/i))) { marque = /^[ch]/i.test(m[1]) ? 1 : -1; s = (m.index ? s.slice(0, m.index) : s.slice(m[0].length)).trim(); }
    if ((m = s.match(AVANT)) || (m = s.match(APRES))) { const d = nomDevise(m[1]); if (!d) return null; dev = d; s = (m.index ? s.slice(0, m.index) : s.slice(m[0].length)).trim(); }
    if (s === a) break;
  }
  if (!/^[\d.,][\d.,' ]*$/.test(s) || !/\d/.test(s)) return null;
  let groupe = false; if (/[ ']/.test(s)) { s = s.replace(/[ '](?=\d{3}(?!\d))/g, () => { groupe = true; return ""; }); if (/[ ']/.test(s)) return null; }
  const v = s.lastIndexOf(","), p = s.lastIndexOf("."); let sep = null, amb = false, milliers = null;
  if (v >= 0 && p >= 0) { sep = v > p ? "," : "."; milliers = sep === "," ? "." : ","; }
  else if (v >= 0 || p >= 0) {
    const c = v >= 0 ? "," : ".", n = s.split(c).length - 1, apres = s.length - s.lastIndexOf(c) - 1, avant = s.indexOf(c);
    if (n > 1) milliers = c;
    else if (apres === 3 && !groupe && avant > 0 && avant < 4 && s[0] !== "0") { if (!dec) { amb = true; milliers = c; } else if (dec === c) sep = c; else milliers = c; }
    else sep = c;
  }
  const [ent, frac = ""] = sep ? [s.slice(0, s.lastIndexOf(sep)), s.slice(s.lastIndexOf(sep) + 1)] : [s];
  if (milliers && !new RegExp(`^\\d{1,3}(?:\\${milliers}\\d{3})+$`).test(ent) && !(milliers === "," && /^\d{1,2}(?:,\d{2})*,\d{3}$/.test(ent)) && ent.includes(milliers)) return null; // 1,23,456 : écriture indienne
  const E = milliers ? ent.replaceAll(milliers, "") : ent; if (/\D/.test(E) || /\D/.test(frac) || E.length > 12 || (!sep && !milliers && /^0\d/.test(E))) return null;
  const mill = Math.round(+`${E || 0}${(frac + "0000").slice(0, 4)}` / 10); // quatre chiffres lus, arrondi au millième
  return { v: (marque ? (marque > 0 && !neg ? 1 : -1) : neg ? -1 : 1) * mill || 0, amb, dec: sep, decimales: frac.length, dev, marque, signe: neg };
}
// Séparateur décimal d'une colonne : ce que disent les valeurs qui ne laissent aucun doute.
export function separateur(M) { let v = 0, p = 0, a = 0; for (const m of M) if (m) { if (m.amb) a++; else if (m.dec === ",") v++; else if (m.dec === ".") p++; } return { dec: v > p ? "," : p > v ? "." : null, amb: a, conflit: v > 0 && p > 0 }; }

// --- dates ------------------------------------------------------------------------------------------
const MOIS = [
  "jan janv ene ian ιαν янв sty led tammi oca يناير جانفي gen", "feb fev febr fevr φεβ фев lut uno helmi sub فبراير فيفري", "mar mars marz maart mrt marc μαρ мар bre maalis مارس marzo marco martie", "apr avr abr απρ апр kwi dub huhti nis أبريل ابريل أفريل افريل", "may mai mag maj mei μαι мая май kve touko مايو ماي", "jun juin giu iun cze cervn cerven kesa haz ιουν июн يونيو جوان",
  "jul juil lug iul lip cervenec cervence heina tem ιουλ июл يوليو يوليوز جويلية", "aug aou aout ago sie srp elo agu αυγ авг أغسطس اغسطس أوت غشت", "sep sept set wrz zar syys eyl σεπ сен سبتمبر شتنبر szept", "oct okt ott out paz rij loka eki οκτ окт أكتوبر اكتوبر", "nov noi lis marras kas νοε ноя نوفمبر نونبر", "dec dez dic des gru pro joulu ara δεκ дек ديسمبر دجنبر",
].map((l) => l.split(" ").map((x) => sansAccents(x)));
export const moisDe = (mot) => { const w = sansAccents(mot); let bon = 0, long = 0; MOIS.forEach((L, i) => L.forEach((x) => { if (x.length > long && w.startsWith(x)) { long = x.length; bon = i + 1; } })); return bon; };
export const iso = (a, m, j) => { a = +a; m = +m; j = +j; if (a > 2450 && a < 2650) a -= 543; if (a < 1950 || a > 2150 || m < 1 || m > 12 || j < 1 || j > 31) return null; const d = new Date(Date.UTC(a, m - 1, j)); return d.getUTCMonth() === m - 1 ? `${a}-${String(m).padStart(2, "0")}-${String(j).padStart(2, "0")}` : null; };
const HEURE = /^[T\s,.-]{0,3}(?:(?:a|at|um|om|kl\.?|a las)\s)?(?:\d{1,2}[:h.]\d{2}(?:[:.m]\d{2}s?)?(?:[.,]\d{1,9})?)?\s?(?:[ap]\.?m\.?)?\s?(?:z|utc|gmt|cet|cest|est|edt|pst|pdt|bst|ist|jst)?\s?(?:[+-]\d{2}:?\d{2})?$/i;
const an = (x) => (x.length === 2 ? "20" + x : x);
// → { iso } sûre, { p: [a, b, c], court } dans un ordre à trouver, { jm: [j, m] } ou { p: [a, b] } sans année, ou null
export function morceaux(t) {
  let s = normal(t).slice(0, 40), m; if (!s || !/\d/.test(s)) return null;
  s = s.replace(/^(\p{L}{2,12})\.?,?\s+(?=\d)/u, (x, w) => (moisDe(w) && !/^\p{L}+\.?,?\s+\d{1,2}[-/.]\d/u.test(s) && !moisDe(/^\p{L}+\.?,?\s+\d{1,2}(?:er)?\.?\s+(\p{L}{3,})/u.exec(s)?.[1] || "") ? x : "")); // « lun. 22/12 », et « mar. 24 nov. » : un mardi, pas mars
  if ((m = s.match(/^(\d{4})[-/. ]\s?(\d{1,2})[-/. ]\s?(\d{1,2})\.?(?!\d)(.*)$/)) && HEURE.test(m[4])) { const i = iso(m[1], m[2], m[3]); return i && { iso: i }; }
  if ((m = s.match(/^(\d{1,2})\s?[-/. ']\s?(\d{1,2})\s?[-/. ']{1,2}\s?(\d{4}|\d{2}|(?<=')\d)(?!\d)(.*)$/)) && HEURE.test(m[4])) return { p: [m[1], m[2], m[3].length === 1 ? "0" + m[3] : m[3]], court: m[3].length < 4 };
  if ((m = s.match(/^(\d{8})(?!\d)(.*)$/)) && HEURE.test(m[2]) || (m = s.match(/^((?:19|20)\d{6})(\d{4,6})(?:[.[].*)?$/))) { const x = m[1], i = /^(19|20)/.test(x) && iso(x.slice(0, 4), x.slice(4, 6), x.slice(6)); return i ? { iso: i } : { p: [x.slice(0, 2), x.slice(2, 4), x.slice(4)], court: false }; }
  if ((m = s.match(/^(?:(\d{4})|(令和|平成|r|h) ?(\d{1,2}))\s?[年.년/-]\s?(\d{1,2})\s?[月.월/-]\s?(\d{1,2})\s?[日일]?\s?(.*)$/i)) && HEURE.test(m[6])) { const i = iso(m[1] || (/令和|r/i.test(m[2]) ? 2018 : 1988) + +m[3], m[4], m[5]); return i && { iso: i }; }
  if ((m = s.match(/^(\d{1,2})\s?[月월]\s?(\d{1,2})\s?[日일]$/))) return { jm: [m[2], m[1]] };
  if ((m = s.match(/^(\d{1,2})(?:er|st|nd|rd|th|º|\.)?[\s\-/.]{0,3}(?:de\s|d'\s?)?(\p{L}{3,12})\.?(?:[\s\-/.,']{0,3}(?:de\s|del\s)?(\d{4}|\d{2})(?!\d)(.*))?$/u)) && (!m[4] || HEURE.test(m[4]))) { const M = moisDe(m[2]); if (!M) return null; if (!m[3]) return { jm: [m[1], M] }; const i = iso(an(m[3]), M, m[1]); return i && { iso: i }; }
  if ((m = s.match(/^(\p{L}{3,12})\.?[\s-](\d{1,2})(?:st|nd|rd|th)?(?:,?[\s-]{1,2}(\d{4}|\d{2})(?!\d)(.*))?$/u)) && (!m[4] || HEURE.test(m[4]))) { const M = moisDe(m[1]); if (!M) return null; if (!m[3]) return +m[2] < 32 ? { jm: [m[2], M] } : null; const i = iso(an(m[3]), M, m[2]); return i && { iso: i }; }
  if ((m = s.match(/^(\d{4})[.\s-]{1,2}(\p{L}{3,12})\.?[\s-](\d{1,2})\.?$/u))) { const M = moisDe(m[2]), i = M && iso(m[1], M, m[3]); return i ? { iso: i } : null; }
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})\.?$/)) && +m[1] < 32 && +m[2] < 32) return { p: [m[1], m[2]] };
  return null;
}
export const ORDRES = ["jma", "mja", "amj"];
// Date écrite selon un ordre. sansAnnee(m, j) complète l'année quand le fichier ne la donne pas.
export function selon(d, ordre, sansAnnee) {
  if (!d) return null; if (d.iso) return d.iso;
  if (d.jm) return sansAnnee ? sansAnnee(+d.jm[1], +d.jm[0]) : null;
  const [a, b, c] = d.p; if (c === undefined) { const [j, m] = ordre === "jma" ? [a, b] : [b, a]; return sansAnnee && +m < 13 ? sansAnnee(+m, +j) : null; }
  if (!d.court) return ordre === "jma" ? iso(c, b, a) : ordre === "mja" ? iso(c, a, b) : null;
  return ordre === "jma" ? iso("20" + c, b, a) : ordre === "mja" ? iso("20" + c, a, b) : iso("20" + a, b, c);
}
