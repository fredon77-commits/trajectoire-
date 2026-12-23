// Relevés PDF : on décrit ici où tombe chaque mot ; binaires.py et binaires.cjs en font de vrais PDF.
import { d, m, FR, FRS, PT, US, DE, plus } from "./outils.mjs";
import { tirer, suite, habiller } from "./donnees.mjs";
import { f, resume, courir, C } from "./registre.mjs";
const REEL = "réelle", SUP = "supposée", J = "jj/mm/aaaa", eur = { devise: "EUR", pays: "FR" }, fin = (l) => l.at(-1).s;
export const pages = {}; // chemin → { moteur, police, pages: [[x, y, taille, alignement, texte, gras]] }
const pos = (c, o) => (c > 0 ? m(c, o) : ""), neg = (c, o) => (c < 0 ? m(-c, o) : "");

// colonnes : [x, "g|d", titre]. lignes : tableaux de cellules, ou { c, gras, titre }. Une page finit à y = 770.
function poser(chemin, { moteur = "reportlab", colonnes, tete, lignes, pied = "Relevé fictif, fabriqué pour des essais", taille = 8, pas = 12, haut = 150, bas = 770, report }) {
  const P = [[]]; let y = haut;
  const t = (x, y2, tx, { tl = taille, al = "g", g = 0 } = {}) => tx !== "" && P.at(-1).push([x, Math.round(y2 * 10) / 10, tl, al, String(tx), g ? 1 : 0]);
  const entetes = () => { colonnes.forEach(([x, al, n]) => t(x, y, n, { al, g: 1 })); y += pas + 3; };
  tete.forEach(([x, y2, tx, tl = 9, g = 0]) => t(x, y2, tx, { tl, g })); entetes();
  lignes.forEach((l, i) => {
    const o = Array.isArray(l) ? { c: l } : l;
    if (o.saut || y > bas) {
      if (report && !o.saut) { t(colonnes[1][0], y, report[0], { g: 1 }); }
      t(40, 810, pied, { tl: 6 }); t(555, 810, `Page ${P.length}`, { tl: 6, al: "d" });
      P.push([]); y = 60; t(40, 40, tete[0][2] + " (suite)", { tl: 9, g: 1 }); entetes();
      if (report && !o.saut) { t(colonnes[1][0], y, report[1], { g: 1 }); y += pas; }
      if (o.saut) return;
    }
    if (o.espace) { y += o.espace; return; }
    if (o.titre) { y += 5; t(40, y, o.titre, { g: 1, tl: taille + 1 }); y += pas + 2; if (o.entete) entetes(); return; }
    o.c.forEach((x, k) => t(colonnes[k][0], y, x, { al: colonnes[k][1], g: o.gras })); y += o.serre ? pas - 3 : pas;
  });
  t(40, 810, pied, { tl: 6 }); t(555, 810, `Page ${P.length}`, { tl: 6, al: "d" });
  pages[chemin] = { moteur, pages: P };
}
const tetes = (banque, ...l) => [[40, 45, banque, 15, 1], ...l.map((x, i) => [i % 2 ? 330 : 40, 72 + Math.floor(i / 2) * 14, x])];
// Libellé trop long : la suite passe à la ligne en dessous
const plier = (s, n) => { const r = [""]; s.trim().split(/\s+/).forEach((x) => ((r.at(-1) + " " + x).trim().length > n ? r.push(x) : (r[r.length - 1] = (r.at(-1) + " " + x).trim()))); return r; };
const couper = (l, n) => l.map((o) => ({ ...o, l: o.l.slice(0, n).trim() }));
const total = (l, s) => l.filter((o) => o.m * s > 0).reduce((t, o) => t + Math.abs(o.m), 0);

