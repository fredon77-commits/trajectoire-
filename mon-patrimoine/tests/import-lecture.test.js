// Lecture des relevés : formats, encodages, colonnes, vérification par le solde. Et la liste hors ligne de sw.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { deflateRawSync } from "node:zlib";
import { lireReleve, lireAvecColonnes, lirePortefeuille, portefeuille, TAILLE_MAX } from "../app/js/calculs/import.js";

const APP = fileURLToPath(new URL("../app/", import.meta.url)), lire = (f) => readFileSync(join(APP, f), "utf8");

// --- hors ligne -------------------------------------------------------------------------------------
test("hors ligne : sw.js garde exactement les fichiers dont l'appli a besoin", () => {
  const bac = vm.createContext({ self: { addEventListener() {} }, URL }); vm.runInContext(lire("sw.js") + "\n;globalThis.LISTE = F;", bac);
  const liste = new Set([...bac.LISTE]), vus = new Set(), suivre = (f) => { if (vus.has(f)) return; vus.add(f); const s = lire(f).replace(/^\s*\/\/.*$/gm, ""); for (const [, a, b] of s.matchAll(/(?:from\s*|import\s*)["'](\.[^"']+)["']|import\(\s*["'](\.[^"']+)["']\s*\)/g)) suivre(relative(APP, join(APP, dirname(f), a || b))); };
  suivre("js/main.js"); const code = [...vus].filter((f) => !f.startsWith("lib/"));
  assert.deepEqual(code.filter((f) => !liste.has(f)), [], "importés par l'appli mais absents de sw.js : page blanche hors ligne");
  assert.deepEqual([...liste].filter((f) => f.startsWith("js/") && !vus.has(f)), [], "listés dans sw.js mais plus importés");
  for (const f of liste) assert.ok(f === "./" || existsSync(join(APP, f)), `${f} est dans sw.js mais n'existe pas : l'installation hors ligne échouerait en entier`);
  for (const [, f] of lire("index.html").matchAll(/(?:href|src)="([^":]+)"/g)) assert.ok(liste.has(f), `${f} (index.html) absent de sw.js`);
});

// --- relevés ----------------------------------------------------------------------------------------
// Les fichiers de banques sont dans tests/releves (import-banques.test.js). Ici : les règles, une par une.
const o8 = (t) => new TextEncoder().encode(t), latin = (t) => Uint8Array.from(t, (c) => c.charCodeAt(0)), csv = (t, o, nom = "x.csv") => lireReleve(typeof t === "string" ? o8(t) : t, nom, o);
const ops = (r) => r.comptes.flatMap((c) => c.ops), plat = (r) => ops(r).map((o) => `${o.date} ${o.montant}`), questions = (r) => (r.tableau?.questions || []).map((q) => q.quoi), repondre = (r, k, i) => { const T = r.tableau, q = T.questions.find((x) => x.quoi === k); return lireAvecColonnes(T, { ...T.proposition, ...q.choix[i].valeur }); };
const pdf = (f) => new Uint8Array(readFileSync(new URL(`./import-lecture/${f}`, import.meta.url)));

