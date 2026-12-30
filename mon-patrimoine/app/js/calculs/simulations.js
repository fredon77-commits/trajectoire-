import { classeDe } from "./patrimoine.js";
// Simulations en euros (nombres simples). Rendement supposé constant : un ordre de grandeur, jamais une promesse.
export const tauxMensuel = (annuel) => Math.expm1(Math.log1p(Math.min(100, Math.max(-99, annuel)) / 100) / 12);
// Intérêts gagnés sur un placement à plafond : une fois le plafond de versements atteint, on n'ajoute plus rien.
export const gainPlafonne = ({ versement, mensuel, taux, annees, plafond }) => {
  const n = annees * 12, max = plafond || Infinity;
  if (!mensuel) { const x = Math.min(versement, max); return capitaliser(x, 0, taux, n) - x; }
  if (!versement) return 0;
  const pleins = Math.min(n, Math.floor(max / versement)), solde = pleins < n ? Math.min(versement, max - pleins * versement) : 0;
  let v = capitaliser(0, versement, taux, pleins); if (pleins < n) v = capitaliser(capitaliser(v, solde, taux, 1), 0, taux, n - pleins - 1);
  return v - pleins * versement - solde;
};
export const capitaliser = (capital, versement, taux, mois) => {
  const r = tauxMensuel(taux);
  if (Math.abs(r) < 1e-12) return capital + versement * mois;
  const g = (1 + r) ** mois;
  return capital * g + (versement * (g - 1)) / r;
};

export function projection({ capital, versement, annees, taux, frais = 0, hausse = 0 }) {
  const n = Math.round(annees), r = tauxMensuel(taux), f = 1 - (1 - frais / 100) ** (1 / 12);
  let v = capital, verse = capital, c = versement, preleve = 0;
  const points = [{ an: 0, valeur: v, verse }];
  for (let m = 1; m <= n * 12; m++) {
    if (m > 1 && m % 12 === 1) c *= 1 + hausse / 100;
    v *= 1 + r; const x = v * f; v -= x; preleve += x; v += c; verse += c;
    if (m % 12 === 0) points.push({ an: m / 12, valeur: v, verse });
  }
  return { final: v, verse, gain: v - verse, frais: preleve, points };
}

export function objectif({ cible, capital, versement, annees, taux }) {
  const n = Math.round(annees) * 12;
  const necessaire = n ? Math.max(0, (cible - capitaliser(capital, 0, taux, n)) / capitaliser(0, 1, taux, n)) : Math.max(0, cible - capital);
  let mois = null;
  for (let m = 0; m <= 720; m++) if (capitaliser(capital, versement, taux, m) >= cible) { mois = m; break; }
  return { necessaire, mois, aEcheance: capitaliser(capital, versement, taux, n) };
}

// Le rendement par an qu'il faudrait pour arriver à la somme à temps. 0 : les versements suffisent. null : plus de 100 % par an.
export function rendementVoulu({ cible, capital, versement, annees }) {
  const n = Math.round(annees) * 12, a = (t) => capitaliser(capital, versement, t, n); if (a(0) >= cible) return 0; if (!(a(100) >= cible)) return null;
  let bas = 0, haut = 100; for (let i = 0; i < 60; i++) { const x = (bas + haut) / 2; if (a(x) < cible) bas = x; else haut = x; } return haut;
}

// Un retrait par mois qui suit les prix une fois par an. mois : quand il n'y a plus rien, null après cent ans. mise, taxe : comme dans revenu.js, pour l'impôt de chaque année.
export function retraits({ capital, retrait, taux, inflation, mise = capital, taxe = () => 0 }) {
  const g = 1 + tauxMensuel(taux), ans = [{ an: 0, valeur: capital, retire: 0, impot: 0 }]; let mis = mise, a = null, impot = 0, an1 = null; const solder = () => { const t = Math.max(0, taxe({ retrait: a.r, valeur: a.b, verse: a.mis, mois: a.m })); impot += t; an1 ??= { retire: a.r, mois: a.n, impot: t }; a = null; }; let b = capital, w = retrait, retire = 0, mois = null;
  for (let m = 1; m <= 1200; m++) { if (m > 1 && m % 12 === 1) w *= 1 + inflation / 100; b *= g; a ??= { r: 0, n: 0, b, mis, m: m - 1 }; const t = Math.min(w, b); mis -= b > 0 ? (t * mis) / b : 0; b -= t; retire += t; a.r += t; a.n++; if (b <= 0.005) { b = 0; mois = m; } if (m % 12 === 0 || mois) { solder(); ans.push({ an: m / 12, valeur: b, retire, impot }); } if (mois) break; }
  return { mois, ans, an1, apres: retrait * (1 + inflation / 100) };
}

