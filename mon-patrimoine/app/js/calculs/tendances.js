// « Mes chiffres » : ce que les mois notés disent, une fois mis côte à côte. Que du calcul, l'écran est dans ecrans/mes-chiffres.js.
// Un chiffre qu'on ne connaît pas n'existe pas : ni moyenne nationale, ni estimation cachée. Deux mois ne se comparent que s'ils parlent de la même chose.
import { bilan, compteIci, depenseVue, estRepris, finDuMois, prevuVu, prevuPasNote, repartir, somme } from "./budget.js";
import { plat } from "./classement.js";
import { dansLAn, dormeurs, parMois } from "./rythme.js";
import { manques } from "./ranger.js";
import { cleAbo, lireNom } from "./abonnements.js";

const jourDans = (cle, d) => (typeof d === "string" && d.startsWith(cle) ? +d.slice(8, 10) : null), nbJours = (cle) => +finDuMois(cle).slice(8);
/** Ce qui a été mis de côté ce mois-là, moins ce qui a été repris. */
export const misDeCote = (m) => somme(m.versements || [], (v) => v.montant) - somme((m.revenus || []).filter(estRepris), (r) => r.montant);

// Ce qui a été remboursé se retire de la dépense qu'il rembourse, même notée un autre mois.
function rendus(E) {
  const R = new Map(); for (const m of Object.values(E.mois || {})) for (const d of m.depenses || []) for (const o of d.ops || []) if (o.rembourse && o.montant < 0) R.set(o.rembourse, (R.get(o.rembourse) || 0) - o.montant);
  return R;
}

// Une catégorie se suit même quand on change son nom : par son identifiant d'abord, par son nom ensuite. Le nom et le dessin montrés sont les plus récents.
function groupes(M) {
  const parId = new Map(), parNom = new Map();
  for (const m of [...M].reverse()) for (const d of m.depenses || []) { const n = plat(d.nom) || d.id, g = parId.get(d.id) || parNom.get(n) || { cle: n, nom: d.nom, icone: d.icone }; if (!parId.has(d.id)) parId.set(d.id, g); if (!parNom.has(n)) parNom.set(n, g); }
  return (d) => parId.get(d.id);
}

/** Un mois lu : { cle, encours, entier, releve, jours, entre, charges, depenses, prevu, cote, postes: [{ cle, nom, icone, v, prevu, n }], achats: [{ v, nom, poste, icone, date, jour }] }.
 *  depenses : ce qui est noté, remboursements retirés. entier : ses dépenses se comparent aux autres mois (notées ou lues depuis le début). complet : ses revenus et ses charges aussi, ce qu'un relevé seul ne dit pas.
 *  la : les catégories qui existent ce mois-là, même à 0. fixes : ses charges de tous les mois, celles d'une fois par an ou par trimestre étalées. seules : ses charges d'une seule fois. trous : les jours qu'un relevé seul ne montre pas.
 *  releve : tiré d'un relevé, sans avoir été rempli. lu : un relevé y a mis des lignes. rentre : ses revenus, une prime ou un treizième mois étalés sur l'année. */
