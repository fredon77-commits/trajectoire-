// Un petit générateur de QR code (ISO/IEC 18004), pour ne jamais montrer un secret à un service extérieur.
// Octets seulement, correction M, versions 1 à 10 : jusqu'à 213 caractères, bien plus qu'une adresse otpauth.
const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];                                      // octets de correction par bloc, niveau M
const BLOCS = [[], [1, 16], [1, 28], [1, 44], [2, 32], [2, 43], [4, 27], [4, 31], [2, 38, 2, 39], [3, 36, 2, 37], [4, 43, 1, 44]]; // [nombre, octets de données, …]
const REPERES = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const blocs = (v) => { const L = []; for (let i = 0; i < BLOCS[v].length; i += 2) for (let n = 0; n < BLOCS[v][i]; n++) L.push(BLOCS[v][i + 1]); return L; };
const capacite = (v) => blocs(v).reduce((a, b) => a + b, 0) - (v < 10 ? 2 : 3);

// Calculs dans GF(256), polynôme 0x11D.
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const fois = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function correction(donnees, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const s = [...g, 0]; g.forEach((c, j) => { s[j + 1] ^= fois(c, EXP[i]); }); g = s; }
  const r = [...donnees, ...Array(n).fill(0)]; for (let i = 0; i < donnees.length; i++) { const c = r[i]; if (c) for (let j = 1; j <= n; j++) r[i + j] ^= fois(g[j], c); }
  return r.slice(donnees.length);
}
function octets(texte, v) {
  const T = new TextEncoder().encode(texte), bits = [], mettre = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); }, B = blocs(v), place = B.reduce((a, b) => a + b, 0);
  mettre(4, 4); mettre(T.length, v < 10 ? 8 : 16); T.forEach((o) => mettre(o, 8)); mettre(0, Math.min(4, place * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const D = []; for (let i = 0; i < bits.length; i += 8) D.push(parseInt(bits.slice(i, i + 8).join(""), 2)); for (let i = 0; D.length < place; i++) D.push(i % 2 ? 17 : 236);
  let p = 0; const parts = B.map((n) => D.slice(p, (p += n))), EC_ = parts.map((x) => correction(x, EC[v])), R = [];
  for (let i = 0; i < Math.max(...B); i++) for (const x of parts) if (i < x.length) R.push(x[i]);
  for (let i = 0; i < EC[v]; i++) for (const x of EC_) R.push(x[i]);
  return R;
}
const MASQUES = [(l, c) => (l + c) % 2, (l) => l % 2, (l, c) => c % 3, (l, c) => (l + c) % 3, (l, c) => (Math.floor(l / 2) + Math.floor(c / 3)) % 2, (l, c) => ((l * c) % 2) + ((l * c) % 3), (l, c) => (((l * c) % 2) + ((l * c) % 3)) % 2, (l, c) => (((l + c) % 2) + ((l * c) % 3)) % 2];
const bch = (x, g, n) => { let r = x << n; const d = 32 - Math.clz32(g); while (32 - Math.clz32(r) >= d) r ^= g << (32 - Math.clz32(r) - d); return (x << n) | r; };

function dessiner(R, v, masque) {
  const N = 17 + 4 * v, M = Array.from({ length: N }, () => Array(N).fill(0)), pris = Array.from({ length: N }, () => Array(N).fill(false));
  const poser = (l, c, x) => { if (l < 0 || c < 0 || l >= N || c >= N) return; M[l][c] = x ? 1 : 0; pris[l][c] = true; };
  for (const [l, c] of [[3, 3], [3, N - 4], [N - 4, 3]]) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const d = Math.max(Math.abs(a), Math.abs(b)); poser(l + a, c + b, d !== 2 && d !== 4); }
  for (let i = 8; i < N - 8; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
  const P = REPERES[v], fin = P.length - 1;
  P.forEach((l, i) => P.forEach((c, j) => { if ((i === 0 && j === 0) || (i === 0 && j === fin) || (i === fin && j === 0)) return; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) poser(l + a, c + b, Math.max(Math.abs(a), Math.abs(b)) !== 1); }));
  // Le format : niveau M (00) et masque, protégés par un code BCH, écrits deux fois.
  const f = bch(masque, 0x537, 10) ^ 0x5412, bit = (i) => (f >> i) & 1;
  for (let i = 0; i <= 5; i++) poser(i, 8, bit(i)); poser(7, 8, bit(6)); poser(8, 8, bit(7)); poser(8, 7, bit(8)); for (let i = 9; i < 15; i++) poser(8, 14 - i, bit(i));
  for (let i = 0; i < 8; i++) poser(8, N - 1 - i, bit(i)); for (let i = 8; i < 15; i++) poser(N - 15 + i, 8, bit(i)); poser(N - 8, 8, 1);
  if (v >= 7) { const w = bch(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const a = N - 11 + (i % 3), b = Math.floor(i / 3); poser(a, b, (w >> i) & 1); poser(b, a, (w >> i) & 1); } }
  // Les données, en zigzag par colonnes de deux, de droite à gauche.
  let k = 0; for (let c = N - 1, monte = true; c > 0; c -= 2, monte = !monte) { if (c === 6) c--; for (let i = 0; i < N; i++) for (const cc of [c, c - 1]) { const l = monte ? N - 1 - i : i; if (pris[l][cc]) continue; const x = k < R.length * 8 ? (R[k >> 3] >> (7 - (k & 7))) & 1 : 0; k++; M[l][cc] = x ^ (MASQUES[masque](l, cc) === 0 ? 1 : 0); } }
  return M;
}
// Note d'un dessin, selon la norme : le masque le moins piégeux pour un lecteur gagne.
function note(M) {
  const N = M.length, T = M[0].map((_, c) => M.map((l) => l[c])); let p = 0, noirs = 0;
  for (const G of [M, T]) for (const l of G) { let n = 1; for (let i = 1; i <= N; i++) if (i < N && l[i] === l[i - 1]) n++; else { if (n >= 5) p += n - 2; n = 1; } const s = l.join(""); for (let i = 0; i <= N - 11; i++) { const x = s.slice(i, i + 11); if (x === "10111010000" || x === "00001011101") p += 40; } }
  for (let l = 0; l < N; l++) for (let c = 0; c < N; c++) { noirs += M[l][c]; if (l && c && M[l][c] === M[l - 1][c] && M[l][c] === M[l][c - 1] && M[l][c] === M[l - 1][c - 1]) p += 3; }
  return p + Math.floor(Math.abs((noirs * 100) / (N * N) - 50) / 5) * 10;
}
/** @returns {number[][]} des lignes de 0 (clair) et de 1 (noir), sans la marge. */
export function matrice(texte) {
  const n = new TextEncoder().encode(texte).length; let v = 1; while (v <= 10 && capacite(v) < n) v++; if (v > 10) throw new Error("texte trop long pour ce QR code");
  const R = octets(texte, v); let mieux = null, bas = Infinity; for (let m = 0; m < 8; m++) { const M = dessiner(R, v, m), x = note(M); if (x < bas) { bas = x; mieux = M; } } return mieux;
}
/** Le dessin, toujours noir sur blanc avec sa marge de 4 cases, même en thème sombre : beaucoup de lecteurs n'aiment pas l'inverse. */
export function qr(texte, nom = "QR code") {
  const M = matrice(texte), N = M.length + 8; let d = "";
  M.forEach((l, y) => { for (let x = 0; x < l.length; x++) if (l[x]) { let n = 1; while (l[x + n]) n++; d += `M${x + 4} ${y + 4}h${n}v1h-${n}z`; x += n; } });
  return `<svg class="qr" viewBox="0 0 ${N} ${N}" role="img" aria-label="${nom}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${N}v${N}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
