// Amériques, Afrique, Asie, Océanie.
import { d, m, FRS, US, PT, DE, FR, INDE } from "./outils.mjs";
import { tirer } from "./donnees.mjs";
import { f, resume, courir, inverse, C } from "./registre.mjs";
import { coder, csv, q } from "./outils.mjs";
import { g } from "./europe.mjs";
const REEL = "réelle", SUP = "supposée", J = "jj/mm/aaaa", U = "mm/jj/aaaa", T = "jj-mm-aaaa";
const pos = (c, o) => (c > 0 ? m(c, o) : ""), neg = (c, o) => (c < 0 ? m(-c, o) : "");
const fin = (l) => l.at(-1).s, SANS = { soldes: false }, FINAL = { soldeDebut: null };
const usd = (c) => (c < 0 ? "-" : "") + "$" + m(Math.abs(c), US);

// --- États-Unis ---
g("us/chase.csv", { banque: "Chase", pays: "US", devise: "USD", forme: REEL, source: "beancount-chase 1.0.0 (PyPI)", note: "Chaque ligne finit par une virgule de trop." }, ["us", 111, 15, 312000], {
  sep: ",", tete: "Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #", ligne: (o) => `${o.m < 0 ? "DEBIT" : "CREDIT"},${d(o.d, U)},${q(o.l)},${m(o.m, PT)},${o.m < 0 ? "DEBIT_CARD" : "ACH_CREDIT"},${m(o.s, PT)},,`, col: "d1 l2 m3 s5 mja" });
g("us/capital-one.csv", { banque: "Capital One", pays: "US", devise: "USD", forme: REEL, source: "beancount-capitalone 0.1.1, csv2ofx 0.37.0, exemple capitalone (PyPI)" }, ["us", 112, 12, 0], {
  sep: ",", tete: "Transaction Date,Posted Date,Card No.,Description,Category,Debit,Credit", ligne: (o) => [o.d, o.v, "0000", o.l, "Merchandise", neg(o.m, PT), pos(o.m, PT)], soldes: SANS, col: "d0 l3 -5 +6 amj" });
g("us/schwab.csv", { banque: "Charles Schwab", pays: "US", devise: "USD", forme: REEL, source: "csv2ofx 0.37.0, exemple schwab-checking (PyPI)" }, ["us", 113, 12, 845000], {
  sep: ",", tout: true, tete: ["Date", "Status", "Type", "CheckNumber", "Description", "Withdrawal", "Deposit", "RunningBalance"], ligne: (o) => [d(o.d, U), "Posted", o.m < 0 ? "VISA" : "ACH", "", o.l, o.m < 0 ? usd(-o.m) : "", o.m > 0 ? usd(o.m) : "", usd(o.s)], col: "d0 l4 -5 +6 s7 mja" });
g("us/dcu.csv", { banque: "Digital Federal Credit Union", pays: "US", devise: "USD", forme: REEL, source: "beancount-reds-importers 1.0.0, exemple dcu (PyPI)" }, ["us", 114, 11, 1254300], {
  sep: ",", tout: true, tete: ["DATE", "TRANSACTION TYPE", "DESCRIPTION", "AMOUNT", "ID", "MEMO", "CURRENT BALANCE"], ligne: (o, i) => [d(o.d, U), o.m < 0 ? "Withdrawal" : "Deposit", o.l, usd(o.m), "TEST" + i, "", usd(o.s)], col: "d0 l2 m3 s6 mja" });
g("us/bank-of-america.csv", { banque: "Bank of America", pays: "US", devise: "USD", forme: SUP, note: "Un petit tableau de soldes avant le vrai tableau ; une ligne « Beginning balance » sans montant." }, ["us", 115, 13, 250010], {
  sep: ",", desc: false, avant: (l) => ["Description,,Summary Amt.", `Beginning balance as of 11/01/2026,,"${m(250010, US)}"`, `Total credits,,"${m(l.filter((o) => o.m > 0).reduce((t, o) => t + o.m, 0), US)}"`, `Total debits,,"${m(l.filter((o) => o.m < 0).reduce((t, o) => t + o.m, 0), US)}"`, `Ending balance as of 11/28/2026,,"${m(fin(l), US)}"`, "", "Date,Description,Amount,Running Bal.", `11/01/2026,Beginning balance as of 11/01/2026,,"${m(250010, US)}"`],
  ligne: (o) => [d(o.d, U), q(o.l), q(m(o.m, US)), q(m(o.s, US))].join(","), col: "d0 l1 m2 s3 mja" });
