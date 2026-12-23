// Banques françaises et néobanques : fichiers texte et classeurs.
import { d, m, FR, FRS, PT, csv, coder, xlsx, q } from "./outils.mjs";
import { tirer, suite, habiller } from "./donnees.mjs";
import { f, resume, courir, inverse } from "./registre.mjs";

const REEL = "réelle", SUP = "supposée", J = "jj/mm/aaaa", eur = { devise: "EUR", pays: "FR" };
const pos = (c, o) => (c > 0 ? m(c, o) : ""), neg = (c, o) => (c < 0 ? m(-c, o) : "");
const fin = (l) => l.at(-1).s;

{ // Crédit Agricole : préambule, libellé sur deux lignes, deux colonnes de montant
  const l = courir(habiller(tirer("fr", 1, { n: 20 }), "ca"), 154321), F = d(l.at(-1).d, J);
  f("fr/credit-agricole.csv", { ...eur, banque: "Crédit Agricole", forme: SUP, colonnes: { date: 0, libelle: [1], debit: 2, credit: 3, ordre: "jma" } }, resume(l, { debut: 154321, soldeDebut: null }), coder(csv([
    `Téléchargement du ${F};`, "", "MME ZOE FICTIVE;", "Compte de Dépôt carte numéro 00001234567;", `Solde au ${F} ${m(fin(l), FR)} €;`, "", `Liste des opérations du compte entre le 01/11/2026 et le ${F};`, "", "Date;Libellé;Débit euros;Crédit euros;",
    ...inverse(l).map((o) => { const [a, b] = [o.l.slice(0, 24), o.l.slice(24)]; return `${d(o.d, J)};"${a}\n${b.trim()}  ";${neg(o.m, FR)};${pos(o.m, FR)};`; })]), "windows-1252"));
}
{ // BNP Paribas : le compte et le solde sur la première ligne, aucun en-tête
  const l = courir(habiller(tirer("fr", 2, { n: 18 }), "bnp"), 98012);
  f("fr/bnp-paribas.csv", { ...eur, banque: "BNP Paribas", forme: SUP, colonnes: { date: 0, libelle: [3], montant: 4, ordre: "jma" } }, resume(l, { debut: 98012, soldeDebut: null }), coder(csv([
    `Compte de chèques;Compte de chèques;****1234;${d(l.at(-1).d, J)};;${m(fin(l), FR)}`, ...inverse(l).map((o) => `${d(o.d, J)};;;${o.l};${m(o.m, FR)}`)]), "windows-1252"));
}
{ // Société Générale
  const l = courir(habiller(tirer("fr", 3, { n: 19 }), "sg"), 212000);
  f("fr/societe-generale.csv", { ...eur, banque: "Société Générale", forme: REEL, source: "beancount-sog 0.1.1 (PyPI)", colonnes: { date: 0, libelle: [2], montant: 3, devise: 4, ordre: "jma" } }, resume(l, { debut: 212000, soldes: false }), coder(csv([
    `="0000000012345678";${d(l[0].d, J)};${d(l.at(-1).d, J)};`, "", "Date de l'opération;Libellé;Détail de l'écriture;Montant de l'opération;Devise",
    ...inverse(l).map((o) => [d(o.d, J), o.l.slice(0, 22), o.l, m(o.m, FRS), "EUR"])]), "iso-8859-15"));
}
{ // LCL : pas d'en-tête, et une dernière ligne qui donne le solde (piège : ce n'est pas une opération)
  const l = courir(habiller(tirer("fr", 4, { n: 17 }), "lcl"), 45600);
  f("fr/lcl.csv", { ...eur, banque: "LCL", forme: SUP, note: "La dernière ligne est le solde du compte, pas une opération.", colonnes: { date: 0, libelle: [4], montant: 1, ordre: "jma" } }, resume(l, { debut: 45600, soldeDebut: null }), coder(csv([
    ...inverse(l).map((o) => `${d(o.d, J)};${m(o.m, FRS)};${o.g === "cb" ? "Carte" : o.g === "prlv" ? "Prélèvement" : o.g === "chq" ? "Chèque" : "Virement"};;${o.l};0;Divers`), `${d(l.at(-1).d, J)};${m(fin(l), FRS)};;01234 012345X;;0;`]), "windows-1252"));
}
{ // Caisse d'Épargne, export actuel
  const l = courir(habiller(tirer("fr", 5, { n: 22 }), "ce"), 87654);
  f("fr/caisse-epargne.csv", { ...eur, banque: "Caisse d'Épargne", forme: REEL, source: "beancount-ce 1.2.0 (PyPI)", colonnes: { date: 0, libelle: [2], debit: 8, credit: 9, ordre: "jma" } }, resume(l, { debut: 87654, soldes: false }), coder(csv([
    "Date de comptabilisation;Libelle simplifie;Libelle operation;Reference;Informations complementaires;Type operation;Categorie;Sous categorie;Debit;Credit;Date operation;Date de valeur;Pointage operation",
    ...inverse(l).map((o, i) => [d(o.d, J), o.nom, o.l, "TEST" + i, "", o.g === "cb" ? "Carte bancaire" : "Virement", "Vie quotidienne", "Autres", o.m < 0 ? m(o.m, FRS) : "", o.m > 0 ? m(o.m, { ...FRS, plus: true }) : "", d(o.d, J), d(o.v, J), "0"])]), "utf-8"));
}
{ // Banque Populaire : même famille, avec la ligne de compte en tête
  const l = courir(habiller(tirer("fr", 6, { n: 15 }), "bp"), 33020);
  f("fr/banque-populaire.csv", { ...eur, banque: "Banque Populaire", forme: SUP, colonnes: { date: 1, libelle: [3], montant: 6, ordre: "jma" } }, resume(l, { debut: 33020, soldes: false }), coder(csv([
    "Compte;Date de comptabilisation;Date opération;Libellé;Référence;Date valeur;Montant", ...inverse(l).map((o, i) => ["00012345678", d(o.d, J), d(o.d, J), o.l, "REF" + i, d(o.v, J), m(o.m, FRS)])]), "windows-1252"));
}
{ // Crédit Mutuel, trois mois
  const l = courir(habiller(suite("fr", 7, [[2026, 9], [2026, 10], [2026, 11]], { n: 24 }), "cm"), 120500);
  f("fr/credit-mutuel-3-mois.csv", { ...eur, banque: "Crédit Mutuel", forme: SUP, mois: 3, colonnes: { date: 0, libelle: [4], debit: 2, credit: 3, solde: 5, ordre: "jma" } }, resume(l, { debut: 120500 }), coder(csv([
    "Date;Date de valeur;Débit;Crédit;Libellé;Solde", ...l.map((o) => [d(o.d, J), d(o.v, J), o.m < 0 ? m(o.m, FRS) : "", pos(o.m, FRS), o.l, m(o.s, FRS)])]), "windows-1252"));
}
{ // CIC
  const l = courir(habiller(tirer("fr", 8, { n: 16 }), "cm"), 76010);
  f("fr/cic.csv", { ...eur, banque: "CIC", forme: REEL, source: "cozy-konnector-bank-cic, extrait affiché par la recherche web", colonnes: { date: 0, libelle: [2], debit: 3, credit: 4, solde: 5, ordre: "jma" } }, resume(l, { debut: 76010 }), coder(csv([
    "Date;Valeur;Libellé;Débit;Crédit;Solde", ...l.map((o) => [d(o.d, J), d(o.v, J), o.l, neg(o.m, FRS), pos(o.m, FRS), m(o.s, FRS)])]), "utf-8"));
}
for (const [ext, sep] of [["csv", ";"], ["tsv", "\t"]]) { // La Banque Postale : colonnes en euros et en francs
  const l = courir(habiller(tirer("fr", ext === "csv" ? 9 : 10, { n: 14 }), "lbp"), 64000);
  f(`fr/la-banque-postale.${ext}`, { ...eur, banque: "La Banque Postale", forme: SUP, note: "CSV, TSV et OFX confirmés par l'aide de la banque ; noms des colonnes supposés.", colonnes: { date: 0, libelle: [1], montant: 2, ordre: "jma" } }, resume(l, { debut: 64000, soldeDebut: null }), coder(csv([
    ["Numéro Compte   ", "0123456X020"], ["Type         ", "CCP"], ["Compte tenu en  ", "euros"], ["Date            ", d(l.at(-1).d, J)], ["Solde (EUROS)   ", m(fin(l), FRS)], ["Solde (FRANCS)  ", m(Math.round(fin(l) * 6.55957), FRS)], [], ["Date", "Libellé", "Montant(EUROS)", "Montant(FRANCS)"],
    ...inverse(l).map((o) => [d(o.d, J), ext === "csv" ? q(o.l) : o.l, m(o.m, FRS), m(Math.round(o.m * 6.55957), FRS)])].map((x) => x.join(sep))), "windows-1252"));
}
{ // BoursoBank : le solde du compte est répété sur chaque ligne (piège : ce n'est pas un solde qui avance)
  const l = courir(habiller(tirer("fr", 11, { n: 21 }), "bourso"), 310045);
  f("fr/boursobank.csv", { ...eur, banque: "BoursoBank", forme: REEL, source: "csv2ofx 0.37.0 (PyPI) et cozy-konnector-bank-boursorama", note: "accountbalance est constant.", colonnes: { date: 0, libelle: [2], montant: 6, ordre: "amj" } }, resume(l, { debut: 310045, soldeDebut: null }), coder(csv([
    "dateOp;dateVal;label;category;categoryParent;supplierFound;amount;accountNum;accountLabel;accountbalance",
    ...inverse(l).map((o) => `${o.d};${o.v};${q(o.l)};${q(o.g === "cb" ? "Alimentation" : "Non catégorisé")};${q("Vie quotidienne")};${q(o.nom.toLowerCase())};${q(m(o.m, FR))};00012345678;${q("BoursoBank")};${m(fin(l), PT)}`)]), "utf-8-bom"));
}
{ // Fortuneo : séparateur en trop à la fin
  const l = courir(habiller(tirer("fr", 12, { n: 13 }), "fortuneo"), 201000);
  f("fr/fortuneo.csv", { ...eur, banque: "Fortuneo", forme: REEL, source: "cozy-konnector-bank-fortuneo, extrait affiché par la recherche web", colonnes: { date: 0, libelle: [2], debit: 3, credit: 4, ordre: "jma" } }, resume(l, { debut: 201000, soldes: false }), coder(csv([
    "Date;Valeur;Libellé;Débit;Crédit;", ...inverse(l).map((o) => `${d(o.d, J)};${d(o.v, J)};${o.l};${o.m < 0 ? m(o.m, FRS) : ""};${pos(o.m, FRS)};`)]), "windows-1252"));
}
{ // Hello bank!
  const l = courir(habiller(tirer("fr", 13, { n: 15 }), "bnp"), 55210);
  f("fr/hello-bank.xlsx", { ...eur, banque: "Hello bank!", forme: SUP, colonnes: { date: 0, libelle: [2], montant: 4, ordre: "jma" } }, resume(l, { debut: 55210, soldeDebut: null }), xlsx([
    [`Compte chèques ****1234 | Solde au ${d(l.at(-1).d, J)} | ${m(fin(l), FR)} €`], [], ["Date opération", "Libellé court", "Libellé opération", "Catégorie", "Montant opération en €"], ...inverse(l).map((o) => [{ date: o.d }, o.nom, o.l, "", o.m / 100])], { feuille: "Compte" }));
}
{ // Monabanq, Trade Republic
  const l = courir(habiller(tirer("fr", 14, { n: 12 }), "cm"), 40000);
  f("fr/monabanq.csv", { ...eur, banque: "Monabanq", forme: SUP, colonnes: { date: 0, libelle: [2], montant: 3, solde: 4, ordre: "jma" } }, resume(l, { debut: 40000 }), coder(csv(["Date;Valeur;Opération;Montant EUR;Solde", ...inverse(l).map((o) => [d(o.d, J), d(o.v, J), o.l, m(o.m, { ...FR, plus: true }), m(o.s, FR)])]), "utf-8"));
  const t = courir(habiller(tirer("fr", 15, { n: 11 }), ""), 90500);
  f("fr/trade-republic.csv", { ...eur, banque: "Trade Republic", forme: SUP, colonnes: { date: 0, libelle: [2], montant: 3, ordre: "amj" } }, resume(t, { debut: 90500, soldes: false }), coder(csv(["Date,Type,Description,Amount,Currency", ...t.map((o) => [`${o.d}T10:15:00`, o.g === "cb" ? "CARD_TRANSACTION" : "TRANSFER", o.l, m(o.m, PT), "EUR"])], ","), "utf-8"));
}
{ // N26 : export en anglais, six mois
  const l = courir(habiller(suite("fr", 20, [[2026, 6], [2026, 7], [2026, 8], [2026, 9], [2026, 10], [2026, 11]], { n: 16 }), ""), 150000);
  f("fr/n26-6-mois.csv", { ...eur, banque: "N26", forme: REEL, source: "csv2ofx 0.37.0, exemple n26-fr.csv (PyPI)", mois: 6, colonnes: { date: 0, libelle: [2, 5], montant: 7, ordre: "amj" } }, resume(l, { debut: 150000, soldes: false }), coder(csv([
    '"Booking Date","Value Date","Partner Name","Partner Iban",Type,"Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"',
    ...l.map((o) => `${o.d},${o.v},${q(o.l)},,${o.g === "cb" ? "Presentment" : q(o.m > 0 ? "Credit Transfer" : "Direct Debit")},${o.lieu ? q(o.lieu) : ""},"Compte courant",${m(o.m, PT)},${o.g === "cb" ? `${m(o.m, PT)},EUR,1` : ",,"}`)], ","), "utf-8"));
}
// Revolut : frais à part, opérations en attente et annulées, soldes
const revolut = (l, dev, produit = "Current") => l.map((o) => [o.g === "cb" ? "CARD_PAYMENT" : o.g === "dab" ? "ATM" : "TRANSFER", produit, `${o.d} 09:12:33`, `${o.v} 03:01:10`, o.l, m(o.m + (o.frais || 0), PT), m(o.frais || 0, PT), dev, "COMPLETED", m(o.s, PT)]);
const TETE_REVOLUT = "Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance";
{
  const l = courir(habiller(tirer("fr", 21, { n: 18 }), ""), 261000).map((o) => ({ ...o, v: o.d }));
  const k = l.findIndex((o) => o.g === "dab" || o.g === "cb"); l[k].frais = 150; // montant total o.m = montant - frais
  const lignes = revolut(l, "EUR");
  lignes.splice(4, 0, ["CARD_PAYMENT", "Current", "2026-11-10 12:00:00", "", "Hotel En Attente", "-250.00", "0.00", "EUR", "PENDING", ""], ["CARD_PAYMENT", "Current", "2026-11-10 13:00:00", "", "Boutique Annulee", "-75.00", "0.00", "EUR", "REVERTED", ""]);
  f("fr/revolut.csv", { ...eur, banque: "Revolut", forme: REEL, source: "ofxstatement-revolut 2.0.4, tariochbctools 1.9.2 (PyPI)", note: "Une ligne en attente et une annulée à ne pas compter, 1,50 € de frais à part.", fraisAPart: 1, colonnes: { date: 3, libelle: [4], montant: 5, solde: 9, devise: 7, ordre: "amj" } }, resume(l, { debut: 261000 }), coder(csv([TETE_REVOLUT, ...lignes], ","), "utf-8"));
  const a = courir(habiller(tirer("fr", 22, { n: 9 }), ""), 80000), b = courir(tirer("us", 23, { n: 8 }), 12000), c = courir([{ d: "2026-11-05", l: "To EUR Vacances", m: 10000 }, { d: "2026-11-19", l: "To EUR Vacances", m: 5000 }], 30000);
  f("fr/revolut-plusieurs-comptes.csv", { ...eur, banque: "Revolut", forme: REEL, source: "ofxstatement-revolut 2.0.4, tariochbctools 1.9.2 (PyPI)", note: "Trois comptes : euros, dollars, poche épargne. Les euros et les dollars ne s'additionnent pas.", devise: "EUR", colonnes: { date: 3, libelle: [4], montant: 5, solde: 9, devise: 7, ordre: "amj" } },
    [resume(a, { debut: 80000, devise: "EUR" }), resume(b, { debut: 12000, devise: "USD" }), resume(c, { debut: 30000, devise: "EUR" })],
    coder(csv([TETE_REVOLUT, ...revolut(a, "EUR"), ...revolut(b.map((o) => ({ ...o, g: "cb" })), "USD"), ...revolut(c.map((o) => ({ ...o, g: "" })), "EUR", "Savings")], ","), "utf-8"));
}
{ // PayPal : brut, commission, net
  const l = courir(habiller(tirer("fr", 24, { n: 10 }), ""), 0);
  f("fr/paypal.csv", { ...eur, banque: "PayPal", forme: REEL, source: "beancount-paypal 0.1.0, exemples (PyPI)", note: "Le net fait foi : brut moins commission.", colonnes: { date: 0, libelle: [11, 3], montant: 7, solde: 8, devise: 4, ordre: "jma" } }, resume(l, { debut: 0 }), coder(csv([
    ["Date", "Time", "Time Zone", "Description", "Currency", "Gross", "Fee", "Net", "Balance", "Transaction ID", "From Email Address", "Name", "Bank Name", "Bank Account", "Shipping and Handling Amount", "Sales Tax", "Invoice ID", "Reference Txn ID"],
    ...l.map((o, i) => { const c = o.m > 0 ? Math.round(o.m * 0.029) + 35 : 0; return [d(o.d, "jj/mm/aaaa"), "10:11:12", "Europe/Paris", "General Payment", "EUR", m(o.m + c, PT), m(-c, PT), m(o.m, PT), m(o.s, PT), "TEST000000000" + i, "test@example.com", o.l, "", "", "0.00", "0.00", "", ""]; })], ",", { tout: true }), "utf-8-bom"));
}
{ // Qonto, d'après les noms de champs de l'aide
  const l = courir(habiller(tirer("fr", 25, { n: 12 }), ""), 500000);
  f("fr/qonto.csv", { ...eur, banque: "Qonto", forme: SUP, note: "Champs confirmés par l'aide de Qonto (statut, dates UTC, montant TTC, contrepartie) ; ordre des colonnes supposé.", colonnes: { date: 1, libelle: [3], montant: 4, ordre: "jma" } }, resume(l, { debut: 500000, soldes: false }), coder(csv([
    ["Statut", "Date de la valeur (UTC)", "Date de l'opération (UTC)", "Nom de la contrepartie", "Montant total (TTC)", "Devise", "Méthode de paiement", "Référence", "Montant de la TVA"],
    ...inverse(l).map((o) => ["Exécuté", `${d(o.v, "jj-mm-aaaa")} 08:15:02`, `${d(o.d, "jj-mm-aaaa")} 17:40:55`, o.l, m(o.m, FRS), "EUR", "Carte", o.lieu, "0,00"])]), "utf-8"));
}
