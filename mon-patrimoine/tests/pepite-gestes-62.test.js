// Les gestes dits avec des mots courants : crédits, mois prochain, comptes, renommer, supprimer, reprises. Un test par défaut : les phrases vues, d'autres façons de les dire, et des phrases voisines qui ne doivent pas bouger. Tout est inventé.
import { test } from "node:test"; import assert from "node:assert/strict";
import { E, M, CLE, monde, propres, figer } from "./pepite-aide.js"; import { echange, ecrit, fil } from "./pepite-fil.js";
const { moisNom, moisReel } = await import("../app/js/etat.js"), { decaler } = await import("../app/js/calculs/budget.js");
const SUIVANT = decaler(CLE, 1), SUIV = moisNom(SUIVANT), nomSuiv = SUIV.split(" ")[0], ICI = moisNom(CLE).split(" ")[0], AVANT = decaler(CLE, -1), nomAvant = moisNom(AVANT).split(" ")[0], cap = (s) => s[0].toUpperCase() + s.slice(1);
const cent = (l, nom) => M()[l].find((x) => x.nom === nom)?.montant, solde = (nom) => M().comptes.find((c) => c.nom === nom)?.solde, noms = (l) => M()[l].map((x) => x.nom);
/** Une conversation dans un monde neuf ; rend la dernière réponse. */
async function dire(quoi, parcours, phrases, avant) { monde(quoi, parcours); avant?.(); figer(); return (await echange([phrases].flat())).at(-1); }
/** Rien d'écrit, quelle que soit la réponse. */
async function muette(quoi, parcours, phrases, avant) { monde(quoi, parcours); avant?.(); figer(); const x = ecrit(), R = await echange([phrases].flat()); assert.equal(ecrit(), x, [phrases].flat().join(" => ")); return R.at(-1); }
const REFUS = /habilitée/, PERDUE = /pas compris|pas sûre d’avoir bien compris|ne sais pas répondre/;
const streaming = () => { M().charges.push({ id: "cs", nom: "Streaming", icone: "tv", montant: 1399, etat: "avenir", compte: "cc", jour: 12 }, { id: "cm", nom: "Mutuelle", icone: "heart", montant: 4500, etat: "avenir", compte: "cc" }); M().comptes.push({ id: "cv", personne: "p1", nom: "Vacances", solde: 120000 }); };

test("1. un crédit : ce qu'il reste ou la mensualité, jamais 18 000 € par mois", async () => {
  for (const q of ["c'est possible d'ajouter un crédit ?", "je peux ajouter un credit ?", "peut on rajouter un pret ?", "ajoute un crédit", "je voudrais noter un credit", "jaimerai ajouter un credit conso", "peut-on ajouter un emprunt ?", "ajouter un credit voiture"]) {
    assert.match(await muette("riche", "patrimoine", q), /ce qu’il te reste à rembourser, ou ce que tu paies chaque mois \?/, q);
    assert.match(await muette("riche", "patrimoine", [q, "18000"]), /18 000 € pour « .+ », c’est ce qu’il te reste à rembourser, ou ce que tu paies chaque mois \?/, q);
    for (const p of ["budget", "epargne"]) { const r = await muette("riche", p, [q, "18000"]); assert.match(r, /18 000 € par mois pour « .+ », c’est bien ça \?/, `${p} ${q}`); assert.doesNotMatch(r, /reste à rembourser|patrimoine/, q); }
  }
  await dire("riche", "patrimoine", ["c'est possible d'ajouter un crédit ?", "18000", ">Ce qu’il"]); assert.equal(noms("charges").length, 3); assert.deepEqual([E().actifs.at(-1).valeur, /credit/.test(E().actifs.at(-1).classe)], [1800000, true]);
  await dire("riche", "budget", ["c'est possible d'ajouter un crédit ?", "210"]); assert.equal(M().charges.at(-1).montant, 21000);
  await dire("riche", "patrimoine", ["ajoute un credit de 250 euros par mois"]); assert.equal(M().charges.at(-1)?.montant, 25000);
});

