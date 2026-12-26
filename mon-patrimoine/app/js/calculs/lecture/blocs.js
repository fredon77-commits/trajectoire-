// Deuxième lecture d'un PDF, quand la première ne suffit pas : on part des dates et des montants, pas des titres.
import { montant, morceaux, moisDe } from "./nombres.js";
import { roles, ligneSolde } from "./mots.js";
import { sansAccents } from "./texte.js";
const joindre = (l) => l.C.map((c) => c.s).join(" "), recouvre = (a, b) => a.x < b.x1 + 3 && a.x1 > b.x - 3;
export const estMontant = (s) => /[.,]\d{2,3}\D{0,6}$/.test(s) && s.length < 30 && !!montant(s) && !morceaux(s)?.iso && !/^\d{2}\.\d{2}\.\d{2,4}$/.test(s.trim());

// Deux colonnes trop proches se collent (« commande 24.12.2026 », « 1.049,94 C »). Les bords communs à beaucoup de lignes disent où couper.
const SENS = /^(?:[DC]|D[BRT]|C[RT]|[-+])$/, SEMAINE = /^(?:lun|mar|mer|jeu|ven|sam|dim|mon|tue|wed|thu|fri|sat|sun|mon|die|mit|don|fre|son|mie|jue|vie|sab|dom|gio|seg|ter|qua|qui|sex|maa|din|woe|don|vri|zat|zon)/;
// Une date et rien d'autre : « CARTE 14/10 » est un libellé.
const pure = (s) => (s.match(/\p{L}+/gu) || []).every((w) => w.length < 3 || !!moisDe(w) || SEMAINE.test(sansAccents(w)));
export const AN = /^(?:19|20)\d{2}$/; const estDate = (s) => s.length < 34 && !!morceaux(s) && !/^\d{1,4}$/.test(s.trim()) && pure(s);
const bords = (V, tol = 1.4) => { const G = []; for (const v of [...V].sort((a, b) => a - b)) { const g = G.at(-1); if (g && v - g.b < tol) { g.b = v; g.n++; } else G.push({ a: v, b: v, n: 1 }); } return G; };
export function recouper(P) {
  const L = P.flat(), n = L.filter((l) => l.C.some((c) => estMontant(c.s) || c.I.some((m) => estMontant(m.s.trim())))).length, assez = Math.max(3, n * 0.12);
  const forts = (V) => bords(V).filter((g) => g.n >= assez), dedans = (test) => L.flatMap((l) => l.C.flatMap((c) => c.I.slice(1).filter((m, i) => m.x - c.I[i].x1 > 0.3 * m.h && test(m.s.trim(), c.I[i].s.trim())).map((m) => m.x))), gauches = [...forts([...L.flatMap((l) => l.C.map((c) => c.x)), ...dedans((m, p) => estMontant(p) || estDate(p))]), ...bords(dedans((m) => estDate(m))).filter((g) => g.n >= Math.max(3, n * 0.45))], droits = forts(L.flatMap((l) => l.C.flatMap((c) => c.I.filter((m) => estMontant(m.s.trim())).map((m) => m.x1))));
  const sur = (G, v) => G.some((g) => v > g.a - 1.5 && v < g.b + 1.5), role = (s) => (roles(s)[0]?.note || 0) >= 100;
  // « ENTRÉE D'ARGENT SORTIE D'ARGENT » écrit d'un seul tenant : deux titres de montants connus, qu'on sépare là où commence la colonne.
  const exact = (s) => { const r = roles(s)[0]; return r?.note >= 200 && "m-+s".includes(r.role) ? r.role : null; }, coupe2 = (s) => { let bon = null; for (let k = 4; k < s.length - 3; k++) { const g = s.slice(0, k).trim(), d = s.slice(k).trim(), a = exact(g), b = a && (exact(d) || (d.length > 8 && coupe2(d) && "x")); if (a && b && a !== b && !/^\P{L}/u.test(d)) { bon = [g, d, k / s.length]; if (/\s$/.test(s.slice(0, k))) break; } } return bon; }, tenant = (c) => {
    if (c.s.length < 9 || c.s.length > 80 || /\d/.test(c.s) || exact(c.s)) return [c]; const bon = coupe2(c.s);
    if (!bon) return [c]; const vers = c.x + (c.x1 - c.x) * bon[2], x = gauches.map((g) => g.a).filter((v) => Math.abs(v - vers) < 16).sort((a, b) => Math.abs(a - vers) - Math.abs(b - vers))[0] ?? vers; return [{ x: c.x, x1: x - 1, s: bon[0], I: [{ ...c.I[0], x1: x - 1, s: bon[0] }] }, { x, x1: c.x1, s: bon[1], I: [{ ...c.I[0], x, x1: c.x1, s: bon[1] }] }].flatMap((m, i) => (i ? tenant(m) : [m])); };
  for (const l of L) l.C = l.C.flatMap(tenant).flatMap((c) => {
    if (c.I.length < 2) return [c]; const R = [[c.I[0]]], dit = (X) => X.map((m, i) => (i && m.x - X[i - 1].x1 > 0.12 * m.h && !/\s$/.test(X[i - 1].s) && !/^\s/.test(m.s) ? " " : "") + m.s).join("").replace(/\s+/g, " ").trim();
    c.I.slice(1).forEach((m, j) => { const p = c.I[j], ecart = m.x - p.x1, gche = dit(R.at(-1)), drte = dit(c.I.slice(j + 1)), un = m.s.trim(), typ = (s) => estMontant(s) || estDate(s) || SENS.test(s) || AN.test(s); let coupe = false; if (ecart < 0.45 * m.h && /(?:^|[\s+-])\d{1,3}\s*$/.test(gche) && /^\s*\d{3}(?:[ .,\u202f]|$)/.test(m.s)) { R.at(-1).push(m); return; } // « 1 » « 468,88 » : un seul nombre
      if (ecart > 0.1 * m.h || /\s$/.test(p.s) || /^\s/.test(m.s)) { if (sur(gauches, m.x) && (typ(un) || typ(drte) || typ(gche))) coupe = true; else if (estMontant(un) && sur(droits, m.x1) && !/^[-+]$/.test(gche)) coupe = true; else if (estMontant(p.s.trim()) && sur(droits, p.x1) && ecart > 0.3 * m.h && !/^(?:\p{Sc}|[A-Z]{3})$/u.test(un)) coupe = true; }
      if (!coupe && !/\d/.test(c.s) && role(gche) && role(drte) && (sur(gauches, m.x) || sur(droits, p.x1))) coupe = true; // deux titres qui se touchent
      if (coupe && !(estDate(`${gche} ${drte}`) && !estDate(drte))) R.push([m]); else R.at(-1).push(m); });
    return R.length < 2 ? [c] : R.map((X) => ({ x: X[0].x, x1: Math.max(...X.map((m) => m.x1)), s: dit(X), I: X })).filter((x) => x.s);
  });
  return P;
}

