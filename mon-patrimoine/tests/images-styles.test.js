// Des écrans dans des styles très différents, tous inventés : la même lecture doit s'y retrouver.
import test from "node:test";
import assert from "node:assert/strict";
import { ecran } from "./images-aide.js";
const { comprendre } = await import("../app/js/calculs/lecture/ecran.js"), { ranger } = await import("../app/js/calculs/lecture/vu.js"), { taille, rangeeVide } = await import("../app/js/calculs/lecture/coupes.js");
const lire = (L, o) => ranger(comprendre(ecran(L, o), { jour: "2026-12-26" }), { jour: "2026-12-26" }), lignes = (R) => R.flatMap((r) => r.lu?.lignes || []), P = (y, nom, sous, haut, bas, o = {}) => [[y, 34, nom, haut, { x: 90 }], [y + 52, 30, sous, "", { x: 90, encre: 200 }], ...(bas ? [[y + 52, 30, "", bas, { teinte: "vert", ...o }]] : [])];

test("gain et pourcentage écrits ensemble : « +85,68 € (+13,95 %) »", () => {
  const L = lignes(lire([[172, 42, "PEA ****4417"], [260, 72, "1672,48 €"], ...P(632, "TOTALEXEMPLE SE", "Qté 12 · PRU 51,20 €", "700,08 €", "+85,68 € (+13,95 %)"), ...P(800, "Exemple Electric", "Qté 4 · PRU 198,50 €", "972,40 €", "+178,40 € (+22,47 %)")]));
  assert.deepEqual(L.map((l) => [l.nom, l.quantite, l.valeur, l.cout]), [["TOTALEXEMPLE SE", 12, 70008, 61440], ["Exemple Electric", 4, 97240, 79400]]);
});
test("la quantité au-dessus de la valeur : elle n’est jamais prise pour un montant", () => {
  const C = [["BTC", "Bitcoin", "0,01234", "1034,12 €"], ["ETH", "Ethereum", "0,4521", "1387,50 €"], ["ADA", "Cardano", "450", "301,05 €"]], [r] = lire([[172, 42, "Portefeuille"], [310, 72, "2722,67 €"], ...C.flatMap(([a, b, q, v], i) => P(600 + 170 * i, a, b, q, v, { teinte: null }))]);
  assert.deepEqual(r.lu.lignes.map((l) => [l.nom, l.symbole, l.quantite, l.valeur]), [["Bitcoin", "BTC", 0.01234, 103412], ["Ethereum", "ETH", 0.4521, 138750], ["Cardano", "ADA", 450, 30105]]); assert.equal(r.lu.enveloppe, "crypto"); assert.equal(r.lu.verifie, true);
});
test("une liste « Portefeuille » sans total ni pourcentage est comprise ; un écran inconnu est lu, et le doute est dit", () => {
  const L = (titre) => [[172, 42, titre], ...P(500, "Exemple Industrie", "Paris", "612,40 €"), ...P(700, "Exemple Energie", "Paris", "402,10 €")]; const [a] = lire(L("Portefeuille")), [b] = lire(L("Bonjour")); assert.equal(a.lu.lignes.length, 2); assert.ok(!a.lu.avis.length); assert.equal(b.lu.lignes.length, 2); assert.match(b.lu.avis[0], /je ne reconnais pas cet écran/);
});
test("la devise devant, et le montant écrit sous le nom du compte", () => {
  const [a] = lire([[172, 42, "Portefeuille"], ...P(528, "ASM HOLDING", "2 × 684,30", "€1.368,60", "+1,24%"), ...P(745, "FTSE ALL-WORLD", "11 × 128,42", "€1.412,62", "+1,24%")]); assert.deepEqual(a.lu.lignes.map((l) => l.valeur), [136860, 141262]);
  const [b] = lire([[172, 50, "Bonjour"], [299, 40, "Mes comptes"], ...[["Compte de dépôt", "1284,55 €"], ["Livret A", "6420,00 €"]].flatMap(([n, s], i) => [[433 + 297 * i, 38, n, "", { x: 90 }], [485 + 297 * i, 26, "M CAMILLE EXEMPLE", "", { x: 90, encre: 150 }], [543 + 297 * i, 50, "", s]])]); assert.deepEqual(b.releve.comptes.map((c) => [c.nom, c.soldeFin]), [["Compte de dépôt", 128455], ["Livret A", 642000]]);
});
test("un nom sur deux lignes reste un nom, une ligne de détail n’en fait pas partie", () => {
  const L = lignes(lire([[172, 42, "Portefeuille"], [966, 34, "Exemple Monde Actions Internationales", "", { x: 88 }], [1016, 34, "Capitalisation", "", { x: 88 }], [995, 34, "", "2640,95 €"], [1046, 30, "", "+28,76 %"], ...P(1188, "Exemple Industrie Longue SA", "Qté 7", "588,84 €", "-9,35 %"), ...P(1350, "Plateforme Compte", "Plateforme", "700,08 €", "+1,00 %")])); assert.deepEqual(L.map((l) => l.nom), ["Exemple Monde Actions Internationales Capitalisation", "Exemple Industrie Longue SA", "Plateforme Compte"]);
});
test("une quantité mal lue qui donnerait trente fois la valeur est laissée vide", () => {
  const [l] = lignes(lire([[172, 42, "PEA"], ...P(632, "Exemple SE", "Qté 1212 · PRU 51,20 €", "700,08 €", "+13,95 %"), ...P(800, "Exemple Deux", "Qté 4 · PRU 198,50 €", "972,40 €", "+22,47 %")])); assert.equal(l.valeur, 70008); assert.equal(l.quantite, null);
});
test("les images trop petites ou trop grandes sont remises à la bonne taille, et une longue capture se coupe dans un blanc", () => {
  assert.equal(taille(1080, 2340).l, 1080); assert.ok(taille(540, 1170).l >= 800); assert.ok(taille(1440, 3120).l <= 1200); const w = 40, data = new Uint8ClampedArray(w * 40 * 4).fill(255); for (let y = 0; y < 40; y++) if (y !== 20) for (let x = 0; x < w; x++) if (x % 8 < 4) data.set([0, 0, 0, 255], (y * w + x) * 4); assert.equal(rangeeVide({ data, width: w }, 10, 35), 20);
});
