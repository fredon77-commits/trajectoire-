import { test } from "node:test";
import assert from "node:assert/strict";
import { ajouterSuite, arreterSuite, changerSuite, moisSuivant, moisVide, suivreLigne } from "../app/js/calculs/budget.js";
import { dormeurs, prochainMois, tombe, tour } from "../app/js/calculs/rythme.js";

const base = (cle, plus = {}) => ({ ...moisVide(cle), comptes: [{ id: "c", personne: "p", nom: "Compte courant", solde: 0 }], ...plus });
const C = (o) => ({ id: "x", nom: "Cotisations", montant: 61000, compte: "c", etat: "avenir", jour: 30, ...o });

test("une charge par trimestre attend son tour, puis revient seule", () => {
  let m = base("2026-09", { charges: [C({ tous: 3, du: "2026-09" }), C({ id: "l", nom: "Loyer", montant: 50000 })] }); const vus = [];
  for (const k of ["2026-10", "2026-11", "2026-12", "2027-01", "2027-02", "2027-03"]) { m = moisSuivant(m, k); vus.push([k, m.charges.map((x) => x.id).join(), dormeurs(m, "charges").length]); assert.equal(m.charges.find((x) => x.id === "l").etat, "avenir"); }
  assert.deepEqual(vus, [["2026-10", "l", 1], ["2026-11", "l", 1], ["2026-12", "l,x", 0], ["2027-01", "l", 1], ["2027-02", "l", 1], ["2027-03", "l,x", 0]]);
  assert.equal(m.charges.find((x) => x.id === "x").montant, 61000); assert.ok(!("dort" in moisSuivant(base("2026-09"), "2026-10")));
});
test("une fois par an, des mois sautés, un compte parti", () => {
  const m = base("2026-10", { revenus: [{ id: "r", nom: "Prime", montant: 9000, tous: 12, du: "2026-10", compte: "vieux", etat: "inclus" }] }); const n = moisSuivant(m, "2027-03"); assert.equal(n.revenus.length, 0); assert.equal(dormeurs(n, "revenus")[0].compte, "c"); assert.equal(moisSuivant(n, "2027-10").revenus[0].etat, null);
  assert.equal(prochainMois({ tous: 12, du: "2026-10" }, "2026-10"), "2027-10"); assert.equal(prochainMois({}, "2026-12"), "2027-01"); assert.deepEqual(tour(3, "2026-11"), ["2026-11", "2026-12", "2027-01"]); assert.ok(tombe({ tous: 3, du: "2026-09" }, "2026-06"));
});
test("les mois déjà préparés suivent : ajout, montant, rythme, arrêt", () => {
  const T = () => ({ "2026-09": base("2026-09"), "2026-10": base("2026-10"), "2026-12": base("2026-12") }), t = T(); ajouterSuite(t, "2026-09", "charges", C({ tous: 3, du: "2026-09" }));
  assert.deepEqual([t["2026-10"].charges.length, dormeurs(t["2026-10"], "charges").length, t["2026-12"].charges.length], [0, 1, 1]);
  changerSuite(t, "2026-09", "charges", "x", { montant: 70000 }, { des: "2026-09" }); assert.equal(dormeurs(t["2026-10"], "charges")[0].montant, 70000); assert.equal(t["2026-12"].charges[0].montant, 70000);
  arreterSuite(t, "2026-09", "charges", "x"); assert.deepEqual([t["2026-10"].dort, t["2026-12"].charges.length], [undefined, 0]);
  const u = T(), a = C({}), b = C({ tous: 3, du: "2026-09" }); suivreLigne(u, "2026-09", "charges", null, { ...a }); assert.equal(u["2026-10"].charges.length, 1); suivreLigne(u, "2026-09", "charges", a, b); assert.deepEqual([u["2026-10"].charges.length, dormeurs(u["2026-10"], "charges").length, u["2026-12"].charges.length], [0, 1, 1]);
  suivreLigne(u, "2026-09", "charges", b, a); assert.deepEqual([u["2026-10"].charges.length, u["2026-10"].dort], [1, undefined]); suivreLigne(u, "2026-09", "charges", b, null); assert.equal(u["2026-12"].charges.length, 0);
});
