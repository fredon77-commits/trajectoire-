// « Ma paye », « mon salaire », « la paye de Léo » : le revenu déjà noté, même s'il porte un autre nom (« Salaire mcdo », « Paye Léo »).
import { nu } from "./mots.js";
const PAYE = /^(?:payes?|paies?|salaires?)$/, VIDE = /^(?:le|la|les|l|mon|ma|mes|notre|nos|de|du|d|des|ce|cette|mois)$/;
/** precis : seulement si un autre mot est dit, un prénom ou un employeur. */
/** T : les lignes [{ l, x }] à regarder. Rend les revenus qui sont une paye, et qui portent aussi les autres mots dits. */
export function memePaye(nom, T, precis = false) {
  const M = nu(nom).split(" ").filter((w) => w && !VIDE.test(w)); if (!M.some((w) => PAYE.test(w)) || M.length > 3) return []; const autres = M.filter((w) => !PAYE.test(w)); if (precis && !autres.length) return [];
  return T.filter(({ l, x }) => { const N = nu(x.nom).split(" "); return l === "revenus" && N.some((w) => PAYE.test(w)) && autres.every((w) => N.includes(w)); });
}
