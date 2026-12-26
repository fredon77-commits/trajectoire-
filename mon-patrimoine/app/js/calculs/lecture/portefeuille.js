// Tableau de portefeuille exporté par un courtier, une banque ou une plateforme : nom, ISIN, quantité, prix, valeur. Rien n'est deviné : ce qui manque vaut null.
import { sansAccents } from "./texte.js";
import { morceaux, selon, deviseDe } from "./nombres.js";
const net = (s) => sansAccents(String(s ?? "").replace(/([a-zà-ÿ])([A-Z][a-zà-ÿ])/g, "$1 $2")).replace(/[\s\u00a0\u202f_]+/g, " ").trim(), ISIN = /\b[A-Z]{2}[A-Z0-9]{9}\d\b/;
// Dans l'ordre : le premier rôle dont le contenu convient est retenu. n = colonne de nombres.
const ROLES = [
  ["x", /%|pourcent|variation|perf\b|performance|rendement|\+ ?\/ ?-|(plus|moins)[ -]?(ou moins[ -])?values?|latente|\bgains?\b|profit|p ?& ?l|\bpnl\b|\bloss|poids|weight|allocation|gewinn|movement|mouvement|frais|\bfees?\b/, 0],
  ["isin", /isin/, 0], ["devise", /^(devise|currency|monnaie|wahrung|valuta|divisa|ccy)/, 0],
  ["quantite", /quantit|^qte|^nb\b|nombre|^parts?$|\bshares\b|\bunits\b|stuck|anzahl|cantidad|\btitoli\b|^qty|^holdings?$|aantal/, 1],
  ["cout", /investi|cost basis|cout (total|global|d.?acquisition)|total cost|book (value|cost)|einstandswert|(montant|valeur|total) (d.?|a l.?)?achat|prix de revient (total|global)|valore di carico|costo total/, 1],
  ["achat", /\bpru\b|\bpma\b|prix (moyen|unitaire moyen|de revient|d.?achat)|cours (moyen|d.?achat|d.?entree)|cout (moyen|unitaire)|buying|purchase price|average|\bavg\b|cost price|einstands(kurs|preis)|kauf(kurs|preis)|prezzo (medio|di carico|di acquisto)|precio (medio|de compra)|gak\b|^achat/, 1],
  ["cours", /cours|dernier|^last|cloture|closing|\bprix\b|price|kurs|valeur (liquidative|unitaire)|^vl\b|quote|prezzo|precio|cotation|slotkoers/, 1],
  ["valeur", /valorisation|montant|evaluation|valeur|market value|\bvalue\b|kurswert|^wert|controvalore|valor|^total|encours|contre-?valeur|amount|waarde/, 1],
  ["symbole", /symbol|ticker|mnemo|^code/, 0],
  ["nom", /^(name|nom|libelle|valeur|titre|instrument|support|designation|produit|product|actif|asset|security|description|holding|bezeichnung|wertpapier|titolo|descripcion|valor|fonds|fund|coin|crypto|currency|monnaie|position)/, 0],
];
const roleTitre = (t) => { const c = net(t); return c && c.length < 60 ? ROLES.filter(([, r]) => r.test(c)) : []; };
const NB = /^[^\d]{0,5}[-+]?[^\d]{0,4}\d[\d\s\u00a0\u202f.,'’]*(?:e[-+]?\d{1,2})?\s?-?[^\d]{0,12}$/i, brutNb = (t) => String(t ?? "").replace(/\u2212/g, "-").replace(/[^\d.,eE+-]/g, (c) => (/['’\s\u00a0\u202f]/.test(c) ? "" : "")).replace(/^[eE.,]+|[eE.,+]+$/g, "");
const estNb = (t) => { const s = String(t ?? "").trim(); return s.length < 40 && NB.test(s) && !morceaux(s)?.iso && !ISIN.test(s); };
// Que dit cette cellule de l'écriture des décimales ? "," "." ou null (« 1,234 » peut se lire de deux façons).
function indice(t) { const s = brutNb(t).replace(/^[-+]/, ""), v = s.includes(","), p = s.includes("."); if (!v && !p) return undefined; if (v && p) return s.lastIndexOf(",") > s.lastIndexOf(".") ? "," : "."; const c = v ? "," : ".", M = s.split(c); if (M.length > 2) return v ? "." : ","; return M[1].length !== 3 || /^0+$/.test(M[0]) || M[0].length > 3 ? c : null; }
export function nombre(t, dec = ",") { if (!estNb(t)) return null; let s = brutNb(t); const neg = /^-|-$/.test(s) || /^\(.*\)$/.test(String(t).trim()); s = s.replace(/^[-+]|-$/g, "").replaceAll(dec === "," ? "." : ",", "").replace(dec, "."); const n = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? +s : NaN; return Number.isFinite(n) ? (neg ? -n : n) : null; }
const cts = (x) => (x === null ? null : Math.round(x * 1e10) / 1e8), entier = (x) => (x === null ? null : Math.round(x * 100)), pareil = (a, b) => Math.abs(a - b) <= Math.max(0.02, Math.abs(b) * 0.01);
const VIDE = { ok: false, format: "csv", banque: null, devise: null, date: null, lignes: [], liquidites: null, total: null, verifie: null, sur: 0, avis: [], erreur: null };
export const estTitrePortefeuille = (cellules) => { const S = new Set(cellules.flatMap((c) => (estNb(c) ? [] : roleTitre(c).slice(0, 1).map((r) => r[0]))).filter((r) => r !== "x")); return S.size >= 3 && ["quantite", "isin", "cours", "achat", "cout"].some((k) => S.has(k)) ? S.size : 0; };

