// Huitième tour des débutants simulés : ce qu'ils ont dit, écrit une fois pour toutes. Données inventées.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
import { E, M, monde, propres } from "./pepite-aide.js";
const U = await import("../app/js/ui.js"), Etat = await import("../app/js/etat.js"), Mois = await import("../app/js/ecrans/mois.js"), Et = await import("../app/js/ecrans/etapes.js"), Budget = await import("../app/js/calculs/budget.js");
await import("../app/js/ecrans/traite.js"); await import("../app/js/ecrans/accueil.js"); await (await import("../app/js/services/moteur.js")).chargerFiches();
mock.timers.enable({ apis: ["Date"], now: new Date("2026-09-10T10:00:00") });
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= () => 0; globalThis.scrollY ??= 0; const tm = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = tm(...a); t?.unref?.(); return t; };
const { faire, nav } = U, le = (a, m, j) => mock.timers.setTime(+new Date(a, m - 1, j, 10)), net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), scrollIntoView() {} });
const feuille = () => net(nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || ""), mois = () => net(Mois.mois()), ouverte = () => nav.feuilles.filter((f) => !f.sort).length, fin = () => Etat.B().finApres;
const R = (id, nom, montant, jour, x = {}) => ({ id, nom, icone: "banknote", montant, compte: "cc", ...(jour ? { jour } : {}), etat: "avenir", ...x }), D = (id, nom, budget, ops = []) => ({ id, nom, icone: "tag", budget, ops, compte: "cc" });
const M0 = (cle, x = {}) => ({ cle, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 74200, soldeLe: `${cle}-10` }], charges: [], depenses: [], revenus: [], versements: [], virementsFaits: [], virementsGeles: [], releves: [], matelas: 0, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, genere: +new Date(`${cle}-10T10:00:00`), ...x });
const poser = (L, parcours = "budget") => { monde("vide", parcours); E().mois = Object.fromEntries(L.map((x) => [x.cle, x])); E().courant = L.at(-1).cle; nav.page = "mois"; nav.p = {}; nav.pile = []; nav.feuilles = []; U.taire(); };
const finir = () => { nav.feuilles = []; nav.pile = []; };

test("une pension « pas encore reçue » reste à venir, même après la question « ça rentre, ou ça part ? »", () => {
  for (const [t, attendu, dit] of [["pension alimentaire 150 le 8, elle est en retard, pas encore reçue", "avenir", /le 8, pas encore arrivé/], ["pension alimentaire 150 le 8, déjà reçue", "inclus", /déjà dans ton solde/]]) {
    le(2026, 9, 10); poser([M0("2026-09", { etapes: {}, genere: null })]); faire("traite-ouvrir"); faire("traite", {}, el(t)); const f = feuille();
    if (/Ça rentre, ou ça part/.test(f)) faire("traite-sorte", { v: "pension alimentaire", c1: "revenus" }); assert.match(feuille(), dit, t); faire("traite-ok", {}, el()); assert.deepEqual(M().revenus.map((r) => [r.montant, r.jour, r.etat]), [[15000, 8, attendu]], t);
  } finir();
});

test("ce qui n’est pas compris se lit juste sous la phrase, et le pied le rappelle", () => {
  le(2026, 9, 10); poser([M0("2026-09", { etapes: {}, genere: null })]); faire("traite-ouvrir"); faire("traite", {}, el("loyer 495 le 5, zorglub 12 34 56")); const f = feuille(); assert.match(f, /Pas compris/); assert.ok(f.indexOf("Pas compris") < f.indexOf("Loyer")); assert.match(f, /sans ce que je n’ai pas compris/); finir();
});

test("l’argent attendu qui n’est pas arrivé passe au mois d’après, une seule fois", () => {
  le(2026, 10, 2); poser([M0("2026-09", { revenus: [R("m", "Mission", 52000)] }), M0("2026-10", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 30000, soldeLe: "2026-10-02" }] })]); E().courant = "2026-09";
  assert.match(mois(), /J’y compte 520 € attendus\. C’est bien arrivé \? Oui Pas encore, je l’attends Non, je corrige/); faire("revenus-tard"); assert.doesNotMatch(mois(), /J’y compte 520/);
  E().courant = "2026-10"; assert.deepEqual(M().revenus.map((r) => [r.nom, r.montant, r.etat, r.unefois]), [["Mission (septembre)", 52000, "avenir", true]]); assert.equal(fin(), 82000);
  E().courant = "2026-09"; assert.equal(Etat.B().aRecevoir, 0, "plus compté en septembre"); faire("revenus-tard"); assert.equal(E().mois["2026-10"].revenus.length, 1); faire("bulle-annuler"); finir();
});

test("en préparant octobre, la mission de septembre jamais arrivée est redemandée avant de valider", () => {
  le(2026, 10, 1); poser([M0("2026-09", { revenus: [R("m", "Mission", 52000), R("s", "Salaire", 139000, 28, { etat: "inclus" })] })]); faire("nouveau-mois", { v: "2026-10" }); nav.page = "etape"; nav.p = { v: "comptes" };
  assert.match(net(Et.etape()), /« Mission » : pas encore arrivé en septembre 520 €\. Tu l’attends toujours \?.*Oui, et chaque mois Oui, une seule fois Non/); M().comptes[0].solde = 30000; M().revenus = M().revenus.map((r) => ({ ...r, etat: "avenir" })); faire("valider-etape", {}, el()); assert.ok(!M().etapes.revenus, "on répond d’abord");
  const n = M().revenus.length; faire("chemin-oui"); assert.equal(M().revenus.length, n + 1); assert.ok(M().revenus.some((r) => r.nom === "Mission (septembre)" && r.unefois)); assert.doesNotMatch(net(Et.etape()), /pas encore arrivé en septembre/); finir();
});

