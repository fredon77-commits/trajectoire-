// La case 2OP : la personne dit quel calcul elle a demandé, le site le retient pour cette année et les suivantes, et s'en sert dans ses estimations. Il n'en conseille aucun.
import test, { after } from "node:test"; import assert from "node:assert/strict";
import { monde, E } from "./pepite-aide.js"; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const { faire, nav } = await import("../app/js/ui.js"), { PAGES_PLUS } = await import("../app/js/ecrans/pages-plus.js"), Et = await import("../app/js/etat.js");
const { anneeImpot } = await import("../app/js/calculs/declaration.js"), { foyers, noterProfil, effacerProfil } = await import("../app/js/calculs/profil.js"), { noterRevenu } = await import("../app/js/calculs/revenus-impot.js"), { opDite, noterOp, auBareme, deuxFacons } = await import("../app/js/calculs/op2.js"), N = await import("../app/js/calculs/net.js");
await (await import("../app/js/services/moteur.js")).chargerTard();
const nu = (x) => x.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim(), J = "2026-12-28", e = (x) => x * 100;
const page = () => { nav.page = "impots"; nav.p = {}; return PAGES_PLUS.impots.vue(); }, annee = (a = 2026) => anneeImpot(E(), foyers(E())[0], a, { jour: J }), ligne = (Y, id) => Y.lignes.find((l) => l.id === id);
const debut = async (revenu) => {
  await monde("simple", "patrimoine"); E().vus = {}; E().fiscal = {}; nav.feuilles = []; nav.pile = []; faire("im-an", { v: "2026" }); faire("im-vue", { o: "impot" }); noterProfil(E(), { situation: "celibataire", enfants: 0 }); for (const a of [2025, 2026, 2027]) noterRevenu(E(), { annee: a, qui: "p1", salaires: e(revenu) });
  E().actifs = [{ id: "a", nom: "Société Alpha", classe: "action", enveloppe: "cto", qui: "p1", quantite: 10, prix: e(150), prixAchat: e(100), valeur: e(1500), cout: e(1000), maj: J, ops: [{ id: "i", initial: true, t: "achat", d: "2026-01-10", q: 10, prix: e(100), montant: e(1000) }, { id: "d", t: "revenu", d: "2026-06-10", montant: e(100) }] }];
};
after(() => { nav.feuilles = []; nav.pile = []; });

test("rien n'est supposé : sans réponse, c'est le taux fixe, et les deux calculs restent côte à côte", async () => {
  await debut(12000); const Y = annee(); assert.equal(opDite(E(), 2026), null); assert.equal(Y.op, false); assert.equal(ligne(Y, "coupons").montant, e(31.4)); assert.deepEqual([Y.deux.fixe, Y.deux.bareme < Y.deux.fixe], [31, true]);
  const t = nu(page()); assert.match(t, /Lequel as-tu demandé à ta dernière déclaration/); assert.doesNotMatch(t, /tu devrais|mieux vaut|optimise|coche la case/i, "aucun conseil");
});
test("un toucher, et le choix vaut pour cette année et les suivantes, jusqu'à ce qu'on en change", async () => {
  await debut(12000); page(); faire("im-op", { o: "1" }); assert.deepEqual(E().fiscal.op2, { 2026: true }); assert.deepEqual([2025, 2026, 2027, 2030].map((a) => opDite(E(), a)), [null, true, true, true]);
  const Y = annee(); assert.equal(Y.op, true); assert.equal(ligne(Y, "coupons").montant, Y.deux.bareme * 100); assert.match(ligne(Y, "coupons").note, /case 2OP/); const t = nu(page()); assert.match(t, /ton choix/); assert.match(t, /la case 2OP revient déjà cochée/); assert.match(t, /Mes dividendes et mes gains Avec ma tranche, case 2OP/);
  faire("im-an", { v: "2027" }); page(); faire("im-op", { o: "0" }); assert.deepEqual([2026, 2027, 2028].map((a) => opDite(E(), a)), [true, false, false], "l'an prochain autrement, sans changer cette année"); faire("im-an", { v: "2026" }); page(); faire("im-op", { o: "0" }); assert.deepEqual(E().fiscal.op2, { 2026: false }, "les réponses d'après suivent");
  faire("bulle-annuler"); assert.equal(opDite(E(), 2026), true); const r = Et.relire(JSON.parse(JSON.stringify(Et.E))); assert.equal(opDite(r, 2026), true, "une sauvegarde le garde"); effacerProfil(E()); assert.equal(opDite(E(), 2026), null);
});
test("déjà retenu par la banque au taux fixe : l'écart se retrouve dans le total", async () => {
  await debut(12000); E().fiscal.source = true; const A = annee(); noterOp(E(), 2025, true); const B = annee(); assert.equal(ligne(B, "coupons").quand, "avis"); assert.equal(A.total - B.total, ligne(A, "coupons").montant - ligne(B, "coupons").montant); assert.ok(B.total < A.total);
});
test("les lignes font le total des deux façons, ventes et dividendes ensemble ; une tranche haute n'est pas cachée", async () => {
  for (const s of [12000, 30000, 120000]) { await debut(s); E().actifs[0].ops.push({ id: "v", t: "vente", d: "2026-09-10", q: 4, prix: e(150), montant: e(600) }); noterOp(E(), 2025, true); const Y = annee(), x = ligne(Y, "coupons").montant + ligne(Y, "gains").montant; assert.equal(x, Y.deux.bareme * 100, `${s}`); if (s === 120000) assert.ok(Y.deux.bareme > Y.deux.fixe, "et le site compte ce qu'elle a demandé, même plus cher"); }
});
test("le net d'une vente suit le même choix ; sans revenus connus, le taux fixe reste", async () => {
  await debut(12000); const impot = () => { const C = N.contexte(E(), { jour: J }); return N.vendre(C, C.P.filter((p) => p.id === "a")); }; const fixe = impot().impot; assert.equal(fixe, e(157)); noterOp(E(), 2025, true); const x = impot(); assert.ok(x.impot < fixe); assert.equal(x.parts[0].op, true); assert.equal(x.impot, auBareme(E(), foyers(E())[0], 2026)(e(500)));
  E().fiscal.profil.revenus = []; for (const m of Object.values(E().mois)) m.revenus = []; assert.equal(impot().impot, fixe); assert.equal(annee().op, false);
  assert.ok(deuxFacons({ annee: 2026, foyer: { situation: "celibataire" }, gens: [{ salaires: 12000, pensions: 0 }] }, 0, { gains: 500 }).bareme > 0);
});
