// Apprend à Pépite à reconnaître le sujet d'une phrase. Tout se fait ici, hors ligne : l'appli ne reçoit que app/js/contenu/poids.js et app/js/contenu/souvenirs.js.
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
import os from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { FAQ } from "../app/js/contenu/faq.js";
const ici = (f) => new URL(f, import.meta.url), SORTIE = ici("../app/js/contenu/poids.js"), MEMOIRE = ici("../app/js/contenu/souvenirs.js");
if (!fs.existsSync(SORTIE)) fs.writeFileSync(SORTIE, "export const POIDS = {};\n");
if (!fs.existsSync(MEMOIRE)) fs.writeFileSync(MEMOIRE, 'export const SOUVENIRS = { mots: "", classes: [] };\n');
const { codes, rappeler } = await import("../app/js/services/souvenirs.js");
const { traits, vecteur, indices, reunir, sonsDe, CASES, SIGNES, SAUT, MILIEU, HORS_FICHES, ALERTES } = await import("../app/js/services/classer.js");
const { POIDS: ANCIENS } = await import("../app/js/contenu/poids.js");
const TRAITS = +(process.env.TRAITS || 1200), C = +(process.env.C || 1.5), FINS = +(process.env.FINS || 4000); // les trois signes d'alerte gardent plus de traits : c'est là qu'une erreur coûte le plus

/* ---- Les phrases ---- */
const tirer = (s, n) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; return (h >>> 0) % n; };
export const estTemoin = (t) => tirer("temoin" + t, 100) < 20, pli = (t) => tirer("pli" + t, 5);
export const ECRITS = JSON.parse(fs.readFileSync(ici("pepite/ecrits.json"), "utf8")).map((x) => ({ t: x.t, y: x.id, p: 1 }));
const lire = (f) => { let y = null; const L = []; for (const l of fs.readFileSync(ici("pepite/" + f), "utf8").split("\n")) { const s = l.trim(); if (!s) continue; if (s[0] === "#") y = s.slice(1).trim(); else L.push(s[0] === "!" ? { t: s.slice(1).trim(), y: "inconnu", p: 1, f } : { t: s, y, p: 1, f }); } return L; };
export const PHRASES = fs.readdirSync(ici("pepite/")).filter((f) => /^phrases-.*\.txt$/.test(f)).sort().flatMap(lire);
// La fiche elle-même : sa question compte pleinement, ses mots pour moitié, les phrases de sa réponse un peu moins.
export const FICHES = FAQ.flatMap((f) => [{ t: f.q, y: f.id, p: 1 }, { t: f.mots.join(" , "), y: f.id, p: 1 }, ...f.mots.map((t) => ({ t, y: f.id, p: 0.5 })), ...f.r.split(/(?<=[.:!?])\s+/).filter((x) => x.length > 20).map((t) => ({ t, y: f.id, p: 0.3 }))]);
{ const connus = new Set([...FAQ.map((f) => f.id), ...HORS_FICHES]), faux = [...ECRITS, ...PHRASES].filter((x) => !connus.has(x.y)); if (faux.length) throw new Error(`Fiche inconnue : ${[...new Set(faux.map((x) => x.y))].join(", ")}`); }

