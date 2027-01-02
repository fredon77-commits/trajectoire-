// La boussole : ce que les prix font à ce qu'on gagne, à ce qu'on paie et à ce qu'on a placé. Module pur, sans écran.
// L'Insee donne la hausse sur un an. Entre deux mois de novembre, les prix sont supposés monter régulièrement : c'est une approche, dite comme telle à l'écran. Après le dernier chiffre connu, rien n'est inventé.
import { LOYERS, PRIX } from "../contenu/inflation.js";
import { plat } from "./classement.js";
import { decaler } from "./budget.js";
import { dormeurs } from "./rythme.js";

const MOIS = /^\d{4}-(0[1-9]|1[0-2])$/, objet = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const rang = (d) => +d.slice(0, 4) * 12 + (+d.slice(5, 7) - 1) + ((+d.slice(8, 10) || 15) - 15) / 30.4;
const BASE = Object.entries(PRIX.novembre).sort(([a], [b]) => a - b).reduce((L, [an, t]) => [...L, [rang(`${an}-11`), L.at(-1)[1] * (1 + t / 100)]], [[rang(`${Math.min(...Object.keys(PRIX.novembre)) - 1}-11`), 1]]);
export const DEBUT = `${Math.min(...Object.keys(PRIX.novembre)) - 1}-11`;