// « 02 déc. » au-dessus de « 2026 », ou « 02 », « déc. », « 2026 » l'un sous l'autre : une seule date, posée sur la ligne de son montant.
const JOUR = /^(?:\p{L}{2,9}\.?,? )?\d{1,2}(?:er)?\.?$/u, estMois = (s) => /^\p{L}{3,10}\.?$/u.test(s) && !!morceaux(`1 ${s} 2026`);
const jourMois = (s) => /^(?:\p{L}{2,9}\.?,? )?\d{1,2}(?:er)?\.? ?\p{L}{3,10}\.?$/u.test(s) ? !!morceaux(`${s} 2026`) : /^\d{1,2}[./-]\d{1,2}[./-]?$/.test(s);
export function dater(L) {
  let n = 0;
  for (let i = 0; i < L.length - 1; i++) for (let a = 0; a < L[i].C.length; a++) {
    const c = L[i].C[a], pres = (k, d) => L[k] && L[k].y - L[d].y < 2.1 * Math.max(L[k].h, L[d].h), chercher = (k0, test) => { for (let k = k0 + 1; k < k0 + 4 && pres(k, k0); k++) { const x = L[k].C.find((y) => recouvre(c, y) && Math.abs(y.x - c.x) < 14); if (x) return test(x.s) ? [k, x] : null; } return null; };
    let pile = null; if (jourMois(c.s)) { const b = chercher(i, (s) => AN.test(s)); if (b) pile = [[i, c], b]; } else if (JOUR.test(c.s)) { const b = chercher(i, (s) => estMois(s) || (/^\p{L}{3,10}\.? \d{4}$/u.test(s) && !!morceaux(`1 ${s}`))); if (b && /\d{4}$/.test(b[1].s)) pile = [[i, c], b]; else if (b) { const d = chercher(b[0], (s) => AN.test(s)); if (d) pile = [[i, c], b, d]; } }
    if (!pile) continue; const texte = pile.map((x) => x[1].s).join(/[./-]$/.test(c.s) ? "" : /^\d{1,2}[./-]\d{1,2}$/.test(c.s) ? c.s.match(/[./-]/)[0] : " "); if (!morceaux(texte)?.iso && morceaux(texte)?.p?.length !== 3) continue;
    const de = pile[0][0], a2 = pile.at(-1)[0], centre = (L[de].y + L[a2].y) / 2, h = L[de].h, L2 = []; for (let k = Math.max(0, de - 2); k <= Math.min(L.length - 1, a2 + 2); k++) if (L[k].y > L[de].y - 1.6 * h && L[k].y < L[a2].y + 1.6 * h && L[k].C.some((x) => estMontant(x.s))) L2.push(k);
    const cible = L2.sort((p, q) => Math.abs(L[p].y - centre) - Math.abs(L[q].y - centre))[0] ?? de; for (const [k, x] of pile) L[k].C.splice(L[k].C.indexOf(x), 1);
    L[cible].C.push({ x: Math.min(...pile.map((p) => p[1].x)), x1: Math.max(...pile.map((p) => p[1].x1)), s: texte }); L[cible].C.sort((p, q) => p.x - q.x); n++; a = -1;
  }
  // Le signe « € » passé à la ligne sous son montant : on le recolle.
  for (let i = 0; i < L.length - 1; i++) for (const c of [...L[i].C]) if (estMontant(c.s) && !/\p{Sc}|[A-Z]{3}/u.test(c.s)) for (let q = i + 1; q < i + 4 && L[q] && L[q].y - L[i].y < 1.8 * L[i].h; q++) { const k = L[q].C.findIndex((x) => /^(?:\p{Sc}|EUR|CHF)$/u.test(x.s) && recouvre(c, x)); if (k >= 0) { c.s += ` ${L[q].C[k].s}`; L[q].C.splice(k, 1); n++; break; } }
  return n ? L.filter((l) => l.C.length) : L;
}

