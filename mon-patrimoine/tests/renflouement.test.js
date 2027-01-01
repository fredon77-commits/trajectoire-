// « J'ai reçu de l'argent » : un nom à soi. Et l'argent pris sur un livret pour renflouer un compte : le livret baisse, ce n'est jamais un revenu. Noms et montants inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { E, M, monde } from "./pepite-aide.js"; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const S = await import("../app/js/etat.js"), U = await import("../app/js/ui.js"), B = await import("../app/js/calculs/budget.js"), R = await import("../app/js/calculs/rapprocher.js"), { mois } = await import("../app/js/ecrans/mois.js");
await (await import("../app/js/services/moteur.js")).chargerTard();
const nu = (t) => t.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/[\s\u00a0\u202f]+/g, " ").trim(), fiche = () => nu(U.nav.feuilles.at(-1).vue()), brut = () => U.nav.feuilles.at(-1).vue(), el = (value = "") => ({ value, dataset: {}, closest: () => ({ classList: { toggle() {} } }), classList: { add() {}, remove() {} }, animate() {} }), fin = () => { U.nav.feuilles = []; U.nav.pile = []; }, { faire } = U;
const J = S.auj(), a = (id) => E().actifs.find((x) => x.id === id), net = () => S.avoir().net, lep = (plus = {}) => ({ id: "lep", classe: "lep", nom: "LEP Exemple", valeur: 500000, maj: J, vu: J, ...plus });
const chez = async (L = [lep()]) => { await monde("simple", "patrimoine"); S.maj((e) => { e.actifs = L; }); fin(); }, renflouer = (montant, livret = "lep") => { faire("rentre-neuf"); faire("rentre-montant", {}, el(montant)); faire("rentre-pris"); faire("repris-livret", { v: livret }); };

