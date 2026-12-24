// Dépenses payées depuis plusieurs comptes, catégories et changement de mois. Chaque attendu est calculé à la main, à part du code.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Bu from "../app/js/calculs/budget.js";

const { bilan, moisVide, nouvellePhoto, repartir, comptesDe, partsDe, mettreComptes, mettreBudget, mettrePart, retirerComptes, garderOps, deviner } = Bu;
const tenir = new Map(), stock = { getItem: (k) => tenir.get(k) ?? null, setItem: (k, v) => tenir.set(k, v), removeItem: (k) => tenir.delete(k) };
Object.assign(globalThis, { window: { localStorage: stock }, addEventListener() {}, document: { addEventListener() {} } });
const Etat = await import("../app/js/etat.js");

let g = 11; const alea = (n) => { g = (g * 1103515245 + 12345) & 0x7fffffff; return (g >> 8) % n; };
const S = (L, f = (x) => x) => L.reduce((t, x) => t + f(x), 0);
const deux = (ops = [], x = {}) => ({ ...moisVide("2026-12"), genere: 1, comptes: [{ id: "a", nom: "A", solde: 100000 }, { id: "b", nom: "B", solde: 100000 }], depenses: [{ id: "c", nom: "Courses", budget: 80000, compte: "a", comptes: ["a", "b"], parts: { a: 40000, b: 40000 }, ops, ...x }] });
const fins = (m, o) => Object.fromEntries(bilan(m, o).parCompte.map((c) => [c.id, c.fin]));

// --- partager un montant ----------------------------------------------------------------------------
test("repartir : au centime, en gardant les proportions, à parts égales si rien ne pèse", () => {
  assert.deepEqual(repartir(10000, [1, 1, 1]), [3334, 3333, 3333]); assert.deepEqual(repartir(80000, [0, 0]), [40000, 40000]); assert.deepEqual(repartir(60000, [40000, 20000]), [40000, 20000]);
  assert.deepEqual(repartir(100, [0, 5]), [0, 100]); assert.deepEqual(repartir(0, [3, 1]), [0, 0]); assert.deepEqual(repartir(5, []), []);
  for (let k = 0; k < 500; k++) { const T = alea(9000000), P = Array.from({ length: 1 + alea(6) }, () => alea(3) * alea(400000)), R = repartir(T, P), W = S(P); assert.equal(S(R), T); R.forEach((r, i) => { assert.ok(r >= 0); if (W) assert.ok(Math.abs(r - (T * P[i]) / W) < 1.0001, JSON.stringify([T, P, R])); }); }
});

