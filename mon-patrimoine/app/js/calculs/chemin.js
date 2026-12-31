// Le chemin, de débutant à expert : trois niveaux (STADES), huit paliers. Un palier, c'est cinq leçons d'une minute, avec la bonne réponse, et un pas dans la vraie vie, vu dans ses propres chiffres.
// Une leçon par jour est proposée, aucune n'est fermée, et rien ne se perd quand on s'arrête : on reprend là où on en était. Un palier franchi et fêté (chemin.vus) le reste pour toujours.
// Ici, que du calcul. L'écran est dans ecrans/apprendre.js, les textes dans contenu/lecons.js.
import { LECONS, PALIERS, STADES } from "../contenu/lecons.js";
import { depense } from "./budget.js";
import { jourDe } from "./mouvements.js";
import { jeuVide, relireJeu } from "./niveaux.js";

export const cheminVide = () => ({ lues: {}, geste: null, faits: {}, vus: [], ...jeuVide() });
export const LECON = Object.fromEntries(LECONS.map((l) => [l.id, l])), JOURS_A_NOTER = 5;
const JOUR = /^\d{4}-\d\d-\d\d$/, objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x), dates = (x) => Object.fromEntries(Object.entries(objet(x) ? x : {}).filter(([k, d]) => LECON[k] && JOUR.test(d)));

// Une sauvegarde abîmée ou d'avant cette page : on garde ce qui se lit.
export function relireChemin(x) {
  const c = objet(x) ? x : {}, g = objet(c.geste) && LECON[c.geste.id]?.geste && JOUR.test(c.geste.depuis) ? { id: c.geste.id, depuis: c.geste.depuis } : null;
  // niveau : l'ancien compte, d'avant les paliers. Le grade gagné reste : les paliers d'avant lui sont franchis, et leurs leçons jamais lues restent proposées.
  const deja = Number.isInteger(c.niveau) ? PALIERS.slice(0, Math.min(PALIERS.length, Math.max(1, c.niveau)) - 1).map((p) => p.id) : [];
  return { lues: dates(c.lues), geste: g, faits: dates(c.faits), vus: [...new Set([...(Array.isArray(c.vus) ? c.vus : []), ...deja])].filter((p) => PALIERS.some((y) => y.id === p)), ...relireJeu(c) };
}

const mois = (e) => Object.values(e.mois || {});
/** Le pas de chaque palier : { fait, n, sur }. Il se voit dans ce qui est déjà noté, la personne n'a rien à cocher. */
const PAS = {
  voir: (e) => ({ fait: mois(e).some((m) => m.genere) }),
  tenir: (e) => { const n = new Set(mois(e).flatMap((m) => (m.depenses || []).flatMap((d) => (depense(d) || d.ops?.length ? d.ops.map((o) => o.date) : []))).filter(Boolean)).size; return { fait: n >= JOURS_A_NOTER, n: Math.min(n, JOURS_A_NOTER), sur: JOURS_A_NOTER }; },
  mieux: (e) => ({ fait: Object.keys(e.chemin?.faits || {}).length > 0 }),
  proteger: (e) => ({ fait: mois(e).some((m) => m.etapes?.matelas || (e.parcours !== "budget" && m.matelas > 0)) }), // un matelas choisi le reste, même en repassant par « Mon budget »
  cote: (e) => ({ fait: mois(e).some((m) => m.gel > 0 || (m.versements || []).some((v) => v.montant > 0)) }),
  grandir: (e) => ({ fait: !!e.chemin?.epreuves?.grandir || e.parcours === "patrimoine" || !!e.chemin?.cadeau || !!e.actifs?.length }), // la chasse au trésor de la démo ; le vrai patrimoine la vaut, et le pas reste fait une fois les 2 mois finis
  suivre: (e) => ({ fait: !!e.chemin?.epreuves?.suivre }), // trois questions justes (epreuve.js) : ouvrir une page ne suffit pas
  net: (e) => ({ fait: !!e.chemin?.epreuves?.net }),
};

