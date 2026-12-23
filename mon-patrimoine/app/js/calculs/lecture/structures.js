// Formats faits pour les machines : OFX, CAMT, MT940, CFONB. Le sens et la date y sont écrits, rien à deviner.
import { arbre, tous, un, val, attr } from "./balises.js";
import { montant, separateur, morceaux, selon, iso } from "./nombres.js";
import { hacher, propre, finCompte } from "./texte.js";
const cent = (v) => Math.sign(v) * Math.round(Math.abs(v) / 10) || 0, lib = (...L) => { const P = []; for (const x of L) { const y = propre(x); if (y && !P.some((p) => p.toLowerCase().includes(y.toLowerCase()))) P.push(y); } return P.join(" ").slice(0, 160) || "Opération"; };
// comptes bruts : { num, devise, nom, ops: [{ date, v, libelle, … }], debut, fin, date } en millièmes. Un même compte étalé sur plusieurs relevés est réuni.
function conclure(B, avis = []) {
  const G = new Map(); let ok = [];
  for (const c of B) {
    if (c.debut !== null && c.fin !== null) ok.push(c.debut + c.ops.reduce((t, o) => t + o.v, 0) === c.fin); else ok.push(c.ops.length ? null : undefined);
    const k = `${c.num || ""}|${c.devise || ""}`, x = G.get(k); if (!x) { G.set(k, { ...c, ops: [...c.ops] }); continue; }
    if (x.fin !== null && c.debut !== null && x.fin !== c.debut) { if (c.fin !== null && x.debut !== null && c.fin === x.debut) { x.ops.unshift(...c.ops); x.debut = c.debut; continue; } ok.push(false); avis.push("Les relevés de ce fichier ne se suivent pas : il en manque peut-être un."); }
    x.ops.push(...c.ops); if (c.fin !== null) { x.fin = c.fin; x.date = c.date; } else if (c.ops.length) { x.fin = null; x.date = null; } if (x.debut === null && !x.ops.length) x.debut = c.debut;
  }
  const comptes = [...G.values()].filter((c) => c.ops.length).map((c) => ({ cle: c.num ? hacher(`${c.num}|${c.devise || ""}`) : "1", nom: c.nom || "Compte", fin4: finCompte(c.num), devise: c.devise || null, ops: c.ops.filter((o) => cent(o.v)).map(({ v, date, libelle, categorie, type, mcc }) => ({ date, libelle, montant: cent(v), ...(categorie && { categorie }), ...(type && { type }), ...(mcc && { mcc }) })), soldeDebut: c.debut === null ? null : cent(c.debut), soldeFin: c.fin === null ? null : cent(c.fin), dateSolde: c.fin === null ? null : c.date }));
  ok = ok.filter((x) => x !== undefined); const verifie = ok.includes(false) ? false : ok.length && ok.every((x) => x === true) ? true : null, N = {}; for (const c of comptes) N[c.devise || ""] = (N[c.devise || ""] || 0) + c.ops.length;
  if (Object.keys(N).length > 1) avis.push(`Ce fichier mélange plusieurs monnaies (${Object.keys(N).filter(Boolean).join(", ")}) : une par compte.`);
  return { comptes, devise: Object.entries(N).sort((a, b) => b[1] - a[1])[0]?.[0] || null, verifie, sur: verifie === false ? 0.5 : verifie ? 1 : 0.95, tableau: null, avis, erreur: comptes.length ? null : "Ce fichier ne contient aucune opération." };
}

