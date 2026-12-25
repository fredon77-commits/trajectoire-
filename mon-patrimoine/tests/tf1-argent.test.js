// Les chiffres que Pépite annonce, défaut par défaut (premier tour du test fermé simulé). Les numéros sont ceux des rapports. Tout est inventé.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-26T10:00:00") });
const { monde, propres } = await import("./pepite-aide.js"), { fil, ecrit } = await import("./pepite-fil.js"), Etat = await import("../app/js/etat.js"), Budget = await import("../app/js/calculs/budget.js");
const { reperer } = await import("../app/js/pepite/nombres.js"), { positions, periode } = await import("../app/js/calculs/performance.js"), { constats } = await import("../app/js/calculs/constats.js"), { dureeMois, aMettre } = await import("../app/js/calculs/epargne.js");

const le = (jour) => mock.timers.setTime(new Date(jour).getTime()), nb = (n) => Math.round(n * 100);
const ligne = (l) => ([nom, montant, jour, o = {}], i) => ({ id: `${l}${i}`, nom, icone: "receipt", montant: nb(montant), etat: "avenir", compte: "cc", ...(jour ? { jour } : {}), ...o });
const poste = ([nom, budget, ops = [], o = {}], i) => ({ id: `d${i}`, nom, icone: "tag", budget: nb(budget), compte: "cc", ops: ops.map(([montant, date, p = {}], k) => ({ id: `o${i}${k}`, montant: nb(montant), note: "", date, ...p })), ...o });
/** Un mois en une ligne : soldes { id: [nom, solde, le] }, revenus, charges, depenses. */
const unMois = (cle, { comptes, revenus = [], charges = [], depenses = [], ...o }) => ({ cle, comptes: Object.entries(comptes).map(([id, [nom, solde, soldeLe]]) => ({ id, personne: "p1", nom, solde: nb(solde), soldeLe })), revenus: revenus.map(ligne("r")), charges: charges.map(ligne("c")), depenses: depenses.map(poste), versements: [], virementsFaits: [], matelas: null, etapes: { comptes: true, charges: true, depenses: true, revenus: true, matelas: true }, genere: 1766700000000, plan: null, ...o });
function poser(jour, parcours, ...mois) { le(jour); monde("vide", parcours); Etat.E.mois = Object.fromEntries(mois.map((m) => [m.cle, m])); Etat.E.courant = mois.at(-1).cle; return Etat.M(); }
/** Chaque phrase dans une conversation neuve, sur le même téléphone : la réponse attendue, et rien d'écrit. */
async function chacune(phrases, attendu, avant = []) { for (const q of phrases) { const x = ecrit(), f = fil(); for (const a of avant) await f.parle(a); const r = await f.parle(q); assert.match(r, attendu, `« ${q} » : ${r}`); assert.equal(ecrit(), x, `« ${q} » a écrit quelque chose`); } }
async function suite(phrases) { const f = fil(), R = []; for (const p of phrases) R.push(p.startsWith(">") ? await f.toucher(p.slice(1)) : await f.parle(p)); return R; }

