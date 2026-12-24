// L'IA connectée : rien ne part sans un oui, la réponse est relue, et la voix de la bêta attend la fin de la dictée. Un faux Claude, aucune vraie requête.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, propres } from "./pepite-aide.js";
const IA = await import("../app/js/services/ia.js"), { demanderPlan } = await import("../app/js/services/cerveau.js"), { source } = await import("../outils/beta/ia.js"), { source: voix, VOIX } = await import("../outils/beta/voix.js");
const INCONNU = "comment marche le rachat de trimestres pour les années d'études à l'étranger ?";
const faux = (r, limites = {}) => { const vus = [], s = async (texte, o) => { vus.push({ texte, o }); const x = typeof r === "function" ? r(vus.length) : r; if (x instanceof Error) throw x; return typeof x === "string" ? { text: x } : x; }; s.limits = async () => limites; return { s, vus }; }, code = (c) => Object.assign(new Error(c), { code: c });

test("sans un oui, rien ne part ; avec un oui, la question seule, puis les totaux si la personne le veut", async () => {
  monde("riche"); const { s, vus } = faux("Le rachat se demande à ta caisse de retraite. Vérifie sur info-retraite.fr."); IA.brancher(source(s));
  for (const a of [null, "non"]) { E().reglages.enligne = a; const r = await demanderPlan(INCONNU, {}); assert.ok(!r.reponse.ia); assert.equal(vus.length, 0); }
  E().reglages.enligne = "question"; let r = await demanderPlan(INCONNU, {}); assert.ok(r.reponse.ia); assert.match(r.reponse.texte, /caisse de retraite/); assert.ok(!/Totaux que la personne/.test(vus[0].texte)); assert.match(vus[0].texte, /Taux et règles, vérifiés le/); assert.equal(vus[0].o.cache, false);
  E().reglages.enligne = "chiffres"; await demanderPlan(INCONNU, {}); assert.match(vus[1].texte, /Totaux que la personne accepte de montrer/); assert.ok(!/Loyer|Livret A : \d|Alix/.test(vus[1].texte.split("Totaux que la personne")[1]));
});
test("ce qui est grave, une action ou une réponse sûre ne part jamais", async () => {
  monde("riche"); const { s, vus } = faux("x"); IA.brancher(source(s)); E().reglages.enligne = "chiffres";
  for (const t of ["je veux mourir", "mon mari me frappe", "ajoute 42 euros de courses", "c'est quoi un ETF ?", "quelle est la capitale du Pérou ?", "je veux tout mettre en bitcoin"]) await demanderPlan(t, {}); assert.equal(vus.length, 0);
});
test("le web seulement sans les chiffres, avec ses liens ; sinon on recommence sans", async () => {
  monde("riche"); E().reglages.enligne = "question"; let f = faux({ text: "Oui, sous conditions.", sources: [{ url: "https://www.info-retraite.fr/", title: "Info retraite" }, { url: "javascript:alert(1)", title: "non" }] }, { webSearch: true }); IA.brancher(source(f.s));
  const r = await demanderPlan(INCONNU, {}); assert.equal(f.vus[0].o.webSearch, true); assert.deepEqual(r.reponse.sources, [{ url: "https://www.info-retraite.fr/", titre: "Info retraite" }]);
  f = faux((n) => (n === 1 ? code("bad_request") : "Oui."), { webSearch: true }); IA.brancher(source(f.s)); assert.equal((await demanderPlan(INCONNU, {})).reponse.texte, "Oui."); assert.ok(!f.vus[1].o.webSearch);
  E().reglages.enligne = "chiffres"; f = faux("Oui.", { webSearch: true }); IA.brancher(source(f.s)); await demanderPlan(INCONNU, {}); assert.ok(!f.vus[0].o.webSearch);
});
test("hors sujet, ordre d'achat, refus ou panne : elle reste honnête et locale", async () => {
  monde("riche"); E().reglages.enligne = "question";
  for (const x of ["[HORS_SUJET]", "Achète un ETF Monde sur ton PEA.", "Ma réponse. Je te conseille d'acheter cette action.", "", code("rate_limited"), code("not_granted")]) { IA.brancher(source(faux(x).s)); const r = await demanderPlan(INCONNU, {}); assert.ok(!r.reponse.ia, String(x)); assert.ok(r.reponse.texte); }
  assert.equal(IA.branchee(), false, "le refus débranche"); assert.equal(IA.relire("Si tu vends avant 5 ans, le PEA se ferme."), "Si tu vends avant 5 ans, le PEA se ferme."); assert.equal(IA.relire("**Gras** et [lien](https://x.fr)\n* un"), "Gras et lien\n- un");
});
test("la question à coller : claire, sans chiffre par défaut, sans nom quand on les ajoute", () => {
  monde("riche"); const a = IA.preparer("Je rembourse mon prêt ou je place ?", false), b = propres(IA.preparer("Je rembourse ?", true)); assert.match(a, /Ma question : Je rembourse mon prêt/); assert.ok(!/Mes chiffres/.test(a)); assert.match(b, /Mes chiffres :\nParcours/); assert.ok(!/Loyer/.test(b));
  monde("simple", "budget"); assert.ok(!/acheter|placement/.test(IA.preparer("x", false)));
});
test("la voix de la bêta : une seule, elle attend la fin de la dictée, et se tait net", async () => {
  const dits = []; let n = 0; const t = { speak: async (L) => { if (n++ < 2) throw code("busy"); dits.push(...L); }, stop: () => dits.push("stop") }, v = voix(t, async () => {});
  assert.equal(await v.parler([{ texte: "Bonjour !", rate: 1.1 }, { texte: "Ça va ?", rate: 3 }], () => true), true); assert.deepEqual(dits.map((x) => [x.voice, x.language, x.rate]), [[VOIX, "fr", 1.1], [VOIX, "fr", 1.5]]);
  const u = voix({ speak: async () => { throw code("not_granted"); }, stop() {} }, async () => {}); assert.equal(await u.parler([{ texte: "a", rate: 1 }], () => true), false); v.taire(); assert.equal(dits.at(-1), "stop");
});