/** Le premier palier du niveau où la personne a choisi de commencer. Ceux d'avant restent ouverts, et reviennent après. */
const debut = (e) => Math.max(0, PALIERS.findIndex((p) => p.id === STADES.find((s) => s.id === e.chemin?.depart)?.paliers[0]));
/** Où en est la personne : chaque palier avec ses leçons, son pas, et celui où elle se trouve. n : les bonnes réponses. stades : les trois niveaux, chacun avec ses paliers. stade : le sien. */
export function avancer(e) {
  const lues = e.chemin?.lues || {}, justes = e.chemin?.justes || {}, vus = e.chemin?.vus || [], P = PALIERS.map((p, i) => { const L = LECONS.filter((l) => l.palier === p.id), n = L.filter((l) => justes[l.id]).length, pas = PAS[p.id](e); return { ...p, rang: i + 1, lecons: L, n, pas, fini: vus.includes(p.id) || (n === L.length && pas.fait) }; });
  const d = debut(e), ici = P.slice(d).find((p) => !p.fini) || P.find((p) => !p.fini) || P.at(-1), total = LECONS.filter((l) => lues[l.id]).length;
  const S = STADES.map((s) => { const L = P.filter((p) => s.paliers.includes(p.id)), finis = L.filter((p) => p.fini).length; return { ...s, paliers: L, finis, fini: finis === L.length }; });
  return { paliers: P, stades: S, stade: S.find((s) => s.paliers.includes(ici)), ici, total, sur: LECONS.length, finis: P.filter((p) => p.fini).length, jours: new Set(Object.values(lues)).size };
}

/** La leçon à proposer : la première sans bonne réponse, dans l'ordre des paliers. Une leçon ratée revient dès le lendemain, jamais le jour même : la réponse vient d'être montrée. Après une leçon ouverte (`apres`), la suivante du chemin, sinon la première laissée derrière. null : rien à proposer aujourd'hui. */
export function suivante(e, apres, jour = jourDe()) {
  const c = e.chemin || {}, vus = c.vus || [], libre = (l) => !c.justes?.[l.id] && c.ratees?.[l.id] !== jour && l.id !== apres && !(vus.includes(l.palier) && c.lues?.[l.id]), i = LECONS.findIndex((l) => l.id === apres); return (i >= 0 && LECONS.slice(i + 1).find(libre)) || LECONS.slice(LECONS.findIndex((l) => l.palier === PALIERS[debut(e)].id)).find(libre) || LECONS.find(libre) || null;
}
// Une fête attend une semaine, puis se range : trois mois plus tard, ce n'est plus une nouvelle. e.vus.franchis retient le jour où elle a été montrée pour la première fois.
const FETE = 7, fraiche = (e, p, jour) => { const d = e.vus?.franchis?.[p.id]; return !JOUR.test(d || "") || Date.parse(jour) - Date.parse(d) <= FETE * 864e5; };
export const nouveaux = (e) => avancer(e).paliers.filter((p) => p.fini && !e.chemin.vus.includes(p.id) && !e.vus?.franchis?.[p.id]).map((p) => p.id);
/** Ce que montre la page du mois aujourd'hui : un palier franchi pas encore fêté, la leçon du jour, le geste en cours, ou rien. */
export function duJour(e, jour) {
  const fete = avancer(e).paliers.filter((p) => p.fini && !e.chemin.vus.includes(p.id) && fraiche(e, p, jour)).at(-1); if (fete) return { quoi: "palier", palier: fete }; // plusieurs d'un coup : une seule fête, la plus haute
  const lu = Object.values(e.chemin.lues).includes(jour), l = lu ? null : suivante(e, null, jour); if (l) return { quoi: "lecon", lecon: l };
  return e.chemin.geste ? { quoi: "geste", lecon: LECON[e.chemin.geste.id] } : null;
}

// --- ce qui change ---
export const lireLecon = (c, id, jour) => (LECON[id] && !c.lues[id] ? { ...c, lues: { ...c.lues, [id]: jour } } : c);
export const prendre = (c, id, jour) => (LECON[id]?.geste ? { ...c, geste: { id, depuis: jour } } : c);
export const accomplir = (c, jour) => (c.geste ? { ...c, geste: null, faits: { ...c.faits, [c.geste.id]: jour } } : c);
export const laisser = (c) => ({ ...c, geste: null });
/** Ce palier est-il franchi sans avoir été fêté ? */
export const aFeter = (e, id) => avancer(e).paliers.some((p) => p.id === id && p.fini && !e.chemin.vus.includes(id));
/** Une fête range ce palier et ceux d'avant : aucune n'arrive en retard. Un palier plus haut, franchi ailleurs, garde la sienne. */
export const feter = (e, palier) => { const c = e.chemin, A = avancer(e).paliers, n = A.find((p) => p.id === palier)?.rang ?? 0, L = A.filter((p) => (p.fini && p.rang <= n) || p.id === palier).map((p) => p.id).filter((p) => !c.vus.includes(p)); return L.length ? { ...c, vus: [...c.vus, ...L] } : c; };