/* --- 1, 34, 137 : l'épargne conseillée --- */
// Paye le 28, loyer le 2 : la fin du mois est belle, mais l'argent d'aujourd'hui doit d'abord tenir.
const paye28 = (o = {}) => unMois("2027-01", { comptes: { cc: ["Compte courant", 1500, "2027-01-01"] }, revenus: [["Salaire", 1900, 28]], charges: [["Loyer", 700, 2], ["Électricité", 80, 10]], depenses: [["Courses", 310, []]], matelas: 25000, ...o });
test("1, 34, 137 : jamais plus que ce que les comptes peuvent donner avant la paye, et la suite est dite avec sa date", async () => {
  const m = poser("2027-01-01T10:00:00", "epargne", paye28()), b = Etat.bilanDe(m), T = Etat.jusquauDe(m); assert.ok(b.maintenant > 0 && b.attend > 0); assert.equal(b.paye.nom, "Salaire"); assert.equal(b.resteAPlacer, b.maintenant + b.attend);
  // Après ce versement, le creux d'avant la paye garde le matelas
  const apres = { ...m, versements: [{ id: "v", montant: b.maintenant, date: "2027-01-01" }] }, t = Budget.jusquau(apres); assert.ok(t.reste - t.prevu >= m.matelas - 100, `${t.reste} ${t.prevu}`); assert.ok(T.reste > t.reste);
  const dit = new RegExp(`Maintenant, tu peux mettre ${propres((b.maintenant / 100).toLocaleString("fr-FR"))} € de côté en gardant ton matelas de 250 €\\. Après « Salaire », le 28 : encore `);
  await chacune(["combien je peux mettre de côté ?", "cb je peux epargner ce mois ci", "je peux mettre combien de coté", "combien je peux placer sur mon livret ce mois-ci ?", "combien mettre de côté ce mois-ci ?", "je peux épargner combien ?", "quelle somme je peux mettre de côté ?", "on peut mettre combien de côté ?"], dit);
  await chacune(["je peux mettre 2000 euros de côté ?", "est-ce que je peux mettre 2000 € de côté tout de suite ?"], /^Non, 2 000 €, c’est trop pour tes comptes\. Maintenant, tu peux mettre/);
  await chacune(["je peux mettre 20 euros de côté ?"], /^Oui, 20 € maintenant, ça passe/);
});
test("1 : la veille d'un loyer, l'argent du loyer n'est pas proposé ; sans rien de possible, elle dit d'attendre la paye", async () => {
  const m = poser("2027-01-01T10:00:00", "epargne", paye28({ comptes: { cc: ["Compte courant", 800, "2027-01-01"] } })), b = Etat.bilanDe(m); assert.equal(b.maintenant, 0); assert.ok(b.attend > 0);
  await chacune(["combien je peux mettre de côté ?", "je peux épargner combien ?"], /^Rien pour l’instant : attends « Salaire », le 28\. Tu pourras alors mettre [\d ]+ € de côté/);
  await chacune(["je peux mettre 100 € de côté ?"], /^Pas tout de suite\./);
});
test("137 : sans matelas choisi, elle le demande d'abord, garde la réponse et ne perd pas la question", async () => {
  const sans = () => poser("2026-12-30T10:00:00", "epargne", paye28({ matelas: null })); sans(); await chacune(["combien je peux mettre de côté ?"], /^Tu veux toujours garder combien sur ton compte, au cas où \? C’est ton matelas\. .*\[100 € \| 200 € \| 300 € \| 500 €\]$/);
  for (const rep of ["200 euros", "200", ">200 €", "je veux garder 200 €"]) { sans(); const [, r] = await suite(["combien je peux mettre de côté ?", rep]); assert.match(r, /\[noté\] Matelas.*200 €.*(?:Maintenant, tu peux mettre|Rien pour l’instant|tu peux mettre)/, `${rep} : ${r}`); assert.equal(Etat.M().matelas, 20000); }
  sans(); const [, r2, r3] = await suite(["combien je peux mettre de côté ?", "il me reste combien ?", "300 €"]); assert.match(r2, /il te restera/); assert.match(r2, /C’est ton matelas/); assert.match(r3, /Matelas/); assert.equal(Etat.M().matelas, 30000);
});
test("1 : ce qui ne demande pas un montant reste comme avant, et le parcours Budget ne parle jamais d'épargne", async () => {
  poser("2027-01-01T10:00:00", "epargne", paye28()); const [note] = await suite(["j'ai mis 100 € de côté"]); assert.match(note, /100 € mis de côté|déjà fait|gèle/);
  for (const q of ["comment mettre de l'argent de côté ?", "c'est quoi mon matelas ?", "pourquoi mettre de côté ?"]) assert.doesNotMatch((await suite([q]))[0], /Maintenant, tu peux mettre/, q);
  poser("2027-01-01T10:00:00", "budget", paye28({ matelas: null })); for (const q of ["combien je peux mettre de côté ?", "je peux épargner combien ?", "je peux dépenser combien par jour ?", "il me reste combien ?"]) assert.doesNotMatch((await suite([q]))[0], /matelas|tu peux mettre [\d ]+ € de côté|livret/i, q);
});
test("69 : gelé et mis de côté ne se confondent pas", async () => {
  poser("2026-12-30T10:00:00", "epargne", paye28({ gel: 60000, versements: [{ id: "v1", montant: 20000, date: "2026-12-29" }] }));
  await chacune(["combien j'ai mis de coté en tout ?", "j'ai mis combien de côté ?", "combien j'ai mis de côté ce mois-ci ?", "j'ai épargné combien ?", "combien j'ai déjà mis de côté ?", "j'ai deja mis combien de cote", "j'ai mis quoi de côté ce mois-ci ?", "combien on a mis de côté ?"], /^200 € mis de côté, encore 400 € gelés/);
  poser("2027-01-05T10:00:00", "epargne", paye28({ versements: [{ id: "v1", montant: 20000, date: "2027-01-02" }] })); await chacune(["combien j'ai mis de côté ?"], /^200 € déjà mis de côté/); poser("2027-01-05T10:00:00", "epargne", paye28()); await chacune(["combien j'ai mis de côté ce mois-ci ?"], /^Tu n’as rien noté de côté en janvier/);
  poser("2026-12-30T10:00:00", "epargne", paye28({ gel: 60000 })); await chacune(["combien j'ai gelé ?"], /600 €/);
});

