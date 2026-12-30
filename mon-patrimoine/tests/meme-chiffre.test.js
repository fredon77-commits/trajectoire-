// Le même chiffre partout : d'une page à l'autre, d'un geste à la date, et du 31 au 1er. Tous les foyers sont inventés.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { E, M, monde } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 2, 10) });
const Etat = await import("../app/js/etat.js"), Bu = await import("../app/js/calculs/budget.js"), { chiffres } = await import("../app/js/calculs/chiffres.js"), { positions } = await import("../app/js/calculs/performance.js"), { raconter } = await import("../app/js/calculs/annee.js"), { moisLus } = await import("../app/js/calculs/tendances.js"), { etatPoste } = await import("../app/js/calculs/alertes.js");
const jour = (a, m, j) => mock.timers.setTime(+new Date(a, m - 1, j, 10)), nu = (s) => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ");
const L = (id, nom, montant, o = {}) => ({ id, nom, icone: "receipt", montant, etat: "avenir", compte: "k", ...o }), P = (id, nom, budget, cs = ["k"], o = {}) => Bu.mettreComptes({ id, nom, icone: "tag", budget, ops: [], ...o }, cs);
const poser = (cle, o, parcours = "epargne") => {
  const e = Etat.neuf(); Object.assign(e, { parcours, intro: true }); e.abo = { ...e.abo, actif: true, source: "simulation" }; e.personnes = [{ id: "p1", nom: "Alix", couleur: 1 }];
  const { actifs = [], mois = {}, ...m } = o; e.mois = { ...mois, [cle]: { cle, comptes: [{ id: "k", personne: "p1", nom: "Banque A", solde: 200000, soldeLe: `${cle}-02` }], charges: [], revenus: [], depenses: [], versements: [], virementsFaits: [], matelas: 10000, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, genere: +new Date(`${cle}-02T09:00`), dates: 1, plan: null, ...m } }; e.courant = cle; e.actifs = actifs; Etat.remplacer(e);
};
const pret = () => ({ id: "cr", classe: "credit-immo", nom: "Crédit immobilier", valeur: 14233377, mensualite: 81250, taux: 1.35, maj: "2026-12-02", qui: "p1" });
test("un crédit baisse pareil, que la mensualité soit cochée à la main ou par sa date", () => {
  const lire = () => E().actifs.find((a) => a.id === "cr").valeur, foyer = () => poser("2026-12", { charges: [L("c", "Crédit immobilier", 81250, { jour: 28 })], actifs: [pret()] }, "patrimoine");
  jour(2026, 12, 2); foyer(); jour(2026, 12, 28); Etat.maj(() => { M().charges = M().charges.map((x) => ({ ...x, etat: "passe", main: true })); }); const main = lire(); assert.equal(main, 14168140);
  jour(2026, 12, 2); foyer(); jour(2026, 12, 30); Etat.alaDate(); assert.equal(lire(), main, "cochée par sa date, à l’ouverture"); Etat.maj(() => {}); Etat.alaDate(); assert.equal(lire(), main, "une seule fois");
  jour(2026, 12, 2); foyer(); jour(2026, 12, 30); Etat.maj((e) => { e.actifs = e.actifs.map((a) => ({ ...a, valeur: 14000000, maj: "2026-12-30" })); }); Etat.alaDate(); assert.equal(lire(), 14000000, "le reste à payer recopié après la mensualité la contient déjà");
});
test("pas revenu avant le 1er : les charges de fin de mois sont parties quand même, et le crédit suit", () => {
  const foyer = () => poser("2026-12", { charges: [L("a", "Internet", 2999, { jour: 18 }), L("b", "Mutuelle", 3850, { jour: 28 }), L("z", "Cantine", 4000, { jour: 31 }), L("s", "Garage", 34000), L("c", "Crédit immobilier", 81250, { jour: 28 })], actifs: [pret()] }, "patrimoine");
  const total = () => Etat.avoir().net; jour(2026, 12, 2); foyer(); jour(2026, 12, 15); Etat.alaDate(); jour(2026, 12, 31); Etat.alaDate(); jour(2027, 1, 2); Etat.alaDate(); const B = total(), dette = Etat.avoir().dette;
  jour(2026, 12, 2); foyer(); jour(2026, 12, 15); Etat.alaDate(); jour(2027, 1, 2); Etat.alaDate(); assert.equal(total(), B); assert.equal(Etat.avoir().dette, dette); assert.equal(dette, 14168140);
  assert.deepEqual(E().mois["2026-12"].charges.map((x) => Bu.estPassee(x)), [true, true, true, false, true], "sans date : on ne devine pas"); const f = Etat.bilanDe(E().mois["2026-12"], { sansDca: true }).finApres; assert.equal(f, 200000 - 2999 - 3850 - 4000 - 34000 - 81250, "la fin de mois ne bouge pas");
  jour(2026, 12, 2); foyer(); Etat.maj(() => { M().charges = M().charges.map((x) => (x.id === "a" ? { ...x, main: true } : x)); }); jour(2027, 1, 2); Etat.alaDate(); assert.equal(Bu.estPassee(E().mois["2026-12"].charges[0]), false, "« pas encore » reste « pas encore »");
});
test("« Investi » compte aussi le fonds euros, et retombe sur le gain du haut", () => {
  const A = [{ id: "f", classe: "fonds-euros", nom: "Fonds euros", valeur: 531900, cout: 500000, maj: "2026-12-15", plateforme: "Assureur A", enveloppe: "assurance-vie", qui: "p1" }, { id: "u", classe: "unites-de-compte", nom: "Fonds Alpha", valeur: 70730, cout: 62159, maj: "2026-12-15", plateforme: "Assureur A", enveloppe: "assurance-vie", qui: "p1" }];
  jour(2026, 12, 15); poser("2026-12", { actifs: A }, "patrimoine"); const T = positions(E(), { vue: "biens" }).map((p) => ({ p, r: { g: p.total, p: p.totalPct }, v: p.valeur })), C = chiffres(T, { jour: "2026-12-15" }); assert.equal(C.cout, 562159); assert.equal(C.latent, 40471); assert.equal(C.cout + C.latent, C.valeur);
  const livret = chiffres([{ p: { ...T[0].p, groupe: "disponible" }, r: T[0].r, v: 531900 }], { jour: "2026-12-15" }); assert.equal(livret.cout, null, "un livret n’est pas « investi »");
});
test("le résultat d’un mois est le même dans « Mon mois », « Mes chiffres » et « Ton année à bord »", () => {
  const op = (id, m, d) => ({ id, montant: m, date: d, note: "" }), mois = { "2026-10": { cle: "2026-10", comptes: [{ id: "k", personne: "p1", nom: "Banque A", solde: 50000, soldeLe: "2026-10-01" }], charges: [L("l", "Loyer", 52000, { etat: "passe" })], revenus: [L("s", "Salaire", 165000, { etat: "passe" })], depenses: [P("d", "Courses", 48232, ["k"], { ops: [op("o", 48232, "2026-10-12")] })], versements: [], virementsFaits: [], matelas: 10000, etapes: {}, genere: 1, dates: 1, plan: null } };
  jour(2026, 12, 28); poser("2026-11", { mois, comptes: [{ id: "k", personne: "p1", nom: "Banque A", solde: 223935, soldeLe: "2026-11-30" }], charges: [L("l", "Loyer", 52000, { etat: "inclus" }), L("g", "Garage", 34000)], revenus: [L("s", "Salaire", 165000, { etat: "inclus" })], depenses: [P("d", "Courses", 39065, ["k"], { ops: [{ ...op("o2", 39065, "2026-11-12"), inclus: true }] })], genere: +new Date(2026, 10, 1) });
  const an = raconter(E(), 2026, "2026-12-28").chapitres.find((c) => c.id === "mois"); assert.equal(an.cle, "2026-11"); assert.equal(an.v, 165000 - 52000 - 39065); const nov = moisLus(E(), "2026-12-28").find((x) => x.cle === "2026-11"); assert.equal(nov.charges, 52000); assert.equal(Etat.bilanDe(E().mois["2026-11"], { sansDca: true }).charges, 52000);
});
test("« Compte par compte » ne change pas le 1er du mois, si rien n’a bougé", () => {
  jour(2026, 12, 2); poser("2026-12", { comptes: [{ id: "k", personne: "p1", nom: "Banque A", solde: 100000, soldeLe: "2026-12-02" }, { id: "q", personne: "p1", nom: "Banque B", solde: 100000, soldeLe: "2026-12-02" }], depenses: [P("d", "Courses", 30000, ["k", "q"], { ops: [{ id: "o", montant: 12000, date: "2026-12-10", note: "", compte: "k" }] })] });
  const fins = () => { const m = E().mois["2026-12"], b = Etat.bilanDe(m, { sansDca: true }), R = Bu.pasNoteParCompte(m, m.cle < Bu.cleMois()); return b.parCompte.map((c) => c.fin - (R[c.id] || 0)); }; jour(2026, 12, 31); const avant = fins(); assert.deepEqual(avant, [85000, 85000]); jour(2027, 1, 1); assert.deepEqual(fins(), avant);
});
test("Pépite après un gel : ce qui reste à virer, jamais « tu peux encore mettre »", async () => {
  const { bilan } = await import("../app/js/pepite/bilan.js"); jour(2026, 12, 15); poser("2026-12", { comptes: [{ id: "k", personne: "p1", nom: "Banque A", solde: 93557, soldeLe: "2026-12-15" }], revenus: [L("r", "Mission B", 101233, { jour: 22 })], charges: [L("c", "Loyer", 22133, { jour: 28 })], depenses: [P("d", "Courses", 7273)], matelas: 20000, gel: 145300 });
  const t = nu((await bilan("fais-moi un bilan du mois", E())).texte ?? ""); assert.doesNotMatch(t, /peux encore mettre/); assert.match(t, /1 453 € gelés/); assert.match(t, /Attends « Mission B »|Il te reste à virer/);
});
test("Pépite et Patrimoine : même gain des placements, même argent disponible", async () => {
  const { bilan } = await import("../app/js/pepite/bilan.js"), { gainDesPlacements } = await import("../app/js/ecrans/patrimoine-vues.js"); jour(2026, 12, 15); poser("2026-12", { actifs: [{ id: "e", classe: "etf", nom: "Fonds Alpha", valeur: 900000, cout: 800000, maj: "2026-12-15", plateforme: "Courtier Exemple", enveloppe: "pea", qui: "p1" }, { id: "m", classe: "residence", nom: "Maison", valeur: 21500000, cout: 19800000, maj: "2026-12-15", qui: "p1" }, { id: "l", classe: "livret-a", nom: "Livret A", valeur: 300000, maj: "2026-12-15", qui: "p1" }] }, "patrimoine");
  const t = nu((await bilan("fais-moi un bilan de mon patrimoine", E())).texte ?? ""), G = gainDesPlacements(Etat.avoir()); assert.equal(G.g, 100000); assert.match(t, /placements depuis l’achat : \+1 000 €/); assert.match(t, /5 000 € d’argent disponible/); assert.doesNotMatch(t, /Plus-value/);
});
test("un budget qui vient du relevé ne crie pas « utilisé » ; écrit par la personne, ou dépassé, si", () => {
  const d = { id: "r", nom: "Restaurant", budget: 3100, compte: "k", ops: [{ id: "o", montant: 3100, date: "2026-12-10", sig: "x" }], leger: { a: 3100, de: { budget: 3100 } } }; assert.equal(etatPoste(d).niveau, ""); assert.equal(etatPoste({ ...d, ops: [...d.ops, { id: "p", montant: 500, date: "2026-12-12" }] }).niveau, "trop"); assert.equal(etatPoste({ ...d, budget: 3500 }).niveau, "seuil");
});
test("un solde pas encore donné ne s’écrit pas 0 €", async () => {
  jour(2026, 12, 2); monde("vide", "budget"); await import("../app/js/ecrans/mois.js"); const { nav } = await import("../app/js/ui.js"), { etape } = await import("../app/js/ecrans/etapes.js"); nav.page = "etape"; nav.p = { v: "comptes" };
  const t = nu(etape()); assert.match(t, /Sur mon compte aujourd’hui à remplir/); assert.match(t, /Mets ton solde, et je fais l’addition/); assert.doesNotMatch(t, /aujourd’hui 0 €/); M().comptes[0].solde = 0; assert.match(nu(etape()), /Sur mon compte aujourd’hui 0 €/, "un vrai zéro reste un zéro"); nav.feuilles = []; nav.pile = [];
});
