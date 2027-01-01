// L'accueil du mois et ses étapes, à une date choisie : défauts 3, 12, 14, 21, 25, 27 et 44. Tout est inventé.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 9, 30, 10) });
const { monde, E, M, propres } = await import("./pepite-aide.js");
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), ui = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js"), Budget = await import("../app/js/calculs/budget.js");
const { faire, nav } = ui, le = (a, m, j) => mock.timers.setTime(+new Date(a, m - 1, j, 10)), OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 };
const net = (html) => propres(html.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*data-n="(-?\d+)"[^>]*>/g, (_, n) => ` ${n % 100 ? (n / 100).toFixed(2).replace(".", ",") : n / 100} € `).replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"')).replace(/\s+/g, " ").replace(/ ([.,])/g, "$1");
const ecran = () => net(Mois.mois()), feuille = () => net(nav.feuilles.at(-1).vue()), brut = () => nav.feuilles.at(-1).vue(), el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
const mois = (cle, x = {}) => ({ ...Budget.moisVide(cle), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 100000 }], etapes: { ...OK }, genere: +new Date(2026, +cle.slice(5) - 1, 2), matelas: 0, ...x });
/** Un foyer d'une personne avec ces mois-là. */
const poser = (parcours, courant, ...L) => { monde("vide", parcours); E().mois = Object.fromEntries(L.map((m) => [m.cle, m])); E().courant = courant; nav.page = "mois"; nav.feuilles = []; ui.taire(); };

// --- 3 --------------------------------------------------------------------------------------------
test("3 : novembre préparé le 28 octobre, on rouvre sur octobre jusqu'au 31, puis sur novembre", () => {
  const e = { mois: { "2026-10": mois("2026-10"), "2026-11": mois("2026-11") }, courant: "2026-11" };
  for (const r of ["2026-10", "2026-11"]) assert.equal(Etat.moisDOuverture(e, r), r); assert.equal(Etat.moisDOuverture(e, "2026-12"), "2026-11", "décembre pas encore préparé");
  assert.equal(Etat.moisDOuverture({ ...e, mois: { ...e.mois, "2026-10": mois("2026-10", { genere: null, etapes: { comptes: 1 } }) } }, "2026-10"), "2026-10", "octobre commencé, pas généré");
  const neuf = mois("2026-10", { genere: null, etapes: {}, comptes: [{ id: "cc", nom: "C", solde: null }] }); assert.equal(Etat.moisDOuverture({ ...e, mois: { ...e.mois, "2026-10": neuf } }, "2026-10"), "2026-11", "octobre jamais commencé : on garde ce qu'on préparait");
});
test("3 : l'autre mois reste à un geste, dans les deux sens", () => {
  le(2026, 10, 30); poser("budget", "2026-10", mois("2026-10"), mois("2026-11")); assert.match(ecran(), /Novembre est prêt/); assert.match(Mois.mois(), /data-a="voir-mois" data-v="2026-11"/);
  faire("voir-mois", { v: "2026-11" }); assert.equal(E().courant, "2026-11"); assert.match(ecran(), /Tu regardes novembre Revenir à octobre, le mois en cours/); faire("voir-mois", { v: "2026-10" }); assert.equal(E().courant, "2026-10");
  E().mois["2026-11"].genere = null; assert.match(ecran(), /Novembre à préparer/); faire("voir-mois", { v: "2026-11" }); assert.match(ecran(), /Tu prépares novembre/);
  poser("budget", "2026-10", mois("2026-10")); assert.doesNotMatch(ecran(), /Tu regardes|est prêt|est commencé/); le(2026, 12, 4); poser("budget", "2026-10", mois("2026-10"), mois("2026-11")); assert.match(ecran(), /Tu regardes octobre Revenir à novembre/);
});

