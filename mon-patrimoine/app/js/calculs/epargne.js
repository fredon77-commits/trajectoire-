// L'épargne qu'on peut vraiment faire : ce qui peut partir du compte aujourd'hui sans jamais passer sous le matelas avant que l'argent revienne.
// La fin du mois ne suffit pas : elle compte une paye du 28 dès le 1er, et oublie le loyer du lendemain.
// On suit donc le compte jour après jour, jusqu'à la veille de la paye du mois d'après.
import { cleMois, joursRestants, estPassee, estRepris, somme, depense, enCaisse, habituel } from "./budget.js";

const euros = (c) => Math.floor(c / 100) * 100, dernierJour = (cle) => new Date(+cle.slice(0, 4), +cle.slice(5), 0).getDate(), apres = (cle) => cleMois(new Date(+cle.slice(0, 4), +cle.slice(5), 1));
const encore = (D) => somme(D, (d) => Math.max(0, (d.budget || 0) - depense(d)));
/** Le mois d'après : celui qui est préparé, sinon les lignes qui reviennent. */
const suivant = (mois, suite) => (suite?.charges.length || suite?.revenus.length ? { charges: suite.charges.filter((x) => !estPassee(x)), revenus: suite.revenus, budgets: encore(suite.depenses) } : { charges: mois.charges.filter((x) => !x.unefois), revenus: mois.revenus.filter((x) => !x.unefois && !estRepris(x)), budgets: somme(mois.depenses.filter((x) => !x.unefois), (x) => habituel(x).budget || 0) });

// aMettre(mois, b, { jour, suite }) : b, le bilan du mois ; suite, le mois d'après s'il est préparé. Rend null si on ne peut rien dire de sûr (mois fini, solde manquant).
//   maintenant : ce qui peut partir aujourd'hui, à l'euro inférieur. attend : ce qui devient possible plus tard dans le mois.
//   libre et brut : maintenant, puis maintenant et plus tard, sans arrondi ni plancher ; négatifs quand ce qui est déjà parti fait passer sous le matelas.
//   paye : la ligne qui débloque « attend » ({ nom, jour }), jour null si on ne connaît pas sa date. jusqua : la paye du mois d'après, à tenir ({ nom, jour, cle }), ou null.
export function aMettre(mois, b, { jour = new Date(), suite = null } = {}) {
  const n = joursRestants(mois.cle, jour); if (!n || !mois.comptes.length || mois.comptes.some((c) => !Number.isFinite(c.solde))) return null;
  const futur = mois.cle > cleMois(jour), j = futur ? 1 : jour.getDate(), fin = j + n - 1, le = (x) => (x.jour ? Math.min(x.jour, fin) : 0);
  const R = mois.revenus.filter((r) => !estPassee(r) && r.montant > 0), surs = R.filter((r) => le(r) > j || (futur && r.jour)), flous = R.filter((r) => !surs.includes(r)), C = mois.charges.filter((c) => !estPassee(c) && c.montant > 0);
  const ici = enCaisse(mois, b), soir = (k) => ici + somme(surs.filter((r) => le(r) <= k), (r) => r.montant) - somme(C.filter((c) => le(c) <= k), (c) => c.montant) - Math.round((b.resteBudgets * (k - j + 1)) / n);
  const L = Array.from({ length: n }, (_, i) => soir(j + i));
  // Le mois d'après, jusqu'à la veille de sa plus grosse rentrée. Sans date connue, on s'arrête à la fin du mois : on ne devine rien.
  const S = suivant(mois, suite), cle = apres(mois.cle), d = dernierJour(cle), quand = (x) => Math.min(x.jour || 0, d), paye = S.revenus.filter((r) => r.montant > 0 && r.jour).sort((x, y) => y.montant - x.montant || x.jour - y.jour)[0] || null, bout = L.at(-1);
  for (let k = 1; paye && k < quand(paye); k++) L.push(bout + somme(S.revenus.filter((r) => r.jour && quand(r) <= k), (r) => r.montant) - somme(S.charges.filter((c) => quand(c) <= k), (c) => c.montant || 0) - Math.round((S.budgets * k) / d));
  // Ce qui est libre à partir d'un jour : le plus creux de tout ce qui suit, matelas gardé.
  const libre = (i) => Math.min(...L.slice(i)) - b.matelas, plafond = b.resteAPlacer, borne = (c) => Math.min(plafond, Math.max(0, euros(c))), maintenant = borne(libre(0));
  const T = surs.map((r) => ({ r, v: libre(le(r) - j) })).sort((x, y) => le(x.r) - le(y.r)), haut = Math.max(libre(0), ...T.map((x) => x.v)), sur = borne(haut), cause = sur > maintenant ? T.find((x) => x.v >= haut - 100) : null, tout = borne(haut + somme(flous, (r) => r.montant));
  const tard = !cause && tout > maintenant ? flous.slice().sort((x, y) => y.montant - x.montant)[0] : null;
  return { maintenant, libre: libre(0), brut: cause ? haut : haut + somme(flous, (r) => r.montant), attend: (cause ? sur : tout) - maintenant, paye: cause ? { nom: cause.r.nom, jour: cause.r.jour } : tard ? { nom: tard.nom, jour: null } : null, jusqua: paye && plafond > (cause ? sur : tout) ? { nom: paye.nom, jour: quand(paye), cle } : null };
}
/** Le bilan, avec une épargne conseillée que les comptes peuvent donner. Une épargne gelée est un choix : elle ne bouge pas. */
export function prudent(b, mois, o) {
  const x = !b.gel && aMettre(mois, b, o); if (!x) return { ...b, maintenant: b.resteAPlacer, attend: 0, paye: null, jusqua: null, trop: 0 };
  // Elle a mis plus que ce que ses comptes peuvent donner : le conseil reste le vrai, et « trop » dit la différence. Ce qu'elle a repris depuis ne compte plus comme mis de côté.
  const reste = x.maintenant + x.attend, mis = b.dejaPlace - (b.repris <= b.dejaPlace ? b.repris : 0), deborde = mis > 0 && x.brut <= -100, possible = Math.min(b.epargne, deborde ? Math.max(0, euros(mis + x.brut)) : mis + reste), trop = deborde ? Math.max(0, mis - possible) : 0, parMois = Math.min(possible, b.parMois);
  return { ...b, epargne: possible, conseil: possible, parMois, dejaLa: possible - parMois, resteAPlacer: reste, ...x, trop, tot: mis > 0 && !trop && x.libre <= -100 };
}
/** Une durée en mois, dite sans tromper : 1,9 est « presque 2 mois », pas « environ 1 mois ». */
export function dureeMois(n) {
  if (!(n >= 1)) return "moins d’un mois"; const e = Math.floor(n), r = n - e;
  return r >= 0.75 ? `presque ${e + 1} mois` : r >= 0.25 ? `environ ${e} mois et demi` : `environ ${e} mois`;
}
