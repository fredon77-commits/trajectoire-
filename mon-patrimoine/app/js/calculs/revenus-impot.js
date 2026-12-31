// Ce qu'un foyer gagne dans une année, pour estimer sa tranche : noté par la personne, sinon deviné avec les paies de ses mois, sinon repris de l'année d'avant. La source est toujours dite.
// paiesNotees(E, annee) -> ce que les mois disent. revenusDe(E, foyer, annee) -> { gens, connu, sur }. trancheEstimee(E, qui, annee) -> { tranche, annee, sur } ou null. noterRevenu(E, …) écrit.
import { profilDe, foyers, foyerFiscal, suivreSecond, SECOND } from "./profil.js";
import { impotRevenu, aSonCompte } from "./impot-revenu.js";
import { somme } from "./budget.js";

const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), premier = (E) => E.personnes?.[0]?.id || "";
const PAIE = /\b(?:salaires?|paies?|payes?|jobs?|interim|missions?|travail|employeur|remuneration|chomage|france travail|pole emploi|13e mois|treizieme mois)\b/, RETRAITE = /\b(?:retraites?|pensions? de (?:retraite|reversion)|reversion|agirc|arrco|carsat|cnav)\b/, NON = /\b(?:alimentaire|prime d activite|caf|apl|rsa|remboursement)\b/;
const CSG_PERDUE = 0.035; // la part de la CSG qui reste imposable : un salaire net imposable dépasse d'environ 3,5 % ce qui est versé, avant l'impôt à la source
const genre = (n) => (NON.test(n) ? null : RETRAITE.test(n) ? "pensions" : PAIE.test(n) ? "salaires" : null);
// « Retraite Monique » : un mot de plus que la sorte de revenu, et qui n'est ni un régime ni un mot courant. Sans doute un prénom.
const COURANT = /\b(?:de|du|des|la|le|les|l|d|et|ma|mon|mes|net|nette|nets|base|complementaire|principale|secteur|prive|public|regime|general|securite|sociale|assurance|cnav|carsat|agirc|arrco|msa|cnracl|ircantec|sre|etat|mensuel|mensuelle|mois|entreprise|societe|partiel|partielle|temps|soir|week|end|weekend|extra|extras|heures|sup|supplementaires|solde|acompte|reste|fin|debut|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|\d+)\b/g;
const prenom = (n) => n.replace(new RegExp(PAIE.source, "g"), " ").replace(new RegExp(RETRAITE.source, "g"), " ").replace(COURANT, " ").split(" ").some((x) => x.length > 2);
/** Une seule personne notée, et plusieurs paies ou retraites différentes : laquelle est à qui ? -> [{ cle, nom, montant }], ou [] quand il n'y a rien à demander. Sans la réponse, deux retraites compteraient pour une seule personne. */
export function aQui(E, annee) {
  const P = (E.personnes || []).filter((p) => !p.commun), F = profilDe(E, annee); if (P.length > 1 || F.aDeux || (F.dite && !F.joint)) return [];
  const vus = new Map(); for (const cle of Object.keys(E.mois || {}).filter((k) => k.startsWith(String(annee))).sort()) for (const r of E.mois[cle].revenus || []) { const n = plat(r.nom); if (genre(n) && r.montant > 0) vus.set(n, { cle: n, nom: r.nom, montant: r.montant }); }
  const L = [...vus.values()]; return L.length > 1 && (F.joint || L.some((x) => prenom(x.cle))) ? L : [];
}
/** Ce que les mois du site disent des paies d'une année, ramené à douze mois. -> { [qui]: { salaires, pensions, mois } }, en centimes, tel que versé sur le compte. */
export function paiesNotees(E, annee) {
  // Une paie arrivée sur le compte joint : son prénom dit à qui elle est. Sinon, la première paie du mois va à la première personne, la deuxième à l'autre.
  const R = {}, un = premier(E), P = (E.personnes || []).filter((p) => !p.commun), gens = new Set(P.map((p) => p.id)), duo = [P[0]?.id || un, P[1]?.id || (profilDe(E, annee).joint ? SECOND : P[0]?.id || un)], rangs = [], communs = new Set((E.personnes || []).filter((p) => p.commun).map((p) => p.id)), F = profilDe(E, annee), autre = F.joint && F.aDeux ? new Set(F.aDeux) : null;
  const deQui = (n, i) => { const p = P.find((x) => { const t = plat(x.nom).split(" ")[0]; return t.length > 2 && new RegExp(`\\b${t}\\b`).test(n); }); if (p) return p.id; const k = `${n}#${i}`; if (!rangs.includes(k)) rangs.push(k); return duo[Math.min(1, rangs.indexOf(k))]; };
  for (const [cle, m] of Object.entries(E.mois || {})) if (cle.startsWith(String(annee))) {
    const vus = {}, memes = {}; for (const r of m.revenus || []) {
      const n = plat(r.nom), quoi = genre(n); if (!quoi || !(r.montant > 0)) continue; const q0 = (m.comptes || []).find((c) => c.id === r.compte)?.personne, q = autre && (P.length < 2 || q0 === duo[0]) ? (autre.has(n) ? duo[1] : un) : gens.has(q0) ? q0 : communs.has(q0) ? deQui(n, (memes[n] = (memes[n] || 0) + 1)) : un;
      vus[q] ??= { salaires: 0, pensions: 0 }; vus[q][quoi] += r.montant;
    }
    for (const [q, x] of Object.entries(vus)) { R[q] ??= { salaires: 0, pensions: 0, mois: 0 }; R[q].salaires += x.salaires; R[q].pensions += x.pensions; R[q].mois += 1; }
  }
  for (const x of Object.values(R)) { x.salaires = Math.round((x.salaires / x.mois) * 12); x.pensions = Math.round((x.pensions / x.mois) * 12); } return R;
}
// « Activité indépendante », « Honoraires », « Micro-entreprise » : de l'argent de clients, pas une paie.
const CLIENTS = /\b(?:independante?|auto ?entrepreneu\w*|auto ?entreprise|micro ?entreprise|micro ?entrepreneu\w*|honoraires|freelance|clients?|factures?|chiffre d affaires|a mon compte)\b|\bactivite\b(?! partielle)/;
/** Une rentrée de l'année qui ressemble à une activité à son compte. -> { nom, qui } ou null */
export function activiteNotee(E, annee) {
  const gens = new Set((E.personnes || []).filter((p) => !p.commun).map((p) => p.id)); for (const [cle, m] of Object.entries(E.mois || {})) if (cle.startsWith(String(annee))) for (const r of m.revenus || []) { const n = plat(r.nom); if (r.montant > 0 && CLIENTS.test(n) && !NON.test(n)) { const q = (m.comptes || []).find((c) => c.id === r.compte)?.personne; return { nom: r.nom, qui: gens.has(q) ? q : premier(E) }; } } return null;
}
const noteDe = (P, annee, q) => { const r = P.revenus.find((x) => x.annee === annee && x.qui === q); return r && (nb(r.salaires) !== null || nb(r.pensions) !== null || nb(r.ca) !== null) ? r : null; };
const COMPTE = ["ca", "regime", "metier"], compteDe = (r) => (nb(r?.ca) > 0 ? Object.fromEntries(COMPTE.map((k) => [k, r[k]])) : {});
/** Tout ce qu'une personne gagne et qui compte pour l'impôt, en centimes : une activité à son compte y est après son abattement. */
export const gagneDe = (g, annee) => (g.salaires || 0) + (g.pensions || 0) + (g.ca > 0 ? Math.round(aSonCompte({ ...g, ca: g.ca / 100 }, annee).net * 100) : 0);
/** Les personnes d'un foyer, prêtes pour le barème (en euros). */
export const gensPour = (P, L) => L.map((g) => ({ salaires: Math.round((nb(g.salaires) ?? 0) / 100), pensions: Math.round((nb(g.pensions) ?? 0) / 100), frais: nb(g.frais) > 0 ? g.frais / 100 : null, naissance: P.naissances.find((n) => n.qui === g.qui)?.annee ?? null, ...(nb(g.ca) > 0 ? { compte: { ca: g.ca / 100, regime: g.regime, metier: g.metier } } : {}) }));
/** source : "note" (la personne l'a écrit), "mois" (à peu près, d'après ses paies), "repris" (la même chose que l'année de), null (inconnu). */
export function revenusDe(E, foyer, annee) {
  const P = profilDe(E, annee), M = aQui(E, annee).length ? {} : paiesNotees(E, annee), F = foyerFiscal(E, foyer, annee), L = foyer.gens.map((q) => { const r = noteDe(P, annee, q), m = M[q]; return r ? { qui: q, salaires: nb(r.salaires), pensions: nb(r.pensions), frais: nb(r.frais), retenu: nb(r.retenu), ...compteDe(r), source: "note" } : { qui: q, salaires: null, pensions: null, frais: null, retenu: null, source: null, verse: m || null }; });
  // Des paies versées au salaire imposable : on ajoute la CSG non déductible et l'impôt à la source, qu'on suppose déjà retiré. L'impôt dépend du salaire, et l'inverse : quelques tours suffisent.
  const A = L.filter((g) => g.verse); if (A.length) {
    let t = 0; for (let i = 0; i < 40; i++) {
      const S = somme(A, (g) => g.verse.salaires + g.verse.pensions); for (const g of A) { const k = (1 + (S ? t / S : 0)) / (1 - CSG_PERDUE); g.salaires = Math.round(g.verse.salaires * k); g.pensions = Math.round(g.verse.pensions * k); }
      const x = Math.max(0, impotRevenu({ annee, foyer: F, gens: gensPour(P, L) }).impot * 100); const tous = somme(L, (g) => (g.salaires || 0) + (g.pensions || 0)), part = tous ? somme(A, (g) => g.salaires + g.pensions) / tous : 1; if (Math.abs(x * part - t) < 100) break; t = x * part;
    }
    for (const g of A) { g.source = "mois"; g.mois = g.verse.mois; g.paie = Math.round((g.verse.salaires + g.verse.pensions) / 12); }
  }
  for (const g of L) if (!g.source) for (const a of [annee - 1, annee - 2]) { const r = noteDe(P, a, g.qui); const y = r || (a >= annee - 1 && Object.keys(E.mois || {}).some((k) => k.startsWith(String(a))) ? revenusDe(E, { ...foyer, gens: [g.qui], couple: false }, a).gens[0] : null); if (y && (nb(y.salaires) !== null || nb(y.pensions) !== null || nb(y.ca) !== null)) { Object.assign(g, { salaires: nb(y.salaires), pensions: nb(y.pensions), frais: nb(y.frais), ...compteDe(y), source: "repris", de: a }); break; } }
  for (const g of L) delete g.verse; const sans = L.filter((g) => !g.source).map((g) => g.qui); return { gens: L, sans, connu: !sans.length, sur: L.every((g) => g.source === "note") };
}

