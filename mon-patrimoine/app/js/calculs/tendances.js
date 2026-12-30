// « Mes chiffres » : ce que les mois notés disent, une fois mis côte à côte. Que du calcul, l'écran est dans ecrans/mes-chiffres.js.
// Un chiffre qu'on ne connaît pas n'existe pas : ni moyenne nationale, ni estimation cachée. Deux mois ne se comparent que s'ils parlent de la même chose.
import { bilan, depenseVue, estRepris, finDuMois, prevuVu, repartir, reservePasNotee, somme } from "./budget.js";
import { plat } from "./classement.js";

const jourDans = (cle, d) => (typeof d === "string" && d.startsWith(cle) ? +d.slice(8, 10) : null), nbJours = (cle) => +finDuMois(cle).slice(8);
/** Ce qui a été mis de côté ce mois-là, moins ce qui a été repris. */
export const misDeCote = (m) => somme(m.versements || [], (v) => v.montant) - somme((m.revenus || []).filter(estRepris), (r) => r.montant);

// Ce qui a été remboursé se retire de la dépense qu'il rembourse, même notée un autre mois.
function rendus(E) {
  const R = new Map(); for (const m of Object.values(E.mois || {})) for (const d of m.depenses || []) for (const o of d.ops || []) if (o.rembourse && o.montant < 0) R.set(o.rembourse, (R.get(o.rembourse) || 0) - o.montant);
  return R;
}

/** Un mois lu : { cle, encours, entier, releve, jours, entre, charges, depenses, prevu, cote, postes: [{ cle, nom, icone, v, prevu, n }], achats: [{ v, nom, poste, icone, date, jour }] }.
 *  depenses : ce qui est noté, remboursements retirés. entier : ses dépenses se comparent aux autres mois (notées ou lues depuis le début). complet : ses revenus et ses charges aussi, ce qu'un relevé seul ne dit pas.
 *  releve : tiré d'un relevé, sans avoir été rempli. lu : un relevé y a mis des lignes. */
// Un mois commencé en route est entier quand même si un relevé a rapporté ses premières lignes.
const depuisLeDebut = (m, A) => A.filter((a) => a.jour && a.date < m.partiel).length >= 10 && A.some((a) => a.jour && a.jour <= 5);
function lire(m, reel, jour, R) {
  const encours = m.cle === reel, fini = m.cle < reel, postes = new Map(), achats = [];
  for (const d of m.depenses || []) {
    const k = plat(d.nom) || d.id, x = postes.get(k) || { cle: k, nom: d.nom, icone: d.icone, v: 0, prevu: 0, n: 0 }; x.v += depenseVue(d); x.prevu += prevuVu(d);
    for (const o of d.ops || []) if (o.montant > 0) { const v = o.montant - (R.get(o.id) || 0); x.n++; if (v > 0) achats.push({ v, nom: o.note || d.nom, poste: d.nom, icone: d.icone, date: o.date || "", jour: jourDans(m.cle, o.date) }); }
    postes.set(k, x);
  }
  const P = [...postes.values()].filter((x) => x.v || x.prevu), b = fini && m.genere ? bilan(m, { fini: true }) : null;
  const vus = (L) => (L || []).filter((x) => !x.reporte), entre = somme(vus(m.revenus).filter((r) => !estRepris(r)), (r) => r.montant), charges = somme(vus(m.charges), (c) => c.montant);
  return { cle: m.cle, encours, releve: !m.genere && !!m.apres, lu: (!m.genere && !!m.apres) || Object.keys(m.releves || {}).length > 0, entier: (!m.partiel || depuisLeDebut(m, achats)) && !!(m.genere || m.apres) && achats.length > 0, complet: !m.partiel && !!m.genere && achats.length > 0, jours: encours ? +jour.slice(8, 10) : nbJours(m.cle), entre, charges, depenses: somme(P, (x) => x.v), prevu: somme(P, (x) => Math.max(x.v, x.prevu)), manque: b ? reservePasNotee(m, true) : 0, cote: misDeCote(m), postes: P.sort((a, z) => z.v - a.v), achats };
}
/** Les mois vécus, du plus ancien au plus récent, le mois en cours compris. Un mois préparé d'avance n'en est pas un. */
export function moisLus(E, jour) {
  const reel = jour.slice(0, 7), R = rendus(E);
  return Object.values(E.mois || {}).filter((m) => m.cle <= reel && (m.genere || m.apres || (m.depenses || []).some((d) => (d.ops || []).length))).sort((a, b) => (a.cle < b.cle ? -1 : 1)).map((m) => lire(m, reel, jour, R));
}

/** « Sur 100 € qui entrent » : où ils vont, en euros ronds qui font toujours 100. null sans revenu, pour un mois commencé en route, ou connu par un relevé seulement.
 *  Le mois en cours compte ce qui est prévu ; un mois fini, ce qui est noté et ce qui était prévu sans être noté. Quand il sort plus qu'il n'entre, trop dit combien. */