/* --- 2, 55, 58 : le découvert et la paye --- */
const avant31 = () => unMois("2026-12", { comptes: { cc: ["Compte courant", 118.4, "2026-12-26"] }, revenus: [["Salaire", 385.6, 31]], charges: [["EDF", 150, 29], ["Musique", 9.5, 28]], depenses: [["Courses", 60, []]] });
test("2 : le creux d'avant la paye est annoncé, avec le chiffre de l'écran", async () => {
  const m = poser("2026-12-26T21:00:00", "budget", avant31()), T = Etat.jusquauDe(m); assert.equal(T.reste, 11840 - 15950); const dit = /^Oui, d’après ce que tu as noté : avant « Salaire », le 31, il te manquerait 41,10 €, charges payées\. Fin décembre, il te restera 284,50 €/;
  await chacune(["je vais être à découvert avant ma paye ?", "jvais etre a decouvert avant le 31 ?", "est-ce que je vais être à découvert ?", "je risque d'être dans le rouge ce mois-ci ?", "je vais finir en négatif ?", "tu crois que je vais passer en négatif avant la paye ?", "mon compte va passer sous zéro ?", "je serai à découvert avant le salaire ?", "vais-je être à découvert ce mois ci"], dit);
  await chacune(["je suis à découvert là ?", "est ce que je suis dans le rouge ?"], /^Non, d’après ce qui est noté : il y a 118,40 € sur ton compte aujourd’hui\. Mais avant « Salaire », le 31, il te manquerait 41,10 €/);
});
test("2 : rien à craindre reste « non », et une question d'aide ou de frais n'est pas prise pour un chiffre", async () => {
  poser("2026-12-26T21:00:00", "budget", { ...avant31(), charges: [] }); await chacune(["je vais être à découvert avant ma paye ?", "je vais être à découvert ce mois-ci ?"], /^Non, d’après ce que tu as noté/);
  await chacune(["comment ne plus être à découvert ?", "comment éviter le découvert ?"], /Pose un mois entier à plat/); for (const q of ["c'est quoi un découvert ?", "combien coûte un découvert ?", "les frais de découvert c'est combien ?"]) assert.doesNotMatch((await suite([q]))[0], /d’après ce que tu as noté|D’après ce qui est noté/i, q);
});
const seulJanvier = () => unMois("2027-01", { comptes: { cc: ["Compte courant", -180, "2026-12-26"] }, revenus: [["Salaire", 1500, 12]], charges: [["Loyer", 430, 5], ["Assurance", 30], ["Internet", 25]], depenses: [["Courses", 200, []]] });
test("55 : un mois pas encore commencé compte du 1er, et le manque est celui de l'écran", async () => {
  const m = poser("2026-12-26T10:00:00", "budget", seulJanvier()); assert.equal(Etat.jusquauDe(m).reste, -66500);
  await chacune(["jvais tenir jusqu'a la paye ?", "et avant la paye ?", "combien il me manque avant le 12 ?", "je tiens jusqu'au 12 ?", "est-ce que je tiens jusqu'à ma paye ?", "ça passe jusqu'à la paye ?", "je tiens jusqu'au salaire ?", "je vais tenir jusqu'au 12 janvier ?", "avant la paye il me manque combien ?"], /le 12 janvier, il te manquerait 665 €/);
  await chacune(["je peux dépenser combien par jour ?"], /avant « Salaire », le 12 janvier, il te manquerait 665 €/);
});
test("58 : « à découvert, là ? » regarde les soldes d'aujourd'hui", async () => {
  poser("2026-12-26T10:00:00", "budget", seulJanvier());
  await chacune(["je suis deja a decouvert là ?", "je suis à découvert ?", "est-ce que je suis à découvert en ce moment ?", "chui dans le rouge là ?", "mon compte est à découvert ?", "suis-je en négatif ?", "je suis déjà dans le négatif ?", "on est à découvert ?"], /^Oui, d’après ce qui est noté : ton compte est à [-−]180 € aujourd’hui\. Avant « Salaire », le 12 janvier, il te manquerait 665 €/);
  await chacune(["je vais être à découvert ?"], /^Oui, d’après ce que tu as noté : avant « Salaire »/);
});

