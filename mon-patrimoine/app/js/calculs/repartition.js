// Le plan de versements, composé par la personne : le compte juste, les plafonds, les frais. Rien ici ne choisit un support, une part ou une plateforme à sa place.
import { somme } from "./budget.js";
import { pocheDe, classeSupport, classeDuNom } from "./patrimoine.js";
import { plafondDeClasse } from "./plafonds.js";

// Les familles de supports, pour les noms et les couleurs.
export const POCHES = { dette: { nom: "Crédit à rembourser" }, livret: { nom: "Livret" }, euros: { nom: "Fonds euros" }, oblig: { nom: "Obligations" }, scpi: { nom: "Immobilier" }, monde: { nom: "Actions monde" }, emergents: { nom: "Actions émergentes" }, or: { nom: "Or" }, crypto: { nom: "Crypto" } };

// Partage un montant (centimes) selon des poids, en euros entiers, au centime près sur le total.
export function partager(montant, lignes, pas = 100) {
  const W = lignes.reduce((t, l) => t + l.poids, 0);
  if (!W || montant <= 0) return lignes.map((l) => ({ ...l, montant: 0 }));
  const L = lignes.map((l) => { const brut = (montant * l.poids) / W, m = Math.floor(brut / pas) * pas; return { ...l, montant: m, _r: brut - m }; });
  let reste = montant - L.reduce((t, l) => t + l.montant, 0);
  for (const l of [...L].sort((a, b) => b._r - a._r)) { if (reste < pas) break; l.montant += pas; reste -= pas; }
  if (reste > 0) L.reduce((a, b) => (b.montant > a.montant ? b : a)).montant += reste;
  return L.map(({ _r, ...l }) => l);
}

const MINI = 1000; // sous 10 € par ligne, les frais et le suivi n'ont plus de sens
const parPoids = (L) => [...L].sort((a, b) => b.poids - a.poids);
// Partage sans miettes : la plus petite poche rejoint les autres tant qu'une ligne ferait moins de 10 €.
function tasser(montant, lignes) {
  for (let L = parPoids(lignes); ; L = L.slice(0, -1)) { const P = partager(montant, L); if (L.length < 2 || P.every((l) => l.montant >= MINI)) return P; }
}

export const ecart = (plan) => plan.montant - plan.lignes.reduce((t, l) => t + (l.montant || 0), 0);

// Ce qu'une ligne du plan peut encore recevoir, d'après existant(). Un nom qui cite plusieurs livrets vaut pour celui qui a le plus de place.
export function placeLigne(l, x) {
  if (!x || l.poche === "dette") return Infinity; if (l.enveloppe === "pea") return x.pea ?? Infinity; if (l.enveloppe !== "livret") return Infinity;
  const c = classeSupport(l), P = (x.places || []).filter((y) => (/ ou /.test(l.nom) && !classeDuNom(l.nom)) || y.classe === c).filter((y) => !l.qui || !y.qui || y.qui === l.qui); return P.length ? Math.max(...P.map((y) => y.reste)) : plafondDeClasse(c)?.max ?? Infinity;
}
// Tombe juste sans toucher aux lignes fixées à la main ni à celles déjà faites. Une ligne trop petite reste là, à 0 €.
// x : existant(), pour ne jamais dépasser un plafond. Ce qui ne rentre nulle part reste à répartir : voir ecart().
export function ajuster(plan, x = null) {
  const choisi = (l) => l.base ?? l.montant ?? 0; // base : le montant choisi avant un premier ajustement, pour retrouver les mêmes proportions en revenant en arrière
  if (x) {
    const q = ajuster(plan), pea = somme(plan.lignes.filter((l) => l.enveloppe === "pea" && l.fixe && !l.fait), (l) => l.montant); let dejaPea = 0;
    const trop = q.lignes.filter((l) => !l.fixe && !l.fait).map((l) => { const m = l.enveloppe === "pea" ? Math.max(0, placeLigne(l, x) - pea - dejaPea) : placeLigne(l, x), r = { l, m }; if (l.enveloppe === "pea") dejaPea += Math.min(m, l.montant); return r; }).filter(({ l, m }) => l.montant > m); if (!trop.length) return q;
    const T = new Map(trop.map(({ l, m }) => [l.id, m])), r = ajuster({ ...plan, lignes: plan.lignes.map((l) => (T.has(l.id) ? { ...l, montant: T.get(l.id), fixe: true, base: choisi(l) } : l)) }, x); return { ...r, lignes: r.lignes.map((l) => (T.has(l.id) ? { ...l, fixe: false } : l)) };
  }
  const libres = plan.lignes.filter((l) => !l.fixe && !l.fait), pris = plan.lignes.filter((l) => l.fixe || l.fait).reduce((t, l) => t + l.montant, 0);
  const reste = plan.montant - pris;
  if (!libres.length || reste < 0) return plan;
  // Les montants choisis donnent les proportions. Une ligne encore vide prend ce qui manque ; si tout est vide, à parts égales.
  const T = somme(libres, choisi), vides = libres.filter((l) => !choisi(l)).length, part = !T ? 1 : reste > T && vides ? (reste - T) / vides : 0;
  const parts = tasser(reste, libres.map((l) => ({ ...l, poids: choisi(l) || part })));
  return { ...plan, lignes: plan.lignes.map((l) => { if (l.fixe || l.fait) return l; const y = parts.find((z) => z.id === l.id), m = y ? y.montant : 0; return { ...l, montant: m, ...(choisi(l) && m !== choisi(l) ? { base: choisi(l) } : {}) }; }) };
}

