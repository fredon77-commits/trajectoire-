// Le mot de passe, le coffre chiffré, les codes de secours et l'empreinte. Une règle au-dessus des autres : jamais un chiffre perdu.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
let mem = {}, place = Infinity; const taille = () => Object.values(mem).reduce((a, x) => a + x.length, 0);
const ls = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { const avant = mem[k]; mem[k] = String(v); if (taille() > place) { if (avant === undefined) delete mem[k]; else mem[k] = avant; throw new Error("QuotaExceededError"); } }, removeItem: (k) => { delete mem[k]; } };
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: ls });
globalThis.window = globalThis; globalThis.addEventListener ??= () => {}; globalThis.document ??= { addEventListener() {} };
// Un faux Android : garde un secret, ne le rend que si « doigt » est vrai.
const A = { secret: null, doigt: true, changees: false, essais: "", voile: null };
globalThis.Capacitor = { isNativePlatform: () => A.present, isPluginAvailable: () => true, Plugins: { Protection: { etat: async () => ({ etat: "pret" }), confier: async ({ secret }) => { if (!A.doigt) throw { code: "annule" }; A.secret = secret; A.changees = false; }, demander: async () => { if (A.changees) throw { code: "changee" }; if (!A.doigt) throw { code: "annule" }; return { secret: A.secret }; }, oublier: async () => { A.secret = null; }, noter: async ({ texte }) => { A.essais = texte; }, relire: async () => ({ texte: A.essais }), voiler: async ({ oui }) => { A.voile = oui; } } } };
A.present = true;
const BASE = "mon-patrimoine", FICHE = BASE + ":verrou", MDP = "le chat bleu dort", CLAIR = JSON.stringify({ v: 1, mois: {}, actifs: [], prenom: "Zoé", secretTemoin: "LOYER-SEPT-CENTS €" });
const C = await import("../app/js/services/coffre.js"), V = await import("../app/js/services/verrou.js"), T = await import("../app/js/services/totp.js");
// « Redémarrer » : tout ce qui était en mémoire disparaît, le disque reste.
const dehors = async (f) => { const { execFileSync } = await import("node:child_process"); return JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", `const mem=JSON.parse(process.env.MEM);globalThis.window=globalThis;Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}}});globalThis.addEventListener??=()=>{};globalThis.document={addEventListener(){}};const C=await import(${JSON.stringify(new URL("../app/js/services/coffre.js", import.meta.url).href)}),V=await import(${JSON.stringify(new URL("../app/js/services/verrou.js", import.meta.url).href)});const r=await(${f})({C,V,mem});await C.fini();process.stdout.write(JSON.stringify({r,mem}))`], { env: { ...process.env, MEM: JSON.stringify(mem) }, maxBuffer: 1e8 }).toString()); };
beforeEach(() => { place = Infinity; V.effacer(); mem = {}; Object.assign(A, { secret: null, doigt: true, changees: false, essais: "" }); });
const E = () => C.etagere(ls), fiche = () => JSON.parse(mem[FICHE]);

test("poser un mot de passe chiffre tout, et rien ne reste en clair", async () => {
  Object.assign(mem, { [BASE]: CLAIR, [BASE + ":pepite"]: "[\"j'ai 4 200 €\"]", [BASE + ":cours"]: "{\"isin:FR\":1}" });
  assert.equal(await V.poserMotDePasse(MDP), "ok"); assert.equal(V.genre(), "mdp"); assert.equal(C.chiffre(), true); assert.equal(C.ferme(), false);
  const tout = JSON.stringify(mem); for (const x of [MDP, "LOYER", "Zoé", "4 200", "isin:FR"]) assert.ok(!tout.includes(x), x); assert.equal(mem[BASE], undefined); assert.ok(mem[BASE + ":chiffre"]);
  assert.equal(E().getItem(BASE), CLAIR); assert.equal(E().getItem(BASE + ":pepite"), "[\"j'ai 4 200 €\"]");
  assert.equal(fiche().hache, undefined); assert.ok(fiche().tours >= 600000, "conseil OWASP pour PBKDF2 SHA-256");
});
test("après un redémarrage : fermé, rien ne se lit ni ne s'écrit ; le bon mot de passe rend tout", async () => {
  mem[BASE] = CLAIR; await V.poserMotDePasse(MDP);
  const { r, mem: m } = await dehors(async ({ C, V, mem }) => {
    const E = C.etagere(localStorage), avant = mem["mon-patrimoine:chiffre"], R = {}; R.ferme = C.ferme(); R.lu = E.getItem("mon-patrimoine"); E.setItem("mon-patrimoine", "{\"vide\":1}"); await C.fini(); R.intact = mem["mon-patrimoine:chiffre"] === avant && mem["mon-patrimoine"] === undefined;
    let attendu = 0; C.quandOuvert(() => attendu++); R.faux = await V.verifier("le chat bleu dor"); R.entre = await V.entrer(); R.encore = C.ferme(); R.bon = await V.verifier("le chat bleu dort"); R.avant = attendu; R.ouvre = await V.entrer(); R.apres = attendu; R.texte = E.getItem("mon-patrimoine"); E.setItem("mon-patrimoine", R.texte.replace("Zoé", "Léa")); return R;
  });
  assert.deepEqual({ ...r, texte: 0 }, { ferme: true, lu: null, intact: true, faux: { ok: false, attente: 0, reste: 4 }, entre: "abime", encore: true, bon: { ok: true }, avant: 0, ouvre: "ok", apres: 1, texte: 0 }); assert.equal(r.texte, CLAIR);
  mem = m; const b = await dehors(async ({ C, V }) => { await V.verifier("le chat bleu dort"); await V.entrer(); return C.etagere(localStorage).getItem("mon-patrimoine"); }); assert.equal(b.r, CLAIR.replace("Zoé", "Léa"), "le changement est bien gardé");
});
test("changer de mot de passe ne touche pas aux données ; l'ancien ne marche plus", async () => {
  mem[BASE] = CLAIR; await V.poserMotDePasse(MDP); const d = mem[BASE + ":chiffre"]; V.lacher(); assert.equal(await V.poserMotDePasse("une autre phrase longue"), "plein", "sans avoir prouvé qui on est, rien ne change");
  await V.verifier(MDP); assert.equal(await V.poserMotDePasse("une autre phrase longue"), "ok"); assert.equal(mem[BASE + ":chiffre"], d); assert.equal((await V.verifier(MDP)).ok, false); assert.equal((await V.verifier("une autre phrase longue")).ok, true); assert.equal(await V.poserMotDePasse("azerty123"), "faible"); assert.equal((await V.verifier("une autre phrase longue")).ok, true);
});
test("retirer le mot de passe remet tout en clair, à l'identique", async () => {
  mem[BASE] = CLAIR; await V.poserMotDePasse(MDP); E().setItem(BASE, CLAIR + " "); assert.equal(V.retirer(), true); assert.deepEqual(mem, { [BASE]: CLAIR + " " }); await C.fini(); assert.deepEqual(Object.keys(mem), [BASE], "une écriture chiffrée en retard ne revient pas"); assert.equal(V.actif(), false);
});
test("mémoire pleine : à l'aller comme au retour, rien ne se perd", async () => {
  const gros = CLAIR.replace("Zoé", "Z".repeat(20000)); mem[BASE] = gros; place = 30000; assert.equal(await V.poserMotDePasse(MDP), "plein"); assert.deepEqual(mem, { [BASE]: gros }, "resté en clair, sans verrou"); assert.equal(V.actif(), false);
  place = Infinity; assert.equal(await V.poserMotDePasse(MDP), "ok"); place = taille() + 100; const avant = { ...mem }; assert.equal(V.retirer(), false); assert.deepEqual(mem, avant, "resté chiffré"); assert.equal(E().getItem(BASE), gros);
  E().setItem(BASE, gros + "x".repeat(9000)); await C.fini(); assert.equal(C.deborde(), true, "l'appli le dira"); place = Infinity; E().setItem(BASE, gros); await C.fini(); assert.equal(C.deborde(), false);
});
test("des écritures en rafale : la dernière gagne, même pendant le chiffrement", async () => {
  mem[BASE] = CLAIR; const p = V.poserMotDePasse(MDP); for (let i = 0; i < 40; i++) { await new Promise((ok) => setTimeout(ok, 5)); E().setItem(BASE, CLAIR + " ".repeat(i)); } assert.equal(await p, "ok"); const dernier = E().getItem(BASE); assert.ok(dernier.length > CLAIR.length);
  for (let i = 0; i < 300; i++) E().setItem(BASE, `${CLAIR}${" ".repeat(i)}`); await C.fini(); const { r } = await dehors(async ({ C, V }) => { await V.verifier("le chat bleu dort"); await V.entrer(); return C.etagere(localStorage).getItem("mon-patrimoine").length; }); assert.equal(r, CLAIR.length + 299);
});
test("données abîmées : on le dit, on n'efface rien ; un original resté en clair est repris", async () => {
  mem[BASE] = CLAIR; await V.poserMotDePasse(MDP); const bon = mem[BASE + ":chiffre"]; mem[BASE + ":chiffre"] = bon.slice(0, -6) + "AAAA=="; let x = await dehors(async ({ V }) => { await V.verifier("le chat bleu dort"); return V.entrer(); }); assert.equal(x.r, "abime"); assert.equal(x.mem[BASE + ":chiffre"], mem[BASE + ":chiffre"]);
  delete mem[BASE + ":chiffre"]; mem[BASE] = CLAIR; x = await dehors(async ({ C, V }) => { await V.verifier("le chat bleu dort"); return [await V.entrer(), C.etagere(localStorage).getItem("mon-patrimoine")]; }); assert.deepEqual(x.r, ["ok", CLAIR]); assert.equal(x.mem[BASE], undefined); assert.ok(x.mem[BASE + ":chiffre"]);
});
test("un paquet déplacé d'une case à l'autre ne s'ouvre pas", async () => {
  Object.assign(mem, { [BASE]: CLAIR, [BASE + ":pepite"]: "[]" }); await V.poserMotDePasse(MDP); mem[BASE + ":chiffre"] = mem[BASE + ":pepite:chiffre"]; const x = await dehors(async ({ V }) => { await V.verifier("le chat bleu dort"); return V.entrer(); }); assert.equal(x.r, "abime");
});

test("un ancien code à 4 chiffres s'ouvre toujours, et ses données restent en clair", async () => {
  const sel = "00112233445566778899aabbccddeeff", { pbkdf2Sync } = await import("node:crypto"); Object.assign(mem, { [BASE]: CLAIR, [FICHE]: JSON.stringify({ sel, hache: pbkdf2Sync("2580", Buffer.from(sel, "hex"), 150000, 32, "sha256").toString("hex"), tours: 150000, essais: 2, jusqua: 0 }) });
  assert.equal(V.genre(), "code"); assert.equal(V.delai(), 60); assert.equal((await V.verifier("2581")).reste, 2); assert.equal((await V.verifier("2580")).ok, true); assert.equal(await V.entrer(), "ok"); assert.equal(mem[BASE], CLAIR); assert.equal(C.chiffre(), false); assert.equal(fiche().cle, undefined, "rien de plus tant qu'on n'ajoute pas d'option");
});
test("du code au mot de passe, puis retour : la double authentification suit, les codes de secours et l'empreinte sont à refaire", async () => {
  mem[BASE] = CLAIR; await V.poser("2580"); await V.verifier("2580", Date.now(), { outils: true }); const s = T.secretNeuf(), t = Date.now(), c = T.compteurDe(t); assert.equal(await V.poserDouble(s, c), true); await V.garderCodes(V.codesNeufs()); assert.equal((await V.poserEmpreinte()).ok, true);
  V.lacher(); assert.equal(await V.poser("1111"), false, "impossible sans prouver qui on est"); assert.ok(V.double()); await V.verifier("2580"); assert.equal(await V.poser("1470"), true); assert.equal(V.codesRestants(), 8); assert.equal(V.empreintePosee(), true); assert.equal((await V.verifierEmpreinte()).ok, true, "même genre : l'empreinte tient");
  await V.verifier("1470"); assert.equal(await V.poserMotDePasse(MDP), "ok"); assert.equal(V.codesRestants(), 0); assert.equal(V.empreintePosee(), false); assert.equal(A.secret, null); assert.equal((await V.verifierDouble(await T.code(s, c + 1), t)).ok, true, "même secret dans l'appli d'authentification");
  await V.verifier(MDP); assert.equal(await V.poser("3690"), true); assert.equal(mem[BASE], CLAIR); assert.equal(C.chiffre(), false); assert.ok(V.double()); await V.verifier("3690"); assert.equal((await V.verifierDouble(await T.code(s, c + 2), t + 30000)).ok, true);
});
test("double authentification : un code ne sert qu'une fois, et les essais ne se rechargent pas avec le mot de passe", async () => {
  await V.poserMotDePasse(MDP); const s = T.secretNeuf(); let t = 1.9e12; const c = T.compteurDe(t); await V.poserDouble(s, c, t); assert.ok(!JSON.stringify(mem).includes(s), "le secret est chiffré"); V.lacher();
  assert.equal((await V.verifierDouble(await T.code(s, c + 1), t)).ok, false, "pas sans le mot de passe"); await V.verifier(MDP, t); assert.equal((await V.verifierDouble(await T.code(s, c), t)).deja, true, "celui de l'activation est brûlé"); assert.equal((await V.verifierDouble(await T.code(s, c + 1), t)).ok, true); assert.equal((await V.verifierDouble(await T.code(s, c + 1), t)).ok, false);
  let r; for (let i = 0; i < 4; i++) { r = await V.verifierDouble("000000", t); await V.verifier(MDP, t); } assert.equal(r.attente, 30000, "quatre ratés après celui d'avant : la pause, malgré les mots de passe justes"); assert.equal((await V.verifierDouble(await T.code(s, c + 2), t + 29000)).ok, false); assert.equal(V.attente(t), 0, "le mot de passe, lui, n'attend pas"); t += 31000; assert.equal((await V.verifierDouble(await T.code(s, T.compteurDe(t) + 1), t)).ok, true);
});
test("double authentification : à chaque fois, ou après le délai choisi ; une horloge reculée la redemande", async () => {
  await V.poserMotDePasse(MDP); const t = 1.9e12; assert.equal(V.doubleDu(t), false); await V.poserDouble(T.secretNeuf(), 1, t); assert.equal(V.doubleDu(t + 1), true); V.reglerDouble(7); assert.equal(V.doubleDu(t + 6 * 864e5), false); assert.equal(V.doubleDu(t + 7 * 864e5), true); assert.equal(V.doubleDu(t - 1000), true); V.retirerDouble(); assert.equal(V.doubleDu(t), false);
});
test("codes de secours : huit, à usage unique, jamais en clair ; ils ouvrent les données et remplacent une étape", async () => {
  mem[BASE] = CLAIR; await V.poserMotDePasse(MDP); const L = V.codesNeufs(); assert.equal(new Set(L).size, 8); L.forEach((x) => assert.match(x, /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){2}$/)); await V.garderCodes(L); for (const x of L) assert.ok(!JSON.stringify(mem).includes(x) && !JSON.stringify(mem).includes(x.replaceAll("-", "")));
  await V.poserDouble(T.secretNeuf(), 1); V.lacher(); process.env.CODES = JSON.stringify(L);
  const { r, mem: m } = await dehors(async ({ C, V }) => {
    const L = JSON.parse(process.env.CODES), R = {}; R.rien = await V.utiliserCode("0000-0000-0000", "cle"); R.double = await V.utiliserCode(L[0], "double"); R.cle = await V.utiliserCode(` ${L[1].toLowerCase().replaceAll("0", "o").replaceAll("1", "l").replaceAll("-", " ")} `, "cle"); R.redit = (await V.utiliserCode(L[1], "cle")).ok; R.deux = await V.utiliserCode(L[2], "double"); R.du = V.codesRestants(); R.neuf = await V.poserMotDePasse("une phrase toute neuve"); R.ouvre = await V.entrer(); R.texte = C.etagere(localStorage).getItem("mon-patrimoine"); return R;
  });
  assert.equal(r.rien.ok, false); assert.equal(r.double.ok, false, "la deuxième étape seule n'ouvre rien"); assert.equal(r.cle.ok, true); assert.equal(r.redit, false); assert.equal(r.deux.ok, true); assert.equal(r.du, 6); assert.equal(r.neuf, "ok"); assert.equal(r.ouvre, "ok"); assert.equal(r.texte, CLAIR); assert.equal(JSON.parse(m[FICHE]).secours.L.length, 6);
  await V.verifier(MDP); await V.garderCodes(V.codesNeufs()); assert.equal((await V.utiliserCode(L[3], "cle")).ok, false, "les anciens ne marchent plus");
});
test("empreinte : elle rend la clé, cède la place au mot de passe tous les 14 jours, et tombe si celles du téléphone changent", async () => {
  mem[BASE] = CLAIR; await V.poserMotDePasse(MDP); A.doigt = false; assert.deepEqual(await V.poserEmpreinte(), { ok: false, raison: "annule" }); assert.equal(V.empreintePosee(), false); A.doigt = true; assert.equal((await V.poserEmpreinte()).ok, true); V.lacher();
  assert.equal(V.empreinte(), true); assert.equal(V.empreinte(Date.now() + 15 * 864e5), false); assert.equal((await V.verifierEmpreinte()).ok, true); A.doigt = false; assert.deepEqual(await V.verifierEmpreinte(), { ok: false, raison: "annule" }); assert.equal(V.empreintePosee(), true); A.doigt = true;
  A.changees = true; assert.equal((await V.verifierEmpreinte()).raison, "changee"); assert.equal(V.empreintePosee(), false); assert.equal(A.secret, null); await V.verifier(MDP); await V.poserEmpreinte(); A.secret = Buffer.alloc(32).toString("base64"); assert.equal((await V.verifierEmpreinte()).ok, false, "une fausse clé ne passe pas"); assert.equal(V.empreintePosee(), false);
});
test("couper l'appli ne rend pas d'essais : Android s'en souvient", async () => {
  await V.poserMotDePasse(MDP); const avant = mem[FICHE]; for (let i = 0; i < 5; i++) await V.verifier("faux mot de passe", 1.9e12); assert.equal(JSON.parse(A.essais).essais, 5); mem[FICHE] = avant; assert.equal(V.attente(1.9e12), 0); await V.relever(); assert.equal(V.attente(1.9e12), 30000); assert.equal((await V.verifier(MDP, 1.9e12)).ok, false); assert.equal((await V.verifier(MDP, 1.9e12 + 30001)).ok, true); assert.equal(JSON.parse(A.essais).essais, 0);
});
test("tout effacer ne laisse rien ; le verrou n'est jamais dans les données", async () => {
  Object.assign(mem, { [BASE]: CLAIR, [BASE + ":cours"]: "{}" }); await V.poserMotDePasse(MDP); await V.poserEmpreinte(); assert.doesNotMatch(E().getItem(BASE), /cle|hache|sel/); V.effacer(); await C.fini(); assert.deepEqual(mem, {}); assert.equal(A.secret, null); assert.equal(V.actif(), false);
});

test("l'appli se cache dans les applis récentes tant qu'elle est protégée", async () => {
  mem[BASE] = CLAIR; A.voile = null; await V.poser("2580"); assert.equal(A.voile, true); assert.equal(V.retirer(), true); assert.equal(A.voile, false);
  await V.poserMotDePasse(MDP); assert.equal(A.voile, true); V.effacer(); assert.equal(A.voile, false);
});
test("les fichiers partagés ne traînent pas en clair dans le cache d'Android", async () => {
  const cache = new Set(["mon-cap-2026-12-24.json", "mon-cap-codes-de-secours.txt", "WebView", "autre.txt"]); globalThis.Capacitor.Plugins.Filesystem = { readdir: async ({ directory }) => { assert.equal(directory, "CACHE"); return { files: [...cache].map((name) => ({ name })) }; }, deleteFile: async ({ path, directory }) => { assert.equal(directory, "CACHE"); cache.delete(path); } };
  const { menage } = await import("../app/js/services/fichiers.js"); await menage(); assert.deepEqual([...cache], ["WebView", "autre.txt"]);
});
