// Tout ce que Pépite a raté pendant les essais simulés, rejoué dans la vraie conversation : la phrase d'origine, d'autres façons de la dire, et ce qui doit être écrit (armee-cas.js).
import { test } from "node:test";
import assert from "node:assert/strict";
const { jouer, juge, datee } = await import("./armee-aide.js"), { CAS } = await import("./armee-cas.js");

const G = new Map(); let g = "";
for (const l of CAS.split("\n")) { if (l.startsWith("#")) { g = l.slice(2); G.set(g, []); } else if (l.trim()) G.get(g).push(l); }
const ici = new Date().getDate(), PASSE = (t) => Math.max(0, ...[...t.matchAll(/ le (\d{1,2})(?= \+|$)/g)].map((x) => +x[1])); // une dépense déjà payée ne peut pas être datée de demain
for (const [nom, L] of G) test(nom, async () => {
  const rates = []; for (const l of L) { const [t, voulu] = l.replace(/^\* /, "").split(" => "); if ((/payé/.test(voulu) && PASSE(voulu) >= ici) || (ici === 1 && /\bhier\b/.test(t)) || new RegExp(`:.*\\ble ${ici}$`).test(voulu)) continue; const [foyer, ...p] = t.split(" | "), e = juge(await jouer(foyer, datee(p.join(" | "))), datee(voulu)); if (e) rates.push(`${t} : voulu ${voulu}, ${e}`); }
  assert.deepEqual(rates, []);
});
test("chaque raté garde au moins huit façons de le dire, et il y en a plus de huit cents en tout", () => {
  for (const [nom, L] of G) assert.ok(L.length >= 8, `${nom} : ${L.length}`); assert.ok([...G.values()].flat().length >= 830);
});
