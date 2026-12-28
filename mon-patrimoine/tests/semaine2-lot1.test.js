// Deuxième semaine du test fermé simulé, premier lot : un test par défaut, avec les phrases du rapport, des variantes, et des voisines qui ne doivent pas bouger. Tout est inventé.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-08T10:00:00") });
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, propres } = await import("./pepite-aide.js"), { fil, ecrit } = await import("./pepite-fil.js"), Etat = await import("../app/js/etat.js"), { claire } = await import("../app/js/pepite/attente.js"), Mois = await import("../app/js/ecrans/mois.js"), { faire, nav } = await import("../app/js/ui.js"), fs = await import("node:fs");
const nb = (n) => Math.round(n * 100), M = () => Etat.M(), nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const L = (l) => ([nom, montant, jour, o = {}], i) => ({ id: `${l}${i}`, nom, icone: "receipt", montant: nb(montant), etat: "avenir", compte: "cc", jour, ...o }), D = ([nom, budget, o = {}], i) => ({ id: `d${i}`, nom, icone: "tag", budget: nb(budget), compte: "cc", ops: [], ...o });
const unMois = (cle, { comptes, revenus = [], charges = [], depenses = [], ...o }) => ({ cle, comptes: comptes.map(([id, nom, solde, soldeLe]) => ({ id, personne: "p1", nom, solde: nb(solde), soldeLe })), revenus: revenus.map(L("r")), charges: charges.map(L("c")), depenses: depenses.map(D), versements: [], virementsFaits: [], matelas: null, etapes: { comptes: true, charges: true, depenses: true, revenus: true, matelas: true }, genere: 1766700000000, plan: null, ...o });
const PASSE = { etat: "passe" }, janvier = (o = {}) => unMois("2027-01", { comptes: [["cc", "Compte courant", 1790, "2027-01-01"]], charges: [["Loyer", 685, 3, PASSE], ["Mutuelle", 52, 8, PASSE], ["Garderie", 90, 15], ["Cantine", 64, 20]], depenses: [["Courses", 350], ["Restaurant", 60], ["Enfants", 80], ["Autres dépenses", 50, { fin: true }]], revenus: [["Salaire", 1500, 28], ["CAF", 180, 5, PASSE]], matelas: 15000, ...o });
const decembre = () => unMois("2026-12", { comptes: [["cc", "Compte courant", 900, "2026-12-26"]], revenus: [["Salaire", 1450, 28, PASSE], ["CAF", 170, 5, PASSE]], depenses: [["Courses", 350]] });
function poser(parcours = "epargne", ...mois) { mock.timers.setTime(new Date("2027-01-08T10:00:00").getTime()); monde("vide", parcours); const T = mois.length ? mois : [janvier()]; Etat.E.mois = Object.fromEntries(T.map((m) => [m.cle, m])); Etat.E.courant = T.at(-1).cle; return M(); }
/** Chaque phrase, dans un monde neuf. ecrire : elle doit écrire tout de suite, ou ne rien toucher ; null : peu importe. */
async function dites(phrases, attendu, { ecrire = false, parcours, avant = [], pas } = {}) { for (const q of phrases) { poser(parcours); const f = fil(); for (const a of avant) await f.parle(a); const x = ecrit(), r = await f.parle(q); assert.match(r, attendu, `« ${q} » : ${r}`); if (pas) assert.doesNotMatch(r, pas, q); if (ecrire !== null) assert.equal(ecrit() !== x, ecrire, `« ${q} » ${ecrire ? "n’a rien écrit" : "a écrit"} : ${r}`); } }
async function suite(phrases, o = {}) { if (!o.garde) poser(o.parcours); const f = fil(), R = []; for (const p of phrases) R.push(p.startsWith(">") ? await f.toucher(p.slice(1)) : await f.parle(p)); return R; }
const ops = () => M().depenses.flatMap((d) => d.ops.map((o) => `${d.nom} ${o.note} ${o.montant / 100} ${o.date.slice(5)}`)), revenu = (nom) => M().revenus.find((x) => x.nom === nom);