// Les parts d'un plan validé, par poche. hors : ce que je ne sais pas ranger (PER, crowdfunding…).
export function ciblesDuPlan(plan) {
  const c = {}; let hors = 0;
  for (const l of plan?.lignes || []) { const k = l.poche === "dette" ? null : pocheDe(classeSupport(l), l.nom); if (k) c[k] = (c[k] || 0) + l.montant; else hors += l.montant; }
  const T = somme(Object.values(c)); return T ? { cibles: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, (v / T) * 100])), hors } : null;
}

// --- frais : comparés au vrai montant de la ligne --------------------------------------------------------------
export const GENRES = { "fonds-euros": "euros", scpi: "scpi", opci: "scpi", or: "or", "or-papier": "or", argent: "argent", etf: "etf", obligations: "etf", "unites-de-compte": "etf", action: "action", bitcoin: "bitcoin", ethereum: "crypto", altcoin: "crypto" };
const GENRE_ENV = { pea: "etf", cto: "etf", "assurance-vie": "etf", per: "etf", crypto: "crypto", metaux: "or", scpi: "scpi" };
function cout(tarif, m) {
  const t = [tarif].flat().find((x) => x && m <= (x.jusqua ?? Infinity)); if (!t) return null;
  const c = Math.max((t.fixe || 0) + (m * (t.pct || 0)) / 100, t.mini || 0); return t.maxi ? Math.min(c, (m * t.maxi) / 100) : c;
}
// montant en centimes, résultat en euros. null si aucun tarif sourcé pour cet usage.
// premiere : tout ce que la plateforme prend la première année, pour ce montant chaque mois (ou une seule fois).
export function fraisLigne(pf, { enveloppe, classe, montant, unefois = false }) {
  const genre = GENRES[classe] || (classe ? null : GENRE_ENV[enveloppe]), va = (x) => !x?.pour || x.pour.includes(genre), t = pf.calcul?.find((x) => x.env.includes(enveloppe) && va(x)); if (!t) return null;
  const m = montant / 100, prog = va(t.prog) ? cout(t.prog, m) : null, un = cout(t.achat, m), achat = prog ?? un, an = (prog !== null ? t.prog.an : null) ?? t.an ?? 0, part = achat !== null && m > 0 ? (achat / m) * 100 : null;
  const seuil = (c) => c !== null && m > 0 && (c / m) * 100 > 1 + 1e-9;
  return { achat, programme: prog !== null, mot: prog !== null ? t.prog.mot || "" : "", sinon: prog !== null ? un : null, an, part, cher: seuil(achat), regrouper: seuil(achat) && (cout(prog !== null ? t.prog : t.achat, m * 2) ?? achat * 2) / (m * 2) < achat / m - 1e-9,
    premiere: achat === null ? null : (unefois ? achat + (an / 100) * m : 12 * achat + (an / 100) * 6.5 * m) + (t.garde || 0) };
}
// Les minimums connus d'une plateforme pour cette ligne -> { sur: [{ quand, euros, mot, dessous }], ailleurs: [ceux connus pour un autre support], inconnu }. dessous : la ligne n'y arrive pas.
// ouvert : la personne y a déjà un compte, le minimum pour commencer ne la concerne plus et elle connaît le reste.
export function minimums(pf, { enveloppe, classe, montant, unefois = false, ouvert = false }) {
  const genre = GENRES[classe] || (classe ? null : GENRE_ENV[enveloppe]), L = (pf.mini || []).filter((x) => x.env.includes(enveloppe) && !(ouvert && x.quand === "ouverture")), va = (x) => (!x.pour || x.pour.includes(genre)) && !(unefois && x.quand === "programme");
  const sur = L.filter(va).map(({ quand, euros, mot = "" }) => ({ quand, euros, mot, dessous: montant > 0 && montant < euros * 100 })); return { sur, ailleurs: L.filter((x) => !va(x)), inconnu: !sur.length && !ouvert };
}
// Même règle pour tout le monde : le moins cher d'abord, tarif inconnu à la fin. À égalité, l'achat programmé confirmé passe devant.
export function moinsCheres(plateformes, { enveloppe, classe = null, montant = 10000, unefois = false }) {
  const L = plateformes.filter((p) => p.enveloppes.includes(enveloppe)).map((p) => ({ p, f: fraisLigne(p, { enveloppe, classe, montant: montant || 10000, unefois }) }));
  return L.sort((a, b) => (a.f?.premiere ?? 1e9) - (b.f?.premiere ?? 1e9) || (b.f?.programme ?? 0) - (a.f?.programme ?? 0)).map((x) => x.p);
}