/* --- 11, 47 : le solde d'aujourd'hui et celui d'un jour à venir --- */
const deuxDates = () => unMois("2027-01", { comptes: { cc: ["Compte courant", 1000, "2026-12-31"] }, revenus: [["Pension", 900, 9]], charges: [["Mutuelle", 60, 5], ["Eau", 40, 8], ["Téléphone", 20, 11], ["Taxe", 100]], depenses: [["Courses", 300, [[25, "2027-01-02"]]]] });
test("11 : le solde dit ce qui a été noté depuis, et la date du dernier solde", async () => {
  poser("2027-01-03T10:00:00", "budget", deuxDates());
  await chacune(["jai combien sur mon compte la ?", "j'ai combien sur mon compte aujourd'hui ?", "il doit me rester combien sur le compte ce soir ?", "combien il y a sur mon compte ?", "c'est quoi mon solde ?", "combien j'ai en banque ?", "il me reste combien sur mon compte là ?", "quel est le solde de mon compte ?"], /il y a 975 € sur « Compte courant » aujourd’hui\. Ton dernier solde, du 31 décembre : 1 000 €/);
  const m = deuxDates(); m.depenses[0].ops = []; poser("2026-12-31T10:00:00", "budget", m); await chacune(["jai combien sur mon compte la ?"], /^D’après tes derniers soldes, notés aujourd’hui : Compte courant 1 000 €\./);
});
test("47 : le solde prévu un jour à venir, puis « et le 12 ? »", async () => {
  poser("2027-01-03T10:00:00", "budget", deuxDates());
  await chacune(["Combien il y aura sur mon compte le 9 janvier ?", "j'aurai combien sur mon compte le 9 ?", "quel sera mon solde le 9 janvier ?", "combien j'aurai le 9 ?", "il y aura combien en banque le 9 janvier ?", "mon compte sera à combien le 9 ?", "combien il me restera sur mon compte le 9 janvier ?", "cb il y aura sur le compte le 9"], /^Le 9 janvier, il devrait y avoir 1 775 € sur ton compte, avant tes dépenses courantes\. Aujourd’hui : 975 €\. D’ici là, il entre 900 € \(« Pension »\) et il sort 100 € \(« Mutuelle » et « Eau »\)\. Je n’ai pas le jour de « Taxe »/);
  const [, b, c] = await suite(["Combien il y aura sur mon compte le 9 janvier ?", "et le 12 janvier ?", "et le 4 ?"]); assert.match(b, /^Le 12 janvier, il devrait y avoir 1 755 €/); assert.match(c, /^Le 4 janvier, il devrait y avoir 975 €/);
  // Ce qui parle d'autre chose qu'un solde à venir ne change pas
  for (const q of ["je tiens jusqu'au 9 ?", "combien j'ai dépensé le 2 janvier ?", "qu'est-ce qui tombe le 9 ?", "le 9 j'ai rendez-vous", "ajoute une charge gaz 40 € le 9"]) assert.doesNotMatch((await suite([q]))[0], /il devrait y avoir/, q);
});

