// Apprend à Pépite à reconnaître le sujet d'une phrase. Tout se fait ici, hors ligne : l'appli ne reçoit que app/js/contenu/poids.js.
//
//   node outils/entrainer.mjs                    apprend et écrit les poids (environ une minute)
//   node outils/entrainer.mjs --calibre          refait aussi la calibration de la confiance, par validation croisée (plusieurs minutes)
//   node outils/entrainer.mjs --sans temoin      met de côté un cinquième d'ecrits.json, pour mesurer sur des phrases jamais vues
//   node outils/entrainer.mjs --sans 0           met de côté le pli 0 (0 à 4) du reste d'ecrits.json, et des phrases d'action
//
// Ce qu'il lit : la foire aux questions de l'appli, outils/pepite/ecrits.json et outils/pepite/phrases-*.txt
// (« # fiche » puis une phrase par ligne ; « ! phrase » : un piège voisin, dont la réponse n'est pas dans la fiche).
// La méthode : un séparateur linéaire par sujet (SVM, un contre tous), dont on ne garde que les traits les plus utiles.
import fs from "node:fs";
import { FAQ } from "../app/js/contenu/faq.js";
const ici = (f) => new URL(f, import.meta.url), SORTIE = ici("../app/js/contenu/poids.js");
if (!fs.existsSync(SORTIE)) fs.writeFileSync(SORTIE, "export const POIDS = {};\n");
const { traits, vecteur, indices, CASES, SIGNES, SAUT, MILIEU } = await import("../app/js/services/classer.js");
const { POIDS: ANCIENS } = await import("../app/js/contenu/poids.js");
const TRAITS = 1200, C = 1.5;

/* ---- Les phrases ---- */
const tirer = (s, n) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; return (h >>> 0) % n; };
export const estTemoin = (t) => tirer("temoin" + t, 100) < 20, pli = (t) => tirer("pli" + t, 5);
export const ECRITS = JSON.parse(fs.readFileSync(ici("pepite/ecrits.json"), "utf8")).map((x) => ({ t: x.t, y: x.id, p: 1 }));
const lire = (f) => { let y = null; const L = []; for (const l of fs.readFileSync(ici("pepite/" + f), "utf8").split("\n")) { const s = l.trim(); if (!s) continue; if (s[0] === "#") y = s.slice(1).trim(); else L.push(s[0] === "!" ? { t: s.slice(1).trim(), y: "inconnu", p: 1, f } : { t: s, y, p: 1, f }); } return L; };
const PHRASES = fs.readdirSync(ici("pepite/")).filter((f) => /^phrases-.*\.txt$/.test(f)).sort().flatMap(lire);
// La fiche elle-même : sa question compte pleinement, ses mots pour moitié, les phrases de sa réponse un peu moins.
const FICHES = FAQ.flatMap((f) => [{ t: f.q, y: f.id, p: 1 }, { t: f.mots.join(" , "), y: f.id, p: 1 }, ...f.mots.map((t) => ({ t, y: f.id, p: 0.5 })), ...f.r.split(/(?<=[.:!?])\s+/).filter((x) => x.length > 20).map((t) => ({ t, y: f.id, p: 0.3 }))]);
{ const connus = new Set([...FAQ.map((f) => f.id), "inconnu", "action", "chiffres"]), faux = [...ECRITS, ...PHRASES].filter((x) => !connus.has(x.y)); if (faux.length) throw new Error(`Fiche inconnue : ${[...new Set(faux.map((x) => x.y))].join(", ")}`); }