test("le solde prouve la lecture, et dit où il manque une ligne", async () => {
  const L = ["Date;Libellé;Débit;Crédit;Solde", "01/11/2026;LIDL;12,00;;988,00", "02/11/2026;PAYE;;1 500,00;2 488,00", "03/11/2026;EDF;80,50;;2 407,50"], r = await csv(L.join("\n"));
  assert.deepEqual(plat(r), ["2026-11-01 -1200", "2026-11-02 150000", "2026-11-03 -8050"]); assert.equal(r.verifie, true); assert.equal(r.tableau, null); assert.equal(r.comptes[0].soldeDebut, 100000); assert.equal(r.comptes[0].soldeFin, 240750);
  const t = await csv(L.filter((_, i) => i !== 2).join("\n")); assert.equal(t.verifie, false); assert.ok(t.sur < 0.8); assert.match(t.avis.join(), /1.500,00/);
});
test("fichier coupé en pleine ligne : la dernière opération n'est pas comptée, et c'est dit", async () => {
  const r = await csv("Date;Libellé;Montant;Solde\n01/11/2026;A;-1,00;99,00\n02/11/2026;B;-2,00;97,00\n03/11/2026;C;-3,00;94,00\n04/11/2026;D;-1"); assert.equal(ops(r).length, 3); assert.match(r.avis.join(), /coupée/);
});
test("deux lectures possibles : une question, et la réponse suffit", async () => {
  const d = await csv("Date,Description,Amount\n03/04/2026,SHOP,-5.00\n05/06/2026,STORE,-6.00\n"); assert.deepEqual(questions(d), ["ordre"]); assert.ok(d.sur < 0.8); assert.deepEqual(plat(repondre(d, "ordre", 0)).length, 2); assert.notDeepEqual(plat(repondre(d, "ordre", 0)), plat(repondre(d, "ordre", 1)));
  const s = await csv("Date;Libellé;Montant\n20/11/2026;CB LIDL;12,00\n21/11/2026;CB FNAC;30,00\n22/11/2026;DIVERS;3,00\n"); assert.deepEqual(questions(s), ["signe"]); const x = repondre(s, "signe", 0); assert.deepEqual(plat(x), ["2026-11-20 -1200", "2026-11-21 -3000", "2026-11-22 -300"]); assert.match(x.avis.join(), /vérifie les rentrées/);
  const m = await csv("Date;Libellé;Débit;Crédit\n20/11/2026;A;1,234;\n21/11/2026;B;2,500;\n"); assert.deepEqual(questions(m), ["decimale"]); assert.deepEqual([ops(repondre(m, "decimale", 0))[0].montant, ops(repondre(m, "decimale", 1))[0].montant], [-123400, -123]);
});
test("montants sans signe : le solde donne le sens de chacun, et on demande pour le premier", async () => {
  const r = await csv("Date;Libellé;Montant;Solde\n01/11/2026;ACHAT;10,00;90,00\n02/11/2026;PAYE;500,00;590,00\n03/11/2026;LIDL;40,00;550,00\n"); assert.deepEqual(questions(r), ["signe"]); const x = repondre(r, "signe", 0);
  assert.deepEqual(plat(x), ["2026-11-01 -1000", "2026-11-02 50000", "2026-11-03 -4000"]); assert.equal(x.verifie, true); assert.ok(x.sur >= 0.8); assert.equal(ops(repondre(r, "signe", 1))[0].montant, 1000);
});
test("en attente ou annulé : jamais compté, même quand la personne montre les colonnes", async () => {
  const r = await csv("Date,Description,Amount,State,Balance\n2026-11-01,A,-10.00,COMPLETED,90.00\n,B,-50.00,PENDING,\n,C,-5.00,REVERTED,\n2026-11-02,D,-20.00,COMPLETED,70.00\n", { montrer: true }); assert.equal(ops(r).length, 2);
  const x = lireAvecColonnes(r.tableau, { ...r.tableau.proposition, etat: null, date: 0, montant: 2 }); assert.deepEqual(plat(x), ["2026-11-01 -1000", "2026-11-02 -2000"]);
});
test("sous-totaux de rubrique, soldes et totaux : ce ne sont pas des opérations", async () => {
  const r = await csv("Date;Détail des opérations;Débit;Crédit\n;SOLDE PRECEDENT AU 31/10/26;;100,00\n;Paiements carte;30,00;\n01/11;CB A;10,00;\n02/11;CB B;20,00;\n;Virements reçus;;50,00\n03/11;VIR C;;50,00\n;NOUVEAU SOLDE AU 28/11/26 (en francs : 787,15);;120,00\n"); assert.deepEqual(plat(r), ["2026-11-01 -1000", "2026-11-02 -2000", "2026-11-03 5000"]); assert.equal(r.verifie, true);
  const t = await csv("Data;Paaiškinimai;Suma;D/K\n2026-11-01;Likutis pradžiai;100,00;K\n2026-11-01;PIRKINYS;10,00;D\n2026-11-02;ALGA;50,00;K\n2026-11-02;Apyvarta;10,00;D\n2026-11-02;Likutis pabaigai;140,00;K\n"); assert.deepEqual(plat(t), ["2026-11-01 -1000", "2026-11-02 5000"]); assert.equal(t.verifie, true);
  assert.equal(ops(await csv("Date;Libellé;Montant\n01/11/2026;TOTAL;-60,00\n02/11/2026;LIDL;-5,00\n")).length, 2, "TOTAL, avec une date, est une station-service");
});
test("dates sans année : le relevé fait foi, pas l'horloge du téléphone", async () => {
  const L = "Date;Libellé;Débit;Crédit\n05.12;CB A;10,00;\n28.12;CB B;5,00;\n03.01;VIR C;;20,00\n", vu = ["2026-12-05 -1000", "2026-12-28 -500", "2027-01-03 2000"];
  for (const [avant, apres, jour] of [["Solde créditeur au 30.11.2026;;;100,00\n", "Solde créditeur au 05.01.2027;;;105,00\n", "2026-12-24"], ["Ancien solde au 30.11.2026;;;100,00\n", "", "2026-12-24"], ["Solde créditeur au 30.11.2026;;;100,00\n", "", "2027-01-08"], ["Solde au 05.01.2027;;;105,00\n", "", "2027-01-08"], ["Relevé du 01.12.2026 au 05.01.2027\n", "", "2026-12-24"]]) assert.deepEqual(plat(await csv("Relevé\n" + avant + L + apres, { aujourdhui: jour })), vu, avant);
  assert.deepEqual(questions(await csv("Relevé\n" + L, { aujourdhui: "2027-01-08" })), ["annee"]);
});
test("plusieurs comptes et plusieurs monnaies ne se mélangent pas", async () => {
  const r = await csv("Type,Product,Completed Date,Description,Amount,Currency,Balance\nCARD,Current,2026-11-01,A,-10.00,EUR,90.00\nCARD,Current,2026-11-02,B,-10.00,EUR,80.00\nCARD,Current,2026-11-01,C,-5.00,USD,95.00\nCARD,Current,2026-11-03,D,-5.00,USD,90.00\nTOPUP,Savings,2026-11-01,E,50.00,EUR,150.00\nTOPUP,Savings,2026-11-04,F,50.00,EUR,200.00\n");
  assert.deepEqual(r.comptes.map((c) => [c.devise, c.ops.length, c.soldeFin]), [["EUR", 2, 8000], ["USD", 2, 9000], ["EUR", 2, 20000]]); assert.equal(new Set(r.comptes.map((c) => c.cle)).size, r.comptes.length);
});
test("payeur et bénéficiaire : on garde le commerçant, pas le titulaire", async () => {
  const r = await csv("Buchungsdatum;Zahlungspflichtige*r;Zahlungsempfänger*in;Betrag (€)\n01.11.26;ZOE TEST;Rewe;-10,00\n02.11.26;Firma GmbH;ZOE TEST;900,00\n13.11.26;ZOE TEST;Lidl;-4,00\n"); assert.deepEqual(ops(r).map((o) => o.libelle), ["Rewe", "Firma GmbH", "Lidl"]);
});
test("encodages et signes de monnaie", async () => {
  const a = await csv(latin("Date;Libell\xe9;Montant\n21/11/2026;CAF\xc9 \xe0 emporter;-5,00\n")); assert.equal(ops(a)[0].libelle, "CAFÉ à emporter");
  const b = await csv(latin("Date,Description,Paid out,Paid in,Balance\n28 Nov 2026,SALARY,,\xa32535.21,\xa31541.21\n22 Nov 2026,SHELL,\xa357.55,,-\xa3994.00\n")); assert.equal(b.devise, "GBP"); assert.deepEqual(plat(b), ["2026-11-28 253521", "2026-11-22 -5755"]);
  const u = new Uint8Array(Buffer.from("\ufeffDate;Libellé;Montant\n21/11/2026;Été;-5,00\n", "utf16le")); assert.equal(ops(await csv(u))[0].libelle, "Été");
});
test("monnaie non écrite : null, ou supposée et annoncée quand la banque est connue", async () => {
  const L = "Date;Libellé;Montant\n21/11/2026;A;-5,00\n", n = await csv(L); assert.equal(n.devise, null); assert.ok(!n.deviseSupposee);
  const l = await csv(L, {}, "lloyds-novembre.csv"); assert.equal(l.devise, "GBP"); assert.equal(l.comptes[0].devise, "GBP"); assert.equal(l.deviseSupposee, true); assert.match(l.avis.join(), /à confirmer/);
});
test("un fichier déjà expliqué une fois se lit tout seul la fois suivante", async () => {
  const L = "Zorb;Grick;Plaf\n20/11/2026;LIDL;-12,00\n21/11/2026;PAYE;50,00\n", r = await csv(L); assert.ok(r.sur < 0.8 && r.tableau); const c = { ...r.tableau.proposition, date: 0, libelle: [1], montant: 2 }, x = lireAvecColonnes(r.tableau, c); assert.ok(x.ok); assert.ok(!/LIDL|PAYE/.test(r.tableau.empreinte));
  const y = await csv(L.replace("LIDL", "ALDI"), { formats: { [r.tableau.empreinte]: c } }); assert.ok(y.sur >= 0.8); assert.equal(y.tableau, null); assert.deepEqual(plat(y), ["2026-11-20 -1200", "2026-11-21 5000"]);
});

