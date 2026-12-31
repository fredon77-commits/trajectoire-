// De la fin de mois annoncée à la vraie : ce qui était compté le premier jour, ce qui l'est maintenant, et d'où vient l'écart. Les morceaux font toujours l'écart entier.
import { compteIci, depense, somme } from "./budget.js";

const LISTES = ["revenus", "charges", "depenses"], entier = (n) => Number.isSafeInteger(n);
/** Le chiffre de fin de mois en morceaux signés. fin = base + les lignes + cote - garde. base : ce qui était sur les comptes, et tout ce qui a bougé sans être noté. */
export function morceaux(m, b, { fini = false, garde = 0 } = {}) {
  const vaut = { revenus: (x) => x.montant || 0, charges: (x) => -(x.montant || 0), depenses: (d) => -(fini ? depense(d) : Math.max(d.budget || 0, depense(d))) };
  const L = LISTES.flatMap((l) => m[l].filter((x) => l === "depenses" || compteIci(m, x, fini)).map((x) => ({ l, id: x.id, nom: String(x.nom || "").slice(0, 40), v: vaut[l](x) }))).filter((x) => x.v), cote = -(b.dejaPlace + b.gelReste), fin = b.finApres - garde;
  return { fin, cote, garde, L, base: fin - somme(L, (x) => x.v) - cote + garde };
}
/** L'annonce gardée dans le mois, ou null si elle n'est pas de ce mois-là. */
export const annonceDe = (m) => { const a = m?.annonce; return a && typeof a.le === "string" && a.le.slice(0, 7) === m.cle && [a.fin, a.cote, a.base].every(entier) && Array.isArray(a.L) && a.L.every((x) => x && entier(x.v) && LISTES.includes(x.l)) ? a : null; };
/** Se note le premier jour du mois généré, avec ses soldes à lui, et suit les corrections de ce jour-là. Ensuite, elle ne bouge plus. */
export function annoncer(m, jour, bilan) {
  if (!m?.genere || m.cle !== jour.slice(0, 7) || !m.comptes.length || m.comptes.some((c) => !Number.isFinite(c.solde))) return; const a = annonceDe(m); if (a && a.le !== jour) return;
  const g = new Date(m.genere), ici = `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, "0")}` === m.cle; if (!ici && !m.comptes.some((c) => c.soldeLe?.slice(0, 7) === m.cle)) return; // préparé d'avance : le solde de la veille n'est pas encore celui du mois
  const { garde, ...x } = morceaux(m, bilan(m)); m.annonce = { le: jour, ...x };
}
/** { le, avant, fin, ecart, L: [{ sorte, nom, v, avant, apres }] }, du plus gros morceau au plus petit ; null sans annonce. sorte : revenus, charges, depenses, cote, garde, base. */
export function ecart(m, b, o) {
  const a = annonceDe(m); if (!a) return null; const n = morceaux(m, b, o), K = new Map();
  for (const [quand, L] of [["avant", a.L], ["apres", n.L]]) for (const x of L) { const k = `${x.l}|${x.id}`, y = K.get(k) || { sorte: x.l, nom: x.nom, avant: 0, apres: 0 }; y[quand] += x.v; y.nom = x.nom || y.nom; K.set(k, y); }
  const plus = [["cote", a.cote, n.cote], ["garde", 0, -n.garde], ["base", a.base, n.base]].map(([sorte, avant, apres]) => ({ sorte, nom: "", avant, apres }));
  const L = [...K.values(), ...plus].map((x) => ({ ...x, v: x.apres - x.avant })).filter((x) => x.v).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)); return { le: a.le, avant: a.fin, fin: n.fin, ecart: n.fin - a.fin, L };
}