export function lireTablePortefeuille(T, { format = "csv", nom = "", banque = null, aujourdhui } = {}) {
  const base = { ...VIDE, format, banque }; if (!T.length) return { ...base, erreur: "Ce fichier est vide." };
  let tete = -1, note = 0; T.slice(0, 200).forEach((l, i) => { const n = estTitrePortefeuille(l); if (n > note) { note = n; tete = i; } });
  if (tete < 0) return { ...base, erreur: "Je ne trouve pas les colonnes d'un portefeuille (nom, quantité, prix). Exporte tes positions en CSV ou en Excel depuis le site de ton courtier." };
  const titres = T[tete], L = T.slice(tete + 1).filter((l) => l.some(Boolean)), W = Math.max(titres.length, ...L.slice(0, 500).map((l) => l.length)), P = {}, candidats = [];
  for (let c = 0; c < W; c++) {
    const X = L.map((l) => l[c]).filter(Boolean), n = X.length || 1, nb = X.filter(estNb).length / n, dev = X.filter((x) => /^[A-Z]{3}$|^[€$£]$/.test(x) && deviseDe(x)).length / n, isin = X.filter((x) => ISIN.test(x)).length / n; if (!X.length) continue;
    const R = roleTitre(titres[c] || ""); if (R[0]?.[0] === "x") continue;
    const r = isin > 0.5 ? "isin" : dev > 0.8 && (P.devise === undefined) && !/^(currency|monnaie|asset|coin|crypto)/.test(net(titres[c])) ? "devise" : R.find(([k, , num]) => (num ? nb >= 0.7 : nb < 0.5 && k !== "isin" && (k !== "devise" || dev > 0.8)))?.[0]; if (r) candidats.push({ c, r, euro: /eur|€/.test(net(titres[c])) });
  }
  for (const { c, r, euro } of candidats) if (P[r] === undefined || (r === "valeur" && euro)) P[r] = c;
  if (P.quantite === undefined) { const c = candidats.find((x) => x.r === "valeur" && x.c !== P.valeur && /amount|balance|solde/.test(net(titres[x.c]))); if (c) P.quantite = c.c; else if (P.valeur !== undefined && [P.isin, P.cours, P.cout, P.achat].every((c) => c === undefined)) return { ...base, erreur: "Ce fichier ressemble à un relevé de compte, pas à un portefeuille." }; }
  if (P.nom === undefined) P.nom = P.symbole ?? P.isin; if (P.nom === undefined || (P.quantite === undefined && P.valeur === undefined)) return { ...base, erreur: "Je ne trouve pas le nom et la quantité de tes placements dans ce fichier." };

  // Virgule ou point : le fichier le dit le plus souvent. Sinon, quantité × prix = valeur tranche. Sinon on le signale.
  const nums = [P.quantite, P.achat, P.cours, P.valeur, P.cout].filter((c) => c !== undefined), votes = { ",": 0, ".": 0 }; let flou = null; for (const l of L) for (const c of nums) { const i = estNb(l[c]) ? indice(l[c]) : undefined; if (i) votes[i]++; else if (i === null) flou ??= l[c]; }
  const val = (l, k, d) => (P[k] === undefined ? null : nombre(l[P[k]], d)), justes = (d) => L.filter((l) => { const q = val(l, "quantite", d), p = val(l, "cours", d), v = val(l, "valeur", d); return q && p && v && pareil(q * p, v); }).length;
  let dec = votes[","] >= votes["."] ? "," : "."; const jv = justes(","), jp = justes("."); if (jv !== jp) dec = jv > jp ? "," : "."; const doute = !!flou && jv === jp && !(votes[dec] && !votes[dec === "," ? "." : ","]);

  const avis = [], lues = [], eurValeur = P.valeur !== undefined && /eur|€/.test(net(titres[P.valeur])), dansTitre = [P.cours, ...(P.devise === undefined ? [P.valeur, P.achat] : [])].map((c) => deviseDe((titres[c] || "").match(/\(?([A-Z]{3}|[€$£])\)?\s*$/)?.[1] || "")).find(Boolean) || null; let liquidites = null, total = null, ko = 0, controles = 0, pertes = 0, etranger = false;
  const dev = (l) => { const d = (P.devise !== undefined && deviseDe(l[P.devise] || "")) || nums.map((c) => l[c]).filter(Boolean).map((x) => deviseDe(String(x).replace(/[\d\s.,'+-]/g, ""))).find(Boolean) || dansTitre || null; return d ? d.replace("?", "").slice(0, 3) : null; };
  for (const l of L) {
    const nomL = String(l[P.nom] || "").trim(), isin = (P.isin !== undefined && String(l[P.isin] || "").match(ISIN)?.[0]) || nomL.match(ISIN)?.[0] || null, c = net(nomL || l.find(Boolean)); let q = val(l, "quantite", dec), prix = val(l, "cours", dec), achat = val(l, "achat", dec), v = val(l, "valeur", dec), cout = val(l, "cout", dec), d = dev(l);
    if (/^(sous[- ]?)?totau?x?\b|^total|^valorisation (totale|globale)|^gesamt|^summe/.test(c) && !isin) { const x = v ?? l.map((y) => nombre(y, dec)).find((y) => y !== null) ?? null; if (x !== null && !/^sous/.test(c)) total = entier(x); continue; }
    if (!isin && (/^(liquidites?|especes|cash|solde especes|compte especes|barmittel|efectivo|liquidita)\b/.test(c) || /cash (balance|fund|& ?cash)/.test(c))) { const x = v ?? q; if (x !== null && (eurValeur || !d || d === "EUR")) liquidites = (liquidites ?? 0) + entier(x); else if (x !== null) avis.push(`Tes liquidités en ${d} ne sont pas reprises.`); continue; }
    if (!nomL && !isin) continue; if (q === null && v === null) { if (isin || (P.quantite !== undefined && l[P.quantite])) pertes++; continue; } if (q === 0 || (q === null && !v)) continue; if (q < 0 || v < 0) { avis.push(`« ${nomL.slice(0, 40)} » a une quantité négative : je ne l'ai pas prise.`); continue; }
    if (q && prix && v) { controles++; if (!pareil(q * prix, v)) { if (pareil((q * prix) / 100, v)) prix = v / q; /* obligation cotée en % */ else if (eurValeur && d && d !== "EUR") { prix = v / q; etranger = true; if (achat !== null) achat = null; d = "EUR"; } else { ko++; if (ko < 3) avis.push(`« ${nomL.slice(0, 40)} » : quantité et prix ne donnent pas la valeur écrite. Vérifie cette ligne.`); } } else if (eurValeur && d && d !== "EUR" && P.devise !== undefined) d = "EUR"; }
    if (q && prix === null && v !== null) prix = v / q; if (q && achat === null && cout !== null && !etranger) achat = cout / q; if (v === null && q && prix !== null) v = q * prix; if (cout === null && q && achat !== null) cout = q * achat;
    lues.push({ nom: (nomL && nomL !== isin ? nomL.replace(ISIN, "").replace(/[\s(),-]+$/, "").trim() || nomL : isin).slice(0, 60), isin, symbole: (P.symbole !== undefined && P.symbole !== P.nom && l[P.symbole] ? String(l[P.symbole]).slice(0, 20) : null), quantite: q, prix: cts(prix), prixAchat: cts(achat), valeur: entier(v), cout: entier(cout), devise: d });
  }
  if (!lues.length) return { ...base, avis, erreur: "Aucun placement lisible dans ce fichier." };
  // Une valeur achetée en plusieurs fois tient sur plusieurs lignes : on additionne, au prix moyen. Un prix d'achat manquant rend la moyenne inconnue.
  const G = new Map(); for (const x of lues) { const k = `${x.isin || net(x.nom)}|${x.devise || ""}`; (G.get(k) || G.set(k, []).get(k)).push(x); }
  const somme = (A, k) => (A.some((x) => x[k] === null) ? null : A.reduce((t, x) => t + x[k], 0)), moyen = (A, k) => { const B = A.filter((x) => x[k] !== null && x.quantite), n = B.reduce((t, x) => t + x.quantite, 0); return n ? Math.round((B.reduce((t, x) => t + x[k] * x.quantite, 0) / n) * 1e8) / 1e8 : null; };
  const lignes = [...G.values()].map((A) => (A.length < 2 ? A[0] : { ...A[0], quantite: somme(A, "quantite") === null ? null : Math.round(somme(A, "quantite") * 1e10) / 1e10, prix: moyen(A, "prix"), prixAchat: A.some((x) => x.prixAchat === null) ? null : moyen(A, "prixAchat"), valeur: somme(A, "valeur"), cout: somme(A, "cout") }));
  if (etranger) avis.push("Certains cours sont dans une autre monnaie : j'ai pris la valeur en euros écrite dans le fichier. Le prix d'achat de ces lignes reste à remplir."); if (pertes) avis.push(pertes > 1 ? `${pertes} lignes n'ont pas pu être lues.` : "Une ligne n'a pas pu être lue."); if (doute) avis.push(`« ${flou} » peut se lire de deux façons. Vérifie les quantités et les prix.`);
  const D = new Set(lignes.map((x) => x.devise)), s = lignes.reduce((t, x) => t + (x.valeur || 0), 0); let faux = ko > 0; if (total !== null && D.size === 1 && lignes.every((x) => x.valeur !== null)) { if (!pareil(s / 100, total / 100) && !pareil((s + (liquidites || 0)) / 100, total / 100)) { faux = true; avis.push("Le total écrit dans le fichier ne correspond pas à la somme des lignes : il en manque peut-être une."); } }
  const verifie = faux ? false : controles && controles >= lues.length ? true : null, dates = [...T.slice(0, tete + 1).flat(), nom].flatMap((x) => String(x || "").match(/\d{4}-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2}[/.]\d{4}|\d{1,2}(?:er)? \p{L}{3,10}\.? \d{4}/gu) || []).map((x) => { const m = morceaux(x); return m?.iso || (m?.p && (dec === "," || +m.p[0] > 12) ? selon(m, "jma") : null); }).filter((x) => x && x <= (aujourdhui || new Date(Date.now() + 864e5).toISOString().slice(0, 10))).sort();
  return { ...base, ok: true, texte: T.slice(0, tete).flat().filter(Boolean).join(" ").slice(0, 3000), devise: D.size === 1 ? [...D][0] : null, date: dates.at(-1) ?? null, lignes, liquidites, total, verifie, sur: faux || doute || pertes ? 0.5 : verifie ? 0.98 : format === "pdf" ? 0.6 : 0.85, avis };
}