// --- PDF --------------------------------------------------------------------------------------------
test("PDF protégé, puis ouvert ; PDF scanné", async () => {
  const a = await csv(pdf("mdp.pdf"), {}, "r.pdf"); assert.deepEqual([a.ok, a.format, a.motDePasse], [false, "pdf", "demande"]); assert.equal((await csv(pdf("mdp.pdf"), { motDePasse: "non" }, "r.pdf")).motDePasse, "faux");
  const b = await csv(pdf("mdp.pdf"), { motDePasse: "1234" }, "r.pdf"); assert.equal(b.verifie, true); assert.equal(ops(b).length, 8); assert.match((await csv(pdf("scan.pdf"), {}, "r.pdf")).erreur, /image/);
});
test("bibliothèque PDF : chargée au premier PDF seulement, évaluation de code désactivée, licence jointe", () => {
  const s = lire("js/calculs/lecture/pdf.js"); assert.match(s, /isEvalSupported: false/); assert.match(s, /await import\("\.\.\/\.\.\/\.\.\/lib\/pdf\.js"\)/); assert.ok(!/^import .*lib\//m.test(s)); assert.match(lire("lib/LICENCE-pdfjs.txt"), /Apache License/); assert.ok(!/import .*lecture\/pdf/.test(lire("js/calculs/import.js").split("\n").filter((l) => /^import /.test(l)).join("\n")));
});

// --- fichiers hostiles, vitesse ------------------------------------------------------------------------
const zip = (F) => { const P = [], C = []; let o = 0; for (const [n, d, taille] of F) { const z = deflateRawSync(d), nb = Buffer.from(n), h = Buffer.alloc(30), c = Buffer.alloc(46); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(taille ?? d.length, 22); h.writeUInt16LE(nb.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(taille ?? d.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(o, 42); P.push(h, nb, z); C.push(c, nb); o += 30 + nb.length + z.length; } const c = Buffer.concat(C), f = Buffer.alloc(22); f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(F.length, 8); f.writeUInt16LE(F.length, 10); f.writeUInt32LE(c.length, 12); f.writeUInt32LE(o, 16); return new Uint8Array(Buffer.concat([...P, c, f])); };
const mot = (corps, plus = []) => zip([["[Content_Types].xml", Buffer.from("<Types/>")], ["word/document.xml", Buffer.from(`<?xml version="1.0"?><w:document xmlns:w="x"><w:body>${corps}</w:body></w:document>`)], ...plus]), wp = (...R) => `<w:p><w:pPr><w:tabs><w:tab w:val="left"/></w:tabs></w:pPr>${R.map((t) => (t === "\t" ? "<w:r><w:tab/></w:r>" : `<w:r><w:t xml:space="preserve">${t}</w:t></w:r>`)).join("")}</w:p>`, wt = (L) => `<w:tbl>${L.map((l) => `<w:tr w:rsidR="1">${l.map((c) => `<w:tc><w:tcPr/>${wp(...c.split("|"))}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`;
test("document Word : le tableau d’un relevé, des lignes coupées par des tabulations, des captures collées dedans", async () => {
  const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]), un = await csv(mot(wp("Banque Test, rele", "vé") + wt([["Date", "Libellé", "Montant"], ["03/11/2026", "BOULAN|GERIE TEST", "-6,80"], ["05/11/2026", "VIREMENT TEST", "250,00"]]) + wp("Merci")), {}, "releve.docx"); assert.deepEqual(plat(un), ["2026-11-03 -680", "2026-11-05 25000"]); assert.equal(un.comptes[0].ops[0].libelle, "BOULANGERIE TEST"); assert.equal(un.format, "docx");
  const deux = await csv(mot([["Date", "Libellé", "Montant"], ["03/11/2026", "CAFE TEST", "-2,50"], ["04/11/2026", "LIBRAIRIE TEST", "-12,00"]].map(([a, b, c]) => wp(a, "\t", b, "\t", c)).join("")), {}, "notes.docx"); assert.deepEqual(plat(deux), ["2026-11-03 -250", "2026-11-04 -1200"]);
  const colle = await csv(mot(wp("Mes captures"), [["word/media/image1.jpeg", JPG], ["word/media/image2.jpeg", JPG]]), {}, "captures.docx"); assert.equal(colle.image, true); assert.deepEqual(colle.images.map((x) => [x.nom, x.octets[0]]), [["captures.docx, image 1", 0xff], ["captures.docx, image 2", 0xff]]);
  const dossier = await csv(zip([["photos/a.jpg", JPG], ["__MACOSX/photos/._a.jpg", JPG]]), {}, "photos.zip"); assert.deepEqual(dossier.images.map((x) => x.nom), ["a.jpg"]);
  const mele = await csv(zip([["a.jpg", JPG], ["r.csv", Buffer.from("Date;Libelle;Montant\n03/11/2026;CAFE TEST;-2,50\n04/11/2026;PAIN TEST;-1,20\n")]]), {}, "tout.zip"); assert.deepEqual(plat(mele), ["2026-11-03 -250", "2026-11-04 -120"]); assert.match(mele.avis.join(" "), /contient aussi une image/); const rien = await csv(mot(wp("Bonjour")), {}, "lettre.docx"); assert.equal(rien.ok, false); assert.ok(rien.erreur?.length > 10);
});
test("fichiers hostiles : un message clair, vite, jamais un plantage", async () => {
  const gros = Buffer.alloc(120e6, 65); for (const [n, b] of [["trop gros", new Uint8Array(TAILLE_MAX + 1)], ["bombe", zip([["xl/workbook.xml", gros]])], ["bombe qui ment", zip([["xl/workbook.xml", gros, 1000]])], ["une ligne", o8("a".repeat(5e6))], ["guillemets", o8('"'.repeat(2e6 + 1))], ["virgules", o8(",".repeat(2e6))], ["crochets", o8("[".repeat(1e6))], ["vide", new Uint8Array(0)], ["photo", new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])]]) { const t = performance.now(), r = await csv(b); assert.equal(r.ok, false, n); assert.ok(r.erreur?.length > 10, n); assert.ok(!/undefined|Error|null/.test(r.erreur), n); assert.ok(performance.now() - t < 5000, n); }
  const x = await csv('<?xml version="1.0"?><!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]><Document><BkToCstmrStmt><Stmt><Acct><Id><IBAN>FR7630004000031234567890143</IBAN></Id><Ccy>EUR</Ccy></Acct><Ntry><Amt Ccy="EUR">5.00</Amt><CdtDbtInd>DBIT</CdtDbtInd><Sts>BOOK</Sts><BookgDt><Dt>2026-11-02</Dt></BookgDt><AddtlNtryInf>&x; CAFE</AddtlNtryInf></Ntry></Stmt></BkToCstmrStmt></Document>', {}, "x.xml"); assert.ok(!/root:/.test(JSON.stringify(x))); assert.deepEqual(plat(x), ["2026-11-02 -500"]);
});
test("5 000 lignes en moins d'une seconde, sans figer l'écran", async () => {
  let s = 1e6; const L = ["Date;Date de valeur;Libellé;Débit;Crédit;Solde"], f = (v) => (v / 100).toFixed(2).replace(".", ","); for (let i = 0; i < 5000; i++) { const v = i % 7 ? -(100 + ((i * 37) % 9000)) : 25000; s += v; const d = new Date(Date.UTC(2025, 0, 1) + Math.floor(i / 15) * 864e5).toISOString().slice(0, 10).split("-").reverse().join("/"); L.push(`${d};${d};CB MAGASIN ${i};${v < 0 ? f(-v) : ""};${v > 0 ? f(v) : ""};${f(s)}`); }
  const b = o8(L.join("\n")); await csv(b); const t = performance.now(); let tours = 0, on = true; (function tic() { tours++; if (on) setTimeout(tic); })(); const r = await csv(b); on = false; assert.equal(ops(r).length, 5000); assert.equal(r.verifie, true); assert.ok(performance.now() - t < 1000); assert.ok(tours > 3, "l'écran a pu respirer pendant la lecture");
});

// --- au hasard ----------------------------------------------------------------------------------------
test("600 relevés tirés au hasard : aucun chiffre faux en silence", async () => {
  let g = 20261224; const al = (n) => { g = (g * 1103515245 + 12345) % 2147483648; return Math.floor((g / 2147483648) * n); }, un = (L) => L[al(L.length)], LIB = ["CARTE LIDL PARIS", "PRLV EDF", "Netflix", "Loyer novembre", "TOTAL STATION", "SOLDE DE TOUT COMPTE", "Report de soin", "RETRAIT 40", "Boulangerie 12", "CB 03/11 FNAC", "1234", "Tickets, café"]; let surs = 0;
  for (let k = 0; k < 600; k++) {
    const n = 2 + al(20), sep = un([";", ",", "\t", "|"]), dec = un([",", "."]), mille = un(["", " ", dec === "," ? "." : ","]), ordre = un(["jma", "amj", "mja", "court"]), signe = un(["signe", "dc", "sens", "sans"]), solde = al(3), neuf = al(4) === 0; let jour = Date.UTC(2026, al(10), 1 + al(28)), s = al(500000) - 50000; const O = [];
    for (let i = 0; i < n; i++) { jour += al(4) * 864e5; const m = un([1, 1, 1, -1]) * -(1 + al(un([900, 9000, 200000]))); s += m; O.push({ d: new Date(jour).toISOString().slice(0, 10), m, s, l: un(LIB) }); }
    const f = (v) => { const a = (Math.abs(v) / 100).toFixed(2).split("."); return (v < 0 ? "-" : "") + a[0].replace(/\B(?=(\d{3})+$)/g, mille) + dec + a[1]; }, dt = (x) => { const [a, m, j] = x.split("-"); return ordre === "amj" ? x : ordre === "mja" ? `${m}/${j}/${a}` : `${j}/${m}/${ordre === "court" ? a.slice(2) : a}`; };
    const cols = [[neuf ? "Zorb" : "Date", (o) => dt(o.d)], [neuf ? "Grick" : "Libellé", (o) => o.l], ...(signe === "dc" ? [[neuf ? "Wub" : "Débit", (o) => (o.m < 0 ? f(-o.m) : "")], [neuf ? "Wab" : "Crédit", (o) => (o.m > 0 ? f(o.m) : "")]] : [[neuf ? "Plaf" : "Montant", (o) => f(signe === "signe" ? o.m : Math.abs(o.m))], ...(signe === "sens" ? [[neuf ? "Sab" : "Sens", (o) => (o.m < 0 ? "D" : "C")]] : [])]), ...(solde ? [[neuf ? "Xof" : "Solde", (o) => f(o.s)]] : [])]; if (al(4) === 0) cols.reverse(); const c = (x) => `"${x}"`;
    const A = al(2) ? O : [...O].reverse(), t = [cols.map(([x]) => c(x)).join(sep), ...A.map((o) => cols.map(([, h]) => c(h(o))).join(sep))].join("\n"), r = await csv(t, { aujourdhui: "2027-12-31" });
    if (r.sur >= 0.8 && r.verifie !== false) { surs++; assert.deepEqual(plat(r).sort(), O.map((o) => `${o.d} ${o.m}`).sort(), `sûre d'elle et fausse :\n${t}`); } else assert.ok(r.tableau || r.erreur, "un doute montre toujours les colonnes ou un message");
  }
  assert.ok(surs > 250, `la plupart se lisent sans aide (${surs})`);
});

// --- portefeuilles --------------------------------------------------------------------------------------
test("portefeuille : achats en plusieurs fois additionnés au prix moyen, tout petits prix gardés", () => {
  const p = portefeuille("Nom;ISIN;Quantité;PRU;Cours\nETF Monde;FR0011869353;12;30,5;35,25\nETF Monde;FR0011869353;4;34,5;35,25\nShiba;;1000000;0,00000349;0,0000121\nBTC;;0,00012345;;90000\nBTC;;0,1;50000;90000\n");
  assert.deepEqual(p.lignes, [{ nom: "ETF Monde", quantite: 16, prix: 3525, prixAchat: 3150 }, { nom: "Shiba", quantite: 1000000, prix: 0.00121, prixAchat: 0.000349 }, { nom: "BTC", quantite: 0.10012345, prix: 9000000, prixAchat: null }]);
});
test("lirePortefeuille : total, liquidités, date, ligne douteuse, monnaie étrangère, PDF", async () => {
  const L = (t, n = "p.csv") => lirePortefeuille(typeof t === "string" ? o8(t) : t, n), a = await L("Portefeuille au 22/12/2026\nLibellé;Code ISIN;Qté;PRU;Cours;Valorisation (€)\nETF Monde;FR0011869353;12;30,5;35,25;423\nLiquidités;;;;;36\nTotal;;;;;459\n"); assert.deepEqual([a.ok, a.verifie, a.date, a.devise, a.liquidites, a.total, a.lignes.length], [true, true, "2026-12-22", "EUR", 3600, 45900, 1]); assert.deepEqual(a.lignes[0], { nom: "ETF Monde", isin: "FR0011869353", symbole: null, quantite: 12, prix: 3525, prixAchat: 3050, valeur: 42300, cout: 36600, devise: "EUR" });
  const m = await L("Libellé;ISIN;Qté;Cours;Valorisation\nA;FR0011869353;12;35,25;423\nTotal;;;;900\n"); assert.equal(m.verifie, false); assert.ok(m.sur < 0.8); const i = await L("Nom;ISIN;Quantité;Cours;Valeur\nA;FR0000120073;10;12,00;50,00\n"); assert.equal(i.verifie, false);
  const d = await L('Produit,Symbole/ISIN,Quantité,Clôture,Montant en,,Montant en EUR\nCASH,,,,EUR,"120,50","120,50"\nAPPLE INC,US0378331005,3,"200,00",USD,"600,00","520,33"\n'); assert.deepEqual([d.liquidites, d.lignes[0].devise, d.lignes[0].valeur, d.lignes[0].prixAchat], [12050, "EUR", 52033, null]); assert.ok(d.avis.length);
  const x = await L(pdf("portefeuille.pdf"), "p.pdf"); assert.deepEqual(x.lignes.map((l) => [l.nom, l.isin, l.quantite, l.valeur]), [["AMUNDI MSCI WORLD", "LU1681043599", 12, 614520], ["AIR LIQUIDE", "FR0000120073", 5, 85250]]); assert.equal(x.verifie, true);
  assert.match((await L("Date;Libellé;Montant\n01/12/2026;A;-12,00\n")).erreur, /portefeuille/); assert.match((await L("<OFX></OFX>")).erreur, /relevé de compte/);
});
