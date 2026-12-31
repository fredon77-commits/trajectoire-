import test from "node:test";
import assert from "node:assert/strict";
import { compteur, verifier, noter, modifier, supprimer, jumelle, marquer, tableau, SEUIL } from "../app/js/calculs/fiscal-crypto.js";
import { ajouterOp, modifierOp, relireActif, relireCessions, accorder, etatDe } from "../app/js/calculs/mouvements.js";

const JOUR = "2026-12-24", C = (montant, x = {}) => ({ id: `c${montant}`, d: "2026-05-10", contre: "euros", montant, statut: "fait", nom: "", plateforme: "Bourse A", ...x }), E = (cessions = [], actifs = [], personnes = [{ id: "p1" }]) => ({ personnes, actifs, cessions }), cpt = (e, o = {}) => compteur(e, { jour: JOUR, ...o });
const btc = (ops, x = {}) => ({ id: "b", classe: "bitcoin", nom: "Bitcoin", quantite: 1, prix: 5000000, maj: JOUR, ops, ...x }), achat = (d, q, montant, x = {}) => ({ id: `a${d}`, d, t: "achat", q, prix: montant / q, montant, ...x }), vente = (d, q, montant, x = {}) => ({ id: `v${d}`, d, t: "vente", q, prix: montant / q, montant, ...x });

