// Europe hors France.
import { d, m, FRS, US, PT, DE, CH, csv, coder, xlsx, q, xml } from "./outils.mjs";
import { tirer, suite, PAYS } from "./donnees.mjs";
import { f, resume, courir, inverse, C } from "./registre.mjs";
const REEL = "réelle", SUP = "supposée", J = "jj/mm/aaaa", P = "jj.mm.aaaa", T = "jj-mm-aaaa";
const pos = (c, o) => (c > 0 ? m(c, o) : ""), neg = (c, o) => (c < 0 ? m(-c, o) : "");

// Fichier à colonnes : t = tirage, l = lignes d'opération (ordre du fichier), avant / apres = lignes autour.
export function g(chemin, meta, [pays, graine, n, debut, opt = {}], { avant = () => [], tete, ligne, apres = () => [], sep = ";", tout = false, enc = "utf-8", desc = true, soldes = {}, col, zip }) {
  const l = courir(opt.mois ? suite(pays, graine, opt.mois, { ...opt, n }) : tirer(pays, graine, { ...opt, n }), debut), L = [...avant(l), ...(tete ? [tete] : []), ...(desc ? inverse(l) : l).map(ligne), ...apres(l)];
  f(chemin, { ...meta, ...(col ? { colonnes: C(col) } : {}) }, resume(l, { debut, ...soldes }), zip ? xlsx(L, zip) : coder(csv(L, sep, { tout }), enc));
  return l;
}
const fin = (l) => l.at(-1).s, SANS = { soldes: false }, FINAL = { soldeDebut: null };

// --- Belgique ---
g("be/belfius.csv", { banque: "Belfius", pays: "BE", devise: "EUR", forme: REEL, source: "ofxstatement-be-belfius 0.0.2 (PyPI)" }, ["be", 31, 12, 145000], {
  avant: (l) => ["Boekingsdatum vanaf;" + d(l[0].d, J), "Boekingsdatum tot en met;" + d(l.at(-1).d, J), "Bedrag vanaf;", "Bedrag tot en met;", "Rekeninguittrekselnummer vanaf;", "Mededeling;", "Naam tegenpartij bevat;", "Rekening tegenpartij;", `Laatste saldo;${m(fin(l), DE)} EUR`, `Datum/uur van het laatste saldo;${d(l.at(-1).d, J)} 09:12:01`, ";", ],
  tete: "Rekening;Boekingsdatum;Afschriftnummer;Transactienummer;Rekening tegenpartij;Naam tegenpartij bevat;Straat en nummer;Postcode en plaats;Transactie;Valutadatum;Bedrag;Devies;BIC;Landcode;Mededelingen",
  ligne: (o, i) => ["BE00 0000 0000 0000", d(o.d, J), "00011", String(i + 100).padStart(8, "0"), "", o.l, "", "", "KAART " + o.l, d(o.v, J), m(o.m, FRS), "EUR", "", "BE", ""], enc: "iso-8859-1", soldes: FINAL, col: "d1 l5,8 m10 v11 jma" });
g("be/kbc.csv", { banque: "KBC", pays: "BE", devise: "EUR", forme: REEL, source: "ofxstatement-be-kbc 0.2.0 (PyPI), 18 champs ; noms de quelques colonnes supposés" }, ["be", 32, 13, 88000], {
  tete: "Rekeningnummer;Rubrieknaam;Naam;Munt;Afschriftnummer;Datum;Omschrijving;Valuta;Bedrag;Saldo;credit;debet;rekeningnummer tegenpartij;BIC tegenpartij;Naam tegenpartij;Adres tegenpartij;gestructureerde mededeling;Vrije mededeling",
  ligne: (o) => ["BE00 0000 0000 0001", "", "TEST ZOE", "EUR", " 02026011", d(o.d, J), o.l, d(o.v, J), m(o.m, FRS), m(o.s, FRS), pos(o.m, FRS), o.m < 0 ? m(o.m, FRS) : "", "", "", "", "", "", ""], col: "d5 l6 m8 s9 v3 jma" });
g("be/bnp-paribas-fortis.csv", { banque: "BNP Paribas Fortis", pays: "BE", devise: "EUR", forme: REEL, source: "ofxstatement-be-bnp 0.1.4 (PyPI)" }, ["be", 33, 11, 60000], {
  tete: "Numéro de séquence;Date d'exécution;Date valeur;Montant;Devise du compte;CONTREPARTIE DE LA TRANSACTION;Détails;Numéro de compte",
  ligne: (o, i) => [`2026-0${200 - i}`, d(o.d, J), d(o.v, J), m(o.m, FRS), "EUR", o.l, "AVEC LA CARTE 4871 04XX XXXX 0000 " + o.l, "BE00000000000002"], enc: "iso-8859-1", soldes: SANS, col: "d1 l5,6 m3 v4 jma" });
{ // CBC : deux comptes dans le même fichier
  const a = courir(tirer("be", 34, { n: 10 }), 70000), b = courir(tirer("be", 35, { n: 6 }), 510000);
  const L = (l, n, nom) => inverse(l).map((o) => [n, nom, "TEST ZOE", "EUR", "02026011", d(o.d, J), o.l, d(o.v, J), m(o.m, FRS), m(o.s, FRS), pos(o.m, FRS), o.m < 0 ? m(o.m, FRS) : "", "", "", "", "", "", ""]);
  f("be/cbc-deux-comptes.csv", { banque: "CBC", pays: "BE", devise: "EUR", forme: REEL, source: "ofxstatement-be-cbc 0.1.1 (PyPI), 18 champs", note: "Deux comptes, séparés par leur numéro.", colonnes: C("d5 l6 m8 s9 v3 jma") }, [resume(a, { debut: 70000, fin4: "1111" }), resume(b, { debut: 510000, fin4: "2222" })], coder(csv([
    "Numéro de compte;Nom de la rubrique;Nom;Devise;Numéro de l'extrait;Date;Description;Valeur;Montant;Solde;Crédit;Débit;Numéro de compte contrepartie;BIC contrepartie;Contrepartie;Adresse contrepartie;Communication structurée;Communication libre",
    ...L(a, "BE00 0000 0000 1111", "Compte à vue"), ...L(b, "BE00 0000 0000 2222", "Compte d'épargne")]), "utf-8"));
}
g("be/argenta.xlsx", { banque: "Argenta", pays: "BE", devise: "EUR", forme: REEL, source: "ofxstatement-be-argenta 1.0.5 (PyPI)" }, ["be", 36, 12, 91000], {
  tete: ["Rekening", "Boekdatum", "Valutadatum", "Referentie", "Beschrijving", "Bedrag", "Munt", "Verrichtingsdatum", "Rekening tegenpartij", "Naam tegenpartij", "Mededeling"],
  ligne: (o, i) => ["BE00 0000 0000 0003", { date: o.d }, { date: o.v }, "REF" + i, o.m > 0 ? "Inkomende overschrijving" : "Betaling Bancontact", o.m / 100, "EUR", { date: o.d }, "", o.l, ""], zip: { feuille: "Export" }, soldes: SANS, col: "d1 l4,9 m5 v6 jma" });
