// Aucune proposition ne dépasse un plafond, et rien ne se coche en silence au-dessus. Montants et noms inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { repartir, completer, ajuster, adapter, ecart, placeLigne } from "../app/js/calculs/repartition.js";
import { existant, cocherLigne, placeVersement, versePea } from "../app/js/calculs/patrimoine.js";
import { moisVide, moisSuivant } from "../app/js/calculs/budget.js";
import { simuler } from "../app/js/calculs/effets.js";

const eu = (n) => n * 100, P = (niveau, o = {}) => ({ niveau, secours: false, dettes: false, court: false, ...o }), PERS = [{ id: "a", nom: "Lou" }], X = (actifs, o = {}) => existant(actifs, { personnes: PERS, ...o }), total = (L) => L.reduce((t, l) => t + l.montant, 0), J = "2026-12-24";
const la = (v, x = {}) => ({ id: "la", classe: "livret-a", nom: "Livret A", valeur: eu(v), ...x }), ldds = (v) => ({ id: "ld", classe: "ldds", nom: "LDDS", valeur: eu(v) }), pea = (cout, x = {}) => ({ id: "e", classe: "etf", nom: "ETF Monde", enveloppe: "pea", plateforme: "Courtier A", valeur: eu(cout + 5000), cout: eu(cout), ...x });

