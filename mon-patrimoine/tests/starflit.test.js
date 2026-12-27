// Starflit : la mémoire d'exemples, la cheffe qui réunit les avis, et la page qui montre l'équipe. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, E, propres } = await import("./pepite-aide.js"), { faire, connue, nav } = await import("../app/js/ui.js"), { rappeler, codes } = await import("../app/js/services/souvenirs.js"), { SOUVENIRS } = await import("../app/js/contenu/souvenirs.js"), { POIDS } = await import("../app/js/contenu/poids.js");
const { classer, reunir, SIGNES, motsDe, exemplesAppris, eveiller, HORS_FICHES } = await import("../app/js/services/classer.js"), { equipe, observer } = await import("../app/js/services/equipe.js"), { demanderPlan, oublier } = await import("../app/js/services/cerveau.js"), IA = await import("../app/js/services/ia.js"), { source } = await import("../outils/beta/ia.js");
await import("../app/js/ecrans/chat.js"); const { starflit } = await import("../app/js/ecrans/starflit.js"), lire = (f) => readFileSync(new URL(`../app/${f}`, import.meta.url), "utf8");
const attendre = () => new Promise((ok) => setTimeout(ok, 0));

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
  assert.ok(exemplesAppris() > 10000); assert.ok(!/@|\d{7}/.test(SOUVENIRS.mots), "ni adresse, ni long numéro"); assert.ok(!/fetch|import\(|XMLHttp/.test(lire("js/services/souvenirs.js") + lire("js/services/equipe.js")), "rien ne passe par le réseau");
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
  assert.match(lire("js/main.js"), /setTimeout\(reveil, /); assert.equal(classer("comment sauvegarder mes données").id, "sauvegarder");
});
test("l'équipe : huit agents, un métier chacun, et chacun dit ce qu'il a fait", async () => {
  monde("riche"); oublier(); const G = equipe(); assert.equal(G.length, 8); assert.equal(new Set(G.map((a) => a.icone)).size, 8); assert.ok(!/undefined|NaN/.test(JSON.stringify(G)));
  const cas = { "c'est quoi un pea ?": ["trieuse", /Je reconnais|J’hésite/], "ajoute netflix 14 euros par mois": ["comptable", /Geste prêt : Netflix/], "il me reste combien ce mois-ci ?": ["calculatrice", /calcul avec tes chiffres/], "gloubi boulga zorgl trouc": ["relectrice", /Aucune réponse/], "jpeu avoir 2 livrets A": ["lectrice", /je peux avoir 2 livrets a/] };
  for (const [t, [qui, re]] of Object.entries(cas)) { const R = await observer(t); assert.deepEqual(Object.keys(R.avis), G.map((a) => a.id), t); assert.match(R.avis[qui], re, `${t} : ${R.avis[qui]}`); assert.equal(R.avis.cheffe, R.fin); assert.ok(!/undefined|null|NaN/.test(JSON.stringify(R)), t); }
  assert.equal(await observer("   "), null);
});
test("un essai ne laisse rien : ni dans le mois, ni dans la conversation, ni chez une IA connectée", async () => {
  monde("riche"); oublier(); const avant = JSON.stringify(E()); let envois = 0; const s = async () => { envois++; return { text: "x" }; }; s.limits = async () => ({}); IA.brancher(source(s)); IA.choisir("chiffres"); const garde = JSON.stringify(E());
  await demanderPlan("combien vaut mon Bitcoin ?", {}); await observer("comment marche le rachat de trimestres pour les années d'études à l'étranger ?"); await observer("combien vaut mon ETF Monde ?"); assert.equal(envois, 0); assert.equal(JSON.stringify(E()), garde);
  const p = await demanderPlan("j’en ai vendu 0,01 à 61000 €", {}); assert.match(JSON.stringify(p.actions), /a3|[Bb]itcoin/, "on parlait toujours du Bitcoin"); IA.brancher(null); assert.ok(avant);
});
test("un appel à l'aide ou un numéro sensible n'est pas un jeu : la page passe la main à Pépite", async () => {
  monde("riche"); for (const t of ["j'ai envie de mourir", "mon mari me frappe", "mon iban c'est FR76 3000 6000 0112 3456 7890 189"]) assert.deepEqual(await observer(t), { alerte: true }, t);
});
test("la page : elle s'ouvre, montre les huit agents, et ne promet pas plus que ce qu'elle fait", async () => {
  monde("riche"); nav.page = "plus"; nav.pile = []; faire("starflit"); assert.equal(nav.page, "starflit"); let v = propres(starflit()); assert.equal((v.match(/<li class="carte/g) || []).length, 8); assert.match(v, /Ce n’est pas une grande IA comme ChatGPT ou Claude/); assert.ok(!/sf-avis/.test(v));
  await faire("sf-essai", { v: "cest koi un pea" }); await attendre(); v = propres(starflit()); assert.equal((v.match(/class="sf-avis"/g) || []).length, 8); assert.equal(/Le demander à Pépite/.test(v), IA.accordee()); assert.doesNotMatch(v, /<input|<textarea/, "rien à écrire ici : on touche");
  const t = lire("js/ecrans/starflit.js") + lire("js/services/equipe.js"); assert.doesNotMatch(t, /[—–·]/); assert.doesNotMatch(v, /meilleure|première IA|seule|unique|infaillible|100 ?%/); for (const m of t.matchAll(/data-a="([\w-]+)"|bouton\([^)]*?", "([\w-]+)"/g)) assert.ok(connue(m[1] || m[2]), m[1] || m[2]);
  assert.match(lire("js/ecrans/plus.js"), /Voir son équipe d’agents", "starflit"/); assert.ok(HORS_FICHES.has("inconnu") && motsDe("a").length);
});
test("la page de l'équipe s'ouvre aussi à la voix, dans chaque parcours", async () => {
  const { monde: m2 } = await import("./pepite-aide.js"), { demanderPlan: dp } = await import("../app/js/services/cerveau.js");
  for (const parcours of ["budget", "epargne", "patrimoine"]) for (const t of ["montre-moi tes agents", "ouvre starflit", "je veux voir ton équipe"]) { m2("riche", parcours); const p = await dp(t, {}); assert.deepEqual(p.actions.map((a) => [a.nom, a.args.ecran]), [["aller", "equipe"]], `${parcours} ${t}`); }
  m2("riche"); assert.equal((await dp("montre moi les agents immobiliers", {})).actions.length, 0);
});