g("be/keytrade.csv", { banque: "Keytrade Bank", pays: "BE", devise: "EUR", forme: REEL, source: "ofxstatement-be-keytrade 0.0.1 (PyPI)" }, ["be", 37, 9, 71000], {
  tete: "Extrait;Date;Date valeur;Compte;Description;Montant;Devise", ligne: (o, i) => [i + 1, d(o.d, P), d(o.v, P), "-", o.l, m(o.m, DE), "EUR"], enc: "iso-8859-1", soldes: SANS, col: "d1 l4 m5 v6 jma" });

// --- Pays-Bas ---
g("nl/ing.csv", { banque: "ING", pays: "NL", devise: "EUR", forme: REEL, source: "ofxstatement-dutch 1.7.1 (PyPI)", note: "Montants sans signe, sens dans « Af Bij »." }, ["nl", 41, 14, 100000], {
  tete: ["Datum", "Naam / Omschrijving", "Rekening", "Tegenrekening", "Code", "Af Bij", "Bedrag (EUR)", "Mutatiesoort", "Mededelingen"], sep: ",", tout: true,
  ligne: (o) => [d(o.d, "aaaammjj"), o.l, "NL00INGB0000000000", "", o.m > 0 ? "OV" : "BA", o.m > 0 ? "Bij" : "Af", m(o.m, { ...FRS, signe: "non" }), o.m > 0 ? "Overschrijving" : "Betaalautomaat", "Pasvolgnr: 001 " + d(o.d, "jj-mm-aaaa") + " 18:21"], soldes: SANS, col: "d0 l1 m6 x5 amj" });
g("nl/rabobank.csv", { banque: "Rabobank", pays: "NL", devise: "EUR", forme: REEL, source: "beancount-rabobank 0.4.0, exemples (PyPI)" }, ["nl", 42, 12, 134000], {
  tete: ["IBAN/BBAN", "Munt", "BIC", "Volgnr", "Datum", "Rentedatum", "Bedrag", "Saldo na trn", "Tegenrekening IBAN/BBAN", "Naam tegenpartij", "Naam uiteindelijke partij", "Naam initiërende partij", "BIC tegenpartij", "Code", "Batch ID", "Transactiereferentie", "Machtigingskenmerk", "Incassant ID", "Betalingskenmerk", "Omschrijving-1", "Omschrijving-2", "Omschrijving-3", "Reden retour", "Oorspr bedrag", "Oorspr munt", "Koers"], sep: ",", tout: true, desc: false, enc: "windows-1252",
  ligne: (o, i) => ["NL00RABO0000000000", "EUR", "RABONL2U", String(6400 + i).padStart(18, "0"), o.d, o.v, m(o.m, { ...FRS, plus: true }), m(o.s, { ...FRS, plus: true }), "", o.l, "", "", "", "bc", "", "", "", "", "", "Betaalautomaat pasnr. 001", " ", "", "", "", "", ""], col: "d4 l9,19 m6 s7 v1 amj" });
g("nl/abn-amro.tab", { banque: "ABN AMRO", pays: "NL", devise: "EUR", forme: REEL, source: "csv2ofx 0.37.0, correspondance abnamro (PyPI)", note: "Aucun en-tête, solde avant et solde après." }, ["nl", 43, 11, 98500], {
  sep: "\t", desc: false, ligne: (o) => ["000000000", "EUR", d(o.d, "aaaammjj"), m(o.s - o.m, FRS), m(o.s, FRS), d(o.v, "aaaammjj"), m(o.m, FRS), `BEA, Betaalpas   ${o.l},PAS001`], col: "d2 l7 m6 s4 v1 amj" });
g("nl/knab.csv", { banque: "Knab", pays: "NL", devise: "EUR", forme: REEL, source: "ofxstatement-dutch 1.7.1 (PyPI)" }, ["nl", 44, 10, 77000], {
  avant: () => ["KNAB EXPORT;;;;;;;;;;;;;;;"], tete: "Rekeningnummer;Transactiedatum;Valutacode;CreditDebet;Bedrag;Tegenrekeningnummer;Tegenrekeninghouder;Valutadatum;Betaalwijze;Omschrijving;Type betaling;Machtigingsnummer;Incassant ID;Adres;Referentie;Boekdatum;",
  ligne: (o, i) => ["NL00KNAB0000000000", d(o.d, T), "EUR", o.m > 0 ? "C" : "D", m(o.m, { ...FRS, signe: "non" }), "", o.l, d(o.v, T), "Betaalautomaat", o.l, "", "", "", "", "TEST" + i, d(o.d, T), ""], soldes: SANS, col: "d1 l6 m4 x3 v2 jma" });