export function lireOfx(t) {
  const R = arbre(t.slice(t.search(/<OFX\b/i)), true), B = [], avis = []; let banque = val(tous(R, "fi")[0], "org") || null, perdues = 0;
  const S = [...tous(R, "stmtrs"), ...tous(R, "ccstmtrs")]; if (!S.length && tous(R, "stmttrn").length) S.push(R);
  const M = tous(R, "trnamt").map((e) => montant(e.texte)), nu = (x) => montant(x, /,/.test(x) && !x.includes(".") ? "," : "."); // la norme interdit les séparateurs de milliers : un seul signe est une décimale
  const dates = tous(R, "dtposted").map((e) => morceaux(e.texte)), ordre = ["jma", "mja"].find((o) => dates.every((d) => selon(d, o))) || "jma";
  const tousPositifs = M.every((m) => !m || m.v >= 0);
  for (const s of S) {
    const cpt = tous(s, "bankacctfrom")[0] || tous(s, "ccacctfrom")[0], solde = tous(s, "ledgerbal")[0], sv = nu(val(solde, "balamt")), ops = [];
    for (const x of tous(s, "stmttrn")) {
      const m = nu(val(x, "trnamt")), date = selon(morceaux(val(x, "dtposted")), ordre) || selon(morceaux(val(x, "dtuser")), ordre); if (!m || !date) { perdues++; continue; }
      const type = val(x, "trntype").toUpperCase(); let v = m.v; if (tousPositifs && v > 0 && /^(DEBIT|CHECK|PAYMENT|POS|ATM|FEE|SRVCHG|DIRECTDEBIT|REPEATPMT|CASH)$/.test(type)) v = -v;
      const nom = val(x, "name") || val(un(x, "payee"), "name"); ops.push({ date, v, libelle: lib(nom, val(x, "memo")), type, mcc: /^\d{4}$/.test(val(x, "sic")) ? val(x, "sic") : undefined });
    }
    const ds = selon(morceaux(val(solde, "dtasof")), ordre); B.push({ num: val(cpt, "acctid"), nom: s.nom === "ccstmtrs" ? "Carte" : { SAVINGS: "Épargne", CREDITLINE: "Crédit" }[val(cpt, "accttype").toUpperCase()], devise: val(s, "curdef").toUpperCase() || null, ops, debut: null, fin: sv ? sv.v : null, date: ds || ops.map((o) => o.date).sort().at(-1) || null });
  }
  if (perdues) avis.push(perdues > 1 ? `${perdues} lignes n'ont pas pu être lues.` : "Une ligne n'a pas pu être lue."); const r = conclure(B, avis); if (perdues) r.sur = Math.min(r.sur, 0.6);
  if (r.comptes.length && tousPositifs && r.comptes.every((c) => c.ops.every((o) => o.montant > 0)) && r.comptes.some((c) => c.ops.length > 3)) { r.sur = 0.5; avis.push("Toutes les opérations de ce fichier sont des rentrées : vérifie que c'est normal."); }
  if (!r.comptes.length && tous(R, "invstmtrs").length) r.erreur = "C'est un relevé de placements, pas un relevé de compte."; return { ...r, banque };
}

