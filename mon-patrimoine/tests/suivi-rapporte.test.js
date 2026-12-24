// Ce que mon argent me rapporte : revenus notés mois par mois, intérêts des livrets estimés. Montants inventés, calculs refaits à la main.
import test from "node:test"; import assert from "node:assert/strict";
import { rapporte, duMois, anneesDe, parGenre, tauxDe } from "../app/js/calculs/rapporte.js"; import { positions } from "../app/js/calculs/performance.js"; import { PLACEMENTS } from "../app/js/contenu/taux.js";
const a = (id, classe, valeur, o = {}) => ({ id, classe, nom: id, valeur, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...o }), rev = (d, montant, id = d) => ({ id, d, t: "revenu", montant }), P = (...actifs) => positions({ personnes: [{ id: "p1", nom: "Moi" }], actifs }, { vue: "biens" }), J = "2026-12-24", taux = (id) => PLACEMENTS.find((p) => p.id === id).taux;

test("loyers et dividendes, dans leur mois et par ligne", () => {
  const L = P(a("studio", "locatif", 9800000, { ops: [rev("2026-01-05", 52000), rev("2026-02-05", 52000), rev("2025-12-05", 50000)] }), a("etf", "etf", 0, { quantite: 10, prix: 5000, enveloppe: "pea", ops: [{ id: "x", d: "2025-01-01", t: "achat", q: 10, prix: 4000, montant: 40000 }, rev("2026-02-12", 1234)] })), r = rapporte(L, 2026, J);
  assert.equal(r.note, 105234); assert.equal(r.estime, 0); assert.deepEqual(r.mois.slice(0, 3).map((m) => m.note), [52000, 53234, 0]); assert.deepEqual(r.sources.map((s) => [s.nom, s.genre, s.total]), [["studio", "Loyers", 104000], ["etf", "Dividendes", 1234]]); assert.equal(r.avant, 50000); assert.equal(r.parMois, Math.round(105234 / 12)); assert.deepEqual(anneesDe(L, 2026), [2026, 2025]); assert.equal(rapporte(L, 2025, J).note, 50000); assert.deepEqual(duMois(r, 1).map((x) => x.montant), [52000, 1234]); assert.deepEqual(parGenre(r).map((g) => g.genre), ["Loyers", "Dividendes"]);
});
test("un livret : estimation au 31 décembre, remplacée par les vrais intérêts", () => {
  const r = rapporte(P(a("l", "livret-a", 1000000)), 2026, J), attendu = Math.round(1000000 * taux("livret-a") / 100); assert.equal(r.note, 0); assert.equal(r.estime, attendu); assert.equal(r.mois[11].estime, attendu); assert.equal(r.sources[0].taux.sien, false); assert.equal(duMois(r, 11)[0].o, null);
  const v = rapporte(P(a("l", "livret-a", 1000000, { ops: [rev("2026-01-02", 16000)] })), 2026, J); assert.equal(v.estime, 0); assert.equal(v.note, 16000); assert.equal(rapporte(P(a("l", "livret-a", 1000000)), 2025, J).total, 0, "une année passée ne s’invente pas");
});
test("ouvert en cours d’année : une partie de l’année seulement", () => { const r = rapporte(P(a("l", "ldds", 1000000, { depuis: "2026-07-02", cout: 1000000 })), 2026, J); assert.equal(r.estime, Math.round(1000000 * taux("ldds") / 100 * 183 / 365)); });
test("taux inconnu : à compléter, jamais deviné ; le taux de la personne passe d’abord", () => {
  const r = rapporte(P(a("b", "livret-bancaire", 500000), a("pel", "pel", 500000), a("cc", "compte-courant", 500000), a("vide", "livret-a", 0)), 2026, J); assert.deepEqual(r.inconnus.map((p) => p.id), ["b", "pel"]); assert.equal(r.total, 0);
  const s = rapporte(P(a("b", "livret-bancaire", 500000, { taux: 1.2 }), a("l", "livret-jeune", 100000, { taux: 3 })), 2026, J); assert.equal(s.estime, 6000 + 3000); assert.equal(s.inconnus.length, 0); assert.equal(tauxDe(P(a("b", "livret-bancaire", 1, { taux: 90 }))[0]), null); assert.equal(tauxDe(P(a("n", "pel", 100, { depuis: "2026-03-01" }))[0]).taux, taux("pel"));
});
test("rien, mouvements sans date ou négatifs, très grands montants", () => {
  assert.equal(rapporte([], 2026, J).total, 0); assert.deepEqual(anneesDe([], 2026), [2026]); const r = rapporte(P(a("m", "locatif", 1, { ops: [rev(null, 500), rev("2026-05-05", -300), rev("2026-06-06", 99999999900)] })), 2026, J); assert.equal(r.note, 99999999900); assert.ok(Number.isSafeInteger(r.total));
});
test("la comparaison avec l’an dernier s’arrête à la même date", () => { const L = P(a("s", "locatif", 1, { ops: [rev("2025-03-01", 100), rev("2025-11-01", 1000), rev("2026-03-01", 150)] })); assert.equal(rapporte(L, 2026, "2026-04-10").avant, 100); assert.equal(rapporte(L, 2026, J).avant, 1100); assert.equal(rapporte(L, 2026, "2026-04-10").parMois, Math.round(150 / 4)); });
