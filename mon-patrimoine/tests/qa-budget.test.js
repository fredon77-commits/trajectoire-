// Défauts trouvés pendant les essais du budget. Chaque attendu est calculé à la main, à part du code.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Bu from "../app/js/calculs/budget.js";
import { IDEES } from "../app/js/contenu/classes.js";

const { bilan, moisSuivant, moisVide, nouvellePhoto, manquePour, virements, meteo } = Bu;
const tenir = new Map(), stock = { getItem: (k) => tenir.get(k) ?? null, setItem: (k, v) => tenir.set(k, v), removeItem: (k) => tenir.delete(k) };
Object.assign(globalThis, { window: { localStorage: stock }, addEventListener() {}, document: { addEventListener() {} } });
const Etat = await import("../app/js/etat.js");

let g = 7; const alea = (n) => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g % n; };
const compte = (id, solde, x = {}) => ({ id, nom: id, solde, personne: id, ...x });
// 1 540 € de paye, 720 € de loyer à venir, 69,99 € déjà passés, 500 € de budgets dont 60 € jamais dépensés.
const cas = () => ({ ...moisVide("2026-12"), genere: 1, comptes: [compte("a", 60005)], charges: [{ id: "l", nom: "Loyer", montant: 72000, etat: "avenir", compte: "a" }, { id: "i", nom: "Internet", montant: 6999, etat: "inclus", compte: "a" }], revenus: [{ id: "s", nom: "Salaire", montant: 154000, etat: "avenir", compte: "a" }], depenses: [{ id: "c", nom: "Courses", budget: 50000, compte: "a", ops: [{ id: "o", montant: 44000 }] }] });
const FIN = 60005 + 154000 - 72000 - 50000;

// --- D1 : dire « déjà sur mon compte » après avoir généré ----------------------------------------
test("D1 : mois généré, « déjà arrivé » ou « déjà passée » dans l'étape ne change pas le reste", () => {
  const m = cas(); assert.equal(bilan(m).fin, FIN);
  for (const l of ["revenus", "charges"]) { const n = { ...m, [l]: m[l].map((x) => Bu.marquer(m, x, true)) }; assert.equal(bilan(n).fin, FIN, l); assert.ok(n[l].every(Bu.estPassee)); }
  assert.equal(Bu.marquer(m, m.revenus[0], true).etat, "passe");
});
test("D1 : avant de générer, « déjà arrivé » veut dire « dans le solde que je viens de taper »", () => {
  const m = { ...cas(), genere: null }; assert.equal(Bu.marquer(m, m.revenus[0], true).etat, "inclus"); assert.equal(Bu.marquer(m, { ...m.revenus[0], etat: "inclus" }, false).etat, "avenir");
});
test("D1 : un faux geste sur une ligne déjà dans le solde se répare en la touchant encore", () => {
  const m = cas(), x = m.charges[1], y = Bu.marquer(m, x, false); assert.equal(y.etat, "avenir"); assert.deepEqual(Bu.marquer(m, y, true), x);
  assert.equal(Bu.marquer(m, x, true).etat, "inclus", "déjà dedans : rien ne bouge");
  const p = nouvellePhoto({ ...m, charges: [m.charges[0], y] }, { a: 1 }); assert.equal(Bu.marquer(p, p.charges[1], true).etat, "passe", "après un nouveau solde, l'ancien repère est oublié");
});

