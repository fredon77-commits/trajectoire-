// L'historique : où en étaient le total, un portefeuille ou un placement à une date passée, et ce qui a bougé de jour en jour. Que du calcul, l'écran est dans ecrans/historique.js.
// Rien n'est estimé : une date que le site ne connaît pas est dite inconnue (jamais zéro), et une ligne connue seulement plus tard est comptée à son premier montant connu, en le disant.
import { debutDe, valeurLe, connueLe, pasLa, prixLe, gainDu, totalDepuis } from "./performance.js";
import { jourDe } from "./mouvements.js";
import { somme } from "./budget.js";

export const LOIN = [["1j", "Hier"], ["2j", "Il y a 2 jours"], ["3j", "Il y a 3 jours"], ["7j", "Il y a 1 semaine"], ["14j", "Il y a 2 semaines"], ["21j", "Il y a 3 semaines"], ["1m", "Il y a 1 mois"], ["3m", "Il y a 3 mois"], ["6m", "Il y a 6 mois"], ["1a", "Il y a 1 an"], ["2a", "Il y a 2 ans"], ["3a", "Il y a 3 ans"], ["5a", "Il y a 5 ans"], ["10a", "Il y a 10 ans"]];
const ms = (d) => Date.parse(`${d}T12:00:00`), ecart = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);

/** Où en étaient ces lignes, date par date. periode(L, cle) : le calcul du gain, celui de tous les écrans. G : les lignes dont on lit le gain (les placements, sans les livrets).
 * -> [{ cle, d, v, g, p, part }], ou { cle, d, avant: true } (rien de tout cela n'était encore à elle), ou { cle, d, inconnu: true }. part : sur quelle part le gain est connu, entre 0 et 1. ecart : des livrets, on dit de combien le montant a changé, pas un gain. */
export const ouEnEtait = (L, periode, { G = L, ecart = false, fin = jourDe() } = {}) => LOIN.map(([cle]) => {
  const d = debutDe(cle, ms(fin)); if (L.length && L.every((p) => pasLa(p, d))) return { cle, d, avant: true };
  if (ecart) { const v = somme(L, (p) => valeurLe(p, d, fin)); return L.every((p) => p.inconnue || connueLe(p, d)) ? { cle, d, v, g: somme(L, (p) => p.valeur) - v, p: null, part: 1 } : { cle, d, inconnu: true }; }
  const r = periode(G, cle), su = r.g !== null && !!r.depuis && r.depuis <= d && (r.complet || !/j$/.test(cle)); return su ? { cle, d, v: somme(L, (p) => valeurLe(p, d, fin)), g: r.g, p: r.p, part: r.manquent?.length ? r.part : 1 } : { cle, d, inconnu: true };
});
/** Le même tableau pour le total. H : ce que rend histoVrai(), s : ce que rend possede(). g : de combien le total a changé depuis, versements et dépenses compris. */
export const ouEnEtaitTout = (H, s, { fin = jourDe() } = {}) => LOIN.map(([cle]) => { const d = debutDe(cle, ms(fin)), t = totalDepuis(H, s, cle, ms(fin)); return t?.complet ? { cle, d: t.depuis, v: t.serie[0].v, g: t.g, p: t.serie[0].v > 0 ? (t.g / t.serie[0].v) * 100 : null, part: 1 } : { cle, d, inconnu: true }; });

