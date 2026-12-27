// Une charge ou un revenu qui ne tombe pas chaque mois : des cotisations par trimestre, une assurance payée une fois par an. Module pur.
//
//   x.tous : 2, 3, 6 ou 12 (mois entre deux fois). x.du : un mois où il tombe (« 2026-09 »). Sans x.tous, il revient chaque mois.
//   mois.dort : { charges: [], revenus: [] }, ce qui ne tombe pas ce mois-là. Il attend, de mois en mois, et revient tout seul le moment venu.
export const TOUS = [[2, "tous les 2 mois"], [3, "tous les 3 mois"], [6, "tous les 6 mois"], [12, "une fois par an"]];
const rang = (cle) => { const [a, m] = cle.split("-").map(Number); return a * 12 + m - 1; }, cleDe = (n) => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
export const rythmeDit = (x) => TOUS.find(([n]) => n === x.tous)?.[1] || "";
export const tombe = (x, cle) => !x.tous || !x.du || (((rang(cle) - rang(x.du)) % x.tous) + x.tous) % x.tous === 0;
/** Le prochain mois où il tombe, après celui-ci. */
export const prochainMois = (x, cle) => { for (let n = rang(cle) + 1; ; n++) if (tombe(x, cleDe(n))) return cleDe(n); };
/** Les mois possibles pour la prochaine fois : ce mois-ci, puis les suivants, jusqu'à un tour complet. */
export const tour = (tous, cle) => Array.from({ length: tous }, (_, i) => cleDe(rang(cle) + i));
export const parMois = (x) => (x.tous ? Math.round((x.montant || 0) / x.tous) : x.montant || 0);
const LISTES = ["charges", "revenus"], vide = (d) => !LISTES.some((l) => d?.[l]?.length);
const range = (m, d) => { const { dort, ...x } = m; return vide(d) ? x : { ...x, dort: { charges: d.charges || [], revenus: d.revenus || [] } }; };
export const dormeurs = (m, l) => m?.dort?.[l] || [];
/** Change ce qui attend. f rend la ligne changée, ou null pour l'enlever. Rend le même mois si rien ne bouge. */
export function changerDort(m, l, id, f) { const L = dormeurs(m, l), x = L.find((y) => y.id === id); if (!x) return m; const n = f(x); return range(m, { ...m.dort, [l]: n ? L.map((y) => (y === x ? n : y)) : L.filter((y) => y !== x) }); }
export const endormir = (m, l, x) => range(m, { ...m.dort, [l]: [...dormeurs(m, l).filter((y) => y.id !== x.id), x] });
/** Pour préparer le mois « cle » à partir du mois p : ce qui tombe ce mois-là, et ce qui attend encore. */
export function trier(p, cle, l, vivantes) { const T = [...vivantes, ...dormeurs(p, l)]; return { la: T.filter((x) => tombe(x, cle)), dort: T.filter((x) => !tombe(x, cle)) }; }
export const avecDort = (m, d) => range(m, d);
