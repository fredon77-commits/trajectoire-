// L'impôt au moment de vendre un bien : logement, parts de SCPI, or, objets. Des fonctions pures, en centimes. null : la règle ne permet pas de chiffrer.
import { IMMO, MEUBLES } from "../contenu/fiscalite.js";
import { FISCAL } from "../contenu/taux.js";

const pc = (x, t) => (x * t) / 100, JOUR = /^\d{4}-\d\d-\d\d$/;
/** Les années pleines entre deux dates. null : une date manque. */
export function anneesPleines(de, a) {
  if (!JOUR.test(de || "") || !JOUR.test(a || "")) return null; const n = +a.slice(0, 4) - +de.slice(0, 4); return Math.max(0, a.slice(5) < de.slice(5) ? n - 1 : n);
}
/** Le même jour, n années plus tard. Un 29 février tombe le 28 les années sans. */
export function dansAns(d, n) { const y = +d.slice(0, 4) + n, bis = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0); return `${y}-${d.slice(5) === "02-29" && !bis ? "02-28" : d.slice(5)}`; }

export const abattementImpot = (n) => (n < 6 ? 0 : n >= 22 ? 100 : 6 * (n - 5));
export const abattementSociaux = (n) => (n < 6 ? 0 : n >= 30 ? 100 : n >= 23 ? 28 + 9 * (n - 22) : n === 22 ? 28 : +(1.65 * (n - 5)).toFixed(2));
/** La surtaxe d'un vendeur. base : son gain imposable à l'impôt, après abattement. */
export function surtaxe(base) {
  const e = base / 100, i = IMMO.surtaxe.findIndex(([max]) => max === null || e <= max), [max, taux, retrait] = IMMO.surtaxe[i];
  return Math.max(0, pc(e, taux) - (retrait ? (max - e) * retrait : 0)) * 100;
}
/** Un logement, un terrain ou des parts vendus.
 * prix, achat, frais, travaux, amortis : centimes (frais et travaux null : le forfait, si le bien y a droit). ans : années pleines. societe : parts de SCPI ou de SCI (aucun forfait). bati : faux pour un terrain nu. vendeurs : combien se partagent la vente.
 * -> { gain, baseImpot, baseSociaux, impot, sociaux, surtaxe, total, achatCorrige, frais, travaux, petit } */