// --- 12 -------------------------------------------------------------------------------------------
const L = (id, nom, montant, etat, x = {}) => ({ id, nom, icone: "tag", montant, etat, compte: "cc", ...x }), P = (id, nom, budget, ops = [], x = {}) => ({ id, nom, icone: "tag", budget, compte: "cc", ops: ops.map((o, i) => ({ id: id + i, note: "", date: "2026-10-10", ...(typeof o === "number" ? { montant: o } : o) })), ...x });
// Personne 6 : solde estimé 1 000 €, loyer 850 €, 350 € de budgets dont 22,50 € notés. Prévu : -200 €. Affiché après coup : 127,50 €.
const P6 = (x = {}) => mois("2026-10", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 100000, estime: true }], charges: [L("l", "Loyer", 85000, "avenir", { jour: 5 })], depenses: [P("c", "Courses", 35000, [2250])], ...x });
test("12 : un mois fini jamais confirmé n'est ni félicité, ni présenté comme de l'argent restant", () => {
  le(2026, 12, 15); poser("budget", "2026-10", P6()); const t = ecran(); assert.doesNotMatch(t, /bravo|il t’est resté/i); assert.match(t, /Fin octobre, il t’aurait manqué 200 € C’est une estimation, d’après ce que tu as noté, avec les 327,50 € prévus que tu n’as pas notés\. Pour le vrai chiffre, mets ton solde du 31/);
  assert.doesNotMatch(t, /il t’a manqué|n’ont jamais été notés/, "un seul total à l'écran"); assert.match(t, /Mettre mon solde du 31/);
});
test("12 : le solde du 31 confirme le mois, et le « bravo » revient seulement là", () => {
  le(2026, 12, 15); poser("budget", "2026-10", P6()); faire("soldes", {}); assert.match(feuille(), /Mes soldes du 31 octobre/); assert.match(feuille(), /Pas celui d’aujourd’hui/); assert.match(brut(), /placeholder="Solde"/); assert.doesNotMatch(brut(), /value="1/, "l'estimation n'est pas proposée comme le solde du 31");
  faire("solde-neuf", { v: "cc" }, el("83,20")); assert.match(feuille(), /il t’est resté 83,20 €/); faire("soldes-ok", {}, el()); assert.equal(M().comptes[0].soldeLe, "2026-10-31"); assert.equal(Etat.B().finApres, 8320); assert.match(ecran(), /il t’est resté 83,20 €.*Ce mois est terminé, bravo\./);
  poser("budget", "2026-10", P6()); faire("soldes", {}); faire("solde-neuf", { v: "cc" }, el("-40")); faire("soldes-ok", {}, el()); assert.match(ecran(), /il t’a manqué 40 €/); assert.doesNotMatch(ecran(), /bravo/);
});
test("12 : un mois rempli après coup garde le solde du début, et ne demande pas celui du 31", () => {
  le(2026, 12, 15); poser("budget", "2026-10", mois("2026-10", { apres: true, genere: +new Date(2026, 11, 14), charges: [L("l", "Loyer", 85000, "passe")] })); assert.match(ecran(), /d’après ce que tu as rempli/); assert.doesNotMatch(ecran(), /bravo|Mettre (?:mes|mon) solde|jamais été notés/);
});

// --- 14 -------------------------------------------------------------------------------------------
const Etapes = await import("../app/js/ecrans/etapes.js"), dicte = (x = {}) => mois("2026-10", { genere: null, etapes: {}, matelas: null, charges: [L("l", "Loyer", 62000, "avenir")], revenus: [L("s", "Salaire", 142000, "avenir", { jour: 28 })], depenses: [P("c", "Courses", 30000), P("r", "Restaurant", 6000)], ...x });
test("14 : ce qui a été dicté se voit tout de suite, et se valide en une fois", () => {
  le(2026, 10, 3); poser("budget", "2026-10", dicte()); const t = ecran(); assert.doesNotMatch(t, /À renseigner/); assert.equal(t.match(/À valider/g).length, 3); assert.match(t, /1 charge · 620 €/); assert.match(t, /\+ 1 420 € à venir/); assert.match(t, /Tout est juste, générer mon mois/); assert.doesNotMatch(t, /Cette étape est prête/, "une seule proposition pour la même chose");
  faire("tout-valider", {}, el()); assert.match(ecran(), /3\/3/); assert.match(ecran(), /Générer mon mois/); assert.deepEqual(M().etapes, { comptes: 1, revenus: 1, charges: 1, depenses: 1 }, "la page des comptes vaut pour le solde et pour ce qui rentre"); assert.doesNotMatch(ecran(), /Valider ce qui est déjà rempli|Tout est juste/); assert.equal(M().partiel, undefined, "le 3, ce sont les dépenses du mois entier");
});
test("14 : jamais une étape vide, incomplète ou douteuse, et « validerRemplies » dit ce qui reste", () => {
  le(2026, 10, 20); poser("epargne", "2026-10", dicte({ charges: [], depenses: [P("c", "Courses", 30000), P("r", "Restaurant", null)], revenus: [L("s", "Salaire", 142000, null)] })); const t = ecran(); assert.match(t, /2 catégories · encore 300 €, 1 budget sans montant À compléter/); assert.match(t, /1 revenu à confirmer À compléter/);
  assert.deepEqual(Etapes.validerRemplies(), { faites: [], restent: [{ etape: "comptes", manque: "1 revenu à confirmer" }, { etape: "charges", manque: "" }, { etape: "depenses", manque: "1 budget sans montant" }, { etape: "matelas", manque: "Choisis ton matelas" }] });
  poser("budget", "2026-10", dicte({ comptes: [{ id: "cc", personne: "p1", nom: "C", solde: null }] })); assert.deepEqual(Etapes.validerRemplies().faites, [], "sans solde, rien"); assert.doesNotMatch(ecran(), /Valider ce qui/);
  poser("budget", "2026-10", dicte({ charges: [L("l", "Loyer", 62000000, "avenir")] })); assert.match(ecran(), /À vérifier/); assert.deepEqual(Etapes.validerRemplies().faites, ["comptes", "depenses"], "un loyer de 620 000 € se regarde d'abord"); assert.match(M().partiel, /^2026-10-20$/, "le 20, ce sont des dépenses de fin de mois");
});

// --- 27 -------------------------------------------------------------------------------------------
// Relevé du 12 janvier 2027 : 139,59 € de courses déjà dans le solde de 2 571,41 €.
const JAN = (x = {}) => ({ ...mois("2026-10"), cle: "2027-01", genere: null, etapes: { comptes: 1, charges: 1 }, matelas: 20000, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 257141 }], charges: [L("i", "Internet", 2499, "avenir"), L("t", "Téléphone", 1999, "avenir")], revenus: [L("f", "CAF", 14852, "avenir")], depenses: [P("c", "Courses", 13959, [{ montant: 10000, inclus: true }, { montant: 3959, inclus: true }]), P("r", "Restaurant", null)], ...x });
test("27 : « encore 100 € d'ici le 31 » laisse 100 € à sortir, en plus de ce qui est déjà payé", async () => {
  for (const [v, fin] of [["100", 257495], ["300", 237495]]) {
    le(2027, 1, 12); poser("epargne", "2027-01", JAN()); nav.page = "etape"; nav.p = { v: "depenses" }; assert.match(net(Etapes.etape()), /Total d’ici le 31 0 €/, "ce qui est déjà payé n'est pas « d'ici le 31 »"); assert.match(net(Etapes.etape()), /déjà 139,59 € dépensés/);
    faire("ligne-montant", { l: "depenses", v: "c" }, el(v)); assert.match(net(Etapes.etape()), new RegExp(`Total d’ici le 31 ${v} €`)); faire("depenses-zero", {}); faire("valider-etape", {}, el()); assert.match(M().partiel, /^2027-01-12$/); M().etapes = { ...OK }; M().genere = Date.now();
    nav.page = "mois"; nav.p = {}; assert.equal(Etat.B().finApres, fin, `${v} €`); assert.equal(Etat.B().resteBudgets, +v * 100); assert.doesNotMatch(ecran(), /de trop/); await new Promise((f) => setTimeout(f, 480)); // le temps du petit « OK »
  }
});
test("27 : la fiche d'un poste dit la même chose, et avant le 9 on parle du mois entier", () => {
  le(2027, 1, 12); poser("budget", "2027-01", JAN()); faire("ligne-ouvrir", { l: "depenses", v: "c" }); assert.match(feuille(), /Montant d’ici le 31/); faire("f-montant", {}, el("80")); faire("f-ok", {}, el()); assert.equal(M().depenses[0].budget, 13959 + 8000);
  faire("ligne-ouvrir", { l: "depenses", v: "c" }); assert.match(brut(), /value="80"/); le(2027, 1, 5); poser("budget", "2027-01", JAN()); faire("ligne-montant", { l: "depenses", v: "c" }, el("400")); assert.equal(M().depenses[0].budget, 40000);
});
test("27 : payé depuis plusieurs comptes, le reste de chacun est juste, et la frappe garde le partage", () => {
  le(2027, 1, 12); const d = { ...P("c", "Courses", 50000, [{ montant: 14000, inclus: true, compte: "cc" }, { montant: 1000, inclus: true, compte: "cb" }]), comptes: ["cc", "cb"], parts: { cc: 40000, cb: 10000 } }, C = [{ id: "cc", personne: "p1", nom: "A", solde: 100000 }, { id: "cb", personne: "p1", nom: "B", solde: 50000 }];
  poser("budget", "2027-01", JAN({ comptes: C, charges: [], revenus: [], depenses: [d] })); for (const t of ["7", "70", "700"]) faire("ligne-montant", { l: "depenses", v: "c" }, el(t)); const x = M().depenses[0]; assert.equal(x.budget, 85000); assert.deepEqual([Budget.resteDe(x, "cc"), Budget.resteDe(x, "cb")], [52000, 18000], "26 pour 9, comme avant");
  assert.deepEqual(Etat.B().parCompte.map((c) => c.fin), [48000, 32000]); faire("ligne-montant", { l: "depenses", v: "c", ou: "cb" }, el("50")); assert.deepEqual([Budget.resteDe(M().depenses[0], "cc"), Budget.resteDe(M().depenses[0], "cb")], [52000, 5000]); assert.equal(Etat.B().resteBudgets, 57000);
  const y = Budget.partagerReste({ ...P("c", "Courses", 24000, [{ montant: 14000, inclus: true }]) }, ["cc", "cb"]); assert.deepEqual([Budget.resteDe(y), Budget.resteDe(y, "cc"), Budget.resteDe(y, "cb")], [10000, 5000, 5000], "on partage ce qui reste, pas ce qui est payé");
});

