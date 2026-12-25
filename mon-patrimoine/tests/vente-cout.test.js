// Vendre une part d'une ligne suivie en euros : le coût de la part vendue donne le gain ou la perte, sans jamais rien inventer.
import test from "node:test"; import assert from "node:assert/strict"; import { monde } from "./pepite-aide.js";
import { ajouterOp, coutVendu, etatDe, modifierOp } from "../app/js/calculs/mouvements.js";
const ligne = () => ({ id: "x", classe: "action", nom: "Exemple", enveloppe: "cto", plateforme: "", quantite: null, prix: null, prixAchat: null, valeur: 50000, cout: 40000, ops: [] });
test("la perte se calcule quand le coût est donné", () => {
  monde("riche"); const r = ajouterOp(ligne(), { id: "v1", d: "2026-12-01", t: "vente", q: null, prix: null, montant: 5000, cout: 20000 }); assert.ok(r.ok, r.erreur);
  assert.equal(coutVendu(r.a.ops.at(-1)), 20000); assert.equal(etatDe(r.a).encaisse, -15000);
});
test("sans le coût, aucun gain n'est affirmé", () => { const r = ajouterOp(ligne(), { id: "v1", d: "2026-12-01", t: "vente", q: null, prix: null, montant: 5000 }); assert.ok(r.ok); assert.equal(coutVendu(r.a.ops.at(-1)), null); });
test("le coût se corrige après coup", () => {
  const r = ajouterOp(ligne(), { id: "v1", d: "2026-12-01", t: "vente", q: null, prix: null, montant: 5000 }), s = modifierOp(r.a, "v1", { d: "2026-12-01", t: "vente", q: null, prix: null, montant: 5000, cout: 3000 }); assert.ok(s.ok, s.erreur);
  assert.equal(coutVendu(s.a.ops.at(-1)), 3000); assert.equal(etatDe(s.a).encaisse, 2000);
});
