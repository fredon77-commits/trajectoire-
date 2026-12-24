import test from "node:test";
import assert from "node:assert/strict";
import { rapprocher, integrer, devinerClasse } from "../app/js/calculs/rapprocher.js";
import { etatDe, ajouterOp } from "../app/js/calculs/mouvements.js";

const JOUR = "2026-12-24", ou = { enveloppe: "pea", plateforme: "Courtier A", premier: "p1" }; let k = 0; const id = () => `n${k++}`;
const L = (x = {}) => ({ nom: "Société Alpha", isin: "FR0000120073", symbole: "ALP", quantite: 5, prix: 12000, prixAchat: 10000, valeur: 60000, cout: 50000, devise: "EUR", ...x }), A = (x = {}) => ({ id: "a", classe: "action", nom: "Société Alpha", quantite: 3, prix: 11000, prixAchat: 9000, valeur: null, cout: null, enveloppe: "pea", plateforme: "Courtier A", maj: "2026-11-01", ...x });
const E = (...actifs) => ({ personnes: [{ id: "p1" }], actifs }), tout = (e, lignes, o = ou) => { const r = rapprocher(lignes, e.actifs, o); return { r, x: integrer(e, r.map((y) => ({ ligne: y.ligne, actif: y.actif, classe: y.classe })), { jour: JOUR, id }) }; }, sansDate = (X) => JSON.stringify(X.map(({ suivi, maj, ...a }) => a));