// --- 25 -------------------------------------------------------------------------------------------
const A = (id, classe, nom, o) => ({ id, classe, nom, valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ops: [], ...o });
const BIENS = () => [A("b", "compte-courant", "Banque Soleil", { valeur: 487000, maj: "2026-10-02" }), A("k1", "credit-immo", "Crédit maison", { valeur: 15000000, mensualite: 78000 }), A("k2", "credit-immo", "Crédit studio", { valeur: 8000000, mensualite: 54000 }), A("i", "locatif", "Studio", { valeur: 11000000, ops: [{ id: "o1", d: "2026-08-04", t: "revenu", montant: 60000 }, { id: "o2", d: "2026-10-01", t: "revenu", montant: 62000 }] })];
const neuve = (x = {}) => mois("2026-10", { genere: null, etapes: {}, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: null }], ...x });
test("25 : solde, crédits et loyer connus dans Patrimoine se reprennent d'un geste, à vérifier, et ça s'annule", () => {
  le(2026, 10, 3); poser("patrimoine", "2026-10", neuve()); E().actifs = BIENS(); const t = ecran(); assert.match(t, /Reprendre un solde, 2 mensualités et un loyer de ton patrimoine/); assert.match(t, /Banque Soleil 4 870 € \(vu le 2 oct\.\), Crédit maison 780 €, Crédit studio 540 €, Loyer perçu 620 € \(reçu le 1er oct\.\)/);
  assert.equal(M().charges.length, 0, "rien n'est repris en silence"); faire("reprendre", {}); assert.deepEqual(M().comptes.map((c) => [c.nom, c.solde, c.soldeLe]), [["Banque Soleil", 487000, "2026-10-02"]]); assert.deepEqual(M().charges.map((c) => [c.nom, c.montant, c.etat, c.jour]), [["Crédit maison", 78000, "avenir", undefined], ["Crédit studio", 54000, "avenir", undefined]]);
  assert.deepEqual(M().revenus.map((r) => [r.nom, r.montant, r.etat, r.jour]), [["Loyer perçu", 62000, null, undefined]]); assert.deepEqual(M().etapes, {}, "la personne valide elle-même"); assert.doesNotMatch(ecran(), /Reprendre/); assert.match(ui.bulleVue(), /bulle-annuler/);
});
test("25 : chaque étape propose sa part, et ce qui est déjà là n'est pas proposé deux fois", () => {
  le(2026, 10, 3); poser("patrimoine", "2026-10", neuve()); E().actifs = BIENS(); nav.p = { v: "charges" }; nav.page = "etape"; assert.match(net(Etapes.etape()), /Reprendre 2 mensualités/); faire("reprendre", { v: "charges" }); assert.equal(M().charges.length, 2); assert.equal(M().comptes[0].solde, null);
  const voir = (x) => { poser("patrimoine", "2026-10", neuve(x)); E().actifs = BIENS(); return Etapes.duPatrimoine(); }, noms = (l) => l.map(({ x }) => x.nom);
  assert.deepEqual(noms(voir({ charges: [L("z", "Crédit immobilier", 78000, "avenir")] }).charges), ["Crédit studio"]); assert.deepEqual(voir({ charges: [L("z", "Crédit immobilier", 132000, "avenir")] }).charges, [], "les deux en une ligne");
  assert.deepEqual(noms(voir({ charges: [L("z", "Loyer", 78000, "avenir")] }).charges), ["Crédit maison", "Crédit studio"], "un loyer du même montant n'est pas un crédit"); const v = voir({ charges: [L("z", "Crédit immobilier", null, "avenir")] }).charges; assert.equal(v.length, 2); assert.equal(v.find((x) => x.y).y.id, "z", "la ligne vide se remplit");
  assert.deepEqual(voir({ revenus: [L("q", "Loyer studio", 65000, "avenir")] }).revenus, []); assert.deepEqual(voir({ comptes: [{ id: "cc", personne: "p1", nom: "Autre", solde: 1 }] }).comptes, [], "solde déjà écrit");
});
test("25 : ni ailleurs que dans Patrimoine, ni une fois généré, ni avec un loyer ancien ou un crédit fini", () => {
  le(2026, 10, 3); const vide = { comptes: [], charges: [], revenus: [] }; for (const p of ["budget", "epargne"]) { poser(p, "2026-10", neuve()); E().actifs = BIENS(); assert.deepEqual(Etapes.duPatrimoine(), vide, p); assert.doesNotMatch(ecran(), /Reprendre|patrimoine/i); }
  poser("patrimoine", "2026-10", mois("2026-10")); E().actifs = BIENS(); assert.deepEqual(Etapes.duPatrimoine(), vide); poser("patrimoine", "2026-11", { ...neuve(), cle: "2026-11" }); E().actifs = BIENS(); assert.deepEqual(Etapes.duPatrimoine().comptes, [], "le solde d'aujourd'hui n'est pas celui de novembre");
  poser("patrimoine", "2026-10", neuve()); E().actifs = BIENS().map((a) => (a.id === "k1" ? { ...a, valeur: 0 } : a.id === "i" ? { ...a, ops: [a.ops[0], { id: "o3", d: null, t: "revenu", montant: 5 }] } : a)); le(2026, 11, 25); E().mois["2026-11"] = { ...neuve(), cle: "2026-11" }; E().courant = "2026-11"; const R = Etapes.duPatrimoine(); assert.deepEqual(R.charges.map(({ x }) => x.nom), ["Crédit studio"]); assert.deepEqual(R.revenus, []);
});

