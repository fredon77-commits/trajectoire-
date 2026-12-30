// Ce que la personne a dit pour ses impôts : sa situation, ses enfants, ses revenus. Rien d'obligatoire. Jamais demandé : santé, handicap, dons, syndicat, numéro fiscal, prénoms des enfants.
// E.fiscal.profil = { situation, enfants, alternes, isole, naissances: [{ qui, annee }], revenus: [{ annee, qui, salaires, pensions, frais }] }. Montants en centimes.
import { ensemble, SITUATIONS, impotRevenu } from "./impot-revenu.js";

const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), entier = (x, max) => Math.min(max, Math.max(0, Math.floor(nb(x) ?? 0))), liste = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === "object") : []);
export function profilDe(E) {
  const p = E.fiscal?.profil && typeof E.fiscal.profil === "object" ? E.fiscal.profil : {}, situation = SITUATIONS.some((s) => s.id === p.situation) ? p.situation : null;
  return { situation, joint: ensemble(situation), enfants: entier(p.enfants, 15), alternes: entier(p.alternes, 15), isole: p.isole === true, naissances: liste(p.naissances).filter((n) => nb(n.annee) > 1900), revenus: liste(p.revenus) };
}
/** Écrit une partie du profil. À appeler dans maj(). */
export function noterProfil(E, x) { E.fiscal = { ...(E.fiscal && typeof E.fiscal === "object" ? E.fiscal : {}), profil: { ...(E.fiscal?.profil || {}), ...x } }; }
/** Qui déclare avec qui. -> [{ id, gens: [ids], couple, sur }] : sur faux quand la personne ne l'a pas dit. Sans réponse, chacun déclare de son côté, sauf si un contrat dit « en couple ». */
export function foyers(E) {
  const gens = [...new Set([...(E.personnes || []).map((p) => p.id), ...E.actifs.map((a) => a.qui).filter(Boolean)])], P = profilDe(E), dit = liste(E.contrats).some((c) => c.foyer === 2), couple = P.situation ? P.joint : dit, sur = !!P.situation || dit || gens.length < 2; if (!gens.length) gens.push("");
  if (!couple) return gens.map((g) => ({ id: g, gens: [g], couple: false, sur })); const [a, b, ...reste] = gens; return [{ id: a, gens: b ? [a, b] : [a], couple: true, sur }, ...reste.map((g) => ({ id: g, gens: [g], couple: false, sur }))];
}
const ligneRevenu = (P, annee, qui) => P.revenus.find((r) => r.annee === annee && r.qui === qui) || null;
/** L'impôt estimé d'un foyer sur les revenus d'une année, avec ce que la personne a noté. null : aucun revenu noté pour cette année. plus : revenus au barème ajoutés (loyers après abattement…), en euros. */
export function impotFoyer(E, foyer, annee, { autres = 0, deductions = 0, reductions = 0, credits = 0 } = {}) {
  const P = profilDe(E), L = foyer.gens.map((q) => ligneRevenu(P, annee, q)); if (!L.some((r) => r && (nb(r.salaires) !== null || nb(r.pensions) !== null))) return null;
  const e = (x) => (nb(x) ?? 0) / 100, gens = foyer.gens.map((q, i) => ({ salaires: e(L[i]?.salaires), pensions: e(L[i]?.pensions), frais: nb(L[i]?.frais) > 0 ? e(L[i].frais) : null, naissance: P.naissances.find((n) => n.qui === q)?.annee ?? null }));
  return impotRevenu({ annee, foyer: { situation: P.situation || (foyer.couple ? "marie" : "celibataire"), enfants: P.enfants, alternes: P.alternes, isole: P.isole }, gens, autres, deductions, reductions, credits });
}
/** La tranche estimée d'une personne, avec les derniers revenus notés. null : inconnue. */
export function trancheEstimee(E, qui, annee) {
  const f = foyers(E).find((x) => x.gens.includes(qui)); if (!f) return null;
  for (let a = annee; a >= annee - 2; a--) { const x = impotFoyer(E, f, a); if (x) return { tranche: x.tranche, annee: a }; } return null;
}