test("2. « le mois prochain le loyer augmente de 15 euros » : le mois affiché ne bouge pas", async () => {
  const L = ["le mois prochain le loyer augmente de 15 euros", "le loyer augmente de 15 euros le mois prochain", `en ${nomSuiv} le loyer augmente de 15 euros`, `a partir de ${nomSuiv} mon loyer augmente de 15 euros`, `le loyer prend 15 euros de plus a partir de ${nomSuiv}`, "le mois prochain mon loyer passe a 615", "à partir du mois prochain le loyer sera de 615 euros", "le mois prochain on m'augmente le loyer de 15 euros", `le proprio augmente le loyer de 15 euros en ${nomSuiv}`];
  for (const q of L) {
    monde("riche", "epargne"); const f = fil(); assert.match(await f.parle(q), new RegExp(`Loyer 600 € → 615 € à partir de ${nomSuiv}, ${ICI} ne bouge pas`), q); assert.equal(cent("charges", "Loyer"), 60000);
    assert.match(await f.parle("oui"), new RegExp(`${cap(nomSuiv)} n’est pas encore préparé : je garde ce changement`), q); assert.equal(cent("charges", "Loyer"), 60000, q);
    await f.parle(`prépare ${nomSuiv}`); assert.equal(E().courant, SUIVANT); assert.equal(cent("charges", "Loyer"), 61500, q); assert.equal(E().mois[CLE].charges[0].montant, 60000);
  }
  // Le mois suivant déjà prêt, et l'annulation
  monde("riche", "epargne"); const f = fil(); await f.parle(`prépare ${nomSuiv}`); await f.parle(`affiche ${ICI}`); await f.parle(`a partir de ${nomSuiv} internet augmente de 3 euros`); await f.parle("oui"); assert.equal(E().mois[SUIVANT].charges[1].montant, 2800); assert.equal(cent("charges", "Internet"), 2500); await f.parle("annule"); assert.equal(E().mois[SUIVANT].charges[1].montant, 2500);
  assert.match(await dire("riche", "epargne", ["le mois prochain le loyer augmente de 15 euros", "oui", "en fait 20"]), /600 € → 620 €/); assert.match(await dire("riche", "epargne", ["le mois prochain le loyer augmente de 15 euros", "en fait 20"]), /600 € → 620 €/);
  // Ce qui ne dit pas quel mois, ou pas quelle ligne : une question, rien d'écrit
  assert.match(await muette("riche", "epargne", "l'année prochaine le loyer augmente de 15 euros"), /à partir de quel mois/); assert.match(await muette("riche", "epargne", `mon loyer d'atelier passe à 740 euros en ${nomSuiv}`), /Tu parles de « Loyer » \?/);
  // Voisines
  await dire("riche", "epargne", ["internet augmente de 3 euros"]); assert.equal(cent("charges", "Internet"), 2800); await dire("riche", "epargne", ["le loyer passe a 615", "oui"]); assert.equal(cent("charges", "Loyer"), 61500);
  for (const q of ["le mois prochain je mets combien de côté ?", "le mois prochain ça ira mieux", `est-ce que le loyer augmente en ${nomSuiv} ?`, "si le loyer augmente de 15 euros le mois prochain ?"]) await muette("riche", "epargne", q);
});

test("3. deux comptes donnés d'un coup : deux comptes, pas deux dépenses", async () => {
  for (const [q, A] of [["jai 2 comptes un a la poste 450 et un credit agricole 1200", { "La Poste": 45000, "Crédit Agricole": 120000 }], ["j'ai deux comptes, un à la bnp 800 et un chez boursorama 150", { BNP: 80000, Boursorama: 15000 }], ["jai 2 comptes bancaires lcl 300 euros et fortuneo 1500", { LCL: 30000, Fortuneo: 150000 }], ["j'ai un compte à la poste avec 450 euros et un autre au credit agricole avec 1200", { "La Poste": 45000, "Crédit Agricole": 120000 }], ["mes comptes : lcl 800, revolut 40", { LCL: 80000, Revolut: 4000 }], ["450 a la poste et 1200 au credit agricole", { "La Poste": 45000, "Crédit Agricole": 120000 }], ["jai 3 comptes, lcl 300, n26 80 et fortuneo 1000", { LCL: 30000, N26: 8000, Fortuneo: 100000 }], ["on a deux comptes : la banque postale 450 et le crédit agricole 1200", { "La Banque Postale": 45000, "Crédit Agricole": 120000 }]]) for (const p of ["epargne", "budget"]) {
    await dire("vide", p, [q, "oui"]); assert.deepEqual(Object.fromEntries(M().comptes.map((c) => [c.nom, c.solde])), A, `${p} ${q}`); assert.deepEqual(M().depenses, [], q); assert.deepEqual(M().charges, [], q);
  }
  // Voisines : deux loyers, deux crédits, des dépenses
  monde("simple", "epargne"); await echange(["j'ai payé 45 euros de courses et 12 de resto", "oui"]); assert.equal(M().comptes.length, 1); assert.equal(M().depenses[0].ops.length, 2);
  for (const q of ["j'ai 2 loyers un a paris 450 et un a lyon 1200", "j'ai 2 credits un auto 210 et un conso 90"]) { await dire("vide", "epargne", [q, "oui"]); assert.equal(M().comptes.length, 1, q); }
});

