// Le même Mon Cap sur plusieurs appareils : comment les chiffres se découpent, se comparent et se rejoignent. Module pur, sans écran ni réseau.
// Une part par mois, une pour le patrimoine, une pour sa courbe, une pour le reste : noter une dépense n'envoie que son mois.
import { defaire } from "../../app/js/calculs/surete.js";
import { commence } from "../../app/js/etat.js";

const objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x), JOUR = /^\d{4}-\d\d-\d\d$/, MOIS = /^mois-(\d{4}-\d\d)$/;
// Propre à chaque appareil : le mois affiché, l'apparence, les montants cachés, les rappels, l'accord donné à une IA.
const ICI = ["v", "mois", "actifs", "histo", "courant", "salon", "sauvegarde", "reglages"], PARTOUT = ["partage", "gains", "periode", "pepite", "jeux", "sansIA"];

/** Le même texte pour les mêmes chiffres, quel que soit l'ordre dans lequel ils ont été écrits. */
export const texte = (x) => JSON.stringify(x, (k, v) => (objet(v) ? Object.fromEntries(Object.keys(v).sort().map((c) => [c, v[c]])) : v));
/** { base, actifs, histo, "mois-2026-12": … } */
export function enParts(e) {
  const x = JSON.parse(JSON.stringify(e)), base = {}; for (const k in x) if (!ICI.includes(k)) base[k] = x[k];
  base.reglages = Object.fromEntries(PARTOUT.filter((k) => k in (x.reglages || {})).map((k) => [k, x.reglages[k]]));
  return { base, actifs: x.actifs || [], histo: x.histo || [], ...Object.fromEntries(Object.entries(x.mois || {}).map(([k, m]) => [`mois-${k}`, m])) };
}
/** Remet les parts ensemble, avec ce que cet appareil garde pour lui. À passer ensuite par relire(). */
export function enEtat(P, ici) {
  const { reglages = {}, ...base } = P.base || {}, x = Object.fromEntries(ICI.filter((k) => k in ici).map((k) => [k, ici[k]])), reste = Object.fromEntries(Object.entries(ici.reglages || {}).filter(([k]) => !PARTOUT.includes(k)));
  return JSON.parse(JSON.stringify({ ...x, ...base, reglages: { ...reste, ...reglages }, actifs: P.actifs || [], histo: P.histo || [], mois: Object.fromEntries(Object.entries(P).filter(([k, m]) => MOIS.test(k) && objet(m)).map(([k, m]) => [k.match(MOIS)[1], m])) }));
}

// Une courbe se rejoint jour par jour : chaque point porte sa date, elle lui sert de nom le temps du calcul.
const NOM = "jour:", points = (L, date) => L.length > 0 && L.every((x) => JOUR.test(date(x) ?? "")) && new Set(L.map(date)).size === L.length;
function nommer(x) {
  if (Array.isArray(x)) {
    if (points(x, (y) => (Array.isArray(y) ? y[0] : null))) return x.map((y) => ({ id: NOM + y[0], point: y }));
    if (points(x, (y) => (objet(y) && y.id === undefined ? y.d : null))) return x.map((y) => ({ id: NOM + y.d, ...y }));
    return x.map(nommer);
  }
  return objet(x) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, nommer(v)])) : x;
}
function denommer(x) {
  if (Array.isArray(x)) {
    if (!x.length || !x.every((y) => objet(y) && String(y.id).startsWith(NOM))) return x.map(denommer);
    return [...x].sort((a, b) => (a.id < b.id ? -1 : 1)).map(({ id, ...y }) => ("point" in y ? y.point : y));
  }
  return objet(x) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, denommer(v)])) : x;
}
/** Rejoint deux versions parties du même point. commun : ce que les deux avaient. la : l'autre appareil. ici : cet appareil. Une même case changée des deux côtés garde ce qui a été fait ici.
 *  Rend { P, choc } ; choc : les mois créés à part des deux côtés, dont une seule version est gardée. */
export function fondre(la, commun, ici) {
  const mien = { ...ici }, choc = [];
  for (const k of Object.keys(la)) if (MOIS.test(k) && !(k in commun) && k in mien && texte(la[k]) !== texte(mien[k])) { if (!commence(mien[k])) mien[k] = la[k]; else if (commence(la[k])) choc.push(k); }
  return { P: denommer(defaire(nommer(la), nommer(commun), nommer(mien))), choc };
}

/** Ce que deux versions ont en commun, quand on ne sait plus d'où elles viennent : les rejoindre à partir de là garde tout ce que chacune a de plus. */
const partage = (a, b) => {
  if (Array.isArray(a) && Array.isArray(b) && [...a, ...b].every((x) => objet(x) && x.id !== undefined)) { const D = new Map(b.map((x) => [x.id, x])); return a.filter((x) => D.has(x.id)).map((x) => partage(x, D.get(x.id))); }
  return objet(a) && objet(b) ? Object.fromEntries(Object.keys(a).filter((k) => k in b).map((k) => [k, partage(a[k], b[k])])) : a;
};
export const enCommun = (a, b) => denommer(partage(nommer(a), nommer(b)));

/** Rien que la personne ait écrit : cet appareil peut prendre ce qui vient d'ailleurs sans rien demander. */
export const vide = (e) => !e.actifs?.length && !e.objectifs?.length && Object.values(e.mois || {}).every((m) => !m.genere && !m.revenus?.length && !m.charges?.length && !m.releves?.length && !m.comptes?.some((c) => Number.isFinite(c.solde)) && !m.depenses?.some((d) => d.ops?.length || Number.isFinite(d.budget)));
/** De quoi reconnaître une version : { mois, depenses, charges, placements }. */
export function resume(e) {
  const L = Object.values(e.mois || {}).filter((m) => commence(m) || m.charges?.length); let depenses = 0; for (const m of L) for (const d of m.depenses || []) depenses += (d.ops || []).length;
  return { mois: L.length, depenses, charges: Math.max(0, ...L.map((m) => m.charges?.length || 0)), placements: (e.actifs || []).length };
}

// Un document de la base a une taille limite : un long texte part en morceaux.
export const LONG = 80000;
export const couper = (t, n = LONG) => { const L = []; for (let i = 0; i < t.length; i += n) L.push(t.slice(i, i + n)); return L.length ? L : [""]; };
/** Relit les documents de la base. Rend { part: { rev, v, avant, texte, le, par } } ; avant : les versions dont elle descend, la dernière d'abord ; texte null : la part a été effacée. Une part dont il manque un morceau n'y est pas : incomplet la nomme. */
export function relireDocs(docs) {
  const D = new Map(docs.map((d) => [d.id, d.data()])), R = {}, incomplet = new Set();
  for (const [id, x] of D) {
    if (id.includes("~") || typeof x?.t !== "string" || typeof x.rev !== "string") continue;
    const L = [x.t]; for (let i = 1; i < (x.n || 1); i++) { const y = D.get(`${id}~${x.s}${i}`); if (!y || y.rev !== x.rev || typeof y.t !== "string") { L.length = 0; break; } L.push(y.t); }
    if (!L.length) { incomplet.add(id); continue; } const t = L.join(""); R[id] = { rev: x.rev, v: +x.v || 0, avant: Array.isArray(x.avant) ? x.avant : [], texte: t === "null" ? null : t, le: +x.le || 0, par: typeof x.par === "string" ? x.par.slice(0, 20) : "" };
  }
  return { R, incomplet };
}