/** Les revenus et salaires d'une année pour une personne. Une clé absente ne change rien. */
export function noterRevenu(E, { annee, qui, ...x }) { const q = qui || premier(E), F = E.fiscal && typeof E.fiscal === "object" ? E.fiscal : {}, P = F.profil || {}, L = suivreSecond(Array.isArray(P.revenus) ? P.revenus : [], E), r = { ...(L.find((y) => y.annee === annee && y.qui === q) || { annee, qui: q }) }; for (const [k, v] of Object.entries(x)) if (["regime", "metier"].includes(k)) r[k] = v; else if (["salaires", "pensions", "frais", "retenu", "ca"].includes(k)) { if (nb(v) === null || v < 0) delete r[k]; else r[k] = Math.round(v); } if (!(r.ca > 0)) for (const k of COMPTE) delete r[k]; E.fiscal = { ...F, profil: { ...P, revenus: [...L.filter((y) => y.annee !== annee || y.qui !== q), ...(Object.keys(r).length > 2 ? [r] : [])] } }; }
/** L'activité en micro-entreprise déjà notée pour cette année : une seule saisie sert partout. -> { qui, ca, metier, libere, tranche } ou null */
export function monActivite(E, annee) { const r = profilDe(E, annee).revenus.find((x) => x.annee === annee && x.ca > 0 && x.regime !== "reel"); return r ? { qui: r.qui, ca: r.ca, metier: r.metier || "services", libere: r.regime === "libere", tranche: trancheEstimee(E, r.qui, annee)?.tranche ?? null } : null; }
/** La tranche estimée d'une personne, avec les revenus de l'année, notés ou devinés. null : inconnue. */
export function trancheEstimee(E, qui, annee) {
  const f = foyers(E, annee).find((x) => x.gens.includes(qui)); if (!f) return null; const R = revenusDe(E, f, annee); if (!R.connu) return null;
  return { tranche: impotRevenu({ annee, foyer: foyerFiscal(E, f, annee), gens: gensPour(profilDe(E, annee), R.gens) }).tranche, annee, sur: R.sur };
}
