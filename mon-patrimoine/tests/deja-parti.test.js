// « Pourquoi je suis en négatif ? » : le 26, la grosse charge du mois est partie depuis longtemps, mais l'appli la retirait encore du solde du jour. La date range maintenant chaque charge toute seule. Tout est inventé.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 26, 10) });
const { monde, E, M, propres } = await import("./pepite-aide.js");
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => []; document.body ??= { append() {} }; globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const Etat = await import("../app/js/etat.js"), { faire, nav, taire } = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js"), Etapes = await import("../app/js/ecrans/etapes.js"), Bu = await import("../app/js/calculs/budget.js"), { appliquerReleve } = await import("../app/js/calculs/classement.js");
const le = (m, j) => mock.timers.setTime(+new Date(2026, m - 1, j, 10)), net = (html) => propres(html.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " "), ecran = () => net(Mois.mois()), feuille = () => net(nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || ""), el = (value) => ({ value, animate() {} });
const L = (id, nom, montant, jour, x = {}) => ({ id, nom, icone: "tag", montant, etat: "avenir", compte: "cc", ...(jour ? { jour } : {}), ...x }), P = (id, nom, budget, mis = 0) => ({ id, nom, icone: "tag", budget, compte: "cc", ops: mis ? [{ id: `o${id}`, note: "", date: "2026-12-10", montant: mis }] : [] });
const poser = (x = {}, solde = {}) => { monde("vide", "budget"); const m = { ...Bu.moisVide("2026-12"), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 74000, soldeLe: "2026-12-26", ...solde }], etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, genere: +new Date(2026, 11, 26, 9), charges: [L("p", "Prêt maison", 120000)], depenses: [P("c", "Courses", 60000, 4000), P("r", "Restaurant", 9000, 2000)], ...x }; E().mois = { "2026-12": m }; E().courant = "2026-12"; nav.page = "mois"; nav.p = {}; nav.pile = []; nav.feuilles = []; taire(); };
const etats = () => M().charges.map((c) => c.etat), fin = () => Etat.B().finApres;

