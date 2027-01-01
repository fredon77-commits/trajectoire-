// Le solde de la banque dit toujours vrai : ce qui était dedans n'est pas compté deux fois, ce qui en est parti sans être noté se range. Chiffres inventés (essais « a », « b » et « c » de l'armée, 26/12/2026).
import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
mock.timers.enable({ apis: ["Date"], now: new Date(2027, 0, 12, 10) });
const { monde, E, M, propres } = await import("./pepite-aide.js"); globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), ui = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js"), Etapes = await import("../app/js/ecrans/etapes.js"), Bu = await import("../app/js/calculs/budget.js");
const { faire, nav } = ui, le = (j, m = 1) => mock.timers.setTime(+new Date(2027, m - 1, j, 10)), net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const feuille = () => net(nav.feuilles.at(-1)?.vue() || ""), bulle = () => net(ui.bulleVue() || ""), el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
const L = (id, nom, montant, etat, x = {}) => ({ id, nom, icone: "tag", montant, etat, compte: "cc", ...x }), P = (id, nom, budget, ops = [], x = {}) => ({ id, nom, icone: "tag", budget, compte: "cc", ops, ...x }), OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 };
const C = (solde, soldeLe, x = {}) => ({ id: "cc", personne: "p1", nom: "Compte courant", solde, soldeLe, ...x });
const janvier = (x = {}) => ({ ...Bu.moisVide("2027-01"), comptes: [C(100000, "2027-01-05")], etapes: { ...OK }, genere: +new Date(2027, 0, 5), matelas: 0, depenses: [P("co", "Courses", 30000), P("re", "Restaurant", 10000)], ...x });
const poser = (m, parcours = "budget") => { monde("vide", parcours); E().mois = { [m.cle]: m }; E().courant = m.cle; nav.page = "mois"; nav.feuilles = []; ui.taire(); }, fin = () => Etat.B().finApres, suite = () => faire("soldes-ok", {}, el()); // « Continuer »

test("un solde du 3 janvier n’est pas généré le 12 : on recopie celui du jour d’abord", () => {
  le(12); poser(janvier({ genere: null, comptes: [C(120000, "2027-01-03")], charges: [L("lo", "Loyer", 60000, "avenir", { jour: 5 }), L("in", "Internet", 3000, "avenir", { jour: 20 })], revenus: [L("sa", "Salaire", 150000, "avenir", { jour: 28 })] }));
  faire("generer", {}, el()); assert.equal(M().genere, null); assert.match(feuille(), /^Tes soldes d’aujourd’hui .*Tu les as notés le 3 janvier/); assert.match(feuille(), /Toujours 1 200 €/); assert.doesNotMatch(feuille(), /sont partis sans être notés/);
  faire("soldes-ok", {}, el()); assert.equal(M().genere, null, "sans montant, rien n’est généré"); faire("solde-neuf", { v: "cc" }, el("540")); assert.match(feuille(), /Loyer .*la date est passée, à vérifier/); faire("soldes-ok", {}, el());
  assert.ok(M().genere); assert.deepEqual([M().comptes[0].solde, M().comptes[0].soldeLe], [54000, "2027-01-12"]); assert.deepEqual(M().charges.map((c) => c.etat), ["inclus", "avenir"]); assert.equal(fin(), 54000 - 3000 + 150000 - 40000);
});
test("« Toujours 1 200 € » suffit quand rien n’a bougé", () => {
  le(12); poser(janvier({ genere: null, comptes: [C(120000, "2027-01-10")] })); faire("generer", {}, el()); faire("solde-pareil", { v: "cc" }); faire("soldes-ok", {}, el()); assert.ok(M().genere); assert.equal(fin(), 80000);
});
test("un solde du jour se génère tout de suite", () => { le(12); poser(janvier({ genere: null, comptes: [C(120000, "2027-01-12")] })); faire("generer", {}, el()); assert.ok(M().genere); assert.equal(nav.feuilles.length, 0); });

