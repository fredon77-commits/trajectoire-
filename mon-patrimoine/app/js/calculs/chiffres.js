// Les chiffres d'un ensemble de lignes : un portefeuille, une famille, tous les placements. Des calculs, jamais un avis.
// T : [{ p, r, v }] avec la position, son gain depuis l'achat (performance.js) et le montant que l'écran montre. Un gain inconnu n'est jamais un zéro.
import { argentDe } from "./performance.js";
import { somme } from "./budget.js";

const JOUR = 864e5, AN = 365.25, ms = (d) => Date.parse(`${d}T12:00:00Z`), garanti = (p) => p.nature.startsWith("garanti");
/** Tout est vendu : des parts parties jusqu'à la dernière, ou un bien dont il ne reste rien. */
export const vendue = (p) => (p.parts ? !p.quantite && p.ops.length > 0 : !p.valeur && !p.c.contrat && !garanti(p) && p.ops.some((o) => o.t === "vente"));
const stable = (p) => p.c.id === "stablecoin"; // elle suit une monnaie : quelques centimes d'écart n'en font ni une gagnante ni une perdante
/** Une ligne qui a un gain à montrer. Un livret qui n'a rien noté est stable : il n'est ni meilleur ni moins bon. */
export const aUnGain = (y) => y.r.g !== null && !(garanti(y.p) && !y.r.g);

// --- les quatre tris ----------------------------------------------------------------------------------------------
export const TRIS = [["gros", "Plus gros"], ["mieux", "Meilleurs"], ["moins", "Moins bons"], ["gain", "Gain en €"]];
/** -> { L, hors } : les lignes dans l'ordre, et celles que ce tri ne peut pas classer. */
export function trier(T, tri = "gros") {
  const poids = (a, b) => b.v - a.v || a.p.nom.localeCompare(b.p.nom, "fr"); if (!TRIS.some(([k]) => k === tri) || tri === "gros") return { L: [...T].sort(poids), hors: [] };
  const bon = (y) => aUnGain(y) && (tri === "gain" || (y.r.p !== null && !stable(y.p))), ordre = { mieux: (a, b) => b.r.p - a.r.p, moins: (a, b) => a.r.p - b.r.p, gain: (a, b) => b.r.g - a.r.g }[tri];
  return { L: T.filter(bon).sort((a, b) => ordre(a, b) || poids(a, b)), hors: T.filter((y) => !bon(y)) };
}

// --- le rendement par an --------------------------------------------------------------------------------------------
/** Le taux par an qui explique, date par date, ce qui a été versé, repris et ce qui reste. En %, ou null : une date ou un montant manque, l'argent est là depuis moins d'un an, ou le résultat n'aurait pas de sens. */
export function parAn(L, jour) {
  const suivis = L.filter((p) => p.mise || p.valeur); if (!suivis.length || suivis.some((p) => p.total === null || !p.mise)) return null;
  const F = suivis.flatMap(argentDe); if (!F.length || F.some((f) => !f.d || f.m === null || f.d > jour)) return null;
  const mis = F.filter((f) => f.m < 0), T = -somme(mis, (f) => f.m), age = (d) => (ms(jour) - ms(d)) / JOUR / AN; if (!T || -somme(mis, (f) => f.m * age(f.d)) / T < 1) return null;
  const reste = somme(suivis, (p) => p.valeur), vaut = (t) => reste + somme(F, (f) => f.m * Math.pow(1 + t, age(f.d))); // tout ramené à aujourd'hui
  let bas = -0.99, haut = 1; if (vaut(bas) * vaut(haut) > 0) return null; const monte = vaut(haut) > 0;
  for (let i = 0; i < 80; i++) { const x = (bas + haut) / 2; if (vaut(x) > 0 === monte) haut = x; else bas = x; }
  return Math.round(((bas + haut) / 2) * 10000) / 100;
}

