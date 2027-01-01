// Premier janvier : une dépense à venir, une catégorie écrite sur place, des soldes toujours réels, et l'épargne du mois en trois pas. Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { E, monde, propres } from "./pepite-aide.js";
import * as Et from "../app/js/etat.js"; import * as ui from "../app/js/ui.js"; import { mois } from "../app/js/ecrans/mois.js"; import { plan } from "../app/js/ecrans/plan.js"; import { moisVide, programmer, suivreSoldes, soldesDuJour } from "../app/js/calculs/budget.js";
const { nav, faire } = ui, minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { chargerTard } = await import("../app/js/services/moteur.js"); await chargerTard();
const nu = (x) => propres(x).replace(/<[^>]+>/g, " ").replace(/[\s\u202f\u00a0]+/g, " ").trim(), fin = () => { nav.feuilles = []; nav.pile = []; nav.page = "mois"; }, feuille = () => nav.feuilles.filter((x) => !x.sort).at(-1).vue(), vue = () => nu(feuille()), saisie = (v) => ({ value: String(v), dataset: {}, classList: { toggle() {} }, closest: () => ({ classList: { toggle() {} } }) });
const C = (id, nom, montant, jour, compte = "cc", etat = "avenir") => ({ id, nom, icone: "house", montant, jour, compte, etat });
const base = (cle, p = {}) => ({ ...moisVide(cle), comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 150000, soldeLe: `${cle}-28` }], charges: [], depenses: [{ id: "d1", nom: "Courses", icone: "shopping-cart", budget: 20000, compte: "cc", ops: [] }], revenus: [C("r1", "Salaire", 100000, 5, "cc", "inclus")], matelas: 50000, genere: Date.parse(`${cle}-10T10:00`), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, ...p });
const poser = (L, parcours = "epargne") => { monde("vide", parcours); const T = [L].flat(); Object.assign(E(), { mois: Object.fromEntries(T.map((m) => [m.cle, m])), courant: T[0].cle }); Et.maj(() => {}); fin(); return Et.M(); };
const carte = (html) => nu(html.slice(html.indexOf('<div class="carte epargne')).split('<div class="col">')[0]);
const HIER = { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 150000, soldeLe: "2026-12-27" }] };
const DEUX = [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 150000, soldeLe: "2026-12-28" }, { id: "cb", personne: "p1", nom: "Compte du quotidien", solde: 30000, soldeLe: "2026-12-27" }];

test("une dépense à venir baisse la fin de mois tout de suite, et le compte seulement le jour dit", () => {
  poser(base("2026-12")); const avant = Et.B().finApres; faire("op-neuve", { v: "d1" }); faire("op-montant", {}, saisie("250")); assert.match(vue(), /Aujourd’hui Hier Avant Plus tard/); faire("op-quand", { o: "p" });
  assert.match(vue(), /Elle partira le 29 décembre\. Ta fin de mois la compte déjà, ton compte ne bouge pas avant\./); faire("op-date", {}, saisie("2026-12-30")); assert.match(vue(), /Elle partira le 30 décembre/); faire("op-ok", {}, saisie(""));
  const o = Et.M().depenses[0].ops[0]; assert.deepEqual([o.montant, o.date, !!o.inclus], [25000, "2026-12-30", false]); assert.equal(Et.B().finApres, avant - 5000, "200 € étaient prévus, elle en coûte 250");
  const le = (j) => soldesDuJour(Et.M(), { jour: new Date(`2026-12-${j}T12:00`) }).cc; assert.equal(le(28), 150000); assert.equal(le(29), 150000); assert.equal(le(30), 125000);
  assert.match(nu(mois()), /doit passer.*Courses/); assert.match(mois(), /data-a="op-ouvrir" data-e="d1"/, "elle est dans ce qui doit passer"); faire("env", { v: "d1" }); assert.match(vue(), /30 déc\.?,? (·)? ?à venir|à venir/); fin();
});

