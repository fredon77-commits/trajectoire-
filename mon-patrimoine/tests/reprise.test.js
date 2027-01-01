// Rouvrir le site là où on l'a laissé ; fermé exprès, il repart du début. Rien de ce qui est retenu n'est un montant.
import test from "node:test";
import assert from "node:assert/strict";
const gestes = {}, garde = (n, f) => (gestes[n] ??= []).push(f), jouer = (n) => (gestes[n] || []).forEach((f) => f({}));
globalThis.addEventListener = garde; const disque = new Map();
const { monde, E } = await import("./pepite-aide.js");
globalThis.addEventListener = garde; Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => disque.get(k) ?? null, setItem: (k, v) => disque.set(k, String(v)), removeItem: (k) => disque.delete(k) } });
globalThis.scrollY = 0; globalThis.CSS ??= { escape: (s) => s }; let defile = null; globalThis.scrollTo = (o) => { defile = o.top; }; const volets = [{ dataset: { k: "fiche-1" } }];
globalThis.document = { ...globalThis.document, hidden: false, addEventListener: garde, querySelector: () => null, querySelectorAll: () => volets, getElementById: () => null, documentElement: { hasAttribute: () => false }, body: {} };
const { nav } = await import("../app/js/ui.js"), { reprendre, noter } = await import("../app/js/services/reprise.js"), etat = await import("../app/js/etat.js");
const CLE = "mon-patrimoine:ou", lu = () => JSON.parse(disque.get(CLE)), connue = (p) => ["mois", "dca", "patrimoine", "actif", "plus", "choix"].includes(p), debut = () => Object.assign(nav, { page: "mois", p: {}, pile: [], sens: "fond", sortie: 0 }), vieillir = (ms, x = {}) => disque.set(CLE, JSON.stringify({ ...lu(), le: lu().le - ms, ...x }));
const partir = (ou = {}) => { monde("riche", "patrimoine"); disque.clear(); debut(); reprendre(connue); document.hidden = false; jouer("pageshow"); Object.assign(nav, { page: "actif", p: { v: "a1" }, pile: [{ page: "patrimoine", p: {}, y: 240 }], ...ou }); scrollY = 812; }, tout = () => [nav.page, nav.p, nav.pile];

test("l'appli passe derrière, le téléphone la coupe : elle rouvre sur la même page, à la même hauteur", async () => {
  partir(); document.hidden = true; jouer("visibilitychange"); const x = lu(); assert.deepEqual([x.page, x.p, x.y, x.ouverts, x.fin], ["actif", { v: "a1" }, 812, ["fiche-1"], undefined]);
  debut(); scrollY = 0; vieillir(3 * 36e5); assert.equal(reprendre(connue), true); assert.deepEqual(tout(), ["actif", { v: "a1" }, [{ page: "patrimoine", p: {}, y: 240 }]]); await new Promise((ok) => setTimeout(ok, 90)); assert.equal(defile, 812);
});
test("fermée exprès, elle repart du début ; relancée aussitôt par une mise à jour, elle reste où elle était", () => {
  partir(); jouer("pagehide"); document.hidden = true; jouer("visibilitychange"); assert.equal(lu().fin, 1, "ce qui suit la fermeture ne l'efface pas"); debut(); assert.equal(reprendre(connue), true, "quelques secondes après : c'est un rechargement");
  partir(); jouer("pagehide"); debut(); vieillir(20e3); assert.equal(reprendre(connue), false); assert.equal(nav.page, "mois");
  partir(); nav.sortie = Date.now(); document.hidden = true; jouer("visibilitychange"); assert.equal(lu().fin, 1, "« Refais retour pour quitter le site » venait d'être dit");
});
test("trop vieux, un autre mois, une page inconnue ou l'accueil : on part du début, sans erreur", () => {
  for (const [ms, x] of [[25 * 36e5, {}], [0, { page: "disparue" }], [0, { page: "choix" }], [0, { le: "hier" }], [40 * 864e5, {}]]) { partir(); noter(); vieillir(ms, x); debut(); assert.equal(reprendre(connue), false, JSON.stringify([ms, x])); }
  disque.set(CLE, "{abîmé"); assert.equal(reprendre(connue), false); disque.clear(); assert.equal(reprendre(connue), false);
});
test("rien de privé n'est retenu : ni montant ni nom, et rien du tout en démo ou avant le choix du parcours", () => {
  partir({ p: { v: "a1", objet: { secret: 1 }, f: () => 1, long: "x".repeat(500) } }); noter(); assert.deepEqual(lu().p, { v: "a1" }); assert.deepEqual(Object.keys(lu()).sort(), ["le", "mois", "ouverts", "p", "page", "pile", "y"]);
  partir(); disque.clear(); E().parcours = null; noter(); assert.equal(disque.size, 0); partir({ page: "choix" }); disque.clear(); noter(); assert.equal(disque.size, 0);
});
test("le mois regardé revient aussi", () => {
  partir({ page: "dca", p: {} }); const ici = E().courant, autre = Object.keys(E().mois).find((k) => k !== ici); if (!autre) { E().mois["2027-01"] = { ...structuredClone(E().mois[ici]), cle: "2027-01" }; } const k = autre || "2027-01"; E().courant = k; noter(); E().courant = ici; debut(); assert.equal(reprendre(connue), true); assert.equal(E().courant, k); assert.equal(etat.M().cle, k); E().courant = ici;
});