const noter = (v, x, quand) => { faire("op-neuve", { v }); faire("op-montant", {}, el(x)); if (quand) faire("op-quand", { o: "1" }); if (quand === "avant") { faire("op-quand", { o: "x" }); } };
test("une dépense d’avant le solde est déjà dedans : le reste du mois ne baisse pas deux fois", () => {
  le(6); poser(janvier({ comptes: [C(100000, "2027-01-06")] })); const avant = fin(); noter("co", "45", "hier"); assert.match(feuille(), /Cet achat est déjà parti de tes 1 000 € \?/); faire("op-ok", {}, el());
  const o = M().depenses[0].ops[0]; assert.deepEqual([o.montant, o.date, o.inclus], [4500, "2027-01-05", true]); assert.equal(fin(), avant + 4500, "déjà sortie du solde, elle libère d’autant le budget"); assert.match(bulle(), /Elle était déjà dans ton solde : je ne garde plus 45 € pour « Courses »/);
});
test("le même jour, on demande à chaque dépense, sans rien cocher d’avance", () => {
  le(7); poser(janvier({ comptes: [C(100000, "2027-01-07")] })); const avant = fin(); noter("co", "20"); faire("op-ok", {}, el()); assert.equal(M().depenses[0].ops.length, 0); assert.match(bulle(), /Dis-moi si ton solde compte déjà/);
  faire("op-deja", { o: "0" }); faire("op-ok", {}, el()); assert.equal(M().depenses[0].ops[0].inclus, undefined); assert.equal(fin(), avant); noter("re", "12"); faire("op-ok", {}, el()); assert.equal(M().depenses[1].ops.length, 0, "une réponse d’avant ne répond pas pour celle-ci"); faire("op-deja", { o: "1" }); faire("op-ok", {}, el()); assert.equal(M().depenses[1].ops[0].inclus, true);
});
test("après le solde, aucune question", () => { le(9); poser(janvier()); noter("co", "20"); assert.doesNotMatch(feuille(), /Cet achat est déjà parti/); faire("op-ok", {}, el()); assert.equal(M().depenses[0].ops[0].inclus, undefined); });
test("corriger la date d’une dépense la remet du bon côté du solde", () => {
  le(9); poser(janvier({ depenses: [P("co", "Courses", 30000, [{ id: "o", montant: 2000, note: "", date: "2027-01-08" }])] })); faire("op-ouvrir", { e: "co", v: "o" }); assert.doesNotMatch(feuille(), /Cet achat est déjà parti/); faire("op-date", {}, el("2027-01-03")); assert.match(feuille(), /Cet achat est déjà parti/); faire("op-ok", {}, el()); assert.equal(M().depenses[0].ops[0].inclus, true);
});

