// L'écran « Simuler » : huit outils, leurs calculs refaits à part, et les mots qui ne promettent rien. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.requestIdleCallback ??= (f) => setTimeout(f, 0);
const { E, monde, propres } = await import("./pepite-aide.js"), { fil } = await import("./pepite-fil.js");
const { faire, nav } = await import("../app/js/ui.js"), { simuler } = await import("../app/js/ecrans/simuler.js"), { recherche } = await import("../app/js/ecrans/recherche.js"), Etat = await import("../app/js/etat.js");
const { revenu, pourToucher } = await import("../app/js/calculs/revenu.js"), { retraits, rapprocher, rendementVoulu, capitaliser } = await import("../app/js/calculs/simulations.js"), { CONDITIONS } = await import("../app/js/contenu/risque.js"), { outil } = await import("../app/js/pepite/outils.js");
const { readFileSync } = await import("node:fs");
const OUTILS = ["projection", "revenu", "objectif", "retrait", "equilibre", "bouclier", "credit", "chaine"], nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), voir = (o) => { nav.page = "simuler"; nav.p = { o }; return simuler(); }, page = (o) => nu(voir(o)), ecrire = (o, k, v) => faire("sim-c", { o, k }, { value: String(v) });
const neuf = (quoi = "riche") => { monde(quoi, "patrimoine"); faire("sim-quand", { v: "date" }); faire("sim-combien", { v: "depart" }); Etat.maj?.(() => {}); }, pres = (a, b, dit, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${dit} : ${a} au lieu de ${b}`);

test("chaque outil s'ouvre sans trou, avec ou sans patrimoine, montants cachés ou non", () => {
  for (const quoi of ["vide", "simple", "riche"]) for (const discret of [false, true]) for (const o of OUTILS) { neuf(quoi); E().reglages.discret = discret; const h = voir(o), t = nu(h); assert.doesNotMatch(h, /undefined|NaN|\[object|Infinity/, `${o}, ${quoi}`); assert.equal([...h.matchAll(/data-a="sim-outil"/g)].length, ["retrait", "equilibre", "bouclier"].includes(o) ? 8 : 5); assert.equal((h.match(/<h1>/g) || []).length, 1); assert.ok(t.length > 150, `${o}, ${quoi} : ${t}`); }
  E().reglages.discret = false;
});
test("les mots : une simulation au conditionnel, jamais une promesse ni un jugement", () => {
  const NON = /garanti|sans risque|protégé|sécurisé|règle des 4|idéal|optimal|recommand|conseill|tu devrais|Mets |trop (?:peu|de)|ne s’épuise pas|tu y es dès/i; for (const o of OUTILS) { neuf(); if (o === "equilibre") { ecrire(o, "versement", 300); ecrire(o, "p-bourse", 50); faire("sim-parts", {}); } const vu = NON.exec(page(o).replace("frais de dossier et de garantie", "")); assert.equal(vu?.[0], undefined, o); }
  for (const o of ["projection", "revenu", "objectif", "retrait"]) { neuf(); assert.match(page(o), /Un calcul, pas une promesse/, o); ecrire(o, "taux", 4); assert.match(page(o), /tu peux gagner moins, ou perdre de l’argent/, o); }
  for (const o of ["revenu", "retrait"]) { neuf(); assert.match(page(o), /Si ça baisse au début, ton argent peut s’épuiser bien plus tôt/, o); }
  neuf(); ecrire("objectif", "versement", 100); assert.match(page("objectif"), /Ce taux est un calcul, pas un but\. Plus un placement promet, plus tu risques de perdre/); assert.match(page("bouclier"), /Ce que tu gardes peut encore baisser/);
});
test("« Me verser un revenu » : le calcul refait mois par mois, à la main", () => {
  // 100 000 €, 5 % par an sans frais, 4 % par an tout de suite : 333,33 € le premier mois, puis plus 2 % chaque année.
  const v = { capital: 100000, versement: 0, taux: 5, frais: 0, debut: 0, cible: 1, pct: 4, retrait: 0, suite: 0, pendant: 0, inflation: 2, impot: 0 }, x = revenu(v); pres(x.brut, 333.333, "premier retrait"); assert.equal(x.debut, 0);
  let b = 100000, w = 100000 * 0.04 / 12, m = 0; const t = 1.05 ** (1 / 12); while (b > 0.005 && m < 720) { if (m && m % 12 === 0) w *= 1.02; b = Math.max(0, b * t - w); m++; } assert.equal(x.fin, b > 0.005 ? null : m); pres(x.reste, b, "ce qui reste");
  const dix = revenu({ ...v, versement: 200, debut: 10, suite: 200, pendant: 0 }); pres(dix.capital, capitaliser(100000, 200, 5, 120), "capital au départ"); pres(dix.reel, dix.brut / 1.02 ** 10, "en euros d’aujourd’hui");
  const seuil = revenu({ ...v, versement: 1000, cible: 150000 }, { quand: "somme" }); assert.ok(seuil.capital >= 150000 && seuil.capital < 152000); assert.equal(revenu({ ...v, taux: 0, cible: 200000 }, { quand: "somme" }).debut, null, "jamais atteint"); assert.equal(revenu({ ...v, debut: 60 }).debut, 720, "dans 60 ans, le maximum de la case, ça commence bien");
  const fixe = revenu({ ...v, taux: 0, inflation: 0, retrait: 1000 }, { combien: "fixe" }); assert.equal(fixe.fin, 100, "100 000 € à 1 000 € par mois : cent mois"); assert.ok(revenu(v, { combien: "annuel" }).fin === null, "une part de ce qui reste ne vide jamais tout");
  assert.ok(revenu({ ...v, chute: 30 }).duree < x.duree); const but = pourToucher({ ...v, voulu: 1000, versement: 500 }, 4); assert.ok(but.capital >= 300000 && but.mois > 0); const net = revenu({ ...v, debut: 10, impot: 30 }); assert.ok(net.net < net.brut && net.net > net.brut * 0.7);
});
test("retraits, rendement voulu, répartition : les comptes tombent juste", () => {
  assert.equal(retraits({ capital: 12000, retrait: 500, taux: 0, inflation: 0 }).mois, 24); assert.equal(retraits({ capital: 100000, retrait: 100, taux: 5, inflation: 0 }).mois, null);
  const t = rendementVoulu({ cible: 20000, capital: 5000, versement: 100, annees: 8 }); pres(capitaliser(5000, 100, t, 96), 20000, "le taux trouvé mène au but", 0.05); assert.equal(rendementVoulu({ cible: 1000, capital: 1000, versement: 0, annees: 1 }), 0); assert.equal(rendementVoulu({ cible: 1e8, capital: 1, versement: 0, annees: 1 }), null);
  for (let k = 0; k < 300; k++) { const L = Array.from({ length: 2 + (k % 4) }, (_, i) => ({ valeur: ((k * 37 + i * 911) % 5000) + 10, part: ((k * 13 + i * 29) % 90) + 1 })), v = 50 + k * 3, R = rapprocher(L, v); pres(R.reduce((s, x) => s + x.plus, 0), v, "tout le versement est réparti"); pres(R.reduce((s, x) => s + x.apres, 0), 100, "les parts font 100 %"); assert.ok(R.every((x) => x.plus >= 0), "rien n’est vendu"); }
  const [a, b] = rapprocher([{ valeur: 100, part: 50 }, { valeur: 300, part: 50 }], 200); pres(a.plus, 200, "tout va où il manque"); pres(b.plus, 0, "rien ailleurs"); assert.equal(rapprocher([{ valeur: 1, part: 0 }], 10), null);
});
test("répartir : rien avant que la personne dise que les parts sont les siennes", () => {
  neuf(); E().mois[E().courant].plan = null; assert.match(page("equilibre"), /Écris combien tu veux verser/); ecrire("equilibre", "versement", 300); let t = page("equilibre"); assert.match(t, /À toi de choisir tes parts.*Ce sont mes parts/); assert.doesNotMatch(t, /Pour te rapprocher de tes parts|Ta part :/); ecrire("equilibre", "p-bourse", 60); assert.match(page("equilibre"), /Ces parts sont bien les tiennes \?/);
  faire("sim-parts", {}); t = page("equilibre"); assert.match(t, /Pour te rapprocher de tes parts.*Ta part :.*Après ce versement/); assert.match(t, /Mon Cap ne les propose pas et ne les juge pas/); assert.doesNotMatch(voir("equilibre"), /triangle-alert|conseil-rouge|alerte|vers-plan|data-v="placer"/, "ni alerte, ni lien vers un placement"); neuf("simple"); assert.match(page("equilibre"), /Il faut au moins deux familles/);
});
test("une case : la valeur tapée compte, une valeur folle revient dans ses limites, une case vidée reprend son départ", () => {
  neuf(); const el = { value: "250" }, d = { o: "projection", k: "versement", min: "0", max: "100000000", u: "€" }; faire("sim", d, el); assert.match(page("projection"), /Total versé 3\d 000|Total versé [\d ]+ €/); assert.match(voir("projection"), /value="250"/); faire("sim", { o: "projection", k: "annees", min: "1", max: "60", u: "ans" }, { value: "900" }); assert.match(voir("projection"), /value="60"/); assert.match(voir("projection"), /class="limite"/);
  const vide = { value: "" }; faire("sim-fin", { o: "projection", k: "annees", min: "1", max: "60", u: "ans" }, vide); assert.equal(vide.value, "10"); faire("sim", { o: "projection", k: "taux", min: "-50", max: "50", u: "%" }, { value: "abc" }); assert.doesNotMatch(voir("projection"), /NaN/);
});
test("d'un outil à l'autre : le capital de la projection part vers le revenu, et une ligne de tableau remplit sa case", () => {
  neuf(); ecrire("projection", "capital", 40000); ecrire("projection", "versement", 150); ecrire("projection", "annees", 12); voir("projection"); faire("sim-vers-revenu", {}); assert.equal(nav.p.o, "revenu"); const h = simuler(); for (const x of [/id="s-revenu-capital"[^>]*value="40[\s\u202f\u00a0]000"/, /id="s-revenu-versement"[^>]*value="150"/, /id="s-revenu-debut"[^>]*value="12"/]) assert.match(h, x);
  faire("sim-c", { o: "revenu", k: "pct", n: "6" }, {}); assert.match(voir("revenu"), /id="s-revenu-pct"[^>]*value="6"/); faire("sim-combien", { v: "fixe" }); assert.match(page("revenu"), /Retrait par mois/); assert.doesNotMatch(voir("revenu"), /undefined|NaN/); faire("sim-quand", { v: "deux" }); assert.match(page("revenu"), /Et dès que j’atteins/); assert.doesNotMatch(voir("revenu"), /undefined|NaN/); faire("sim-combien", { v: "annuel" }); assert.match(page("revenu"), /20 ans après/);
});
test("argent récupéré : la ligne choisie, avec sa mise et ses ventes", () => {
  neuf(); E().actifs.push({ id: "v1", classe: "action", nom: "Titre Essai", quantite: 5, prix: 12000, prixAchat: 10000, enveloppe: "cto", ops: [{ id: "o1", type: "achat", quantite: 10, prix: 10000, date: "2026-01-10" }, { id: "o2", type: "vente", quantite: 5, prix: 11000, date: "2026-06-10" }] }); const t = page("bouclier"); if (/Titre Essai/.test(t)) assert.match(t, /Mise récupérée sur « Titre Essai »/); ecrire("bouclier", "mise", 1000); ecrire("bouclier", "recu", 400); assert.match(page("bouclier"), /40 %.*Reste à récupérer 600 €/); ecrire("bouclier", "recu", 1200); assert.match(page("bouclier"), /Au-delà de la mise 200 €/);
});
test("Pépite ouvre l'outil par son nom ou par celui qu'on lui donne, et ne prend pas un vrai revenu pour une simulation", async () => {
  for (const [q, o] of [["revenu passif", "revenu"], ["me verser un revenu", "revenu"], ["ouvre la projection", "projection"], ["ouvre le simulateur de retraits", "retrait"], ["répartis mon versement", "equilibre"], ["simulateur de crédit", "credit"], ["le simulateur d'objectif", "objectif"]]) { assert.deepEqual(outil(q)?.actions[0].args, { ecran: `sim-${o}` }, q); neuf(); const f = fil(), t = await f.parle(q); assert.ok(t, q); }
  assert.deepEqual(outil("simule un retrait de 500 euros par mois sur 50000 euros").actions[0].args, { outil: "retrait", capital: 5000000, retrait: 50000 }); assert.deepEqual(outil("simule un revenu passif avec 100000 euros").actions[0].args, { outil: "revenu", capital: 10000000 });
  for (const q of ["c'est quoi un revenu passif", "ajoute un revenu passif de 200 euros", "mes revenus passifs", "affiche mes retraits", "j'ai fait un retrait de 40 euros", "revenu 1800 euros", "comment me verser un revenu", "si je mets 100 euros par mois pendant 20 ans à 5 %"]) assert.equal(outil(q), null, q);
});
test("la recherche trouve chaque outil, même avec les mots de tous les jours", () => {
  neuf(); for (const [q, o] of [["revenu passif", "revenu"], ["rééquilibrer", "equilibre"], ["bouclier", "bouclier"], ["objectif", "objectif"], ["retraits", "retrait"], ["emprunter", "credit"]]) { faire("rech-q", {}, { value: q }); assert.match(recherche(), new RegExp(`data-o="${o}"`), q); } faire("rech-q", {}, { value: "" });
});
test("les conditions disent ce que fait « Répartir », et la version a changé", () => {
  const c = readFileSync(new URL("../app/legal/conditions.html", import.meta.url), "utf8"); assert.equal(CONDITIONS.version, "6"); assert.match(c, /Version 6, en vigueur/); assert.match(c, /Si tu écris tes propres parts, le site calcule comment répartir un versement pour t’en rapprocher\. Il ne propose pas ces parts\./);
});