// --- 17 : le calcul -----------------------------------------------------------------------------------
test("17 : 400 + 400 prévus, 600 et 100 dépensés : il reste 100 €, sur le deuxième compte", () => {
  const m = deux([{ id: "1", montant: 60000, compte: "a" }, { id: "2", montant: 10000, compte: "b" }]), b = bilan(m);
  assert.equal(b.resteBudgets, 10000); assert.equal(b.fin, 200000 - 80000); assert.deepEqual(fins(m), { a: 100000 - 60000, b: 100000 - 10000 - 10000 });
});
test("17 : rien de dépensé, chacun prévoit sa part ; dépense sans compte = premier compte", () => {
  assert.deepEqual(fins(deux()), { a: 60000, b: 60000 }); assert.deepEqual(fins(deux([{ id: "1", montant: 10000 }])), { a: 60000, b: 60000 });
  assert.deepEqual(fins(deux([{ id: "1", montant: 10000 }]), { fini: true }), { a: 90000, b: 100000 }, "mois fini : seul le noté compte");
  assert.deepEqual(fins(deux([{ id: "1", montant: 90000, compte: "b" }])), { a: 100000, b: 10000 }, "tout est dépassé : plus rien à venir");
});
test("17 : le reste se partage au prorata de ce qui manque à chacun", () => {
  // trois comptes, 300 + 200 + 100 ; 450 dépensés sur le premier : reste 150, manques 200 et 100, donc 100 et 50.
  const m = { ...deux(), comptes: ["a", "b", "c"].map((id) => ({ id, solde: 100000 })), depenses: [{ id: "x", budget: 60000, compte: "a", comptes: ["a", "b", "c"], parts: { a: 30000, b: 20000, c: 10000 }, ops: [{ id: "1", montant: 45000, compte: "a" }] }] };
  assert.deepEqual(fins(m), { a: 55000, b: 90000, c: 95000 }); assert.equal(bilan(m).fin, 240000);
});
test("17 : 1 000 mois au hasard, la somme des comptes égale toujours le reste", () => {
  const ids = ["a", "b", "c", "d"], etats = [null, "avenir", "passe", "inclus"];
  for (let k = 0; k < 1000; k++) {
    const n = 1 + alea(4), C = ids.slice(0, n), qui = () => [...C, "perdu", undefined][alea(n + (alea(9) ? 0 : 2))];
    const depenses = Array.from({ length: alea(5) }, (_, i) => {
      const L = C.filter(() => alea(2)), budget = alea(6) ? alea(90000) : null, d = { id: "d" + i, budget, compte: L[0] ?? qui(), ops: Array.from({ length: alea(5) }, (_, j) => ({ id: "o" + j, montant: alea(5) ? alea(60000) : -alea(9000), ...(alea(2) ? { compte: qui() } : {}), ...(alea(3) ? {} : { inclus: true }) })) };
      if (L.length > 1) { d.comptes = L; if (alea(5)) d.parts = Object.fromEntries(L.map((c) => [c, alea(4) ? alea(50000) : 0])); } return d;
    });
    const L = (p, e) => Array.from({ length: alea(5) }, (_, i) => ({ id: p + i, montant: alea(9) ? alea(150000) : null, etat: e[alea(e.length)], compte: qui() }));
    const m = { ...moisVide("2026-12"), comptes: C.map((id) => ({ id, solde: alea(300000) - 50000 })), depenses, charges: L("c", etats.slice(1)), revenus: L("r", etats) };
    for (const fini of [false, true]) { const b = bilan(m, { fini }); assert.equal(S(b.parCompte, (c) => c.fin), b.fin, JSON.stringify(m)); }
    // Recopier les vrais soldes ne change ni le reste ni celui de chaque compte.
    const b = bilan(m), solde = Object.fromEntries(m.comptes.map((c) => [c.id, c.solde])), ou = (c) => (C.includes(c) ? c : C[0]);
    for (const d of depenses) for (const o of d.ops) if (!o.inclus) solde[ou(o.compte ?? d.compte)] -= o.montant;
    for (const r of m.revenus) if (r.etat === "passe") solde[ou(r.compte)] += r.montant || 0; for (const c of m.charges) if (c.etat === "passe") solde[ou(c.compte)] -= c.montant || 0;
    if (depenses.every((d) => d.ops.every((o) => !o.compte || C.includes(o.compte)))) { const p = bilan(nouvellePhoto(m, solde)); assert.equal(p.fin, b.fin); assert.deepEqual(p.parCompte.map((c) => c.fin), b.parCompte.map((c) => c.fin)); }
  }
});