test("une dépense déjà notée, déplacée à une date à venir, sort du solde : la fin de mois baisse et le compte attend", () => {
  // Notée le jour du solde et « déjà partie » : elle est dans les 1 500 €. Sa vraie date est le 30.
  const m0 = base("2026-12"); m0.depenses[0] = { ...m0.depenses[0], budget: 0, ops: [{ id: "o1", montant: 6430, date: "2026-12-28", note: "Exemple", inclus: true }] }; poser(m0); const avant = Et.B().finApres, op = () => Et.M().depenses[0].ops[0], le = (j) => soldesDuJour(Et.M(), { jour: new Date(`2026-12-${j}T12:00`) }).cc;
  faire("op-ouvrir", { v: "o1", e: "d1" }); faire("op-date", {}, saisie("2026-12-30")); assert.match(vue(), /Elle partira le 30 décembre\. Ta fin de mois la compte déjà/); faire("op-ok", {}, saisie(""));
  assert.deepEqual([op().date, !!op().inclus], ["2026-12-30", false]); assert.equal(Et.B().finApres, avant - 6430); assert.equal(le(28), 150000); assert.equal(le(30), 143570); fin();
  // Corriger seulement sa note ne la sort pas du solde, et revenir au 27 l'y remet.
  faire("op-ouvrir", { v: "o1", e: "d1" }); faire("op-date", {}, saisie("2026-12-27")); faire("op-ok", {}, saisie("")); assert.equal(op().inclus, true); assert.equal(Et.B().finApres, avant); fin();
  faire("op-ouvrir", { v: "o1", e: "d1" }); faire("op-note", {}, { value: "Autre note" }); faire("op-ok", {}, saisie("")); assert.equal(op().inclus, true); assert.equal(Et.B().finApres, avant); fin();
});
test("programmer ne change aucun total : la dépense à venir sort de son poste et devient une ligne datée", () => {
  const m = base("2026-12", { comptes: DEUX, depenses: [{ id: "d1", nom: "Courses", budget: 20000, compte: "cc", comptes: ["cc", "cb"], parts: { cc: 15000, cb: 5000 }, ops: [{ id: "o1", montant: 4000, date: "2026-12-28" }, { id: "o2", montant: 9000, date: "2026-12-31", compte: "cb" }] }] }), x = programmer(m, new Date("2026-12-28T12:00"));
  assert.equal(programmer(base("2026-12"), new Date("2026-12-28T12:00")).charges.length, 0); const l = x.charges.at(-1); assert.deepEqual([l.montant, l.jour, l.compte, l.etat], [9000, 31, "cb", "avenir"]); assert.equal(x.depenses[0].ops.length, 1);
  const total = (y) => y.charges.reduce((t, c) => t + c.montant, 0) + y.depenses.reduce((t, d) => t + Math.max(d.budget, d.ops.reduce((a, o) => a + o.montant, 0)), 0); assert.equal(total(x), total(m));
});

test("une date du mois d’après va dans ce mois s’il est prêt, sinon on le dit ; un remboursement ne se note pas d’avance", () => {
  poser(base("2026-12")); faire("op-neuve", { v: "d1" }); faire("op-montant", {}, saisie("30")); faire("op-quand", { o: "p" }); faire("op-date", {}, saisie("2027-01-05")); faire("op-ok", {}, saisie("")); assert.equal(Et.M().depenses[0].ops.length, 0); assert.ok(nav.feuilles.length, "la fiche reste ouverte"); fin();
  poser([base("2026-12"), base("2027-01", { revenus: [] })]); faire("op-neuve", { v: "d1" }); faire("op-montant", {}, saisie("30")); faire("op-quand", { o: "p" }); faire("op-date", {}, saisie("2027-01-05")); faire("op-ok", {}, saisie("")); assert.equal(E().mois["2027-01"].depenses[0].ops[0].montant, 3000); assert.equal(Et.M().depenses[0].ops.length, 0); fin();
  poser(base("2026-12")); faire("op-neuve", { v: "d1" }); faire("op-montant", {}, saisie("-30")); faire("op-quand", { o: "p" }); faire("op-ok", {}, saisie("")); assert.equal(Et.M().depenses[0].ops.length, 0); fin();
});

