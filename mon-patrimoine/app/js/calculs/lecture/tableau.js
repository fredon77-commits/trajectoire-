// Cœur de la lecture : trouver les colonnes par leur titre et par leur contenu, prouver par le solde, et demander quand deux lectures sont possibles.
import { cle, hacher, propre, finCompte } from "./texte.js";
import { montant, separateur, morceaux, selon, ORDRES, deviseDe, SANS_CENTIMES, TROIS_DECIMALES, iso } from "./nombres.js";
import { recoller } from "./csv.js";
import { roles, sensDe, etatDe, ligneSolde, estTotal, SORT, ENTRE, LANGUES_JMA, LANGUES_AMJ, DEVISE_LANGUE, langueDe } from "./mots.js";
export const SEUIL = 0.8, MAX_LIGNES = 100000;
const cent = (v) => Math.sign(v) * Math.round(Math.abs(v) / 10) || 0, fr = (v) => (Math.abs(v) / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MOISFR = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" "), dateFr = (d) => { const [a, m, j] = d.split("-"); return `${+j === 1 ? "1er" : +j} ${MOISFR[m - 1]} ${a}`; };
export const nettoyer = (L) => L.map((l) => { const r = l.slice(0, 80).map((c) => propre(typeof c === "string" ? c.slice(0, 600) : c).slice(0, 400)); while (r.length && r.at(-1) === "") r.pop(); return r; }).filter((l) => l.length);

// --- où commence le tableau -------------------------------------------------------------------------
const estOp = (l) => { let d = 0, m = 0; for (const c of l) if (c && c.length < 41) { if (morceaux(c)) d++; else if (montant(c)) m++; } return d > 0 && m > 0; };
function trouverTete(T) {
  let bon = -1, note = 0; const fin = Math.min(T.length, 200); let op = -1;
  for (let i = 0; i < fin; i++) {
    const l = T[i]; if (l.length < 2) continue; if (estOp(l)) { if (op < 0) op = i; continue; }
    let n = 0; const vus = new Set(); for (const c of l) { if (!c) continue; if (/^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/.test(c) || (/\d/.test(c) && montant(c))) { n = -99; break; } const r = roles(c)[0]; if (!r || r.note < 60) continue; const k = r.role; if (!vus.has(k)) { vus.add(k); n += "dv".includes(k) ? 3 : "m-+n".includes(k) ? 3 : k === "s" ? 2 : 1; } }
    if (n < 4 || vus.size < 2 || !(vus.has("d") || vus.has("v") || vus.has("m") || vus.has("-"))) continue;
    if (T.slice(i + 1, i + 9).some(estOp)) n += 6; if (n > note) { note = n; bon = i; }
  }
  if (bon >= 0) return { tete: bon, connue: true };
  if (op > 0) { const a = T[op - 1], pleins = a.filter(Boolean).length; if (pleins >= 3 && pleins >= T[op].filter(Boolean).length - 1 && a.length >= T[op].length - 1 && !a.some((c) => /\d{3}/.test(c) || ligneSolde(c))) return { tete: op - 1, connue: false }; }
  return { tete: -1, connue: false };
}

// --- que contient chaque colonne --------------------------------------------------------------------
function* observer(T, tete) {
  const W = Math.min(80, T.reduce((w, l) => Math.max(w, l.length), 0)), D = [], M = [], C = [], lignes = [];
  for (let r = tete + 1; r < T.length; r++) if (T[r].length > 1) lignes.push(r);
  const pas = Math.max(1, Math.floor(lignes.length / 400)), ech = lignes.filter((_, i) => i % pas === 0).filter((r) => estOp(T[r])), base = ech.length ? ech : lignes.slice(0, 400);
  for (let c = 0; c < W; c++) {
    let n = 0, dates = 0, nb = 0, long = 0, dev = 0, sens = 0, compact = 0, court = 0, signes = 0, decs = 0, plus = 0, moins = 0; const vals = new Set();
    for (const r of base) { const x = T[r][c]; if (!x) continue; n++; long += x.length; if (vals.size < 500) vals.add(x); const d = morceaux(x), m = montant(x); if (d) { dates++; if (d.p?.length === 2) court++; if (/^\d{6,8}$/.test(x)) compact++; } if (m) { nb++; if (m.signe) signes++; if (m.dec) decs++; } if (deviseDe(x)) dev++; const s = sensDe(x); if (s !== undefined) { sens++; if (s > 0) plus++; else if (s < 0) moins++; } }
    C.push({ n, part: n / (base.length || 1), date: n ? dates / n : 0, nombre: n ? nb / n : 0, court: n ? court / n : 0, compact: n ? compact / n : 0, devise: n ? dev / n : 0, sens: n ? sens / n : 0, long: n ? long / n : 0, divers: vals.size, signes, decs, deuxSens: plus > 0 && moins > 0 });
    yield;
  }
  const lire = (R, f) => (c) => { if (!R[c]) { R[c] = new Array(T.length); for (let r = tete + 1; r < T.length; r++) { const x = T[r][c]; R[c][r] = x ? f(x) ?? undefined : undefined; } } return R[c]; };
  return { W, C, dates: lire(D, morceaux), montants: lire(M, montant), oublier: (c, dec) => { M[c] = undefined; const f = lire(M, (x) => montant(x, dec)); f(c); } };
}

// --- à quoi sert chaque colonne ---------------------------------------------------------------------
const POCHE = /^(current|savings?|pocket|deposit|investments?|actuel|courant|compte courant|epargne|poche|depot|coffre|corriente|ahorros?|conto|risparmi|girokonto|sparen|betaal|sparrekening|flexible.*|instant access.*)$/;
function proposer(T, tete, connue, O) {
  const titres = tete >= 0 ? T[tete] : [], P = { tete, date: null, ordre: "jma", libelle: [], montant: null, debit: null, credit: null, sens: null, solde: null, devise: null, frais: null, etat: null, compte: null, type: null, categorie: null, mcc: null };
  const R = {}, prendre = (c, role, note) => (R[role] ||= []).push({ c, note });
  for (let c = 0; c < O.W; c++) {
    const x = O.C[c], t = titres[c] || "", dev = deviseDe(t.replace(/[^\p{L}$€£¥]/gu, "")), estDate = x.date >= 0.8 && !(x.court > 0.5 && !/[/]/.test(T.slice(tete + 1).find((l) => l[c])?.[c] || "") && !"dv".includes(roles(t)[0]?.role || "?"));
    const va = (r) => ("dv".includes(r) ? estDate : r === "m" || r === "s" || r === "n" ? x.nombre >= 0.5 && !(estDate && x.compact < 0.5) : "-+f".includes(r) ? x.n === 0 || (x.nombre >= 0.5 && !estDate) : r === "e" ? x.devise >= 0.8 : r === "=" ? x.sens >= 0.9 : r === "x" ? true : !estDate);
    if (/^(product|produit|producto|prodotto|produkt|produto)$/.test(cle(t)) && x.n && T.slice(tete + 1).every((l) => !l[c] || POCHE.test(cle(l[c])))) { prendre(c, "i", 100); continue; }
    const L = roles(t).filter((r) => va(r.role)); if (L.length && "tc?".includes(L[0].role) && x.sens >= 0.95 && x.deuxSens) { prendre(c, "=", 100); continue; } if (L.length) { prendre(c, L[0].role, L[0].note); continue; }
    if (dev && x.nombre > 0.8) { prendre(c, "m", 90); continue; }
    if (roles(t).length && roles(t)[0].note > 150) continue; // titre connu, contenu qui ne va pas : on n'invente pas un autre usage
    if (estDate) prendre(c, "d", 1); else if (x.n && x.nombre >= 0.9 && !t) prendre(c, "?", 1); else if (x.n && x.nombre >= 0.9) prendre(c, "?", 1); else if (x.n && x.devise >= 0.9) prendre(c, "e", 1); else if (x.n && x.sens >= 0.95 && x.divers <= 2) prendre(c, "=", 1); else if (x.n) prendre(c, "texte", 1);
  }
  const premier = (r) => R[r]?.slice().sort((a, b) => b.note - a.note || a.c - b.c)[0]?.c ?? null, ordreCol = (r) => (R[r] || []).map((x) => x.c);
  const dd = (R.d || []).filter((x) => x.note > 50); P.date = dd.length ? (dd.find((x) => O.C[x.c].part > 0.9) || dd[0]).c : premier("v") !== null && !R.d ? premier("v") : premier("d") ?? premier("v");
  const txt = [...(R.l || []), ...(R.b || [])].filter((x) => O.C[x.c].n), simple = txt.find((x) => /simplifie/.test(cle(titres[x.c]))), autres = [...(R.texte || [])].sort((a, b) => O.C[b.c].divers * O.C[b.c].long - O.C[a.c].divers * O.C[a.c].long);
  const N = (x) => O.C[x.c].part * Math.min(1, O.C[x.c].divers / 3 + 0.3), F = (x) => O.C[x.c].part * O.C[x.c].divers, BB = (R.b || []).filter((x) => O.C[x.c].n).sort((x, y) => F(y) - F(x) || N(y) - N(x)), b = BB[0], l = (R.l || []).filter((x) => O.C[x.c].n && x !== simple).sort((x, y) => N(y) * (y.note + 50) - N(x) * (x.note + 50));
  P.libelle = [...new Set([simple?.c, b?.c, ...l.slice(0, 2).map((x) => x.c)].filter((c) => c !== undefined))].slice(0, 3); if (!P.libelle.length) P.libelle = autres.length ? [autres[0].c] : (R.t || R.c || []).slice(0, 1).map((x) => x.c);
  const vide = (r) => premier(r) ?? null; P.solde = vide("s"); P.sens = vide("="); P.devise = vide("e"); P.frais = R.f && O.C[premier("f")].n ? premier("f") : null; P.etat = vide("a"); P.type = vide("t"); P.categorie = vide("c"); P.mcc = vide("k"); P.compte = vide("i");
  P.debit = vide("-"); P.credit = vide("+"); const m = (R.m || []).slice().sort((a, b) => (O.C[b.c].n > 0) - (O.C[a.c].n > 0) || b.note - a.note || a.c - b.c); P.montant = R.n && O.C[premier("n")].nombre > 0.9 ? premier("n") : m[0]?.c ?? null;
  if (P.montant !== null && R.n && P.montant === premier("n")) P.frais = null;
  const deux = BB[1] && O.C[BB[1].c].part > 0.5 ? [BB[0].c, BB[1].c] : null; // payeur et bénéficiaire : l'un des deux est le titulaire
  return { P, titres, deux, montantsPossibles: [...new Set([P.montant, ...m.map((x) => x.c)])].filter((x) => x !== null), soldes: ordreCol("s"), nombres: O.C.map((x, c) => c).filter((c) => O.C[c].n && O.C[c].nombre >= 0.9 && !(O.C[c].date > 0.8 && O.C[c].compact > 0.5) && !(R.x || []).some((x) => x.c === c)), comptes: ordreCol("i"), inconnus: ordreCol("?"), textes: ["l", "b", "texte"].flatMap(ordreCol).sort((a, b) => a - b) };
}