// --- Luxembourg ---
g("lu/spuerkeess.csv", { banque: "Spuerkeess", pays: "LU", devise: "EUR", forme: SUP }, ["be", 45, 11, 230000], {
  avant: () => ["Compte;LU00 0000 0000 0000 0000", "Titulaire;TEST ZOE", ""], tete: "Date de comptabilisation;Date valeur;Description;Montant;Devise;Solde", ligne: (o) => [d(o.d, J), d(o.v, J), o.l, m(o.m, DE), "EUR", m(o.s, DE)], enc: "windows-1252", col: "d0 l2 m3 s5 v4 jma" });

// --- Suisse ---
g("ch/ubs.csv", { banque: "UBS", pays: "CH", devise: "CHF", forme: REEL, source: "csv2ofx 0.37.0, exemple ubs-ch-fr (PyPI)" }, ["de", 51, 13, 1140000], {
  tete: "Produit;Monn.;Description;Date de comptabilisation;Description 1;Description 2;Description 3;N° de transaction;Débit;Crédit;Solde",
  ligne: (o, i) => ["0000 00000000.00A;CHF;Compte personnel UBS", d(o.d, P), "Paiement carte de débit", o.l, "", "A0000BC0000000" + i, neg(o.m, CH), pos(o.m, CH), m(o.s, CH)].join(";"), col: "d3 l4,5 -8 +9 s10 v1 jma" });
g("ch/postfinance.tsv", { banque: "PostFinance", pays: "CH", devise: "CHF", forme: REEL, source: "ofxstatement-postfinance 0.0.1 (PyPI)" }, ["de", 52, 12, 455000], {
  sep: "\t", tete: "Date\tPosting details\tCredit\tDebit\tValue\tBalance", ligne: (o) => [d(o.d, "aaaammjj"), `PURCHASE/SERVICE DATED ${d(o.d, P)} CARD NO. XXXX0000 ${o.l}`, pos(o.m, PT), neg(o.m, PT), d(o.v, "aaaammjj"), m(o.s, PT)], enc: "windows-1252", col: "d0 l1 -3 +2 s5 amj" });
g("ch/neon.csv", { banque: "Neon", pays: "CH", devise: "CHF", forme: SUP }, ["de", 53, 10, 88000], {
  tete: ["Date", "Amount", "Original amount", "Original currency", "Exchange rate", "Description", "Subject", "Category", "Tags", "Wise", "Spaces"], tout: true, ligne: (o, i) => [o.d, m(o.m, PT), i === 2 ? "-1234.50" : "", i === 2 ? "USD" : "", i === 2 ? "0.8912" : "", o.l, "", "uncategorized", "", "no", "no"], soldes: SANS, col: "d0 l5 m1 amj" });

// --- Allemagne, Autriche ---
g("de/sparkasse.csv", { banque: "Sparkasse", pays: "DE", devise: "EUR", forme: REEL, source: "beancount-sparkasse 0.2.0, exemple camt.csv (PyPI)", note: "Années sur deux chiffres." }, ["de", 61, 15, 120000], {
  tete: ["Auftragskonto", "Buchungstag", "Valutadatum", "Buchungstext", "Verwendungszweck", "Glaeubiger ID", "Mandatsreferenz", "Kundenreferenz (End-to-End)", "Sammlerreferenz", "Lastschrift Ursprungsbetrag", "Auslagenersatz Ruecklastschrift", "Beguenstigter/Zahlungspflichtiger", "Kontonummer/IBAN", "BIC (SWIFT-Code)", "Betrag", "Waehrung", "Info"], tout: true, enc: "windows-1252",
  ligne: (o) => ["DE00000000000000000001", d(o.d, "jj.mm.aa"), d(o.v, "jj.mm.aa"), o.m > 0 ? "GUTSCHR. UEBERWEISUNG" : "KARTENZAHLUNG", o.l, "", "", "", "", "", "", o.l, "", "", m(o.m, FRS), "EUR", "Umsatz gebucht"], soldes: SANS, col: "d1 l11,4 m14 v15 jma" });
g("de/dkb.csv", { banque: "DKB", pays: "DE", devise: "EUR", forme: REEL, source: "beancount-dkb 1.10.0 (PyPI)" }, ["de", 62, 14, 98700], {
  avant: (l) => [["Girokonto", "DE00000000000000000002"], ["Zeitraum:", `${d(l[0].d, P)} - ${d(l.at(-1).d, P)}`], ["Kontostand vom " + d(l.at(-1).d, P) + ":", m(fin(l), DE) + " €"], [""]], tout: true, enc: "utf-8-bom",
  tete: ["Buchungsdatum", "Wertstellung", "Status", "Zahlungspflichtige*r", "Zahlungsempfänger*in", "Verwendungszweck", "Umsatztyp", "IBAN", "Betrag (€)", "Gläubiger-ID", "Mandatsreferenz", "Kundenreferenz"],
  ligne: (o) => [d(o.d, "jj.mm.aa"), d(o.v, "jj.mm.aa"), "Gebucht", o.m > 0 ? o.l : "TEST, ZOE", o.m > 0 ? "TEST, ZOE" : o.l, "VISA Debitkartenumsatz", o.m > 0 ? "Eingang" : "Ausgang", "", m(o.m, DE) + " €", "", "", ""], soldes: FINAL, col: "d0 l4,3 m8 jma" });
