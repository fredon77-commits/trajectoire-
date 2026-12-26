// Mieux ranger un mois déjà importé : les transferts et les placements sortent des dépenses.
import test from "node:test"; import assert from "node:assert/strict";
import { signer, classer, retenir } from "../app/js/calculs/classement.js";
import { aRevoir, deplacerVers, pareilles, retenirPour, importees } from "../app/js/calculs/ranger.js";
const L = [["2026-12-01", -40000, "Outgoing transfer for Camille Dubreuil (FR7600000000000000000000001)"], ["2026-12-02", -30000, "Buy trade IE00ESSAI007 EXEMPLE (IE) PLC MSCI WORLD UCITS ETF 1C, quantity: 3.512"], ["2026-12-03", -560, "Savings plan execution IE00ESSAI007 EXEMPLE (IE) PLC MSCI WORLD UCITS ETF 1C, quantity: 0.0512"], ["2026-12-04", -200, "Outgoing transfer for Nadia Fournier (FR7600000000000000000000003)"], ["2026-12-05", -200, "Outgoing transfer for Nadia Fournier (FR7600000000000000000000003)"], ["2026-12-06", -2875, "LIDL 4417 par carte"], ["2026-12-07", 9000, "Sell trade US00ESSAI002 EXEMPLE INC, quantity: 1"], ["2026-12-08", 5000, "Zorglub"]];
// Un mois rempli par l'ancienne version : tout ce qu'elle ne connaissait pas est dans « Autres dépenses » ou en « Autre rentrée ».
function ancien() {
  const S = signer(L.map(([date, montant, libelle], i) => ({ id: `o${i}`, date, montant, libelle }))), sorties = S.filter((o) => o.montant < 0), rentrees = S.filter((o) => o.montant > 0);
  return { e: { prenom: "Cam", personnes: [], appris: { marchands: {}, formats: {} } }, m: { cle: "2026-12", comptes: [{ id: "c1", nom: "Compte courant" }], charges: [], revenus: [{ id: "r1", nom: "Autre rentrée", montant: 14000, compte: "c1" }], versements: [],
    depenses: [{ id: "p1", nom: "Courses", budget: 30000, ops: [] }, { id: "pf", nom: "Autres dépenses", budget: 10000, fin: true, ops: [...sorties.map((o) => ({ id: o.id, montant: -o.montant, date: o.date, note: "x", sig: o.sig, inclus: true })), { id: "main", montant: 1200, date: "2026-12-09", note: "Marché" }] }],
    releves: [{ id: "r-1", compte: "c1", ops: S.map((o) => ({ id: o.id, sig: o.sig, montant: o.montant, ligne: o.montant < 0 ? "pf" : "r1" })) }], rentrees } };
}
test("placements, transferts et achats connus sont proposés, le reste ne bouge pas", () => {
  const { e, m } = ancien(), x = aRevoir(e, m), g = Object.fromEntries(x.groupes.map((y) => [y.cle, [y.L.length, y.total]]));
  assert.deepEqual(g, { epargne: [3, 39560], "depense|courses": [1, 2875] }); assert.deepEqual(x.personnes.map((p) => [p.nom, p.L.length, p.total]), [["Camille Dubreuil", 1, 40000], ["Nadia Fournier", 2, 400]]);
  assert.equal(importees(m).length, L.length);
});
test("ranger : les placements passent en épargne, la vente sort des rentrées, l'argent n'est ni perdu ni doublé", () => {
  const { e, m } = ancien(), x = aRevoir(e, m); let n = 0; for (const g of x.groupes) deplacerVers(m, g.L, g, { epargne: true, id: () => `n${n++}` });
  assert.deepEqual(m.versements.map((v) => [v.montant, v.inclus, !!v.sig]), [[30000, true, true], [560, true, true]]); assert.equal(m.revenus[0].montant, 5000);
  assert.deepEqual(m.depenses[0].ops.map((o) => o.montant), [2875]); assert.deepEqual(m.depenses[1].ops.map((o) => o.montant), [40000, 200, 200, 1200]);
  const moi = x.personnes[0], elle = x.personnes[1]; deplacerVers(m, moi.L, { vers: "virement-interne" }); retenirPour(e, moi.L[0], { genre: "virement-interne" }); deplacerVers(m, elle.L, { vers: "depense", poste: "Envoyé à des proches", icone: "send" }, { id: () => "proches" }); retenirPour(e, elle.L[0], { genre: "depense", nom: "Envoyé à des proches", icone: "send" });
  assert.deepEqual(m.depenses.map((d) => [d.nom, d.ops.reduce((t, o) => t + o.montant, 0)]), [["Courses", 2875], ["Envoyé à des proches", 400], ["Autres dépenses", 1200]]);
  assert.deepEqual(aRevoir(e, m), { groupes: [], personnes: [] }); assert.doesNotMatch(JSON.stringify(e.appris), /camille|dubreuil|nadia|fournier/i);
  const [suite, amie] = classer([{ id: "a", date: "2027-01-02", montant: -5000, libelle: L[0][2] }, { id: "b", date: "2027-01-02", montant: -700, libelle: L[3][2] }], { postes: m.depenses, appris: e.appris }); assert.deepEqual([suite.genre, suite.sur], ["virement-interne", true]); assert.deepEqual([amie.genre, amie.poste, amie.sur], ["depense", "proches", true]);
});
test("sans épargne dans le parcours, un placement sort des dépenses sans rien ajouter", () => { const { e, m } = ancien(), x = aRevoir(e, m); deplacerVers(m, x.groupes.find((g) => g.vers === "epargne").L, { vers: "epargne" }, { epargne: false }); assert.deepEqual(m.versements, []); assert.ok(!m.depenses[1].ops.some((o) => o.montant === 30000)); });
test("« ce n'est pas une dépense » touche les lignes pareilles, et « laisser là » ne repose pas la question", () => {
  const { e, m } = ancien(); assert.equal(pareilles(e, m, "o3").L.length, 2); assert.equal(pareilles(e, m, "main"), null);
  const p = aRevoir(e, m).personnes[1]; e.appris = retenir(e.appris, p.L[0], { genre: "depense", nom: "Autres dépenses" }); assert.deepEqual(aRevoir(e, m).personnes.map((x) => x.nom), ["Camille Dubreuil"]);
});
test("une remise ou un remboursement lié reste avec sa dépense, un mois sans import ne propose rien", () => { const { e, m } = ancien(); m.depenses[1].ops[0].rembourse = "x"; assert.equal(aRevoir(e, m).personnes.length, 1); assert.deepEqual(aRevoir(e, { ...m, releves: [], depenses: [{ id: "p", nom: "Courses", ops: [{ id: "z", montant: 100, date: "2026-12-01" }] }] }), { groupes: [], personnes: [] }); });