// --- 17 : les gestes ------------------------------------------------------------------------------------
test("17 : cocher des comptes, partage égal au départ ; en retirer un donne sa part aux autres", () => {
  const d = { id: "c", budget: 80000, compte: "a", ops: [] }; assert.deepEqual(comptesDe(d), ["a"]); assert.deepEqual(partsDe(d), { a: 80000 });
  const x = mettreComptes(d, ["a", "b"]); assert.deepEqual([x.compte, x.comptes, x.parts], ["a", ["a", "b"], { a: 40000, b: 40000 }]);
  const y = mettreComptes(x, ["a", "b", "c"]); assert.deepEqual(y.parts, { a: 26667, b: 26667, c: 26666 }); assert.deepEqual(mettreComptes(y, ["b"]), { id: "c", budget: 80000, compte: "b", ops: [] }, "un seul compte : le poste redevient simple");
  const z = mettreComptes({ ...x, parts: { a: 60000, b: 20000 } }, ["a", "b", "c", "d"]); assert.deepEqual(z.parts, { a: 30000, b: 10000, c: 20000, d: 20000 }, "les nouveaux prennent une part moyenne, les anciens gardent leur rapport");
  assert.deepEqual(mettreComptes({ ...z }, ["a", "b"]).parts, { a: 60000, b: 20000 }); assert.deepEqual(mettreComptes({ ...d, budget: null }, ["a", "b"]).parts, { a: 0, b: 0 }); assert.equal(mettreComptes({ ...d, budget: null }, ["a", "b"]).budget, null);
});
test("17 : le total suit les parts, changer le total garde les proportions", () => {
  const x = { id: "c", budget: 90000, compte: "a", comptes: ["a", "b"], parts: { a: 60000, b: 30000 }, ops: [] };
  assert.deepEqual(mettrePart(x, "b", 45000), { ...x, budget: 105000, parts: { a: 60000, b: 45000 } }); assert.deepEqual(mettrePart(x, "b", null).budget, 60000);
  assert.deepEqual(mettreBudget(x, 30000).parts, { a: 20000, b: 10000 }); assert.deepEqual(mettreBudget({ id: "s", budget: 1, compte: "a" }, 5), { id: "s", budget: 5, compte: "a" });
  const vide = mettreBudget(x, null); assert.equal(vide.budget, null); assert.deepEqual(mettreBudget(vide, 30000).parts, { a: 20000, b: 10000 }, "effacer puis retaper ne perd pas le partage");
  assert.deepEqual(mettrePart({ id: "s", budget: null, compte: "a", ops: [] }, "a", 500), { id: "s", budget: 500, compte: "a", ops: [] });
  // Un total changé ailleurs, sans toucher aux parts : elles suivent à la lecture.
  assert.deepEqual(partsDe({ ...x, budget: 30000 }), { a: 20000, b: 10000 }); assert.deepEqual(partsDe({ ...x, parts: undefined }), { a: 45000, b: 45000 });
});
test("17 : supprimer un compte ne perd ni budget ni dépense", () => {
  const m = { ...deux([{ id: "1", montant: 5000, compte: "a" }, { id: "2", montant: 700, compte: "b" }]), charges: [{ id: "l", montant: 300, etat: "avenir", compte: "a" }], virementsFaits: [{ id: "v", de: "a", vers: "b", montant: 100 }] };
  m.depenses.push({ id: "e", budget: 9000, compte: "a", ops: [] }, { id: "t", budget: 9000, compte: "a", comptes: ["a", "b", "z"], parts: { a: 6000, b: 2000, z: 1000 }, ops: [] }); m.comptes.push({ id: "z", solde: 0 });
  const r = retirerComptes(m, ["a"]); assert.deepEqual(r.comptes.map((c) => c.id), ["b", "z"]); assert.equal(r.charges[0].compte, "b"); assert.deepEqual(r.virementsFaits, []);
  assert.deepEqual(r.depenses[0], { id: "c", nom: "Courses", budget: 80000, compte: "b", ops: [{ id: "1", montant: 5000 }, { id: "2", montant: 700, compte: "b" }] }); assert.equal(r.depenses[1].compte, "b"); assert.deepEqual(r.depenses[2].parts, { b: 6000, z: 3000 }); assert.equal(r.depenses[2].compte, "b");
  assert.equal(bilan(r).fin, bilan(m).fin - 100000, "seul le solde du compte parti manque"); assert.equal(S(bilan(r).parCompte, (c) => c.fin), bilan(r).fin);
});
test("17 : ranger les dépenses d'un poste ailleurs garde le compte qui a payé", () => {
  const m = deux([{ id: "1", montant: 5000, compte: "b" }, { id: "2", montant: 700 }]); m.depenses.push({ id: "z", nom: "Divers", fin: true, budget: 0, compte: "b", ops: [] }, { id: "s", nom: "Santé", budget: 3000, compte: "a", ops: [] });
  const r = garderOps(m, "c", "neuf"); assert.deepEqual(r.depenses[0].ops, [{ id: "1", montant: 5000, compte: "b", note: "Courses" }, { id: "2", montant: 700, compte: "a", note: "Courses" }]);
  assert.deepEqual(garderOps(m, "c", "neuf", "s").depenses[1].ops.map((o) => o.id), ["1", "2"], "au choix de la personne"); assert.equal(garderOps(m, "c", "neuf", "s").depenses[0].ops.length, 0);
});
test("17 : deviner ce qui est passé regarde les dépenses du bon compte", () => {
  const m = { ...deux([{ id: "1", montant: 30000, compte: "b" }]), revenus: [{ id: "s", montant: 200000, etat: "avenir", compte: "b" }] };
  assert.deepEqual([...deviner(m, { a: 100000, b: 100000 + 200000 - 30000 })], ["s"]); assert.deepEqual([...deviner(m, { a: 100000, b: 70000 })], []);
});
test("17 : relire garde les comptes et les parts propres, répare le reste", () => {
  const R = (d) => Etat.relire({ v: 1, actifs: [], mois: { "2026-12": { ...deux(), depenses: [{ id: "c", nom: "Courses", budget: 80000, ops: [], compte: "a", ...d }] } } }).mois["2026-12"].depenses[0];
  assert.deepEqual(R({ comptes: ["a", "b"], parts: { a: 50000, b: 30000 } }).parts, { a: 50000, b: 30000 }); assert.deepEqual(R({ comptes: ["a", "b"] }).parts, { a: 40000, b: 40000 }); assert.deepEqual(R({ comptes: ["b", "b", "x", 3], parts: 5 }), { id: "c", nom: "Courses", budget: 80000, ops: [], compte: "b" });
  assert.ok(!("comptes" in R({}))); assert.equal(R({ comptes: ["b", "a"] }).compte, "b"); assert.deepEqual(R({ ops: [{ id: "o", montant: 5, compte: "b" }, { id: "p", montant: 5, compte: "x" }] }).ops, [{ id: "o", montant: 5, compte: "b" }, { id: "p", montant: 5 }]);
});

