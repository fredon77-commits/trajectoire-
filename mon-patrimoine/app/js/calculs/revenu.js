// Investir, puis se verser un revenu. Montants en euros, un mois après l'autre : le rendement, les frais, le versement, puis le retrait.
// Un calcul s'arrête 60 ans après le premier retrait, ou quand il n'y a plus rien.
import { tauxMensuel } from "./simulations.js";

export const LIMITE = 720;
/**
 * v : { capital, versement, taux, frais, debut (années), cible, pct, retrait, suite (versement gardé), pendant (années), inflation, impot, chute }
 * quand : "date" | "somme" | "deux". combien : "depart" (part du départ, puis les prix) | "annuel" (part de ce qu'il reste, chaque année) | "fixe" (une somme, puis les prix).
 * v.taxe({ retrait, valeur, verse, mois }) -> l'impôt d'une année de retraits, en euros. Sans elle, v.impot (en %) s'applique au gain. v.mise : ce qui avait été payé pour le capital de départ, s'il a déjà grandi.
 * Rend { debut, fin, duree, capital, brut, net, reel, reel20, ans: [{ valeur, retire, brut, impot }], reste }. debut et fin en mois ; null : jamais.
 */
export function revenu(v, { quand = "date", combien = "depart" } = {}) {
  const r = tauxMensuel(v.taux), garde = (1 - v.frais / 100) ** (1 / 12), prix = 1 + v.inflation / 100, premier = Math.round(v.debut * 12), encore = Math.round(v.pendant * 12);
  let b = v.capital, mis = v.mise ?? b, brut = 0, retire = 0, net = 0; // mis : ce qui reste de l'argent versé, le seul que l'impôt ne touche pas
  const x = { debut: null, fin: null, duree: null, capital: null, brut: null, net: null, reel: null, reel20: null, ans: [{ valeur: b, retire: 0, brut: 0, impot: 0 }], reste: b }; let an = null, taxe = 0; // an : l'année de retraits en cours
  const solder = () => { if (!an) return; const t = Math.max(0, v.taxe({ retrait: an.r, valeur: an.b, verse: an.mis, mois: an.m })); taxe += t; if (an.m === x.debut) x.net = x.brut - t / an.n; an = null; };
  for (let m = 0; m < (x.debut === null ? Math.max(LIMITE, premier + 1) : x.debut + LIMITE); m++) {
    if (x.debut === null) {
      if ((quand === "somme" || m >= premier) && (quand === "date" || b >= v.cible)) { x.debut = m; x.capital = b; brut = x.brut = combien === "fixe" ? v.retrait : (b * v.pct) / 100 / 12; if (v.chute) b *= 1 - v.chute / 100; }
    } else if ((m - x.debut) % 12 === 0) brut = combien === "annuel" ? (b * v.pct) / 100 / 12 : brut * prix;
    b *= (1 + r) * garde; const plus = x.debut === null ? v.versement : m - x.debut < encore ? v.suite : 0; b += plus; mis += plus;
    if (x.debut !== null) {
      if (v.taxe && (m - x.debut) % 12 === 0) { solder(); an = { r: 0, n: 0, b, mis, m }; }
      const t = Math.min(brut, b), gain = b > 0 ? Math.max(0, 1 - mis / b) : 0, reste = t * (1 - (gain * v.impot) / 100); mis -= b > 0 ? t * Math.min(1, mis / b) : 0; b -= t; retire += t; if (an) { an.r += t; an.n++; } else { net = reste; taxe += t - reste; }
      if (m === x.debut && !v.taxe) x.net = net; if (m === x.debut + 240) x.reel20 = brut / prix ** (m / 12); if (b <= 0.005) { x.fin = m + 1; b = 0; }
    }
    if (an && (x.fin !== null || an.n === 12)) solder(); if ((m + 1) % 12 === 0 || x.fin !== null) x.ans.push({ valeur: b, retire, brut: x.debut === null ? 0 : brut, impot: taxe }); if (x.fin !== null) break;
  }
  if (x.debut !== null) { x.duree = x.fin === null ? Infinity : x.fin - x.debut; x.reel = x.brut / prix ** (x.debut / 12); } x.reste = b; return x;
}

/** Ce qu'il faut avoir pour se verser « voulu » par mois, en euros d'aujourd'hui, à cette part par an, et dans combien de mois (null : pas en 60 ans). */
export function pourToucher(v, part) {
  const r = tauxMensuel(v.taux), garde = (1 - v.frais / 100) ** (1 / 12), faut = (m) => (v.voulu * 12 * (1 + v.inflation / 100) ** (m / 12)) / (part / 100);
  let b = v.capital; for (let m = 0; m <= LIMITE; m++) { if (b >= faut(m)) return { mois: m, capital: faut(m) }; b = b * (1 + r) * garde + v.versement; } return { mois: null, capital: null };
}

/** Le même but quand une retraite ou une rente est déjà prévue : v.pension par mois, en euros d'aujourd'hui, qui arrive dans v.pensionDans années ; v.loyers, déjà là.
 * Avant elle, le capital donne tout ; ensuite, seulement ce qui manque. -> { mois, capital (en euros d'aujourd'hui), avant, apres } ; mois null : pas en 60 ans. avant, apres : ce que le capital doit donner par mois. */
export function avecPension(v, part) {
  const r = (1 + tauxMensuel(v.taux)) * (1 - v.frais / 100) ** (1 / 12), prix = (1 + v.inflation / 100) ** (1 / 12), vrai = r / prix - 1, but = Math.round(v.pensionDans * 12), avant = Math.max(0, v.voulu - (v.loyers || 0)), apres = Math.max(0, avant - v.pension), pont = avant - apres;
  const faut = (m) => { const n = Math.max(0, but - m); return (apres * 1200) / part + pont * (Math.abs(vrai) < 1e-9 ? n : (1 - (1 + vrai) ** -n) / vrai); };
  let b = v.capital; for (let m = 0; m <= LIMITE; m++) { if (b >= faut(m) * prix ** m - 0.005) return { mois: m, capital: faut(m), avant, apres }; b = b * r + v.versement; } return { mois: null, capital: null, avant, apres };
}
