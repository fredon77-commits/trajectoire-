// Lire une image avec le lecteur de l'appareil : une fois pour les mots, puis une deuxième fois, de près, pour chaque nombre. Deux lectures d'accord : le nombre est sûr. Sinon il est montré à vérifier.
// lireImage({ data, width, height }, lire) -> { l, h, mots: [{ s, x, x1, y, y1, h, encre, teinte, sur }] }
//   lire(pgm, { psm, liste }) -> [{ t, c, x0, y0, x1, y1 }], le moteur (ouvrier dans le site, Node dans les essais)
//   signe : 1 ou -1 quand un plus, un moins, ▲ ou ▼ est dessiné devant le nombre, sinon 0.
//   encre : 0 à 255, un texte gris est plus pâle ; teinte : "vert", "rouge" ou null ; sur : false quand deux lectures d'un nombre se contredisent.
import { normaliser, morceau, enPgm, taches } from "./pixels.js";

const CHIFFRES = "0123456789,.+-−€%$£/: ", mediane = (L) => [...L].sort((a, b) => a - b)[L.length >> 1] ?? 0;
const nombreux = (s) => { const n = (s.match(/\d/g) || []).length; return n > 0 && (s.match(/\p{L}/gu) || []).filter((c) => !/[OoIlSBxX]/.test(c)).length <= (/\p{Sc}|EUR/u.test(s) ? 3 : 0); };
/** L'écriture d'un nombre, sans ce que le lecteur ajoute autour. */
export const net = (s) => String(s).replace(/[−–—]/g, "-").replace(/[\s\u202f\u00a0]+/g, "").replace(/^[^\d+-]+/, "").replace(/[^\d€%$£]+$/, "");
const chiffres = (s) => net(s).replace(/[^\d]/g, ""), forme = (s) => /^[+-]?\d{1,3}(?:\d{3})*(?:[.,]\d+)?[€%$£]?$/.test(net(s));

function couleur(D, L, m, G) { // la couleur des points d'encre, moyenne
  let r = 0, v = 0, b = 0, n = 0, t = 0; for (let y = m.y; y < m.y1; y++) for (let x = m.x; x < m.x1; x++) { const g = G.g[y * L + x]; if (g > 110) continue; const p = (y * L + x) * 4; r += D[p]; v += D[p + 1]; b += D[p + 2]; n++; t += 255 - g; }
  if (!n) return { encre: 0, teinte: null }; r /= n; v /= n; b /= n; return { encre: Math.round(t / n), teinte: v > r + 28 && v > b + 12 ? "vert" : r > v + 45 && r > b + 25 ? "rouge" : null };
}
// Ce que le dessin dit d'un nombre, sans le lire : son signe, et où tombe sa virgule. Une virgule perdue multiplierait un montant par cent.
function dessin(G, z, gauche, droite) {
  const e = z.y1 - z.y, T = taches(G, Math.max(gauche + 1, z.x - e * 1.7), z.y - e * 0.12, Math.min(droite - 1, z.x1 + e * 0.35), z.y1 + e * 0.35), H = Math.max(...T.map((t) => t.y1 - t.y), 1), grand = T.filter((t) => t.y1 - t.y > 0.62 * H), un = grand[0]; if (!un) return { signe: 0, apres: null };
  const haut = Math.min(...grand.map((t) => t.y)), bas = grand.map((t) => t.y1).sort((a, b) => a - b)[grand.length >> 1], de = (t) => ({ w: t.x1 - t.x, h: t.y1 - t.y, m: (t.y + t.y1) / 2 });
  let signe = 0; for (const t of T) { const { w, h, m } = de(t), pres = un.x - t.x1 < 1.1 * H, milieu = m > haut + 0.25 * H && m < haut + 0.8 * H; if (t.x > un.x + 1 || !pres) continue; if (t !== un && milieu && h < 0.26 * H && w > 1.5 * h && w > 0.2 * H && w < H) signe = -1; else if (t !== un && milieu && h > 0.35 * H && h < 0.85 * H && Math.abs(w - h) < 0.25 * h && t.n < 0.62 * w * h && Math.abs(t.haut - t.bas) < 0.25 * w) signe = 1; else if (w > 0.7 * h && w < 2.2 * h && t.n > 0.42 * w * h && t.n < 0.7 * w * h && t.milieu > 0.36 * w && t.milieu < 0.68 * w && Math.max(t.haut, t.bas) > 2.2 * Math.min(t.haut, t.bas) && h > 0.3 * H) signe = t.bas > t.haut ? 1 : -1; }
  const points = T.filter((t) => { const { w, h } = de(t); return h < 0.45 * H && w < 0.4 * H && t.y > haut + 0.62 * H && t.y < bas + 0.1 * H && t.x > un.x; }), v = points.at(-1); return { signe, apres: v ? grand.filter((t) => t.x + (t.x1 - t.x) / 2 > v.x1 - 1).length : null, points: points.length };
}
// Remettre une virgule que la lecture a perdue : le dessin dit combien de chiffres la suivent.
function virgule(s, d) { if (d.apres === null || /[.,:/]/.test(s)) return s; const n = d.apres - (/[€%$£]\s*$/.test(s) ? 1 : 0), c = chiffres(s); if (n < 1 || n >= c.length) return null; let k = 0, i = s.length; while (i > 0 && k < n) if (/\d/.test(s[--i])) k++; return `${s.slice(0, i).trimEnd()},${s.slice(i)}`; }
// La taille d'encre d'un mot : sa boîte resserrée sur ce qui est vraiment écrit.
function serrer(m, G) { let x0 = m.x1, x1 = m.x, y0 = m.y1, y1 = m.y; for (let y = m.y; y < m.y1; y++) for (let x = m.x; x < m.x1; x++) if (G.g[y * G.l + x] < 140) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 <= x0 || y1 <= y0 ? m : { ...m, x: x0, x1: x1 + 1, y: y0, y1: y1 + 1 }; }