test("l’argent parti sans être noté se range dans les postes choisis, au centime", () => {
  le(12); poser(janvier()); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("800")); assert.match(feuille(), /Continuer$/); suite(); assert.match(feuille(), /^200 € de moins que prévu Revenir Cet argent est parti sans être noté\. C’était quoi \?/, "aucune charge attendue : la question vient tout de suite"); faire("soldes-ok", {}, el()); assert.equal(M().comptes[0].solde, 100000, "la réponse est attendue"); assert.match(bulle(), /Dis-moi où sont partis ces 200 €/);
  faire("ecart-ou", { v: "co" }); faire("ecart-ou", { v: "re" }); assert.match(feuille(), /Dis-moi combien pour chaque réponse/); faire("soldes-ok", {}, el()); assert.match(bulle(), /combien pour chaque réponse/); assert.equal(M().comptes[0].solde, 100000);
  faire("ecart-combien", { v: "co" }, el("250")); assert.match(feuille(), /50 € de trop/); faire("soldes-ok", {}, el()); assert.match(bulle(), /plus que les 200 €/); faire("ecart-combien", { v: "co" }, el("150")); assert.match(feuille(), /Restaurant, le reste 50 €/); faire("soldes-ok", {}, el());
  assert.deepEqual(M().depenses.map((d) => d.ops.map((o) => [o.montant, o.inclus, o.date])), [[[15000, true, "2027-01-12"]], [[5000, true, "2027-01-12"]]]); assert.equal(fin(), 60000, "exactement le reste d’avant : l’argent était prévu");
});
test("« Autre chose » : un imprévu baisse le reste, sans toucher aux budgets, et se cumule avec un poste", () => {
  le(12); poser(janvier()); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("800")); suite(); faire("ecart-ou", { v: "autre" }); faire("soldes-ok", {}, el()); assert.equal(M().depenses[0].ops.length, 0); assert.equal(fin(), 40000);
  poser(janvier()); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("550")); suite(); faire("ecart-ou", { v: "co" }); faire("ecart-ou", { v: "autre" }); faire("ecart-combien", { v: "co" }, el("300")); assert.match(feuille(), /Autre chose, le reste 150 €/); faire("soldes-ok", {}, el()); assert.deepEqual(M().depenses.map((d) => d.ops.map((o) => o.montant)), [[30000], []]); assert.equal(fin(), 45000, "550 €, moins les 100 € de restaurant");
});
test("une dépense notée que la banque n’a pas encore retirée reste à retirer", () => {
  le(12); poser(janvier({ depenses: [P("co", "Courses", 30000, [{ id: "o", montant: 6000, note: "", date: "2027-01-11" }])] })); const avant = fin(); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("1000")); suite(); assert.match(feuille(), /^60 € de plus que prévu .*Tu as noté Courses, 60 € ?\. Ta banque l’a déjà retiré \? Pas encore Oui, c’est autre chose/); faire("soldes-ok", {}, el()); assert.match(bulle(), /d’où viennent ces 60 €/, "rien n’est répondu à sa place"); faire("arrive-de", { v: "route" }); faire("soldes-ok", {}, el());
  assert.equal(M().depenses[0].ops[0].inclus, undefined); assert.equal(fin(), avant);
});
test("un petit café que la banque n’a pas encore retiré : on le devine, et la personne peut répondre « si »", () => {
  const cafe = () => { le(12); poser(janvier({ depenses: [P("co", "Courses", 30000, [{ id: "o", montant: 340, note: "", date: "2027-01-11" }])] })); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("1000")); };
  cafe(); assert.match(feuille(), /Courses, 3,40 € ?: ta banque ne l’a pas encore retiré, je crois\. J’en tiens compte\. Si, déjà retiré/); faire("soldes-ok", {}, el()); assert.equal(M().depenses[0].ops[0].inclus, undefined); assert.equal(fin(), 100000 - 30000);
  cafe(); faire("solde-parti", {}); assert.match(feuille(), /3,40 € ?: déjà retiré\. Je garde le chiffre de ta banque\./); faire("soldes-ok", {}, el()); assert.equal(M().depenses[0].ops[0].inclus, true); assert.equal(fin(), 100000 - 30000 + 340);
  cafe(); faire("solde-parti", {}); faire("solde-parti", {}); faire("soldes-ok", {}, el()); assert.equal(M().depenses[0].ops[0].inclus, undefined, "et on change d’avis");
});
test("une charge datée du 5 est déjà cochée le 12 : la liste le dit, la personne vérifie, puis on demande le reste", () => {
  le(12); poser(janvier({ comptes: [C(100000, "2027-01-02")], charges: [L("lo", "Loyer", 60000, "avenir", { jour: 5 }), L("in", "Internet", 3000, "avenir", { jour: 20 })] })); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("371,20"));
  suite(); assert.match(feuille(), /^Qu’est-ce qui est passé \? Revenir Il y a 28,80 € de moins que prévu\..*Internet le 20 −30 € Déjà comptées : « Loyer » Elles devaient partir avant aujourd’hui.*Loyer le 5 −600 € Il reste 28,80 € partis à expliquer\. Continuer$/); assert.match(nav.feuilles.at(-1).vue(), /data-v="lo" role="checkbox" aria-checked="true"/); assert.doesNotMatch(nav.feuilles.at(-1).vue(), /data-v="in" role="checkbox" aria-checked="true"/); faire("solde-passe", { v: "lo" }); assert.match(feuille(), /Il reste 628,80 € partis à expliquer/); faire("solde-passe", { v: "lo" }); assert.match(feuille(), /Il reste 28,80 € partis à expliquer\. Continuer$/); suite(); assert.match(feuille(), /^28,80 € de moins que prévu/); faire("ecart-ou", { v: "co" }); faire("soldes-ok", {}, el()); assert.deepEqual(M().charges.map((c) => c.etat), ["inclus", "avenir"]); assert.equal(fin(), 100000 - 63000 - 40000);
});

