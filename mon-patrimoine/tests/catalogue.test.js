import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ouvrir, chercher, chercherChezMoi, etat, presque, isinValide, plat } from "../app/js/services/catalogue.js";
import { CLASSES } from "../app/js/contenu/classes.js";

const lire = (n) => readFileSync(new URL(`../app/donnees/${n}.txt`, import.meta.url), "utf8"), un = (t) => chercher(t)[0], dans = (t, f) => chercher(t).some(f), codes = (t) => chercher(t).map((x) => x.symbole);

test("avant le chargement, les types de placement répondent déjà", () => {
  assert.equal(etat(), "vide"); assert.equal(un("SCPI").classe, "scpi"); assert.equal(un("SCPI").saisir, true); assert.ok(dans("un fonds de mon assurance vie", (x) => x.classe === "unites-de-compte")); assert.equal(un("livret epargne populaire").classe, "lep"); assert.equal(un("crédit immo").classe, "credit-immo"); assert.deepEqual(chercher("  "), []);
  for (const c of CLASSES) assert.ok(dans(c.nom, (x) => x.classe === c.id), c.nom);
});
test("les listes se chargent une fois ; si l'une manque, les autres servent", async () => {
  let n = 0; const r = await ouvrir(null, (x) => { n++; if (x === "etf-usa") throw new Error("coupure"); return lire(x); }); assert.equal(r, "partiel"); assert.equal(un("bitcoin").classe, "bitcoin");
  const vus = []; assert.equal(await ouvrir((x) => vus.push(x), lire), "pret"); assert.equal(vus.length, 5); assert.equal(n, 5); await ouvrir(null, () => assert.fail("déjà chargé")); assert.equal(etat(), "pret");
});
test("trouver par nom, symbole ou ISIN, sans accents ni majuscules", () => {
  assert.equal(un("air liquide").code, "FR0000120073"); assert.equal(un("AI.PA").code, "FR0000120073"); assert.equal(un("fr0000120073").nom, "L'Air Liquide S.A."); assert.ok(codes("hermes").includes("RMS.PA")); assert.ok(codes("lvmh moet").includes("MC.PA")); assert.ok(codes("totalenergies").includes("TTE.PA")); assert.equal(un("apple inc").symbole, "AAPL"); assert.equal(un("AAPL").symbole, "AAPL");
  for (const [t, s] of [["cw8", "LU1681043599"], ["wpea", "IE0002XZSHO1"], ["dcam", "FR001400U5Q4"], ["vwce", "IE00BK5BQT80"], ["iwda", "IE00B4L5Y983"]]) assert.equal(un(t).code, s, t); assert.match(un("pe500").symbole, /^PE500/);
  assert.ok(chercher("msci world").filter((x) => !x.saisir).every((x) => /world/i.test(x.nom))); assert.ok(chercher("sp500").length > 3); assert.ok(chercher("s&p 500").length > 3);
});
test("les plus connus d'abord, les produits à levier en dernier", () => {
  assert.equal(chercher("total")[0].code, "FR0000120271"); assert.equal(chercher("hermes")[0].symbole, "RMS.PA"); assert.equal(chercher("apple")[0].symbole, "AAPL"); assert.equal(chercher("tesla")[0].symbole, "TSLA"); assert.equal(chercher("sol")[0].id, "crypto:SOL"); assert.ok(chercher("msci world", { max: 8 }).every((x) => x.code.length === 12 && x.classe !== "derives"));
});
test("une lettre de travers ne bloque pas", () => {
  assert.ok(dans("air liqide", (x) => x.code === "FR0000120073")); assert.ok(dans("vangard ftse all world", (x) => /Vanguard/.test(x.nom))); assert.ok(dans("etherum", (x) => x.classe === "ethereum")); assert.ok(dans("bitcion", (x) => x.classe === "bitcoin")); assert.ok(dans("amundy msci", (x) => /Amundi/.test(x.nom)));
  assert.ok(presque("vangard", "vanguard")); assert.ok(presque("abcd", "bacd")); assert.ok(!presque("or", "os")); assert.ok(!presque("maison", "mouton")); assert.deepEqual(chercher("zzzzqqqq"), []);
});
test("chaque résultat dit ce que c'est, sans deviner l'enveloppe", () => {
  const al = un("AI.PA"); assert.deepEqual([al.classe, al.ref, al.enveloppes, al.saisir], ["action", { type: "isin", code: "FR0000120073" }, ["pea", "cto"], false]); assert.deepEqual(un("AAPL").enveloppes, ["cto"]); assert.equal(un("AAPL").ref, null); assert.deepEqual(un("wpea").enveloppes, ["pea"]); assert.deepEqual(un("vwce").enveloppes, []);
  assert.deepEqual([un("btc").classe, un("btc").ref], ["bitcoin", { type: "crypto", code: "BTC" }]); assert.equal(un("usdc").classe, "stablecoin"); assert.equal(un("TON").id, "crypto:GRAM"); assert.ok(dans("toncoin", (x) => x.id === "crypto:GRAM"));
  assert.ok(dans("3x daily leveraged", (x) => x.classe === "derives")); assert.ok(dans("physical gold", (x) => x.classe === "or-papier")); const C = new Set(CLASSES.map((c) => c.id)); for (const t of ["gold", "euro", "short", "overnight", "bond", "sol"]) for (const x of chercher(t, { max: 60 })) assert.ok(C.has(x.classe), `${x.nom} ${x.classe}`);
});
test("un ISIN inconnu ouvre la saisie, un faux ISIN non", () => { const x = un("US0378331005"); assert.deepEqual([x.classe, x.saisir, x.ref.code], [null, true, "US0378331005"]); assert.ok(isinValide("FR0000120073")); assert.ok(!isinValide("FR0000120074")); assert.deepEqual(chercher("US0378331006"), []); });
test("les listes : ni code américain sous licence, ni ligne cassée, ni doublon", () => {
  const vus = new Set(); let n = 0;
  for (const f of ["cryptos", "etf-europe", "actions-europe", "actions-usa", "etf-usa"]) for (const l of lire(f).split("\n")) { const c = l.split("\t"); n++; assert.equal(c.length, 4, l); assert.match(c[0], /^[apermolbhsc]\d$/); assert.ok(c[1] && c[3], l); assert.ok(!/^(US|CA)/.test(c[2]), l); if (c[2]) { assert.ok(isinValide(c[2]), l); assert.ok(!vus.has(c[2]), l); vus.add(c[2]); } }
  assert.ok(n > 20000); assert.match(readFileSync(new URL("../app/donnees/LICENCE.txt", import.meta.url), "utf8"), /Copyright \(c\) 2023 Jeroen Bouma/);
});
test("mes lignes se cherchent par nom, type, banque ou code", () => {
  const E = { actifs: [{ id: "1", nom: "ETF Monde", classe: "etf", plateforme: "Courtier A", ref: { type: "isin", code: "FR0000120073" } }, { id: "2", nom: "Épargne vacances", classe: "livret-a", plateforme: "Banque B" }] }, r = (t) => chercherChezMoi(E, t).map((a) => a.id).join(""); assert.equal(r("monde"), "1"); assert.equal(r("epargne"), "2"); assert.equal(r("livret"), "2"); assert.equal(r("courtier"), "1"); assert.equal(r("fr0000120073"), "1"); assert.equal(r("vacanses"), "2"); assert.equal(r(""), ""); assert.equal(plat("Crédit d’Été"), "credit d ete");
});
test("rapide : une frappe répond vite, même avec une faute", () => {
  chercher("zzzz"); let pire = 0; for (const t of ["a", "am", "amundi", "amundi msci world", "vangard ftse", "s&p 500", "zzzzqqqq", "u"]) { const d = performance.now(); chercher(t); pire = Math.max(pire, performance.now() - d); } assert.ok(pire < 120, `${Math.round(pire)} ms`);
});
