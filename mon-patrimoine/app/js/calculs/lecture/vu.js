// Ce qu'une IA a vu sur des photos, relu avant de compter : elle recopie, le site calcule et vérifie. Un chiffre illisible reste vide, jamais deviné.
// ranger(reponse, { jour, noms }) -> [{ genre: "placements" ou "operations", images: [rangs], lu ou releve }]
//   lu : la forme de lirePortefeuille (import.js), plus { produit, enveloppe, photo: true } ; releve : la forme de lireReleve.
import { sansAccents } from "./texte.js";
import { morceaux, selon } from "./nombres.js";
import { nombre as lireNombre } from "./portefeuille.js";
import { nonCote } from "../rapprocher.js";

const plat = (s) => sansAccents(String(s ?? "")).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), texte = (s, n = 80) => (typeof s === "string" || typeof s === "number" ? String(s).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "");
// Un nombre, ou son écriture : « 1 234,56 € », « 1,234.56 », « +12,5 % ».
export function chiffre(x) {
  if (typeof x === "number") return Number.isFinite(x) ? x : null; if (typeof x !== "string") return null; const s = x.replace(/[%€$£]|EUR|USD/g, "").trim(), v = s.lastIndexOf(","), p = s.lastIndexOf(".");
  return lireNombre(s, v >= 0 && p >= 0 ? (v > p ? "," : ".") : v >= 0 ? "," : ".");
}
const MAX = 1e10, borne = (x) => (x === null || Math.abs(x) > MAX ? null : x), nb = (x) => borne(chiffre(x)), pos = (x) => { const n = nb(x); return n !== null && n >= 0 ? n : null; };
const cts = (x) => (x === null ? null : Math.round(x * 1e10) / 1e8), entier = (x) => (x === null ? null : Math.round(x * 100)), pareil = (a, b, m = 0.012) => Math.abs(a - b) <= Math.max(0.03, Math.abs(b) * m);
const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
// Le dernier chiffre d'un code ISIN contrôle les autres : un code mal lu est retiré, pas gardé faux.
export function isinJuste(c) { const s = String(c || "").toUpperCase().replace(/\s/g, ""); if (!ISIN.test(s)) return null; const d = [...s].map((x) => (/\d/.test(x) ? x : String(x.charCodeAt(0) - 55))).join(""); let t = 0; [...d].reverse().forEach((x, i) => { let n = +x; if (i % 2) { n *= 2; if (n > 9) n -= 9; } t += n; }); return t % 10 === 0 ? s : null; }
const devise = (d) => { const s = texte(d, 8).toUpperCase(); return s === "€" ? "EUR" : s === "$" ? "USD" : s === "£" ? "GBP" : /^[A-Z]{3}$/.test(s) ? s : null; };

// « 2026-12-03 », « 03/12/2026 », « 3 déc. » ou « 12-03 » sans année : la date passée la plus proche. null si elle est dans le futur ou illisible.
export function jourVu(x, jour) {
  const s = texte(x, 40); if (!s) return null; const an = +jour.slice(0, 4), juste = (d) => (d && /^\d{4}-\d\d-\d\d$/.test(d) && d >= "1990-01-01" && d <= jour && !Number.isNaN(Date.parse(d)) ? d : null);
  if (/^\d{4}-\d\d-\d\d/.test(s)) return juste(s.slice(0, 10)); const md = /^(\d\d)-(\d\d)$/.exec(s); if (md) return juste(`${an}-${s}`) || juste(`${an - 1}-${s}`);
  const m = morceaux(s), d = m?.iso || (m && selon(m, "jma")); if (d && /\d{4}/.test(s)) return juste(d);
  const sans = /^(\d{1,2})[/. ](\d{1,2})$/.exec(s), ici = sans ? `${sans[2].padStart(2, "0")}-${sans[1].padStart(2, "0")}` : null; if (ici) return juste(`${an}-${ici}`) || juste(`${an - 1}-${ici}`);
  for (const a of [an, an - 1]) { const n = morceaux(`${s} ${a}`), e = n?.iso || (n && selon(n, "jma")); if (juste(e)) return e; } return null;
}

