// Les cours : une seule porte. Au lancement, aucun cours de bourse automatique : les prix sont notés à la main (a.prix, a.maj, a.suivi) et l'appli marche ainsi.
// Un fournisseur se branche ici, jamais dans un écran : { nom, possible(ref), actuel(refs) -> { clé: { p, d, histo? } }, historique(ref, periode) -> [[jour, p]] }.
//   ref : { type: "isin" | "crypto" | "metal" | "devise", code }. p : prix d'une unité, en centimes d'euro. d : "AAAA-MM-JJ".
// possible(ref) -> bool. actuel(refs) et historique(ref, periode) -> promesses ; elles rendent ce qu'elles ont, jamais une erreur. instantane() -> { clé: { p, d, histo, source } }, tout de suite, pour positions(E, { cours }).
// surErreur(f) : prévenue quand un fournisseur échoue. sources : des lectures de plus, [{ id, icone, nom, detail(), action, haut, titre(), carte() }], montrées dans Patrimoine (haut : près de l'import, sinon en bas de page ; carte() : une carte entière tout en haut, tant qu'elle en rend une). Vide dans l'appli publiée.
import { CONFIG } from "../config.js";
import { cleRef } from "../calculs/performance.js";
import { jourDe } from "../calculs/mouvements.js";
import { etagere, suivre } from "./coffre.js";

const CLE = "mon-patrimoine:cours", FRAIS = 15 * 6e4, JOUR = /^\d{4}-\d\d-\d\d$/, MAX = 400;
// Le serveur de l'appli : éteint tant que son adresse et la liste des cours qu'il sait donner sont vides (config.js).
const appel = async (chemin) => (await import("./api.js")).appel("GET", chemin);
const serveur = { nom: "serveur", possible: (r) => !!CONFIG.serveur && !!CONFIG.cours?.includes(r.type), actuel: (R) => appel(`/v1/cours?refs=${encodeURIComponent(R.map(cleRef).join(","))}`), historique: (r, periode) => appel(`/v1/cours/historique?ref=${encodeURIComponent(cleRef(r))}&periode=${periode}`) };
let fournisseurs = [serveur], cache = null, plainte = () => {};
export const sources = [], surErreur = (f) => { plainte = f; };
export const brancher = (f) => { fournisseurs = [f, ...fournisseurs.filter((x) => x.nom !== f.nom)]; return () => { fournisseurs = fournisseurs.filter((x) => x !== f); }; };

const LS = () => etagere(localStorage); suivre(() => { cache = null; });
const prixOk = (x) => x && Number.isFinite(x.p) && x.p > 0 && JOUR.test(x.d) && x.d <= jourDe(), points = (L) => (Array.isArray(L) ? L : []).filter((x) => Array.isArray(x) && JOUR.test(x[0]) && Number.isFinite(x[1]) && x[1] > 0).map(([d, v]) => [d, v]);
function memoire() {
  if (cache) return cache; cache = {};
  try { for (const [k, x] of Object.entries(JSON.parse(LS().getItem(CLE)) || {})) if (prixOk(x)) cache[k] = { p: x.p, d: x.d, vu: +x.vu || 0, source: String(x.source || ""), histo: points(x.histo) }; } catch { /* pas de mémoire : on repart de zéro */ }
  return cache;
}
const garder = () => { try { LS().setItem(CLE, JSON.stringify(cache)); } catch { /* plein : le cache reste en mémoire vive */ } };
const pour = (r) => (cleRef(r) ? fournisseurs.find((f) => f.possible(r)) : null);
export const possible = (r) => !!pour(r);
export const instantane = () => memoire();
export const oublier = () => { cache = {}; try { LS().removeItem(CLE); } catch { /* rien à effacer */ } };

// Les 60 derniers points restent tous, les plus anciens s'espacent.
const fondre = (A = [], B = []) => { const T = [...new Map([...A, ...B])].sort((a, b) => (a[0] < b[0] ? -1 : 1)), pas = Math.ceil(T.length / MAX); return T.filter((_, i) => i % pas === 0 || i >= T.length - 60); };
export async function actuel(refs, { force = false } = {}) {
  const C = memoire(), G = new Map();
  for (const r of refs) { const f = pour(r), k = cleRef(r); if (f && (force || !(C[k] && Date.now() - C[k].vu < FRAIS))) G.set(f, [...(G.get(f) || []), r]); }
  await Promise.all([...G].map(async ([f, R]) => { try { const X = await f.actuel(R); for (const r of R) { const k = cleRef(r), x = X?.[k]; if (prixOk(x)) C[k] = { p: x.p, d: x.d, vu: Date.now(), source: f.nom, histo: fondre(C[k]?.histo, points(x.histo)) }; } } catch (e) { plainte(e); /* hors ligne : le dernier prix connu reste, avec sa date */ } }));
  if (G.size) garder(); return Object.fromEntries(refs.map(cleRef).filter((k) => k && C[k]).map((k) => [k, C[k]]));
}
export async function historique(ref, periode) {
  const C = memoire(), k = cleRef(ref), f = pour(ref); if (!f) return C[k]?.histo || [];
  try {
    const L = points(await f.historique(ref, periode)); if (!L.length) return C[k]?.histo || [];
    const histo = fondre(C[k]?.histo, L), der = histo.at(-1);
    C[k] = C[k] ? { ...C[k], histo } : { p: der[1], d: der[0], vu: 0, source: f.nom, histo }; garder(); return histo;
  } catch (e) { plainte(e); return C[k]?.histo || []; }
}
