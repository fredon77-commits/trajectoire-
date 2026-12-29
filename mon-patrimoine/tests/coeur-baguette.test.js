// La baguette au cœur du site : proposée au bon moment, avec le bon mot, et aucune image manquante. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { M, monde, sansIA } from "./pepite-aide.js";
const { carteVite } = await import("../app/js/ecrans/vite.js"), { existe } = await import("../app/js/icones.js");
globalThis.requestAnimationFrame ??= () => 0;

test("chaque image demandée par un écran existe", () => {
  const F = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? F(`${d}/${f.name}`) : f.name.endsWith(".js") && f.name !== "icones.js" ? [`${d}/${f.name}`] : [])), manque = new Set();
  for (const f of F(new URL("../app/js", import.meta.url).pathname)) for (const [, n] of fs.readFileSync(f, "utf8").matchAll(/\bico\("([a-z0-9-]+)"/g)) if (!existe(n)) manque.add(`${f.split("/").at(-1)} : ${n}`);
  assert.deepEqual([...manque], []);
});
test("la carte de la baguette dit ce qu'elle fait : remplir le mois, le compléter, ou mettre le patrimoine à jour", () => {
  monde("vide"); assert.match(carteVite(), /Remplir \p{L}+<\/b>[^]*Avec mon IA/u); monde("simple"); M().genere = true; assert.match(carteVite(), /(?:Compléter|Préparer) \p{L}+<\/b>[^]*Avec mon IA/u); monde("riche", "patrimoine"); assert.match(carteVite("patrimoine"), /Mettre à jour mon patrimoine/); assert.match(carteVite("patrimoine"), /data-v="patrimoine"/);
});
test("sans IA connectée, la baguette reste proposée : elle ne dépend pas de la connexion", () => { sansIA(); monde("simple"); assert.match(carteVite(), /data-a="baguette"/); });
