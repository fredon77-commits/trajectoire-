// Un bien, ou un crédit, à deux : a.qui en a le principal, a.avec = { qui, part } dit qui d'autre, et sa part en pour cent. Le total du foyer ne change pas ; chacun voit le sien, et chaque déclaration prend sa part.
const nb = (x) => (Number.isFinite(x) ? x : null);
/** L'autre personne et sa part, ou null quand la ligne est à une seule personne. */
export function avecDe(a, E) { const x = a?.avec, G = E.personnes || [], un = a?.qui || G[0]?.id; return x && G.some((p) => p.id === x.qui) && x.qui !== un && nb(x.part) > 0 && x.part < 100 ? { qui: x.qui, part: x.part } : null; }
/** [[personne, montant], …] : la somme fait toujours le montant entier. */
export function partager(a, E, v) { const un = a.qui || E.personnes?.[0]?.id, x = avecDe(a, E); if (!x) return [[un, v]]; const y = Math.round((v * x.part) / 100); return [[un, v - y], [x.qui, y]]; }

const LIGNE = ["valeur", "cout", "quantite", "loyer", "charges"], OPERATION = ["montant", "q", "frais", "impot"], fois = (o, K, k) => { const y = { ...o }; for (const c of K) if (nb(y[c]) !== null) y[c] = c === "q" || c === "quantite" ? y[c] * k : Math.round(y[c] * k); return y; };
const reduire = (a, k, qui, id) => { const { avec, ...y } = fois(a, LIGNE, k); return { ...y, id, qui, ...(Array.isArray(a.ops) ? { ops: a.ops.map((o) => fois(o, OPERATION, k)) } : {}), ...(Array.isArray(a.verse) ? { verse: a.verse.map((o) => fois(o, ["montant"], k)) } : {}) }; };
/** Pour l'impôt, quand les deux ne déclarent pas ensemble : chaque ligne à deux devient deux lignes, à la part de chacun. L'écran garde les vraies lignes : entier() retrouve la sienne. */
export function separer(E, ensemble) {
  if (!E.actifs.some((a) => a.avec)) return E; const L = E.actifs.flatMap((a) => { const x = avecDe(a, E), un = a.qui || E.personnes?.[0]?.id; return !x || ensemble(un, x.qui) ? [a] : [reduire(a, 1 - x.part / 100, un, a.id), reduire(a, x.part / 100, x.qui, `${a.id}~2`)]; });
  return L.length === E.actifs.length ? E : { ...E, actifs: L };
}
export const entier = (id) => String(id).replace(/~2$/, "");
