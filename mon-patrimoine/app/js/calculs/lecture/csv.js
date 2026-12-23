// Texte à colonnes (CSV, TSV, TXT) → lignes de cellules. Le séparateur est celui qui fait apparaître des dates et des montants.
import { montant, morceaux } from "./nombres.js";
import { roles } from "./mots.js";
export function decouper(t, sep, max = Infinity) {
  const T = []; let l = [], i = 0; const n = t.length;
  while (i < n && T.length < max) {
    let c = "", j = i; while (t[j] === " ") j++;
    if (t[j] === '"') { // champ entre guillemets ; un guillemet jamais refermé est rendu tel quel
      let k = j + 1, fin = -1; for (;;) { k = t.indexOf('"', k); if (k < 0 || k - j > 6000) break; if (t[k + 1] === '"') { k += 2; continue; } fin = k; break; }
      let f = fin + 1; while (fin >= 0 && t[f] === " ") f++;
      if (fin >= 0 && (f >= n || t[f] === sep || t[f] === "\n" || t[f] === "\r")) { l.push(t.slice(j + 1, fin).replaceAll('""', '"')); i = f; if (t[i] === sep) { i++; if (i >= n || t[i] === "\n" || t[i] === "\r") l.push(""); else continue; } if (t[i] === "\r") i++; if (t[i] === "\n") i++; T.push(l); l = []; continue; }
    }
    j = i; while (j < n && t[j] !== sep && t[j] !== "\n") j++;
    c = t.slice(i, j); l.push(c.endsWith("\r") ? c.slice(0, -1) : c);
    if (t[j] === sep) { i = j + 1; if (i < n) continue; l.push(""); } T.push(l); l = []; i = j + 1;
  }
  return T;
}
function noter(T) { // combien de lignes ressemblent à une opération, et l'en-tête parle-t-il d'argent
  let n = 0, tete = 0; for (const l of T) { if (l.length < 2 || l.length > 90) continue; let d = 0, m = 0, r = 0; for (const c of l) { const x = c.trim(); if (!x) continue; if (x.length < 40 && morceaux(x)) d++; else if (montant(x)) m++; else if (x.length < 60 && roles(x)[0]?.note > 100) r++; } if (d && m) n += 1; if (r > tete) tete = r; } return n * 2 + tete * 3;
}
export function separer(texte) {
  let t = texte.replace(/^\ufeff/, "").replace(/\0/g, ""); if (!t.includes("\n") && t.includes("\r")) t = t.replace(/\r/g, "\n");
  const dit = t.match(/^\s*sep=(.)\r?\n/i); if (dit) t = t.slice(dit[0].length);
  const tete = t.slice(0, 60000), essais = (x) => [";", "\t", ",", "|", "^", "~"].filter((s) => x.includes(s)).map((s) => [s, noter(decouper(x, s, 80))]).sort((a, b) => b[1] - a[1]);
  let E = essais(tete);
  if (!(E[0]?.[1] > 2)) { const lignes = t.split(/\r?\n/); if (lignes.filter((l) => /^".*"$/.test(l.trim())).length > lignes.length / 2) { const u = lignes.map((l) => l.trim().replace(/^"(.*)"$/, "$1").replaceAll('""', '"')).join("\n"), F = essais(u.slice(0, 60000)); if (F[0]?.[1] > (E[0]?.[1] || 0)) { t = u; E = F; } } }
  const sep = dit?.[1] || E[0]?.[0] || ";"; return { lignes: decouper(t, sep), sep, note: E[0]?.[1] || 0, texte: t };
}
// « 22/12/2026,CARTE,-45,20 » : la virgule sépare et sert aussi de décimale. On recolle seulement quand le compte y est.
export function recoller(T, sep, largeur, depuis) {
  let n = 0; if (sep !== ",") return { T, n };
  const R = T.map((l, i) => { while (l.length > largeur && l.at(-1).trim() === "") l = l.slice(0, -1); if (i <= depuis || l.length <= largeur) return l; const r = [...l]; for (let k = r.length - 2; k >= 0 && r.length > largeur; k--) if (/^\s*[-+]?\d{1,9}$/.test(r[k]) && /^\d{2}\s*$/.test(r[k + 1])) r.splice(k, 2, `${r[k].trim()},${r[k + 1].trim()}`); if (r.length === largeur) { n++; return r; } return l; }); return { T: R, n };
}
