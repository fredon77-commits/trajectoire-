// Relevés PDF : on retrouve les lignes et les colonnes par la position des textes. pdf.js (Mozilla, Apache 2.0) n'est chargé qu'au premier PDF.
import { morceaux, selon, moisDe } from "./nombres.js";
import { roles, ligneSolde } from "./mots.js";
import { AN, dater, enBlocs, estMontant, recentrer, recouper, sansReperes } from "./blocs.js";
class Refus extends Error {}
let lib = null;
async function charger() { if (!lib) { const m = await import("../../../lib/pdf.js"); m.GlobalWorkerOptions.workerSrc = new URL("../../../lib/pdf.worker.js", import.meta.url).href; lib = m; } return lib; }
const PAGES = 200, DUREE = 30000;
/** textes : rend seulement les lignes de texte, cellule par cellule, sans chercher de tableau. */
export async function lirePdf(octets, { motDePasse, titres, textes = false } = {}) {
  const L = await charger(), fin = Date.now() + DUREE, ouvrier = new L.PDFWorker({ verbosity: 0 }), tache = L.getDocument({ worker: ouvrier, data: octets.slice(), password: motDePasse, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, enableXfa: false, useWorkerFetch: false, isOffscreenCanvasSupported: false, isImageDecoderSupported: false, stopAtErrors: false, verbosity: 0 });
  const borner = (p) => { let t; return Promise.race([p, new Promise((_, non) => { t = setTimeout(() => non(new Refus("Ce PDF est trop long à lire. Prends plutôt un export CSV ou OFX.")), Math.max(1, fin - Date.now())); })]).finally(() => clearTimeout(t)); };
  try {
    let doc; try { doc = await borner(tache.promise); } catch (e) {
      if (e?.name === "PasswordException") throw Object.assign(new Refus(motDePasse ? "Ce n'est pas le bon mot de passe." : "Ce PDF est protégé par un mot de passe. Tape-le ici : il reste sur ton appareil."), { motDePasse: motDePasse ? "faux" : "demande" });
      if (e instanceof Refus) throw e; throw new Refus("Ce PDF est abîmé ou incomplet. Télécharge-le à nouveau.");
    }
    if (doc.numPages > PAGES) throw new Refus(`Ce PDF a plus de ${PAGES} pages. Demande une période plus courte à ta banque.`);
    const pages = []; let n = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await borner(doc.getPage(i)), v = page.getViewport({ scale: 1 }), t = await borner(page.getTextContent()), M = [];
      for (const it of t.items) { if (!it.str?.trim()) continue; const m = L.Util.transform(v.transform, it.transform), h = Math.hypot(m[2], m[3]) || 8; if (Math.abs(m[1]) > Math.abs(m[0])) continue; M.push(...deuxMontants({ x: m[4], x1: m[4] + it.width, y: m[5], h, s: it.str })); } // le texte vertical des marges est laissé de côté
      n += M.length; if (n > 400000) throw new Refus("Ce PDF est trop long à lire. Prends plutôt un export CSV ou OFX."); pages.push(M); page.cleanup();
    }
    if (n < 15) throw Object.assign(new Refus("Ce PDF est une image, et ce navigateur ne sait pas lire les images. Mets-le à jour, ou télécharge le relevé d'origine sur le site de ta banque."), { image: true });
    return textes ? enCellules(pages) : titres ? enGrille(pages, titres) : enTableau(pages);
  } catch (e) { throw Object.assign(e, { format: "pdf" }); } finally { tache.destroy().catch(() => {}); ouvrier.destroy(); } // coupe net un fichier piégé qui tournerait sans fin
}

/** Des textes posés sur des pages -> [[cellules d’une ligne]]. */
export const enCellules = (pages) => pages.flatMap((M) => enLignes(M, true).map((l) => l.C.map((c) => c.s)));