/** Le premier jour où toutes ces lignes sont connues (ou pas encore achetées). null : jamais. */
export const connuDes = (L, fin = jourDe()) => { const J = [...new Set(L.flatMap((p) => p.points.map(([d]) => d)))].filter((d) => d <= fin).sort(); return J.find((d) => L.every((p) => p.inconnue || connueLe(p, d))) || null; };
/** Le jour où une date encore inconnue le deviendra, si le site note depuis ce premier jour. */
export function connuLe(cle, des) { const n = parseInt(cle, 10), x = new Date(ms(des)), j = x.getDate(); if (/j$/.test(cle)) x.setDate(j + n); else { x.setDate(1); x.setMonth(x.getMonth() + n * (/a$/.test(cle) ? 12 : 1)); x.setDate(Math.min(j, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); } return jourDe(x.getTime()); }

// De combien ça a bougé d'une date à l'autre : m en tout, g le gain, et le reste, c'est de l'argent ajouté ou retiré.
const pas = (J, L, fin) => J.map((x, i) => (i ? { ...x, m: x.v - J[i - 1].v, g: somme(L, (p) => (p.inconnue ? 0 : gainDu(p, J[i - 1].d, x.d, fin))), des: J[i - 1].d } : { ...x, m: null, g: null, des: null }));
/** Jour après jour, du plus ancien à aujourd'hui : chaque date où un prix, un montant ou un mouvement a été noté. Une date où plus de la moitié de la valeur est encore inconnue n'y est pas.
 * -> [{ d, v, m, g, des, q?, prix? }], m, g et des valent null pour la première. des : la date d'avant. */
export function jours(L, fin = jourDe()) {
  const S = L.filter((p) => !p.inconnue), dates = [...new Set(S.flatMap((p) => [...p.points.map(([d]) => d), ...p.ops.map((o) => o.d)]))].filter((d) => d && d < fin).sort();
  const J = dates.flatMap((d) => { const V = S.map((p) => [valeurLe(p, d, fin), connueLe(p, d)]), v = somme(V, ([x]) => x); return v > 0 && somme(V, ([x, su]) => (su ? 0 : x)) * 2 <= v ? [{ d, v }] : []; }); J.push({ d: fin, v: somme(S, (p) => p.valeur) });
  const un = S.length === 1 && S[0].parts ? S[0] : null; return pas(un ? J.map((x) => ({ ...x, ...(({ q, prix }) => ({ q, prix }))(prixLe(un, x.d)) })) : J, S, fin);
}
/** Le même, pour le total : une date par photo gardée. L : toutes les lignes, pour dire la part des gains. */
export const joursTout = (H, s, L, fin = jourDe()) => pas([...H.filter((h) => h.d < fin && (typeof h.comptes === "number" || !s.comptes.length)).map((h) => ({ d: h.d, v: h.net + (h.comptes || 0), dette: h.brut - h.net })), { d: fin, v: s.net, dette: s.dette }], L, fin);

const lundi = (d) => { const x = new Date(ms(d)); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return jourDe(x.getTime()); };
const SEAU = { jours: (d) => d, semaines: lundi, mois: (d) => d.slice(0, 7), annees: (d) => d.slice(0, 4) };
/** Regroupés par jour, semaine, mois ou année : la dernière valeur de chacun, et ce qui a bougé dedans. Du plus récent au plus ancien. cle : le jour, le lundi, « 2026-12 » ou « 2026 ». debut : ce paquet contient la toute première date connue. */
export function paquets(J, par) {
  const S = new Map(); for (const x of J) { const k = (SEAU[par] || SEAU.jours)(x.d), y = S.get(k); S.set(k, y ? { ...x, cle: k, m: y.m === null && x.m === null ? null : (y.m || 0) + (x.m || 0), g: (y.g || 0) + (x.g || 0), des: y.des ?? y.d, debut: y.debut } : { ...x, cle: k, debut: x.m === null }); }
  return [...S.values()].reverse();
}

/** Les repères : le plus haut, le plus bas, le meilleur et le pire jour, les jours en hausse. null tant qu'il n'y a pas cinq dates. Un écart de plus de quatre jours n'est pas un jour. */
export function marquants(J, champ = "v") {
  const A = J.filter((x) => Number.isFinite(x[champ])); if (A.length < 5) return null; const haut = A.reduce((a, x) => (x[champ] >= a[champ] ? x : a)), bas = A.reduce((a, x) => (x[champ] < a[champ] ? x : a)), D = J.filter((x) => x.g !== null && ecart(x.des, x.d) <= 4), plus = D.filter((x) => x.g > 0), moins = D.filter((x) => x.g < 0);
  return { haut, bas, mieux: plus.length ? plus.reduce((a, x) => (x.g > a.g ? x : a)) : null, pire: moins.length ? moins.reduce((a, x) => (x.g < a.g ? x : a)) : null, plus: plus.length, moins: moins.length };
}

/** Chaque ligne à cette date : { p, v (sa valeur ce jour-là), su (déjà notée ce jour-là), g (son gain depuis), q, prix }. Pas encore achetée : absente de la liste, mais rendue dans « apres ». */
export function etatLe(L, d, fin = jourDe()) {
  const S = L.filter((p) => !p.inconnue), T = S.map((p) => ({ p, v: valeurLe(p, d, fin), su: connueLe(p, d), g: gainDu(p, d, fin, fin), ...(p.parts ? (({ q, prix }) => ({ q, prix }))(prixLe(p, d)) : {}) }));
  return { la: T.filter((x) => x.v > 0), apres: T.filter((x) => !x.v && x.p.valeur > 0 && pasLa(x.p, d)).map((x) => x.p), total: somme(T, (x) => x.v) };
}
