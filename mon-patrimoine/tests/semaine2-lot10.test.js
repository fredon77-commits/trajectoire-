// Le dernier binôme de la semaine 2 : le magasin Action, « avec les petits », un livret qu'on alimente, une question plus longue.
import test from "node:test";
import assert from "node:assert/strict";
import { monde } from "./pepite-aide.js";
import { echange, fil } from "./pepite-fil.js";
const Etat = await import("../app/js/etat.js");

const dites = async (quoi, L) => { for (const [q, t] of L) { monde("riche", quoi); const r = (await echange(q.split(" / "))).at(-1); assert.match(r, t, `${q} -> ${r}`); } };
const op = (d) => Etat.E.mois[Etat.E.courant].depenses.flatMap((x) => x.ops || []).filter((o) => d.test(o.note));

test("je mets 300 sur mon livret : jamais le livret remplacé", async () => {
  await dites("patrimoine", [["je mets 300 sur mon livret a", /c’est quoi/], ["je mets 200 euros sur mon livret A ce mois-ci", /c’est quoi/], ["mets mon livret a à 300", /3 000 €.*300 €/s]]);
  await dites("epargne", [["je mets 300 sur mon livret a", /300 € de côté/], ["et si je mets 100 ?", /CAF|de côté/], ["gèle 500 pour l'épargne", /Geler|gèle/]]);
});
test("Action, le magasin", async () => {
  await dites("budget", [["action 8,50 hier", /8,50 € pour « Action »/], ["j'ai dépensé 30 euros chez action", /30 € pour « Action »/]]);
  await dites("patrimoine", [["courses chez action 12,50", /je les range où/], ["action 12,50", /magasin Action, ou une action en Bourse/], ["une action nvidia à 180", /nvidia/i]]);
});
test("avec qui ne change rien à la dépense", async () => {
  await dites("budget", [["mcdo 18 avec les petits", /18 € pour « Mcdo »/], ["resto 22,50 avec la petite", /22,50 €/], ["crêperie 22,50 avec la petite, payé avec le compte 2", /22,50 € pour « Crêperie »/], ["j'ai fait 63,40 au leclerc ce matin", /63,40 € pour Leclerc/], ["retrait 40 au distributeur", /40 € pour « Retrait d’espèces »/]]);
});
test("un montant du mois, un solde lu à la banque, une assurance passée", async () => {
  await dites("budget", [["internet c'est combien par mois ?", /Internet : 25 €/], ["loyer combien par mois", /Loyer : 600 €/], ["la banque dit 1262,40", /1 262,40 € sur « Compte courant »/]]);
  monde("riche", "budget"); const m = Etat.E.mois[Etat.E.courant]; m.charges.push({ id: "as1", nom: "Assur du Littoral Auto", montant: 4210, jour: 9, compte: m.comptes[0].id, etat: "avenir" });
  assert.match(await fil().parle("l'assurance auto est passée"), /Assur du Littoral Auto/);
});
test("et en 5 ans ? après un calcul d'intérêts", async () => {
  await dites("epargne", [["300 euros à 1,5% ça me rapporte combien en un an ? / et si je laisse 5 ans ?", /323,19 € en 5 ans/], ["300 euros à 1,5% ça me rapporte combien en un an ? / et en 5 ans ? / et en 10 ans ?", /en 10 ans/]]);
  await dites("budget", [["300 euros à 2% ça fait combien en 1 an ? / et en 5 ans ?", /331,22 € en 5 ans/]]);
});
test("installée fin décembre, l'appli commence en janvier : le solde dit se note, une dépense de décembre se demande", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-26T10:00:00") }); const janvier = () => { monde("vide", "budget"); const m = Etat.E.mois["2026-12"]; delete Etat.E.mois["2026-12"]; Etat.E.mois["2027-01"] = { ...m, cle: "2027-01" }; Etat.E.courant = "2027-01"; };
  janvier(); assert.match(await fil().parle("mon solde c'est 1890"), /Compte courant, 1 890 €/); assert.equal(Etat.E.mois["2027-01"].comptes[0].solde, 189000);
  janvier(); assert.doesNotMatch(await fil().parle("1890 sur mon compte, loyer 620 le 5, elec 72 le 8"), /encore décembre/);
});
test("reste des rapports : le gain d'une période, une charge payée, une fiche ouverte par un bout de nom", async () => {
  const { demanderPlan } = await import("../app/js/services/cerveau.js"), Etat = await import("../app/js/etat.js"), args = async (q) => (await demanderPlan(q, {})).actions[0]?.args;
  monde("riche", "patrimoine");
  for (const [q, p] of [["mes placements ont gagné combien ce mois-ci ?", "1m"], ["mes placements sur 7 jours", "court"], ["combien mes placements ont rapporté cette année", "an"], ["mes placements ont perdu combien depuis hier", "court"]]) { const a = await args(q); assert.equal(a?.quoi, "gain", q); assert.equal(a.periode, p, q); }
  { const a = await args("etf monde sur 7 jours"); assert.deepEqual([a.quoi, a.nom, a.periode], ["gain", "ETF Monde", "court"]); } assert.equal((await args("combien j'ai payé internet"))?.nom, "Internet");
  Etat.E.actifs.push({ ...structuredClone(Etat.E.actifs[0]), id: "st", nom: "Studio rue des Lilas", classe: "locatif", enveloppe: null, valeur: 9000000 });
  assert.equal((await demanderPlan("ouvre la fiche du studio", {})).actions[0]?.nom, "actif-fiche"); assert.equal((await args("combien vaut mon studio ?"))?.nom, "Studio rue des Lilas");
  for (const q of ["combien j'ai gagné ce mois-ci ?", "mes revenus ce mois-ci"]) assert.notEqual((await args(q))?.quoi, "gain", q);
  assert.equal((await demanderPlan("comment je peux mettre plus de côté ?", {})).reponse?.id, "epargner-sans-y-penser");
});
test("un virement vers un compte qui n'est pas noté ici ne va jamais sur un autre compte", async () => {
  const { demanderPlan } = await import("../app/js/services/cerveau.js"), Etat = await import("../app/js/etat.js"), pose = () => { monde("simple", "budget"); Etat.E.mois[Etat.E.courant].comptes.push({ id: "ly", personne: "p1", nom: "Lydia", solde: 1000 }); };
  for (const q of ["j'ai viré 30 euros du compte courant vers paypal", "j'ai viré 30 euros du compte courant vers maman", "on a viré 30 euros du compte courant sur mon compte revolut"]) { pose(); const p = await demanderPlan(q, {}); assert.equal(p.actions.length, 1, q); assert.equal(p.actions[0].nom, "ligne-mettre", q); assert.equal(p.actions[0].args.liste, "charges"); assert.equal(p.actions[0].args.montant, 3000); assert.match(p.actions[0].args.nom, /^Virement vers (?:Paypal|Maman|Revolut)$/); }
  pose(); const p = await demanderPlan("j'ai viré 30 euros vers mon compte revolut", {}); assert.equal(p.actions.length, 0); assert.equal(p.question.choix.length, 2);
  for (const q of ["j'ai viré 30 euros du compte courant vers lydia", "j'ai viré 30 euros vers lydia"]) { pose(); const a = (await demanderPlan(q, {})).actions[0]; assert.equal(a.nom, "virement-noter", q); assert.equal(a.args.vers, "ly", q); }
});
test("un titre qui n'est pas noté, et un projet au pluriel", async () => {
  await dites("patrimoine", [["elle est à combien l'action airbus ?", /Je ne vois pas « Airbus » dans ton patrimoine/], ["l'action airbus est à combien", /Je ne vois pas « Airbus »/], ["quel est le prix de l'action airbus", /Je ne vois pas « Airbus »/]]);
  await dites("epargne", [["mets 300 euros de côté pour les vacances", /^300 € de côté pour vacances : c’est déjà fait/]]);
});
test("un achat payé avec le livret : repris du livret, puis dépensé, jamais versé dessus", async () => {
  const { demanderPlan } = await import("../app/js/services/cerveau.js");
  for (const p of ["budget", "epargne", "patrimoine"]) for (const q of ["j'ai acheté des chaussures à 80 euros avec l'argent de mon livret A", "j'ai payé 80 euros de garagiste avec mon livret A"]) {
    monde("riche", p); const { actions } = await demanderPlan(q, {}); assert.equal(actions.length, 2, `${p} ${q}`); const [a, b] = actions;
    if (p === "patrimoine") assert.deepEqual([a.nom, a.args.sens, a.args.montant], ["actif-mouvement", "vente", 8000]); else assert.deepEqual([a.nom, a.args.liste, a.args.repris], ["ligne-mettre", "revenus", true]);
    assert.deepEqual([b.nom, b.args.montant], ["depense-noter", 8000]);
  }
  monde("riche", "patrimoine"); for (const q of ["j'ai acheté 80 euros de bitcoin avec l'argent de mon livret A", "j'ai versé 80 euros sur mon livret A"]) assert.ok(!(await demanderPlan(q, {})).actions.some((a) => a.nom === "depense-noter"), q);
});
