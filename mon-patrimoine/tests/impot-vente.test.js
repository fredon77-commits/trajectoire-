// La vente d'un logement, de parts, d'or ou d'un objet : chaque cas est refait à la main depuis la règle officielle.
import test from "node:test";
import assert from "node:assert/strict";
import { venteImmo, surtaxe, abattementImpot, abattementSociaux, venteMetal, venteObjet, anneesPleines, dansAns , lotsRestants, venteParts } from "../app/js/calculs/impot-vente.js";
const e = (x) => Math.round(x * 100), immo = (o) => venteImmo({ ...o, prix: e(o.prix), achat: e(o.achat), ...(o.amortis ? { amortis: e(o.amortis) } : {}) });

test("les abattements d'un logement, année pleine par année pleine", () => {
  assert.deepEqual([0, 5, 6, 7, 10, 15, 21, 22, 30].map(abattementImpot), [0, 0, 6, 12, 30, 60, 96, 100, 100]);
  assert.deepEqual([5, 6, 10, 12, 21, 22, 23, 25, 29, 30].map(abattementSociaux), [0, 1.65, 8.25, 11.55, 26.4, 28, 37, 55, 91, 100]);
});
test("la surtaxe : zéro jusqu'à 50 000 €, puis sur tout le gain, avec l'entrée adoucie", () => {
  assert.deepEqual([50000, 55000, 60000, 80000, 105000, 110000, 155000, 205000, 255000, 300000].map((x) => Math.round(surtaxe(e(x))) / 100), [0, 850, 1200, 1600, 2650, 3300, 5450, 9250, 14050, 18000]);
});
test("un logement loué vendu après 12 ans, avec les deux forfaits", () => {
  const v = immo({ prix: 250000, achat: 150000, ans: 12 }); assert.equal(v.gain, e(66250)); assert.equal(v.impot, e(7300.75)); assert.equal(v.sociaux, e(10078.88)); assert.equal(v.surtaxe, 0); assert.equal(v.total, e(17379.63));
});
test("vendu après 3 ans : pas d'abattement, pas de forfait travaux", () => { const v = immo({ prix: 200000, achat: 150000, ans: 3 }); assert.equal(v.travaux, 0); assert.equal(v.total, e(14027.5)); });
test("un gros gain : la surtaxe, seul puis à deux", () => { assert.equal(immo({ prix: 400000, achat: 150000, ans: 8 }).total, e(76138.6)); assert.equal(immo({ prix: 400000, achat: 150000, ans: 8, vendeurs: 2 }).total, e(72592.1)); });
test("après 25 ans, plus d'impôt : restent les prélèvements sociaux", () => { const v = immo({ prix: 300000, achat: 100000, ans: 25 }); assert.equal(v.impot, 0); assert.equal(v.total, e(13738.5)); });
test("après 30 ans, plus rien", () => assert.equal(immo({ prix: 300000, achat: 100000, ans: 30 }).total, 0));
test("un meublé dont on a déduit l'usure : elle s'ajoute au gain", () => assert.equal(immo({ prix: 220000, achat: 150000, ans: 10, amortis: 40000 }).total, e(22910.51)));
test("des parts de SCPI : aucun forfait, avec un gain puis à perte", () => { assert.equal(immo({ prix: 11500, achat: 10000, ans: 8, societe: true }).total, e(478.93)); const p = immo({ prix: 9200, achat: 10000, ans: 4, societe: true }); assert.equal(p.total, 0); assert.equal(p.gain, e(-800)); });
test("un box à 24 000 € : imposé seul, exonéré à deux", () => { const seul = immo({ prix: 24000, achat: 15000, ans: 7 }); assert.equal(seul.total, e(1876.07)); const deux = immo({ prix: 24000, achat: 15000, ans: 7, vendeurs: 2 }); assert.equal(deux.total, 0); assert.equal(deux.petit, true); });
test("l'or : le forfait, l'impôt sur le gain, et sans facture", () => {
  assert.deepEqual(venteMetal({ prix: e(10000), achat: e(6000), ans: 5 }), { forfait: e(1150), reel: e(1230.8), libre: false }); assert.deepEqual(venteMetal({ prix: e(10000), achat: e(4000), ans: 12 }), { forfait: e(1150), reel: e(1086), libre: false });
  assert.deepEqual(venteMetal({ prix: e(900) }), { forfait: e(103.5), reel: null, libre: false }); { const v = venteMetal({ prix: e(10000), achat: e(4000), ans: 22 }); assert.equal(v.reel, 0); assert.equal(v.libre, true); }
});
test("une montre à 8 000 €, une caisse de vin à 9 000 €, un sac à 5 000 €", () => {
  assert.deepEqual(venteObjet({ prix: e(8000), achat: e(7000), ans: 4, genre: "precieux" }), { impot: e(520), forfait: e(520), reel: e(325.8), petit: false }); assert.equal(venteObjet({ prix: e(9000), achat: e(6000), ans: 6, genre: "meuble" }).impot, e(868.8));
  assert.equal(venteObjet({ prix: e(5000), genre: "meuble" }).impot, 0); assert.equal(venteObjet({ prix: e(9000), genre: "meuble" }).impot, null); assert.equal(venteObjet({ prix: e(9000), achat: e(9500), genre: "meuble" }).impot, 0);
});
test("les années pleines et le même jour n années plus tard", () => { assert.equal(anneesPleines("2018-03-10", "2026-03-09"), 7); assert.equal(anneesPleines("2018-03-10", "2026-03-10"), 8); assert.equal(anneesPleines(null, "2026-03-10"), null); assert.equal(dansAns("2020-02-29", 5), "2025-02-28"); assert.equal(dansAns("2020-02-29", 8), "2028-02-29"); });
test("des parts achetées en plusieurs fois : chaque lot a son âge, et le plus ancien part en premier", () => {
  const ops = [{ t: "achat", d: "2010-01-10", q: 10, montant: 1000000 }, { t: "achat", d: "2024-01-10", q: 10, montant: 1000000 }], L = lotsRestants(ops), un = (ans) => venteImmo({ prix: 1200000, achat: 1000000, ans, societe: true }).total;
  assert.equal(venteParts({ lots: L, prix: 2400000, jour: "2026-12-28" }).total, un(16) + un(2)); assert.equal(venteParts({ lots: L, prix: 1200000, q: 10, jour: "2026-12-28" }).total, un(16)); assert.deepEqual(lotsRestants([...ops, { t: "vente", d: "2025-01-01", q: 15, montant: 1 }]).map((l) => [l.d, l.q, l.montant]), [["2024-01-10", 5, 500000]]); assert.equal(lotsRestants([{ t: "achat", q: 1, montant: 5 }]), null);
});
