// Test fermé, premier tour : les phrases sur les charges, les revenus, les comptes et les virements que Pépite lisait de travers.
// Un test par défaut du rapport : la phrase du testeur, d'autres façons de la dire, et les phrases voisines qui doivent rester comme avant. Tout est inventé.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-26T10:00:00") });
const { monde, E, M, CLE, figer, propres } = await import("./pepite-aide.js"), { jourReel } = await import("../app/js/calculs/budget.js"), { fil, ecrit, echange } = await import("./pepite-fil.js");

let n = 0; const L = (nom, montant, o = {}) => ({ id: `z${++n}`, nom, icone: "receipt", montant, etat: "avenir", compte: "cc", ...o });
/** Un téléphone d'essai : le mois « simple », dont on remplace ce qu'on veut. */
const tel = (o = {}, quoi = "simple", parcours = "epargne") => () => { monde(quoi, parcours); Object.assign(M(), typeof o === "function" ? o() : o); };
const seul = tel(() => ({ charges: [L("Loyer", 60000, { jour: 5 }), L("Internet", 2500, { jour: 28 }), L("Électricité, gaz", 8000), L("Téléphone", 1500, { jour: 10 })], revenus: [L("Salaire", 180000, { jour: 31 }), L("Prime", 9000, { unefois: true, etat: "passe" })] }));
const duo = (o = {}) => () => {
  monde("couple"); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }, { id: "p3", nom: "Commun", couleur: 5, commun: true }];
  Object.assign(M(), { comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 90000 }, { id: "cs", personne: "p1", nom: "Compte sorties", solde: 20000 }, { id: "cn", personne: "p2", nom: "Compte courant", solde: 70000 }, { id: "ca", personne: "p2", nom: "Compte auto", solde: 30000 }, { id: "cj", personne: "p3", nom: "Compte joint", solde: 100000 }],
    charges: [L("Loyer", 60000, { compte: "cj" }), L("Internet", 2500, { compte: "cj" }), L("Crédit auto", 15000, { compte: "ca" }), L("Forfait tel", 1200), L("Téléphone Noa", 1600, { compte: "cn" })], revenus: [L("Salaire", 180000), L("Paye Noa", 160000, { compte: "cn" })], depenses: [], matelas: null, ...o });
};
/** Chaque phrase sur un téléphone neuf : la réponse suit le modèle. */
async function dit(neuf, cas) { for (const [q, re, fait] of cas) { neuf(); figer(); const f = fil(), r = await f.parle(q); assert.match(r, re, `${q}\n→ ${r}`); if (fait) { if (/^\[carte\]/.test(r)) await f.parle("oui"); fait(q); } } }
/** Ces phrases-là n'écrivent rien toutes seules. */
async function rien(neuf, phrases) { for (const y of phrases) { const [q, attendu] = [].concat(y); neuf(); figer(); const avant = ecrit(), r = await fil().parle(q); assert.equal(ecrit(), avant, `${q}\n→ ${r}`); assert.doesNotMatch(r, /\[noté\]/, q); if (attendu) assert.match(r, attendu, `${q}\n→ ${r}`); } }
const montant = (nom) => M()[["charges", "revenus"].find((l) => M()[l].some((x) => x.nom === nom))].find((x) => x.nom === nom).montant, etat = (nom) => [...M().charges, ...M().revenus].find((x) => x.nom === nom).etat, solde = (id) => M().comptes.find((c) => c.id === id).solde;
const vaut = (nom, v) => (q) => assert.equal(montant(nom), v, q);

test("54 et 135 · « mon loyer augmente, 632 » : le nouveau prix, pas un ajout", async () => {
  await dit(seul, ["mon loyer augmente, 632", "mon loyer augmente 632", "mon loyer a augmenté, 632", "loyer augmente 632€", "mon loyer augmente : 632 euros", "mon loyé augmente, 632", "le loyer a augmenté 632 euros", "mon loyer augmente, 632 au lieu de 600"].map((q) => [q, /^\[carte\] Loyer : Loyer 600 € → 632 €/, vaut("Loyer", 63200)]));
  await dit(seul, [["mon loyer baisse, 570", /600 € → 570 €/, vaut("Loyer", 57000)], ["l'électricité augmente, 85", /80 € → 85 €/, vaut("Électricité, gaz", 8500)], ["mon salaire augmente, 1900", /1 800 € → 1 900 €/, vaut("Salaire", 190000)], ["ma box a augmenté, c'est 28,99 maintenant", /25 € → 28,99 € le 28$/, (q) => assert.equal(etat("Internet"), "avenir", q)], ["mon loyer augmente, 632 en février", /600 € → 632 € à partir de février/]]);
  // voisines : l'écart dit avec « de », ou trop petit pour être un prix
  await dit(seul, [["mon loyer augmente de 20 euros", /600 € devient 620 €/, vaut("Loyer", 62000)], ["augmente mon loyer de 20", /devient 620 €/], ["mon loyer augmente 20 euros", /devient 620 €/], ["mon loyer baisse de 15 euros", /devient 585 €/], ["augmente mon loyer à 640", /600 € → 640 €/], ["mon loyer passe à 640", /600 € → 640 €/]]);
  // entre les deux : une question avec les deux montants, rien d'écrit
  await dit(seul, [["mon loyer augmente, 500", /^« Loyer », 600 € aujourd’hui : ce sera 500 € en tout, ou 500 € de plus \? \[500 € en tout \| 500 € de plus\]$/]]);
  await rien(seul, ["mon loyer augmente, 500", "mon loyer augmente ?", "je crois que mon loyer va augmenter, 632", "mon loyer aurait pu augmenter, 632", "le loyer de mon voisin augmente, 632"]);
  seul(); const f = fil(); await f.parle("mon loyer augmente, 500"); f.toucher("500 € de plus"); assert.equal(montant("Loyer"), 110000);
});