// Le lecteur donne parfois à un mot une boîte qui déborde sur le suivant : elle s'arrête où l'autre commence.
function rogner(M) { for (const m of M) for (const n of M) if (n !== m && n.x > m.x + 4 && n.x < m.x1 - 2 && Math.min(m.y1, n.y1) - Math.max(m.y, n.y) > 0.5 * Math.min(m.y1 - m.y, n.y1 - n.y) && n.x1 - n.x < 4 * (m.x1 - m.x)) m.x1 = Math.max(m.x + 4, n.x - 1); return M; }
// Un montant sans rien d'écrit à sa gauche, alors que les autres ont un nom : la première lecture a sauté le nom. On relit cette rangée-là, seule.
async function sauter(M, G, lire, l) {
  const N = M.filter((m) => /\d[.,]\d\d|€/.test(m.s) && nombreux(m.s) && m.x1 > 0.72 * l), nus = N.filter((m) => { const e = m.y1 - m.y; return !M.some((w) => w !== m && w.x1 < m.x - 1.2 * e && /\p{L}{2}/u.test(w.s) && w.y < m.y1 + 1.6 * e && w.y1 > m.y - 1.6 * e); }); if (!nus.length || nus.length > 0.5 * N.length || N.length < 3) return [];
  const R = []; for (const m of nus.slice(0, 12)) { const e = Math.max(10, m.y1 - m.y), y = Math.max(0, m.y - 0.8 * e), y1 = Math.min(G.h, m.y1 + 1.1 * e), voisins = M.filter((w) => w.x1 < m.x && /\p{L}{3}/u.test(w.s)).map((w) => w.x).sort((a, b) => a - b), x = Math.max(0, (voisins[voisins.length >> 2] ?? 0) - 0.4 * e), x1 = m.x - 0.8 * e; if (x1 - x < 3 * e) continue; const k = Math.min(1.5, 34 / e), I = morceau(G, x, y, x1, y1, k, 14); for (const w of await lire(enPgm(I), { psm: 6 })) if (/\p{L}{2}/u.test(w.t) && w.c > 40) R.push({ s: w.t.trim(), c: w.c, x: Math.max(0, Math.round(x + (w.x0 - 14) / k)), x1: Math.min(l, Math.round(x + (w.x1 - 14) / k)), y: Math.max(0, Math.round(y + (w.y0 - 14) / k)), y1: Math.min(G.h, Math.round(y + (w.y1 - 14) / k)) }); }
  return R;
}