// --- 15 et 16 -------------------------------------------------------------------------------------
test("15 : « Tout effacer » et la fiche sur les données ne parlent pas de patrimoine dans Mon budget", async () => {
  await import("../app/js/ecrans/plus.js"); const { FAQ } = await import("../app/js/contenu/faq.js"); le(2026, 10, 3); poser("budget", "2026-10", mois("2026-10")); faire("effacer", {}); assert.match(feuille(), /Tout ce que tu as noté, tes réglages/); assert.doesNotMatch(feuille(), /patrimoine|[ée]pargn/i);
  poser("patrimoine", "2026-10", mois("2026-10")); faire("effacer", {}); assert.match(feuille(), /ton patrimoine/); const f = FAQ.find((x) => /données sont-elles en sécurité/.test(x.q)); assert.doesNotMatch(f.r, /patrimoine|[ée]pargn/i);
});
test("16 : la première saisie des charges n'est pas « en moins sur un an »", async () => {
  const { bouge, phrase } = await import("../app/js/ecrans/bouge.js"), { comparer } = await import("../app/js/calculs/effets.js"); le(2026, 10, 3); poser("budget", "2026-10", mois("2026-10", { genere: null, etapes: {} }));
  const voir = (f) => net(bouge(comparer(E(), f).lignes)), k = (F) => F.mois["2026-10"]; assert.match(voir((F) => { k(F).charges = [L("l", "Loyer", 25000, "avenir"), L("m", "Mutuelle", 5106, "avenir")]; }), /Tes charges sur un an 3 612,72 €/); assert.match(voir((F) => { k(F).revenus = [L("s", "Salaire", 142000, "avenir")]; }), /Tes revenus du mois/); assert.doesNotMatch(voir((F) => { k(F).revenus = [L("s", "Salaire", 142000, "avenir")]; }), /sur un an/);
  const deux = (F) => { k(F).charges = [L("l", "Loyer", 25000, "avenir")]; k(F).revenus = [L("s", "Salaire", 142000, "avenir")]; }; assert.doesNotMatch(voir(deux), /sur un an/); assert.doesNotMatch(phrase("Noté", comparer(E(), deux).lignes), /sur un an/);
  M().charges = [L("l", "Loyer", 25000, "avenir")]; assert.match(voir((F) => { k(F).charges = [...k(F).charges, L("n", "Streaming", 1000, "avenir")]; }), /En moins sur un an 120 €/, "un ajout ensuite pèse bien en moins");
});

