// Le mois et les livrets bougent ensemble : lu dans un relevé, noté à la main, supprimé. Noms et montants inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { E, M, monde } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.document.querySelector ??= () => null;
const S = await import("../app/js/etat.js"), C = await import("../app/js/calculs/classement.js"), X = await import("../app/js/calculs/effets.js"), Mis = await import("../app/js/calculs/mis-de-cote.js"), U = await import("../app/js/ui.js"), Mois = await import("../app/js/ecrans/mois.js");
const net = (t) => String(t).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/[\s\u00a0\u202f]+/g, " ").trim(), J = S.auj(), cle = S.moisReel(), le = (j) => `${cle}-${String(j).padStart(2, "0")}`;
const liv = (id, nom, valeur, plus = {}) => ({ id, classe: "livret-a", nom, valeur, vu: le(2), maj: le(2), ...plus });
const chez = async (actifs) => { await monde("simple", "patrimoine"); S.maj((e) => { const m = e.mois[cle]; m.genere = 1; m.comptes = [{ id: "cc", personne: e.personnes[0].id, nom: "Compte courant", solde: 245000, soldeLe: le(2) }]; m.charges = []; m.revenus = []; m.depenses = []; m.versements = []; e.actifs = actifs; }); U.nav.feuilles = []; };
const op = (id, montant, nom, jour = 15) => ({ id, sig: `s-${id}`, montant, nom, libelle: nom, date: le(jour), genre: "epargne", sur: true }), importer = (ops, solde) => S.maj((e) => { e.mois[cle] = C.appliquerReleve(e.mois[cle], { ops, solde, date: le(16), compte: "cc", epargne: true }); });
const a = (id) => E().actifs.find((x) => x.id === id), total = () => S.avoir().net;

