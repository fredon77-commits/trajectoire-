// Ma déclaration : ce qui a été lu sur les papiers, à côté de ce que le site a calculé. Le site montre l'écart, la personne choisit. Rien n'est envoyé d'ici.
// E.fiscal.lus = { "2026": { <foyer>: [{ c, montant, plateforme, sorte, le }] } }. Une même case lue chez deux banques s'additionne ; le même papier relu remplace le premier.
import { somme } from "./budget.js";
import { jourDe } from "./mouvements.js";
import { CASES } from "./lire-impot.js";

const liste = (x) => (Array.isArray(x) ? x.filter((y) => y && CASES[y.c] && typeof y.montant === "number") : []);
export const lusDe = (E, annee, foyer) => liste(E.fiscal?.lus?.[annee]?.[foyer]);
const poser = (E, annee, foyer, L) => { const F = E.fiscal && typeof E.fiscal === "object" ? E.fiscal : {}, lus = { ...(F.lus || {}) }, an = { ...(lus[annee] || {}) }; if (L.length) an[foyer] = L; else delete an[foyer]; if (Object.keys(an).length) lus[annee] = an; else delete lus[annee]; E.fiscal = { ...F, lus }; if (!Object.keys(lus).length) delete E.fiscal.lus; if (!Object.keys(E.fiscal).length) delete E.fiscal; };
export function garderLus(E, { annee, foyer, src, sorte, cases }, jour = jourDe()) { const N = cases.filter((x) => CASES[x.c] && x.montant > 0).map((x) => ({ c: x.c, montant: Math.round(x.montant), plateforme: src, sorte, le: jour })), dit = new Set(N.map((x) => `${x.c}|${x.plateforme}`)); poser(E, annee, foyer, [...lusDe(E, annee, foyer).filter((x) => !dit.has(`${x.c}|${x.plateforme}`)), ...N]); }
export const oublierLu = (E, annee, foyer, c) => poser(E, annee, foyer, lusDe(E, annee, foyer).filter((x) => x.c !== c));
/** Le montant d'une case d'après les papiers. Les documents des banques s'additionnent ; la déclaration en ligne, elle, donne déjà un total. -> { montant, src: [], enLigne, sorte } ou null */
export function luDe(L, c) { const T = L.filter((x) => x.c === c); if (!T.length) return null; const ligne = T.find((x) => x.sorte === "declaration"), D = T.filter((x) => x.sorte !== "declaration"), ia = D.length > 0 && D.every((x) => x.sorte === "ia"), S = D.some((x) => x.sorte !== "ia") ? D.filter((x) => x.sorte !== "ia") : D; return { montant: S.length ? somme(S, (x) => x.montant) : ligne.montant, src: S.length ? S.map((x) => x.plateforme) : [ligne.plateforme], enLigne: ligne ? ligne.montant : null, sorte: S.length ? (ia ? "ia" : S[0].sorte) : "declaration", n: S.length }; }

const DEUXIEME = { "1BJ": "1AJ", "1BK": "1AK", "1BS": "1AS", "1BP": "1AP", "6NT": "6NS", "8IV": "8HV" }, rang = (c) => (/^\d/.test(c) ? c : `0${c}`), proche = (a, b) => Math.abs(a - b) < 100;
/** Les cases calculées et les cases lues, ensemble. calcule : ce que le site avait. lu : ce que disent les papiers. ecart : ils ne disent pas pareil. Une case lue gagne, et elle est dite « lue ». */
export function avecLus(cases, L, foyer) {
  if (!L.length) return cases; const R = cases.map((x) => { const lu = luDe(L, x.c); if (!lu) return x; const calcule = x.montant; return { ...x, montant: lu.montant, etat: "lu", lu, calcule, ecart: calcule !== null && !proche(calcule, lu.montant), enLigne: lu.enLigne !== null && !proche(lu.enLigne, lu.montant) ? lu.enLigne : null }; });
  for (const c of new Set(L.map((x) => x.c))) if (!R.some((x) => x.c === c)) { const lu = luDe(L, c), [form, nom] = CASES[c], deux = !!DEUXIEME[c]; R.push({ c, form, nom: nom.replace(/, déclarant 2$/, ""), montant: lu.montant, ou: "ton document", etat: "lu", lu, calcule: null, ecart: false, enLigne: lu.enLigne !== null && !proche(lu.enLigne, lu.montant) ? lu.enLigne : null, qui: foyer.gens.length > 1 && (deux || Object.values(DEUXIEME).includes(c)) ? foyer.gens[deux ? 1 : 0] : null, plus: "Je ne l’avais pas dans tes chiffres : je l’ai lue sur ton papier." }); }
  return R.sort((a, b) => (rang(a.c) < rang(b.c) ? -1 : rang(a.c) > rang(b.c) ? 1 : 0));
}