const TYPES = { action: "action", etf: "etf", fonds: "fonds", obligation: "obligations", "fonds-euros": "fonds-euros", scpi: "scpi", crypto: null, monetaire: "monetaire", "unite-de-compte": null, or: "or-papier", "private-equity": "private-equity", crowdfunding: "crowdfunding-immo" };
const ESPECES = /^(?:liquidites?|especes|cash|solde especes|compte especes|solde disponible|disponible|montant disponible)\b/;
// Une ligne vue. La valeur, le gain et le pourcentage disent ce qu'elle a coûté : c'est le site qui calcule.
function ligne(l, dev, avis) {
  if (!l || typeof l !== "object") return null; const nom = texte(l.nom, 60), code = texte(l.isin, 14), isin = isinJuste(code), d = devise(l.devise) || dev; if (!nom && !isin) return null;
  let q = pos(l.quantite), prix = pos(l.prix), achat = pos(l.prix_achat), v = pos(l.valeur), cout = pos(l.cout); const gain = nb(l.gain), pct = nb(l.gain_pct), dit = nom || isin; if (q === 0) q = null;
  if (code && !isin) avis.push(`Le code de « ${dit} » est mal lisible : je ne l’ai pas gardé.`);
  if (q && prix !== null && v !== null && !pareil(q * prix, v)) { if (pareil((q * prix) / 100, v)) prix = v / q; else { avis.push(`« ${dit} » : quantité et prix ne donnent pas la valeur affichée. J’ai gardé la valeur, vérifie cette ligne.`); prix = v / q; } }
  if (q && prix === null && v !== null) prix = v / q; if (v === null && q && prix !== null) v = q * prix;
  if (q && achat !== null && cout === null) cout = q * achat;
  // Le gain affiché peut porter sur la journée : il ne sert que s'il s'accorde avec le pourcentage, ou s'il est seul à parler d'un achat.
  const parGain = v !== null && gain !== null && v - gain > 0 ? v - gain : null, parPct = v !== null && pct !== null && pct > -100 ? v / (1 + pct / 100) : null, deduit = parGain !== null && parPct !== null ? (pareil(parGain, parPct, 0.02) ? parGain : null) : parGain ?? parPct;
  if (cout === null && deduit !== null) cout = deduit; else if (cout !== null && deduit !== null && !pareil(cout, deduit, 0.03)) avis.push(`« ${dit} » : le prix d’achat et le gain affichés ne vont pas ensemble. Vérifie cette ligne.`);
  if (achat === null && q && cout !== null) achat = cout / q; if (q === null && v === null) return { muette: dit };
  const sigle = /^[A-Z0-9.]{1,12}$/.test(texte(l.symbole, 14)) ? texte(l.symbole, 14) : null, t = nonCote({ nom, isin, symbole: sigle }) ? "private-equity" : texte(l.type, 24).toLowerCase(); return { nom: dit, isin, symbole: sigle, quantite: q, prix: cts(prix), prixAchat: cts(achat), valeur: entier(v), cout: entier(cout), devise: d, ...(TYPES[t] ? { classe: TYPES[t] } : {}), ...(t === "crowdfunding" ? { enveloppe: "crowdfunding" } : {}) };
}
const memeLigne = (a, b) => (a.isin && b.isin ? a.isin === b.isin : plat(a.nom) === plat(b.nom)), memesChiffres = (a, b) => a.quantite === b.quantite && a.valeur === b.valeur;
const plusPlein = (a, b) => { const r = { ...a }; for (const k in b) if (r[k] === null || r[k] === undefined) r[k] = b[k]; return r; };
// Un compte montré par son seul total sur un écran d'accueil : la ligne « montant global » de cette enveloppe.
const GLOBAUX = { pea: "pea", cto: "cto", "assurance-vie": "assurance-vie", per: "per" };

