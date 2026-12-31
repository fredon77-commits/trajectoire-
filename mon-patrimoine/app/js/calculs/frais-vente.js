// Ce que coûte la vente elle-même : l'ordre du courtier, la sortie d'un contrat ou d'un support, l'agence d'un logement. Module pur.
//
// Les frais de chaque année (contrat, fonds) ne sont pas ici : la valeur affichée par la banque ou l'assureur les a déjà retirés.
// Seuls les frais notés comptent. Un frais qu'on ne connaît pas se demande (à noter), jamais un chiffre inventé.
// fraisVente(E, L) -> { total, ligne: Map(id de l'actif -> ses frais de vente), parts: [{ quoi, cle, actif, nom, ids, montant, ordres, ordre, sortie }], sans: [{ quoi: "ordre" | "plateforme" | "bien" | "parts", cle, actif, nom, valeur }] }
import { enveloppeDe } from "./mouvements.js";
import { AVEC_CONTRAT, BOURSE, fraisContrat, fraisSupport } from "./frais.js";

const EN_LIQUIDE = new Set(["especes-titres", "fonds-euros"]);
// Un logement, un parking, un terrain : la vente passe souvent par une agence.
const BIEN = new Set(["residence", "secondaire", "locatif", "parking", "terrain", "foret", "commerce"]);
export function fraisVente(E, L) {
  const G = new Map(), ligne = new Map(), sans = []; for (const p of L) { if (!(p.valeur > 0) || p.c.dette || p.groupe === "disponible") continue; const g = G.get(p.portefeuille) ?? G.set(p.portefeuille, []).get(p.portefeuille); g.push(p); }
  const seuls = [], parts = [...G].map(([cle, X]) => {
    const c = fraisContrat(E, cle), e = enveloppeDe(X[0].a), bourse = BOURSE.has(e), vide = (quoi, L, p = null) => ({ quoi, cle, actif: p?.id || null, nom: p?.nom || null, ids: L.map((y) => y.id), montant: 0, ordres: 0, ordre: 0, sortie: 0 }), r = vide(bourse ? "ordre" : AVEC_CONTRAT.has(e) ? "contrat" : "plateforme", X);
    let muets = 0; for (const p of X) {
      const f = fraisSupport(p.a), s = Math.round((p.valeur * ((EN_LIQUIDE.has(p.c.id) ? 0 : f?.s || 0) + (p.c.id === "especes-titres" ? 0 : c.s || 0))) / 100), ordre = !EN_LIQUIDE.has(p.c.id) && (bourse || p.groupe === "crypto") ? c.o : 0;
      if (ordre === null && c.s === null) muets += p.valeur; const quoi = BIEN.has(p.c.id) ? "bien" : p.c.id === "scpi" && !AVEC_CONTRAT.has(e) ? "parts" : null, x = quoi ? vide(quoi, [p], p) : r, o = Math.min(ordre || 0, Math.max(0, p.valeur - s));
      const m = o + Math.min(s, p.valeur); if (m) ligne.set(p.id, m); if (o) x.ordres++; x.ordre += o; x.sortie += Math.min(s, p.valeur); x.montant += m; if (quoi) (f?.s == null ? sans : seuls).push(f?.s == null ? { quoi, cle, actif: p.id, nom: p.nom, valeur: p.valeur } : x); // un bien ou une SCPI en direct a ses propres frais : une ligne chacun
    }
    if (muets) sans.push({ quoi: bourse ? "ordre" : "plateforme", cle, actif: null, nom: null, valeur: muets }); return r;
  }).concat(seuls).filter((r) => r.montant).sort((a, b) => b.montant - a.montant);
  return { total: parts.reduce((t, r) => t + r.montant, 0), ligne, parts, sans: sans.sort((a, b) => b.valeur - a.valeur) };
}
