// Préparer une image pour qu'on puisse y lire du texte : partout du sombre sur du blanc, même quand l'écran mélange clair et foncé. Que des calculs, sur l'appareil.
// normaliser({ data, width, height }) -> { l, h, g } : g, un octet par point (0 : encre, 255 : fond).
export function normaliser({ data: D, width: l, height: h }, { bloc = Math.max(8, Math.round(l / 60)), plein = 150 } = {}) {
  const bl = Math.ceil(l / bloc), bh = Math.ceil(h / bloc), F = new Uint8Array(bl * bh * 3), Y = new Uint8Array(bl * bh), g = new Uint8Array(l * h), n = new Int32Array(32), r = new Float64Array(96);
  // Le fond de chaque carré : la couleur la plus fréquente.
  for (let j = 0; j < bh; j++) for (let i = 0; i < bl; i++) {
    n.fill(0); r.fill(0); const x1 = Math.min(l, (i + 1) * bloc), y1 = Math.min(h, (j + 1) * bloc);
    for (let y = j * bloc; y < y1; y++) for (let x = i * bloc, p = (y * l + x) * 4; x < x1; x++, p += 4) { const k = (D[p] * 77 + D[p + 1] * 150 + D[p + 2] * 29) >> 11; n[k]++; r[k * 3] += D[p]; r[k * 3 + 1] += D[p + 1]; r[k * 3 + 2] += D[p + 2]; }
    let m = 0; for (let k = 1; k < 32; k++) if (n[k] > n[m]) m = k; const b = j * bl + i; for (let c = 0; c < 3; c++) F[b * 3 + c] = r[m * 3 + c] / n[m]; Y[b] = m;
  }
  // Un carré tout rempli par une grosse lettre prend le fond de ses voisins : la valeur du milieu, autour de lui.
  const G = new Uint8Array(F.length), V = []; for (let j = 0; j < bh; j++) for (let i = 0; i < bl; i++) { V.length = 0; for (let y = Math.max(0, j - 2); y <= Math.min(bh - 1, j + 2); y++) for (let x = Math.max(0, i - 2); x <= Math.min(bl - 1, i + 2); x++) V.push(y * bl + x); V.sort((a, b) => Y[a] - Y[b]); const m = V[V.length >> 1], b = j * bl + i; for (let c = 0; c < 3; c++) G[b * 3 + c] = F[m * 3 + c]; }
  for (let y = 0; y < h; y++) { const j = ((y / bloc) | 0) * bl; for (let x = 0, p = y * l * 4; x < l; x++, p += 4) { const b = (j + ((x / bloc) | 0)) * 3, a = Math.abs(D[p] - G[b]), v = Math.abs(D[p + 1] - G[b + 1]), u = Math.abs(D[p + 2] - G[b + 2]), d = a > v ? (a > u ? a : u) : v > u ? v : u; g[y * l + x] = d >= plein ? 0 : 255 - ((d * 255) / plein) | 0; } }
  return { l, h, g };
}
/** Un morceau, agrandi e fois, avec une marge blanche : on relit mieux un montant seul et grand. Une encre pâle est remontée au noir. */
export function morceau({ l, h, g }, x0, y0, x1, y1, e = 1, marge = 12) {
  x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(l, Math.ceil(x1)); y1 = Math.min(h, Math.ceil(y1)); let m = 255; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (g[y * l + x] < m) m = g[y * l + x]; const k = m < 190 ? 255 / (255 - m) : 1, L = Math.max(1, Math.round((x1 - x0) * e)), H = Math.max(1, Math.round((y1 - y0) * e)), R = { l: L + 2 * marge, h: H + 2 * marge }, r = new Uint8Array(R.l * R.h).fill(255);
  for (let y = 0; y < H; y++) { const v = Math.min(y1 - 1, Math.max(y0, y0 + (y + 0.5) / e - 0.5)), a = v | 0, b = Math.min(y1 - 1, a + 1), fy = v - a; for (let x = 0; x < L; x++) { const u = Math.min(x1 - 1, Math.max(x0, x0 + (x + 0.5) / e - 0.5)), c = u | 0, d = Math.min(x1 - 1, c + 1), fx = u - c; r[(y + marge) * R.l + x + marge] = 255 - k * (255 - ((g[a * l + c] * (1 - fx) + g[a * l + d] * fx) * (1 - fy) + (g[b * l + c] * (1 - fx) + g[b * l + d] * fx) * fy)); } }
  return { ...R, g: r };
}
/** Le format le plus simple que le lecteur ouvre : un en-tête, puis les points. */
export function enPgm({ l, h, g }) { const t = new TextEncoder().encode(`P5\n${l} ${h}\n255\n`), r = new Uint8Array(t.length + g.length); r.set(t); r.set(g, t.length); return r; }
/** Les taches d'encre d'un rectangle, de gauche à droite : [{ x, x1, y, y1, n, haut, milieu, bas }] ; haut, milieu et bas : la largeur d'encre à ces hauteurs, pour distinguer ▲ de ▼ (et d'un 7). */
export function taches({ l, h, g }, x0, y0, x1, y1, seuil = 140) {
  x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(l, Math.ceil(x1)); y1 = Math.min(h, Math.ceil(y1)); const L = x1 - x0, H = y1 - y0; if (L < 1 || H < 1) return []; const vu = new Uint8Array(L * H), P = new Int32Array(L * H), R = [];
  for (let d = 0; d < L * H; d++) { if (vu[d] || g[(y0 + ((d / L) | 0)) * l + x0 + (d % L)] >= seuil) continue; let n = 0, k = 0, a = L, b = 0, c = H, e = 0; P[n++] = d; vu[d] = 1; while (k < n) { const p = P[k++], x = p % L, y = (p / L) | 0; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > e) e = y; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const u = x + i, v = y + j, q = v * L + u; if (u < 0 || v < 0 || u >= L || v >= H || vu[q] || g[(y0 + v) * l + x0 + u] >= seuil) continue; vu[q] = 1; P[n++] = q; } }
    if (n < 3) continue; const q = Math.max(1, (e - c + 1) >> 2); let t = 0, z = 0, m = 0; for (let i = 0; i < n; i++) { const y = (P[i] / L) | 0; if (y < c + q) t++; else if (y > e - q) z++; else if (Math.abs(y - (c + e) / 2) < q / 2) m++; } R.push({ x: x0 + a, x1: x0 + b + 1, y: y0 + c, y1: y0 + e + 1, n, haut: t / q, bas: z / q, milieu: m / q }); }
  return R.sort((a, b) => a.x - b.x);
}
