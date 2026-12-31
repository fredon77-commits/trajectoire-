// Onzième tour des essais : les profils intermédiaires et expérimentés. Chiffres inventés.
import test from "node:test";
import assert from "node:assert/strict";
const { E, M, monde, propres } = await import("./pepite-aide.js"), Etat = await import("../app/js/etat.js"), { maj } = Etat, { faire, nav } = await import("../app/js/ui.js");
const { simuler } = await import("../app/js/calculs/effets.js"), { contexte } = await import("../app/js/calculs/net.js"), Et = await import("../app/js/ecrans/etapes.js"), { mois: ecran } = await import("../app/js/ecrans/mois.js");
await import("../app/js/ecrans/comptes-mois.js"); const Actif = await import("../app/js/ecrans/actif.js"); await (await import("../app/js/services/moteur.js")).chargerTard();
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => [];
const nu = (t) => propres(t.replace(/<svg[\s\S]*?<\/svg>/g, "")).replace(/<[^>]+>/g, " ").replace(/[\s\u00a0\u202f]+/g, " "), fiche = () => nu(nav.feuilles.filter((f) => !f.sort).at(-1).vue()), fin = () => { nav.feuilles = []; nav.pile = []; };
const el = (value = "") => ({ value, closest: () => ({ classList: { toggle() {}, remove() {}, add() {} } }) });
let n = 0; const id = () => `z${++n}`, PEA = (x = {}) => ({ id: "a", classe: "etf", nom: "Fonds Exemple", enveloppe: "pea", plateforme: "Courtier A", qui: "p1", valeur: 500000, cout: 385200, quantite: 100, prix: 5000, prixAchat: 3852, depuis: "2015-03-01", ops: [{ id: "o1", d: "2015-03-01", t: "achat", q: 100, prix: 3852, montant: 385200, initial: true }], ...x });

test("un dividende gardé dans le PEA n’est pas un versement, et une ligne de 2015 prouve l’âge du PEA", async () => {
  await monde("vide", "patrimoine"); maj((e) => { e.actifs = [PEA()]; });
  const r = simuler(E(), { type: "revenu", actif: "a", montant: 4800, vers: "especes" }, { jour: "2026-12-20", id }); assert.ok(r.ok); maj((e) => r.appliquer(e));
  const [c] = [...contexte(E(), { jour: "2026-12-28" }).contrats.values()]; assert.equal(c.valeur, 504800); assert.equal(c.verse, 385200, "les 48 € reçus comptent comme du gain"); assert.equal(c.mur, true, "ouvert depuis plus de cinq ans, sans le redemander");
  maj((e) => { e.actifs = [PEA({ depuis: "2025-03-01", ops: [{ id: "o1", d: "2025-03-01", t: "achat", q: 100, prix: 3852, montant: 385200, initial: true }] })]; }); assert.equal([...contexte(E(), { jour: "2026-12-28" }).contrats.values()][0].mur, null, "une ligne récente ne prouve rien : on demande");
});
test("à l’ajout, « payé en tout » suffit : le prix d’une seule se calcule", async () => {
  await monde("vide", "patrimoine"); Actif.ouvrirNeuf({ classe: "etf" }); assert.ok(nav.feuilles.length, "la fiche est ouverte"); faire("ac-mode", { o: "quantite" }); faire("ac-plus", {});
  faire("ac-quantite", {}, el("29")); faire("ac-total", {}, el("2900")); assert.match(fiche(), /Ou payé en tout/); assert.match(fiche(), /Ça fait 100 € l’unité/);
  faire("ac-quantite", {}, el("58")); assert.match(fiche(), /Ça fait 50 € l’unité/, "changer le nombre refait la division"); faire("ac-achat", {}, el("60")); assert.doesNotMatch(fiche(), /Ça fait/); fin();
});
test("« Mes comptes » donne le total d’aujourd’hui, puis celui des soldes notés", async () => {
  await monde("vide", "epargne"); maj((e) => { e.mois["2026-12"] = { ...e.mois["2026-12"], genere: 1, etapes: { comptes: 1, revenus: 1, charges: 1, depenses: 1, matelas: 1 }, comptes: [{ id: "cc", personne: "p1", nom: "Compte A", solde: 100000, soldeLe: "2026-12-10" }, { id: "c2", personne: "p1", nom: "Compte B", solde: 50000, soldeLe: "2026-12-10" }], charges: [{ id: "l", nom: "Loyer", icone: "house", montant: 60000, compte: "cc", jour: 15, etat: "avenir" }], revenus: [], depenses: [], versements: [] }; });
  nav.p = { v: "comptes" }; const t = nu(Et.etape()); assert.match(t, /Aujourd’hui, à peu près/); assert.match(t, /1 500 € quand tu as noté tes soldes/);
});