// --- 19 : catégories ---------------------------------------------------------------------------------------
test("19 : renommer, ranger, supprimer valent pour ce mois et les suivants, jamais pour les mois passés", () => {
  const P = (cle, ops = []) => ({ ...moisVide(cle), comptes: [{ id: "a", solde: 1 }], depenses: [{ id: "c", nom: "Courses", icone: "x", budget: 1, compte: "a", ops }, { id: "r", nom: "Resto", icone: "y", budget: 2, compte: "a", ops: [] }, { id: "z", nom: "Autres dépenses", fin: true, budget: 3, compte: "a", ops: [] }] });
  const M = () => ({ "2026-11": P("2026-11"), "2026-12": P("2026-12"), "2027-01": P("2027-01", [{ id: "o", montant: 9 }]) }), noms = (m) => m.depenses.map((d) => d.nom);
  let t = M(); Bu.dansLaSuite(t, "2026-12", (m) => Bu.renommerPoste(m, "c", { nom: "Alimentation", icone: "k" })); assert.deepEqual(Object.values(t).map((m) => m.depenses[0].nom + m.depenses[0].icone), ["Coursesx", "Alimentationk", "Alimentationk"]);
  t = M(); Bu.dansLaSuite(t, "2026-12", (m) => Bu.rangerPostes(m, ["r", "c", "z"])); assert.deepEqual(Object.values(t).map(noms), [["Courses", "Resto", "Autres dépenses"], ["Resto", "Courses", "Autres dépenses"], ["Resto", "Courses", "Autres dépenses"]]);
  t = M(); Bu.dansLaSuite(t, "2026-12", (m) => garderOps(m, "c", "n", "r")); assert.equal(t["2026-11"].depenses.length, 3); assert.deepEqual(noms(t["2027-01"]), ["Resto", "Autres dépenses"]); assert.equal(t["2027-01"].depenses[0].ops[0].id, "o", "une dépense du mois suivant suit aussi");
  assert.equal(Bu.rangerPostes(P("2026-12"), ["z"]).depenses.length, 3, "un poste oublié n'est jamais perdu");
});
test("19 : il y a toujours un poste de secours, même renommé", () => {
  const m = { depenses: [{ id: "a", nom: "Courses" }, { id: "b", nom: "Le reste", fin: true }] }; assert.equal(Bu.secours(m).id, "b"); assert.equal(Bu.secours({ depenses: [{ id: "x", nom: "Autres dépenses" }] }).id, "x"); assert.equal(Bu.secours({ depenses: [] }), undefined);
  const r = Etat.relire({ v: 1, actifs: [], mois: { "2026-12": { depenses: [{ id: "x", nom: "Autres dépenses" }, { id: "y", nom: "Loisirs" }] } } }).mois["2026-12"].depenses; assert.equal(r[0].fin, true); assert.ok(!r[1].fin);
});