// --- D2 : soldes recopiés sans avoir coché la paye --------------------------------------------------
test("D2 : la hausse du solde fait proposer la paye, et le reste ne la compte plus deux fois", () => {
  const m = cas(), neuf = { a: 60005 + 154000 - 44000 }, P = Bu.deviner(m, neuf, new Date(2026, 11, 23)); assert.deepEqual([...P], ["s"]);
  assert.equal(bilan(nouvellePhoto(m, neuf)).fin, FIN + 154000, "sans rien dire, la paye est comptée deux fois");
  assert.equal(bilan(nouvellePhoto(m, neuf, P)).fin, FIN); assert.equal(nouvellePhoto(m, neuf, P).revenus[0].etat, "inclus");
});
test("D2 : paye et loyer passés ensemble ; solde inchangé ; hausse trop petite ; date passée", () => {
  const m = cas(), j = new Date(2026, 11, 23), d = (a, mois = m) => [...Bu.deviner(mois, { a }, j)].sort(), base = 60005 - 44000;
  assert.deepEqual(d(base + 154000 - 72000), ["l", "s"]); assert.deepEqual(d(base), []); assert.deepEqual(d(base + 21000), []); assert.deepEqual(d(null), []); assert.deepEqual(d(NaN), []);
  const date = { ...m, charges: [{ ...m.charges[0], jour: 5 }] }; assert.deepEqual(d(base - 80000, date), ["l"], "le loyer du 5 est passé, plus 80 € non notés"); assert.deepEqual(d(base - 80000), [], "sans date, je ne devine pas"); assert.deepEqual(d(base, date), [], "le solde n'a pas bougé : le loyer n'est pas passé");
});
test("D2 : 300 mois au hasard, ce qu'on coche dans la feuille des soldes laisse le reste juste", () => {
  for (let k = 0; k < 300; k++) {
    const m = { ...cas(), comptes: [compte("a", alea(200000)), compte("b", alea(200000))], charges: Array.from({ length: alea(6) }, (_, i) => ({ id: "c" + i, montant: alea(90000), etat: ["avenir", "passe", "inclus"][alea(3)], compte: "ab"[alea(2)] })), revenus: Array.from({ length: alea(4) }, (_, i) => ({ id: "r" + i, montant: alea(200000), etat: [null, "avenir", "passe", "inclus"][alea(4)], compte: "ab"[alea(2)] })), depenses: [] };
    const vus = new Set([...m.charges, ...m.revenus].filter((x) => !["passe", "inclus"].includes(x.etat) && alea(2)).map((x) => x.id)), banque = Object.fromEntries(m.comptes.map((c) => [c.id, c.solde]));
    for (const r of m.revenus) if (vus.has(r.id) || r.etat === "passe") banque[r.compte] += r.montant; for (const c of m.charges) if (vus.has(c.id) || c.etat === "passe") banque[c.compte] -= c.montant;
    assert.equal(bilan(nouvellePhoto(m, banque, vus)).fin, bilan(m).fin);
  }
});

// --- I1 : revenus à confirmer ---------------------------------------------------------------------
test("I1 : au mois suivant, aucun revenu n'est supposé arrivé, et l'étape attend une réponse", () => {
  const s = moisSuivant({ ...cas(), revenus: ["inclus", "passe", "avenir"].map((etat, i) => ({ id: "" + i, montant: 85000, etat, dedans: true })) }, "2027-01");
  assert.deepEqual(s.revenus.map((r) => r.etat), [null, null, null]); assert.ok(s.revenus.every((r) => !("dedans" in r)));
  assert.equal(manquePour("revenus", s), "3 revenus à confirmer"); s.revenus[0].montant = null; assert.equal(manquePour("revenus", s), "1 revenu sans montant", "les montants d'abord");
  s.revenus = [{ id: "1", montant: 1 }]; assert.equal(manquePour("revenus", s), "1 revenu à confirmer"); s.revenus[0].etat = "avenir"; assert.equal(manquePour("revenus", s), ""); s.revenus = []; assert.equal(manquePour("revenus", s), "");
});
test("I1 : un revenu pas encore confirmé compte comme à venir", () => {
  const m = cas(); m.revenus[0].etat = null; assert.equal(bilan(m).fin, FIN); assert.equal(bilan(m).aRecevoir, 154000);
});

// --- D6 : mois terminé ---------------------------------------------------------------------------------
test("D6 : un mois fini ne retire que les dépenses notées, compte par compte aussi", () => {
  const b = bilan(cas(), { fini: true }); assert.equal(b.fin, FIN + 6000); assert.equal(b.finApres, FIN + 6000); assert.equal(b.parCompte[0].fin, FIN + 6000); assert.equal(bilan(cas()).fin, FIN);
  const trop = cas(); trop.depenses[0].ops[0].montant = 70000; assert.equal(bilan(trop, { fini: true }).fin, bilan(trop).fin, "un dépassement compte en entier dans les deux cas");
});

