// Classeurs : XLSX, ODS, Excel 2003 XML et vieux XLS. Documents Word : leurs tableaux et leurs lignes. Lecture seule, tailles plafonnées, aucune formule exécutée.
import { balises, attr, texteDe } from "./balises.js";
import { ecrire } from "./structures.js";
const MAX = 60e6, MAX_TOTAL = 90e6, MAX_LIGNES = 100001, u8 = new TextDecoder("utf-8");
export class Refus extends Error {}
const TROP = "Ce fichier est anormalement gros une fois ouvert. Demande une période plus courte à ta banque.";
export function ouvrirZip(b) {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength); let f = b.length - 22; const bas = Math.max(0, f - 66000); while (f >= bas && d.getUint32(f, true) !== 0x06054b50) f--; if (f < bas || f < 0) throw new Refus("Ce fichier est abîmé ou incomplet. Télécharge-le à nouveau.");
  const n = Math.min(d.getUint16(f + 10, true), 2000), F = new Map(); let p = d.getUint32(f + 16, true), total = 0;
  for (let i = 0; i < n && p + 46 <= b.length && d.getUint32(p, true) === 0x02014b50; i++) { const l = d.getUint16(p + 28, true); F.set(u8.decode(b.subarray(p + 46, p + 46 + l)), { chiffre: d.getUint16(p + 8, true) & 1, mode: d.getUint16(p + 10, true), petit: d.getUint32(p + 20, true), pos: d.getUint32(p + 42, true) }); p += 46 + l + d.getUint16(p + 30, true) + d.getUint16(p + 32, true); }
  const lire = async (nom) => {
    const e = F.get(nom); if (!e) return null; if (e.chiffre) throw new Refus("Ce fichier est protégé par un mot de passe. Enregistre-le sans mot de passe, ou prends le format CSV.");
    if (e.pos + 30 > b.length) throw new Refus("Ce fichier est abîmé ou incomplet. Télécharge-le à nouveau."); const o = e.pos + 30 + d.getUint16(e.pos + 26, true) + d.getUint16(e.pos + 28, true), z = b.subarray(o, o + e.petit); if (e.mode === 0) return z; if (e.mode !== 8) throw new Refus("Je ne sais pas ouvrir cette archive.");
    let S; try { S = new DecompressionStream("deflate-raw"); } catch { throw new Refus("Ton téléphone est trop ancien pour lire ce classeur. Prends le format CSV."); }
    const lecteur = new Blob([z]).stream().pipeThrough(S).getReader(), M = []; let t = 0; // le plafond coupe la lecture avant de remplir la mémoire
    try { for (;;) { const { done, value } = await lecteur.read(); if (done) break; t += value.length; total += value.length; if (t > MAX || total > MAX_TOTAL) { lecteur.cancel().catch(() => {}); throw new Refus(TROP); } M.push(value); } } catch (x) { throw x instanceof Refus ? x : new Refus("Ce fichier est abîmé ou incomplet. Télécharge-le à nouveau."); }
    const R = new Uint8Array(t); let q = 0; for (const x of M) { R.set(x, q); q += x.length; } return R;
  };
  return { noms: [...F.keys()], lire, texte: async (nom) => { const x = await lire(nom); return x && u8.decode(x); } };
}
const jourExcel = (v, d1904) => { const j = Math.floor(v) + (d1904 ? 1462 : 0); if (j < 20000 || j > 90000) return null; return new Date((j - 25569) * 864e5).toISOString().slice(0, 10); };
const DATES = new Set([14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58]), formatDate = (id, code) => DATES.has(id) || (id > 49 && !!code && /[dmyjaгдмт年月日]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "")) && /[dyjaг年日]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "")) && !/general|standard|[#0]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "")));
const colonne = (r) => { let n = 0; for (let i = 0; i < r.length; i++) { const c = r.charCodeAt(i); if (c < 65 || c > 90) break; n = n * 26 + c - 64; } return n - 1; }, at = (s, k) => { const i = s.indexOf(` ${k}="`); if (i < 0) return null; const j = i + k.length + 3; return s.slice(j, s.indexOf('"', j)); };
const sansPrefixe = (x) => { const m = /<(\w+):(?:worksheet|sst|styleSheet|workbook)\b/.exec(x.slice(0, 2000)); return m ? x.replaceAll(`<${m[1]}:`, "<").replaceAll(`</${m[1]}:`, "</") : x; };
const textesT = (s) => { let r = "", i = 0; for (;;) { i = s.indexOf("<t", i); if (i < 0) return texteDe(r); const c = s[i + 2]; const f = s.indexOf(">", i); if (f < 0) return texteDe(r); if ((c !== ">" && c !== " ") || s[f - 1] === "/") { i = f; continue; } const e = s.indexOf("</t>", f); if (e < 0) return texteDe(r); r += s.slice(f + 1, e); i = e; } };

export async function lireXlsx(z, souffler) {
  const W = sansPrefixe((await z.texte("xl/workbook.xml")) || ""), rels = (await z.texte("xl/_rels/workbook.xml.rels")) || "", cible = {}; for (const b of balises(rels)) if (b.nom === "relationship") cible[attr(b, "Id")] = (attr(b, "Target") || "").replace(/^\/?(xl\/)?/, "");
  const feuilles = [], d1904 = /date1904="(1|true)"/i.test(W); for (const b of balises(W)) if (b.nom === "sheet" && !/hidden/i.test(attr(b, "state") || "")) feuilles.push({ nom: attr(b, "name") || "", f: "xl/" + (cible[attr(b, "id")] || `worksheets/sheet${feuilles.length + 1}.xml`) });
  const st = sansPrefixe((await z.texte("xl/styles.xml")) || ""), codes = {}, xf = []; let dansXf = false; for (const b of balises(st)) { if (b.nom === "numfmt") codes[attr(b, "numFmtId")] = attr(b, "formatCode"); if (b.nom === "cellxfs") dansXf = !b.ferme; if (dansXf && b.nom === "xf" && !b.ferme) { const n = +attr(b, "numFmtId"); xf.push(formatDate(n, codes[n])); } } await souffler();
  const S = []; for (const p of sansPrefixe((await z.texte("xl/sharedStrings.xml")) || "").split(/<si[ >]/).slice(1)) { S.push(textesT(p.includes("<rPh") ? p.replace(/<rPh[^>]*>.{0,2000}?<\/rPh>/gs, "") : p)); if (S.length % 4000 === 0) await souffler(); }
  const R = []; for (const { nom, f } of feuilles.slice(0, 40)) {
    const x = sansPrefixe((await z.texte(f)) || ""), T = []; let n = 0;
    for (const p of x.split(/<row[ >]/).slice(1)) {
      const l = []; let i = 0, c = -1; for (;;) {
        i = p.indexOf("<c", i); if (i < 0) break; const s = p[i + 2]; if (s !== " " && s !== ">") { i += 2; continue; } const g = p.indexOf(">", i); if (g < 0) break; const A = p.slice(i + 2, g), ref = at(A, "r"); c = ref ? colonne(ref) : c + 1; if (p[g - 1] === "/") { i = g; continue; }
        const e = p.indexOf("</c>", g); if (e < 0) break; i = e; if (c < 0 || c > 79) continue; const D = p.slice(g + 1, e), t = at(A, "t"), a = D.indexOf("<v"), v = a < 0 ? "" : texteDe(D.slice(D.indexOf(">", a) + 1, D.indexOf("</v>", a) < 0 ? undefined : D.indexOf("</v>", a)));
        l[c] = t === "s" ? S[+v] ?? "" : t === "inlineStr" ? textesT(D) : t === "e" ? "" : t === "str" || t === "d" ? (t === "d" ? v.slice(0, 10) : v) : t === "b" ? "" : v === "" ? "" : (xf[+at(A, "s")] && jourExcel(+v, d1904)) || ecrire(+v);
      }
      if (l.length) T.push(Array.from(l, (y) => y ?? "")); if (T.length > MAX_LIGNES) throw new Refus(TROP); if (++n % 500 === 0) await souffler();
    }
    R.push({ nom, lignes: T });
  }
  return R;
}
export function lireOds(x) {
  const R = []; let T = null, l = null, c = null, rep = 1, repL = 1, cellules = 0;
  for (const b of balises(x)) {
    if (b.nom === "table" && !b.ferme) R.push({ nom: attr(b, "name") || "", lignes: (T = []) }); else if (b.nom === "table-row") { if (!b.ferme) { l = []; repL = Math.min(+(attr(b, "number-rows-repeated") || 1) || 1, 1000); if (b.vide) l = null; } else if (l && T) { while (l.length && !l.at(-1)) l.pop(); if (l.length) for (let k = 0; k < repL; k++) T.push(l); if (T.length > MAX_LIGNES || (cellules += l.length * repL) > 5e6) throw new Refus(TROP); l = null; } }
    else if ((b.nom === "table-cell" || b.nom === "covered-table-cell") && l) { if (!b.ferme) { rep = Math.min(+(attr(b, "number-columns-repeated") || 1) || 1, 80); const t = attr(b, "value-type"); c = { v: t === "date" ? (attr(b, "date-value") || "").slice(0, 10) : t === "float" || t === "currency" ? ecrire(+attr(b, "value")) : null, t: "" }; } if (b.ferme || b.vide) { if (c && l.length < 80) for (let k = 0; k < rep; k++) l.push(c.v ?? c.t.trim()); c = null; } }
    else if (c && !b.ferme && (b.nom === "p" || b.nom === "s")) c.t += " "; if (c && b.nom !== "table-cell") c.t += b.texte;
  }
  return R;
}
/** Un document Word : les lignes de ses tableaux, et ses paragraphes coupés aux tabulations, dans l'ordre de la page. tableau : combien de lignes viennent d'un tableau. */
export function lireDocx(x) {
  const L = [], P = [], C = []; let hors = "", tabs = 0, double = 0, n = 0; const ajoute = (s) => { if (C.length) C[C.length - 1] += s; else hors += s; }, net = (s) => s.replace(/\s+/g, " ").trim();
  for (const b of balises(x)) {
    const k = b.nom, ouvre = !b.ferme && !b.vide; if (k === "fallback") double += ouvre ? 1 : b.ferme ? -1 : 0; if (double) continue; // la même zone de texte, écrite une deuxième fois pour les vieux Word
    if (k === "tr") { if (ouvre) P.push([]); else if (b.ferme && P.length) { const l = P.pop(); if (l.some(Boolean)) { L.push(l); n++; } } }
    else if (k === "tc") { if (ouvre) C.push(""); else if (b.ferme && C.length) { const s = net(C.pop()); if (P.length && P.at(-1).length < 80) P.at(-1).push(s); } }
    else if (k === "tabs") tabs += ouvre ? 1 : b.ferme ? -1 : 0; else if (k === "tab" && !tabs) ajoute(C.length ? " " : "\t"); else if (k === "br" || k === "cr") ajoute(" ");
    else if (k === "t" && ouvre) ajoute(b.texte); else if (k === "p" && !ouvre) { if (C.length) ajoute(" "); else { const l = hors.split(/\t| {3,}/).map(net); if (l.some(Boolean)) L.push(l.filter((s, i) => s || i)); hors = ""; } }
    if (L.length > MAX_LIGNES) throw new Refus(TROP);
  }
  return { lignes: L, tableau: n };
}
export function lireXml2003(x) {
  const R = []; let T = null, l = null, k = 0, type = "", t = ""; const poser = () => { if (l && k < 80) l[k] = type === "DateTime" ? t.slice(0, 10) : type === "Number" && t.trim() ? ecrire(+t) : t.trim(); };
  for (const b of balises(x)) { if (b.nom === "worksheet" && !b.ferme) R.push({ nom: attr(b, "Name") || "", lignes: (T = []) }); else if (b.nom === "row") { if (!b.ferme) { l = []; k = -1; } else if (l && T) { if (l.length) T.push(Array.from(l, (y) => y ?? "")); l = null; if (T.length > MAX_LIGNES) throw new Refus(TROP); } } else if (b.nom === "cell" && l && !b.ferme) { const i = +(attr(b, "Index") || 0); k = i > 0 ? i - 1 : k + 1; } else if (b.nom === "data" && l) { if (!b.ferme) { type = attr(b, "Type") || ""; t = b.texte; } else { poser(); type = ""; } } else if (type) t += b.texte; }
  return R;
}

// --- vieux XLS (BIFF 5 et 8) dans son conteneur OLE -------------------------------------------------
export function fluxOle(b) {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), abime = new Refus("Ce fichier Excel est abîmé ou incomplet. Télécharge-le à nouveau, ou prends le format CSV."); if (b.length < 512) throw abime;
  const T = 1 << d.getUint16(30, true), t = 1 << d.getUint16(32, true), nSect = Math.ceil(b.length / T); if (T < 512 || T > 4096 || t > T) throw abime; const pos = (s) => (s + 1) * T, difat = []; for (let i = 0; i < 109; i++) difat.push(d.getUint32(76 + 4 * i, true));
  for (let s = d.getUint32(68, true), n = 0; s < 0xfffffffa && n < 200 && pos(s) + T <= b.length; n++) { for (let i = 0; i < T / 4 - 1; i++) difat.push(d.getUint32(pos(s) + 4 * i, true)); s = d.getUint32(pos(s) + T - 4, true); }
  const fat = []; for (const s of difat) if (s < 0xfffffffa && pos(s) + T <= b.length) for (let i = 0; i < T / 4; i++) fat.push(d.getUint32(pos(s) + 4 * i, true));
  const suivre = (s, table, max) => { const R = []; while (s < 0xfffffffa && R.length <= max) { R.push(s); s = table[s] ?? 0xfffffffe; } return R; }, coller = (S, taille, base, lire) => { const R = new Uint8Array(Math.min(taille, S.length * base)); S.forEach((s, i) => { const x = lire(s); if (i * base < R.length) R.set(x.subarray(0, R.length - i * base), i * base); }); return R; }, gros = (s) => b.subarray(Math.min(pos(s), b.length), Math.min(pos(s) + T, b.length));
  const dir = coller(suivre(d.getUint32(48, true), fat, nSect), 4e6, T, gros), dd = new DataView(dir.buffer), E = []; for (let p = 0; p + 128 <= dir.length; p += 128) { const n = dd.getUint16(p + 64, true); if (n > 1 && n <= 64) E.push({ nom: new TextDecoder("utf-16le").decode(dir.subarray(p, p + n - 2)), type: dir[p + 66], debut: dd.getUint32(p + 116, true), taille: dd.getUint32(p + 120, true) }); }
  const racine = E.find((e) => e.type === 5), minifat = []; for (const s of suivre(d.getUint32(60, true), fat, nSect)) if (pos(s) + T <= b.length) for (let i = 0; i < T / 4; i++) minifat.push(d.getUint32(pos(s) + 4 * i, true));
  let mini = null; const lire = (nom) => { const e = E.find((x) => x.nom === nom && x.type === 2); if (!e) return null; if (e.taille >= d.getUint32(56, true) || !racine) return coller(suivre(e.debut, fat, nSect), e.taille, T, gros); mini ||= coller(suivre(racine.debut, fat, nSect), racine.taille, T, gros); return coller(suivre(e.debut, minifat, mini.length / t), e.taille, t, (s) => mini.subarray(s * t, s * t + t)); };
  return { noms: E.map((e) => e.nom), lire };
}
export function lireXls(b) {
  const O = b[0] === 0xd0 ? fluxOle(b) : null; if (O?.noms.includes("EncryptedPackage")) throw new Refus("Ce classeur est protégé par un mot de passe. Enregistre-le sans mot de passe, ou prends le format CSV.");
  if (O?.noms.includes("WordDocument")) throw new Refus("C’est un ancien document Word. Enregistre-le en DOCX ou en PDF, puis choisis-le à nouveau."); const s = O ? O.lire("Workbook") || O.lire("Book") : b; if (!s) throw new Refus("Ce fichier n'est pas un classeur Excel que je sais lire. Prends le format CSV ou XLSX.");
  const d = new DataView(s.buffer, s.byteOffset, s.byteLength), R = [], S = [], formats = {}, xf = []; let v8 = true, page = new TextDecoder("windows-1252"), d1904 = false, T = null, attend = null; const noms = [];
  const u16 = (p) => (p + 2 <= s.length ? d.getUint16(p, true) : 0), u32 = (p) => (p + 4 <= s.length ? d.getUint32(p, true) : 0), chaine = (p, n) => (v8 ? (s[p] & 1 ? new TextDecoder("utf-16le").decode(s.subarray(p + 1, p + 1 + 2 * n)) : latin(s.subarray(p + 1, p + 1 + n))) : page.decode(s.subarray(p, p + n))), latin = (x) => { let r = ""; for (const c of x) r += String.fromCharCode(c); return r; };
  const rk = (x) => { let v; if (x & 2) v = x >> 2; else { const f = new DataView(new ArrayBuffer(8)); f.setUint32(4, x & 0xfffffffc, true); v = f.getFloat64(0, true); } return x & 1 ? v / 100 : v; }, poser = (r, c, v) => { if (T && c < 80 && r < MAX_LIGNES) (T[r] ||= [])[c] = v; }, nombre = (r, c, x, v) => poser(r, c, (xf[x] && jourExcel(v, d1904)) || ecrire(v));
  for (let p = 0, garde = 0; p + 4 <= s.length && garde < 5e6; garde++) {
    const k = u16(p), n = u16(p + 2), q = p + 4; p = q + n;
    if (k === 0x809) { v8 = u16(q) >= 0x600; const t = u16(q + 2); T = null; if (t === 0x10) R.push({ nom: noms[R.length]?.nom || "", cache: noms[R.length]?.cache, brut: (T = []) }); else if (t !== 5) T = null; }
    else if (k === 0x2f) throw new Refus("Ce classeur est protégé par un mot de passe. Enregistre-le sans mot de passe, ou prends le format CSV.");
    else if (k === 0x42) { const c = u16(q); try { page = new TextDecoder(c === 10000 ? "macintosh" : c > 1249 && c < 1259 ? `windows-${c}` : c === 932 ? "shift_jis" : c === 936 ? "gb18030" : c === 949 ? "euc-kr" : c === 950 ? "big5" : "windows-1252"); } catch { /* garde le précédent */ } }
    else if (k === 0x22) d1904 = u16(q) === 1; else if (k === 0x41e) formats[u16(q)] = v8 ? chaine(q + 4, u16(q + 2)) : page.decode(s.subarray(q + 3, q + 3 + s[q + 2])); else if (k === 0xe0) xf.push(formatDate(u16(q + 2), formats[u16(q + 2)]));
    else if (k === 0x85) noms.push({ nom: chaine(q + 7, s[q + 6]), cache: s[q + 4] & 3 });
    else if (k === 0xfc) { // textes partagés, coupés n'importe où par des suites
      const M = [[q + 8, q + n]]; while (u16(p) === 0x3c) { const m = u16(p + 2); M.push([p + 4, p + 4 + m]); p += 4 + m; } let i = 0, z = M[0][0]; const total = Math.min(u32(q + 4), 1e6), avance = () => { while (i < M.length && z >= M[i][1]) { i++; z = M[i]?.[0] ?? s.length; } return i < M.length; };
      for (let j = 0; j < total && avance(); j++) { let c = u16(z); const g = s[z + 2]; z += 3; const riche = g & 8 ? u16(z) : 0; if (g & 8) z += 2; const ext = g & 4 ? u32(z) : 0; if (g & 4) z += 4; let large = g & 1, r = ""; while (c > 0 && i < M.length) { if (z >= M[i][1]) { i++; if (i >= M.length) break; z = M[i][0]; large = s[z] & 1; z++; } const reste = M[i][1] - z, m = Math.min(c, large ? reste >> 1 : reste); if (m <= 0) { z = M[i][1]; continue; } r += large ? new TextDecoder("utf-16le").decode(s.subarray(z, z + 2 * m)) : latin(s.subarray(z, z + m)); z += large ? 2 * m : m; c -= m; } S.push(r); let saut = riche * 4 + ext; while (saut > 0 && i < M.length) { const m = Math.min(saut, M[i][1] - z); z += m; saut -= m; if (saut > 0) { i++; z = M[i]?.[0] ?? s.length; } } }
    } else if (!T) continue;
    else if (k === 0x203) nombre(u16(q), u16(q + 2), u16(q + 4), q + 14 <= s.length ? d.getFloat64(q + 6, true) : NaN); else if (k === 0x27e) nombre(u16(q), u16(q + 2), u16(q + 4), rk(u32(q + 6) | 0)); else if (k === 0xbd) { for (let j = 0, c = u16(q + 2); q + 4 + 6 * j + 6 <= q + n - 2; j++) nombre(u16(q), c + j, u16(q + 4 + 6 * j), rk(u32(q + 6 + 6 * j) | 0)); }
    else if (k === 0xfd) poser(u16(q), u16(q + 2), S[u32(q + 6)] ?? ""); else if (k === 0x204 || k === 0xd6) poser(u16(q), u16(q + 2), chaine(q + 8, u16(q + 6))); else if (k === 0x006 || k === 0x206 || k === 0x406) { if (u16(q + 12) === 0xffff) attend = s[q + 6] === 0 ? [u16(q), u16(q + 2)] : null; else nombre(u16(q), u16(q + 2), u16(q + 4), q + 14 <= s.length ? d.getFloat64(q + 6, true) : NaN); } else if (k === 0x207 && attend) { poser(...attend, chaine(q + 2, u16(q))); attend = null; }
  }
  if (!R.length) throw new Refus("Ce vieux format Excel n'est pas lisible ici. Ouvre-le et enregistre-le en CSV ou en XLSX.");
  return R.filter((f) => !f.cache).map((f) => ({ nom: f.nom, lignes: f.brut.filter(Boolean).map((l) => Array.from(l, (x) => x ?? "")) }));
}
