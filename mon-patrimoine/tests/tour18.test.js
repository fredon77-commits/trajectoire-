// Dix-huitième tour des testeurs : un chiffre d'affaires écrit une seule fois, un versement trimestriel compté sur l'année, et ce que tout rapporte par mois. Noms et montants inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { E, monde } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0).unref?.();
const S = await import("../app/js/etat.js"), { nav, faire } = await import("../app/js/ui.js"), R = await import("../app/js/calculs/rapporte.js"); await (await import("../app/js/services/moteur.js")).chargerTard();
const { mesRevenus } = await import("../app/js/ecrans/rapporte.js"), { lignes } = await import("../app/js/ecrans/periodes.js"), { noterProfil, foyers } = await import("../app/js/calculs/profil.js"), { monActivite } = await import("../app/js/calculs/revenus-impot.js"), { simuler } = await import("../app/js/calculs/effets.js"), { chiffresLigne } = await import("../app/js/ecrans/chiffres.js");
const nu = (t) => String(t).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/[\s\u00a0\u202f]+/g, " ").trim(), J = S.auj(), an = +J.slice(0, 4), vue = () => nu(nav.feuilles.filter((x) => !x.sort).at(-1).vue()), champ = (v) => ({ value: String(v), dataset: {}, closest: () => ({ classList: { toggle() {} } }) }), fin = () => { nav.feuilles = []; nav.pile = []; };
const bien = (id, classe, valeur, plus = {}) => ({ id, classe, nom: `Bien ${id}`, valeur, cout: valeur, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", qui: "p1", maj: J, ...plus });
const chez = async (actifs) => { await monde("simple", "patrimoine"); S.maj((e) => { e.actifs = actifs; e.fiscal = {}; }); fin(); }, D = () => R.dividendes(lignes("biens", "tous"), an, J);

test("le chiffre d’affaires s’écrit une seule fois : la feuille Urssaf et « Mes impôts » se le passent, et la tranche vient toute seule", async () => {
  await chez([]); noterProfil(E(), { situation: "celibataire", enfants: 0 }); assert.equal(monActivite(E(), an), null);
  faire("garder", {}); faire("gd-metier", { o: "liberal" }); faire("gd-montant", {}, champ("43000")); assert.doesNotMatch(vue(), /le noter dans « Mes impôts »/, "le régime d’abord"); faire("gd-libre", { o: "0" }); assert.match(vue(), /Choisis ta tranche/); assert.match(vue(), new RegExp(`C’est toute mon année ${an} : le noter dans « Mes impôts »`));
  faire("gd-noter"); assert.match(vue(), new RegExp(`Revenus de ${an}`)); assert.match(nav.feuilles.at(-1).vue(), /value="43[\s\u202f\u00a0]?000"/, "le montant est déjà écrit"); faire("im-rev-ok", {}, champ(""));
  const A = monActivite(E(), an); assert.equal(A.ca, 4300000); assert.equal(A.metier, "liberal"); assert.equal(A.libere, false); assert.equal(A.tranche, 11);
  assert.match(vue(), /À peu près : 11 % de 28 380 € 3 121,80 €/); assert.match(vue(), /Estimée dans « Mes impôts »/); assert.doesNotMatch(vue(), /le noter dans/); fin();
  // Plus tard, pour une facture : l'activité, le régime et la tranche sont déjà là.
  faire("garder", {}); assert.match(vue(), /Toute mon année 2026 : 43 000 €/); faire("gd-montant", {}, champ("1000")); assert.match(vue(), /11 % de 660 € 72,60 €/); faire("gd-annee", { v: "4300000" }); assert.match(vue(), /11 008 €/); faire("gd-metier", { o: "vente" }); assert.match(vue(), /Choisis ta tranche/, "une autre activité : rien n’est repris"); fin();
});

test("le noter dans « Mes impôts » n’existe pas hors du patrimoine", async () => {
  await monde("simple", "epargne"); fin(); faire("garder", {}); faire("gd-montant", {}, champ("3000")); faire("gd-libre", { o: "1" }); assert.match(vue(), /payé avec l’Urssaf/); assert.doesNotMatch(vue(), /Mes impôts/); fin();
});

test("un versement noté une seule fois : on demande tous les combien il revient, et l’année se calcule", async () => {
  await chez([bien("s", "scpi", 2000000, { ops: [{ id: "x", t: "revenu", d: `${an}-10-20`, montant: 22500 }] }), bien("e", "etf", 300000, { quantite: 100, prix: 3000, prixAchat: 3000, enveloppe: "cto", ops: [{ id: "a", t: "achat", d: `${an - 1}-01-10`, q: 100, prix: 3000 }, { id: "y", t: "revenu", d: `${an}-06-10`, montant: 2000 }] })]);
  assert.deepEqual(D().L.map((x) => [x.p.id, x.seul]).sort(), [["e", 2000], ["s", 22500]]); faire("rap-vue", { o: "dividendes" }); let t = nu(mesRevenus()); assert.match(t, /Bien s 225 € reçus\. Il revient quand \?.*chaque mois tous les 3 mois une fois par an/); assert.doesNotMatch(t, /1,1 % de sa valeur/);
  faire("rap-div-tous", { v: "s", o: "3" }); assert.equal(E().actifs.find((a) => a.id === "s").divAn, 90000); assert.match(nu(mesRevenus()), /≈ 900 € par an, soit 4,5 % de sa valeur/); faire("bulle-annuler"); assert.equal(E().actifs.find((a) => a.id === "s").divAn, undefined, "Annuler remet comme avant");
  faire("rap-div-tous", { v: "e", o: "12" }); assert.equal(E().actifs.find((a) => a.id === "e").divPart, 20, "vingt centimes par part"); assert.equal(D().L.find((x) => x.p.id === "e").prevu, 2000);
  S.maj((e) => { e.actifs[0].ops.push({ id: "z", t: "revenu", d: `${an}-07-20`, montant: 22500 }); }); assert.equal(D().L.find((x) => x.p.id === "s").seul, undefined, "deux versements : ils parlent d’eux-mêmes"); faire("rap-vue", { o: "tout" }); fin();
});

test("ce que tout rapporte se lit aussi par mois", async () => {
  await chez([bien("s", "scpi", 2000000, { divAn: 90000 }), bien("a", "locatif", 15000000, { loyer: 60000 })]); assert.equal(R.surUnAn(lignes("biens", "tous"), an, J).total, 810000); assert.match(nu(mesRevenus()), /Soit par mois ≈ 675 €/); fin();
});

test("un bien loué depuis des années dont on n’a noté qu’un loyer : son rendement dit ce qui manque", async () => {
  const p = (n) => ({ id: "a", depuis: `${an - 7}-06-01`, revenus: n * 60000, valeur: 12000000, a: { ...bien("a", "locatif", 12000000), loyer: 60000 }, points: [] }); assert.match(nu(chiffresLigne(p(1), { rythme: 1.58 })), /Rendement par an \+?1,58 % Sans les loyers d’avant : ils ne sont pas notés ici/); assert.doesNotMatch(nu(chiffresLigne(p(90), { rythme: 6 })), /Sans les loyers/);
});

test("un revenu d’avant le dernier solde : le détail nomme le placement et dit pourquoi le total ne bouge pas", async () => {
  await chez([bien("s", "scpi", 2000000), bien("a", "locatif", 15000000, { loyer: 56000, ops: [{ id: "l", t: "revenu", d: `${an}-12-05`, montant: 56000 }] })]); S.maj((e) => { const m = S.M(); m.comptes[0].soldeLe = J; });
  const x = simuler(E(), { type: "revenu", actif: "s", montant: 22500, date: `${an}-12-10`, argent: "cc" }, { jour: J }), r = x.lignes.find((l) => l.cle === "revenus"); assert.ok(x.ok, JSON.stringify(x.manque)); assert.equal(r.nom, "Revenus reçus, Bien s"); assert.equal(r.apres, 22500);
  const net = x.lignes.find((l) => l.cle === "net"); if (net.ecart === 0) assert.equal(net.note, "Ce versement était déjà dans le solde noté.");
});