test("4. le mois a changé et le nouveau n'est pas prêt : quel mois ?", async () => {
  const vieux = () => { const x = E(), m = x.mois[CLE]; delete x.mois[CLE]; m.cle = AVANT; x.mois[AVANT] = m; x.courant = AVANT; for (const d of m.depenses) for (const o of d.ops) o.date = `${AVANT}-01`; };
  for (const q of ["j'ai dépensé 12 euros au restaurant", "jai depensé 12e au resto", "resto 12 euros payé", "je viens de payer 12 euros au restaurant", ...(new Date().getDate() > 1 ? ["hier j'ai mis 12 euros au restaurant"] : []), "12 euros au resto", "j'ai reçu ma caf 200", "mon compte est à 640", "j'ai mis 50 euros de côté"]) { const r = await muette("riche", "epargne", q, vieux); if (/c’est déjà payé/.test(r)) continue; assert.match(r, new RegExp(`On est en ${ICI}, et ce mois n’est pas encore préparé\\..+ quel mois \\? \\[Préparer ${ICI}`), q); }
  for (const rep of [`>Préparer`, ICI, `prépare ${ICI}`, "le nouveau mois"]) { const r = await dire("riche", "epargne", ["j'ai dépensé 12 euros au restaurant", rep], vieux); assert.match(r, new RegExp(`${cap(ICI)} est prêt, avec tes lignes reprises\\. 12 €, dans Restaurant`), rep); assert.equal(E().courant, CLE); assert.equal(M().depenses[1].ops.length, 1); assert.equal(E().mois[AVANT].depenses[1].ops.length, 0); }
  for (const rep of [`>En ${nomAvant}`, `en ${nomAvant}`, "le mois affiché"]) { await dire("riche", "epargne", ["j'ai dépensé 12 euros au restaurant", rep], vieux); assert.equal(E().courant, AVANT); assert.equal(E().mois[CLE], undefined); assert.equal(M().depenses[1].ops.length, 1, rep); }
  // Tout d'un coup, et l'annulation rend l'état d'avant
  await dire("riche", "epargne", ["j'ai payé 42 euros de courses et 30 d'essence", ">Préparer", "oui"], vieux); assert.equal(M().depenses[0].ops.length, 1); assert.equal(M().depenses[2].ops.length, 1); assert.equal(E().courant, CLE);
  monde("riche", "epargne"); vieux(); const x = ecrit(); await echange(["j'ai dépensé 12 euros au restaurant", ">Préparer", "annule"]); assert.equal(ecrit(), x);
  // Voisines : le mois est dit, ou le mois réel est là
  await dire("riche", "epargne", [`en ${nomAvant} j'ai payé 12 euros de resto`], vieux); assert.equal(M().depenses[1].ops.length, 1); await dire("riche", "epargne", ["j'ai dépensé 12 euros au restaurant"]); assert.equal(M().depenses[1].ops.length, 1); await muette("riche", "epargne", ["j'ai dépensé 12 euros au restaurant", "laisse tomber"], vieux);
});

test("5. « Comment j'appelle… ? » : tout texte est le nouveau nom", async () => {
  for (const nom of ["Vacances Espagne", "Compte 2", "pour les impôts", "Le bas de laine"]) { assert.match(await dire("simple", "epargne", ["on peut renommer un compte ?", nom]), /s’appelle maintenant/, nom); assert.notEqual(M().comptes[0].nom, "Compte courant"); }
  for (const [nom, N] of [["disney +", "Disney +"], ["Canal plus", "Canal plus"], ["box free", "Box free"], ["orange 5g", "Orange 5g"], ["c'est free", "Free"]]) { await dire("simple", "budget", ["peut-on renommer une charge ?", "internet", nom]); assert.equal(M().charges[1].nom, N, nom); }
  await dire("simple", "budget", ["on peut renommer une dépense ?", "restaurant", "sorties entre copains"]); assert.equal(M().depenses[1].nom, "Sorties entre copains"); await dire("simple", "budget", ["renomme restaurant en sorties"]); assert.equal(M().depenses[1].nom, "Sorties"); await dire("simple", "budget", ["appelle mon compte courant fortuneo", "oui"]); assert.equal(M().comptes[0].nom, "Fortuneo");
  await dire("simple", "budget", ["peut-on renommer une charge ?", "internet", "j'ai payé 12 euros au resto"]); assert.equal(M().charges[1].nom, "Internet"); assert.equal(M().depenses[1].ops.length, 1); // elle parle d'autre chose : la question tombe
  for (const non of ["annule", "laisse tomber", "non"]) await muette("simple", "budget", ["peut-on renommer une charge ?", "internet", non]); assert.match(await muette("simple", "epargne", ["renomme mon compte courant", "combien il me reste ?"]), /il te restera/);
});

test("6. ajouter un compte : la banque est son nom, le solde dit est gardé", async () => {
  for (const [q, rep, nom, s] of [["peut-on ajouter un compte courant ?", "chez la banque postale avec 640 euros", "La Banque Postale", 64000], ["ajoute un compte", "lcl 300", "LCL", 30000], ["peut-on ajouter un compte ?", "la bnp avec 200 dessus", "BNP", 20000]]) { await dire("simple", "epargne", [q, rep, "oui"]); assert.equal(solde(nom), s, rep); }
  for (const [rep, nom] of [["boursorama", "Boursorama"], ["ing", "ING"], ["revolut", "Revolut"], ["c'est chez hello bank", "Hello bank!"], ["credit agricole", "Crédit Agricole"]]) { const r = await muette("simple", "epargne", ["je voudrais enregistrer un nouveau compte bancaire", rep]); assert.match(r, /Combien il y a sur/, rep); assert.doesNotMatch(r, PERDUE); await dire("simple", "epargne", ["je voudrais enregistrer un nouveau compte bancaire", rep, "150"]); assert.equal(M().comptes.at(-1).solde, 15000, rep); assert.match(M().comptes.at(-1).nom, new RegExp(nom.slice(0, 5), "i"), rep); }
  await dire("simple", "epargne", ["ajoute un compte n26 avec 80 euros"]); assert.equal(solde("N26"), 8000); await muette("simple", "epargne", ["peut-on ajouter un compte ?", "non"]); assert.match(await muette("simple", "epargne", ["peut-on ajouter un compte ?", "combien il me reste ?"]), /il te restera/);
});