// Un versement partagé pour se rapprocher des parts voulues par la personne, sans rien vendre. L : [{ valeur, part }], les parts sont ramenées à 100 %.
export function rapprocher(L, versement) {
  const tout = L.reduce((t, x) => t + x.valeur, 0) + versement, S = L.reduce((t, x) => t + x.part, 0); if (!(S > 0) || !(tout > 0)) return null;
  const manque = L.map((x) => Math.max(0, (tout * x.part) / S - x.valeur)), M = manque.reduce((t, x) => t + x, 0);
  return L.map((x, i) => { const plus = M > 0 ? (versement * manque[i]) / M : 0; return { ...x, voulue: (x.part / S) * 100, plus, apres: ((x.valeur + plus) / tout) * 100 }; });
}

export function credit({ montant, annees, taux, assurance = 0 }) {
  const n = Math.round(annees * 12), r = taux / 100 / 12;
  const hors = r ? (montant * r) / (1 - (1 + r) ** -n) : montant / n, ass = (montant * assurance) / 100 / 12;
  return { mensualite: hors + ass, interets: hors * n - montant, assurance: ass * n, total: (hors + ass) * n };
}

// Une valeur tapée hors limites est ramenée dedans, et on dit laquelle.
export function borner(v, { min, max, unite }) {
  const mot = (n) => `${n.toLocaleString("fr-FR")}\u00a0${unite === "ans" && n < 2 ? "an" : unite}`;
  return v < min ? { v: min, limite: `${mot(min)} au moins` } : v > max ? { v: max, limite: `${mot(max)} au plus` } : { v, limite: "" };
}

// Taux d'effort, tous crédits compris (euros par mois). ok jusqu'à la limite des banques, alerte juste au-dessus, rouge au-delà.
export function effort({ mensualite, revenus, credits = 0, max = 35 }) {
  if (!(revenus > 0)) return null;
  const total = ((mensualite + credits) / revenus) * 100;
  return { seul: (mensualite / revenus) * 100, total, reste: revenus - credits - mensualite, ton: total <= max + 1e-9 ? "ok" : total <= max + 5 ? "alerte" : "rouge" };
}
const sorte = (t) => (/immo|maison|appart|logement/.test(t) ? "immo" : /auto|voiture|loa\b|lld\b|leasing/.test(t) ? "auto" : /etudi/.test(t) ? "etudiant" : /conso|renouvelable|revolving/.test(t) ? "conso" : "");
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Les mensualités du patrimoine, complétées par les charges fixes qui ressemblent à un crédit et n'y sont pas déjà. Montants en centimes.
export function creditsConnus(actifs, charges) {
  const dettes = actifs.filter((a) => classeDe(a).dette), D = dettes.filter((a) => a.mensualite > 0).map((a) => ({ id: a.id, nom: a.nom, montant: a.mensualite, sorte: sorte(plat(a.classe)) }));
  const C = charges.filter((c) => c.montant > 0 && !/assurance/.test(plat(c.nom)) && /\bcredit|\bpret\b|\bemprunt|\bloa\b|\blld\b|leasing/.test(plat(c.nom))).map((c) => ({ id: c.id, nom: c.nom, montant: c.montant, sorte: sorte(plat(c.nom)) }));
  const deja = (c) => D.some((d) => (d.sorte && d.sorte === c.sorte) || Math.abs(d.montant - c.montant) <= d.montant * 0.02), plus = C.filter((c) => !deja(c)), credits = [...D, ...plus].map(({ sorte: _, ...x }) => x);
  const inconnus = dettes.filter((a) => a.valeur > 0 && !(a.mensualite > 0) && !["decouvert", "impots-dus", "pret-familial"].includes(a.classe) && !plus.some((c) => c.sorte && c.sorte === sorte(plat(a.classe)))).map((a) => a.nom);
  return { credits, loyers: charges.filter((c) => c.montant > 0 && /\bloyer\b/.test(plat(c.nom)) && !/percu/.test(plat(c.nom))).map(({ id, nom, montant }) => ({ id, nom, montant })), inconnus };
}
