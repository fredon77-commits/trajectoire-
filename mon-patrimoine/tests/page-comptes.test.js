// Le solde et ce qui rentre se disent sur une seule page : deux étapes séparées faisaient double emploi. Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { ETAPES, etapesDe, pagesDe, pageDe, dansPage, manqueSur, bilan } from "../app/js/calculs/budget.js";
const mois = (x = {}) => ({ cle: "2026-11", genere: null, etapes: {}, matelas: null, comptes: [{ id: "a", nom: "Compte", solde: 50000 }], charges: [], depenses: [], versements: [], revenus: [], ...x });

test("une page pour le solde et pour ce qui rentre, les autres étapes restent seules", () => {
  assert.deepEqual(pagesDe("budget"), ["comptes", "charges", "depenses"]); assert.deepEqual(pagesDe("epargne"), ["comptes", "charges", "depenses", "matelas"]); assert.deepEqual(pagesDe("patrimoine"), pagesDe("epargne"));
  assert.deepEqual(dansPage("comptes"), ["comptes", "revenus"]); assert.deepEqual(dansPage("charges"), ["charges"]); assert.equal(pageDe("revenus"), "comptes"); assert.equal(pageDe("matelas"), "matelas");
  for (const p of ["budget", "epargne", "patrimoine"]) assert.deepEqual(pagesDe(p).flatMap(dansPage).sort(), [...etapesDe(p)].sort(), "aucune étape perdue"); assert.equal(ETAPES[1], "revenus", "Pépite demande ce qui rentre juste après le solde");
});
test("ce qui manque sur la page : le solde d'abord, puis le revenu sans réponse", () => {
  assert.match(manqueSur("comptes", mois({ comptes: [{ id: "a", nom: "Compte", solde: null }] })), /solde/); assert.equal(manqueSur("comptes", mois()), "", "aucun revenu : rien ne manque, la page demande seulement si c'est bien ça");
  assert.match(manqueSur("comptes", mois({ revenus: [{ id: "s", nom: "Salaire", montant: 180000, etat: null, compte: "a" }] })), /confirmer/); assert.equal(manqueSur("comptes", mois({ revenus: [{ id: "s", nom: "Salaire", montant: 180000, etat: "avenir", compte: "a" }] })), "");
});
test("déjà sur le compte ou pas encore : la paye n'est comptée qu'une fois", () => {
  const avec = (etat) => bilan(mois({ genere: 1, etapes: { comptes: 1, revenus: 1, charges: 1, depenses: 1 }, revenus: [{ id: "s", nom: "Salaire", montant: 180000, etat, compte: "a" }] })).finApres;
  assert.equal(avec("inclus"), 50000); assert.equal(avec("avenir"), 230000);
});
