// Après un relevé : le solde du compte est celui du relevé, et chaque dépense se voit dans son poste. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, E, M, propres, CLE } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { importer } = await import("../app/js/ecrans/importer.js"), { mois } = await import("../app/js/ecrans/mois.js");
const { remplir, soldeSuivi, classer } = await import("../app/js/calculs/classement.js"), { bilan, depense, depenseVue, prevuVu, soldesDuJour, moisSuivant } = await import("../app/js/calculs/budget.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), jours = new Date().getDate(), le = (n) => `${CLE}-${String(n).padStart(2, "0")}`;
const base = (o = {}) => ({ cle: "2026-12", genere: 1, comptes: [{ id: "a", nom: "Un", solde: 26140, soldeLe: "2026-12-26" }, { id: "b", nom: "Deux", solde: 50000, soldeLe: "2026-12-26" }], revenus: [], charges: [], versements: [], depenses: [{ id: "c", nom: "Courses", budget: 4000, compte: "a", ops: [] }, { id: "z", nom: "Beauté", budget: 0, compte: "a", ops: [] }, { id: "x", nom: "Autres dépenses", budget: 0, compte: "a", ops: [], fin: true }], etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, partiel: "2026-12-26", ...o });
const op = (id, date, libelle, montant, m) => classer([{ id, sig: `s-${id}`, date, libelle, montant, compte: "a" }], { postes: m.depenses, charges: m.charges, revenus: m.revenus, comptes: m.comptes })[0], releve = (m, solde, date, L, plus = {}) => remplir(m, { releves: [{ compte: "a", solde, date, paires: new Map(), ops: L.map((x) => op(...x, m)), ...plus }], epargne: true, aujourdhui: "2026-12-26" }).mois;

test("le solde du relevé remplace celui noté à la main, même si sa dernière ligne date de quelques jours avant", () => {
  const m = releve(base(), 14520, "2026-12-23", [["1", "2026-12-16", "CARTE CARREFOUR MARKET", -1600]]), c = m.comptes[0]; assert.deepEqual([c.solde, c.soldeLe], [14520, "2026-12-26"], "le solde du relevé, tenu pour vrai au jour noté"); assert.equal(m.comptes[1].solde, 50000, "l’autre compte ne bouge pas");
  assert.equal(soldesDuJour(m).a, 14520, "ce que l’écran montre aujourd’hui est le chiffre du relevé");
});
test("un relevé trop vieux garde le solde noté, et la personne peut dire l’inverse dans les deux sens", () => {
  const L = [["1", "2026-12-08", "CARTE CARREFOUR MARKET", -1600]]; assert.equal(releve(base(), 14520, "2026-12-08", L).comptes[0].solde, 26140); assert.equal(releve(base(), 14520, "2026-12-08", L, { choix: "releve" }).comptes[0].solde, 14520); assert.equal(releve(base(), 14520, "2026-12-23", L, { choix: "mien" }).comptes[0].solde, 26140);
  assert.deepEqual(soldeSuivi({ solde: null }, { solde: 5, date: "2026-12-01" }), { solde: 5, date: "2026-12-01", conflit: false, prend: true }); assert.equal(soldeSuivi({ solde: 5, soldeLe: "2026-12-26" }, { solde: 5, date: "2026-12-24" }).conflit, false, "le même chiffre : rien à demander"); assert.equal(soldeSuivi({ solde: 5, soldeLe: "2026-12-26" }, { solde: null }).solde, null);
});
test("une dépense d’avant le jour où les budgets ont été remplis se voit : 16 € sur 16 €, sans changer le reste ni la fin de mois", () => {
  const m0 = base(), m = releve(m0, null, null, [["1", "2026-12-16", "CARTE COIFFEUR EXEMPLE", -1600], ["2", "2026-12-12", "CARTE CARREFOUR MARKET", -3000]]), vus = m.depenses.flatMap((d) => (d.ops || []).map((o) => [d, o])); assert.equal(vus.length, 2); assert.ok(vus.every(([, o]) => o.avant && o.inclus));
  const d = vus.find(([, o]) => o.montant === 1600)[0], c = m.depenses.find((x) => x.id === "c"); assert.deepEqual([depenseVue(d), prevuVu(d)], [1600, 1600]); assert.deepEqual([depense(c), depenseVue(c), prevuVu(c)], [0, 3000, 7000], "30 € déjà partis, 40 € encore prévus"); assert.equal(bilan(m).finApres, bilan(m0).finApres); const b = bilan(m); assert.deepEqual([b.depense, b.budgets], [4600, 8600]);
});
test("un poste à 0 € où le relevé range une dépense suit ce qui est dépensé, pour ce mois seulement ; une dépense notée à la main reste « pas prévue »", () => {
  const m0 = base({ partiel: undefined }), m = releve(m0, null, null, [["1", "2026-12-16", "CARTE COIFFEUR EXEMPLE", -1600]]), d = m.depenses.find((x) => (x.ops || []).length); assert.deepEqual([depenseVue(d), prevuVu(d)], [1600, 1600]); assert.equal(moisSuivant(m, "2027-01").depenses.find((x) => x.nom === d.nom)?.budget ?? 0, d.leger ? 0 : 1600);
  const n = releve(m, null, null, [["3", "2026-12-18", "CARTE COIFFEUR EXEMPLE", -900]]), e = n.depenses.find((x) => x.id === d.id); assert.equal(depenseVue(e), 2500); if (d.leger) assert.equal(prevuVu(e), 2500, "un deuxième relevé suit aussi");
});
test("à l’écran : la dépense dans son poste, le solde d’aujourd’hui compte par compte, la fin de mois dessous", { skip: jours < 3 }, () => {
  monde("simple", "patrimoine"); const m = M(); m.partiel = le(jours); m.comptes = [{ id: "a", nom: "Un", solde: 14520, soldeLe: le(jours) }, { id: "b", nom: "Deux", solde: 30000, soldeLe: le(jours) }]; m.depenses = [{ id: "z", nom: "Beauté", icone: "scissors", budget: 0, compte: "a", ops: [{ id: "o", montant: 1600, date: le(1), note: "Salon Exemple", avant: true, inclus: true, sig: "s" }] }, { id: "c", nom: "Courses", icone: "cart", budget: 4000, compte: "a", ops: [] }]; m.charges = []; m.revenus = []; m.versements = []; m.gel = null; m.genere = Date.now(); m.matelas = 0;
  nav.page = "mois"; nav.feuilles = []; const t = nu(mois()); assert.match(t, /Beauté reste 0 € 16 € dépensés sur 16 €/); assert.match(t, /Compte par compte aujourd’hui/); assert.match(t, /Un fin de mois : [\d ,]+ €.*? 145,20 €/); assert.match(t, /Mes dépenses 16 € dépensés sur 56 €/);
  faire("env", { v: "z" }); const f = nu(nav.feuilles.at(-1).vue()); assert.match(f, /0 € encore disponibles 16 € dépensés sur 16 €/); assert.match(f, /Salon Exemple 1.*déjà dans ton solde 16 €/); assert.doesNotMatch(f, /d’avant/); nav.feuilles = [];
});
