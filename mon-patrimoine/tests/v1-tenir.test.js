// Défaut 1 : « 57 € par jour » avec 40 € en banque. Chaque attendu est calculé à la main, à part du code.
import test from "node:test"; import assert from "node:assert/strict";
import { idees } from "../app/js/pepite/idees.js";
import { bilan, jusquau, moisVide, parJour } from "../app/js/calculs/budget.js";
const J = (n, m = 9) => new Date(2026, m, n, 12), compte = (solde, x = {}) => ({ id: "a", nom: "Courant", solde, ...x });
const ligne = (id, nom, montant, etat, jour) => ({ id, nom, montant, etat, compte: "a", ...(jour ? { jour } : {}) }), poste = (budget, ops = []) => ({ id: "c", nom: "Courses", budget, compte: "a", ops });
// Personne 13 : 1 420 € de salaire le 28, CAF et pension sans date, 570 € de budgets.
const P13 = (solde, x = {}) => ({ ...moisVide("2026-10"), genere: 1, comptes: [compte(solde)], revenus: [ligne("s", "Salaire", 142000, "avenir", 28), ligne("f", "CAF", 19500, "avenir"), ligne("p", "Pension", 18000, "avenir")], charges: [ligne("m", "Mutuelle", 4600, "avenir", 25), ligne("k", "Cantine", 6000, "avenir", 26)], depenses: [poste(57000)], ...x });