test("un mois déjà généré, rempli avant cette règle : il se corrige à l'ouverture, et l'écran le dit une fois", () => {
  le(12, 26); poser(); assert.equal(fin(), 74000 - 120000 - 60000 - 9000, "avant : 1 200 € retirés une deuxième fois"); Etat.maj(() => {}); assert.deepEqual(etats(), ["inclus"]); assert.equal(fin(), 74000 - 60000 - 9000);
  assert.match(ecran(), /« Prêt maison » compté comme déjà payé 1 200 €\. On est le 26 : c’était retiré une deuxième fois\. Ton chiffre est corrigé/); faire("corrige-ok"); assert.doesNotMatch(ecran(), /compté comme déjà payé/); Etat.maj(() => {}); assert.doesNotMatch(ecran(), /compté comme déjà payé/, "une seule fois");
  poser(); Etat.maj(() => {}); faire("corrige-non"); assert.deepEqual(etats(), ["avenir"]); assert.equal(fin(), 74000 - 120000 - 60000 - 9000); Etat.maj(() => {}); assert.deepEqual(etats(), ["avenir"], "« pas encore payé » : on la croit");
});
test("au remplissage, le 26 : ce qui est daté d'avant est payé, ce qui part le 29 reste à venir, et changer la date change tout", () => {
  le(12, 26); poser({ genere: null, charges: [L("a", "Loyer", 60000, 5), L("b", "Eau", 3000, 29), L("c", "Mutuelle", 4000), L("d", "Pas de montant", null, 3)] }, { solde: null, soldeLe: undefined }); Etat.maj(() => {}); assert.deepEqual(etats(), ["avenir", "avenir", "avenir", "avenir"], "sans solde, rien à dire");
  faire("compte-solde", { v: "cc" }, { ...el("740"), dataset: {}, closest: () => null }); assert.equal(M().comptes[0].solde, 74000); assert.deepEqual(etats(), ["inclus", "avenir", "inclus", "avenir"]);
  faire("charge-jour", { v: "a" }, el("30")); assert.deepEqual(etats().slice(0, 2), ["avenir", "avenir"]); faire("charge-jour", { v: "b" }, el("2")); assert.equal(etats()[1], "inclus"); faire("charge-jour", { v: "b" }, el("45")); assert.equal(M().charges[1].jour, 2, "45 n’est pas un jour");
  faire("charge-etat", { v: "c" }); assert.equal(etats()[2], "avenir"); Etat.maj(() => {}); assert.equal(etats()[2], "avenir", "la personne a dit pas encore"); faire("charge-jour", { v: "c" }, el("8")); assert.equal(etats()[2], "inclus", "une date neuve, on relit");
});
test("au début du mois rien n'est compté payé trop tôt, puis chaque charge se coche le lendemain de son jour, sans changer la fin du mois", () => {
  le(12, 1); poser({ genere: null, charges: [L("a", "Loyer", 50000, 4), L("b", "Internet", 3000, 20), L("c", "Sans date", 2000)] }, { soldeLe: "2026-12-01", solde: 200000 }); Etat.maj(() => {}); assert.deepEqual(etats(), ["avenir", "avenir", "avenir"]); Etat.maj(() => { M().genere = Date.now(); }); const f = fin(); assert.equal(f, 200000 - 55000 - 60000 - 9000);
  le(12, 4); Etat.maj(() => {}); assert.equal(etats()[0], "avenir", "le jour même, on ne sait pas"); le(12, 5); Etat.maj(() => {}); assert.deepEqual(etats(), ["passe", "avenir", "avenir"]); assert.equal(fin(), f); assert.equal(Etat.soldesDuJourDe().cc, 200000 - 50000, "le solde attendu aujourd’hui tient compte du loyer, pas encore des dépenses datées du 10");
  le(12, 28); Etat.maj(() => {}); assert.deepEqual(etats(), ["passe", "passe", "avenir"], "sans date, après le remplissage, on ne devine pas"); assert.equal(fin(), f); assert.equal(Etat.soldesDuJourDe().cc, 200000 - 50000 - 3000 - 6000); assert.equal(M().corrige, undefined);
});
test("samedi et dimanche, le prélèvement attend le lundi ; un 31 part le dernier jour", () => {
  assert.equal(Bu.jourReel("2026-12", 5), 7, "samedi 5"); assert.equal(Bu.jourReel("2026-12", 6), 7, "dimanche 6"); assert.equal(Bu.jourReel("2026-12", 7), 7); assert.equal(Bu.jourReel("2027-02", 31), 28, "dimanche 28, dernier jour"); assert.equal(Bu.jourReel("2026-11", 31), 30);
  le(12, 6); poser({ charges: [L("a", "Loyer", 50000, 5)], genere: null }, { soldeLe: "2026-12-06" }); Etat.maj(() => {}); assert.deepEqual(etats(), ["avenir"]); le(12, 8); poser({ charges: [L("a", "Loyer", 50000, 5)], genere: null }, { soldeLe: "2026-12-08" }); Etat.maj(() => {}); assert.deepEqual(etats(), ["inclus"]);
});
test("un relevé arrêté le 10 ne contient pas une charge du 20, même si la date l'a déjà cochée", () => {
  le(12, 26); poser({ dates: 1, charges: [L("a", "Loyer", 50000, 3, { etat: "passe", auto: true }), L("b", "Internet", 3000, 21, { etat: "passe", auto: true })] }, { soldeLe: "2026-12-01" });
  const n = appliquerReleve(M(), { ops: [], solde: 90000, date: "2026-12-10", compte: "cc" }); assert.deepEqual(n.charges.map((c) => c.etat), ["inclus", "passe"]);
});
test("le mois d'après repart de zéro, et la date suit", () => {
  le(12, 26); poser({ charges: [L("a", "Loyer", 50000, 5), L("b", "Eau", 2000, 28, { main: true })] }); Etat.maj(() => {}); const s = Bu.moisSuivant(M(), "2027-01"); assert.deepEqual(s.charges.map((c) => [c.jour, c.etat, c.auto, c.main]), [[5, "avenir", undefined, undefined], [28, "avenir", undefined, undefined]]); assert.equal(s.dates, undefined);
  const x = Etat.relire(JSON.parse(JSON.stringify(E()))).mois["2026-12"]; assert.equal(x.dates, 1); assert.equal(x.charges[0].auto, true); assert.equal(x.charges[1].main, true);
});
test("l'étape des charges demande le jour dès le départ, et dit ce qu'elle a compté", () => {
  le(12, 26); poser({ genere: null, charges: [L("a", "Loyer", 60000), L("b", "Eau", 3000, 29)] }); Etat.maj(() => {}); nav.p = { v: "charges" }; const v = Etapes.etape ? Etapes.etape({ v: "charges" }) : "", t = net(v);
  assert.match(t, /On est le 26 : j’ai compté 1 charge comme déjà payée\. Mets le jour où chacune part/); assert.match(v, /data-i="charge-jour"/); assert.match(t, /part le.*c’est payé.*part le.*à venir/);
});
test("dans le rouge : l'addition est montrée, et les gros restes de fin de mois sont questionnés", () => {
  le(12, 26); poser({ dates: 1 }, { solde: 30000 }); const t = ecran(); assert.match(t, /Sur ton compte.*300 €.*Charges pas encore dans ce solde −1 200 €.*Dépenses notées depuis ce solde −60 €.*Dépenses encore prévues −630 €.*Fin décembre −1 590 €/); assert.match(t, /Prêt maison, 1 200 € Déjà retiré de tes 300 € \?/); assert.match(t, /Courses : encore 560 € en \d jours \?/); assert.match(t, /Tu paies aussi depuis un autre compte \?/);
  faire("charge-reste", { v: "p" }); assert.doesNotMatch(ecran(), /Déjà retiré de tes/); assert.equal(M().charges[0].etat, "avenir"); poser({ dates: 1 }, { solde: 30000 }); faire("charge-partie", { v: "p" }, null); assert.equal(fin(), 30000 - 69000);
});
test.after(() => { nav.feuilles = []; taire(); });
