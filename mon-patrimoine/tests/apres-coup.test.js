// Un mois rempli et généré après sa fin : ce qui était prévu et jamais noté se retire une seule fois, sur « Mon mois » comme ailleurs.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 9, 3, 10) });
const Etat = await import("../app/js/etat.js"), U = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js");
const L = (id, nom, montant, o = {}) => ({ id, nom, icone: "receipt", montant, etat: "avenir", compte: "k", ...o }), P = (id, nom, budget, o = {}) => ({ id, nom, icone: "tag", budget, compte: "k", ops: [], ...o });
const poser = (parcours, le, genere, ops = []) => { const e = Etat.neuf(), cle = "2026-09"; Object.assign(e, { parcours, intro: true }); e.personnes = [{ id: "p1", nom: "Alix", couleur: 1 }]; e.mois = { [cle]: { cle, comptes: [{ id: "k", personne: "p1", nom: "Banque A", solde: 200000, soldeLe: le }], charges: [L("l", "Loyer", 30000, { jour: 20 })], revenus: [L("p", "Salaire", 100000, { jour: 10 })], depenses: [P("c", "Courses", 15000, { ops }), P("a", "Autres dépenses", 0, { fin: true })], versements: [], virementsFaits: [], matelas: 0, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, genere, dates: 1, plan: null } }; e.courant = cle; Etat.remplacer(e); };
const finMois = () => { U.nav.page = "mois"; U.nav.p = {}; return +Mois.mois().match(/tres-gros" data-n="(\d+)"/)[1]; };

test("solde du 6, loyer, paye et 150 € prévus : 2 550 €, que le mois soit généré pendant ou après", () => {
  for (const p of ["budget", "epargne"]) for (const g of [+new Date(2026, 8, 6), +new Date(2026, 9, 3)]) for (const ops of [[], [{ id: "o", montant: 4000, date: "2026-09-15" }]]) { poser(p, "2026-09-06", g, ops); assert.equal(finMois(), 255000, `${p}, généré en ${new Date(g).getMonth() + 1}, ${ops.length} dépense`); }
});