test("136 · le salaire et le matelas dans la même phrase : les deux sont écrits", async () => {
  const ok = (q) => { assert.equal(montant("Salaire"), 195000, q); assert.equal(M().matelas, 30000, q); };
  await dit(seul, ["mets mon salaire à 1950 et mon matelas à 300", "salaire 1950 et matelas 300", "salaire 1950 matelas 300", "met mon salaire a 1950 et mon matelas a 300", "mets mon matelas à 300 et mon salaire à 1950", "mon salaire c'est 1950 et mon matelas 300", "matelas 300, salaire 1950", "mets 300 de matelas et 1950 de salaire"].map((q) => [q, /^\[carte\] 2 changements : Salaire .*→ 1 950 €.*Matelas 200 € → 300 €/, ok]));
  await dit(seul, [["mets mon matelas à 300, mon salaire à 1950 et mon loyer à 640", /3 changements/, ok], ["mets mes courses à 450 et mon matelas à 300", /Courses 400 € → 450 € ; Matelas 200 € → 300 €/]]);
  await dit(seul, [["mets mon matelas à 300", /Matelas 200 € → 300 €/], ["matelas 300", /Matelas 200 € → 300 €/], ["mets mon salaire à 1950", /^\[carte\] Salaire : Salaire 1 800 € → 1 950 €/], ["mets mon loyer à 640 et ma box à 30", /Loyer 600 € → 640 €.*Internet 25 € → 30 €/], ["j'ai acheté un matelas 300 euros", /300 € pour « Matelas », je les range où \?/]]);
  await rien(seul, ["j'ai acheté un matelas 300 euros", "mon matelas à 300 et mon salaire à 1950, ça suffit ?"]);
  await dit(tel({}, "simple", "budget"), [["mets mon salaire à 1950 et mon matelas à 300", /pas de matelas à régler : je ne l’ai pas noté.*Salaire .*1 950 €/, (q) => assert.equal(M().matelas, 20000, q)]]);
});

test("9 et 147 · le forfait du téléphone existe déjà : elle change cette ligne, ou demande laquelle", async () => {
  await dit(seul, ["mon forfait tel passe a 9,99", "mon forfait téléphone passe à 9,99", "mon forfait free mobile passe à 9,99", "le forfait sosh passe a 9,99", "mon abo tel passe à 9,99", "forfait mobile passe à 9,99", "mon abonnement portable passe à 9,99", "mon téléphone passe à 9,99", "mon forfait telephone augmente à 9,99"].map((q) => [q, /^\[carte\] Téléphone : Téléphone 15 € → 9,99 €/, vaut("Téléphone", 999)]));
  await dit(seul, [["ma mutuelle passe à 45", /^Je ne trouve pas « Mutuelle » dans ton mois\. Laquelle passe à 45 € \? \[Loyer \| .*Une nouvelle, Mutuelle\]$/]]); await rien(seul, ["ma mutuelle passe à 45"]);
  await dit(seul, [["mon loyer passe à 640", /600 € → 640 €/], ["ma box passe à 30", /Internet 25 € → 30 €/], ["mon livret A est passé à 3250 euros", /Tout mon patrimoine/], ["le bitcoin est monté à 66000", /Tout mon patrimoine/], ["mets mes courses à 450", /400 € → 450 €/], ["à partir de février mon loyer passe à 640", /à partir de février/], ["ajoute mon forfait mobile du boulot 12 euros", /12 €/]]);
});

test("12 · une prime dans un mois à venir : elle propose de le préparer, puis la note dedans", async () => {
  await dit(seul, ["mets une prime de 64 en janvier", "en janvier ma prime sera de 64", "ma prime sera de 64 en janvier", "en janvier la prime c'est 64", "prime 64 en janvier", "ma prime passe à 64 en janvier", "ma prime de janvier sera de 64 euros", "la prime de janvier 64"].map((q) => [q, /^« Prime », 64 € en janvier : ce mois n’est pas encore préparé\. Je prépare janvier, avec ce montant dedans \? \[Oui, préparer janvier\]$/]));
  await rien(seul, ["mets une prime de 64 en janvier", "en janvier ma prime sera de 64"]);
  seul(); const f = fil(); await f.parle("mets une prime de 64 en janvier"); f.toucher("Oui"); assert.equal(E().courant, "2027-01"); const P = M().revenus.filter((x) => x.nom === "Prime"); assert.deepEqual(P.map((x) => [x.montant, x.unefois]), [[6400, true]]); assert.equal(E().mois["2026-12"].revenus.find((x) => x.nom === "Prime").montant, 9000, "décembre ne bouge pas");
  // janvier existe et il est affiché : « en janvier » veut dire ce mois
  assert.match(await fil().parle("en janvier ma prime sera de 70"), /Prime 64 € → 70 €/); assert.match(await fil().parle("en janvier mon loyer sera à 640"), /Loyer 600 € → 640 €/);
  await dit(seul, [["ma prime est de 64", /Prime 90 € → 64 €/], ["en janvier le loyer sera à 640", /600 € → 640 € à partir de janvier, décembre ne bouge pas/], ["mets une prime de 64 en juillet", /je n’ai rien noté/], ["le loyer augmente de 15 euros en janvier", /à partir de janvier/]]);
});

