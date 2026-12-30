// Le DCA coché avant de remplir son mois : le solde tapé ensuite fait foi, l'argent versé n'est pas retiré une deuxième fois.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, M } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { faire, nav } = await import("../app/js/ui.js"), { maj, bilanDe } = await import("../app/js/etat.js"); for (const p of ["plan", "etapes", "mois"]) await import(`../app/js/ecrans/${p}.js`);
const el = (value) => ({ value, closest: (q) => (q === ".euro" ? { classList: { toggle() {} } } : null), animate() {} }), fin = () => { nav.feuilles = []; nav.pile = []; };
const depart = async (nom) => { await monde("simple", "patrimoine"); maj(() => { const m = M(); m.genere = null; m.comptes = [m.comptes[0]]; m.comptes[0].solde = null; delete m.comptes[0].soldeLe; m.versements = []; m.charges = []; m.revenus = []; m.depenses = []; m.gel = null; m.matelas = 0; m.plan = { montant: 60000, lignes: [{ id: "l1", nom, montant: 60000, classe: "etf", fait: false }] }; }); };

test("coché puis solde tapé : le solde est celui de la banque", async () => {
  await depart("ETF Exemple"); faire("plan-cocher", { v: "l1" }); if (nav.feuilles.length) fin(); const V = M().versements; assert.equal(V.length, 1); assert.equal(V[0].date, "2026-12-28"); faire("compte-solde", { v: M().comptes[0].id }, el("4200")); assert.equal(M().comptes[0].solde, 420000); assert.equal(M().versements[0].inclus, true); assert.equal(bilanDe(M()).finApres, 420000); fin();
});
test("un ancien versement, sans date, est dedans aussi", async () => { await depart("ETF Exemple"); maj(() => { M().versements = [{ id: "v1", montant: 60000, compte: M().comptes[0].id }]; }); faire("compte-solde", { v: M().comptes[0].id }, el("4200")); assert.equal(bilanDe(M()).finApres, 420000); fin(); });
test("solde tapé puis coché : l'argent sort bien du compte", async () => { await depart("ETF Exemple"); faire("compte-solde", { v: M().comptes[0].id }, el("4200")); faire("plan-cocher", { v: "l1" }); assert.equal(bilanDe(M()).finApres, 360000); fin(); });