export function venteImmo({ prix, achat, frais = null, travaux = null, amortis = 0, ans, societe = false, bati = true, vendeurs = 1 }) {
  const f = frais ?? (societe ? 0 : Math.round(pc(achat, IMMO.fraisForfait))), t = travaux ?? (societe || !bati || ans <= IMMO.travauxApres ? 0 : Math.round(pc(achat, IMMO.travauxForfait)));
  const achatCorrige = achat + f + t - amortis, gain = prix - achatCorrige, petit = !societe && prix / vendeurs <= IMMO.petitPrix * 100, rien = { gain, baseImpot: 0, baseSociaux: 0, impot: 0, sociaux: 0, surtaxe: 0, total: 0, achatCorrige, frais: f, travaux: t, petit };
  if (gain <= 0 || petit) return rien;
  const baseImpot = gain * (1 - abattementImpot(ans) / 100), baseSociaux = gain * (1 - abattementSociaux(ans) / 100), impot = Math.round(pc(baseImpot, IMMO.impot)), sociaux = Math.round(pc(baseSociaux, IMMO.sociaux)), plus = bati ? Math.round(surtaxe(baseImpot / vendeurs) * vendeurs) : 0;
  return { gain, baseImpot: Math.round(baseImpot), baseSociaux: Math.round(baseSociaux), impot, sociaux, surtaxe: plus, total: impot + sociaux + plus, achatCorrige, frais: f, travaux: t, petit };
}
// L'impôt sur le vrai gain d'un bien meuble (or avec facture, vin, sac…) : 5 % de moins par an après la 2e année, plus rien après 22 ans.
export function gainMeuble({ prix, achat, ans }) {
  if (ans >= MEUBLES.exonere) return 0; const gain = Math.max(0, prix - achat), reste = Math.max(0, 1 - (MEUBLES.parAn * Math.max(0, ans - MEUBLES.apres)) / 100); return Math.round(pc(gain * reste, MEUBLES.impot + MEUBLES.sociaux));
}
/** Or, argent, platine. -> { forfait, reel } : les deux calculs. reel null sans prix ou sans date d'achat. */
export const venteMetal = ({ prix, achat = null, ans = null }) => ({ forfait: Math.round(pc(prix, FISCAL.metauxTaxe.valeur)), reel: ans !== null && ans >= MEUBLES.exonere ? 0 : achat === null || ans === null ? null : gainMeuble({ prix, achat, ans }), libre: ans !== null && ans >= MEUBLES.exonere });
/** Un objet de valeur. genre : "precieux" (bijou, montre, art, collection) ou "meuble" (vin, moto, bateau, sac, instrument). -> { impot, forfait, reel, petit } */
export function venteObjet({ prix, achat = null, ans = null, genre }) {
  if (prix <= FISCAL.objetsSeuil.valeur * 100) return { impot: 0, forfait: 0, reel: 0, petit: true }; const reel = achat !== null && achat >= prix ? 0 : achat === null || ans === null ? null : gainMeuble({ prix, achat, ans });
  return genre === "precieux" ? { impot: Math.round(pc(prix, MEUBLES.precieux)), forfait: Math.round(pc(prix, MEUBLES.precieux)), reel, petit: false } : { impot: reel, forfait: null, reel, petit: false };
}
/** Les achats encore détenus, le plus ancien vendu en premier (parts de SCPI, de SCI). ops : les mouvements de la ligne. -> [{ d, q, montant }], ou null s'il manque une quantité, une date ou un prix. */
export function lotsRestants(ops) {
  const L = []; for (const o of [...ops].sort((a, b) => ((a.d || "") < (b.d || "") ? -1 : 1))) {
    if (o.t === "achat") { if (!(o.q > 0) || !o.d || !(o.montant > 0)) return null; L.push({ d: o.d, q: o.q, montant: o.montant }); }
    else if (o.t === "vente") { let q = o.q || 0; while (q > 1e-9 && L.length) { const l = L[0], pris = Math.min(q, l.q); l.montant -= (l.montant * pris) / l.q; l.q -= pris; q -= pris; if (l.q <= 1e-9) L.shift(); } }
  } return L.length ? L : null;
}
/** Des parts vendues, lot par lot. -> comme venteImmo, avec ans : l'âge du plus ancien lot vendu. q : combien de parts (toutes par défaut). */
export function venteParts({ lots, prix, q = null, jour }) {
  const Q = lots.reduce((s, l) => s + l.q, 0); let reste = q ?? Q, gain = 0, baseImpot = 0, baseSociaux = 0, impot = 0, sociaux = 0; const vendu = Math.min(reste, Q), ans = anneesPleines(lots[0].d, jour);
  for (const l of lots) { const n = Math.min(l.q, reste); if (n <= 1e-9) break; const x = venteImmo({ prix: (prix * n) / vendu, achat: (l.montant * n) / l.q, ans: anneesPleines(l.d, jour), societe: true }); gain += x.gain; baseImpot += x.baseImpot; baseSociaux += x.baseSociaux; impot += x.impot; sociaux += x.sociaux; reste -= n; }
  const plus = Math.round(surtaxe(baseImpot)), rien = gain <= 0; return { gain: Math.round(gain), baseImpot: rien ? 0 : baseImpot, baseSociaux: rien ? 0 : baseSociaux, impot: rien ? 0 : impot, sociaux: rien ? 0 : sociaux, surtaxe: rien ? 0 : plus, total: rien ? 0 : impot + sociaux + plus, ans };
}