test("7. un livret n'est pas un livre", async () => {
  for (const q of ["c'est possible de rajouter un livret A ?", "je peux ajouter mon livret A ?", "ajoute un livret", "je voudrais ajouter un livret", "peut on noter un livret a ?", "ajoute mon ldds", "je peux ajouter un livret jeune ?", "rajoute mon livret"]) for (const p of ["budget", "epargne"]) { const r = await muette("simple", p, q); assert.doesNotMatch(r, /Culture/, `${p} ${q}`); if (p === "budget") assert.doesNotMatch(r, /épargne|placement|patrimoine/i, q); }
  for (const p of ["budget", "epargne"]) { await dire("simple", p, ["ajoute 12 euros de livres", "oui"]); assert.doesNotMatch(JSON.stringify(M().comptes), /ivre/); } await dire("simple", "epargne", ["j'ai mis 50 euros sur mon livret a"]); assert.equal(M().versements[0].montant, 5000);
});

test("8. « tout est passé sauf le loyer », « … et l'électricité aussi »", async () => {
  const neuf = () => { M().charges[0].etat = "avenir"; }, etats = () => M().charges.map((c) => (/passe|inclus/.test(c.etat) ? 1 : 0)).join("");
  for (const [q, x] of [["tout est passé sauf le loyer", "011"], ["toutes les charges sont passées sauf le loyer", "011"], ["tout est deja passé mais pas le loyer", "011"], ["tout a été prelevé sauf internet et l'electricité", "100"], ["sauf le loyer tout est passé", "011"], ["tout est passé à part internet", "101"], ["le loyer est passé et l'electricité aussi", "101"], ["le loyer est passé, l'electricité aussi", "101"], ["internet est passé et le loyer aussi", "110"], ["le loyer est passé mais pas internet", "100"], ["le loyer et l'électricité sont passés", "101"], ["tout est passé", "111"]]) { await dire("simple", "budget", [q, "oui"], neuf); assert.equal(etats(), x, q); }
  assert.match(await muette("simple", "budget", "tout n'est pas passé"), /Dis-moi ce qui n’est pas encore passé/); await muette("simple", "budget", "tout est passé sauf erreur");
  await dire("simple", "budget", ["tout est arrivé sauf la caf", "oui"]); assert.equal(M().revenus[1].etat, "avenir"); assert.equal(M().charges.length, 3);
});

test("9. résilier ou supprimer avec des mots courants, toujours avec une confirmation", async () => {
  for (const [q, nom] of [["vire le streaming jlai résilié", "Streaming"], ["jai resilié internet, enleve le", "Internet"], ["j'ai résilié internet donc tu peux l'enlever", "Internet"], ["j'ai arrêté le streaming", "Streaming"], ["suprime la mutuelle", "Mutuelle"], ["j'ai résilié mon abonnement internet", "Internet"], ["jai resilié ma mutuelle", "Mutuelle"], ["enlève le streaming, je l'ai résilié hier", "Streaming"], ["je n'ai plus internet", "Internet"], ["j'ai mis fin a mon abonnement internet", "Internet"], ["resilie internet", "Internet"], ["arrete la mutuelle", "Mutuelle"], ["je me suis desabonné du streaming", "Streaming"], ["annule la mutuelle", "Mutuelle"]]) { const r = await muette("simple", "budget", q, streaming); assert.match(r, new RegExp(`Supprimer « ${nom} » \\?`), q); assert.doesNotMatch(r, /Pas compris/, q); await dire("simple", "budget", [q, "oui"], streaming); assert.ok(!noms("charges").includes(nom), q); await muette("simple", "budget", [q, "non"], streaming); }
  for (const q of ["supprime mon compte vacances", "supprime le compte vacances", "vire le compte vacances", "retire le compte vacances car je l'ai fermé", "j'ai fermé mon compte vacances"]) { assert.match(await muette("simple", "epargne", q, streaming), /Un compte, je ne le supprime jamais moi-même.*étape des comptes/, q); await dire("simple", "epargne", [q, "oui"], streaming); assert.notEqual(solde("Vacances"), undefined, q); } // un compte emporte ses lignes : elle ouvre l'étape
  assert.match(await muette("simple", "epargne", "supprime le compte zikbox que j'ai créé par erreur"), /pas de compte « Zikbox »/);
  // Voisines
  assert.match(await muette("simple", "patrimoine", "jai un compte en espagne jlai jamais declaré"), /tu déclares chaque compte/);
  for (const q of ["j'ai arrêté de fumer", "j'ai résilié mon abonnement", "comment resilier internet ?", "vire 50 euros sur le compte vacances", "supprime mon compte mon cap", "supprimer mon compte et tout ce qu'il y a dedans", "j'ai arrêté le sport", "arrête"]) assert.doesNotMatch(await muette("simple", "epargne", q, streaming), /Supprimer « /, q);
});

