import test from "node:test";
import assert from "node:assert/strict";
const M = new Map(); globalThis.localStorage = { getItem: (k) => M.get(k) ?? null, setItem: (k, v) => M.set(k, String(v)), removeItem: (k) => M.delete(k) };
const { possible, actuel, historique, instantane, brancher, oublier } = await import("../app/js/services/cours.js"), { positions } = await import("../app/js/calculs/performance.js"), { jourDe } = await import("../app/js/calculs/mouvements.js"), { CONFIG } = await import("../app/js/config.js");
const R = { type: "isin", code: "FR0000120073" }, K = "isin:FR0000120073", JOUR = jourDe();

test("sans fournisseur, rien n'est appelé et tout rend vide", async () => { assert.equal(CONFIG.serveur, ""); assert.deepEqual(CONFIG.cours, []); assert.equal(CONFIG.finary, false); assert.equal(possible(R), false); assert.equal(possible(null), false); assert.deepEqual(await actuel([R, null]), {}); assert.deepEqual(await historique(R, "1m"), []); assert.deepEqual(instantane(), {}); });
test("un fournisseur branché : prix, cache, date et source ; une réponse absurde est ignorée", async () => {
  let n = 0; const off = brancher({ nom: "essai", possible: (r) => r.type === "isin", actuel: async () => { n++; return { [K]: { p: 14000, d: JOUR }, "isin:X": { p: -1, d: JOUR } }; }, historique: async () => [["2026-01-02", 100], ["x", 1], ["2026-01-01", 90], ["2026-01-03", "b"]] });
  assert.ok(possible(R)); assert.ok(!possible({ type: "crypto", code: "BTC" })); const r = await actuel([R, { type: "isin", code: "X" }]); assert.equal(r[K].p, 14000); assert.equal(r[K].source, "essai"); assert.equal(r["isin:X"], undefined); await actuel([R]); assert.equal(n, 1, "un prix récent n'est pas redemandé"); await actuel([R], { force: true }); assert.equal(n, 2);
  assert.deepEqual(await historique(R, "1a"), [["2026-01-01", 90], ["2026-01-02", 100]]); assert.ok(JSON.parse(M.get("mon-patrimoine:cours"))[K]); assert.equal(positions({ personnes: [], actifs: [{ id: "a", classe: "action", quantite: 2, prix: 100, prixAchat: 50, maj: "2026-01-05", ref: R }] }, { cours: instantane() })[0].valeur, 28000); off(); assert.ok(!possible(R));
});
test("hors ligne, le dernier prix connu reste, avec sa date", async () => { const off = brancher({ nom: "essai", possible: () => true, actuel: async () => { throw new Error("coupure"); }, historique: async () => { throw new Error("coupure"); } }); assert.equal((await actuel([R], { force: true }))[K].p, 14000); assert.equal((await historique(R, "1a")).length, 2); off(); oublier(); assert.deepEqual(instantane(), {}); });
