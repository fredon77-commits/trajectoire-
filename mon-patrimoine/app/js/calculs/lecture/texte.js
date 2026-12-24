// Des octets au texte : encodages du monde entier, sans rien envoyer.
export const sansAccents = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ß/g, "ss").replace(/[øö]/g, "o").replace(/ł/g, "l").replace(/đ/g, "d").replace(/ı/g, "i").replace(/æ/g, "ae").replace(/œ/g, "oe");
// Forme comparable d'un en-tête : « Date d’opération » → « date d operation », « dateOp » → « date op ».
export const cle = (s) => sansAccents(String(s ?? "").slice(0, 120).replace(/([a-zà-ÿ])([A-Z][a-zà-ÿ])/g, "$1 $2")).replace(/[\s\u200b-\u200f\ufeff_\-./:;,()[\]{}"'’`«»°*#|=\\+?!&%$€£]+/g, " ").trim();
// Empreinte courte, sans retour possible au texte d'origine.
export function hacher(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
// Quatre derniers signes du numéro de compte. Un IBAN français ou un RIB finit par une clé, qu'on saute.
export const finCompte = (n) => { const s = String(n || "").replace(/[^\dA-Za-z]/g, "").toUpperCase(), c = /^FR\d{2}.{23}$/.test(s) ? s.slice(14, 25) : /^\d{21,23}$/.test(s) && s.length === 23 ? s.slice(10, 21) : s; return (c.match(/\d/g)?.length || 0) >= 4 ? c.slice(-4) : null; };
export const propre = (s) => String(s ?? "").replace(/[\s\u00a0\u202f]+/g, " ").trim();

const dec = (nom, b, o = {}) => { try { return new TextDecoder(nom, o).decode(b); } catch { return null; } };
// Lettres attendues dans chaque encodage. On garde celui qui donne le texte le plus plausible.
const ESSAIS = [
  ["windows-1252", /(?<![A-Za-z])£(?![A-Za-z])|[éèêëàâäçîïôöùûüœñáíóúãõåæøßÉÈÀÇÊÔÖÜÄÅØÆÑŒ€’«»°–]/g], ["windows-1250", /[ąćęłńóśźżčďěňřšťůžýáíéőűúăâîşţöüäßŚŻŹĆČŘŠŽÝÁÍ€]|Ł(?![\d\s)"])/g],
  ["windows-1251", /[а-яёіїєґ№]/g], ["windows-1253", /[α-ωάέήίόύώ]/g], ["windows-1254", /[ğışçöüİŞ€]/g], ["windows-1255", /[א-ת]/g], ["windows-1256", /[ء-ي]/g], ["macintosh", /[éèêàâçîôùûüöäñÉ€’]/g],
  ["shift_jis", /[ぁ-んァ-ヶー一-龥]/g, 1], ["euc-jp", /[ぁ-んァ-ヶー一-龥]/g, 1], ["gb18030", /[一-龥]/g, 1], ["big5", /[一-龥]/g, 1], ["euc-kr", /[가-힣]/g, 1],
];
const MOTS_SURS = /libellé|débit|crédit|opération|bénéficiaire|intitulé|empfänger|währung|número|descripción|operación|descrição|débito|crédito|částka|zůstatek|měna|účet|tytuł|zł|kč|összeg|közlemény|könyvelés|sumă|dată|açıklama|işlem|дата|сумма|остаток|описание|назначение|операци|сума|дебит|кредит|ποσό|ημερομηνία|περιγραφή|υπόλοιπο|αιτιολογία|التاريخ|المبلغ|الرصيد|البيان|مدين|دائن|תאריך|סכום|יתרה|日付|取引|残高|金額|お支払|お預|年月日|日期|金额|余额|交易|摘要|收入|支出|거래|금액|잔액|beløb|bokføring|förklaring|määrä|päivä/g;
function note(t, bonnes, large) {
  const hauts = t.match(/[^\x00-\x7f]/g)?.length || 0; if (!hauts) return 0;
  const b = t.match(bonnes)?.length || 0, m = t.toLowerCase().match(MOTS_SURS)?.length || 0, rates = t.match(/[\ufffd\u0080-\u009f\u0000-\u0008]/g)?.length || 0, dansMot = t.match(/[a-z][^\x00-\x7fa-zà-öø-ÿ\s][a-z]/g)?.length || 0;
  return (b - 3 * rates - (hauts - b) - (large ? 0 : dansMot * 0.2)) / hauts + m * 2;
}
export function decoder(b) {
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return dec("utf-8", b.subarray(3));
  if (b[0] === 0xff && b[1] === 0xfe) return dec("utf-16le", b.subarray(2));
  if (b[0] === 0xfe && b[1] === 0xff) return dec("utf-16be", b.subarray(2));
  const bout = b.subarray(0, 4000); let pairs = 0, impairs = 0; for (let i = 0; i < bout.length; i++) if (!bout[i]) i % 2 ? impairs++ : pairs++;
  if (impairs > bout.length * 0.2 && pairs < impairs / 4) return dec("utf-16le", b);
  if (pairs > bout.length * 0.2 && impairs < pairs / 4) return dec("utf-16be", b);
  let u = null; try { u = new TextDecoder("utf-8", { fatal: true }).decode(b, { stream: true }); } catch { /* pas de l'UTF-8 */ } if (u !== null) return u; // stream : un fichier coupé au milieu d'une lettre reste lisible
  // Échantillon : seulement les lignes qui portent des octets hauts, 40 ko au plus.
  let n = 0; const E = new Uint8Array(40000);
  for (let d = 0; d < b.length && n < 39000;) {
    let f = b.indexOf(10, d); if (f < 0) f = b.length; let haut = false; for (let i = d; i < f && !haut; i++) haut = b[i] > 127;
    if (haut) { const p = b.subarray(d, Math.min(f + 1, d + 1000, d + 40000 - n)); E.set(p, n); n += p.length; } d = f + 1;
  }
  const e = E.subarray(0, n), lache = dec("utf-8", e), bons = lache.match(/[\u00a0-\ufffc]/g)?.length || 0, faux = lache.match(/\ufffd/g)?.length || 0;
  if (bons > 4 * faux) return dec("utf-8", b);
  const N = ESSAIS.map(([nom, r, large]) => { const t = dec(nom, e, { fatal: !!large }); return [t === null ? -9 : note(t, r, large), nom]; }).sort((x, y) => y[0] - x[0]);
  let nom = N[0][1]; if (N[0][0] - N.find((x) => x[1] === "windows-1252")[0] < 0.12) nom = "windows-1252"; // à égalité, l'Europe de l'Ouest
  if (nom === "windows-1252" && e.includes(0xa4) && !e.some((x) => x > 0x7f && x < 0xa0)) nom = "iso-8859-15"; // 0xA4 y est le signe euro
  return dec(nom, b);
}