test("« Autre catégorie » : un nom écrit dans la fiche, la catégorie se crée avec la dépense, et un seul retour enlève les deux", () => {
  poser([base("2026-12", HIER), base("2027-01", { revenus: [] })]); const avant = Et.B().finApres; faire("op-neuve", {}); faire("op-montant", {}, saisie("64,30")); faire("op-cat", {}); assert.match(vue(), /Autre catégorie.*Santé/); faire("op-ok", {}, saisie("")); assert.equal(Et.M().depenses.length, 1, "sans nom, rien ne s’enregistre");
  faire("op-nom", {}, saisie("Coiffeur")); assert.doesNotMatch(vue(), /Il restera|dépassera/); faire("op-ok", {}, saisie("")); const d = Et.M().depenses[1]; assert.deepEqual([d.nom, d.budget, d.ops.length, d.ops[0].montant], ["Coiffeur", 0, 1, 6430]); assert.match(nu(ui.bulleVue()), /Notée, dans ta nouvelle catégorie « Coiffeur »/); assert.equal(Et.B().finApres, avant - 6430);
  assert.deepEqual(E().mois["2027-01"].depenses.map((x) => [x.nom, x.budget, (x.ops || []).length]), [["Courses", 20000, 0], ["Coiffeur", 0, 0]], "elle existe aussi dans le mois déjà préparé, à 0 €");
  faire("bulle-annuler"); assert.deepEqual([Et.M().depenses.length, E().mois["2027-01"].depenses.length, Et.B().finApres], [1, 1, avant]); fin();
  // Un nom déjà pris choisit la catégorie qui existe ; une idée se touche.
  faire("op-neuve", {}); faire("op-montant", {}, saisie("12")); faire("op-cat", {}); faire("op-nom", {}, saisie(" courses ")); faire("op-ok", {}, saisie("")); assert.equal(Et.M().depenses.length, 1); assert.equal(Et.M().depenses[0].ops.length, 1); fin();
  faire("op-neuve", {}); faire("op-montant", {}, saisie("18")); faire("op-cat", { v: "Santé" }); faire("op-ok", {}, saisie("")); assert.deepEqual([Et.M().depenses[1].nom, Et.M().depenses[1].icone], ["Santé", "heart-pulse"]); fin();
});

test("le solde le plus récent suit d’un mois à l’autre, sans jamais compter une paye deux fois", () => {
  const jan = base("2027-01", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 20000, soldeLe: "2026-12-20" }], revenus: [] }), dec = base("2026-12", { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 80000, soldeLe: "2026-12-29", relu: true }], depenses: [{ id: "d1", nom: "Courses", budget: 20000, compte: "cc", ops: [{ id: "a", montant: 3000, date: "2026-12-30" }, { id: "b", montant: 900, date: "2026-12-12" }] }] });
  assert.deepEqual(suivreSoldes(jan, dec).comptes.map((c) => [c.solde, c.soldeLe]), [[77000, "2026-12-29"]]);
  const pareil = (j, d = dec) => assert.equal(suivreSoldes(j, d), j); pareil(jan, { ...dec, comptes: [{ ...dec.comptes[0], relu: undefined }] }); pareil(jan, { ...dec, comptes: [{ ...dec.comptes[0], soldeLe: "2026-12-19" }] }); pareil({ ...jan, comptes: [{ ...jan.comptes[0], soldeLe: "2027-01-01" }] }); pareil({ ...jan, comptes: [{ ...jan.comptes[0], solde: null }] });
  pareil({ ...jan, revenus: [C("s", "Salaire", 60000, 2, "cc", "passe")] }); pareil({ ...jan, virementsFaits: [{ id: "v", de: "cc", vers: "cb", montant: 1000 }] }); assert.equal(suivreSoldes({ ...jan, revenus: [C("s", "Salaire", 160000, 2, "cc", "passe")] }, dec).comptes[0].solde, 77000, "une paye plus grosse que le solde n’y est pas encore");
});

