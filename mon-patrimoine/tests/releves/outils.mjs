// Outils du banc d'essai des relevés : hasard rejouable, écriture des dates et des montants, encodages, classeur XLSX.
// Rien ici ne vient du lecteur de l'appli : l'attendu est calculé à partir des opérations, avant la mise en forme.
import { deflateRawSync } from "node:zlib";

export const hasard = (graine) => { let a = graine >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const p2 = (n) => String(n).padStart(2, "0");
export const iso = (a, m, j) => `${a}-${p2(m)}-${p2(j)}`;
export const MOIS = {
  en: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),
  fr: "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" "),
};
// d("2026-11-03", "jj/mm/aaaa")
export function d(date, modele) {
  const [a, m, j] = date.split("-");
  return modele.replace("aaaa", a).replace("aa", a.slice(2)).replace("MMMM", MOIS.fr[m - 1]).replace("MMM", MOIS.en[m - 1]).replace("mm", m).replace("jj", j).replace("m#", String(+m)).replace("j#", String(+j));
}
export const plus = (date, n) => new Date(Date.parse(date + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

// m(centimes, { mil: " ", dec: ",", n: 2, plus: true, signe: "avant|apres|()|non", inde: true })
export function m(c, o = {}) {
  const { mil = "", dec = ",", n = 2, signe = "avant", inde = false } = o;
  const x = Math.abs(c) / 100, [e, f] = x.toFixed(n).split(".");
  const ent = inde ? e.replace(/(\d)(?=(\d\d)+\d$)/g, "$1,") : mil ? e.replace(/\B(?=(\d{3})+$)/g, mil) : e;
  const s = n ? ent + dec + f : ent;
  if (signe === "non") return s;
  if (c >= 0) return (o.plus ? "+" : "") + s;
  return signe === "apres" ? s + "-" : signe === "()" ? `(${s})` : "-" + s;
}
export const FR = { mil: " ", dec: "," }, FRS = { dec: "," }, US = { mil: ",", dec: "." }, PT = { dec: "." }, DE = { mil: ".", dec: "," }, CH = { mil: "'", dec: "." }, INDE = { dec: ".", inde: true };

export const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
export const csv = (lignes, sep = ";", { tout = false, fin = "\r\n" } = {}) => lignes.map((l) => (typeof l === "string" ? l : l.map((x) => (x === null || x === undefined ? "" : tout || /["\r\n]/.test(x) || String(x).includes(sep) ? q(x) : String(x))).join(sep))).join(fin) + fin;

// Encodages anciens : table inversée à partir du décodeur de Node.
const tables = {};
function table(enc) {
  if (tables[enc]) return tables[enc];
  const t = new Map(), D = new TextDecoder(enc, { fatal: false });
  for (let i = 0; i < 256; i++) { const s = D.decode(Uint8Array.of(i)); if (s && s !== "\ufffd" && !t.has(s)) t.set(s, [i]); }
  if (/shift|gb|big5|euc/.test(enc)) for (let a = 0x81; a < 0xff; a++) for (let b = 0x40; b < 0xff; b++) { const s = D.decode(Uint8Array.of(a, b)); if ([...s].length === 1 && s !== "\ufffd" && !t.has(s)) t.set(s, [a, b]); }
  return (tables[enc] = t);
}
export function coder(texte, enc = "utf-8") {
  if (enc === "utf-8") return Buffer.from(texte, "utf8");
  if (enc === "utf-8-bom") return Buffer.from("\ufeff" + texte, "utf8");
  if (enc === "utf-16le") return Buffer.from(texte, "utf16le");
  if (enc === "utf-16le-bom") return Buffer.from("\ufeff" + texte, "utf16le");
  if (enc === "utf-16be-bom") return Buffer.from("\ufeff" + texte, "utf16le").swap16();
  const t = table(enc), r = [];
  for (const c of texte) { const o = t.get(c); if (!o) throw new Error(`« ${c} » n'existe pas en ${enc}`); r.push(...o); }
  return Buffer.from(r);
}

// Archive ZIP minimale, pour les classeurs.
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(fichiers) {
  const locaux = [], central = []; let pos = 0;
  for (const [nom, contenu] of Object.entries(fichiers)) {
    const N = Buffer.from(nom), brut = Buffer.from(contenu), z = deflateRawSync(brut), h = Buffer.alloc(30), k = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(0x5b000000 >>> 0, 10); h.writeUInt32LE(crc(brut), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(brut.length, 22); h.writeUInt16LE(N.length, 26);
    k.writeUInt32LE(0x02014b50, 0); k.writeUInt16LE(20, 4); k.writeUInt16LE(20, 6); h.copy(k, 10, 8, 28); k.writeUInt16LE(N.length, 28); k.writeUInt32LE(pos, 42);
    locaux.push(h, N, z); central.push(k, N); pos += 30 + N.length + z.length;
  }
  const c = Buffer.concat(central), f = Buffer.alloc(22), n = Object.keys(fichiers).length;
  f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(n, 8); f.writeUInt16LE(n, 10); f.writeUInt32LE(c.length, 12); f.writeUInt32LE(pos, 16);
  return Buffer.concat([...locaux, c, f]);
}

const x = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export { x as xml };
const col = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : "") + String.fromCharCode(65 + (i % 26));
// Cellules : texte, nombre, { date: "2026-11-03" } (numéro de jour Excel), { f: "formule", v: valeur }.
export function xlsx(lignes, { feuille = "Feuil1", partage = true, avant = [] } = {}) {
  const chaines = [], rang = new Map();
  const cel = (v, r, i) => {
    const ref = `${col(i)}${r}`;
    if (v === null || v === undefined || v === "") return "";
    if (typeof v === "number") return `<c r="${ref}" s="2"><v>${v}</v></c>`;
    if (v.date) return `<c r="${ref}" s="1"><v>${Date.parse(v.date + "T00:00:00Z") / 864e5 + 25569}</v></c>`;
    if (v.f) return `<c r="${ref}"${typeof v.v === "string" ? ' t="str"' : ""}><f>${x(v.f)}</f><v>${x(v.v)}</v></c>`;
    if (!partage) return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
    if (!rang.has(v)) { rang.set(v, chaines.length); chaines.push(v); }
    return `<c r="${ref}" t="s"><v>${rang.get(v)}</v></c>`;
  };
  const page = (L) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${L.map((l, r) => `<row r="${r + 1}">${l.map((v, i) => cel(v, r + 1, i)).join("")}</row>`).join("")}</sheetData></worksheet>`;
  const feuilles = [...avant, { nom: feuille, lignes }], T = "application/vnd.openxmlformats-officedocument.spreadsheetml", R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pages = feuilles.map((f) => page(f.lignes));
  return zip({
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}.sheet.main+xml"/>${feuilles.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${T}.worksheet+xml"/>`).join("")}<Override PartName="/xl/styles.xml" ContentType="${T}.styles+xml"/>${partage ? `<Override PartName="/xl/sharedStrings.xml" ContentType="${T}.sharedStrings+xml"/>` : ""}</Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${feuilles.map((f, i) => `<sheet name="${x(f.nom)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${feuilles.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId90" Type="${R}/styles" Target="styles.xml"/>${partage ? `<Relationship Id="rId91" Type="${R}/sharedStrings" Target="sharedStrings.xml"/>` : ""}</Relationships>`,
    "xl/styles.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="14" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    ...Object.fromEntries(pages.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, s])),
    ...(partage ? { "xl/sharedStrings.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${chaines.length}" uniqueCount="${chaines.length}">${chaines.map((s) => `<si><t xml:space="preserve">${x(s)}</t></si>`).join("")}</sst>` } : {}),
  });
}