// --- 21 -------------------------------------------------------------------------------------------
const CINQ = [["cj", "p3", "Compte joint"], ["a1", "p1", "Banque Soleil"], ["a2", "p1", "Carte Lune"], ["t1", "p2", "Banque Rivière"], ["t2", "p2", "Carte Vent"]].map(([id, personne, nom]) => ({ id, personne, nom, solde: 100000 }));
const couple = (d = []) => { poser("budget", "2026-10", mois("2026-10", { comptes: CINQ, depenses: [{ ...P("c", "Courses", 40000), compte: "cj" }, { ...P("r", "Restaurant", 9000), compte: "a1" }, ...d] })); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }, { id: "p3", nom: "Commun", couleur: 5, commun: true }]; };
test("21 : n'importe lequel des comptes peut avoir payé, celui du poste est proposé d'abord", () => {
  le(2026, 10, 12); couple(); faire("op-neuve", { v: "c" }); assert.deepEqual([...brut().matchAll(/data-a="op-compte" data-v="(\w+)" aria-pressed="(\w+)"/g)].map((x) => x[1] + x[2]), ["cjtrue", "a1false", "a2false", "t1false", "t2false"]);
  faire("op-montant", {}, el("32")); faire("op-compte", { v: "t2" }); faire("op-ok", {}, el()); const o = M().depenses[0].ops[0]; assert.equal(o.compte, "t2"); const fin = Object.fromEntries(Etat.B().parCompte.map((c) => [c.id, c.fin])); assert.equal(fin.t2, 100000 - 3200); assert.equal(fin.cj, 100000 - 36800, "le reste du budget sort toujours du compte joint");
  faire("op-neuve", { v: "c" }); assert.match(brut(), /data-v="cj" aria-pressed="true"/, "une exception ne devient pas la règle"); faire("op-env", { v: "r" }); assert.match(brut(), /data-v="a1" aria-pressed="true"/, "sans choix fait, le compte suit le poste"); faire("op-compte", { v: "t1" }); faire("op-env", { v: "c" }); assert.match(brut(), /data-v="t1" aria-pressed="true"/, "un choix fait est gardé");
  couple([{ ...P("e", "Essence", 9000), compte: "a1", comptes: ["a1", "a2", "t1"], parts: { a1: 3000, a2: 3000, t1: 3000 } }]); faire("op-neuve", { v: "e" }); assert.equal(brut().match(/data-a="op-compte"/g).length, 5); poser("budget", "2026-10", mois("2026-10", { depenses: [P("c", "Courses", 100)] })); faire("op-neuve", { v: "c" }); assert.doesNotMatch(feuille(), /Quel compte a payé/, "un seul compte : pas de question");
});

