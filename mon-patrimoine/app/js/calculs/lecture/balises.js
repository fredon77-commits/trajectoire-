// Lecteur de balises (HTML, XML, OFX) sans navigateur : aucune entité externe, aucun script, tout reste du texte.
const NOMS = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", euro: "€", pound: "£", eacute: "é", egrave: "è", ecirc: "ê", agrave: "à", acirc: "â", ccedil: "ç", ocirc: "ô", ucirc: "û", ugrave: "ù", icirc: "î", iuml: "ï", uuml: "ü", ouml: "ö", auml: "ä", szlig: "ß", Eacute: "É", Egrave: "È", Agrave: "À", Ccedil: "Ç", ntilde: "ñ", oacute: "ó", aacute: "á", iacute: "í", uacute: "ú", deg: "°", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", minus: "-", thinsp: " ", ensp: " ", emsp: " ", yen: "¥", oslash: "ø", aring: "å", aelig: "æ" };
export const texteDe = (s) => (s.includes("&") ? s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (x, k) => { if (k[0] !== "#") return NOMS[k] ?? x; const n = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1); return n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000) ? String.fromCodePoint(n) : " "; }) : s);
// Une balise après l'autre : { nom (minuscules, sans préfixe), ferme, vide, attrs (texte), texte (ce qui suit) }
export function* balises(t) {
  let i = t.indexOf("<"); const n = t.length;
  while (i >= 0 && i < n) {
    if (t.startsWith("<!--", i)) { const f = t.indexOf("-->", i + 4); if (f < 0) return; i = t.indexOf("<", f + 3); continue; }
    if (t.startsWith("<![CDATA[", i)) { const f = t.indexOf("]]>", i + 9); if (f < 0) return; const s = t.indexOf("<", f + 3); yield { nom: "", texte: t.slice(i + 9, f) + texteDe(t.slice(f + 3, s < 0 ? n : s)) }; i = s; continue; }
    if (t[i + 1] === "!" || t[i + 1] === "?") { let f = i + 2, p = 0; for (; f < n; f++) { if (t[f] === "[") p++; else if (t[f] === "]") p--; else if (t[f] === ">" && p <= 0) break; } i = t.indexOf("<", f + 1); continue; } // DOCTYPE et ses entités : ignorés
    let f = i + 1, q = ""; const max = Math.min(n, i + 20000); for (; f < max; f++) { const c = t[f]; if (q) { if (c === q) q = ""; } else if (c === '"' || c === "'") { if (t[f - 1] === "=" || t[f - 1] === " ") q = c; } else if (c === ">") break; }
    if (f >= max) { i = t.indexOf("<", i + 1); continue; }
    const m = /^(\/?)\s*(?:[\w.-]+:)?([\w.-]+)/.exec(t.slice(i + 1, Math.min(f, i + 200))); if (!m) { i = t.indexOf("<", i + 1); continue; }
    const nom = m[2].toLowerCase(), vide = t[f - 1] === "/"; let s = t.indexOf("<", f + 1); if (s < 0) s = n;
    if ((nom === "script" || nom === "style") && !m[1]) { const x = t.toLowerCase().indexOf("</" + nom, f); if (x < 0) return; i = x; continue; }
    yield { nom, ferme: !!m[1], vide, attrs: t.slice(i + 1 + m[0].length, vide ? f - 1 : f), texte: s > f + 1 ? texteDe(t.slice(f + 1, s)) : "" }; i = s < n ? s : -1;
  }
}
export const attr = (b, k) => { const m = new RegExp(`(?:^|[\\s:])${k}\\s*=\\s*(?:"([^"]{0,4000})"|'([^']{0,4000})')`, "i").exec(b.attrs || ""); return m ? texteDe(m[1] ?? m[2]) : null; };
// Petit arbre XML : { nom, attrs, texte, enfants }. Balises jamais fermées (vieil OFX) acceptées si « feuilles » est vrai.
export function arbre(t, feuilles = false) {
  const racine = { nom: "", attrs: "", texte: "", enfants: [] }, P = [racine]; let n = 0;
  for (const b of balises(t)) {
    if (++n > 3e6) throw new Error("trop de balises"); const haut = P.at(-1); if (!b.nom) { haut.texte += b.texte; continue; }
    if (b.ferme) { let k = P.length - 1; while (k > 0 && P[k].nom !== b.nom) k--; if (k > 0) P.length = k; continue; }
    let parent = haut; if (feuilles && haut.texte.trim() && P.length > 1) { P.pop(); parent = P.at(-1); } // <TRNAMT>12.50<NAME>SNCF
    const e = { nom: b.nom, attrs: b.attrs, texte: b.texte, enfants: [] }; parent.enfants.push(e); if (!b.vide && P.length < 200) P.push(e);
  }
  return racine;
}
export const tous = (e, nom, R = []) => { const pile = [e]; while (pile.length) { const x = pile.pop(); for (let i = x.enfants.length - 1; i >= 0; i--) pile.push(x.enfants[i]); if (x.nom === nom && x !== e) R.push(x); } return R; };
export const un = (e, ...chemin) => { for (const n of chemin) { if (!e) return null; e = e.enfants.find((x) => x.nom === n); } return e || null; };
export const val = (e, ...chemin) => { const x = chemin.length ? un(e, ...chemin) : e; return x ? x.texte.replace(/\s+/g, " ").trim() : ""; };
// Tableaux d'une page HTML → lignes de cellules
export function tableaux(t) {
  const T = [], pile = []; let l = null, c = null;
  const finC = () => { if (c && l) { l.push(c.t.replace(/\s+/g, " ").trim()); for (let k = 1; k < c.n; k++) l.push(""); } c = null; }, finL = () => { finC(); if (l) (pile.at(-1) || (pile.push(T), T)).push(l); l = null; };
  for (const b of balises(t)) {
    const n = b.nom; if (n === "table") { if (b.ferme) { finL(); const x = pile.pop(); if (x && x !== T) T.push(...x); } else { finL(); if (pile.length < 20) pile.push([]); } }
    else if (n === "tr") { finL(); if (!b.ferme) l = []; } else if (n === "td" || n === "th") { finC(); if (!b.ferme) { l ||= []; c = { t: "", n: Math.min(20, +(attr(b, "colspan") || 1) || 1) }; } }
    else if (c && /^(br|p|div|li)$/.test(n)) c.t += " ";
    if (c) c.t += b.texte; else if (b.texte.trim() && !l) (pile.at(-1) || T).push([b.texte.replace(/\s+/g, " ").trim()]);
    if (T.length > 200000) break;
  }
  finL(); while (pile.length) { const x = pile.pop(); if (x !== T) T.push(...x); } return T;
}
