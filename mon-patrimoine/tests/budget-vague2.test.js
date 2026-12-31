// Les treize pannes du budget trouvées par la deuxième vague (essai « g », 26/12/2026) : rejouées à l'écran, avec les montants du rapport. Personnes et chiffres inventés.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 2, 10) });
const { monde, E, M, propres } = await import("./pepite-aide.js"); globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), ui = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js"), Etapes = await import("../app/js/ecrans/etapes.js"), Bu = await import("../app/js/calculs/budget.js"), Ep = await import("../app/js/calculs/epargne.js");
const { faire, nav } = ui, le = (a, m, j) => mock.timers.setTime(+new Date(a, m - 1, j, 10)), net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const brut = () => nav.feuilles.at(-1)?.vue() || "", feuille = () => net(brut()), bulle = () => net(ui.bulleVue() || ""), el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
const L = (id, nom, montant, x = {}) => ({ id, nom, icone: "tag", montant, etat: "avenir", compte: "a", ...x }), P = (id, nom, budget, x = {}) => ({ id, nom, icone: "tag", budget, compte: "a", ops: [], ...x }), OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 };
const C = (id, solde, soldeLe, x = {}) => ({ id, personne: "p1", nom: `Compte ${id}`, solde, soldeLe, ...x });
const poser = (m, parcours = "budget") => { monde("vide", parcours); E().mois = Object.fromEntries([m].flat().map((x) => [x.cle, x])); E().courant = [m].flat().at(-1).cle; nav.page = "mois"; nav.feuilles = []; ui.taire(); }, fin = () => Etat.B().finApres;
const solde = (c, v) => faire("solde-neuf", { v: c }, el(v)), ok = () => faire("soldes-ok", {}, el());
const duo = () => ({ ...Bu.moisVide("2026-12"), comptes: [C("a", 100000, "2026-12-02"), C("b", 50000, "2026-12-02")], etapes: { ...OK }, matelas: 0, genere: +new Date(2026, 11, 2, 10), charges: [L("t", "Téléphone", 2000, { jour: 20 })], depenses: [P("co", "Courses", 30000)], revenus: [L("sj", "Salaire", 150000, { jour: 28 }), L("ss", "Salaire", 120000, { jour: 5, compte: "b" })] });