test("répartition : le Livret A prend sa place restante, le LDDS prend la suite, puis le fonds euros", () => {
  const L = repartir(eu(1000), P(1), X([la(22850), ldds(11900)])).map((l) => [l.support, l.classe, l.montant]); assert.deepEqual(L.filter((l) => l[1] !== "fonds-euros"), [["Livret A", "livret-a", eu(100)], ["LDDS", "ldds", eu(100)]]); assert.equal(L.find((l) => l[1] === "fonds-euros")[2], eu(800));
  const seul = repartir(eu(1000), P(1), X([la(22850), ldds(0)])).filter((l) => l.id === "livret"); assert.deepEqual(seul.map((l) => [l.support, l.montant]), [["LDDS", eu(600)]], "un seul livret s'il suffit"); assert.equal(repartir(eu(1000), P(1), X([la(1000)]))[0].support, "Livret A, LDDS ou LEP");
});
test("répartition : le LEP ne compte que chez qui en a un, et il s'arrête à son plafond", () => {
  const x = X([la(22950), ldds(12000), { id: "l", classe: "lep", nom: "LEP", valeur: eu(9900) }]), L = repartir(eu(1000), P(1), x).filter((l) => l.id === "livret"); assert.deepEqual(L.map((l) => [l.support, l.montant]), [["LEP", eu(100)]]); assert.ok(!X([la(0)]).places.some((p) => p.classe === "lep"));
});
test("répartition : un PEA presque au plafond ne reçoit que ses versements restants, et jamais plus risqué", () => {
  const x = X([pea(149900), la(5000)]); assert.equal(x.pea, eu(100)); const L = repartir(eu(2000), P(4), x), B = L.filter((l) => l.enveloppe === "pea"); assert.ok(total(B) <= eu(100)); assert.equal(total(L), eu(2000)); assert.ok(!L.some((l) => l.id === "crypto"));
  const plein = X([pea(150000), la(300000)]); assert.ok(!repartir(eu(2000), P(3), plein).some((l) => l.enveloppe === "pea")); assert.ok(adapter(P(3), plein).notes.some((n) => /PEA a atteint son plafond/.test(n))); assert.equal(X([pea(1000)], { contrats: [{ id: "c", enveloppe: "pea", plateforme: "Courtier A", verse: eu(149000) }] }).pea, eu(1000), "le total versé, s'il est noté, fait foi");
  assert.deepEqual(versePea([pea(1000), { id: "x", classe: "especes-titres", enveloppe: "pea", valeur: eu(50) }], [], "a", "a"), { verse: eu(1050), estime: true }); assert.equal(versePea([la(1)], [], "a", "a"), null);
});
test("mille propositions au hasard : aucun livret ni PEA au-dessus de sa place, total toujours juste", () => {
  let g = 11; const alea = (n) => (g = (g * 16807) % 2147483647) % n, x = (n) => X([la(22950 - alea(n)), ldds(12000 - alea(n)), ...(alea(2) ? [{ id: "l", classe: "lep", nom: "LEP", valeur: eu(10000 - alea(n)) }] : []), pea(150000 - alea(n * 3))], { depensesMois: alea(3) * 90000 });
  for (let k = 0; k < 1000; k++) {
    const y = x([5, 60, 900, 9000][alea(4)]), p = P(1 + alea(5), { secours: !alea(2), dettes: !alea(4), court: !alea(6) }), m = 100 + alea(400000), faits = alea(3) ? [] : [{ id: "z", poche: "monde", montant: alea(m) + 1, fait: true }], L = faits.length ? completer(m, p, faits, y) : repartir(m, p, y);
    if (L.length) assert.equal(total(L), m - total(faits)); for (const pl of y.places) assert.ok(total(L.filter((l) => l.id === "livret" && l.support === pl.nom)) <= pl.reste, `${pl.nom} ${JSON.stringify(L)}`); assert.ok(total(L.filter((l) => l.enveloppe === "pea")) <= y.pea); assert.ok(L.filter((l) => l.id === "livret" && / ou /.test(l.support)).every((l) => y.places.every((q) => q.reste >= l.montant)));
  }
});
test("ajuster un plan : la ligne s'arrête à sa place, les autres prennent le surplus, sinon il reste à répartir", () => {
  const x = X([la(22900), ldds(12000), pea(149990)]), l = (id, nom, enveloppe, montant, o = {}) => ({ id, nom, enveloppe, montant, poids: montant, ...o }), plan = { montant: eu(600), lignes: [l("1", "Livret A", "livret", eu(300)), l("2", "ETF Monde", "pea", eu(200)), l("3", "Fonds en euros", "assurance-vie", eu(100))] }, q = ajuster(plan, x);
  assert.deepEqual(q.lignes.map((y) => y.montant), [eu(50), eu(10), eu(540)]); assert.ok(q.lignes.every((y) => !y.fixe)); assert.equal(ecart(q), 0); assert.equal(ecart(ajuster({ ...plan, lignes: plan.lignes.slice(0, 1) }, x)), eu(550)); assert.equal(ecart(ajuster(plan)), 0, "sans contexte, comme avant"); assert.equal(placeLigne({ nom: "LEP", enveloppe: "livret" }, x), eu(10000));
});
test("cocher au-dessus du plafond : rien n'est noté, on propose ce qui rentre", () => {
  const E = { personnes: PERS, actifs: [la(22900), { id: "cc", classe: "compte-courant", nom: "Compte", valeur: eu(1000) }], majAuto: true, cibles: {} }, m = { ...moisVide("2026-12"), genere: "x" }, l = { id: "v", nom: "Livret A", poche: "livret", enveloppe: "livret", montant: eu(300), fait: false, actif: null }, avant = JSON.stringify([E, m, l]), o = { cible: "la", id: () => "n", jour: J };
  const r = cocherLigne(E, m, l, o); assert.equal(r.ok, false); assert.equal(r.place, eu(50)); assert.match(r.texte, /22\s950\s€.*encore y mettre 50\s€, pas 300\s€/); assert.equal(JSON.stringify([E, m, l]), avant, "rien n'a bougé");
  assert.equal(cocherLigne(E, m, l, { ...o, montant: r.place }).ok, true); assert.equal(E.actifs[0].valeur, eu(22950)); assert.equal(E.actifs[1].valeur, eu(950)); assert.equal(m.versements[0].montant, eu(50)); assert.deepEqual([l.montant, l.voulu], [eu(50), eu(300)]);
  const s = moisSuivant({ ...m, plan: { valide: true, montant: eu(300), lignes: [l] } }, "2027-01").plan; assert.equal(s.lignes[0].montant, eu(300)); assert.equal(s.restait.montant, eu(250), "ce qui n'est pas rentré se reporte"); assert.equal(s.lignes[0].voulu, undefined);
  cocherLigne(E, m, l, o); assert.deepEqual([l.montant, l.voulu, l.fait], [eu(300), undefined, false]); assert.equal(E.actifs[0].valeur, eu(22900)); assert.equal(E.actifs[1].valeur, eu(1000)); assert.equal(cocherLigne(E, m, l, { ...o, sur: true }).ok, true, "la personne l'a vraiment versé"); assert.equal(E.actifs[0].valeur, eu(23200));
  assert.match(cocherLigne({ ...E, actifs: [la(22950)] }, m, { ...l, fait: false }, o).texte, /déjà au plafond/); assert.equal(placeVersement(E, { ...l, poche: "dette" }), null);
});
test("cocher un ETF dans un PEA : c'est le total versé qui compte, pas la valeur", () => {
  const E = { personnes: PERS, actifs: [pea(149900, { valeur: eu(400000) })], majAuto: true, cibles: {} }, m = moisVide("2026-12"), l = { id: "v", nom: "ETF Monde", poche: "monde", enveloppe: "pea", plateforme: "Courtier A", montant: eu(300), fait: false }, r = cocherLigne(E, m, l, { cible: "e", id: () => "n", jour: J }); assert.equal(r.ok, false); assert.equal(r.place, eu(100)); assert.match(r.texte, /D’après ce que tu as noté/); assert.equal(m.versements.length, 0); assert.equal(cocherLigne(E, m, { ...l, montant: eu(100) }, { cible: "e", id: () => "n", jour: J }).ok, true);
});
test("effets : un versement ou un achat au-dessus d'un plafond prévient, avec la place exacte", () => {
  const E = { parcours: "patrimoine", personnes: PERS, mois: {}, actifs: [la(12000), la(10900, { id: "lb", nom: "Livret A bis" }), pea(149900)] }, s = simuler(E, { type: "versement", actif: "la", montant: eu(300) }, { jour: J }), a = s.alertes.find((x) => x.cle === "plafond"); assert.equal(a.place, eu(50), "un Livret A par personne : les deux lignes comptent"); const t = simuler(E, { type: "achat", actif: "e", montant: eu(300) }, { jour: J }).alertes.find((x) => x.cle === "plafond"); assert.equal(t.place, eu(100));
});
test("Pépite : « j'ai fait mon versement » au-dessus du plafond demande, puis note ce qui rentre", async () => {
  const { monde, E, M, propres } = await import("./pepite-aide.js"), { ACTIONS } = await import("../app/js/pepite/actions.js"), preparer = (args) => ACTIONS["versement-cocher"].preparer(args, E()); monde("riche"); E().actifs[0].valeur = eu(22900);
  const q = preparer({ nom: "Livret A" }); assert.ok(!q.ok); assert.match(propres(q.question?.texte || q.question || q.texte), /encore y mettre 50 €, pas 100 €/); const choix = q.choix || q.question.choix; assert.deepEqual(choix.map((c) => propres(c.texte)), ["Noter 50 €", "J’ai vraiment versé 100 €"]);
  const p = preparer({ nom: "Livret A", ...choix[0].args }); assert.ok(p.ok); p.appliquer(); assert.equal(E().actifs[0].valeur, eu(22950)); assert.equal(M().plan.lignes[0].montant, eu(50));
});