export function lireCamt(t) {
  const R = arbre(t), B = [], avis = []; let attente = 0, perdues = 0, banque = null; const mnt = (e) => { const x = montant(val(e), "."); return x && !x.signe ? x.v : null; }, sens = (e) => ({ CRDT: 1, DBIT: -1 })[val(e, "cdtdbtind").toUpperCase()], jour = (e) => selon(morceaux(val(e, "dt") || val(e, "dttm")), "jma");
  for (const s of ["stmt", "rpt", "ntfctn"].flatMap((n) => tous(R, n))) {
    const c = un(s, "acct"), num = val(c, "id", "iban") || val(c, "id", "othr", "id"), S = {}; banque ||= val(c, "svcr", "fininstnid", "nm") || null; let devise = val(c, "ccy") || null;
    for (const b of s.enfants.filter((x) => x.nom === "bal")) { const code = val(b, "tp", "cdorprtry", "cd").toUpperCase() || val(b, "tp", "cdorprtry", "prtry").toUpperCase(), v = mnt(un(b, "amt")), k = sens(b); if (v === null || !k) continue; const x = { v: k * v, date: jour(un(b, "dt")) }; if (/^(OPBD|PRCD)$/.test(code)) S.debut ??= x; if (code === "CLBD") S.fin = x; if (code === "ITBD") S.inter ??= x; devise ||= attr(un(b, "amt"), "ccy"); }
    const ops = []; for (const e of s.enfants.filter((x) => x.nom === "ntry")) {
      const sts = (val(e, "sts", "cd") || val(e, "sts")).toUpperCase(); if (/^(PDNG|INFO|FUTR)/.test(sts)) { attente++; continue; } const v = mnt(un(e, "amt")), k = sens(e), date = jour(un(e, "bookgdt")) || jour(un(e, "valdt")); if (v === null || !k || !date) { perdues++; continue; }
      devise ||= attr(un(e, "amt"), "ccy"); const T = tous(e, "txdtls"), d = T[0] || e, p = un(d, "rltdpties"), autre = k > 0 ? "dbtr" : "cdtr", nom = val(p, autre, "nm") || val(p, autre, "pty", "nm") || val(p, "ultmt" + autre, "nm") || val(p, "ultmt" + autre, "pty", "nm"), motif = tous(d, "ustrd").map((x) => val(x)).join(" ") || tous(d, "addtlrmtinf").map((x) => val(x)).join(" "), mcc = val(tous(d, "mrchntctgycd")[0]);
      ops.push({ date, v: k * v, libelle: T.length > 1 ? lib(val(e, "addtlntryinf") || nom, `(${T.length} opérations)`) : lib(nom, motif, motif || nom ? "" : val(e, "addtlntryinf") || val(d, "addtltxinf")), type: val(e, "bktxcd", "prtry", "cd") || val(e, "bktxcd", "domn", "fmly", "subfmlycd") || undefined, mcc: /^\d{4}$/.test(mcc) ? mcc : undefined });
    }
    const f = S.fin || null; B.push({ num, nom: val(c, "nm") || undefined, devise, ops, debut: S.debut?.v ?? null, fin: f ? f.v : null, date: f?.date || ops.map((o) => o.date).sort().at(-1) || null });
  }
  if (attente) avis.push(attente > 1 ? `${attente} opérations en attente, pas encore comptées.` : "Une opération en attente, pas encore comptée."); if (perdues) avis.push(perdues > 1 ? `${perdues} lignes n'ont pas pu être lues.` : "Une ligne n'a pas pu être lue."); const r = conclure(B, avis); if (perdues) r.sur = Math.min(r.sur, 0.6); return { ...r, banque };
}

