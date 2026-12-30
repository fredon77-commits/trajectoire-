// Ce qui donne envie de revenir : le mois raconté, le badge annoncé une fois, la cinquième dépense, le chiffre du lundi. Rien ne juge, et tout se coupe.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { monde, E, lu } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { nav, faire } = await import("../app/js/ui.js"), { maj } = await import("../app/js/etat.js"), T = await import("../app/js/ecrans/ton-mois.js"), J = await import("../app/js/ecrans/jeux.js"), N = await import("../app/js/ecrans/niveaux.js"), { recit, visee, racontable } = await import("../app/js/calculs/recit-mois.js"), { moisLus, semaines } = await import("../app/js/calculs/tendances.js");
const net = (t) => t.replace(/<b[^>]*data-n="(-?\d+)"[^>]*>/g, " [$1] ").replace(/<[^>]*>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " "), fin = () => { nav.feuilles = []; nav.pile = []; nav.page = "mois"; nav.p = {}; };
const op = (mois, j, montant, note = "") => ({ id: `${mois}-${j}-${montant}`, montant, date: `${mois}-${String(j).padStart(2, "0")}`, note });
/** Un mois fini, tout inventé : 300 € de courses sur 320 prévus, 90 € de restaurant sur 60. */
async function novembre(parcours = "budget", o = {}) {
  await monde("simple", parcours); const D = structuredClone(E().mois["2026-12"]);
  maj((e) => { const m = structuredClone(D); m.cle = "2026-11"; m.genere = 1; delete m.partiel; m.depenses = [{ id: "c", nom: "Courses", icone: "shopping-cart", budget: 32000, ops: [3, 7, 10, 14, 21, 25].map((j) => op("2026-11", j, 5000)) }, { id: "r", nom: "Restaurant", icone: "utensils", budget: 6000, ops: [op("2026-11", 6, 3000, "Chez Noa"), op("2026-11", 20, 6000)] }]; Object.assign(m, o); e.mois["2026-11"] = m; });
}
const quand = (y, mo, j) => { mock.timers.reset(); mock.timers.enable({ apis: ["Date"], now: new Date(y, mo - 1, j, 10) }); };