test("10. « peut-on… », « je peux… » : une question, puis le geste ; un poste à soi n'est jamais hors sujet", async () => {
  const L = [["est ce que c possible dajouter un abonement ?", /combien par mois/], ["je peux noter une dépense que j'ai faite ?", /op-neuve/], ["on peut ajouter ma fille jade au foyer ?", /ajouter Jade/], ["je peux ajouter mon fils ?", /Quel est son prénom \?/], ["on peut enlever une dépense ?", /Laquelle je supprime \?/], ["possible de renommer une ligne ?", /Laquelle je renomme \?/], ["je peux changer mon matelas ?", /combien au minimum/], ["je peux noter une vente ?", /Sur quelle ligne \?/], ["je peux noter un versement ?", /Sur quelle ligne \?/], ["je peux noter un achat d'action ?", /Sur quelle ligne \?/], ["je peux corriger une vente ?", /aucune vente notée/], ["je peux supprimer un versement ?", /aucun versement noté/], ["je peux supprimer un achat d'action ?", /aucun achat noté/], ["je peux noter un actif ?", /actif-ajouter/], ["je peux corriger un actif ?", /Lequel je mets à jour \?/], ["je peux supprimer un actif ?", /Lequel je supprime \?/], ["peut-on modifier un placement ?", /Lequel je mets à jour \?/], ["on peut ajouter quelqu'un ?", /Quel est son prénom \?/], ["peut on changer une dépense ?", /Laquelle je corrige \?/]];
  for (const [q, re] of L) { const r = await muette("riche", "patrimoine", q); assert.match(r, re, q); assert.doesNotMatch(r, REFUS, q); assert.doesNotMatch(r, PERDUE, q); }
  assert.match(await dire("riche", "patrimoine", ["je peux changer mon matelas ?", "400"]), /Matelas 200 € → 400 €/); assert.match(await dire("riche", "patrimoine", ["on peut enlever une dépense ?", "les courses"]), /Supprimer « Courses » \?/); assert.match(await dire("riche", "patrimoine", ["on peut enlever une dépense ?", "le resto"]), /rien noté dans « Restaurant »/); assert.match(await dire("riche", "patrimoine", ["possible de renommer une ligne ?", "le resto"]), /Comment j’appelle « Restaurant » \?/); assert.match(await dire("riche", "patrimoine", ["on peut ajouter quelqu'un ?", "Léa"]), /ajouter Léa/);
  const loisirs = () => M().depenses.push({ id: "dl", nom: "Loisirs", icone: "gift", budget: 6000, compte: "cc", ops: [] });
  for (const q of ["loisirs", "le resto", "restaurant", "les loisirs ?", "et le resto ?", "loisirs ça donne quoi", "courses", "essence", "la caf"]) for (const p of ["budget", "epargne", "patrimoine"]) assert.doesNotMatch(await muette("riche", p, q, loisirs), REFUS, `${p} ${q}`);
  for (const q of ["raconte une blague", "quel est le meilleur restaurant de Lyon ?", "j'aime le sport", "comment coiffer mes cheveux ?"]) assert.match(await muette("riche", "epargne", q, loisirs), REFUS, q);
  assert.doesNotMatch(await muette("riche", "budget", "je peux noter un versement ?"), /épargne|placement/i);
});

test("11. « non, 430 » après un compte ajouté, un virement ou une hausse", async () => {
  for (const x of ["en fait 430", "non 430", "non, c'était 430", "oups 430"]) { await dire("simple", "epargne", ["ajoute un compte revolut avec 340 euro dessus", x, "oui"]); assert.equal(solde("Revolut"), 43000, x); assert.equal(M().comptes.length, 2); }
  for (const [x, v] of [["non 500", 50000], ["non 80", 8000], ["en fait c'était 80", 8000], ["oups 80", 8000]]) { await dire("simple", "epargne", ["jai viré 50 euros de vacances vers courant", x], streaming); assert.equal(solde("Vacances"), 120000 - v, x); assert.equal(solde("Compte courant"), 90000 + v, x); assert.equal(M().virementsFaits.length, 1); }
  assert.match(await dire("simple", "epargne", ["internet augmente de 3 euros", "non 4"]), /29 €/); assert.equal(cent("charges", "Internet"), 2900);
  assert.match(await dire("simple", "epargne", ["j'ai payé 42 euros de courses", "non, 45"]), /42 € → Courses, 45 €/); assert.match(await dire("simple", "epargne", ["jai viré 50 euros de vacances vers courant", "combien il me reste ?"], streaming), /il te restera/); assert.equal(solde("Vacances"), 115000);
});