// --- épargne : ce que le mois dégage, ce qui est déjà là -------------------------------------------------
test("épargne : le conseil reste fin − matelas, coupé en « ton mois dégage » et « déjà sur tes comptes »", () => {
  const m = { ...cas(), matelas: 30000 }, b = bilan(m); // le mois dégage 1 540 − 789,99 − 500 = 250,01
  assert.equal(b.epargne, Math.floor((FIN - 30000) / 100) * 100); assert.equal(b.parMois, 25000); assert.equal(b.dejaLa, b.epargne - 25000);
  const petit = bilan({ ...m, matelas: 80000 }); assert.equal(petit.epargne, 12000); assert.equal(petit.parMois, 12000, "jamais plus que le conseil"); assert.equal(petit.dejaLa, 0);
  const perte = bilan({ ...m, comptes: [compte("a", 500000)], revenus: [] }); assert.equal(perte.parMois, 0); assert.equal(perte.dejaLa, perte.epargne);
  const depasse = cas(); depasse.depenses[0].ops[0].montant = 60000; assert.equal(bilan({ ...depasse, matelas: 0 }).parMois, 15000, "le dépassé remplace le prévu");
});

// --- virements ---------------------------------------------------------------------------------------------
const couple = (k, e, commun, rk = 180000, re = 120000) => [{ id: "k", personne: "K", fin: k, revenus: rk }, { id: "e", personne: "E", fin: e, revenus: re }, { id: "j", personne: "J", commun: true, fin: commun, revenus: 0 }];
const V = (L) => L.map((v) => [v.de, v.vers, v.montant]);
test("couple : l'effort est partagé selon les revenus, ou moitié-moitié", () => {
  assert.deepEqual(V(virements(couple(200000, 100000, -100000))), [["k", "j", 60000], ["e", "j", 40000]]);
  assert.deepEqual(V(virements(couple(200000, 100000, -100000), "moitie")), [["k", "j", 50000], ["e", "j", 50000]]);
  assert.deepEqual(V(virements(couple(200000, 20000, -100000), "moitie")), [["k", "j", 80000], ["e", "j", 20000]], "ce que l'une ne peut pas donner, l'autre le reprend");
  assert.deepEqual(V(virements(couple(200000, 100000, -100000, 180000, 0))), [["k", "j", 100000]], "sans revenu, on ne demande rien tant que l'autre peut");
});
test("chacun couvre d'abord ses comptes ; le commun donne en dernier", () => {
  const L = [{ id: "k1", personne: "K", fin: -5000, revenus: 1 }, { id: "k2", personne: "K", fin: 9000, revenus: 0 }, { id: "e", personne: "E", fin: 90000, revenus: 9 }, { id: "j", personne: "J", commun: true, fin: 90000 }]; assert.deepEqual(V(virements(L)), [["k2", "k1", 5000]]);
  assert.deepEqual(V(virements(couple(-30000, 10000, 50000))), [["e", "k", 10000], ["j", "k", 20000]]);
});
test("un virement fait compte dans la part de chacun : le reste à faire ne bouge pas", () => {
  const L = couple(200000, 100000, -100000); L[0].fin -= 60000; L[2].fin += 60000; assert.deepEqual(V(virements(L, "revenus", [{ de: "k", vers: "j", montant: 60000 }])), [["e", "j", 40000]]);
  const M2 = couple(200000, 100000, -100000); M2[0].fin -= 90000; M2[2].fin += 90000; assert.deepEqual(V(virements(M2, "revenus", [{ de: "k", vers: "j", montant: 90000 }])), [["e", "j", 10000]], "qui a trop donné n'est pas resollicité");
});
test("D12 : total négatif, on ne propose pas de vider les comptes", () => { assert.deepEqual(virements(couple(20000, 10000, -100000)), []); });
test("500 foyers au hasard : personne sous zéro, jamais plus que son surplus, montants à l'euro, peu de gestes", () => {
  for (let k = 0; k < 500; k++) {
    const n = 2 + alea(5), rond = alea(3), L = Array.from({ length: n }, (_, i) => ({ id: "" + i, personne: "p" + alea(3), fin: rond ? (alea(2000) - 600) * 100 : alea(200000) - 60000, revenus: alea(3) * 90000 })); if (alea(2)) L.push({ id: "J", personne: "J", commun: true, fin: (alea(2000) - 1200) * 100 });
    const total = L.reduce((t, c) => t + c.fin, 0);
    for (const mode of ["revenus", "moitie"]) {
      const R = virements(L, mode), F = Object.fromEntries(L.map((c) => [c.id, c.fin])); if (total < 0) { assert.deepEqual(R, []); continue; }
      for (const v of R) { assert.ok(v.montant > 0); if (rond) assert.equal(v.montant % 100, 0); F[v.de] -= v.montant; F[v.vers] += v.montant; assert.ok(L.find((c) => c.id === v.de).fin > 0, "un compte à découvert ne donne rien"); }
      assert.ok(Object.values(F).every((x) => x >= 0), JSON.stringify([mode, L, R])); assert.ok(R.length <= Math.max(0, L.length * 2 - 2));
    }
  }
});
test("bilan : le virement fait déplace les soldes sans changer le reste, le choix du partage n'apparaît que s'il sert", () => {
  const personnes = [{ id: "K" }, { id: "E" }, { id: "J", commun: true }], m = { ...moisVide("2026-12"), genere: 1, comptes: [compte("k", 200000, { personne: "K" }), compte("e", 100000, { personne: "E" }), compte("j", 0, { personne: "J" })], charges: [{ id: "l", montant: 100000, etat: "avenir", compte: "j" }], revenus: [{ id: "1", montant: 180000, etat: "inclus", compte: "k" }, { id: "2", montant: 120000, etat: "inclus", compte: "e" }] };
  const b = bilan(m, { personnes }); assert.deepEqual(V(b.virements), [["k", "j", 60000], ["e", "j", 40000]]); assert.equal(b.partageUtile, true); assert.equal(bilan(m, { personnes, partage: "moitie" }).virements[0].montant, 50000);
  const f = Bu.virer(m, b.virements[0], "v1"), b2 = bilan(f, { personnes }); assert.equal(b2.fin, b.fin); assert.equal(f.comptes[0].solde, 140000); assert.equal(f.comptes[2].solde, 60000); assert.deepEqual(V(b2.virements), [["e", "j", 40000]]);
  assert.deepEqual(Bu.devirer(f, "v1"), { ...m, virementsFaits: [] }); const p = nouvellePhoto(f, { k: 1, e: 2, j: 3 }); assert.equal(p.virementsFaits[0].inclus, true); assert.equal(Bu.devirer(p, "v1"), p, "après un nouveau solde, on ne défait plus");
  assert.equal(bilan({ ...m, comptes: [m.comptes[0], { ...m.comptes[1], solde: 0 }, m.comptes[2]] }, { personnes }).partageUtile, false); assert.equal(bilan(cas()).partageUtile, false);
});

