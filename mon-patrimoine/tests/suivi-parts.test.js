// Répartition par type de bien et par personne : les parts, les couleurs fixes et les arcs du demi-anneau. Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { parType, parPersonne, couleurs, arcs } from "../app/js/calculs/parts.js"; import { positions } from "../app/js/calculs/performance.js"; import { partsTexte } from "../app/js/calculs/patrimoine.js"; import { GROUPES } from "../app/js/contenu/classes.js";
const a = (id, classe, valeur, qui = "p1") => ({ id, classe, nom: id, valeur, qui, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "" }), Q = [{ id: "p1", nom: "Camille", couleur: 1 }, { id: "p2", nom: "Dominique", couleur: 2 }, { id: "c", nom: "Commun", couleur: 5, commun: true }];
const actifs = [a("Livret", "livret-a", 1000000), a("Maison", "residence", 7000000, "c"), a("PEA", "pea", 1500000, "p2"), a("LDDS", "ldds", 500000, "p2"), a("Crédit", "credit-immo", 900000, "c"), a("Vide", "or", 0)], P = positions({ personnes: Q, actifs }, { vue: "biens" });

test("par type : 70, 15 et 15 %, sans les crédits ni les lignes vides", () => { const L = parType(P, GROUPES); assert.deepEqual(L.map((x) => [x.id, x.valeur, x.lignes.length]), [["immobilier", 7000000, 1], ["disponible", 1500000, 2], ["bourse", 1500000, 1]]); assert.deepEqual(L.map((x) => x.serie), [6, 1, 3]); assert.deepEqual(partsTexte(L.map((x) => x.valeur), 10000000), ["70\u00a0%", "15\u00a0%", "15\u00a0%"]); });
test("par personne : le crédit donne le net, une personne sans bien reste visible, un inconnu va au premier", () => {
  const L = parPersonne(P, [...Q, { id: "p3", nom: "", couleur: 1 }], [{ qui: "c", valeur: 900000 }]); assert.deepEqual(L.map((x) => [x.nom, x.valeur, x.dette]), [["Commun", 7000000, 900000], ["Dominique", 2000000, 0], ["Camille", 1000000, 0], ["Sans nom", 0, 0]]);
  const s = parPersonne(positions({ personnes: Q, actifs: [a("X", "livret-a", 100, "parti")] }, { vue: "biens" }), Q); assert.equal(s[0].nom, "Camille"); assert.deepEqual(parPersonne([], []), []);
});
test("deux personnes n’ont jamais la même couleur", () => { assert.deepEqual(couleurs([{ id: "a", couleur: 1 }, { id: "b", couleur: 1 }, { id: "c", couleur: 6 }, { id: "d" }]), { a: 1, c: 7, b: 2, d: 3 }); const L = Array.from({ length: 10 }, (_, i) => ({ id: `x${i}`, couleur: 1 })), C = Object.values(couleurs(L)); assert.equal(new Set(C.slice(0, 8)).size, 8); assert.equal(C[9], 0); });
test("les arcs remplissent le demi-anneau, une part minuscule reste visible", () => {
  for (const V of [[1], [50, 50], [999999, 1], [7, 1.5, 1.5], [1e11, 1, 1, 1, 5e10], [3, 0, 2]]) { const A = arcs(V).filter(Boolean), d = A.at(-1); assert.ok(Math.abs(d.debut + d.long - 100) < 0.01, String(V)); assert.ok(A.every((x) => x.long >= 1.19)); } assert.deepEqual(arcs([0, 0]), [null, null]); assert.deepEqual(arcs([]), []); assert.equal(arcs([50, 50])[0].long, 49.55);
});
