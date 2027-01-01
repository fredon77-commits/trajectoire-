import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
mock.timers.enable({ apis: ["Date"], now: new Date(2027, 0, 12, 10) });
const { monde, E, M, propres, figer } = await import("./pepite-aide.js"); globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), ui = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js"), Etapes = await import("../app/js/ecrans/etapes.js"), Bu = await import("../app/js/calculs/budget.js");
const { faire, nav } = ui, le = (j, m = 1) => mock.timers.setTime(+new Date(2027, m - 1, j, 10)), net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const feuille = () => net(nav.feuilles.at(-1)?.vue() || ""), bulle = () => net(ui.bulleVue() || ""), el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
const L = (id, nom, montant, etat, x = {}) => ({ id, nom, icone: "tag", montant, etat, compte: "cc", ...x }), P = (id, nom, budget, ops = [], x = {}) => ({ id, nom, icone: "tag", budget, compte: "cc", ops, ...x }), OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 };
const C = (solde, soldeLe, x = {}) => ({ id: "cc", personne: "p1", nom: "Compte courant", solde, soldeLe, ...x });
const janvier = (x = {}) => ({ ...Bu.moisVide("2027-01"), comptes: [C(100000, "2027-01-05")], etapes: { ...OK }, genere: +new Date(2027, 0, 5), matelas: 0, depenses: [P("co", "Courses", 30000), P("re", "Restaurant", 10000)], ...x });
const poser = (m, parcours = "budget") => { monde("vide", parcours); E().mois = { [m.cle]: m }; E().courant = m.cle; figer(); nav.page = "mois"; nav.feuilles = []; ui.taire(); }, fin = () => Etat.B().finApres, suite = () => faire("soldes-ok", {}, el()); // « Continuer »
// La feuille des soldes en trois questions, une à la fois, et ce que disent la carte du mois et la saisie à la main. Chiffres inventés (essai « k » de l'armée, 26/12/2026).
const ecran = () => net(Mois.mois()), brut = () => nav.feuilles.at(-1)?.vue() || "";

