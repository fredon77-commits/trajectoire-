// Les pannes du budget vues par la contre-visite (essai « m » de l'armée, 26/12/2026), rejouées à l'écran. Personnes et chiffres inventés.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 8, 30, 10) });
const { monde, E, M, propres } = await import("./pepite-aide.js"); globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), ui = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js"), Etapes = await import("../app/js/ecrans/etapes.js"), Bu = await import("../app/js/calculs/budget.js"), Ep = await import("../app/js/calculs/epargne.js");
const { faire, nav } = ui, le = (a, m, j) => mock.timers.setTime(+new Date(a, m - 1, j, 10)), net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const brut = () => nav.feuilles.at(-1)?.vue() || "", feuille = () => net(brut()), bulle = () => net(ui.bulleVue() || ""), el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
const L = (id, nom, montant, x = {}) => ({ id, nom, icone: "tag", montant, etat: "avenir", compte: "a", ...x }), P = (id, nom, budget, x = {}) => ({ id, nom, icone: "tag", budget, compte: "a", ops: [], ...x }), OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 };
const C = (id, solde, soldeLe, x = {}) => ({ id, personne: "p1", nom: `Compte ${id}`, solde, soldeLe, ...x });

const poser = (m, parcours = "budget") => { monde("vide", parcours); E().mois = Object.fromEntries([m].flat().map((x) => [x.cle, x])); E().courant = [m].flat().at(-1).cle; nav.page = "mois"; nav.feuilles = []; ui.taire(); }, fin = () => Etat.B().finApres;
const solde = (c, v) => faire("solde-neuf", { v: c }, el(v)), ok = () => faire("soldes-ok", {}, el());
const mois = () => net(Mois.mois()), dernier = () => nav.feuilles.filter((f) => !f.sort).at(-1);
const sept = (x = {}) => ({ ...Bu.moisVide("2026-09"), comptes: [{ ...C("a", 194500, "2026-09-30"), relu: true }], etapes: { ...OK }, matelas: 20000, genere: +new Date(2026, 8, 1, 10), charges: [L("lo", "Loyer", 60000, { jour: 5, etat: "inclus" }), L("el", "Électricité", 9500, { jour: 28 })], depenses: [P("co", "Courses", 30000)], revenus: [L("sa", "Salaire", 170000, { jour: 5, etat: "inclus" })], ...x });

