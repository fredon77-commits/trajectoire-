// Le détail des dépenses préparé pour le propriétaire de la page d'essai (outils/beta/detail.js). Commerçants, dates et sommes sont inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, monde, propres } from "./pepite-aide.js";
import { bilanDe, maj } from "../app/js/etat.js";
import { depenseVue, mettreMois, prevuVu, resteDe } from "../app/js/calculs/budget.js";
import { classer, dejaImportees, signer } from "../app/js/calculs/classement.js";
const { lireDetail, versionDe, budgetsAutres, compteDe, inconnues, poserDetail, brancherDetail, proposerDetail, mettre, etatDetail: S } = await import("../outils/beta/detail.js"), { nav } = await import("../app/js/ui.js"), { CONDITIONS } = await import("../app/js/contenu/risque.js");
const J = (n) => `${M().cle}-${String(n).padStart(2, "0")}`, x = (j, montant, libelle, rubrique) => ({ date: J(j), montant, libelle, rubrique });
const op = (id, j, montant, compte, libelle, plus = {}) => ({ id, montant, compte, note: libelle, date: J(j), inclus: true, avant: true, sig: `${J(j)}|-${montant}|${libelle}`, ...plus });
const doc = () => ({ mois: M().cle, au: J(22), groupes: [
  { nom: "Alix", lignes: [x(3, 4100, "KIOSQUE VERT", "courses"), x(9, 6200, "RELAIS DU LAC", "transport"), x(12, 1500, "SALON BLEU", "loisirs"), x(20, 700, "BOX 14", "divers")] },
  { nom: "Noa", lignes: [x(2, 9900, "KIOSQUE VERT", "courses"), x(11, 8000, "KIOSQUE VERT", "courses"), x(15, 2600, "CHEZ PAMPA", "resto")] }], budgets: { courses: 30000, resto: 5000 } });
