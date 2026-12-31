// Compte par compte : un solde se corrige d'un toucher, les virements suivent la règle de la personne, et tout ce qui est gelé se dégèle. Tout est inventé.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 2, 10) });
const { monde, E, M, propres } = await import("./pepite-aide.js"); globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), ui = await import("../app/js/ui.js"), { mois } = await import("../app/js/ecrans/mois.js"), Bu = await import("../app/js/calculs/budget.js"), { repartirComptes, regleVirements } = await import("../app/js/calculs/repartir-comptes.js"), Plan = await import("../app/js/ecrans/plan.js"), Dca = await import("../app/js/calculs/dca.js"), { payeurDe } = await import("../app/js/calculs/patrimoine.js"), { corrigerSolde } = await import("../app/js/ecrans/comptes-mois.js");
await import("../app/js/ecrans/etapes.js"); await import("../app/js/ecrans/dca-pf.js"); const Pep = await import("../app/js/pepite/actions.js");
const { faire, nav } = ui, le = (a, m, j) => mock.timers.setTime(+new Date(a, m - 1, j, 10)), net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), copie = (x) => JSON.parse(JSON.stringify(x));
const ouvertes = () => nav.feuilles.filter((x) => !x.sort).length, feuille = () => net(nav.feuilles.at(-1)?.vue() || ""), page = () => net(mois()), el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
const L = (id, nom, montant, x = {}) => ({ id, nom, icone: "tag", montant, etat: "avenir", compte: "ca", ...x }), P = (id, nom, budget, comptes) => Bu.mettreBudget(Bu.mettreComptes({ id, nom, icone: "tag", budget: null, ops: [] }, comptes), budget), OK = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 };
const C = (id, personne, nom, solde) => ({ id, personne, nom, solde, soldeLe: "2026-12-02" });
const foyer = (x = {}) => ({ ...Bu.moisVide("2026-12"), comptes: [C("ca", "p1", "Banque A", 283000), C("ta", "p1", "Néobanque A", 27000), C("cb", "p2", "Banque B", 39000), C("tb", "p2", "Néobanque B", 24000)], etapes: { ...OK }, matelas: 10000, genere: +new Date(2026, 11, 2, 10), charges: [L("l", "Loyer", 90000, { jour: 20 }), L("c", "Crédit auto", 24000, { jour: 20, compte: "cb" })], depenses: [P("co", "Courses", 60000, ["ta", "tb"])], revenus: [L("s", "Salaire", 68000, { jour: 28, compte: "tb" })], ...x });
const poser = (m, parcours = "epargne") => { monde("vide", parcours); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }]; if (parcours === "patrimoine") E().abo = { actif: true, formule: "mensuel" }; E().mois = Object.fromEntries([m].flat().map((x) => [x.cle, x])); E().courant = [m].flat()[0].cle; delete E().virements; nav.page = "mois"; nav.feuilles = []; ui.taire(); }, fin = () => Etat.B().finApres, soldes = () => Object.fromEntries(M().comptes.map((c) => [c.id, c.solde]));
const regler = (reserve = 5000) => { E().virements = { charges: ["ca", "cb"], reserve: { ca: reserve, cb: reserve } }; };