// --- ordre jour et mois -----------------------------------------------------------------------------
function trouverOrdre(dates, { langue, devise, periode, demain }) {
  const L = dates.filter((d) => d?.p), courtes = L.some((d) => d.court || d.p.length === 2), possibles = ORDRES.filter((o) => (o !== "amj" || L.every((d) => d.court)) && L.every((d) => selon(d, o, () => "x")));
  if (!L.length) return { ordre: "jma", sur: true }; if (!possibles.length) return { ordre: null, sur: false }; if (possibles.length === 1) return { ordre: possibles[0], sur: true };
  const lire = Object.fromEntries(possibles.map((o) => [o, dates.map((d) => selon(d, o, (m, j) => iso(2000, m, j))).filter(Boolean)])); if (possibles.every((o) => lire[o].join() === lire[possibles[0]].join())) return { ordre: possibles[0], sur: true };
  let P = possibles; const garder = (f) => { const Q = P.filter(f); if (Q.length && Q.length < P.length) P = Q; };
  if (periode && !L.some((d) => d.p.length === 2)) garder((o) => lire[o].every((d) => d >= periode[0] && d <= periode[1]));
  if (demain && !L.some((d) => d.p.length === 2)) garder((o) => lire[o].every((d) => d <= demain));
  if (P.length > 1) { const range = (o) => { const x = lire[o]; let a = 0, b = 0; for (let i = 1; i < x.length; i++) { if (x[i] < x[i - 1]) a++; if (x[i] > x[i - 1]) b++; } return a && b ? Math.min(a, b) : 0; }; const r = P.map(range); if (new Set(lire[P[0]]).size > 2 && r.some((x) => !x) && r.some((x) => x > 0)) P = P.filter((_, i) => !r[i]); }
  if (P.length > 1 && !courtes) { const j = new Set(lire.jma?.map((d) => d.slice(0, 7))), k = new Set(lire.mja?.map((d) => d.slice(0, 7))), n = new Set(lire[P[0]]).size; if (n >= 5) { if (j.size <= 2 && k.size >= 5) P = ["jma"]; else if (k.size <= 2 && j.size >= 5) P = ["mja"]; } } // cinq jours du même mois, plutôt que le même jour de cinq mois
  if (P.length === 1) return { ordre: P[0], sur: true };
  if (LANGUES_JMA.has(langue) && !["CAD", "USD"].includes(devise)) return { ordre: P.includes("jma") ? "jma" : P[0], sur: P.includes("jma") }; if (LANGUES_AMJ.has(langue) && P.includes("amj")) return { ordre: "amj", sur: true };
  if (["GBP", "EUR", "INR", "AUD", "NZD", "ZAR", "CHF", "NGN", "KES", "GHS", "SGD", "HKD", "AED", "MAD", "TND", "DZD", "XOF", "XAF", "PLN"].includes(devise) && P.includes("jma")) return { ordre: "jma", sur: !courtes };
  return { ordre: devise === "USD" && P.includes("mja") ? "mja" : P[0], sur: false };
}

// --- le solde prouve les montants -------------------------------------------------------------------
function suite(A) { let avant = null, acc = 0, ok = 0, total = 0, debut = null, fin = null, dernier = null, trou = null; for (const o of A) { acc += o.v; if (o.s === null) continue; if (avant === null) debut = o.s - acc; else { total++; if (avant + acc === o.s) ok++; else trou ??= { apres: dernier.date, avant: o.date, ecart: o.s - avant - acc }; } avant = fin = o.s; dernier = o; acc = 0; } return { ok, total, debut, fin, date: dernier?.date ?? null, trou, bout: acc }; }
const parJour = (A) => { const J = []; for (const o of A) { if (J.length && J.at(-1)[0].date === o.date) J.at(-1).push(o); else J.push([o]); } return J; };
// Même jour dans le désordre : on remet les lignes dans l'ordre que les soldes imposent.
function reordonner(A) { const R = []; let s = null; for (const J of parJour(A)) { if (J.length > 200 || J.some((o) => o.s === null)) return null; const rang = (depart) => { const L = [...J], S = []; let x = depart; while (L.length) { const i = L.findIndex((o) => o.s === x + o.v); if (i < 0) return null; x = L[i].s; S.push(L.splice(i, 1)[0]); } return S; }; let S = null; if (s !== null) S = rang(s); else for (const o of J) if ((S = rang(o.s - o.v))) break; if (!S) return null; R.push(...S); s = S.at(-1).s; } return R; }
function enchainer(A) { // A : opérations d'un compte dans l'ordre du fichier, { v, s, date }
  const avecS = A.filter((o) => o.s !== null); if (!avecS.length) return null; if (avecS.length === 1) return { ok: 0, total: 0, seul: avecS[0] };
  if (avecS.every((o) => o.s === avecS[0].s) && A.slice(1).some((o) => o.v)) return { ok: 0, total: 0, constant: avecS[0].s };
  const d = A.map((o) => o.date).filter(Boolean), monte = d.length < 2 || d[0] <= d.at(-1), baisse = d.length < 2 || d[0] >= d.at(-1), sens = [...(monte ? [A] : []), ...(baisse ? [[...A].reverse()] : [])], R = [];
  for (const B of sens) { R.push(suite(B)); if (R.at(-1).ok === R.at(-1).total) return R.at(-1); }
  for (const B of sens) { const J = parJour(B); if (J.length > 1 && J.some((j) => j.length > 1) && J.every((j) => j.every((o) => o.s === j[0].s))) { const r = suite(J.flatMap((j) => j.map((o, i) => (i < j.length - 1 ? { ...o, s: null } : o)))); if (r.ok === r.total && r.total) return r; } const x = J.some((j) => j.length > 1) && reordonner(B); if (x) return suite(x); }
  for (const B of sens) { const t = [...B].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), r = suite(t); if (r.ok === r.total) return r; } // dates dans le désordre
  return R.sort((a, b) => b.ok - a.ok)[0];
}

