// L'épargne qu'on peut vraiment faire : ce qui peut partir du compte aujourd'hui sans jamais passer sous le matelas avant que l'argent revienne.
// La fin du mois ne suffit pas : elle compte une paye du 28 dès le 1er, et oublie le loyer du lendemain.
// On suit donc le compte jour après jour, jusqu'à la veille de la paye du mois d'après.
// Il faut donc le jour de chaque revenu qui compte. Tant qu'il en manque un (sansJour), l'écran et Pépite le demandent, sans donner de montant. « Ça change » (jourFlou) : on le compte tout à la fin du mois, au plus prudent.
import { cleMois, joursRestants, estPassee, estRepris, somme, depense, enCaisse, moisSuivant } from "./budget.js";

const euros = (c) => Math.floor(c / 100) * 100, dernierJour = (cle) => new Date(+cle.slice(0, 4), +cle.slice(5), 0).getDate(), apres = (cle) => cleMois(new Date(+cle.slice(0, 4), +cle.slice(5), 1));
const encore = (D) => somme(D, (d) => Math.max(0, (d.budget || 0) - depense(d)));
// Des dépenses remplies en fin de mois ne valent que pour quelques jours : le mois d'après se compte au même rythme, pour un mois entier.
const rythme = (mois) => { const n = dernierJour(mois.cle); return typeof mois.partiel === "string" && mois.partiel.slice(0, 7) === mois.cle ? dernierJour(apres(mois.cle)) / Math.max(1, n - +mois.partiel.slice(8) + 1) : 1; };
/** Le mois d'après : celui qui est préparé, sinon les lignes qui reviennent. */
const suivant = (mois, suite) => {
  const base = moisSuivant(mois, apres(mois.cle)), S = suite?.charges.length || suite?.revenus.length ? suite : base, x = rythme(mois), dit = S === suite && (suite.genere || suite.etapes?.depenses), pleins = new Set(mois.depenses.filter((d) => Number.isFinite(d.mois)).map((d) => d.id)); // ceux-là sont déjà dits pour un mois entier
  return { charges: S.charges.filter((c) => !estPassee(c)), revenus: S.revenus.filter((r) => !estRepris(r)), budgets: x === 1 || dit ? encore(S.depenses) : Math.round(encore(base.depenses.filter((d) => !pleins.has(d.id))) * x) + encore(base.depenses.filter((d) => pleins.has(d.id))), auRythme: x !== 1 && !dit };
};

/** Les charges du tout début du mois d'après, avant la première rentrée : de l'argent à garder. { L, total }, ou null quand rien ne presse. */
export function aGarder(mois, { jour = new Date(), suite = null } = {}) {
  const n = joursRestants(mois.cle, jour); if (mois.cle !== cleMois(jour) || !n || n > 10) return null;
  const S = suivant(mois, suite), R = S.revenus.filter((r) => r.montant > 0), paye = R.length && R.every((r) => r.jour) ? Math.min(...R.map((r) => r.jour)) : 11, L = S.charges.filter((c) => c.montant > 0 && c.jour && c.jour <= 10 && c.jour < paye).sort((x, y) => y.montant - x.montant), total = somme(L, (c) => c.montant);
  return total >= 1000 ? { L, total } : null;
}