test("un gros écart avec des charges pas cochées : la feuille les propose, et les redemande si on répond à côté", () => {
  const depart = () => { le(12); poser(janvier({ comptes: [C(190500, "2027-01-05")], depenses: [P("co", "Courses", 30000)], charges: [L("lo", "Loyer", 60000, "avenir", { jour: 5 }), L("el", "Électricité", 6500, "avenir", { jour: 10 }), L("in", "Internet", 3000, "avenir", { jour: 11 })] })); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("941")); suite(); };
  depart(); assert.equal(fin(), 190500 - 69500 - 30000); assert.match(feuille(), /^Qu’est-ce qui est passé \? .*964 € de moins/); for (const v of ["lo", "el", "in"]) faire("solde-passe", { v }); assert.match(feuille(), /Il reste 269 € partis à expliquer/); suite(); faire("ecart-ou", { v: "co" }); assert.match(feuille(), /Je note Courses 269 €\./); suite();
  assert.equal(nav.feuilles.filter((f) => !f.sort).length, 0); assert.equal(fin(), 94100 - 3100);
  // Rien de coché, tout mis dans « Courses » : la question revient, et on ne passe pas sans y répondre
  depart(); suite(); assert.match(feuille(), /^964 € de moins que prévu/); faire("ecart-ou", { v: "co" }); assert.match(feuille(), /Et ces charges, elles ne sont pas encore parties \? Loyer .*600 € Électricité .*65 € Internet .*30 € Coche celles qui sont déjà parties\. Pas encore, les autres/); suite(); assert.match(bulle(), /Dis-moi si c’est déjà parti/); assert.equal(M().comptes[0].solde, 190500, "rien n’est enregistré");
  faire("solde-recul", { v: "2" }); assert.match(feuille(), /^Qu’est-ce qui est passé \?/); for (const v of ["lo", "el", "in"]) faire("solde-passe", { v }); assert.match(feuille(), /Le reste, 269 € : « Courses »\./, "la réponse déjà donnée n’est pas perdue"); suite(); assert.equal(fin(), 94100 - 3100);
});
test("la touche retour du téléphone remonte d’une question, puis ferme la feuille", () => {
  le(12); poser(janvier({ charges: [L("lo", "Loyer", 60000, "avenir", { jour: 5 })] })); faire("soldes", {}); const f = nav.feuilles.at(-1); faire("solde-neuf", { v: "cc" }, el("300")); assert.equal(!!f.pleine(), false); suite(); suite(); assert.match(feuille(), /^700 € de moins/); assert.equal(f.pleine(), true, "un doigt à côté ne perd pas la saisie");
  assert.equal(f.recul(), true); assert.match(feuille(), /^Qu’est-ce qui est passé/); assert.equal(f.recul(), true); assert.match(feuille(), /^Mettre à jour mes soldes/); assert.match(brut(), /value="300/); assert.equal(f.recul(), false);
});
test("une charge dite passée trop tôt se décoche : elle est de nouveau attendue", () => {
  le(12); poser(janvier({ charges: [L("lo", "Loyer", 60000, "passe", { jour: 11 })] })); const avant = fin(); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("1000")); suite(); assert.match(feuille(), /600 € de plus que prévu/); assert.match(brut(), /data-v="lo" role="checkbox" aria-checked="true"/); faire("solde-passe", { v: "lo" }); assert.match(feuille(), /Tout est expliqué/); suite();
  assert.equal(M().charges[0].etat, "avenir"); assert.equal(M().comptes[0].solde, 100000); assert.equal(fin(), avant);
});
test("une paye déjà comptée, et qui arrive vraiment, ne compte pas deux fois", () => {
  le(12); poser(janvier({ comptes: [C(250000, "2027-01-05")], revenus: [L("sa", "Salaire", 150000, "inclus", { jour: 4 })] })); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("4000")); suite(); assert.match(feuille(), /^1 500 € de plus que prévu .*« Salaire », 1 500 €/); faire("arrive-de", { v: "deja:sa" }); assert.match(feuille(), /Je l’avais déjà compté/); suite(); assert.equal(M().revenus.length, 1); assert.equal(fin(), 400000 - 40000);
});
test("la dépense notée est bien partie : « c’est autre chose » mène aux autres questions, dans l’ordre", () => {
  le(12); poser(janvier({ depenses: [P("co", "Courses", 30000, [{ id: "o", montant: 6700, note: "", date: "2027-01-11" }])], charges: [L("a", "Eau", 13000, "avenir", { jour: 10 })] })); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("1000")); suite(); assert.match(feuille(), /^67 € de plus que prévu .*Ta banque l’a déjà retiré \?/); assert.doesNotMatch(feuille(), /Autre argent reçu/, "une question à la fois");
  faire("solde-hors", {}); assert.match(feuille(), /^Qu’est-ce qui est passé \?/); faire("solde-passe", { v: "a" }); suite(); assert.match(feuille(), /^197 € de plus que prévu .*Autre argent reçu/); faire("arrive-de", { v: "autre" }); suite(); assert.equal(M().charges[0].etat, "inclus"); assert.equal(fin(), 100000 - 23300);
});
test("un compte sous zéro aujourd’hui se dit, même quand le mois finit bien", () => {
  le(12); poser(janvier({ comptes: [C(-8200, "2027-01-12"), C(300000, "2027-01-12", { id: "ck", nom: "Compte joint" })] })); assert.ok(fin() > 0); assert.match(ecran(), /À découvert aujourd’hui/); assert.match(ecran(), /« Compte courant » est à découvert de 82 € aujourd’hui\./); assert.match(ecran(), /De « Compte joint » vers « Compte courant »|Virement/i);
  poser(janvier({ comptes: [C(8200, "2027-01-12"), C(300000, "2027-01-12", { id: "ck", nom: "Compte joint" })] })); assert.doesNotMatch(ecran(), /à découvert de/);
});
test("un compte que le calcul met sous zéro, mais qu’un virement remet à flot : un virement à noter, pas un découvert", () => {
  const deux = (x = {}) => janvier({ comptes: [C(20000, "2027-01-05"), C(300000, "2027-01-05", { id: "ck", nom: "Compte joint", ...x })], depenses: [], charges: [L("lo", "Loyer", 50000, "passe", { jour: 10 })] });
  le(12); poser(deux()); assert.match(ecran(), /Un virement à noter/); assert.doesNotMatch(ecran(), /À découvert aujourd’hui/); assert.match(ecran(), /« Compte courant » attend un virement de 300 € depuis « Compte joint »\./); assert.doesNotMatch(ecran(), /serait à découvert/);
  const b = /<button class="puce" data-a="virer" data-de="([^"]+)" data-vers="([^"]+)" data-m="(\d+)">C’est déjà viré/.exec(Mois.mois()); assert.ok(b, "le geste est là"); const avant = fin(); faire("virer", { de: b[1], vers: b[2], m: b[3] }, el());
  assert.doesNotMatch(ecran(), /Un virement à noter|attend un virement|découvert de/); assert.equal(fin(), avant, "un virement entre ses comptes ne change pas la fin de mois"); faire("bulle-annuler"); assert.match(ecran(), /Un virement à noter/);
  // Le solde vient d'être lu à la banque : là, c'est un vrai découvert, on le dit.
  poser(janvier({ comptes: [C(-30000, "2027-01-12"), C(300000, "2027-01-12", { id: "ck", nom: "Compte joint" })] })); assert.match(ecran(), /À découvert aujourd’hui/); assert.match(ecran(), /est à découvert de 300 €/);
  // Et si l'autre compte n'a pas de quoi, l'alerte reste.
  poser(deux({ solde: 1000 })); assert.doesNotMatch(ecran(), /Un virement à noter|attend un virement/);
  // Avec sa règle de virements, même réponse.
  poser({ ...deux(), comptes: [C(300000, "2027-01-05"), C(20000, "2027-01-05", { id: "ck", nom: "Quotidien" })], charges: [L("lo", "Loyer", 50000, "passe", { jour: 10, compte: "ck" })] }, "epargne"); E().virements = { charges: ["cc"], reserve: {} }; assert.match(ecran(), /Un virement à noter/); assert.match(ecran(), /« Quotidien » attend un virement de .* depuis « Compte courant »/);
});
test("la même dépense deux fois le même jour : on prévient, et un second toucher voulu l’ajoute", () => {
  le(12); poser(janvier()); const noter = (e) => { faire("op-neuve", { v: "co" }); faire("op-montant", {}, el(e)); faire("op-deja", { o: "0" }); }, n = () => M().depenses[0].ops.length;
  noter("23,40"); faire("op-ok", {}, el()); assert.equal(n(), 1); noter("23,40"); faire("op-ok", {}, el()); assert.equal(n(), 1); assert.match(bulle(), /23,40 € dans « Courses », c’est déjà noté ce jour-là/); faire("op-ok", {}, el()); assert.equal(n(), 1, "un doigt qui tremble"); mock.timers.setTime(Date.now() + 1500); faire("op-ok", {}, el()); assert.equal(n(), 2);
  noter("23,50"); faire("op-ok", {}, el()); assert.equal(n(), 3, "un autre montant passe tout de suite");
});
test("un poste qui déborde : le même total partout sur la page", () => {
  le(12); poser(janvier({ depenses: [P("co", "Courses", 30000, [{ id: "o", montant: 48000, note: "", date: "2027-01-11" }]), P("re", "Restaurant", 10000)] })); const t = ecran(); assert.match(t, /Dépenses à venir 100 €/); assert.match(t, /Mes dépenses 480 € dépensés sur 400 €/);
});