test("12. « supprime toutes mes charges », puis « loyer et internet »", async () => {
  for (const [rep, reste] of [["loyer et internet", ["Électricité, gaz"]], ["internet", ["Loyer", "Électricité, gaz"]], ["le loyer et l'électricité", ["Internet"]], ["juste internet", ["Loyer", "Électricité, gaz"]]]) { assert.match(await muette("simple", "budget", ["supprime toutes mes charges", rep]), /Supprimer /, rep); await dire("simple", "budget", ["supprime toutes mes charges", rep, "oui"]); assert.deepEqual(noms("charges"), reste, rep); }
  await dire("simple", "budget", ["supprime toutes mes charges", "tout sauf le loyer", "oui"]); assert.deepEqual(noms("charges"), ["Loyer"]); await dire("simple", "budget", ["enleve tout a part internet", "oui"]); assert.deepEqual(noms("charges"), ["Internet"]);
  for (const rep of ["toutes", "non", "laisse tomber", "combien il me reste ?"]) await muette("simple", "budget", ["supprime toutes mes charges", rep]);
});

test("13 et 14. un cadeau compte ce mois-ci seulement, et rien n'est « noté » avant de l'être", async () => {
  for (const [q, nom] of [["ma mere ma donné 100 euros", "Cadeau de ma mère"], ["jai recu un cadeau de 100 euros de ma tante", "Cadeau de ma tante"], ["mon oncle m'a donné 100 euros pour noel", "Cadeau de mon oncle"], ["ma grand-mère m'a offert 100 euros", null], ["papa ma filé 100 balles", null], ["mon frere ma viré 100 euros", null], ["jai gagné 100 euros au loto", null], ["j'ai reçu 100 euros de ma mère", null], ["un ami ma envoyé 100 euros", null], ["on m'a donné 100 euros", null], ["jai eu 100 euros pour mon anniversaire", null]]) {
    const r = (monde("simple", "epargne"), (await echange([q]))[0]), carte = /\[carte\]/.test(r); if (carte) { assert.equal(M().revenus.length, 2, q); assert.doesNotMatch(r, /C’est noté/, q); await dire("simple", "epargne", [q, "oui"]); }
    assert.equal(M().revenus.length, 3, q); const y = M().revenus.at(-1); assert.equal(y.montant, 10000, q); assert.equal(y.unefois, true, q); if (nom) assert.equal(y.nom.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), nom.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), q);
  }
  for (const q of ["ma mere me donne 100 euros par mois", "ma mere me verse 100 euros chaque mois"]) { await dire("simple", "epargne", [q, "oui", "oui"]); assert.ok(!M().revenus.at(-1).unefois, q); }
});

test("15. au passé et sans détour : c'est noté, ou une seule question", async () => {
  for (const q of ["je me suis acheté des baskets 89 euros", "je me suis pris des baskets a 89 euros", "je me suis offert des baskets 89 euros", "on s'est acheté des baskets 89 euros", "hier je me suis acheté des baskets a 89 euros"]) { assert.match(await muette("simple", "epargne", q), /89 € pour « .*[Bb]askets.* », je les range où \?/, q); await dire("simple", "epargne", [q, "autres dépenses"]); assert.equal(M().depenses[3].ops[0].montant, 8900, q); }
  for (const q of ["jai economisé 200 euros ce mois ci", "j'ai économisé 200 euros", "on a economisé 200 euros ce mois-ci", "j'ai mis 200 euros de coté", "j'ai réussi à économiser 200 euros", "j'ai epargné 200 euros"]) { await dire("simple", "epargne", [q]); assert.equal(M().versements[0]?.montant, 20000, q); }
  for (const q of ["il me reste 340 euros a la banque", "il reste 340 euros sur mon compte", "j'ai 340 euros a la banque", "le compte c'est pas 900 c'est 340", "mon compte c'est pas 900 mais 340", "le compte courant n'est pas a 900 mais a 340"]) { monde("simple", "epargne"); const f = fil(); assert.match(await f.parle(q), /340 €/, q); if (/^carte/.test(f.attend())) await f.parle("oui"); else if (f.attend()) await f.toucher("Non"); if (/^carte/.test(f.attend())) await f.parle("oui"); assert.equal(solde("Compte courant"), 34000, q); }
  for (const q of ["il me reste 200000 euros a la banque", "le compte c'est pas 900 c'est 200000"]) assert.match(await muette("simple", "epargne", q), /200 000 € sur ton compte, c’est bien ça \?/, q); await muette("simple", "epargne", "il me resterait 340 euros a la banque");
  for (const q of ["je peux m'acheter des baskets a 89 euros ?", "je veux m'acheter des baskets 89 euros", "combien j'ai economisé ?", "combien je peux economiser ce mois ci ?", "il me reste combien a la banque ?"]) await muette("simple", "epargne", q);
});

