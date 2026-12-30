// « Ton point du jour » : ce qui a changé depuis la dernière fois, et ce qui arrive. Module pur : l'écran donne les chiffres qu'il affiche déjà, ici on compare et on choisit.
// La photo gardée après chaque point : { d: le jour, n: combien de points faits, mois, fin, dep, nb, total }, en centimes. Une comparaison ne se fait qu'entre deux chiffres connus, et la fin de mois seulement dans le même mois.
import { estPassee, jourReel, finDuMois } from "./budget.js";

const JOUR = /^\d{4}-\d\d-\d\d$/, nb = (x) => (typeof x === "number" && Number.isFinite(x) ? Math.round(x) : null), ecart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const relirePoint = (x) => (x && JOUR.test(x.d) ? { d: x.d, n: Math.max(0, nb(x.n) || 0), mois: /^\d{4}-\d\d$/.test(x.mois) ? x.mois : "", fin: nb(x.fin), dep: nb(x.dep), nb: nb(x.nb), total: nb(x.total) } : null);

/** Ce qui a bougé entre la photo d'avant et maintenant. null la première fois, ou le même jour. */
export function change(avant, ici) {
  if (!avant || avant.d >= ici.d) return null; const memeMois = avant.mois === ici.mois, dif = (k) => (avant[k] === null || ici[k] === null ? null : ici[k] - avant[k]);
  return { depuis: avant.d, jours: ecart(avant.d, ici.d), fin: memeMois ? dif("fin") : null, dep: memeMois ? dif("dep") : null, nb: memeMois ? dif("nb") : null, total: dif("total") };
}
const lignes = (m) => [...m.charges.map((x) => ({ x, t: "charge" })), ...m.revenus.map((x) => ({ x, t: "revenu" }))].filter(({ x }) => x.montant > 0 && x.jour).map(({ x, t }) => ({ t, nom: x.nom, montant: x.montant, j: jourReel(m.cle, x.jour), passee: estPassee(x) }));
/** Ce qui est parti ou arrivé depuis ce jour-là, le plus gros d'abord. */
export const passees = (m, depuis, jour) => { const n = +jour.slice(8), d = depuis.slice(0, 7) === m.cle ? +depuis.slice(8) : 0; return lignes(m).filter((y) => y.passee && y.j > d && y.j <= n).sort((a, b) => b.montant - a.montant); };
/** Ce qui part ou arrive dans les jours qui viennent, dans l'ordre. */
export const arrive = (m, jour, dans = 7) => { const n = +jour.slice(8); return lignes(m).filter((y) => !y.passee && y.j >= n && y.j <= n + dans).map((y) => ({ ...y, dans: y.j - n })).sort((a, b) => a.j - b.j || b.montant - a.montant); };
/** Ce qui attend demain, seulement si c'est vrai : une ligne qui passe, le mois à raconter, une autre question. */
export function demain(m, jour, { raconte = false, question = false } = {}) {
  const x = arrive(m, jour, 1).find((y) => y.dans === 1); if (x) return { id: x.t, nom: x.nom, montant: x.montant }; if (raconte && finDuMois(m.cle) === jour) return { id: "raconte", mois: m.cle }; return question ? { id: "question" } : null;
}