/** Un PDF scanné, page par page, en images : [Blob], avec coupe (une phrase) si toutes les pages n'y sont pas. */
export async function enImages(octets, { motDePasse, max = 24, grand = 2400 } = {}) {
  const L = await charger(), ouvrier = new L.PDFWorker({ verbosity: 0 }), tache = L.getDocument({ worker: ouvrier, data: octets.slice(), password: motDePasse, isEvalSupported: false, enableXfa: false, useWorkerFetch: false, verbosity: 0 });
  try {
    const doc = await tache.promise, B = [];
    for (let i = 1; i <= Math.min(doc.numPages, max); i++) {
      const page = await doc.getPage(i), v0 = page.getViewport({ scale: 1 }), v = page.getViewport({ scale: Math.min(4, grand / Math.max(v0.width, v0.height)) }), c = document.createElement("canvas"); c.width = Math.round(v.width); c.height = Math.round(v.height);
      await page.render({ canvas: c, canvasContext: c.getContext("2d"), viewport: v, background: "#fff" }).promise; const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.92)); page.cleanup(); if (b) B.push(b); c.width = c.height = 0;
    }
    if (doc.numPages > max) B.coupe = `J’ai lu les ${max} premières pages sur ${doc.numPages}. Pour la suite, prends un fichier plus court.`; return B;
  } catch (e) { throw e instanceof Refus ? e : new Refus("Je n’arrive pas à afficher ce PDF. Fais une capture d’écran de chaque page, puis choisis les captures."); } finally { tache.destroy().catch(() => {}); ouvrier.destroy(); }
}