// --- 20 : changer de mois ------------------------------------------------------------------------------------
test("20 : le modèle d'un nouveau mois est le mois existant le plus proche avant lui, sinon après", () => {
  const c = ["2026-08", "2026-12", "2027-05"]; assert.equal(Bu.moisModele(c, "2027-03"), "2026-12"); assert.equal(Bu.moisModele(c, "2026-09"), "2026-08"); assert.equal(Bu.moisModele(c, "2026-01"), "2026-08"); assert.equal(Bu.moisModele(c, "2028-01"), "2027-05"); assert.equal(Bu.moisModele([], "2028-01"), null);
});
test("20 : partir de l'estimation, compte par compte, versements compris, et la quitter en tapant le vrai solde", () => {
  const m = { ...deux([{ id: "1", montant: 60000, compte: "a" }, { id: "2", montant: 10000, compte: "b" }]), versements: [{ id: "v", montant: 25000 }] }, E1 = Bu.estimation(m); // 400 et 800 €, moins 250 € mis de côté
  assert.equal(S(Object.values(E1)), bilan(m).finApres); assert.deepEqual(E1, { a: 40000, b: 55000 });
  const s = Bu.moisSuivant(m, "2027-01"), e = Bu.estimer(s, E1); assert.deepEqual(e.comptes.map((c) => [c.solde, c.estime]), [[40000, true], [55000, true]]);
  const p = nouvellePhoto(e, { a: 5, b: 6 }); assert.ok(p.comptes.every((c) => !("estime" in c))); assert.ok(Bu.moisSuivant(e, "2027-02").comptes.every((c) => c.solde === null && !("estime" in c)));
  assert.deepEqual(Bu.estimer({ ...s, comptes: [...s.comptes, { id: "n", solde: null }] }, E1).comptes[2], { id: "n", solde: null }, "un compte tout neuf reste à remplir");
  assert.equal(Bu.estimer({ ...s, revenus: [{ id: "r", montant: 1, etat: null }] }, E1).revenus[0].etat, "avenir", "ce qui reste fin décembre ne contient pas encore la paye de janvier");
});
test("20 : l'estimation suit un compte passé sous zéro sans changer le total", () => {
  const m = { ...deux([], { parts: { a: 80000, b: 0 }, budget: 80000 }), versements: [{ id: "v", montant: 190000 }] }; assert.equal(S(Object.values(Bu.estimation(m))), bilan(m).finApres);
});
test("20 : un mois rempli après coup compte ses budgets comme dépensés", () => {
  const m = { ...deux(), cle: "2020-03" }; Etat.E.parcours = "budget"; assert.equal(Etat.bilanDe({ ...m, genere: new Date(2020, 2, 10).getTime() }).fin, 200000, "généré pendant le mois, rien de noté"); assert.equal(Etat.bilanDe({ ...m, genere: new Date(2026, 11, 23).getTime() }).fin, 120000, "généré bien après : 800 € dépensés");
});
test("la date d'un solde saisi ne passe pas au mois suivant", () => {
  const n = Bu.moisSuivant({ ...moisVide("2026-12"), comptes: [{ id: "a", nom: "A", solde: 5000, soldeLe: "2026-12-20" }] }, "2027-01"); assert.deepEqual(n.comptes, [{ id: "a", nom: "A", solde: null }]);
});
test("deviner : plusieurs lignes qui expliquent l'écart au centime sont toutes proposées", () => {
  const m = { ...moisVide("2026-12"), genere: 1, comptes: [{ id: "a", solde: 18250 }, { id: "b", solde: 173800 }], revenus: [{ id: "s", montant: 210000, compte: "a", etat: "avenir" }], charges: [{ id: "l", montant: 95000, compte: "b", etat: "avenir" }, { id: "e", montant: 8740, compte: "b", etat: "avenir" }, { id: "t", montant: 1599, compte: "a", etat: "avenir" }], versements: [{ id: "v", montant: 40000 }] }, d = (a, b) => [...deviner(m, { a, b }, new Date(2026, 11, 20))].sort();
  assert.deepEqual(d(18250 + 210000 - 1599 - 40000, 173800 - 95000 - 8740), ["e", "l", "s", "t"]);        // paye, téléphone et 400 € mis de côté d'un côté, loyer et électricité de l'autre
  assert.deepEqual(d(18250, 173800), []); assert.deepEqual(d(18250 + 210000 - 1599 - 5000, 173800), ["s"]);      // 50 € jamais notés : la paye seule reste probable
  const plein = { ...m, comptes: [{ id: "a", solde: 10000 }], charges: [{ id: "g", montant: 130000, compte: "a", etat: "avenir" }], versements: [] };
  assert.deepEqual([...deviner(plein, { a: 90000 }, new Date(2026, 11, 20))].sort(), ["g", "s"]);              // 2 100 arrivés et 1 300 partis : la hausse de 800 ne cache pas la paye
});
