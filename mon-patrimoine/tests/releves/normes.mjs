// Formats normalisés : OFX, QIF, CAMT.053, MT940, CFONB 120, JSON d'agrégateur.
import { d, m, FRS, US, PT, coder, xml } from "./outils.mjs";
import { tirer, suite, habiller } from "./donnees.mjs";
import { f, resume, courir, inverse } from "./registre.mjs";
const NORME = "norme", SUP = "supposée", CRLF = "\r\n", c8 = (iso) => iso.replaceAll("-", "");
const fin = (l) => l.at(-1).s, eur = { devise: "EUR", pays: "FR" };

// --- OFX ---
const TETE_SGML = ["OFXHEADER:100", "DATA:OFXSGML", "VERSION:102", "SECURITY:NONE", "ENCODING:USASCII", "CHARSET:1252", "COMPRESSION:NONE", "OLDFILEUID:NONE", "NEWFILEUID:NONE", "", ""].join(CRLF);
const sgml = (blocs, { langue = "FRA", dateEnv = "20261128" } = {}) => TETE_SGML + `<OFX>${CRLF}<SIGNONMSGSRSV1>${CRLF}<SONRS>${CRLF}<STATUS>${CRLF}<CODE>0${CRLF}<SEVERITY>INFO${CRLF}</STATUS>${CRLF}<DTSERVER>${dateEnv}000000${CRLF}<LANGUAGE>${langue}${CRLF}</SONRS>${CRLF}</SIGNONMSGSRSV1>${CRLF}<BANKMSGSRSV1>${CRLF}${blocs.join("")}</BANKMSGSRSV1>${CRLF}</OFX>${CRLF}`;
const compteSgml = (l, { dev = "EUR", compte = "00012345678", type = "CHECKING", dec = PT, heure = "", nom = "NAME", decoupe = 32 } = {}) => ["<STMTTRNRS>", "<TRNUID>00", "<STATUS>", "<CODE>0", "<SEVERITY>INFO", "</STATUS>", "<STMTRS>", `<CURDEF>${dev}`, "<BANKACCTFROM>", "<BANKID>00000", "<BRANCHID>00000", `<ACCTID>${compte}`, `<ACCTTYPE>${type}`, "</BANKACCTFROM>", "<BANKTRANLIST>", `<DTSTART>${c8(l[0].d)}`, `<DTEND>${c8(l.at(-1).d)}`,
  ...l.flatMap((o, i) => ["<STMTTRN>", `<TRNTYPE>${o.m < 0 ? "DEBIT" : "CREDIT"}`, `<DTPOSTED>${c8(o.d)}${heure}`, `<TRNAMT>${m(o.m, dec)}`, `<FITID>TEST${c8(o.d)}${i}`, `<${nom}>${xml(o.l.slice(0, decoupe)).trim()}`, ...(o.l.length > decoupe ? [`<MEMO>${xml(o.l.slice(decoupe)).trim()}`] : []), "</STMTTRN>"]),
  "</BANKTRANLIST>", "<LEDGERBAL>", `<BALAMT>${m(fin(l), dec)}`, `<DTASOF>${c8(l.at(-1).d)}${heure}`, "</LEDGERBAL>", "</STMTRS>", "</STMTTRNRS>", ""].join(CRLF);
