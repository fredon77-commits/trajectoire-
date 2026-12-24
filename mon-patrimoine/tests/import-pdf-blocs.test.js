// Relevés PDF inventés, dans les mises en page qui étaient refusées : date sur plusieurs lignes, jour écrit une fois au-dessus, résumé avant les opérations, sens « D » ou « C » à part.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lireReleve, forme } from "../app/js/calculs/import.js";
const D = new URL("./releves-pdf/", import.meta.url), attendu = JSON.parse(readFileSync(new URL("attendu.json", D), "utf8"));
for (const [nom, ops] of Object.entries(attendu)) test(`PDF inventé « ${nom} » : chaque opération, à sa date, au centime`, async () => {
  const r = await lireReleve(new Uint8Array(readFileSync(new URL(`${nom}.pdf`, D))), "Relevé de compte.pdf", { aujourdhui: "2026-12-24" }); assert.ok(r.ok, r.erreur);
  assert.deepEqual(r.comptes.flatMap((c) => c.ops).map((o) => `${o.date} ${o.montant}`).sort(), ops.map((o) => o.join(" ")).sort()); assert.notEqual(r.verifie, false);
});
test("la forme envoyée au support ne contient ni nom ni chiffre du relevé", () => {
  const t = forme([["Date", "Libellé", "Débit"], ["12/03/2026", "VIR ZOE MARTIN 4871", "1 254,37 €"]]); assert.match(t, /Date/); assert.doesNotMatch(t, /zoe|martin|4871|254|2026/i); assert.match(t, /99\/99\/9999/);
});