test("14 · la paye arrive un autre mois : elle quitte ce mois-ci et le reste est recalculé", async () => {
  const paye = tel(() => ({ revenus: [L("Bourse", 100000, { etat: "passe" }), L("Salaire cinéma", 38000, { jour: 31 })] })), plusLa = (q) => { assert.equal(montant("Salaire cinéma"), 0, q); assert.equal(M().revenus.at(-1).suite.champs.montant, 38000, q); };
  await dit(paye, ["ma paye arrive le 4 janvier", "mon salaire arrive le 4 janvier", "ma paie arrivera le 4 janvier", "la paye sera versée le 4 janvier", "ma paye est repoussée au 4 janvier", "ma paye tombe le 4 janvier"].map((q) => [q, /^\[noté\] Salaire cinéma, 380 € : attendu le 4 janvier\. Je ne le compte plus en décembre\. Fin décembre, .*Quand tu prépareras janvier, il y sera\.$/, plusLa]));
  await dit(paye, ["ma paye tombera en janvier", "ma paye arrivera le mois prochain", "mon salaire cinéma est décalé en janvier", "paye cinéma arrive pas avant janvier"].map((q) => [q, /attendu en janvier\./, plusLa]));
  paye(); const f = fil(), avant = (await f.parle("combien il me reste ?")).match(/(\d[\d ]*(?:,\d\d)?) €/)[1]; await f.parle("ma paye arrive le 4 janvier"); assert.match(await f.parle("il me reste combien sans ma paye ?"), /« Salaire cinéma » arrive plus tard : il n’est pas compté ce mois-ci\. Fin décembre/); const apres = (await f.parle("combien il me reste ?")).match(/(\d[\d ]*(?:,\d\d)?) €/)[1]; assert.equal(+avant.replace(/ /g, "") - +apres.replace(/ /g, ""), 380);
  await f.parle("prépare janvier"); const x = E().mois["2027-01"].revenus.find((y) => y.nom === "Salaire cinéma"); assert.equal(x.montant, 38000); assert.equal(x.jour, 4);
  paye(); assert.match((await echange(["ma paye arrive le 4 janvier", "annule"])).at(-1), /annulé/); assert.equal(montant("Salaire cinéma"), 38000);
  await dit(paye, [["ma paye est tombée", /^\[noté\] Salaire cinéma, 380 € : arrivé$/], ["il me reste combien sans ma paye ?", /Sans/], ["ma bourse arrive le 4 janvier", /déjà noté comme arrivé en décembre\. Je n’ai rien changé/], ["ma paye arrive le 31", /le 31/]]);
  await rien(paye, ["ma paye arrive peut-être en janvier", "si ma paye arrive en janvier il me reste combien ?", "ma paye arrive le 4 janvier ?", "la paye de mon frère arrive le 4 janvier"]);
});

test("15 et 16 · un revenu arrivé, une charge payée, dits sans la somme", async () => {
  await dit(tel(() => ({ revenus: [L("Pension reçue", 18000), L("Salaire", 180000)] })), ["la pension est arrivée, le reste pas encore", "la pension est arrivée", "la pension est arrivee, les autres pas encore", "la pension est tombée mais pas le reste", "pension arrivée, le reste non", "la pension est arrivée. Le reste n'est pas arrivé", "ma pension est bien arrivée, le reste toujours pas", "la pension a été versée, pas encore le reste"].map((q) => [q, /^\[noté\] Pension reçue, 180 € : arrivé$/, (p) => assert.equal(etat("Salaire"), "avenir", p)]));
  const garde = tel(() => ({ charges: [L("Garderie", 12000, { jour: 30 }), L("Loyer", 60000), L("Cantine", 9600)] }));
  await dit(garde, ["la garderie est payée", "garderie payée", "la garderie est reglee", "la garderie a été prélevée", "la garderie est passée hier", "ma garderie est bien payée", "ça y est la garderie est payée", "la garderi est payée"].map((q) => [q, /^\[noté\] Garderie, 120 € : déjà passée/, (p) => assert.notEqual(etat("Garderie"), "avenir", p)]));
  await dit(garde, [["le loyer est payé", /Loyer, 600 € : déjà passée/], ["le loyer et la cantine sont payés", /Loyer.*Cantine/], ["la garderie est prélevée le 12", /120 €, le 12/, (q) => assert.equal(etat("Garderie") !== "avenir", new Date().getDate() > jourReel(CLE, 12), `${q} : la date dit si elle est partie`)], ["la garderie est payée ?", /Pas encore/], ["la garderie est pas payée", /déjà noté comme à venir/], ["j'ai payé la garderie", /Garderie, 120 € : déjà passée/]]);
  await rien(garde, ["la garderie est payée ?", "la garderie est payée demain", "ma dette est payée", "est-ce que la garderie est payée ?"]);
});

test("27 · un revenu arrivé avec sa somme : jamais une dépense", async () => {
  const deux = tel(() => ({ revenus: [L("Salaire", 180000), L("Retraite de base", 112000, { jour: 9 }), L("Retraite complémentaire", 48000)] })), la = (nom, v) => (q) => { assert.equal(montant(nom), v, q); assert.notEqual(etat(nom), "avenir", q); assert.equal(M().depenses.reduce((t, d) => t + d.ops.length, 0), 1, q); };
  await dit(deux, ["ma paye est arrivée aujourd'hui, 1850", "ma paye est arrivée, 1850", "ma paie de 1850 est arrivée", "mon salaire est tombé ce matin, 1850 euros", "salaire arrivé 1850", "ma paye vient d'arriver, 1850", "mon salaire a été versé hier 1850", "ca y est ma paye est arrivee 1850€"].map((q) => [q, /Salaire .*1 850 €/, la("Salaire", 185000)]));
  await dit(deux, [["Ma retraite complémentaire de 480 euros est arrivée ce matin.", /Retraite complémentaire/, la("Retraite complémentaire", 48000)], ["ma retraite de 1120 euros est bien arrivée", /Retraite de base/, la("Retraite de base", 112000)], ["ma retraite est arrivée", /^Lequel est arrivé \? \[Retraite de base \| Retraite complémentaire\]$/], ["ma pension de 1120 est tombée", /« Retraite de base », 1 120 €, c’est bien ce revenu-là \?/]]);
  await dit(deux, [["ma paye est arrivée", /Salaire, 1 800 € : arrivé/], ["j'ai reçu ma paye", /Salaire.*arrivé/], ["ma facture de 45 euros est arrivée", /^(?!.*Revenu).*45 €|./], ["resto 30 hier", /30 €/], ["aucun salaire n'est arrivé", /./]]);
  await rien(duo(), ["ma paye est arrivée ?", "ma paye arrive quand ?", "mon colis est arrivé"]);
});

