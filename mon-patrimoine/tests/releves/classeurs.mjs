// Vrais classeurs Excel 97 (.xls) : on écrit un .xlsx, LibreOffice le convertit (voir fabriquer.mjs --binaires).
import { d, m, FR, INDE, DE, xlsx } from "./outils.mjs";
import { tirer } from "./donnees.mjs";
import { f, resume, courir, inverse, C } from "./registre.mjs";
export const sources = {};
{
  const l = courir(tirer("es", 401, { n: 14 }), 176500);
  f("es/caixabank.xls", { banque: "CaixaBank", pays: "ES", devise: "EUR", forme: "réelle", source: "beancount-caixabank 1.0.0, trytoncommunity-account-statement-caixabank 8.2.0 (PyPI)", colonnes: C("d0 l2,3 m4 s5 jma") }, resume(l, { debut: 176500 }));
  sources["es/caixabank.xls"] = xlsx([["Movimientos de la cuenta 0000 0000 00 0000000401"], ["Importes en euros"], ["Fecha", "Fecha valor", "Movimiento", "Más datos", "Importe", "Saldo"], ...inverse(l).map((o) => [{ date: o.d }, { date: o.v }, o.l, "Tarjeta *0000", o.m / 100, o.s / 100])], { feuille: "Movimientos" });
  const i = courir(tirer("in", 402, { n: 13 }), 6543200);
  f("in/icici.xls", { banque: "ICICI Bank", pays: "IN", devise: "INR", forme: "supposée", note: "Tout est du texte, colonnes décalées d'une case, légende en bas de page.", colonnes: C("d3 l5 -6 +7 s8 jma") }, resume(i, { debut: 6543200 }));
  sources["in/icici.xls"] = xlsx([["", "DETAILED STATEMENT"], [], ["", "Account Number", "", "000000000402 ( INR )  - ZOE TEST"], ["", "Transaction Period", "", "From 01/11/2026 to 28/11/2026"], [], ["", "S No.", "Value Date", "Transaction Date", "Cheque Number", "Transaction Remarks", "Withdrawal Amount (INR )", "Deposit Amount (INR )", "Balance (INR )"], ...i.map((o, k) => ["", String(k + 1), d(o.v, "jj/mm/aaaa"), d(o.d, "jj/mm/aaaa"), "-", o.l, o.m < 0 ? m(-o.m, { dec: "." }) : "0.0", o.m > 0 ? m(o.m, { dec: "." }) : "0.0", m(o.s, { dec: "." })]), [], ["", "Legends Used in Account Statement:"], ["", "1", "UPI - Unified Payments Interface"]], { feuille: "OpTransactionHistory" });
  const b = courir(tirer("br", 403, { n: 12 }), 198700);
  f("br/bradesco.xls", { banque: "Bradesco", pays: "BR", devise: "BRL", forme: "supposée", note: "Lignes « SALDO ANTERIOR » et « Total » autour des opérations.", colonnes: C("d0 l1 +3 -4 s5 jma") }, resume(b, { debut: 198700 }));
  sources["br/bradesco.xls"] = xlsx([["Extrato de: Agência: 0000 | Conta: 0000403-0"], [], ["Data", "Lançamento", "Dcto.", "Crédito (R$)", "Débito (R$)", "Saldo (R$)"], ["31/10/2026", "SALDO ANTERIOR", "", "", "", m(198700, DE)], ...b.map((o, k) => [d(o.d, "jj/mm/aaaa"), o.l, "000" + k, o.m > 0 ? m(o.m, DE) : "", o.m < 0 ? m(o.m, DE) : "", m(o.s, DE)]), ["Total", "", "", m(b.filter((o) => o.m > 0).reduce((t, o) => t + o.m, 0), DE), m(b.filter((o) => o.m < 0).reduce((t, o) => t + o.m, 0), DE), m(b.at(-1).s, DE)]], { feuille: "Extrato" });
}
