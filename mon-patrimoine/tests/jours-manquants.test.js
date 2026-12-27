// Les relevés importés ne couvrent pas tout le mois : le site le dit, au lieu de laisser croire que le détail est complet.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, monde, propres } from "./pepite-aide.js";
import { manques } from "../app/js/calculs/ranger.js";
const { carteManques } = await import("../app/js/ecrans/mieux-ranger.js"), { classer } = await import("../app/js/calculs/classement.js");
const mois = (cle, L) => ({ cle, comptes: [{ id: "a" }, { id: "b" }], releves: L.map(([compte, du, au], i) => ({ id: `r${i}`, compte, du: `${cle}-${du}`, au: `${cle}-${au}`, ops: [] })) });
test("les jours manquants se comptent par compte, au début, au milieu et à la fin", () => {
  assert.deepEqual(manques(mois("2025-12", [["a", "02", "22"], ["b", "12", "19"]]), "2025-12-27"), [{ compte: "b", trous: [[1, 11], [20, 26]] }]);
  assert.deepEqual(manques(mois("2025-12", [["a", "01", "08"], ["a", "20", "26"], ["a", "05", "10"]]), "2025-12-27"), [{ compte: "a", trous: [[11, 19]] }]);
  assert.deepEqual(manques(mois("2025-11", [["a", "01", "20"]]), "2025-12-27"), [{ compte: "a", trous: [[21, 30]] }], "un mois fini va jusqu'à son dernier jour");
});
test("rien à dire : relevés complets, saisie à la main, mois à venir, compte parti", () => {
  assert.deepEqual(manques(mois("2025-12", [["a", "03", "24"]]), "2025-12-27"), []); assert.deepEqual(manques({ cle: "2025-12", comptes: [{ id: "a" }] }, "2025-12-27"), []); assert.deepEqual(manques(mois("2026-01", [["a", "03", "04"]]), "2025-12-27"), []); assert.deepEqual(manques(mois("2025-12", [["z", "12", "13"]]), "2025-12-27"), []); assert.deepEqual(manques(undefined, "2025-12-27"), []);
});
test("la carte nomme le compte et les jours, et mène à l'import", () => {
  monde("couple"); const m = M(), n = m.comptes[1]; assert.equal(carteManques(m), ""); const prec = structuredClone(m); prec.cle = new Date(Date.UTC(+m.cle.slice(0, 4), +m.cle.slice(5) - 2, 1)).toISOString().slice(0, 7); prec.releves = [{ id: "r", compte: n.id, du: `${prec.cle}-12`, au: `${prec.cle}-28`, ops: [] }]; E().mois[prec.cle] = prec;
  const t = propres(carteManques(prec)); assert.match(t, /Il manque des jours/); assert.match(t, /du 1er au 11/); assert.match(t, /data-a="importer"/); assert.ok(t.includes(n.nom));
});
test("« mobilité » dans un libellé de carte : un transport", () => { const [o] = classer([{ id: "x", date: "2025-12-03", montant: -190, libelle: "CB VILLE EXEMPLE MOBILITES 03/12" }]); assert.equal(o.cat, "transport"); assert.equal(o.sur, true); });
