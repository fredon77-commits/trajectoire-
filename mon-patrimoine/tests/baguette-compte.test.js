// La réponse de l'IA ne dit pas de quel compte partent les lignes, ou donne un total à côté de son détail : un geste règle tout, sans la relire à la main. Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict"; import { E, M, monde, propres } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const U = await import("../app/js/ui.js"), { baguette, recevoir } = await import("../app/js/ecrans/baguette.js"), net = () => propres(baguette()).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const bloc = (...L) => `MON CAP\n${L.join("\n")}\nFIN`;
test("un seul geste met toutes les lignes sans compte sur le compte joint, et garde ce qui était éteint", () => {
  monde("couple", "budget"); M().charges = []; M().genere = null; U.nav.page = "baguette"; U.nav.p = {}; recevoir(bloc("CHARGE | nom=Loyer | montant=700 | jour=4", "CHARGE | nom=Box | montant=30 | jour=6", "CHARGE | nom=Assurance auto | montant=41 | jour=9", "REVENU | nom=Prime de juin | montant=100 | jour=2"));
  assert.match(net(), /Ces 3 lignes partent de quel compte \?/); assert.match(net(), /Ce revenu arrive sur quel compte \?/); assert.doesNotMatch(net(), /Ton IA ne dit pas/); const eteint = /data-a="bag-oui"[^>]*data-v="(r\d+)"/.exec(baguette())?.[1];
  const j = [...baguette().matchAll(/data-a="bag-compte" data-v="(\d+)" data-o="charges">([^<]*)/g)], i = j.find((x) => /joint|commun/i.test(x[2]))?.[1]; assert.ok(i !== undefined, j.map((x) => x[2]).join()); if (eteint) U.faire("bag-oui", { v: eteint });
  U.faire("bag-compte", { v: i, o: "charges" }); assert.match(baguette(), new RegExp(`on" aria-pressed="true" data-a="bag-compte" data-v="${i}" data-o="charges"`)); U.faire("bag-remplir", {}, null);
  const joint = M().comptes[+i].id, C = M().charges.map((c) => c.compte); assert.ok(C.length >= 2, `${C.length}`); assert.ok(C.every((c) => c === joint)); assert.equal(C.length, eteint ? 2 : 3);
});
test("un total de PEA à côté de son détail : écarté, mais un geste le reprend s’il est vraiment en plus", () => {
  monde("riche", "patrimoine"); E().actifs = []; U.nav.page = "baguette"; U.nav.p = {}; const R = bloc("PLACEMENT | nom=PEA | classe=pea | valeur=12000 | etablissement=Banque Alpha", "PLACEMENT | nom=ETF Exemple | classe=etf | compte=PEA | valeur=3000"); recevoir(R); assert.match(net(), /Il compterait deux fois\. Non, c’est en plus/);
  U.faire("bag-plus", { v: /data-a="bag-plus" data-v="([^"]+)"/.exec(baguette())[1] }); assert.doesNotMatch(net(), /compterait deux fois/); assert.match(net(), /12 000/);
});