test("« pas encore » se redemande le lendemain, et le solde recopié ne fait pas oublier la question", () => {
  le(2026, 9, 10); poser([M0("2026-09", { revenus: [R("m", "Mission", 64000, 9, { pasEncore: "2026-09-10" })], depenses: [D("c", "Courses", 10000)] })]); assert.doesNotMatch(mois(), /« Mission » devait arriver/); le(2026, 9, 11); assert.match(mois(), /« Mission », 640 €, devait arriver le 9 : j’y compte toujours/); M().charges = [{ id: "l", nom: "Loyer", icone: "house", montant: 72000, compte: "cc", jour: 14, etat: "avenir" }]; M().comptes[0].solde = 60000; assert.match(mois(), /« Mission » devait arriver le 9\. C’est fait \? Oui, c’est arrivé Pas encore/); assert.match(mois(), /Mission attendu le 9, pas encore arrivé/); finir();
});

test("deux rentrées attendues, une seule dans le solde : la bonne est cochée, l’autre reste attendue", () => {
  le(2026, 9, 12); poser([M0("2026-09", { revenus: [R("k", "Caf", 29000, 11), R("p", "Pension", 15000, 11)] })]); faire("soldes", { v: "arrive" }); faire("solde-neuf", { v: "cc" }, el("1032")); faire("soldes-ok", {}, el());
  assert.match(net(U.bulleVue()), /290 € : c’est « Caf »\. « Pension » n’est pas encore arrivé \?/); assert.doesNotMatch(feuille(), /à expliquer/); faire("soldes-ok", {}, el()); if (ouverte()) faire("soldes-ok", {}, el()); assert.equal(ouverte(), 0); assert.deepEqual(M().revenus.map((r) => [r.nom, r.etat === "avenir"]), [["Caf", false], ["Pension", true]]); assert.equal(fin(), 118200); finir();
});

test("une mission payée moins que prévu : le mois d’après repart du montant reçu, un salaire garde le sien", () => {
  le(2026, 9, 20); const m = M0("2026-09", { revenus: [R("m", "Mission", 64000, 18), R("s", "Salaire", 150000, 19)] }), a = Budget.recevoirTout(m, "m", 61500, "x1"), b = Budget.recevoirTout(a, "s", 140000, "x2"), n = Budget.moisSuivant(b, "2026-10");
  assert.deepEqual(n.revenus.map((r) => [r.nom, r.montant]), [["Mission", 61500], ["Salaire", 150000]]);
});

test("dépenses hors budget à part, reste à dépenser dit simplement", () => {
  le(2026, 9, 12); poser([M0("2026-09", { depenses: [D("c", "Courses", 21700), D("a", "Autres dépenses", 0, [{ id: "o", montant: 1200, date: "2026-09-11" }])], partiel: "2026-09-10" })]);
  assert.match(mois(), /Mes dépenses 0 € dépensé sur 217 €, et 12 € pas prévu/); assert.match(mois(), /Tu peux encore dépenser 217 € d’ici le 30, soit [\d,]+ € par jour : c’est déjà retiré de ce chiffre/); finir();
});

test("« Tout le mois » ou « D’ici le 30 » : les montants tapés gardent leur valeur, seul leur sens change", () => {
  le(2026, 9, 10); poser([M0("2026-09", { etapes: { comptes: 1 }, genere: null, depenses: [D("c", "Courses", null)] })]); nav.page = "etape"; nav.p = { v: "depenses" }; const page = () => net(Et.etape());
  assert.match(page(), /encore dépenser d’ici le 30/); faire("ligne-montant", { l: "depenses", v: "c" }, el("300")); assert.equal(M().depenses[0].budget, 30000);
  faire("depenses-duree", { o: "mois" }); assert.equal(M().depenses[0].mois, 30000); assert.equal(M().depenses[0].budget, 21000, "21 jours sur 30"); assert.match(page(), /210 € d’ici le 30/); assert.match(page(), /en un mois entier/);
  faire("ligne-montant", { l: "depenses", v: "c" }, el("320")); assert.equal(M().depenses[0].mois, 32000); assert.equal(M().depenses[0].budget, 22400);
  faire("depenses-duree", { o: "reste" }); assert.equal(M().depenses[0].budget, 32000); assert.equal(M().depenses[0].mois, undefined); finir();
});

test("la taille des caractères se règle, se retient, et se retrouve par la loupe", async () => {
  poser([M0("2026-09")]); faire("taille", { o: "tres" }); assert.equal(E().reglages.taille, "tres"); faire("taille", { o: "" }); assert.equal(E().reglages.taille, undefined); for (const v of ["gros", "tres", undefined]) { faire("ac-taille"); assert.equal(E().reglages.taille, v); }
  const { ENTREES, LOUPE } = await import("../app/js/contenu/loupe.js"), L = ENTREES || LOUPE; if (L) assert.ok(L.some((x) => x.n === "Écrire plus gros"));
  const { readFileSync, readdirSync } = await import("node:fs"); for (const f of readdirSync("app/css")) { const s = readFileSync(`app/css/${f}`, "utf8"); for (const [x] of s.matchAll(/\b(?:88|90|92|100)d?vh(?! \/ var\(--zoom)/g)) assert.fail(`${f} : ${x} ne suit pas la taille des caractères`); }
});

test("le parent seul avec deux enfants trouve son plafond du LEP", async () => {
  const { PLACEMENTS } = await import("../app/js/contenu/taux.js"), lep = PLACEMENTS.find((p) => p.id === "lep"); assert.equal(lep.limite.parent, 41475); assert.match(lep.conditions, /41 475 € pour un parent seul avec deux enfants/);
});
