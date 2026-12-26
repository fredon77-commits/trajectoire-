// Ajouter un bien sans se tromper : un montant, le crédit du logement, sa part. Chiffres inventés (essai « d » de l'armée, 26/12/2026).
import test from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; }; // une bulle « Annuler » attend sans fin sans écran
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde: ouvrirMonde, E, propres } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { synthese } = await import("../app/js/calculs/patrimoine.js");
await import("../app/js/ecrans/patrimoine.js"); const { ouvrirNeuf, resteCredit } = await import("../app/js/ecrans/actif.js"), nu = (x) => propres(x).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), feuilleDite = () => nu(nav.feuilles.at(-1)?.vue() || ""), saisirNb = (i, v) => faire(i, {}, { value: v, closest: () => ({ classList: { toggle() {} } }) });
const partir = () => { nav.feuilles = []; nav.pile = []; nav.page = "patrimoine"; nav.p = {}; };
const neuf = (classe, plus = {}) => { ouvrirMonde("vide", "patrimoine"); partir(); E().actifs = []; ouvrirNeuf({ classe, ...plus }); };
test("Bitcoin s’ouvre sur un montant : 300 € restent 300 €", () => {
  neuf("bitcoin"); const f = feuilleDite(); assert.match(f, /Combien ça vaut aujourd’hui/); assert.doesNotMatch(f, /Quantité × prix|Combien j’en ai/); saisirNb("ac-valeur", "300"); faire("ac-ok", {}, {}); assert.equal(E().actifs[0].valeur, 30000); assert.equal(E().actifs[0].quantite, null);
});
test("les parts restent possibles, avec le total écrit en clair", () => {
  neuf("etf"); assert.match(feuilleDite(), /Je préfère donner le nombre de parts et leur prix/); faire("ac-mode", { o: "quantite" }); saisirNb("ac-quantite", "12"); saisirNb("ac-prix", "50"); assert.match(feuilleDite(), /12 × 50 € : ça vaut 600 €/);
  faire("ac-ok", {}, {}); assert.deepEqual([E().actifs[0].quantite, E().actifs[0].prix], [12, 5000]);
});
test("un logement ne s’ajoute pas sans dire s’il reste un crédit", () => {
  neuf("residence"); saisirNb("ac-valeur", "230000"); faire("ac-ok", {}, {}); assert.equal(E().actifs.length, 0);
  faire("ac-credit", { o: "non" }); faire("ac-ok", {}, {}); assert.deepEqual(E().actifs.map((a) => a.valeur), [23000000]);
});
test("avec un crédit, le net est juste dès l’ajout", () => {
  neuf("residence"); saisirNb("ac-valeur", "230000"); faire("ac-credit", { o: "oui" }); saisirNb("ac-du", "91000"); faire("ac-ok", {}, {}); assert.deepEqual(E().actifs.map((a) => [a.classe, a.valeur]), [["residence", 23000000], ["credit-immo", 9100000]]); assert.equal(synthese(E().actifs).net, 13900000);
});
test("le reste d’un crédit se retrouve avec la mensualité et la dernière année, dit comme un maximum", () => {
  assert.equal(resteCredit(74200, 2039, null, "2027-01-04"), 74200 * 155); assert.ok(resteCredit(74200, 2039, 2, "2027-01-04") < 74200 * 155); assert.deepEqual([resteCredit(null, 2039), resteCredit(74200, ""), resteCredit(74200, 2020, null, "2027-01-04"), resteCredit(74200, 2999, null, "2027-01-04")], [null, null, null, null]);
  neuf("residence"); saisirNb("ac-valeur", "230000"); faire("ac-credit", { o: "oui" }); saisirNb("ac-mens", "742"); faire("ac-fin", {}, { value: String(new Date().getFullYear() + 13) }); assert.match(feuilleDite(), /Il reste au plus .* à verser, intérêts compris/); faire("ac-ok", {}, {}); assert.equal(E().actifs[1].mensualite, 74200); assert.ok(E().actifs[1].valeur > 0);
});
test("la moitié d’un logement compte pour la moitié, et le nom le dit", () => {
  neuf("locatif"); saisirNb("ac-valeur", "180000"); faire("ac-part", { o: "50" }); assert.match(feuilleDite(), /Je compte ta part : 90 000 €/); faire("ac-credit", { o: "non" }); faire("ac-ok", {}, {}); assert.equal(E().actifs[0].valeur, 9000000); assert.match(E().actifs[0].nom, /\(ma moitié\)$/);
  neuf("locatif"); saisirNb("ac-valeur", "100000"); faire("ac-part", { o: "autre" }); faire("ac-credit", { o: "non" }); faire("ac-ok", {}, {}); assert.equal(E().actifs.length, 0, "la part manque"); saisirNb("ac-pour", "30"); faire("ac-ok", {}, {}); assert.equal(E().actifs[0].valeur, 3000000);
});
test("une date d’achat de l’an 115 est refusée", () => {
  neuf("livret-bancaire"); saisirNb("ac-valeur", "100"); faire("ac-depuis", {}, { value: "0115-03-02" }); faire("ac-ok", {}, {}); assert.equal(E().actifs.length, 0);
});
test("le détail reste facultatif et replié", () => {
  neuf("assurance-vie"); assert.doesNotMatch(feuilleDite(), /Ce que j’ai versé/); faire("ac-plus", {}); assert.match(feuilleDite(), /Ce que j’ai versé.*Ouverte le/); assert.doesNotMatch(feuilleDite(), /Ce que ça m’a coûté|Acheté le/); assert.match(feuilleDite(), /Banque ou plateforme/);
});
