// Ventes, achats, dividendes, abonnements, nombres abîmés : ce que Pépite écrit vraiment. Tout est inventé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { monde, E, M, propres } from "./pepite-aide.js";
import { abime, completer } from "../app/js/pepite/nombres.js";
const Cerveau = await import("../app/js/services/cerveau.js"), { executer, aConfirmer } = await import("../app/js/pepite/actions.js"), Dialogue = await import("../app/js/pepite/dialogue.js");

const jour = (n) => { const d = new Date(Date.now() - n * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
function poser() {
  monde("riche"); Cerveau.oublier(); const p = (id, classe, nom, o) => ({ id, classe, nom, valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", maj: jour(2), ...o });
  E().actifs = [p("nv", "action", "Nvidia", { quantite: 2, prix: 15000, prixAchat: 10000, enveloppe: "cto", plateforme: "Courtier Exemple" }), p("bt", "bitcoin", "Bitcoin", { quantite: 0.01, prix: 8000000, prixAchat: 5000000, enveloppe: "crypto" }), p("la", "livret-a", "Livret A", { valeur: 300000 }), p("em", "etf", "ETF Monde", { quantite: 10, prix: 50000, prixAchat: 40000, enveloppe: "pea" }), p("cr", "credit-immo", "Crédit immobilier", { valeur: 10000000 })];
  M().comptes[0].solde = null; M().plan = null; M().charges.push({ id: "nx", nom: "Netflix", icone: "receipt", montant: 1400, etat: "avenir", compte: "cc" });
}
const actif = (id) => E().actifs.find((x) => x.id === id), charge = (nom) => M().charges.find((x) => x.nom === nom), somme = (L) => L.reduce((t, x) => t + x.montant, 0);
/** Le mois sans les placements : ce qu'une vente ne doit jamais toucher. */
const budget = () => JSON.stringify([M().charges, M().depenses, M().versements]);
/** Dit plusieurs phrases à la suite. Une question reste ouverte : la phrase d'après y répond. */
async function dire(...P) { let p = null, fait = null; for (const t of P) { p = p?.question ? await Cerveau.suivre(p, t, { page: "mois" }) : await Cerveau.demanderPlan(t, { page: "mois", ...(dire.contexte || {}) }); fait = p.question || !p.actions.length ? null : executer(p.actions); } return { p, fait, question: propres(p.question?.texte ?? "") }; }
const rien = (avant, t) => assert.equal(JSON.stringify([E().actifs, M()]), avant, t), etat = () => JSON.stringify([E().actifs, M()]);

test("les très petites quantités ne sont jamais arrondies", async () => {
  poser(); await dire("j'ai acheté 0,002 bitcoin pour 160 euros"); assert.equal(+actif("bt").quantite.toFixed(6), 0.012);
  poser(); await dire("j'ai vendu 0,002 bitcoin à 79000 euros"); assert.equal(+actif("bt").quantite.toFixed(6), 0.008); assert.equal(actif("bt").ops.at(-1).montant, 15800);
});
test("« à X euros » : le prix d'une part quand il tombe près du dernier prix noté", async () => {
  for (const t of ["j'ai vendu la moitié de mon bitcoin à 79000 euros", "j'ai vendu 50 % de mon bitcoin à 79 000", "j'ai vendu 0,005 bitcoin à 79000 euros"]) { poser(); await dire(t); assert.equal(+actif("bt").quantite.toFixed(6), 0.005, t); assert.equal(actif("bt").ops.at(-1).montant, 39500, t); }
  poser(); await dire("j'ai vendu la moitié de mon bitcoin pour 390 euros"); assert.equal(actif("bt").ops.at(-1).montant, 39000);
});
test("« à X euros » : une question quand on ne peut pas trancher, et rien n'est écrit", async () => {
  for (const [t, q] of [["j'ai vendu un tiers de mon bitcoin à 5000 euros", /prix d’une part ou le total/], ["j'ai vendu mon bitcoin à 79000 euros", /combien de « Bitcoin »/], ["j'ai acheté du bitcoin à 79000 euros", /Combien de parts/], ["j'ai vendu mes nvidia à 310 euros", /Tu as tout vendu/], ["j'ai acheté 0,1 bitcoin à 9000 euros le 3 mars", /prix d’une part ou le total/]]) { poser(); const avant = etat(), r = await dire(t); assert.match(r.question, q, t); rien(avant, t); }
  poser(); await dire("j'ai vendu mon bitcoin à 79000 euros", "tout"); assert.equal(actif("bt").quantite, 0); assert.equal(actif("bt").ops.at(-1).montant, 79000);
});
test("un nombre abîmé n'est jamais deviné", async () => {
  for (const t of ["12..5 euros", "12,,5", "0,,002 bitcoin", "loyer 6..50", "à 7 00 euros", "à 70O euros", "12,5,3 euros", "courses 12.5.3", "payé ,50 euros", "10-15 euros", "12'50 euros", "0 002 bitcoin", "1 2000 euros", "payé 12.5055 euros", "O,50 euros"]) assert.ok(abime(t), t);
  for (const t of ["0,002 bitcoin", "12,50 €", "1.200 euros", "1 200,50 €", "1.234.567 euros", "loyer 600, box 25", "courses 12...", "le 12.05.2026", "le 24/12", "06 12 34 56 78", "06.12.34.56.78", "12€50", "41 euros 50", "25 99", "le 12 80 euros", "box =;25€", "3,5 %", "à 0,0523 euros", "il y a 1 200, 300 ailleurs", "S&P 500", "2026-12-24"]) assert.equal(abime(t), null, t);
  for (const t of ["j'ai payé 12..5 euros de courses", "mets mon loyer à 7 00 euros", "mets mon loyer à 70O euros", "j'ai payé ,50 euros de courses", "mets mon livret A à 1 2000 euros", "j'ai acheté 0,,002 bitcoin pour 160 euros"]) { poser(); const avant = etat(), r = await dire(t); assert.match(r.question, /pas sûre d’avoir bien lu/, t); rien(avant, t); }
});
test("le nombre redit prend la place de l'abîmé, et la phrase reprend", async () => {
  const dep = () => M().depenses[0].ops.at(-1).montant; poser(); await dire("j'ai payé 12..5 euros de courses", "12,50"); assert.equal(dep(), 1250);
  poser(); await dire("j'ai payé 12..5 euros de courses", "12..6", "12,60 euros"); assert.equal(dep(), 1260); poser(); await dire("j'ai payé des courses", "4..5", "45"); assert.equal(dep(), 4500);
  poser(); await dire("j'ai acheté 0,,002 bitcoin pour 160 euros", "0,002"); assert.equal(+actif("bt").quantite.toFixed(6), 0.012);
  poser(); const avant = etat(), r = await dire("mets mon loyer à 7 00 euros", "non"); assert.match(propres(r.p.reponse.texte), /je ne note rien/); rien(avant);
  assert.equal(completer(abime("loyer 6..50"), "box 25"), null, "une autre ligne n'est pas la réponse");
  poser(); Dialogue.ouvrir("charges"); assert.match(propres(Dialogue.entendre("cantine 6..5").dit), /pas sûre d’avoir bien lu/); assert.ok(!Dialogue.etat().lignes.some((l) => /cantine/i.test(l.nom))); Dialogue.entendre("65 euros"); assert.equal(Dialogue.etat().lignes.find((l) => /cantine/i.test(l.nom)).montant, 6500); Dialogue.annuler();
});
test("un titre absent n'est jamais noté sur un autre", async () => {
  for (const t of ["j'ai vendu 2 actions apple à 200 euros", "j'ai acheté 3 parts de msci emerging à 40 euros l'une"]) { poser(); const avant = etat(), r = await dire(t); assert.ok(r.question || !r.fait, t); rien(avant, t); }
});
test("vente, prix, dividende, remboursement : jamais une dépense ni une charge", async () => {
  for (const [t, voir] of [["j'ai vendu 30 euros de nvidia", () => +actif("nv").quantite.toFixed(6) === 1.8], ["j'ai vendu une nvidia à 162 euros", () => actif("nv").quantite === 1 && actif("nv").ops.at(-1).montant === 16200], ["nvidia vaut 155 euros", () => actif("nv").prix === 15500], ["j'ai touché 12 euros de dividendes de nvidia", () => actif("nv").quantite === 2 && actif("nv").ops.at(-1).t === "revenu"]]) { poser(); const avant = budget(); await dire(t); assert.ok(voir(), t); assert.equal(budget(), avant, t); }
  poser(); const n = M().charges.length; await dire("ma mutuelle m'a remboursé 40 euros"); assert.equal(M().charges.length, n);
});
test("plus que ce que je possède : une question, jamais un nombre négatif", async () => { poser(); const avant = etat(), r = await dire("j'ai vendu 5 nvidia à 150 euros"); assert.match(r.question, /impossible d’en vendre 5/); rien(avant); });
test("« augmente de » et « baisse de » partent du montant noté", async () => { poser(); await dire("augmente netflix de 5 euros"); assert.equal(charge("Netflix").montant, 1900); await dire("baisse netflix de 2 euros"); assert.equal(charge("Netflix").montant, 1700); });
test("un versement ne compte qu'une fois, une correction remplace", async () => {
  poser(); await dire("j'ai mis 100 euros sur mon livret A"); assert.equal(actif("la").valeur, 310000); assert.equal(somme(M().versements), 10000); await dire("en fait j'ai mis 150 de côté pas 100"); assert.equal(actif("la").valeur, 315000); assert.equal(somme(M().versements), 15000); await dire("non c'est 120"); assert.equal(actif("la").valeur, 312000); assert.equal(somme(M().versements), 12000);
  poser(); await dire("ajoute 200 à mon livret A"); assert.equal(actif("la").valeur, 320000);
});
test("retirer une somme n'en fait pas le nouveau solde", async () => {
  for (const t of ["retire 300 euros de mon livret A", "enlève 300 de mon livret A", "sors 300 euros du livret A", "j'ai retiré 300 euros de mon livret A", "j'ai sorti 300 euros de mon livret A", "j'ai pris 300 euros sur mon livret A", "j'ai viré 300 euros de mon livret A vers mon compte courant"]) { poser(); await dire(t); assert.equal(actif("la").valeur, 270000, t); }
  poser(); const avant = etat(), r = await dire("retire 200 euros du compte courant"); assert.match(r.question, /je les range où/); rien(avant);
});
test("un abonnement : ajouté, changé, résilié, sans répéter son nom", async () => {
  poser(); await dire("ajoute un abonnement claude à 22 euros par mois"); assert.equal(charge("Claude").montant, 2200); await dire("passe le à 25"); assert.equal(charge("Claude").montant, 2500); await dire("il a augmenté de 5"); assert.equal(charge("Claude").montant, 3000);
  const p = await Cerveau.demanderPlan("j'ai résilié claude", { page: "mois" }); assert.ok(aConfirmer(p.actions, E(), {}).danger, "une suppression se confirme"); executer(p.actions); assert.equal(charge("Claude"), undefined);
});
test("la suite d'une phrase garde le verbe, et une seule carte se défait d'un coup", async () => {
  poser(); await dire("j'ai vendu 30 euros de nvidia", "et 20 de bitcoin"); assert.equal(+actif("bt").quantite.toFixed(6), 0.00975);
  poser(); const avant = etat(), { fait } = await dire("j'ai vendu 30 euros de nvidia et j'ai payé 12 euros de courses"); assert.equal(fait.faits.length, 2); assert.ok(fait.lignes.length); fait.annuler?.(); if (fait.annuler) rien(avant, "Annuler remet tout");
});
test("la fiche ouverte dit de quoi on parle", async () => { poser(); dire.contexte = { actif: "nv" }; await dire("j'en ai vendu une à 160"); delete dire.contexte; assert.equal(actif("nv").quantite, 1); assert.equal(actif("bt").quantite, 0.01); });
test("« vends » : Pépite ne passe pas d'ordre", async () => { poser(); const avant = etat(), r = await dire("vends tout mon etf monde"); assert.match(r.question, /Je ne passe jamais d’ordre/); rien(avant); });
test("gain et impôt se lisent sans rien changer", async () => {
  poser(); const avant = etat(); for (const [t, re] of [["combien j'ai gagné sur nvidia", /plus-value de 100 €/], ["et sur bitcoin", /Bitcoin.*plus-value de 300 €/], ["combien d'impôt si je vends mon bitcoin", /estimation|pas d’impôt/]]) { const { fait } = await dire(t); assert.match(propres(fait.faits[0].phrase), re, t); } rien(avant);
});
test("d'un placement à l'autre : une somme sort, la même entre, sans dépasser un plafond", async () => {
  poser(); E().actifs.push({ ...actif("la"), id: "av", classe: "assurance-vie", nom: "Assurance vie", valeur: 5000000, enveloppe: "assurance-vie" }); await dire("j'ai basculé 300 euros du livret A sur mon assurance vie"); assert.equal(actif("la").valeur, 270000); assert.equal(actif("av").valeur, 5030000);
  const avant = etat(), r = await dire("j'ai viré 25000 euros de mon assurance vie sur mon livret A"); assert.match(r.question, /plafond de 22 950 €/); rien(avant);
});
test("un mot pas compris près d'une somme : une question, pas une nouvelle valeur", async () => {
  for (const t of ["il manque 50 euros sur mon livret A", "nvidia m'a rapporté 50 euros", "mon livret A a perdu 20 euros"]) { poser(); const avant = etat(), r = await dire(t); assert.ok(r.question, t); rien(avant, t); }
  poser(); await dire("il manque 50 euros sur mon livret A", "de l'argent retiré"); assert.equal(actif("la").valeur, 295000);
});
test("corriger une vente garde ce qui a été dit : une part reste une part", async () => { poser(); M().comptes[0].solde = 90000; await dire("j'ai vendu une nvidia à 162"); await dire("c'est arrivé sur mon compte"); await dire("en fait c'était 160"); assert.equal(actif("nv").quantite, 1); assert.equal(actif("nv").ops.at(-1).montant, 16000); });
test("un livret passe d'un montant à l'autre : c'est le dernier qui compte", async () => { poser(); await dire("mon livret A est passé de 3000 à 3200"); assert.equal(actif("la").valeur, 320000); });
