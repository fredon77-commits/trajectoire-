// Deuxième semaine d'essais, lot 4 : un foyer de deux personnes, trois comptes, des charges à venir. Tout est inventé.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-04T18:10:00") });
const { monde, E, M } = await import("./pepite-aide.js"), { echange } = await import("./pepite-fil.js"), { aplanir } = await import("../app/js/pepite/semaine2-4.js"), { lireCorrection } = await import("../app/js/pepite/corriger.js");
const L = (id, nom, montant, jour, compte = "cj") => ({ id, nom, icone: "receipt", montant, etat: "avenir", compte, jour }), P = (id, nom, budget, ops = [], o = {}) => ({ id, nom, icone: "tag", budget, compte: "cj", comptes: ["cj"], ops, ...o });
function foyer(parcours = "epargne") {
  monde("couple", parcours); const m = M(); E().personnes[1].nom = "Léo";
  m.charges = [L("c1", "Loyer", 85000, 3), L("c2", "Mutuelle", 10400, 5), L("c3", "Électricité", 9500, 8), L("c4", "Copropriété", 12000, 10), L("c5", "Assurance auto", 5400, 6), L("c6", "Assurance habitation", 2100, 6), L("c7", "Internet", 2900, 12), L("c8", "Téléphone Léo", 1600, 14, "cn"), L("c9", "Netflix", 1400, 15), L("c10", "Forfait tel", 1200, 16, "cc")];
  m.depenses = [P("d1", "Courses", 40000), P("d2", "Restaurant", 10000), P("d3", "Essence", 12000), P("d4", "Autres dépenses", 5000, [], { fin: true })];
}
const dire = async (...T) => { foyer(); return echange(T); }, un = async (q) => (await dire(q))[0];
const ops = () => M().depenses.flatMap((d) => (d.ops || []).map((o) => [d.nom, o.montant, o.date])), passees = () => M().charges.filter((c) => c.etat === "passe").map((c) => c.nom);