/* ---- L'apprentissage ---- */
export function apprendre(L) {
  const N = L.length, F = L.map((x) => traits(x.t)), vus = new Float64Array(CASES); for (const f of F) for (const i of f.keys()) vus[i]++;
  // La rareté est arrondie comme dans le fichier, pour que l'appli calcule exactement la même chose.
  const max = Math.log(1 + N) + 1, rarete = Float32Array.from(vus, (n) => Math.round(((Math.log((1 + N) / (1 + n)) + 1) / max) * SAUT) / SAUT * max), X = F.map((f) => { const V = vecteur(f, rarete); return { I: V.map((x) => x[0]), W: V.map((x) => x[1]) }; });
  let g = 12345; const hasard = (n) => ((g = (Math.imul(g, 1103515245) + 12345) >>> 0) >>> 8) % n;
  // Descente duale (Hsieh et al., 2008), perte au carré.
  const separer = (c, X) => { const w = new Float32Array(CASES), a = new Float64Array(N), Q = X.map((x) => 1 + x.W.reduce((s, v) => s + v * v, 0)); let b = 0, A = [...Array(N).keys()];
    for (let t = 0; t < 40; t++) { let pire = 0; const R = []; for (let i = A.length - 1; i > 0; i--) { const j = hasard(i + 1); [A[i], A[j]] = [A[j], A[i]]; }
      for (const i of A) { const x = X[i], y = L[i].y === c ? 1 : -1, D = 1 / (2 * C * L[i].p); let s = b; for (let j = 0; j < x.I.length; j++) s += w[x.I[j]] * x.W[j]; const G = y * s - 1 + D * a[i]; if (a[i] === 0 && G > 0.3) continue; R.push(i); const v = a[i] === 0 ? Math.min(G, 0) : G; pire = Math.max(pire, Math.abs(v)); if (Math.abs(v) < 1e-9) continue; const na = Math.max(a[i] - G / (Q[i] + D), 0), d = (na - a[i]) * y; a[i] = na; b += d; for (let j = 0; j < x.I.length; j++) w[x.I[j]] += d * x.W[j]; }
      if (pire < 0.1) { if (A.length === N) break; A = [...Array(N).keys()]; } else A = t % 5 === 4 ? [...Array(N).keys()] : R; }
    return { w, b }; };
  const classes = [...new Set(L.map((x) => x.y))].sort().map((c) => {
    let { w, b } = separer(c, X);
    for (const n of [TRAITS * 2, TRAITS]) { const P = []; w.forEach((v, i) => { if (v) P.push([Math.abs(v) * rarete[i], i]); }); if (P.length <= n) continue; const garde = new Uint8Array(CASES); for (const [, i] of P.sort((p, q) => q[0] - p[0]).slice(0, n)) garde[i] = 1; ({ w, b } = separer(c, X.map((x) => { const r = { I: [], W: [] }; x.I.forEach((i, j) => { if (garde[i]) { r.I.push(i); r.W.push(x.W[j]); } }); return r; }))); }
    const pas = w.reduce((m, v) => Math.max(m, Math.abs(v)), 0) / MILIEU; let s = "", avant = -1;
    w.forEach((v, i) => { const q = Math.round(v / pas); if (!q) return; let trou = i - avant - 1; while (trou >= SAUT) { s += SIGNES[SAUT]; trou -= SAUT; } s += SIGNES[trou] + SIGNES[q + MILIEU]; avant = i; w[i] = q * pas; }); w.forEach((v, i) => { if (Math.abs(v) < pas / 2) w[i] = 0; });
    return { id: c, w, b, pas, s };
  });
  return { rarete, max, classes, scores: (t) => { const V = vecteur(traits(t), rarete); return classes.map(({ id, w, b }) => [id, V.reduce((s, [i, v]) => s + w[i] * v, b)]).sort((p, q) => q[1] - p[1]); } };
}
/** Une régression logistique : ce que valent les scores, en chance d'avoir raison. */
function logistique(X, Y) {
  const n = X[0].length, w = Array(n).fill(0); for (let t = 0; t < 4000; t++) { const g = Array(n).fill(0), h = Array(n).fill(1e-3); X.forEach((x, i) => { const p = 1 / (1 + Math.exp(-x.reduce((s, v, j) => s + v * w[j], 0))); x.forEach((v, j) => { g[j] += (p - Y[i]) * v; h[j] += p * (1 - p) * v * v; }); }); for (let j = 0; j < n; j++) w[j] -= (0.3 * (g[j] + (j ? w[j] : 0))) / (h[j] + 1); }
  return w.map((v) => +v.toFixed(4));
}

if (process.argv[1].endsWith("entrainer.mjs")) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] ?? ""; }, sans = arg("--sans"), debut = Date.now();
  const garde = sans === null ? () => true : sans === "temoin" ? (x) => !estTemoin(x.t) : (x) => !estTemoin(x.t) && pli(x.t) !== Number(sans), E = ECRITS.filter(garde);
  const cote = new Set(ECRITS.filter((x) => !garde(x)).map((x) => x.t.toLowerCase())), P1 = PHRASES.filter((x) => !cote.has(x.t.toLowerCase()) && !(sans !== null && sans !== "temoin" && /action/.test(x.f) && pli(x.t) === Number(sans)));
  let confiance = ANCIENS.confiance;
  if (process.argv.includes("--calibre") || !confiance) {
    // Les phrases écrites après avoir lu les erreurs d'ecrits.json fausseraient la mesure en la rendant trop belle : elles n'entrent pas ici.
    const L = ECRITS.filter((x) => !estTemoin(x.t)), P = [...FICHES, ...PHRASES.filter((x) => !/recits|voisins|inconnu/.test(x.f))], X = [], Y = [];
    for (let k = 0; k < 5; k++) { const m = apprendre([...L.filter((x) => pli(x.t) !== k), ...P]); for (const x of L) if (pli(x.t) === k) { const S = m.scores(x.t); X.push(indices(S, x.t)); Y.push(S.find(([id]) => !["inconnu", "action", "chiffres"].includes(id))[0] === x.y ? 1 : 0); } console.log(`calibration, pli ${k + 1} sur 5`); }
    confiance = logistique(X, Y); console.log("confiance", JSON.stringify(confiance));
  }
  const m = apprendre([...E, ...FICHES, ...P1]), t = `// Écrit par « node outils/entrainer.mjs ». Ne pas modifier à la main.\nexport const POIDS = ${JSON.stringify({ rareteMax: +m.max.toFixed(6), confiance, rarete: Array.from(m.rarete, (v) => SIGNES[Math.round((v / m.max) * SAUT)]).join("") }).slice(0, -1)},"classes":[\n${m.classes.map((c) => JSON.stringify([c.id, +c.b.toFixed(4), +c.pas.toPrecision(5), c.s])).join(",\n")}\n]};\n`;
  fs.writeFileSync(arg("--vers") || SORTIE, t); console.log(`${E.length + FICHES.length + P1.length} phrases, ${m.classes.length} sujets, ${Math.round(t.length / 1000)} Ko, ${Math.round((Date.now() - debut) / 1000)} s`);
}