test("pas de découvert inventé : le solde noté reste affiché, et la fiche attend le vrai", () => {
  poser(base("2026-12", { comptes: DEUX, charges: [C("l", "Crédit", 45000, 27, "cb", "passe")], matelas: 0 })); const t = nu(mois()); assert.doesNotMatch(t, /serait à découvert|À découvert aujourd’hui/); assert.match(t, /Compte du quotidien fin de mois : [\d ]+ € après virement · noté .*à mettre à jour 300 €/);
  faire("soldes"); const f = feuille(), c = f.slice(f.indexOf('data-k="cb"')); assert.match(c, /data-i="solde-neuf"[^>]*data-v="cb"|data-v="cb"/); assert.doesNotMatch(nu(f), /150 €/); assert.match(nu(c), /Toujours 300 €/); faire("solde-pareil", { v: "cb" }); assert.match(feuille(), /value="300"/); fin();
  // Un découvert lu aujourd'hui dans la banque se dit toujours.
  poser(base("2026-12", { matelas: 0, comptes: [DEUX[0], { ...DEUX[1], solde: -12000, soldeLe: "2026-12-28" }] })); assert.match(nu(mois()), /à découvert de 120 € aujourd’hui|attend un virement/); fin();
});

test("l’épargne du mois en trois pas : je choisis, je gèle, je vire", () => {
  poser(base("2026-12")); let t = carte(mois()); assert.match(t, /^1 Je choisis 2 Je gèle 3 Je vire Épargne conseillée en décembre/); assert.match(mois(), /data-i="ep-voulu"[^>]*>|value="800"/); assert.match(t, /Ton matelas de 500 € est gardé\. Geler ce montant C’est déjà viré Comment je calcule/); assert.doesNotMatch(t, /Déjà mis de côté|Encore à mettre/);
  faire("ep-pas", { o: "1" }); assert.equal(Et.M().voulu, 85000); t = carte(mois()); assert.match(t, /Mon montant en décembre/); assert.match(t, /Revenir au montant conseillé, 800 €/); assert.match(t, /Tu grignotes 50 € de ton matelas : il te restera 450 € à la fin du mois/);
  faire("ep-pas", { o: "-1" }); faire("ep-pas", { o: "-1" }); assert.equal(Et.M().voulu, 75000); assert.match(carte(mois()), /Ton matelas de 500 € est gardé, et il te restera 50 € en plus/);
  faire("ep-geler", {}, saisie("")); assert.equal(Et.M().gel, 75000); t = carte(mois()); assert.match(t, /3 Je vire Mon épargne de décembre, gelée Fin de mois : 550 € C’est viré Dégeler pour changer le montant/); assert.match(nu(mois()), /750 € d’épargne, déjà retirés de ce chiffre/);
  Et.maj((e) => { e.mois["2026-12"].versements = [{ id: "v1", montant: 30000, compte: "cc", date: "2026-12-28" }]; }); assert.match(carte(mois()), /Déjà viré 300 € Reste à virer 450 € Fin de mois : 550 €/); assert.match(nu(mois()), /750 € d’épargne, déjà retirés/);
  faire("degeler"); assert.deepEqual([Et.M().gel, Et.M().voulu], [undefined, 75000]); t = carte(mois()); assert.match(t, /Je choisis.*Déjà viré 300 € Encore possible 450 €.*Geler ce montant/); faire("ep-pas", { o: "-1" }); assert.equal(Et.M().voulu, 70000); for (let i = 0; i < 12; i++) faire("ep-pas", { o: "-1" }); assert.equal(Et.M().voulu, 30000, "jamais sous ce qui est parti"); faire("ep-conseil"); assert.equal(Et.M().voulu, undefined); fin();
});

