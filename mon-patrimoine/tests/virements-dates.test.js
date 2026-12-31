// Les virements suivent les dates : jamais un virement avec de l'argent pas encore arrivé, jamais un compte des charges à découvert avant la paye. Tout est inventé.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 2, 10) });
const { monde, E, M, propres } = await import("./pepite-aide.js"); globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), ui = await import("../app/js/ui.js"), { mois } = await import("../app/js/ecrans/mois.js"), Bu = await import("../app/js/calculs/budget.js"), { creuxDe } = await import("../app/js/calculs/repartir-comptes.js");
const { faire, nav } = ui, net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/[\u202f\u00a0]/g, " ").replace(/\s+/g, " ").trim(), page = () => net(mois()), el = { animate() {}, closest: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) };
const L = (id, nom, montant, x = {}) => ({ id, nom, icone: "tag", montant, etat: "avenir", compte: "k", ...x }), P = (id, nom, budget, comptes) => Bu.mettreBudget(Bu.mettreComptes({ id, nom, icone: "tag", budget: null, ops: [] }, comptes), budget);
const C = (id, solde, personne = "p1") => ({ id, personne, nom: { k: "Compte des charges", q: "Carte du quotidien", k2: "Charges Noa", q2: "Quotidien Noa" }[id], solde, soldeLe: "2026-12-02" });
const poser = (x, charges = ["k"], parcours = "budget") => { monde("vide", parcours); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }].slice(0, x.comptes.length > 2 ? 2 : 1); const m = { ...Bu.moisVide("2026-12"), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, matelas: 0, genere: +new Date(2026, 11, 2, 10), charges: [], depenses: [], revenus: [], ...x }; E().mois = { "2026-12": m }; E().courant = "2026-12"; E().virements = { charges, reserve: {} }; nav.page = "mois"; nav.feuilles = []; ui.taire(); };
const etapes = () => Etat.B().repartis.etapes;