test("1. une paye arrivée puis virée sur l'autre compte n'est comptée qu'une fois : 3 810 €", () => {
  le(2026, 12, 2); poser(duo()); assert.equal(fin(), 388000); le(2026, 12, 8); faire("soldes", {}); solde("a", "1730"); solde("b", "900");
  ok(); assert.match(feuille(), /1 130 € de plus que prévu/); assert.doesNotMatch(brut(), /aria-checked="true"/, "rien n'est coché à sa place"); assert.match(feuille(), /Salaire le 5 · Compte b/, "deux « Salaire » : on dit lequel"); faire("solde-passe", { v: "ss" }); assert.match(feuille(), /Il reste 70 € partis à expliquer/); ok(); assert.match(feuille(), /^70 € de moins que prévu/);
  faire("ecart-ou", { v: "autre" }); ok(); assert.equal(fin(), 381000); assert.deepEqual(M().revenus.map((r) => r.etat), ["avenir", "inclus"]);
});
test("2. le solde recopié contient une partie de la paye : on demande, et le reste ne bouge pas (440,01 €)", () => {
  le(2026, 11, 10); poser({ ...Bu.moisVide("2026-11"), comptes: [C("a", 10000, "2026-11-10")], etapes: { ...OK }, genere: +new Date(2026, 10, 10, 10), charges: [L("e", "Électricité", 5000), L("t", "Téléphone", 999, { jour: 15 })], depenses: [P("co", "Courses", 20000)], revenus: [L("s", "Salaire", 60000)] }); assert.equal(fin(), 44001);
  le(2026, 11, 20); faire("soldes", {}); solde("a", "350"); ok(); assert.match(feuille(), /Il reste 259,99 € arrivés à expliquer\. Continuer$/, "le téléphone du 15 est déjà coché"); ok();
  assert.match(feuille(), /^259,99 € de plus que prévu .*Cet argent est arrivé sans être noté\. C’était quoi \?/); ok(); assert.equal(M().comptes[0].solde, 10000, "la réponse est attendue"); assert.match(bulle(), /Dis-moi d’où viennent ces 259,99 €/);
  faire("arrive-de", { v: "partie:s" }); assert.match(feuille(), /Dis-moi pour le reste/); faire("arrive-reste", { v: "partie" }); assert.match(feuille(), /J’attends encore 340,01 € de « Salaire »/); ok(); assert.equal(fin(), 44001); assert.deepEqual(M().revenus.map((r) => [r.montant, r.etat]).sort((a, b) => a[0] - b[0]), [[25999, "inclus"], [34001, "avenir"]]);
  assert.deepEqual(Bu.moisSuivant(M(), "2026-12").revenus.map((r) => r.montant), [60000], "le mois suivant attend le salaire entier");
});
test("3. l'argent en trop : une vente, un livret, et un revenu entier coché d'un geste", () => {
  const depart = () => { le(2026, 12, 2); poser({ ...duo(), comptes: [C("a", 100000, "2026-12-02")], revenus: [L("r", "Remboursement", 4000, { jour: 28 })], charges: [] }); le(2026, 12, 8); faire("soldes", {}); };
  depart(); const avant = fin(); solde("a", "1187,70"); ok(); ok(); assert.match(feuille(), /^187,70 € de plus/); faire("arrive-de", { v: "autre" }); ok(); assert.equal(fin(), avant + 18770); assert.deepEqual(M().revenus.at(-1).unefois, true); assert.equal(Bu.moisSuivant(M(), "2027-01").revenus.length, 1, "une rentrée à part ne revient pas");
  depart(); solde("a", "1300"); ok(); ok(); faire("arrive-de", { v: "epargne" }); ok(); const b = Etat.B(); assert.equal(b.finApres, avant + 30000); assert.equal(b.repris, 30000, "repris d'un livret : pas un gain à remettre de côté");
  depart(); solde("a", "1060"); ok(); ok(); assert.match(feuille(), /Remboursement, 40 €/); faire("solde-passe", { v: "r" }); assert.match(feuille(), /^20 € de plus/, "le reste se demande aussi"); faire("arrive-de", { v: "autre" }); ok(); assert.equal(fin(), avant + 2000); assert.equal(M().revenus[0].etat, "inclus");
  depart(); solde("a", "1040"); ok(); faire("solde-passe", { v: "r" }); assert.match(feuille(), /Avec ça, il te restera .*Tout est expliqué\. Mettre à jour$/); ok(); assert.equal(fin(), avant);
  depart(); solde("a", "1003"); assert.match(feuille(), /Mettre à jour$/, "trois euros : pas de question");
});
test("4. un compte sorti du rouge : 800 tapé sans signe n'est jamais lu −800 sans demander", () => {
  le(2026, 12, 2); poser({ ...duo(), comptes: [C("a", -5000, "2026-12-02")], charges: [], revenus: [L("s", "Salaire", 85000, { jour: 5 })] }); le(2026, 12, 8); faire("soldes", {}); solde("a", "800");
  assert.match(feuille(), /Il y a 800 € À découvert/); assert.doesNotMatch(feuille(), /sont partis|sont arrivés/); ok(); assert.equal(M().comptes[0].solde, -5000); assert.match(bulle(), /au-dessus de zéro, ou à découvert/);
  faire("solde-sens", { v: "a", o: "1" }); ok(); faire("solde-passe", { v: "s" }); assert.match(feuille(), /Tout est expliqué/); ok(); assert.equal(M().comptes[0].solde, 80000); assert.equal(M().revenus[0].etat, "inclus");
  faire("soldes", {}); solde("a", "60"); assert.doesNotMatch(feuille(), /À découvert Il|Il y a 60 €/, "plus dans le rouge : plus de question");
  poser({ ...duo(), comptes: [C("a", -5000, "2026-12-02")], charges: [] }); faire("soldes", {}); faire("solde-pareil", { v: "a" }); assert.doesNotMatch(feuille(), /Il y a 50 €/, "le même solde : rien à demander");
});
test("5. une charge déjà partie du solde n'est pas retirée une deuxième fois : on pose la question", () => {
  le(2026, 11, 20); const m = () => ({ ...Bu.moisVide("2026-11"), comptes: [{ ...C("a", 27000, "2026-11-20"), relu: true }], etapes: { ...OK }, genere: +new Date(2026, 10, 10, 10), charges: [L("e", "Électricité", 5000)], depenses: [], revenus: [] });
  poser(m()); faire("ligne-ouvrir", { l: "charges", v: "e" }); assert.doesNotMatch(feuille(), /Déjà enlevé de ton solde/); faire("f-etat", { o: "1" }); assert.match(feuille(), /Déjà enlevé de ton solde de 270 €, noté aujourd’hui \?/); faire("f-ok", {}, el()); assert.equal(M().charges[0].etat, "avenir"); assert.match(bulle(), /Dis-moi si ton solde la compte déjà/);
  faire("f-dedans", { o: "1" }); faire("f-ok", {}, el()); assert.equal(M().charges[0].etat, "inclus"); assert.equal(fin(), 27000);
  poser(m()); faire("ligne-ouvrir", { l: "charges", v: "e" }); faire("f-etat", { o: "1" }); faire("f-dedans", { o: "0" }); faire("f-ok", {}, el()); assert.equal(M().charges[0].etat, "passe"); assert.equal(fin(), 22000);
  // la même question depuis la liste de l'étape
  poser(m()); nav.page = "etape"; faire("charge-etat", { v: "e" }); assert.match(feuille(), /Électricité Déjà enlevé de ton solde de 270 €/); assert.equal(M().charges[0].etat, "avenir"); faire("deja-ok", { o: "1" }); assert.equal(M().charges[0].etat, "inclus"); faire("charge-etat", { v: "e" }); assert.equal(M().charges[0].etat, "avenir");
  // solde jamais recopié depuis : rien à demander, elle est partie après
  poser({ ...m(), comptes: [C("a", 27000, "2026-11-10")] }); faire("charge-etat", { v: "e" }); assert.equal(M().charges[0].etat, "passe"); assert.equal(fin(), 22000);
});
test("5 bis. ajouter une charge « Déjà payée » : la date tranche, sinon on demande", () => {
  const avec = (jour) => { le(2026, 11, 20); poser({ ...Bu.moisVide("2026-11"), comptes: [C("a", 27000, "2026-11-10")], etapes: { ...OK }, genere: +new Date(2026, 10, 10, 10) }); faire("ligne-neuve", { l: "charges" }); faire("f-nom", {}, el("Eau")); faire("f-montant", {}, el("30")); faire("f-jour", {}, el(jour)); faire("f-etat", { o: "1" }); };
  avec("5"); assert.doesNotMatch(feuille(), /Déjà enlevé de ton solde/); faire("f-ok", {}, el()); assert.equal(M().charges[0].etat, "inclus"); assert.equal(fin(), 27000);
  avec("15"); assert.doesNotMatch(feuille(), /Déjà enlevé de ton solde/); faire("f-ok", {}, el()); assert.equal(M().charges[0].etat, "passe"); assert.equal(fin(), 24000);
  avec(""); assert.match(feuille(), /Déjà enlevé de ton solde/); faire("f-ok", {}, el()); assert.equal(M().charges.length, 0); faire("f-dedans", { o: "1" }); faire("f-ok", {}, el()); assert.equal(fin(), 27000);
});
test("6. « Février est prêt à remplir » n'a plus de bouton Annuler", () => {
  le(2026, 12, 28); poser(duo()); faire("nouveau-mois", { v: "2027-01" }); assert.match(bulle(), /Janvier est prêt à remplir/); assert.doesNotMatch(bulle(), /Annuler/); assert.ok(E().mois["2027-01"]);
});
test("7. « Sans les… pas encore arrivés » : toutes les payes attendues, 2 700 € et 1 180 €", () => {
  const m = duo(); assert.equal(Bu.enRetard(m, new Date(2026, 11, 8)), 270000); assert.equal(Bu.bilan(m).fin - 270000, 118000); assert.equal(Bu.enRetard(m, new Date(2026, 11, 3)), 0, "aucune en retard : rien à dire");
});
test("8. des payes sans jour : le montant est là quand même, et rien n’est demandé avant", () => {
  le(2026, 12, 2); const m = duo(); m.revenus = m.revenus.map(({ jour, ...r }) => r); poser(m, "epargne"); const b = Etat.B(); assert.equal(b.sansJour, undefined); assert.ok(b.resteAPlacer > 0); assert.equal(b.maintenant + b.attend, b.resteAPlacer); assert.doesNotMatch(net(Mois.mois()), /Quel jour arrive/);
});
test("9. une dépense d'avant le remplissage des budgets ne fait pas monter le reste : 2 000 €", () => {
  le(2027, 1, 11); const m = { ...Bu.moisVide("2027-01"), comptes: [C("a", 230000, "2027-01-11")], etapes: { comptes: 1, charges: 1, revenus: 1 }, depenses: [P("co", "Courses", 30000)] }, v = Bu.validerEtapes(m, ["depenses"]); assert.equal(v.partiel, "2027-01-11");
  poser({ ...v, etapes: { ...OK }, genere: +new Date() }); assert.equal(fin(), 200000); le(2027, 1, 16);
  const noter = (x, quand, deja) => { faire("op-neuve", { v: "co" }); faire("op-montant", {}, el(x)); if (quand) faire("op-date", {}, el(quand)); if (deja !== undefined) faire("op-deja", { o: deja }); };
  noter("18,40", "2027-01-08"); assert.match(feuille(), /ils ne bougent pas/); faire("op-ok", {}, el()); assert.equal(fin(), 200000); assert.match(bulle(), /d’avant le 11 janv/); assert.equal(Bu.depense(M().depenses[0]), 0);
  noter("10", "2027-01-08", "0"); faire("op-ok", {}, el()); assert.equal(fin(), 199000, "pas dans le solde : elle est encore à payer"); noter("50"); faire("op-ok", {}, el()); assert.equal(fin(), 199000, "une dépense d'aujourd'hui est prévue"); assert.equal(Bu.depense(M().depenses[0]), 5000);
  const o = M().depenses[0].ops[0]; faire("op-ouvrir", { e: "co", v: o.id }); faire("op-date", {}, el("2027-01-14")); faire("op-ok", {}, el()); assert.equal(M().depenses[0].ops.find((x) => x.id === o.id).avant, undefined, "la date corrigée la remet dans le budget");
});
test("10. une charge vue en retard fin novembre est proposée en décembre", () => {
  le(2026, 11, 29); const nov = { ...Bu.moisVide("2026-11"), comptes: [{ ...C("a", 50000, "2026-11-29"), relu: true }], etapes: { ...OK }, genere: +new Date(2026, 10, 3), dates: 1, charges: [L("t", "Téléphone", 999, { jour: 15, main: true }), L("z", "Eau", 3000, { jour: 30 })], depenses: [], revenus: [] };
  const sans = { ...nov, charges: [L("g", "Garage", 4000)] }; assert.deepEqual(Bu.chargesEnRetard(sans).map((x) => x.id), ["g"], "sans date, relue à la fin du mois"); assert.deepEqual(Bu.chargesEnRetard({ ...sans, comptes: [{ ...nov.comptes[0], soldeLe: "2026-11-12" }] }), [], "relue le 12 : elle peut encore passer");
  assert.deepEqual(Bu.chargesEnRetard(nov).map((x) => x.id), ["t"]); poser(nov); faire("nouveau-mois", { v: "2026-12" }); nav.p = { v: "charges" }; const p = net(Etapes.etape()); assert.match(p, /« Téléphone » n’était pas passé en novembre 9,99 €/);
  faire("retard-oui", {}); assert.deepEqual(M().charges.map((x) => [x.nom, x.montant, !!x.unefois]), [["Téléphone", 999, false], ["Eau", 3000, false], ["Téléphone (novembre)", 999, true]]); assert.doesNotMatch(net(Etapes.etape()), /n’était pas passé/);
});
test("12. la date du solde est celle où il a été recopié, même le mois d'avant", () => {
  le(2026, 12, 2); poser({ ...duo(), genere: null, comptes: [C("a", 100000, "2026-11-29")] }); faire("generer", {}, el()); assert.match(feuille(), /Tu les as notés le 29 novembre/);
});
test("13. un loyer du mois d’après ne retient rien : le matelas suffit", () => {
  le(2026, 12, 29); const m = { ...duo(), comptes: [C("a", 60000, "2026-12-29"), C("b", 60000, "2026-12-29")], charges: [L("l", "Loyer", 90000, { jour: 3, etat: "inclus" })], depenses: [P("co", "Courses", 0)], revenus: [L("sj", "Salaire", 150000, { jour: 28, etat: "inclus" }), L("ss", "Salaire", 120000, { jour: 5, etat: "inclus", compte: "b" })], matelas: 5000 };
  poser(m, "epargne"); const b = Etat.B(); assert.equal(b.jusqua, undefined); assert.equal(b.epargne, 115000);
});
test("« Mis de côté » : l'argent viré sur un livret est noté comme de l'épargne, pas comme une dépense", () => {
  le(2026, 12, 2); poser(duo(), "epargne"); const avant = Etat.B(); le(2026, 12, 4); faire("soldes", {}); solde("a", "600"); solde("b", "500"); ok(); ok(); faire("ecart-ou", { v: "mis" }); assert.match(feuille(), /Je note 400 € mis de côté/); ok();
  assert.deepEqual(M().versements.map((x) => [x.montant, x.inclus]), [[40000, true]]); assert.equal(Etat.B().dejaPlace, avant.dejaPlace + 40000); assert.equal(fin(), avant.finApres - 40000); assert.equal(M().depenses[0].ops.length, 0);
});
test("une taxe ou une assurance annuelle : on demande sur place quand elle revient", () => {
  le(2026, 12, 2); poser({ ...duo(), genere: null, charges: [L("x", "Taxe foncière", 90000), L("y", "Internet", 3000)] }); nav.p = { v: "charges" }; const page = () => net(Etapes.etape()); assert.equal(page().match(/Elle revient quand \?/g).length, 1); faire("ligne-rythme", { v: "x", o: "fois" }); assert.equal(M().charges[0].unefois, true); assert.doesNotMatch(page(), /Elle revient quand \?/); assert.deepEqual(Bu.moisSuivant(M(), "2027-01").charges.map((x) => x.nom), ["Internet"]);
});
test("« Ce qui doit passer » : une liste, sans case à cocher", () => {
  le(2026, 12, 8); poser(duo()); nav.p = {}; const vue = Mois.mois(), bloc = vue.slice(vue.indexOf("Ce qui doit passer"), vue.indexOf("</p>", vue.indexOf("Ce qui doit passer"))); assert.ok(bloc.length > 100); assert.doesNotMatch(bloc, /checkbox/); assert.match(net(bloc), /encore 3 .*Salaire attendu le 5, pas encore arrivé · Compte b/); assert.doesNotMatch(vue, /est arrivé \?|data-a="passer"/); assert.match(net(vue), /J’y compte 2 700 € pas encore arrivés/);
});