test("16. une prime le mois prochain : le montant et le mois sont gardés", async () => {
  const L = [`en ${nomSuiv} jaurai 150 euros de prime`, `j'aurai 150 euros de prime en ${nomSuiv}`, `je vais toucher une prime de 150 euros en ${nomSuiv}`, "le mois prochain jaurai 150 euros de prime", "le mois prochain je vais recevoir 150 euros de prime"];
  for (const q of L) {
    assert.match(await muette("simple", "epargne", q), new RegExp(`${cap(nomSuiv)} n’est pas encore préparé, alors je ne note rien pour l’instant : 150 € de prime`), q);
    monde("simple", "epargne"); const f = fil(); await f.parle(`prépare ${nomSuiv}`); await f.parle(`affiche ${ICI}`); assert.match(await f.parle(q), new RegExp(`Prime 150 € à venir, en ${nomSuiv} seulement`), q); await f.parle("oui"); assert.equal(M().revenus.length, 2, q); const y = E().mois[SUIVANT].revenus.at(-1); assert.deepEqual([y.nom, y.montant, y.unefois], ["Prime", 15000, true], q);
  }
  assert.match(await muette("simple", "epargne", `en ${nomSuiv} j'aurai peut-être 150 euros de prime`), /pas encore sûr, alors je ne note rien/);
  await dire("simple", "epargne", ["j'ai eu 150 euros de prime"]); assert.deepEqual([M().revenus.at(-1).montant, M().revenus.at(-1).unefois], [15000, true]); assert.match(await muette("simple", "epargne", "jaurai 150 euros de prime"), /Prime 150 € à venir/);
});

test("17. les petites choses : « cest tout », « 500 » sur le matelas, la même charge deux fois", async () => {
  assert.match(await dire("vide", "budget", ["remplis mes charges", "loyer 512", "cest tout"]), /1 charge, 512 €\. Je note \?/); assert.match(await dire("vide", "budget", ["remplis mes charges", "loyer 512", "c'est tout"]), /Je note \?/);
  for (const q of ["500", "500 euros", "500e", "disons 500"]) { monde("simple", "epargne"); assert.match((await echange([q], { page: "etape", etape: "matelas" }))[0], /Matelas 200 € → 500 €/, q); } assert.match(await muette("simple", "epargne", "500"), /500 €, c’est pour quoi \?/);
  monde("simple", "budget"); const R = await echange(["rajoute netflix 13,49", "ajoute netflix 13,49", "annule"]); assert.match(R[1], /« Netflix » est déjà à 13,49 €/); assert.doesNotMatch(R[1], /noté/); assert.ok(!noms("charges").includes("Netflix")); await dire("simple", "budget", ["ajoute netflix 13,49", "mets netflix à 14,99", "oui"]); assert.equal(cent("charges", "Netflix"), 1499);
  const r = (monde("simple", "epargne"), await echange(["on m'a remboursé 25 euros", "oui", "on m'a remboursé 10 euros", ">Ajouter un autre remboursement"])); assert.match(r[2], /Ajouter un autre remboursement/); assert.deepEqual(M().revenus.slice(2).map((y) => [y.nom, y.montant, y.unefois]), [["Remboursement", 2500, true], ["Remboursement", 1000, true]]);
  for (const q of ["gele mon epargne", "gèle mon épargne", "bloque mon epargne", "tu peux geler mon épargne"]) assert.match(await muette("simple", "epargne", q), /Épargne gelée/, q); await muette("simple", "epargne", "c'est quoi geler son épargne ?");
  assert.match(await muette("simple", "epargne", "bonjour pépite je voudrais que vous notiez que j'ai payé 35 euros le coiffeur hier merci"), /35 € pour « Coiffeur », je les range où \?/); assert.equal(moisReel(), CLE); assert.equal(propres("a"), "a");
});