test("le creux d’un compte : les charges avant la paye comptent, un revenu en retard ou sans jour n’est jamais supposé là", () => {
  assert.deepEqual(creuxDe(1000, [{ jour: 28, montant: 1500 }], [{ jour: 5, montant: 700 }, { jour: 30, montant: 100 }], 1), { bas: -400, avant: 5 }); // 300 au départ, 5 : -400, 28 : 1100, 30 : 1000
  assert.deepEqual(creuxDe(1000, [], [{ jour: 5, montant: 700 }], 1), { bas: 1000, avant: null }); assert.equal(creuxDe(1000, [{ jour: 0, montant: 1500 }], [], 1).bas, -500); assert.equal(creuxDe(1000, [{ jour: 1, montant: 1500 }], [], 3).bas, -500); assert.equal(creuxDe(1000, [{ jour: 5, montant: 100 }], [{ jour: 5, montant: 200 }], 1).bas, 900);
});
test("la paye est le 28 : une partie se vire maintenant, le reste attend, et « C’est viré » ne note que le premier", () => {
  poser({ comptes: [C("k", 101000), C("q", 6000)], charges: [L("l", "Loyer", 58000, { jour: 10 }), L("b", "Box", 16000, { jour: 15 }), L("t", "Téléphone", 15000, { jour: 30 })], revenus: [L("s", "Salaire", 152000, { jour: 28 })], depenses: [P("co", "Courses", 35000, ["q"])] });
  assert.deepEqual(etapes().map((v) => [v.montant, !!v.tard]), [[27000, false], [137000, true]]); const t = page(); assert.match(t, /Maintenant, vers le quotidien 270 € de Compte des charges vers Carte du quotidien Solde ensuite : 330 €/); assert.match(t, /Quand « Salaire » sera arrivé, le 28 1 370 € de Compte des charges vers Carte du quotidien/); assert.match(t, /C’est viré/); assert.doesNotMatch(t, /gèle|gelé|C’est fait/i);
  const f = Etat.B().finApres; faire("virements-faits", {}, el); assert.equal(M().comptes[0].solde, 74000); assert.equal(M().comptes[1].solde, 33000); assert.equal(Etat.B().finApres, f); assert.equal(M().virementsGeles, undefined); assert.deepEqual(etapes().map((v) => [v.montant, !!v.tard]), [[137000, true]]); assert.doesNotMatch(page(), /data-a="virements-/);
  M().revenus[0].etat = "passe"; assert.deepEqual(etapes().map((v) => [v.montant, !!v.tard]), [[137000, false]]); faire("virements-geler", {}, el); assert.match(page(), /Virements faits .*Revenir en arrière/); assert.doesNotMatch(page(), /gel/i); faire("virements-annuler", {}, el); assert.equal(M().virementsGeles, undefined);
});
test("le loyer part avant la paye : le quotidien avance ce qu’il faut, puis tout revient à égalité", () => {
  poser({ comptes: [C("k", 20000), C("q", 150000), C("k2", 0, "p2"), C("q2", 180000, "p2")], charges: [L("l", "Loyer", 110000, { jour: 5 }), L("e", "Électricité", 12000, { jour: 12 }), L("n", "Charges Noa", 41500, { jour: 8, compte: "k2" })], revenus: [L("s", "Salaire Alix", 230000, { jour: 28 }), L("r", "Salaire Noa", 200000, { jour: 4, compte: "k2" })], depenses: [P("co", "Courses", 113000, ["q", "q2"])] }, ["k", "k2"]);
  const S = etapes(), avance = S.filter((v) => !v.rang); assert.deepEqual(avance.map((v) => [v.de, v.vers, v.montant]), [["q", "k", 102000]]); assert.ok(S.filter((v) => v.rang === 2).every((v) => v.tard)); assert.match(page(), /D’abord, de quoi payer tes charges 1 020 € d’ Alix · Carte du quotidien vers Alix · Compte des charges À faire avant le 7\./);
  // La même fin de mois qu'avant, et le quotidien à égalité, quel que soit l'ordre.
  const fin = Object.fromEntries(Etat.B().parCompte.map((c) => [c.id, c.fin])); for (const v of S) { fin[v.de] -= v.montant; fin[v.vers] += v.montant; } assert.ok(Math.abs(fin.q - fin.q2) <= 100); assert.ok(fin.k >= -100 && fin.k2 >= -100);
});
test("personne ne peut avancer : le site le dit, avec la date, sans inventer un virement", () => {
  poser({ comptes: [C("k", 10000), C("q", 5000)], charges: [L("l", "Loyer", 60000, { jour: 7 })], revenus: [L("s", "Salaire", 150000, { jour: 28 })], depenses: [P("co", "Courses", 20000, ["q"])] }); const t = page(); assert.match(t, /Il manquera 450 € sur Compte des charges le 7, avant ta prochaine rentrée d’argent/); assert.equal(etapes().find((v) => !v.rang).montant, 5000);
});
test("au hasard : aucun virement du jour ne met un compte à découvert avant la paye, et le total ne bouge pas", () => {
  let g = 11; const alea = (n) => (g = (g * 48271) % 2147483647) % n;
  for (let i = 0; i < 1500; i++) {
    const n = 1 + alea(2), ids = n === 2 ? ["k", "q", "k2", "q2"] : ["k", "q"], K = ids.filter((c) => c[0] === "k"); poser({ comptes: ids.map((c) => C(c, alea(250000), c.endsWith("2") ? "p2" : "p1")), charges: Array.from({ length: 1 + alea(6) }, (_, j) => L(`c${j}`, `Charge ${j}`, 1000 + alea(60000), { jour: alea(5) ? 3 + alea(26) : null, compte: K[alea(K.length)] })), revenus: Array.from({ length: 1 + alea(3) }, (_, j) => L(`r${j}`, `Revenu ${j}`, alea(250000), { jour: alea(4) ? 1 + alea(28) : null, compte: ids[alea(ids.length)] })), depenses: [P("co", "Courses", alea(90000), ids.filter((c) => c[0] === "q"))] }, K);
    const m = M(), b = Etat.B(), R = b.repartis; if (!R.ok) continue; const ici = Etat.soldesDuJourDe(m), avant = Bu.somme(b.parCompte, (c) => c.fin); assert.ok(R.etapes.every((v) => v.montant >= 100 && v.de !== v.vers), `essai ${i}`);
    for (const v of R.etapes.filter((x) => !x.tard)) { ici[v.de] -= v.montant; ici[v.vers] += v.montant; assert.ok(ici[v.de] >= -100, `essai ${i} : ${v.de} ne donne que ce qu’il a`); }
    if (!R.court) for (const c of K) { let x = ici[c]; const ev = [...m.charges.filter((y) => y.compte === c).map((y) => [y.jour ? Bu.jourReel(m.cle, y.jour) : 0, -y.montant]), ...m.revenus.filter((y) => y.compte === c && y.jour >= 2).map((y) => [y.jour, y.montant])].sort((p, q) => p[0] - q[0] || p[1] - q[1]); const retard = m.revenus.some((y) => y.compte === c && y.montant > 0 && !(y.jour >= 2)); for (const [, d] of ev) { x += d; if (!retard || R.etapes.some((v) => v.de === c && !v.tard)) assert.ok(x >= -100, `essai ${i} : ${c} à découvert (${x})`); } }
    faire("virements-faits", {}, el); assert.equal(Bu.somme(Etat.B().parCompte, (c) => c.fin), avant);
  }
});
test("un prélèvement du week-end : « passe lundi » partout, jamais « demain » le vendredi", () => {
  mock.timers.setTime(+new Date(2026, 11, 4, 10)); poser({ comptes: [C("k", 10000), C("q", 5000)], charges: [L("l", "Loyer", 60000, { jour: 5 })], revenus: [], depenses: [] }); E().vus.point = { d: "2026-12-04", n: 1 }; const V = Bu.aVirer(M()); assert.equal(V.charge.jour, 7); assert.match(page(), /« Loyer » passe dans 3 jours/); assert.doesNotMatch(page(), /passe demain/); mock.timers.setTime(+new Date(2026, 11, 2, 10));
});
test("deux payes, deux dates : chaque virement attend le jour où l’argent est vraiment là, et l’épargne gelée a sa ligne", () => {
  poser({ comptes: [C("k", 85000), C("q", 12000), C("k2", 43000, "p2"), C("q2", 12000, "p2")], charges: [L("l", "Loyer", 95000, { jour: 7 }), L("e", "Électricité", 11000, { jour: 14, compte: "k2" })], revenus: [L("s", "Salaire Alix", 185000, { jour: 5 }), L("r", "Salaire Noa", 210000, { jour: 28, compte: "k2" })], depenses: [P("co", "Courses", 87000, ["q", "q2"])], gel: 30000 }, ["k", "k2"], "epargne");
  const S = etapes().filter((v) => v.tard); assert.deepEqual([...new Set(S.map((v) => v.jour))], [5, 28]); assert.equal(Bu.somme(S.filter((v) => v.jour === 5), (v) => v.montant), 90000, "le 5 : la paye, moins le loyer du 7"); const t = page(); assert.match(t, /Quand « Salaire Alix » sera arrivé, le 5 .*Quand « Salaire Noa » sera arrivé, le 28 /); assert.match(t, /tes 300 € gelés sont à mettre de côté depuis/);
  poser({ comptes: [C("k", 420000), C("q", 85000)], charges: [L("a", "Assurance", 3500, { jour: 15 })], revenus: [L("d", "Facture Un", 180000, { jour: 15 }), L("u", "Facture Deux", 65000, { jour: 25 })], depenses: [P("co", "Courses", 50000, ["q"])] }); assert.deepEqual(etapes().map((v) => [v.montant, v.jour]), [[416500, undefined], [180000, 15], [65000, 25]]);
});
test("au hasard : à chaque date annoncée, l’argent est là, et aucun compte des charges ne passe sous zéro", () => {
  let g = 23, n = 0; const alea = (x) => (g = (g * 48271) % 2147483647) % x;
  for (let i = 0; i < 900; i++) {
    const ids = alea(2) ? ["k", "q", "k2", "q2"] : ["k", "q"], K = ids.filter((c) => c[0] === "k"); poser({ comptes: ids.map((c) => C(c, alea(200000), c.endsWith("2") ? "p2" : "p1")), charges: Array.from({ length: 1 + alea(6) }, (_, j) => L(`c${j}`, `Charge ${j}`, 1000 + alea(60000), { jour: 3 + alea(26), compte: K[alea(K.length)] })), revenus: Array.from({ length: 1 + alea(5) }, (_, j) => L(`r${j}`, `Revenu ${j}`, 1000 + alea(150000), { jour: 2 + alea(27), compte: ids[alea(ids.length)] })), depenses: [P("co", "Courses", alea(90000), ids.filter((c) => c[0] === "q"))] }, K);
    const m = M(), R = Etat.B().repartis; if (!R.ok || R.court) continue; const x = Etat.soldesDuJourDe(m), virer = (v) => { x[v.de] -= v.montant; x[v.vers] += v.montant; if (v.de[0] === "k") assert.ok(x[v.de] >= -100, `essai ${i}, ${v.jour ? `le ${v.jour}` : "aujourd’hui"} : ${v.de} à ${x[v.de]}`); }; assert.ok(R.etapes.every((v) => !v.tard || v.jour), `essai ${i} : tout est daté`);
    R.etapes.filter((v) => !v.tard).forEach(virer);
    for (let j = 2; j <= 31; j++) { for (const c of m.charges) if (Bu.jourReel(m.cle, c.jour) === j) { x[c.compte] -= c.montant; assert.ok(x[c.compte] >= -100, `essai ${i}, le ${j} : ${c.compte} à ${x[c.compte]}`); } for (const r of m.revenus) if (r.jour === j) x[r.compte] += r.montant; const T = R.etapes.filter((v) => v.jour === j); n += T.length; T.forEach(virer); }
  }
  assert.ok(n > 500);
});
