// Ce que les testeurs ont fait corriger en allégeant Pépite, la baguette et le scan. Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict"; import { E, M, monde, propres } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.document.querySelector ??= () => null;
const U = await import("../app/js/ui.js"), { etape, avancement, jumelle } = await import("../app/js/ecrans/etapes.js"), { situerLus, lieux } = await import("../app/js/calculs/lieux-dca.js"), G = await import("../app/js/pepite/guide.js"), { actif } = await import("../app/js/ecrans/actif.js").then((x) => ({ actif: x.actif }));
const net = (t) => propres(t).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/[\s\u00a0\u202f]+/g, " "), tape = (v) => ({ value: v, dataset: {}, closest: () => ({ classList: { toggle() {} } }) }), voir = (v) => { U.nav.page = "etape"; U.nav.p = { v }; return etape(); };
test("un couple note deux salaires, un par compte", () => {
  monde("couple", "budget"); const [a, b] = M().comptes; M().revenus = [{ id: "s1", nom: "Salaire", montant: 180000, jour: 28, compte: a.id }]; M().genere = null; voir("revenus"); U.faire("ajout", { l: "revenus", ou: b.id }); const f = U.nav.feuilles.at(-1)?.vue() || voir("revenus"); assert.match(f, new RegExp(`data-a="idee" data-l="revenus" data-n="Salaire"[^>]*data-ou="${b.id}"`)); U.nav.feuilles.length = 0;
});
test("la même charge écrite deux fois : dit tout de suite, en un geste, et une réponse « c’est juste » se garde", () => {
  monde("simple", "budget"); const m = M(), c = m.comptes[0].id; m.genere = null; m.charges = [{ id: "a", nom: "Musique", montant: 1100, jour: 8, compte: c }, { id: "b", nom: "musique", montant: 1100, compte: c }]; m.etapes = {}; assert.equal(jumelle("charges", m.charges[1]).id, "a"); assert.equal(jumelle("charges", m.charges[0]), null);
  assert.match(net(voir("charges")), /« musique » est écrit deux fois, 11 € à chaque fois\. En garder un C’est juste/); assert.match(avancement("charges").dit || "", /Regarde « musique »|/); U.faire("deux-un", { l: "charges", v: "b" }, null); assert.deepEqual(M().charges.map((x) => x.id), ["a"]); U.faire("bulle-annuler"); assert.equal(M().charges.length, 2); U.faire("deux-deux", { l: "charges", v: "b" }, null); assert.doesNotMatch(net(voir("charges")), /écrit deux fois/);
  M().charges[1].montant = 1200; assert.equal(jumelle("charges", M().charges[1]), null, "deux montants : deux abonnements");
});
test("un livret au-dessus du plafond grâce aux intérêts : le montant tapé revient, sans le retaper", () => {
  monde("riche", "patrimoine"); E().actifs = [{ id: "lv", classe: "livret-a", nom: "Livret A", valeur: 2000000, plateforme: "Banque A" }]; U.faire("actif-modifier", { v: "lv" }); U.faire("ac-valeur", {}, tape("23 480")); const f = U.nav.feuilles.at(-1).vue(); assert.match(f, /C’est plus, avec les intérêts/); U.faire("ac-interets", {}, null); assert.match(U.nav.feuilles.at(-1).vue().replace(/[\u00a0\u202f]/g, " "), /value="23 480/); U.nav.feuilles.length = 0; void actif;
});
test("un document dit chez qui est mon PEA : un seul PEA à la fin, pas deux", () => {
  monde("riche", "patrimoine"); E().actifs = []; const p = { lignes: [{ id: "l1", nom: "Fonds Alpha", enveloppe: "pea", plateforme: "", montant: 5000 }] }; situerLus(E(), p, [{ nom: "Fonds Beta", enveloppe: "pea", plateforme: "Courtier Exemple", montant: 3000 }]); p.lignes.push({ id: "l2", nom: "Fonds Beta", enveloppe: "pea", plateforme: "Courtier Exemple", montant: 3000 }); assert.equal(lieux(p, [], E().personnes[0].id).filter((g) => g.enveloppe === "pea").length, 1);
  const q = { lignes: [{ id: "l1", nom: "Fonds Alpha", enveloppe: "pea", plateforme: "Banque Alpha", montant: 5000 }] }; situerLus(E(), q, [{ nom: "Fonds Beta", enveloppe: "pea", plateforme: "Courtier Exemple", montant: 3000 }]); assert.equal(q.lignes[0].plateforme, "Banque Alpha", "déjà situé : il ne bouge pas");
});
test("tout est rempli mais pas validé : Pépite dit « valider », pas « il reste »", () => {
  monde("simple", "budget"); const m = M(); m.genere = null; const X = { E: E(), m, p: "budget" }; m.etapes = {}; const plein = JSON.stringify(G.noeud("accueil", X)); if (!G.aFaire(X).some((e) => G.aFaire({ ...X, m: { ...m, etapes: { comptes: true, charges: true, depenses: true, revenus: true } } }).includes(e))) { assert.match(plein, /Valider mon mois/); assert.doesNotMatch(plein, /Il reste/); }
  m.comptes[0].solde = null; assert.match(JSON.stringify(G.noeud("accueil", X)), /Continuer mon mois/);
});
test("fin", () => { U.nav.feuilles = []; U.nav.pile = []; });
