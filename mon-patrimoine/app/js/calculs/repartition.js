// Le plan de versements, composé par la personne : le compte juste, les plafonds, les doublons. Rien ici ne choisit un support, une part ou une plateforme à sa place.
import { somme } from "./budget.js";
import { classeSupport, classeDuNom } from "./patrimoine.js";
import { plafondDeClasse } from "./plafonds.js";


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

export const ecart = (plan) => plan.montant - plan.lignes.reduce((t, l) => t + (l.montant || 0), 0);

// Ce qu'une ligne du plan peut encore recevoir, d'après existant(). Un nom qui cite plusieurs livrets vaut pour celui qui a le plus de place.
export function placeLigne(l, x) {
  if (!x || l.poche === "dette") return Infinity; if (l.enveloppe === "pea") return x.pea ?? Infinity; if (l.enveloppe !== "livret") return Infinity;
  const c = classeSupport(l), P = (x.places || []).filter((y) => (/ ou /.test(l.nom) && !classeDuNom(l.nom)) || y.classe === c).filter((y) => !l.qui || !y.qui || y.qui === l.qui); return P.length ? Math.max(...P.map((y) => y.reste)) : plafondDeClasse(c)?.max ?? Infinity;
}
/** Un montant gelé par la personne ne bouge pas quand le total change. "tous" : ce mois-ci et les suivants (l.toujours). "ici" : ce mois-ci seulement (l.cemois, oublié au mois suivant). "" : il suit le total. */
export const gelDe = (l) => (l?.toujours ? "tous" : l?.cemois ? "ici" : "");
export const sommeGelee = (p) => somme((p?.lignes || []).filter((l) => gelDe(l)), (l) => l.montant || 0);
// Tombe juste sans toucher aux lignes gelées, à celles fixées à la main, à celles déjà faites, ni à celles gardées sans versement (veille). Une ligne trop petite reste là, à 0 €.
// x : existant(), pour ne jamais dépasser un plafond. Ce qui ne rentre nulle part reste à répartir : voir ecart().
export function ajuster(plan, x = null) {
  const choisi = (l) => l.base ?? l.montant ?? 0; // base : le montant choisi avant un premier ajustement, pour retrouver les mêmes proportions en revenant en arrière
  if (x) {
    const q = ajuster(plan), pea = somme(plan.lignes.filter((l) => l.enveloppe === "pea" && (l.fixe || gelDe(l)) && !l.fait), (l) => l.montant); let dejaPea = 0;
    const trop = q.lignes.filter((l) => !l.fixe && !gelDe(l) && !l.fait).map((l) => { const m = l.enveloppe === "pea" ? Math.max(0, placeLigne(l, x) - pea - dejaPea) : placeLigne(l, x), r = { l, m }; if (l.enveloppe === "pea") dejaPea += Math.min(m, l.montant); return r; }).filter(({ l, m }) => l.montant > m); if (!trop.length) return q;
    const T = new Map(trop.map(({ l, m }) => [l.id, m])), r = ajuster({ ...plan, lignes: plan.lignes.map((l) => (T.has(l.id) ? { ...l, montant: T.get(l.id), fixe: true, base: choisi(l) } : l)) }, x); return { ...r, lignes: r.lignes.map((l) => (T.has(l.id) ? { ...l, fixe: false } : l)) };
  }
  const tenue = (l) => l.fixe || gelDe(l) || l.fait || l.veille, libres = plan.lignes.filter((l) => !tenue(l)), pris = plan.lignes.filter(tenue).reduce((t, l) => t + l.montant, 0);
  const reste = plan.montant - pris;
  if (!libres.length || reste < 0) return plan;
  // Les montants choisis donnent les proportions. Une ligne encore vide prend ce qui manque ; si tout est vide, à parts égales.
  const T = somme(libres, choisi), vides = libres.filter((l) => !choisi(l)).length, part = !T ? 1 : reste > T && vides ? (reste - T) / vides : 0;
  const parts = partager(reste, libres.map((l) => ({ ...l, poids: choisi(l) || part })));
  return { ...plan, lignes: plan.lignes.map((l) => { if (tenue(l)) return l; const y = parts.find((z) => z.id === l.id), m = y ? y.montant : 0; return { ...l, montant: m, ...(choisi(l) && m !== choisi(l) ? { base: choisi(l) } : {}) }; }) };
}

/** Un nouveau montant : chaque ligne garde la part qu'elle avait, en euros entiers. Une ligne gelée et un versement déjà fait ne bougent pas. Ce sont les proportions de la personne, jamais les miennes. */
export const repartir = (plan, montant, x = null) => ajuster({ ...plan, montant, lignes: plan.lignes.map((l) => ({ ...l, fixe: !!gelDe(l) })) }, x);

// --- le même versement dans les charges et dans le plan : il serait retiré deux fois --------------------------------------
const plat = (t) => ` ${String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `, MOTS_ENV = { pea: ["pea"], cto: ["compte titres", "cto"], "assurance-vie": ["assurance vie"], per: ["per"], crypto: ["crypto", "bitcoin"], livret: ["livret"], scpi: ["scpi"], metaux: ["or"] }, EPARGNE = / (?:virements?|versements?|epargne|placements?|bourse|investissements?|livret|pea|per|scpi|crypto|assurance vie) /;
/** Les charges du mois qui ressemblent à une ligne du plan -> [{ charge, lignes: [ids] }]. Le nom de la ligne, ou son enveloppe et le même montant. l.deux : la personne a déjà dit que ce sont deux versements différents. */
export function chargesEnDouble(plan, mois) {
  const L = (plan?.lignes || []).filter((l) => !l.deux && l.montant > 0 && !l.fait), R = [], pris = new Set(), libre = () => L.filter((l) => !pris.has(l.id));
  for (const c of mois?.charges || []) {
    if (!(c.montant > 0)) continue; const n = plat(c.nom), env = (l) => (MOTS_ENV[l.enveloppe] || []).some((x) => n.includes(` ${x} `)), dit = libre().filter((l) => plat(l.nom).trim().length > 1 && n.includes(plat(l.nom))), E = libre().filter(env), egal = libre().filter((l) => l.montant === c.montant);
    const meme = E.filter((l) => l.montant === c.montant).slice(0, 1), y = dit.length ? dit.slice(0, 1) : meme.length ? meme : E.length > 1 && somme(E, (l) => l.montant) === c.montant ? E : !E.length && EPARGNE.test(n) && egal.length === 1 ? egal : [];
    if (y.length) { const ids = y.map((l) => l.id); ids.forEach((i) => pris.add(i)); R.push({ charge: c.id, lignes: ids }); }
  }
  return R;
}