test("à découvert : le signe se met avant le montant, et reste quand on retape", () => {
  le(12); poser(janvier()); faire("soldes", {}); faire("solde-signe", { v: "cc" }); faire("solde-neuf", { v: "cc" }, el("120")); faire("solde-neuf", { v: "cc" }, el("125,50")); suite(); faire("ecart-ou", { v: "autre" }); faire("soldes-ok", {}, el()); assert.equal(M().comptes[0].solde, -12550);
  const champ = el("-40"); champ.matches = () => true; faire("soldes", {}); faire("solde-signe", { v: "cc" }); faire("solde-neuf", { v: "cc" }, champ); assert.equal(champ.value, "40", "le bouton porte le signe, pas le champ"); assert.match(nav.feuilles.at(-1).vue(), /class="signe on"/);
});
test("à l’étape des comptes aussi", () => {
  le(12); poser(janvier({ genere: null, comptes: [C(null, null)], etapes: {} })); nav.page = "etape"; nav.p = { v: "comptes" }; faire("compte-signe", { v: "cc" }); assert.equal(M().comptes[0].solde, null); faire("compte-solde", { v: "cc" }, el("300")); assert.equal(M().comptes[0].solde, -30000); faire("compte-solde", { v: "cc" }, el("310")); assert.equal(M().comptes[0].solde, -31000); faire("compte-signe", { v: "cc" }); assert.equal(M().comptes[0].solde, 31000);
});

test("une paye en trois fois : le total du mois ne bouge pas, et le mois d’après repart entier", () => {
  le(12); poser(janvier({ revenus: [L("sa", "Courses VTC", 200000, "avenir", { jour: 31 })] })); const avant = fin(); for (const x of ["450", "300,50"]) { faire("recu-partie", { v: "sa" }); faire("recu-montant", {}, el(x)); faire("recu-ok", {}, el()); }
  assert.deepEqual(M().revenus.map((r) => [r.nom, r.montant, r.etat]), [["Courses VTC", 124950, "avenir"], ["Courses VTC (reçu)", 75050, "passe"]]); assert.equal(fin(), avant); faire("recu-partie", { v: "sa" }); assert.match(feuille(), /Déjà reçu : 750,50 €\. J’attends encore 1 249,50 €/);
  faire("recu-montant", {}, el("1300")); assert.match(feuille(), /C’est tout ce que tu attendais, et 50,50 € de plus/); faire("recu-ok", {}, el()); assert.equal(fin(), avant + 5050);
  const f = Bu.moisSuivant(M(), "2027-02"); assert.deepEqual(f.revenus.map((r) => [r.nom, r.montant, r.etat]), [["Courses VTC", 200000, null]]); assert.ok(!("prevu" in f.revenus[0]) && !("partDe" in f.revenus[0]));
});
test("reçu en une fois mais moins que prévu : le mois d’après garde le montant habituel", () => {
  const m = Bu.recevoirPartie(janvier({ revenus: [L("sa", "Salaire", 200000, "avenir")] }), "sa", 210000, "n"); assert.deepEqual(m.revenus.map((r) => [r.montant, r.etat]), [[210000, "passe"]]); assert.equal(Bu.moisSuivant(m, "2027-02").revenus[0].montant, 200000); assert.equal(Bu.recevoirPartie(m, "sa", 100, "n"), m, "déjà reçu : rien ne change");
});
test("un montant qui change vaut pour la suite, ou pour ce mois-ci seulement", () => {
  le(12); poser(janvier({ reprise: "2026-12", revenus: [L("al", "Pension", 45000, "avenir")] })); E().mois["2026-12"] = { ...janvier(), cle: "2026-12", revenus: [L("al", "Pension", 30000, "passe")] }; nav.page = "etape"; nav.p = { v: "revenus" };
  assert.match(net(Etapes.etape()), /300 € d’habitude\. 450 € :/); faire("ligne-revient", { l: "revenus", v: "al", o: "fois" }); assert.equal(Bu.moisSuivant(M(), "2027-02").revenus[0].montant, 30000); faire("ligne-revient", { l: "revenus", v: "al", o: "mois" }); assert.equal(Bu.moisSuivant(M(), "2027-02").revenus[0].montant, 45000);
});