const jma6 = (s) => iso("20" + s.slice(0, 2), s.slice(2, 4), s.slice(4, 6));
export function lireMt940(t) {
  const L = [], B = [], avis = []; let c = null, op = null, perdues = 0, attente = 0; for (const l of t.split(/\r?\n/)) { const m = /^:(\d{2}[A-Z]?):(.*)$/.exec(l); if (m) L.push([m[1], m[2]]); else if (L.length && !/^(-\}?|\{.*|-)$/.test(l.trim())) L.at(-1)[1] += "\n" + l; }
  const solde = (s) => { const m = /^([CD])(\d{6})([A-Z]{3})([\d,]+)/.exec(s.trim()); if (!m) return null; const v = montant(m[4].replace(/,$/, ""), ","); return v && { v: (m[1] === "D" ? -1 : 1) * v.v, date: jma6(m[2]), dev: m[3] }; };
  for (const [k, x] of L) {
    if (k === "20") { c = null; op = null; } if (!c && /^(25|28C?|60[FM]|61|34F|13D?)/.test(k)) B.push((c = { num: null, devise: null, ops: [], debut: null, fin: null, date: null })); if (!c) continue;
    if (/^25/.test(k)) c.num = x.split("\n")[0].trim().replace(/^.*\//, "").replace(/ ?[A-Z]{3}$/, "") || null;
    else if (/^60/.test(k)) { const s = solde(x); if (s) { c.debut ??= s.v; c.devise = s.dev; } } else if (/^62/.test(k)) { const s = solde(x); if (s) { c.fin = s.v; c.date = s.date; c.devise ||= s.dev; } op = null; } else if (k === "34F") c.devise ||= x.slice(0, 3);
    else if (k === "61") {
      const m = /^(\d{6})(\d{4})?\s?(R[CD]|E[CD]|[CD]R?)([A-Z])?\s?([\d.,]+)([A-Z][A-Z\d]{3})?([^\n]*)(?:\n([\s\S]*))?/.exec(x), v = m && montant(m[5].replace(/,$/, ""), ","); op = null; if (!m || !v) { perdues++; continue; } if (m[3][0] === "E") { attente++; continue; }
      const vd = jma6(m[1]); let date = vd; if (m[2] && vd) { const a = +vd.slice(0, 4), T = [a - 1, a, a + 1].map((y) => iso(y, m[2].slice(0, 2), m[2].slice(2))).filter(Boolean).sort((p, q) => Math.abs(Date.parse(p) - Date.parse(vd)) - Math.abs(Date.parse(q) - Date.parse(vd))); date = T[0] || vd; }
      if (!date) { perdues++; continue; } op = { date, v: (/^(C|RD)/.test(m[3]) ? 1 : -1) * v.v, libelle: "", type: m[6]?.slice(1), sup: `${m[8] || ""}`, ref: m[7] }; c.ops.push(op);
    } else if (k === "86" && op) op.libelle = motif86(x);
  }
  for (const b of B) for (const o of b.ops) o.libelle = lib(o.libelle || o.sup || o.ref?.replace(/^(NONREF)?\/\/.*/, "") || "");
  if (attente) avis.push(`${attente} opération${attente > 1 ? "s" : ""} en attente, pas encore comptée${attente > 1 ? "s" : ""}.`); if (perdues) avis.push(perdues > 1 ? `${perdues} lignes n'ont pas pu être lues.` : "Une ligne n'a pas pu être lue."); const r = conclure(B, avis); if (perdues) r.sur = Math.min(r.sur, 0.6); return { ...r, banque: null };
}
function motif86(x) {
  const u = x.replace(/\n/g, ""), S = u.match(/^(\d{3})?([?~>])\d{2}/);
  if (S) { const F = {}; for (const p of u.slice((S[1] || "").length).split(S[2]).slice(1)) { const k = p.slice(0, 2); F[k] = (F[k] || "") + p.slice(2); } const but = Object.keys(F).filter((k) => /^(2\d|6[0-3])$/.test(k)).sort().map((k) => F[k]).join(""), sv = /SVWZ\+(.*?)(?=(?:EREF|KREF|MREF|CRED|DEBT|ABWA|ABWE|IBAN|BIC|COAM|OAMT|PURP)\+|$)/.exec(but)?.[1], nom = (F[32] || "") + (F[33] || ""); return lib(nom, sv ?? but.replace(/^(EREF|KREF|MREF)\+\S+ ?/, ""), nom || but ? "" : F["00"]); }
  if (/^\/[A-Z]{2,10}\//.test(u)) { const g = (k) => new RegExp(`/${k}/(.*?)(?=/(?:EREF|MARF|CSID|IBAN|BIC|NAME|REMI|TRTP|ISDT|ORDP|BENM|RTRN|PREF|ADDR|ID|USTD|STRD|CNTP|TRCD|OCMT|EXCH|UDTR|UCRD|PURP|SVCL|CD|INFO)/|$)`).exec(u)?.[1] || ""; const cp = g("CNTP").split("/"); return lib(g("NAME") || cp[2], g("REMI").replace(/^\/?(USTD|STRD)\/+/, "").replace(/^\/+|\/+$/g, ""), g("NAME") || g("REMI") ? "" : u.replace(/\/[A-Z]{2,4}\//g, " ")); }
  return x.replace(/\n/g, " ");
}

// CFONB 120 : positions fixes, dernier chiffre du montant codé avec son signe.
export function lireCfonb(t) {
  const brut = t.replace(/[\r\n]+$/, ""), L = /\n/.test(brut) ? brut.split(/\r?\n/) : brut.match(/.{1,120}/gs) || [], B = [], avis = []; let c = null, perdues = 0;
  const lire = (l, n) => { const z = l.slice(90, 104), k = z[13], i = "{ABCDEFGHI".indexOf(k), j = "}JKLMNOPQR".indexOf(k); if (!/^[ \d]{13}$/.test(z.slice(0, 13)) || (i < 0 && j < 0)) return null; return (j >= 0 ? -1 : 1) * +(z.slice(0, 13).trim() + (i >= 0 ? i : j)) * 10 ** (3 - n); }, jour = (l) => { const s = l.slice(34, 40); return /^\d{6}$/.test(s) ? iso("20" + s.slice(4), s.slice(2, 4), s.slice(0, 2)) : null; };
  for (const l of L) {
    const k = l.slice(0, 2); if (!/^0[1457]$/.test(k)) { if (l.trim()) perdues++; continue; } const n = /\d/.test(l[19] || "") ? +l[19] : 2;
    if (k === "05") { const q = l.slice(45, 48), x = l.slice(48, 118).trim(); if (c?.ops.length && x) { const o = c.ops.at(-1); if (/^(LIB|LCC|LC2|NBE|NPY|RCN|LCS)$/.test(q) && o.plus.length < 4) o.plus.push(x); } continue; }
    const v = lire(l, n), date = jour(l), num = l.slice(2, 7) + l.slice(11, 16) + l.slice(21, 32); if (v === null || !date) { perdues++; continue; }
    if (k === "01") B.push((c = { num, devise: l.slice(16, 19).trim() || "EUR", ops: [], debut: v, fin: null, date: null, code: l.slice(2, 7) })); else { if (!c || c.num !== num) B.push((c = { num, devise: l.slice(16, 19).trim() || "EUR", ops: [], debut: null, fin: null, date: null, code: l.slice(2, 7) })); if (k === "07") { c.fin = v; c.date = date; } else c.ops.push({ date, v, lib: l.slice(48, 79).trim(), plus: [], type: l.slice(32, 34).trim() || undefined }); }
  }
  for (const b of B) for (const o of b.ops) o.libelle = lib(o.lib, ...o.plus); if (perdues) avis.push(perdues > 1 ? `${perdues} lignes n'ont pas pu être lues.` : "Une ligne n'a pas pu être lue."); const r = conclure(B, avis); if (perdues) r.sur = Math.min(r.sur, 0.6); return { ...r, banque: null, code: B[0]?.code };
}

// QIF et JSON : on en fait un tableau, et le même moteur décide de l'ordre des dates et des décimales.
export function tableQif(t) {
  const T = [["Date", "Bénéficiaire", "Mémo", "Montant", "Catégorie", "Compte"]]; let o = {}, compte = "", liste = false, nomC = "", bourse = 0;
  for (const brut of t.split(/\r?\n/)) {
    const l = brut.trimEnd(); if (!l) continue; if (l[0] === "!") { if (/^!Account/i.test(l)) { liste = true; } else if (/^!Type:/i.test(l)) { liste = false; if (/^!Type:(Invst|Cat|Class|Memorized|Security|Prices)/i.test(l)) bourse = 1; else bourse = 0; } o = {}; continue; }
    if (l[0] === "^") { if (liste) { nomC = o.N || nomC; compte = nomC; } else if (!bourse && (o.D || o.T)) T.push([(o.D || "").replace(/' ?(\d)$/, "'0$1").replace(/ /g, ""), /^(opening balance|solde initial)$/i.test(o.P || "") ? "Solde initial" : o.P || "", o.M || "", o.T ?? o.U ?? "", (o.L || "").replace(/^\[.*\]$/, ""), compte]); o = {}; continue; }
    const k = l[0]; if (o[k] === undefined) o[k] = l.slice(1).trim();
  }
  if (o.D && o.T !== undefined && !liste && !bourse) T.push([o.D, o.P || "", o.M || "", o.T, o.L || "", compte]); if (!compte) for (const l of T) l.length = 5; return T.length > 1 ? T : [];
}
export function tableJson(t) {
  const J = JSON.parse(t), L = []; let vus = 0; // on cherche les listes d'objets qui portent une date et un montant
  const plat = (o, p = "", R = {}, n = 0) => { for (const [k, v] of Object.entries(o)) { const c = p ? `${p}.${k}` : k; if (v && typeof v === "object" && !Array.isArray(v)) { if (n < 4) plat(v, c, R, n + 1); } else if (Array.isArray(v)) { if (v.length && v.every((x) => typeof x !== "object")) R[c] = v.join(" "); } else if (v !== null && v !== undefined && v !== "") R[c] = typeof v === "number" ? ecrire(v) : String(v); } return R; };
  const voir = (x, chemin, n) => { if (++vus > 2e6 || n > 12 || !x || typeof x !== "object") return; if (Array.isArray(x)) { if (x.length && x.filter((y) => y && typeof y === "object" && !Array.isArray(y)).length > x.length / 2) { const O = x.filter((y) => y && typeof y === "object" && !Array.isArray(y)).map((y) => plat(y)), a = O.slice(0, 50), date = a.filter((o) => Object.values(o).some((v) => morceaux(v)?.iso || morceaux(v)?.p?.length === 3)).length, m = a.filter((o) => Object.entries(o).some(([k, v]) => /amount|montant|value|importe|betrag|sum|credit|debit|total|金额/i.test(k) && montant(v))).length; if (date > a.length / 2 && m > a.length / 2) { L.push({ chemin, O }); return; } } else if (x.length > 2 && x.every(Array.isArray)) { L.push({ chemin, table: x.map((l) => l.map((c) => (typeof c === "number" ? ecrire(c) : String(c ?? "")))) }); return; } for (const [i, y] of x.entries()) voir(y, `${chemin}/${i}`, n + 1); return; } for (const [k, y] of Object.entries(x)) voir(y, `${chemin}/${k}`, n + 1); };
  voir(J, "", 0); const attente = L.filter((x) => /pending|attente/i.test(x.chemin)), B = L.filter((x) => !attente.includes(x)).sort((a, b) => (b.O || b.table).length - (a.O || a.table).length); if (!B.length) return { T: [], attente: 0 };
  if (B[0].table) return { T: B[0].table, attente: 0 };
  const forme = (x) => Object.keys(x.O[0]).slice(0, 4).join(), G = B.filter((x) => x.O && forme(x) === forme(B[0])), cles = [...new Set(G.flatMap((x) => x.O.slice(0, 200).flatMap(Object.keys)))].slice(0, 70);
  const titre = (k) => { const P = k.split("."), d = P.at(-1); return /^(value|amount|name|date|currency|code|text|content|description)$/i.test(d) && P.length > 1 ? P.slice(-2).join(" ") : d; }, plusieurs = G.length > 1;
  return { T: [[...(plusieurs ? ["Compte"] : []), ...cles.map(titre)], ...G.flatMap((x, i) => x.O.map((o) => [...(plusieurs ? [`Compte ${i + 1}`] : []), ...cles.map((k) => o[k] ?? "")]))], attente: attente.reduce((n, x) => n + (x.O || x.table).length, 0) };
}
// Nombre typé (JSON, classeur) → texte sans ambiguïté : au moins deux décimales, jamais trois.
export const ecrire = (v) => { if (!Number.isFinite(v)) return ""; const r = Math.round(v * 1e6) / 1e6; if (Number.isInteger(r)) return Math.abs(r) < 1e15 ? String(r) : ""; if (Math.abs(r) < 1e-4) return r.toFixed(10).replace(/0+$/, ""); const [a, b] = String(r).split("."); return `${a}.${b.length < 2 ? b + "0" : b.length === 3 ? b + "0" : b}`; };