g("de/ing-diba.csv", { banque: "ING", pays: "DE", devise: "EUR", forme: REEL, source: "beancount-ing 1.1.0 (PyPI)", note: "Deux colonnes « Währung »." }, ["de", 63, 13, 310000], {
  avant: (l) => ["Umsatzanzeige;Datei erstellt am: 28.11.2026 10:15", "", "IBAN;DE00 0000 0000 0000 0000 03", "Kontoname;Girokonto", "Bank;ING", "Kunde;Zoe Test", `Zeitraum;${d(l[0].d, P)} - ${d(l.at(-1).d, P)}`, `Saldo;${m(fin(l), DE)};EUR`, "", "Sortierung;Datum absteigend", "", "In der CSV-Datei finden Sie alle bereits gebuchten Umsätze. Die vorgemerkten Umsätze werden nicht aufgenommen, auch wenn sie in Ihrem Internetbanking angezeigt werden.", ""],
  tete: "Buchung;Valuta;Auftraggeber/Empfänger;Buchungstext;Verwendungszweck;Saldo;Währung;Betrag;Währung", ligne: (o) => [d(o.d, P), d(o.v, P), o.l, o.m > 0 ? "Gutschrift" : "Lastschrift", "Test " + o.l, m(o.s, DE), "EUR", m(o.m, DE), "EUR"], enc: "iso-8859-1", col: "d0 l2,4 m7 s5 v8 jma" });
g("de/commerzbank.csv", { banque: "Commerzbank", pays: "DE", devise: "EUR", forme: REEL, source: "beancount-commerzbank 0.2.1 (PyPI)" }, ["de", 64, 11, 45000], {
  tete: "Buchungstag;Wertstellung;Umsatzart;Buchungstext;Betrag;Währung;Auftraggeberkonto;Bankleitzahl Auftraggeberkonto;IBAN Auftraggeberkonto;Kategorie", ligne: (o) => [d(o.d, P), d(o.v, P), "Lastschrift", o.l, m(o.m, FRS), "EUR", "0000000", "00000000", "DE00000000000000000004", ""], enc: "utf-8-bom", soldes: SANS, col: "d0 l3 m4 v5 jma" });
g("de/c24.csv", { banque: "C24", pays: "DE", devise: "EUR", forme: REEL, source: "csv2ofx 0.37.0, exemple c24 (PyPI)" }, ["de", 65, 12, 67000], {
  sep: ",", tete: "Transaktionstyp,Buchungsdatum,Karteneinsatz,Betrag,Zahlungsempfänger,IBAN,BIC,Verwendungszweck,Beschreibung,Kontonummer,Kontoname,Kategorie,Unterkategorie,Bargeldabhebung", ligne: (o) => ["Kartenzahlung", d(o.d, P), d(o.d, P), m(o.m, DE) + " €", o.l, "", "", "", "", "0000000000", "Girokonto", "Einkäufe", "Lebensmittel", ""], soldes: SANS, col: "d1 l4 m3 jma" });
g("de/gls.csv", { banque: "GLS Bank", pays: "DE", devise: "EUR", forme: REEL, source: "csv2ofx 0.37.0, exemple gls (PyPI)", note: "Quatorze colonnes de motif." }, ["de", 66, 10, 123456], {
  tete: "Kontonummer;Buchungstag;Wertstellung;Auftraggeber/Empfänger;Buchungstext;VWZ1;VWZ2;VWZ3;VWZ4;VWZ5;VWZ6;VWZ7;VWZ8;VWZ9;VWZ10;VWZ11;VWZ12;VWZ13;VWZ14;Betrag;Kontostand;Währung", ligne: (o) => ["1234567890", d(o.d, P), d(o.v, P), o.l, "SEPA-Basislastschrift", "B4658645 U123456789", "Test Rechnung", "", "", "", "", "", "", "", "", "", "", "", "", m(o.m, DE), m(o.s, DE), "EUR"], enc: "windows-1252", col: "d1 l3,5 m19 s20 v21 jma" });
g("at/easybank.csv", { banque: "easybank", pays: "AT", devise: "EUR", forme: REEL, source: "ofxstatement-austrian 0.0.4 (PyPI)", note: "Aucun en-tête." }, ["de", 67, 10, 50000], {
  ligne: (o, i) => ["AT000000000000000000", `Bezahlung Karte                    MC/00000000${i}POS 1234  K001 ${d(o.d, "jj.mm.")} 18:0${i % 10}\\${o.l}`, d(o.d, P), d(o.v, P), m(o.m, DE), "EUR"], enc: "windows-1252", soldes: SANS, col: "d2 l1 m4 v5 jma" });

// --- Espagne, Italie, Portugal ---
g("es/bbva.xlsx", { banque: "BBVA", pays: "ES", devise: "EUR", forme: REEL, source: "ofxstatement-bbva 0.4 et ofxstatement-bbva-2 1.0.0 (PyPI)" }, ["es", 71, 13, 187000], {
  avant: () => [["", "Últimos movimientos"], [], ["", "Cuenta ES00 0000 0000 0000 0000 0000"], []], tete: ["", "F.Valor", "Fecha", "Concepto", "Movimiento", "Importe", "Divisa", "Disponible", "Divisa", "Observaciones"], ligne: (o) => ["", { date: o.v }, { date: o.d }, o.l, "Pago con tarjeta", o.m / 100, "EUR", o.s / 100, "EUR", ""], zip: { feuille: "Informe BBVA" }, col: "d2 l3 m5 s7 v6 jma" });
g("es/ing.csv", { banque: "ING", pays: "ES", devise: "EUR", forme: REEL, source: "csv2ofx 0.37.0, exemple ingesp (PyPI)" }, ["es", 72, 12, 171990], {
  sep: ",", tete: "date,class,subcategory,desc,notes,image,amount,balance", ligne: (o) => [d(o.d, J), "Compras", "Compras (otros)", o.l, "", "No", m(o.m, PT), m(o.s, PT)], col: "d0 l3 m6 s7 jma" });