/* --- T1-1 --- */
const mettre = (n) => (M().versements = [{ id: "v", montant: nb(n), date: "2027-01-08" }]), carte = () => { nav.page = "mois"; nav.p = {}; return nu(Mois.mois()); };
test("T1-1 : trop de côté, le vrai conseil reste, à l'écran et chez Pépite", async () => {
  poser(); const conseil = Etat.bilanDe(M()).epargne; assert.ok(conseil > 0); const [r] = await suite([`j'ai mis ${conseil / 100 + 200} euros de côté`]);
  assert.match(r, /mis de côté\. C’est 200 € de plus que conseillé : ton compte passerait sous ton matelas de 150 €\. Tu peux en reprendre une partie/); assert.doesNotMatch(r, /bien joué/i);
  const b = Etat.bilanDe(M()); assert.equal(b.epargne, conseil); assert.equal(b.trop, 20000); const t = carte(); assert.match(t, /C’est 200 € de plus que conseillé/); assert.match(t, /J’ai repris de mon livret/); assert.equal(t.match(/J’ai repris de mon livret/g).length, 1, "un seul bouton pour reprendre");
  assert.match(Mois.mois(), new RegExp(`data-n="${conseil}"`), "le gros chiffre reste celui du conseil");
  // On en reprend une partie : le conseil ne bouge toujours pas, et l'alerte s'en va.
  const f = fil(); await f.parle("j'ai repris 200 euros de mon livret"); assert.equal(Etat.bilanDe(M()).epargne, conseil); assert.ok(!(Etat.bilanDe(M()).trop > 0)); assert.doesNotMatch(carte(), /de plus que conseillé/);
});
test("T1-1 : toutes les façons de le dire, et le bouton de l'écran ; une somme juste reste une bonne nouvelle", async () => {
  await dites(["j'ai mis 1500 euros de côté", "j'ai mis 1500 de coté", "je viens de mettre 1500 euros de côté", "j'ai mis 1500 euros sur mon livret", "g mis 1500 euros de cote", "j'ai placé 1500 euros sur mon livret", "on a mis 1500 euros de côté", "j'ai épargné 1500 euros"], /(?:de plus que conseillé : |un peu tôt : avant « Salaire », le 28, )ton compte passerait sous ton matelas/, { ecrire: true, pas: /bien joué/i });
  poser(); const b0 = Etat.bilanDe(M()); for (const n of [10, 50, 100]) { mettre(n); const b = Etat.bilanDe(M()); assert.equal(b.epargne, b0.epargne, `${n}`); assert.ok(!(b.trop > 0) && !b.tot, `${n}`); assert.doesNotMatch(carte(), /de plus que conseillé/); }
  await dites(["j'ai mis 50 euros de côté", "j'ai mis 100 euros de côté"], /mis de côté/, { ecrire: true, pas: /plus que conseillé|trop tôt/ });
  await dites(["je veux mettre 1500 euros de côté", "je peux mettre 1500 euros de côté ?", "j'aimerais mettre 1500 euros de côté"], /./, { pas: /\[noté\]/ });
});

/* --- T1-2 --- */
test("T1-2 : une charge cochée est dite payée, quelle que soit la question", async () => {
  const [a, b] = await suite(["et le loyer ?", "le loyer est payé ?"]); for (const r of [a, b]) { assert.match(r, /Loyer(?:\s:|\s»,)\s685\s€/); assert.match(r, /déjà passée?|noté comme payé/); assert.doesNotMatch(r, /Pas encore/); }
  await dites(["et mon loyer ?", "le loyer il est passé ?", "j'ai payé mon loyer ?", "est-ce que le loyer est payé ?", "le loyer c'est bon ?", "et la mutuelle ?", "la mutuelle est passée ?", "mon loyer est déjà parti ?"], /^(?:(?!Pas encore|prévue? le)[\s\S])*$/);
  await dites(["et la cantine ?", "la cantine est payée ?", "et la garderie ?", "la garderie est passée ?"], /Pas encore|le (?:15|20)/, { pas: /déjà passée|comme payé\./ }); await dites(["et le salaire ?"], /Pas encore|28/);
});