const court = (l) => l.map((o) => ({ ...o, l: o.l.trim() }));
{
  const l = court(courir(habiller(tirer("fr", 201, { n: 18 }), "ca"), 120000));
  f("fr/credit-agricole.ofx", { ...eur, banque: "Crédit Agricole", forme: NORME, source: "OFX 1.02 ; exemples d'ofxstatement 0.9.4 (PyPI)" }, resume(l, { debut: 120000, soldeDebut: null }), coder(sgml([compteSgml(l)]), "windows-1252"));
  const a = court(courir(habiller(tirer("fr", 202, { n: 13 }), "sg"), 85000)), b = court(courir(habiller(tirer("fr", 203, { n: 5 }), "sg").map((o) => ({ ...o, l: "VIR LIVRET A " + (o.m > 0 ? "VERSEMENT" : "RETRAIT") })), 900000)), c = court(courir(habiller(tirer("fr", 204, { n: 8 }), "sg"), 0));
  f("fr/societe-generale-3-comptes.ofx", { ...eur, banque: "Société Générale", forme: NORME, source: "OFX 1.02", note: "Trois comptes dans un seul fichier." }, [["5678", a, 85000], ["9012", b, 900000], ["3456", c, 0]].map(([fin4, l2, debut]) => resume(l2, { debut, soldeDebut: null, fin4 })), coder(sgml([compteSgml(a), compteSgml(b, { compte: "00012349012", type: "SAVINGS" }), compteSgml(c, { compte: "00012343456" })]), "windows-1252"));
  const p = court(courir(habiller(suite("fr", 205, [[2026, 10], [2026, 11], [2026, 12]], { n: 14 }), "lbp"), 72000));
  f("fr/la-banque-postale-3-mois.ofx", { ...eur, banque: "La Banque Postale", forme: NORME, source: "OFX 1.02 ; export confirmé par l'aide de la banque", mois: 3 }, resume(p, { debut: 72000, soldeDebut: null }), coder(sgml([compteSgml(p)]), "windows-1252"));
  const u = courir(tirer("us", 206, { n: 14 }), 540000);
  const x2 = (l2, compte, carte) => `<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<?OFX OFXHEADER="200" VERSION="211" SECURITY="NONE" OLDFILEUID="NONE" NEWFILEUID="NONE"?>\n<OFX><SIGNONMSGSRSV1><SONRS><STATUS><CODE>0</CODE><SEVERITY>INFO</SEVERITY></STATUS><DTSERVER>20261128120000.000[-5:EST]</DTSERVER><LANGUAGE>ENG</LANGUAGE><FI><ORG>TEST</ORG><FID>0000</FID></FI><INTU.BID>0000</INTU.BID></SONRS></SIGNONMSGSRSV1>${carte ? "<CREDITCARDMSGSRSV1><CCSTMTTRNRS>" : "<BANKMSGSRSV1><STMTTRNRS>"}<TRNUID>0</TRNUID><STATUS><CODE>0</CODE><SEVERITY>INFO</SEVERITY></STATUS>${carte ? "<CCSTMTRS>" : "<STMTRS>"}<CURDEF>USD</CURDEF>${carte ? `<CCACCTFROM><ACCTID>${compte}</ACCTID></CCACCTFROM>` : `<BANKACCTFROM><BANKID>000000000</BANKID><ACCTID>${compte}</ACCTID><ACCTTYPE>CHECKING</ACCTTYPE></BANKACCTFROM>`}<BANKTRANLIST><DTSTART>20261101120000[0:GMT]</DTSTART><DTEND>20261128120000[0:GMT]</DTEND>${l2.map((o, i) => `<STMTTRN><TRNTYPE>${o.m < 0 ? "DEBIT" : "CREDIT"}</TRNTYPE><DTPOSTED>${c8(o.d)}120000.000[-5:EST]</DTPOSTED><TRNAMT>${m(o.m, PT)}</TRNAMT><FITID>TEST${i}</FITID><NAME>${xml(o.l)}</NAME></STMTTRN>`).join("\n")}</BANKTRANLIST><LEDGERBAL><BALAMT>${m(fin(l2), PT)}</BALAMT><DTASOF>20261128120000.000[-5:EST]</DTASOF></LEDGERBAL><AVAILBAL><BALAMT>${m(fin(l2) + 100000, PT)}</BALAMT><DTASOF>20261128120000</DTASOF></AVAILBAL>${carte ? "</CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1>" : "</STMTRS></STMTTRNRS></BANKMSGSRSV1>"}</OFX>\n`;
  f("us/citibank.qfx", { banque: "Citibank", pays: "US", devise: "USD", forme: NORME, source: "OFX 2.1.1 en XML", note: "Heures avec fuseau [-5:EST], solde disponible en plus du solde." }, resume(u, { debut: 540000, soldeDebut: null }), coder(x2(u, "0000001234"), "utf-8"));
  const k = courir(tirer("us", 207, { n: 12 }).filter((o) => o.m < 0 || /REFUND/.test(o.l)), -40000);
  f("us/american-express.qfx", { banque: "American Express", pays: "US", devise: "USD", forme: NORME, source: "OFX 2.1.1 en XML, bloc carte de crédit", note: "Compte de carte (CREDITCARDMSGSRSV1), solde dû négatif." }, resume(k, { debut: -40000, soldeDebut: null }), coder(x2(k, "000000000001009", true), "utf-8"));
  const br = courir(tirer("br", 208, { n: 14 }), 310000);
  f("br/itau.ofx", { banque: "Itaú", pays: "BR", devise: "BRL", forme: NORME, source: "OFX 1.02", note: "Montants à la virgule, contrairement à la norme : variante connue, supposée ici pour cette banque." }, resume(br, { debut: 310000, soldeDebut: null }), coder(sgml([compteSgml(br, { dev: "BRL", compte: "0000000000", dec: FRS, heure: "100000[-03:EST]", nom: "MEMO", decoupe: 99 })], { langue: "POR" }), "windows-1252"));
  const td = courir(tirer("ca", 209, { n: 11 }), 155000);
  f("ca/td.qfx", { banque: "TD Canada Trust", pays: "CA", devise: "CAD", forme: NORME, source: "OFX 1.02" }, resume(td, { debut: 155000, soldeDebut: null }), coder(sgml([compteSgml(td, { dev: "CAD", compte: "0000000", heure: "020000[-5:EST]" })], { langue: "ENG" }), "windows-1252"));
}
// --- QIF : ni devise ni solde ---
const qif = (l, date, dec, { type = "Bank", tete = [] } = {}) => [...tete, `!Type:${type}`, ...l.flatMap((o) => [`D${d(o.d, date)}`, `T${m(o.m, dec)}`, `P${o.l}`, "^"]), ""].join(CRLF);
{
  const l = court(courir(habiller(tirer("fr", 211, { n: 16 }), "bnp"), 0));
  f("fr/bnp-paribas.qif", { ...eur, banque: "BNP Paribas", forme: NORME, source: "QIF ; export confirmé par l'aide de la banque", sansDevise: true }, resume(l, { soldes: false }), coder(qif(l, "jj/mm/aaaa", PT), "windows-1252"));
  const x = court(courir(habiller(tirer("fr", 212, { n: 12 }), "cm"), 0));
  f("fr/axa-banque.qif", { ...eur, banque: "AXA Banque", forme: SUP, sansDevise: true, note: "QIF avec années sur deux chiffres et virgule décimale." }, resume(x, { soldes: false }), coder(qif(x, "jj/mm/aa", FRS), "windows-1252"));
  const g = courir(tirer("gb", 213, { n: 13 }), 0);
  f("gb/santander-uk.qif", { banque: "Santander UK", pays: "GB", devise: "GBP", forme: "réelle", source: "ofxstatement-qif 0.14.0 (PyPI)", sansDevise: true }, resume(g, { soldes: false }), coder(qif(g, "jj/mm/aaaa", PT, { type: "Oth L" }), "windows-1252"));
  const a = courir(tirer("us", 214, { n: 10 }), 0), b = courir(tirer("us", 215, { n: 8 }), 0);
  f("us/quicken-deux-comptes.qif", { banque: "Quicken", pays: "US", devise: "USD", forme: NORME, source: "QIF, blocs !Account", sansDevise: true, note: "Deux comptes ; dates 11/ 5'26." }, [resume(a, { soldes: false }), resume(b, { soldes: false })], coder(["!Option:AutoSwitch", qif(a, "mm/jj'aa", US, { tete: ["!Account", "NTest Checking", "TBank", "^"] }).trimEnd(), qif(b, "mm/jj'aa", US, { type: "CCard", tete: ["!Account", "NTest Card", "TCCard", "^"] })].join(CRLF), "windows-1252"));
}
// --- CAMT.053 ---
const camt = (l, { iban, dev, debut, v = "08", pre = "", nom }) => {
  const t = (n, x) => `<${pre}${n}>${x}</${pre}${n}>`, sens = (c) => t("CdtDbtInd", c < 0 ? "DBIT" : "CRDT"), amt = (c) => `<${pre}Amt Ccy="${dev}">${m(c, { ...PT, signe: "non" })}</${pre}Amt>`;
  const bal = (code, c, date) => t("Bal", t("Tp", t("CdOrPrtry", t("Cd", code))) + amt(c) + sens(c) + t("Dt", t("Dt", date)));
  const nomV = (x) => (+v >= 8 ? t("Pty", t("Nm", x)) : t("Nm", x));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${pre}Document xmlns${pre ? ":" + pre.slice(0, -1) : ""}="urn:iso:std:iso:20022:tech:xsd:camt.053.001.${v}">` + t("BkToCstmrStmt", t("GrpHdr", t("MsgId", "TEST-MSG-1") + t("CreDtTm", "2026-11-29T05:00:00")) + t("Stmt", t("Id", "TEST-STMT-1") + t("CreDtTm", "2026-11-29T05:00:00") + t("FrToDt", t("FrDtTm", l[0].d + "T00:00:00") + t("ToDtTm", l.at(-1).d + "T23:59:59")) + t("Acct", t("Id", t("IBAN", iban)) + t("Ccy", dev) + t("Ownr", t("Nm", nom))) + bal("OPBD", debut, l[0].d) + bal("CLBD", fin(l), l.at(-1).d) +
    l.map((o, i) => "\n" + t("Ntry", t("NtryRef", String(i + 1)) + amt(o.m) + sens(o.m) + t("Sts", +v >= 8 ? t("Cd", "BOOK") : "BOOK") + t("BookgDt", t("Dt", o.d)) + t("ValDt", t("Dt", o.v)) + t("AcctSvcrRef", "TEST" + i) + t("NtryDtls", t("TxDtls", t("Refs", t("EndToEndId", "NOTPROVIDED")) + amt(o.m) + sens(o.m) + t("RltdPties", o.m < 0 ? t("Cdtr", nomV(xml(o.l))) : t("Dbtr", nomV(xml(o.l)))) + t("RmtInf", t("Ustrd", xml(o.l) + " " + o.d)))) + t("AddtlNtryInf", o.m < 0 ? "Paiement carte" : "Virement"))).join(""))) + `</${pre}Document>\n`;
};
for (const [chemin, banque, pays, tir, graine, dev, v, pre, enc] of [["ch/raiffeisen.xml", "Raiffeisen", "CH", "de", 221, "CHF", "08", "", "utf-8"], ["de/volksbank.xml", "Volksbank", "DE", "de", 222, "EUR", "02", "", "utf-8-bom"], ["at/erste-bank.xml", "Erste Bank", "AT", "de", 223, "EUR", "02", "ns2:", "utf-8"]]) {
  const l = courir(tirer(tir, graine, { n: 13 }), 215000);
  f(chemin, { banque, pays, devise: dev, forme: NORME, source: `ISO 20022 camt.053.001.${v} ; exemples de camt053 0.0.26 et beangulp-camt 0.2.1 (PyPI)`, ...(pre ? { note: "Balises avec un préfixe d'espace de noms." } : {}) }, resume(l, { debut: 215000 }), coder(camt(l, { iban: `${pays}0000000000000000000${graine}`, dev, debut: 215000, v, pre, nom: "ZOE TEST" }), enc));
}
// --- MT940 ---
const mt = (c) => m(c, { ...FRS, signe: "non" }), cd = (c) => (c < 0 ? "D" : "C"), yy = (x) => c8(x).slice(2);
{
  const l = courir(tirer("de", 231, { n: 13 }), 98000);
  f("de/deutsche-bank.sta", { banque: "Deutsche Bank", pays: "DE", devise: "EUR", forme: NORME, source: "MT940 ; exemples de mt940 0.8.1 et beangulp-mt940 0.2.1 (PyPI)", note: "Libellés en sous-champs ?20 à ?33." }, resume(l, { debut: 98000 }), coder([":20:STARTUMSE", ":25:00000000/0000000231", ":28C:00011/001", `:60F:C${yy(l[0].d)}EUR${mt(98000)}`,
    ...l.flatMap((o) => [`:61:${yy(o.v)}${c8(o.d).slice(4)}${cd(o.m)}${mt(o.m)}${o.m < 0 ? "N005" : "N051"}NONREF`, `:86:${o.m < 0 ? "005?00KARTENZAHLUNG" : "166?00GUTSCHRIFT"}?109200?20SVWZ+${o.l.slice(0, 22)}${o.l.length > 22 ? "?21" + o.l.slice(22, 49) : ""}?30TESTDEXX?31DE00000000?32${o.l.slice(0, 27)}`]), `:62F:${cd(fin(l))}${yy(l.at(-1).d)}EUR${mt(fin(l))}`, "-", ""].join(CRLF), "windows-1252"));
  const r = courir(tirer("ro", 232, { n: 12 }), 410000);
  f("ro/bcr.mt940", { banque: "BCR", pays: "RO", devise: "RON", forme: "réelle", source: "odoo-addon-l10n-ro-account-bank-statement-import-mt940-bcr, exemple (PyPI)" }, resume(r, { debut: 410000 }), coder(["{1:F01RNCBROBUAXXX0000000000}{2:I940RNCBROBUXXXXN}{4:", ":20:TEST232", ":25:RO00RNCB0000000000000232", ":28C:00011/1", `:60F:C${yy(r[0].d)}RON${mt(410000)}`,
    ...r.flatMap((o, i) => [`:61:${yy(o.d)}${c8(o.d).slice(4)}${cd(o.m)}${mt(o.m)}NTRF//TEST${i}`, `:86:Referinta TEST${i}`, `Beneficiar: ${o.l}`, "Detalii: plata test"]), `:62F:${cd(fin(r))}${yy(r.at(-1).d)}RON${mt(fin(r))}`, `:64:${cd(fin(r))}${yy(r.at(-1).d)}RON${mt(fin(r))}`, "-}", ""].join(CRLF), "utf-8"));
  // Un bloc par jour : le solde de chaque jour ouvre le suivant
  const n = courir(tirer("nl", 233, { n: 13 }), 300000), jours = [...new Set(n.map((o) => o.d))]; let s = 300000;
  f("nl/rabobank.swi", { banque: "Rabobank", pays: "NL", devise: "EUR", forme: "réelle", source: "odoo8-addon-account-bank-statement-import-mt940-nl-rabo, exemple (PyPI)", note: "Un relevé par jour dans le même fichier : un seul compte attendu." }, resume(n, { debut: 300000 }), coder(jours.map((j, k) => {
    const lj = n.filter((o) => o.d === j), avant = s; s += lj.reduce((t, o) => t + o.m, 0);
    return [":940:", ":20:940S" + yy(j), ":25:0000.00.233 EUR", ":28C:" + String(k + 1).padStart(5, "0"), `:60F:${cd(avant)}${yy(j)}EUR${mt(avant).padStart(15, "0")}`, ...lj.flatMap((o) => [`:61:${yy(o.d)}${cd(o.m)}${mt(o.m).padStart(15, "0")}N${o.m < 0 ? "102" : "541"}EREF`, "0000000000", `:86:/ORDP//NAME/${o.l}/REMI/${o.l}/ISDT/${o.d}`]), `:62F:${cd(s)}${yy(j)}EUR${mt(s).padStart(15, "0")}`].join(CRLF);
  }).join(CRLF) + CRLF, "windows-1252"));
}
// --- CFONB 120 ---
{
  const signe = (c) => { const x = String(Math.abs(c)).padStart(14, "0"), u = +x.at(-1); return x.slice(0, -1) + (c >= 0 ? "{ABCDEFGHI" : "}JKLMNOPQR")[u]; };
  const jma = (x) => d(x, "jjmmaa"), L = (s) => { if (s.length !== 120) throw new Error("CFONB " + s.length + " : " + s); return s; };
  const bloc = (l, compte, debut) => {
    const cpte = (c) => `${c}30004    01234EUR2 ${compte}`; // 01, banque, 4 blancs, guichet, devise, décimales, blanc, compte
    const solde = (c, date, s) => L(cpte(c) + "  " + jma(date) + " ".repeat(50) + signe(s) + " ".repeat(16));
    return [solde("01", l[0].d, debut), ...l.flatMap((o, i) => {
      const lib = o.l.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
      const x = [L((cpte("04") + (o.m < 0 ? "B1" : "05") + jma(o.d) + "  " + jma(o.d) + lib.slice(0, 31).padEnd(31) + "  " + String(i).padStart(7, "0") + "0 ").padEnd(90) + signe(o.m) + " ".repeat(16))];
      if (lib.length > 31 || i % 3 === 0) x.push(L((cpte("05") + (o.m < 0 ? "B1" : "05") + jma(o.d) + "     LIB" + lib.slice(0, 70)).padEnd(120)));
      return x;
    }), solde("07", l.at(-1).d, fin(l))];
  };
  const a = court(courir(habiller(tirer("fr", 241, { n: 14 }), "bnp"), 67000)), b = court(courir(habiller(tirer("fr", 242, { n: 6 }), "bnp"), -12050));
  f("fr/palatine-cfonb120.txt", { ...eur, banque: "Banque Palatine", forme: NORME, source: "CFONB 120 ; python-cfonb 2.13, odoo12-addon-…-import-fr-cfonb (PyPI)", note: "Deux comptes, dont un qui part à découvert ; signe dans le dernier caractère du montant." }, [resume(a, { debut: 67000, fin4: "5678" }), resume(b, { debut: -12050, fin4: "4321" })], coder([...bloc(a, "00012345678", 67000), ...bloc(b, "00087654321", -12050)].join(CRLF) + CRLF, "windows-1252"));
}
// --- JSON d'agrégateur (Open Banking européen) ---
{
  const l = courir(tirer("ie", 251, { n: 12 }), 132000);
  f("ie/open-banking.json", { banque: "Bank of Ireland", pays: "IE", devise: "EUR", forme: SUP, note: "Forme inspirée du schéma Berlin Group (booked / pending) ; les opérations « pending » ne comptent pas." }, resume(l, { soldes: false }), coder(JSON.stringify({ account: { iban: "IE00TEST00000000000251", currency: "EUR" }, transactions: { booked: inverse(l).map((o, i) => ({ transactionId: "TEST" + i, bookingDate: o.d, valueDate: o.v, transactionAmount: { amount: m(o.m, PT), currency: "EUR" }, [o.m < 0 ? "creditorName" : "debtorName"]: o.l, remittanceInformationUnstructured: o.l + " REF" })), pending: [{ valueDate: "2026-11-29", transactionAmount: { amount: "-99.99", currency: "EUR" }, remittanceInformationUnstructured: "ATTENTE TEST" }] } }, null, 1), "utf-8"));
}