// Un mois commencé en route est entier quand même si un relevé a rapporté ses premières lignes.
const depuisLeDebut = (m, A) => A.filter((a) => a.jour && a.date < m.partiel).length >= 10 && A.some((a) => a.jour && a.jour <= 5);
function lire(m, reel, jour, R, groupe) {
  const encours = m.cle === reel, fini = m.cle < reel, postes = new Map(), achats = [], la = new Set(), lus = Array.isArray(m.releves) ? m.releves : [], seul = fini && !m.genere && (!!m.apres || lus.length > 0), trous = seul ? manques(m, jour).flatMap((x) => x.trous) : [];
  // Il ne manque que le solde : les relevés couvrent tous les comptes, du premier au dernier jour. Ses dépenses, ses charges et ses revenus sont connus.
  const couvert = seul && lus.length > 0 && !trous.length && (m.comptes.length < 2 || m.comptes.every((c) => lus.some((r) => r.compte === c.id)));
  for (const d of m.depenses || []) {
    const g = groupe(d), k = g.cle, x = postes.get(k) || { ...g, v: 0, prevu: 0, n: 0, unefois: true }; x.v += depenseVue(d); x.prevu += prevuVu(d); if (!d.unefois) x.unefois = false; la.add(k);
    for (const o of d.ops || []) if (o.montant > 0) { const v = o.montant - (R.get(o.id) || 0); x.n++; if (v > 0) achats.push({ v, nom: o.note || g.nom, poste: g.nom, icone: g.icone, date: o.date || "", jour: jourDans(m.cle, o.date) }); }
    postes.set(k, x);
  }
  const P = [...postes.values()].filter((x) => x.v || x.prevu), b = fini && m.genere ? bilan(m, { fini: true }) : null;
  const vus = (L) => (L || []).filter((x) => compteIci(m, x, fini)), entre = somme(vus(m.revenus).filter((r) => !estRepris(r)), (r) => r.montant), charges = somme(vus(m.charges), (c) => c.montant), parAn = (r) => r.tous > 1, rentre = somme(vus(m.revenus).filter((r) => !estRepris(r) && !parAn(r)), (r) => r.montant) + somme([...vus(m.revenus).filter((r) => !estRepris(r) && parAn(r)), ...dormeurs(m, "revenus")], parMois), [seules, vives] = [true, false].map((s) => vus(m.charges).filter((c) => !!c.unefois === s));
  return { cle: m.cle, encours, releve: !m.genere && (!!m.apres || couvert), lu: (!m.genere && !!m.apres) || Object.keys(m.releves || {}).length > 0, entier: (!m.partiel || depuisLeDebut(m, achats)) && !!(m.genere || m.apres || couvert) && achats.length > 0 && !trous.length, trous, la, fixes: somme([...vives, ...dormeurs(m, "charges")], parMois), seules: somme(seules, (c) => c.montant), complet: !m.partiel && (!!m.genere || (couvert && entre > 0 && charges > 0)) && achats.length > 0, jours: encours ? +jour.slice(8, 10) : nbJours(m.cle), entre, rentre, charges, depenses: somme(P, (x) => x.v), prevu: somme(P, (x) => Math.max(x.v, x.prevu)), manque: b ? prevuPasNote(m) : 0, cote: misDeCote(m), postes: P.sort((a, z) => z.v - a.v), achats };
}
/** Les mois vécus, du plus ancien au plus récent, le mois en cours compris. Un mois préparé d'avance n'en est pas un. */
export function moisLus(E, jour) {
  const reel = jour.slice(0, 7), R = rendus(E), M = Object.values(E.mois || {}).filter((m) => m.cle <= reel && (m.genere || m.apres || (m.depenses || []).some((d) => (d.ops || []).length))).sort((a, b) => (a.cle < b.cle ? -1 : 1)), groupe = groupes(M);
  return M.map((m) => lire(m, reel, jour, R, groupe));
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

const finis = (L) => L.filter((y) => y.entier && !y.encours), dans = (y, cle) => y.postes.find((p) => p.cle === cle)?.v || 0;
/** Ce que coûte une catégorie par mois : la moyenne des mois finis depuis le premier où elle existe, un mois à 0 € compris. Une seule façon de compter, partout.
 *  { moyenne, sur (combien de mois), avec (combien où elle a coûté), cle (le premier) }, ou null quand elle n'a jamais rien coûté. */
export function habituel(L, cle) {
  const F = finis(L), i = F.findIndex((y) => y.la.has(cle)); if (i < 0) return null; const T = F.slice(i), avec = T.filter((y) => dans(y, cle) > 0).length;
  return avec ? { moyenne: Math.round(somme(T, (y) => dans(y, cle)) / T.length), sur: T.length, avec, cle: T[0].cle } : null;
}
/** Chaque catégorie du mois x, et ce qu'elle coûte d'habitude. d : l'écart, null quand rien ne se compare. sur : 1 mois se nomme, il n'est pas une habitude. */
export function postesDuMois(L, x) {
  const avant = L.filter((y) => y.cle < x.cle);
  return x.postes.filter((p) => p.v > 0).map((p) => { const H = habituel(avant, p.cle); return { ...p, moyenne: H ? H.moyenne : null, sur: H?.sur || 0, dernier: H?.cle || null, d: !H || x.encours ? null : p.v - H.moyenne }; });
}
/** Une catégorie, mois après mois : les barres de sa fiche. Un mois sans elle vaut 0. */
export const histoirePoste = (L, cle) => L.filter((y) => y.entier).map((y) => ({ cle: y.cle, encours: y.encours, v: dans(y, cle) }));

/** Deux mois côte à côte : { L: [{ cle, nom, icone, a, b, d }], sous, a, b }, de la catégorie qui a le plus bougé à celle qui n'a pas bougé. entre et charges seulement si les deux mois les connaissent. null si l'un des deux n'est pas entier. */
export function coteACote(a, b) {
  if (!a?.entier || !b?.entier || a === b) return null; const N = new Map(); for (const [y, k] of [[a, "a"], [b, "b"]]) for (const p of y.postes) { const g = N.get(p.cle) || { cle: p.cle, nom: p.nom, icone: p.icone, a: 0, b: 0 }; g[k] += p.v; N.set(p.cle, g); }
  const L = [...N.values()].filter((g) => g.a || g.b).map((g) => ({ ...g, d: g.b - g.a })).sort((x, y) => Math.abs(y.d) - Math.abs(x.d) || y.b - x.b), tout = a.complet && b.complet;
  return { L, tout, haut: [...(tout ? [["Ce qui est entré", a.entre, b.entre], ["Tes charges", a.charges, b.charges]] : []), ["Tes dépenses", a.depenses, b.depenses]].map(([nom, x, y]) => ({ nom, a: x, b: y, d: y - x })) };
}
/** À plusieurs, d'où part l'argent du mois et où il arrive, personne par personne : { P: [{ id, nom, commun, recoit, charges, depenses, sort, part }], sort, recoit }. null seul, ou tant qu'une seule personne paie. */
export function quiPaie(E, m, fini) {
  const G = E.personnes || []; if (G.length < 2 || !m) return null; const de = (c) => (m.comptes.find((y) => y.id === c) || m.comptes[0])?.personne, P = new Map(G.map((p) => [p.id, { id: p.id, nom: p.nom, commun: !!p.commun, recoit: 0, charges: 0, depenses: 0 }])), mettre = (c, k, v) => { const p = P.get(de(c)); if (p) p[k] += v; };
  for (const c of m.charges || []) if (compteIci(m, c, fini)) mettre(c.compte, "charges", c.montant || 0);
  for (const r of m.revenus || []) if (compteIci(m, r, fini) && !estRepris(r)) mettre(r.compte, "recoit", r.montant || 0);
  for (const d of m.depenses || []) for (const o of d.ops || []) if (!(d.prorata && o.avant)) mettre(o.compte ?? d.compte, "depenses", o.montant || 0);
  const L = [...P.values()].map((p) => ({ ...p, sort: p.charges + p.depenses })).filter((p) => p.sort > 0 || p.recoit > 0); if (L.filter((p) => p.sort > 0).length < 2) return null;
  const N = repartir(100, L.map((p) => Math.max(0, p.sort))); return { P: L.map((p, i) => ({ ...p, part: N[i] })), sort: somme(L, (p) => p.sort), recoit: somme(L, (p) => p.recoit) };
}

/** Les plus gros achats du mois, remboursements retirés. Les charges fixes n'en sont pas. */
export const plusGros = (x, n = 5) => [...x.achats].sort((a, b) => b.v - a.v).slice(0, n);

/** Les jours qu'on suit vraiment, dans un mois : du premier au dernier jour noté. Avant et après, personne ne sait. Un relevé, lui, dit tout le mois. */
const suivis = (x, D) => { if (!D.length) return null; if (x.lu) return [1, x.jours]; const J = D.map((a) => a.jour); return [Math.min(...J), Math.max(...J)]; };
/** Les habitudes, sur les mois donnés : combien d'achats, combien en moyenne, les jours sans dépense notée, le jour de la semaine qui coûte le plus. Il en faut assez pour que ça veuille dire quelque chose.
 *  sans : comptés du premier au dernier jour noté, suivis en tout, de du à au quand il n'y a qu'un mois. lu : une banque a daté des lignes, et elle date souvent le week-end au lundi. */
export function habitudes(L) {
  const M = L.filter((x) => x.entier), A = M.flatMap((x) => x.achats), D = A.filter((a) => a.jour); if (A.length < 5) return null;
  const P = M.map((x) => suivis(x, x.achats.filter((a) => a.jour))), long = (p) => (p ? p[1] - p[0] + 1 : 0), total = somme(A, (a) => a.v);
  // Par jour : tout le mois quand il est suivi du début à la fin, sinon ses jours suivis seulement.
  const jours = somme(M, (x) => { const i = M.indexOf(x), p = P[i]; return p && (p[0] > 5 || x.jours - p[1] >= 5) ? long(p) : x.jours; }), nb = somme(P, long), pleins = new Set(D.map((a) => a.date)).size, S = Array.from({ length: 7 }, () => ({ v: 0, n: 0 }));
  for (const a of D) { const s = S[(new Date(`${a.date}T12:00:00`).getDay() + 6) % 7]; s.v += a.v; s.n++; }
  const top = S.reduce((a, s, i) => (s.v > S[a].v ? i : a), 0), assez = D.length >= 12 && nb >= 14 && D.length === A.length;
  return { n: A.length, moyen: Math.round(total / A.length), total, jours, parJour: Math.round(total / jours), sans: D.length === A.length ? Math.max(0, nb - pleins) : null, suivis: nb, ...(M.length === 1 && P[0] ? { du: P[0][0], au: P[0][1] } : {}), semaine: assez ? S : null, top: assez ? top : null, lu: M.some((x) => x.lu) };
}

/** Ce que coûte une catégorie en un an. À partir de 12 mois finis, ce qui est vraiment sorti (vrai: true). Avant, la moyenne douze fois, dès 3 mois ; ce qui n'a coûté qu'une fois n'y est pas : des vacances d'été ne reviennent pas chaque mois. */
export function enUnAn(L) {
  const F = finis(L), vrai = F.length >= 12, T = vrai ? F.slice(-12) : F; if (F.length < 3) return [];
  const N = new Map(T.flatMap((y) => y.postes.filter((p) => p.v > 0)).map((p) => [p.cle, p]));
  return [...N.values()].map((p) => { const H = habituel(T, p.cle), an = vrai ? somme(T, (y) => dans(y, p.cle)) : H.moyenne * 12; return { cle: p.cle, nom: p.nom, icone: p.icone, mois: vrai ? Math.round(an / 12) : H.moyenne, an, sur: vrai ? 12 : H.sur, avec: H.avec, vrai, seul: p.unefois }; }).filter((u) => u.an > 0 && (vrai || (!u.seul && u.avec > 1 && u.sur >= 3))).map(({ seul, ...u }) => u).sort((a, b) => b.an - a.an);
}

const sorti = (y) => (y.encours ? y.prevu : y.depenses + y.manque);
/** Un mois normal : la moyenne des derniers mois finis et complets (6 au plus), avec les factures rares étalées. Avant 3 mois, { encore } dit combien il en manque.
 *  { n, entre, charges, depenses, manque, reste, bas, haut } : bas et haut disent si les rentrées changent beaucoup. */
export function moisNormal(L, { min = 3, max = 6 } = {}) {
  const T = finis(L).filter((x) => x.complet && x.entre > 0).slice(-max); if (T.length < min) return { encore: min - T.length, n: T.length };
  const moy = (f) => Math.round(somme(T, f) / T.length), entre = moy((x) => x.rentre), charges = T.at(-1).fixes + moy((x) => x.seules), depenses = moy(sorti), R = T.map((x) => x.entre);
  return { n: T.length, entre, charges, depenses, manque: moy((x) => x.manque), reste: entre - charges - depenses, bas: Math.min(...R), haut: Math.max(...R) };
}
/** Les charges fixes d'un mois, chacune ramenée au mois et à l'an, de la plus grosse à la plus petite : { L: [{ id, nom, icone, mois, an, tous }], mois, an, part }. part : combien sur 100 € qui entrent, null sans revenu sûr. Le total est celui du mois lu. */
export function chargesFixes(m, x) {
  if (!(m?.genere || (x?.releve && x.complet)) || !x?.fixes) return null; const fini = !x.encours, L = [...(m.charges || []).filter((c) => !c.unefois && compteIci(m, c, fini)), ...dormeurs(m, "charges")].filter((c) => c.montant > 0).map((c) => ({ id: c.id, nom: c.nom, icone: c.icone, mois: parMois(c), an: c.retour ? dansLAn(c) : Math.round((c.montant * 12) / (c.tous || 1)), tous: c.tous || 0 })).sort((a, b) => b.an - a.an);
  return L.length < 2 ? null : { L, mois: x.fixes, an: somme(L, (c) => c.an), part: x.complet && x.rentre > 0 ? Math.round((x.fixes / x.rentre) * 100) : null };
}
/** Les records, sur les mois finis qui se comparent : { n, leger, charge, gros, calme }. Rien avant 3 mois. calme : le plus long moment sans rien noter, dans un mois bien suivi, seulement quand c'est la personne qui note, car une banque date ses achats du week-end au lundi. */
// Le mois le plus léger est un mois où l'on a noté comme d'habitude : cesser de noter n'est pas dépenser moins.
export function records(L) {
  const F = finis(L); if (F.length < 3) return null; const T = [...F].sort((a, b) => a.depenses - b.depenses), nb = F.map((x) => x.achats.length).sort((a, b) => a - b)[Math.floor(F.length / 2)], S = T.find((x) => x.achats.length * 2 >= nb), A = F.flatMap((x) => x.achats).sort((a, b) => b.v - a.v); let calme = null;
  for (const x of F.filter((y) => !y.lu)) { const J = [...new Set(x.achats.filter((a) => a.jour).map((a) => a.jour))].sort((a, b) => a - b); if (J.length < 8) continue; for (let i = 1; i < J.length; i++) { const n = J[i] - J[i - 1] - 1; if (n > (calme?.n ?? 1)) calme = { n, du: J[i - 1] + 1, au: J[i] - 1, cle: x.cle }; } }
  return { n: F.length, leger: S && S !== T.at(-1) ? { cle: S.cle, v: S.depenses } : null, charge: { cle: T.at(-1).cle, v: T.at(-1).depenses }, gros: A[0] || null, calme };
}
/** Ce qui rentre quand ça change d'un mois à l'autre (intérim, pourboires, heures en plus) : la moyenne, le plus petit et le plus gros mois fini. null si les rentrées se ressemblent, ou avant deux mois. */
export function rentrees(L) {
  const F = finis(L).filter((x) => x.entre > 0).slice(-12); if (F.length < 2) return null; const T = [...F].sort((a, b) => a.entre - b.entre), bas = T[0], haut = T.at(-1); if (haut.entre - bas.entre < haut.entre * 0.1) return null;
  return { n: F.length, moyenne: Math.round(somme(F, (x) => x.entre) / F.length), bas: { cle: bas.cle, v: bas.entre }, haut: { cle: haut.cle, v: haut.entre } };
}
/** Combien de jours de vie courante tiennent dans une somme, comptés sur un mois normal : une taxe payée une fois par an ne pèse que son douzième. Avant 3 mois finis, sur le dernier connu. null quand on ne sait pas. */
export function joursDevant(L, somme0) {
  const F = finis(L), x = F.at(-1) || [...L].reverse().find((y) => y.entier); if (!x || !(somme0 > 0)) return null; const T = F.slice(-6), moy = (f) => somme(T, f) / T.length;
  const jour = T.length >= 3 ? (x.fixes + moy((y) => y.seules) + moy(sorti)) / 30.44 : (x.fixes + sorti(x)) / nbJours(x.cle); return jour > 0 ? { jours: Math.floor(somme0 / jour), jour: Math.round(jour), cle: x.cle } : null;
}

const lundi = (d) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return jourLa(x); }, jourLa = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`, plusJours = (d, n) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return jourLa(x); };
/** Les dernières semaines, du lundi au dimanche : { S: [{ du, au, v, n, pleine }], moyenne (semaines pleines, dès 3), lu }. null avant deux semaines.
 *  Rien avant la première dépense datée, rien dans un mois qui ne se connaît qu'à moitié. Une semaine que personne n'a encore finie, ou que le relevé coupe, n'est pas pleine. */
export function semaines(L, jour, n = 6) {
  const A = L.flatMap((x) => x.achats.filter((a) => a.jour)).sort((a, b) => (a.date < b.date ? -1 : 1)); if (A.length < 5) return null;
  const flous = new Set(L.filter((x) => !x.entier && !x.encours).map((x) => x.cle)), connus = new Set(L.map((x) => x.cle)), lu = L.at(-1).lu, debut = A[0].date, fin = lu ? A.at(-1).date : jour, S = [];
  for (let d = lundi(fin); S.length < n && plusJours(d, 6) >= debut; d = plusJours(d, -7)) { const au = plusJours(d, 6), trou = [d, au].some((x) => x <= fin && (flous.has(x.slice(0, 7)) || !connus.has(x.slice(0, 7)))); if (trou && !(debut >= d && debut <= au)) break; const T = A.filter((a) => a.date >= d && a.date <= au); S.unshift({ du: d, au, v: somme(T, (a) => a.v), n: T.length, pleine: !trou && au <= fin && d >= debut }); if (trou) break; }
  const P = S.filter((x) => x.pleine); return S.length < 2 || !P.length ? null : { S, moyenne: P.length >= 3 ? Math.round(somme(P, (x) => x.v) / P.length) : null, lu: L.some((x) => x.lu) };
}

/** Là où on retourne : [{ nom, n, v, moyen }], sur les n derniers mois entiers, dès 3 passages. « Lidl » et « Lidl Villeurbanne » sont un seul endroit. Seuls les noms reconnus comptent. */
export function endroits(L, combien = 3) {
  const M = L.filter((x) => x.entier).slice(-combien), G = new Map();
  for (const x of M) for (const a of x.achats) { if (!a.nom || a.nom === a.poste) continue; const l = lireNom(a.nom, a.v); if (!l?.nom || !l.sur || l.cat === "retrait") continue; const k = cleAbo(l.nom), g = G.get(k) || { k, nom: l.nom, cat: l.cat, n: 0, v: 0 }; g.n++; g.v += a.v; G.set(k, g); }
  const R = []; for (const g of [...G.values()].sort((a, b) => a.k.length - b.k.length)) { const p = R.find((r) => r.cat === g.cat && r.k.length >= 4 && g.k.startsWith(`${r.k}-`)); if (p) { p.n += g.n; p.v += g.v; } else R.push({ ...g }); }
  return { mois: M.length, L: R.filter((g) => g.n >= 3).map((g) => ({ nom: g.nom, n: g.n, v: g.v, moyen: Math.round(g.v / g.n) })).sort((a, b) => b.n - a.n || b.v - a.v).slice(0, 5) };
}

/** Sur quoi cet argent est allé, des mois « cles » : [{ nom, v }], du plus gros au plus petit. nom vide : elle ne l'a pas écrit. Un retrait se retire de sa ligne quand elle l'a nommé. */
export function parLivret(E, cles) {
  const T = new Map(), plus = (nom, v) => { const k = plat(nom), x = T.get(k) || { nom: nom || "", v: 0 }; x.v += v; T.set(k, x); };
  for (const c of cles) { const m = E.mois[c]; for (const v of m?.versements || []) plus((v.nom || v.sorte || "").trim(), v.montant || 0); for (const r of (m?.revenus || []).filter(estRepris)) plus("Repris", -(r.montant || 0)); }
  return [...T.values()].filter((x) => x.v).sort((a, b) => b.v - a.v);
}
/** Ce qui a été mis de côté, mois par mois : { L: [{ cle, encours, v, part }], moyenne (mois finis), depuis (depuis janvier) }. Vide tant que deux mois n'ont rien dit. part : sur 100 € entrés, quand les rentrées sont sûres. */
export function misParMois(L, jour, n = 12) {
  // Un mois dont on ne sait rien, ni dépense ni versement, n'est pas un mois à 0 € : il ne compte pas.
  const T = L.filter((x) => x.achats.length || x.cote).slice(-n); if (T.filter((x) => x.cote).length < 2) return null; const D = T.slice(T.findIndex((x) => x.cote)), F = D.filter((x) => !x.encours), S = F.filter((x) => x.complet && x.entre > 0);
  return { L: D.map((x) => ({ cle: x.cle, encours: x.encours, v: x.cote, part: x.cote > 0 ? surCent(x, { cote: true })?.cote ?? null : null })), moyenne: F.length ? Math.round(somme(F, (x) => x.cote) / F.length) : null, sur100: S.length > 1 && somme(S, (x) => x.cote) > 0 ? Math.round((somme(S, (x) => x.cote) / somme(S, (x) => x.entre)) * 100) : null, depuis: somme(L.filter((x) => x.cle.startsWith(jour.slice(0, 4))), (x) => x.cote) };
}