test("1. supprimer un mois demande toujours, même pas encore généré", () => {
  le(2026, 10, 2); poser([sept(), { ...Bu.moisVide("2026-10"), comptes: [C("a", 100000, "2026-10-02")], etapes: { ...OK } }]); faire("mois-suppr"); assert.ok(E().mois["2026-10"], "rien n'est encore effacé"); assert.match(feuille(), /Supprimer octobre 2026 \?/); faire("confirmer-oui", {}, el()); assert.equal(E().mois["2026-10"], undefined);
});
test("3. un mois terminé ne conseille plus d'épargne, et dit seulement ce qui a été mis de côté", () => {
  le(2026, 10, 2); poser(sept(), "epargne"); let t = mois(); assert.doesNotMatch(t, /mettre de côté|J’ai mis de côté|Geler/); assert.equal(Etat.B().resteAPlacer, 0);
  poser(sept({ versements: [{ id: "v", montant: 20000, date: "2026-09-10", inclus: true }] }), "epargne"); t = mois(); assert.match(t, /Mis de côté ce mois-là/); assert.doesNotMatch(t, /J’ai mis de côté|Geler|conseillée/);
});
test("4. deux revenus sans jour : aucun montant, le jour de chacun se demande dans la même feuille", () => {
  le(2026, 9, 10); poser(sept({ comptes: [C("a", 194500, "2026-09-10")], revenus: [L("s1", "Salaire", 162000, { etat: "inclus" }), L("s2", "Salaire de Paul", 130000, { etat: "inclus" })] }), "epargne");
  assert.match(mois(), /Quel jour arrive « Salaire » \? .* Choisir le jour/); assert.doesNotMatch(mois(), /Épargne conseillée/); faire("paye-jour"); assert.match(feuille(), /« Salaire » arrive quel jour \? .* Ça change chaque mois/); faire("paye-jour-ok", { v: "27" }); assert.match(feuille(), /« Salaire de Paul » arrive quel jour/, "le deuxième suit"); faire("paye-jour-ok", { v: "5" });
  assert.match(mois(), /Épargne conseillée ce mois-ci/); assert.deepEqual(M().revenus.map((r) => r.jour), [27, 5]); const v = Etat.B().epargne; assert.ok(v > 0);
  E().mois["2026-09"].revenus = M().revenus.map(({ jour, ...r }) => r); faire("paye-jour"); faire("paye-jour-ok", { v: "x" }); faire("paye-jour-ok", { v: "x" }); assert.equal(Etat.B().sansJour, null); assert.ok(Etat.B().epargne <= v, "au plus prudent"); assert.doesNotMatch(mois(), /Quel jour arrive/);
});
test("5. une paye reçue en deux fois ne redemande pas son jour", () => {
  le(2026, 9, 6); poser(sept({ comptes: [C("a", 94500, "2026-09-01")], charges: [], revenus: [L("sa", "Salaire", 170000, { jour: 5 })] }), "epargne"); const avant = Etat.B().epargne; E().mois["2026-09"] = Bu.recevoirPartie(M(), "sa", 100000, "p"); assert.equal(Etat.B().sansJour, null); assert.equal(Etat.B().epargne, avant);
});
test("6. le solde du dernier jour est le vrai chiffre, même si une charge n'est pas passée ; elle est proposée en octobre", () => {
  le(2026, 10, 2); poser(sept()); const t = mois(); assert.match(t, /Fin septembre, il t’est resté/); assert.equal(fin(), 194500); assert.doesNotMatch(t, /mets ton solde|vrai chiffre|serait resté/);
  faire("nouveau-mois", { v: "2026-10" }); nav.page = "etape"; nav.p = { v: "charges" }; assert.match(net(Etapes.etape()), /« Électricité » n’était pas passé en septembre/);
});
test("7 et 8. la question d'une charge en retard attend sa réponse ; « c'est réglé » corrige le mois passé, « oui » l'en retire", async () => {
  const p = sept({ comptes: [{ ...C("a", 250000, "2026-09-27"), relu: true }], charges: [L("lo", "Loyer", 90000, { jour: 5 })], depenses: [] });
  for (const [geste, sept30, n] of [["retard-non", 250000, 1], ["retard-oui", 250000, 2]]) {
    le(2026, 10, 1); poser(structuredClone(p)); assert.equal(fin(), 160000); faire("nouveau-mois", { v: "2026-10" }); nav.page = "etape"; nav.p = { v: "comptes" }; faire("solde-neuf", {}, el()); M().comptes[0].solde = 250000; M().etapes = { comptes: 1 }; nav.p = { v: "charges" };
    assert.ok(!Etapes.remplies().includes("charges"), "« Tout valider » ne la saute pas"); faire("valider-etape", { v: "charges" }, el()); assert.ok(!M().etapes.charges); assert.match(bulle(), /« Loyer » : ça doit encore partir, ou c’est réglé \?/);
    faire(geste, {}); faire("valider-etape", { v: "charges" }, el()); assert.ok(M().etapes.charges); assert.equal(M().charges.length, n); assert.equal(Etat.bilanDe(E().mois["2026-09"]).finApres, sept30, geste); await new Promise((r) => minuterie(r, 520));
  }
});
test("9. le mois suivant ne se propose pas avant le 1er, et s'il est ouvert par le menu ses charges se préparent sans solde", () => {
  le(2026, 9, 30); poser(sept()); assert.doesNotMatch(mois(), /Prépare octobre/); le(2026, 10, 1); assert.match(mois(), /Prépare octobre/);
  le(2026, 9, 30); faire("nouveau-mois", { v: "2026-10" }); nav.page = "mois"; faire("etape", { v: "charges" }, el()); assert.equal(nav.page, "etape"); assert.equal(nav.p.v, "charges");
});
test("12. « Si, déjà partie » coche la charge tout de suite, et une paye arrivée en partie se dit sans rien deviner", () => {
  le(2026, 9, 20); poser(sept({ comptes: [C("a", 200000, "2026-09-10")], charges: [L("el", "Électricité", 9500, { jour: 12, main: true })], revenus: [], dates: 1 })); faire("soldes", {}); solde("a", "1700"); ok(); ok(); faire("ecart-ou", { v: "autre" }); assert.match(feuille(), /elle n’est pas encore partie \? Électricité .*95 € Pas encore Si, déjà partie/); faire("solde-passe", { v: "el" }); assert.match(feuille(), /^205 € de moins que prévu/); ok(); assert.equal(M().charges[0].etat, "inclus"); assert.equal(M().comptes[0].solde, 170000);
  poser(sept({ comptes: [C("a", 50000, "2026-09-10")], charges: [], revenus: [L("sa", "Salaire", 170000, { jour: 20 })] })); const avant = fin(); faire("soldes", {}); solde("a", "1500"); ok(); faire("solde-passe", { v: "sa" }); assert.match(feuille(), /Il reste 700 € partis à expliquer/); ok(); assert.match(feuille(), /« Salaire » : reçu moins que prévu/); faire("solde-partie", { v: "sa" }); assert.match(feuille(), /J’attends encore 700 € de « Salaire »/); ok(); assert.equal(fin(), avant); assert.deepEqual(M().revenus.map((r) => r.montant), [70000, 100000]);
  // « C'est tout » : la paye était plus petite, on n'attend rien de plus.
  poser(sept({ comptes: [C("a", 50000, "2026-09-10")], charges: [], revenus: [L("sa", "Salaire", 40000, { jour: 11 }), L("sb", "Salaire", 38000, { jour: 18 })] })); faire("soldes", {}); solde("a", "862"); ok(); faire("solde-passe", { v: "sa" }); if (/à expliquer/.test(feuille())) ok(); faire("solde-partie", { v: "sa" }); assert.match(feuille(), /Et le reste, 38 € \? Il arrive plus tard Rien d’autre, c’est tout/); faire("arrive-reste", { v: "tout" }); assert.match(feuille(), /« Salaire » : 362 € ce mois-ci, je n’attends rien de plus/); ok(); assert.deepEqual(M().revenus.map((r) => [r.montant, r.etat]), [[36200, "inclus"], [38000, "avenir"]]);
});
test("changer le poste d'une dépense déjà notée ne redemande pas si elle était partie, et la croix prévient une fois", () => {
  le(2026, 9, 20); poser(sept({ comptes: [C("a", 200000, "2026-09-20")], depenses: [P("co", "Courses", 30000, { ops: [{ id: "o", montant: 1500, date: "2026-09-20", inclus: true }] }), P("sa", "Santé", 5000)] })); faire("op-ouvrir", { e: "co", v: "o" }); faire("op-env", { v: "sa" }); faire("op-ok", {}, el()); assert.equal(dernier(), undefined, "la feuille se ferme"); assert.deepEqual(M().depenses[1].ops.map((o) => [o.montant, !!o.inclus]), [[1500, true]]);
  faire("soldes", {}); solde("a", "1000"); ok(); const croix = { ...el(), matches: () => true }; faire("fermer", {}, croix); assert.ok(dernier(), "la saisie est gardée"); assert.match(bulle(), /Touche encore la croix/); faire("fermer", {}, croix); assert.equal(dernier(), undefined);
});
test("le dernier jour du mois ne pousse pas à dépenser", () => { le(2026, 9, 30); poser(sept({ depenses: [P("co", "Courses", 14500)] })); assert.match(mois(), /Sans autre dépense aujourd’hui, il te restera 1 850 €/); assert.doesNotMatch(mois(), /pour aujourd’hui/); });