test("dans un mois passé, « tous les mois » dit quels mois suivants changent aussi", () => {
  le(12, 2); poser(janvier({ reprise: "2026-12", charges: [L("el", "Électricité", 13000, "passe")] })); E().mois["2026-12"] = { ...janvier(), cle: "2026-12", charges: [L("el", "Électricité", 11000, "passe")] }; E().mois["2027-02"] = { ...janvier(), cle: "2027-02", charges: [L("el", "Électricité", 13000, "avenir")] }; nav.page = "etape"; nav.p = { v: "charges" };
  assert.match(net(Etapes.etape()), /110 € d’habitude\. 130 € :.*Février change aussi\./); faire("ligne-revient", { l: "charges", v: "el", o: "fois" }); assert.doesNotMatch(net(Etapes.etape()), /change aussi/); assert.equal(E().mois["2027-02"].charges[0].montant, 11000);
  faire("ligne-revient", { l: "charges", v: "el", o: "mois" }); E().mois["2027-03"] = { ...E().mois["2027-02"], cle: "2027-03" }; assert.match(net(Etapes.etape()), /Février et mars changent aussi\./); le(12); assert.doesNotMatch(net(Etapes.etape()), /change(?:nt)? aussi/, "le mois en cours : rien à dire");
});

test("partager une dépense entre comptes ne change pas son total", () => {
  const d = Bu.mettreComptes(P("co", "Courses", 40000), ["a", "b"]); assert.deepEqual([Bu.partager(d, "a", 30000).budget, Bu.partager(d, "a", 30000).parts], [40000, { a: 30000, b: 10000 }]); assert.equal(Bu.partager(d, "a", 50000).budget, 50000); assert.deepEqual(Bu.partager(d, "a", 50000).parts, { a: 50000, b: 0 });
});
test("« J’ai mis de côté » demande le compte quand il y en a deux", () => {
  le(12); poser(janvier({ comptes: [C(100000, "2027-01-05"), { ...C(50000, "2027-01-05"), id: "jo", nom: "Compte joint" }] }), "epargne"); faire("mis-neuf", {}); faire("mis-montant", {}, el("100")); assert.match(feuille(), /Depuis quel compte \?/); faire("mis-ok", {}, el()); assert.equal(M().versements.length, 0); faire("mis-compte", { v: "jo" }); faire("mis-ok", {}, el()); assert.equal(M().versements[0].compte, "jo");
  assert.equal(Etat.soldesDuJourDe().jo, 40000);
});
test("deux « Salaire » se distinguent dans « Ce qui doit passer »", () => {
  le(12); poser(janvier({ comptes: [C(100000, "2027-01-05"), { ...C(50000, "2027-01-05"), id: "jo", nom: "Compte joint" }], revenus: [L("s1", "Salaire", 150000, "avenir", { jour: 28 }), L("s2", "Salaire", 170000, "avenir", { jour: 30, compte: "jo" })] })); assert.match(net(Mois.mois()), /Salaire le 28 · Compte courant.*Salaire le 30 · Compte joint/);
});
test("tout est vert : valider la dernière étape ramène à l’accueil", async () => {
  le(12); poser(janvier({ genere: null, etapes: { comptes: 1, charges: 1, depenses: 1 }, revenus: [L("s", "Salaire", 150000, "avenir")] })); nav.pile = [{ page: "etape", p: { v: "charges" } }]; nav.page = "etape"; nav.p = { v: "revenus" }; faire("valider-etape", {}, el()); await new Promise((f) => minuterie(f, 320)); assert.equal(nav.page, "mois");
});
test("un solde effacé (retour en arrière) puis retapé : c’est celui d’aujourd’hui, les charges déjà parties ne sont pas retirées une deuxième fois", async () => {
  await import("../app/js/ecrans/comptes-mois.js"); const vide = () => { le(14); poser(janvier({ comptes: [C(null)], depenses: [P("co", "Courses", 30000, [{ id: "o", montant: 4000, note: "", date: "2027-01-10" }])], charges: [L("lo", "Loyer", 60000, "passe", { jour: 5 })], revenus: [L("sa", "Salaire", 200000, "avenir", { jour: 28 })] })); }, juste = (d) => { assert.equal(Etat.soldesDuJourDe(M()).cc, 30000, d); assert.equal(fin(), 30000 + 200000 - 26000, d); assert.equal(M().comptes[0].soldeLe, "2027-01-14", d); };
  vide(); faire("compte-corriger", { v: "cc" }); assert.match(feuille(), /Ce que ta banque affiche maintenant/); faire("cc-solde", {}, el("300")); faire("cc-ok", {}, el()); juste("compte par compte");
  vide(); faire("compte-solde", { v: "cc" }, el("3")); faire("compte-solde", { v: "cc" }, el("300")); juste("dans l’étape");
  vide(); faire("soldes"); faire("solde-neuf", { v: "cc" }, el("300")); faire("soldes-ok", {}, el()); if (nav.feuilles.at(-1)?.cle === "soldes" || nav.feuilles.length) faire("soldes-ok", {}, el()); juste("mettre à jour mes soldes");
});
test("sans aucun solde, pas de beau temps : la page redemande le solde", () => {
  le(14); poser(janvier({ comptes: [C(null)] }), "epargne"); const t = net(Mois.mois()); assert.doesNotMatch(t, /Beau temps|Épargne conseillée|il te restera/); assert.match(t, /Mes comptes/);
});