g("es/santander.csv", { banque: "Santander", pays: "ES", devise: "EUR", forme: SUP }, ["es", 73, 11, 65400], {
  avant: () => ["Cuenta;ES00 0000 0000 0000 0000 0001;;;", "Titular;ZOE PRUEBA;;;", ";;;;"], tete: "FECHA OPERACIÓN;FECHA VALOR;CONCEPTO;IMPORTE EUR;SALDO", ligne: (o) => [d(o.d, J), d(o.v, J), o.l, m(o.m, DE), m(o.s, DE)], enc: "windows-1252", col: "d0 l2 m3 s4 jma" });
g("it/intesa-sanpaolo.xlsx", { banque: "Intesa Sanpaolo", pays: "IT", devise: "EUR", forme: REEL, source: "ofxstatement-intesasp 0.3.0 (PyPI)" }, ["it", 74, 13, 141000], {
  avant: (l) => [["Lista Movimenti"], [], ["Conto", "0000/00000000"], ["Saldo contabile", fin(l) / 100], []], tete: ["Data", "Operazione", "Dettagli", "Conto o carta", "Contabilizzazione", "Categoria", "Valuta", "Importo"], ligne: (o) => [{ date: o.d }, o.l, "Pagamento Su Pos " + o.l, "Conto 0000/00000000", "CONTABILIZZATO", "Altre uscite", "EUR", o.m / 100], zip: { feuille: "Lista Movimenti" }, soldes: FINAL, col: "d0 l1 m7 v6 jma" });
g("it/bancoposta.csv", { banque: "BancoPosta", pays: "IT", devise: "EUR", forme: REEL, source: "ofxstatement-bancoposta 1.0.5 (PyPI)" }, ["it", 75, 11, 99000], {
  tete: "Data;Valuta;Addebiti;Accrediti;Descrizione operazioni", ligne: (o) => [d(o.d, "jj/mm/aa"), d(o.v, "jj/mm/aa"), neg(o.m, DE), pos(o.m, DE), o.l], soldes: SANS, col: "d0 l4 -2 +3 jma" });
g("it/fineco.xlsx", { banque: "Fineco", pays: "IT", devise: "EUR", forme: REEL, source: "ofxstatement-fineco 0.1.2 (PyPI), noms des colonnes en partie supposés" }, ["it", 76, 10, 260000], {
  avant: () => [["Conto Corrente: 0000000"], ["Intestazione Conto Corrente: PROVA ZOE"], ["Periodo Dal: 01/11/2026 Al: 28/11/2026"], []], tete: ["Data", "Entrate", "Uscite", "Descrizione", "Descrizione_Completa", "Stato", "Moneymap"], ligne: (o) => [d(o.d, J), o.m > 0 ? o.m / 100 : "", o.m < 0 ? o.m / 100 : "", "Pagamento Visa Debit", o.l, "Contabilizzato", "Spesa"], zip: { partage: false }, soldes: SANS, col: "d0 l4,3 -2 +1 jma" });
{ // Webank : une page HTML nommée .xls
  const l = courir(tirer("it", 77, { n: 9 }), 54000), H = ["Data Contabile", "Data Valuta", "Importo", "Divisa", "Causale / Descrizione", "Canale"];
  f("it/webank.xls", { banque: "Webank", pays: "IT", devise: "EUR", forme: REEL, source: "ofxstatement-it-banks 0.0.1 (PyPI) : tableau HTML enregistré en .xls", colonnes: C("d0 l4 m2 v3 jma") }, resume(l, { debut: 54000, soldes: false }), coder(`<html><head><meta http-equiv="Content-Type" content="text/html; charset=iso-8859-1"><style>td{mso-number-format:"\\@"}</style></head><body>\n<table border="1"><tr>${H.map((h) => `<th>${h}</th>`).join("")}</tr>\n${inverse(l).map((o) => `<tr><td>${d(o.d, J)}</td><td>${d(o.v, J)}</td><td align=right>${m(o.m, DE)}</td><td>EUR</td><td>${xml(o.l)}&nbsp;</td><td>Internet</td></tr>`).join("\n")}\n</table></body></html>`, "iso-8859-1"));
}
g("pt/cgd.csv", { banque: "Caixa Geral de Depósitos", pays: "PT", devise: "EUR", forme: SUP }, ["pt", 78, 12, 112000], {
  avant: (l) => ["Consultar saldos e movimentos à ordem - 28-11-2026", "", "Conta ;0000000000000 - EUR - Conta Extracto", `Data de início ;${d(l[0].d, T)}`, `Data de fim ;${d(l.at(-1).d, T)}`, ""], tete: "Data mov. ;Data valor ;Descrição ;Débito ;Crédito ;Saldo contabilístico ;Saldo disponível ;Categoria ;", ligne: (o) => [d(o.d, T), d(o.v, T), o.l, neg(o.m, DE), pos(o.m, DE), m(o.s, DE), m(o.s, DE), "Compras", ""], apres: (l) => [` ; ; ; ;Saldo contabilístico ;${m(fin(l), DE)} EUR ; ; ;`], enc: "windows-1252", col: "d0 l2 -3 +4 s5 jma" });
g("pt/millennium-bcp.csv", { banque: "Millennium BCP", pays: "PT", devise: "EUR", forme: SUP }, ["pt", 79, 10, 43000], {
  avant: () => ["Conta;0000000000", "Moeda;EUR", ""], tete: "Data lançamento;Data valor;Descrição;Montante;Tipo;Saldo", ligne: (o) => [d(o.d, T), d(o.v, T), o.l, m(o.m, PT), o.m > 0 ? "Crédito" : "Débito", m(o.s, PT)], enc: "utf-16le-bom", col: "d0 l2 m3 s5 jma" });