// Un mois rempli vers le 24, où le relevé n'a été lu qu'en partie et mal rangé.
function fausse() {
  monde("couple"); const m = M(), [a, b] = m.comptes; for (const c of m.comptes) c.soldeLe = J(24); m.partiel = J(24); m.genere ||= Date.now();
  m.depenses = [mettreMois({ id: "d1", nom: "Courses", icone: "shopping-cart", budget: 0, compte: a.id, comptes: [a.id, b.id], parts: { [a.id]: 1, [b.id]: 1 }, ops: [op("o1", 3, 4100, a.id, "KIOSQUE VERT"), op("o2", 9, 6200, a.id, "RELAIS DU LAC")] }, 40000),
    { id: "d2", nom: "Restaurant", icone: "utensils", budget: 6000, compte: b.id, ops: [] }, { id: "d3", nom: "Transport", icone: "train-front", budget: 0, compte: a.id, ops: [] }, { id: "d4", nom: "Beauté", icone: "scissors", budget: 0, compte: a.id, ops: [op("o3", 12, 1500, a.id, "SALON BLEU")] },
    { id: "d5", nom: "Autres dépenses", icone: "package", budget: 0, compte: a.id, fin: true, ops: [op("o4", 15, 2600, b.id, "CHEZ PAMPA"), { id: "o5", montant: 900, compte: a.id, note: "Brocante", date: J(8), inclus: true, avant: true }, op("o6", 25, 3300, b.id, "RELAIS DU LAC", { avant: undefined })] }];
  return { m, a: a.id, b: b.id };
}
const poste = (m, nom) => m.depenses.find((d) => d.nom === nom), vus = (m) => Object.fromEntries(m.depenses.filter((d) => depenseVue(d)).map((d) => [d.nom, depenseVue(d)]));
test("ce qui vient de la base est relu ligne par ligne", () => {
  monde("couple"); assert.equal(lireDetail(null), null); assert.equal(lireDetail({ mois: "2026-13x" }), null); assert.equal(lireDetail({ mois: M().cle, au: J(22), groupes: [{ nom: "A", lignes: [] }] }), null);
  const D = lireDetail({ ...doc(), groupes: [{ nom: "A", lignes: [x(2, 100, " Kiosque ", "courses"), x(2, -5, "K", "courses"), x(23, 5, "trop tard", "courses"), x(2, 1.5, "K", "courses"), x(4, 300, "K", "constructor"), null] }], budgets: { courses: 100, inconnu: 5, resto: "x" } });
  assert.deepEqual(D.groupes[0].lignes, [{ date: J(2), montant: 100, libelle: "Kiosque", rubrique: "courses" }, { date: J(4), montant: 300, libelle: "K", rubrique: "divers" }]); assert.deepEqual(D.budgets, { courses: 100 });
});
test("le détail remplace les lignes de relevé, garde les budgets, et chaque compte a les siennes", () => {
  const { m, a, b } = fausse(), D = lireDetail(doc()), avant = bilanDe(m).finApres, soldes = JSON.stringify(m.comptes), ch = JSON.stringify([m.charges, m.revenus]); assert.deepEqual(D.groupes.map((g) => compteDe(g, m, E())), [a, b]);
  assert.deepEqual(inconnues(m, D, [a, b]).map((y) => [y.nom, y.main]), [["Brocante", true]]);
  maj(() => poserDetail(E().mois, D, { comptes: [a, b], garde: new Set(["o5"]) })); const n = M();
  assert.deepEqual(vus(n), { Courses: 22000, Restaurant: 2600, "Autres dépenses": 1600, Transport: 9500, "Loisirs et sorties": 1500 });
  assert.equal(depenseVue(poste(n, "Courses")), 4100 + 9900 + 8000); assert.equal(prevuVu(poste(n, "Courses")), 40000, "son budget du mois ne bouge pas"); assert.equal(resteDe(poste(n, "Courses")), 18000);
  assert.equal(depenseVue(poste(n, "Restaurant")), 2600); assert.equal(resteDe(poste(n, "Restaurant")), 6000, "ce qu'il voulait encore dépenser reste"); assert.equal(depenseVue(poste(n, "Loisirs et sorties")), 1500); assert.equal(depenseVue(poste(n, "Autres dépenses")), 700 + 900);
  assert.equal(poste(n, "Transport") ? depenseVue(poste(n, "Transport")) : 0, 6200 + 3300, "la ligne d'après le 22 suit la même règle"); assert.ok(!poste(n, "Beauté"), "un poste vidé, sans budget, s'en va");
  assert.equal(JSON.stringify(n.comptes), soldes); assert.equal(JSON.stringify([n.charges, n.revenus]), ch); assert.equal(bilanDe(n).finApres, avant + (40000 - 4100 - 6200) - 18000, "seul le reste des courses change");
  assert.equal(poste(n, "Courses").ops.filter((o) => o.compte === b).length, 2);
});
test("ses budgets : proposés là où il n'en a pas fixé, jamais par-dessus le sien", () => {
  const { m, a, b } = fausse(), D = lireDetail(doc()); assert.deepEqual(budgetsAutres(m, D).map((y) => [y.r, y.v, y.sien, y.dit]), [["courses", 30000, 40000, true], ["resto", 5000, 6000, false]]); maj(() => poserDetail(E().mois, D, { comptes: [a, b], budgets: new Set(["courses", "resto"]) })); const n = M(); assert.equal(prevuVu(poste(n, "Courses")), 30000); assert.equal(resteDe(poste(n, "Courses")), 8000); assert.equal(prevuVu(poste(n, "Restaurant")), 5000); assert.equal(resteDe(poste(n, "Restaurant")), 2400);
});
test("le même relevé importé plus tard ne double rien, et ses commerçants vont au bon endroit", async () => {
  const { a, b } = fausse(); globalThis.claude = { use: async () => ({ doc: () => ({ get: async () => ({ exists: true, data: doc }) }) }) }; assert.equal(await brancherDetail(), true); Object.assign(S, { garde: null, comptes: {}, budgets: null, vue: false }); mettre(); const m = M();
  const O = signer(doc().groupes[1].lignes.map((y, i) => ({ id: `n${i}`, date: y.date, montant: -y.montant, libelle: `CARTE ${y.libelle}` }))); assert.equal(dejaImportees(m, O, b).size, 3);
  const [k, l] = classer([{ id: "z", date: J(26), montant: -1234, libelle: "KIOSQUE VERT" }, { id: "y", date: J(26), montant: -900, libelle: "SALON BLEU" }], { postes: m.depenses, appris: E().appris }); assert.deepEqual([k.poste, l.poste], [poste(m, "Courses").id, poste(m, "Loisirs et sorties").id]); assert.ok(a);
});
test("la feuille s'ouvre une fois, montre avant et après, et ne revient plus une fois répondu", async () => {
  fausse(); globalThis.claude = { use: async () => ({ doc: () => ({ get: async () => ({ exists: true, data: doc }) }) }) }; await brancherDetail(); Object.assign(S, { garde: null, comptes: {}, budgets: null, vue: false }); nav.feuilles = []; nav.page = "mois"; document.documentElement.hasAttribute ??= () => false; Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  E().accord = { version: CONDITIONS.version ?? CONDITIONS, date: J(1) }; assert.equal(proposerDetail(), true); const t = propres(nav.feuilles.at(-1).vue()); assert.match(t, /7 dépenses/); assert.match(t, /<s>103 €<\/s> 220 €/); assert.match(t, /Garder « Brocante »/); assert.match(t, /du 1er au 22/); nav.feuilles = []; assert.equal(proposerDetail(), false, "une fois par visite");
  mettre(); assert.equal(E().vus.detail[M().cle], versionDe(S.D)); S.vue = false; nav.feuilles = []; assert.equal(proposerDetail(), false);
  globalThis.claude = { use: async () => null }; assert.equal(await brancherDetail(), false); delete globalThis.claude; assert.equal(await brancherDetail(), false);
});
