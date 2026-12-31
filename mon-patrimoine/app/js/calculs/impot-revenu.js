// L'impôt sur le revenu d'un foyer : parts, barème, plafond de l'avantage enfants, décote, tranche. Des fonctions pures, tout en euros avec les centimes.
// Une estimation : certaines situations donnent une part ou une réduction de plus, et le site ne les demande pas (santé, dons à un culte ou à un parti, syndicat).
import { revenuDe, RECOUVREMENT, METIERS, ABATTEMENT_MINI } from "../contenu/fiscalite.js";
import { FISCAL } from "../contenu/taux.js";

export const SITUATIONS = [
  { id: "celibataire", nom: "Célibataire", icone: "user" }, { id: "couple", nom: "En couple, sans pacs ni mariage", court: "En couple", icone: "users", deux: true }, { id: "pacse", nom: "Pacs", icone: "handshake", joint: true, deux: true },
  { id: "marie", nom: "Mariage", icone: "heart", joint: true, deux: true }, { id: "divorce", nom: "Séparation ou divorce", icone: "undo-2" }, { id: "veuf", nom: "Veuvage", icone: "leaf" },
];
/** Mariés et pacsés font une seule déclaration. Les autres, une chacun. */
export const ensemble = (situation) => situation === "marie" || situation === "pacse";
const entier = (x) => Math.max(0, Math.floor(Number(x) || 0)), pos = (x) => Math.max(0, x);

/** Le nombre de parts. enfants : à charge à temps plein. alternes : en garde alternée. isole : la personne vit seule avec ses enfants.
 * -> { parts, base, demis, plafond } : base sans enfants, demis : les demi-parts en plus, plafond : ce qu'elles peuvent enlever au plus. */
export function partsDe({ situation = "celibataire", enfants = 0, alternes = 0, isole = false } = {}, bareme) {
  const n = entier(enfants), k = entier(alternes), joint = ensemble(situation), base = joint ? 2 : 1, veuf = situation === "veuf" && n + k > 0, seul = !joint && !veuf && isole && n + k > 0, rang = (i) => (i <= 2 ? 0.5 : 1);
  let plus = 0; for (let i = 1; i <= n + k; i++) plus += i <= n ? rang(i) : rang(i) / 2;
  const T = seul ? (n ? 0.5 : k === 1 ? 0.25 : 0.5) : 0, demis = (plus + T + (veuf ? 1 : 0)) * 2, P = bareme.demiPart;
  // Parent seul : le plafond spécial vaut pour les deux premières demi-parts (la moitié en garde alternée), le plafond normal pour les suivantes.
  const speciales = seul ? Math.min(2, demis, n ? 2 : k === 1 ? 1 : 2) : 0;
  return { parts: base + demis / 2, base, demis, plafond: seul ? (bareme.premierIsole * speciales) / 2 + (demis - speciales) * P : demis * P };
}
/** Le barème appliqué à une part. */
export function parPart(q, tranches) { let bas = 0, x = 0; for (const [max, taux] of tranches) { const haut = max ?? Infinity; if (q > bas) x += ((Math.min(q, haut) - bas) * taux) / 100; bas = haut; } return x; }
export const trancheDe = (q, tranches) => tranches.find(([max]) => max === null || q <= max)[1];
/** Ce qui se retire d'un salaire ou d'une pension avant le barème. frais : les frais réels, si la personne les a choisis. */
export const netSalaire = (s, B, frais = null) => (nb(frais) > 0 ? pos(s - frais) : s - Math.min(s, Math.max(B.salaires.minimum, Math.min(B.salaires.maximum, (s * B.salaires.taux) / 100))));
const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
/** Ce qu'une personne à son compte ajoute au barème, en euros. ca : le chiffre d'affaires en micro-entreprise, le bénéfice au réel. -> { net, abattement, verse, trop } : verse, le versement libératoire ; trop, au-dessus du plafond de la micro-entreprise. */
export function aSonCompte({ ca, regime = "micro", metier = "services" }, annee) {
  const M = METIERS[metier] || METIERS.services, x = pos(nb(ca) ?? 0), micro = regime !== "reel", abattement = micro ? Math.min(x, Math.max(ABATTEMENT_MINI, (x * M.abattement) / 100)) : 0;
  return { ca: x, regime, metier, abattement, net: x - abattement, verse: regime === "libere" ? (x * M.libere) / 100 : 0, trop: micro && x > (M.max[annee] ?? M.max[2026]) };
}
function netPensions(L, B, max = B.pensions.maximum) { const T = L.reduce((s, x) => s + x, 0), a = L.reduce((s, x) => s + Math.min(x, Math.max(B.pensions.minimum, (x * B.pensions.taux) / 100)), 0); return T - Math.min(a, max); }

