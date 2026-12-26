// pepite/semaine2-2.js et ce qu'il branche : dix défauts vus pendant la deuxième semaine d'essai. Les phrases du rapport, des variantes, et des voisines qui ne doivent pas changer. Tout est inventé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { E, M, CLE, monde, propres } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";
const Etat = await import("../app/js/etat.js"), B = await import("../app/js/calculs/budget.js"), { executer } = await import("../app/js/pepite/actions.js"), { demanderPlan } = await import("../app/js/services/cerveau.js");
const poste = (nom) => M().depenses.find((d) => d.nom === nom), paye = () => M().revenus[0];
/** Le mois simple, avec un poste « Enfants » en plus. */
function foyer(parcours = "epargne") { monde("simple", parcours); M().depenses.push({ id: "de", nom: "Enfants", icone: "baby", budget: 6000, compte: "cc", ops: [] }); }
/** Un petit compte courant et un compte Lydia, sans rien à payer. */
function lydia(parcours = "budget") {
  monde("simple", parcours); const m = M(); m.comptes[0].solde = 2809; m.comptes.push({ id: "ly", personne: "p1", nom: "Lydia", solde: 1000 }); m.comptes.forEach((c) => (c.soldeLe = `${CLE}-01`)); m.charges = []; m.revenus = []; m.depenses.forEach((d) => (d.ops = []));
}
const dites = async (depart, L) => { for (const [q, a] of L) { depart(); assert.match(await fil().parle(q), a, q); } };

