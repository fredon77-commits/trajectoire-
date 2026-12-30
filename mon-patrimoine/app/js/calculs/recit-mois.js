// « Ton mois raconté » : ce que les dépenses d'un mois fini racontent, en quelques pages. Que du calcul, l'écran est dans ecrans/ton-mois.js.
// Rien n'est deviné, rien n'est jugé : une page sans donnée n'existe pas.
import { habitudes, plusGros, postesDuMois } from "./tendances.js";

export const ASSEZ = 8; // en dessous, il n'y a pas d'histoire
/** Ce mois a-t-il quelque chose à raconter ? x : un mois lu (calculs/tendances.js). */
export const racontable = (x) => !!x && !x.encours && x.entier && x.achats.length >= ASSEZ && x.postes.filter((p) => p.v > 0).length >= 2;
/** Le dernier mois fini, s'il se raconte. */
export const dernierRacontable = (L) => { const x = [...L].reverse().find((y) => !y.encours); return racontable(x) ? x : null; };

/** La catégorie la mieux prévue : celle où la dépense a le moins dépassé ou manqué ce qui était prévu, sans le dépasser. juste : à 3 € ou 3 % près.
 *  null quand rien n'était prévu, ou quand le mois vient d'un relevé seul : les montants prévus n'étaient pas les siens. */
export function visee(x) {
  if (x.releve) return null; const P = x.postes.filter((p) => p.prevu >= 1000 && p.v > 0 && !p.unefois); if (!P.length) return null;
  const T = P.filter((p) => p.v <= p.prevu + 100).map((p) => ({ ...p, ecart: Math.max(0, p.prevu - p.v) })).sort((a, b) => a.ecart / a.prevu - b.ecart / b.prevu || b.prevu - a.prevu), p = T[0];
  if (p && p.ecart <= p.prevu * 0.25) return { sorte: "bien", nom: p.nom, icone: p.icone, v: p.v, prevu: p.prevu, ecart: p.ecart, juste: p.ecart <= Math.max(300, p.prevu * 0.03), tenus: T.length, sur: P.length };
  const plus = P.reduce((t, y) => t + y.v - y.prevu, 0); return plus > 100 ? { sorte: "serre", plus, sur: P.length } : null;
}

/** L'histoire : { cle, n, jours, total, poids: [{ nom, icone, v, d }], part, visee, bref: [{ id, … }] }. null quand il n'y a pas assez à dire. */
export function recit(L, cle) {
  const x = L.find((y) => y.cle === cle); if (!racontable(x)) return null;
  const P = postesDuMois(L, x), H = habitudes([x]), G = plusGros(x, 1)[0], bref = [], jours = new Set(x.achats.filter((a) => a.jour).map((a) => a.date)).size;
  if (H) bref.push({ id: "jour", v: H.parJour }, { id: "achat", v: H.moyen }); if (H?.sans && H.suivis >= 14) bref.push({ id: "sans", n: H.sans, sur: H.suivis, lu: H.lu });
  if (G && G.v >= 1000) bref.push({ id: "gros", v: G.v, nom: G.nom, poste: G.poste !== G.nom ? G.poste : "", date: G.date });
  return { cle, n: x.achats.length, jours, total: x.depenses, poids: P.slice(0, 4).map(({ nom, icone, v, d, sur }) => ({ nom, icone, v, d: sur >= 1 ? d : null, sur })), part: Math.round((P[0].v / P.reduce((t, p) => t + p.v, 0)) * 100), visee: visee(x), bref: bref.slice(0, 4) };
}