// aMettre(mois, b, { jour, suite }) : b, le bilan du mois ; suite, le mois d'après s'il est préparé. Rend null si on ne peut rien dire de sûr (mois fini, solde manquant).
//   maintenant : ce qui peut partir aujourd'hui, à l'euro inférieur. attend : ce qui devient possible plus tard dans le mois.
//   libre et brut : maintenant, puis maintenant et plus tard, sans arrondi ni plancher ; négatifs quand ce qui est déjà parti fait passer sous le matelas.
//   sansJour : le plus gros revenu dont le jour manque ({ id, nom, compte, cle }), sinon null. Un petit revenu sans jour ne se demande pas : il compte tout à la fin.
//   paye : la ligne qui débloque « attend » ({ nom, jour }), jour null si on ne connaît pas sa date. jusqua : la rentrée du mois d'après qui relâche le compte ({ nom, jour, cle }), ou null. Pas toujours la plus grosse : avec une paye le 5 et une le 28, on tient jusqu'au 5.
export function aMettre(mois, b, { jour = new Date(), suite = null } = {}) {
  const n = joursRestants(mois.cle, jour); if (!n || !mois.comptes.length || mois.comptes.some((c) => !Number.isFinite(c.solde))) return null;
  const futur = mois.cle > cleMois(jour), j = futur ? 1 : jour.getDate(), fin = j + n - 1, le = (x) => (x.jour ? Math.min(x.jour, fin) : 0);
  const R = mois.revenus.filter((r) => !estPassee(r) && r.montant > 0), surs = R.filter((r) => le(r) > j || (futur && r.jour)), flous = R.filter((r) => !surs.includes(r)), C = mois.charges.filter((c) => !estPassee(c) && c.montant > 0);
  const ici = enCaisse(mois, b), soir = (k) => ici + somme(surs.filter((r) => le(r) <= k), (r) => r.montant) - somme(C.filter((c) => le(c) <= k), (c) => c.montant) - Math.round((b.resteBudgets * (k - j + 1)) / n);
  const L = Array.from({ length: n }, (_, i) => soir(j + i));
  // Le mois d'après, jusqu'à la veille de sa plus grosse rentrée. Un revenu sans jour y arrive le dernier jour.
  const S = suivant(mois, suite), cle = apres(mois.cle), d = dernierJour(cle), quand = (x) => Math.min(x.jour || d, d), V = S.revenus.filter((r) => r.montant > 0), gros = V.slice().sort((x, y) => y.montant - x.montant || quand(x) - quand(y))[0] || null, bout = L.at(-1);
  for (let k = 1; gros && k < quand(gros); k++) L.push(bout + somme(V.filter((r) => quand(r) <= k), (r) => r.montant) - somme(S.charges.filter((c) => Math.min(c.jour || 0, d) <= k), (c) => c.montant || 0) - Math.round((S.budgets * k) / d));
  // Ce qui est libre à partir d'un jour : le plus creux de tout ce qui suit, matelas gardé.
  const suiteL = L.slice(n - 1), k = suiteL.lastIndexOf(Math.min(...suiteL)), relais = gros && (V.filter((r) => quand(r) > k).sort((x, y) => quand(x) - quand(y))[0] || gros);
  // Sans aucun revenu le mois d'après, on garde de quoi le payer en entier.
  const enPlus = somme(flous, (r) => r.montant), sur = gros ? Infinity : Math.max(0, bout + enPlus - b.matelas - b.repris - somme(S.charges, (c) => c.montant) - S.budgets);
  // Ce qui vient d'être repris d'un livret n'est pas de l'argent à remettre de côté : net le retire.
  const libre = (i) => Math.min(...L.slice(i)) - b.matelas, net = (i) => libre(i) - b.repris, plafond = Math.min(b.resteAPlacer, euros(sur)), borne = (c) => Math.min(plafond, Math.max(0, euros(c))), maintenant = borne(net(0));
  const T = surs.map((r) => ({ r, v: net(le(r) - j) })).sort((x, y) => le(x.r) - le(y.r)), haut = Math.max(net(0), ...T.map((x) => x.v)), ici1 = borne(haut), cause = ici1 > maintenant ? T.find((x) => x.v >= haut - 100) : null, tout = borne(haut + enPlus);
  const tard = tout > ici1 ? flous.slice().sort((x, y) => y.montant - x.montant)[0] : null, muet = V.filter((r) => !r.jour && !r.jourFlou && r.montant * 5 >= somme(V, (x) => x.montant)).sort((x, y) => y.montant - x.montant)[0];
  return { maintenant, libre: libre(0), brut: haut + b.repris + enPlus, attend: tout - maintenant, paye: tard ? { nom: cause ? `${cause.r.nom} » et « ${tard.nom}` : tard.nom, jour: null } : cause ? { nom: cause.r.nom, jour: cause.r.jour } : null, jusqua: gros && plafond > tout ? { nom: relais.nom, jour: quand(relais), cle, flou: !relais.jour } : null,
    auRythme: S.auRythme && S.budgets > 0, incertain: !!muet || (!!gros && !gros.jour), sansJour: muet && b.resteAPlacer >= 100 ? { id: muet.id, nom: muet.nom, compte: muet.compte, cle } : null };
}
/** Le bilan, avec une épargne conseillée que les comptes peuvent donner. Une épargne gelée est un choix : elle ne bouge pas. */
export function prudent(b, mois, o) {
  const x = !b.gel && aMettre(mois, b, o); if (!x) return { ...b, maintenant: b.resteAPlacer, attend: 0, paye: null, jusqua: null, sansJour: null, trop: 0 };
  // Un jour manque : aucun montant n'est encore juste, on le demande d'abord.
  if (x.sansJour) return { ...b, epargne: b.dejaPlace, conseil: b.dejaPlace, parMois: Math.min(b.dejaPlace, b.parMois), dejaLa: 0, resteAPlacer: 0, ...x, maintenant: 0, attend: 0, paye: null, jusqua: null, trop: 0, tot: false };
  // Elle a mis plus que ce que ses comptes peuvent donner : le conseil reste le vrai, et « trop » dit la différence. Ce qu'elle a repris depuis ne compte plus comme mis de côté.
  const reste = x.maintenant + x.attend, mis = b.dejaPlace - (b.repris <= b.dejaPlace ? b.repris : 0), deborde = mis > 0 && !x.incertain && x.brut <= -100, possible = Math.min(b.epargne, deborde ? Math.max(0, euros(mis + x.brut)) : mis + reste), trop = deborde ? Math.max(0, mis - possible) : 0, parMois = Math.min(possible, b.parMois);
  return { ...b, epargne: possible, conseil: possible, parMois, dejaLa: possible - parMois, resteAPlacer: reste, ...x, trop, tot: mis > 0 && !trop && !x.incertain && x.libre <= -100 };
}
/** Un mois terminé : ce qui a été mis de côté, et plus rien à conseiller. L'argent qui reste sert au mois d'après. */
export const passe = (b) => (b.gel ? b : { ...b, epargne: b.dejaPlace, conseil: b.dejaPlace, parMois: Math.min(b.dejaPlace, b.parMois), dejaLa: 0, resteAPlacer: 0 });
/** Une durée en mois, dite sans tromper : 1,9 est « presque 2 mois », pas « environ 1 mois ». */
export function dureeMois(n) {
  if (!(n >= 1)) return "moins d’un mois"; const e = Math.floor(n), r = n - e;
  return r >= 0.75 ? `presque ${e + 1} mois` : r >= 0.25 ? `environ ${e} mois et demi` : `environ ${e} mois`;
}
