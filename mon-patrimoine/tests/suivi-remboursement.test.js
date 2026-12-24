// Un remboursement lié à une dépense : le poste et le mois se corrigent. Chiffres inventés, vérifiés à la main.
import test from "node:test"; import assert from "node:assert/strict";
import { trouver, dejaRendu, resteARendre, moisPossibles, refus, rembourser, accorderLies } from "../app/js/calculs/rembourser.js"; import { moisVide, bilan, depense } from "../app/js/calculs/budget.js"; import { dejaNotees } from "../app/js/calculs/classement.js";
const mois = (cle, ops) => ({ ...moisVide(cle), genere: 1, comptes: [{ id: "cc", personne: "p1", nom: "Compte", solde: 100000 }, { id: "cj", personne: "p1", nom: "Joint", solde: 50000 }], depenses: [{ id: "d1", nom: "Restaurant", budget: 5000, compte: "cc", ops }, { id: "d2", nom: "Loisirs", budget: 3000, compte: "cc", ops: [] }] });
const E = () => ({ mois: { "2026-11": mois("2026-11", [{ id: "a", montant: 4500, note: "Chez Nino", date: "2026-11-28" }]), "2026-12": mois("2026-12", [{ id: "b", montant: 8000, note: "Repas du groupe", date: "2026-12-12" }]) } }), fin = (e, k = "2026-12") => bilan(e.mois[k]).finApres;

test("80 € payés, 50 € rendus : le poste passe de 30 € de trop à 20 € disponibles", () => {
  const e = E(), avant = fin(e), o = rembourser(e, "2026-12", "b", { montant: 5000, date: "2026-12-14", id: "r1" }), d = trouver(e, "2026-12", "b").d; assert.deepEqual(o, { id: "r1", montant: -5000, note: "Remboursé : Repas du groupe", date: "2026-12-14", rembourse: "b" }); assert.equal(depense(d), 3000); assert.equal(dejaRendu(e, "b"), 5000); assert.equal(resteARendre(e, trouver(e, "2026-12", "b").o), 3000);
  // Fin de mois : 80 € étaient comptés, maintenant le budget de 50 € prévu. 30 € de mieux.
  assert.equal(fin(e) - avant, 3000);
});
test("jamais plus que la dépense, jamais zéro", () => {
  const e = E(), b = trouver(e, "2026-12", "b").o; for (const v of [0, -5, NaN, null, 8001]) { assert.ok(refus(e, b, v)); assert.equal(rembourser(e, "2026-12", "b", { montant: v, date: "2026-12-14", id: "x" }), null); }
  rembourser(e, "2026-12", "b", { montant: 8000, date: "2026-12-14", id: "r1" }); assert.ok(refus(e, b, 1)); assert.equal(rembourser(e, "2026-12", "zz", { montant: 5, date: "2026-12-14", id: "x" }), null);
});
test("une dépense de novembre remboursée en décembre compte en décembre, si le poste existe encore", () => {
  const e = E(), d = e.mois["2026-11"].depenses[0]; assert.deepEqual(moisPossibles(e, "2026-11", d, "2026-12"), ["2026-12", "2026-11"]); assert.deepEqual(moisPossibles(e, "2026-12", d, "2026-12"), ["2026-12"]); assert.deepEqual(moisPossibles(e, "2026-11", { id: "autre" }, "2026-12"), ["2026-11"]);
  const o = rembourser(e, "2026-11", "a", { montant: 2000, date: "2026-12-02", id: "r", dans: "2026-12", compte: "cj" }); assert.equal(o.compte, "cj"); assert.equal(depense(e.mois["2026-12"].depenses[0]), 6000); assert.equal(depense(e.mois["2026-11"].depenses[0]), 4500); assert.equal(dejaRendu(e, "a"), 2000);
});
test("la dépense change de poste ou disparaît : ses remboursements suivent", () => {
  const e = E(), m = e.mois["2026-12"]; rembourser(e, "2026-12", "b", { montant: 1000, date: "2026-12-14", id: "r1" }); const b = m.depenses[0].ops[0]; m.depenses[0].ops = m.depenses[0].ops.filter((x) => x !== b); m.depenses[1].ops.push(b); assert.equal(accorderLies(e, "2026-12", "b"), 0); assert.deepEqual(m.depenses.map((d) => d.ops.map((o) => o.id)), [[], ["b", "r1"]]);
  m.depenses[1].ops = m.depenses[1].ops.filter((x) => x.id !== "b"); assert.equal(accorderLies(e, "2026-12", "b"), 1); assert.deepEqual(m.depenses.map((d) => d.ops.length), [0, 0]); assert.equal(accorderLies(e, "2026-12", "rien"), 0);
});
test("le relevé retrouve le remboursement noté à la main : il n’est pas compté deux fois", () => {
  const e = E(); rembourser(e, "2026-12", "b", { montant: 5000, date: "2026-12-14", id: "r1" }); const P = dejaNotees([{ id: "x", montant: 5000, date: "2026-12-15" }, { id: "y", montant: -8000, date: "2026-12-12" }, { id: "z", montant: 5000, date: "2026-12-15" }, { id: "w", montant: 0, date: "2026-12-15" }], e.mois["2026-12"].depenses); assert.deepEqual([...P], [["x", "r1"], ["y", "b"]]);
});
test("une note très longue tient en 40 signes", () => { const e = E(); trouver(e, "2026-12", "b").o.note = "Anniversaire surprise de toute la famille réunie"; assert.equal(rembourser(e, "2026-12", "b", { montant: 100, date: "2026-12-14", id: "r" }).note, "Remboursé : Anniversaire surprise de to…"); });