// --- dans le rouge, revenu en retard, montant étonnant ------------------------------------------------------
test("dans le rouge : ce qui est tenable par jour, jamais négatif", () => {
  const j = new Date(2026, 11, 23), m = { ...moisVide("2026-12"), genere: 1, comptes: [compte("a", 20000)], depenses: [{ id: "c", budget: 40000, ops: [], compte: "a" }] }, b = bilan(m); assert.equal(b.fin, -20000); assert.equal(b.sansDepenser, 20000); assert.equal(Bu.tenable(b, "2026-12", j), 2200, "200 € sur 9 jours : 22 €, à l'euro inférieur");
  const pire = bilan({ ...m, comptes: [compte("a", -5000)] }); assert.equal(pire.sansDepenser, -5000); assert.equal(Bu.tenable(pire, "2026-12", j), 0); assert.equal(Bu.tenable(b, "2026-11", j), 0);
});
test("revenu en retard : dès qu’il y en a un, on retire tout ce qui n’est pas arrivé", () => {
  const j = new Date(2026, 11, 23), m = { ...cas(), revenus: [{ montant: 21000, etat: "avenir" }, { montant: 5000, etat: null, jour: 10 }, { montant: 700, etat: "avenir", jour: 28 }, { montant: 9, etat: "passe" }, { montant: 9, etat: "inclus" }] };
  assert.equal(Bu.enRetard(m, j), 26700); assert.equal(Bu.enRetard({ ...m, revenus: m.revenus.slice(2) }, j), 0, "rien en retard : rien à dire"); assert.equal(Bu.enRetard({ ...m, cle: "2027-01" }, j), 0, "un mois à venir n'est pas en retard");
});
test("montant étonnant : repère large, ou trois fois le mois d'avant et 50 € de plus", () => {
  assert.equal(Bu.etonnant(85000, { repere: 500 }), true); assert.equal(Bu.etonnant(12000, { repere: 500 }), false); assert.equal(Bu.etonnant(12000, { avant: 3000 }), true); assert.equal(Bu.etonnant(4000, { avant: 1000 }), false); assert.equal(Bu.etonnant(null, { repere: 1 }), false); assert.equal(Bu.etonnant(99900000), false);
  for (const L of Object.values(IDEES)) for (const [n, i, r] of L) assert.ok(n && i && (r === undefined || r >= 100), n);
});
test("imprévu ponctuel : il ne revient pas le mois suivant", () => {
  const s = moisSuivant({ ...cas(), depenses: [{ id: "1", budget: 1, ops: [] }, { id: "2", budget: 2, unefois: true, ops: [{ montant: 3 }] }] }, "2027-01"); assert.deepEqual(s.depenses.map((d) => d.id), ["1"]);
});
test("D8 : les dépenses d'un poste supprimé peuvent passer dans « Autres dépenses » sans rien perdre", () => {
  const m = cas(), sansRien = Bu.garderOps(m, "c", "neuf"); assert.equal(sansRien.depenses.length, 1); assert.deepEqual(sansRien.depenses[0].ops, [{ id: "o", montant: 44000, note: "Courses" }]); assert.equal(sansRien.depenses[0].budget, 0); assert.equal(sansRien.depenses[0].fin, true);
  m.depenses.push({ id: "z", nom: "Autres dépenses", fin: true, budget: 10000, compte: "a", ops: [{ id: "p", montant: 500 }] }); const r = Bu.garderOps(m, "c", "neuf"); assert.deepEqual(r.depenses.map((d) => d.id), ["z"]); assert.equal(bilan(r).depense, bilan(m).depense);
});
test("D9 : un remboursement noté en négatif réduit ce qui est dépensé", () => {
  const m = cas(); m.depenses[0].ops.push({ id: "r", montant: -3500 }); assert.equal(bilan(m).depense, 40500); assert.equal(bilan(m).fin, FIN); assert.equal(bilan(m, { fini: true }).fin, FIN + 9500);
  const p = nouvellePhoto(m, { a: 60005 - 40500 }); assert.equal(bilan(p).fin, FIN, "une fois remboursé sur le compte, le reste est le même");
});
test("dates : tri par jour, sans date à la fin ; jour lisible", () => {
  assert.deepEqual([{ i: 1 }, { i: 2, jour: 28 }, { i: 3, jour: 5 }, { i: 4 }].sort(Bu.parDate).map((x) => x.i), [3, 2, 1, 4]); assert.equal(Bu.leJour(1), "le 1er"); assert.equal(Bu.leJour(5), "le 5"); assert.equal(Bu.leJour(null), "");
});