test("Un virement lu vers « Livret A » monte le livret : le total ne perd rien", async () => {
  await chez([liv("l1", "Livret A", 800000)]); const t = total(); importer([op("o1", -20000, "Livret A")], 225000); assert.equal(a("l1").valeur, 820000); assert.equal(total(), t); assert.equal(M().versements.length, 1); assert.equal(Mis.placeDe(E(), cle, "versements", M().versements[0].id).id, "l1");
  importer([op("o1", -20000, "Livret A")], 225000); assert.equal(a("l1").valeur, 820000, "le même relevé une deuxième fois ne change rien");
});
test("L'argent repris du livret le fait descendre", async () => { await chez([liv("l1", "Livret A", 800000)]); const t = total(); importer([op("o1", 15000, "Livret A")], 260000); assert.equal(a("l1").valeur, 785000); assert.equal(total(), t); });
test("Le montant du livret recopié après le virement le contient déjà", async () => { await chez([liv("l1", "Livret A", 820000, { vu: le(20), maj: le(20) })]); importer([op("o1", -20000, "Livret A")], 225000); assert.equal(a("l1").valeur, 820000); });
test("Deux Livret A : le prénom tranche, sinon la question se pose une seule fois", async () => {
  await chez([]); S.maj((e) => { e.personnes = [{ ...e.personnes[0], nom: "Alix" }, { id: "p2", nom: "Noa" }]; e.actifs = [liv("l1", "Livret A", 800000, { qui: e.personnes[0].id }), liv("l2", "Livret A", 300000, { qui: "p2" })]; }); importer([op("o1", -5000, "Livret A Noa"), op("o2", -7000, "Livret A")], 233000); assert.equal(a("l2").valeur, 305000); assert.equal(a("l1").valeur, 800000);
  const v = M().versements.find((x) => x.montant === 7000); assert.equal(Mis.sansLivret(E(), cle, "versements", v), true); const p = Mois.mois({}); assert.match(net(p), /Sur quel livret \?/); U.faire("mis-livret", { l: "versements", v: v.id }); assert.match(net(U.nav.feuilles.at(-1).vue()), /70 €.*lu sur ton relevé.*Livret A 8 000 €.*Aucun de ceux-là/); U.faire("mis-livret-ok", { l: "versements", v: v.id, o: "l1" }); assert.equal(a("l1").valeur, 807000); assert.doesNotMatch(net(Mois.mois({})), /Sur quel livret/);
  U.faire("bulle-annuler"); assert.equal(a("l1").valeur, 800000); U.faire("mis-livret-ok", { l: "versements", v: v.id }); assert.equal(Mis.sansLivret(E(), cle, "versements", M().versements.find((x) => x.id === v.id)), false); U.nav.feuilles = [];
});
test("Un virement déjà lu, puis noté à la main sur le livret, ne sort pas deux fois du compte", async () => {
  await chez([liv("l1", "Livret Exemple", 800000, { classe: "livret-bancaire" })]); importer([op("o1", -20000, "Épargne")], 225000); assert.equal(a("l1").valeur, 800000, "le relevé ne nomme pas le livret"); const t = total();
  const r = X.simuler(E(), { type: "versement", actif: "l1", montant: 20000, date: le(15), argent: "cc" }, { jour: J }); assert.ok(r.ok, JSON.stringify(r).slice(0, 300)); assert.match(r.alertes.map((x) => x.texte).join(" "), /déjà sur ton relevé/); S.maj((e) => r.appliquer(e)); assert.equal(a("l1").valeur, 820000); assert.equal(M().versements.length, 1); assert.equal(total(), t + 20000); assert.equal(Mis.sansLivret(E(), cle, "versements", M().versements[0]), false);
});
test("Supprimer la ligne dans le mois défait aussi le livret ; en changer le montant le suit", async () => {
  await chez([liv("l1", "Livret A", 800000)]); const t = total(), r = X.simuler(E(), { type: "versement", actif: "l1", montant: 5000, date: le(20), argent: "cc" }, { jour: J }); assert.ok(r.ok, JSON.stringify(r).slice(0, 300)); S.maj((e) => r.appliquer(e)); assert.equal(a("l1").valeur, 805000); assert.equal(total(), t); const v = M().versements[0];
  S.maj(() => { M().versements[0].montant = 6000; }); assert.equal(a("l1").valeur, 806000); assert.equal(total(), t); U.faire("mis-suppr", { v: v.id }); assert.equal(a("l1").valeur, 800000); assert.equal(total(), t); assert.match(net(U.bulleVue()), /Supprimé, aussi sur « Livret A »/); U.faire("bulle-annuler"); assert.equal(a("l1").valeur, 806000);
});
test("Hors du parcours Patrimoine, et pour une ligne qui se met à jour ailleurs, rien ne bouge", async () => {
  await chez([liv("l1", "Livret A", 800000, { lien: { source: "x", id: "1" } })]); importer([op("o1", -20000, "Livret A")], 225000); assert.equal(a("l1").valeur, 800000); await chez([liv("l1", "Livret A", 800000)]); S.maj((e) => { e.parcours = "epargne"; }); importer([op("o1", -20000, "Livret A")], 225000); assert.equal(a("l1").valeur, 800000);
});
test("L’argent noté avant d’ouvrir le patrimoine rejoint un livret en un toucher, une seule fois", async () => {
  const { patrimoine } = await import("../app/js/ecrans/patrimoine.js"), prec = "2026-10", F = () => net(U.nav.feuilles.filter((f) => !f.sort).at(-1).vue());
  await chez([]); S.maj((e) => { e.mois[prec] = { ...JSON.parse(JSON.stringify(e.mois[cle])), cle: prec, versements: [{ id: "a", montant: 40000, date: `${prec}-05`, compte: "cc" }] }; e.mois[cle].versements = [{ id: "b", montant: 30000, date: le(10), compte: "cc" }, { id: "inv", montant: 9900, date: le(11), sorte: "Investissement" }]; e.mois[cle].revenus = [{ id: "r", nom: "Argent repris", repris: true, unefois: true, montant: 5000, jour: 12, etat: "passe" }]; });
  assert.equal(Mis.sansPlace(E(), J).net, 65000, "400 + 300 - 50, l’investissement n’est pas pour un livret"); assert.match(net(patrimoine()), /Tu as mis 650 € de côté C’est ce que tu as noté depuis octobre\. Sur quel livret \?.*Livret A LDDS LEP Autre livret Ailleurs/); const t = total();
  U.faire("mp-neuf", { v: "livret-a" }); assert.match(F(), /Combien y a-t-il dessus aujourd’hui \?/); U.faire("mp-ok", {}); assert.equal(E().actifs.length, 1); assert.equal(E().actifs[0].valeur, 65000); assert.equal(total(), t + 65000); assert.equal(Mis.sansPlace(E(), J), null); assert.doesNotMatch(net(patrimoine()), /Tu as mis/); U.faire("bulle-annuler"); assert.equal(total(), t); assert.ok(Mis.sansPlace(E(), J));
  U.faire("mp-neuf", { v: "ldds" }); U.faire("mp-montant", {}, { value: "1000", closest: () => ({ classList: { toggle() {} } }) }); U.faire("mp-ok", {}); assert.equal(E().actifs[0].valeur, 100000); assert.equal(total(), t + 100000); U.faire("bulle-annuler");
  U.faire("mp-ailleurs", {}); assert.equal(Mis.sansPlace(E(), J), null); assert.equal(total(), t); U.nav.feuilles = [];
});
test("Au parcours complet, « J’ai mis de côté » monte le livret habituel tout de suite, et le total ne bouge pas", async () => {
  await chez([liv("l1", "Livret A", 800000), liv("l2", "LDDS", 100000, { classe: "ldds" })]); const t = total(), noter = (v, sur) => { U.faire("mis-neuf", {}); U.faire("mis-montant", {}, { value: v, closest: () => ({ classList: { toggle() {} } }) }); if (sur !== undefined) U.faire("mis-sur", { v: sur }); const p = net(U.nav.feuilles.filter((f) => !f.sort).at(-1).vue()); U.faire("mis-ok", {}); return p; };
  assert.match(noter("50", "l2"), /Sur quel livret \? Livret A LDDS Je dirai après/); assert.equal(a("l2").valeur, 105000); assert.equal(total(), t); assert.match(net(U.bulleVue()), /« LDDS » : 1 050 €/); noter("20"); assert.equal(a("l2").valeur, 107000, "le dernier choisi revient"); assert.equal(total(), t);
  noter("10", ""); assert.equal(total(), t - 1000); assert.equal(Mis.sansPlace(E(), J).net, 1000); U.faire("mp-ici", { v: "l1" }); assert.equal(a("l1").valeur, 801000); assert.equal(total(), t); assert.equal(M().versements.length, 3); U.nav.feuilles = [];
});
test("Un livret lu ailleurs suit déjà tout seul, et un livret recopié après coup contient déjà l’argent", async () => {
  await chez([liv("l1", "Livret A", 800000, { lien: { source: "x" } })]); S.maj(() => { M().versements = [{ id: "b", montant: 30000, date: le(10) }]; }); assert.equal(Mis.sansPlace(E(), J), null);
  await chez([liv("l1", "Livret A", 830000, { maj: le(20), vu: le(20) })]); S.maj(() => { M().versements = [{ id: "b", montant: 30000, date: le(10) }]; }); U.faire("mp-ici", { v: "l1" }); assert.equal(a("l1").valeur, 830000); assert.match(net(U.bulleVue()), /le compte déjà/); assert.equal(Mis.sansPlace(E(), J), null);
});