// --- Royaume-Uni, Irlande ---
g("gb/monzo-4-mois.csv", { banque: "Monzo", pays: "GB", devise: "GBP", forme: REEL, source: "noms de colonnes cités par la recherche web (communauté Monzo, ledgerbridge)", mois: 4 }, ["gb", 81, 12, 156000, { mois: [[2026, 8], [2026, 9], [2026, 10], [2026, 11]] }], {
  sep: ",", desc: false, tete: "Transaction ID,Date,Time,Type,Name,Emoji,Category,Amount,Currency,Local amount,Local currency,Notes and #tags,Address,Receipt,Description,Category split,Money Out,Money In", ligne: (o, i) => ["tx_test" + i, d(o.d, J), "18:21:33", "Card payment", o.l, "🛒", "Groceries", m(o.m, PT), "GBP", m(o.m, PT), "GBP", "", "1 Test Street", "", o.l + " LONDON GBR", "", o.m < 0 ? m(o.m, PT) : "", pos(o.m, PT)], soldes: SANS, col: "d1 l4 m7 v8 jma" });
g("gb/starling.csv", { banque: "Starling", pays: "GB", devise: "GBP", forme: REEL, source: "csv2ofx 0.37.0, correspondance starling (PyPI)" }, ["gb", 82, 12, 99000], {
  sep: ",", desc: false, tete: "Date,Counter Party,Reference,Type,Amount (GBP),Balance (GBP),Spending Category,Notes", ligne: (o) => [d(o.d, J), o.l, o.l + " REF", "CONTACTLESS", m(o.m, PT), m(o.s, PT), "SHOPPING", ""], col: "d0 l1 m4 s5 jma" });
g("gb/lloyds.csv", { banque: "Lloyds", pays: "GB", devise: "GBP", forme: REEL, source: "ofxstatement-lloyds 1.1.2 (PyPI)" }, ["gb", 83, 13, 210000], {
  sep: ",", tete: "Transaction Date,Transaction Type,Sort Code,Account Number,Transaction Description,Debit Amount,Credit Amount,Balance,", ligne: (o) => [d(o.d, J), o.m > 0 ? "BGC" : "DEB", "'00-00-00", "00000000", o.l, neg(o.m, PT), pos(o.m, PT), m(o.s, PT), ""], col: "d0 l4 -5 +6 s7 jma" });
g("gb/nationwide.csv", { banque: "Nationwide", pays: "GB", devise: "GBP", forme: SUP }, ["gb", 84, 11, 134500], {
  sep: ",", tout: true, enc: "windows-1252", avant: (l) => [["Account Name:", "FlexAccount ****00000"], ["Account Balance:", "£" + m(fin(l), PT)], ["Available Balance: ", "£" + m(fin(l) + 25000, PT)], []], tete: ["Date", "Transaction type", "Description", "Paid out", "Paid in", "Balance"], ligne: (o) => [d(o.d, "jj MMM aaaa"), "Visa purchase", o.l, o.m < 0 ? "£" + m(-o.m, PT) : "", o.m > 0 ? "£" + m(o.m, PT) : "", (o.s < 0 ? "-" : "") + "£" + m(Math.abs(o.s), PT)], col: "d0 l2 -3 +4 s5 jma" });
g("ie/aib.csv", { banque: "AIB", pays: "IE", devise: "EUR", forme: REEL, source: "aib2ynab 0.2.0, beancount-aib 0.2.0 (PyPI)" }, ["ie", 85, 12, 145300], {
  sep: ",", desc: false, tete: "Posted Account, Posted Transactions Date, Description1, Description2, Description3, Debit Amount, Credit Amount,Balance,Posted Currency,Transaction Type,Local Currency Amount,Local Currency", ligne: (o) => ["XXXX00-00000000", d(o.d, J), o.l, "", "", o.m < 0 ? m(-o.m, US) : "", o.m > 0 ? m(o.m, US) : "", m(o.s, US), "EUR", o.m < 0 ? "Debit" : "Credit", m(o.m, { ...US, signe: "non" }), "EUR"], col: "d1 l2 -5 +6 s7 v8 jma" });

// --- Europe centrale, Nord, Est ---
g("pl/mbank.csv", { banque: "mBank", pays: "PL", devise: "PLN", forme: REEL, source: "beancount-mbank 0.1.0, mbank-csv-export 0.3.0 (PyPI)" }, ["pl", 91, 14, 432100], {
  enc: "windows-1250", avant: (l) => ["mBank S.A. Bankowość Detaliczna;", "Skrytka Pocztowa 0000;", "", "#Klient;", "ZOE TESTOWA;", "", "Lista operacji;", "", "#Za okres:;", `01.11.2026;28.11.2026;`, "", "#Waluta;#Wpływy;#Wydatki;", `PLN;${m(l.filter((o) => o.m > 0).reduce((t, o) => t + o.m, 0), { mil: " ", dec: "," })};${m(l.filter((o) => o.m < 0).reduce((t, o) => t + o.m, 0), { mil: " ", dec: "," })};`, "", `#Saldo początkowe;${m(432100, { mil: " ", dec: "," })} PLN;`, ""],
  tete: "#Data operacji;#Data księgowania;#Opis operacji;#Tytuł;#Nadawca/Odbiorca;#Numer konta;#Kwota;#Saldo po operacji;", ligne: (o) => `${o.d};${o.v};ZAKUP PRZY UŻYCIU KARTY;"${o.l}";"  ";'';${m(o.m, { mil: " ", dec: "," })};${m(o.s, { mil: " ", dec: "," })};`, apres: (l) => ["", `;;;;;;#Saldo końcowe;${m(fin(l), { mil: " ", dec: "," })} PLN;`], desc: false, col: "d0 l3,2 m6 s7 amj" });