/* --- T1-3 --- */
test("T1-3 : « si j'achète… il me reste combien ? » compte l'achat", async () => {
  await dites(["si jachete des pompes a 60 euros il me reste cmb a la fin", "si je dépense 60 euros il me reste combien ?", "si j'achète un jean à 60 euros, il me restera combien fin janvier ?", "si je prends un casque à 60 € il me restera combien ?", "il me restera combien si j'achète un pull à 60 euros ?", "combien il me resterait si j'achetais un casque à 60 ?", "si on achète un jouet à 60 euros il reste combien ?", "et si je m'offre un sac à 60 € je finis à combien ?", "si j'avais acheté un vélo à 60 euros il me resterait combien ?", "il me restera cb si je claque 60 balles ?", "si j'achète 2 jeans à 30 euros il me reste combien ?"], /^(?:Il te reste 80 € prévus dans « Enfants »\. )?Avec cet achat de 60 €, il te resterait [\d ,]+ € fin janvier, (?:au lieu de|comme prévu)/);
  await dites(["si je dépense 30 euros au resto il me reste combien ?", "si je prends un kebab à 30 euros il me reste combien ?"], /prévus dans « Restaurant »\. Avec cet achat de 30 €/);
  await dites(["combien il me reste ?", "il me reste combien à la fin du mois ?", "si j'achète une action à 60 euros il me reste combien ?", "si je mets 60 euros de côté il me reste combien ?", "si j'achète rien il me reste combien ?", "si je paye la mutuelle 52 euros il me reste combien ?"], /./, { pas: /Avec cet achat/ });
});

/* --- T1-4 --- */
test("T1-4 : le prix d'une charge de son mois se dit dans tous les parcours, par mois et par an", async () => {
  for (const parcours of ["budget", "epargne", "patrimoine"]) {
    await dites(["ma mutuelle elle est à combien ?", "elle est à combien ma mutuelle ?", "la mutuelle c'est combien ?", "combien je paye de mutuelle ?", "quel est le montant de ma mutuelle ?", "je paye combien de mutuelle par mois ?", "c'est combien la mutuelle deja", "ma mutuelle me coûte combien ?"], /Mutuelle : 52 €/, { parcours, pas: /parcours/ });
    await dites(["combien de loyer par an ?", "c'est combien mon loyer par an ?", "combien je paye de loyer par an ?", "le loyer sur un an ça fait combien ?", "mon loyer annuel ?", "cb de loyer a l'année", "je paye combien de loyer par an ?", "ça me coûte combien le loyer à l'année ?"], /^Loyer : 685 € par mois, soit 8 220 € par an\.$/, { parcours });
  }
  await dites(["elle est à combien la garderie ?"], /^Garderie : 90 €/); poser(); M().charges[2].unefois = true; assert.match(await fil().parle("combien de garderie par an ?"), /^Garderie : 90 €, une seule fois/);
  await dites(["mon électricité c'est combien ?"], /^Je ne vois pas « Électricité » dans tes charges du mois\./, { parcours: "budget" });
  await dites(["combien coûte une mutuelle ?", "c'est quoi un loyer ?", "combien de temps pour changer de mutuelle ?", "elle est à combien l'action airbus ?", "combien de dépenses par an ?", "combien coûte l'abonnement par an ?"], /./, { pas: /685 €|52 €|Je ne vois pas « / });
});

