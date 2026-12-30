// Le point du jour : des chiffres vrais, une seule fois par jour, une fin, et rien à perdre si on ne vient pas.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
import { change, passees, arrive, demain, relirePoint } from "../app/js/calculs/point.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const U = await import("../app/js/ui.js"), { nav, faire } = U, P = await import("../app/js/ecrans/point.js"), etat = await import("../app/js/etat.js"), { mois } = await import("../app/js/ecrans/mois.js").then((x) => ({ mois: x.mois || x.default })), { PAGES_PLUS } = await import("../app/js/ecrans/pages-plus.js");
const nu = (s) => String(s).replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f\s]+/g, " "), voir = () => nu(P.tonPoint()), J = "2026-12-28";
async function pret(parcours = "budget") {
  await monde("riche", parcours); delete E().vus.point; const m = M(); m.genere = Date.parse("2026-12-05T10:00:00"); m.etapes = Object.fromEntries(["comptes", "charges", "depenses", "revenus", "matelas"].map((k) => [k, true])); for (const c of m.comptes) { c.solde ??= 100000; c.soldeLe = J; } nav.pile = []; nav.feuilles = []; nav.page = "mois"; return m;
}
test("comparer : rien la première fois ni le même jour, la fin de mois seulement dans le même mois", () => {
  const a = { d: "2026-12-26", n: 2, mois: "2026-12", fin: 10000, dep: 5000, nb: 3, total: 900000 }, b = { ...a, d: J, fin: 8000, dep: 7500, nb: 5, total: 905000 };
  assert.equal(change(null, b), null); assert.equal(change(b, b), null); assert.deepEqual(change(a, b), { depuis: "2026-12-26", jours: 2, fin: -2000, dep: 2500, nb: 2, total: 5000 });
  const c = change(a, { ...b, d: "2027-01-02", mois: "2027-01" }); assert.deepEqual([c.fin, c.dep, c.nb, c.total], [null, null, null, 5000]); assert.equal(change({ ...a, total: null }, b).total, null, "un total inconnu n'est pas zéro"); assert.equal(relirePoint({ d: "hier" }), null);
});
test("ce qui est passé et ce qui arrive : les vraies dates, jamais deux fois", () => {
  const x = (nom, jour, montant, etat) => ({ id: nom, nom, jour, montant, etat }), m = { cle: "2026-12", charges: [x("Loyer", 2, 60000, "passe"), x("Box", 27, 3000, "passe"), x("Mutuelle", 29, 4000, "avenir"), x("Sans jour", null, 900, "avenir")], revenus: [x("Paye", 30, 150000, "avenir")] };
  assert.deepEqual(passees(m, "2026-12-26", J).map((y) => y.nom), ["Box"]); assert.deepEqual(arrive(m, J).map((y) => [y.nom, y.dans]), [["Mutuelle", 1], ["Paye", 2]]); assert.equal(demain(m, J).nom, "Mutuelle"); assert.equal(demain({ ...m, charges: [], revenus: [] }, J), null, "rien de vrai à annoncer : on ne dit rien"); assert.equal(demain({ ...m, charges: [], revenus: [] }, "2026-12-31", { raconte: true }).id, "raconte");
});
test("la carte : pas le jour où le mois est lancé, une fois par jour ensuite, et elle se range", async () => {
  const m = await pret(); m.genere = Date.now(); assert.equal(P.cartePoint(), ""); m.genere = Date.parse("2026-12-05T10:00:00"); assert.match(nu(P.cartePoint()), /Ton point du jour/); faire("point-ranger"); assert.equal(P.cartePoint(), ""); assert.equal(E().vus.point.n, 0); faire("bulle-annuler"); assert.match(P.cartePoint(), /Ton point du jour/);
  E().reglages.jeux = false; assert.equal(P.cartePoint(), "", "coupée avec les jeux"); E().reglages.jeux = true;
});
test("du début à la fin : les mêmes chiffres que Mon mois, une fin, et le lendemain dit ce qui a changé", async () => {
  const m = await pret(); faire("point"); assert.equal(nav.page, "point"); const fin = etat.bilanDe(m).finApres; assert.ok(P.tonPoint().includes(`data-n="${fin}"`)); let n = 0; while (!/Terminer/.test(voir()) && n++ < 6) faire("point-suite");
  assert.match(voir(), /C’est tout pour aujourd’hui Tu peux refermer|Avant de refermer/); assert.doesNotMatch(voir(), /perdu|dépêche|vite|série|dernière chance/i); faire("point-suite"); assert.equal(nav.page, "mois"); assert.deepEqual([E().vus.point.d, E().vus.point.n, E().vus.point.fin], [J, 1, fin]); assert.equal(P.cartePoint(), "");
  mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-29T12:00:00") }); try {
    assert.match(nu(P.cartePoint()), /Ton point du jour/); const d = m.depenses[0]; d.ops.push({ id: "z1", montant: 1250, note: "", date: "2026-12-29" }); faire("point"); const t = voir(); assert.match(t, /Depuis hier/); assert.match(t, /12,50 € 1 dépense notée/); const apres = etat.bilanDe(m).finApres; assert.match(t, Math.abs(apres - fin) < 100 ? /Pareil que la dernière fois/ : /que la dernière fois/); faire("point-fermer"); assert.equal(E().vus.point.n, 1, "fermée en route : le jour est vu, pas compté"); assert.equal(E().vus.point.d, "2026-12-29");
  } finally { mock.timers.reset(); }
});
test("dans « Mon budget », aucun mot d'épargne ni de placement ; avec le patrimoine, son total", async () => {
  await pret("budget"); E().vus.point = { d: "2026-12-26", n: 1, mois: "2026-12", fin: 0, dep: 0, nb: 0, total: null }; faire("point"); let t = ""; for (let i = 0; i < 6; i++) { t += voir(); if (/Terminer/.test(voir())) break; faire("point-suite"); } assert.doesNotMatch(t, /épargne|placement|livret|\bbourse|\bPEA\b|assurance[- ]vie|\bETF\b|invest|crypto|patrimoine/i); faire("point-fermer");
  await pret("patrimoine"); E().vus.point = { d: "2026-12-26", n: 1, mois: "2026-12", fin: 0, dep: 0, nb: 0, total: etat.avoir().net - 5000 }; faire("point"); assert.match(voir(), /Ton patrimoine : 50 € de plus/); faire("point-fermer");
});
test("l'état survit à une relecture, et la page dit quoi faire sans mois lancé", async () => {
  const m = await pret(); E().vus.point = { d: J, n: 4, mois: "2026-12", fin: -1200, dep: 10, nb: 1, total: null }; assert.deepEqual(etat.relire(JSON.parse(JSON.stringify(E()))).vus.point, E().vus.point); m.genere = null; nav.page = "mois"; faire("point"); assert.match(voir(), /Lance d’abord ton mois/); assert.equal(P.cartePoint(), ""); assert.ok(PAGES_PLUS.point.nu); void mois;
});
test("fin", () => { nav.feuilles = []; nav.pile = []; });
