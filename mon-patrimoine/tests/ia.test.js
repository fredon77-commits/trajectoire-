// L'IA connectée : rien ne part sans un oui, la réponse est relue. Un faux Claude, aucune vraie requête.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, CLE, propres, sansIA } from "./pepite-aide.js";
import { neuve } from "./pepite-chat.js";
const IA = await import("../app/js/services/ia.js"), { nav } = await import("../app/js/ui.js"), { baguette } = await import("../app/js/ecrans/baguette.js"), { source } = await import("../outils/beta/ia.js");
const INCONNU = "comment marche le rachat de trimestres pour les années d'études à l'étranger ?";
const faux = (r, limites = {}) => { const vus = [], s = async (texte, o) => { vus.push({ texte, o }); const x = typeof r === "function" ? r(vus.length) : r; if (x instanceof Error) throw x; return typeof x === "string" ? { text: x } : x; }; s.limits = async () => limites; return { s, vus }; }, code = (c) => Object.assign(new Error(c), { code: c });

sansIA(); const demander = (q = INCONNU, h = []) => IA.demander(q, h), dernier = (v) => v.texte.at(-1).content, tout = (v) => v.texte.map((x) => x.content).join("\n");

test("sans un oui, rien ne part ; avec un oui, la question seule, puis les totaux si la personne le veut", async () => {
  monde("riche"); const { s, vus } = faux("Le rachat se demande à ta caisse de retraite. Vérifie sur info-retraite.fr."); IA.brancher(source(s));
  assert.equal(await demander(), null); IA.choisir("non"); assert.equal(await demander(), null); E().reglages.enligne = "question"; assert.equal(await demander(), null, "un ancien oui, donné pour un autre texte, ne vaut plus"); assert.equal(vus.length, 0);
  IA.choisir("question"); assert.ok(E().reglages.iaOui === IA.OUI && /^\d{4}-\d\d-\d\d$/.test(E().reglages.iaLe)); const r = await demander(); assert.match(r.texte, /caisse de retraite/); assert.equal(dernier(vus[0]), INCONNU); assert.ok(!/Les totaux de son budget/.test(tout(vus[0]))); assert.match(tout(vus[0]), /Taux et règles, vérifiés le/); assert.equal(vus[0].o.cache, false);
  assert.ok(!/Alix|Netflix|Livret A : \d/.test(tout(vus[0]).split("Nous sommes le")[1]));
  IA.choisir("chiffres"); await demander(); const t = tout(vus[1]).split("Les totaux de son budget du mois")[1]; assert.match(t, /Reste prévu à la fin du mois/); assert.ok(!/Loyer|Livret A|Alix|PEA|patrimoine/i.test(t));
  IA.choisir("non"); assert.deepEqual([E().reglages.iaOui, E().reglages.iaLe], [null, null]); assert.equal(await demander(), null); assert.equal(vus.length, 2);
});
test("seuls les échanges avec elle partent, et un numéro sensible est masqué", async () => {
  monde("riche"); const { s, vus } = faux("D’accord."); IA.brancher(source(s)); IA.choisir("question");
  await demander("et mon iban FR76 3000 6000 0112 3456 7890 189 ?", [{ de: "moi", texte: "mon salaire est de 2 345 €" }, { de: "pepite", texte: "C’est noté.", mien: true }, { de: "moi", texte: "c’est quoi un ETF ?", ia: true }, { de: "pepite", texte: "Un panier.", ia: true }]);
  const t = tout(vus[0]); assert.ok(!/2 345|C’est noté/.test(t)); assert.match(t, /Un panier/); assert.ok(!/3456/.test(dernier(vus[0])));
});
test("ce qui est grave, une action sûre ou un calcul de l’appli ne part jamais", async () => {
  monde("riche"); const { s, vus } = faux("x"), P = neuve({}, source(s));
  for (const t of ["je veux mourir", "mon mari me frappe", "ajoute 42 euros de courses", "mon iban c'est FR76 3000 6000 0112 3456 7890 189", "combien il me reste ?"]) { await P.dit(t); assert.equal(vus.length, 0, t); neuve({}, source(s)); }
  await P.dit("c’est quoi un ETF ?"); assert.equal(vus.length, 1, "une vraie question lui revient");
});
test("le web seulement sans les chiffres, avec ses liens ; sinon on recommence sans", async () => {
  monde("riche"); IA.choisir("question"); let f = faux({ text: "Oui, sous conditions.", sources: [{ url: "https://www.info-retraite.fr/", title: "Info retraite" }, { url: "javascript:alert(1)", title: "non" }] }, { webSearch: true }); IA.brancher(source(f.s));
  const r = await demander(); assert.equal(f.vus[0].o.webSearch, true); assert.deepEqual(r.sources, [{ url: "https://www.info-retraite.fr/", titre: "Info retraite" }]);
  f = faux((n) => (n === 1 ? code("bad_request") : "Oui."), { webSearch: true }); IA.brancher(source(f.s)); assert.equal((await demander()).texte, "Oui."); assert.ok(!f.vus[1].o.webSearch);
  IA.choisir("chiffres"); f = faux("Oui.", { webSearch: true }); IA.brancher(source(f.s)); await demander(); assert.ok(!f.vus[0].o.webSearch);
});
test("hors sujet, ordre d'achat, refus ou panne : elle reste honnête et locale", async () => {
  for (const x of ["[HORS_SUJET]", "Achète un ETF Monde sur ton PEA.", "Ma réponse. Je te conseille d'acheter cette action.", "", code("rate_limited"), code("not_granted")]) { monde("riche"); const P = neuve({}, source(faux(x).s)), t = await P.dit(INCONNU); assert.ok(t.length > 20 && !/Réponse de Claude|Achète un ETF|d'acheter/.test(t), `${x} : ${t}`); if (x?.code === "not_granted") assert.equal(IA.accordee(), false, "le refus débranche"); }
  assert.equal(IA.relire("Si tu vends avant 5 ans, le PEA se ferme."), "Si tu vends avant 5 ans, le PEA se ferme."); assert.equal(IA.relire("**Gras** et [lien](https://x.fr)\n* un"), "Gras et lien\n- un");
});
test("sa réponse dit qui parle, et porte la mention de risque dès qu'un placement est cité", async () => {
  monde("riche"); let P = neuve({}, source(faux("Un ETF est un panier d’actions. Il peut baisser.").s)), t = await P.dit(INCONNU); assert.match(t, /Réponse de Claude, une IA, à vérifier/); assert.match(t, /Tout placement peut perdre de la valeur/);
  P = neuve({}, source(faux("Oui, sous conditions. Demande à ta caisse.").s)); t = await P.dit(INCONNU); assert.match(t, /Réponse de Claude/); assert.doesNotMatch(t, /Tout placement peut perdre/); assert.match(P.tout(), /Tu parles à Claude, une IA, pas à une personne/);
});
test("« raconte-moi ton mois » : elle range, la baguette montre, et rien n’est noté avant l’accord", async () => {
  const bloc = "Je range tout ça.\n```\nMON CAP\nREVENU | nom=Salaire | montant=2110 | jour=27\nCHARGE | nom=Garderie | montant=143 | jour=9\nDEPENSE | nom=Jardinage | montant=38\nFIN\n```";
  monde("simple", "budget"); const { s, vus } = faux(bloc), P = neuve({}, source(s)), avant = JSON.stringify(E().mois), t = await P.dit("alors voilà toute mon histoire du mois avec la garderie, le jardinage et tout le reste"); assert.equal(vus.length, 1); assert.match(tout(vus[0]), /MON CAP sur la première ligne/); assert.ok(!/PLACEMENT \|/.test(tout(vus[0])), "le parcours budget ne parle pas de placements");
  assert.match(t, /Je range tout ça/); assert.doesNotMatch(t, /MON CAP|REVENU/); assert.match(t, /Voir les lignes, et valider/); assert.equal(JSON.stringify(E().mois), avant);
  await P.touche("Voir les lignes"); assert.equal(nav.page, "baguette"); assert.match(propres(baguette()), /Garderie/); assert.equal(JSON.stringify(E().mois), avant); IA.brancher(null);
});
test("le bloc de l'IA connectée va dans le mois que la personne nomme", async () => {
  const bloc = "Voilà.\nMON CAP\nCHARGE | nom=Garderie | montant=143 | jour=9\nFIN", { moisNom } = await import("../app/js/etat.js"), { decaler } = await import("../app/js/calculs/budget.js");
  for (const [mots, n] of [["ce mois-ci", 0], ["le mois prochain", 1], [moisNom(decaler(CLE, 1)), 1], [moisNom(CLE), 0]]) {
    monde("simple", "budget"); const P = neuve({}, source(faux(bloc).s)); await P.dit(`raconte pour ${mots} la garderie à 143, le judo à 20 et la cantine à 60 peut-être, je sais plus trop`); await P.touche("Voir les lignes");
    const t = propres(baguette()), k = decaler(CLE, n); assert.match(t, new RegExp(`Dans ton mois d(?:e |’)${moisNom(k)}`), `${mots} : ${t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 300)}`);
  } IA.brancher(null);
});
test("la question à coller : claire, sans chiffre par défaut, sans nom quand on les ajoute", () => {
  monde("riche"); const a = IA.preparer("Je rembourse mon prêt ou je place ?", false), b = propres(IA.preparer("Je rembourse ?", true)); assert.match(a, /Ma question : Je rembourse mon prêt/); assert.ok(!/Mon budget du mois/.test(a)); assert.match(b, /Mon budget du mois :\nMois/); assert.ok(!/Loyer/.test(b));
  monde("simple", "budget"); assert.ok(!/acheter|placement/.test(IA.preparer("x", false)));
});
test("Un oui donné avant un changement de ce qui part ne vaut plus : la question est reposée, et on dit pourquoi", async () => {
  await monde("simple", "budget"); IA.brancher({ nom: "Claude", noms: true, demander: async () => null, remplir: async () => "" }); Object.assign(E().reglages, { enligne: "question", iaOui: IA.OUI - 1 }); assert.equal(IA.accordee(), false); assert.equal(IA.arevoir(), true); IA.choisir("question"); assert.equal(IA.accordee(), true); assert.equal(IA.arevoir(), false); IA.choisir("non"); assert.equal(IA.arevoir(), false); IA.brancher(null);
});