test("T1-10 : le dernier solde est celui de la banque, les virements se comptent à part", async () => {
  for (const q of ["jai viré 30 euros du compte courant vers lydia", "j'ai viré 30 euros vers lydia", "j'ai passé 30 euros du compte courant à lydia"]) {
    lydia(); const f = fil(); assert.match(await f.parle(q), /Virement noté : 30 €/, q); const r = await f.parle("jai cmb sur le compte courant ?");
    assert.match(r, /il y a −1,91 € sur « Compte courant » aujourd’hui/, q); assert.match(r, /Ton dernier solde, du 1er \S+ : 28,09 €/, q); assert.match(await f.parle("et sur lydia ?"), /il y a 40 € sur « Lydia » aujourd’hui.*dernier solde, du 1er \S+ : 10 €/, q);
  }
  // Un solde redonné ouvre la feuille : tous les comptes y sont relus, l'autre avec son virement compté.
  lydia(); const f = fil(); await f.parle("j'ai viré 20 euros du compte courant vers lydia"); assert.match(await f.parle("j'ai 600 euros sur le compte courant"), /600 € sur « Compte courant » : j’ouvre tes soldes/); await f.parle("oui");
  assert.match(await f.parle("jai cmb sur le compte courant ?"), /dernier solde est de 600 €/); assert.match(await f.parle("jai cmb sur lydia ?"), /dernier solde est de 30 €, noté aujourd’hui/); await f.parle("j'ai 50 euros sur lydia"); await f.parle("oui"); assert.match(await f.parle("jai cmb sur lydia ?"), /dernier solde est de 50 €/);
  // Sans virement, rien ne change. Un virement repris rend les soldes de départ.
  lydia(); assert.match(await fil().parle("jai cmb sur le compte courant ?"), /dernier solde est de 28,09 €/);
  const avant = M(), v = B.virer(avant, { de: "cc", vers: "ly", montant: 3000 }, "v1"); assert.equal(v.comptes[0].solde, -191); assert.deepEqual(v.comptes.map((c) => B.soldeNote(v, c)), [2809, 1000]); assert.deepEqual(B.devirer(v, "v1").comptes, avant.comptes);
});
test("T1-10 : l'étape « Mes comptes » montre le même dernier solde", async () => {
  const { readFileSync } = await import("node:fs"), page = readFileSync(new URL("../app/js/ecrans/etapes.js", import.meta.url), "utf8"); assert.match(page, /solde-fige[^`]*eur\(soldeNote\(m, c\)\)/);
  lydia(); let m = B.virer(M(), { de: "cc", vers: "ly", montant: 3000 }, "v1"); m = { ...m, virementsFaits: B.virementsVus(m, "cc"), comptes: m.comptes.map((c) => (c.id === "cc" ? { ...c, solde: 5000 } : c)) }; assert.deepEqual(m.comptes.map((c) => B.soldeNote(m, c)), [5000, 1000]);
  const photo = B.nouvellePhoto(m, { cc: 100, ly: 200 }); assert.deepEqual(photo.comptes.map((c) => B.soldeNote(photo, c)), [100, 200], "« Mettre à jour mes soldes » repart de zéro");
});
test("T1-11 : « déjà payé » après un achat, c'est une dépense faite", async () => {
  await dites(foyer, [["pates + sauce lidl 4,35 deja payé", /\[noté\] 4,35 € pour Pâtes \+ sauce lidl, dans Courses/], ["pates lidl 4,35 deja payé", /\[noté\] 4,35 €.*dans Courses/],
    ...["chips 2,30 déjà payé", "savon 12 euros déjà payé", "eponges 2,80 c'est déjà payé", "piles 6 euros payé", "déjà payé piles 6 euros", "piles déjà payé 6 euros", "ampoules 4,90€ déjà réglé", "sac de sport 25 euros deja payé hier", "timbres 5 payés", "gateau 3,20 deja payer"].map((q) => [q, /^[\d,]+ € pour « [^»]+ », je les range où \?/])]);
  foyer(); const f = fil(); await f.parle("chips 2,30 déjà payé"); f.toucher("Courses"); assert.deepEqual(poste("Courses").ops.map((o) => o.montant), [4200, 230]);
  await dites(foyer, [["loyer 600 déjà payé", /« Loyer » est déjà à 600 €/], ["cantine 45 déjà payé", /Cantine, 45 €, déjà passée/], ["salaire 1800 déjà payé", /« Salaire » est déjà à 1 800 €/], ["piles 6 euros", /c’est quoi pour toi/], ["remboursement paul 20 déjà payé", /Remboursement paul, 20 €, déjà arrivé/], ["dentiste 60 déjà payé", /« Dentiste », je les range où/]]);
  const { semaine22 } = await import("../app/js/pepite/semaine2-2.js"); foyer(); for (const q of ["ampoules 4,90 pas payé", "ampoules 4,90 déjà payé ?", "gateau 3,20 à payer", "loyer 600 déjà payé", "j'ai déjà payé", "ma paye 1150 euros", "la paye 1150", "je paye 600 euros", "le coiffeur je le paye 30"]) assert.equal(semaine22(q, E()), null, q);
});
test("T1-12 : pour les enfants, la dépense va dans « Enfants » avec un nom court", async () => {
  await dites(foyer, [["j'ai payé 8 euros de livres pour les enfants", /\[noté\] 8 € pour Livres, dans Enfants\. Il reste 52 €/], ["j'ai payé 4,10 de goûter pour les enfants", /\[noté\] 4,10 € pour Goûter, dans Enfants/], ["j'ai payé 6,50 de cinéma pour les enfants", /\[noté\] 6,50 € pour Cinéma, dans Enfants/], ["j'ai payé 12 euros de chaussures pour les gosses", /\[noté\] 12 € pour Chaussures, dans Enfants/],
    ["j'ai payé 5 euros de bonbons pour les petits", /\[noté\] 5 € pour Bonbons, dans Enfants/], ["j'ai pris un livre pour les enfants 8 euros", /\[noté\] 8 € pour Livre, dans Enfants/], ["j'ai payé 25 de cadeau pour les enfants", /\[noté\] 25 € pour Cadeau, dans Enfants/], ["j'ai payé 9 euros de jouets pour mes enfants", /\[noté\] 9 € pour Jouets.*dans Enfants/]]);
  await dites(foyer, [["j'ai payé 30 euros de courses pour les enfants", /dans Courses/], ["j'ai payé 12 euros de resto pour les enfants", /dans Restaurant/], ["j'ai payé 8 euros de livres pour mon frère", /je les range où/], ["j'ai payé 8 euros de livres", /je les range où/], ["j'ai payé 8 euros de livres pour les enfants de ma soeur", /je les range où/]]);
  await dites(() => monde("simple"), [["j'ai payé 8 euros de livres pour les enfants", /je les range où/]]);
});
test("T1-13 : « je mets 50 de côté, ça passe ? » est une question, pas un ordre", async () => {
  for (const q of ["je mets 50 de côté, ça passe ?", "si je mets 50 euros de côté ça passe ?", "ça passe si je mets 50 de côté ?", "je peux mettre 50 de côté, ça passe ?", "je veux mettre 50 de côté, c'est jouable ?", "j'epargne 50 ça passe ?", "et si je met 50 euros de cote c bon ?", "je mets 50 de coté ca passe ou pas ?", "si je mets 50 de côté il me reste quoi ?"]) { foyer(); const avant = JSON.stringify(M()), r = await fil().parle(q); assert.match(r, /^Pas tout de suite\..*mettre 65 € de côté, en gardant ton matelas de 200 €/, q); assert.equal(JSON.stringify(M()), avant, q); }
  await dites(foyer, [["si je mets 80 de coté ce mois ci ca va ?", /80 €, c’est trop/], ["je mets 50 de côté", /déjà fait à ta banque, ou je les gèle/], ["je mets 50 de côté, c'est bon", /déjà fait à ta banque, ou je les gèle/], ["j'ai mis 50 de côté", /\[noté\] 50 € mis de côté/], ["je mets 50 de côté tous les mois", /aucun versement noté/]]);
  monde("simple", "budget"); assert.doesNotMatch(await fil().parle("je mets 50 de côté, ça passe ?"), /épargne|placement|matelas/i);
});
test("T1-14 : le nom d'un compte n'est jamais « pas compris »", async () => {
  for (const [q, a] of [["jai viré 30 euros du compte courant vers lydia", /Virement noté : 30 €, Compte courant vers Lydia/], ["jai envoyé 30 euros du compte courant vers lydia", /Virement noté : 30 €/], ["j'ai passé 30 euros du compte courant à lydia", /Virement noté/], ["jai mis 30 euros sur lydia", /Virement noté/], ["j'ai 12 euros sur Lydia", /12 € sur « Lydia » : j’ouvre tes soldes/], ["jai 12 euros sur lydia", /12 € sur « Lydia » : j’ouvre tes soldes/], ["il me reste 12 euros sur lydia", /12 € sur « Lydia » : j’ouvre tes soldes/], ["mon solde lydia c'est 12", /12 € sur « Lydia » : j’ouvre tes soldes/]]) { lydia(); const r = await fil().parle(q); assert.match(r, a, q); assert.doesNotMatch(r, /pas compris/i, q); }
  await dites(lydia, [["j'ai 12 euros sur Lydia zorglub", /Je n’ai pas compris « zorglub »/], ["j'ai payé 12 euros avec lydia", /je les range où/]]);
});
test("T1-15 : « ma paye tombe demain ? » répond comme « elle tombe quand ? »", async () => {
  const depart = () => { monde("simple", "budget"); Object.assign(paye(), { nom: "Salaire", montant: 38560, etat: "avenir", jour: 4 }); };
  for (const q of ["ma paye elle tombe quand ?", "ma paye tombe demain ?", "ma paye arrive demain ?", "mon salaire tombe demain ?", "est ce que ma paie arrive demain", "la paye elle tombe demain ?", "ma paye va tomber demain ?", "ma paye est versée demain ?", "ma paye arrive lundi ?", "ma paye tombe demain ou pas", "ma paye devrait arriver demain ?", "ma paye tombe quand ?"]) { depart(); const avant = JSON.stringify(M()); assert.match(await fil().parle(q), /^« Salaire »(?:, 385,60 € : le 4 du mois, d’après ce que tu as noté\.| : 385,60 €, le 4, à venir\.)/, q); assert.equal(JSON.stringify(M()), avant, q); }
  await dites(depart, [["ma paye est en retard", /décalage de virement/], ["ma paye est pas tombée", /décalage de virement/], ["ma paye est tombée ?", /à venir/], ["mon salaire arrive le 28", /\[noté\] Salaire, 385,60 €, le 28, à venir/], ["ma paye est tombée", /\[noté\] Salaire, 385,60 € : arrivé/]]);
});
test("T1-16 : une paye qui passe en janvier n'est pas perdue sur l'année", async () => {
  const depart = (pret) => { monde("simple"); Object.assign(paye(), { montant: 38560, etat: "avenir", jour: 29 }); const s = B.decaler(CLE, 1); if (pret) E().mois[s] = B.moisSuivant(M(), s); return s; }, an = (r) => (r.lignes || []).find((l) => l.cle === "an")?.apres ?? null;
  for (const pret of [true, false]) for (const id of ["r1", "r2"]) { const s = depart(pret), r = executer([{ nom: "revenu-reporter", args: { id, nom: M().revenus.find((x) => x.id === id).nom, des: s, jour: 4 } }]); assert.equal(r.faits.length, 1); assert.equal(an(r), null, `${id} ${pret}`); assert.ok(r.lignes.some((l) => l.cle === "finMois" && l.ecart < 0), "la fin du mois baisse bien"); }
  const nom = (cle) => new Date(`${cle}-15`).toLocaleDateString("fr-FR", { month: "long" }); for (const q of ["ma paye arrive le 4 @", "mon salaire tombera le 4 @", "ma paye sera versée le 5 @", "la caf arrive le 5 @"]) { const s = depart(true), r = executer((await demanderPlan(q.replace("@", nom(s)), { page: "mois", maintenant: new Date() })).actions); assert.equal(r.faits[0].nom, "revenu-reporter", q); assert.equal(an(r), null, q); }
  for (const [a, v] of [[{ nom: "ligne-supprimer", args: { nom: "Salaire" } }, null], [{ nom: "ligne-mettre", args: { nom: "Salaire", montant: 50000 } }, null], [{ nom: "ligne-supprimer", args: { nom: "Internet" } }, 30000]]) { depart(true); assert.equal(an(executer([a])), v, a.nom); }
});
test("T1-17 : « prépare janvier » vaut oui quand Pépite vient de le proposer", async () => {
  const s = B.decaler(CLE, 1), n = new Date(`${s}-15`).toLocaleDateString("fr-FR", { month: "long" }), autre = new Date(`${B.decaler(CLE, 2)}-15`).toLocaleDateString("fr-FR", { month: "long" }), demande = async () => { monde("simple"); M().revenus.push({ id: "pr", nom: "Prime", montant: 7000, etat: "avenir", compte: "cc", unefois: true, icone: "gift" }); const f = fil(); assert.match(await f.parle(`mets une prime de 64 en ${n}`), /avec ce montant dedans \?/); return f; };
  for (const q of ["prépare @", "vas-y prépare @", "ok crée @", "prepare le mois de @ stp", "prépare le", "prépare-le avec la prime", "tu peux préparer @", "oui prepare @", "vas y"]) { const f = await demande(), r = await f.parle(q.replace("@", n)); assert.match(r, /est prêt, avec tes lignes reprises/, q); assert.deepEqual(E().mois[s].revenus.filter((x) => x.nom === "Prime").map((x) => x.montant), [6400], q); }
  for (const q of [`prépare pas ${n}`]) { const f = await demande(), r = await f.parle(q); assert.equal(E().mois[s], undefined, q); assert.match(r, /avec ce montant dedans \?/, q); }
  for (const q of [`prépare ${autre}`, `non prépare ${autre}`, `prépare ${n} sans la prime`, "j'ai payé 5 euros de pain"]) { const f = await demande(), r = await f.parle(q); assert.equal(E().mois[s], undefined, q); assert.match(r, /^Je n’ai pas noté « Prime »\./, q); } // elle est passée à autre chose
  monde("simple"); assert.match(await fil().parle(`prépare ${n}`), /est prêt\. J’ai repris tes lignes/);
});
test("T1-18 : « ajd » est un jour, jamais un nom", async () => {
  for (const [q, a] of [["ajd jai pris un kebab 7 euros", /\[noté\] 7 € pour Kebab, dans Restaurant/], ["aujourd'hui j'ai pris un kebab 7 euros", /pour Kebab,/], ["ce matin j'ai pris un kebab 7 euros", /pour Kebab,/], ["ajd kebab 7 euros", /pour Kebab,/], ["kebab 7 euros ajd", /pour Kebab,/], ["ajrd pain 1,10", /pour Pain, dans Courses/], ["auj j'ai payé 5 euros de pain", /\[noté\] 5 € pour Pain/], ["aujourdhui jai acheté des piles 6 euros", /6 € pour « Piles »/], ["ajd jai pris un cafe 1,60 et un pain 1,10", /Café 1,60 € Restaurant ; Pain 1,10 € Courses/]]) { foyer(); const r = await fil().parle(q); assert.match(r, a, q); assert.doesNotMatch(r, /aj?r?d\b|aujourd/i, q); }
  foyer(); await fil().parle("ajd jai pris un kebab 7 euros"); assert.deepEqual(poste("Restaurant").ops.map((o) => [o.montant, o.note, o.date]), [[700, "Kebab", Etat.auj()]]);
  await dites(foyer, [["j'ai dépensé combien ajd ?", /aujourd’hui/i], ["ajd j'ai rien dépensé", /rien à noter/], ["ajd j'ai reçu 20 euros de mamie", /1 revenu : Mamie 20 €/]]);
});
test("T1-19 : des heures fois un taux, calculées sans rien noter", async () => {
  const L = [["je bosse 12h a 11,88 de l'heure ca fait cmb", "142,56 €"], ["je travaille 12 heures à 11,88 € de l'heure, ça fait combien ?", "142,56 €"], ["12h à 11,88 euros ça fait combien", "142,56 €"], ["11,88 de l'heure pour 12h ca fait cmb", "142,56 €"], ["12h x 11,88 ça fait combien", "142,56 €"], ["8h30 à 12 euros de l'heure", "102 €"], ["10h30 a 12e de l'heure sa fait combien", "126 €"], ["7,5h à 12 euros ça fait combien", "90 €"], ["j'ai bossé 7 heures et demie à 12,50 de l'heure ça fait combien", "93,75 €"], ["babysitting 4h à 10 euros de l'heure", "40 €"], ["j'ai fait 3 heures sup à 15 euros", "45 €"], ["12 h a 10 euros net de l'heure", "120 €"], ["35h par semaine à 11,88 ça fait combien par mois ?", "415,80 €. Sur un mois, en moyenne 1 801,80 €"]];
  for (const [q, v] of L) { foyer("budget"); const avant = JSON.stringify(M()), r = await fil().parle(q); assert.ok(r.includes(` : ${v}`), `${q} → ${r}`); assert.match(r, /Je n’ai rien noté\.$/, q); assert.equal(/Si c’est du brut/.test(r), !/\bnet\b/.test(q), q); assert.equal(JSON.stringify(M()), avant, q); }
  foyer(); assert.match(await fil().parle("je gagne 11,88 de l'heure"), /combien d’heures/);
  await dites(foyer, [["j'ai payé 12 euros de parking à 14h", /12 € pour « Parking »/], ["parking 2h 4 euros", /Parking, 4 €/], ["j'ai payé 30 euros de coiffeur à 12h", /30 € pour « Coiffeur »/], ["j'ai payé 42 euros de courses", /42 €, dans Courses/], ["rdv à 8h30 chez le dentiste 60 euros", /60 € pour « Dentiste »/]]);
});
test("les textes neufs suivent le ton de l'appli", async () => {
  const { semaine22 } = await import("../app/js/pepite/semaine2-2.js"); foyer(); for (const q of ["12h à 11,88 euros ça fait combien", "je gagne 11,88 de l'heure", "35h par semaine à 11,88 ça fait combien par mois ?"]) { const t = propres(semaine22(q, E()).reponse.texte); assert.doesNotMatch(t, /—|·|'|habilit|Finary/, q); assert.ok(t.length < 260, q); }
});
