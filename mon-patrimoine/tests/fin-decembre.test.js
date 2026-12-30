// Un premier mois commencé le 26 décembre, comme les débutants simulés de ce jour-là. Chiffres inventés.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 26, 10) });
const { monde, E, M, propres } = await import("./pepite-aide.js"), { fil } = await import("./pepite-fil.js"); globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), ui = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js"), Bu = await import("../app/js/calculs/budget.js");
const { faire, nav } = ui, net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/data-n="(\d+)"[^>]*>/g, "> $1 ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const feuille = () => net(nav.feuilles.at(-1)?.vue() || ""), page = () => net(Mois.mois()), bulle = () => net(ui.bulleVue() || ""), el = (value = "") => ({ value, animate() {}, querySelector: () => null, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
const L = (id, nom, montant, etat, x = {}) => ({ id, nom, icone: "tag", montant, etat, compte: "cc", ...x }), P = (id, nom, budget, ops = [], x = {}) => ({ id, nom, icone: "tag", budget, compte: "cc", ops, ...x }), OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 };
const decembre = (x = {}) => ({ ...Bu.moisVide("2026-12"), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 45000, soldeLe: "2026-12-26" }], etapes: { ...OK }, genere: +new Date(2026, 11, 26), partiel: "2026-12-26", matelas: 30000, ...x });
const poser = (m, parcours) => { monde("vide", parcours); E().mois = { [m.cle]: m }; E().courant = m.cle; nav.page = "mois"; nav.feuilles = []; ui.taire(); };
const CHARGES = [L("lo", "Loyer", 62000, "inclus", { jour: 3 }), L("el", "Électricité", 6500, "inclus", { jour: 8 }), L("te", "Téléphone", 1500, "inclus", { jour: 12 }), L("as", "Assurance", 21500, "inclus", { jour: 15 })];

test("l’épargne conseillée de décembre ne compte que décembre : la fin du mois, moins le matelas", () => {
  poser(decembre({ charges: CHARGES, depenses: [P("co", "Courses", 12000)], revenus: [L("sa", "Salaire", 190000, "avenir", { jour: 28 })] }), "epargne");
  const b = Etat.B(); assert.equal(b.fin, 223000); // 450 + 1 900 − 120
  assert.equal(b.resteAPlacer, 193000); // moins 300 de matelas
  assert.equal(b.maintenant, Math.floor((45000 - Math.round((12000 * 2) / 6) - 30000) / 100) * 100); // avant la paye du 28 : le solde, deux jours de courses et le matelas
  assert.match(page(), /Après « Salaire », le 28 : encore/); assert.doesNotMatch(page(), /janvier entier|comme si elles duraient|Gardé pour/);
});
test("« J’ai mis de côté » : le solde du compte est là, et un compte qui passe sous zéro se dit avant", () => {
  poser(decembre({ charges: CHARGES, depenses: [P("co", "Courses", 12000)], revenus: [L("sa", "Salaire", 190000, "avenir", { jour: 28 })] }), "epargne");
  faire("mis-neuf", {}, el()); assert.match(feuille(), /Il y a 450 € sur « Compte courant » aujourd’hui/); faire("mis-montant", {}, el("600")); assert.match(feuille(), /Avec ce montant, il passerait à −150 €/);
  faire("mis-ok", {}, el()); assert.match(bulle(), /« Compte courant » passe à −150 €/); assert.doesNotMatch(bulle(), /bien joué/);
  faire("mis-neuf", {}, el()); faire("mis-montant", {}, el("50")); faire("mis-inclus", {}, el()); assert.doesNotMatch(feuille(), /passerait/);
});
test("le reste de décembre n’est pas tout à dépenser : le loyer du 3 se garde", () => {
  poser(decembre({ comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 90000, soldeLe: "2026-12-26" }], charges: CHARGES, depenses: [P("co", "Courses", 12000)], revenus: [] }), "budget");
  assert.match(page(), /Garde 685 € pour « Loyer » et « Électricité », qui partent début janvier\./); assert.doesNotMatch(page(), /Un mois comme celui-ci|Rien ne rentre/); assert.match(page(), /Ça tient jusqu’à la fin du mois/);
});
test("le premier mois est celui d’aujourd’hui, même le 26", async () => {
  await import("../app/js/ecrans/intro.js"); monde("vide", "budget"); E().mois = {}; E().parcours = null; nav.p = { choisi: "budget" }; faire("valider-choix", {}, el()); assert.equal(E().courant, "2026-12");
});
test("une dépense d’avant le budget : Pépite dit le même chiffre que la page", async () => {
  poser(decembre({ depenses: [P("co", "Courses", 12000, [{ id: "o1", montant: 1350, note: "", date: "2026-12-26" }])] }), "budget");
  const r = String(await fil().parle("j'ai payé 8 euros de courses hier")); assert.match(r, /Il reste 106,50 € dans cette catégorie.*déjà comptée dans ton solde/); assert.match(page(), /Courses reste 106,50 € 21,50 € dépensés sur 128 €/, "la dépense d’avant se voit dans son poste, et le reste ne change pas");
});
