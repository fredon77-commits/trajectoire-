// Les épreuves : trois questions à la suite, avec des chiffres inventés, qui changent à chaque essai. On franchit le palier parce qu'on sait lire une ligne, pas parce qu'on a ouvert une page.
// grandir : la chasse au trésor, trois réponses à trouver dans la démo du patrimoine. suivre et net : les deux épreuves du niveau Expert.
// Montants en euros. Les taux viennent de contenu/taux.js : une loi qui change, change l'épreuve.
import { FISCAL } from "../contenu/taux.js";
import { suivies } from "./depuis-debut.js";

const taux = (k) => FISCAL[k].valeur, rond = Math.round, eu = (x) => ({ v: rond(x), u: "eur" }), pc = (x) => ({ v: x, u: "pct" });
// [ce qu'on demande, la bonne réponse, deux erreurs courantes, pourquoi]. Les montants d'une question sont { v, u } : l'écran les écrit.
const SUIVRE = {
  gain: [[10, 90, 105], [20, 50, 47], [8, 120, 150], [15, 40, 52]].map(([n, p, v]) => ({ d: { n, p: eu(p), v: eu(v) }, q: "gain", R: [eu(n * (v - p)), eu(n * v), eu(v - p)] })),
  part: [[800, 920], [500, 450], [1200, 1500], [2000, 1900]].map(([a, v]) => ({ d: { a: eu(a), v: eu(v) }, q: "part", R: [pc(((v - a) / a) * 100), pc((v - a) / 10), pc((v / a) * 100)] })),
  verse: [[100, 10, 14000], [50, 15, 11500], [150, 8, 17000], [80, 20, 27000]].map(([m, n, f]) => ({ d: { m: eu(m), n, f: eu(f) }, q: "verse", R: [eu(m * 12 * n), eu(f), eu(f - m * 12 * n)] })),
};
const NET = () => ({
  cto: [[1000, 1500], [2000, 3000], [1000, 800], [500, 900]].map(([a, v]) => { const t = taux("pfu") / 100, g = Math.max(0, v - a); return { d: { a: eu(a), v: eu(v), t: pc(taux("pfu")), perte: v < a }, q: "cto", R: [eu(v - g * t), eu(v - v * t), eu(v > a ? v : v - (a - v) * t)] }; }),
  pea: [[1000, 1500], [2000, 3200], [600, 1100], [4000, 5000]].map(([a, v]) => { const g = v - a, t = taux("prelevementsSociaux") / 100; return { d: { a: eu(a), v: eu(v), t: pc(taux("prelevementsSociaux")) }, q: "pea", R: [eu(g * t), eu((g * taux("pfu")) / 100), eu(v * t)] }; }),
  frais: [[5, 2, 1000], [4, 1, 2000], [6, 2, 500], [3, 1, 3000]].map(([r, f, x]) => ({ d: { r: pc(r), f: pc(f), x: eu(x) }, q: "frais", R: [eu((x * (r - f)) / 100), eu((x * r) / 100), eu((x * (r + f)) / 100)] })),
});
// La chasse : s, le patrimoine de la démo (etat.js, avoir()). Une question sur le total, deux sur les lignes : en euros et en pourcentage, ce n'est pas la même qui gagne.
const nomme = (p) => ({ v: p.a.nom, u: "nom" }), cents = (x) => eu(x / 100);
function chasse(s, essai) {
  const K = suivies(s.lignes).filter((p) => p.latent), E = [...K].sort((a, b) => b.latent - a.latent), P = [...K].sort((a, b) => b.latentPct - a.latentPct); if (E.length < 4) return [];
  const ligne = (q, L, champ) => ({ q, d: { nom: L[0].a.nom, x: champ === "pct" ? pc(L[0].latentPct) : cents(L[0].latent) }, R: [L[0], L[1], L.at(-1)].map(nomme) }), bas = (L) => [...L].reverse();
  const total = { q: "total", d: { brut: cents(s.brut), dette: cents(s.dette), net: cents(s.net) }, R: [cents(s.net), cents(s.brut), cents(s.financier)] }, dette = { q: "dette", d: { nom: s.dettes[0]?.a.nom }, R: [cents(s.dette), cents(s.net), cents(s.brut - s.financier)] };
  return essai % 2 && s.dettes.length === 1 ? [dette, ligne("hautPct", P, "pct"), ligne("bas", bas(E))] : [total, ligne("haut", E), ligne("basPct", bas(P), "pct")];
}
export const EPREUVES = ["grandir", "suivre", "net"];
/** Les trois questions d'une épreuve. essai : 0, 1, 2… change les chiffres et la place de la bonne réponse. -> [{ q, d, R: [{ v, u }], bon }] */
export function questionsDe(id, essai = 0, s = null) {
  const T = id === "grandir" ? (s ? chasse(s, essai).map((x) => [x]) : []) : Object.values(id === "net" ? NET() : SUIVRE);
  return T.map((V, i) => { const x = V[(essai + i) % V.length], k = (essai * 2 + i + 1) % 3, R = [...x.R]; R.splice(k, 0, R.shift()); return { q: x.q, d: x.d, R, bon: k }; });
}
/** L'épreuve est réussie ce jour-là, une fois pour toutes. */
export const reussir = (c, id, jour) => (EPREUVES.includes(id) && !c.epreuves?.[id] ? { ...c, epreuves: { ...c.epreuves, [id]: jour } } : c);