// --- soldes écrits hors du tableau ------------------------------------------------------------------
const DATE_TXT = /\d{4}[-/.]\d{2}[-/.]\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{1,2}(?:er|\.)? \p{L}{3,10}\.? \d{4}|\p{L}{3,10}\.? \d{1,2},? \d{4}|\d{4}年\d{1,2}月\d{1,2}日/gu, MONTANT_TXT = /[-+\u2212]?\s?(?:\d{1,3}(?:[ .,'\u2019\u00a0\u202f]\d{3})+|\d+)[.,]\d{2,3}(?!\d)\s?(?:-(?!\d)|CR\b|DR\b)?/;
const genre0 = (c) => ligneSolde(c.replace(/\(?(?:soit )?en francs[^)]*\)?/i, " ").replace(DATE_TXT, " ").replace(MONTANT_TXT, " "));
export function soldeLigne(l) {
  for (let i = 0; i < l.length; i++) {
    const c = l[i]; if (!c || c.length > 200) continue; const type = genre0(c); if (type !== "ouverture" && type !== "cloture" && type !== "solde") continue;
    const reste = l.slice(i), dates = reste.join(" ").match(DATE_TXT) || [], neg = /d[ée]biteur|\bsoll\b|deudor|n[ée]gatif|overdrawn/i.test(reste.join(" ")); let v = null, dev = null, col = -1;
    for (let k = i + 1; k < l.length && v === null; k++) { if (!l[k] || morceaux(l[k])?.iso || (morceaux(l[k]) && !/[.,]\d{2}$/.test(l[k]))) continue; const m = montant(l[k]); if (m) { v = m; dev = m.dev; col = k; } }
    if (!v) { const s = c.replace(DATE_TXT, " "), m = s.match(MONTANT_TXT)?.[0] ?? s.match(/[-+\u2212]?\d[\d .,'\u00a0\u202f]*(?=\s?(?:€|eur|f ?cfa|dh|chf|¥|円|元))/i)?.[0]; if (m) v = montant(m.trim()); if (v) { dev = v.dev; col = i; } }
    if (v) return { type, v: neg && v.v > 0 ? -v.v : v.v, amb: v.amb, date: dates.at(-1) || l.slice(0, i).find((x) => morceaux(x)) || null, dev, col };
  }
  return null;
}
const rubriqueDe = (t) => { const c = cle(t), s = "(?:(?:other|electronic|customer|card|atm|debit card|atm and debit card|total|and|autres|vos) )*"; return c.length > 60 || /\d/.test(c) ? 0 : new RegExp(`^${s}(?:withdrawals?|debits?|checks?|purchases|payments|fees|service fees|retraits|depenses|debits|prelevements)\\b(?!.*\\b(?:deposits?|credits?)\\b)`).test(c) ? -1 : new RegExp(`^${s}(?:deposits?|credits?|additions|versements|virements recus|remises)\\b(?!.*\\b(?:withdrawals?|debits?)\\b)`).test(c) ? 1 : 0; };
const bornesDates = (T, ordre) => T.map((l) => [l, l.map((c) => (c && c.length < 200 ? genre0(c) : "")).find((x) => ["ouverture", "cloture", "solde"].includes(x))]).filter((x) => x[1]).slice(0, 50).flatMap(([l, type]) => (l.join(" ").match(DATE_TXT) || []).map((x) => { const d = morceaux(x); return { type, d: d && (d.iso || selon(d, ordre)) }; })).filter((x) => x.d);
const COMPTE = /\b([A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?)\b/, NUMERO = /(?:\b(?:compte|account|konto|cuenta|conto|conta|rekening|rachunek|[úu][čc]et|cont|hesap|счет|счёт|no|nr)\b|口座番号|账号|\bn[°º])[^\d*xX•]{0,25}([*xX•.\s]*\d[\d\s*xX•-]{2,28}\d(?:[A-Z]\d{0,3})?)(?![A-Za-z])/i;
export function numeroDe(lignes) { for (const l of lignes) { const s = l.join(" ").slice(0, 400), i = s.match(COMPTE); if (i && /\d{6}/.test(i[1].replace(/\s/g, ""))) return i[1].replace(/\s/g, ""); const n = s.replace(DATE_TXT, " ").match(NUMERO); if (n && n[1].replace(/\D/g, "").length >= 4) return n[1].replace(/[^\dA-Z]/g, ""); } return null; }
// Le nom écrit en tête du fichier après « Titulaire », « Kontoinhaber »… : deux à cinq mots, sans chiffre. Il sert à reconnaître ses propres virements.
const TITULAIRE = /^(?:titulaires?(?: du compte)?|nom du (?:client|titulaire)|(?:account )?holder|account (?:holder|owner)(?: name)?|customer name|konto ?inhaber(?:in)?|inhaber(?:in)?|intestatari[oa]|intestato a|titular(?:es)?(?: de la cuenta| da conta)?|rekeninghouder|wlasciciel|majitel(?: uctu)?)$/;
export function titulaireDe(lignes) { for (const l of lignes.slice(0, 40)) for (let i = 0; i < l.length; i++) { const [, a, b] = String(l[i]).match(/^([^:]{3,40}):?\s*(.*)$/) || []; if (!a) continue; const [k, v] = TITULAIRE.test(cle(a)) ? [a, b || l.slice(i + 1).find(Boolean)] : []; if (k && v && !/\d/.test(v) && v.length < 60) { const n = v.trim().split(/\s+/); if (n.length > 1 && n.length < 6) return v.trim(); } } return null; }
// Sans « Titulaire » écrit, le nom se lit dans l'adresse : une ligne de deux à cinq mots, au-dessus d'une rue ou d'un code postal, ou après « M. », « Mme ».
const CIVILITE = /^(?:m|mr|mme|mlle|monsieur|madame|mademoiselle|herr|frau|mrs|ms|miss|sr|sra|sig|sigra)\.?\s+/i, PAS_NOM = /(?:^| )(?:banque|bank|banco|banca|caisse|credit|compte|courant|cheque|cheques|releve|date|solde|agence|page|periode|du|au|iban|bic|swift|total|service|client|clients|contact|conseiller|numero|sas|sa|sarl|gmbh|ag|branch|succursale|limited|ltd|plc|konto|account|statement|kontoauszug|synthese|transactions?|operations?|rue|avenue|boulevard|cedex|france|paris|email|www|com|fr)(?= |$)/;
const RUE = /^\d{1,4}\s?(?:bis|ter|[a-d])?,?\s+\p{L}{2}|(?:^|\s)(?:rue|avenue|av\.?|bd|boulevard|chemin|impasse|all[ée]e|place|route|quai|cours|residence|street|road|stra(?:ß|ss)e|calle|via)(?:\s|$)/iu, POSTAL = /^(?:[A-Z]{1,2}-)?\d{4,5}\s+\p{L}{2}/u;
export function nomsEnTete(lignes) {
  const L = lignes.slice(0, 45), N = new Set();
  L.forEach((l, i) => l.forEach((brut, j) => { const s = String(brut ?? "").trim(), nu = s.replace(CIVILITE, "").trim(), m = nu.split(/\s+/); if (s.length > 60 || m.length < 2 || m.length > 7 || !m.every((x) => /^\p{Lu}[\p{L}'’.-]*$/u.test(x) || /^(?:de|du|des|la|le|et|ou|van|von|da|di|del|el|ben)$/i.test(x)) || PAS_NOM.test(cle(nu)) || (roles(nu)[0]?.note || 0) >= 100) return;
    const dessous = L.slice(i + 1, i + 5).flatMap((x) => (x.length === 1 ? x : [x[j], x[0]])).filter(Boolean).map(String); if (s !== nu || dessous.some((x) => (RUE.test(x) || POSTAL.test(x)) && !morceaux(x))) N.add(nu); }));
  return [...N].slice(0, 6);
}
const PAYS = { FR: "EUR", DE: "EUR", ES: "EUR", IT: "EUR", PT: "EUR", NL: "EUR", BE: "EUR", LU: "EUR", IE: "EUR", AT: "EUR", FI: "EUR", GR: "EUR", MC: "EUR", GB: "GBP", PL: "PLN", CZ: "CZK", RO: "RON", SE: "SEK", DK: "DKK", NO: "NOK", TN: "TND", DZ: "DZD", MA: "MAD", TR: "TRY", HU: "HUF", BG: "BGN" };
function deviseTexte(lignes, titres) {
  for (const t of titres) { const m = t.match(/[([\s]([A-Z]{3}|€|£|\p{L}{0,2}\$|euros?|zł|Kč|₽|₹|¥|円|元|TL|lei|kr\.?)[)\]]?\s*$/iu); const d = m && deviseDe(m[1]); if (d && !/origin|foreign|devise/i.test(t)) return d; }
  for (const l of lignes) for (let i = 0; i < l.length; i++) { const c = l[i], m = c.match(/(?:devise|monnaie|currency|w[äa]hrung|divisa|moneda|valuta|munt|waluta|m[ěe]na|moeda|para birimi|валюта|币种|通貨|العملة|compte tenu en|solde|saldo|balance|bakiye|余额|残高)[^\p{L}€$£]{0,6}\s*[:=(]?\s*\(?([A-Z]{3}\b|€|euros?\b)?/iu); if (m) { const d = (m[1] && deviseDe(m[1])) || (/^(devise|monnaie|currency|w[äa]hrung|divisa|moneda|valuta|waluta|compte tenu en)/i.test(c) && l[i + 1] && deviseDe(l[i + 1])); if (d) return d; } }
  const T = lignes.map((l) => l.join(" ")).join(" ").slice(0, 4000), x = T.match(/\d ?(€|£|zł|Kč|₽|₹|円|元|₺|FCFA|EUR|CHF|USD|GBP|MAD|TND|DZD|XOF|XAF|CAD)(?!\p{L})|\b(EUR|CHF|USD|GBP|MAD|TND|DZD|XOF|XAF|CAD) ?[-\d]/u); if (x) return deviseDe(x[1] || x[2]);
  if (/en euros?\b/i.test(T)) return "EUR"; if (/francs cfa|fcfa/i.test(T)) return "XOF"; const i = T.match(COMPTE); return (i && PAYS[i[1].slice(0, 2)]) || null;
}

// « $ » seul : américain si le fichier le montre (banque, mois avant jour), sinon on ne devine pas.
const dollar = (t, D) => (/canad|interac|\brbc\b|desjardins|\bbmo\b|scotiabank|\bcibc\b|\btd (canada|bank)/i.test(t) ? "CAD" : /austral|\bbsb\b|westpac|commbank|\bnab\b/i.test(t) ? "AUD" : /new zealand|kiwibank/i.test(t) ? "NZD" : /singapore|\bdbs\b|\bocbc\b/i.test(t) ? "SGD" : /hong kong/i.test(t) ? "HKD" : /u\.s\. bank|chase|wells fargo|bank of america|capital one|citibank|\bfdic\b|routing number|american express|\busa\b/i.test(t) || D.some((d) => d?.p?.length === 3 && +d.p[1] > 12 && +d.p[0] < 13) || /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}, \d{4}/i.test(t) ? "USD" : null);
// ----------------------------------------------------------------------------------------------------
// Des lignes sans date peuvent être des sous-totaux de rubrique. On relit sans elles si chacune est la somme de ce qui suit, et on garde la lecture que le solde confirme.
export function* lireTableau(brut, ctx = {}) {
  const a = yield* lire1(brut, ctx), S = a.sousTotaux; delete a.sousTotaux; if (a.verifie === true || !S || !S.lignes.length) return a;
  const b = yield* lire1(brut, { ...ctx, exclure: new Set(S.lignes) }); delete b.sousTotaux; return b.verifie === true || (b.comptes.length && b.verifie !== false && S.toutes && S.lignes.length > 1 && S.large) ? b : a;
}
function* lire1(brut, ctx) {
  let T = ctx.propre ? brut : nettoyer(brut), recolles = 0; const avis = [...(ctx.avis || [])], rien = (erreur) => ({ comptes: [], devise: null, verifie: null, sur: 0, tableau: T.length ? carte(P, []) : null, avis, erreur });
  let P = null, empreinte = ""; const carte = (p, questions) => ({ empreinte, lignes: T, proposition: p || { tete: -1, date: null, ordre: "jma", libelle: [], montant: null, debit: null, credit: null, sens: null, solde: null, devise: null }, questions, format: ctx.format || "csv", banque: ctx.banque || null, nom: ctx.nom || "", ...(ctx.langue !== undefined && { langue: ctx.langue }), ...(ctx.dates && { dates: ctx.dates }) });
  if (!T.length) return rien("Ce fichier est vide."); if (T.length > MAX_LIGNES) return { ...rien("Ce fichier a trop de lignes. Demande une période plus courte à ta banque."), tableau: null };
  let { tete, connue } = trouverTete(T); if (Number.isInteger(ctx.choix?.tete)) { tete = Math.max(-1, Math.min(ctx.choix.tete, T.length - 1)); connue = true; }
  if (ctx.sep === "," && tete >= 0 && T.some((l) => l.length > T[tete].length)) { const x = recoller(T, ",", T[tete].length, tete); T = x.T; recolles = x.n; }
  const O = yield* observer(T, tete), Q = proposer(T, tete, connue, O); P = Q.P;
  empreinte = hacher(`${ctx.format || "csv"}|${tete >= 0 ? T[tete].map((c) => cle(c).replace(/\d+/g, "")).join("|") : O.C.map((x) => (x.date > 0.8 ? "d" : x.nombre > 0.9 ? "n" : x.n ? "t" : "_")).join("")}`);
  const choix = ctx.choix || ctx.formats?.[empreinte] || null, appris = !ctx.choix && !!choix, garde = (c) => c === null || (Number.isInteger(c) && c >= 0 && c < O.W);
  if (choix) {
    if (Number.isInteger(choix.etat) && garde(choix.etat)) P.etat = choix.etat; // en attente ou annulé : écarté même si la personne ne montre pas cette colonne
    for (const k of ["date", "montant", "debit", "credit", "sens", "solde", "devise", "frais", "compte", "type", "categorie", "mcc"]) if (choix[k] !== undefined && garde(choix[k])) P[k] = choix[k];
    const prop = ctx.proposition || {}; if (choix.montant !== undefined && choix.montant !== null && choix.montant !== prop.montant) P.debit = P.credit = null; else if ((choix.debit ?? prop.debit) !== prop.debit || (choix.credit ?? prop.credit) !== prop.credit) P.montant = null;
    if (Array.isArray(choix.libelle) ? choix.libelle.length : Number.isInteger(choix.libelle)) P.libelle = [choix.libelle].flat().filter((c) => garde(c) && c !== null); for (const k of ["inverse", "decimale", "centimes", "annee", "fraisInclus", "premier"]) if (choix[k] !== undefined && choix[k] !== null) P[k] = choix[k];
    P.ordre = ORDRES.includes(choix.ordre) ? choix.ordre : P.ordre; if (choix.ordreSur || (prop.ordre && choix.ordre && choix.ordre !== prop.ordre)) P.ordreSur = true;
  }
  const lignes = []; for (let r = tete + 1; r < T.length; r++) lignes.push(r);
  if (P.date === null || !lignes.length) return rien(lignes.length && O.C.some((x) => x.n) ? "Je ne trouve pas les colonnes date et montant." : "Ce fichier ne contient aucune opération.");
  const parLeContenu = () => Q.inconnus.concat(Q.nombres).filter((c) => c !== P.solde).sort((a, b) => (O.C[b].signes > 0) - (O.C[a].signes > 0) || (O.C[b].decs > 0) - (O.C[a].decs > 0) || O.C[b].part - O.C[a].part)[0] ?? null;
  const devine = P.montant === null && P.debit === null && P.credit === null; if (devine) P.montant = parLeContenu(); if (devine && P.montant === null) return rien("Je ne trouve pas la colonne des montants.");
  const titres = Q.titres, langue = ctx.langue === undefined ? langueDe(titres) : ctx.langue, repere = tete >= 0 ? cle(T[tete].join("|")) : null;
  yield;

  // Écriture des nombres, colonne par colonne ; une colonne muette suit les autres.
  const argent = [...new Set([P.montant, P.debit, P.credit, P.solde, P.frais, ...Q.montantsPossibles, ...Q.nombres, ...Q.soldes].filter((c) => c !== null && c !== undefined))], seps = new Map(); let maDevise = ctx.devise || null;
  for (const c of argent) { seps.set(c, separateur(O.montants(c))); yield; }
  const clairs = [...seps.values()].filter((s) => s.dec).map((s) => s.dec), commun = clairs.length && clairs.every((x) => x === clairs[0]) ? clairs[0] : null, D = O.dates(P.date);
  const preamb = T.slice(0, Math.max(0, tete >= 0 ? tete : lignes.find((r) => D[r]) ?? 0)), premiere = lignes.find((r) => D[r]) ?? tete + 1; let finOps = premiere; for (let i = lignes.length - 1; i >= 0; i--) if (D[lignes[i]]) { finOps = lignes[i]; break; }
  const cadre = [...preamb, ...T.slice(finOps + 1, finOps + 60)];
  if (!maDevise) { const vues = new Map(); if (P.devise === null) for (const c of argent) for (const m of O.montants(c)) if (m?.dev) vues.set(m.dev, (vues.get(m.dev) || 0) + 1); maDevise = [...vues].sort((a, b) => b[1] - a[1])[0]?.[0] || deviseTexte(cadre, [P.montant, P.debit, P.credit, P.solde].filter((c) => c !== null).map((c) => titres[c] || "")) || deviseTexte([], titres.filter((_, i) => !(O.C[i] && roles(titres[i])[0]?.role === "x"))); }
  const preciser = (d) => (!d?.endsWith("?") ? d : d === "SEK?" ? { da: "DKK", no: "NOK" }[langue] || "SEK" : d === "JPY?" ? (langue === "zh" ? "CNY" : "JPY") : d === "USD?" ? (langue === "pt" ? "BRL" : langue === "fr" ? "CAD" : langue === "es" ? null : dollar(`${ctx.banque || ""} ${[...cadre, ...preamb].map((l) => l.join(" ")).join(" ").slice(0, 5000)} ${ctx.nom || ""}`, D)) : d.slice(0, 3));
  const flou = maDevise?.endsWith("?") && !(maDevise === "JPY?" && langue) && !(maDevise === "SEK?" && ["da", "no", "sv"].includes(langue)); maDevise = preciser(maDevise); let supposee = false;
  if (!maDevise && P.devise === null && DEVISE_LANGUE[langue]) { maDevise = DEVISE_LANGUE[langue]; supposee = true; }
  const questions = [], demander = (quoi, texte, choixQ) => questions.push({ quoi, texte, choix: choixQ });
  const deviseCol = P.devise !== null ? preciser(deviseDe(T[premiere]?.[P.devise])) : null, dv = maDevise || deviseCol;
  let ambigu = null;
  for (const c of argent) { const s = seps.get(c); if (!s.amb) continue; let dec = s.dec || commun; if (!dec && P.decimale) dec = P.decimale; if (!dec) { const ex = lignes.map((r) => O.montants(c)[r] && T[r][c]).find((x) => x && montant(x)?.amb), sepEx = ex.includes(",") ? "," : "."; if (dv && !TROIS_DECIMALES.has(dv)) dec = sepEx === "," ? "." : ","; else { if ([P.montant, P.debit, P.credit, P.solde].includes(c)) ambigu ??= { ex, sepEx }; dec = sepEx === "," ? "." : ","; } } O.oublier(c, dec); yield; }
  if (ambigu) { const n = ambigu.ex.replace(/[^\d.,]/g, ""), [a, b] = n.split(ambigu.sepEx); P.decimale = null; demander("decimale", `« ${ambigu.ex} », ça se lit comment ?`, [{ texte: `${a} ${b}`, valeur: { decimale: ambigu.sepEx === "," ? "." : "," } }, { texte: `${a},${b} (avec trois décimales)`, valeur: { decimale: ambigu.sepEx } }]); }

  // Dates : période écrite dans l'en-tête, ordre jour et mois, année absente.
  const demain = ctx.aujourdhui || new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), entieres = [...preamb, ...(tete < 0 ? [] : [T[tete]]), ...T.slice(finOps + 1, finOps + 60)].flatMap((l) => l.join(" ").match(DATE_TXT) || []).map(morceaux).filter((d) => d && (d.iso || (d.p && !d.court)));
  const O2 = trouverOrdre([...lignes.map((r) => D[r]).filter(Boolean)], { langue, devise: dv, demain, periode: (() => { const I = entieres.map((d) => d.iso || (selon(d, "jma") && !selon(d, "mja") ? selon(d, "jma") : selon(d, "mja") && !selon(d, "jma") ? selon(d, "mja") : null)); return I.length >= 2 && I.every(Boolean) && Math.min(...I.map(Date.parse)) < Math.max(...I.map(Date.parse)) ? [I.slice().sort()[0], I.slice().sort().at(-1)] : null; })() });
  if (O2.ordre === null) { const L = lignes.map((r) => D[r]).filter((d) => d?.p), n = (o) => L.filter((d) => selon(d, o, () => "x")).length; O2.ordre = ORDRES.slice(0, 2).sort((a, b) => n(b) - n(a))[0]; O2.sur = n(O2.ordre) >= L.length * 0.9; }
  if (O2.sur) { if (P.ordre !== O2.ordre && P.ordreSur && lignes.every((r) => !D[r] || selon(D[r], P.ordre, () => "x"))) O2.ordre = P.ordre; P.ordre = O2.ordre; } else if (!P.ordreSur) { if (!choix?.ordre) P.ordre = O2.ordre; }
  if (!O2.sur && !P.ordreSur) {
    const r = lignes.find((x) => D[x]?.p && new Set(ORDRES.map((o) => selon(D[x], o, (m, j) => iso(2000, m, j))).filter(Boolean)).size > 1), vus = new Set(), sansAn = D[r]?.p.length === 2;
    if (r !== undefined) demander("ordre", `« ${T[r][P.date]} », c'est quel jour ?`, [P.ordre, ...ORDRES.filter((o) => o !== P.ordre)].map((o) => ({ o, d: selon(D[r], o, (m, j) => iso(2000, m, j)) })).filter(({ o, d }) => d && !vus.has(d) && vus.add(d) && (o !== "amj" || D[r].court)).map(({ o, d }) => ({ texte: sansAn ? dateFr(d).replace(/ \d+$/, "") : dateFr(d), valeur: { ordre: o, ordreSur: true } })));
  }
  let sansAnnee = null; if (lignes.some((r) => D[r] && (D[r].jm || D[r].p?.length === 2))) {
    // Le relevé donne presque toujours une date complète : solde de fin, période écrite en haut (même si l'horloge du téléphone retarde), ou au moins solde de départ.
    const BD = bornesDates(T, P.ordre), dernier = (L) => L.filter(Boolean).sort().at(-1), clos = BD.some((x) => x.type === "cloture") || new Set(BD.map((x) => x.d)).size > 1, ordonner = (x) => { const d = morceaux(x); return d && (d.iso || selon(d, P.ordre)); };
    const paires = preamb.map((l) => (l.join(" ").match(DATE_TXT) || []).map(ordonner).filter(Boolean)).filter((x) => x.length > 1).flat(), sues = [...entieres.map((d) => d.iso || selon(d, P.ordre)), ...(ctx.dates || []), ...lignes.map((r) => (D[r]?.iso || D[r]?.p?.length === 3 ? selon(D[r], P.ordre) : null))].filter((d) => d && d <= demain);
    const F = clos ? BD.map((x) => x.d) : [...sues, ...paires, ...BD.map((x) => x.d)], fin = P.annee ? `${P.annee}-12-31` : dernier(F) || demain, plus = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
    const avant = (m, j) => { const a = +fin.slice(0, 4), limite = plus(fin, 6); for (const y of [a, a - 1]) { const d = iso(y, m, j); if (d && d <= limite) return d; } return iso(a - 1, m, j) || iso(a, m, j) || iso(a - 2, m, j); };
    const depart = clos || P.annee ? null : dernier(BD.map((x) => x.d)), apres = (m, j) => { const a = +depart.slice(0, 4), limite = plus(depart, -6); for (const y of [a, a + 1]) { const d = iso(y, m, j); if (d && d >= limite) return d; } return iso(a + 1, m, j) || iso(a, m, j) || iso(a + 2, m, j); };
    sansAnnee = avant; if (depart) { // un seul solde daté : de départ, ou d'arrivée ? Les opérations sont juste après, ou juste avant
      const loin = (f) => Math.max(...lignes.filter((r) => D[r] && (D[r].jm || D[r].p?.length === 2)).map((r) => selon(D[r], P.ordre, f)).filter(Boolean).map((d) => Math.abs(Date.parse(d) - Date.parse(depart)))); if (BD.some((x) => x.type === "ouverture") || (depart === fin && loin(apres) < loin(avant))) sansAnnee = apres;
    }
    if (!F.length && !P.annee) { P.annee = null; const a = +demain.slice(0, 4); demander("annee", "Ce relevé ne dit pas l'année. C'est laquelle ?", [a, a - 1, a - 2].map((y) => ({ texte: String(y), valeur: { annee: y } }))); }
  }
  const dateLigne = (r) => selon(D[r], P.ordre, sansAnnee); yield;

  // Lignes utiles : opérations, soldes écrits dans le tableau, suites de libellé, nouvelles sections.
  const textes = P.libelle.filter((c) => c !== null), L = [], bornes = [], exclus = { annule: 0, attente: 0, memo: 0 }, rejets = []; let section = 0, rubrique = 0, derniere = null, orphelin = null, herites = 0, attenteAvant = preamb, numero = numeroDe(preamb);
  const sections = [{ numero, nom: null }], argentRole = [P.montant, P.debit, P.credit].filter((c) => c !== null), plein = (r, c) => c !== null && !!T[r][c];
  for (const l of preamb) { const s = soldeLigne(l); if (s) bornes.push({ ...s, section, place: -1 }); rubrique = (l.filter(Boolean).length === 1 && rubriqueDe(l.find(Boolean))) || rubrique; }
  const largeur = tete >= 0 ? T[tete].length : 0, memoG = new Map(), gen = (c) => { if (!c) return ""; let g = memoG.get(c); if (g === undefined) memoG.set(c, (g = genre0(c))); return g; };
  for (const r of lignes) {
    const l = T[r]; if (r % 500 === 0) yield; if (ctx.exclure?.has(r)) { derniere = null; continue; }
    if (repere && cle(l.join("|")) === repere) { const n = numeroDe(attenteAvant); const a = sections[section].numero, x = (v) => String(v || "").replace(/\D/g, ""); if (n && n !== a && !(a && (x(a).includes(x(n)) || x(n).includes(x(a)))) && (ctx.format !== "pdf" || bornes.some((b) => b.section === section && b.place > 0))) { sections.push({ numero: n }); section++; for (const x of attenteAvant) { const s = soldeLigne(x); if (s) bornes.push({ ...s, section, place: -1 }); } bornes.splice(0, bornes.length, ...bornes.filter((b) => !(b.section === section - 1 && attenteAvant.includes(b.ligne)))); } derniere = null; attenteAvant = []; continue; }
    const date = dateLigne(r), tot = l.map((c, i) => (c && i !== P.date && !(O.C[i]?.nombre > 0.9 && argent.includes(i)) ? c : "")).find((c) => c && !/^[\d\s.,-]*$/.test(c)) || "", mot = textes.map((c) => l[c]).find((c) => gen(c)) || (gen(tot) ? tot : l.find((c, i) => c && c.length < 60 && i !== P.date && !argent.includes(i) && O.C[i]?.divers < 40 + O.C[i]?.n && (gen(c) === "ouverture" || gen(c) === "cloture" || estTotal(c)))) || tot, genre = gen(mot);
    const strict = genre && (genre === "ouverture" || genre === "cloture" || /^(solde|saldo|balance|kontostand|sold|zustatek|egyenleg|bakiye|остаток|余额|残高|الرصيد)( (au|en|du|crediteur|debiteur|a|al|am|per|as of|on|em|op|na|k|ke|zum|den|der|precedent) ?.*)?$/.test(cle(mot)));
    if (genre && genre !== "total" && genre !== "autre" && (!date || strict)) { const s = genre === "report" ? null : soldeLigne(l); if (s) { if (P.debit !== null && s.col === P.debit && s.v > 0) s.v = -s.v; bornes.push({ ...s, date: s.date || (date ? l[P.date] : null), section, place: L.some((o) => o.section === section) ? 1 : -1, ligne: l, iso: date }); } derniere = null; continue; }
    const e = P.etat !== null ? etatDe(l[P.etat]) : ""; if (e) { exclus[e]++; derniere = null; continue; }
    if (date && genre === "total" && estTotal(mot)) { derniere = null; continue; }
    if (!date) {
      const aM = argentRole.some((c) => plein(r, c) && O.montants(c)[r]); if (genre === "total" || genre === "autre") { if (genre === "total" && P.debit !== null && P.credit !== null) { const a = O.montants(P.debit)[r], b = O.montants(P.credit)[r]; if (a && b) sections[section].total = [Math.abs(a.v), Math.abs(b.v), L.length]; } derniere = null; continue; }
      if (aM && orphelin && !plein(r, P.date)) { derniere = { r, date: orphelin.date, section, suite: [], tete: orphelin.texte }; L.push(derniere); orphelin = null; continue; } // la date sur une ligne, le montant sur la suivante
      if (aM && plein(r, P.date) || (aM && !derniere && ctx.format === "pdf" && textes.some((c) => plein(r, c)))) { rejets.push(r); continue; } if (aM && derniere && textes.some((c) => plein(r, c))) { herites++; L.push({ r, date: derniere.date, section, suite: [] }); derniere = L.at(-1); continue; }
      if (!aM && derniere && !plein(r, P.date) && textes.some((c) => plein(r, c)) && l.filter(Boolean).length <= 2) { if (derniere.suite.length < 6) derniere.suite.push(textes.map((c) => l[c]).filter(Boolean).join(" ")); continue; }
      const R = !aM && l.filter(Boolean).length === 1 ? rubriqueDe(l.find(Boolean)) : 0; if (R) rubrique = R;
      attenteAvant.push(l); if (attenteAvant.length > 40) attenteAvant.shift(); derniere = null; continue;
    }
    const m = argentRole.map((c) => (plein(r, c) ? O.montants(c)[r] || "?" : null)); if (m.includes("?")) { rejets.push(r); continue; }
    if (m.every((x) => x === null)) { if (l.some((c, i) => c && i !== P.solde && !argentRole.includes(i) && i !== P.date && O.C[i]?.nombre > 0.9 && O.C[i].decs)) rejets.push(r); else orphelin = { date, texte: textes.map((c) => l[c]).filter(Boolean).join(" ") }; derniere = null; continue; }
    orphelin = null;
    if (tete >= 0 && l.length > largeur && connue) { rejets.push(r); continue; } // plus de cellules que de titres : les colonnes ont glissé
    derniere = { r, date, section, rubrique, suite: [] }; L.push(derniere); if (attenteAvant.length) attenteAvant = [];
  }
  for (const l of T.slice(finOps + 1, finOps + 60)) if (!bornes.some((b) => b.ligne === l)) { const s = soldeLigne(l); if (s) bornes.push({ ...s, section, place: 1, ligne: l }); }
  if (tete < 0 && L.length > 2 && textes.length) { // sans titre, une ligne du bord sans aucun libellé est presque toujours un solde
    for (const o of [L.at(-1), L[0]]) if (textes.every((c) => !T[o.r][c]) && L.filter((x) => x !== o).every((x) => textes.some((c) => T[x.r][c])) && P.montant !== null) { const v = O.montants(P.montant)[o.r]; bornes.push({ type: "cloture", v: v.v, date: T[o.r][P.date], iso: o.date, section: 0, place: 1 }); L.splice(L.indexOf(o), 1); avis.push(`La ligne du ${dateFr(o.date)} (${fr(v.v)}) n'a pas de libellé : je la prends pour un solde.`); break; }
  }
  // Fichier coupé en pleine ligne : la dernière opération n'a plus toutes ses cellules.
  { const o = L.at(-1), n = o && T[o.r].length; if (L.length > 3 && o.r === T.length - 1 && L.slice(0, -1).every((x) => T[x.r].length > n)) { L.pop(); rejets.push(o.r); avis.push("La dernière ligne du fichier est coupée : je ne l'ai pas prise."); } }
  if (!L.length) return { ...rien(rejets.length ? "Je trouve des lignes, mais pas les montants." : exclus.attente || exclus.annule ? "Toutes les opérations de ce fichier sont en attente ou annulées." : lignes.length ? "Je ne trouve aucune opération lisible dans ce fichier." : "Ce fichier ne contient aucune opération."), devise: maDevise };

  // Comptes et monnaies : jamais deux monnaies mélangées, jamais deux comptes additionnés.
  let colCompte = null; const cand = P.compte !== null ? [P.compte, ...Q.comptes.filter((c) => c !== P.compte)] : [];
  for (const c of cand) { const V = new Map(); for (const o of L) V.set(T[o.r][c] || "", (V.get(T[o.r][c] || "") || 0) + 1); if (!V.has("") && (V.size === 1 || (V.size <= 12 && L.length / V.size >= 2)) && (colCompte === null || V.size > colCompte.n)) colCompte = { c, n: V.size }; }
  colCompte = colCompte?.c ?? null; const nomCol = Q.comptes.find((c) => c !== colCompte && /\p{L}{3}/u.test(T[L[0].r][c] || ""));
  for (const o of L) { o.dev = P.devise !== null ? preciser(deviseDe(T[o.r][P.devise])) || maDevise : (P.montant !== null && preciser(O.montants(P.montant)[o.r]?.dev)) || maDevise; o.g = `${colCompte !== null ? T[o.r][colCompte] : ""}|${o.section}|${o.dev || ""}`; }
  const G = new Map(); for (const o of L) (G.get(o.g) || G.set(o.g, []).get(o.g)).push(o); yield;

  // Lecture des montants : on essaie d'abord ce que disent les titres, puis ce que le solde impose.
  const majeur = new Map(), signeMajeur = (c) => { if (!majeur.has(c)) { let p = 0, n = 0; for (const o of L) { const v = O.montants(c)[o.r]?.v; if (v > 0) p++; else if (v < 0) n++; } majeur.set(c, n > p ? -1 : 1); } return majeur.get(c); };
  const signeDansMontant = P.sens !== null && P.montant !== null && L.some((o) => O.montants(P.montant)[o.r]?.v < 0 && sensDe(T[o.r][P.sens]) === -1);
  const valeur = (r, I) => { let v; if (I.montant !== null && I.montant !== undefined) { const m = O.montants(I.montant)[r]; if (!m) return null; v = m.v; if (I.sens !== null && I.sens !== undefined) { const s = sensDe(T[r][I.sens]); if (s === undefined) return null; if (s === 0) return "memo"; if (!signeDansMontant) v = s * v; } if (I.frais !== null && I.frais !== undefined) v -= Math.abs(O.montants(I.frais)[r]?.v || 0); } else { const a = I.debit !== null ? O.montants(I.debit)[r]?.v : 0, b = I.credit !== null ? O.montants(I.credit)[r]?.v : 0; if (a === undefined && b === undefined) return null; v = -(a || 0) * (I.debit !== null ? signeMajeur(I.debit) : 1) + (b || 0) * (I.credit !== null ? signeMajeur(I.credit) : 1); } return I.inverse ? -v : v; };
  const essayer = (I, S, borne = Infinity) => { let ok = 0, total = 0; for (const A of G.values()) { const e = enchainer(A.slice(0, borne).map((o) => { const v = valeur(o.r, I); return { v: typeof v === "number" ? v : 0, s: O.montants(S)[o.r]?.v ?? null, date: o.date }; })); if (e) { ok += e.ok; total += e.total; } } return { ok, total, plein: total > 0 && ok === total }; };
  const V = [], dc = P.debit !== null || P.credit !== null, sensCol = P.sens; if (dc && P.montant !== null) { const deux = L.every((o) => (P.debit !== null && O.montants(P.debit)[o.r]?.v ? 1 : 0) + (P.credit !== null && O.montants(P.credit)[o.r]?.v ? 1 : 0) === 1); if (deux) P.montant = null; else P.debit = P.credit = null; }
  const inv = P.inverse === true; if (P.montant !== null) { const M = choix?.montant !== undefined ? [P.montant] : [P.montant, ...Q.montantsPossibles.filter((c) => c !== P.montant)]; for (const montantC of M) { const avecFrais = P.frais !== null && P.fraisInclus !== true ? [P.frais, null] : [null]; for (const frais of avecFrais) for (const sens of sensCol !== null ? [sensCol, null] : [null]) for (const inverse of [inv, !inv]) V.push({ montant: montantC, sens, frais, inverse, debit: null, credit: null }); } V.sort((a, b) => (a.inverse !== inv) - (b.inverse !== inv)); } else if (dc) V.push({ montant: null, debit: P.debit, credit: P.credit, sens: null, frais: null, inverse: false }, { montant: null, debit: P.debit, credit: P.credit, sens: null, frais: null, inverse: true });
  let I = V[0] || null, preuve = null; const soldes = choix?.solde !== undefined ? [P.solde].filter((c) => c !== null) : [...new Set([P.solde, ...Q.soldes].filter((c) => c !== null))];
  for (const S of soldes) { for (const x of V) { const e = essayer(x, S); if (e.plein) { preuve = { I: x, S, ...e }; break; } } if (preuve) break; yield; }
  if (!preuve && (!choix || devine)) { // le contenu parle : solde(n) = solde(n-1) ± montant
    const N = Q.nombres.slice(0, 9), min = connue && !devine ? 4 : 2, vaut = (x, S) => { const e = essayer(x, S, 60); return e.plein && e.total >= min && essayer(x, S).plein; };
    boucle: for (const S of N) { const divers = new Set(L.slice(0, 60).map((o) => O.montants(S)[o.r]?.v)); if (divers.size < 3) continue; for (const M of N) if (M !== S) for (const inverse of [false, true]) { const x = { montant: M, sens: null, frais: null, inverse, debit: null, credit: null }; if (vaut(x, S)) { preuve = { I: x, S }; break boucle; } } for (const a of N) for (const b of N) if (a !== b && a !== S && b !== S && O.C[a].part + O.C[b].part < 1.6) { const x = { montant: null, debit: a, credit: b, sens: null, frais: null, inverse: false }; if (vaut(x, S)) { preuve = { I: x, S }; break boucle; } } yield; }
  }
  let colonnesSures = !devine && (connue || !!choix); if (preuve) { I = preuve.I; P.solde = preuve.S; colonnesSures = true; }
  // Deux colonnes de montants qui ne disent pas la même chose, et rien pour trancher.
  else if (!choix && P.montant !== null && Q.montantsPossibles.length > 1 && Q.montantsPossibles.some((c) => c !== P.montant && O.C[c].part > 0.9 && L.some((o) => O.montants(c)[o.r] && Math.abs(O.montants(c)[o.r].v) !== Math.abs(O.montants(P.montant)[o.r]?.v ?? 0)))) colonnesSures = false;
  Object.assign(P, { montant: I.montant, debit: I.debit, credit: I.credit, sens: I.sens, frais: I.frais, inverse: I.inverse });
  let deuxCotes = 0; for (const o of L) { const v = valeur(o.r, I); if (v === "memo") { exclus.memo++; o.non = true; continue; } if (v === null) { rejets.push(o.r); o.non = true; continue; } o.v = v; if (I.montant === null && O.montants(I.debit ?? -1)?.[o.r]?.v && O.montants(I.credit ?? -1)?.[o.r]?.v) deuxCotes++; o.s = P.solde !== null ? O.montants(P.solde)[o.r]?.v ?? null : null; } yield;

  const entree = (l) => { const c = cle(textes.map((x) => l[x]).join(" ")); return ENTRE.test(c) && !SORT.test(c); };
  // Montants sans signe avec un solde par ligne : l'écart entre deux soldes donne le sens de chacun, sauf du tout premier.
  let premierFlou = null; { const A = L.filter((o) => !o.non); if (I.montant !== null && I.sens === null && P.solde !== null && G.size === 1 && A.length > 1 && A.every((o) => o.s !== null && o.v && O.montants(I.montant)[o.r].v > 0 && !/^\s*\+/.test(T[o.r][I.montant]))) {
    const a = A[0].date, z = A.at(-1).date, B = [...(a <= z ? [A] : []), ...(a >= z ? [[...A].reverse()] : [])].find((X) => X.every((o, i) => !i || Math.abs(o.s - X[i - 1].s) === Math.abs(o.v)));
    if (B) { for (let i = 1; i < B.length; i++) B[i].v = B[i].s - B[i - 1].s; const o = B[0], m = Math.abs(o.v), dep = bornes.find((b) => b.type === "ouverture")?.v; if (dep === o.s - m) o.v = m; else if (dep === o.s + m) o.v = -m; else if (P.premier) o.v = P.premier * m; else if (!(preuve && !I.inverse && entree(T[o.r]))) { o.v = -m; premierFlou = o; } preuve ||= { I, S: P.solde }; colonnesSures = true; }
  } }

  // Montants sans signe, rangés sous « Deposits » et « Withdrawals » : c'est la rubrique qui donne le sens.
  let sSigne = !!preuve; { const A = L.filter((o) => !o.non); if (!preuve && I.montant !== null && I.sens === null && !(choix?.inverse && !ctx.proposition?.inverse) && A.length && A.every((o) => o.rubrique) && new Set(A.map((o) => o.rubrique)).size === 2 && (A.every((o) => o.v > 0) || A.every((o) => o.v < 0))) { for (const o of A) o.v = Math.abs(o.v) * o.rubrique; sSigne = true; } }

  // Soldes de départ et d'arrivée, compte par compte.
  const comptes = [], preuves = [];
  for (const [g, A0] of G) {
    const A = A0.filter((o) => !o.non); if (!A.length) continue; const sec = A[0].section, seulDuGroupe = [...G.values()].filter((B) => B[0].section === sec).length === 1, jours = A.map((o) => o.date).sort(), somme = A.reduce((t, o) => t + o.v, 0), e = P.solde !== null ? enchainer(A) : null; let debut = null, fin = null, dateFin = null, ok = null, trou = null;
    if (e?.total) { if (e.ok === e.total) { ok = true; } else { ok = false; trou = e.trou; } debut = e.debut; fin = e.fin; dateFin = e.date; if (ok && e.bout) ok = null; } else if (e?.constant !== undefined) { fin = e.constant; dateFin = jours.at(-1); } else if (e?.seul) { fin = e.seul.s; dateFin = e.seul.date; if (e.seul.date !== jours.at(-1)) fin = dateFin = null; }
    const B = seulDuGroupe || G.size === 1 ? bornes.filter((b) => b.section === sec).map((b) => ({ ...b, iso: b.iso || (b.date ? selon(morceaux(b.date), P.ordre, sansAnnee) : null) })) : [];
    let bd = B.find((b) => b.type === "ouverture") || null, bf = B.filter((b) => b.type === "cloture").at(-1) || null; const N = B.filter((b) => b.type === "solde");
    if (N.length) { const t = N.every((b) => b.iso) ? [...N].sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : a.place - b.place)) : N; if (t.length > 1) { bd ||= t[0]; bf ||= t.at(-1); } else { const b = t[0]; if (bd) bf ||= b; else if (bf) bd ||= b; else if (b.iso && b.iso < jours[0]) bd = b; else if (b.place > 0 || (ctx.format !== "pdf" && (!b.iso || b.iso >= jours.at(-1)))) bf = b; else if (ctx.format === "pdf") bd = b; } }
    if (bd && bf && bd !== bf) { let juste = bd.v + somme === bf.v; if (!juste && !preuve && I.montant !== null && I.sens === null && bd.v - somme === bf.v && (choix?.inverse ?? null) === null) { for (const o of A) o.v = -o.v; P.inverse = I.inverse = !I.inverse; juste = true; } if (juste) { if (ok === null) ok = true; sSigne = true; } else if (ok !== true || (bd.type === "ouverture" && bf.type === "cloture")) ok = false; if (e?.total ? !juste : true) { debut = bd.v; fin = bf.v; dateFin = bf.iso || jours.at(-1); } }
    else if (fin === null && bf) { fin = bf.v; dateFin = bf.iso || jours.at(-1); if (dateFin < jours.at(-1)) fin = dateFin = null; } else if (bd && debut === null) debut = bd.v;
    const tt = sections[sec].total; if (ok === null && tt && seulDuGroupe) { const d = A.reduce((t, o) => t + Math.min(0, o.v), 0), c = A.reduce((t, o) => t + Math.max(0, o.v), 0); if (-d === tt[0] && c === tt[1]) { ok = true; sSigne = true; } }
    if (trou) avis.push(`Entre le ${dateFr(trou.apres)} et le ${dateFr(trou.avant)}, le solde ne suit pas : il manque peut-être une ligne de ${fr(trou.ecart)}.`);
    preuves.push(ok); const num = colCompte !== null ? T[A[0].r][colCompte] : sections[sec].numero || "", fin4 = finCompte(num);
    comptes.push({ cle: num ? hacher(`${num}|${G.size > 1 ? A[0].dev || "" : ""}`) : comptes.length ? String(comptes.length + 1) : "1", nom: (nomCol !== undefined && colCompte !== null && T[A[0].r][nomCol]) || (colCompte !== null && /\p{L}{4}/u.test(num) && !/^\p{L}{2}\d/u.test(num) ? num : "Compte"), fin4, devise: A[0].dev || null, ops: A, debut, fin, dateFin });
    yield;
  }
  const verifie = preuves.length && preuves.every((x) => x === true) ? true : preuves.includes(false) ? false : null, prouve = verifie === true;

  // Doutes : tout ce que le fichier ne permet pas de trancher devient une question.
  let titulaire = null; if (Q.deux) { const V = new Map(); for (const o of L) { const x = T[o.r][Q.deux[1]]; if (x) V.set(x, (V.get(x) || 0) + 1); } const [x, n] = [...V].sort((a, b) => b[1] - a[1])[0] || []; if (n > L.length / 2) titulaire = x; }
  const ops = comptes.flatMap((c) => c.ops), lab = (o) => { const p = []; for (const c of textes) { const x = Q.deux?.[0] === c && titulaire && T[o.r][c] === titulaire ? T[o.r][Q.deux[1]] || T[o.r][c] : T[o.r][c]; if (x && !p.some((y) => y.toLowerCase().includes(x.toLowerCase()))) p.push(x); } return [...(o.tete ? [o.tete] : []), ...p, ...(o.suite || [])].join(" ").slice(0, 160).trim() || (P.type !== null && T[o.r][P.type]) || "Opération"; };
  if (!sSigne && verifie !== true && I.montant !== null && I.sens === null && (choix?.inverse ?? null) === null) {
    let neg = 0, pos = 0, bien = 0, mal = 0, marques = 0; for (const o of ops) { const m = O.montants(I.montant ?? P.montant)?.[o.r]; o.v < 0 ? neg++ : pos++; if (m?.marque || /^\s*\+/.test(T[o.r][I.montant])) marques++; const s = cle(lab(o)), a = SORT.test(s), b = ENTRE.test(s); if (a !== b) (a === o.v < 0 ? bien++ : mal++); }
    const doute = !sSigne && (marques ? false : !neg ? !(mal === 0 && bien === ops.length) : pos ? (mal > bien && mal >= 2) || (!bien && pos > 3 * neg && ops.length >= 8) : mal > bien && mal >= 2);
    if (doute) { const o = ops.find((x) => SORT.test(cle(lab(x)))) || ops[0], envers = !neg ? true : mal > bien; P.inverse = null; if (envers && !I.inverse) for (const x of ops) x.v = -x.v; demander("signe", `${neg ? "Je ne suis pas sûre du sens des montants." : "Dans ce fichier, les montants n'ont pas de signe."} « ${lab(o).slice(0, 40)}, ${fr(o.v)} » : l'argent est sorti ou entré ?`, [{ texte: "Sorti de mon compte", valeur: { inverse: (O.montants(I.montant)[o.r].v > 0) } }, { texte: "Entré sur mon compte", valeur: { inverse: !(O.montants(I.montant)[o.r].v > 0) } }]); }
  }
  if (!sSigne && verifie !== true && I.montant !== null && I.sens === null && (ctx.choix?.inverse ?? null) !== null && ops.length > 1 && ops.every((o) => !O.montants(I.montant)[o.r]?.signe)) avis.push(`Rien dans ce fichier ne dit si l'argent entre ou sort. J'ai compté toutes les lignes comme des ${ops[0].v < 0 ? "sorties : vérifie les rentrées" : "rentrées : vérifie les sorties"}.`);
  if (premierFlou) { const o = premierFlou; if (ENTRE.test(cle(lab(o))) && !SORT.test(cle(lab(o)))) o.v = Math.abs(o.v); P.premier = null; demander("signe", `Les montants n'ont pas de signe. Le solde donne le sens de chacun, sauf du premier : « ${lab(o).slice(0, 40)}, ${fr(o.v)} ». L'argent est sorti ou entré ?`, [{ texte: "Sorti de mon compte", valeur: { premier: -1 } }, { texte: "Entré sur mon compte", valeur: { premier: 1 } }]); }
  const fraisVus = I.frais !== null && ops.some((o) => O.montants(I.frais)[o.r]?.v); if (fraisVus && !preuve && !prouve && (choix?.fraisInclus ?? null) === null) demander("frais", "Il y a des frais dans une colonne à part. Ils sont déjà comptés dans le montant ?", [{ texte: "Oui, déjà comptés", valeur: { fraisInclus: true } }, { texte: "Non, à ajouter", valeur: { fraisInclus: false } }]);
  if (I.montant !== null && P.centimes === undefined && dv && !SANS_CENTIMES.has(dv) && ops.length >= (ctx.format === "json" ? 3 : 8) && ops.every((o) => { const m = O.montants(I.montant)[o.r]; return m && !m.dec && !/[ .,']/.test(T[o.r][I.montant].replace(/^\D+|\D+$/g, "")) && Math.abs(m.v) >= 1e5 * (ctx.format === "json" ? 0.1 : 1); })) { const o = ops[0], x = Math.abs(o.v); P.centimes = null; demander("centimes", `« ${T[o.r][I.montant]} », ça fait combien ?`, [{ texte: fr(x), valeur: { centimes: false } }, { texte: fr(x / 100), valeur: { centimes: true } }]); }
  const k = P.centimes === true ? 0.01 : 1;
  if (!colonnesSures) demander("colonnes", "Je ne suis pas sûre des colonnes. Montre-moi la date, le libellé et le montant.", []);
  if (ctx.choix && !devine) { const i = questions.findIndex((q) => q.quoi === "colonnes"); if (i >= 0) questions.splice(i, 1); }
  let sur = prouve ? 0.98 : colonnesSures ? 0.9 : 0.5; if (questions.length) sur = Math.min(sur, 0.5); if (verifie === false) sur = Math.min(sur, 0.5);
  const R = new Set(rejets).size; if (R) { avis.push(R > 1 ? `${R} lignes n'ont pas pu être lues.` : "Une ligne n'a pas pu être lue."); if (!prouve) sur = Math.min(sur, 0.6); } if (ctx.format === "pdf" && !prouve) sur = Math.min(sur, 0.6); if (herites && !prouve) sur = Math.min(sur, 0.7); if ((deuxCotes || recolles) && !prouve) sur = Math.min(sur, 0.7);
  if (exclus.attente) avis.push(exclus.attente > 1 ? `${exclus.attente} opérations en attente, pas encore comptées.` : "Une opération en attente, pas encore comptée."); if (exclus.annule) avis.push(exclus.annule > 1 ? `${exclus.annule} opérations annulées, laissées de côté.` : "Une opération annulée, laissée de côté.");
  if (supposee) avis.push(`Le fichier ne dit pas la monnaie : je suppose ${maDevise}.`); else if (flou) avis.push(maDevise ? `Le signe de monnaie du fichier sert à plusieurs pays : je suppose ${maDevise}.` : "Le signe de monnaie du fichier sert à plusieurs pays : dis-moi lequel est le bon.");
  // Ce que disent les autres colonnes de texte (« Lohn Dezember ») : jamais dans le nom, mais utile pour ranger.
  const autresTextes = Q.textes.filter((c) => !P.libelle.includes(c) && ![P.type, P.categorie, P.mcc, P.compte, P.devise, P.etat, P.sens].includes(c)), detailDe = (r) => [...new Set(autresTextes.map((c) => T[r][c]).filter((x) => x && /\p{L}{2}/u.test(x)))].join(" ").slice(0, 160), porteur = titulaire || titulaireDe(T.slice(0, Math.max(0, tete))), enTete = nomsEnTete(T.slice(0, Math.max(0, tete)));
  const sortie = comptes.map((c) => ({ cle: c.cle, nom: c.nom, fin4: c.fin4, devise: c.devise, ops: c.ops.filter((o) => cent(o.v * k)).map((o) => { const x = { date: o.date, libelle: lab(o), montant: cent(o.v * k) }; if (P.categorie !== null && T[o.r][P.categorie]) x.categorie = T[o.r][P.categorie].slice(0, 60); if (P.type !== null && T[o.r][P.type]) x.type = T[o.r][P.type].slice(0, 60); const mcc = P.mcc !== null && T[o.r][P.mcc]?.match(/^\d{4}$/)?.[0]; if (mcc) x.mcc = mcc; const d = detailDe(o.r); if (d) x.detail = d; return x; }), ...(porteur ? { titulaire: porteur } : {}), ...(enTete.length ? { noms: enTete } : {}), soldeDebut: c.debut === null ? null : cent(c.debut * k), soldeFin: c.fin === null ? null : cent(c.fin * k), dateSolde: c.fin === null ? null : c.dateFin })).filter((c) => c.ops.length);
  if (!sortie.length) return rien("Tous les montants de ce fichier sont à zéro.");
  const parDevise = {}; for (const c of sortie) parDevise[c.devise || ""] = (parDevise[c.devise || ""] || 0) + c.ops.length; const devise = Object.entries(parDevise).sort((a, b) => b[1] - a[1])[0][0] || null; if (Object.keys(parDevise).length > 1) avis.push(`Ce fichier mélange plusieurs monnaies (${Object.keys(parDevise).filter(Boolean).join(", ")}) : une par compte.`);
  if (sur < SEUIL && !questions.length && verifie !== false) questions.push({ quoi: "colonnes", texte: R ? "Certaines lignes m'échappent. Vérifie que j'ai pris les bonnes colonnes." : ctx.format === "pdf" ? "Ce PDF ne me permet pas de vérifier le compte. Regarde si les montants sont bons." : "Vérifie que j'ai pris les bonnes colonnes.", choix: [] });
  // Sous-totaux possibles : une ligne sans date dont le montant est la somme des opérations datées qui la suivent.
  let sousTotaux = null; if (verifie !== true && !ctx.exclure && (herites || rejets.length)) {
    const nus = lignes.filter((r) => !dateLigne(r) && !textes.some((c) => gen(T[r][c])) && !plein(r, P.date) && textes.some((c) => plein(r, c)) && argentRole.some((c) => plein(r, c) && O.montants(c)[r])), dates = L.filter((o) => !o.non && dateLigne(o.r)), bons = []; let large = false;
    nus.forEach((r, i) => { const v = valeur(r, I), D2 = dates.filter((o) => o.r > r && o.r < (nus[i + 1] ?? Infinity)); if (typeof v === "number" && D2.length && Math.abs(D2.reduce((t, o) => t + o.v, 0)) === Math.abs(v)) { bons.push(r); if (D2.length > 1) large = true; } });
    if (bons.length) sousTotaux = { lignes: bons, toutes: bons.length === nus.length, large };
  }
  return { sousTotaux, titres: tete, ...((supposee || (flou && maDevise)) && { deviseSupposee: true }), comptes: sortie, devise, verifie, sur, tableau: sur < SEUIL || ctx.montrer ? carte(P, questions) : null, avis, erreur: null, appris };
}
// Déroule la lecture d'un trait, ou en laissant l'écran respirer toutes les 12 ms.
export function derouler(g) { for (;;) { const x = g.next(); if (x.done) return x.value; } }
export async function deroulerEnDouceur(g) { let t = performance.now(); for (;;) { const x = g.next(); if (x.done) return x.value; if (performance.now() - t > 12) { await new Promise((r) => setTimeout(r)); t = performance.now(); } } }