test("le seuil : 304,99, 305 pile, 305,01", () => {
  assert.equal(SEUIL, 30500); const f = (m) => { const r = cpt(E([C(m)])); return [r.total, r.reste, r.etat]; };
  assert.deepEqual(f(30499), [30499, 1, "proche"]); assert.deepEqual(f(30500), [30500, 0, "proche"]); assert.deepEqual(f(30501), [30501, -1, "depasse"]); assert.deepEqual(f(24399), [24399, 6101, "tranquille"]); assert.deepEqual(f(24400), [24400, 6100, "proche"]);
  assert.equal(cpt(E([C(30500)])).estimation, null); assert.ok(cpt(E([C(30501)])).part > 100); const v = cpt(E()); assert.deepEqual([v.total, v.part, v.etat, v.liste.length, v.annees], [0, 0, "tranquille", 0, [2026]]);
});
test("chaque année repart de zéro", () => {
  const e = E([C(20000, { id: "1", d: "2025-12-31" }), C(20000, { id: "2", d: "2026-01-01" })]); assert.equal(cpt(e).total, 20000); assert.equal(cpt(e, { annee: 2025 }).total, 20000); assert.equal(cpt(e, { annee: 2024 }).total, 0); assert.deepEqual(cpt(e).annees, [2026, 2025]); assert.deepEqual(compteur(e, { jour: "2027-02-01" }).annees, [2027, 2026, 2025]); assert.equal(compteur(e, { jour: "2027-02-01" }).total, 0);
});
test("un échange ne compte pas, même contre un stablecoin ; un paiement et une vente en euros comptent", () => {
  const e = E([C(50000, { id: "1", contre: "echange" }), C(10000, { id: "2", contre: "paiement" })], [btc([achat("2025-01-01", 2, 100000), vente("2026-02-01", 0.5, 90000, { contre: "echange" }), vente("2026-03-01", 0.1, 5000), vente("2026-03-02", 0.1, 4000, { contre: "paiement" }), vente("2026-03-03", 0.1, 7000, { contre: "non" })]), { id: "s", classe: "stablecoin", nom: "Stable", quantite: 1, prix: 100, ops: [achat("2025-01-01", 100, 10000), vente("2026-04-01", 10, 1000)] }, { id: "x", classe: "etf", nom: "ETF", quantite: 1, prix: 1, ops: [achat("2025-01-01", 2, 200), vente("2026-04-01", 1, 99900)] }]), r = cpt(e);
  assert.equal(r.total, 10000 + 5000 + 4000 + 1000); assert.equal(r.liste.filter((c) => c.compte).length, 4); assert.equal(r.liste.length, 7); assert.equal(r.liste[0].d, "2026-05-10");
});
test("couple : un seul total pour le foyer, ou chacun le sien", () => {
  const e = E([C(20000, { id: "1", qui: "p2" })], [btc([achat("2025-01-01", 2, 100000), vente("2026-03-01", 0.1, 15000)])], [{ id: "p1" }, { id: "p2" }]); assert.deepEqual([cpt(e).total, cpt(e).etat], [35000, "depasse"]); assert.deepEqual([cpt(e, { qui: "p1" }).total, cpt(e, { qui: "p2" }).total], [15000, 20000]); assert.equal(cpt(e, { qui: "p2" }).etat, "tranquille");
});
test("prévu, à vérifier, quantité baissée sans mouvement : montrés, jamais comptés", () => {
  const a = accorder({ ...btc([achat("2025-01-01", 2, 100000), achat("2025-02-01", 1, 50000)]), quantite: 2.5 }, "2026-06-01"), e = E([C(12000, { id: "1", d: "2026-12-30", statut: "prevu" }), C(null, { id: "2", d: null, annee: 2026, statut: "verif" }), C(7000, { id: "3", statut: "verif" }), C(null, { id: "4" })], [a]), r = cpt(e);
  assert.equal(r.total, 0); assert.equal(r.prevu, 12000); assert.equal(r.aVerifier, 7000 + 25000); assert.equal(r.liste.filter((c) => c.statut === "verif").length, 4); assert.ok(r.liste.every((c) => !c.compte));
  const id = a.ops.find((o) => o.auto).id; assert.ok(marquer(e, "b", id, { contre: "euros" })); assert.equal(cpt(e).total, 25000); marquer(e, "b", id, { contre: "non" }); assert.equal(cpt(e).total, 0); assert.equal(cpt(e).aVerifier, 7000); assert.equal(marquer(e, "b", "rien", { contre: "euros" }), false); assert.equal(etatDe(e.actifs[0]).q, 2.5);
});
test("l'estimation suit la méthode officielle, vente après vente", () => {
  // Acquis 1 000 €. Première vente : 400 € quand tout vaut 2 000 € : part d'achat 200, gain 200. Deuxième : 300 € quand tout vaut 1 600 € : part 800 × 300 / 1 600 = 150, gain 150.
  const e = E([], [btc([achat("2025-01-01", 1, 100000), vente("2026-03-01", 0.2, 40000), vente("2026-06-01", 0.15, 30000)])]), x = cpt(e).estimation; assert.deepEqual(x.manque, []); assert.deepEqual(x.detail.map((d) => [d.gain, d.globale, d.acquisition]), [[20000, 200000, 20000], [15000, 160000, 15000]]); assert.equal(x.gain, 35000); assert.equal(x.impot, 10990);
  // Deux cryptos : le prix de l'autre, le même jour, entre dans la valeur globale.
  const eth = (suivi) => ({ id: "e", classe: "ethereum", nom: "Ether", quantite: 2, prix: 100000, maj: JOUR, suivi, ops: [achat("2025-01-01", 2, 100000)] }), f = E([], [btc([achat("2025-01-01", 1, 100000), vente("2026-03-01", 0.4, 40000)]), eth([["2026-03-01", 50000]])]); assert.deepEqual(cpt(f).estimation.detail, [{ id: "b:v2026-03-01", gain: 0, globale: 200000, acquisition: 40000 }]); assert.equal(cpt(f).estimation.impot, 0);
  const g = E([], [f.actifs[0], eth([["2026-02-01", 50000]])]), y = cpt(g).estimation; assert.equal(y.gain, null); assert.deepEqual(y.manque, [{ quoi: "prix", actif: "e", nom: "Ether", d: "2026-03-01" }]); marquer(g, "b", "v2026-03-01", { globale: 200000 }); assert.equal(cpt(g).estimation.gain, 0);
  const p = E([], [btc([achat("2025-01-01", 1, 100000), vente("2026-03-01", 0.5, 40000)])]); assert.equal(cpt(p).estimation.gain, -10000); assert.equal(cpt(p).estimation.impot, 0);
});
test("il manque une donnée : on dit laquelle, aucun chiffre", () => {
  const v = vente("2026-03-01", 0.5, 60000), m = (e) => { const x = cpt(e).estimation; assert.equal(x.gain, null); assert.equal(x.impot, null); assert.deepEqual(x.detail, []); return x.manque.map((y) => y.quoi); };
  assert.deepEqual(m(E([], [btc([{ id: "i", d: "2025-01-01", t: "achat", q: 1, prix: null, montant: null, initial: true }, v])])), ["cout"]); assert.deepEqual(m(E([C(1000, { d: "2025-04-01" })], [btc([achat("2025-01-01", 1, 100000), v])])), ["suivi"]); assert.deepEqual(m(E([C(40000)])), ["suivi"]);
  assert.ok(m(E([], [btc([achat("2025-01-01", 1, 100000), v]), { id: "e", classe: "ethereum", nom: "Ether", quantite: 1, prix: 1000, prixAchat: 900 }])).includes("date")); assert.ok(m(E([], [btc([achat("2025-01-01", 1, 100000), v]), { id: "e", classe: "ethereum", qui: "p2", nom: "Ether", quantite: 1, prix: 1000, prixAchat: 900, depuis: "2025-01-01", suivi: [["2026-03-01", 1000]] }], [{ id: "p1" }, { id: "p2" }])).includes("plusieurs"));
});
test("deux cessions notées le même jour sont citées toutes les deux", () => {
  const r = cpt(E([C(4250, { nom: "Restaurant" }), C(30000, { nom: "Solana" })])); assert.equal(r.etat, "depasse"); assert.deepEqual(r.estimation.manque.map((x) => x.nom), ["Restaurant", "Solana"]);
});
test("un échange suivi : ce qui est reçu n'est pas un nouvel achat en euros", () => {
  const eth = (x) => ({ id: "e", classe: "ethereum", nom: "Ether", quantite: 1, prix: 60000, maj: JOUR, suivi: [["2026-03-01", 60000]], ops: [achat("2026-02-01", 1, 50000, x)] }), b = btc([achat("2025-01-01", 1, 100000), vente("2026-02-01", 0.5, 50000, { contre: "echange" }), vente("2026-03-01", 0.5, 60000)]);
  assert.deepEqual(cpt(E([], [b, eth()])).estimation.manque.map((x) => x.quoi), ["echange"]); const x = cpt(E([], [b, eth({ contre: "echange" })])).estimation; assert.deepEqual(x.detail.map((d) => [d.globale, d.acquisition, d.gain]), [[120000, 50000, 10000]]);
});
test("noter, corriger, supprimer, repérer un doublon", () => {
  const e = E(undefined, [btc([achat("2025-01-01", 1, 100000), vente("2026-03-01", 0.1, 10000)])]); delete e.cessions; const o = { jour: JOUR };
  assert.equal(noter(e, C(0), o).champ, "montant"); assert.equal(noter(e, C(100, { d: null }), o).champ, "d"); assert.equal(noter(e, C(100, { d: "2027-01-01" }), o).champ, "d"); assert.equal(e.cessions, undefined); assert.ok(noter(e, C(100, { d: "2027-01-01", statut: "prevu" }), o).ok); assert.ok(noter(e, C(5000), o).ok); assert.equal(cpt(e).total, 15000);
  assert.ok(modifier(e, "c5000", { montant: 6000, d: "2025-05-01" }, o).ok); assert.equal(cpt(e, { annee: 2025 }).total, 6000); assert.equal(modifier(e, "c5000", { montant: null }, o).ok, false); assert.equal(modifier(e, "zz", {}, o).ok, false); assert.equal(jumelle(e, C(10100, { id: "n", d: "2026-03-02" })).source, "actif"); assert.equal(jumelle(e, C(10100, { id: "n", d: "2026-03-09" })), null);
  supprimer(e, "c5000"); supprimer(e, "c100"); assert.equal("cessions" in e, false); assert.equal(verifier(C(null, { statut: "verif", d: null, annee: 2026 }), o).ok, true);
});
test("le mouvement garde contre quoi, une sauvegarde abîmée se relit", () => {
  const a = ajouterOp(btc([achat("2025-01-01", 1, 100000)], { maj: "2026-01-01" }), { ...vente("2026-03-01", 0.1, 10000), contre: "paiement", globale: 90000 }, o()).a; function o() { return { jour: JOUR }; } const v = a.ops.at(-1); assert.deepEqual([v.contre, v.globale], ["paiement", 90000]); assert.equal(modifierOp(a, v.id, { contre: "echange" }, o()).a.ops.at(-1).contre, "echange"); assert.equal(relireActif({ ...a, ops: [...a.ops.slice(0, 1), { ...v, contre: "<b>", globale: "x" }] }).ops.at(-1).contre, undefined);
  assert.deepEqual(relireCessions([null, 3, { id: 1, montant: "x", d: "hier", contre: "?", nom: 4 }]), [{ id: "1", d: null, annee: null, contre: "euros", montant: null, statut: "verif", nom: "", plateforme: "" }]); assert.deepEqual(relireCessions("x"), []);
});
test("l'export : une ligne par opération, dans l'ordre", () => { const T = tableau(E([C(12345, { nom: "Deux bières" }), C(100, { d: "2026-01-02", contre: "echange" })]), 2026); assert.equal(T.length, 3); assert.deepEqual(T[1], ["2026-01-02", "", "Bourse A", "Échange contre une autre crypto", "1,00", "Réalisée", "Non"]); assert.equal(T[2][4], "123,45"); assert.equal(T[2][6], "Oui"); });
test("une opération dont la nature n'est pas connue : montrée à part, jamais comptée", () => {
  const e = E([C(20000), C(12000, { id: "x", d: null, annee: 2026, contre: "inconnu", statut: "fait" })]), r = cpt({ ...e, cessions: relireCessions(e.cessions) }); assert.deepEqual([r.total, r.aVerifier, r.prevu, r.liste.find((c) => c.id === "x").statut, r.liste.find((c) => c.id === "x").compte], [20000, 12000, 0, "verif", false]);
  assert.deepEqual([cpt(e, { annee: 2027 }).total, cpt(e, { annee: 2027 }).liste.length, cpt(e).total], [0, 0, 20000], "2027 part de zéro, 2026 reste");
});