export async function lireImage(image, lire, { suivre = () => {} } = {}) {
  const { data: D, width: l, height: h } = image, G = normaliser(image), brut = await lire(enPgm(G), { psm: 11 }); suivre(0.5);
  const boite = (w) => ({ s: w.t.trim(), c: w.c, x: Math.max(0, w.x0), x1: Math.min(l, w.x1), y: Math.max(0, w.y0), y1: Math.min(h, w.y1) }); let M = rogner(brut.filter((w) => w.t.trim() && w.x1 > w.x0 && w.y1 > w.y0).map(boite)).map((m) => serrer(m, G)); M.push(...(await sauter(M, G, lire, l)).map((m) => serrer(m, G))); if (!M.length) return { l, h, mots: [] };
  const H = mediane(M.map((m) => m.y1 - m.y)); M = M.filter((m) => !(m.s.length < 3 && m.y1 - m.y > 1.9 * H)).filter((m) => m.y1 - m.y > H * 0.25 || /[-−–—.·•]/.test(m.s)); for (const m of M) Object.assign(m, couleur(D, l, m, G));
  // Les morceaux d'un même nombre, « 1 » « 284,55 » « € », relus ensemble de plus près.
  const Z = []; for (const m of [...M].sort((a, b) => a.x - b.x)) {
    if (!nombreux(m.s) && !/^[-+−–—€%$£.,]+$|^EUR$/.test(m.s)) continue; const e = m.y1 - m.y, z = Z.find((z) => m.x - z.x1 < 0.75 * Math.max(z.y1 - z.y, e) && m.x - z.x1 > -2 && Math.min(z.y1, m.y1) - Math.max(z.y, m.y) > 0.4 * Math.min(z.y1 - z.y, e)); if (z) { z.M.push(m); z.x1 = Math.max(z.x1, m.x1); z.y = Math.min(z.y, m.y); z.y1 = Math.max(z.y1, m.y1); } else Z.push({ M: [m], x: m.x, x1: m.x1, y: m.y, y1: m.y1 }); }
  let fait = 0; for (const z of Z) {
    const s = z.M.map((m) => m.s).join(" "); if (!/\d/.test(s)) continue; const e = Math.max(8, z.y1 - z.y), fleche = M.filter((m) => !z.M.includes(m) && m.s.length < 3 && !/\d{2}/.test(m.s) && m.x1 <= z.x + 2 && z.x - m.x1 < 1.1 * e && m.x1 - m.x < 1.5 * e && m.y < z.y1 && m.y1 > z.y).at(-1), gauche = Math.max(0, ...M.filter((m) => !z.M.includes(m) && m !== fleche && m.x1 <= z.x && m.y < z.y1 && m.y1 > z.y).map((m) => m.x1)), droite = Math.min(l, ...M.filter((m) => !z.M.includes(m) && m.x >= z.x1 && m.y < z.y1 && m.y1 > z.y).map((m) => m.x));
    const lu = [s]; for (const [t, marge] of [[34, 0.35], [46, 0.2], [27, 0.3]]) { const I = morceau(G, Math.max(gauche + 1, z.x - e * 0.9), z.y - e * marge, Math.min(droite - 1, z.x1 + e * 0.9), z.y1 + e * marge, t / e, 14), R = await lire(enPgm(I), { psm: 7, liste: CHIFFRES }); lu.push(R.sort((a, b) => a.x0 - b.x0).map((w) => w.t).join(" ")); if (lu.length === 3 && chiffres(lu[1]) === chiffres(lu[2]) && (chiffres(lu[0]) === chiffres(lu[1]) || (forme(lu[1]) && !forme(lu[0])))) break; }
    const voix = new Map(); for (const x of lu) { const k = chiffres(x); if (k) voix.set(k, (voix.get(k) || 0) + (forme(x) ? 1.1 : 1)); } const [k, n] = [...voix].sort((a, b) => b[1] - a[1])[0] || ["", 0];
    z.lectures = lu; z.sur = n >= 2 && lu.filter((x) => forme(x) && chiffres(x) !== k).length * 3 <= lu.length - 1; z.s = lu.filter((x) => chiffres(x) === k).sort((a, b) => (forme(b) ? 1 : 0) - (forme(a) ? 1 : 0) || net(b).length - net(a).length)[0] || s;
    const d = dessin(G, z, gauche, droite), v = virgule(z.s, d); if (v === null) z.sur = false; else z.s = v; z.signe = d.signe; if (fleche && d.signe) fleche.s = ""; suivre(0.5 + (0.5 * ++fait) / Z.length);
  }
  const pris = new Map(); for (const z of Z) if (z.lectures) z.M.forEach((m, i) => pris.set(m, i ? null : { ...m, s: z.s.replace(/\s+/g, " ").trim(), x: z.x, x1: z.x1, y: z.y, y1: z.y1, sur: z.sur, signe: z.signe, lectures: z.lectures, encre: Math.max(...z.M.map((w) => w.encre)), teinte: z.M.map((w) => w.teinte).find(Boolean) || null }));
  return { l, h, mots: M.filter((m) => m.s).flatMap((m) => (pris.has(m) ? (pris.get(m) ? [pris.get(m)] : []) : [m])).map((m) => ({ ...m, h: m.y1 - m.y })) };
}