/* --- 59, 60, 61, 70 : une condition, un compte, une suite --- */
const pro = () => unMois("2027-01", { comptes: { cc: ["Perso", 1000, "2027-01-01"], pr: ["Pro", 4000, "2027-01-01"] }, revenus: [["Atelier Lumen", 1450, 20, { compte: "pr" }], ["Mairie", 620, 25, { compte: "pr" }]], charges: [["Loyer", 780, 5], ["Mutuelle", 80, 6], ["Urssaf", 410, 15, { compte: "pr" }], ["Logiciel", 26, 12, { compte: "pr" }]], depenses: [["Courses", 320, [[60, "2027-01-01"]]], ["Essence", 90, []], ["Restaurant", 60, [[21.5, "2027-01-01"]]]] });
test("59 : « si untel ne paye pas » retire cette somme, et « l'autre non plus » retire les deux", async () => {
  poser("2027-01-02T10:00:00", "epargne", { ...pro(), matelas: 0 }); const sans = /^Sans « Atelier Lumen », 1 450 €, il te resterait 3 854 € fin janvier\. Avec, il te restera 5 304 €\.$/;
  await chacune(["il me reste combien si atelier lumen paye pas ?", "si atelier lumen ne me paye pas il me reste combien ?", "et si atelier lumen paie pas ?", "combien il me reste si jamais atelier lumen ne me paie pas ce mois-ci ?", "si atelier lumen me paye en retard il me reste combien ?", "atelier lumen me paye pas, il me reste quoi ?", "il me restera combien si atelier lumen verse rien ?", "sans atelier lumen il me reste combien ?", "si la facture d'atelier lumen arrive pas, il me reste combien ?"], sans);
  const [, b] = await suite(["il me reste combien si atelier lumen paye pas ?", "et si la mairie non plus ?"]); assert.match(b, /^Sans « Atelier Lumen », 1 450 €, ni « Mairie », 620 €, il te resterait 3 234 € fin janvier/);
  for (const q of ["atelier lumen m'a payé", "atelier lumen ne m'a pas encore payé", "que faire si un client ne paye pas ?"]) assert.doesNotMatch((await suite([q]))[0], /il te resterait/, q);
});
test("60 : un compte dit par son nom, avec ou sans « compte », donne ce compte", async () => {
  poser("2027-01-02T10:00:00", "epargne", { ...pro(), matelas: 0 }); const perso = /(?:il (?:restera|manquera) [\d ,]+ € sur « Perso »)/;
  await chacune(["il me restera combien sur le perso fin janvier", "il me restera combien sur le perso", "combien il restera sur le compte perso à la fin du mois ?", "il me reste combien sur le perso à la fin du mois ?", "combien il y aura sur le perso fin janvier ?", "cb il me restera sur mon perso ?", "je vais être à découvert sur le perso ?"], perso);
  await chacune(["il y a combien sur le perso ?", "j'ai combien sur le perso ?", "combien il me reste sur le perso ?", "je suis à découvert sur le perso ?"], /918,50 € sur « Perso » aujourd’hui/);
  const [, b] = await suite(["il me restera combien sur le perso fin janvier", "et sur le pro ?"]); assert.match(b, /sur « Pro »/); const [, c] = await suite(["il me restera combien sur le perso fin janvier", "et l'autre ?"]); assert.match(c, /sur « Pro »/);
  await chacune(["il me reste combien ?"], /5 304 €/);
});
test("61 : les charges d'un seul compte, et la suite « et sur le pro ? »", async () => {
  poser("2027-01-02T10:00:00", "epargne", { ...pro(), matelas: 0 }); const dit = /^436 € de charges sur « Pro » : Urssaf 410 € et Logiciel 26 €\.$/;
  await chacune(["combien de charges sur le compte pro ?", "combien j'ai de charges sur le compte pro ?", "combien j'ai de charges sur le pro ?", "c'est quoi mes charges sur le pro ?", "cb de charges sur mon compte pro", "total des charges du compte pro ?", "quelles charges sur le pro ?", "combien de prélèvements sur le pro ?"], dit);
  const [a, b, c] = await suite(["combien de charges en tout ?", "et sur le pro ?", "et sur le perso ?"]); assert.match(a, /4 charges/); assert.match(b, dit); assert.match(c, /^860 € de charges sur « Perso »/);
});
test("70 : « et pour l'essence ? » dit ce qui reste, comme pour les courses", async () => {
  poser("2027-01-02T10:00:00", "epargne", { ...pro(), matelas: 0 });
  for (const q of ["et pour l'essence ?", "et l'essence ?", "et en essence ?", "et pour mon essence", "et côté essence ?"]) { const [a, b] = await suite(["combien il me reste pour les courses", q]); assert.match(a, /Il reste 260 €/); assert.match(b, /^Essence : .*(?:Il reste 90 €|90 €)/, `${q} : ${b}`); assert.doesNotMatch(b, /: 0 € ce mois-ci/); }
  const [, , c] = await suite(["combien il me reste pour les courses", "et pour l'essence ?", "et le resto ?"]); assert.match(c, /^Restaurant : .*38,50 €/);
});

