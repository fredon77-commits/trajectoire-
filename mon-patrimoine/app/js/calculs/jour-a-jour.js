// Le mois jour après jour : ce qu'il y aura sur les comptes chaque soir, charges, revenus et dépenses prévues compris. Module pur.
//   jourAJour(mois, { jour, b }) : jour, aujourd'hui (Date). b, le bilan déjà calculé. Rend null si on ne peut rien dire (mois passé, solde manquant, moins de trois jours).
//   { S: [{ j, v }], bas: { j, v }, fin, du, apres, attendus, sansDate }
//     S : chaque soir, du jour à la fin du mois. Les dépenses prévues partent au même rythme chaque jour : le dernier soir est exactement la fin de mois affichée.
//     Une épargne gelée sort le premier soir où tout ce qui suit la supporte, matelas gardé : la virer avant la paye creuserait un trou qui n'existe pas.
//     bas : le soir le plus bas (le premier, à égalité). apres : le revenu qui arrive le lendemain de ce soir-là, ou null. attendus : revenus en retard ou sans jour, comptés seulement le dernier soir : le creux reste prudent, et la fin est la même partout. sansDate : charges sans jour, comptées tout de suite.
import { programmer, bilan, cleMois, comptesDe, enCaisse, estPassee, joursRestants, jourReel, resteDe, somme } from "./budget.js";

export function jourAJour(M, { jour = new Date(), b = bilan(M) } = {}) {
  const mois = programmer(M, jour);
  const futur = mois.cle > cleMois(jour), n = joursRestants(mois.cle, jour); if (n < 3 || !mois.comptes.length || mois.comptes.some((c) => !Number.isFinite(c.solde))) return null;
  const du = futur ? 1 : jour.getDate(), dernier = du + n - 1, le = (x) => (x.jour ? Math.min(x.jour, dernier) : 0), reste = (l) => mois[l].filter((x) => !estPassee(x) && x.montant > 0);
  const R = reste("revenus"), C = reste("charges"), sur = R.filter((r) => le(r) > du || (futur && r.jour)), attendus = R.filter((r) => !sur.includes(r)), ici = enCaisse(mois, b);
  const S = Array.from({ length: n }, (_, i) => { const k = du + i; return { j: k, v: ici + somme(sur.filter((r) => le(r) <= k), (r) => r.montant) + (k === dernier ? somme(attendus, (r) => r.montant) : 0) - somme(C.filter((c) => le(c) <= k), (c) => c.montant) - Math.round((b.resteBudgets * (i + 1)) / n) }; });
  const g = b.gelReste || 0; if (g) { const bout = S.at(-1).v - g, garde = Math.min(b.matelas || 0, bout), k = S.findIndex((_, i) => Math.min(...S.slice(i).map((x) => x.v)) - g >= garde); for (const x of S.slice(k < 0 ? n - 1 : k)) x.v -= g; }
  const bas = S.reduce((m, x) => (x.v < m.v ? x : m)), apres = sur.filter((r) => le(r) === bas.j + 1).sort((x, y) => y.montant - x.montant)[0] || null;
  return { S, bas, fin: S.at(-1).v, du, apres, attendus, sansDate: C.filter((c) => !c.jour) };
}

const euros = (c) => Math.floor(c / 100) * 100;
/** Un compte peut passer sous zéro avant la paye alors que tous ensemble, ça tient : les courses partent du commun, l'argent attend sur l'autre. Pour le mois en cours seulement.
 *   ici : { id: ce qu'il y a dessus aujourd'hui }, virements proposés pour aujourd'hui compris. Une rentrée sans jour, ou en retard, n'est pas comptée.
 *   -> [{ id, j, v, revenu, aide: { de, montant } | null }], le plus creux d'abord. j : le soir le plus bas. aide : ce qu'un autre compte peut avancer sans passer lui-même sous zéro. */
export function creuxParCompte(mois, { jour = new Date(), ici = {} } = {}) {
  const B = lePlusBas(mois, { jour, ici });
  return B.filter((x) => x.v <= -2000 && ici[x.id] >= 0).sort((x, y) => x.v - y.v).map((x) => {
    const D = B.filter((y) => y.id !== x.id && y.v >= 2000).sort((y, z) => z.v - y.v)[0]; return { ...x, aide: D ? { de: D.id, montant: Math.min(euros(D.v), Math.ceil(-x.v / 100) * 100) } : null };
  });
}
/** Le soir le plus bas de chaque compte d'ici la fin du mois : [{ id, j, v, revenu }], ou [] quand on ne peut pas le dire. */
export function lePlusBas(M, { jour = new Date(), ici = {} } = {}) {
  const mois = programmer(M, jour);
  const C = mois.comptes, n = joursRestants(mois.cle, jour); if (mois.cle !== cleMois(jour) || n < 3 || C.length < 2 || C.some((c) => !Number.isFinite(ici[c.id]))) return [];
  const du = jour.getDate(), fin = du + n - 1, ou = (c) => (C.some((x) => x.id === c) ? c : C[0].id), le = (x) => (x.jour ? Math.min(jourReel(mois.cle, x.jour), fin) : 0);
  const bas = (c) => {
    const R = mois.revenus.filter((r) => !estPassee(r) && r.montant > 0 && r.jour > du && ou(r.compte) === c), K = mois.charges.filter((x) => !estPassee(x) && x.montant > 0 && ou(x.compte) === c), budgets = somme(mois.depenses, (d) => somme([...new Set(comptesDe(d))].filter((y) => ou(y) === c), (y) => resteDe(d, y) || 0));
    const S = Array.from({ length: n }, (_, i) => { const k = du + i; return { j: k, v: ici[c] + somme(R.filter((r) => Math.min(r.jour, fin) <= k), (r) => r.montant) - somme(K.filter((x) => le(x) <= k), (x) => x.montant) - Math.round((budgets * (i + 1)) / n) }; }), b = S.reduce((m, x) => (x.v < m.v ? x : m));
    return { ...b, revenu: R.filter((r) => r.jour > b.j).sort((x, y) => x.jour - y.jour)[0] || null };
  };
  return C.map((c) => ({ id: c.id, ...bas(c.id) }));
}