const fin29 = (x = {}) => ({ ...janvier(), comptes: [C(200000, "2027-01-29")], matelas: 15000, genere: +new Date(2027, 0, 5), depenses: [P("co", "Courses", 31000, [{ id: "o", montant: 31000, note: "", date: "2027-01-20", inclus: true }])], charges: [L("lo", "Loyer", 60000, "inclus", { jour: 5 })], revenus: [L("sa", "Salaire", 180000, "inclus", { jour: 28 })], ...x });
test("l’épargne conseillée prévient quand le mois prochain coûte plus que le matelas, et donne le montant qui suffit", () => {
  le(29); poser(fin29(), "epargne"); const b = Etat.B(), t = net(Mois.mois()); assert.equal(b.aMettre, 185000); assert.match(t, /En février, il te faudra environ 899 € avant « Salaire », le 28\. Si tu mets tout de côté, il ne te restera que 150 € : il en manquerait environ 749 €\. Mettre plutôt 951 € de côté, matelas gardé/); assert.match(t, /Au plus, tu pourrais mettre de côté/);
  const v = Mois.mois().match(/data-a="ep-prudent" data-v="(\d+)"/)[1]; faire("ep-prudent", { v }); assert.equal(M().voulu, 95100); assert.doesNotMatch(net(Mois.mois()), /il te faudra environ/); faire("ep-conseil"); assert.match(net(Mois.mois()), /il te faudra environ/);
  poser(fin29({ matelas: 95000 }), "epargne"); assert.doesNotMatch(net(Mois.mois()), /il te faudra environ/, "le matelas suffit : rien à dire");
  // Au niveau complet, la même phrase, sans rien proposer de changer : le montant conseillé reste le même. Dans « Mon budget », on n'en parle pas.
  poser(fin29(), "patrimoine"); { const x = net(Mois.mois()); assert.equal(Etat.B().aMettre, 185000); assert.match(x, /En février, il te faudra environ 899 € avant « Salaire », le 28\. Si tu mets tout de côté, il ne te restera que 150 € : il en manquerait environ 749 €\./); assert.doesNotMatch(x, /Mettre plutôt/); } poser(fin29(), "budget"); assert.doesNotMatch(net(Mois.mois()), /il te faudra environ/);
  poser(fin29({ matelas: 0 }), "patrimoine"); assert.match(net(Mois.mois()), /Si tu mets tout de côté, il ne te restera rien\./);
  poser(fin29({ revenus: [L("sa", "Salaire", 180000, "inclus", { jour: 2 })] }), "epargne"); assert.doesNotMatch(net(Mois.mois()), /il te faudra environ/, "une paye du 2 couvre le mois");
});
test("une fois l’épargne mise de côté, la carte dit que c’est fait et ne repousse pas à la refaire", () => {
  le(29); poser(fin29(), "epargne"); faire("mis-neuf"); faire("mis-ok", {}, el()); const t = net(Mois.mois()); assert.match(t, /Mis de côté en janvier C’est fait pour ce mois-ci/); assert.match(t, /J’en mets encore/); assert.doesNotMatch(t, /Épargne conseillée|C’est déjà viré/); assert.match(Mois.mois(), /data-n="185000"/);
});
test("dans le rouge, l’argent mis de côté il y a peu passe avant les démarches", () => {
  le(3, 2); poser({ ...janvier(), cle: "2027-02", comptes: [C(15000, "2027-02-02")], genere: +new Date(2027, 1, 2), charges: [L("lo", "Loyer", 60000, "avenir", { jour: 5 })], revenus: [L("sa", "Salaire", 180000, "avenir", { jour: 28 })] }, "epargne"); E().mois["2027-01"] = fin29({ versements: [{ id: "v", montant: 110100, date: "2027-01-29" }] });
  faire("fiche-aide", { v: "solutions" }); assert.match(feuille(), /D’abord, ton épargne Tu as mis 1 101 € de côté depuis janvier/); nav.feuilles = []; E().parcours = "budget"; faire("fiche-aide", { v: "solutions" }); assert.doesNotMatch(feuille(), /épargne/);
});
test("un mois fini sans vrai solde : la fin de mois de chaque compte fait le total affiché en grand", async () => {
  const { pasNoteParCompte, reservePasNotee } = await import("../app/js/calculs/budget.js"), m = { cle: "2026-11", genere: 1, comptes: [{ id: "a", solde: 90000, soldeLe: "2026-11-20" }, { id: "b", solde: 40000, soldeLe: "2026-11-20" }], charges: [], revenus: [], versements: [], depenses: [{ id: "x", budget: 30000, compte: "a", ops: [{ id: "o", montant: 10000 }] }, { id: "y", budget: 10100, compte: "a", comptes: ["a", "b"], parts: { a: 5100, b: 5000 }, ops: [] }, { id: "z", budget: 700, compte: "parti", ops: [] }] };
  const P = pasNoteParCompte(m, true); assert.equal(P.a + P.b, reservePasNotee(m, true)); assert.equal(P.b, 5000); assert.deepEqual(pasNoteParCompte(m, false), {}); assert.deepEqual(pasNoteParCompte({ ...m, comptes: m.comptes.map((c) => ({ ...c, soldeLe: "2026-11-30" })) }, true), {}, "un vrai solde de fin de mois : plus rien à deviner");
});
