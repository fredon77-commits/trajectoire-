// Le mois après le contre-essai : une paye plus petite que prévu, des budgets commencés le 18, un retour en arrière qui garde ce qui a été retapé, un mois fini avec son relevé. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
import { bilanDe } from "../app/js/etat.js";
import { auMois, bilan, budgetDuMois, compteDepuis, depenseVue, direAvant, finDuMois, finSure, partiAvant, prevuVu, rangerArrivee, recevoirTout, resteDe, moisSuivant, decaler } from "../app/js/calculs/budget.js";
import { etatPoste, phrase } from "../app/js/calculs/alertes.js";
import { elaguer, defaire } from "../app/js/calculs/surete.js";

const le = (j) => `${M().cle}-${String(j).padStart(2, "0")}`, n = () => +finDuMois(M().cle).slice(8), eur = (c) => `${c / 100} €`, clone = (x) => JSON.parse(JSON.stringify(x));
const du18 = () => { monde("vide", "budget"); const m = M(); m.partiel = le(18); m.genere = 1; Object.assign(m.comptes[0], { solde: 78000, soldeLe: le(18) }); m.depenses = [{ id: "co", nom: "Courses", budget: null, ops: [], compte: m.comptes[0].id }]; m.depenses[0] = budgetDuMois(m, m.depenses[0], 40000, new Date(`${le(18)}T12:00`)); return m; };

test("budget commencé le 18 : l’augmenter de 2 € ne change la fin du mois que de quelques euros", () => {
  const m = du18(), d = m.depenses[0], part = Math.round((40000 * (n() - 17)) / n() / 100) * 100; assert.equal(d.budget, part); d.ops = [{ id: "a", montant: 1000, date: le(18) }, { id: "b", montant: 6000, date: le(5), avant: true, inclus: true }];
  assert.deepEqual([depenseVue(d), prevuVu(d), partiAvant(d), auMois(d)], [1000, part, 6000, 40000]); const e = budgetDuMois(m, d, 40200, new Date(`${le(19)}T12:00`)); assert.ok(Math.abs(e.budget - part) <= 200, `${e.budget} au lieu de ${part}`); assert.equal(e.prorata, d.prorata);
});
test("dire ce qui était parti avant le 18 : le budget se compte sur tout le mois", () => {
  const m = du18(), d = direAvant(m, m.depenses[0], 12000, "z"); assert.equal(compteDepuis(d), null); assert.deepEqual([prevuVu(d), depenseVue(d), resteDe(d)], [40000, 12000, 28000]); const o = d.ops[0]; assert.ok(o.avant && o.inclus && o.date === le(17));
  const r = direAvant(m, m.depenses[0], 0, "z"); assert.deepEqual([prevuVu(r), depenseVue(r), resteDe(r), (r.ops || []).length], [40000, 0, 40000, 0]); assert.equal(budgetDuMois(m, r, 41000, new Date(`${le(20)}T12:00`)).budget, 41000, "elle l’a dit, on ne devine plus");
  const y = { ...m.depenses[0], ops: [{ id: "b", montant: 6000, date: le(5), avant: true, inclus: true }] }; assert.equal(depenseVue(direAvant(m, y, 10000, "z")), 10000, "ce qui était déjà noté en fait partie");
});
test("au-dessus de la part du 18, mais pas du budget du mois : pas de « de trop »", () => {
  const m = du18(), d = m.depenses[0], part = d.budget; d.ops = [{ id: "a", montant: part + 1000, date: le(20) }]; assert.equal(etatPoste(d).niveau, "seuil"); assert.match(phrase(d, eur), /Plus vite que prévu/); d.ops[0].montant = 41000; assert.equal(etatPoste(d).niveau, "trop"); assert.match(phrase(d, eur), /de trop/);
});
test("« c’est tout, rien d’autre n’arrive » : la paye du mois devient ce qui est arrivé", () => {
  monde("vide", "budget"); const m = M(), c = m.comptes[0]; m.genere = 1; Object.assign(c, { solde: 50000, soldeLe: le(12) }); m.revenus = [{ id: "p", nom: "Salaire", montant: 40000, jour: 11, compte: c.id }];
  const x = rangerArrivee(m, { trop: 36200, compte: c.id }, "tout:p", "z", 12); assert.equal(x.revenus.length, 1); assert.deepEqual([x.revenus[0].montant, x.revenus[0].etat, x.revenus[0].prevu], [36200, "inclus", 40000]); assert.equal(moisSuivant(x, decaler(m.cle, 1)).revenus[0].montant, 40000, "le mois d’après reprend le montant prévu");
  const deux = recevoirTout({ ...m, revenus: [{ ...m.revenus[0], montant: 20000, prevu: 40000 }, { id: "q", partDe: "p", nom: "Salaire (reçu)", montant: 20000, etat: "inclus", compte: c.id }] }, "p", 5000, "z", "inclus"); assert.equal(deux.revenus.reduce((t, r) => t + (r.etat === "avenir" || !r.etat ? r.montant : 0), 0), 0); assert.equal(deux.revenus.reduce((t, r) => t + r.montant, 0), 25000);
});
test("mois fini, relevé jusqu’au bout : ce que la banque n’a jamais vu ne change pas le solde", () => {
  monde("vide", "budget"); const cle = decaler(M().cle, -1), f = finDuMois(cle), c = { ...M().comptes[0], solde: 226500, soldeLe: `${cle}-${+f.slice(8) - 1}` }, m = { ...clone(M()), cle, genere: 1, comptes: [c], depenses: [], revenus: [{ id: "v", nom: "Vente", montant: 8000, jour: 20, compte: c.id, unefois: true }], charges: [{ id: "b", nom: "Box", montant: 2900, jour: 18, compte: c.id }], releves: [{ id: "r", compte: c.id, du: `${cle}-01`, au: c.soldeLe, ops: [] }] };
  const F = { fini: true }; assert.equal(bilan(m, F).finApres, 226500); assert.equal(finSure(m), true); assert.equal(finSure({ ...m, releves: [] }), false); assert.notEqual(bilan({ ...m, releves: [] }, F).finApres, 226500);
  const tard = { ...m, charges: [{ id: "t", nom: "Loyer", montant: 50000, jour: +f.slice(8), compte: c.id }], revenus: [] }; if (new Date(`${f}T12:00`).getDay() % 6) assert.equal(bilan(tard, F).finApres, 176500, "partie le lendemain du relevé, elle compte encore");
});
test("revenir en arrière garde ce que la personne a retapé depuis", () => {
  monde("simple", "budget"); const avant = clone(E()), m = M(), c = m.comptes[0]; c.solde = 135000; c.soldeLe = le(3); m.charges.push({ id: "neuve", nom: "Exemple", montant: 1300, jour: 18, compte: c.id }); const [a, b] = elaguer(avant, clone(E())); c.solde = 130000; c.soldeLe = le(4); const r = defaire(a, b, clone(E())).mois[m.cle];
  assert.deepEqual([r.comptes[0].solde, r.comptes[0].soldeLe], [130000, le(4)]); assert.ok(!r.charges.some((y) => y.id === "neuve")); assert.equal(r.charges.length, avant.mois[m.cle].charges.length);
});