// En-tête et pied de page : le même texte, à la même hauteur, sur plusieurs pages. Il ne doit pas se coller au nom de la dernière opération. Les titres de colonnes restent.
export function sansReperes(P) {
  if (P.length < 2) return P; const cleL = (l) => `${Math.round(l.y / 4)}|${joindre(l).replace(/\d+/g, "9").toLowerCase()}`, V = new Map();
  P.forEach((L, p) => { for (const l of L) { const k = cleL(l); (V.get(k) ?? V.set(k, new Set()).get(k)).add(p); } });
  const titre = (l) => l.C.filter((c) => (roles(c.s)[0]?.note || 0) >= 150).length > 1, op = (l) => l.C.some((c) => estMontant(c.s)) && l.C.some((c) => dateDe(c));
  return P.map((L, p) => (p ? L.filter((l) => V.get(cleL(l)).size < 2 || titre(l) || op(l)) : L.filter((l, i) => V.get(cleL(l)).size < 2 || titre(l) || op(l) || i < L.length / 2)));
}
// Lignes centrées : le montant est au milieu de la hauteur, le début du libellé dépasse donc au-dessus de lui. On remonte ce début dans la bonne opération.
export function recentrer(P) {
  const op = (l) => l.C.some((c) => estMontant(c.s)) && l.C.some((c) => dateDe(c)), texte = (l) => !l.C.some((c) => estMontant(c.s) || dateDe(c)) && l.C.length < 4;
  let n = 0; for (const L of P) for (let i = 0; i + 1 < L.length; i++) if (texte(L[i]) && op(L[i + 1]) && L[i + 1].y - L[i].y < 0.8 * L[i].h) n++; if (n < 2) return P;
  return P.map((L) => { const R = []; let i = 0; while (i < L.length) {
    if (!texte(L[i])) { R.push(L[i++]); continue; } let j = i; while (j < L.length && texte(L[j])) j++; if (j >= L.length || !op(L[j])) { while (i < j) R.push(L[i++]); continue; }
    const pas = []; for (let k = i; k <= j; k++) pas.push(k ? L[k].y - L[k - 1].y : 1e9); const max = Math.max(...pas), ou = pas.lastIndexOf(max), dernier = pas.at(-1); let de = j; if (max > 1.2 * dernier && dernier < 1.6 * L[j].h) de = i + ou; if (L[j].y - (L[de]?.y ?? 0) > 6 * L[j].h) de = j;
    for (let k = i; k < de; k++) R.push(L[k]); const B = L[j]; for (let k = j - 1; k >= de; k--) for (const c of [...L[k].C].reverse()) { const v = B.C.filter((x) => !estMontant(x.s) && !dateDe(x) && Math.abs(x.x - c.x) < 14).sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0]; if (v) { v.s = `${c.s} ${v.s}`; v.x = Math.min(v.x, c.x); v.x1 = Math.max(v.x1, c.x1); } else B.C.push({ ...c }); }
    B.C.sort((a, b) => a.x - b.x); R.push(B); i = j + 1; } return R; });
}