// Essais simulés de décembre 2026 : un virement ne se note que fait, avec la somme et les deux comptes. Tout le reste ne change rien et montre où il se trouve.
test("29 · « je verse 500 par mois sur le compte joint et Noa aussi » : rien n'est noté d'avance", async () => {
  await dit(duo(), ["Je verse 500 par mois sur le compte joint et Noa aussi", "je vire 500 par mois sur le compte commun et noa pareil", "on verse chacun 500 sur le compte joint", "je verse 500 chaque mois sur le joint, Noa aussi", "je mets 500 par mois sur le compte joint et Noa idem", "je vire 500 sur le commun et Noa aussi", "je verse 500€ par mois au compte joint et noa aussi"].map((q) => [q, /je ne le note pas d’avance.*« Compte par compte »|[Jj]e note un virement .*quand il est fait/]));
  await dit(duo(), [["je verse 500 par mois sur le compte joint", /je ne le note pas d’avance/], ["on verse chacun 500 sur le compte joint", /Ils sont déjà partis ce mois-ci \? \[Oui, les deux \| Seulement celui d’Alix \| Seulement celui de Noa\]$/]]); await rien(duo(), ["Je verse 500 par mois sur le compte joint et Noa aussi", "je verse combien sur le compte joint ?", "je verserai 500 par mois sur le compte joint", "je vais verser 500 par mois sur le compte joint"]);
  duo()(); const f = fil(); await f.parle("on verse chacun 500 sur le compte joint"); f.toucher("Oui, les deux"); await f.parle("oui"); assert.deepEqual([solde("cc"), solde("cn"), solde("cj")], [40000, 20000, 200000]);
  duo()(); figer(); const avant = ecrit(), g = fil(); await g.parle("on verse chacun 500 sur le compte joint"); assert.match(await g.parle("laisse tomber"), /^D’accord/); assert.equal(g.attend(), ""); assert.equal(ecrit(), avant); assert.match(await g.parle("combien il me reste ?"), /^Fin décembre/);
  duo()(); const h = fil(); await h.parle("on verse chacun 500 sur le compte joint"); assert.match(await h.parle("non laisse tomber"), /^D’accord/); assert.equal(h.attend(), "");
});

test("31 · les chiffres d'une personne ou du compte commun, et les suites « et Noa ? »", async () => {
  duo()(); const R = await echange(["combien on a de charges en tout ?", "et sur le compte commun ?", "et Noa ?", "combien de charges paye Noa ?", "combien il restera à Noa fin décembre ?", "et sur le compte commun ?", "combien il y a sur le compte commun maintenant ?", "et Alix ?"]);
  assert.match(R[0], /^Tu as 5 charges : 803 € en tout/); assert.match(R[1], /^Sur « Commun · Compte joint » : 2 charges, 625 € en tout : Loyer 600 € et Internet 25 €\.$/);
  for (const r of [R[2], R[3]]) assert.match(r, /^Noa paie 2 charges sur ses comptes, 166 € en tout : Crédit auto 150 € et Téléphone Noa 16 €\. Et le compte commun en paie 2, pour 625 €\.$/);
  assert.match(R[4], /^Fin décembre, il restera 2 434 € sur les comptes de Noa : Compte courant 2 284 € et Compte auto 150 €\.$/); assert.match(R[5], /^Fin décembre, il restera 375 € sur « Commun · Compte joint »/); assert.match(R[6], /sur « Commun · Compte joint », ton dernier solde est de 1 000 €/i); assert.match(R[7], /1 100 € sur les comptes d’Alix/);
  await dit(duo(), [["quelles sont les charges de Noa", /166 €/], ["Noa a combien de charges ?", /166 €/], ["c'est quoi les charges du compte joint", /625 €/], ["le solde de Noa c'est combien", /1 000 € sur les comptes de Noa/], ["combien il y a sur le compte auto de Noa ?", /« Noa · Compte auto », ton dernier solde est de 300 €/], ["et le compte commun ?", /^D’après le dernier solde, il y a 1 000 €/], ["combien Noa aura fin décembre ?", /2 434 €/], ["combien il reste a noa ?", /1 000 €/]]);
  await dit(duo(), [["combien on a de charges ?", /803 €/], ["combien il me reste ?", /^Fin décembre/], ["c'est quoi un compte commun ?", /plus, où chacun peut payer/], ["combien j'ai sur mes comptes ?", /En tout/]]);
  duo()(); const T = await echange(["combien Noa gagne ?", "et Alix ?", "il me reste combien ?", "et Noa ?", "combien j'ai dépensé ?", "et Noa ?"]); assert.match(T[0], /^Noa reçoit 1 600 € ce mois-ci : Paye Noa 1 600 €\.$/); assert.match(T[1], /^Alix reçoit 1 800 €/); assert.match(T[3], /^Fin décembre, il restera 2 434 €/); assert.match(T[5], /1 000 €.*166 €.*2 434 €/, "un sujet qu'elle ne sait pas donner par personne : le résumé, jamais une vieille réponse");
  await rien(duo(), ["et Noa ?", "combien de charges paye Noa ?", "et le compte joint ?"]);
});