g("us/wells-fargo.csv", { banque: "Wells Fargo", pays: "US", devise: "USD", forme: SUP, note: "Aucun en-tête ; colonnes « * » et vide." }, ["us", 116, 12, 0], {
  sep: ",", tout: true, ligne: (o) => [d(o.d, U), m(o.m, PT), "*", "", o.l], soldes: SANS, col: "d0 l4 m1 mja" });
g("us/mint.csv", { banque: "Mint (agrégateur)", pays: "US", devise: "USD", forme: REEL, source: "csv2ofx 0.37.0, exemple mint (PyPI)", note: "Montants sans signe, sens dans « Transaction Type »." }, ["us", 117, 12, 0], {
  sep: ",", tout: true, tete: ["Date", "Description", "Original Description", "Amount", "Transaction Type", "Category", "Account Name", "Labels", "Notes"], ligne: (o) => [d(o.d, "m#/jj/aaaa"), o.l, o.l, m(o.m, { ...PT, signe: "non" }), o.m < 0 ? "debit" : "credit", "Shopping", "TEST CHECKING", "", ""], soldes: SANS, col: "d0 l1 m3 x4 mja" });

// --- Canada ---
g("ca/rbc.csv", { banque: "RBC", pays: "CA", devise: "CAD", forme: SUP }, ["ca", 121, 12, 0], {
  sep: ",", tete: '"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"', ligne: (o) => `Chequing,00000-0000000,${d(o.d, "m#/j#/aaaa")},,${q(o.m < 0 ? "Contactless Interac purchase" : "Payroll Deposit")},${q(o.l)},${m(o.m, PT)},,`, soldes: SANS, col: "d2 l5,4 m6 mja" });
g("ca/desjardins.csv", { banque: "Desjardins", pays: "CA", devise: "CAD", forme: SUP, note: "Aucun en-tête, retrait et dépôt séparés, solde à la fin." }, ["ca", 122, 12, 188000], {
  sep: ",", desc: false, enc: "windows-1252", ligne: (o, i) => [q("Caisse Exemple"), "000000", "EOP", d(o.d, "aaaa/mm/jj"), String(i + 1).padStart(5, "0"), q(o.l), "", neg(o.m, PT), pos(o.m, PT), "", "", "", "", m(o.s, PT)].join(","), col: "d3 l5 -7 +8 s13 amj" });
g("ca/pc-mastercard.csv", { banque: "PC Financial Mastercard", pays: "CA", devise: "CAD", forme: REEL, source: "csv2ofx 0.37.0, exemple pcmastercard (PyPI)" }, ["ca", 123, 11, 0], {
  sep: ",", tout: true, tete: ["Merchant Name", "Card Used For Transaction", "Date", "Time", "Amount"], ligne: (o) => [o.l, "Mastercard ****0000", d(o.d, U), "11:57 PM", m(o.m, PT)], soldes: SANS, col: "d2 l0 m4 mja" });

