// Un seul prélèvement qui réunit une cotisation et ses frais de départ : le relevé ne doit rien compter deux fois. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
await import("./pepite-aide.js");
const { remplir, classer, suivreReleve } = await import("../app/js/calculs/classement.js"), { moisSuivant } = await import("../app/js/calculs/budget.js");
const ch = (id, nom, montant, p = {}) => ({ id, nom, icone: "shield", montant, jour: 10, compte: "a", etat: "avenir", ...p }), une = { unefois: true };
const mois = (charges) => ({ cle: "2026-12", genere: 1, comptes: [{ id: "a", nom: "Un", solde: 90000, soldeLe: "2026-12-09" }, { id: "b", nom: "Deux", solde: 50000, soldeLe: "2026-12-09" }], revenus: [], charges, versements: [], depenses: [{ id: "c", nom: "Courses", icone: "shopping-cart", budget: 20000, compte: "a", ops: [] }], etapes: {} });
const QUATRE = () => [ch("p", "Assureur Exemple, prêt maison", 3000), ch("q", "Assureur Exemple, adhésion maison", 17000, une), ch("r", "Assureur Exemple, prêt auto", 2100), ch("s", "Assureur Exemple, adhésion auto", 3000, une), ch("z", "Box Exemple", 2500)];
const releve = (m, L, n = 1) => remplir(m, { aujourdhui: "2026-12-28", releves: [{ compte: "a", solde: 60000, date: "2026-12-12", paires: new Map(), ops: classer(L.map(([montant, libelle = "PRLV SEPA ASSUREUR EXEMPLE"], i) => ({ id: `o${n}-${i}`, sig: `s${n}-${i}-${montant}`, date: "2026-12-11", libelle, montant, compte: "a" })), { postes: m.depenses, charges: m.charges, revenus: m.revenus, comptes: m.comptes }) }] }).mois;
const lus = (m) => m.charges.map((c) => [c.id, c.montant, c.habituel ?? null, c.etat]);

test("deux prélèvements, quatre lignes : chaque cotisation retrouve ses frais, le total ne bouge pas", () => {
  for (const L of [[[-20000], [-5100]], [[-5100], [-20000]]]) { const m0 = mois(QUATRE()), m = releve(m0, L); assert.deepEqual(lus(m), [["p", 20000, 3000, "inclus"], ["r", 5100, 2100, "inclus"], ["z", 2500, null, "avenir"]]); assert.equal(m.charges.reduce((t, c) => t + c.montant, 0), m0.charges.reduce((t, c) => t + c.montant, 0)); }
});
test("le mois d’après ne reprend que la cotisation, qu’il soit déjà préparé ou pas", () => {
  const m0 = mois(QUATRE()), jan = moisSuivant(m0, "2027-01"), m = releve(m0, [[-20000], [-5100]]), tous = { "2026-12": m, "2027-01": jan }; suivreReleve(tous, "2026-12", m0, m);
  for (const j of [tous["2027-01"], moisSuivant(m, "2027-01")]) assert.deepEqual(j.charges.map((c) => [c.id, c.montant]), [["p", 3000], ["r", 2100], ["z", 2500]]);
});
test("la banque les prélève à part : deux lignes, comme c’est écrit", () => {
  const m = releve(mois([ch("p", "Assureur Exemple, prêt maison", 3000), ch("q", "Assureur Exemple, adhésion maison", 17000, une)]), [[-3000], [-17000]]); assert.deepEqual(lus(m), [["p", 3000, null, "inclus"], ["q", 17000, null, "inclus"]]);
});
test("une somme qui ne tombe pas au centime, un autre nom ou un autre compte : rien n’est réuni", () => {
  const D = () => [ch("p", "Assureur Exemple, prêt maison", 3000), ch("q", "Assureur Exemple, adhésion maison", 17000, une)];
  assert.ok(releve(mois(D()), [[-20001]]).charges.length >= 2); assert.equal(releve(mois(D()), [[-20000, "PRLV SEPA CLUB INCONNU"]]).charges.filter((c) => ["p", "q"].includes(c.id) && c.habituel === undefined).length, 2);
  assert.equal(releve(mois(D().map((c) => ({ ...c, compte: "b" }))), [[-20000]]).charges.some((c) => c.habituel), false);
});
test("deux assurances au prix voisin : le nom en tête de la ligne décide, et le montant au centime pour l’ancienne", () => {
  const C = [ch("x", "Vega, assurance de prêt", 3000), ch("y", "Altair Noa, prêts de la maison", 2500), ch("z", "Assurance du prêt immo", 8000)], vers = (libelle, montant) => classer([{ id: "1", sig: "1", date: "2026-12-11", libelle, montant, compte: "a" }], { postes: [], charges: C, revenus: [], comptes: mois([]).comptes })[0].poste;
  assert.equal(vers("PRLV SEPA ALTAIR ASSURANCES", -2500), "y"); assert.equal(vers("PRLV SEPA ALTAIR ASSURANCES", -2390), "y", "l’échéancier a un peu bougé"); assert.equal(vers("PRLV SEPA VEGA ASSURANCES", -3000), "x"); assert.equal(vers("ASSURANCE EMPRUNTEUR", -8000), "z");
});