// Le jour écrit une fois, puis ses opérations : « Mardi 2 décembre 2026 », avec parfois le total du jour à droite.
const dateDe = (c) => { const d = c.s.length < 34 && !estMontant(c.s) && pure(c.s) && morceaux(c.s); return d && (d.iso || d.p || d.jm) && !AN.test(c.s) && !/^\d{1,2}[.,]\d{2}$/.test(c.s) ? c : null; };
const TOTAL = /^(?:sous[- ])?(?:total|totaux|summe|gesamt|suma|totale)\b/;
const horsOp = (t) => ligneSolde(t) || TOTAL.test(sansAccents(t).trim());
export function enBlocs(P) {
  const pages = P.map((L) => L.map((l) => ({ y: l.y, h: l.h, C: l.C, mt: l.C.filter((c) => estMontant(c.s)), dt: l.C.filter(dateDe) })));
  // Les titres : une ligne, ou deux ou trois lignes serrées (« ENTRÉE » au-dessus de « D'ARGENT »), avec un titre de montant et un titre de date ou de texte, sans chiffres.
  const sobre = (l) => l && !l.mt.length && !l.dt.length && l.C.length < 13 && l.C.every((c) => c.s.length < 34 && !/\d{2}/.test(c.s)), empiler = (X) => { const C = X[0].C.map((c) => ({ ...c })); for (const l of X.slice(1)) for (const c of l.C) { const t = C.filter((k) => recouvre(k, c)).sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0]; if (t) { t.s += ` ${c.s}`; t.x = Math.min(t.x, c.x); t.x1 = Math.max(t.x1, c.x1); } else C.push({ ...c }); } return C.sort((a, b) => a.x - b.x); };
  // Un relevé peut porter plusieurs tableaux (résumé, opérations, fonds) : on garde celui qui a le plus d'opérations datées, et on dit ce qu'on laisse.
  const SUITE = /^(?:(?:d['\u2019])?operations?|(?:de )?valeur|debitee?s?|creditee?s?|d['\u2019]argent|comptable|\(?(?:en )?(?:eur|euros?|\u20ac)\)?)$/, complement = (l) => l.C.every((c) => SUITE.test(sansAccents(c.s).trim()));
  const tables = []; pages.forEach((L, p) => { for (let i = 0; i < L.length; i++) { let bon = null; for (let k = 1; (k === 1 || L[i].C.length > 1) && k < 4 && i + k <= L.length && sobre(L[i + k - 1]) && (k === 1 || L[i + k - 1].y - L[i + k - 2].y < 1.9 * L[i].h); k++) {
    const X = L.slice(i, i + k), R = empiler(X).map((c) => ({ ...c, role: roles(c.s)[0]?.note >= 60 ? roles(c.s)[0].role : "?" })), S = new Set(R.map((c) => c.role)), n = R.filter((c) => c.role !== "?").length + S.size / 2 + X.slice(1).filter(complement).length * 0.4 - (k - 1) * 0.1; if (R.length < 2 || !["m", "-", "+", "n"].some((r) => S.has(r)) || !["d", "v", "l", "t", "b"].some((r) => S.has(r)) || (S.has("s") && !S.has("d") && !S.has("l")) || n <= (bon?.n || 0)) continue; bon = { p, i, X, R, n, argent: R.filter((c) => "m-+snf".includes(c.role)) };
  } if (bon) { const pareil = tables.find((t) => t.argent.length === bon.argent.length && t.argent.every((c, j) => c.role === bon.argent[j].role && Math.abs(c.x - bon.argent[j].x) < 8) && t.R.length === bon.R.length); bon.de = pareil?.de || bon; tables.push(bon); i += bon.X.length - 1; } } });
  // Le jour écrit une fois au-dessus de ses opérations : tout ce qui porte un montant avant le premier jour est un résumé, pas une opération.
  const plat = pages.flat(), rang = new Map(plat.map((l, i) => [l, i])), jourSeul = (l) => l.dt.length > 0 && l.dt[0] === l.C[0] && l.C.every((c) => l.dt.includes(c) || l.mt.includes(c)), nus = plat.filter((l) => l.mt.length && !horsOp(l.C[0].s) && !jourSeul(l)), parJour = plat.filter(jourSeul).length > 1 && nus.filter((l) => !l.dt.length).length > nus.length * 0.6, debut = parJour ? plat.findIndex(jourSeul) : -1;
  if (parJour) for (let i = tables.length - 1; i >= 0; i--) { const t = tables[i], d = rang.get(t.X.at(-1)); if (d < debut && plat.slice(d + 1, debut).some((l) => l.mt.length)) tables.splice(i, 1); }
  const ici = new Map(); { let t = null; pages.forEach((L, p) => L.forEach((l, i) => { const x = tables.find((y) => y.p === p && y.i === i); if (x) t = x.de; if (t) ici.set(l, t); })); }
  const compte = (t) => pages.flat().filter((l) => ici.get(l) === t && l.mt.length && !horsOp(l.C[0].s)).reduce((n, l) => n + (l.dt.length ? 1 : 0.4), 0); let titres = null, max = 0; for (const t of new Set(ici.values())) { const n = compte(t); if (n > max) { max = n; titres = t; } }
  // Un résumé (« Produit, Solde de début, Entrées… ») n'a pas de titre de date : il ne donne pas les colonnes des opérations datées.
  if (titres && !titres.R.some((c) => "dv".includes(c.role))) { const X = pages.flat().filter((l) => ici.get(l) === titres && l.mt.length && !horsOp(l.C[0].s)); if (X.length > 2 && X.filter((l) => l.dt.length).length > X.length * 0.6) titres = null; }
  if (titres) { const k = pages.flat().filter((l) => l.mt.length && !ici.has(l) && l.dt.length).length; if (k > max) titres = null; } // un titre trouvé par hasard, loin des opérations
  const hors = (l) => (!!titres && ici.get(l) !== titres) || (rang.get(l) < debut && l.mt.length > 0), laisses = titres ? pages.flat().filter((l) => ici.get(l) !== titres && ici.has(l) && l.mt.length && l.dt.length).length : 0;
  const enTitre = new Set(titres ? tables.filter((t) => t.de === titres).flatMap((t) => t.X) : []), N = titres ? titres.R.filter((c) => "m-+snf".includes(c.role)) : [];
  // Une colonne de montants s'aligne à droite ou à gauche : on garde l'alignement que suivent le plus de montants.
  const lm = pages.flat().filter((l) => !hors(l) && l.mt.length && !horsOp(l.C[0]?.s || "")), datees = lm.filter((l) => l.dt.length), tous = (datees.length > lm.length * 0.6 ? datees : lm).flatMap((l) => l.mt); if (!tous.length) return null;
  const grouper = (k) => { const G = []; for (const c of [...tous].sort((a, b) => a[k] - b[k])) { const g = G.at(-1); if (g && c[k] - g.v < 1.8) { g.v = c[k]; g.n++; g.x = Math.min(g.x, c.x); g.x1 = Math.max(g.x1, c.x1); } else G.push({ v: c[k], d: c[k], n: 1, x: c.x, x1: c.x1 }); } return { G, suivi: G.filter((g) => g.n > 2).reduce((n, g) => n + g.n, 0) }; };
  const D = grouper("x1"), Ga = grouper("x"), bord = Ga.suivi > D.suivi || (Ga.suivi === D.suivi && Ga.G.length < D.G.length) ? "x" : "x1", tas = (bord === "x" ? Ga : D).G, gros = tas.filter((g) => g.n > 1), seul = tas.filter((g) => g.n < 2 && !gros.some((o) => recouvre(o, g)));
  const G = [...(gros.length ? [...gros, ...seul] : tas)].sort((a, b) => b.n - a.n).slice(0, 6).sort((a, b) => a.x1 - b.x1), groupe = (c) => { const i = G.findIndex((g) => c[bord] >= g.d - 2.5 && c[bord] <= g.v + 2.5); return i; };
  const nom = G.map((g) => { let bon = null, note = 45; for (const t of N) { const e = Math.min(Math.abs(t.x - g.x), Math.abs(t.x1 - g.x1), recouvre(t, g) ? 8 : 99); if (e < note) { note = e; bon = t; } } return bon; }); // un titre par colonne, le plus proche
  nom.forEach((t, i) => { if (t && nom.indexOf(t) !== i) { const j = nom.indexOf(t); if (G[i].n > G[j].n) nom[j] = null; else nom[i] = null; } });
  // Sans titres : la colonne où chaque nombre vaut le précédent plus ou moins l'opération est le solde. Deux colonnes qui s'excluent : sorties puis rentrées, à confirmer.
  if (nom.every((t) => !t) && G.length > 1) {
    const lignesM = plat.filter((l) => !hors(l) && !horsOp(l.C[0]?.s || "") && l.mt.length), R = lignesM.map((l) => { const r = G.map(() => null); for (const c of l.mt) { const g = groupe(c), m = g >= 0 && montant(c.s); if (m) r[g] = m.v ?? null; } return r; });
    const K = G.map((g, i) => i).filter((i) => R.filter((r) => r[i] !== null).length > Math.max(1, R.length * 0.04)), suit = (j) => { const A = K.filter((k) => k !== j); let ok = 0, vus = 0; for (let i = 1; i < R.length; i++) { const a = R[i - 1][j], b = R[i][j], o = A.map((k) => R[i][k]).find((x) => x !== null); if (a === null || b === null || o === undefined) continue; vus++; if (Math.abs(Math.abs(b - a) - Math.abs(o)) < 1) ok++; } return vus > 2 && ok > vus * 0.7; };
    const js = K.length > 1 && K.length < 4 ? [...K].reverse().find(suit) : undefined; if (js !== undefined) nom[js] = { s: "Solde" };
    const reste = K.filter((k) => k !== js), signes = lignesM.some((l) => l.mt.some((c) => reste.includes(groupe(c)) && /^\s*[-\u2212(]|-\s*(?:\p{Sc}|EUR)?$/u.test(c.s))), plein = R.filter((r) => reste.filter((k) => r[k] !== null).length === 1).length;
    if (reste.length === 2 && !signes && plein > R.length * 0.85) { nom[reste[0]] = { s: "Débit" }; nom[reste[1]] = { s: "Crédit" }; } else if (reste.length === 1) nom[reste[0]] = { s: "Montant" };
  }
  // La vraie colonne des dates : celle que suivent presque toutes les lignes. « CARTE 14/10 » dans un libellé n'est pas la date de l'opération.
  { const X = bords(pages.flat().filter((l) => l.mt.length && !hors(l)).flatMap((l) => l.dt.map((c) => c.x)), 6), top = Math.max(0, ...X.map((g) => g.n)), bonnes = X.filter((g) => g.n >= top * 0.6); if (top > 2) for (const l of pages.flat()) l.dt = l.dt.filter((c) => bonnes.some((g) => c.x > g.a - 7 && c.x < g.b + 7)); }
  // « D » ou « C » dans sa colonne : c'est le sens de chaque montant.
  const OP = pages.flat().filter((l) => l.mt.length && !hors(l) && !horsOp(l.C[0].s)), sens = OP.length > 2 && OP.filter((l) => l.C.some((c) => SENS.test(c.s))).length > OP.length * 0.85, leSens = (l) => (sens ? l.C.find((c) => SENS.test(c.s)) : null);
  const T = [], dates = [], W = 2 + G.length + (sens ? 1 : 0), vide = () => new Array(W).fill(""); let entete = "", posee = false, jour = "";
  const ops = pages.flat().filter((l) => !hors(l) && l.mt.some((c) => groupe(c) >= 0) && !horsOp(l.C[0].s)), sansDate = ops.filter((l) => !l.dt.length).length, seules = pages.flat().filter((l) => l.dt[0] === l.C[0] && l.C.every((c) => l.dt.includes(c) || l.mt.includes(c))).length, sections = sansDate > ops.length * 0.4 && seules > 0;
  const poserTitres = () => { if (!posee) { T.push(["Date", "Libellé", ...G.map((g, i) => nom[i]?.s || (G.length === 1 ? "Montant" : "")), ...(sens ? ["Sens"] : [])]); posee = true; } };
  for (const L of pages) {
    // Un bloc : des lignes serrées. L'écart entre deux opérations est plus grand que l'écart entre deux lignes d'un même libellé.
    const seule = (l) => sections && l.dt.length > 0 && l.dt[0] === l.C[0] && l.C.every((c) => l.dt.includes(c) || l.mt.includes(c)), B = []; for (const l of L) { const b = B.at(-1), p = b?.at(-1); if (p && !seule(l) && !seule(p) && l.y - p.y < 1.45 * Math.max(p.h, l.h) && enTitre.has(p) === enTitre.has(l) && hors(p) === hors(l)) b.push(l); else B.push([l]); }
    const texte = (l) => l.C.filter((c) => !l.dt.includes(c) && c !== leSens(l) && !(l.mt.includes(c) && groupe(c) >= 0)).map((c) => c.s).join(" "), dehors = (l) => { if (posee) { const r = vide(); r[1] = joindre(l); T.push(r); } else { T.push([joindre(l)]); entete += joindre(l) + "\n"; } };
    for (const b of B) {
      if (enTitre.has(b[0])) { poserTitres(); continue; }
      if (hors(b[0])) { b.filter((l) => !l.mt.length).forEach(dehors); continue; } // un autre tableau
      if (seule(b[0])) { jour = b[0].dt[0].s; poserTitres(); continue; } // le total du jour n'est pas une opération
      const estOp = (l) => l.mt.some((c) => groupe(c) >= 0), n = b.filter(estOp).length; if (!n) { b.forEach(dehors); continue; }
      let r = null; const avant = []; for (const l of b) {
        if (!estOp(l) && (horsOp(l.C[0].s) || enTitre.has(l))) { if (!enTitre.has(l)) dehors(l); continue; } if (!estOp(l)) { if (r) r[1] = `${r[1]} ${texte(l)}`.trim(); else avant.push(l); continue; }
        // Montants d'une même opération posés sur deux lignes voisines : ils se complètent, ils ne font pas deux opérations.
        const G2 = l.mt.map(groupe).filter((g) => g >= 0), libre = r && G2.every((g) => !r[g + 2]), nue = !l.dt.length && !texte(l); if (libre && (nue || (!r[1] && !r[0]))) { if (!nue) { r[0] = l.dt[0]?.s || ""; r[1] = texte(l); } for (const c of l.mt) if (groupe(c) >= 0) r[groupe(c) + 2] = c.s; continue; }
        poserTitres(); if (horsOp(l.C[0].s)) { r = vide(); r[0] = ""; r[1] = texte(l); } else { const d = l.dt[0]?.s || (n === 1 ? b.find((x) => x.dt.length)?.dt[0].s : "") || (sections ? jour : ""); r = vide(); r[0] = d; r[1] = [...avant.splice(0).map(texte), texte(l)].filter(Boolean).join(" "); }
        for (const c of l.mt) { const g = groupe(c); if (g >= 0 && !r[g + 2]) r[g + 2] = c.s; } if (leSens(l)) r[W - 1] = leSens(l).s; T.push(r); if (horsOp(l.C[0].s)) r = null;
      }
      avant.forEach(dehors);
    }
  }
  return posee ? { lignes: T, entete, dates, avis: laisses ? [`Ce relevé contient un autre tableau (${laisses} ligne${laisses > 1 ? "s" : ""}) que je n'ai pas compté.`] : [] } : null;
}