test("importer deux fois le même fichier ne crée aucun doublon", () => {
  const e = E(), f = [L(), L({ nom: "ETF Monde UCITS", isin: "LU1681043599", quantite: 2.5 }), L({ nom: "Fonds en euros", isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: 100000, cout: null })], un = tout(e, f); assert.deepEqual(un.r.map((x) => x.etat), ["nouveau", "nouveau", "nouveau"]); assert.deepEqual(e.actifs.map((a) => a.classe), ["action", "etf", "fonds-euros"]);
  const avant = sansDate(e.actifs), deux = tout(e, f); assert.deepEqual(deux.r.map((x) => x.etat), ["connu", "connu", "connu"]); assert.ok(deux.r.every((x) => !Object.keys(x.change).length)); assert.equal(e.actifs.length, 3); assert.equal(sansDate(e.actifs), avant);
});
test("une ligne déjà saisie à la main, sans ISIN, est mise à jour et garde son nom et son type", () => {
  const e = E(A({ classe: "siic" })), { r } = tout(e, [L({ nom: "SOCIETE ALPHA" })]); assert.equal(r[0].etat, "connu"); assert.deepEqual(r[0].change, { quantite: [3, 5], prix: [11000, 12000], prixAchat: [9000, 10000] }); const a = e.actifs[0]; assert.deepEqual([e.actifs.length, a.quantite, a.prix, a.nom, a.classe, a.ref.code, a.maj], [1, 5, 12000, "Société Alpha", "siic", "FR0000120073", JOUR]);
});
test("ailleurs, ou presque le même nom : on demande, on ne décide pas", () => {
  assert.equal(rapprocher([L()], [A({ enveloppe: "cto", ref: { type: "isin", code: "FR0000120073" } })], ou)[0].etat, "proche"); assert.equal(rapprocher([L({ nom: "Alpha Société Industrielle SA", isin: null })], [A()], ou)[0].etat, "proche"); assert.equal(rapprocher([L({ nom: "Beta" })], [A()], ou)[0].etat, "nouveau");
  assert.equal(rapprocher([L({ isin: "FR0000000001" })], [A({ ref: { type: "isin", code: "FR0000120073" } })], ou)[0].etat, "nouveau", "deux ISIN différents ne sont jamais la même ligne"); assert.equal(rapprocher([L()], [A({ qui: "p2" })], ou)[0].etat, "proche", "la ligne d'une autre personne n'est pas mise à jour d'office");
});
test("deux lignes du fichier ne tombent jamais sur la même ligne du patrimoine", () => { const r = rapprocher([L({ isin: null }), L({ isin: null })], [A()], ou); assert.equal(r[0].actif, "a"); assert.equal(r[1].actif, null); });
test("une autre monnaie, un montant ou un type absent : à compléter, jamais un faux prix en euros", () => {
  const e = E(), { r } = tout(e, [L({ devise: "USD" })]); assert.deepEqual([r[0].etat, r[0].motif], ["a-completer", "devise"]); assert.deepEqual([e.actifs[0].quantite, e.actifs[0].prix, e.actifs[0].prixAchat], [5, null, null]);
  assert.equal(rapprocher([L({ quantite: null, valeur: null })], [], ou)[0].motif, "montant"); assert.equal(rapprocher([L({ nom: "Truc", isin: null, symbole: null, quantite: null })], [], ou)[0].motif, "type"); assert.equal(rapprocher([L({ devise: null })], [], ou)[0].etat, "nouveau"); assert.equal(tout(E(), [L({ quantite: null, valeur: null })]).x.crees.length, 0);
});
test("avec des achats déjà notés, l'import ajoute la différence et garde l'histoire", () => {
  const a = ajouterOp(A(), { id: "1", d: "2026-11-10", t: "achat", q: 1, prix: 10000 }, { jour: JOUR }).a, e = E(a); tout(e, [L({ quantite: 6, prixAchat: 9500 })]); const b = e.actifs[0]; assert.equal(b.ops.length, 3); assert.equal(etatDe(b).q, 6); assert.equal(etatDe(b).cout, 57000); assert.equal(b.prix, 12000);
});
test("un vieux relevé complète l'historique sans écraser le prix du jour", () => { const e = E(A()); tout(e, [L({ quantite: 3, prixAchat: null, date: "2026-10-01", prix: 8000 })]); assert.equal(e.actifs[0].prix, 11000); assert.equal(e.actifs[0].prixAchat, 9000); assert.deepEqual(e.actifs[0].suivi, [["2026-10-01", 8000]]); });
test("un contrat dont le montant change : versement si le coût le dit, sinon à vérifier", () => {
  const c = (x) => ({ id: "v", classe: "assurance-vie", nom: "Contrat", valeur: 100000, cout: 90000, enveloppe: "assurance-vie", plateforme: "", maj: "2026-11-01", ...x }), l = (x) => L({ nom: "Contrat", isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: 160000, cout: 140000, ...x }), o = { enveloppe: "assurance-vie", premier: "p1" };
  const e = E(c()), { x } = tout(e, [l()], o); assert.equal(e.actifs[0].valeur, 160000); assert.equal(etatDe(e.actifs[0]).latent, 20000); assert.deepEqual(x.aVerifier, []); const f = E(c()); assert.deepEqual(tout(f, [l({ cout: null })], o).x.aVerifier, ["v"]); assert.equal(f.actifs[0].valeur, 160000);
});
test("un montant qui change sans explication : on demande, et la réponse est suivie", () => {
  const c = () => E({ id: "v", classe: "assurance-vie", nom: "Contrat", valeur: 100000, cout: 90000, enveloppe: "assurance-vie", plateforme: "", maj: "2026-11-01" }), l = L({ nom: "Contrat", isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: 160000, cout: null }), o = { enveloppe: "assurance-vie", premier: "p1", date: JOUR };
  for (const [quoi, latent] of [["versement", 10000], ["gain", 70000]]) { const e = c(), r = rapprocher([l], e.actifs, o)[0]; assert.equal(r.demander, true); const x = integrer(e, [{ ligne: r.ligne, actif: r.actif, quoi }], { jour: JOUR, id }); assert.deepEqual(x.aVerifier, []); assert.equal(etatDe(e.actifs[0]).valeur, 160000); assert.equal(etatDe(e.actifs[0]).latent, latent); }
  assert.equal(rapprocher([L()], [A()], ou)[0].demander, false);
});
test("les espèces du compte sont mises à jour même si leur nom a changé", () => { const e = E({ id: "e", classe: "especes-titres", nom: "Cash", valeur: 500, enveloppe: "pea", plateforme: "Courtier A" }); tout(e, [L({ nom: "Espèces PEA", isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, valeur: 1200, cout: null, classe: "especes-titres" })]); assert.deepEqual([e.actifs.length, e.actifs[0].valeur, e.actifs[0].nom], [1, 1200, "Cash"]); });
test("deviner le type sans rien inventer", () => { assert.equal(devinerClasse(L(), "pea"), "action"); assert.equal(devinerClasse(L({ nom: "iShares Core MSCI World UCITS ETF" }), "cto"), "etf"); assert.equal(devinerClasse(L({ symbole: "BTC", nom: "Bitcoin" }), "crypto"), "bitcoin"); assert.equal(devinerClasse(L({ nom: "Support Alpha" }), "assurance-vie"), "unites-de-compte"); assert.equal(devinerClasse(L({ nom: "Truc", quantite: null }), "autre"), null); });
test("un relevé plus ancien qu'un achat noté ne l'efface pas : 10 parts en novembre, 5 de plus en décembre, il en reste 15", () => {
  const base = A({ quantite: 10, prix: 10000, prixAchat: 10000, maj: "2026-11-01" }), a = ajouterOp(base, { id: "1", d: "2026-12-10", t: "achat", q: 5, prix: 11000 }, { jour: JOUR }).a, e = E(a), l = (q) => [L({ quantite: q, prix: 10500, prixAchat: 10000, date: "2026-11-30" })];
  const juste = tout(e, l(10)); assert.equal(e.actifs[0].quantite, 15); assert.equal(e.actifs[0].ops.filter((o) => o.t === "vente").length, 0); assert.equal(juste.r[0].garde, undefined); assert.equal(juste.r[0].change.quantite, undefined); assert.equal(e.actifs[0].prix, 11000); assert.deepEqual(juste.x.aVerifier, []); assert.ok(e.actifs[0].suivi.some(([d, v]) => d === "2026-11-30" && v === 10500));
  const f = E(a), autre = tout(f, l(12)); assert.deepEqual(autre.r[0].garde, { quantite: 15, lu: 12, avait: 10 }); assert.equal(f.actifs[0].quantite, 15); assert.deepEqual(autre.x.aVerifier, ["a"]);
  const g = E(a); integrer(g, [{ ligne: autre.r[0].ligne, actif: "a", forcer: true }], { jour: JOUR, id }); assert.equal(g.actifs[0].quantite, 17); assert.equal(g.actifs[0].ops.find((o) => o.d === "2026-11-30").q, 2);
  const h = E(a); tout(h, [L({ quantite: 10, prix: 10500, date: "2026-11-30", ops: [{ id: "z", d: "2026-10-01", t: "achat", q: 10, prix: 10000, montant: 100000 }] })]); assert.equal(h.actifs[0].quantite, 15, "ni par une histoire lue plus ancienne");
});