test("une autre rentrée porte le nom qu'on lui donne, et ce nom revient la fois d'après", async () => {
  await monde("simple", "budget"); fin(); faire("rentre-neuf"); assert.doesNotMatch(fiche(), /épargne|livret|Donne-lui un nom/i); faire("rentre-montant", {}, el("80")); faire("rentre-nom", { v: "Autre rentrée" }); assert.match(fiche(), /Donne-lui un nom/); faire("rentre-libre", {}, el("  Caution rendue ")); faire("rentre-ok", {}, el());
  assert.deepEqual([M().revenus.at(-1).nom, M().revenus.at(-1).unefois, M().revenus.at(-1).repris], ["Caution rendue", true, undefined]); faire("rentre-neuf"); faire("rentre-nom", { v: "Autre rentrée" }); assert.match(brut(), /data-a="rentre-dit" data-v="Caution rendue"/); faire("rentre-dit", { v: "Caution rendue" }); assert.match(brut(), /value="Caution rendue"/);
  faire("rentre-montant", {}, el("20")); faire("rentre-libre", {}, el("")); faire("rentre-ok", {}, el()); assert.equal(M().revenus.at(-1).nom, "Autre rentrée", "sans nom, rien ne bloque"); faire("rentre-neuf"); faire("rentre-nom", { v: "Cadeau" }); assert.doesNotMatch(fiche(), /Donne-lui un nom/); fin();
});
test("pris sur un livret : le compte monte, le livret baisse, rien n'est un revenu, et tout se défait ensemble", async () => {
  await chez(); const b = S.B(), t = net(); renflouer("300"); assert.match(fiche(), /« LEP Exemple » passera de 5 000 € à 4 700 €/); assert.match(brut(), /value="Renflouement avec LEP Exemple"/); faire("repris-ok", {}, el());
  const r = M().revenus.at(-1), c = S.B(); assert.deepEqual([r.nom, r.repris, r.montant], ["Renflouement avec LEP Exemple", true, 30000]); assert.equal(a("lep").valeur, 470000); assert.equal(net(), t, "le patrimoine ne bouge pas"); assert.equal(c.finApres, b.finApres + 30000); assert.equal(c.conseil, b.conseil, "l’épargne conseillée ne monte pas"); assert.equal(c.rentre, b.rentre);
  assert.match(nu(mois({})), /300 € Renflouement avec LEP Exemple,/); assert.match(nu(U.bulleVue()), /« LEP Exemple » : 4 700 €/); faire("bulle-annuler"); assert.deepEqual([a("lep").valeur, M().revenus.some((x) => x.id === r.id)], [500000, false]);
});
test("le nom et le montant se changent après coup, le livret suit ; supprimer lui rend l'argent", async () => {
  await chez(); renflouer("300"); faire("repris-nom", {}, el("Coup de pouce de janvier")); faire("repris-livret", { v: "lep" }); assert.match(brut(), /value="Coup de pouce de janvier"/, "un nom écrit n’est jamais remplacé"); faire("repris-ok", {}, el()); const v = M().revenus.at(-1).id;
  faire("repris-ouvrir", { v }); assert.match(fiche(), /Pris sur « LEP Exemple »/); assert.doesNotMatch(fiche(), /De quel livret/); faire("repris-montant", {}, el("450")); faire("repris-nom", {}, el("Janvier serré")); faire("repris-ok", {}, el()); assert.deepEqual([a("lep").valeur, M().revenus.at(-1).nom], [455000, "Janvier serré"]);
  faire("repris-ouvrir", { v }); faire("repris-montant", {}, el("9000")); faire("repris-ok", {}, el()); assert.equal(M().revenus.at(-1).montant, 45000, "pas plus que ce qu’il y a dessus"); fin(); faire("repris-suppr", { v }); assert.equal(a("lep").valeur, 500000); fin();
});
test("sans toucher à un livret, ou avec trop peu dessus", async () => {
  await chez([lep(), { id: "cc2", classe: "compte-courant", nom: "Compte Exemple", valeur: 90000, maj: J }]); renflouer("300", ""); assert.doesNotMatch(brut(), /data-v="cc2"/, "un compte courant n’est pas une épargne"); faire("repris-ok", {}, el()); assert.deepEqual([a("lep").valeur, M().revenus.at(-1).nom, M().revenus.at(-1).repris], [500000, "Argent repris", true]);
  renflouer("6000"); assert.match(fiche(), /Il n’y a que 5 000 € sur « LEP Exemple »/); const n = M().revenus.length; faire("repris-ok", {}, el()); assert.equal(M().revenus.length, n); fin();
});
test("un livret lu ailleurs : sa lecture en retard n'efface rien, la suivante ne compte pas deux fois", async () => {
  const lien = { source: "x", id: "c:1", compte: "1", vu: { valeur: 500000 } }; await chez([lep({ lien })]); renflouer("300"); faire("repris-ok", {}, el()); const v = M().revenus.at(-1).id; assert.equal(a("lep").valeur, 470000);
  const lire = (valeur) => S.maj((e) => { R.integrer(e, [{ ligne: { nom: "LEP Exemple", classe: "lep", valeur, lien: { source: "x", id: "c:1", compte: "1" } }, actif: "lep" }], { jour: J, id: () => "n1" }); }); lire(500000); assert.equal(a("lep").valeur, 470000); faire("repris-suppr", { v }); assert.equal(a("lep").valeur, 500000, "pas encore lu : on le rend"); faire("bulle-annuler"); assert.equal(a("lep").valeur, 470000);
  lire(470000); assert.equal(a("lep").valeur, 470000); assert.equal(a("lep").ops.filter((o) => o.t === "vente").length, 1); faire("repris-suppr", { v }); assert.equal(a("lep").valeur, 470000, "la lecture connaît déjà ce retrait : elle a raison"); fin();
});
test("écrit à la main comme une autre rentrée, « renflouement avec le LEP » n'est pas un revenu non plus", async () => {
  await chez(); faire("rentre-neuf"); faire("rentre-nom", { v: "Autre rentrée" }); faire("rentre-libre", {}, el("Renflouement avec le LEP")); assert.match(fiche(), /Il vient d’un livret \? Touche « Pris sur mon épargne »/); assert.equal(B.estRepris({ nom: "Renflouement avec le LEP" }), true); assert.equal(B.estRepris({ nom: "Renflouement de la caisse du club" }), false); faire("rentre-pris"); assert.match(brut(), /value="Renflouement avec le LEP"/); fin();
  await monde("simple", "epargne"); fin(); faire("repris-neuf"); assert.doesNotMatch(fiche(), /De quel livret/); faire("repris-montant", {}, el("60")); faire("repris-nom", {}, el("Renflouement du mois")); faire("repris-ok", {}, el()); assert.equal(M().revenus.at(-1).nom, "Renflouement du mois"); fin();
});
