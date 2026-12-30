// L'ouverture du site : le premier écran n'attend ni le moteur de langue de Pépite, ni les fiches d'aide, ni le garde-fou des messages.
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync, existsSync } from "node:fs"; import { dirname, join, relative } from "node:path"; import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("../app/js", import.meta.url)), vus = new Map();
const suivre = (f) => { if (vus.has(f) || !existsSync(f)) return; const s = readFileSync(f, "utf8"); vus.set(f, Buffer.byteLength(s)); for (const m of s.matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?["'](\.[^"']+)["']/g)) suivre(join(dirname(f), m[1])); };
suivre(join(R, "main.js")); const lus = [...vus.keys()].map((f) => relative(R, f));

test("ce qui est lourd arrive après le premier écran, jamais avant", () => {
  for (const f of ["contenu/poids.js", "contenu/souvenirs.js", "contenu/lexique.js", "contenu/faq.js", "services/cerveau.js", "services/assistant.js", "services/moderation.js", "services/veille.js", "pepite/actions.js", "ecrans/chat.js", "ecrans/guide.js", "ecrans/communaute.js"]) assert.ok(!lus.includes(f), `${f} est chargé dès l’ouverture`);
  const ko = Math.round([...vus.values()].reduce((s, x) => s + x, 0) / 1024); assert.ok(ko < 3200, `${ko} Ko à l’ouverture, trop lourd`);
});
test("un geste vers Pépite fait trop tôt l'attend, puis se rejoue une fois", async () => {
  const { monde, sansIA } = await import("./pepite-aide.js"); const U = await import("../app/js/ui.js"), Mo = await import("../app/js/services/moteur.js"); monde("simple", "budget"); sansIA();
  assert.equal(U.connue("pepite"), false); let n = 0; U.tardif.geste = (nom, d, el, ev) => { n++; return Mo.charger().then(() => U.faire(nom, d, el, ev)); };
  await U.faire("pepite", {}, null); assert.equal(n, 1); assert.equal(U.nav.feuilles.at(-1).cle, "pepite"); assert.match(U.nav.feuilles.at(-1).vue(), /Pépite/); U.faire("pepite", {}, null); assert.equal(n, 1); U.nav.feuilles = []; U.tardif.geste = null;
});
test("les fiches et la recherche : null tant qu'elles ne sont pas là, puis l'écran se redessine", async () => {
  const Mo = await import(`../app/js/services/moteur.js?neuf`); let vu = 0; const redessine = () => { vu++; }; assert.equal(Mo.fiches(), null); assert.equal(Mo.fiches(redessine), null); assert.equal(Mo.fiches(), null); assert.equal(Mo.fiches(redessine), null); await Mo.chargerFiches(); await new Promise((r) => setTimeout(r)); assert.equal(vu, 1); assert.ok(Mo.fiches().FAQ.length > 100);
  assert.equal(Mo.moteur(redessine), null); await Mo.charger(); await new Promise((r) => setTimeout(r)); assert.equal(vu, 2); assert.ok(Mo.moteur().chercher("sauvegarder mes données", 2).length);
});
test("l'aide sans la recherche : les questions qui contiennent les mots tapés", async () => {
  const { monde } = await import("./pepite-aide.js"), Mo = await import("../app/js/services/moteur.js"), { aide } = await import("../app/js/ecrans/aide.js"); await Mo.chargerFiches(); monde("simple", "budget"); assert.match(aide(), /Pour commencer/); assert.match(aide(), /<details/); assert.doesNotMatch(aide(), /Les réponses arrivent/);
});
