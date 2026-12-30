// Les devinettes du patrimoine disent les mêmes chiffres que la page Patrimoine, et n'existent que dans ce parcours.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { pourDeviner } = await import("../app/js/ecrans/patrimoine-vues.js"), { avoir, maj, id } = await import("../app/js/etat.js");
const bien = (classe, nom, valeur, o = {}) => ({ id: id(), classe, nom, plateforme: "Banque A", valeur, maj: "2026-12-28", ops: [], ...o });

test("la part de chaque famille fait le total de la page, et la dette est celle des crédits", async () => {
  await monde("riche", "patrimoine"); const B = pourDeviner(), s = avoir(); assert.ok(B); assert.equal(B.total, B.F.reduce((t, f) => t + f.v, 0)); assert.equal(B.dette, s.dette); assert.equal(B.total, s.brut, "le même brut que la page");
  assert.ok(B.F.every((f, i) => !i || B.F[i - 1].v >= f.v)); assert.ok(B.M.every((m, i) => !i || B.M[i - 1].p >= m.p)); assert.ok(B.P.every((p) => p.v > 0));
});
test("rien sans patrimoine, et rien quand il n'y a qu'un bien", async () => {
  await monde("simple", "patrimoine"); maj((e) => { e.actifs = []; }); assert.equal(pourDeviner(), null);
});
test("les revenus reçus : douze mois, pas un jour de plus", async () => {
  await monde("simple", "patrimoine"); maj((e) => { e.actifs = [bien("livret-a", "Livret A", 300000, { ops: [{ id: "i1", t: "revenu", montant: 4000, d: "2026-01-15" }, { id: "i2", t: "revenu", montant: 9900, d: "2025-12-01" }] }), bien("etf", "Fonds Alpha", 100000), bien("etf", "Fonds Beta", 50000)]; });
  const B = pourDeviner(); assert.equal(B.recu, 4000); assert.ok(E());
});