// --- tout le reste ----------------------------------------------------------------------------------------------------
const part = (x, T) => (T > 0 ? (x / T) * 100 : null);
/** soldes : les comptes du mois montrés avec ces lignes, en centimes. */
export function chiffres(T, { jour, soldes = [] } = {}) {
  const tenues = T.filter((y) => !vendue(y.p)), prix = tenues.filter((y) => !y.p.inconnue), V = [...prix.map((y) => y.v), ...soldes].sort((a, b) => b - a), valeur = somme(V, (v) => v), G = T.filter(aUnGain), ici = tenues.filter((y) => aUnGain(y) && !stable(y.p));
  const classees = trier(ici, "mieux").L, euros = trier(ici, "gain").L, vends = tenues.filter((y) => y.p.latent !== null && y.p.cout && (y.p.nature === "variable" || y.p.groupe !== "disponible")), cout = somme(vends, (y) => y.p.cout), latent = somme(vends, (y) => y.p.latent), ops = T.flatMap((y) => y.p.ops), datees = (t) => ops.filter((o) => t.includes(o.t) && o.d).map((o) => o.d).sort();
  const manque = tenues.filter((y) => y.r.g === null && (y.p.nature === "variable" || y.p.mise)).length, ventes = ops.filter((o) => o.t === "vente").length, encaisse = T.some((y) => y.p.recupere && y.p.encaisse !== null) ? somme(T, (y) => (y.p.recupere && y.p.encaisse) || 0) : null;
  return {
    n: tenues.length + soldes.length, vendues: T.length - tenues.length, sansPrix: tenues.length - prix.length, valeur,
    gagnent: ici.filter((y) => y.r.g > 0).length, perdent: ici.filter((y) => y.r.g < 0).length, egales: ici.filter((y) => !y.r.g).length, manque,
    gagne: somme(G.filter((y) => y.r.g > 0), (y) => y.r.g), perdu: somme(G.filter((y) => y.r.g < 0), (y) => y.r.g),
    meilleure: classees[0] || null, pire: classees.length > 1 ? classees.at(-1) : null, plusGagne: euros[0]?.r.g > 0 ? euros[0] : null, plusPerdu: euros.at(-1)?.r.g < 0 ? euros.at(-1) : null,
    cout: vends.length ? cout : null, latent: vends.length ? latent : null, latentPct: cout ? (latent / cout) * 100 : null, encaisse, revenus: somme(T, (y) => y.p.revenus || 0), frais: somme(T, (y) => y.p.frais || 0),
    mise: somme(T, (y) => y.p.investi ?? y.p.mise ?? 0) || null, recupere: somme(T, (y) => y.p.rendu ?? y.p.recupere ?? 0),
    grosse: V.length > 1 && prix.length ? trier(prix).L[0] : null, un: part(V[0] || 0, valeur), trois: V.length > 3 ? part(somme(V.slice(0, 3), (v) => v), valeur) : null, cinq: V.length > 5 ? part(somme(V.slice(0, 5), (v) => v), valeur) : null, moyenne: V.length > 1 ? Math.round(valeur / V.length) : null,
    parAn: parAn(T.map((y) => y.p), jour), premier: datees(["achat"])[0] || null, dernier: datees(["achat", "vente"]).at(-1) || null, achats: ops.filter((o) => o.t === "achat" && !o.initial).length, ventes,
  };
}
/** Le montant par groupe, du plus gros au plus petit. Au-delà de max groupes, les derniers se rejoignent sous « Autres ». */
export function parGroupe(X, max = 6) {
  const M = new Map(); for (const [nom, v] of X) if (v > 0) M.set(nom, (M.get(nom) || 0) + v); const L = [...M].map(([nom, v]) => ({ nom, v })).sort((a, b) => b.v - a.v), T = somme(L, (x) => x.v);
  const R = L.length > max ? [...L.slice(0, max - 1), { nom: `${L.length - max + 1} autres`, v: somme(L.slice(max - 1), (x) => x.v) }] : L; return R.map((x) => ({ ...x, part: part(x.v, T) }));
}
