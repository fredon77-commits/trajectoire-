// Ce que les testeurs du quatrième tour ont trouvé : une réponse déjà donnée ne se redemande pas, un solde déjà connu non plus. Tout est inventé.
import test, { after } from "node:test"; import assert from "node:assert/strict"; import { E, M, monde } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => [];
const S = await import("../app/js/etat.js"), U = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js"), Et = await import("../app/js/ecrans/etapes.js"), { jumelle } = await import("../app/js/calculs/semblables.js"), { positions, depuisLe } = await import("../app/js/calculs/performance.js"), T = await import("../app/js/calculs/tendances.js");
const net = (t) => String(t).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/[\s\u00a0\u202f]+/g, " ").trim(), cle = S.moisReel(), J = S.auj(), j = +J.slice(8), le = (n) => `${cle}-${String(n).padStart(2, "0")}`, saisir = (n, v, d) => U.faire(n, d, { value: String(v), closest: () => ({ classList: { toggle() {} } }) });
const etape = () => { U.nav.p = { v: "comptes" }; return Et.etape(); };
const poser = async (o, parcours = "epargne") => { await monde("simple", parcours); S.maj((e) => { const m = e.mois[cle]; Object.assign(m, { genere: 1, partiel: undefined, comptes: [{ id: "cc", personne: e.personnes[0].id, nom: "Compte courant", solde: 50000, soldeLe: le(2) }], charges: [], revenus: [], depenses: [{ id: "c", nom: "Courses", icone: "tag", budget: 48300, compte: "cc", ops: [] }], versements: [] }, o); }); U.nav.feuilles = []; };
after(() => { U.nav.feuilles = []; U.nav.pile = []; });