// Ce que le lecteur a vu sans en être sûr : toujours dit, avant le reste. Un chiffre douteux n'entre jamais en silence.
const citer = (L) => { const N = [...new Set(L.map((x) => texte(x, 40)).filter(Boolean))], n = N.slice(0, 4).map((x) => `« ${x} »`).join(", "); return N.length > 4 ? `${n} et ${N.length - 4} autre${N.length > 5 ? "s" : ""}` : n; }, liste = (x) => (Array.isArray(x) ? x : []);
function hesiter(D) {
  const R = [], d = citer(liste(D.doutes)), m = citer(liste(D.muets)); if (d) R.push(`Je ne suis pas sûre du montant de ${d}. Compare avec ton image.`); if (m) R.push(`Je vois ${m}, mais pas son montant : ajoute-le à la main, ou reprends la capture.`);
  if (D.incertain) R.push("Je lis des noms et des montants, mais je ne reconnais pas cet écran. Vérifie que ce sont bien des placements.");
  if (D.jour) R.push("Le pourcentage affiché est celui d’une journée ou d’une période : je ne l’ai pas pris pour ton gain."); if (D.flou) R.push("Rien sur cette image ne dit si l'argent entre ou sort. J’ai deviné d’après les noms : vérifie les plus et les moins."); return R;
}
function placements(D, ctx) {
  const avis = hesiter(D), dev = devise(D.devise), L = []; let especes = pos(D.especes), muettes = 0;
  for (const x of Array.isArray(D.lignes) ? D.lignes.slice(0, 400) : []) {
    const l = ligne(x, dev, avis); if (!l) continue; if (l.muette) { muettes++; continue; } if (!l.isin && ESPECES.test(plat(l.nom))) { especes ??= (l.valeur ?? 0) / 100; continue; }
    const i = L.findIndex((y) => memeLigne(y, l)); if (i < 0) { L.push(l); continue; } const y = L[i];
    // Deux captures qui se chevauchent montrent deux fois la même ligne : elle compte une fois, avec tout ce qu'on y a lu.
    if (!memesChiffres(y, l) && y.valeur !== null && l.valeur !== null && !pareil(y.valeur, l.valeur, 0.05)) avis.push(`« ${l.nom} » apparaît deux fois avec des montants différents : j’ai gardé le premier.`); L[i] = plusPlein(y, l);
  }
  // Rien que des cryptos : c'est un portefeuille crypto, même si l'écran ne l'écrit pas.
  const sortes = (Array.isArray(D.lignes) ? D.lignes : []).map((x) => texte(x?.type, 24).toLowerCase()), crypto = sortes.length > 0 && sortes.every((x) => x === "crypto");
  if (!L.length && !(especes > 0)) return null; if (muettes) avis.push(muettes > 1 ? `${muettes} lignes sans montant lisible n’ont pas été prises.` : "Une ligne sans montant lisible n’a pas été prise.");
  const total = entier(pos(D.total)), somme = L.reduce((t, l) => t + (l.valeur || 0), 0), avec = somme + (entier(especes) || 0), plein = total !== null && L.every((l) => l.valeur !== null), verifie = plein ? (pareil(somme / 100, total / 100) || pareil(avec / 100, total / 100) ? true : null) : null;
  if (plein && !verifie && somme < total) avis.push("Le total affiché est plus grand que ce que j’ai lu : il manque peut-être une capture."); else if (plein && !verifie) avis.push("Le total affiché ne correspond pas à la somme des lignes. Vérifie les montants.");
  return { genre: "placements", images: ctx.images, lu: { ok: true, format: "photo", photo: true, banque: texte(D.etablissement, 40) || null, produit: texte(D.produit, 80), enveloppe: texte(D.enveloppe, 20) || (crypto ? "crypto" : null), devise: dev, date: jourVu(D.date, ctx.jour), lignes: L, liquidites: especes > 0 ? entier(especes) : null, total, verifie, sur: verifie ? 0.95 : 0.8, avis: avis.slice(0, 6) } };
}
function comptes(D, ctx) {
  const avis = hesiter(D), C = [], globaux = []; let futures = 0, illisibles = 0;
  for (const c of Array.isArray(D.comptes) ? D.comptes.slice(0, 40) : []) {
    if (!c || typeof c !== "object") continue; const nom = texte(c.nom, 40) || "Compte", solde = nb(c.solde), dev = devise(c.devise) || devise(D.devise), type = texte(c.type, 20).toLowerCase();
    if (GLOBAUX[type]) { if (solde > 0) globaux.push({ nom, isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: entier(solde), cout: null, devise: dev, classe: GLOBAUX[type], enveloppe: type }); continue; }
    if (type === "credit") { avis.push(`« ${nom} » est un crédit : je ne l’importe pas, note-le à la main.`); continue; }
    const ops = []; for (const o of Array.isArray(c.operations) ? c.operations.slice(0, 1500) : []) { const m = nb(o?.montant), d = jourVu(o?.date, ctx.jour); if (m === null || !m) { illisibles++; continue; } if (!d) { futures++; continue; } ops.push({ date: d, libelle: texte(o.libelle, 90) || "Sans nom", montant: entier(m) }); }
    if (!ops.length && solde === null) continue; const f = /(\d{4})\D*$/.exec(texte(c.numero_fin, 34)), dernier = ops.map((o) => o.date).sort().at(-1), ecart = dernier ? (Date.parse(ctx.jour) - Date.parse(dernier)) / 864e5 : 0;
    // Une capture d'écran montre le solde du jour. Sur un vieux relevé en papier sans date, on ne sait pas : le solde est laissé de côté.
    const dateSolde = jourVu(c.date_solde ?? D.date, ctx.jour) || (ecart <= 12 ? ctx.jour : null);
    C.push({ cle: `photo-${ctx.images[0] ?? 0}-${C.length}`, nom, fin4: f?.[1] ?? null, devise: dev, soldeDebut: null, soldeFin: dateSolde ? entier(solde) : null, dateSolde, titulaire: null, ops });
  }
  if (illisibles) avis.push(illisibles > 1 ? `${illisibles} opérations sans montant lisible n’ont pas été prises.` : "Une opération sans montant lisible n’a pas été prise."); if (futures) avis.push(futures > 1 ? `${futures} opérations sans date lisible, ou pas encore passées, n’ont pas été prises.` : "Une opération sans date lisible, ou pas encore passée, n’a pas été prise.");
  const R = []; if (C.length) R.push({ genre: "operations", images: ctx.images, releve: { ok: true, format: "photo", banque: texte(D.etablissement, 40) || null, devise: C[0].devise, comptes: C, verifie: null, sur: 0.8, tableau: null, avis, erreur: null } });
  if (globaux.length) R.push({ genre: "placements", images: ctx.images, lu: { ok: true, format: "photo", photo: true, globaux: true, banque: texte(D.etablissement, 40) || null, produit: "", enveloppe: null, devise: null, date: jourVu(D.date, ctx.jour), lignes: globaux, liquidites: null, total: null, verifie: null, sur: 0.8, avis: C.length ? [] : avis } });
  return R;
}
export function ranger(reponse, { jour }) {
  const D = Array.isArray(reponse) ? reponse : Array.isArray(reponse?.documents) ? reponse.documents : reponse && typeof reponse === "object" && (reponse.lignes || reponse.comptes) ? [reponse] : [], R = [];
  for (const d of D.slice(0, 60)) { if (!d || typeof d !== "object") continue; const ctx = { jour, images: (Array.isArray(d.images) ? d.images : []).map(Number).filter((n) => Number.isInteger(n) && n > 0) }, p = placements(d, ctx); if (p) R.push(p); R.push(...comptes(d, ctx)); }
  return R;
}
