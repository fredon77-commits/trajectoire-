// Dixième tour des essais : la famille au compte commun, la première paye, la retraitée.
import test from "node:test";
import assert from "node:assert/strict";
const { E, M, monde, propres } = await import("./pepite-aide.js"), Etat = await import("../app/js/etat.js"), { maj, B } = Etat, { faire, nav } = await import("../app/js/ui.js");
const { jourAJour, creuxParCompte } = await import("../app/js/calculs/jour-a-jour.js"), { mois: ecran } = await import("../app/js/ecrans/mois.js"), Et = await import("../app/js/ecrans/etapes.js");
await import("../app/js/ecrans/comptes-mois.js"); await import("../app/js/ecrans/traite.js");
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => [];
const nu = (t) => propres(t.replace(/<svg[\s\S]*?<\/svg>/g, "")).replace(/<[^>]+>/g, " ").replace(/[\s\u00a0\u202f]+/g, " "), fiche = () => nu(nav.feuilles.filter((f) => !f.sort).at(-1).vue()), fin = () => { nav.feuilles = []; nav.pile = []; };
const L = (id, nom, montant, x = {}) => ({ id, nom, icone: "tag", montant, compte: "cc", etat: "avenir", ...x }), dep = (id, nom, budget, compte = "cc") => ({ id, nom, icone: "tag", budget, compte, ops: [] });
const poser = async (x, p = "epargne") => { await monde("vide", p); maj((e) => { e.mois["2026-12"] = { ...e.mois["2026-12"], genere: 1, etapes: { comptes: 1, revenus: 1, charges: 1, depenses: 1, matelas: 1 }, matelas: 0, ...x }; }); };
const AUJ = new Date(2026, 11, 6, 12);

test("une épargne gelée sort le jour où le compte peut la donner, pas la veille de la paye", () => {
  const m = { cle: "2026-12", comptes: [{ id: "cc", solde: 100000, soldeLe: "2026-12-06" }], charges: [], revenus: [L("s", "Salaire", 200000, { jour: 27 })], depenses: [dep("d", "Courses", 78000)], versements: [], matelas: 30000 }, b = (gel) => ({ ...m, gel });
  const sans = jourAJour(m, { jour: AUJ }), avec = jourAJour(b(150000), { jour: AUJ }); assert.equal(avec.bas.v, sans.bas.v, "le creux d’avant la paye ne bouge pas"); assert.equal(avec.fin, sans.fin - 150000, "la fin du mois, elle, compte le gel"); assert.ok(avec.S.every((x) => x.v >= 0));
  const petit = jourAJour(b(1000), { jour: AUJ }); assert.equal(petit.S[0].v, sans.S[0].v - 1000 + 0, "une petite somme peut partir tout de suite");
});
test("le compte commun paie les courses : son creux se voit, avec ce que l’autre compte peut avancer", () => {
  const m = { cle: "2026-12", comptes: [{ id: "moi", solde: 100000 }, { id: "com", solde: 30000 }], charges: [L("c", "Crédit auto", 20000, { compte: "moi", jour: 10 })], revenus: [L("s", "Salaire", 150000, { compte: "com", jour: 28 })], depenses: [dep("d", "Courses", 78000, "com")], versements: [] };
  const [x] = creuxParCompte(m, { jour: AUJ, ici: { moi: 100000, com: 30000 } }); assert.equal(x.id, "com"); assert.equal(x.j, 27); assert.equal(x.v, 30000 - 66000); assert.equal(x.revenu.nom, "Salaire"); assert.deepEqual(x.aide, { de: "moi", montant: 36000 });
  assert.deepEqual(creuxParCompte(m, { jour: AUJ, ici: { moi: 64000, com: 66000 } }), [], "une fois l’avance virée, plus rien à dire"); assert.deepEqual(creuxParCompte({ ...m, comptes: [m.comptes[0]] }, { jour: AUJ, ici: { moi: 1 } }), []);
});
test("un virement fait de son côté se note en trois gestes, et la fin du mois ne bouge pas", async () => {
  await poser({ comptes: [{ id: "cc", personne: "p1", nom: "Compte A", solde: 100000, soldeLe: "2026-12-28" }, { id: "c2", personne: "p1", nom: "Compte B", solde: 20000, soldeLe: "2026-12-28" }], revenus: [], charges: [], depenses: [] });
  const avant = B().finApres; assert.match(nu(ecran()), /J’ai fait un virement entre mes comptes/); faire("virement-neuf"); faire("virement-montant", {}, { value: "300", closest: () => ({ classList: { toggle() {} } }) }); assert.match(fiche(), /Depuis .*Compte A.*Vers .*Compte B/); faire("virement-ok");
  assert.deepEqual(M().comptes.map((c) => c.solde), [70000, 50000]); assert.equal(B().finApres, avant); assert.equal(M().virementsFaits.length, 1); faire("bulle-annuler"); assert.deepEqual(M().comptes.map((c) => c.solde), [100000, 20000]);
  faire("virement-neuf"); faire("virement-vers", { v: "cc" }); faire("virement-de", { v: "c2" }); assert.equal(M().comptes[0].solde, 100000); fin();
});
test("« une fois par an » demande le mois tout de suite, et la charge attend ce mois-là", async () => {
  await poser({ genere: null, comptes: [{ id: "cc", personne: "p1", nom: "Compte", solde: 100000, soldeLe: "2026-12-28" }], revenus: [], charges: [L("t", "Taxe foncière", 86400)], depenses: [] }); nav.p = { v: "charges" };
  assert.match(nu(Et.etape()), /Elle revient quand/); faire("ligne-rythme", { v: "t", o: "12" }); assert.match(nu(Et.etape()), /Elle part quel mois \? décembre janvier/); faire("ligne-du", { v: "t", o: "2027-10" });
  assert.equal(M().charges.length, 0); assert.equal(M().dort.charges[0].du, "2027-10"); assert.doesNotMatch(nu(Et.etape()), /Elle part quel mois/); faire("bulle-annuler"); assert.equal(M().charges.length, 1); nav.p = {}; fin();
});
test("une rentrée promise une seule fois n’est pas comptée deux fois le mois d’après", async () => {
  const deux = async () => { await poser({ comptes: [{ id: "cc", personne: "p1", nom: "Compte", solde: 100000, soldeLe: "2026-12-28" }], revenus: [L("a", "Argent de poche", 5000), L("s", "Salaire", 160000, { jour: 28 })], charges: [], depenses: [] }); maj((e) => { e.mois["2026-11"] = { ...e.mois["2026-12"], cle: "2026-11" }; e.mois["2026-12"] = { ...e.mois["2026-12"], genere: null, etapes: {}, reprise: "2026-11" }; }); nav.p = { v: "comptes" }; };
  await deux(); assert.match(nu(Et.etape()), /« Argent de poche », ça revient chaque mois \?/); faire("chemin-oui", { v: "une" }); const N = M().revenus.map((r) => r.nom); assert.equal(N.filter((n) => /Argent/.test(n)).length, 1); assert.equal(N.filter((n) => n === "Salaire").length, 1, "le salaire de décembre reste");
  await deux(); faire("chemin-oui", {}); assert.equal(M().revenus.filter((r) => /Argent/.test(r.nom)).length, 2); nav.p = {}; fin();
});
