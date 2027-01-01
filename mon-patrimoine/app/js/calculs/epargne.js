// L'épargne du mois : ce qu'il restera à la fin du mois, moins le matelas. Rien n'est gardé en plus pour les mois d'après, le matelas est là pour ça (demande de Fred, 28/12).
// On suit quand même le compte jour après jour dans le mois : une paye du 28 ne se met pas de côté le 1er, et le loyer du lendemain est déjà pris. C'est « maintenant », puis « attend ».
import { programmer, cleMois, finDuMois, joursRestants, estPassee, estRepris, somme, enCaisse, moisSuivant } from "./budget.js";

const euros = (c) => Math.floor(c / 100) * 100, apres = (cle) => cleMois(new Date(+cle.slice(0, 4), +cle.slice(5), 1));
/** Le mois d'après : celui qui est préparé, sinon les lignes qui reviennent. */
const suivant = (mois, suite) => { const S = suite?.charges.length || suite?.revenus.length ? suite : moisSuivant(mois, apres(mois.cle)); return { cle: S.cle || apres(mois.cle), charges: S.charges.filter((c) => !estPassee(c)), revenus: S.revenus.filter((r) => !estRepris(r)), depenses: S.depenses || [] }; };

/** Ce qui ne tombe pas chaque mois et part le mois d'après : une cotisation du trimestre, une taxe. On le dit à côté de l'épargne, sans le retirer du calcul. */
export const rares = (mois, suite = null) => suivant(mois, suite).charges.filter((c) => (c.tous || c.plein) && c.montant >= 5000).sort((x, y) => y.montant - x.montant);
/** Une grosse charge rare arrive le mois d'après (une taxe, une assurance) : est-ce que ça passe, avec ce qui rentre et ce qui part d'habitude ? Tout part de ce qu'il restera fin de ce mois-ci.
 * -> { cle, x, autres, fin, bas: { j, v }, avant }, ou null quand rien de rare n'arrive ou qu'on ne sait pas ce qui rentre. */
export function grosMois(mois, b, suite = null) {
  if (suite?.genere) return null; const S = suivant(mois, suite), L = S.charges.filter((c) => (c.tous || c.plein) && c.montant >= 5000).sort((x, y) => y.montant - x.montant), R = S.revenus.filter((r) => r.montant > 0); if (!L.length || !R.length || !Number.isFinite(b?.finApres)) return null;
  const n = +finDuMois(S.cle).slice(8), budgets = somme(S.depenses, (d) => d.budget || 0), le = (x, sans) => Math.min(x.jour || sans, n);
  const J = Array.from({ length: n }, (_, i) => { const k = i + 1; return { j: k, v: b.finApres + somme(R.filter((r) => le(r, n) <= k), (r) => r.montant) - somme(S.charges.filter((c) => c.montant > 0 && le(c, 1) <= k), (c) => c.montant) - Math.round((budgets * k) / n) }; });
  const bas = J.reduce((a, y) => (y.v < a.v ? y : a)), avant = R.filter((r) => r.jour > bas.j).sort((p, q) => p.jour - q.jour)[0]; return { cle: S.cle, x: L[0], autres: L.length - 1, fin: J.at(-1).v, bas, avant: avant ? avant.nom : null };
}
/** Ce qu'il faudra avoir de côté pour le début du mois d'après : les charges datées et la part des budgets, jusqu'à la veille de chaque rentrée, moins ce qui est déjà rentré. Le creux le plus profond compte : une petite aide du 5 ne cache pas un salaire du 28. L'épargne se calcule sans lui (demande de Fred) : on le dit à côté, la personne décide.
 * Une charge sans jour peut partir avant : elle compte, et sansJour la nomme.
 * -> { total, paye: { nom, jour }, sansJour? }, ou null si une rentrée n'a pas de date, ou si l'argent arrive dès les premiers jours. */