/* --- 26, 35, 63, 107, 138 : installée fin décembre, seul janvier existe --- */
const installee = () => unMois("2027-01", { comptes: { cc: ["Compte courant", 1200, "2026-12-27"] }, revenus: [["Salaire", 1800, 24]], charges: [["Loyer", 600, 5]], depenses: [["Courses", 480, [[95.5, "2026-12-27"], [46, "2026-12-29"]]], ["Essence", 120, [[45, "2026-12-28"]]], ["Restaurant", 60, [[15, "2026-12-29", { note: "resto" }]]]] });
test("26, 107, 138 : « ce mois-ci », « en courses », « mes dépenses » parlent du mois ouvert, et elle le nomme", async () => {
  poser("2026-12-30T12:00:00", "budget", installee());
  await chacune(["Combien on a dépensé en courses ?", "combien j'ai dépensé en courses ce mois-ci ?", "j'ai dépensé combien pour les courses ?", "cb en courses ce mois ci", "on est à combien en courses ?", "combien de courses ce mois-ci ?", "ça fait combien les courses ?", "les courses ça m'a coûté combien ce mois-ci ?"], /141,50 €(?=.*480 €)/);
  await chacune(["combien j'ai dépensé en essence ?", "j'ai dépensé combien en essence ce mois ci ?", "essence ce mois-ci ?"], /45 €/); await chacune(["combien j'ai dépensé au restaurant ?", "j'ai dépensé combien en resto ?"], /15 €/);
  await chacune(["c quoi mes dépenses du mois ?", "combien j'ai dépensé ce mois-ci ?", "combien j'ai dépensé en janvier ?", "j'ai dépensé combien ?", "c'est quoi mes dépenses ?"], /201,50 €.*janvier|janvier.*201,50 €/i);
});
test("35, 63 : « depuis le début » et « en décembre » trouvent les dépenses par leur date", async () => {
  poser("2026-12-30T12:00:00", "budget", installee());
  await chacune(["Combien on a dépensé depuis le début ?", "on a dépensé combien depuis le début ?", "combien j'ai dépensé en tout depuis le début ?", "depuis le début j'ai dépensé combien ?", "combien dépensé depuis que j'ai l'appli ?"], /201,50 €/);
  await chacune(["combien j'ai dépensé en décembre ?", "j'ai dépensé combien en décembre ?", "mes dépenses de décembre ?"], /^En décembre : 201,50 € sortis\. .*comptées dans ton mois de janvier/);
  await chacune(["j'ai dépensé combien le 28 décembre ?", "combien j'ai dépensé le 28 ?"], /45 €/);
  le("2027-01-02T10:00:00"); await chacune(["combien j'ai dépensé en décembre ?"], /^En décembre(?: 2026)? : 201,50 € sortis/); await chacune(["combien j'ai dépensé ce mois-ci ?"], /201,50 €|0 €/);
});