g("cz/max-banka.csv", { banque: "Max banka", pays: "CZ", devise: "CZK", forme: REEL, source: "ofxstatement-czech 1.2.5, module maxibps (PyPI) ; ordre des colonnes supposé" }, ["cz", 92, 12, 5432100], {
  enc: "utf-8-bom", tete: "datum zaúčtování;částka;měna;zůstatek;označení operace;název protiúčtu;protiúčet;variabilní symbol;konstantní symbol;specifický symbol;poznámka", ligne: (o) => [d(o.d, P), m(o.m, { mil: "\u00a0", dec: "," }), "CZK", m(o.s, { mil: "\u00a0", dec: "," }), "Platba kartou", o.l, "", "0000001234", "0558", "", ""], col: "d0 l5,4 m1 s3 v2 jma" });
g("cz/fio.csv", { banque: "Fio banka", pays: "CZ", devise: "CZK", forme: SUP }, ["cz", 93, 11, 2500000], {
  avant: (l) => ["accountId;0000000000", "bankId;2010", "currency;CZK", "iban;CZ0000000000000000000000", `openingBalance;${m(2500000, FRS)}`, `closingBalance;${m(fin(l), FRS)}`, `dateStart;${d(l[0].d, P)}`, `dateEnd;${d(l.at(-1).d, P)}`, ""], tete: "ID pohybu;Datum;Objem;Měna;Protiúčet;Název protiúčtu;Kód banky;KS;VS;SS;Poznámka;Zpráva pro příjemce;Typ", ligne: (o, i) => ["2400000000" + i, d(o.d, P), m(o.m, FRS), "CZK", "", o.l, "", "", "000123456" + i, "", o.l, "", "Platba kartou"], col: "d1 l5 m2 v3 jma" });
g("ro/banca-transilvania.csv", { banque: "Banca Transilvania", pays: "RO", devise: "RON", forme: SUP }, ["ro", 94, 12, 321000], {
  sep: ",", avant: () => ["Client:,ZOE TEST", "Numar cont:,RO00BTRL0000000000000000", "Perioada:,01.11.2026-28.11.2026", ""], tete: "Data tranzactie,Data valuta,Descriere,Referinta tranzactiei,Debit,Credit,Sold contabil", ligne: (o, i) => [o.d, o.v, `Plata la POS;${o.l};REF TEST`, "TEST00" + i, o.m < 0 ? m(o.m, US) : "", o.m > 0 ? m(o.m, US) : "", m(o.s, US)], col: "d0 l2 -4 +5 s6 amj" });
{ // OTP : tous les comptes dans un seul classeur
  const a = courir(tirer("hu", 95, { n: 10, entier: true }), 34500000), b = courir(tirer("hu", 96, { n: 5, entier: true }), 120000000);
  const L = (l, n) => inverse(l).map((o, i) => [n, "", o.l, "Kártyás vásárlás", o.l, "Bevásárlás", "T" + n.slice(-4) + i, `${o.d} 12:15:30`, o.v, o.m / 100, "HUF"]);
  f("hu/otp-deux-comptes.xlsx", { banque: "OTP Bank", pays: "HU", devise: "HUF", forme: REEL, source: "ofxstatement-otp 0.2.0 (PyPI)", note: "Deux comptes dans le même classeur.", colonnes: C("d7 l2,3 m9 v10 amj") }, [resume(a, { fin4: "3333" }), resume(b, { fin4: "4444" })], xlsx([
    ["Lekérdezés kezdete", "2026-11-01"], ["Lekérdezés vége", "2026-11-28"], ["Számlaszám", "Összes"], [], ["Számlaszám", "Ellenoldali számlaszám", "Ellenoldali név", "Tranzakció típusa", "Közlemény", "Kategória", "Banki tranzakció azonosító", "Tranzakció időpontja", "Könyvelés dátuma", "Összeg", "Devizanem"],
    ...L(a, "11700000-00003333"), ...L(b, "11700000-00004444")], { feuille: "Tranzakciók" }));
}
g("se/swedbank.csv", { banque: "Swedbank", pays: "SE", devise: "SEK", forme: REEL, source: "beancountswedbank 1.0.1 (PyPI)" }, ["se", 97, 12, 3200000], {
  sep: ",", enc: "iso-8859-15", avant: () => ['* Transaktionsrapport Period 2026-11-01 – 2026-11-28 Skapad 2026-11-28 10:01 CET'.replace("–", "-")], tete: "Radnummer,Clearingnummer,Kontonummer,Produkt,Valuta,Bokföringsdag,Transaktionsdag,Valutadag,Referens,Beskrivning,Belopp,Bokfört saldo", ligne: (o, i) => [i + 1, "00000", "0000000000", "Privatkonto", "SEK", o.d, o.d, o.v, o.l, "Kortköp", m(o.m, PT), m(o.s, PT)], col: "d5 l8,9 m10 s11 v4 amj" });
g("dk/laan-og-spar.csv", { banque: "Lån & Spar Bank", pays: "DK", devise: "DKK", forme: REEL, source: "ynab-csv-converter 1.0.5, beancount-lsb 1.0.0 (PyPI)" }, ["dk", 98, 11, 1850000], {
  enc: "utf-8-bom", tete: "Dato;Tekst;Beløb;Saldo", ligne: (o) => [d(o.d, T), o.l, m(o.m, DE), m(o.s, DE)], col: "d0 l1 m2 s3 jma" });
g("no/sparebank1.csv", { banque: "SpareBank 1", pays: "NO", devise: "NOK", forme: REEL, source: "beancount-no-sparebank1 0.2.0 (PyPI)" }, ["no", 99, 12, 2100000], {
  tete: "Dato;Beskrivelse;Rentedato;Inn;Ut;Til konto;Fra konto;", ligne: (o) => [d(o.d, P), o.l, d(o.v, P), pos(o.m, FRS), o.m < 0 ? m(o.m, FRS) : "", o.m > 0 ? "0000 00 00000" : "", o.m < 0 ? "0000 00 00000" : "", ""], soldes: SANS, col: "d0 l1 -4 +3 jma" });