export function avantPaye(mois, suite = null) {
  const S = suivant(mois, suite), R = S.revenus.filter((r) => r.montant > 0); if (!R.length || !R.every((r) => r.jour)) return null;
  const n = +finDuMois(S.cle).slice(8), budgets = somme(S.depenses, (d) => d.budget || 0), besoin = (p) => somme(S.charges.filter((c) => c.montant > 0 && (c.jour || 0) < p.jour), (c) => c.montant) + Math.round((budgets * (p.jour - 1)) / n) - somme(R.filter((r) => r.jour < p.jour), (r) => r.montant);
  const x = R.map((p) => ({ p, total: besoin(p) })).reduce((a, y) => (y.total > a.total || (y.total === a.total && y.p.montant > a.p.montant) ? y : a)); const F = S.charges.filter((c) => c.montant > 0 && !c.jour).sort((p, q) => q.montant - p.montant).map((c) => c.nom);
  return x.p.jour < 4 || x.total <= 0 ? null : { total: x.total, paye: { nom: x.p.nom, jour: x.p.jour }, ...(F.length ? { sansJour: F } : {}) };
}
/** Les charges du mois suivant qui partent avant la première paye, dans ses dix premiers jours : cet argent doit déjà être là. */
export function premieres(mois, suite = null) {
  const S = suivant(mois, suite), R = S.revenus.filter((r) => r.montant > 0), paye = R.length && R.every((r) => r.jour) ? Math.min(...R.map((r) => r.jour)) : 11;
  return S.charges.filter((c) => c.montant > 0 && c.jour && c.jour <= 10 && c.jour < paye).sort((x, y) => y.montant - x.montant);
}
/** Les charges du tout début du mois d'après, avant la première rentrée : de l'argent à garder. { L, total, flou }, ou null quand rien ne presse. flou : la plus grosse rentrée dont on ne connaît pas le jour ; elle arrive peut-être avant. tot : dès le début du mois, et pas seulement les dix derniers jours. */
export function aGarder(mois, { jour = new Date(), suite = null, tot = false } = {}) {
  const n = joursRestants(mois.cle, jour); if (mois.cle !== cleMois(jour) || !n || (n > 10 && !tot)) return null;
  const L = premieres(mois, suite), total = somme(L, (c) => c.montant);
  const flou = suivant(mois, suite).revenus.filter((r) => r.montant >= total && !r.jour).sort((x, y) => y.montant - x.montant)[0] || null; // plus petite que ce qu'il faut garder, elle n'y change presque rien
  return total >= 1000 ? { L, total, flou } : null;
}