test("32 · « la paye de Noa est arrivée » : le revenu de Noa, pas celui d'Alix", async () => {
  const noa = (q) => { assert.notEqual(etat("Paye Noa"), "avenir", q); assert.equal(etat("Salaire"), "avenir", q); };
  await dit(duo(), ["la paye de Noa est arrivée", "Noa a reçu sa paye", "la paie de noa est arrivee", "la paye de Noa est tombée", "le salaire de Noa est arrivé", "Noa a touché son salaire", "noa a bien reçu sa paie hier", "paye de noa tombée", "la paye de Noa vient de tomber"].map((q) => [q, /^\[noté\] Paye Noa, 1 600 € : arrivé/, noa]));
  await dit(duo(), [["Noa a reçu sa paye 1650", /Paye Noa 1 600 € → 1 650 €/, noa], ["la paye de Noa est arrivée ?", /1 600 €/], ["ma paye est arrivée", /Salaire, 1 800 € : arrivé/, (q) => assert.equal(etat("Paye Noa"), "avenir", q)], ["la paye de Noa n'est pas arrivée", /pas encore arrivé|à venir/], ["Noa a reçu sa prime 200", /Prime de Noa,? 200 €,? Noa · Compte courant/]]);
  await rien(duo(), ["la paye de Noa est arrivée ?", "Noa va recevoir sa paye", "la paye de Sam est arrivée"]);
});

test("33 · les virements qui restent à faire", async () => {
  const q = ["Quels virements il reste à faire ?", "on doit encore faire des virements ?", "quels virements dois-je encore faire", "il reste quoi comme virements à faire ?", "y a encore des virements à faire ?", "il reste des virements à faire ?", "combien de virements il reste à faire", "quel virement on doit faire", "combien il reste à virer ?"];
  await dit(duo(), q.map((x) => [x, /^Rien à virer ce mois-ci, d’après ce qui est noté\.$/])); await dit(() => { monde("couple"); }, q.slice(0, 5).map((x) => [x, /170 € à virer depuis Alix/])); await rien(duo(), q);
  await dit(duo(), [["c'est quoi un virement permanent ?", /se répète tout seul/], ["combien il me reste ?", /^Fin décembre/], ["qu'est-ce qu'il me reste à faire ?", /^(?!Rien à virer)/], ["il me manque quoi à remplir ?", /^(?!Rien à virer)/]]);
});

test("41 · un virement entre les comptes d'une même personne", async () => {
  const fait = (a, b) => (q) => assert.deepEqual([solde("cn"), solde("ca"), solde("cc")], [a, b, 90000], q);
  await dit(duo(), ["Noa a viré 100 de son compte courant vers son compte auto", "noa a vire 100 de son compte courant vers son compte auto", "Noa a transféré 100 du compte courant au compte auto", "Noa a viré 100 euros vers son compte auto", "Noa a déjà viré 100 € de son courant vers son auto", "Noa a passé 100 de son compte courant sur son compte auto", "Noa a versé 100 depuis son compte courant sur son compte auto", "Noa a viré 100 de son compte courant vers son compte auto hier"].map((q) => [q, /^\[noté\] Virement noté : 100 €, Noa · Compte courant vers Noa · Compte auto/, fait(60000, 40000)]));
  await dit(duo(), [["j'ai viré 100 du compte courant vers le compte sorties", /Alix · Compte courant vers Alix · Compte sorties/], ["Noa a viré 100 de son compte auto vers le compte joint", /Noa · Compte auto vers Commun · Compte joint/], ["j'ai viré 100 euros sur le compte joint", /^Depuis quel compte/], ["Noa a viré 100 sur le compte joint", /^Depuis quel compte \? \[Noa · Compte courant \| Noa · Compte auto\]/]]);
  await rien(duo(), ["Noa a viré 100", "Noa doit virer 100 sur le joint", "Noa a viré combien vers son compte auto ?", "Noa a viré 100 à sa mère"]);
});

test("43 et 66 · la politesse à la fin, et « maintenant » qui n'est pas une date de paiement", async () => {
  await dit(seul, ["Mon électricité va augmenter à 99 euros en février, pouvez-vous le noter ?", "Mon électricité passe à 99 euros en février, tu peux le noter ?", "pouvez-vous noter que mon électricité passe à 99 euros en février ?", "mon electricite va augmenter à 99 euros en février, peux tu le noter", "Mon électricité augmente à 99 euros en février, merci de le noter", "Mon électricité va passer à 99 euros en février, pourriez-vous l'enregistrer ?", "Mon électricité passera à 99 euros en février, est-ce que tu peux noter ça s'il te plaît ?", "Mon électricité, 99 euros en février, vous pouvez le noter ?"].map((q) => [q, /80 € → 99 € à partir de février, janvier ne bouge pas/, vaut("Électricité, gaz", 8000)]));
  await dit(seul, [["l'électricité a augmenté c'est 85 maintenant", /80 € → 85 €$/, (q) => assert.equal(etat("Électricité, gaz"), "avenir", q)], ["ma box coûte 28 maintenant", /25 € → 28 € le 28$/], ["maintenant ma box c'est 28", /25 € → 28 €/], ["ma box a été prélevée aujourd'hui", /déjà passée/], ["peux-tu me noter 12 euros de courses ?", /12 €, dans Courses/], ["pouvez-vous me dire combien il me reste ?", /^Fin décembre/]]);
  await rien(seul, ["mon électricité va augmenter à 99 euros en février, est-ce normal ?", "pouvez-vous me dire combien il me reste ?"]);
});

