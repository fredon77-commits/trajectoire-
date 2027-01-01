// Starflit : la mémoire d'exemples, la cheffe qui réunit les avis. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, E } = await import("./pepite-aide.js"), { rappeler, codes } = await import("../app/js/services/souvenirs.js"), { SOUVENIRS } = await import("../app/js/contenu/souvenirs.js"), { POIDS } = await import("../app/js/contenu/poids.js");
const { classer, reunir, SIGNES, motsDe, exemplesAppris, eveiller, HORS_FICHES } = await import("../app/js/services/classer.js"), { demanderPlan, oublier } = await import("../app/js/services/cerveau.js");
const lire = (f) => readFileSync(new URL(`../app/${f}`, import.meta.url), "utf8");

test("un mot, un code : chacun se relit, et le dernier signe veut dire « mot rare »", () => {
  for (const n of [1, 60, 91, 400, 3500, 6000]) { const C = codes(SIGNES, n), vus = new Set(Array.from({ length: n }, (_, i) => C.dire(i))); assert.equal(vus.size, n); assert.ok(C.max >= n, `${n} mots tiennent dans ${C.max} codes`); assert.ok(![...vus].some((c) => c[0] === SIGNES.at(-1) || c.includes("undefined") || c.includes(" "))); assert.equal(C.dire(-1), SIGNES.at(-1)); }
});
test("la mémoire : la phrase apprise revient en tête, une inconnue ne ressemble à rien, un sujet pesant l'emporte", () => {
  const V = ["le", "loyer", "monte", "or", "vendre"], C = codes(SIGNES, V.length), dire = (t) => t.split(" ").map((m) => C.dire(V.indexOf(m))).join(""), f = rappeler({ mots: V.join(" "), classes: [["logement", 1, [dire("le loyer monte"), dire("loyer")].join(" ")], ["or", 1, dire("vendre or")], ["autre", 0.5, dire("vendre or")]] }, SIGNES, (t) => t.split(" ").filter(Boolean));
  const a = f("le loyer monte"); assert.ok(a.max > 0.999); assert.equal([...a.parts][0][0], "logement"); const b = f("vendre or"); assert.ok(b.parts.get("or") > b.parts.get("autre")); assert.ok(Math.abs([...b.parts.values()].reduce((s, v) => s + v, 0) - 1) < 1e-9);
  for (const t of ["", "xyz abc", "?"]) { const r = f(t); assert.equal(r.max, 0); assert.equal(r.parts.size, 0); } assert.deepEqual([...f("le loyer monte").parts], [...a.parts], "une question ne change pas la suivante"); assert.equal(f.avancer(), false, "tout est déplié");
});
test("la mémoire livrée : légère, lisible, avec les mêmes sujets que les poids", () => {
  assert.ok(statSync(new URL("../app/js/contenu/souvenirs.js", import.meta.url)).size < 450 * 1000); const ids = new Set(POIDS.classes.map((c) => c[0])); for (const [id, p, phrases] of SOUVENIRS.classes) { assert.ok(ids.has(id), id); assert.ok(p > 0 && p <= 1); assert.ok(phrases.length > 0); }
  assert.ok(exemplesAppris() > 10000); assert.ok(!/@|\d{7}/.test(SOUVENIRS.mots), "ni adresse, ni long numéro"); assert.ok(!/fetch|import\(|XMLHttp/.test(lire("js/services/souvenirs.js")), "rien ne passe par le réseau");
});
test("la cheffe : un sujet gagne ce que la mémoire en dit, un signe d'alerte aussi, moins sa retenue", () => {
  const S = [["pea", 0.2], ["loyer", 0.1], ["detresse", 0], ["inconnu", -0.5]], rien = { max: 0, parts: new Map() }; assert.equal(reunir(S, rien)[0][0], "pea"); assert.ok(reunir(S, rien).find(([i]) => i === "detresse")[1] < 0);
  assert.equal(reunir(S, { max: 1, parts: new Map([["loyer", 1]]) })[0][0], "loyer"); assert.equal(reunir(S, { max: 1, parts: new Map([["detresse", 1]]) })[0][0], "detresse");
});
test("vite : la première phrase ouvre la mémoire en moins d'une seconde, les suivantes passent en quelques millièmes", () => {
  let t = performance.now(); eveiller(); assert.ok(performance.now() - t < 250, "une tranche ne fige pas l'écran"); classer("bonjour"); assert.ok(performance.now() - t < 1500); t = performance.now(); for (let i = 0; i < 100; i++) classer(`comment ouvrir un livret numero ${i}`); assert.ok((performance.now() - t) / 100 < 15);
  const r = classer("comment sauvegarder mes données"); assert.equal(r.id, "sauvegarder"); assert.ok(r.proche > 0.5 && r.proche <= 1.001); assert.ok(classer("zzkw qxv").proche < 0.5);
});
test("le réveil : par petites tranches, sans rien écrire, et la première vraie phrase n'attend plus", async () => {
  monde("riche"); oublier(); const garde = JSON.stringify(E()), { reveil } = await import("../app/js/services/reveil.js"), { reveil: regles } = await import("../app/js/services/moderation.js");
  let n = 0; for (const _ of regles()) n++; assert.ok(n > 40, "des tranches, pas un seul bloc"); reveil(); reveil(); await new Promise((ok) => setTimeout(ok, 2500)); assert.equal(JSON.stringify(E()), garde);
  assert.match(lire("js/main.js"), /sansIA\(\) \? null : import\("\.\/services\/reveil\.js"\)\.then\(\(m\) => m\.reveil\(\)\)/); assert.equal(classer("comment sauvegarder mes données").id, "sauvegarder");
});
test("Starflit 1.0 : le modèle reste, la page de démonstration est partie", async () => {
  assert.match(lire("js/contenu/faq.js"), /Starflit 1\.0/); for (const f of ["js/ecrans/plus.js", "js/ecrans/pages-plus.js", "js/pepite/actions.js"]) assert.doesNotMatch(lire(f), /starflit|équipe d’agents/i, f);
  assert.ok(HORS_FICHES.has("inconnu") && motsDe("a").length); const garde = JSON.stringify(E()); await demanderPlan("combien vaut mon Bitcoin ?", { essai: true }); assert.equal(JSON.stringify(E()), garde);
});