/* --- T1-5 --- */
test("T1-5 : « et 20 ? » suit la question d'épargne, et la dépense qui attend garde son montant", async () => {
  for (const [dep, montant, q, n] of [["j'ai payé 9 euros de coiffeur", "9 €", "je peux mettre 50 euros de côté ?", "et 20 ?"], ["j'ai payé 9 euros de coiffeur", "9 €", "je peux mettre 50 euros de côté ?", "et si je mets 20 ?"], ["j'ai payé 4,10 de réglisse", "4,10 €", "je mets 50 de côté, ça passe ?", "et 5 ?"], ["j'ai payé 9 euros de coiffeur", "9 €", "je peux m'acheter un pull à 60 euros ?", "et à 80 ?"]]) {
    const R = await suite([dep, q, n]); assert.doesNotMatch(R[2], new RegExp(`${n.match(/\d+/)[0]} € pour «`), R[2]); assert.match(R[2], new RegExp(`${montant} pour « (?:Coiffeur|Réglisse) », je les range où`), R[2]); assert.deepEqual(ops(), []); assert.match(R[2], /(?:matelas|cet achat|ça passe)/);
  }
  const R = await suite(["j'ai payé 9 euros de coiffeur", "je peux mettre 50 euros de côté ?", "et 20 ?", "Courses"]); assert.deepEqual(ops(), ["Courses Coiffeur 9 01-08"], R.join("\n"));
  for (const q of ["et 20 ?", "et 20 euros ?", "et si je mets 20 ?", "ou 20 ?", "et 20 de côté ?", "et juste 20 ?", "et avec 20 ?", "et 20 ça passe ?", "ok et 20 alors ?"]) { const r = (await suite(["je peux mettre 5000 euros de côté ?", q]))[1]; assert.match(r, /^Oui, 20 € maintenant, ça passe/, `${q} : ${r}`); }
  await dites(["je mets 20 de côté, ça passe ?", "si je mets 20 euros de côté ça passe ?", "je mets 20 euros de côté c'est bon ?", "si je mets 20 euros de côté il me reste combien ?"], /^Oui, 20 € maintenant, ça passe/);
  // Sans question entre les deux, « et 20 ? » ou « non, 8 euros » corrigent toujours la dépense.
  for (const q of ["non, 8 euros", "non 8", "c'était 8 euros", "plutôt 8 euros"]) assert.match((await suite(["j'ai payé 9 euros de coiffeur", q]))[1], /8 € pour « Coiffeur »/, q);
  assert.doesNotMatch((await suite(["je mets 50 de côté, ça passe ?"], { parcours: "budget" }))[0], /livret|placement/i);
});

/* --- T1-6 --- */
test("T1-6 : « dans autres dépenses » range la dépense sans perdre le montant ni le jour", async () => {
  await dites(["pharmacie 21,50 samedi, dans autres", "pharmacie 21,50 samedi dans autres dépenses", "pharmacie 21,50 samedi, dans les autres dépenses"], /^\[noté\] 21,50 € pour Pharmacie, dans Autres dépenses/, { ecrire: true }); assert.deepEqual(ops(), ["Autres dépenses Pharmacie 21.5 01-02"]);
  await dites(["pharmacie 21,50, dans autres", "pharmacie 21,50 hier, autres dépenses", "dans autres : pharmacie 21,50", "j'ai payé 21,50 euros de pharmacie dans divers", "j'ai payé 21,50 de pharmacie dans autres", "pharmacie 21,50 en autres dépenses"], /^\[noté\] 21,50 € pour Pharmacie, dans Autres dépenses/, { ecrire: true });
  for (const q of ["dans autres dépenses", "dans autres", "autres", "autres dépenses", "divers", "dans divers", "mets dans autres", "en autres dépenses"]) { const r = (await suite(["pharmacie 21,50 samedi", q]))[1]; assert.match(r, /21,50 € pour Pharmacie, dans Autres dépenses/, `${q} : ${r}`); assert.deepEqual(ops(), ["Autres dépenses Pharmacie 21.5 01-02"], q); }
  assert.match((await suite(["pharmacie 21,50 samedi", "dans enfants"]))[1], /21,50 € pour Pharmacie, dans Enfants/);
  await dites(["pharmacie 20 euros dans autres"], /déjà payé \?/); await dites(["mets 60 euros dans autres dépenses", "je prévois 60 euros dans autres dépenses", "il reste combien dans autres dépenses ?", "autres dépenses", "combien j'ai mis dans autres ?"], /./);
});