test("même marque, même somme au centime : c’est elle, pas la voisine à un centime près", () => {
  const L = [{ id: "t", nom: "Téléphones Mobilis", montant: 1598, jour: 12 }, { id: "b", nom: "Box Câblo Rêvé", montant: 1599, jour: 14 }]; assert.equal(jumelle("Fibre Câblo Rêvé", 1599, L, { jour: 16 }).x.id, "b"); assert.equal(jumelle("Fibre Câblo Rêvé", 1599, [...L].reverse(), { jour: 16 }).x.id, "b"); assert.equal(jumelle("Assurance Exemple", 2500, [{ id: "a", nom: "Assurance Autre", montant: 2500, jour: 3 }], { jour: 20 })?.lien !== "meme", true);
});
test("une paye attendue hier : on demande si elle est là, sans annoncer un trou", async () => {
  await poser({ revenus: [{ id: "r", nom: "Retraite", icone: "banknote", montant: 148000, compte: "cc", jour: j - 1, etat: "avenir" }], comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 17199, soldeLe: le(j - 2) }] });
  const t = net(Mois.mois({})); assert.match(t, new RegExp(`« Retraite » devait arriver le ${j - 1}\\. C’est fait \\? Oui, c’est arrivé`)); assert.doesNotMatch(t, /de trop/); U.faire("soldes", { v: "arrive" }); saisir("solde-neuf", "1651,99", { v: "cc" }); assert.doesNotMatch(net(U.nav.feuilles.at(-1).vue()), /Qu’est-ce qui est passé/); U.faire("soldes-ok", {}, null); assert.equal(M().revenus[0].etat !== "avenir", true, "la paye est notée sans la redire"); assert.equal(M().comptes[0].solde, 165199); U.nav.feuilles = [];
});
test("« pas encore », dit dans la fiche des soldes, n’est pas redemandé sur Mon mois", async () => {
  await poser({ charges: [{ id: "m", nom: "Mutuelle", icone: "receipt", montant: 1850, compte: "cc", jour: j, etat: "avenir" }], comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 80000, soldeLe: le(j - 3) }] });
  U.faire("soldes", {}); saisir("solde-neuf", "745", { v: "cc" }); U.faire("soldes-ok", {}, null); assert.match(net(U.nav.feuilles.at(-1).vue()), /Qu’est-ce qui est passé/); U.faire("soldes-ok", {}, null); U.faire("ecart-ou", { v: "autre" }); if (/pas encore partie \?/.test(net(U.nav.feuilles.at(-1).vue()))) U.faire("solde-vu", {}); U.faire("soldes-ok", {}, null);
  assert.equal(M().comptes[0].solde, 74500); assert.equal(M().charges[0].pasDedans, true); assert.doesNotMatch(net(Mois.mois({})), /déjà parti de ton compte \?/); U.nav.feuilles = [];
});
test("préparer un mois : le solde lu ou noté il y a trois jours au plus est proposé, avant le 1er rien n’est demandé", async () => {
  await poser({}); const avant = `${cle.slice(0, 5)}${String(+cle.slice(5) - 1).padStart(2, "0")}`; S.maj((e) => { const m = e.mois[cle]; delete m.genere; m.comptes[0].solde = null; delete m.comptes[0].soldeLe; e.mois[avant] = { ...structuredClone(m), cle: avant, genere: 1, comptes: [{ ...m.comptes[0], solde: 100, soldeLe: le(1) }], releves: [{ id: "r1", compte: "cc", du: `${avant}-01`, au: `${avant}-30`, solde: 370358, soldeAu: le(j - 2), ops: [] }] }; });
  const t = net(etape()); assert.match(t, /3 703,58 € sur ton relevé du \d+ \S+ : toujours bon/); U.faire("compte-reprendre", { v: "cc" }); assert.equal(M().comptes[0].solde, 370358); assert.equal(M().comptes[0].soldeLe, J); assert.doesNotMatch(net(etape()), /toujours bon/); U.faire("bulle-annuler"); assert.equal(M().comptes[0].solde, null);
  await poser({}); const k = `${+cle.slice(0, 4) + (cle.endsWith("12") ? 1 : 0)}-${cle.endsWith("12") ? "01" : String(+cle.slice(5) + 1).padStart(2, "0")}`; U.faire("nouveau-mois", { v: k }); assert.equal(M().cle, k); const u = net(etape()); assert.match(u, /n’a pas encore commencé.*Noter mes soldes quand même, à peu près/); assert.doesNotMatch(u, /Comptes courants 1/); U.nav.feuilles = [];
});
test("un mois fini reprend le solde du 1er du mois d’après, déjà noté", async () => {
  await poser({ comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 41200, soldeLe: le(1) }] }); const avant = `${cle.slice(0, 5)}${String(+cle.slice(5) - 1).padStart(2, "0")}`; S.maj((e) => { e.mois[avant] = { ...structuredClone(e.mois[cle]), cle: avant, comptes: [{ ...e.mois[cle].comptes[0], solde: 90000, soldeLe: `${avant}-05` }] }; e.courant = avant; });
  U.faire("soldes", {}); assert.match(net(U.nav.feuilles.at(-1).vue()), /412 € le 1er \S+ : le reprendre/); U.faire("solde-pareil", { v: "cc", o: "41200" }); U.faire("soldes-ok", {}, null); assert.equal(E().mois[avant].comptes[0].solde, 41200); U.nav.feuilles = [];
});
test("moins de 20 € d’avance la veille de la paye : c’est serré, même si la fin du mois est belle", async () => {
  await poser({ comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 5000, soldeLe: J }], revenus: [{ id: "r", nom: "Retraite", icone: "banknote", montant: 148000, compte: "cc", jour: j + 2, etat: "avenir" }], depenses: [{ id: "c", nom: "Courses", icone: "tag", budget: 6500, compte: "cc", ops: [] }] });
  const x = S.jusquauDe(M()); assert.ok(x.reste - x.prevu < 2000); assert.equal(x.serre, true); assert.doesNotMatch(net(Mois.mois({})), /Beau temps/);
});
test("l’impôt retenu sur un dividende n’est ni un revenu, ni un retrait", async () => {
  await monde("vide", "patrimoine"); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }]; E().actifs = [{ id: "A", nom: "Action A", classe: "action", enveloppe: "cto", plateforme: "Courtier Exemple", qui: "p1", quantite: 10, prix: 6000, maj: J, suivi: [[le(1), 6000], [J, 6000]], ops: [{ id: "a", t: "achat", d: `${+cle.slice(0, 4) - 1}-01-05`, q: 10, prix: 5000, montant: 50000 }, { id: "d", t: "revenu", d: le(j - 1), montant: 3000, impot: 942 }] }, { id: "E", nom: "Espèces", classe: "especes-titres", enveloppe: "cto", plateforme: "Courtier Exemple", qui: "p1", valeur: 2058, compte: true, maj: J }];
  const r = depuisLe(positions(E(), { vue: "biens" }), le(2)); assert.deepEqual([r.gagne, r.revenus, r.verse, r.sortis], [0, 2058, 0, 0]);
});
test("la première semaine notée, même pas entière, a sa barre", () => {
  const A = (d, v) => ({ jour: +d.slice(8), date: d, v }), S6 = T.semaines([{ cle: "2026-11", entier: false, encours: true, achats: [A("2026-11-06", 4680), A("2026-11-10", 6750), A("2026-11-12", 1000), A("2026-11-17", 12485), A("2026-11-17", 100)] }], "2026-11-17"); assert.deepEqual(S6.S.map((x) => [x.du, x.v, x.pleine]), [["2026-11-02", 4680, false], ["2026-11-09", 7750, true], ["2026-11-16", 12585, false]]);
});
test("un budget utilisé au centime près n’est pas « à surveiller » ; un euro de plus, si", async () => {
  const { aSurveiller } = await import("../app/js/calculs/alertes.js"), m = (v) => ({ cle, depenses: [{ id: "p", nom: "Parking", budget: 920, compte: "cc", ops: [{ id: "o", montant: v, date: le(3) }] }] }); assert.equal(aSurveiller(m(920)).length, 0); assert.equal(aSurveiller(m(1020)).length, 1); assert.equal(aSurveiller(m(800)).length, 1);
});
test("avant la paye du 28 : une petite aide du 5 ne cache pas le creux, une paye du 2 le comble", async () => {
  const { avantPaye } = await import("../app/js/calculs/epargne.js"), C = (id, montant, jour) => ({ id, nom: id, montant, jour, compte: "cc", etat: "avenir" }), S = (revenus) => ({ cle: "2027-02", charges: [C("Loyer", 80000, 3), C("Assurance", 5000, 12)], revenus, depenses: [{ id: "c", nom: "Courses", budget: 28000, ops: [] }] }), m = { cle: "2027-01", charges: [], revenus: [], depenses: [] };
  assert.deepEqual(avantPaye(m, S([C("Salaire", 200000, 28)])), { total: 80000 + 5000 + 27000, paye: { nom: "Salaire", jour: 28 } }); assert.deepEqual(avantPaye(m, S([C("Aide", 15000, 5), C("Salaire", 200000, 28)])), { total: 80000 + 5000 + 27000 - 15000, paye: { nom: "Salaire", jour: 28 } });
  assert.equal(avantPaye(m, S([C("Salaire", 200000, 2)])), null); assert.equal(avantPaye(m, S([C("Salaire", 200000, 2), C("Prime", 10000, 20)])), null, "la paye du 2 couvre tout"); assert.equal(avantPaye(m, S([C("Salaire", 200000, null)])), null, "sans date, rien d'inventé");
});