const entre = (L, r) => { if (r <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (r <= L[i][0]) { const [a, x] = L[i - 1], [b, y] = L[i]; return x * (y / x) ** ((r - a) / (b - a)); } return L.at(-1)[1]; };
/** Un chiffre plus récent trouvé par l'IA de la personne : { t, mois, page }, page étant le numéro de la publication de l'Insee. Abîmé, trop vieux ou étrange, il ne compte pas. */
export const recent = (x) => (objet(x) && MOIS.test(x.mois) && x.mois > PRIX.connu && Number.isFinite(x.t) && x.t > -5 && x.t < 25 && Number.isInteger(x.page) && x.page > 0 ? { t: x.t, mois: x.mois, page: x.page, url: `https://www.insee.fr/fr/statistiques/${x.page}` } : null);
/** Lit la ligne « PRIX | 2,8 | 2026-11 | adresse » rendue par une recherche. Sans page de l'Insee, rien n'est gardé. */
export function lirePrix(t, sources = []) {
  const c = String(t || "").split(/\r?\n/).map((l) => l.replace(/[*`]/g, "").split("|").map((x) => x.trim())).find((x) => /^\W*prix$/i.test(x[0]) && x.length >= 3); if (!c) return null;
  const page = [c[3], ...sources.map((s) => s?.url)].map((u) => /^https:\/\/(?:www\.)?insee\.fr\/(?:fr|en)\/statistiques\/(\d{4,9})\b/.exec(u || "")?.[1]).find(Boolean); return page ? recent({ t: parseFloat(c[1].replace(",", ".").replace(/[^\d.-]/g, "")), mois: c[2], page: +page }) : null;
}
const points = (plus) => { const p = recent(plus); return p ? [...BASE.filter(([r]) => r < rang(p.mois)), [rang(p.mois), entre(BASE, rang(p.mois) - 12) * (1 + p.t / 100)]] : BASE; };
export const dernier = (plus) => recent(plus)?.mois || PRIX.connu;
/** De combien les prix ont monté entre deux dates, en pour cent. */
export function hausse(de, a, plus) { const L = points(plus); return (entre(L, rang(a)) / entre(L, rang(de)) - 1) * 100; }
/** La hausse des prix sur n années, jusqu'au dernier chiffre connu. */
export const cumul = (n, plus) => hausse(decaler(dernier(plus), -12 * n), dernier(plus), plus);

// --- l'histoire du prix d'une ligne -------------------------------------------------------------------
/** Le nom sous lequel les anciens prix d'une ligne sont gardés. Une ligne garde le même identifiant d'un mois à l'autre. */
export const cleLigne = (l, id) => `${l === "revenus" ? "r" : "c"}:${String(id).replace(/[^\w.-]/g, "").slice(0, 58)}`;
const notes = (E, l, id) => { const L = objet(E.anciens) ? E.anciens[cleLigne(l, id)] : null; return Array.isArray(L) ? L.filter((x) => objet(x) && MOIS.test(x.des) && (x.inconnu === true || (Number.isInteger(x.montant) && x.montant >= 0))) : []; }; // 0 : la ligne n'existait pas. inconnu : elle existait peut-être, personne ne sait combien. Ce n'est jamais zéro.
/** Les revenus qui se sont arrêtés (un ancien salaire, une allocation finie) : ils ne sont plus dans le mois, seulement dans l'histoire. E.finis = [{ id, nom, icone }], leurs montants sont avec les autres, dans E.anciens. */
export const finis = (E) => (Array.isArray(E.finis) ? E.finis.filter((f) => objet(f) && f.id && f.nom) : []);
/** Les lignes que la personne compare ensemble : une aide versée en deux morceaux, un salaire qui a changé d'employeur. E.unis = [{ id, l, nom, ids }]. Rien ne change dans les mois, seule la comparaison les additionne. */
export const unis = (E, l) => (Array.isArray(E.unis) ? E.unis.filter((g) => objet(g) && g.id && g.nom && g.l === l && Array.isArray(g.ids) && new Set(g.ids).size > 1) : []);
/** Réunit des lignes ou des groupes déjà faits. nom vide : rien. -> le nouveau groupe. */
export function reunir(E, l, ids, nom, id) {
  const G = unis(E, l), T = [...new Set(ids.flatMap((v) => G.find((g) => g.id === v)?.ids || [v]))]; if (T.length < 2 || !nom) return null; const g = { id, l, nom, ids: T };
  E.unis = [...(Array.isArray(E.unis) ? E.unis : []).map((y) => (y.l === l ? { ...y, ids: (y.ids || []).filter((v) => !T.includes(v)) } : y)).filter((y) => y.ids?.length > 1), g]; return g;
}
export const separer = (E, v) => { const L = (Array.isArray(E.unis) ? E.unis : []).map((g) => (g.ids?.includes(v) ? { ...g, ids: g.ids.filter((y) => y !== v) } : g)).filter((g) => g.id !== v && g.ids?.length > 1); if (L.length) E.unis = L; else delete E.unis; };
// Le montant de tous les mois, ramené au même rythme : une cotisation payée par trimestre ne se compare pas telle quelle à un mois.
const usuel = (x) => (x.plein ? Math.round(x.montant / 12) : Number.isFinite(x.habituel) ? x.habituel : Number.isFinite(x.prevu) ? x.prevu : x.montant);
const toutes = (m, l) => [...(m?.[l] || []), ...dormeurs(m || {}, l)].filter((x) => !x.unefois && !x.partDe && usuel(x) > 0);
const lui = (m, l, x) => { const L = toutes(m, l), nom = plat(x.nom), N = L.filter((y) => plat(y.nom) === nom); return L.find((y) => y.id === x.id) ?? (N.length === 1 && toutes({ [l]: [x] }, l).length ? N[0] : null); };
// Un mois rempli après coup recopie les charges du mois d'après : son montant ne prouve rien, sauf s'il a été vu sur un relevé ou s'il diffère de l'original.
const vrai = (E, k, l, x, y) => { const m = E.mois[k]; if (!m.apres || m.genere || y.vuLe) return true; const o = m.reprise && lui(E.mois[m.reprise], l, x); return !!o && usuel(o) * (y.tous || 1) !== usuel(y) * (o.tous || 1); };
// Tout ce qu'on a vu du prix d'une ligne, mois après mois.
function releves(E, l, x, au) {
  const P = new Map(); for (const k of Object.keys(E.mois || {}).sort()) { if (k > au) break; const y = lui(E.mois[k], l, x); if (y && vrai(E, k, l, x, y)) P.set(k, { des: k, montant: Math.round((usuel(y) * (x.tous || 1)) / (y.tous || 1)) }); }
  for (const n of notes(E, l, x.id)) if (n.des <= au && !P.has(n.des)) P.set(n.des, { des: n.des, montant: n.inconnu ? null : n.montant, dit: true, ...(n.inconnu ? { inconnu: true } : {}), ...(n.note ? { note: n.note } : {}) });
  return [...P.values()].sort((a, b) => (a.des < b.des ? -1 : 1));
}
/** Les prix d'une ligne, un par changement, du plus ancien au plus récent : [{ des, montant, dit, apres }]. dit : noté à la main. apres : le dernier mois où l'ancien prix a été vu ; s'il n'est pas juste avant, on ne sait pas quand le prix a changé. */
export const histoire = (E, l, x, au) => releves(E, l, x, au).filter((p) => p.montant).map((p, i, L) => (i ? { ...p, apres: L[i - 1].des } : p)).filter((p, i, L) => !i || p.montant !== L[i - 1].montant);
/** Ce que la personne a dit d'une date sans qu'il y ait de montant : inconnu, ou la ligne n'existait pas. */
export const sansMontant = (E, l, x, au) => releves(E, l, x, au).filter((p) => !p.montant).map((p) => ({ an: +p.des.slice(0, 4), des: p.des, inconnu: !!p.inconnu, note: p.note }));
export const prixA = (H, mois) => H.filter((p) => p.des <= mois).at(-1)?.montant ?? null;
/** Chaque prix connu et ce qui a changé depuis celui d'avant. entre : le mois exact du changement est inconnu, il est entre ces deux mois. */
export const changements = (H) => H.map((p, i) => { const avant = i ? H[i - 1].montant : null; return { an: +p.des.slice(0, 4), des: p.des, montant: p.montant, dit: p.dit, note: p.note, avant, d: i ? p.montant - avant : null, pct: i ? (p.montant / avant - 1) * 100 : null, entre: i && p.apres < decaler(p.des, -1) ? [p.apres, p.des] : null }; });
/** montant : des centimes ; 0, la ligne n'existait pas ; "inconnu", elle ne compte ni avant ni maintenant ; null, la date est oubliée. Redire le même montant garde sa note. */
export function noterAncien(E, l, id, des, montant, note = "") {
  const k = cleLigne(l, id), T0 = notes(E, l, id), deja = T0.find((x) => x.des === des), L = T0.filter((x) => x.des !== des), N = { ...(note ? { note } : {}) }; if (deja && !note && (montant === "inconnu" ? deja.inconnu : deja.montant === montant)) return; if (montant === "inconnu") L.push({ des, inconnu: true, ...N }); else if (montant >= 0 && montant !== null) L.push({ des, montant, ...N }); const T = { ...(objet(E.anciens) ? E.anciens : {}) }; if (L.length) T[k] = L.sort((a, b) => (a.des < b.des ? -1 : 1)).slice(-24); else delete T[k]; E.anciens = T;
}

// --- face aux prix ------------------------------------------------------------------------------------
/** reel : ce qui a bougé une fois la hausse des prix retirée, en pour cent. ecart : la même chose en centimes, par mois. */
export const face = (avant, ici, prix) => ({ avant, ici, brut: (ici / avant - 1) * 100, prix, reel: ((ici / avant) / (1 + prix / 100) - 1) * 100, ecart: Math.round(ici - avant * (1 + prix / 100)) });
/** Ce qui rentrait chaque mois, à chaque date connue, puis maintenant : [{ le, total, inconnus }], neuf étant ce dont aucun ancien montant n'est connu. Seuls les montants notés à cette date comptent, donc un total est peut-être plus bas que la réalité, et il dit combien il lui en manque. */
export function annees(E, au, N, plus) {
  const C = N.map((n) => comparer(E, "revenus", au, n, plus)).filter(Boolean), L = C.map((c) => { const S = c.lignes.filter((x) => x.avant && !x.depuis); return { le: c.avantLe, total: S.reduce((t, x) => t + x.avant, 0), inconnus: c.lignes.filter((x) => !x.absente && !S.includes(x)).length }; }).filter((y) => y.total).sort((a, b) => (a.le < b.le ? -1 : 1));
  return L.length > 1 ? [...L, { le: au, total: C[0].L.reduce((t, x) => t + x.ici, 0), inconnus: 0, neuf: C[0].lignes.filter((x) => !C.some((c) => c.lignes.some((y) => y.id === x.id && (y.avant || y.absente)))).reduce((t, x) => t + x.ici, 0), ici: true }] : [];
}
// Plusieurs lignes comparées comme une seule : tout est additionné, avant comme maintenant. S'il manque l'ancien montant d'un seul morceau, le total d'avant est inconnu lui aussi : il serait trop bas.
function unir(g, X, prix) {
  const C = X.filter((x) => x.avant), manque = X.some((x) => x.avant === null && !x.absente), avant = C.length && !manque ? C.reduce((t, x) => t + x.avant, 0) : null, D = C.map((x) => x.depuis).filter(Boolean).sort();
  return { id: g.id, nom: g.nom, icone: X[0].icone, compte: X[0].compte, tous: 1, ici: X.reduce((t, x) => t + x.ici, 0), avant, absente: X.every((x) => x.absente), inconnue: X.some((x) => x.inconnue), fini: X.every((x) => x.fini), depuis: avant && D[0] ? D[0] : null, prix: avant && D.length ? C.reduce((t, x) => t + x.avant * x.prix, 0) / avant : prix, uni: X };
}
const ecartMois = (a, b) => +b.slice(0, 4) * 12 + +b.slice(5, 7) - +a.slice(0, 4) * 12 - +a.slice(5, 7);
/** Ce qui rentre ou ce qui part tous les mois, comparé à n années plus tôt. L : chaque ligne avec son prix d'avant (null : à demander ; absente : elle n'existait pas ; inconnue : la personne a dit ne pas savoir). Le total ne compte que les lignes dont on connaît les deux prix.
 * Pour ce qui rentre, un revenu arrivé depuis compte (zéro avant), et un revenu arrêté aussi (zéro maintenant, fini: true) : c'est tout l'argent du foyer. Pour les charges, seulement celles qui existaient déjà : une nouvelle charge n'est pas une hausse de prix.
 * L : les lignes réunies n'en font qu'une, avec ses morceaux dans uni. lignes : chaque ligne, une par une, pour les remplir.
 * depuis : le prix d'il y a n années n'a pas été vu, le plus proche est plus ancien. La hausse des prix est alors comptée depuis ce mois-là. part : ce que pèsent, dans le total du mois, les lignes comparées. */
export function comparer(E, l, au, n, plus) {
  const m = E.mois?.[au]; if (!m) return null; const avantLe = decaler(au, -12 * n), prix = cumul(n, plus);
  const rentre = l === "revenus", ici0 = toutes(m, l), arrets = rentre ? finis(E).filter((f) => !ici0.some((x) => x.id === f.id || plat(x.nom) === plat(f.nom))).map((f) => ({ ...f, montant: 0, fini: true })) : [];
  const B = [...ici0, ...arrets].map((x) => { const R = releves(E, l, x, au), H = histoire(E, l, x, au), o = R.filter((p) => p.des <= avantLe).at(-1), suit = R.find((p) => p.des > avantLe), avant = o?.montant || null, depuis = avant && o.des < decaler(avantLe, -1) && (x.fini || suit) && suit?.montant !== avant ? o.des : null, parMois = (v) => Math.round(v / (x.tous || 1)), ici = usuel(x); return { id: x.id, nom: x.nom, icone: x.icone, compte: x.compte, tous: x.tous || 1, ici: parMois(ici), prixIci: ici, H, avant: avant === null ? null : parMois(avant), prixAvant: avant, absente: o?.montant === 0, inconnue: !!o?.inconnu, fini: !!x.fini, depuis, prix: depuis ? hausse(decaler(dernier(plus), -ecartMois(depuis, au)), dernier(plus), plus) : prix }; }), range = (T) => T.filter((x) => !(x.fini && x.absente)).sort((a, b) => b.ici - a.ici || (b.avant || 0) - (a.avant || 0));
  const G = unis(E, l).map((g) => ({ g, X: g.ids.map((v) => B.find((x) => x.id === v)).filter(Boolean) })).filter(({ X }) => X.length > 1), L = range([...B.filter((x) => !G.some(({ X }) => X.includes(x))), ...G.map(({ g, X }) => unir(g, X, prix))]);
  const S = L.filter((x) => x.avant !== null || (rentre && x.absente)), T = (c) => S.reduce((t, x) => t + (x[c] || 0), 0), A = T("avant"), I = T("ici"), prixT = S.some((x) => x.depuis) ? S.reduce((t, x) => t + (x.avant || 0) * x.prix, 0) / A : prix, tout = L.reduce((t, x) => t + (x.absente && !rentre ? 0 : x.ici), 0);
  const avecFace = (T) => T.map((x) => (x.avant ? { ...x, ...face(x.avant, x.ici, x.prix) } : x));
  return { L: avecFace(L), lignes: avecFace(range(B)), sues: S.length, manquent: L.filter((x) => x.avant === null && !x.absente && !x.inconnue), inconnues: L.filter((x) => x.inconnue), arretees: L.filter((x) => x.fini && x.avant), avantLe, n, prix, part: tout ? I / tout : 0, total: A > 0 ? face(A, I, prixT) : null };
}

// --- le loyer et son indice ---
const indexe = (x) => /\b(loyer|redevance|fonciere|logement)/.test(plat(x.nom)) && !/taxe|assurance|credit|pret\b/.test(plat(x.nom));
/** Une hausse de loyer face à l'indice des loyers. -> null, ou { t, v } : le trimestre qui donne ce montant au centime près, ou { trop: v } quand elle dépasse tous ceux connus. apres : le dernier mois à l'ancien prix ; au-delà d'un an, plusieurs hausses se cachent peut-être derrière une seule, rien n'est dit. */
export function indice(x, avant, ici, des, apres = null) {
  if (!indexe(x) || !(ici > avant) || des < "2026-01") return null; const T = LOYERS.trimestres.map(([t, , v]) => ({ t, v })), juste = T.filter((q) => Math.abs(avant * (1 + q.v / 100) - ici) <= 1); if (juste.length) return juste.at(-1);
  if (apres && apres < decaler(des, -13)) return null; const max = Math.max(...T.map((q) => q.v)); return (ici / avant - 1) * 100 > max + 0.05 ? { trop: max } : null;
}
export const estIndexe = indexe;

/** Les placements : le gain affiché partout ailleurs, moins ce que la hausse des prix a mangé depuis chaque versement. flux(p) : [{ d, m }], m < 0 pour l'argent mis.
 *  sans : les lignes dont une date manque. des : le mois où cet argent a été placé en moyenne, si la personne l'a dit ; sinon il est compté sans l'effet des prix. */
export function erosion(L, flux, plus, des = null) {
  const fin = dernier(plus), sans = [], mangeDe = (m, d) => m * (hausse(d, d > fin ? d : fin, plus) / 100); let mange = 0, depuis = null, sansDate = 0, avec = 0;
  for (const p of L) {
    const F = flux(p), reste = Math.max(0, (p.investi ?? p.mise ?? 0) - (p.recupere || 0));
    if (!F.length || F.some((f) => f.m === null || !f.d)) { if (reste) { sans.push(p.id); sansDate += reste; if (des) mange += mangeDe(reste, des); } continue; }
    avec += reste; for (const f of F) { mange -= mangeDe(f.m, f.d); if (f.m < 0 && (!depuis || f.d < depuis)) depuis = f.d; }
  }
  return { mange: Math.round(mange), depuis, sans, part: sansDate + avec ? sansDate / (sansDate + avec) : 0 };
}
/** Un livret : ce que ses intérêts laissent, une fois la hausse des prix d'un an retirée. */
export const livretReel = (valeur, taux, plus) => { const t = cumul(1, plus), r = ((1 + taux / 100) / (1 + t / 100) - 1) * 100; return { taux, prix: t, reel: r, an: Math.round((valeur * r) / 100) }; };

/** L'aiguille : de −75° (je recule) à 75° (j'avance). Elle bouge vite au début, puis de moins en moins. */
export const angle = (reel, ample = 6) => Math.round(75 * Math.tanh(reel / ample) * 10) / 10;
export const cote = (reel) => (reel > 0.25 ? "avance" : reel < -0.25 ? "recule" : "tient");