// --- données enregistrées ---------------------------------------------------------------------------------------
test("relire : une sauvegarde sans réglages, salon ou série, ou avec n'importe quoi à la place, reste utilisable", () => {
  const n = Etat.neuf(); for (const faux of [undefined, null, 3, "x", [], true]) { const e = Etat.relire({ v: 1, mois: {}, actifs: [], serie: faux, salon: faux, reglages: faux, abo: faux, vus: faux }); for (const k of ["serie", "salon", "reglages", "abo", "vus"]) assert.deepEqual(e[k], n[k], `${k} = ${JSON.stringify(faux)}`); }
  const e = Etat.relire({ v: 1, mois: {}, actifs: [], serie: { mois: null, medailles: 2 }, salon: { bloques: "x", jeton: "ab" }, reglages: { theme: "sombre" } }); assert.deepEqual(e.serie, n.serie); assert.deepEqual(e.salon.bloques, []); assert.equal(e.salon.jeton, "ab"); assert.equal(e.reglages.theme, "sombre"); assert.equal(e.reglages.vibre, true);
});
test("relire : garde ce que l'import a appris, et rien d'autre à cet endroit", () => {
  const base = { v: 1, mois: {}, actifs: [] }, appris = { marchands: { lidl: "Courses" }, formats: { abc: { date: 0 } } }; assert.deepEqual(Etat.relire({ ...base, appris }).appris, appris); assert.ok(!("appris" in Etat.relire(base))); assert.ok(!("appris" in Etat.relire({ ...base, appris: [1] }))); assert.deepEqual(Etat.relire({ ...base, appris: { marchands: 3 } }).appris, { marchands: {}, formats: {} });
});
test("relire : les champs nouveaux sont gardés s'ils sont propres, et l'ancien format passe toujours", () => {
  const m = { ...cas(), charges: [{ id: "1", montant: 100, etat: "avenir", jour: 5 }, { id: "2", montant: 100, etat: "avenir", jour: 44 }, { id: "3", montant: 1, etat: "bizarre" }], versements: [{ id: "v", montant: "x" }, { id: "w", montant: 200 }], virementsFaits: [{ id: "f", de: "a", vers: "b", montant: 5 }, 3], partiel: true };
  const r = Etat.relire({ v: 1, parcours: "budget", courant: "2026-12", actifs: [], mois: { "2026-12": m } }).mois["2026-12"]; assert.deepEqual(r.charges.map((c) => c.jour), [5, undefined, undefined]); assert.equal(r.charges[2].etat, "avenir"); assert.deepEqual(r.versements.map((v) => v.montant), [0, 200]); assert.equal(r.virementsFaits.length, 1); assert.equal(r.partiel, true);
  const vieux = Etat.relire({ v: 1, actifs: [], mois: { "2026-12": { comptes: [{ id: "a", solde: 1 }], revenus: [{ id: "r", montant: 2, etat: "inclus" }, { id: "s", montant: 2 }] } } }).mois["2026-12"]; assert.equal(vieux.revenus[0].etat, "inclus"); assert.equal(vieux.revenus[1].etat, null); assert.deepEqual(vieux.virementsFaits, []);
});
test("D5 : on rouvre sur le mois en cours, ou sur le dernier préparé", () => {
  const e = (cles, courant) => ({ mois: Object.fromEntries(cles.map((c) => [c, {}])), courant }); const f = (cles, courant) => Etat.moisDOuverture(e(cles, courant), "2027-01");
  assert.equal(f(["2026-12", "2027-01"], "2026-12"), "2027-01"); assert.equal(f(["2026-11", "2026-12"], "2026-11"), "2026-12"); assert.equal(f(["2027-01", "2027-02"], "2027-02"), "2027-02"); assert.equal(f([], null), null);
});
test("D10 : dans le parcours Budget, un matelas choisi ailleurs ne change pas la météo", () => {
  const m = { ...cas(), cle: "2099-01", matelas: 900000 }; Etat.E.mois["2099-01"] = m; Etat.E.courant = "2099-01";
  Etat.E.parcours = "epargne"; assert.equal(meteo(Etat.B()), "nuage"); Etat.E.parcours = "budget"; assert.equal(meteo(Etat.B()), "soleil"); assert.equal(Etat.B().matelas, 0);
  Etat.E.mois["2020-01"] = { ...cas(), cle: "2020-01" }; assert.equal(Etat.bilanDe(Etat.E.mois["2020-01"]).fin, FIN + 6000, "un mois passé est un mois fini, partout");
});
test("copie des chiffres : proposée après le premier mois généré, puis au plus une fois par mois sans sauvegarde", () => {
  const j = new Date(2026, 11, 23, 12), t = j.getTime(), J = 864e5, f = (x) => Etat.copieAProposer({ mois: { "2026-12": { genere: 1 } }, vus: {}, sauvegarde: null, ...x }, j);
  assert.equal(f({}), true); assert.equal(f({ mois: { "2026-12": { genere: null } } }), false, "rien à perdre encore"); assert.equal(f({ sauvegarde: t - 10 * J }), false); assert.equal(f({ sauvegarde: t - 31 * J }), true);
  assert.equal(f({ vus: { copie: t - 10 * J } }), false, "refermée il y a dix jours"); assert.equal(f({ vus: { copie: t - 31 * J } }), true); assert.equal(f({ sauvegarde: "2026-12-20" }), false, "les dates écrites en toutes lettres aussi"); assert.equal(f({ sauvegarde: "2026-11-02" }), true);
});