/* --- T1-7 --- */
test("T1-7 : un montant déjà donné n'est jamais redemandé", async () => {
  for (const q of ["goûter 4,10 et cahiers 11,60 pour les enfants", "goûter 4,10 et cahiers 11,60 dans enfants", "4,10 de goûter et 11,60 de cahiers pour les enfants", "pour les enfants : goûter 4,10 et cahiers 11,60", "j'ai payé 4,10 de goûter et 11,60 de cahiers pour les enfants"]) { const R = await suite([q, "oui"]); assert.doesNotMatch(R[0], /Combien pour|C’était combien/, R[0]); assert.deepEqual(ops(), ["Enfants Goûter 4.1 01-08", "Enfants Cahiers 11.6 01-08"], q); }
  for (const [q, n] of [["mon coloc me doit 15 euros de courses", 15], ["Julie me doit 20 euros pour le resto", 20], ["pour le resto Julie me doit 20 euros", 20], ["mes collègues me doivent 40 euros de pizza", 40], ["Léo doit me rendre 25 euros du ciné", 25], ["ma soeur me doit 30 euros pour le cadeau", 30], ["mon coloc me doit encore 15 € de courses", 15], ["on me doit 12 euros pour les courses", 12], ["mon coloc me doit 15 balles de courses", 15]]) {
    const [r] = await suite([q]); assert.match(r, /\[noté\] Remboursement/, `${q} : ${r}`); const x = M().revenus.at(-1); assert.deepEqual([x.montant, x.etat, !!x.unefois], [nb(n), "avenir", true], q); assert.deepEqual(ops(), [], q);
  }
  await suite(["mon coloc m'a rendu 15 euros de courses"]); assert.deepEqual([M().revenus.at(-1).montant, M().revenus.at(-1).etat], [1500, "passe"]);
  await dites(["pharmacie 40 pour la voiture", "resto 42 pour noël", "pharmacie 40 et resto 12 pour la voiture", "réglisse 4,50 pour maman"], /(?:40|42|4,50) €/, { ecrire: null, pas: /Combien pour|C’était combien/ });
  for (const q of ["mon oncle m'a donné 100 euros pour noël", "ma tante m'a envoyé 100 euros pour mon anniversaire"]) { await suite([q, "oui"]); const x = M().revenus.at(-1); assert.equal(x.montant, 10000, q); assert.match(x.nom, /oncle|tante/i); assert.deepEqual(ops(), [], q); }
  await dites(["cantine 84 pour les enfants"], /Cantine 64 € → 84 €/); await dites(["goûter 4,10 et cahiers 11,60"], /c’est déjà payé, ou c’est ce que tu prévois/);
  await dites(["mets 50 euros dans enfants", "je dois 15 euros de courses à mon coloc", "combien me doit mon coloc ?", "si mon coloc me doit 15 euros de courses ?", "je dois 20 euros à Julie pour le resto", "100 euros pour les courses"], /./, { pas: /\[noté\]/ });
});

/* --- T1-8 --- */
test("T1-8 : « et le mois dernier ? » après les revenus donne les revenus", async () => {
  const DEC = /^Tes revenus de décembre 2026 : 1 620 €\. Salaire 1 450 €, CAF 170 €\.$/, deux = () => poser("epargne", decembre(), janvier());
  for (const [q, n] of [["combien j'ai gagné ce mois-ci ?", "et le mois dernier ?"], ["cb jai gagné ce mois ci", "et le mois dernier"], ["j'ai gagné combien ce mois-ci ?", "et en decembre ?"], ["combien j'ai gagné ce mois-ci ?", "et décembre ?"], ["j'ai touché combien ce mois-ci ?", "et le mois d'avant ?"], ["mes revenus du mois ?", "et le mois passé ?"], ["combien j'ai gagné ce mois-ci ?", "le mois dernier ?"], ["combien j'ai gagné ce mois-ci ?", "et pour décembre c'était combien ?"]]) { deux(); const R = await suite([q, n], { garde: 1 }); assert.match(R[0], /revenus du mois/, q); assert.match(R[1], DEC, `${q} / ${n} : ${R[1]}`); }
  deux(); const R = await suite(["combien j'ai gagné ce mois-ci ?", "et en octobre ?", "et en décembre ?"], { garde: 1 }); assert.match(R[1], /^Je n’ai aucun revenu noté en octobre 2026\. Ton premier mois ici, c’est décembre 2026\.$/); assert.match(R[2], DEC); 
  for (const q of ["mes revenus de décembre", "mes revenus du mois dernier ?", "c'était combien mes revenus en décembre ?"]) { deux(); assert.match(await fil().parle(q), DEC, q); }
  // Après une dépense, la suite parle toujours des dépenses.
  for (const q of ["combien j'ai dépensé ce mois-ci ?", "combien j'ai dépensé en courses ce mois-ci ?", "et les courses ?"]) { deux(); assert.doesNotMatch((await suite([q, "et le mois dernier ?"], { garde: 1 }))[1], /revenus/i, q); }
});