export function surCent(x, { cote = false } = {}) {
  if (!x || !(x.entre > 0) || !x.complet) return null;
  const dep = x.encours ? x.prevu : x.depenses + x.manque, mis = cote ? Math.max(0, x.cote) : 0, sort = x.charges + dep + mis, part = (v) => Math.round((v / x.entre) * 100);
  if (sort > x.entre) return { charges: part(x.charges), depenses: part(dep), cote: part(mis), reste: 0, trop: Math.max(1, part(sort - x.entre)) };
  const [charges, depenses, c, reste] = repartir(100, [x.charges, dep, mis, x.entre - sort]); return { charges, depenses, cote: c, reste, trop: 0 };
}

/** Un même jour du mois, deux mois de suite : { v, avant, cle, jour }. Le mois en cours ne se compare jamais à un mois fini tout entier. */
export function memeJour(L) {
  const x = L.at(-1), p = L.at(-2); if (!x?.encours || !x.entier || !p?.entier || p.lu !== x.lu) return null; const j = Math.min(x.jours, nbJours(p.cle)), D = (y) => y.achats.filter((a) => a.jour);
  if (D(x).length < x.achats.length || D(p).length < p.achats.length || D(p).length < 3) return null; return { v: somme(D(x).filter((a) => a.jour <= x.jours), (a) => a.v), avant: somme(D(p).filter((a) => a.jour <= j), (a) => a.v), cle: p.cle, jour: x.jours };
}

/** Chaque poste du mois x, et ce qu'il coûte d'habitude : la moyenne des mois finis où il existe. d : l'écart, null quand rien ne se compare. */
export function postesDuMois(L, x) {
  const avant = L.filter((y) => y.cle < x.cle && y.entier && !y.encours);
  return x.postes.filter((p) => p.v > 0).map((p) => { const H = avant.flatMap((y) => y.postes.filter((q) => q.cle === p.cle && q.v > 0)), moyenne = H.length ? Math.round(somme(H, (q) => q.v) / H.length) : null; return { ...p, moyenne, sur: H.length, d: moyenne === null || x.encours ? null : p.v - moyenne }; });
}
/** Un poste, mois après mois : les barres de sa fiche. Un mois sans ce poste vaut 0. */
export const histoirePoste = (L, cle) => L.filter((y) => y.entier).map((y) => ({ cle: y.cle, encours: y.encours, v: y.postes.find((p) => p.cle === cle)?.v || 0 }));

/** Les plus gros achats du mois, remboursements retirés. Les charges fixes n'en sont pas. */
export const plusGros = (x, n = 5) => [...x.achats].sort((a, b) => b.v - a.v).slice(0, n);

/** Les habitudes, sur les mois donnés : combien d'achats, combien en moyenne, les jours sans dépense, le jour de la semaine qui coûte le plus. lu : une banque a daté des lignes, et elle date souvent le week-end au lundi. Il en faut assez pour que ça veuille dire quelque chose. */
export function habitudes(L) {
  const M = L.filter((x) => x.entier), A = M.flatMap((x) => x.achats), D = A.filter((a) => a.jour); if (A.length < 5) return null;
  const total = somme(A, (a) => a.v), jours = somme(M, (x) => x.jours), pleins = new Set(D.map((a) => a.date)).size, S = Array.from({ length: 7 }, () => ({ v: 0, n: 0 }));
  for (const a of D) { const s = S[(new Date(`${a.date}T12:00:00`).getDay() + 6) % 7]; s.v += a.v; s.n++; }
  const top = S.reduce((a, s, i) => (s.v > S[a].v ? i : a), 0), assez = D.length >= 12 && jours >= 21 && D.length === A.length;
  return { n: A.length, moyen: Math.round(total / A.length), total, jours, parJour: Math.round(total / jours), sans: D.length === A.length ? Math.max(0, jours - pleins) : null, semaine: assez ? S : null, top: assez ? top : null, lu: M.some((x) => x.lu) };
}

/** Ce que coûte une habitude en un an, d'après les mois finis : la moyenne du poste, douze fois. */
export function enUnAn(L) {
  const F = L.filter((x) => x.entier && !x.encours); if (!F.length) return [];
  const T = new Map(); for (const x of F) for (const p of x.postes) if (p.v > 0) { const t = T.get(p.cle) || { ...p, v: 0 }; t.v += p.v; T.set(p.cle, t); }
  return [...T.values()].map((t) => { const mois = Math.round(t.v / F.length); return { cle: t.cle, nom: t.nom, icone: t.icone, mois, an: mois * 12, sur: F.length }; }).sort((a, b) => b.an - a.an);
}

/** Combien de jours de vie courante tiennent dans une somme : charges et dépenses du dernier mois connu, ramenées à la journée. null quand on ne sait pas. */
export function joursDevant(L, somme0) {
  const x = [...L].reverse().find((y) => y.entier && !y.encours) || [...L].reverse().find((y) => y.entier); if (!x || !(somme0 > 0)) return null;
  const jour = (x.charges + (x.encours ? x.prevu : x.depenses + x.manque)) / nbJours(x.cle); return jour > 0 ? { jours: Math.floor(somme0 / jour), jour: Math.round(jour), cle: x.cle } : null;
}