test("patrimoine : mon DCA prévu se prend d’un toucher, et ses lignes gardent leurs centimes après « geler » et « dégeler »", () => {
  const L = (x) => [["a", "ETF Exemple", 12345], ["b", "Fonds Exemple", 20055]].map(([id, nom, montant]) => ({ id: x + id, nom, enveloppe: "cto", plateforme: "Courtier Exemple", montant, fait: false, actif: null })), sommes = () => Et.M().plan.lignes.map((l) => l.montant);
  poser(base("2026-12", { plan: { rythme: "mois", montant: 32400, lignes: L("p"), ecrit: true, valide: false, pas: 0, perso: true } }), "patrimoine"); E().abo = { ...E().abo, actif: true }; assert.match(carte(mois()), /DCA que tu peux te permettre en décembre.*Prendre mon DCA prévu, 324 €/); faire("ep-conseil", { v: "32400" }); assert.match(carte(mois()), /Mon montant en décembre.*Revenir à ce que tu peux te permettre, 800 €/); assert.doesNotMatch(mois(), /Prendre mon DCA prévu/);
  faire("ep-geler", {}, saisie("")); faire("vers-plan"); assert.deepEqual(sommes(), [12345, 20055]); nav.page = "mois"; faire("degeler"); faire("ep-pas", { o: "1" }); faire("ep-conseil", { v: "32400" }); faire("ep-geler", {}, saisie("")); faire("vers-plan"); assert.deepEqual(sommes(), [12345, 20055]); assert.equal(Et.B().gel, 32400); fin();
  // Le mois d'après, sans DCA écrit : celui du mois d'avant est proposé. Un DCA qu'on ne peut plus payer ne l'est pas.
  const nov = base("2026-11", { plan: { rythme: "mois", montant: 32400, lignes: L("q"), ecrit: true, valide: true, pas: 2 } }); poser([base("2026-12"), nov], "patrimoine"); E().abo = { ...E().abo, actif: true }; assert.match(carte(mois()), /Comme mon dernier DCA, 324 €/); poser([base("2026-12", { comptes: [{ ...DEUX[0], solde: 40000 }] }), nov], "patrimoine"); assert.doesNotMatch(mois(), /Comme mon dernier DCA/); fin();
});
test("un montant plus gros que ce qu’il y a ne se gèle pas", () => {
  poser(base("2026-12")); faire("ep-voulu", {}, saisie("9000")); assert.match(carte(mois()), /Il te manquerait 7 700 € à la fin du mois/); faire("ep-geler", {}, saisie("")); assert.equal(Et.M().gel, undefined); fin();
});

test("patrimoine : gelé sur « Mon mois », le montant arrive tout réparti dans le DCA, et se dégèle des deux côtés", () => {
  poser(base("2026-12"), "patrimoine"); E().abo = { ...E().abo, actif: true }; assert.match(carte(mois()), /^1 Je choisis 2 Je gèle 3 Je répartis DCA que tu peux te permettre en décembre/); faire("ep-geler", {}, saisie("")); assert.match(carte(mois()), /Mon DCA de décembre, gelé .*Répartir mon DCA/);
  faire("vers-plan"); assert.deepEqual([Et.M().gel, Et.M().plan.montant, Et.M().plan.ecrit, Et.M().plan.pas], [undefined, 80000, true, 2]); assert.equal(Et.B().gel, 80000); assert.match(nu(plan()), /DCA validé/);
  nav.page = "mois"; assert.match(carte(mois()), /Mon DCA de décembre, gelé/); faire("degeler"); assert.equal(Et.B().gel, 0); assert.deepEqual([Et.M().voulu, Et.M().plan.montant], [80000, 80000]); faire("ep-pas", { o: "-1" }); assert.deepEqual([Et.M().voulu, Et.M().plan.montant], [75000, 75000], "le DCA dégelé suit"); fin();
});
