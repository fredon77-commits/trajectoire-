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
test("relevé à colonnes « entrée d’argent » et « sortie d’argent » : l’épargne et ses propres virements ne sont jamais des dépenses", async () => {
  const { signer, classer } = await import("../app/js/calculs/classement.js"), r = await lireReleve(new Uint8Array(readFileSync(new URL("entree-sortie-colonnes.pdf", D))), "Relevé.pdf", { aujourdhui: "2026-12-26" }), c = r.comptes[0];
  const L = classer(signer(c.ops.map((o, i) => ({ ...o, id: `o${i}`, compte: "c1" }))), { postes: [{ id: "p1", nom: "Courses" }, { id: "p2", nom: "Essence" }, { id: "p3", nom: "Restaurants" }, { id: "pf", nom: "Autres dépenses", fin: true }], comptes: [{ id: "c1", nom: "Compte courant" }], personnes: [{ nom: "Cam" }], titulaires: [c.titulaire, ...(c.noms || [])].filter(Boolean) });
  const de = (g) => L.filter((o) => o.genre === g).map((o) => o.montant).sort((a, b) => a - b);
  assert.deepEqual(de("virement-interne"), [-40000, 20000], "les virements vers et depuis soi-même, au nom complet du titulaire"); assert.deepEqual(de("epargne"), [-30000, -10000, -560, -47, 9000], "achats, versements programmés, arrondis, vente, virement au livret");
  assert.deepEqual(L.filter((o) => o.poste === "Intérêts et dividendes").map((o) => o.montant).sort((a, b) => a - b), [26, 139, 1264]); assert.deepEqual(L.filter((o) => o.poste === "Envoyé à des proches").map((o) => [o.montant, o.sur]), [[-200, false], [-200, false]], "l’appli demande, elle ne décide pas");
  assert.deepEqual(L.filter((o) => ["p1", "p2", "p3"].includes(o.poste)).map((o) => o.poste).sort(), ["p1", "p1", "p1", "p1", "p2", "p3"]); assert.deepEqual(de("charge"), [-1999]);
});