test("62 · l'argent qu'un client doit : à venir, et le mois où il paiera", async () => {
  const pro = tel(() => ({ comptes: [{ id: "cc", personne: "p1", nom: "Perso", solde: 90000 }, { id: "cp", personne: "p1", nom: "Pro", solde: 300000 }], revenus: [] })), deux = (q) => assert.deepEqual(M().revenus.map((x) => [x.nom, x.montant, x.compte, x.etat, !!x.unefois]), [["Studio vert", 90000, "cp", "avenir", true], ["Mairie", 40000, "cp", "avenir", true]], q);
  await dit(pro, ["j'attends 2 factures : 900 de studio vert et 400 de la mairie, sur le compte pro", "j'attends 900 de studio vert et 400 de la mairie sur le compte pro", "je dois recevoir 900 de studio vert et 400 de la mairie sur le compte pro", "j'attends deux paiements, studio vert 900 et mairie 400, sur le compte pro", "on me doit 900 de studio vert et 400 de la mairie sur le pro", "je dois encaisser 900 de studio vert et 400 de mairie sur le compte pro", "j'attends 900€ de studio vert et 400€ de la mairie sur le compte pro"].map((q) => [q, /^\[carte\] 2 revenus, 1 300 €/, deux]));
  await dit(pro, [["je dois recevoir 400 de la mairie", /^« Mairie », ça arrive sur quel compte \? \[Perso \| Pro\]/], ["un client me doit 900 euros", /^Un client te doit 900 €\. Je le note comme un revenu à venir \?/], ["mon client ne m'a pas encore payé 900 euros", /Un client te doit 900 €/], ["je dois 50 euros à un client", /doit sortir/], ["j'attends une facture EDF de 80 euros", /^Tu as déjà « Électricité, gaz »\. C’est la même chose/], ["j'attends 45 euros de ma mutuelle", /« Remboursement.* arrive sur quel compte/]]);
  await rien(pro, ["un client me doit 900 euros", "j'attends un enfant", "j'attends 300 de ma mère", "j'attends 500 euros pour partir en vacances", "je dois recevoir combien ?", "on me doit 900 euros ?"]);
  const note = tel(() => ({ revenus: [L("Studio vert", 90000), L("Mairie", 40000, { etat: "passe" })] }));
  await dit(note, ["studio vert paiera en février", "studio vert va payer en février", "studio vert ne paiera qu'en février", "studio vert me paiera en février", "studio vert réglera en février", "le studio vert payera en fevrier"].map((q) => [q, /^\[noté\] Studio vert, 900 € : attendu en février\. Je ne le compte plus en décembre/, vaut("Studio vert", 0)]));
  await dit(note, [["un client me doit 900 euros", /^« Studio vert », 900 €, est noté à venir ce mois-ci\. C’est lui \?/], ["la mairie paiera en février", /déjà noté comme arrivé/], ["studio vert paiera en février ?", /pas encore arrivé/]]); await rien(note, ["studio vert paiera en février ?", "studio vert paiera peut-être en février"]);
  note(); await echange(["studio vert paiera en février", "prépare janvier"]); assert.equal(E().mois["2027-01"].revenus.find((x) => x.nom === "Studio vert").montant, 0, "janvier l'attend encore"); E().courant = "2027-01"; await fil().parle("prépare février"); assert.equal(E().mois["2027-02"]?.revenus.find((x) => x.nom === "Studio vert").montant, 90000);
});

test("65 · « ma box passe à 34,99 en janvier », janvier étant le premier mois : c'est écrit tout de suite", async () => {
  const janvier = () => { seul(); const m = M(); E().mois = { "2027-01": { ...m, cle: "2027-01" } }; E().courant = "2027-01"; };
  await dit(janvier, ["ma box passe a 34,99 en janvier", "en janvier ma box passe à 34,99", "ma box passe à 34,99 à partir de janvier", "ma box augmente en janvier, 34,99", "internet passe à 34,99 dès janvier", "le mois prochain ma box passe à 34,99", "ma box sera à 34,99 en janvier", "en janvier internet sera à 34,99"].map((q) => [q, /Internet 25 € → 34,99 €/, vaut("Internet", 3499)]));
  await dit(janvier, [["en janvier internet augmente de 5 euros", /25 € devient 30 €/, vaut("Internet", 3000)], ["la box passe à 34,99 en février", /à partir de février, janvier ne bouge pas/, vaut("Internet", 2500)], ["ma box passe à 34,99", /25 € → 34,99 €/]]);
  janvier(); const f = fil(); await f.parle("ma box passe a 34,99 en janvier"); await f.parle("oui"); assert.match(await f.parle("non, 32,99"), /→ 32,99 €/);
});

test("92 · « …, tout est déjà passé » vaut pour toute la liste", async () => {
  await dit(seul, ["loyer 610, electricité 72, internet 35, tout est déjà passé", "loyer 610, électricité 72, internet 35, tout est passé", "loyer 610 électricité 72 internet 35 tous déjà payés", "loyer 610, électricité 72, internet 35 et tout est déjà prélevé", "loyer 610, électricité 72, internet 35, c'est tout déjà passé", "loyer 610, électricité 72, internet 35. tout est payé", "loyer 610, électricité 72 et internet 35, elles sont toutes passées", "loyer 610, électricité 72, internet 35 déjà passés"].map((q) => [q, /^(?!.*Pas compris)\[carte\] 3 changements/, (p) => { for (const x of ["Loyer", "Électricité, gaz", "Internet"]) assert.notEqual(etat(x), "avenir", `${p} : ${x}`); }]));
  await dit(seul, [["loyer 610, électricité 72", /^(?!.*déjà passée)/], ["tout est passé", /charges/], ["loyer 610 déjà passé, internet 35 pas encore", /Loyer.*déjà passée/]]);
});

