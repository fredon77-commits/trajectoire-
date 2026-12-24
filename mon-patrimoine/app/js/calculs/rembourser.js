// Un remboursement lié à une dépense : une opération négative dans le même poste, qui garde le numéro de la dépense (rembourse). Montants en centimes.
import { cleMois } from "./budget.js";
const court = (s) => (s.length > 40 ? `${s.slice(0, 39).trimEnd()}…` : s);
const objet = (x) => x !== null && typeof x === "object";
/** La dépense, son poste et son mois. */
export function trouver(e, cle, opId) { const m = e.mois?.[cle], d = m?.depenses.find((x) => (x.ops || []).some((o) => o.id === opId)); return d ? { m, d, o: d.ops.find((o) => o.id === opId) } : null; }
/** Tout ce qui a été rendu pour cette dépense, dans tous les mois. */
export const rendus = (e, opId) => Object.values(e.mois || {}).flatMap((m) => (m.depenses || []).flatMap((d) => (d.ops || []).filter((o) => objet(o) && o.rembourse === opId && o.montant < 0).map((o) => ({ o, d, mois: m.cle }))));
export const dejaRendu = (e, opId) => rendus(e, opId).reduce((t, x) => t - x.o.montant, 0);
/** Ce qui peut encore être remboursé. */
export const resteARendre = (e, o) => Math.max(0, (o.montant || 0) - dejaRendu(e, o.id));
/** Le mois où l'argent revient : celui de la dépense, ou le mois en cours s'il existe et garde ce poste. */
export function moisPossibles(e, cle, d, reel = cleMois()) { const n = e.mois?.[reel]; return cle < reel && n?.genere && n.depenses.some((x) => x.id === d.id) ? [reel, cle] : [cle]; }
/** Pourquoi ce montant ne va pas, sinon "". */
export const refus = (e, o, v) => (!Number.isFinite(v) || v <= 0 ? "Mets le montant reçu." : v > resteARendre(e, o) ? "C’est plus que ce que tu as payé." : "");
/** Note le remboursement dans le poste. Rend l'opération, ou null. */
export function rembourser(e, cle, opId, { montant, date, compte, id, dans = cle }) {
  const t = trouver(e, cle, opId); if (!t || refus(e, t.o, montant)) return null;
  const m = e.mois[dans], d = m?.depenses.find((x) => x.id === t.d.id); if (!d) return null;
  const qui = compte && m.comptes.some((c) => c.id === compte) && compte !== d.compte ? { compte } : {}, o = { id, montant: -montant, note: court(`Remboursé : ${t.o.note || t.d.nom}`), date, rembourse: opId, ...qui };
  (d.ops ??= []).push(o); return o;
}
/** Après avoir déplacé ou supprimé la dépense : ses remboursements la suivent dans le même poste, ou partent avec elle. Rend le nombre de remboursements retirés. */
export function accorderLies(e, cle, opId) {
  const t = trouver(e, cle, opId); let n = 0;
  for (const { o, d, mois } of rendus(e, opId)) { const cible = t && e.mois[mois].depenses.find((x) => x.id === t.d.id); if (cible === d || (t && !cible)) continue; d.ops = d.ops.filter((y) => y.id !== o.id); if (cible) (cible.ops ??= []).push(o); else n++; }
  return n;
}