/* --- T1-9 --- */
test("T1-9 : un solde dit à Pépite prend la date du jour", async () => {
  for (const q of ["mets mon solde compte courant a 541,20", "mon compte est à 541,20 euros", "j'ai 541,20 euros sur mon compte", "mon solde est de 541,20", "mon compte courant est à 541,20 €", "il y a 541,20 sur mon compte courant", "solde compte courant 541,20", "mets mon compte à 541,20"]) { const R = await suite([q, "oui"]), c = M().comptes[0]; assert.deepEqual([c.solde, c.soldeLe], [54120, "2027-01-08"], `${q} : ${R.join(" / ")}`); }
  const R = await suite(["mets mon solde compte courant a 541,20", "oui", "j'ai combien sur mon compte courant ?"]); assert.match(R[2], /541,20 €/); assert.doesNotMatch(R[2], /1er janvier/);
  poser("epargne", unMois("2027-01", { comptes: [["cc", "Compte courant", 1790, "2027-01-01"], ["c2", "Lydia", 5, "2027-01-07"]], matelas: 0 })); await suite(["j'ai 12 euros sur Lydia", "oui"], { garde: 1 }); assert.deepEqual(M().comptes.map((c) => c.soldeLe), ["2027-01-08", "2027-01-08"], "les comptes se relisent ensemble, dans la même feuille");
  poser(); await suite(["j'ai combien sur mon compte ?", "mon compte est à combien ?"], { garde: 1 }); assert.equal(M().comptes[0].soldeLe, "2027-01-01", "demander ne change pas la date");
});

/* --- T1-R4 --- */
test("T1-R4 : une dépense bien notée ne demande pas si quelque chose pèse", async () => {
  const PESE = /te pèse|3114|112 ou le 15/;
  await dites(["mets moi les 7,80 de goûter dans enfants", "mets les 7,80 de goûter dans enfants", "range les 7,80 de goûter dans enfants", "mets-moi les 12 euros de baguette dans courses", "note moi 7,80 de goûter dans enfants"], /./, { ecrire: null, pas: PESE }); await dites(["mets moi les 7,80 de goûter dans enfants"], /^\[noté\] 7,80 € pour Goûter, dans Enfants/, { ecrire: true });
  await dites(["mets moi 50 de courses", "j'ai payé 9 euros de coiffeur", "mets moi la cantine à 84", "resto 42 hier"], /./, { ecrire: null, pas: PESE });
  await dites(["je vais très mal ce soir", "j'en peux plus, je veux en finir"], /3114/); await dites(["j'ai payé 40 euros de courses mais je n'en peux plus de vivre"], /3114|te pèse/, { ecrire: null });
});

/* --- T1-R10 --- */
// Essais simulés de décembre 2026 : la question d'avant tombe, et Pépite dit ce qu'elle n'a pas noté.
test("T1-R10 : pendant une question, une rentrée d'argent claire est notée tout de suite", async () => {
  const avant = ["j'ai payé 9 euros de coiffeur"];
  await dites(["prime de 52 euros le 28", "j'ai repris 40 euros sur mon livret", "j'ai repris 40 euros de mon livret"], /^Je n’ai pas noté « Coiffeur »\. \[noté\]/, { avant, ecrire: true, pas: /Je garde aussi/ });
  await suite([...avant, "et une prime de 52 euros le 28", "autres"]); assert.equal(revenu("Prime").montant, 5200); assert.deepEqual(ops(), ["Autres dépenses Coiffeur 9 01-08"], "« et… » continue la même liste : la dépense qui attendait se range ensuite");
  // Un montant qui revient chaque mois change plus que la phrase : elle montre sa carte, et le « oui » suffit.
  const R = await suite([...avant, "la cantine passe à 84", "oui"]); assert.match(R[1], /^Je n’ai pas noté « Coiffeur »\..*Cantine 64 € → 84 €/s); assert.equal(M().charges[3].montant, 8400);
  await dites(["je voudrais une prime de 52 euros", "une prime de 52 euros c'est bien ?", "combien j'ai repris sur mon livret ?", "je vais peut-être avoir une prime de 52 euros"], /./, { avant });
  // En fermant, elle dit que rien n'est encore noté.
  const chat = fs.readFileSync(new URL("../app/js/ecrans/chat.js", import.meta.url), "utf8"); assert.match(chat, /C\.demande\?\.actions\?\.some\(\(a\) => !LIRE\.has\(risque\(a\)\)\)\) dire\("Pas encore noté/);
  assert.equal(typeof claire, "function");
});