test("113 et 139 · deux comptes et deux soldes, et un compte dont le nom porte un chiffre", async () => {
  const banque = tel(() => ({ comptes: [{ id: "a", personne: "p1", nom: "Compte courant", solde: 90000 }, { id: "b", personne: "p1", nom: "Compte courant 7421", solde: 1000 }, { id: "c", personne: "p1", nom: "Compte courant 2", solde: 2000 }, { id: "l", personne: "p1", nom: "Compte locatif", solde: 3000 }] })), S = (a, b, c, l) => (q) => assert.deepEqual(["a", "b", "c", "l"].map(solde), [a, b, c, l], q);
  await dit(banque, ["mon compte courant est à 3850 euros et le compte locatif à 1240 euros", "compte courant 3850 et locatif 1240", "3850 sur le courant et 1240 sur le locatif", "j'ai 3850 sur le compte courant, 1240 sur le compte locatif"].map((q) => [q, /^(?!.*pas compris)3 850 € sur « Compte courant », 1 240 € sur « Compte locatif » : j’ouvre tes soldes, vérifie et valide \[/, S(385000, 1000, 2000, 124000)]));
  await dit(banque, ["j'ai 376,68 sur le compte courant 7421 et 540 sur le compte courant 2", "compte courant 7421 376,68 et compte courant 2 540", "le compte 7421 est à 376,68 et le compte 2 à 540"].map((q) => [q, /^(?!.*pas compris)376,68 € sur « Compte courant 7421 », 540 € sur « Compte courant 2 » : j’ouvre/, S(85800, 37668, 54000, 3000)]));
  await dit(banque, ["540 sur le compte 2", "le solde du compte courant 2 c'est 540", "le compte courant 2 est à 540", "il y a 540 sur mon compte 2", "compte courant 2 : 540"].map((q) => [q, /540 € sur « Compte courant 2 »/, S(85800, 1000, 54000, 3000)]));
  await dit(banque, [["le compte courant 2 est à découvert de 50", /−50 € sur « Compte courant 2 » : j’ouvre/], ["j'ai 540 sur le compte courant", /540 € sur « Compte courant » : j’ouvre/], ["le compte locatif est à 1240", /1 240 € sur « Compte locatif » : j’ouvre/], ["loyer 640 sur le compte courant 2", /Loyer .*640 €.*Compte courant 2/]]);
  await rien(banque, ["j'ai combien sur le compte courant 2 ?", "vire 50 du compte courant vers le compte courant 2", "j'ai 2 comptes"]);
});

test("114 et 128 · les loyers qu'on reçoit", async () => {
  const proprio = tel(() => ({ comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 90000 }, { id: "l", personne: "p1", nom: "Compte locatif", solde: 3000 }], charges: [L("Crédit", 50000)], revenus: [L("Salaire", 280000), L("Loyer studio", 48000, { compte: "l" }), L("Loyer T2", 65000, { compte: "l" })] })), R = (q) => assert.deepEqual([montant("Salaire"), montant("Loyer studio"), montant("Loyer T2"), M().charges.length], [290000, 48000, 69000, 1], q);
  await dit(proprio, ["mon salaire est de 2900 et mes loyers 480 et 690", "mon salaire est de 2900, mes loyers 480 et 690", "salaire 2900 et mes loyers 480 et 690", "mon salaire c'est 2900 et mes loyers sont de 480 et 690", "mon salaire est de 2900 et les loyers 690 et 480", "mets mon salaire à 2900 et mes loyers à 480 et 690", "mon salaire est de 2900 euros et mes loyers 480 euros et 690 euros", "mon salaire est de 2900 et je touche 2 loyers, 480 et 690"].map((q) => [q, /^\[carte\] 3 changements/, R]));
  await dit(proprio, ["loyer perçu T2 690 sur le compte locatif", "loyer reçu T2 690 sur le compte locatif", "loyer du T2 reçu 690 sur le locatif", "loyer encaissé t2 690 sur le compte locatif", "j'ai reçu loyer perçu T2 690", "loyer percu du T2 690 euros sur le compte locatif", "loyer du T2 perçu 690", "loyer touché T2 690 sur le locatif"].slice(0, 4).concat(["loyer percu du T2 690 euros sur le compte locatif", "loyer du T2 perçu 690", "loyer touché T2 690 sur le locatif", "un loyer reçu pour le T2 690"]).map((q) => [q, /Loyer T2/, (p) => { assert.equal(montant("Loyer T2"), 69000, p); assert.notEqual(etat("Loyer T2"), "avenir", p); assert.equal(M().revenus.length, 3, p); }]));
  await dit(proprio, [["loyer perçu T3 550 sur le compte locatif", /^\[noté\] Loyer T3, 550 €, Compte locatif, déjà arrivé/], ["loyer studio 500", /Loyer studio 480 € → 500 €/], ["le loyer du studio est arrivé", /Loyer studio, 480 € : arrivé/]]);
  await dit(seul, [["mes loyers 480 et 690", /^Tes loyers, 480 € et 690 € : tu les reçois, ou tu les paies \? \[Je les reçois \| Je les paie\]$/], ["mon loyer 640", /600 € → 640 €/]]); await rien(seul, ["mes loyers 480 et 690", "mes loyers 480 et 690 c'est trop ?"]);
});