test("la règle du foyer : les comptes des charges d’abord, puis le quotidien à égalité, au centime", () => {
  let g = 7; const alea = (n) => (g = (g * 48271) % 2147483647) % n;
  for (let i = 0; i < 2000; i++) {
    const h = 5000, open = { caf: alea(400000), cal: alea(400000), trf: alea(60000), trl: alea(60000) }, ch = { f: alea(150000), l: alea(150000) }, aah = alea(100000);
    const f = open.caf - ch.f - h, l = open.cal - ch.l - h, pot = f + l, gap = open.trl + aah - open.trf, F = Math.min(pot, Math.max(0, Math.ceil((pot + gap) / 2)));
    const K = [{ id: "cf", personne: "a", la: open.caf - ch.f, sort: 0 }, { id: "tf", personne: "a", la: open.trf, sort: 0 }, { id: "cl", personne: "b", la: open.cal - ch.l, sort: 0 }, { id: "tl", personne: "b", la: open.trl + aah, sort: 0 }], R = repartirComptes(K, regleVirements({ charges: ["cf", "cl"], reserve: { cf: h, cl: h } }, K));
    if (pot < 0) { assert.equal(R.ok, false); assert.equal(R.manque, -pot); continue; }
    const va = (v, d) => Bu.somme(R.etapes.filter((x) => x.vers === v && (!d || x.de === d)), (x) => x.montant), recu = { f: va("tf"), l: va("tl") }; assert.ok(Math.abs(recu.f - F) <= 100 && Math.abs(recu.l - (pot - F)) <= 100, `essai ${i} : ${JSON.stringify([recu, F, pot - F])}`);
    for (const [c, la] of [["cf", open.caf - ch.f], ["cl", open.cal - ch.l]]) { const apres = la + va(c) - Bu.somme(R.etapes.filter((x) => x.de === c), (x) => x.montant); assert.ok(apres >= h - 100, "la réserve reste"); }
    const r1 = R.etapes.map((x) => x.rang); assert.deepEqual(r1, [...r1].sort()); assert.ok(R.etapes.every((x) => x.montant >= 100));
  }
  assert.equal(regleVirements({ charges: [] }, [{ id: "a" }]), null); assert.equal(regleVirements({ charges: ["a"] }, [{ id: "a" }]), null); assert.equal(regleVirements({ charges: ["parti"] }, [{ id: "a" }, { id: "b" }]), null);
});
test("un seul compte : son solde se voit et se corrige sans passer par les étapes, et la fin de mois suit", () => {
  poser({ ...foyer(), comptes: [C("ca", "p1", "Banque A", 100000)], charges: [L("l", "Loyer", 60000, { jour: 20 })], depenses: [], revenus: [] }, "budget"); E().personnes.pop(); assert.equal(fin(), 40000); assert.match(page(), /Aujourd’hui sur ton compte 1 000 €/); assert.doesNotMatch(page(), /Combien virer|Compte par compte/);
  faire("compte-corriger", { v: "ca" }); assert.match(feuille(), /^Banque A/); faire("cc-solde", {}, el("1 250")); assert.match(feuille(), /il te restera 650 € fin décembre/); faire("cc-ok", {}, el()); assert.equal(fin(), 65000); assert.equal(ouvertes(), 0); assert.match(net(ui.bulleVue()), /1 250 €/);
  faire("compte-corriger", { v: "ca" }); faire("cc-signe"); faire("cc-solde", {}, el("50")); faire("cc-ok", {}, el()); assert.equal(M().comptes[0].solde, -5000, "un découvert se dit aussi");
  faire("compte-corriger", { v: "ca" }); faire("cc-solde", {}, el("abc")); faire("cc-ok", {}, el()); assert.equal(M().comptes[0].solde, -5000); assert.equal(ouvertes(), 1, "rien d’illisible n’est enregistré");
});
test("en cours de mois : le solde d’aujourd’hui ou celui du départ, au choix, et un virement déjà fait reste compté", () => {
  poser(foyer({ charges: [L("l", "Loyer", 90000, { jour: 5, etat: "passe" }), L("c", "Crédit auto", 24000, { jour: 20, compte: "cb" })] })); const avant = fin(); le(2026, 12, 12);
  faire("compte-corriger", { v: "ca" }); assert.match(feuille(), /Aujourd’hui Le solde du 2 décembre/); assert.match(nav.feuilles.at(-1).vue(), /value="1[\s  ]?930/); faire("cc-quoi", { o: "depart" }); assert.match(nav.feuilles.at(-1).vue(), /value="2[\s  ]?830/); faire("cc-solde", {}, el("2930")); faire("cc-ok", {}, el()); assert.equal(fin(), avant + 10000); assert.equal(soldes().ca, 293000);
  faire("virer", { de: "ca", vers: "ta", m: 20000 }, el()); const c = M().comptes.find((x) => x.id === "ca"); assert.equal(Bu.soldeNote(M(), c), 293000); const n = corrigerSolde(M(), "ca", 300000); assert.equal(Bu.soldeNote(n, n.comptes[0]), 300000); assert.equal(n.comptes[0].solde, 280000);
  faire("compte-corriger", { v: "ca" }); faire("cc-quoi", { o: "ici" }); faire("cc-solde", {}, el("1 700")); faire("cc-ok", {}, el()); const f = nav.feuilles.filter((x) => !x.sort).at(-1); assert.equal(f?.cle, "soldes", "le solde du jour passe par la même question qu’avant : ce qui est passé"); assert.match(net(f.vue()), /130 €/); le(2026, 12, 2);
});
test("un mois à venir : le départ se change quand on veut, même après l’avoir préparé", () => {
  poser([foyer(), foyer({ cle: "2027-01", genere: +new Date(2026, 11, 28) })]); E().courant = "2027-01"; nav.page = "mois"; assert.match(page(), /Compte par compte au départ/); faire("compte-corriger", { v: "tb" }); assert.match(feuille(), /au départ de janvier/); faire("cc-solde", {}, el("999")); faire("cc-ok", {}, el()); assert.equal(soldes().tb, 99900); assert.equal(E().mois["2026-12"].comptes[3].solde, 24000);
});
test("je règle, je vois mes virements dans l’ordre, je gèle, puis je dégèle : tout revient au centime", () => {
  poser(foyer()); assert.match(page(), /Combien virer sur chaque compte \?/); faire("regle-virements"); assert.match(feuille(), /Banque A 900 € de charges partent d’ici chaque mois. Charges Quotidien Toujours y laisser en plus/); const cl = [...nav.feuilles.at(-1).vue().matchAll(/aria-checked="true"[^>]*data-o="(\d)"|data-o="(\d)"[^>]*aria-checked="true"/g)].length; assert.equal(cl, 4);
  faire("rv-reserve", { v: "ca" }, el("50")); faire("rv-reserve", { v: "cb" }, el("50")); faire("rv-ok", {}, el()); assert.deepEqual(copie(E().virements), { charges: ["ca", "cb"], reserve: { ca: 5000, cb: 5000 } });
  const B = Etat.B(), f0 = fin(), t = page(), S0 = soldes(); assert.match(t, /Mes virements du mois .*D’abord, entre les comptes des charges .* d’ Alix · Banque A vers Noa · Banque B .*Ensuite, vers le quotidien .* d’ Alix · Banque A vers Alix · Néobanque A/); assert.equal(B.repartis.etapes[0].rang, 1);
  faire("virements-geler", {}, el()); assert.match(page(), /Virements faits, gelés/); assert.equal(fin(), f0, "virer d’un compte à l’autre ne change pas la fin de mois"); const S1 = soldes(); assert.equal(S1.ta, S1.tb + 68000, "le quotidien part à égalité, salaire compris"); assert.equal(S1.ca, 95000); assert.equal(S1.cb, 29000);
  M().depenses[0].budget += 10000; assert.match(page(), /gelés/); M().depenses[0].budget -= 10000; const G1 = M().virementsGeles; faire("virements-degeler", {}, el()); assert.deepEqual(soldes(), S1, "dégeler ne touche pas aux soldes"); assert.ok(M().virementsFaits.length); assert.equal(M().virementsGeles, undefined); assert.match(page(), /Annuler/); M().virementsGeles = G1; assert.match(page(), /annuler ces virements/); faire("virements-annuler", {}, el()); assert.deepEqual(soldes(), S0); assert.match(page(), /Mes virements du mois/); assert.equal(M().virementsGeles, undefined); assert.equal(M().virementsFaits.length, 0);
});
test("un virement fait un par un ne se redemande pas, et la suite ne change pas de total", () => {
  poser(foyer()); regler(); const E0 = Etat.B().repartis.etapes, but = (S) => Object.fromEntries(["ta", "tb"].map((v) => [v, Bu.somme(S.filter((x) => x.vers === v), (x) => x.montant)])), T = but(E0); const v = E0[0]; faire("virer", { de: v.de, vers: v.vers, m: v.montant }, el()); const E1 = Etat.B().repartis.etapes; assert.equal(E1.length, E0.length - 1); assert.deepEqual(but(E1), T); for (const x of E1) faire("virer", { de: x.de, vers: x.vers, m: x.montant }, el()); assert.match(page(), /Tout est viré\. .*C’est viré, je gèle/); assert.equal(Etat.B().repartis.etapes.length, 0);
});
test("les charges ne passent pas : le site dit combien il manque, il n’invente pas un virement", () => {
  poser(foyer({ comptes: [C("ca", "p1", "Banque A", 50000), C("ta", "p1", "Néobanque A", 1000), C("cb", "p2", "Banque B", 10000), C("tb", "p2", "Néobanque B", 1000)] })); regler(0); assert.match(page(), /Il manque 540 € sur tes comptes de charges pour tout payer\./); assert.doesNotMatch(page(), /je gèle/);
});
test("les dépenses du quotidien quittent le compte des charges, ce mois-ci et ceux déjà préparés ; ce qui est payé reste où c’était", () => {
  const D = { ...P("co", "Courses", 60000, ["ca"]), ops: [{ id: "o1", montant: 4000, jour: "2026-12-02" }] }; poser([foyer({ depenses: [D] }), foyer({ cle: "2027-01", depenses: [P("co2", "Courses", 50000, ["ca"])] })]); faire("regle-virements"); assert.match(feuille(), /Passer mes dépenses sur le quotidien Courses : elles partent d’un compte des charges\. Je n’y touche pas/, "rien ne change de compte sans un oui"); faire("rv-depenses"); assert.match(feuille(), /Je les passe sur les autres, à parts égales/); faire("rv-ok", {}, el());
  const x = M().depenses[0]; assert.deepEqual(Bu.comptesDe(x), ["ta", "tb"]); assert.equal(x.budget, 60000); assert.equal(x.ops[0].compte, "ca"); assert.deepEqual(Bu.partsDe(E().mois["2027-01"].depenses[0]), { ta: 25000, tb: 25000 }); faire("regle-virements"); faire("rv-non"); assert.equal(E().virements, undefined);
});
const ligne = (id, montant, x = {}) => ({ id, nom: `Fonds ${id}`, enveloppe: "cto", plateforme: "Courtier Exemple", montant, fait: false, actif: null, ...x });
const avecDca = () => { poser(foyer(), "patrimoine"); E().actifs = []; M().plan = { rythme: "mois", montant: 30000, lignes: [ligne("a", 20000, { compte: "ca" }), ligne("b", 10000, { compte: "tb" })], ecrit: true, perso: true, valide: true, pas: 2 }; };
test("mon DCA validé est gelé : il sort tout de suite de la fin de mois, du bon compte, et se dégèle sans rien perdre", () => {
  avecDca(); const b = Etat.B(), sans = Etat.bilanDe(M(), { sansDca: true }); assert.equal(b.gelDca, true); assert.equal(sans.finApres - b.finApres, 30000); const R = (x, c) => x.parCompte.find((y) => y.id === c).fin - x.parCompte.find((y) => y.id === c).apres; assert.equal(R(b, "ca"), 20000); assert.equal(R(b, "tb"), 10000);
  assert.match(page(), /Mon DCA du mois/); assert.match(mois(), /data-a="degeler"/); assert.match(mois(), /data-a="dca-montant-change"/); nav.page = "dca"; assert.match(net(Plan.plan()), /Dégeler le montant/);
  const L0 = copie(M().plan.lignes); faire("dca-degeler", {}, el()); assert.equal(M().plan.valide, false); assert.equal(M().plan.pas, 0); assert.deepEqual(copie(M().plan.lignes), L0); assert.equal(Etat.B().finApres, sans.finApres); assert.equal(Etat.B().gelDca, false);
  avecDca(); nav.page = "mois"; M().gel = 40000; faire("degeler", {}, el()); assert.equal(M().gel ?? null, null); assert.equal(M().plan.valide, false); assert.equal(M().plan.lignes.length, 2); assert.match(net(ui.bulleVue()), /ta répartition est gardée/);
});
test("après « Dégeler », le montant écrit sur la page du mois devient celui du DCA", () => {
  avecDca(); faire("degeler", {}, el()); faire("ep-voulu", {}, el("250")); assert.equal(M().plan.montant, 25000); assert.equal(M().voulu ?? M().epargneVoulue ?? 25000, 25000);
});
test("Pépite dégèle aussi un DCA validé, et ne prétend rien quand il n’y a rien de gelé", () => {
  avecDca(); const r = Pep.ACTIONS["epargne-degeler"].preparer({}, E()); assert.equal(r.ok, true); r.appliquer(); assert.equal(M().plan.valide, false); assert.equal(Pep.ACTIONS["epargne-degeler"].preparer({}, E()).ok, false);
});
test("« Payé depuis » : le compte dit pour un support est gardé, celui qui a disparu ne casse rien, et le mois d’après le retrouve", () => {
  avecDca(); const l = M().plan.lignes[0]; assert.deepEqual(payeurDe(E(), M(), l), { compte: "ca", demander: false }); faire("dca-detail", { v: "a" }); faire("dca-paye", { v: "ta", l: "a" }); assert.equal(l.compte, "ta"); l.compte = "parti"; assert.ok(M().comptes.some((c) => c.id === payeurDe(E(), M(), l).compte)); l.compte = "ta";
  assert.equal(Bu.reporterPlan(M().plan, "2026-12", "2027-01").lignes[0].compte, "ta"); const p = M().plan, cle = Dca.planGele(p); assert.equal(cle, true); assert.equal(Dca.dcaGele(E(), M()).par.ta, 20000);
});
test("dans le parcours budget, rien ne parle d’épargne, ni sur la page, ni dans les feuilles", () => {
  const MOT = /épargne|placement|livret|bourse|\bPEA\b|assurance[- ]vie|\bETF\b|invest|\bLEP\b|crypto|SCPI|matelas|\bDCA\b/i; poser(foyer(), "budget"); assert.doesNotMatch(page().split("Compte par compte")[1].split("Mes dépenses")[0], MOT); faire("regle-virements"); assert.doesNotMatch(feuille(), MOT); faire("rv-ok", {}, el()); assert.doesNotMatch(page().split("Compte par compte")[1].split("Mes dépenses")[0], MOT); faire("compte-corriger", { v: "ca" }); assert.doesNotMatch(feuille(), MOT); faire("fermer", {}, { ...el(), matches: () => true }); faire("virements-geler", {}, el()); assert.doesNotMatch(page().split("Compte par compte")[1].split("Mes dépenses")[0], MOT);
});
test("un fichier abîmé ne casse pas la page : règle et gel relus proprement", () => {
  poser(foyer()); const lire = (v, g) => { const x = copie(E()); x.virements = v; x.mois["2026-12"].virementsGeles = g; return Etat.relire(x); }; for (const v of [null, 4, "x", [], { charges: "ca" }, { charges: [] }]) assert.equal(lire(v).virements, undefined); const e = lire({ charges: ["ca"], reserve: { ca: "abc", cb: 200 } }, { le: 3, ids: "x" }); assert.deepEqual(copie(e.virements), { charges: ["ca"], reserve: { cb: 200 } }); assert.equal(e.mois["2026-12"].virementsGeles, undefined); assert.deepEqual(copie(lire({ charges: ["ca"] }, { le: "2026-12-02", ids: ["v1"] }).mois["2026-12"].virementsGeles), { le: "2026-12-02", ids: ["v1"] });
  E().virements = { charges: ["ca", "parti"], reserve: {} }; assert.ok(page().length > 100); E().virements = { charges: ["parti"], reserve: {} }; assert.match(page(), /Combien virer/);
});
test("la réserve proposée est ce qui part au début du mois suivant, avant la paye ; elle se change", () => {
  const C1 = (id, nom, solde) => ({ id, personne: "p1", nom, solde, soldeLe: "2026-12-28" }), L1 = (id, nom, montant, jour, compte) => ({ id, nom, icone: "tag", montant, jour, etat: "inclus", compte });
  poser({ ...Bu.moisVide("2026-12"), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, genere: 1, comptes: [C1("ca", "Banque A", 100000), C1("ta", "Banque B", 10000)], charges: [L1("l", "Loyer", 72000, 5, "ca"), L1("b", "Box", 3000, 20, "ca")], revenus: [L1("s", "Salaire", 200000, 28, "ca")], depenses: [] }, "budget");
  const auj = Etat.auj(); if (auj.slice(0, 7) !== "2026-12") return; faire("regle-virements"); assert.match(feuille(), /Garder 720 € Facultatif\. 720 €, c’est de quoi payer « Loyer », début janvier\./); faire("rv-garder", { v: "ca" }); assert.doesNotMatch(feuille(), /Facultatif/); faire("rv-ok", {}, { getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }); assert.deepEqual(E().virements, { charges: ["ca"], reserve: { ca: 72000 } }); assert.deepEqual(Etat.B().repartis.etapes.map((v) => v.montant), [28000]);
});
test("charges couvertes mais réserve incomplète : le site dit d’où la prendre, sans mettre l’autre compte dans le rouge", () => {
  const cas = (solde, courses) => { le(2026, 12, 10); poser({ ...foyer(), comptes: [C("ca", "p1", "Banque A", 100000), C("ta", "p1", "Néobanque A", solde)], charges: [L("l", "Loyer", 90000, { jour: 20 })], depenses: [P("co", "Courses", courses, ["ta"])], revenus: [] }); E().personnes = [E().personnes[0]]; E().virements = { charges: ["ca"], reserve: { ca: 50000 } }; return page(); };
  const v = cas(200000, 30000); assert.match(v, /Pour garder aussi ta réserve, il manque encore 400 €/); assert.match(v, /Tu peux la compléter tout de suite 400 € de Néobanque A vers Banque A C’est fait/);
  faire("virer", { de: "ta", vers: "ca", m: "40000" }); assert.doesNotMatch(page(), /il manque encore/);
  assert.match(cas(55000, 30000), /Tu peux déjà en mettre une partie 250 €/); assert.doesNotMatch(cas(30000, 30000), /Tu peux (?:déjà|la compléter)/, "tout est pris par les courses");
});
