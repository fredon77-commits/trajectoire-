import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process"; import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { dirname, join } from "node:path"; import { fileURLToPath } from "node:url";
const M = new Map(); globalThis.localStorage = { getItem: (k) => M.get(k) ?? null, setItem: (k, v) => M.set(k, String(v)), removeItem: (k) => M.delete(k) };
globalThis.addEventListener ??= () => {}; globalThis.document ??= { addEventListener() {}, hidden: false }; // le micro demande si l'IA est coupée : il lit les réglages
const { appel, raison, perdu, ouvrirPont, DECLARATION } = await import("../outils/beta/pont.js"), { actualiser, brancherCryptos, attendreHistorique } = await import("../outils/beta/crypto.js"), Cours = await import("../app/js/services/cours.js"), { positions, periode } = await import("../app/js/calculs/performance.js"), { jourDe } = await import("../app/js/calculs/mouvements.js");
const base = fileURLToPath(new URL("..", import.meta.url)), lister = (d) => readdirSync(d, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)), TEXTE = /\.(js|mjs|html|css|json|webmanifest|txt|xml|java|gradle|properties|svg)$/;

// Finary a été retirée : il faudrait son accord écrit. Le nom ne reste que dans deux filtres de phrases, jamais à l'écran.
test("l'appli publiée ne se connecte ni à Finary, ni à CoinGecko, ni aux connecteurs", () => {
  for (const d of ["app", "android/app/src"]) for (const f of lister(join(base, d))) { if (!TEXTE.test(f) || /\/app\/lib\//.test(f)) continue; const t = readFileSync(f, "utf8"), permis = /services\/(?:soi|veille)\.js$|contenu\/(?:poids|souvenirs)\.js$/.test(f); assert.ok(permis || !/finary/i.test(t), f); assert.ok(!/coingecko|(?:fetch|appel|XMLHttpRequest|WebSocket)\([^)\n]*finary|use\(["']mcp["']\)|callTool|js\/beta/i.test(t), f); }
  assert.equal(JSON.parse(readFileSync(join(base, "capacitor.config.json"), "utf8")).webDir, "app"); assert.deepEqual(Cours.sources, []);
});
test("la bêta, elle, les contient, et tous ses fichiers se retrouvent", () => {
  const d = mkdtempSync(join(tmpdir(), "beta-")); try {
    execFileSync("node", [join(base, "outils/apercu.mjs"), d]); assert.match(readFileSync(join(d, "index.html"), "utf8"), /js\/main\.js"><\/script>\n<script type="module" src="js\/beta\/beta\.js">/);
    for (const f of readdirSync(join(d, "js/beta"))) for (const [, chemin] of readFileSync(join(d, "js/beta", f), "utf8").matchAll(/from "([^"]+)"/g)) { assert.ok(!chemin.includes("app/js"), chemin); assert.ok(existsSync(join(dirname(join(d, "js/beta", f)), chemin)), `${f} : ${chemin}`); }
  } finally { rmSync(d, { recursive: true, force: true }); }
});
// Un faux Claude : réponses inventées, à la forme des outils.
let rep = {}; const appels = [], faux = { callTool: async (s, o, e) => { appels.push([s, o, e]); const r = rep[o]; if (typeof r === "function") return r(e); if (r instanceof Error) throw r; return { payload: r }; } }, err = (code, x = {}) => Object.assign(new Error(code), { code, ...x });
test("le pont : hors de Claude, refus, session expirée, connecteur absent, réponse en texte, nouvel essai", async () => {
  await assert.rejects(appel("CoinGecko", "get-coin-markets"), (e) => /ouverte dans Claude/.test(raison(e, "CoinGecko")) && perdu(e)); globalThis.claude = { use: async () => null }; await assert.rejects(appel("CoinGecko", "get-coin-markets"), (e) => /claude\.ai/.test(raison(e, "CoinGecko")));
  globalThis.claude = { use: async (n) => (n === "mcp" ? faux : null) }; assert.ok(await ouvrirPont());
  for (const [s, o] of [["Finary", "accounts"], ["Finary", "holdings"], ["CoinGecko", "send_feedback"], ["Gmail", "accounts"]]) await assert.rejects(appel(s, o), (e) => e.code === "interdit"); assert.equal(appels.length, 0, "rien n'est parti");
  for (const [c, r] of [["needs_reauth", /a expiré/], ["server_not_connected", /pas relié/], ["not_granted", /pas encore le droit/], ["cancelled", /pas encore le droit/], ["blocked_by_policy", /bloque/], ["tool_error", /ne répond pas/]]) { rep["get-coin-markets"] = err(c); await assert.rejects(appel("CoinGecko", "get-coin-markets"), (e) => r.test(raison(e, "CoinGecko"))); }
  let n = 0; rep["get-coin-markets"] = () => { if (n++ < 2) throw err("tool_error", { retryable: true, retryAfterMs: 1 }); return { payload: "bonjour", content: [{ type: "text", text: "Voici" }, { type: "text", text: '{"coins":[1]}' }] }; }; assert.deepEqual(await appel("CoinGecko", "get-coin-markets"), { coins: [1] }); assert.equal(n, 3);
  rep["get-coin-markets"] = { rien: 1 }; await assert.rejects(appel("CoinGecko", "get-coin-markets"), (e) => /pas compris/.test(raison(e, "CoinGecko"))); assert.deepEqual(DECLARATION.mcp.servers.map((s) => s.server), ["CoinGecko"]);
});
const JOUR = jourDe(), ilya = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return jourDe(d.getTime()); }, A = (x) => ({ id: "b", classe: "bitcoin", nom: "Bitcoin", quantite: 2, prix: 100, prixAchat: 90, maj: ilya(3), depuis: ilya(400), ...x });
test("les cours : dollars convertis en euros, quantités intactes, un an d'historique", async () => {
  brancherCryptos(); const E = { personnes: [], actifs: [A(), A({ id: "z", classe: "altcoin", nom: "Zorglub", ref: { type: "crypto", code: "ZRG" }, prix: 5 }), A({ id: "k", classe: "altcoin", nom: "Jeton Kappa", ref: { type: "crypto", code: "KPA" }, prix: 5 }), A({ id: "s", classe: "altcoin", nom: "Sans symbole", prix: 7 }), { id: "l", classe: "livret-a", valeur: 5 }] };
  rep["get-coin-markets"] = (e) => { assert.ok(e.ids.length <= 20); return { payload: { coins: [{ id: "euro-coin", name: "EURC", currentPrice: 1.25, sparkline7d: Array(168).fill(1.25) }, { id: "bitcoin", name: "Bitcoin", currentPrice: "50000", sparkline7d: Array(168).fill(40000) }, { id: "zorglub", name: "Autre chose", currentPrice: 3 }, { id: "jeton-kappa", name: "Jeton Kappa", currentPrice: 2.5 }].filter((c) => e.ids.includes(c.id)) } }; };
  rep["get-coin-market-chart"] = (e) => ({ payload: { startTs: Date.now() - 365 * 864e5, endTs: Date.now(), prices: Array.from({ length: 120 }, (_, i) => (e.id === "euro-coin" ? 1.25 : i > 115 ? 40000 : 25000 + i * 100)) } });
  const r = await actualiser(() => E, (f) => f()); assert.deepEqual([r.faits, r.inconnus, r.erreur], [2, ["Zorglub", "Sans symbole"], null]); assert.deepEqual([E.actifs[0].prix, E.actifs[0].quantite, E.actifs[0].prixAchat, E.actifs[0].maj, E.actifs[0].ref.code], [4000000, 2, 90, JOUR, "BTC"]); assert.deepEqual([E.actifs[1].prix, E.actifs[2].prix, E.actifs[3].prix], [5, 200, 7]);
  await attendreHistorique(); const P = positions({ ...E, actifs: [E.actifs[0]] }, { cours: Cours.instantane() }); assert.equal(periode(P, "7j").g, 2 * (4000000 - 3200000)); const an = periode(P, "1a"); assert.equal(an.g, 2 * (4000000 - 2000000)); assert.equal(an.complet, true);
  appels.length = 0; await actualiser(() => E, () => assert.fail("rien n’a changé")); await attendreHistorique(); assert.deepEqual(appels, [], "ni un prix récent, ni un inconnu, ni l'historique complet ne sont redemandés");
});
test("sans le cours de l'euro ou sans accès : aucun prix écrit, une raison claire", async () => {
  const E = { personnes: [], actifs: [A()] }, non = () => assert.fail("rien à écrire"); rep["get-coin-markets"] = { coins: [{ id: "bitcoin", name: "Bitcoin", currentPrice: 50000 }] }; let r = await actualiser(() => E, non, { force: true, historique: false }); assert.ok(r.erreur); assert.equal(r.faits, 0); assert.equal(E.actifs[0].prix, 100);
  rep["get-coin-markets"] = err("needs_reauth"); r = await actualiser(() => E, non, { force: true }); assert.match(raison(r.erreur, "CoinGecko"), /CoinGecko a expiré/); assert.equal(E.actifs[0].prix, 100); delete globalThis.claude;
});
test("le micro du site : le texte compris arrive dans le champ, un second toucher arrête, un refus ne casse rien", async () => {
  const { micro } = await import("../outils/beta/dictee.js"), Dictee = await import("../app/js/services/dictee.js"), F = {}; let refus = false;
  const d = { start: () => (refus ? Promise.reject(Object.assign(new Error("non"), { code: "not_granted" })) : Promise.resolve()), stop: async () => { F.final({ text: "essence 40" }); F.etat({ state: "idle", reason: "stopped" }); }, onPartial: (f) => { F.partiel = f; }, onFinal: (f) => { F.final = f; }, onState: (f) => { F.etat = f; } };
  globalThis.dicteeDuSite = micro(d); try {
    assert.equal(await Dictee.preparer(), true); assert.ok(!Dictee.visible()); const p = Dictee.dicter(); assert.ok(Dictee.visible()); F.partiel({ text: "cour" }); F.final({ text: "courses 32," }); Dictee.arreter(); assert.deepEqual(await p, { texte: "courses 32, essence 40", fini: true }); assert.ok(!Dictee.visible(), "le bouton redevient un micro tout de suite");
    refus = true; assert.deepEqual(await Dictee.dicter(), { texte: "", fini: false }); assert.ok(!Dictee.visible()); refus = false; const q = Dictee.dicter(); F.partiel({ text: "loyer 600" }); F.etat({ state: "idle", reason: "hidden" }); assert.deepEqual(await q, { texte: "loyer 600", fini: false }, "coupé net : ce qui était compris reste, rien ne part");
  } finally { delete globalThis.dicteeDuSite; await Dictee.preparer(); }
});
test("le micro du site : les mots arrivent pendant qu'on parle, et un silence suffit pour finir", async (t) => {
  const { micro } = await import("../outils/beta/dictee.js"), F = {}, tour = async () => { for (let i = 0; i < 6; i++) await null; }; let arrets = 0; t.mock.timers.enable({ apis: ["setTimeout"] });
  const m = micro({ start: async () => F.etat({ state: "listening" }), stop: async () => { arrets++; F.etat({ state: "idle", reason: "stopped" }); }, onPartial: (f) => { F.partiel = f; }, onFinal: (f) => { F.final = f; }, onState: (f) => { F.etat = f; } });
  const ecoute = () => { const L = []; let r = null; m.ecouter((x) => L.push(x)).then((x) => { r = x; }); return { L, r: () => r }; }, passe = async (ms) => { t.mock.timers.tick(ms); await tour(); };
  let x = ecoute(); await tour(); F.partiel({ text: "loyer" }); F.partiel({ text: "loyer 600" }); assert.deepEqual(x.L, ["loyer", "loyer 600"], "le texte suit la voix"); await passe(2000); assert.equal(x.r(), null, "elle reprend son souffle"); F.final({ text: "loyer 600" }); await passe(1400); assert.equal(x.r(), null); F.partiel({ text: " et" }); assert.equal(x.L.at(-1), "loyer 600 et"); await passe(4000); assert.equal(x.r(), null, "« et… » : on attend la suite"); F.final({ text: " et box 25." }); await passe(1600); assert.deepEqual(x.r(), { texte: "loyer 600 et box 25.", fini: true }); assert.equal(arrets, 1);
  x = ecoute(); await tour(); await passe(8000); assert.equal(x.r(), null); await passe(1500); assert.deepEqual(x.r(), { texte: "", fini: true }, "pas un mot : on arrête d'écouter, rien ne part"); assert.equal(x.L.length, 0, "rien de la fois d'avant");
  x = ecoute(); await tour(); for (let i = 0; i < 61; i++) { F.partiel({ text: `mot ${i}` }); await passe(2000); } assert.equal(x.r().fini, false, "au bout de deux minutes, on coupe sans envoyer"); assert.match(x.r().texte, /^mot \d+$/);
  x = ecoute(); await tour(); F.partiel({ text: "courses 30" }); F.etat({ state: "idle", reason: "upstream_error" }); await tour(); assert.deepEqual(x.r(), { texte: "courses 30", fini: false }, "panne : le texte reste");
});
test("en parlant, le texte s'écrit dans le champ ; y toucher arrête tout et rien ne part", async () => {
  const { champ, ecran, faire, ouvrir, texte, Dictee, M, calme, pause, F: faux } = await import("./pepite-dictee.js"); const garde = globalThis.fausseDictee; let vers, ok, arrets = 0;
  await ouvrir("simple", "budget"); const avant = JSON.stringify(M()); globalThis.fausseDictee = { possible: async () => ({ oui: true }), ecouter: (f) => { vers = f; return new Promise((r) => { ok = r; }); }, arreter: () => { arrets++; ok({ texte: "courses soixante", fini: true }); } };
  try {
    await Dictee.preparer(); await faire("pep-dicter"); assert.match(ecran(), /class="micro ecoute"[^>]*aria-label="J’ai fini de parler"/); vers("courses"); assert.equal(champ.value, "courses"); vers("courses soixante euros"); assert.equal(champ.value, "courses 60 euros", "en direct");
    await faire("pep-taire"); assert.equal(arrets, 1); assert.equal(champ.value, "courses 60 euros", "le texte reste, prêt à corriger"); assert.equal(JSON.stringify(M()), avant); assert.match(ecran(), /aria-label="Parler à Pépite"/);
    champ.value = ""; await faire("pep-dicter"); vers("courses trente-sept euros"); assert.equal(champ.value, "courses 37 euros"); ok({ texte: "courses trente-sept euros", fini: true }); await pause(30); await calme(); assert.equal(champ.value, "", "elle se tait : c'est parti"); assert.match(JSON.stringify(M()), /3700/);
  } finally { globalThis.fausseDictee = garde; await Dictee.preparer(); assert.ok(faux && texte()); }
});