test("le récit : des chiffres exacts, la meilleure visée, et rien sous huit dépenses", async () => {
  await novembre(); const L = moisLus(E(), "2026-12-28"), R = recit(L, "2026-11"); assert.equal(R.n, 8); assert.equal(R.jours, 8); assert.equal(R.total, 39000); assert.equal(R.poids[0].nom, "Courses"); assert.equal(R.part, 77);
  assert.deepEqual([R.visee.sorte, R.visee.nom, R.visee.ecart, R.visee.juste, R.visee.tenus, R.visee.sur], ["bien", "Courses", 2000, false, 1, 2]); assert.equal(R.bref.find((x) => x.id === "gros").v, 6000);
  const x = L.find((y) => y.cle === "2026-11"); assert.equal(racontable({ ...x, achats: x.achats.slice(0, 7) }), false); assert.equal(recit(L, "2026-12"), null, "le mois en cours ne se raconte pas"); assert.equal(recit(L, "2020-01"), null);
  assert.equal(visee({ ...x, releve: true }), null, "un relevé seul : rien n'avait été prévu"); assert.deepEqual(visee({ ...x, postes: [{ nom: "Courses", v: 50000, prevu: 32000 }] }), { sorte: "serre", plus: 18000, sur: 1 }); fin();
});
test("ses pages : du début à la fin, sans mot cassé, sans mot de placement dans « Mon budget », et sans juger", async () => {
  await novembre(); faire("ton-mois", { v: "2026-11" }); let tout = "", n = 0; while (n++ < 9) { const t = T.tonMois(); tout += net(t); assert.doesNotMatch(t, /undefined|NaN|null/); if (/Terminer/.test(t)) break; faire("ton-mois-suite", {}); }
  assert.equal(n, 5); for (const mot of ["Ton mois raconté", "Novembre", "8 dépenses", "Ce qui a compté le plus", "77 € sur 100 € dépensés", "Ta meilleure visée", "Et aussi", "Cap sur décembre", "Va loin sans ramer."]) assert.ok(tout.includes(mot), mot);
  assert.doesNotMatch(tout, /[ée]pargne|placement|livret|\bbourse|matelas|invest|trop dépensé|dommage|attention/i); fin();
});
test("la carte : du 1er au 7, une seule fois, jamais avec l'année racontée, et plus rien quand les jeux sont coupés", async () => {
  await novembre(); assert.equal(T.carteTonMois(), "", "le 28, c'est trop tard"); quand(2026, 12, 3); assert.match(net(T.carteTonMois()), /Novembre en 30 secondes/); E().reglages.jeux = false; assert.equal(T.carteTonMois(), ""); E().reglages.jeux = true;
  faire("ton-mois-ranger", {}); assert.equal(E().vus.moisRaconte, "2026-11"); assert.equal(T.carteTonMois(), ""); mock.timers.reset(); fin();
});
test("un badge gagné se dit une fois, avec sa date ; ceux d'avant ne se fêtent pas après coup", async () => {
  await monde("simple", "budget"); maj((e) => { e.chemin.badges = null; }); N.passage("mois"); assert.equal(E().chemin.badges.flag, "avant"); assert.equal(N.carteBadge(), "");
  maj((e) => { e.vus = { ...e.vus }; e.chemin.faits = { budget: "2026-12-20", solde: "2026-12-21", charges: "2026-12-22" }; }); assert.match(net(N.carteBadge()), /Badge gagné Trois gestes/);
  faire("badge-neuf", { v: "leaf" }); assert.match(net(nav.feuilles.at(-1).vue()), /Badge gagné ! .*Trois gestes/); assert.equal(E().chemin.badges.leaf, "2026-12-28"); assert.equal(N.carteBadge(), ""); const { recompenses } = await import("../app/js/ecrans/recompenses.js"); assert.match(net(recompenses()), /Trois gestes Gagné le 28 déc/); fin();
});
test("la cinquième dépense notée ouvre « Mes chiffres », une seule fois", async () => {
  await monde("simple", "budget"); const m = E().mois["2026-12"], poser = (n) => maj((e) => { e.mois = { "2026-12": { ...m, depenses: [{ id: "c", nom: "Courses", icone: "tag", budget: 20000, ops: Array.from({ length: n }, (_, i) => op("2026-12", 20 + i, 1000)) }] } }; });
  poser(4); assert.equal(J.carteCinq(), ""); poser(5); assert.match(net(J.carteCinq()), /Tu as noté 5 dépenses/); faire("cinq-voir", {}); assert.equal(nav.page, "mes-chiffres"); assert.equal(J.carteCinq(), ""); fin();
});
test("le petit chiffre du lundi : la semaine finie à côté de celle d'avant, et rien les autres jours", async () => {
  await monde("simple", "budget"); const m = E().mois["2026-12"]; maj((e) => { e.mois = { "2026-12": { ...m, genere: 1, depenses: [{ id: "c", nom: "Courses", icone: "tag", budget: 60000, ops: [op("2026-12", 2, 1000), op("2026-12", 15, 5000), op("2026-12", 17, 4000), op("2026-12", 22, 3000), op("2026-12", 26, 3000)] }] } }; });
  const W = semaines(moisLus(E(), "2026-12-28"), "2026-12-28"); assert.deepEqual(W.S.slice(-3).map((x) => [x.du, x.v, x.pleine]), [["2026-12-14", 9000, true], ["2026-12-21", 6000, true], ["2026-12-28", 0, false]]);
  assert.match(net(J.carteLundi()), /La semaine dernière : 60 € 30 € de moins que la semaine d’avant/); quand(2026, 12, 29); assert.equal(J.carteLundi(), ""); mock.timers.reset(); fin(); assert.ok(lu);
});
