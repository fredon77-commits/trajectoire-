// Petits calculs purs des écrans du patrimoine : crédit, livret, gain de chaque vente, tracé des graphiques.
import { derouler, coutVendu } from "./mouvements.js";

// Un crédit remboursé chaque mois : quand il finit et ce qu'il coûtera encore. mois null : on ne sait pas. jamais : la mensualité ne couvre pas les intérêts.
export function finCredit(reste, mensualite, taux, jour = new Date()) {
  if (!(reste > 0) || !(mensualite > 0)) return { mois: null, interets: null, fin: null, jamais: false };
  const t = (taux || 0) / 1200, base = { mois: null, interets: null, fin: null }; if (t && reste * t >= mensualite) return { ...base, jamais: true };
  const n = t ? -Math.log(1 - (reste * t) / mensualite) / Math.log(1 + t) : reste / mensualite, mois = Math.max(1, Math.ceil(n - 1e-9));
  return { mois, interets: taux === null || taux === undefined ? null : Math.max(0, Math.round(n * mensualite - reste)), fin: new Date(jour.getFullYear(), jour.getMonth() + mois, 1), jamais: false };
}
/** Quand ce crédit finit, dit pareil par sa fiche et par Pépite. L'année que la personne a donnée d'abord. Sinon une date calculée, avec le taux seulement : sans lui, elle serait fausse de plusieurs mois.
 * -> { quand: "2031" ou "mars 2031", annee, mois } ; { jamais: true } si la mensualité ne couvre pas les intérêts ; { manque: "le taux…" } si on ne peut pas le dire. */
export function finDite(a, jour = new Date()) {
  const taux = tauxDe(a.taux, a), f = finCredit(a.valeur || 0, a.mensualite, taux, jour); if (f.jamais && taux !== null) return { jamais: true }; if (a.fin >= jour.getFullYear()) return { quand: `${a.fin}`, annee: true, mois: null };
  return taux !== null && f.mois ? { quand: f.fin.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), annee: false, mois: f.mois } : { manque: a.mensualite ? "le taux, ou la dernière année" : "la mensualité et le taux, ou la dernière année" };
}
// Un prêt entre proches sans taux écrit est à 0 %, comme un découvert ou un impôt à payer : tout ce qui est payé fait baisser la dette. Pour les autres crédits, un taux vide reste inconnu : null.
const SANS_INTERET = ["pret-familial", "impots-dus", "decouvert"];
export const tauxDe = (taux, a) => (typeof taux === "number" ? taux : SANS_INTERET.includes(a.classe) ? 0 : null);
// Une mensualité paie d'abord les intérêts, puis l'assurance si on la connaît. Seul le reste rembourse le capital. null : taux inconnu.
export function partCapital(reste, mensualite, taux, assurance = 0) {
  if (typeof taux !== "number" || !(reste > 0) || !(mensualite > 0)) return null;
  const interets = Math.round((reste * taux) / 1200), capital = Math.min(reste, Math.max(0, mensualite - interets - (assurance || 0))); return { interets, capital, reste: reste - capital };
}
/** Ce qu'il doit rester d'un crédit aujourd'hui, si toutes les mensualités sont passées depuis la dernière fois. Une proposition, jamais écrite sans la personne.
 * auPlus : sans taux, je ne sais pas ce qui part en intérêts, donc on a remboursé au plus cette somme. compris : le montant noté est tout ce qui reste à verser, intérêts dedans (a.compris) ; chaque mensualité le baisse en entier. -> { mois, reste, rembourse, auPlus, compris } ou null */
export function resteProbable(a, jour) {
  const depuis = a.maj || a.suivi?.at(-1)?.[0], du = a.valeur || 0; if (!depuis || !(a.mensualite > 0) || !(du > 0) || depuis >= jour) return null;
  const mois = (+jour.slice(0, 4) - +depuis.slice(0, 4)) * 12 + +jour.slice(5, 7) - +depuis.slice(5, 7) - (jour.slice(8) < depuis.slice(8) && !finDeMois(jour) ? 1 : 0); if (mois < 1) return null;
  const taux = tauxDe(a.taux, a); let reste = du; for (let i = 0; i < mois && reste > 0; i++) reste = taux === null ? Math.max(0, reste - a.mensualite) : partCapital(reste, a.mensualite, taux, a.assurance || 0).reste;
  return reste < du ? { mois, reste, rembourse: du - reste, auPlus: taux === null && !a.compris, ...(a.compris ? { compris: true } : {}) } : null;
}
const finDeMois = (j) => new Date(Date.UTC(+j.slice(0, 4), +j.slice(5, 7), 0)).getUTCDate() === +j.slice(8);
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
