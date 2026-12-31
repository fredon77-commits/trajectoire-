// Le vrai résultat depuis le début : ce qu'on aurait en vendant aujourd'hui, plus ce qui est déjà revenu (ventes, dividendes, loyers), moins tout ce qui a été mis. Montants en centimes.
// L'argent déjà encaissé est déjà sur les comptes, ou replacé ailleurs : il explique le résultat, il ne s'ajoute jamais au patrimoine.
import { somme } from "./budget.js";
import { fraisAPart, interetsDedans } from "./mouvements.js";
import { rapporte } from "./rapporte.js";
import { regimeDe } from "./net.js";

// Sa maison et ses objets de tous les jours ne sont pas des placements. Un livret garanti n'a pas de gain à part : ses intérêts sont dans sa valeur, ou à venir.
const compte = (p) => p.groupe !== "disponible" && p.c.id !== "pel" && !["residence", "usage"].includes(regimeDe(p)), connue = (p) => !p.inconnue && p.investi > 0;
/** L : des positions, celles tout vendues comprises. impot, frais : ce que coûterait la vente de ce qui reste (calculs/net.js), déjà calculé pour les lignes de « suivies(L) ».
 * -> { n, sans, valeur, rendu, revenus, retenu, frais, mis, brut } ou null sans rien à compter. retenu : l'impôt déjà gardé sur les dividendes, il n'est jamais arrivé. sans : les lignes laissées de côté, faute de savoir ce qui a été mis. brut : le résultat avant l'impôt et les frais de vente. */
export const suivies = (L) => L.filter((p) => compte(p) && connue(p));
/** Les lignes dont on ne sait pas ce qui a été mis : leur gain et leur impôt restent inconnus. */
export const sansMise = (L) => L.filter((p) => compte(p) && !connue(p) && p.a.classe !== "especes-titres" && (p.valeur > 0 || p.rendu > 0));
export function depuisDebut(L) {
  const K = suivies(L); if (!K.length) return null; const s = (f) => somme(K, f);
  const r = { n: K.length, sans: sansMise(L).length, valeur: s((p) => p.valeur), rendu: s((p) => p.rendu || 0), revenus: s((p) => (interetsDedans(p.a) ? 0 : p.revenus || 0)), frais: s((p) => (fraisAPart(p.a) ? p.frais || 0 : 0)), mis: s((p) => p.investi), retenu: s((p) => (interetsDedans(p.a) ? 0 : somme((p.a.ops || []).filter((o) => o.t === "revenu"), (o) => o.impot || 0))) };
  return { ...r, brut: r.valeur + r.rendu + r.revenus - r.retenu - r.frais - r.mis };
}
/** Les intérêts des livrets déjà gagnés cette année, mais pas encore versés : une estimation, avec le taux connu. 0 dès que la personne a noté les vrais. */
export const interetsCourus = (L, jour) => somme(rapporte(L, +jour.slice(0, 4), jour).sources, (s) => s.couru || 0);