// --- 44 -------------------------------------------------------------------------------------------
const DEC = () => { le(2026, 12, 20); poser("budget", "2026-12", mois("2026-11", { depenses: [P("c", "Courses", 40000)], comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 100000, soldeLe: "2026-11-02" }] }), mois("2026-12", { depenses: [P("c", "Courses", 40000, [{ montant: 3200, date: "2026-12-10", note: "marché" }])] })); };
const dater = (date) => { DEC(); faire("op-ouvrir", { v: "c0", e: "c" }); faire("op-date", {}, el(date)); faire("op-ok", {}, el()); }, ops = (k) => E().mois[k].depenses.flatMap((d) => d.ops.map((o) => [o.date, o.montant]));
test("44 : une date impossible ou loin de tout mois est refusée, et rien ne change ; un jour à venir du mois se garde", () => {
  for (const [d, mot] of [["9999-12-31", /n’existe pas/], ["0001-01-01", /n’existe pas/], ["2027-01-05", /Janvier 2027 n’est pas encore prêt/], ["2026-02-30", /n’existe pas/], ["", /n’existe pas/], ["2025-02-28", /Février 2025 n’est pas dans tes mois/]]) { dater(d); assert.match(propres(ui.bulleVue()), mot, d); assert.deepEqual(ops("2026-12"), [["2026-12-10", 3200]], d); assert.equal(nav.feuilles.at(-1).cle, "op"); }
  assert.equal(Budget.moisDeDate("2024-02-29", "2026-12-20"), "2024-02"); dater("2026-12-05"); assert.deepEqual(ops("2026-12"), [["2026-12-05", 3200]]); dater("2026-12-21"); assert.deepEqual(ops("2026-12"), [["2026-12-21", 3200]]);
});
test("44 : une date d'un autre mois pose la question, et la dépense va où la personne le dit", () => {
  dater("2026-11-03"); assert.match(feuille(), /Dans quel mois la compter/); assert.match(feuille(), /du 3 nov\., et tu regardes décembre/); assert.match(feuille(), /En novembre En décembre, le mois affiché Changer la date/); assert.deepEqual(ops("2026-12"), [["2026-12-10", 3200]], "rien avant la réponse");
  faire("op-ranger", { v: "2026-11" }, el()); assert.deepEqual([ops("2026-12"), ops("2026-11")], [[], [["2026-11-03", 3200]]]); assert.match(propres(ui.bulleVue()), /comptée en novembre/); assert.equal(E().courant, "2026-12"); dater("2026-11-03"); faire("op-ranger", { v: "2026-12" }, el()); assert.deepEqual([ops("2026-12"), ops("2026-11")], [[["2026-11-03", 3200]], []]);
  faire("op-ouvrir", { v: "c0", e: "c" }); faire("op-montant", {}, el("40")); faire("op-ok", {}, el()); assert.deepEqual(ops("2026-12"), [["2026-11-03", 4000]], "une ancienne dépense se corrige sans nouvelle question");
});
test("44 et 3 : noter une dépense en regardant un autre mois demande lequel, une seule fois", () => {
  le(2026, 10, 30); const deux = () => poser("budget", "2026-11", mois("2026-10", { depenses: [P("c", "Courses", 40000)] }), mois("2026-11", { depenses: [P("c", "Courses", 40000)] })), noter = (v) => { faire("op-neuve", { v: "c" }); faire("op-montant", {}, el(v)); faire("op-ok", {}, el()); };
  deux(); noter("12"); assert.match(feuille(), /En octobre En novembre, le mois affiché/); faire("op-ranger", { v: "2026-10" }, el()); assert.deepEqual([ops("2026-10"), ops("2026-11")], [[["2026-10-30", 1200]], []]); noter("8"); faire("op-ranger", { v: "2026-11" }, el()); noter("5"); assert.deepEqual(ops("2026-11"), [["2026-10-30", 800], ["2026-10-30", 500]]);
  E().courant = "2026-10"; noter("3"); assert.equal(ops("2026-10").length, 2, "dans le mois en cours, aucune question");
});
test("44 : dans l'autre mois, le poste est retrouvé ou créé, et un solde plus récent contient déjà la dépense", () => {
  const n = mois("2026-10", { depenses: [P("x", "COURSES", 100)], comptes: [{ id: "cc", nom: "C", solde: 5, soldeLe: "2026-10-20" }] }), op = { id: "o", montant: 700, note: "", compte: "cc" }, f = (date, poste = P("c", "Courses", 40000), fini) => Budget.noterAilleurs(n, poste, { ...op, date, inclus: true }, fini).depenses;
  assert.deepEqual(f("2026-10-19")[0].ops, [{ id: "o", montant: 700, note: "", date: "2026-10-19", inclus: true }]); assert.equal(f("2026-10-20")[0].ops[0].inclus, undefined); assert.equal(f("2026-10-20", undefined, true)[0].ops[0].inclus, true); const y = f("2026-10-25", P("z", "Loisirs", 9000, [5]))[1]; assert.deepEqual([y.id, y.budget, y.ops.length, y.compte], ["z", 0, 1, "cc"]);
});
test.after(() => ui.taire());