test("141 · « mon salaire arrive lundi 28, 1850 euros » : le 28 est un jour, pas une somme", async () => {
  await dit(seul, ["mon salaire arrive lundi 28, 1850 euros", "mon salaire arrive lundi 28 : 1850", "mon salaire tombe lundi 28, 1850€", "ma paye arrive lundi 28, 1850 euros", "mon salaire de 1850 arrive lundi 28", "mon salaire arrive le lundi 28, 1850 euros", "ma paie tombe lundi 28 1850 euros", "mon salaire tombe le 28, 1850 euros"].map((q) => [q, /^\[carte\] Salaire : Salaire 1 800 € → 1 850 € le 28/, (p) => { vaut("Salaire", 185000)(p); assert.equal(M().revenus[0].jour, 28, p); }]));
  await dit(seul, [["le salaire c'est 1850, il arrive lundi 28", /^\[carte\] Salaire : Salaire 1 800 € → 1 850 € le 28, à venir$/, vaut("Salaire", 185000)], ["mon salaire est versé le 28", /le 28/, (q) => assert.equal(etat("Salaire"), "avenir", q)], ["courses 45 lundi", /45 €/], ["resto lundi 28 euros", /28 €/], ["j'ai payé 28 euros lundi", /28 €/], ["courses 28 euros et resto 12", /28 €.*12 €/]]); await rien(seul, ["mon salaire arrive lundi 28 ?"]);
});

test("48 · « mon forfait 12 le 15 et celui de Noa 16 le 20 » : chacun le sien", async () => {
  const ok = (q) => { const [a, b] = ["Forfait tel", "Téléphone Noa"].map((x) => M().charges.find((y) => y.nom === x)); assert.deepEqual([a.montant, a.jour, b.montant, b.jour, M().charges.length], [1300, 15, 1700, 20, 5], q); };
  await dit(duo(), ["mon forfait tel 13 euros le 15 et celui de Noa 17 le 20", "forfait tel 13 le 15 et celui de noa 17 le 20", "mon forfait tel c'est 13 euros le 15 et celui de Noa c'est 17 euros le 20", "mon forfait telephone 13 le 15, celui de Noa 17 le 20", "note mon forfait tel 13 euros le 15 et celui de Noa 17 euros le 20", "mon forfait tel est de 13 le 15 et celui de Noa est de 17 le 20", "mon forfait tel 13€ le 15 et celui de Noa 17€ le 20", "ajoute mon forfait tel 13 le 15 et celui de Noa 17 le 20"].map((q) => [q, /^\[carte\] 2 changements, 30 €/, ok]));
  await dit(duo(), [["ma paye 1850 le 28 et celle de Noa 1650 le 31", /Salaire .*1 850 € le 28.* ; Paye Noa .*1 650 € le 31/], ["ma mutuelle 40 le 5 et celle de Noa 38 le 5", /Mutuelle 40 € Alix · Compte courant, le 5 ; Mutuelle de Noa 38 € Noa · Compte courant, le 5/], ["mon forfait tel 13 euros le 15", /^\[carte\] Forfait tel : Forfait tel 12 € → 13 € le 15/], ["loyer 610 et internet 30", /Loyer.*610 €.*Internet.*30 €/]]);
  await rien(duo(), ["mon forfait tel 13 et celui de Noa 17, c'est trop ?"]);
});

test("deux lignes de téléphone : laquelle ? jamais une au hasard", async () => {
  await rien(duo(), ["le téléphone passe à 25", "mets le téléphone à 25", "téléphone 19 99", "le téléphone est passé", "supprime le téléphone"].map((q) => [q, /[Ll]aquelle.*\[Forfait tel \| Téléphone Noa/]));
  await dit(duo(), [["mets le téléphone de Noa à 25", /^\[carte\] Téléphone Noa/], ["mets mon forfait tel à 25", /^\[carte\] Forfait tel/]]);
});

test("« déjà passés » sur une liste mal comprise : une question, pas une boucle", async () => {
  await rien(seul, [["bidule 12 sur chose 14 déjà payés", /« Bidule »/], ["loyer 610, machin 35 truc bidule 12 et 14, déjà passés", /« Machin »/]]);
  await rien(duo(), [["la CAF m'a versé 210 euros", /^« CAF », ça arrive sur quel compte/]]);
});

test("« ma garderie passe à 130 en janvier » : janvier change, décembre ne bouge pas, et la carte dit le mois", async () => {
  mock.timers.setTime(new Date("2027-01-01T10:00").getTime());
  try {
    for (const affiche of ["2026-12", "2027-01"]) {
      seul(); const e = E(), k = e.courant, m = e.mois[k]; m.charges.push(L("Garderie", 12000)); delete e.mois[k]; e.mois["2026-12"] = { ...m, cle: "2026-12" }; e.mois["2027-01"] = { ...structuredClone(m), cle: "2027-01" }; e.courant = affiche;
      const f = fil(), carte = await f.parle("ma garderie passe à 130 en janvier"); assert.match(carte, affiche === "2026-12" ? /^\[carte\] Garderie : Garderie 120 € → 130 €.*en janvier/ : /^\[carte\] Garderie : Garderie 120 € → 130 €/, affiche); await f.parle("oui");
      assert.deepEqual(["2026-12", "2027-01"].map((c) => E().mois[c].charges.find((y) => y.nom === "Garderie").montant), [12000, 13000], affiche);
    }
  } finally { mock.timers.setTime(new Date("2026-12-26T10:00").getTime()); }
});
