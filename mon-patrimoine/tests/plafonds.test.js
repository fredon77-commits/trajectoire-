import { test } from "node:test";
import assert from "node:assert/strict";
import { monde, E, propres } from "./pepite-aide.js";
const { plafondDe, plafondDeClasse } = await import("../app/js/calculs/plafonds.js"), { demanderPlan, choisir } = await import("../app/js/services/cerveau.js"), { executer } = await import("../app/js/pepite/actions.js");
const ligne = (id, classe, valeur, o = {}) => ({ id, classe, nom: classe.toUpperCase(), valeur, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...o });
const riche = (...L) => { monde("riche"); E().actifs.push(...L); }, lep = () => E().actifs.find((a) => a.classe === "lep")?.valeur, dire = async (t) => { const p = await demanderPlan(t, { maintenant: new Date() }); return { p, faire: () => executer(p.actions) }; };

test("plafonds : les chiffres officiels, et rien pour ce qui n'en a pas", () => {
  for (const [c, v] of [["livret-a", 22950], ["ldds", 12000], ["lep", 10000], ["livret-jeune", 1600], ["cel", 15300], ["pel", 61200]]) assert.deepEqual(plafondDeClasse(c), { max: v * 100, sur: "solde" }, c);
  assert.deepEqual(plafondDeClasse("pea"), { max: 15000000, sur: "versements" }); for (const c of ["livret-bancaire", "compte-courant", "etf", "bitcoin", "cto"]) assert.equal(plafondDeClasse(c), null, c);
});
test("plafonds : un livret par personne, ses autres lignes comptent", () => {
  const A = [ligne("a", "lep", 600000), ligne("b", "lep", 100000), ligne("c", "lep", 900000, { qui: "p2" })], p = plafondDe(A[1], A, "p1"); assert.equal(p.max, 400000); assert.equal(p.place, 300000); assert.equal(plafondDe(A[2], A, "p1").place, 100000);
});
test("Pépite met un livret au plafond quand on le lui demande", async () => {
  for (const t of ["Met mon lep au plafond", "mets mon LEP au plafond", "remplis mon LEP au maximum", "mon LEP est plein", "corrige mon LEP au plafond", "je veux mettre mon LEP au plafond", "met le lep au max stp"]) { riche(ligne("l", "lep", 750000)); const { p, faire } = await dire(t); assert.equal(p.reponse, null, t); faire(); assert.equal(lep(), 1000000, t); }
  riche(); (await dire("mets mon LEP au plafond")).faire(); assert.equal(lep(), 1000000, "sans ligne, elle la crée");
  riche(ligne("l", "lep", 750000)); (await dire("Passe mon LEP au plafond et mon livret A à 5000")).faire(); assert.equal(lep(), 1000000); assert.equal(E().actifs.find((a) => a.classe === "livret-a").valeur, 500000);
});
test("Pépite ne dépasse pas un plafond sans demander", async () => {
  riche(ligne("l", "lep", 750000)); const { p } = await dire("mets mon LEP à 12000"); assert.match(propres(p.question.texte), /10 000 €/); executer(choisir(p, 0).actions); assert.equal(lep(), 1000000);
  riche(ligne("l", "lep", 990000)); const q = (await dire("mets mon LEP à 10200")).p; executer(choisir(q, 1).actions); assert.equal(lep(), 1020000, "les intérêts font dépasser");
  riche(ligne("l", "lep", 750000)); const v = (await dire("j'ai versé 5000 sur mon LEP")).p; assert.match(propres(v.question.texte), /2 500 €/); executer(choisir(v, 0).actions); assert.equal(lep(), 1000000);
  riche(ligne("l", "lep", 1020000)); const d = (await dire("mets mon LEP au plafond")).faire(); assert.equal(d.faits.length, 0); assert.equal(lep(), 1020000, "un solde déjà au-dessus ne baisse pas");
});
test("Pépite répond sur le plafond sans rien changer", async () => {
  for (const t of ["quel est le plafond du LEP ?", "mon LEP est-il au plafond ?", "il me reste combien de place sur mon LEP ?", "mon LEP n'est pas plein"]) { riche(ligne("l", "lep", 750000)); const { p, faire } = await dire(t); const r = faire(); assert.match(propres(p.reponse?.texte || r.faits[0]?.phrase), /2 500 € de place/, t); assert.equal(lep(), 750000, t); }
  for (const t of ["ne mets pas mon LEP au plafond", "si je mets mon LEP au plafond je gagne combien ?", "faut-il mettre mon LEP au plafond ?", "quel est le taux du LEP ?"]) { riche(ligne("l", "lep", 750000)); (await dire(t)).faire(); assert.equal(lep(), 750000, t); }
  riche(); const { p, faire } = await dire("mets mon PEA au plafond"); assert.match(propres(p.question.texte), /150 000 €.*verses/); faire(); assert.ok(!E().actifs.some((a) => a.classe === "pea"));
});