g("fi/op.csv", { banque: "OP", pays: "FI", devise: "EUR", forme: SUP }, ["fi", 101, 11, 190000], {
  tete: "Kirjauspäivä;Arvopäivä;Määrä EUROA;Laji;Selitys;Saaja/Maksaja;Saajan tilinumero;Viite;Viesti;Arkistointitunnus", ligne: (o, i) => [o.d, o.v, m(o.m, FRS), "162", "PKORTTIMAKSU", o.l, "", "ref=", "", "20261128TEST" + i], tout: true, soldes: SANS, col: "d0 l5,4 m2 amj" });
{ // Swedbank Lituanie : soldes et totaux au milieu des opérations
  const l = courir(tirer("lt", 102, { n: 10 }), 212382), N = "LT000000000000000000", L = (code, date, nom, txt, c) => [N, code, date, nom, txt, m(c, { ...PT, signe: "non" }), "EUR", c < 0 ? "D" : "K", "", "", "", "", "", "", "", ""].map(q).join(",") + ",";
  f("lt/swedbank.csv", { banque: "Swedbank", pays: "LT", devise: "EUR", forme: REEL, source: "ofxstatement-lithuanian 1.2.0, exemple swedbank.csv (PyPI)", note: "Lignes de solde et de total mêlées aux opérations.", colonnes: C("d2 l3,4 m5 x7 v6 amj") }, resume(l, { debut: 212382 }), coder(csv([
    ["Sąskaitos Nr.", "", "Data", "Gavėjas", "Paaiškinimai", "Suma", "Valiuta", "D/K", "Įrašo Nr.", "Kodas", "Įmokos kodas", "Dok. Nr.", "Kliento kodas mokėtojo IS", "Kliento kodas", "Pradinis mokėtojas", "Galutinis gavėjas"].map(q).join(",") + ",",
    L("10", l[0].d, "", "Likutis pradžiai", 212382), ...l.map((o) => L("20", o.d, o.l, "PIRKINYS 0000 " + o.l, o.m)), L("82", l.at(-1).d, "", "Apyvarta", l.filter((o) => o.m < 0).reduce((t, o) => t + o.m, 0)), L("82", l.at(-1).d, "", "Apyvarta", l.filter((o) => o.m > 0).reduce((t, o) => t + o.m, 0)), L("86", l.at(-1).d, "", "Likutis pabaigai", fin(l))]), "utf-8"));
}
g("gr/eurobank.csv", { banque: "Eurobank", pays: "GR", devise: "EUR", forme: SUP }, ["gr", 103, 11, 87000], {
  enc: "windows-1253", tete: "Ημερομηνία;Αιτιολογία;Ποσό;Υπόλοιπο", ligne: (o) => [d(o.d, J), o.l, m(o.m, DE), m(o.s, DE)], col: "d0 l1 m2 s3 jma" });
g("tr/garanti-bbva.csv", { banque: "Garanti BBVA", pays: "TR", devise: "TRY", forme: SUP }, ["tr", 104, 12, 5400000], {
  enc: "windows-1254", avant: () => ["Hesap Hareketleri;;;;", "Şube / Hesap No;000 / 0000000;;;", ""], tete: "Tarih;Açıklama;Etiket;Tutar;Bakiye", ligne: (o) => [d(o.d, J), o.l, "Diğer", m(o.m, DE) + " TL", m(o.s, DE) + " TL"], col: "d0 l1 m3 s4 jma" });
g("tr/is-bankasi.xlsx", { banque: "İş Bankası", pays: "TR", devise: "TRY", forme: SUP }, ["tr", 105, 10, 2750000], {
  avant: () => [["Hesap Özeti"], []], tete: ["Tarih/Saat", "Kanal/Şube", "İşlem Tutarı", "Bakiye", "İşlem Tipi", "Açıklama"], ligne: (o) => [d(o.d, J) + "-14:22:10", "Mobil", o.m / 100, o.s / 100, "Harcama", o.l], zip: { feuille: "Hareketler" }, col: "d0 l5 m2 s3 jma" });
g("ru/tinkoff.csv", { banque: "T-Bank (Tinkoff)", pays: "RU", devise: "RUB", forme: REEL, source: "ofxstatement-ru 0.5.0 (PyPI) ; intitulés russes supposés", note: "Une opération refusée (FAILED) à ne pas compter." }, ["ru", 106, 12, 0], {
  enc: "windows-1251", tout: true, tete: ["Дата операции", "Дата платежа", "Номер карты", "Статус", "Сумма операции", "Валюта операции", "Сумма платежа", "Валюта платежа", "Кэшбэк", "Категория", "MCC", "Описание", "Бонусы (включая кэшбэк)"], ligne: (o) => [d(o.d, P) + " 14:05:12", d(o.v, P), "*0000", "OK", m(o.m, FRS), "RUB", m(o.m, FRS), "RUB", "", "Супермаркеты", "5411", o.l, "0,00"],
  apres: () => [["15.11.2026 09:00:00", "", "*0000", "FAILED", "-9999,00", "RUB", "-9999,00", "RUB", "", "Прочее", "", "Отказ Тест", "0,00"]], soldes: SANS, col: "d0 l11 m6 v7 jma" });
g("ua/monobank.csv", { banque: "monobank", pays: "UA", devise: "UAH", forme: REEL, source: "monobank-parser 0.1.1 (PyPI)" }, ["ua", 107, 12, 1640061], {
  sep: ",", tete: '"Дата i час операції","Деталі операції",MCC,"Сума в валюті картки (UAH)","Сума в валюті операції",Валюта,Курс,"Сума комісій (UAH)","Сума кешбеку (UAH)","Залишок після операції"', ligne: (o) => `"${d(o.d, P)} 19:47:37",${o.l},5411,${m(o.m, PT)},${m(o.m, PT)},UAH,—,—,—,${m(o.s, PT)}`, col: "d0 l1 m3 s9 v5 jma" });