// aMettre(mois, b, { jour }) : b, le bilan du mois. Rend null si on ne peut rien dire de sûr (mois fini, solde manquant).
//   maintenant : ce qui peut partir aujourd'hui, à l'euro inférieur. attend : ce qui devient possible plus tard dans le mois. Les deux font la fin du mois moins le matelas.
//   libre et brut : maintenant, puis maintenant et plus tard, sans arrondi ni plancher ; négatifs quand ce qui est déjà parti fait passer sous le matelas.
//   paye : la ligne qui débloque « attend » ({ nom, jour }), jour null si on ne connaît pas sa date.
export function aMettre(M, b, { jour = new Date() } = {}) {
  const mois = programmer(M, jour);
  const n = joursRestants(mois.cle, jour); if (!n || !mois.comptes.length || mois.comptes.some((c) => !Number.isFinite(c.solde))) return null;
  const futur = mois.cle > cleMois(jour), j = futur ? 1 : jour.getDate(), fin = j + n - 1, le = (x) => (x.jour ? Math.min(x.jour, fin) : 0);
  const R = mois.revenus.filter((r) => !estPassee(r) && r.montant > 0), surs = R.filter((r) => le(r) > j || (futur && r.jour)), flous = R.filter((r) => !surs.includes(r)), C = mois.charges.filter((c) => !estPassee(c) && c.montant > 0);
  const ici = enCaisse(mois, b), soir = (k) => ici + somme(surs.filter((r) => le(r) <= k), (r) => r.montant) - somme(C.filter((c) => le(c) <= k), (c) => c.montant) - Math.round((b.resteBudgets * (k - j + 1)) / n);
  const L = Array.from({ length: n }, (_, i) => soir(j + i)), enPlus = somme(flous, (r) => r.montant); // un revenu sans jour compte tout à la fin du mois
  // Ce qui est libre à partir d'un jour : le plus creux de tout ce qui suit, matelas gardé. Ce qui vient d'être repris d'un livret n'est pas de l'argent à remettre de côté : net le retire.
  const libre = (i) => Math.min(...L.slice(i)) - b.matelas, net = (i) => libre(i) - b.repris, borne = (c) => Math.min(b.resteAPlacer, Math.max(0, euros(c))), maintenant = borne(net(0));
  const T = surs.map((r) => ({ r, v: net(le(r) - j) })).sort((x, y) => le(x.r) - le(y.r)), haut = Math.max(net(0), ...T.map((x) => x.v)), ici1 = borne(haut), cause = ici1 > maintenant ? T.find((x) => x.v >= haut - 100) : null, tout = borne(haut + enPlus);
  const tard = tout > ici1 ? flous.slice().sort((x, y) => y.montant - x.montant)[0] : null;
  return { maintenant, libre: libre(0), brut: haut + b.repris + enPlus, attend: tout - maintenant, paye: tard ? { nom: cause ? `${cause.r.nom} » et « ${tard.nom}` : tard.nom, jour: null } : cause ? { nom: cause.r.nom, jour: cause.r.jour } : null };
}
/** Le bilan, avec une épargne conseillée que les comptes peuvent donner. Une épargne gelée est un choix : elle ne bouge pas. */
export function prudent(b, mois, o) {
  const x = !b.gel && aMettre(mois, b, o); if (!x) return aSonChoix({ ...b, maintenant: b.resteAPlacer, attend: 0, paye: null, trop: 0 }, mois);
  // Elle a mis plus que ce que ses comptes peuvent donner : le conseil reste le vrai, et « trop » dit la différence. Ce qu'elle a repris depuis ne compte plus comme mis de côté.
  const reste = x.maintenant + x.attend, mis = b.dejaPlace - (b.repris <= b.dejaPlace ? b.repris : 0), deborde = mis > 0 && x.brut <= -100, possible = Math.min(b.epargne, deborde ? Math.max(0, euros(mis + x.brut)) : mis + reste), trop = deborde ? Math.max(0, mis - possible) : 0, parMois = Math.min(possible, b.parMois);
  return aSonChoix({ ...b, epargne: possible, conseil: possible, parMois, dejaLa: possible - parMois, resteAPlacer: reste, ...x, trop, tot: mis > 0 && !trop && x.libre <= -100 }, mois);
}
/** Le montant qu'elle a choisi elle-même (mois.voulu, ce qui est déjà mis compris) : on le suit, on dit ce qu'il laisse, on ne le corrige pas. b.epargne reste le montant calculé ; b.aMettre, ce qu'il reste à mettre de côté, à son choix ou au conseil. */
const aSonChoix = (b, mois) => (Number.isFinite(mois.voulu) && !b.gel ? { ...b, voulu: mois.voulu, aMettre: Math.max(0, mois.voulu - b.dejaPlace) } : { ...b, aMettre: b.resteAPlacer });
/** Un mois terminé : ce qui a été mis de côté, et plus rien à conseiller. L'argent qui reste sert au mois d'après. */
export const passe = (b) => (b.gel ? b : { ...b, epargne: b.dejaPlace, conseil: b.dejaPlace, parMois: Math.min(b.dejaPlace, b.parMois), dejaLa: 0, resteAPlacer: 0 });
/** Une durée en mois, dite sans tromper : 1,9 est « presque 2 mois », pas « environ 1 mois ». */
export function dureeMois(n) {
  if (!(n >= 1)) return "moins d’un mois"; const e = Math.floor(n), r = n - e;
  return r >= 0.75 ? `presque ${e + 1} mois` : r >= 0.25 ? `environ ${e} mois et demi` : `environ ${e} mois`;
}