// --- les papiers à rassembler, d'après les opérations de l'année ----------------------------------------------------------------
const TITRES = new Set(["vente", "revenu"]);
/** [{ id, titre, voir, src, fait }] : seulement ceux qui servent à cette personne, cette année-là. voir : ce que la capture doit montrer. */
export function papiersDe(E, foyer, annee, Y, { nom = () => "", simple = false } = {}) {
  const L = lusDe(E, annee, foyer.id), R = [], ajouter = (id, icone, titre, voir, fait) => { if (!R.some((x) => x.id === id)) R.push({ id, icone, titre, voir, fait }); }, a = (...C) => C.some((c) => L.some((x) => x.c === c));
  Y.revenus.gens.forEach((g, i) => { const qui = foyer.gens.length > 1 && nom(g.qui) ? `, ${nom(g.qui)}` : ""; if (g.pensions && !g.salaires) ajouter(`caisse${i}`, "landmark", `L’attestation fiscale de ta retraite${qui}`, "Le montant à déclarer.", a(i ? "1BS" : "1AS")); else ajouter(`paie${i}`, "wallet", `Le bulletin de paie de décembre ${annee}${qui}`, "La ligne du cumul « net imposable », et celle de l’impôt prélevé à la source.", a(i ? "1BJ" : "1AJ") || (g.source === "note" && g.retenu !== null && g.retenu !== undefined)); });
  const gens = new Set(foyer.tous || foyer.gens), seul = (E.personnes || []).length < 2, B = new Map(); for (const x of E.actifs || []) { if (!seul && x.qui && !gens.has(x.qui)) continue; const O = (Array.isArray(x.ops) ? x.ops : []).filter((o) => String(o.d || "").startsWith(String(annee)) && TITRES.has(o.t)); if (O.length) B.set(x.plateforme || "", [...(B.get(x.plateforme || "") || []), x]); }
  const X = Y.placements, vu = (p) => L.some((x) => x.plateforme === p) || (B.size === 1 && L.some((x) => x.sorte === "banque")); if (X.dividendes || X.interets || X.ventes || X.participatifs || X.contrats.length) for (const [p, Z] of B) if (Z.some((x) => !/crypto/.test(x.enveloppe || "") && !["locatif", "parking"].includes(x.classe))) ajouter(`banque:${p}`, "landmark", p ? `Le document fiscal de ${p}` : "Le document fiscal de ta banque", "La page avec les cases 2DC, 2TR, 2CK ou 3VG. Il arrive avant la mi-février.", vu(p));
  if (X.crypto.ventes) ajouter("crypto", "coins", "L’historique de tes ventes de crypto", "Les ventes en euros de l’année, avec leur date.", a("3AN", "3BN")); if (X.scpi) ajouter("scpi", "house", "Le bordereau fiscal de ta SCPI", "Les montants à reporter, case par case.", a("4BA"));
  ajouter("enligne", "smartphone", "Tes pages sur impots.gouv.fr", simple ? "Une capture de chaque page où des montants sont déjà écrits." : "Une capture de chaque page où des montants sont déjà écrits : revenus, placements, plus-values, charges.", L.some((x) => x.sorte === "declaration")); return R;
}