// --- Amérique latine ---
g("br/nubank.csv", { banque: "Nubank", pays: "BR", devise: "BRL", forme: SUP, note: "Export CSV confirmé, colonnes supposées." }, ["br", 131, 14, 0], {
  sep: ",", desc: false, tete: "Data,Valor,Identificador,Descrição", ligne: (o, i) => [d(o.d, J), m(o.m, PT), `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, o.l], soldes: SANS, col: "d0 l3 m1 jma" });
g("br/banco-inter.csv", { banque: "Banco Inter", pays: "BR", devise: "BRL", forme: SUP }, ["br", 132, 12, 234050], {
  enc: "utf-8-bom", avant: (l) => [" Extrato Conta Corrente ", "Conta ;00000000", "Período ;01/11/2026 a 28/11/2026", `Saldo ;${m(fin(l), DE)}`, ""], tete: "Data Lançamento;Descrição;Valor;Saldo", ligne: (o) => [d(o.d, J), o.l, m(o.m, DE), m(o.s, DE)], col: "d0 l1 m2 s3 jma" });
g("mx/bbva-mexico.csv", { banque: "BBVA México", pays: "MX", devise: "MXN", forme: SUP }, ["mx", 133, 12, 1876500], {
  sep: ",", enc: "windows-1252", tete: "Fecha,Concepto / Referencia,Cargo,Abono,Saldo", ligne: (o) => [d(o.d, J), q(o.l), o.m < 0 ? q(m(-o.m, US)) : "", o.m > 0 ? q(m(o.m, US)) : "", q(m(o.s, US))].join(","), col: "d0 l1 -2 +3 s4 jma" });
g("mx/banorte.txt", { banque: "Banorte", pays: "MX", devise: "MXN", forme: SUP, note: "Export .txt confirmé, colonnes et séparateur « | » supposés." }, ["mx", 134, 11, 990000], {
  sep: "|", enc: "windows-1252", tete: "CUENTA|FECHA DE OPERACIÓN|FECHA|REFERENCIA|DESCRIPCIÓN|COD. TRANSAC|SUCURSAL|DEPÓSITOS|RETIROS|SALDO|MOVIMIENTO", ligne: (o, i) => ["'0000000000", d(o.d, J), d(o.d, J), "0000000000", o.l, "506", "0000", o.m > 0 ? "$" + m(o.m, US) : "$0.00", o.m < 0 ? "$" + m(-o.m, US) : "$0.00", "$" + m(o.s, US), String(100 + i)], col: "d1 l4 -8 +7 s9 jma" });
g("cl/banco-de-chile.csv", { banque: "Banco de Chile", pays: "CL", devise: "CLP", forme: SUP, note: "Pesos sans décimales, milliers au point : 12.990 vaut 12 990 pesos." }, ["cl", 135, 12, 85000000, { entier: true }], {
  enc: "windows-1252", tete: "Fecha;Descripción;Canal o Sucursal;Cargos (CLP);Abonos (CLP);Saldo (CLP)", ligne: (o) => [d(o.d, J), o.l, "Internet", o.m < 0 ? m(-o.m, { mil: ".", n: 0 }) : "", o.m > 0 ? m(o.m, { mil: ".", n: 0 }) : "", m(o.s, { mil: ".", n: 0 })], col: "d0 l1 -3 +4 s5 jma" });

// --- Maghreb ---
g("ma/attijariwafa.xlsx", { banque: "Attijariwafa bank", pays: "MA", devise: "MAD", forme: SUP }, ["ma", 141, 13, 1250000], {
  avant: () => [["Relevé d'opérations"], ["Compte", "000 000 0000000000000000 00"], ["Devise", "MAD"], []], tete: ["Date opération", "Date valeur", "Libellé", "Débit", "Crédit"], ligne: (o) => [d(o.d, J), d(o.v, J), o.l, o.m < 0 ? m(-o.m, FR) : "", o.m > 0 ? m(o.m, FR) : ""], zip: { feuille: "Relevé" }, soldes: SANS, col: "d0 l2 -3 +4 jma" });
g("ma/cih.csv", { banque: "CIH Bank", pays: "MA", devise: "MAD", forme: SUP }, ["ma", 142, 12, 640000], {
  tete: "Date;Libellé de l'opération;Montant (DH);Sens;Solde (DH)", ligne: (o) => [d(o.d, J), o.l, m(o.m, { ...FR, signe: "non" }), o.m < 0 ? "D" : "C", m(o.s, FR)], col: "d0 l1 m2 x3 s4 jma" });
g("dz/bna.csv", { banque: "BNA Algérie", pays: "DZ", devise: "DZD", forme: SUP }, ["dz", 143, 11, 9500000], {
  enc: "windows-1252", avant: () => ["RIB : 00000000000000000000;;;;", "Devise : DZD;;;;"], tete: "Date;Désignation;Débit;Crédit;Solde", ligne: (o) => [d(o.d, J), o.l, neg(o.m, FR), pos(o.m, FR), m(o.s, FR)], col: "d0 l1 -2 +3 s4 jma" });
g("tn/biat.csv", { banque: "BIAT", pays: "TN", devise: "TND", forme: SUP, note: "Dinar à trois décimales : 12,350 vaut 12 dinars 350 millimes, pas 12 350." }, ["tn", 144, 12, 145000], {
  enc: "windows-1252", tete: "Date opération;Date valeur;Libellé;Débit;Crédit;Solde", ligne: (o) => [d(o.d, J), d(o.v, J), o.l, o.m < 0 ? m(-o.m, FRS) + "0" : "", o.m > 0 ? m(o.m, FRS) + "0" : "", m(o.s, FRS) + "0"], col: "d0 l2 -3 +4 s5 jma" });

// --- Afrique de l'Ouest et du reste ---
g("sn/cbao.csv", { banque: "CBAO", pays: "SN", devise: "XOF", forme: SUP, note: "Francs CFA sans décimales, milliers à l'espace." }, ["xof", 151, 12, 45000000, { entier: true }], {
  enc: "windows-1252", avant: () => ["Relevé de compte;;;;;", "Compte : 00000 000000000000 00;;;;;", "Monnaie : FCFA;;;;;"], tete: "Date;Libellé;Valeur;Débit;Crédit;Solde", ligne: (o) => [d(o.d, J), o.l, d(o.v, J), o.m < 0 ? m(-o.m, { mil: " ", n: 0 }) : "", o.m > 0 ? m(o.m, { mil: " ", n: 0 }) : "", m(o.s, { mil: " ", n: 0 })], col: "d0 l1 -3 +4 s5 jma" });
g("ci/ecobank.xlsx", { banque: "Ecobank", pays: "CI", devise: "XOF", forme: SUP }, ["xof", 152, 11, 32000000, { entier: true }], {
  avant: () => [["ECOBANK COTE D'IVOIRE"], ["Account Number", "000000000000"], ["Currency", "XOF"], []], tete: ["Transaction Date", "Value Date", "Description", "Debit", "Credit", "Balance"], ligne: (o) => [d(o.d, "jj-MMM-aaaa"), d(o.v, "jj-MMM-aaaa"), o.l, o.m < 0 ? -o.m / 100 : "", o.m > 0 ? o.m / 100 : "", o.s / 100], zip: { feuille: "Statement" }, col: "d0 l2 -3 +4 s5 jma" });
g("ci/wave-mobile-money.csv", { banque: "Mobile money (forme type)", pays: "CI", devise: "XOF", forme: SUP, note: "Portefeuille mobile : frais dans leur propre colonne, déjà compris dans le montant net." }, ["xof", 153, 10, 9000000, { entier: true }], {
  sep: ",", tete: "Horodatage,Identifiant,Type,Contrepartie,Montant,Frais,Solde,Devise", ligne: (o, i) => [`${o.d} 14:20:11`, "T_TEST" + i, o.m < 0 ? "Paiement" : "Dépôt", o.l, m(o.m, { n: 0 }), "0", m(o.s, { n: 0 }), "CFA"], col: "d0 l3 m4 s6 v7 amj" });
g("cd/tmb.csv", { banque: "Trust Merchant Bank", pays: "CD", devise: "USD", forme: REEL, source: "ofxstatement-cd-tmb 2.1.0 (PyPI)", note: "Solde et devise dans la même case ; lignes « Opening Balance » et « Closing Balance »." }, ["cd", 154, 11, 210000], {
  sep: ",", desc: false, avant: () => ["Date,Value Date,Reference,Description,Debit,Credit,Balance", ',,,Opening Balance,,,"2,100.00 USD"'], ligne: (o, i) => [d(o.d, "jj MMM aaaa"), d(o.v, "jj MMM aaaa"), "TEST" + i, o.l, neg(o.m, US), pos(o.m, US), m(o.s, US) + " USD"], apres: (l) => [["", "", "", "Closing Balance", "", "", m(fin(l), US) + " USD"]], col: "d0 l3 -4 +5 s6 jma" });
g("za/fnb.csv", { banque: "FNB", pays: "ZA", devise: "ZAR", forme: SUP }, ["za", 155, 12, 1430000], {
  sep: ",", desc: false, avant: (l) => ["ACCOUNT TRANSACTION HISTORY", "", "Name:, ZOE, TEST", "Account:, 00000000000, [Test Cheque Account]", `Balance:, ${m(fin(l), PT)}, ${m(fin(l), PT)}`, ""], tete: "Date, Amount, Balance, Description", ligne: (o) => [d(o.d, "aaaa/mm/jj"), " " + m(o.m, PT), " " + m(o.s, PT), " " + q(o.l).slice(1, -1)], col: "d0 l3 m1 s2 amj" });
g("eg/cib.csv", { banque: "CIB Egypt", pays: "EG", devise: "EGP", forme: SUP }, ["eg", 156, 10, 3400000], {
  sep: ",", tete: "Transaction Date,Value Date,Details,Debit Amount,Credit Amount,Running Balance", ligne: (o) => [d(o.d, J), d(o.v, J), q(o.l), o.m < 0 ? q(m(-o.m, US)) : "", o.m > 0 ? q(m(o.m, US)) : "", q(m(o.s, US))].join(","), col: "d0 l2 -3 +4 s5 jma" });

// --- Asie ---
g("in/sbi.csv", { banque: "State Bank of India", pays: "IN", devise: "INR", forme: REEL, source: "beancount-india 0.3.0, indian-bank-statement-parser 0.1.0 (PyPI)", note: "Groupement indien : 1,23,456.78." }, ["in", 161, 14, 12345678], {
  sep: "\t", desc: false, avant: () => ["Account Name       :\tMs. ZOE TEST", "Account Number     :\t_00000000000", "Start Date         :\t1 Nov 2026", "End Date           :\t28 Nov 2026", ""], tete: "Txn Date\tValue Date\tDescription\tRef No./Cheque No.\t        Debit\tCredit\tBalance", ligne: (o) => [d(o.d, "j# MMM aaaa"), d(o.v, "j# MMM aaaa"), o.l, "TEST REF", neg(o.m, INDE), pos(o.m, INDE), m(o.s, INDE)], col: "d0 l2 -4 +5 s6 jma" });
g("in/hdfc.csv", { banque: "HDFC Bank", pays: "IN", devise: "INR", forme: SUP }, ["in", 162, 12, 8765400], {
  sep: ",", desc: false, tete: "  Date     ,Narration,Value Dat,Debit Amount       ,Credit Amount      ,Chq/Ref Number   ,Closing Balance", ligne: (o) => [` ${d(o.d, "jj/mm/aa")} `, o.l, ` ${d(o.v, "jj/mm/aa")} `, o.m < 0 ? m(-o.m, PT) : "0.00", o.m > 0 ? m(o.m, PT) : "0.00", "0000000000000000", m(o.s, PT)], col: "d0 l1 -3 +4 s6 jma" });
g("jp/rakuten-bank.csv", { banque: "Rakuten Bank", pays: "JP", devise: "JPY", forme: REEL, source: "beancount-multitool 0.7.1, module RakutenBank (PyPI)", note: "Yens sans décimales, encodage Shift-JIS." }, ["jp", 163, 12, 48000000, { entier: true }], {
  sep: ",", enc: "shift_jis", desc: false, tete: "取引日,入出金(円),取引後残高(円),入出金内容", ligne: (o) => [d(o.d, "aaaammjj"), m(o.m, { n: 0 }), m(o.s, { n: 0 }), o.l], col: "d0 l3 m1 s2 amj" });
g("jp/sbi-sumishin.csv", { banque: "SBI Sumishin Net Bank", pays: "JP", devise: "JPY", forme: REEL, source: "beancount-multitool 0.7.1, module SBI Sumishin (PyPI)" }, ["jp", 164, 11, 35000000, { entier: true }], {
  sep: ",", enc: "shift_jis", tout: true, tete: ["日付", "内容", "出金金額(円)", "入金金額(円)", "残高(円)", "メモ"], ligne: (o) => [d(o.d, "aaaa/mm/jj"), o.l, o.m < 0 ? m(-o.m, { mil: ",", n: 0 }) : "", o.m > 0 ? m(o.m, { mil: ",", n: 0 }) : "", m(o.s, { mil: ",", n: 0 }), "-"], col: "d0 l1 -2 +3 s4 amj" });
{ // Alipay : long préambule, sens écrit en chinois, et des lignes « 不计收支 » qui ne comptent pas
  const l = courir(tirer("cn", 165, { n: 13 }), 0), ligne = (o, i) => [`${o.d} 12:31:0${i % 10}`, "日用百货", o.l, "test***@example.com", o.l, o.m < 0 ? "支出" : "收入", m(o.m, { ...PT, signe: "non" }), "余额宝", "交易成功", "20261100000000" + i, "", "", ""].join(",");
  const L = inverse(l).map(ligne); L.splice(3, 0, `2026-11-20 08:00:00,转账,余额宝,/,余额宝-自动转入,不计收支,500.00,余额,交易成功,2026110000000099,,,`);
  f("cn/alipay.csv", { banque: "Alipay", pays: "CN", devise: "CNY", forme: REEL, source: "beancount-daoru 0.3.1, china-beancount-importers (PyPI)", note: "Encodage GB18030 ; une ligne « 不计收支 » (hors revenus et dépenses) ne compte pas.", nMax: l.length + 1, colonnes: C("d0 l4,2 m6 x5 amj") }, resume(l, SANS), coder(csv([
    "------------------------------------------------------------------------------------", "导出信息：", "姓名：测试", "支付宝账户：test@example.com", "起始时间：[2026-11-01 00:00:00]    终止时间：[2026-11-28 23:59:59]", "导出交易类型：[全部]", `共${L.length}笔记录`, "", "特别提示：", "1.本回单仅供测试使用。", "", "------------------------支付宝（中国）网络技术有限公司  电子客户回单------------------------",
    "交易时间,交易分类,交易对方,对方账号,商品说明,收/支,金额,收/付款方式,交易状态,交易订单号,商家订单号,备注,", ...L]), "gb18030"));
}
g("cn/wechat-pay.csv", { banque: "WeChat Pay", pays: "CN", devise: "CNY", forme: REEL, source: "beancount-daoru 0.3.1, china-beancount-importers (PyPI) ; préambule abrégé" }, ["cn", 166, 11, 0], {
  sep: ",", enc: "utf-8-bom", avant: () => ["微信支付账单明细,,,,,,,,,,", "微信昵称：[测试],,,,,,,,,,", "起始时间：[2026-11-01 00:00:00] 终止时间：[2026-11-28 23:59:59],,,,,,,,,,", "----------------------微信支付账单明细列表--------------------,,,,,,,,,,"], tete: "交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号,商户单号,备注", ligne: (o, i) => [`${o.d} 09:15:2${i % 10}`, "商户消费", o.l, q("/"), o.m < 0 ? "支出" : "收入", "¥" + m(o.m, { ...PT, signe: "non" }), "零钱", "支付成功", "1000000000" + i, "", q("/")].join(","), soldes: SANS, col: "d0 l2 m5 x4 amj" });
g("vn/vietcombank.xlsx", { banque: "Vietcombank", pays: "VN", devise: "VND", forme: REEL, source: "ofxstatement-vn-vietcombank 0.0.3 (PyPI)" }, ["vn", 167, 10, 0, { entier: true }], {
  avant: () => [["SAO KÊ TÀI KHOẢN"], ["Số tài khoản", "0000000000000"], ["Loại tiền", "VND"], []], tete: ["Ngày giao dịch", "Số tham chiếu", "Thay đổi", "Số tiền", "Mô tả"], ligne: (o, i) => [d(o.d, "aaaa-mm-jj"), "TEST - " + i, o.m < 0 ? "-" : "+", m(o.m, { mil: ",", n: 0, signe: "non" }), o.l], apres: (l) => [["Tổng", "", "", m(l.reduce((t, o) => t + Math.abs(o.m), 0), { mil: ",", n: 0 }), ""]], zip: { feuille: "Sheet1" }, soldes: SANS, col: "d0 l4 m3 x2 amj" });
g("sg/standard-chartered.csv", { banque: "Standard Chartered", pays: "SG", devise: "SGD", forme: REEL, source: "beancount-reds-importers 1.0.0 (PyPI)" }, ["sg", 168, 11, 455000], {
  sep: ",", avant: () => ["Account Name :,TEST BONUS SAVER", "Account Number :,00-0-000000-0", ""], tete: "Date,Transaction,Currency,Deposit,Withdrawal,Running Balance,SGD Equivalent Balance", ligne: (o) => [d(o.d, J), q(o.l), "SGD", pos(o.m, PT), neg(o.m, PT), m(o.s, PT) + " CR", m(o.s, PT) + " CR"].join(","), col: "d0 l1 -4 +3 s5 v2 jma" });
g("id/bca.csv", { banque: "BCA", pays: "ID", devise: "IDR", forme: SUP, note: "Sens collé au montant : « 125,000.00 DB »." }, ["id", 169, 10, 750000000, { entier: true }], {
  sep: ",", desc: false, avant: () => ["No. Rekening : ,0000000000", "Nama : ,ZOE TEST", "Kode Mata Uang : ,IDR", ""], tete: "Tanggal Transaksi,Keterangan,Cabang,Jumlah,Saldo", ligne: (o) => [d(o.d, J), q(o.l), "'0000", q(m(o.m, { ...US, signe: "non" }) + (o.m < 0 ? " DB" : " CR")), q(m(o.s, US))].join(","), col: "d0 l1 m3 s4 jma" });
g("ae/emirates-nbd.csv", { banque: "Emirates NBD", pays: "AE", devise: "AED", forme: SUP }, ["ae", 170, 10, 1230000], {
  sep: ",", tete: "Transaction Date,Narration,Debit,Credit,Running Balance,Currency", ligne: (o) => [d(o.d, "jj MMM aaaa"), q(o.l), o.m < 0 ? q(m(-o.m, US)) : "0.00", o.m > 0 ? q(m(o.m, US)) : "0.00", q(m(o.s, US)), "AED"].join(","), col: "d0 l1 -2 +3 s4 v5 jma" });

// --- Australie ---
g("au/westpac.csv", { banque: "Westpac", pays: "AU", devise: "AUD", forme: REEL, source: "guide d'import Saasu et aide Westpac, lus par la recherche web" }, ["au", 171, 13, 345600], {
  sep: ",", tete: "Bank Account,Date,Narrative,Debit Amount,Credit Amount,Balance,Categories,Serial", ligne: (o) => ["000000000000", d(o.d, J), q(o.l), neg(o.m, PT), pos(o.m, PT), m(o.s, PT), o.m < 0 ? "PAYMENT" : "DEP", ""].join(","), col: "d1 l2 -3 +4 s5 jma" });
g("au/commbank.csv", { banque: "Commonwealth Bank", pays: "AU", devise: "AUD", forme: REEL, source: "bankcsv 0.0.2, module cba (PyPI)", note: "Aucun en-tête, montants avec « + »." }, ["au", 172, 12, 512300], {
  sep: ",", ligne: (o) => [d(o.d, J), q(m(o.m, { ...PT, plus: true })), q(o.l + " Card xx0000"), q(m(o.s, { ...PT, plus: true }))].join(","), col: "d0 l2 m1 s3 jma" });
g("au/ing.csv", { banque: "ING Australia", pays: "AU", devise: "AUD", forme: REEL, source: "csv2ofx 0.37.0, correspondance ingdirect (PyPI)" }, ["au", 173, 11, 98700], {
  sep: ",", tete: "Date,Description,Credit,Debit,Balance", ligne: (o) => [d(o.d, J), q(o.l + " - Visa Purchase - Receipt 000000 In TEST"), pos(o.m, PT), o.m < 0 ? m(o.m, PT) : "", m(o.s, PT)].join(","), col: "d0 l1 -3 +2 s4 jma" });
