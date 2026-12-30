// Le mois jour après jour : ce qu'il y aura sur les comptes chaque soir, charges, revenus et dépenses prévues compris. Module pur.
//   jourAJour(mois, { jour, b }) : jour, aujourd'hui (Date). b, le bilan déjà calculé. Rend null si on ne peut rien dire (mois passé, solde manquant, moins de trois jours).
//   { S: [{ j, v }], bas: { j, v }, fin, du, apres, attendus, sansDate }
//     S : chaque soir, du jour à la fin du mois. Les dépenses prévues partent au même rythme chaque jour : le dernier soir est exactement la fin de mois affichée, moins l'argent en retard.
//     bas : le soir le plus bas (le premier, à égalité). apres : le revenu qui arrive le lendemain de ce soir-là, ou null. attendus : revenus en retard ou sans jour, pas comptés. sansDate : charges sans jour, comptées tout de suite.
import { bilan, cleMois, enCaisse, estPassee, joursRestants, somme } from "./budget.js";

export function jourAJour(mois, { jour = new Date(), b = bilan(mois) } = {}) {
  const futur = mois.cle > cleMois(jour), n = joursRestants(mois.cle, jour); if (n < 3 || !mois.comptes.length || mois.comptes.some((c) => !Number.isFinite(c.solde))) return null;
  const du = futur ? 1 : jour.getDate(), dernier = du + n - 1, le = (x) => (x.jour ? Math.min(x.jour, dernier) : 0), reste = (l) => mois[l].filter((x) => !estPassee(x) && x.montant > 0);
  const R = reste("revenus"), C = reste("charges"), sur = R.filter((r) => le(r) > du || (futur && r.jour)), attendus = R.filter((r) => !sur.includes(r)), ici = enCaisse(mois, b) - (b.gelReste || 0);
  const S = Array.from({ length: n }, (_, i) => { const k = du + i; return { j: k, v: ici + somme(sur.filter((r) => le(r) <= k), (r) => r.montant) - somme(C.filter((c) => le(c) <= k), (c) => c.montant) - Math.round((b.resteBudgets * (i + 1)) / n) }; });
  const bas = S.reduce((m, x) => (x.v < m.v ? x : m)), apres = sur.filter((r) => le(r) === bas.j + 1).sort((x, y) => y.montant - x.montant)[0] || null;
  return { S, bas, fin: S.at(-1).v, du, apres, attendus, sansDate: C.filter((c) => !c.jour) };
}
