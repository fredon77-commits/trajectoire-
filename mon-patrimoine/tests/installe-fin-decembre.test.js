// Installée fin décembre, l'appli commence en janvier : ce qui est payé en décembre ne se range pas en janvier sans le dire.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-26T19:10:00") });
const { monde, E, M } = await import("./pepite-aide.js"), { echange } = await import("./pepite-fil.js"), Etat = await import("../app/js/etat.js");
const neuf = () => { monde("vide", "budget"); const m = Etat.E.mois[Etat.E.courant]; Etat.E.mois = { "2027-01": { ...m, cle: "2027-01" } }; Etat.E.courant = "2027-01"; }, ops = () => Etat.M().depenses.flatMap((d) => d.ops || []);

test("une dépense d'hier : elle demande, et « non » ne note rien", async () => {
  neuf(); const [, q, r] = await echange(["courses 300 par mois", "42 € de courses hier", "non"]); assert.match(q, /encore décembre, et ton premier mois ici est janvier/); assert.match(q, /\[Oui, en janvier\]/); assert.match(r, /ne note rien/); assert.equal(ops().length, 0);
});
test("« oui » la compte en janvier, la question n'est posée qu'une fois, et les totaux suivent", async () => {
  neuf(); const R = await echange(["courses 300 par mois", "42 € de courses hier", "oui", "combien j'ai dépensé en décembre ?", "combien j'ai dépensé en janvier ?", "12 € de pain ce matin"]);
  assert.deepEqual(ops().map((o) => [o.montant, o.date]), [[4200, "2026-12-25"], [1200, "2026-12-26"]]); assert.match(R[3], /42 € sortis/); assert.match(R[4], /^En janvier : 42 € sortis/); assert.match(R[5], /\[noté\]/);
});
test("une charge ou un budget ne posent pas la question", async () => { neuf(); const R = await echange(["loyer 600", "courses 300 par mois"]); for (const r of R) assert.doesNotMatch(r, /encore décembre/); });