test("1 : le 22 avec 40 € et la paye le 28, il manque de l'argent avant la paye", () => {
  const m = P13(4000), x = jusquau(m, { jour: J(22) }); assert.equal(x.au, 28); assert.equal(x.revenu.nom, "Salaire"); assert.equal(x.jours, 6, "du 22 au 27");
  assert.equal(x.reste, 4000 - 4600 - 6000); assert.equal(x.parJour, 0); assert.equal(x.tient, false); assert.equal(x.serre, true); assert.deepEqual(x.attendus.map((r) => r.nom), ["CAF", "Pension"], "l'argent sans date n'est pas compté");
  assert.equal(Math.floor(parJour(bilan(m), "2026-10", J(22)) / 100), 57, "le chiffre trompeur d'avant");
});
test("1 : même avec la CAF et la pension, le montant par jour est celui d'ici la paye", () => {
  const m = P13(4000); m.revenus = m.revenus.map((r) => (r.jour ? r : { ...r, etat: "passe" })); const x = jusquau(m, { jour: J(22) });
  assert.equal(x.reste, 30900, "40 + 195 + 180 - 46 - 60 = 309"); assert.equal(x.parJour, 5150); assert.equal(x.prevu, 34200, "6 jours à 57 €"); assert.equal(x.tient, false); assert.equal(x.serre, true);
});
test("1 : le 1er avec 900 €, le compte ne tient pas au rythme prévu jusqu'au 28", () => {
  const m = P13(90000, { charges: [ligne("l", "Loyer", 38000, "avenir", 5), ligne("m", "Mutuelle", 4600, "avenir", 25), ligne("k", "Cantine", 6000, "avenir", 26)] }), x = jusquau(m, { jour: J(1) });
  assert.equal(x.reste, 41400); assert.equal(x.jours, 27); assert.equal(x.parJour, 1533); assert.equal(x.tient, false); assert.equal(x.serre, true);
});
test("1 : plusieurs revenus, le creux le plus serré est retenu, pas forcément le premier", () => {
  const m = P13(30000, { revenus: [ligne("f", "CAF", 5000, "avenir", 5), ligne("s", "Salaire", 142000, "avenir", 28)], charges: [ligne("l", "Loyer", 25000, "avenir", 10)] }), x = jusquau(m, { jour: J(2) });
  assert.equal(x.au, 28); assert.equal(x.reste, 10000, "300 + 50 - 250"); assert.equal(x.jours, 26);
  const y = jusquau({ ...m, revenus: [ligne("f", "CAF", 20000, "avenir", 5), m.revenus[1]], charges: [ligne("l", "Loyer", 29000, "avenir", 3)] }, { jour: J(2) }); assert.equal(y.au, 5, "10 € pour 3 jours, avant la CAF"); assert.equal(y.reste, 1000); assert.equal(y.jours, 3);
});
test("1 : une date absente n'est jamais inventée", () => {
  const m = P13(50000, { charges: [ligne("l", "Loyer", 40000, "avenir")] }), x = jusquau(m, { jour: J(22) }); assert.equal(x.reste, 10000, "le loyer sans date est compté tout de suite"); assert.deepEqual(x.sansDate.map((c) => c.nom), ["Loyer"]);
  const y = jusquau({ ...m, revenus: [ligne("s", "Salaire", 142000, "avenir")] }, { jour: J(22) }); assert.equal(y.revenu, null, "sans date, pas de « jusqu'au »"); assert.equal(y.au, 31); assert.equal(y.reste, 10000); assert.deepEqual(y.attendus.map((r) => r.nom), ["Salaire"]);
  const z = jusquau({ ...m, revenus: [ligne("s", "Salaire", 142000, "avenir", 20)] }, { jour: J(22) }); assert.equal(z.revenu, null, "un salaire en retard n'est pas compté comme sûr"); assert.equal(z.attendus.length, 1);
});
test("1 : un mois à l'aise ne change pas, et la fin de mois retombe sur le même compte", () => {
  const m = P13(300000, { revenus: [ligne("s", "Salaire", 142000, "avenir", 28)] }), x = jusquau(m, { jour: J(22) }); assert.equal(x.serre, false); assert.equal(x.tient, true);
  const n = P13(4000, { revenus: [ligne("s", "Salaire", 142000, "passe", 28)] }), b = bilan(n), y = jusquau(n, { jour: J(29) }); assert.equal(y.reste, b.sansDepenser); assert.equal(y.jours, 3); assert.equal(y.serre, false); assert.equal(y.au, 31);
});
test("1 : dépenses notées, versements, soldes déjà à jour : l'argent en main est juste", () => {
  const m = P13(100000, { charges: [ligne("i", "Internet", 3000, "inclus", 5), ligne("t", "Téléphone", 1000, "passe", 8)], depenses: [poste(57000, [{ id: "1", montant: 10000, inclus: true }, { id: "2", montant: 2500 }])], versements: [{ id: "v", montant: 20000 }, { id: "w", montant: 700, inclus: true }] });
  assert.equal(jusquau(m, { jour: J(22) }).reste, 100000 - 1000 - 2500 - 20000);
});
test("1 : « est-ce que je tiens jusqu'au 28 ? » et les jours impossibles", () => {
  const m = P13(30900 + 10600 - 37500 + 37500); assert.equal(jusquau(m, { jour: J(22), au: 28 }).tient, false); assert.equal(jusquau(m, { jour: J(22), au: 24 }).reste, 41500); assert.equal(jusquau(m, { jour: J(22), au: 24 }).jours, 3); assert.equal(jusquau(m, { jour: J(22), au: 24 }).tient, true);
  for (const au of [21, 0, 32, 28.5, NaN]) assert.equal(jusquau(m, { jour: J(22), au }), null, String(au)); assert.equal(jusquau(m, { jour: J(2, 10) }), null, "mois passé"); assert.equal(jusquau({ ...m, comptes: [compte(null)] }, { jour: J(22) }), null); assert.equal(jusquau(moisVide("2026-10"), { jour: J(22) }), null);
  const f = jusquau(P13(30000), { jour: J(22, 8) }); assert.equal(f.jours, 27, "mois préparé d'avance : du 1er au 27"); assert.equal(f.reste, 30000 - 10600);
  const un = jusquau(P13(30000, { revenus: [ligne("s", "Salaire", 142000, "avenir", 1)] }), { jour: J(22, 8) }); assert.equal(un.revenu, null); assert.equal(un.reste, 30000 + 142000 - 10600);
});
test("1 : une paye le 31 arrive aussi dans un mois de 30 jours", () => {
  const m = { ...P13(9000, { cle: "2026-11", charges: [ligne("l", "Loyer", 1000, "avenir", 31)], revenus: [ligne("s", "Salaire", 142000, "avenir", 31)] }) }, x = jusquau(m, { jour: J(22, 10) }); assert.equal(x.au, 30); assert.equal(x.revenu.id, "s"); assert.equal(x.reste, 9000); assert.equal(x.jours, 8);
});
test("1 : contre la simulation jour par jour, mille mois au hasard", () => {
  let g = 5; const alea = (n) => { g = (g * 1103515245 + 12345) & 0x7fffffff; return (g >> 8) % n; };
  for (let k = 0; k < 1000; k++) {
    const T = (n, max) => Array.from({ length: alea(n) }, (_, i) => ligne("x" + i, "L" + i, 1 + alea(max), ["avenir", "passe", "inclus"][alea(3)], alea(4) ? 1 + alea(31) : 0));
    const m = { ...moisVide("2026-10"), comptes: [compte(alea(300000) - 40000)], revenus: T(5, 200000), charges: T(6, 60000), depenses: [poste(alea(90000), Array.from({ length: alea(3) }, (_, i) => ({ id: "o" + i, montant: alea(20000), inclus: !alea(2) })))] }, j = 1 + alea(31), x = jusquau(m, { jour: J(j) });
    const main = m.comptes[0].solde + m.revenus.filter((r) => r.etat === "passe").reduce((t, r) => t + r.montant, 0) - m.charges.filter((r) => r.etat === "passe").reduce((t, r) => t + r.montant, 0) - m.depenses[0].ops.filter((o) => !o.inclus).reduce((t, o) => t + o.montant, 0);
    // on dépense x.parJour chaque jour, les charges sans date partent aujourd'hui : le compte ne passe jamais sous zéro
    let v = main, bas = Infinity; for (let d = j; d <= 31; d++) { v += m.revenus.filter((r) => r.etat === "avenir" && r.jour === d && d > j).reduce((t, r) => t + r.montant, 0); v -= m.charges.filter((c) => c.etat === "avenir" && (d === j ? !(c.jour > j) : c.jour === d)).reduce((t, c) => t + c.montant, 0); v -= x.parJour; bas = Math.min(bas, v); }
    if (x.reste >= 0) assert.ok(bas >= 0, `mois ${k} : ${bas}`); else assert.ok(bas < 0);
    if (x.reste >= 0 && x.parJour) { let w = main, creux = Infinity; for (let d = j; d <= 31; d++) { w += m.revenus.filter((r) => r.etat === "avenir" && r.jour === d && d > j).reduce((t, r) => t + r.montant, 0); w -= m.charges.filter((c) => c.etat === "avenir" && (d === j ? !(c.jour > j) : c.jour === d)).reduce((t, c) => t + c.montant, 0); w -= x.parJour + 1; creux = Math.min(creux, w); } assert.ok(creux < 0, "un centime de plus par jour ne tiendrait pas"); }
  }
});
test("1 : Pépite prévient avant la paye, sans montant dans le titre, et se tait quand tout va bien", () => {
  const E = (m) => ({ parcours: "budget", courant: "2026-10", personnes: [{ id: "p", nom: "Alix" }], mois: { "2026-10": { ...m, genere: +J(1), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 } } }, actifs: [], histo: [], reglages: {} }), voir = (m, j) => idees(E(m), J(j)).filter((x) => ["tenir", "trop-juste"].includes(x.sujet));
  const a = voir(P13(4000), 21); assert.equal(a.length, 1); assert.match(a[0].titre, /avant « Salaire »/); assert.match(a[0].texte, /66\s€ avant le 28/); assert.doesNotMatch(a[0].titre, /€/); assert.equal(a[0].dit, false, "une carte visible sur l'accueil");
  const b = voir(P13(90000, { charges: [ligne("l", "Loyer", 38000, "avenir", 5), ligne("m", "Mutuelle", 4600, "avenir", 25), ligne("k", "Cantine", 6000, "avenir", 26)] }), 1); assert.equal(b.length, 1); assert.match(b[0].texte, /414\s€ jusqu’au 28, soit 15\s€ par jour/);
  assert.deepEqual(voir(P13(300000), 10), []); assert.deepEqual(voir({ ...P13(4000), comptes: [compte(4000, { estime: true })] }, 21), [], "soldes estimés : pas d'alerte");
});
