// « Ranger toujours comme ça » : la règle est proposée, retenue, réutilisée à l'import suivant, changée, oubliée. Commerçants inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { regles, commercant, aProposer, autresLignes, apprendre, changer, oublier, deplacer } from "../app/js/calculs/regles.js"; import { classer, retenir } from "../app/js/calculs/classement.js"; import { assainir } from "../app/js/calculs/surete.js";
const op = (id, montant, libelle, date = "2026-12-05") => ({ id, montant, note: libelle, date, sig: `${date}|${-montant}|${libelle}` }), P = [{ id: "d1", nom: "Courses", icone: "shopping-cart", budget: 1, ops: [] }, { id: "d2", nom: "Loisirs", icone: "ticket", budget: 1, ops: [] }];

test("le commerçant se lit dans la ligne du relevé, jamais une personne ni une saisie à la main", () => {
  assert.equal(commercant(op("a", 1200, "CARTE 05/12 ATELIER ZORBLO 75011 PARIS CB*1234")).cle, "atelier-zorblo"); assert.equal(commercant({ id: "b", montant: 1200, note: "Atelier Zorblo", date: "2026-12-05" }), null); assert.equal(commercant(op("c", 5000, "VIR SEPA MARTIN DUPONT")), null); assert.equal(commercant({ sig: 4 }), null); assert.equal(commercant(op("d", 1200, "CARTE 05/12 ATELIER ZORBLO#2")).cle, "atelier-zorblo");
});
test("proposée une fois, puis réutilisée au prochain import", () => {
  const e = {}, o = op("a", 1200, "CARTE 05/12 ATELIER ZORBLO 75011 PARIS"), c = aProposer(e, o, P[1]); assert.equal(c.cle, "atelier-zorblo"); apprendre(e, c, { nom: "Loisirs", icone: "ticket" }); assert.equal(aProposer(e, o, P[1]), null, "déjà connue"); assert.ok(aProposer(e, o, P[0]), "autre poste : on repropose");
  const [x] = classer([{ id: "n", date: "2027-01-08", montant: -2300, libelle: "CARTE 07/01 ATELIER ZORBLO 69001 LYON" }], { postes: P, appris: e.appris }); assert.equal(x.poste, "d2"); assert.equal(x.sur, true); assert.equal(x.raison, "Tu me l’as appris"); assert.deepEqual(regles(e), [{ cle: "atelier-zorblo", titre: "Atelier Zorblo", genre: "depense", nom: "Loisirs", icone: "ticket" }]);
});
test("changer, oublier, et tout survit à une sauvegarde", () => {
  const e = { appris: { marchands: { "vieux-magasin": "Courses" }, formats: {} } }; apprendre(e, { cle: "zed", nom: "Zed & Fils" }, { nom: "Courses" }); assert.deepEqual(regles(e).map((r) => [r.titre, r.genre, r.nom]), [["Vieux Magasin", "depense", "Courses"], ["Zed & Fils", "depense", "Courses"]]);
  assert.ok(changer(e, "vieux-magasin", { genre: "a-ignorer" })); assert.deepEqual(e.appris.marchands["vieux-magasin"], { genre: "a-ignorer", titre: "Vieux Magasin" }); assert.equal(changer(e, "rien", { genre: "depense" }), false); assert.equal(changer(e, "zed", { genre: "nimporte" }), false);
  const s = assainir(JSON.parse(JSON.stringify(e))); assert.deepEqual(regles(s), regles(e)); assert.ok(oublier(e, "zed")); assert.ok(oublier(e, "vieux-magasin")); assert.equal(e.appris, undefined); assert.equal(oublier(e, "zed"), false); assert.deepEqual(regles({ appris: { marchands: { a: 4, b: [], c: { genre: "x" } } } }).map((r) => r.genre), ["depense", "depense", "depense"]); assert.deepEqual(regles({}), []);
});
test("les formats de banque appris restent quand on oublie les règles", () => { const e = { appris: { marchands: { a: "Courses" }, formats: { f: { x: 1 } } } }; oublier(e, "a"); assert.deepEqual(e.appris, { marchands: {}, formats: { f: { x: 1 } } }); });
test("les autres lignes du même commerçant peuvent suivre", () => {
  const m = { depenses: [{ id: "d1", ops: [op("a", 1200, "CARTE 05/12 ATELIER ZORBLO"), op("b", 900, "CARTE 09/12 ATELIER ZORBLO", "2026-12-09"), op("c", 400, "CARTE 09/12 BOUTIQUE MIRELI", "2026-12-09")] }, { id: "d2", ops: [op("d", 700, "CARTE 02/12 ATELIER ZORBLO", "2026-12-02")] }] }; const A = autresLignes(m, "atelier-zorblo", "d2", "a"); assert.deepEqual(A.map((x) => x.o.id), ["b"]);
  deplacer(m, "d2", ["a", "b"]); assert.deepEqual(m.depenses.map((d) => d.ops.map((o) => o.id)), [["c"], ["d", "a", "b"]]); deplacer(m, "zz", ["c"]); assert.equal(m.depenses[0].ops.length, 1);
});
test("la règle garde le nom lisible du commerçant", () => { assert.equal(retenir({}, { cle: "x-y", nom: "X & Y", apprenable: true }, { genre: "depense", nom: "Courses" }).marchands["x-y"].titre, "X & Y"); });