test("T3-10 : « on a mis 500 de coté aujourd'hui » est noté, une question ne l'est pas", async () => {
  for (const q of ["On a mis 500 de coté aujourd'hui", "on a mis 500€ de côté aujourd'hui", "j'ai mis 500 de côté aujourd'hui", "aujourd'hui on a mis 500 de côté", "on a mis de côté 500 aujourd'hui", "nous avons mis 500 de côté aujourd'hui", "on a mi 500 de coté aujourdhui", "j'ai épargné 500 euros aujourd'hui", "on a mis 500 euros de côté ce matin", "j'ai mis 500 de côté"]) { assert.match(await un(q), /\[noté\] 500 € mis de côté(?:$|\. C’est)/, q); assert.equal(M().versements.reduce((t, v) => t + v.montant, 0), 50000, q); }
  for (const q of ["on a mis 500 de côté aujourd'hui ?", "combien on a mis de côté aujourd'hui", "on a pas mis 500 de côté aujourd'hui", "ma soeur a mis 500 de côté aujourd'hui", "on veut mettre 500 de côté aujourd'hui"]) { assert.doesNotMatch(await un(q), /\[noté\]/, q); assert.equal(M().versements.length, 0, q); }
  assert.match(await un("j'ai payé 50 euros de courses aujourd'hui"), /50 €, dans Courses/);
});
test("T3-11 : les charges annoncées comme passées sont cochées", async () => {
  for (const q of ["les deux assurances sont passées", "les deux assurances sont passées ce matin", "les assurances sont passées ce matin", "les 2 assurances sont passées hier", "mes deux assurances ont été prélevées", "les deux assurance son passé", "nos assurances sont tombées aujourd'hui", "les deux assurances ont bien été prélevées"]) { const [a] = await dire(q, "oui"); assert.match(a, /2 changements : Assurance auto.*Assurance habitation/, q); assert.deepEqual(passees(), ["Assurance auto", "Assurance habitation"], q); }
  for (const q of ["La mutuelle a été prélevée avant-hier.", "la mutuelle a ete prelevee avant hier", "la mutuelle est passée avant-hier", "mutuelle prélevée avant-hier", "la mutuelle est tombée cette nuit", "on m'a prélevé la mutuelle avant-hier", "j'ai payé la mutuelle avant-hier", "la mutuelle a été prélevée il y a deux jours", "la mutuelle a été débitée samedi", "La mutuelle a été prélevée hier"]) { assert.match(await un(q), /^\[noté\] Mutuelle, 104 € : déjà passée$/, q); assert.deepEqual(passees(), ["Mutuelle"], q); }
  assert.match(await un("le loyer est passé"), /Loyer, 850 € : déjà passée/);
});
test("T3-11 : un nombre qui ne va pas, un doute, un « pas », un autre mois : rien n'est coché sans demander", async () => {
  assert.match(await un("les trois assurances sont passées"), /Je vois 2 charges avec « assurance ».*Laquelle est passée/); assert.match(await un("les deux loyers sont passés"), /qu’une ligne de ce nom.*« Loyer »/);
  for (const q of ["les assurances ne sont pas passées", "la mutuelle a pas été prélevée avant-hier", "la mutuelle sera prélevée après-demain", "la mutuelle devrait être passée hier", "les deux assurances sont chères", "la mutuelle est prélevée quand ?", "est-ce que les deux assurances sont passées ?", "ma fille est tombée hier", "les assurances sont passées à 60 euros", "la mutuelle a été prélevée la semaine dernière"]) { await un(q); assert.deepEqual(passees(), [], q); }
  assert.match(await un("la mutuelle a été prélevée la semaine dernière"), /on est sur janvier. Je note « Mutuelle » comme déjà passée en janvier/);
});
test("T3-12 : un nouvel abonnement est une charge de plus", async () => {
  for (const q of ["on a un nouvel abonnement salle de sport 25 euros le 6 sur le compte de Léo", "j'ai un nouvel abonnement salle de sport à 25 euros le 6 sur le compte de Léo", "il y a un nouvel abonnement salle de sport 25€ le 6 sur le compte de Léo", "on a un nouvel abonement salle de sport 25 euros le 6 sur le compte de Léo", "nous avons un nouvel abonnement salle de sport 25 euros le 6 sur le compte de Léo", "Nouvel abonnement salle de sport 25 euros le 6 sur le compte de Léo"]) { await un(q); const c = M().charges.at(-1); assert.deepEqual([M().charges.length, c.nom, c.montant, c.jour, c.compte], [11, "Sport", 2500, 6, "cn"], q); assert.equal(M().comptes[1].solde, 70000, q); }
  for (const q of ["on a combien d'abonnements ?", "on a un nouvel abonnement à 25 euros, c'est trop ?", "mon voisin a un nouvel abonnement salle de sport 25 euros"]) { await un(q); assert.equal(M().charges.length, 10, q); }
});
test("T3-13 : « il y en a eu pour 46,15 » est la somme de la dépense", async () => {
  for (const q of ["Bonjour, j'ai fait mes courses au supermarché cet après-midi, il y en a eu pour 46,15 euros.", "J'ai fait mes courses cet après-midi, il y en a eu pour 46,15 euros.", "courses ce matin, y en a eu pour 46,15", "j'ai fait les courses, y'en a eu pour 46,15 euros", "on a fait les courses yen a eu pour 46,15", "j'ai fait mes courses, j'en ai eu pour 46,15 euros", "j'ai fait mes courses, il y en avait pour 46,15 euros"]) { await un(q); assert.deepEqual(ops(), [["Courses", 4615, "2027-01-04"]], q); }
  await un("resto hier soir il y en a eu pour 38 euros"); assert.deepEqual(ops(), [["Restaurant", 3800, "2027-01-03"]]);
  for (const q of ["il y en a eu pour 46 euros", "faut que j'aille au garage il y en a pour 300 euros", "le garagiste a dit qu'il y en aurait pour 300 euros", "mon frère a fait les courses il y en a eu pour 46 euros", "on aurait dû faire les courses il y en avait pour 46 euros"]) { await un(q); assert.deepEqual(ops(), [], q); }
});
test("T3-14 : « si on arrêtait Netflix » compte l'abonnement, pas la Bourse", async () => {
  for (const q of ["et si on arrêtait netflix on gagnerait combien par an ?", "et si on résiliait netflix, on gagnerait combien par an ?", "si j'arrêtais netflix je gagnerais combien ?", "si on arretait netflix on economiserait combien par an", "on gagnerait combien par an si on arrêtait netflix ?", "et si on supprimait netflix ça ferait combien par an ?", "si je résiliais netflix ca me rapporterait combien", "si on arrête netflix on gagne combien par an ?"]) assert.match(await un(q), /« Netflix », c’est 14 € .*par mois.*168 €/, q);
  for (const q of ["si on plaçait 100 euros par mois on gagnerait combien par an ?", "si j'arrêtais de travailler je gagnerais combien ?", "si j'arrêtais de fumer je gagnerais combien par an ?", "si je coupe le chauffage je gagne combien ?"]) assert.doesNotMatch(await un(q), /Sans, tu gardes/, q);
  assert.match(await un("j'ai arrêté netflix"), /Supprimer « Netflix »/);
});
test("T3-15 : le jour dit après le compte est bien le jour de la dépense", async () => {
  const cas = [["j'ai payé 23 euros de courses avec le compte commun hier", "03"], ["j'ai payé 23 euros de courses avec le compte commun hier soir", "03"], ["j'ai payé 23 euros de courses sur le compte commun avant-hier", "02"], ["on a payé 23 de courses avec le compte joint samedi", "02"], ["courses 23 euros avec la carte du compte joint hier", "03"], ["j'ai payé 23 euros de courses sur le compte de Léo hier", "03"], ["j'ai payé 23 euros de courses hier avec le compte commun", "03"], ["j'ai payé 23 euros de courses avec le compte commun le 2", "02"], ["j'ai payé 23 euros de courses avec le compte commun ce matin", "04"], ["j'ai payé 23 euros de courses avec le compte commun", "04"]];
  for (const [q, j] of cas) { await un(q); assert.deepEqual(ops(), [["Courses", 2300, `2027-01-${j}`]], q); }
  assert.match(await un("j'ai viré 50 euros sur le compte commun hier"), /Depuis quel compte/);
});
test("T3-16 : « au fait c'était 5,20 le pain » corrige, et ne note rien de plus", async () => {
  for (const [q, c, v] of [["j'ai payé 4,20 euros de pain", "au fait c'était 5,20 le pain", 520], ["j'ai payé 4,20 euros de pain", "au fait le pain c'était 5,20", 520], ["j'ai payé 4,20 euros de pain", "au fait, c'était 5,20", 520], ["j'ai payé 19 euros de courses", "je me suis trompé, les courses m'ont coûté 21 euros et non 19", 2100], ["j'ai payé 19 euros de courses", "erreur, les courses ont coûté 21 euros", 2100], ["j'ai payé 19 euros de courses", "jme sui trompé les courses mon couté 21 euros", 2100]]) { const [, r] = await dire(q, c, "oui"); assert.match(r, /^\[carte\]/, c); assert.deepEqual(ops().map((o) => o[1]), [v], c); }
  const [, , , r] = await dire("coiffeur 19 euros", ">Déjà payé", ">Autres", "je me suis trompé, le coiffeur m'a pris 21 euros et non 19."); assert.match(r, /Coiffeur, 19 € → Coiffeur, 21 €/);
  await dire("j'ai payé 26 euros de courses", "au fait j'ai payé 12 euros de pain"); assert.deepEqual(ops().map((o) => o[1]), [2600, 1200]);
  for (const q of ["au fait combien il me reste ?", "au fait j'ai payé 12 euros de pain", "au fait mon loyer c'est 860", "le coiffeur m'a pris 21 euros", "l'essence m'a coûté 40 euros"]) assert.equal(lireCorrection(q), null, q);
});
test("T3-16 : pendant une question, la somme corrigée est celle qui attend, jamais une dépense d'avant", async () => {
  for (const [q, c, t] of [["courses 326 euros", "en fait c'était 325 les courses", /^325 € pour « Courses »/], ["crêpes 26 euros", "au fait c'était 25 les crêpes", /^25 € pour « Crêpes »/], ["coiffeur 19 euros", "je me suis trompé, le coiffeur m'a pris 21 euros et non 19.", /^21 € pour « Coiffeur », je les range où/]]) { const [, , r] = await dire("j'ai payé 4,20 euros de pain", q, c); assert.match(r, t, c); assert.deepEqual(ops().map((o) => o[1]), [420], c); }
  await dire("j'ai payé 4,20 euros de pain", "courses 326 euros", "en fait c'était 325 les courses", ">Déjà payé"); assert.deepEqual(ops().map((o) => o[1]), [420, 32500]);
});
test("T3-17 : « et l'électricité ? » après la date de la mutuelle", async () => {
  for (const q of ["Quand ma mutuelle sera-t-elle prélevée ?", "quand passe la mutuelle ?", "la mutuelle c'est quel jour ?"]) { const [, a, b, c] = await dire(q, "Et l'électricité ?", "Et la copropriété ?", "et internet"); assert.match(a, /^Électricité : 95 €, le 8/, q); assert.match(b, /^Copropriété : 120 €, le 10/, q); assert.match(c, /^Internet : 29 €, le 12/, q); }
  assert.match((await dire("quand passe la mutuelle ?", "et l'assurance ?"))[1], /Assurance auto : 54 €, le 6. Assurance habitation : 21 €, le 6/); assert.match((await dire("quand passe la mutuelle ?", "et la copro ?"))[1], /^Copropriété : 120 €/);
  assert.match(await un("c'est quoi une copropriété ?"), /immeuble/); assert.match((await dire("comment payer moins d'électricité ?", "et la mutuelle ?"))[1], /complémentaire santé|^Mutuelle : 104 €/); assert.match((await dire("quand passe la mutuelle ?", "et combien il me reste ?"))[1], /il te restera/); assert.match((await dire("quand passe la mutuelle ?", "merci"))[1], /plaisir/);
});
test("T3-18 : « également » ne change pas la dépense", async () => {
  for (const [q, n] of [["J'ai également réglé le coiffeur, 19 euros", "Coiffeur"], ["j'ai egalement réglé la pharmacie, 8 euros", "Pharmacie"], ["nous avons également payé le coiffeur 19 euros", "Coiffeur"], ["on a ensuite réglé le coiffeur, 19 euros", "Coiffeur"], ["j'ai enfin payé le coiffeur 19 euros", "Coiffeur"], ["J'ai réglé le coiffeur, 19 euros", "Coiffeur"], ["j'ai aussi réglé le coiffeur, 19 euros", "Coiffeur"]]) assert.match(await un(q), new RegExp(`€ pour « ${n} », je les range où`), q);
  await un("on a également fait des courses pour 32 euros"); assert.deepEqual(ops(), [["Courses", 3200, "2027-01-04"]]); await un("je veux également régler le coiffeur 19 euros"); assert.deepEqual(ops(), []);
  assert.match((await dire("la mutuelle est passée", "l'électricité également"))[1], /Électricité, 95 € : déjà passée/);
});
test("T3-19 : « a bien été prélevée » : la confirmation, et rien d'autre", async () => {
  for (const q of ["Ma mutuelle a bien été prélevée ce matin", "ma mutuelle a été bien prélevée", "ma mutuelle a déjà été prélevée", "ma mutuelle a enfin été prélevée", "la mutuelle est bien passée", "la mutuelle a bien ete debitee hier", "la mutuelle vient d'être prélevée", "la mutuelle a bien été payée"]) assert.match(await un(q), /^\[noté\] Mutuelle, 104 € : déjà passée$/, q);
  for (const q of ["la mutuelle n'a pas bien été prélevée", "la mutuelle a bien été augmentée", "ma mutuelle a bien été prélevée ?"]) { await un(q); assert.deepEqual(passees(), [], q); }
});
test("T3-20 : « remettez les fleurs » fait revenir ce qui vient d'être supprimé", async () => {
  const D = ["fleurs 15 euros", ">Une dépense déjà faite", ">Autres", "Supprimez les fleurs, s'il vous plaît.", "oui"];
  for (const q of ["Je me suis trompé, remettez les fleurs.", "Remettez les fleurs.", "remets les fleurs", "finalement remets les fleurs stp", "tu peux remettre les fleurs ?", "rajoute les fleurs", "remets-les", "Annulez."]) { await dire(...D, q); assert.deepEqual(ops(), [["Autres dépenses", 1500, "2027-01-04"]], q); }
  const [, , n] = await dire("supprime netflix", "oui", "remets netflix"); assert.match(n, /annulé : Netflix/); assert.equal(M().charges.length, 10);
  const R = await dire(...D, "remets le parfum", ">Non"); assert.match(R[5], /La dernière chose supprimée, c’est « Fleurs ». Je la remets/); assert.deepEqual(ops(), []);
  assert.match(await un("remets les courses à 300"), /400 € → 300 €/); await dire("supprime netflix", "oui", "remets le loyer à 860"); assert.equal(M().charges.length, 9);
});
test("T3-21 : l'appli n'était pas encore là, elle le dit au lieu de comparer à 0 €", async () => {
  const avec = async (jours, q, jour = "07") => { mock.timers.setTime(new Date(`2027-01-${jour}T12:00:00`).getTime()); foyer(); M().depenses[0].ops = [{ id: "o1", montant: 6290, note: "", date: "2027-01-05" }]; const v = JSON.parse(JSON.stringify(M())); v.cle = "2026-12"; v.depenses[0].ops = jours.map((j, i) => ({ id: `v${i}`, montant: 3000, note: "", date: `2026-12-${j}` })); E().mois["2026-12"] = v; const r = (await echange([q]))[0]; mock.timers.setTime(new Date("2027-01-04T18:10:00").getTime()); return r; };
  for (const q of ["Est-ce que je dépense plus que d'habitude ?", "je dépense plus que le mois dernier ?", "on dépense plus en courses que le mois dernier ?"]) assert.match(await avec(["26", "30"], q), /^Je n’ai pas encore assez de recul pour comparer : ta première dépense notée ici est du 26 décembre/, q);
  assert.match(await avec(["02", "30"], "Est-ce que je dépense plus que d'habitude ?"), /62,90 € ce mois-ci, contre 30 €.*32,90 € de plus/); assert.match(await avec(["26"], "Est-ce que je dépense plus que d'habitude ?", "28"), /contre 30 €.*Attention : ta première dépense notée ici est du 26 décembre/);
});
test("aplanir ne touche ni une question, ni une phrase sans chiffre", () => {
  for (const q of ["on a mis 500 de côté aujourd'hui ?", "on a également fait les courses", "aujourd'hui", "", "loyer 850 sur le compte commun le 3", "j'ai donc 300 euros de courses par mois", "mon livret a est à 3200"]) assert.equal(aplanir(q), q);
});
