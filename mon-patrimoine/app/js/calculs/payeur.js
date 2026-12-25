import { comptesDe } from "./budget.js";
/** Le compte qui a payé la dernière fois dans ce poste, d'après les dates : un vieux relevé importé ce matin ne change pas l'habitude. */
export function dernierCompte(d, permis) {
  const L = comptesDe(d).filter((c) => permis.includes(c)), R = (d?.ops || []).map((o, i) => ({ c: o.compte ?? d.compte, j: o.date || "", i })).filter((x) => L.includes(x.c)).sort((a, b) => (a.j < b.j ? 1 : a.j > b.j ? -1 : b.i - a.i));
  return R[0]?.c ?? L[0] ?? null;
}