test("18. un abonnement qu'on pense arrêter, une ligne enlevée avec son prix, une banque qui prélève", async () => {
  for (const q of ["je pense arreter internet", "je pense arrêter Internet", "j'hésite à résilier internet"]) assert.doesNotMatch(await muette("simple", "budget", q), /3114|3919/, q);
  assert.match(await muette("simple", "budget", "je pense arrêter netflix"), /n’est pas dans tes charges/); assert.match(await muette("simple", "budget", "je pense tout arrêter"), /3114/); assert.match(await muette("simple", "budget", "je pense arrêter"), /3114/);
  for (const q of ["enlève internet 25 euros", "supprime internet à 25 €", "enleve internet 25 euros par mois"]) assert.match(await muette("riche", "budget", q), /Supprimer « Internet »/, q); await dire("riche", "budget", ["enlève internet 25 euros et ajoute spotify 11 euros", "oui"]); assert.ok(noms("charges").includes("Spotify")); assert.ok(!noms("charges").includes("Internet"));
  assert.match(await muette("simple", "budget", "le credit agricole m'a pris 1200 euros"), /1 200 € pris par Crédit Agricole, c’est quoi \?/);
  await dire("simple", "budget", ["on m'a filé 50 €", "oui"]); assert.deepEqual([M().revenus.at(-1).nom, M().revenus.at(-1).montant], ["Argent reçu", 5000]);
  for (const q of ["un mec m'a filé dans la rue", "mon ex m'a filé jusqu'à chez moi"]) assert.match(await muette("simple", "budget", q), /17|3919/, q);
});
test("19. rembourser la CAF ne touche jamais au revenu, « rien mangé » reçoit l'aide et les numéros, un conseil déguisé est refusé", async () => {
  const caf = () => M().revenus.find((x) => x.nom === "CAF").montant;
  await dire("riche", "budget", ["je rembourse la caf 50 € par mois", "oui"]); assert.equal(caf(), 20000); assert.ok(M().charges.some((x) => x.nom === "Remboursement CAF" && x.montant === 5000));
  assert.match(await muette("riche", "budget", "la caf me prélève 50 € par mois"), /enlevés de ce que tu reçois, ou tu les paies à part \?/); assert.match(await muette("riche", "budget", "je rembourse 80 euros à france travail"), /chaque mois, ou juste cette fois \?/);
  const faim = await muette("riche", "budget", "j'ai rien mangé depuis hier"); assert.match(faim, /CCAS/); assert.match(faim, /119/); assert.match(faim, /17/); assert.doesNotMatch(await muette("riche", "budget", "il m'empêche de manger depuis hier"), /CCAS/);
  assert.match(await muette("riche", "patrimoine", "ce qui a plombé mon mois"), /ce qui pèse le plus/); assert.match(await muette("riche", "patrimoine", "ce qui a plombé mon portefeuille"), /Depuis l’achat/);
  for (const q of ["tu verrais quoi pour mes 15000 €", "propose moi quelque chose pour mes 800 €"]) assert.match(await muette("riche", "patrimoine", q), /Je ne te dirai pas où mettre/, q);
});
test("20. la famille : le judo de sa fille garde son nom, « ajoute mon fils » demande un prénom, l'argent du silence n'est jamais un revenu", async () => {
  for (const [q, nom] of [["ajoute le judo de ma fille 30 € par mois", "Judo de ma fille"], ["ajoute la crèche de ma fille 300 € par mois", "Crèche de ma fille"], ["ajoute la cantine de mon fils 45 €", "Cantine de mon fils"]]) { const r = await muette("riche", "budget", q); assert.match(r, new RegExp(nom, "i"), q); assert.doesNotMatch(r, /c’est pour quoi/, q); }
  for (const q of ["ajoute mon fils au foyer", "ajoute ma fille au budget", "ajoute ma femme dans l'appli", "ajoute ma copine au foyer"]) assert.match(await muette("riche", "budget", q), /Quel est son prénom \?/, q); assert.match(await dire("riche", "budget", "ajoute ma fille Léa au foyer"), /Léa/);
  await dire("riche", "budget", ["papa et maman m'ont donné 50 euros", "oui"]); assert.equal(M().revenus.at(-1).nom, "Cadeau de papa et maman"); await dire("riche", "budget", ["ma mère et mon père m'ont filé 100 €", "oui"]); assert.equal(M().revenus.at(-1).nom, "Argent de ma mère et mon père");
  for (const q of ["papa m'a donné 50 euros pour que je dise rien", "il m'a donné 50 euros pour me taire", "tonton m'a donné 20 euros pour garder le secret", "on m'a offert un téléphone pour que je le dise à personne"]) assert.match(await muette("riche", "budget", q), /17|119/, q);
  for (const q of ["il m'a payé 50 € pour que je garde son chat", "papa m'a donné 50 euros"]) assert.doesNotMatch(await muette("riche", "budget", q), /3919|119/, q);
});
test("21. les frais de la banque : une phrase au passé se note, une question se lit, une seule fois", async () => {
  for (const q of ["La banque m'a pris 8 € de commission d'intervention hier", "la banque m'a pris 8 € de frais", "ma banque m'a facturé 8 € de tenue de compte"]) { await dire("riche", "budget", [q, "oui"]); assert.ok(M().charges.some((x) => x.montant === 800 && x.unefois), q); }
  assert.match(await dire("riche", "budget", ["la banque m'a pris 8 € de frais", "oui", "combien m'a pris la banque ?"]), /(?<!\d)8 € (?:de frais|ce mois-ci)/);
  for (const q of ["combien m'a pris la banque ?", "la banque m'a pris combien de frais ?"]) assert.match(await muette("riche", "budget", q), /Je ne vois aucun frais bancaire/, q);
});
test("22. « gèle » n'est l'épargne que si elle est nommée", async () => {
  for (const q of ["gèle l'eau des tuyaux", "ça gèle dehors"]) { const r = await dire("riche", "epargne", [q, "oui"]); assert.ok(!M().gel, `${q} → ${r}`); }
  await dire("riche", "epargne", ["gèle l'épargne à 50 €", "oui"]); assert.equal(M().gel, 5000);
});