// « 40,00 € 1520,30 € » écrit d'un seul tenant : deux montants complets, chacun avec sa monnaie. Un seul montant n'est jamais coupé.
const COMPLET = /^\s*([-+\u2212]?\s?\d[\d .'\u2019\u202f\u00a0]*[.,]\d{2}\s?\p{Sc})\s+(?=[-+\u2212]?\s?\d)/u;
export function deuxMontants(m) { const R = []; let s = m.s, x = m.x; const pas = (m.x1 - m.x) / Math.max(1, m.s.length); for (let k; R.length < 4 && (k = COMPLET.exec(s)) && estMontant(k[1]) && s.slice(k[0].length).split(/(?<=\p{Sc})\s+/u).every((y) => estMontant(y.trim())); ) { const t = k[1]; R.push({ ...m, x, x1: x + pas * (k[0].length - (k[0].length - k[0].trimEnd().length)), s: t }); x += pas * k[0].length; s = s.slice(k[0].length); } return R.length ? [...R, { ...m, x, s }] : [m]; }
// Textes posés sur la page → lignes de cellules { x, x1, s }
export function enLignes(M, brut = false) {
  const T = [...M].sort((a, b) => a.y - b.y || a.x - b.x), L = []; for (const m of T) { const l = L.at(-1); if (l && m.y - l.y <= Math.max(2, 0.32 * Math.min(m.h, l.h))) { l.M.push(m); l.h = Math.max(l.h, m.h); } else L.push({ y: m.y, h: m.h, M: [m] }); }
  for (const l of L) {
    l.M.sort((a, b) => a.x - b.x); l.M = souder(l.M); l.C = []; for (const [i, m] of l.M.entries()) { const c = l.C.at(-1), e = c ? m.x - c.x1 : 0, deux = c && ((AN.test(c.s.trim()) && AN.test(m.s.trim())) || (/^\d{1,2}$/.test(m.s.trim()) && moisDe(l.M[i + 1]?.s.trim() || "") && !!morceaux(c.s))); // deux dates côte à côte : opération et valeur
      const entiers = c && /\p{Sc}\s*$/u.test(c.s) && estMontant(c.s) && estMontant(m.s); // « 40,00 € » « 1 520,30 € » : deux montants complets, même presque collés
      if (c && !deux && !entiers && e < 0.75 * m.h && !(e > 0.35 * m.h && ((estMontant(c.s) && (estMontant(m.s) || morceaux(m.s))) || (morceaux(c.s) && !/^\s*\d{2,4}\s*$/.test(m.s))))) { c.s += (e > 0.12 * m.h && !/\s$/.test(c.s) && !/^\s/.test(m.s) ? " " : "") + m.s; c.x1 = Math.max(c.x1, m.x1); c.I.push(m); } else l.C.push({ x: m.x, x1: m.x1, s: m.s, I: [m] }); }
    for (const c of l.C) c.s = c.s.replace(/\s+/g, " ").trim().replace(/^((?:[-+] ?)?\d[\d .,']*[.,]\d{2}) ?\*+$/, "$1"); // « 4,14 * » : renvoi vers une note
    l.C = l.C.filter((c) => c.s); if (!brut) l.C = l.C.flatMap(detacher); delete l.M;
  }
  return L.filter((l) => l.C.length);
}
// « 1 » « 468,88 » « € » : un seul nombre, coupé en morceaux par le PDF.
function souder(M) { const R = []; for (const m of M) { const p = R.at(-1), e = p ? m.x - p.x1 : 99, colle = p && e > -1 && e < 0.72 * m.h && ((/^[-+\u2212]?\s?\d{1,3}(?:[ .\u202f\u00a0]\d{3})*\s*$/.test(p.s) && /^\s*\d{3}(?:[ .\u202f\u00a0]\d{3})*(?:[.,]\d{2}\D{0,5}|\s*)$/.test(m.s)) || (/^[-+\u2212]$/.test(p.s.trim()) && e < 0.4 * m.h && estMontant(m.s.trim())) || (/^\s*(?:\p{Sc}|EUR)\s*$/u.test(m.s) && estMontant(p.s.trim()) && !/\p{Sc}|EUR/u.test(p.s))); if (colle) R[R.length - 1] = { ...p, x1: m.x1, s: `${p.s}${e > 0.12 * m.h && !/\s$/.test(p.s) && !/^\s/.test(m.s) ? " " : ""}${m.s}` }; else R.push(m); } return R; }
// « 01.12 03.12 CARTE X » : les dates collées au libellé deviennent des cellules.
function detacher(c) { const R = []; let s = c.s, x = c.x; const pas = (c.x1 - c.x) / Math.max(1, s.length); for (let i = 0; i < 2; i++) { const m = /^(\d{1,2}[./-]\d{1,2}(?:[./-]\d{2,4})?|\d{4}-\d{2}-\d{2})\s+(?=\S)/.exec(s); if (!m || !morceaux(m[1]) || /^\d{1,3}(?:[.,]\d{3})*[.,]\d{2}$/.test(s)) break; R.push({ x, x1: x + pas * m[1].length, s: m[1] }); x += pas * m[0].length; s = s.slice(m[0].length); } R.push({ x, x1: c.x1, s }); return R; }

const NUM = new Set(["m", "-", "+", "s", "n", "f"]);
// Le même PDF peut finir par le relevé d'un PEA ou d'un fonds : ce ne sont pas les opérations du compte.
const TITRES_A_PART = /\b(pea|pea-pme|cto|compte-titres?|compte titres?|per|bourse|portefeuille|assurance[- ]vie|investissements?)\b/i, fonctions = (l) => new Set(l.C.map((c) => roles(c.s)[0]).filter((r) => r && r.note >= 60).map((r) => r.role));
/** Le produit d'un résumé (« Produit, Solde début, Entrées, Sorties, Solde fin », puis « Compte titres, 0,00 € … »), ou null. */
function produitDe(L, fin) { for (let i = 0; i < fin && i + 1 < L.length; i++) { const S = fonctions(L[i]), c = L[i + 1].C; if (!S.has("d") && S.has("s") && S.has("+") && S.has("-") && L[i].C.length > 3 && !L[i].C.some((x) => /\d/.test(x.s)) && c.length > 2 && !/\d[.,]\d{2}/.test(c[0].s) && c.slice(1).every((x) => estMontant(x.s))) return c[0].s; } return null; }
function titresDe(L) { // la ligne de titres de la page, complétée par sa voisine (« Date » au-dessus de « valeur »)
  // Titres sur trois hauteurs (« Entrée / Sortie » au-dessus de « Date, Libellé, Solde ») : une ligne qui a sa date, sans montant, prend les titres de montants de ses voisines.
  const lus = (l) => l.C.map((c) => roles(c.s)[0]).filter((r) => r && r.note >= 60).map((r) => r.role), voisins = (i) => [L[i - 1], L[i + 1]].filter((v) => v && Math.abs(v.y - L[i].y) < 1.8 * Math.max(v.h, L[i].h) && v.C.length < 5 && !v.C.some((c) => /\d/.test(c.s) || c.s.length > 30)).flatMap(lus).filter((r) => "m-+".includes(r));
  let bon = -1, note = 0; L.forEach((l, i) => { if (l.C.length < 2 || l.C.length > 14 || l.C.some((c) => estMontant(c.s) || morceaux(c.s)?.iso)) return; const R = lus(l), S = new Set(R); if (S.has("d") && !["m", "-", "+", "n"].some((k) => S.has(k))) for (const r of voisins(i)) S.add(r); if (!(S.has("d") || S.has("v")) || !["m", "-", "+", "n"].some((k) => S.has(k))) { if (!(S.has("-") && S.has("+") && S.size > 2)) return; } if (S.size > note) { note = S.size; bon = i; } });
  if (bon < 0) return null; const signe = joindre(L[bon]), C = L[bon].C.map((c) => ({ ...c })); let bas = bon, haut = bon;
  for (const pas of [-1, 1]) for (let k = bon + pas; L[k] && Math.abs(L[k].y - L[bon].y) < 1.8 * Math.max(L[k].h, L[bon].h); k += pas) {
    const l = L[k]; if (l.C.some((c) => /\d{2}/.test(c.s) || c.s.length > 30 || ligneSolde(c.s))) break; const A = l.C.map((c) => C.find((t) => c.x < t.x1 + 3 && c.x1 > t.x - 3) || (roles(c.s)[0]?.note > 100 ? "neuve" : null)); if (A.some((a) => !a)) break;
    l.C.forEach((c, i) => { const t = A[i]; if (t === "neuve") return C.push({ ...c }); t.s = pas < 0 ? `${c.s} ${t.s}` : `${t.s} ${c.s}`; t.x = Math.min(t.x, c.x); t.x1 = Math.max(t.x1, c.x1); }); if (pas > 0) bas = k; else haut = k;
  }
  C.sort((a, b) => a.x - b.x);
  return { C, haut, bas, signe };
}
// Portefeuille : chaque cellule va sous le titre qu'elle recouvre le mieux. Une ligne de texte seule complète la précédente (ISIN sous le nom).
function enGrille(pages, reconnait) {
  const T = []; let cols = null, entete = "";
  for (const M of pages) for (const l of enLignes(M)) {
    if (reconnait(l.C.map((c) => c.s))) { cols = l.C; T.push(l.C.map((c) => c.s)); continue; } if (!cols) { T.push([joindre(l)]); entete += joindre(l) + "\n"; continue; }
    const r = cols.map(() => ""); for (const c of l.C) { let bon = 0, note = -1e9; cols.forEach((t, i) => { const commun = Math.min(t.x1, c.x1) - Math.max(t.x, c.x), n = commun > 0 ? 1000 + commun : -Math.min(Math.abs(t.x1 - c.x1), Math.abs(t.x - c.x)); if (n > note) { note = n; bon = i; } }); r[bon] = r[bon] ? `${r[bon]} ${c.s}` : c.s; }
    const p = T.at(-1), seul = l.C.length === 1 && /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(l.C[0].s); if (seul && p?.length === cols.length) p[r.findIndex(Boolean)] += ` ${l.C[0].s}`; else T.push(r);
  }
  const seule = (l) => l && cols && l.length === cols.length && l.filter(Boolean).length === 1 ? l.findIndex(Boolean) : -1; // nom écrit au-dessus de ses chiffres
  for (let i = T.length - 2; i >= 0; i--) { const j = seule(T[i]); if (j >= 0 && !/\d[.,]\d{2}/.test(T[i][j]) && seule(T[i + 1]) < 0 && T[i + 1].length === cols.length && (!T[i + 1][j] || /^ ?[A-Z]{2}[A-Z0-9]{9}\d$/.test(T[i + 1][j]))) { T[i + 1][j] = `${T[i][j]} ${T[i + 1][j]}`.trim(); T.splice(i, 1); } }
  return { lignes: T, entete, dates: [] };
}
const joindre = (l) => l.C.map((c) => c.s).join(" "), ENTIER = /^[-+]?\s?(?:\d{1,3}(?:[ .,'\u2019]\d{3})+|\d{1,7})\s?-?$/;
/** Ces pages ont-elles un tableau d'opérations, avec ses titres de colonnes ? */
export const aTitres = (pages) => pages.some((M) => !!titresDe(enLignes(M)));
export function enTableau(pages) {
  const P = recentrer(sansReperes(recouper(pages.map((M) => enLignes(M, true))).map((L) => { for (const l of L) l.C = l.C.flatMap(detacher); return dater(L); }))), T = [], dates = [], dehors = (l) => T.push([...(modele ? cols.map(() => "") : []), joindre(l)]); let modele = null, entete = "";
  const tetes = P.map(titresDe), premier = tetes.findIndex(Boolean); if (premier >= 0) modele = tetes[premier].C; const droites = []; let cols;
  // Monnaie sans centimes : les nombres entiers comptent, s'ils sont sous un titre de montant.
  const zones = (modele || []).filter((c) => NUM.has(roles(c.s)[0]?.role)), sous = (c) => ENTIER.test(c.s) && zones.some((z) => c.x < z.x1 + 4 && c.x1 > z.x - 4); let ent = 0, vir = 0; P.forEach((L, i) => L.forEach((l, k) => { if (!tetes[i] || k > tetes[i].bas) for (const c of l.C) estMontant(c.s) ? vir++ : sous(c) && ent++; }));
  const nombre = ent > 3 * vir ? (c) => estMontant(c.s) || sous(c) : (c) => estMontant(c.s);
  // Colonnes de montants : les nombres d'une même colonne finissent au même endroit.
  P.forEach((L, i) => { const t = tetes[i]; L.forEach((l, k) => { if (t && k <= t.bas) return; for (const c of l.C) if (nombre(c)) { const g = droites.find((d) => Math.abs(d.x1 - c.x1) < 4); if (g) { g.x1 += (c.x1 - g.x1) / ++g.n; g.x = Math.min(g.x, c.x); } else droites.push({ x: c.x, x1: c.x1, n: 1 }); } }); });
  if (modele) {
    cols = modele.map((c) => ({ ...c, role: roles(c.s)[0]?.role || "?" })).sort((a, b) => a.x - b.x); const N = cols.filter((c) => NUM.has(c.role));
    for (const d of droites) { let bon = null, note = -1e9; for (const c of N) { const commun = Math.min(d.x1, c.x1) - Math.max(d.x, c.x), n = commun > 0 ? 1000 - Math.abs(d.x1 - c.x1) : -Math.min(Math.abs(d.x1 - c.x1), Math.abs(d.x1 - (c.x + c.x1) / 2)); if (n > note) { note = n; bon = c; } } d.col = note > -45 ? cols.indexOf(bon) : -1; }
  } else { // pas de titres : une date, un texte, puis une colonne par alignement
    const D = droites.filter((d) => d.n > 1).sort((a, b) => a.x1 - b.x1).slice(0, 6); cols = [{ s: "", role: "d", x: 0, x1: 60 }, { s: "", role: "l", x: 61, x1: 62 }, ...D.map((d) => ({ s: "", role: "?", x: d.x, x1: d.x1 }))]; for (const d of droites) d.col = D.indexOf(d) >= 0 ? D.indexOf(d) + 2 : -1;
  }
  const dat = cols.map((c, i) => ("dv".includes(c.role) ? i : -1)).filter((i) => i >= 0), txt = cols.map((c, i) => (!NUM.has(c.role) && !"dv".includes(c.role) ? i : -1)).filter((i) => i >= 0), xLib = txt.length ? Math.min(...txt.map((i) => cols[i].x)) : 0;
  const kModele = premier >= 0 ? new Set(cols.map((c) => c.role)) : null, etranger = (l) => { if (!kModele || !(kModele.has("-") && kModele.has("+")) || l.C.length < 4 || l.C.some((c) => /\d/.test(c.s) || c.s.length > 30)) return false; const S = fonctions(l); return S.has("d") && (S.has("m") || S.has("n")) && !S.has("-") && !S.has("+") && !S.has("s"); };
  const kSolde = cols.findIndex((c) => c.role === "s"); let produit = null, aPart = false, laisses = 0; const noms = new Set(), avis = [];
  P.forEach((L, i) => {
    const t = tetes[i], depuis = t ? t.bas + 1 : 0; let avant = null, xSuite = null;
    if (modele) { const p = produitDe(L, t ? t.haut : L.length); if (p && p !== produit) { produit = p; aPart = i > premier && TITRES_A_PART.test(p); } if (aPart) { const n = t ? L.slice(depuis).filter((l) => l.C.some((c) => morceaux(c.s)) && l.C.some((c) => estMontant(c.s))).length : 0; laisses += n; if (n) noms.add(produit); return; } }
    if (t) { for (const l of L.slice(0, t.haut)) { if (i === premier) T.push(l.C.map((c) => c.s)); else dehors(l); if (i === premier) entete += joindre(l) + "\n"; } T.push(cols.map((c) => c.s)); } else if (i === 0 && !modele) entete = L.slice(0, 15).map(joindre).join("\n");
    let dehorsJusque = false; const X = L.slice(depuis).map((l) => {
      if (t && joindre(l) === t.signe) { dehorsJusque = false; return { l, titres: true }; } // un autre tableau sur la même page
      if (etranger(l)) dehorsJusque = true; if (dehorsJusque) { if (l.C.some((c) => morceaux(c.s)) && l.C.some((c) => estMontant(c.s))) laisses++; return { l, dehors: true }; }
      const r = cols.map(() => ""), poser = (c, s) => { r[c] = r[c] ? `${r[c]} ${s}` : s; }; let k = 0, nb = 0, xl = null;
      for (const c of l.C) {
        if (nombre(c)) { const d = droites.find((x) => Math.abs(x.x1 - c.x1) < 4.5); if (d && d.col >= 0 && !r[d.col]) { r[d.col] = c.s; nb++; continue; } if (nb && modele && kSolde >= 0 && !r[kSolde]) { r[kSolde] = c.s; nb++; continue; } } // à droite du montant de l'opération, sans colonne à lui : c'est le solde
        if (k < Math.max(1, dat.length) && dat.length && morceaux(c.s) && (c.x < xLib + 60 || (modele && dat.some((x) => Math.abs(cols[x].x - c.x) < 25)))) { const j = modele ? dat.filter((x) => !r[x]).sort((a, b) => Math.abs(cols[a].x - c.x) - Math.abs(cols[b].x - c.x))[0] : k ? 1 : 0; if (j !== undefined && !(modele && Math.min(Math.abs(cols[j].x - c.x), Math.abs(cols[j].x1 - c.x1)) > 40)) { poser(j, c.s); k++; continue; } }
        const j = modele ? txt.filter((x) => cols[x].x <= c.x + 12).at(-1) ?? txt[0] : 1; if (j !== undefined) { xl ??= c.x; poser(j, c.s); }
      }
      return { l, r, op: k > 0 || nb > 0, date: k > 0, xl };
    });
    const colTxt = (x) => (modele ? txt.filter((c) => cols[c].x <= x + 12).at(-1) ?? txt[0] : 1), suite = (l) => { const s = cols.map(() => ""); s[colTxt(l.C[0].x)] = joindre(l); return s; }; let enTete = [];
    // Des lignes de texte entre le titre et la première opération : dans ce relevé, le libellé commence au-dessus de sa ligne de montant.
    const p = X.findIndex((o) => o.op && o.date), dessus = p > 0 && !X[p - 1].op && !X[p - 1].titres && X[p].l.y - X[p - 1].l.y < 1.6 * X[p - 1].l.h && !ligneSolde(X[p - 1].l.C[0].s);
    X.forEach((o, j) => {
      const l = o.l; if (o.dehors) { avant = null; xSuite = null; return; } if (o.titres) { T.push(cols.map((c) => c.s)); avant = null; xSuite = null; return; } if (o.op) { if (enTete.length) { const c = colTxt(enTete[0].C[0].x); o.r[c] = [...enTete.map(joindre), o.r[c]].filter(Boolean).join(" "); enTete = []; } T.push(o.r); avant = l; xSuite = o.date ? o.xl ?? (modele && txt.length ? xLib : null) : xSuite; return; }
      // Texte seul : il va avec l'opération la plus proche, au-dessus ou au-dessous. Le reste est hors tableau.
      const suivant = X[j + 1], bas = suivant?.op && suivant.date ? suivant.l.y - l.y : Infinity, haut = avant ? l.y - avant.y : Infinity, h = l.h, dedans = (!modele || txt.length > 0) && l.C.length < 4 && !ligneSolde(l.C[0].s) && l.C[0].x >= xLib - 6 && (xSuite === null || l.C[0].x < xSuite + 60);
      if (dedans && bas < haut * 0.9 && bas < 1.6 * h && (dessus || suivant.xl === null)) { enTete.push(l); return; }
      if (dedans && xSuite !== null && haut < 2.2 * h && l.C[0].x > xSuite - 6) { T.push(suite(l)); avant = l; return; }
      dehors(l); avant = null; xSuite = null;
    });
  });
  for (const l of T) if (!dat.some((c) => l[c] && l.length > 1)) for (const m of l.join(" ").match(/\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:er|\.)? \p{L}{3,10}\.? \d{4}|\p{L}{3,10}\.? \d{1,2},? \d{4}/gu) || []) { const d = morceaux(m), a = d && (d.iso || selon(d, "jma")); if (a) dates.push(a); }
  if (laisses) avis.push(noms.size ? `Ce relevé contient aussi « ${[...noms][0]} » : je n'ai pas compté ses lignes ici.` : `Ce relevé contient un autre tableau (${laisses} ligne${laisses > 1 ? "s" : ""}) que je n'ai pas compté.`);
  return { lignes: T, entete, dates, avis, autre: () => { const b = enBlocs(P); return b && { ...b, dates }; } }; // autre : la deuxième lecture, faite seulement si la première laisse un doute
}