/* ---- L'apprentissage ---- */
// « alerte » est un second juge, pour les phrases que Pépite n'a pas comprises : il n'apprend que la vie de tous les jours contre les trois signes d'alerte.
// Noyée parmi 170 sujets d'argent, cette différence-là se perd : sur des phrases jamais vues, il en reconnaît nettement plus.
// Une phrase d'argent sur douze l'accompagne : sans elles, il prenait une question de bourse mal comprise pour un appel au secours.
const CALMES = new Set(fs.readFileSync(ici("pepite/calmes.txt"), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && l[0] !== "#"));
const PART = +(process.env.PART || 12), DE_VIE = (x, i) => ALERTES.includes(x.y) || CALMES.has(x.t) || /vie|secu|hors/.test(x.f || "") || ((x.y === "action" || x.y === "chiffres") && i % 4 === 0) || i % PART === 0;
export function apprendre(L, seules) {
  const N = L.length, F = L.map((x) => traits(x.t)), vus = new Float64Array(CASES); for (const f of F) for (const i of f.keys()) vus[i]++;
  // La rareté est arrondie comme dans le fichier, pour que l'appli calcule exactement la même chose.
  const max = Math.log(1 + N) + 1, rarete = Float32Array.from(vus, (n) => Math.round(((Math.log((1 + N) / (1 + n)) + 1) / max) * SAUT) / SAUT * max), X = F.map((f) => { const V = vecteur(f, rarete); return { I: V.map((x) => x[0]), W: V.map((x) => x[1]) }; });
  // Chaque sujet tire son propre hasard : le résultat ne dépend pas du nombre de processeurs.
  let g = 12345; const hasard = (n) => ((g = (Math.imul(g, 1103515245) + 12345) >>> 0) >>> 8) % n;
  // Descente duale (Hsieh et al., 2008), perte au carré.
  const est = (c, y) => (c === "alerte" ? ALERTES.includes(y) : y === c), vie = L.map(DE_VIE);
  const separer = (c, X) => { const tous = () => [...Array(N).keys()].filter((i) => c !== "alerte" || vie[i]), M = tous().length; const w = new Float32Array(CASES), a = new Float64Array(N), Q = X.map((x) => 1 + x.W.reduce((s, v) => s + v * v, 0)); let b = 0, A = tous();
    for (let t = 0; t < 40; t++) { let pire = 0; const R = []; for (let i = A.length - 1; i > 0; i--) { const j = hasard(i + 1); [A[i], A[j]] = [A[j], A[i]]; }
      for (const i of A) { const x = X[i], y = est(c, L[i].y) ? 1 : -1, D = 1 / (2 * C * L[i].p); let s = b; for (let j = 0; j < x.I.length; j++) s += w[x.I[j]] * x.W[j]; const G = y * s - 1 + D * a[i]; if (a[i] === 0 && G > 0.3) continue; R.push(i); const v = a[i] === 0 ? Math.min(G, 0) : G; pire = Math.max(pire, Math.abs(v)); if (Math.abs(v) < 1e-9) continue; const na = Math.max(a[i] - G / (Q[i] + D), 0), d = (na - a[i]) * y; a[i] = na; b += d; for (let j = 0; j < x.I.length; j++) w[x.I[j]] += d * x.W[j]; }
      if (pire < 0.1) { if (A.length === M) break; A = tous(); } else A = t % 5 === 4 ? tous() : R; }
    return { w, b }; };
  const classes = (seules || [...new Set([...L.map((x) => x.y), "alerte"])].sort()).map((c) => { g = tirer("sujet" + c, 4294967295);
    let { w, b } = separer(c, X);
    const max = c === "alerte" || ALERTES.includes(c) ? FINS : TRAITS; for (const n of [max * 2, max]) { const P = []; w.forEach((v, i) => { if (v) P.push([Math.abs(v) * rarete[i], i]); }); if (P.length <= n) continue; const garde = new Uint8Array(CASES); for (const [, i] of P.sort((p, q) => q[0] - p[0]).slice(0, n)) garde[i] = 1; ({ w, b } = separer(c, X.map((x) => { const r = { I: [], W: [] }; x.I.forEach((i, j) => { if (garde[i]) { r.I.push(i); r.W.push(x.W[j]); } }); return r; }))); }
    const pas = w.reduce((m, v) => Math.max(m, Math.abs(v)), 0) / MILIEU; let s = "", avant = -1;
    w.forEach((v, i) => { const q = Math.round(v / pas); if (!q) return; let trou = i - avant - 1; while (trou >= SAUT) { s += SIGNES[SAUT]; trou -= SAUT; } s += SIGNES[trou] + SIGNES[q + MILIEU]; avant = i; w[i] = q * pas; }); w.forEach((v, i) => { if (Math.abs(v) < pas / 2) w[i] = 0; });
    return { id: c, w, b, pas, s };
  });
  return { rarete, max, classes, scores: (t) => { const V = vecteur(traits(t), rarete); return classes.map(({ id, w, b }) => [id, V.reduce((s, [i, v]) => s + w[i] * v, b)]).sort((p, q) => q[1] - p[1]); } };
}
/** La même chose, un paquet de sujets par processeur. */
export async function apprendreVite(L) {
  const S = [...new Set([...L.map((x) => x.y), "alerte"])].sort(), n = Math.max(1, Math.min(os.availableParallelism(), 8)), lots = Array.from({ length: n }, (_, k) => S.filter((_, i) => i % n === k)).filter((l) => l.length);
  const R = await Promise.all(lots.map((seules) => new Promise((bon, rate) => { const w = new Worker(new URL(import.meta.url), { workerData: { L, seules } }); w.once("message", bon); w.once("error", rate); })));
  const parId = new Map(R.flatMap((r) => r.classes).map((c) => [c.id, c])), classes = S.map((id) => parId.get(id)), { rarete, max } = R[0];
  return { rarete, max, classes, scores: (t) => { const V = vecteur(traits(t), rarete); return classes.map(({ id, w, b }) => [id, V.reduce((s, [i, v]) => s + w[i] * v, b)]).sort((p, q) => q[1] - p[1]); } };
}
if (!isMainThread && workerData?.seules) { const { rarete, max, classes } = apprendre(workerData.L, workerData.seules); parentPort.postMessage({ rarete, max, classes }); }
/** Le fichier des poids, tel que l'appli le lit. */
export const ecrire = (m, confiance) => `// Écrit par « node outils/entrainer.mjs ». Ne pas modifier à la main.\nexport const POIDS = ${JSON.stringify({ rareteMax: +m.max.toFixed(6), confiance, rarete: Array.from(m.rarete, (v) => SIGNES[Math.round((v / m.max) * SAUT)]).join("") }).slice(0, -1)},"classes":[\n${m.classes.map((c) => JSON.stringify([c.id, +c.b.toFixed(4), +c.pas.toPrecision(5), c.s])).join(",\n")}\n]};\n`;
/** La mémoire : chaque phrase apprise, en codes de mots. Un mot vu une seule fois ne sert à rien reconnaître : il devient « rare ». Les phrases des réponses (poids 0,3) n'y entrent pas : sans elles, elle est aussi juste et plus légère. */
const enLignes = ({ mots, classes }) => `{ "mots": ${JSON.stringify(mots)}, "classes": [\n${classes.map((c) => JSON.stringify(c)).join(",\n")}\n] }`;
export function retenir(L) {
  const X = L.filter((x) => x.p > 0.4).map((x) => ({ ...x, m: sonsDe(x.t) })), nb = new Map(); for (const x of X) for (const w of new Set(x.m)) nb.set(w, (nb.get(w) || 0) + 1);
  const V = [...nb].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map((x) => x[0]), C = codes(SIGNES, V.length), rang = new Map(V.map((w, i) => [w, i])), G = new Map();
  for (const x of X) { const s = x.m.map((w) => C.dire(rang.get(w) ?? -1)).join(""); if (!s) continue; const k = `${x.y}|${x.p}`; (G.get(k) || G.set(k, new Set()).get(k)).add(s); }
  return { mots: V.join(" "), classes: [...G].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, P]) => [k.split("|")[0], +k.split("|")[1], [...P].join(" ")]) };
}
/** Une régression logistique : ce que valent les scores, en chance d'avoir raison. Méthode de Newton, avec toutes les colonnes ensemble : prises une par une, des colonnes qui se ressemblent la faisaient s'envoler. */
export function logistique(X, Y, P = null) {
  const n = X[0].length; let w = Array(n).fill(0);
  const cout = (w) => X.reduce((s, x, i) => { const z = x.reduce((t, v, j) => t + v * w[j], 0); return s + (P ? P[i] : 1) * (Math.log1p(Math.exp(-Math.abs(z))) + Math.max(z, 0) - Y[i] * z); }, w.reduce((s, v, j) => s + (j ? (v * v) / 2 : 0), 0));
  let c = cout(w); for (let t = 0; t < 60; t++) {
    const A = Array.from({ length: n }, (_, j) => Array.from({ length: n + 1 }, (_, k) => (k === n ? (j ? w[j] : 0) : j === k ? (j ? 1 : 1e-6) : 0)));
    X.forEach((x, i) => { const p = 1 / (1 + Math.exp(-x.reduce((s, v, j) => s + v * w[j], 0))), q = P ? P[i] : 1, h = q * p * (1 - p), e = q * (p - Y[i]); for (let j = 0; j < n; j++) { A[j][n] += e * x[j]; const hj = h * x[j]; for (let k = 0; k < n; k++) A[j][k] += hj * x[k]; } });
    for (let j = 0; j < n; j++) { let m = j; for (let k = j + 1; k < n; k++) if (Math.abs(A[k][j]) > Math.abs(A[m][j])) m = k; [A[j], A[m]] = [A[m], A[j]]; for (let k = 0; k < n; k++) if (k !== j) { const f = A[k][j] / A[j][j]; for (let l = j; l <= n; l++) A[k][l] -= f * A[j][l]; } }
    const pas = A.map((l, j) => l[n] / l[j]); let r = 1, w2, c2; do { w2 = w.map((v, j) => v - r * pas[j]); c2 = cout(w2); r /= 2; } while (c2 > c && r > 1e-6); if (!(c2 <= c)) break; const fini = c - c2 < 1e-7 * c; w = w2; c = c2; if (fini) break;
  }
  return w.map((v) => +v.toFixed(4));
}