/** L'impôt d'un foyer.
 * gens : [{ salaires, pensions, frais, naissance }] (une ou deux personnes). autres : ce qui s'ajoute au barème, déjà net (loyers après abattement, activité…). deductions : versements sur un PER, pension versée…
 * gens[].compte : { ca, regime, metier }, une activité à son compte. Au versement libératoire, elle a déjà payé : elle compte pour le taux, puis sa part de l'impôt est retirée (le « taux effectif »).
 * ancien : garde l'ancienne limite des 10 % sur les pensions. reductions : jamais remboursées. credits : remboursés. -> chaque étape du calcul, pour pouvoir la montrer. */
export function impotRevenu({ annee, foyer = {}, gens = [], autres = 0, deductions = 0, reductions = 0, credits = 0, ancien = false }) {
  const C = gens.filter((g) => g.compte).map((g) => aSonCompte(g.compte, annee)), activite = C.reduce((s, c) => s + c.net, 0), liberes = C.reduce((s, c) => s + (c.regime === "libere" ? c.net : 0), 0); autres += activite;
  const B = revenuDe(annee), P = partsDe(foyer, B), joint = ensemble(foyer.situation), salaires = gens.reduce((s, g) => s + (g.salaires || 0), 0), pensions = gens.map((g) => g.pensions || 0), brut = salaires + pensions.reduce((s, x) => s + x, 0) + autres;
  const apres = gens.reduce((s, g) => s + netSalaire(g.salaires || 0, B, g.frais), 0) + netPensions(pensions.filter((x) => x > 0), B, (ancien && B.pensions.ancien) || undefined) + autres, global = pos(apres - deductions);
  const vieux = gens.filter((g) => g.naissance && annee - g.naissance > B.age.des).length, age = vieux ? vieux * (B.age.montants.find(([max]) => global <= max)?.[1] || 0) : 0, imposable = pos(global - age);
  const avec = parPart(imposable / P.parts, B.tranches) * P.parts, sans = parPart(imposable / P.base, B.tranches) * P.base, plafonne = sans - P.plafond > avec + 1e-9, droits = plafonne ? sans - P.plafond : avec;
  const D = B.decote[joint ? "couple" : "seul"], decote = Math.min(droits, pos(D - (droits * B.decote.taux) / 100)), entier0 = pos(droits - decote), dejaPaye = liberes && imposable ? entier0 * Math.min(1, liberes / imposable) : 0, impot0 = entier0 - dejaPaye, reduit = Math.min(reductions, impot0), avantCredits = impot0 - reduit, exempte = avantCredits < RECOUVREMENT, du = exempte ? 0 : avantCredits;
  return {
    annee, bareme: B, foyer: { ...foyer, ...P }, brut, abattu: brut - apres, deductions, age, imposable, quotient: imposable / P.parts, sansEnfants: sans, avecEnfants: avec, gainEnfants: sans - droits, plafonne, droits, decote, activite, dejaPaye, reductions: reduit, credits, exempte: exempte && avantCredits > 0,
    tranche: trancheDe(plafonne ? imposable / P.base : imposable / P.parts, B.tranches), impot: Math.round(du), solde: Math.round(du - credits), moyen: imposable ? (du / imposable) * 100 : 0,
  };
}
/** L'impôt sur des revenus et gains de placement : au taux fixe, puis avec la tranche. Le site montre les deux, sans choisir.
 * dividendes, interets, gains : bruts. -> { fixe, bareme } au complet, prélèvements sociaux compris. */
export function deuxCalculs({ dividendes = 0, interets = 0, gains = 0 }, tranche) {
  const S = FISCAL.prelevementsSociaux.valeur, T = dividendes + interets + gains, sociaux = (T * S) / 100, csg = ((dividendes + interets) * 6.8) / 100, base = dividendes * (1 - FISCAL.abattementDividendes.valeur / 100) + interets + gains - csg;
  return { fixe: (T * FISCAL.impotForfaitaire.valeur) / 100 + sociaux, bareme: (pos(base) * tranche) / 100 + sociaux, sociaux };
}
