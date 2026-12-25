// Petits calculs purs des écrans du patrimoine : crédit, livret, gain de chaque vente, tracé des graphiques.
import { derouler, coutVendu } from "./mouvements.js";

// Un crédit remboursé chaque mois : quand il finit et ce qu'il coûtera encore. mois null : on ne sait pas. jamais : la mensualité ne couvre pas les intérêts.
export function finCredit(reste, mensualite, taux, jour = new Date()) {
  if (!(reste > 0) || !(mensualite > 0)) return { mois: null, interets: null, fin: null, jamais: false };
  const t = (taux || 0) / 1200, base = { mois: null, interets: null, fin: null }; if (t && reste * t >= mensualite) return { ...base, jamais: true };
  const n = t ? -Math.log(1 - (reste * t) / mensualite) / Math.log(1 + t) : reste / mensualite, mois = Math.max(1, Math.ceil(n - 1e-9));
  return { mois, interets: taux === null || taux === undefined ? null : Math.max(0, Math.round(n * mensualite - reste)), fin: new Date(jour.getFullYear(), jour.getMonth() + mois, 1), jamais: false };
}
// Une mensualité paie d'abord les intérêts, puis l'assurance si on la connaît. Seul le reste rembourse le capital. null : taux inconnu.
export function partCapital(reste, mensualite, taux, assurance = 0) {
  if (typeof taux !== "number" || !(reste > 0) || !(mensualite > 0)) return null;
  const interets = Math.round((reste * taux) / 1200), capital = Math.min(reste, Math.max(0, mensualite - interets - (assurance || 0))); return { interets, capital, reste: reste - capital };
}
// Le gain pris par chaque vente : { id de la vente : centimes, ou null si le prix d'achat manque }. Une ligne suivie en euros n'a de gain que si la personne a dit ce que la part vendue avait coûté.
export function gainsVentes(ops, parts) {
  const R = {}; if (!parts) { for (const o of ops) if (coutVendu(o) !== null) R[o.id] = (o.montant || 0) - coutVendu(o); return R; } let avant = 0;
  ops.forEach((o, i) => { const e = derouler(ops.slice(0, i + 1), parts).encaisse; if (o.t === "vente") R[o.id] = e === null || avant === null ? null : e - avant; avant = e; });
  return R;
}
// Au plus n points, sans jamais perdre un sommet ni un creux.
export function eclaircir(S, n = 180) {
  if (S.length <= n) return S;
  const pas = (S.length - 2) / (n / 2 - 1), L = [S[0]], dernier = S[S.length - 1];
  for (let i = 1; i < S.length - 1; i += pas) {
    const T = S.slice(Math.floor(i), Math.min(S.length - 1, Math.max(Math.floor(i) + 1, Math.floor(i + pas)))); if (!T.length) continue;
    const b = T.reduce((m, x) => (x.v < m.v ? x : m)), k = T.reduce((m, x) => (x.v > m.v ? x : m)); L.push(...(b === k ? [b] : b.t < k.t ? [b, k] : [k, b]));
  }
  return [...L, dernier];
}
// Rectangles d'une mosaïque, les plus carrés possible. La surface suit la valeur.
export function carreler(L, W = 100, H = 70) {
  const T = L.reduce((t, x) => t + x.valeur, 0), R = [], A = [...L].sort((a, b) => b.valeur - a.valeur).map((x) => ({ x, s: (x.valeur / T) * W * H }));
  let x = 0, y = 0, w = W, hh = H;
  const total = (B) => B.reduce((t, b) => t + b.s, 0), pire = (B, c) => { const s = total(B), S = B.map((b) => b.s), M = Math.max(...S), m = Math.min(...S); return Math.max((c * c * M) / (s * s), (s * s) / (c * c * m)); };
  while (A.length) {
    const c = Math.min(w, hh), B = [A.shift()]; while (A.length && pire([...B, A[0]], c) <= pire(B, c)) B.push(A.shift());
    const e = total(B) / c; let k = 0;
    for (const b of B) { const l = b.s / e; R.push(w >= hh ? { ...b.x, x, y: y + k, w: e, h: l } : { ...b.x, x: x + k, y, w: l, h: e }); k += l; }
    if (w >= hh) { x += e; w -= e; } else { y += e; hh -= e; }
  }
  return R;
}