if (isMainThread && process.argv[1].endsWith("entrainer.mjs")) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] ?? ""; }, sans = arg("--sans"), debut = Date.now();
  const garde = sans === null ? () => true : sans === "temoin" ? (x) => !estTemoin(x.t) : (x) => !estTemoin(x.t) && pli(x.t) !== Number(sans), E = ECRITS.filter(garde);
  const cote = new Set(ECRITS.filter((x) => !garde(x)).map((x) => x.t.toLowerCase())), P1 = PHRASES.filter((x) => !cote.has(x.t.toLowerCase()) && !(sans !== null && sans !== "temoin" && /action/.test(x.f) && pli(x.t) === Number(sans)));
  let confiance = ANCIENS.confiance;
  if (process.argv.includes("--calibre") || !confiance) {
    // Huit fois, un paquet reste dehors : les cinq plis d'ecrits.json, puis chacun des trois écrivains du deuxième tour. Chaque phrase est jugée par un modèle qui ne l'a jamais lue.
    // Les phrases écrites après avoir vu les erreurs d'ecrits.json rendraient sa mesure trop belle : elles n'entrent pas dans les cinq plis.
    const cle = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), X = [], Y = [];
    const paquets = [0, 1, 2, 3, 4].map((k) => ({ dehors: ECRITS.filter((x) => pli(x.t) === k), reste: [...ECRITS.filter((x) => pli(x.t) !== k), ...PHRASES.filter((x) => !/recits|voisins|inconnu|relues/.test(x.f) && !(/action/.test(x.f) && pli(x.t) === k))] })).concat([1, 2, 3].map((n) => ({ dehors: PHRASES.filter((x) => x.f === `phrases-tour2-${n}.txt`), reste: [...ECRITS, ...PHRASES.filter((x) => x.f !== `phrases-tour2-${n}.txt`)] })));
    for (const [k, { dehors, reste }] of paquets.entries()) { const vus = new Set(dehors.map((x) => cle(x.t))), L = [...reste, ...FICHES].filter((x) => !vus.has(cle(x.t))), m = await apprendreVite(L), souvenir = rappeler(retenir(L), SIGNES, sonsDe); for (const x of dehors) { const r = souvenir(x.t), S = reunir(m.scores(x.t), r); X.push(indices(S, x.t, r)); Y.push(S.find(([id]) => !HORS_FICHES.has(id))[0] === x.y ? 1 : 0); } console.log(`calibration, ${k + 1} sur ${paquets.length}`); }
    if (arg("--garde")) fs.writeFileSync(arg("--garde"), JSON.stringify({ X, Y })); confiance = logistique(X, Y); console.log("confiance", JSON.stringify(confiance));
  }
  const L = [...E, ...FICHES, ...P1], m = await apprendreVite(L), t = ecrire(m, confiance), vers = arg("--vers"), s = `// Écrit par « node outils/entrainer.mjs ». Ne pas modifier à la main.\nexport const SOUVENIRS = ${enLignes(retenir(L))};\n`;
  fs.writeFileSync(vers || SORTIE, t); fs.writeFileSync(vers ? vers.replace(/\.js$/, "-souvenirs.js") : MEMOIRE, s);
  console.log(`${E.length + FICHES.length + P1.length} phrases, ${m.classes.length} sujets, ${Math.round(t.length / 1000)} Ko de poids, ${Math.round(s.length / 1000)} Ko de mémoire, ${Math.round((Date.now() - debut) / 1000)} s`);
}