/* --- 8 : un mois terminé, une paye jamais arrivée --- */
test("8 : le mois terminé dit ce qu'il resterait sans la paye jamais marquée, et comment la marquer", async () => {
  poser("2027-01-01T10:00:00", "budget", avant31()); const [r, ok, apres] = await suite(["il me reste combien ?", "Salaire est arrivé", "il me reste combien ?"]);
  assert.match(r, /« Salaire », 385,60 €, n’est pas marqué arrivé : sans ça, il t’aurait manqué 41,10 €\. C’est tombé \? Dis-moi « Salaire est arrivé »/); assert.match(ok, /\[noté\] Salaire/); assert.doesNotMatch(apres, /n’est pas marqué/);
  const m = avant31(); m.revenus[0].etat = "passe"; poser("2027-01-01T10:00:00", "budget", m); await chacune(["il me reste combien ?", "combien il me restait en décembre"], /^(?!.*marqué arrivé)/);
});

/* --- 75, 100, 152 : le montant par jour --- */
test("75, 100, 152 : par jour, le même montant qu'à l'écran, arrondi en dessous ; le dernier jour, plus de « par jour »", async () => {
  const m = unMois("2027-01", { comptes: { cc: ["Compte courant", 3000, "2027-01-01"] }, revenus: [["Salaire", 1800, 0, { etat: "inclus" }]], depenses: [["Courses", 336.2, []]] }); poser("2027-01-01T10:00:00", "budget", m);
  assert.equal(Math.floor(Budget.parJour(Etat.bilanDe(m), m.cle) / 100), 10); await chacune(["je peux depenser combien par jour ?", "combien par jour ?", "j'ai droit à combien par jour ?", "cb je peux depenser par jour", "mon budget par jour ?", "combien je peux dépenser chaque jour ?"], /^Il te reste 336,20 € de dépenses prévues, soit 10 € par jour\.$/);
  await chacune(["cb il me reste ?"], /il te restera [\d\s\u00a0\u202f,]+ €\. Il te reste 336,20 € de dépenses prévues, soit 10 € par jour\.$/);
  le("2027-01-31T10:00:00"); await chacune(["je peux depenser combien par jour ?"], /^Il te reste 336,20 € de dépenses prévues, et c’est le dernier jour du mois\.$/);
});

/* --- 25 : changer un seul solde --- */
test("25 : un solde changé ne fait pas oublier les payes arrivées sur les autres comptes", () => {
  const depart = unMois("2027-01", { comptes: { a: ["Compte A", 903, "2026-12-26"], b: ["Compte B", 349, "2026-12-26"], j: ["Commun", 1270, "2026-12-26"] }, revenus: [["Paye A", 1800, 28, { compte: "a", etat: "passe" }], ["Paye B", 1700, 28, { compte: "b", etat: "passe" }]], charges: [["Loyer", 700, 5, { compte: "j" }]], depenses: [["Courses", 300, [[150, "2026-12-30", { compte: "j" }]], { compte: "j" }]] }), m = Budget.virer(depart, { de: "a", vers: "j", montant: 20000 }, "v");
  poser("2027-01-01T10:00:00", "budget", m); const J = Etat.soldesDuJourDe(m), fin = Etat.bilanDe(m).finApres; assert.deepEqual(J, { a: 250300, b: 204900, j: 132000 });
  // La feuille part de ces soldes : seul le commun change, de 10 €
  const S = { ...J, j: J.j + 1000 }, P = [...Budget.deviner(m, { j: S.j })]; assert.deepEqual(P, []); assert.equal(Etat.bilanDe(Budget.nouvellePhoto(m, S, P)).finApres, fin + 1000);
  // Une vraie paye reste devinée
  const n = { ...m, revenus: m.revenus.map((r) => ({ ...r, etat: "avenir" })) }; assert.deepEqual([...Budget.deviner(n, { a: 90300 + 180000 - 20000 })], ["r0"]);
});

