// Le chemin du débutant : six paliers. Un palier, c'est cinq leçons d'une minute et un pas dans la vraie vie, vu dans ses propres chiffres.
// Une leçon par jour est proposée, aucune n'est fermée, et rien ne se perd quand on s'arrête : on reprend là où on en était.
// Ici, que du calcul. L'écran est dans ecrans/apprendre.js, les textes dans contenu/lecons.js.
import { LECONS, PALIERS } from "../contenu/lecons.js";
import { depense } from "./budget.js";
import { jeuVide, relireJeu } from "./niveaux.js";

export const cheminVide = () => ({ lues: {}, geste: null, faits: {}, vus: [], ...jeuVide() });
export const LECON = Object.fromEntries(LECONS.map((l) => [l.id, l])), JOURS_A_NOTER = 5;
const JOUR = /^\d{4}-\d\d-\d\d$/, objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x), dates = (x) => Object.fromEntries(Object.entries(objet(x) ? x : {}).filter(([k, d]) => LECON[k] && JOUR.test(d)));

// Une sauvegarde abîmée ou d'avant cette page : on garde ce qui se lit.
export function relireChemin(x) {
  const c = objet(x) ? x : {}, g = objet(c.geste) && LECON[c.geste.id]?.geste && JOUR.test(c.geste.depuis) ? { id: c.geste.id, depuis: c.geste.depuis } : null;
  return { lues: dates(c.lues), geste: g, faits: dates(c.faits), vus: [...new Set(Array.isArray(c.vus) ? c.vus : [])].filter((p) => PALIERS.some((y) => y.id === p)), ...relireJeu(c) };
}

const mois = (e) => Object.values(e.mois || {});
/** Le pas de chaque palier : { fait, n, sur }. Il se voit dans ce qui est déjà noté, la personne n'a rien à cocher. */
const PAS = {
  voir: (e) => ({ fait: mois(e).some((m) => m.genere) }),
  tenir: (e) => { const n = new Set(mois(e).flatMap((m) => (m.depenses || []).flatMap((d) => (depense(d) || d.ops?.length ? d.ops.map((o) => o.date) : []))).filter(Boolean)).size; return { fait: n >= JOURS_A_NOTER, n: Math.min(n, JOURS_A_NOTER), sur: JOURS_A_NOTER }; },
  mieux: (e) => ({ fait: Object.keys(e.chemin?.faits || {}).length > 0 }),
  proteger: (e) => ({ fait: e.parcours !== "budget" && mois(e).some((m) => m.etapes?.matelas || m.matelas > 0) }),
  cote: (e) => ({ fait: mois(e).some((m) => m.gel > 0 || (m.versements || []).some((v) => v.montant > 0)) }),
  grandir: (e) => ({ fait: !!e.vus?.demo || e.parcours === "patrimoine" }),
};

/** Où en est la personne : chaque palier avec ses leçons, son pas, et celui où elle se trouve. */
export function avancer(e) {
  const lues = e.chemin?.lues || {}, P = PALIERS.map((p, i) => { const L = LECONS.filter((l) => l.palier === p.id), n = L.filter((l) => lues[l.id]).length, pas = PAS[p.id](e); return { ...p, rang: i + 1, lecons: L, n, pas, fini: n === L.length && pas.fait }; });
  const ici = P.find((p) => !p.fini) || P.at(-1), total = LECONS.filter((l) => lues[l.id]).length;
  return { paliers: P, ici, total, sur: LECONS.length, finis: P.filter((p) => p.fini).length, jours: new Set(Object.values(lues)).size };
}

/** La leçon à proposer : la première pas encore lue, dans l'ordre des paliers. Après une leçon ouverte (`apres`), la suivante du chemin, sinon la première laissée derrière. null quand tout est lu. */
export function suivante(e, apres) {
  const libre = (l) => !e.chemin?.lues[l.id] && l.id !== apres, i = LECONS.findIndex((l) => l.id === apres); return (i >= 0 && LECONS.slice(i + 1).find(libre)) || LECONS.find(libre) || null;
}
/** Ce que montre la page du mois aujourd'hui : un palier franchi pas encore fêté, la leçon du jour, le geste en cours, ou rien. */
export function duJour(e, jour) {
  const fete = avancer(e).paliers.find((p) => p.fini && !e.chemin.vus.includes(p.id)); if (fete) return { quoi: "palier", palier: fete };
  const lu = Object.values(e.chemin.lues).includes(jour), l = lu ? null : suivante(e); if (l) return { quoi: "lecon", lecon: l };
  return e.chemin.geste ? { quoi: "geste", lecon: LECON[e.chemin.geste.id] } : null;
}

// --- ce qui change ---
export const lireLecon = (c, id, jour) => (LECON[id] && !c.lues[id] ? { ...c, lues: { ...c.lues, [id]: jour } } : c);
export const prendre = (c, id, jour) => (LECON[id]?.geste ? { ...c, geste: { id, depuis: jour } } : c);
export const accomplir = (c, jour) => (c.geste ? { ...c, geste: null, faits: { ...c.faits, [c.geste.id]: jour } } : c);
export const laisser = (c) => ({ ...c, geste: null });
export const feter = (c, palier) => (c.vus.includes(palier) ? c : { ...c, vus: [...c.vus, palier] });
