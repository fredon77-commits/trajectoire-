// Le cadenas du DCA : un montant gelé ne bouge plus, pour ce mois-ci seulement ou pour ce mois et les suivants. Un support, ou tout un portefeuille. Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { monde, E, M, propres } from "./pepite-aide.js"; import { reporterPlan, moisVide } from "../app/js/calculs/budget.js"; import { gelDe, repartir, ecart } from "../app/js/calculs/repartition.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.document.querySelector ??= () => null; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0).unref?.();
const Plan = await import("../app/js/ecrans/plan.js"), { nav, faire } = await import("../app/js/ui.js"); await import("../app/js/ecrans/dca-pf.js"); await import("../app/js/ecrans/dca-gel.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/[\s\u202f\u00a0]+/g, " ").trim(), page = () => nu(Plan.plan()), fiche = () => nu(nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || ""), el = (value = "") => ({ value, closest: () => ({ classList: { toggle() {} } }) });
const l = (id, montant, x = {}) => ({ id, nom: `Fonds ${id}`, enveloppe: "assurance-vie", plateforme: "Assureur Exemple", montant, fait: false, actif: null, ...x }), or = (montant, x = {}) => l("or", montant, { nom: "Or Exemple", enveloppe: "metaux", plateforme: "Comptoir Exemple", ...x }), libre = (montant, x = {}) => l("etf", montant, { nom: "ETF Exemple", enveloppe: "cto", plateforme: "Courtier Exemple", ...x });
const plan = (L, x = {}) => ({ rythme: "mois", ecrit: true, perso: true, montant: L.reduce((t, y) => t + y.montant, 0), lignes: L, valide: false, pas: 2, ...x }), cle = { av: "2026-11", ap: "2027-01" };
// Novembre : un contrat de trois fonds à 200 €, de l'or à 100 €, un ETF à 300 €. Décembre monte à 738 € : tout a suivi le total. Janvier est déjà prêt.
const poser = () => {
  monde("riche", "patrimoine"); E().actifs = []; const N = [l("a", 10000, { fait: true }), l("b", 6000, { fait: true }), l("c", 4000, { fait: true }), or(10000, { fait: true }), libre(30000, { fait: true })], m = M(); m.versements = []; E().mois[cle.av] = { ...moisVide(cle.av), plan: plan(N, { valide: true }) };
  m.plan = repartir({ ...reporterPlan(E().mois[cle.av].plan, cle.av, m.cle), ecrit: true, perso: true, pas: 2 }, 73800); E().mois[cle.ap] = { ...moisVide(cle.ap), plan: { ...reporterPlan(m.plan, m.cle, cle.ap), ecrit: true, perso: true, pas: 2 } }; nav.feuilles = []; nav.pile = []; nav.page = "dca"; nav.p = {};
};
const M2 = () => E().mois[cle.ap].plan, L = (r, p = M().plan) => p.lignes.find((y) => y.id.startsWith(`${r}-`)), eu = (...R) => R.map((r) => L(r).montant), contrat = () => Plan.sesLieux(M().plan).find((g) => g.enveloppe === "assurance-vie").cle;

test("un contrat gelé à son montant d'avant : chaque support retrouve le sien, et plus rien ne le bouge, ce mois-ci ni les suivants", () => {
  poser(); assert.equal(eu("a", "b", "c").reduce((t, x) => t + x, 0), 24600, "le total avait grossi avec le DCA"); assert.match(page(), /Le cadenas gèle un montant/); assert.match(Plan.plan(), /data-a="dca-geler" data-v="[^"]+" data-pf="1"/);
  faire("dca-geler", { v: contrat(), pf: "1" }); assert.match(fiche(), /Geler « Assurance vie, Assureur Exemple »/); assert.match(fiche(), /Comme en novembre, 200 €/); faire("dca-gel-avant", { v: "20000" }); assert.match(fiche(), /Chaque support reprend son montant de novembre/); assert.match(fiche(), /Ce mois-ci et les suivants 200 € tous les mois, sans rien refaire/); faire("dca-geler-ok", { o: "tous" }, el());
  assert.deepEqual(eu("a", "b", "c"), [10000, 6000, 4000]); assert.equal(M().plan.montant, 73800, "le DCA choisi ne change pas"); assert.equal(ecart(M().plan), 4600); assert.deepEqual(["a", "b", "c"].map((r) => [L(r, M2()).montant, gelDe(L(r, M2()))]), [[10000, "tous"], [6000, "tous"], [4000, "tous"]], "janvier, déjà prêt, suit");
  assert.match(page(), /200 € gelés, 538 € à répartir librement/); assert.match(page(), /3 supports, gelés tous les mois/); faire("plan-ajuster", {}, el()); assert.equal(ecart(M().plan), 0); assert.deepEqual(eu("a", "b", "c"), [10000, 6000, 4000]);
  for (const v of ["500", "1200"]) { faire("dca-degeler"); faire("plan-libre-montant", {}, el(v)); faire("plan-libre", {}, null); assert.deepEqual(eu("a", "b", "c"), [10000, 6000, 4000], v); assert.equal(ecart(M().plan), 0, v); }
  const q = reporterPlan(M2(), cle.ap, "2027-02"); assert.deepEqual(["a", "b", "c"].map((r) => [L(r, q).montant, gelDe(L(r, q))]), [[10000, "tous"], [6000, "tous"], [4000, "tous"]], "février le reprend tout seul");
});
test("un autre montant pour le portefeuille garde les proportions de ses supports, au centime près", () => {
  poser(); faire("dca-geler", { v: contrat(), pf: "1" }); faire("dca-gel-montant", {}, el("100")); assert.match(fiche(), /Partagé entre ses 3 supports/); faire("dca-geler-ok", { o: "ici" }, el()); assert.equal(eu("a", "b", "c").reduce((t, x) => t + x, 0), 10000); assert.ok(L("a").montant > L("b").montant && L("b").montant > L("c").montant); assert.deepEqual(["a", "b", "c"].map((r) => gelDe(L(r))), ["ici", "ici", "ici"]);
  assert.deepEqual(["a", "b", "c"].map((r) => gelDe(L(r, M2()))), ["", "", ""]); assert.equal(["a", "b", "c"].reduce((t, r) => t + L(r, M2()).montant, 0), 24600, "janvier garde ce qu’il avait");
});
test("« ce mois-ci seulement » : 40 € en décembre, et le montant d'avant revient en janvier, libre", () => {
  poser(); const avant = L("or").montant; faire("plan-ligne-montant", { v: L("or").id }, el("40")); assert.equal(L("or", M2()).montant, 4000, "écrit pour les deux, par défaut"); assert.match(page(), /Geler ce montant tous les mois/); faire("dca-geler", { v: L("or").id }); assert.match(fiche(), /Décembre seulement En janvier, il revient à \d+ €/); faire("dca-geler-ok", { o: "ici" }, el());
  assert.deepEqual([L("or").montant, gelDe(L("or")), L("or", M2()).montant, gelDe(L("or", M2()))], [4000, "ici", avant, ""]); assert.match(page(), /gelé en décembre/i); const q = reporterPlan(M().plan, M().cle, cle.ap); assert.deepEqual([L("or", q).montant, gelDe(L("or", q))], [avant, ""]);
  faire("dca-degeler"); faire("plan-libre-montant", {}, el("900")); faire("plan-libre", {}, null); assert.equal(L("or").montant, 4000);
});
test("gelé d'un toucher sous le montant qu'on vient d'écrire, puis changé, puis dégelé", () => {
  poser(); const id = L("or").id; faire("plan-ligne-montant", { v: id }, el("100")); faire("dca-geler-vite", { v: id }); assert.deepEqual([L("or").montant, gelDe(L("or")), gelDe(L("or", M2()))], [10000, "tous", "tous"]);
  const html = Plan.plan(); assert.doesNotMatch(html, new RegExp(`data-i="plan-ligne-montant" data-v="${id}"`)); assert.ok(html.includes(`class="dca-gel on" data-a="dca-geler" data-v="${id}"`), "fermé, mais toujours à portée");
  faire("dca-geler", { v: id }); assert.match(fiche(), /« [^»]+ » est gelé 100 €, gelé tous les mois/); faire("dca-gel-montant", {}, el("120")); faire("dca-geler-ok", { o: "tous" }, el()); assert.deepEqual([L("or").montant, L("or", M2()).montant, gelDe(L("or"))], [12000, 12000, "tous"]);
  faire("bulle-annuler"); assert.equal(L("or").montant, 10000); faire("dca-geler", { v: id }); faire("dca-geler-ok", { o: "" }, el()); assert.deepEqual([gelDe(L("or")), gelDe(L("or", M2())), L("or").montant], ["", "", 10000]); assert.ok(Plan.plan().includes(`data-v="${id}"`));
});
test("des montants gelés plus grands que le DCA : le site le dit, et ne touche à rien", () => {
  poser(); faire("dca-geler", { v: L("or").id }); faire("dca-gel-montant", {}, el("600")); faire("dca-geler-ok", { o: "tous" }, el()); faire("dca-degeler"); faire("plan-libre-montant", {}, el("500")); assert.match(page(), /Tes montants gelés font 600 €, plus que ce DCA/); faire("plan-libre", {}, null); assert.equal(L("or").montant, 60000); faire("plan-ajuster", {}, { ...el(), classList: { add() {}, remove() {} } }); assert.equal(L("or").montant, 60000);
  faire("dca-geler", { v: L("or").id }); faire("dca-gel-montant", {}, el("")); faire("dca-geler-ok", { o: "tous" }, { ...el(), classList: { add() {}, remove() {} } }); assert.equal(L("or").montant, 60000, "sans montant, rien ne change");
});
test("un support mis à 0 € ce mois-ci revient avec « comme le mois dernier », et un support à 0 € n'est jamais gelé", () => {
  poser(); faire("plan-ligne-montant", { v: L("c").id }, el("0")); faire("dca-geler", { v: contrat(), pf: "1" }); assert.match(fiche(), /Partagé entre ses 2 supports/); assert.match(fiche(), /Comme en novembre, 200 €/); faire("dca-geler-ok", { o: "ici" }, el()); assert.equal(gelDe(L("c")), ""); assert.equal(gelDe(L("a")), "ici");
  faire("dca-geler", { v: contrat(), pf: "1" }); faire("dca-gel-avant", { v: "20000" }); faire("dca-geler-ok", { o: "tous" }, el()); assert.deepEqual(eu("a", "b", "c"), [10000, 6000, 4000]); assert.equal(gelDe(L("c")), "tous");
});
test("le cadenas tient après un rechargement, et une lecture par l'IA qui remplace le montant le garde", async () => {
  poser(); faire("dca-geler", { v: L("or").id }); faire("dca-gel-montant", {}, el("100")); faire("dca-geler-ok", { o: "ici" }, el()); const Et = await import("../app/js/etat.js"), r = Et.relire(JSON.parse(JSON.stringify(E()))), y = r.mois[r.courant].plan.lignes.find((x) => x.id.startsWith("or-")); assert.deepEqual([y.montant, gelDe(y)], [10000, "ici"]);
  const { ecrire } = await import("../app/js/calculs/dca.js"), p = ecrire(M().plan, [{ id: L("or").id, montant: 8000 }], { id: Et.id, E: E() }), z = p.lignes.find((x) => x.id.startsWith("or-")); assert.deepEqual([z.montant, gelDe(z)], [8000, "ici"]);
});