{ // Crédit Agricole : dates sans année, soldes en tête et en bas
  const l = courir(habiller(tirer("fr", 301, { n: 26 }), "ca"), 154321);
  f("fr/pdf/credit-agricole.pdf", { colonnes: C("d0 l2 -3 +4 jma"), ...eur, banque: "Crédit Agricole", forme: SUP, note: "Dates sans année : l'année vient de la date d'arrêté." }, resume(l, { debut: 154321 }));
  poser("fr/pdf/credit-agricole.pdf", { moteur: "chromium", tete: tetes("CRÉDIT AGRICOLE", "RELEVÉ DE COMPTES", "Date d'arrêté : 28 Novembre 2026", "MME ZOE FICTIVE", "Compte de Dépôt n° 00001234567", "IBAN : FR00 0000 0000 0000 0000 0000 000"), colonnes: [[40, "g", "Date opé."], [90, "g", "Date valeur"], [145, "g", "Libellé des opérations"], [470, "d", "Débit"], [550, "d", "Crédit"]], lignes: [
    { c: ["", "", "Ancien solde créditeur au 31.10.2026", "", m(154321, FR)], gras: 1 },
    ...l.flatMap((o) => plier(o.l, 38).map((x, i) => (i ? { c: ["", "", x], serre: 1 } : { c: [d(o.d, "jj.mm"), d(o.v, "jj.mm"), x, neg(o.m, FR), pos(o.m, FR)] }))),
    { c: ["", "", "Total des opérations", m(total(l, -1), FR), m(total(l, 1), FR)], gras: 1 }, { c: ["", "", `Nouveau solde ${fin(l) < 0 ? "débiteur" : "créditeur"} au 28.11.2026`, neg(fin(l), FR), pos(fin(l), FR)], gras: 1 }] });
}
{ // BNP Paribas : date de valeur après le libellé
  const l = courir(habiller(tirer("fr", 302, { n: 24 }), "bnp"), 98012);
  f("fr/pdf/bnp-paribas.pdf", { colonnes: C("d0 l1 -3 +4 jma"), ...eur, banque: "BNP Paribas", forme: SUP, note: "PDF confirmé, disposition supposée. Dates sans année." }, resume(l, { debut: 98012 }));
  poser("fr/pdf/bnp-paribas.pdf", { tete: tetes("BNP PARIBAS", "RELEVE DE COMPTE CHEQUES", "du 31 octobre 2026 au 28 novembre 2026", "RIB : 30004 00000 00000000000 00", "IBAN : FR00 0000 0000 0000 0000 0000 000"), colonnes: [[40, "g", "Date"], [80, "g", "Nature des opérations"], [385, "g", "Valeur"], [480, "d", "Débit"], [555, "d", "Crédit"]], lignes: [
    { c: ["", "SOLDE CREDITEUR AU 31.10.2026", "", "", m(98012, FR)], gras: 1 },
    ...l.flatMap((o) => plier(o.l, 52).map((x, i) => ({ c: i ? ["", x] : [d(o.d, "jj.mm"), x, d(o.v, "jj.mm"), neg(o.m, FR), pos(o.m, FR)] }))),
    { c: ["", "TOTAL DES OPERATIONS", "", m(total(l, -1), FR), m(total(l, 1), FR)], gras: 1 }, { c: ["", `SOLDE ${fin(l) < 0 ? "DEBITEUR" : "CREDITEUR"} AU 28.11.2026`, "", neg(fin(l), FR), pos(fin(l), FR)], gras: 1 }] });
}
{ // Société Générale : montants 1.234,56, deux pages avec report
  const l = courir(habiller(tirer("fr", 303, { n: 48 }), "sg"), 212000);
  f("fr/pdf/societe-generale-2-pages.pdf", { colonnes: C("d0 l2 -3 +4 jma"), ...eur, banque: "Société Générale", forme: SUP, note: "Deux pages, report du total en bas et en haut de page, frais marqués d'un astérisque." }, resume(l, { debut: 212000 }));
  poser("fr/pdf/societe-generale-2-pages.pdf", { moteur: "chromium", tete: tetes("SOCIETE GENERALE", "RELEVÉ DE COMPTE", "du 31/10/2026 au 28/11/2026", "COMPTE DE PARTICULIER - en euros", "n° 30003 00000 00000000000 00"), colonnes: [[40, "g", "Date"], [95, "g", "Valeur"], [150, "g", "Nature de l'opération"], [475, "d", "Débit"], [555, "d", "Crédit"]], report: ["*** SUITE AU VERSO ***", "*** SUITE ***"], lignes: [
    { c: ["", "", "SOLDE PRÉCÉDENT AU 31/10/2026", "", m(212000, DE)], gras: 1 },
    ...l.flatMap((o) => plier(o.l, 44).map((x, i) => ({ c: i ? ["", "", x] : [d(o.d, J), d(o.v, J), x, neg(o.m, DE) + (o.g === "frais" ? " *" : ""), pos(o.m, DE)] }))),
    { c: ["", "", "TOTAUX DES MOUVEMENTS", m(total(l, -1), DE), m(total(l, 1), DE)], gras: 1 }, { c: ["", "", "NOUVEAU SOLDE AU 28/11/2026", neg(fin(l), DE), (fin(l) > 0 ? "+ " : "") + pos(fin(l), DE)], gras: 1 }] });
}
{ // LCL
  const l = couper(courir(habiller(tirer("fr", 304, { n: 22 }), "lcl"), 45600), 46);
  f("fr/pdf/lcl.pdf", { colonnes: C("d0 l1 -3 +4 jma"), ...eur, banque: "LCL", forme: SUP }, resume(l, { debut: 45600 }));
  poser("fr/pdf/lcl.pdf", { tete: tetes("LCL", "RELEVE DE COMPTE", "du 31.10.2026 au 28.11.2026 - N° 11", "COMPTE DE DEPOTS", "Indicatif : 01234  Compte : 012345X"), colonnes: [[40, "g", "DATE"], [80, "g", "LIBELLE"], [350, "g", "VALEUR"], [480, "d", "DEBIT"], [555, "d", "CREDIT"]], lignes: [
    { c: ["", "ANCIEN SOLDE", "", "", m(45600, FR)], gras: 1 }, ...l.map((o) => [d(o.d, "jj.mm"), o.l, d(o.v, "jj.mm.aa"), neg(o.m, FR), pos(o.m, FR)]),
    { c: ["", "TOTAUX", "", m(total(l, -1), FR), m(total(l, 1), FR)], gras: 1 }, { c: ["28.11", "SOLDE EN EUROS", "", neg(fin(l), FR), pos(fin(l), FR)], gras: 1 }] });
}
{ // Caisse d'Épargne : opérations rangées par nature, avec un sous-total par rubrique
  const l = couper(courir(habiller(tirer("fr", 305, { n: 30 }), "ce"), 87654), 58), R = [["Frais bancaires et cotisations", ["frais"]], ["Paiements chèques", ["chq"]], ["Paiements carte bancaire", ["cb"]], ["Retraits carte bancaire", ["dab"]], ["Prélèvements", ["prlv"]], ["Virements reçus", ["vir+"]], ["Virements émis", ["vir-"]]];
  f("fr/pdf/caisse-epargne.pdf", { colonnes: C("d0 l1 -2 +3 jma"), ...eur, banque: "Caisse d'Épargne", forme: REEL, source: "beancount-ce 1.2.0, lecteur du PDF (PyPI)", note: "Sept rubriques avec leur sous-total, dates JJ/MM." }, resume(l.map((o) => ({ ...o, v: undefined })), { debut: 87654 }));
  poser("fr/pdf/caisse-epargne.pdf", { tete: tetes("CAISSE D'EPARGNE", "RELEVE DE COMPTES", "au 28/11/2026 - N° 11 - Page 1/2", "MME ZOE FICTIVE", "COMPTE DE DEPOT 04000000000"), colonnes: [[40, "g", "Date"], [80, "g", "Détail des opérations"], [470, "d", "Débit"], [550, "d", "Crédit"]], lignes: [
    { c: ["", "SOLDE PRECEDENT AU 31/10/26", "", m(87654, FR)], gras: 1 },
    ...R.flatMap(([titre, g]) => { const x = l.filter((o) => g.includes(o.g)); if (!x.length) return []; const s = x.reduce((t, o) => t + o.m, 0); return [{ c: ["", titre, neg(s, FR), pos(s, FR)], gras: 1 }, ...x.flatMap((o) => [[d(o.d, "jj/mm"), o.l, neg(o.m, FR), pos(o.m, FR)], ...(o.g === "prlv" ? [{ c: ["", "-Réf. du mandat : TEST0000"], serre: 1 }] : [])])]; }),
    { espace: 6 }, { c: ["", "NOUVEAU SOLDE " + (fin(l) < 0 ? "DEBITEUR" : "CREDITEUR") + " AU 28/11/26 (en francs : " + m(Math.round(Math.abs(fin(l)) * 6.55957), FR) + ")", neg(fin(l), FR), pos(fin(l), FR)], gras: 1 }] });
}
{ // Banque Populaire : date compta, date d'opération, date de valeur
  const l = couper(courir(habiller(tirer("fr", 306, { n: 20 }), "bp"), 133020), 40);
  f("fr/pdf/banque-populaire.pdf", { colonnes: C("d0 l1 -4 +5 jma"), ...eur, banque: "Banque Populaire", forme: REEL, source: "ofxstatement-french 1.5.0 (PyPI)" }, resume(l, { debut: 133020 }));
  poser("fr/pdf/banque-populaire.pdf", { tete: tetes("BANQUE POPULAIRE", "VOTRE RELEVÉ DE COMPTE", "au 28/11/2026", "COMPTE CHEQUE N° 00012345678", "Relevé n° 11/2026"), colonnes: [[35, "g", "DATE COMPTA"], [95, "g", "LIBELLE/REFERENCE"], [300, "g", "DATE OPERATION"], [372, "g", "DATE VALEUR"], [490, "d", "DEBIT EUROS"], [565, "d", "CREDIT EUROS"]], taille: 7, lignes: [
    { c: ["", "SOLDE CREDITEUR AU 31/10/2026*", "", "", "", m(133020, FR)], gras: 1 },
    ...l.flatMap((o, i) => [[d(o.d, "jj/mm"), o.l, d(o.d, "jj/mm"), d(o.v, "jj/mm"), neg(o.m, FR), pos(o.m, FR)], { c: ["", "REF-" + (1000000 + i * 7919)], serre: 1 }]),
    { c: ["", "TOTAL DES MOUVEMENTS", "", "", m(total(l, -1), FR), m(total(l, 1), FR)], gras: 1 }, { c: ["", "SOLDE " + (fin(l) < 0 ? "DEBITEUR" : "CREDITEUR") + " AU 28/11/2026*", "", "", neg(fin(l), FR), pos(fin(l), FR)], gras: 1 }] });
}
{ // La Banque Postale, trois mois : un relevé qui chevauche deux années
  const l = couper(courir(habiller(suite("fr", 307, [[2025, 11], [2025, 12], [2026, 1]], { n: 14 }), "lbp"), 164000), 60);
  f("fr/pdf/la-banque-postale-3-mois.pdf", { colonnes: C("d0 l1 -2 +3 jma"), ...eur, banque: "La Banque Postale", forme: REEL, source: "ofxstatement-fr-banquepostale 0.0.1 (PyPI)", mois: 3, note: "Dates JJ/MM de part et d'autre du 31 décembre : janvier appartient à 2026." }, resume(l.map((o) => ({ ...o, v: undefined })), { debut: 164000 }));
  poser("fr/pdf/la-banque-postale-3-mois.pdf", { moteur: "chromium", tete: tetes("LA BANQUE POSTALE", "Relevé édité le 29 janvier 2026", "Période du 31/10/2025 au 28/01/2026", "Compte Courant Postal n° 01 234 56X 020", "IBAN : FR00 0000 0000 0000 0000 0000 000"), colonnes: [[40, "g", "Date"], [85, "g", "Opérations"], [470, "d", "Débit (€)"], [550, "d", "Crédit (€)"]], lignes: [
    { c: ["", "Ancien solde au 31/10/2025", "", m(164000, FR)], gras: 1 },
    ...l.flatMap((o) => [[d(o.d, "jj/mm"), o.l, neg(o.m, FR), pos(o.m, FR)], ...(o.g === "prlv" ? [{ c: ["", "REF : TEST00"], serre: 1 }] : [])]),
    { c: ["", "Total des opérations", m(total(l, -1), FR), m(total(l, 1), FR)], gras: 1 }, { c: ["", "Nouveau solde au 28/01/2026", neg(fin(l), FR), pos(fin(l), FR)], gras: 1 }] });
}
{ // Crédit Mutuel : deux comptes dans le même PDF
  const a = couper(courir(habiller(tirer("fr", 308, { n: 16 }), "cm"), 145000), 48), b = courir([{ d: "2026-11-05", l: "VIR DE COMPTE COURANT", m: 15000 }, { d: "2026-11-20", l: "VIR VERS COMPTE COURANT", m: -8000 }], 812345), H = (x) => ["", "", x];
  f("fr/pdf/credit-mutuel-deux-comptes.pdf", { colonnes: C("d0 l2 -3 +4 jma"), ...eur, banque: "Crédit Mutuel", forme: SUP, note: "Deux comptes à la suite, chacun avec ses soldes." }, [resume(a, { debut: 145000, fin4: "1111" }), resume(b, { debut: 812345, fin4: "2222" })]);
  const bloc = (l, debut) => [{ c: [...H("SOLDE CREDITEUR AU 31/10/2026"), "", m(debut, DE)], gras: 1 }, ...l.map((o) => [d(o.d, J), d(o.v, J), o.l, neg(o.m, DE), pos(o.m, DE)]), { c: [...H("Total des mouvements"), m(total(l, -1), DE), m(total(l, 1), DE)], gras: 1 }, { c: [...H("SOLDE " + (fin(l) < 0 ? "DEBITEUR" : "CREDITEUR") + " AU 28/11/2026"), neg(fin(l), DE), pos(fin(l), DE)], gras: 1 }];
  poser("fr/pdf/credit-mutuel-deux-comptes.pdf", { tete: tetes("Crédit Mutuel", "RELEVE ET INFORMATIONS BANCAIRES", "28 novembre 2026", "C/C EUROCOMPTE N° 000 00001111 en euros", "IBAN : FR00 0000 0000 0000 0000 1111"), colonnes: [[40, "g", "Date"], [95, "g", "Date valeur"], [150, "g", "Opération"], [475, "d", "Débit EUROS"], [555, "d", "Crédit EUROS"]], lignes: [...bloc(a, 145000), { espace: 14 }, { titre: "LIVRET BLEU N° 000 00002222 en euros", entete: 1 }, ...bloc(b, 812345)] });
}
{ // BoursoBank
  const l = couper(courir(habiller(tirer("fr", 309, { n: 19 }), "bourso"), 310045), 44);
  f("fr/pdf/boursobank.pdf", { colonnes: C("d0 l1 -3 +4 jma"), ...eur, banque: "BoursoBank", forme: SUP }, resume(l, { debut: 310045 }));
  poser("fr/pdf/boursobank.pdf", { moteur: "chromium", tete: tetes("BoursoBank", "Extrait de votre compte en : EUR", "Période du : 01/11/2026 au 28/11/2026", "BOURSORAMA BANQUE", "40618 00000 00012345678 00"), colonnes: [[40, "g", "Date opération"], [115, "g", "Libellé"], [360, "g", "Valeur"], [480, "d", "Débit"], [555, "d", "Crédit"]], lignes: [
    { c: ["", "SOLDE AU : 31/10/2026", "", "", m(310045, DE)], gras: 1 }, ...l.map((o) => [d(o.d, J), o.l, d(o.v, J), neg(o.m, DE), pos(o.m, DE)]),
    { c: ["", "Nouveau solde en EUR :", "", neg(fin(l), DE), pos(fin(l), DE)], gras: 1 }] });
}
{ // Fortuneo : une seule colonne de montant, signée
  const l = courir(habiller(tirer("fr", 310, { n: 15 }), "fortuneo"), 201000);
  f("fr/pdf/fortuneo.pdf", { colonnes: C("d0 l1 m2 s3 jma"), ...eur, banque: "Fortuneo", forme: SUP }, resume(l, { debut: 201000 }));
  poser("fr/pdf/fortuneo.pdf", { tete: tetes("FORTUNEO", "Relevé de compte", "Du 01/11/2026 au 28/11/2026", "Compte courant n° 000000000000", "Devise : EUR"), colonnes: [[40, "g", "Date"], [100, "g", "Libellé"], [460, "d", "Montant"], [555, "d", "Solde"]], lignes: [
    { c: ["", "SOLDE AU 31/10/2026", "", m(201000, FR)], gras: 1 }, ...l.map((o) => [d(o.d, J), o.l, m(o.m, { ...FR, plus: true }), m(o.s, FR)]), { c: ["", "SOLDE AU 28/11/2026", "", m(fin(l), FR)], gras: 1 }] });
}
{ // Côte d'Ivoire : francs CFA sans décimales
  const l = courir(tirer("xof", 311, { n: 16, entier: true }), 52000000), N = { mil: " ", n: 0 };
  f("ci/pdf/sgci.pdf", { colonnes: C("d0 l1 -3 +4 s5 jma"), banque: "Société Générale Côte d'Ivoire", pays: "CI", devise: "XOF", forme: SUP, note: "Milliers à l'espace, aucune décimale." }, resume(l, { debut: 52000000 }));
  poser("ci/pdf/sgci.pdf", { tete: tetes("SOCIETE GENERALE COTE D'IVOIRE", "RELEVE DE COMPTE", "Période : 01/11/2026 - 28/11/2026", "Compte : 00000 000000000000 00", "Devise : XOF (FCFA)"), colonnes: [[40, "g", "Date"], [100, "g", "Libellé"], [330, "g", "Valeur"], [430, "d", "Débit"], [495, "d", "Crédit"], [560, "d", "Solde"]], lignes: [
    { c: ["", "Solde initial", "", "", "", m(52000000, N)], gras: 1 }, ...l.map((o) => [d(o.d, J), o.l, d(o.v, J), neg(o.m, N), pos(o.m, N), m(o.s, N)]), { c: ["", "Solde final", "", "", "", m(fin(l), N)], gras: 1 }] });
}
{ // HSBC UK : la date n'est écrite qu'une fois par jour, le solde qu'en fin de journée
  const l = courir(tirer("gb", 312, { n: 22, fin: 18 }), 156000);
  f("gb/pdf/hsbc.pdf", { colonnes: C("d0 l1 -2 +3 s4 jma"), banque: "HSBC UK", pays: "GB", devise: "GBP", forme: REEL, source: "beancount-lalitm 0.2.2, exemple hsbc_uk.txt (PyPI)", note: "Date écrite une fois par jour, solde en fin de journée, « D » pour un solde débiteur." }, resume(l.map((o) => ({ ...o, v: undefined })), { debut: 156000 }));
  const s = (c) => m(c, { ...US, signe: "non" }) + (c < 0 ? " D" : "");
  poser("gb/pdf/hsbc.pdf", { tete: tetes("HSBC UK", "Your Statement", "1 November to 28 November 2026", "Account Name: ZOE TEST", "Sortcode 00-00-00  Account Number 00000312"), colonnes: [[40, "g", "Date"], [95, "g", "Payment type and details"], [400, "d", "Paid out"], [475, "d", "Paid in"], [555, "d", "Balance"]], lignes: [
    { c: ["", "BALANCE BROUGHT FORWARD", "", "", s(156000)], gras: 1 }, ...l.map((o, i) => [l[i - 1]?.d === o.d ? "" : d(o.d, "jj MMM aa"), (o.m < 0 ? "VIS " : "CR  ") + o.l, neg(o.m, US), pos(o.m, US), l[i + 1]?.d === o.d ? "" : s(o.s)]), { c: ["", "BALANCE CARRIED FORWARD", "", "", s(fin(l))], gras: 1 }] });
}
{ // RBC : même principe, « Opening balance on November 1, 2026 »
  const l = courir(tirer("ca", 313, { n: 18, fin: 20 }), 288000);
  f("ca/pdf/rbc.pdf", { colonnes: C("d0 l1 -2 +3 s4 jma"), banque: "RBC", pays: "CA", devise: "CAD", forme: REEL, source: "rbc-pdf-statement-parser 0.1.1 (PyPI)" }, resume(l.map((o) => ({ ...o, v: undefined })), { debut: 288000 }));
  poser("ca/pdf/rbc.pdf", { tete: tetes("Royal Bank of Canada", "Your RBC personal banking account statement", "From November 1, 2026 to November 28, 2026", "Your opening balance on November 1, 2026  $" + m(288000, US), "Your closing balance on November 28, 2026 = $" + m(fin(l), US)), colonnes: [[40, "g", "Date"], [95, "g", "Description"], [400, "d", "Withdrawals ($)"], [475, "d", "Deposits ($)"], [555, "d", "Balance ($)"]], lignes: [
    { c: ["", "Opening balance", "", "", m(288000, US)], gras: 1 }, ...l.map((o, i) => [l[i - 1]?.d === o.d ? "" : d(o.d, "jj MMM"), o.l, neg(o.m, US), pos(o.m, US), l[i + 1]?.d === o.d ? "" : m(o.s, US)]), { c: ["", "Closing balance", "", "", m(fin(l), US)], gras: 1 }] });
}
{ // Banque américaine : deux rubriques, montants sans signe, le sens vient du titre
  const l = courir(tirer("us", 314, { n: 20 }), 423050), A = l.filter((o) => o.m > 0), B = l.filter((o) => o.m < 0);
  f("us/pdf/us-bank.pdf", { colonnes: C("d0 l1 m2 mja"), banque: "U.S. Bank", pays: "US", devise: "USD", forme: SUP, note: "Sorties sans signe moins : seul le titre de la rubrique donne le sens." }, resume(l.map((o) => ({ ...o, v: undefined })), { debut: 423050 }));
  poser("us/pdf/us-bank.pdf", { haut: 190, tete: [...tetes("U.S. Bank", "Uni-Statement", "Statement Period: Nov 1, 2026 through Nov 28, 2026", "Account Number: 0-000-0000-0314", "Beginning Balance on Nov 1  $ " + m(423050, US)), [40, 128, "Deposits / Credits  " + m(total(l, 1), US)], [330, 128, "Withdrawals / Debits  " + m(total(l, -1), US) + "-"], [40, 142, "Ending Balance on Nov 28, 2026  $ " + m(fin(l), US)], [40, 170, "Deposits / Credits", 9, 1]], colonnes: [[40, "g", "Date"], [100, "g", "Description of Transaction"], [555, "d", "Amount"]], lignes: [
    ...A.map((o) => [d(o.d, "MMM jj"), o.l, "$ " + m(o.m, US)]), { c: ["", "Total Deposits / Credits", "$ " + m(total(l, 1), US)], gras: 1 }, { titre: "Withdrawals / Debits", entete: 1 }, ...B.map((o) => [d(o.d, "MMM jj"), o.l, "$ " + m(-o.m, US)]), { c: ["", "Total Withdrawals / Debits", "$ " + m(total(l, -1), US) + "-"], gras: 1 }] });
}
{ // Allemagne : une colonne « Betrag », signe après
  const l = courir(tirer("de", 315, { n: 17 }), 187050), H = { ...DE, signe: "apres" };
  f("de/pdf/postbank.pdf", { colonnes: C("d0 l2 m3 jma"), banque: "Postbank", pays: "DE", devise: "EUR", forme: SUP, note: "Signe moins après le montant." }, resume(l, { debut: 187050 }));
  poser("de/pdf/postbank.pdf", { tete: tetes("Postbank", "Kontoauszug vom 01.11.2026 bis 28.11.2026", "Auszug 11 Seite 1 von 1", "IBAN DE00 0000 0000 0000 0003 15", "Alter Kontostand  EUR " + m(187050, DE)), colonnes: [[40, "g", "Buchung"], [100, "g", "Valuta"], [160, "g", "Vorgang / Buchungsinformation"], [555, "d", "Betrag EUR"]], lignes: [
    ...l.flatMap((o) => [[d(o.d, "jj.mm.aaaa"), d(o.v, "jj.mm.aaaa"), o.m > 0 ? "SEPA Überweisung von" : "Kartenzahlung", m(o.m, H)], { c: ["", "", o.l], serre: 1 }]), { espace: 5 }, { c: ["", "", "Neuer Kontostand", "EUR " + m(fin(l), H)], gras: 1 }] });
}
{ // Maroc : débit et crédit, chiffres à la française, 2 pages
  const l = courir(tirer("ma", 316, { n: 22 }), 1340000);
  f("ma/pdf/banque-populaire-maroc.pdf", { colonnes: C("d0 l1 -3 +4 jma"), banque: "Banque Populaire (Maroc)", pays: "MA", devise: "MAD", forme: SUP }, resume(l, { debut: 1340000 }));
  poser("ma/pdf/banque-populaire-maroc.pdf", { tete: tetes("BANQUE POPULAIRE", "EXTRAIT DE COMPTE", "Du 01/11/2026 au 28/11/2026", "N° de compte : 000 000 0000000000000000 00", "Monnaie : Dirham marocain (MAD)"), colonnes: [[40, "g", "Date"], [95, "g", "Libellé"], [345, "g", "Valeur"], [470, "d", "Débit"], [555, "d", "Crédit"]], lignes: [
    { c: ["", "SOLDE DEPART AU 01/11/2026", "", "", m(1340000, FR)], gras: 1 }, ...l.map((o) => [d(o.d, "jj/mm/aa"), o.l, d(o.v, "jj/mm/aa"), neg(o.m, FR), pos(o.m, FR)]), { c: ["", "TOTAL MOUVEMENTS", "", m(total(l, -1), FR), m(total(l, 1), FR)], gras: 1 }, { c: ["", "SOLDE FINAL AU 28/11/2026", "", neg(fin(l), FR), pos(fin(l), FR)], gras: 1 }] });
}
{ // Un vieux relevé : mars 2023, jours et mois seulement
  const l = courir(habiller(tirer("fr", 317, { n: 18, annee: 2023, mois: 3 }), "lcl"), 87000);
  f("fr/pdf/ccf-mars-2023.pdf", { colonnes: C("d0 l1 -2 +3 jma"), ...eur, banque: "CCF", forme: SUP, note: "Relevé de 2023 : l'année ne se lit que dans la période, elle n'est pas celle d'aujourd'hui." }, resume(l.map((o) => ({ ...o, v: undefined })), { debut: 87000 }));
  poser("fr/pdf/ccf-mars-2023.pdf", { tete: tetes("CCF", "Votre relevé de compte", "Période du 1er mars 2023 au 28 mars 2023", "Compte courant 00000 00000000317", "En euros"), colonnes: [[40, "g", "Date"], [90, "g", "Libellé"], [470, "d", "Débit"], [555, "d", "Crédit"]], lignes: [
    { c: ["", "SOLDE AU 28/02/2023", "", m(87000, FR)], gras: 1 }, ...l.map((o) => [d(o.d, "jj/mm"), o.l, neg(o.m, FR), pos(o.m, FR)]), { c: ["", "SOLDE AU 28/03/2023", neg(fin(l), FR), pos(fin(l), FR)], gras: 1 }] });
}