/* --- 81, 99, 129 : le patrimoine --- */
const actif = (o) => ({ valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, plateforme: "", ...o });
test("81 : des espèces nées d'une vente ne comptent pas avant elle", () => {
  le("2026-12-31T20:00:00"); const vendu = actif({ id: "x", classe: "action", nom: "Société Rouge", enveloppe: "cto", quantite: 5, prix: 20000, maj: "2026-12-31", depuis: "2024-05-14", ops: [{ id: "1", t: "achat", d: "2024-05-14", q: 15, prix: 17200, montant: 258000 }, { id: "2", t: "vente", d: "2026-12-28", q: 10, prix: 20000, montant: 200000 }], suivi: [["2026-12-27", 20000], ["2026-12-31", 20000]] });
  const especes = actif({ id: "e", classe: "especes-titres", nom: "Espèces en attente", enveloppe: "cto", valeur: 200000, compte: true, maj: "2026-12-28", suivi: [["2026-12-28", 200000]] }), lire = (E, k) => periode(positions(E, {}), k).serie.map((s) => [new Date(s.t).toISOString().slice(0, 10), s.v]);
  const S = lire({ personnes: [{ id: "p1" }], actifs: [vendu, especes] }, "achat"); assert.deepEqual(S[0], ["2024-05-14", 258000]); assert.deepEqual(S.find(([d]) => d === "2026-12-27"), ["2026-12-27", 300000]); assert.deepEqual(S.find(([d]) => d === "2026-12-28"), ["2026-12-28", 300000]); assert.equal(S.at(-1)[1], 300000);
  // Des espèces recopiées à la main, sans vente : elles étaient là avant, la courbe reste plate
  const main = lire({ personnes: [{ id: "p1" }], actifs: [vendu, { ...especes, compte: undefined }] }, "achat"); assert.equal(main[0][1], 458000);
});
test("34 : « les 4 401 » est un millier, « le 5 890 euros » reste un jour puis une somme", () => {
  const lu = (q) => reperer(q).map((x) => x.type === "jour" ? `le ${x.jour}` : x.centimes);
  for (const q of ["on peut mettre les 4 401 de côté", "on peut mettre les 4401 de côté", "mets les 4 401 euros de côté", "les 4 401 € tout de suite"]) assert.deepEqual(lu(q), [440100], q);
  assert.deepEqual(lu("les 12 000 euros"), [1200000]); assert.deepEqual(lu("loyer le 5 890 euros"), ["le 5", 89000]); assert.deepEqual(lu("le 12 80 euros"), ["le 12", 8000]); assert.deepEqual(lu("tous les 5 120 euros de courses"), ["le 5", 12000]); assert.deepEqual(lu("les 5 du mois 120 euros"), ["le 5", 12000]);
});
test("99 : en 1 J, le texte et la courbe partent du même jour", () => {
  le("2026-12-30T12:00:00"); const a = actif({ id: "x", classe: "action", nom: "Société Bleue", enveloppe: "cto", quantite: 15, prix: 23000, maj: "2026-12-30", depuis: "2024-05-14", ops: [{ id: "1", t: "achat", d: "2024-05-14", q: 15, prix: 17200, montant: 258000 }], suivi: [["2026-12-27", 23100], ["2026-12-30", 23000]] }), r = periode(positions({ personnes: [{ id: "p1" }], actifs: [a] }, {}), "1j");
  assert.equal(r.depuis, "2026-12-27"); assert.equal(new Date(r.serie[0].t).toISOString().slice(0, 10), "2026-12-27"); assert.equal(r.g, -1500); assert.equal(r.serie.at(-1).v - r.serie[0].v, r.g);
});
test("129 : 1,9 mois est « presque 2 mois »", () => {
  assert.deepEqual([0.4, 1, 1.2, 1.5, 1.9, 2.75, 3.1].map(dureeMois), ["moins d’un mois", "environ 1 mois", "environ 1 mois", "environ 1 mois et demi", "presque 2 mois", "presque 3 mois", "environ 3 mois"]);
  const L = constats({ personnes: [{ id: "p1" }], actifs: [actif({ id: "l", classe: "livret-a", nom: "Livret A", valeur: 240000 })] }, { depensesMois: 127950, jour: "2026-12-30", tous: true }); assert.match(L.find((x) => x.regle === "secours").texte, /tenir presque 2 mois sans revenu/);
});
