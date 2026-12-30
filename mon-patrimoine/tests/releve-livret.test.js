// Un relevé avec des virements vers un livret : le mois fini se montre tout seul, et le livret absent du patrimoine est proposé, sans jamais inventer son solde.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 28, 10) });
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => minuterie(f, 0);
const { monde, E, M, propres } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { importer } = await import("../app/js/ecrans/importer.js"), { patrimoine } = await import("../app/js/ecrans/patrimoine.js"), { livretsVus } = await import("../app/js/calculs/total.js"), { relire } = await import("../app/js/etat.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim(), fin = () => { nav.feuilles = []; nav.pile = []; };
const lire = async (parcours, L) => {
  monde("vide", parcours); E().abo = { actif: true, formule: "mensuel" }; const m = M(); Object.assign(m, { comptes: [{ id: "cc", personne: E().personnes[0].id, nom: "Compte courant", solde: null }], charges: [], revenus: [], genere: null, etapes: {}, matelas: null, cle: "2026-12" }); E().mois = { "2026-12": m }; E().courant = "2026-12"; E().actifs = [];
  const b = new TextEncoder().encode(["Date;Libellé;Montant;Solde", ...L].join("\n")); fin(); nav.page = "importer"; nav.p = { v: "releve" }; faire("imp-autre"); faire("imp-fichier", {}, { files: [{ name: "a.csv", size: b.length, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }], value: "" });
  for (let i = 0; i < 300 && (i < 4 || /imp-attente/.test(importer())); i++) await new Promise((ok) => minuterie(ok, 20)); faire("imp-ok", {}, null);
};
const LIGNES = ["02/11/2026;VIR SALAIRE SOCIETE EXEMPLE;2100,00;2400,00", "05/11/2026;PRLV LOYER;-700,00;1700,00", "12/11/2026;VIR VERS LIVRET A;-300,00;1400,00", "20/11/2026;CARTE CARREFOUR;-80,00;1320,00", "02/12/2026;VIR SALAIRE SOCIETE EXEMPLE;2100,00;3420,00", "12/12/2026;VIR VERS LIVRET A;-500,00;2920,00", "14/12/2026;VIREMENT LDDS;-100,00;2820,00"];

test("un mois fini rempli par un relevé n'attend plus de matelas : il se montre comme un bilan", async () => {
  await lire("patrimoine", LIGNES); const nov = E().mois["2026-11"], dec = E().mois["2026-12"]; assert.ok(nov.genere, "novembre est montré"); assert.equal(nov.matelas, null, "rien n'est choisi à sa place"); assert.equal(dec.genere, null, "le mois en cours attend toujours la personne"); assert.equal(E().courant, "2026-12"); fin();
});
test("le Livret A du relevé est proposé, avec la somme partie, jamais avec un solde inventé", async () => {
  await lire("patrimoine", LIGNES); assert.deepEqual(livretsVus(E()).map((x) => [x.classe, x.montant, x.n]), [["livret-a", 80000, 2], ["ldds", 10000, 1]]);
  nav.page = "patrimoine"; nav.p = {}; assert.match(nu(patrimoine()), /J’ai vu ton Livret A 800 € y sont partis, d’après ton relevé\. Il manque juste son solde/); assert.equal(E().actifs.length, 0);
  faire("livret-non", { v: "livret-a" }); assert.match(nu(patrimoine()), /J’ai vu ton LDDS/); const e = relire(JSON.stringify(E())); assert.equal(e.vus.livrets["livret-a"], 1, "la réponse est gardée");
  faire("livret-vu", { v: "ldds" }); assert.match(nu(nav.feuilles.at(-1)?.vue() || ""), /LDDS/); fin(); E().actifs = [{ id: "x", classe: "ldds", nom: "LDDS", valeur: 500000, maj: "2026-12-28", qui: "p1" }]; assert.doesNotMatch(nu(patrimoine()), /J’ai vu ton/); fin();
});
test("un livret déjà noté sous un autre type, ou un virement coché à la main : aucune proposition", async () => {
  await lire("patrimoine", LIGNES); E().actifs = [{ id: "x", classe: "autre", nom: "Mon livret A", valeur: 1, maj: "2026-12-28", qui: "p1" }, { id: "y", classe: "ldds", nom: "LDDS", valeur: 1, maj: "2026-12-28", qui: "p1" }]; assert.deepEqual(livretsVus(E()), []);
  E().actifs = []; for (const m of Object.values(E().mois)) for (const v of m.versements) delete v.sig; assert.deepEqual(livretsVus(E()), []); fin();
});
test("dans « Mon budget », rien de tout ça", async () => { await lire("budget", LIGNES); assert.deepEqual(livretsVus(E()), []); fin(); });
