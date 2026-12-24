// Répartition par type de bien et par personne du foyer : les parts, et les arcs du demi-anneau. Montants en centimes.
import { somme } from "./budget.js";
const trier = (L) => L.sort((a, b) => b.valeur - a.valeur || a.nom.localeCompare(b.nom, "fr"));
const ranger = (P, cle, fiche) => { const M = new Map(); for (const p of P) { if (!(p.valeur > 0)) continue; const k = cle(p); if (!M.has(k)) M.set(k, []); M.get(k).push(p); } return trier([...M].map(([id, L]) => ({ id, ...fiche(id), valeur: somme(L, (p) => p.valeur), lignes: [...L].sort((a, b) => b.valeur - a.valeur) }))); };
/** familles : GROUPES (contenu/classes.js). La couleur suit la famille, jamais le rang. */
export const parType = (P, familles) => ranger(P, (p) => p.groupe, (id) => { const g = familles.find((x) => x.id === id); return { nom: g?.nom || "Autre", icone: g?.icone || "tag", serie: g?.serie ?? 0 }; });
/** La couleur de chaque personne : la sienne, ou la première libre si deux personnes ont la même. */
export function couleurs(personnes) { const pris = new Set(), R = {}; for (const p of personnes) { const c = p.couleur === 6 ? 7 : p.couleur; if (c >= 1 && c <= 8 && !pris.has(c)) { pris.add(c); R[p.id] = c; } } for (const p of personnes) if (!(p.id in R)) { const c = [1, 2, 3, 4, 5, 7, 6, 8].find((x) => !pris.has(x)) ?? 0; pris.add(c); R[p.id] = c; } return R; }
/** dettes : [{ qui, valeur }], pour montrer ce qui reste une fois les crédits retirés. */
export function parPersonne(P, personnes, dettes = []) {
  const C = couleurs(personnes), premier = personnes[0]?.id, qui = (x) => (personnes.some((p) => p.id === x) ? x : premier), du = (id) => somme(dettes.filter((d) => qui(d.qui) === id), (d) => d.valeur);
  const L = ranger(P, (p) => qui(p.qui), (id) => { const p = personnes.find((x) => x.id === id); return { nom: p?.nom || "Sans nom", commun: !!p?.commun, serie: C[id] ?? 0, dette: du(id) }; });
  for (const p of personnes) if (!L.some((x) => x.id === p.id)) L.push({ id: p.id, nom: p.nom || "Sans nom", commun: !!p.commun, serie: C[p.id], dette: du(p.id), valeur: 0, lignes: [] }); return L;
}
/** Les arcs, sur 100 : un vide entre deux parts, et une part minuscule reste visible. */
export function arcs(valeurs, { vide = 0.9, mini = 1.2 } = {}) {
  const V = valeurs.filter((v) => v > 0), T = somme(V), place = 100 - vide * Math.max(0, V.length - 1); if (!T) return valeurs.map(() => null);
  const petits = V.filter((v) => (v / T) * place < mini), reste = place - petits.length * mini, gros = T - somme(petits); let x = 0;
  return valeurs.map((v) => { if (!(v > 0)) return null; const long = petits.includes(v) ? mini : (v / gros) * reste, a = { debut: +x.toFixed(3), long: +long.toFixed(3) }; x += long + vide; return a; });
}
