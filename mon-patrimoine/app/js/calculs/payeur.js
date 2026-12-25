import { comptesDe } from "./budget.js";
/** Le compte qui a payé la dernière fois dans ce poste, d'après les dates : un vieux relevé importé ce matin ne change pas l'habitude. */
export function dernierCompte(d, permis) {
  const L = comptesDe(d).filter((c) => permis.includes(c)), R = (d?.ops || []).map((o, i) => ({ c: o.compte ?? d.compte, j: o.date || "", i })).filter((x) => L.includes(x.c)).sort((a, b) => (a.j < b.j ? 1 : a.j > b.j ? -1 : b.i - a.i));
  return R[0]?.c ?? L[0] ?? null;
}
const plat = (s) => String(s ?? "").trim().toLowerCase();
/** La personne qui écrit : celle qui porte le prénom de l'appli, ou « Moi ». null quand rien ne le dit. */
export const moi = (E) => { const G = (E?.personnes || []).filter((p) => !p.commun); return (plat(E?.prenom) && G.find((p) => plat(p.nom) === plat(E.prenom))) || G.find((p) => plat(p.nom) === "moi") || null; };
/** Ce compte est celui d'une autre personne du foyer que celle qui écrit. */
export const chezLautre = (id, m, E) => { const je = moi(E), c = m.comptes.find((x) => x.id === id), p = c && E.personnes.find((x) => x.id === c.personne); return !!je && !!p && !p.commun && p.id !== je.id; };
/** Le compte d'une dépense écrite sans dire qui a payé : le dernier utilisé, mais jamais celui de l'autre quand le poste a aussi un des siens, ou un compte commun. */
export function monCompte(d, m, E) {
  const tous = m.comptes.map((c) => c.id), miens = tous.filter((c) => !chezLautre(c, m, E)); return (comptesDe(d).some((c) => miens.includes(c)) ? dernierCompte(d, miens) : null) ?? dernierCompte(d, tous);
}
