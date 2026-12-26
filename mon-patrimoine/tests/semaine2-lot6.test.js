// Deuxième semaine d'essais, lot 6 : charges, revenus, dépenses du mois et questions « si… ». Un test par défaut : les phrases vues, d'autres façons de les dire, et des phrases voisines qui ne doivent pas bouger. Tout est inventé.
import { test } from "node:test"; import assert from "node:assert/strict";
// On est le 8 janvier 2027 au soir : les dates dites ont toujours le même sens.
const Vraie = Date, ecart = new Vraie("2027-01-08T19:00:00").getTime() - Vraie.now(); globalThis.Date = class extends Vraie { constructor(...a) { if (a.length) super(...a); else super(Vraie.now() + ecart); } static now() { return Vraie.now() + ecart; } };
const { E, M, monde } = await import("./pepite-aide.js"), { fil, ecrit } = await import("./pepite-fil.js"), { bilanDe } = await import("../app/js/etat.js");
const L = (id, nom, montant, o = {}) => ({ id, nom, icone: "receipt", montant, etat: "avenir", compte: "cc", ...o }), P = (id, nom, budget, ops = []) => ({ id, nom, icone: "tag", budget, compte: "cc", ops: ops.map(([montant, note, jour], i) => ({ id: `${id}o${i}`, montant, note, date: `2027-01-0${jour}` })) });
/** Une indépendante : deux comptes, une facture attendue, une autre déjà payée. */
function pro(o = {}) {
  monde("simple", "epargne"); const m = M(); m.comptes = [{ id: "cc", personne: "p1", nom: "Perso", solde: 60000 }, { id: "cp", personne: "p1", nom: "Pro", solde: 300000 }]; m.matelas = 100000;
  m.charges = [L("c1", "Loyer", 78000, { etat: "inclus", jour: 5 }), L("c2", "Internet", 3300), L("c3", "Mutuelle", 8200), L("c4", "Adobe", 2600, { compte: "cp" })]; m.revenus = [L("r1", "Studio bleu", 145000, { compte: "cp", ...o }), L("r2", "Mairie", 62000, { compte: "cp", etat: "inclus", unefois: true })];
  m.depenses = [P("d1", "Courses", 28000, [[2250, "Marché", 3]]), P("d2", "Restaurant", 6000, [[1690, "", 3]]), P("d3", "Essence", 9000)];
}
/** Un premier emploi : un compte, une paye le 12, une salle de sport. */
function jeune() {
  monde("simple", "budget"); const m = M(); m.comptes[0] = { id: "cc", personne: "p1", nom: "Compte courant", solde: 5000 }; m.charges = [L("c1", "Loyer", 45000, { jour: 13 }), L("c2", "Téléphone", 1300), L("c3", "Basic fit", 2990)]; m.revenus = [L("r1", "Salaire", 108000, { jour: 12 })];
  m.depenses = [P("d1", "Courses", 18000, [[1460, "", 5]]), P("d2", "Restaurant", 6000, [[1630, "Kebab", 2]]), P("d3", "Essence", 4000, [[1200, "Gasoil", 5]]), { ...P("d4", "Autres dépenses", 3000), fin: true }];
}
/** Une famille : beaucoup de charges, rien de coché. */
function famille() {
  monde("riche", "patrimoine"); const m = M(); m.comptes.push({ id: "cj", personne: "p1", nom: "Compte joint", solde: 50000 });
  m.charges = [["Électricité, gaz", 14500], ["Internet et mobiles", 6200], ["Assurance logement", 3800], ["Mutuelle", 9600], ["Impôts", 42000], ["Taxe foncière", 13000], ["Spotify", 1799], ["Canal", 2999], ["Eau", 4500]].map(([n, v], i) => L(`c${i}`, n, v)); m.plan = null;
}
/** Un couple qui débute : le loyer du 5 n'est pas coché. */
function loyer(o = {}) { monde("simple", "budget"); const m = M(); m.charges = [L("c1", "Loyer", 48000, { jour: 5, ...o }), L("c2", "Free", 1499, { jour: 12 })]; m.revenus = [L("r1", "Salaire", 145000, { jour: 10 })]; }
/** Une conversation dans un monde neuf : la dernière réponse. « >Bouton » touche un bouton. */
async function dire(quoi, ...Q) { quoi(); const f = fil(); let r = ""; for (const q of Q) r = q.startsWith(">") ? f.toucher(q.slice(1)) : await f.parle(q); return r; }
/** La même, en vérifiant que rien n'est écrit. */
async function muette(quoi, ...Q) { quoi(); const f = fil(), x = ecrit(); let r = ""; for (const q of Q) r = await f.parle(q); assert.equal(ecrit(), x, Q.join(" => ")); return r; }
const une = (l, nom) => M()[l].find((x) => x.nom === nom), REFUS = /habilitée/, PERDUE = /pas compris|pas sûre d’avoir bien compris|ne sais pas répondre/;

test("T5-3. une dépense datée d'un seul jour n'arrive qu'une fois", async () => {
  for (const [q, nom, v] of [["mon dentiste me coute 120 euros le 14 janvier", "Dentiste", 12000], ["le garagiste me coute 250 euros le 14 janvier", "Garagiste", 25000], ["le véto me coûte 80 euros le 22 janvier", "Véto", 8000], ["le plombier me prend 90 euros le 15 janvier", "Plombier", 9000], ["l'avocat me coute 300 balles le 28 janvier", "Avocat", 30000], ["mon garagiste me coute 250 euros le 14/01", "Garagiste", 25000], ["le dentiste me coute 60 € le 9 janvier", "Dentiste", 6000], ["le serrurier me coute 140 euros le 21 janvier", "Serrurier", 14000]]) {
    const r = await dire(pro, q, ">Perso"); assert.match(r, /ce mois-ci seulement/, q); await dire(pro, q, ">Perso", "oui"); const x = une("charges", nom); assert.deepEqual([x?.montant, x?.unefois], [v, true], q);
  }
  // Le mois d'après ne la reprend pas.
  await dire(jeune, "le garagiste me coute 250 euros le 14 janvier", "oui", "prépare février"); assert.equal(E().courant, "2027-02"); assert.equal(une("charges", "Garagiste"), undefined); assert.ok(une("charges", "Loyer"));
  // Une date en février ne s'écrit pas en janvier.
  assert.match(await muette(jeune, "le garagiste me coute 250 euros le 14 février"), /Février n’est pas encore préparé, alors je ne note rien/); await dire(jeune, "prépare février", "affiche janvier", "le garagiste me coute 250 euros le 14 février", "oui"); assert.equal(E().mois["2027-01"].charges.length, 3); assert.equal(E().mois["2027-02"].charges.at(-1).unefois, true);
  // Ce qui revient continue de revenir.
  for (const [q, nom] of [["la psy me coute 60 euros le 14 de chaque mois", "Psy"], ["ajoute netflix 13,49 le 14", "Netflix"], ["netflix me coute 13,49 le 14 janvier", "Netflix"], ["la cantine me coute 60 euros par mois le 14", "Cantine"], ["la salle de danse me coute 30 euros par mois", "Danse"]]) { await dire(jeune, q, "oui"); const x = M().charges.at(-1); assert.match(x.nom, new RegExp(nom, "i"), q); assert.ok(!x.unefois, q); }
  await dire(jeune, "mon loyer passe à 460 le 14 janvier", "oui"); assert.deepEqual([une("charges", "Loyer").montant, !!une("charges", "Loyer").unefois], [46000, false]);
});

test("T5-4. un acompte est une avance sur la paye", async () => {
  const avant = (jeune(), bilanDe(M()).finApres);
  for (const [q, v] of [["jai eu un acompte de 200 sur ma paye", 20000], ["jai recu un acompte de 150", 15000], ["j'ai touché un acompte de 200 euros", 20000], ["mon patron m'a versé un acompte de 200 euros", 20000], ["on m'a donné un acompte de 100 € sur mon salaire", 10000], ["j'ai pris 150 euros d'acompte", 15000], ["j'ai eu une avance de 200 sur ma paie", 20000], ["mon patron ma donné un acompte de 100 euros", 10000], ["g recu un acompte de 80 euros hier", 8000]]) {
    assert.match(await muette(jeune, q), /Un acompte, c’est une avance sur ta paye.*Oui, ma paye à/, q); await dire(jeune, q, ">Oui, ma paye", "oui"); const a = une("revenus", "Acompte"), s = une("revenus", "Salaire");
    assert.deepEqual([a.montant, a.unefois, a.etat !== "avenir", s.montant, !!s.unefois], [v, true, true, 108000 - v, false], q);
  }
  // La fin de mois monte de ce qui est déjà là, et la paye baisse d'autant.
  jeune(); const f = fil(), dit = await f.parle("il me reste combien ?"); await f.parle("jai eu un acompte de 200 sur ma paye"); f.toucher("Oui, ma paye"); await f.parle("oui"); assert.equal(await f.parle("il me reste combien ?"), dit); assert.equal(bilanDe(M()).finApres, avant);
  // En février, la paye revient entière et l'acompte a disparu.
  await f.parle("prépare février"); assert.equal(une("revenus", "Salaire").montant, 108000); assert.equal(une("revenus", "Acompte"), undefined);
  // Dit deux fois : jamais deux fois le même.
  await dire(jeune, "jai eu un acompte de 200 sur ma paye", ">Oui, ma paye", "oui", "j'ai recu un acompte de 200"); assert.equal(M().revenus.length, 2);
  assert.equal((await dire(jeune, "jai eu un acompte de 200 sur ma paye", ">Non", "oui"), une("revenus", "Salaire").montant), 108000);
  // Un montant changé pour ce mois-ci seulement ne fait plus disparaître la ligne.
  await dire(jeune, "mon salaire passe à 880 ce mois ci seulement", "oui"); assert.equal(une("revenus", "Salaire").montant, 88000); await dire(jeune, "mon salaire passe à 880 ce mois ci seulement", "oui", "prépare février"); assert.equal(une("revenus", "Salaire").montant, 108000);
  await dire(jeune, "mon salaire passe à 880 ce mois ci seulement", "oui", "mon salaire passe à 1100", "oui", "prépare février"); assert.equal(une("revenus", "Salaire").montant, 110000);
  // Un budget de dépenses aussi : il revient en février, à son ancien montant.
  assert.match(await dire(jeune, "mets mon budget courses à 100 ce mois-ci seulement"), /180 € → 100 € ce mois-ci seulement/); await dire(jeune, "mets mon budget courses à 100 ce mois-ci seulement", "oui"); assert.equal(une("depenses", "Courses").budget, 10000); await dire(jeune, "mets mon budget courses à 100 ce mois-ci seulement", "oui", "prépare février"); assert.equal(une("depenses", "Courses")?.budget, 18000);
  // Les voisines : pas d'acompte reçu.
  for (const q of ["j'ai payé 200 d'acompte pour le mariage", "je peux demander un acompte de 200 ?", "j'ai demandé un acompte de 200", "c'est quoi un acompte ?", "j'ai eu un acompte de combien ?", "j'ai reçu 150 euros"]) assert.doesNotMatch(await muette(jeune, q), /avance sur ta paye :/, q);
});

test("T5-5. « Studio bleu me paie le 20 » : le jour d'une facture", async () => {
  for (const [q, j] of [["studio bleu me paie le 20", 20], ["studio bleu paiera le 20", 20], ["la facture de studio bleu arrive le 20", 20], ["je serai payée par studio bleu le 20", 20], ["studio bleu va me payer le 22", 22], ["studio bleu me verse le 18 janvier", 18], ["le virement de studio bleu tombe le 25", 25], ["studio bleu me regle le 21", 21], ["studio bleu doit me payer le 28", 28], ["studio bleu le 20 janvier", 20]]) { const r = await dire(pro, q); assert.match(r, new RegExp(`Studio bleu, 1 450 €, le ${j}, à venir`), q); const x = une("revenus", "Studio bleu"); assert.deepEqual([x.jour, x.etat, x.montant], [j, "avenir", 145000], q); }
  await dire(pro, "studio bleu m'a payé le 5"); assert.deepEqual([une("revenus", "Studio bleu").jour, une("revenus", "Studio bleu").etat !== "avenir"], [5, true]);
  assert.match(await muette(pro, "studio bleu me paie le 3"), /3 janvier est déjà passé.*c’est arrivé \?/); assert.match(await muette(pro, "la mairie me paie le 20"), /déjà noté comme arrivé/); assert.match(await muette(pro, "studio bleu paie quand ?"), /« Studio bleu » : 1 450 €, à venir/);
  // Les voisines.
  for (const q of ["studio bleu paiera en février", "studio bleu paie le 20 février"]) { assert.match(await dire(pro, q), /attendu .*février.*Je ne le compte plus en janvier/, q); }
  await muette(pro, "studio bleu me paie le 20 ?"); await muette(pro, "studio bleu paie pas le 20"); await dire(pro, "le loyer le 7"); assert.equal(une("charges", "Loyer").jour, 7); await muette(pro, "l'atelier rouge me paie le 20 ?");
});

test("T5-6. « vient de payer, 1400 au lieu de 1450 » : c'est arrivé", async () => {
  for (const [q, nom, v] of [["studio bleu vient de payer, 1400 au lieu de 1450", "Studio bleu", 140000], ["la mairie vient de me payer, 600 au lieu de 620", "Mairie", 60000], ["studio bleu m'a payé 1400 au lieu de 1450", "Studio bleu", 140000], ["studio bleu ma payer 1400 au lieu de 1450 euros", "Studio bleu", 140000], ["studio bleu a enfin viré 1400 à la place de 1450", "Studio bleu", 140000], ["studio bleu a payé 1400 et pas 1450", "Studio bleu", 140000], ["le virement de studio bleu est arrivé, 1400 au lieu de 1450", "Studio bleu", 140000], ["studio bleu vient de verser 1400 € au lieu de 1450 €", "Studio bleu", 140000], ["j'ai reçu 1400 de studio bleu", "Studio bleu", 140000]]) {
    assert.match(await dire(() => pro({ jour: 20 }), q), /déjà arrivé/, q); await dire(() => pro({ jour: 20 }), q, "oui"); const x = une("revenus", nom); assert.deepEqual([x.montant, x.etat !== "avenir"], [v, true], q);
  }
  for (const q of ["studio bleu 1400 au lieu de 1450", "studio bleu va payer 1400 au lieu de 1450", "studio bleu n'a pas payé, 1400 au lieu de 1450", "studio bleu paiera 1400 au lieu de 1450"]) { await dire(pro, q, "oui"); assert.equal(une("revenus", "Studio bleu").etat, "avenir", q); }
  await dire(pro, "le loyer est passé à 770 au lieu de 780", "oui"); assert.equal(une("charges", "Loyer").montant, 77000);
});

test("T5-7. « il me reste combien sans lui ? » : la ligne déjà citée", async () => {
  const SANS = /Sans « Studio bleu », 1 450 €, il te resterait/;
  for (const Q of [["studio bleu a toujours pas payé, il me reste combien sans lui ?"], ["et sans la facture de studio bleu ?", "il me reste combien sans elle ?"], ["studio bleu paye pas, j'ai combien sans eux ?"], ["studio bleu a pas payé il me reste cb sans lui"], ["il me reste combien sans studio bleu ?", "et sans lui ?"], ["studio bleu m'a pas payé, ça fait combien sans ça ?"], ["studio bleu paie quand ?", "il me reste combien sans lui ?"], ["studio bleu est en retard, il me restera combien sans elle ?"]]) assert.match(await muette(pro, ...Q), SANS, Q.join(" => "));
  const r = await muette(pro, "studio bleu a toujours pas payé, il me reste combien sans lui ?", "et si la mairie non plus ?"); assert.match(r, /Mairie/); assert.doesNotMatch(r, /Lui|ne trouve pas/);
  assert.match(await muette(pro, "il me reste combien sans lui ?"), /Redis-le-moi avec son nom/); assert.match(await muette(pro, "il me reste combien sans ma mutuelle ?"), /Sans « Mutuelle », 82 €/); assert.match(await muette(pro, "il me reste combien ?"), /Fin janvier, il te restera/); assert.match(await muette(pro, "sans studio bleu il me reste combien ?"), SANS); assert.doesNotMatch(await muette(pro, "on peut vivre sans ça ?"), /Sans « /); assert.doesNotMatch(await muette(pro, "mon aide va s'arrêter, et sans elle je tiens combien de semaines ?"), /quelle ligne/); assert.match(await muette(pro, "il me reste combien sans la mutuelle et adobe ?"), /Mutuelle.*Adobe/);
});

test("T5-8. « si je vais pas au resto, il me reste combien ? »", async () => {
  jeune(); const fin = bilanDe(M()).finApres, eur = (c) => (c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0 }).replace(/[\u00a0\u202f]/g, " "), attendu = `Sans « Restaurant », 43,70 €, il te resterait ${eur(fin + 4370)} €`;
  for (const q of ["si je vais pas au resto il me reste combien ?", "si je vais pas au resto ce mois ci il me reste combien ?", "si je fais plus de resto il me reste combien ?", "si jvais pas o resto il me reste cb", "et si je mange pas au resto ce mois-ci ?", "il me reste combien si je vais plus au restaurant ?", "sans aller au resto il me reste combien ?", "si j'évite le resto j'aurai combien ?", "si on fait pas de resto il nous reste combien ?"]) assert.ok((await muette(jeune, q)).includes(attendu), q);
  for (const q of ["et si je mets pas d'essence ?", "si je prends pas d'essence j'aurai combien ?"]) assert.match(await muette(jeune, q), /Sans « Essence », 28 €, il te resterait/, q);
  assert.match(await muette(jeune, "si je vais pas au cinéma il me reste combien ?"), /pas de budget « .+ » dans ton mois/);
  // Les voisines.
  assert.match(await muette(pro, "si je paye pas la mutuelle il me reste combien ?"), /Sans « Mutuelle », 82 €/); for (const q of ["il me reste combien ?", "si je vais au resto ce soir il me reste combien ?", "si je vais plus souvent au resto il me reste combien ?", "si je vais pas bien je fais quoi ?", "je vais plus au resto"]) assert.doesNotMatch(await muette(jeune, q), /Sans « /, q);
});

test("T5-9. « si j'arrête Basic Fit, je gagne combien ? »", async () => {
  for (const q of ["si j'arrete basic fit je gagne combien ?", "et si je supprime basic fit ?", "si je resilie basic fit je gagne combien par mois ?", "combien j'economise sans basic fit ?", "si je me désabonne de basic fit ça me fait combien en plus ?", "en arrêtant basic fit je gagne combien ?", "ça me libère combien si je coupe basic fit", "si jaret basic fit jgagne combien", "si j'annule basic fit j'économise combien par an ?", "combien je gagne si j'arrête mon abonnement basic fit ?"]) { const r = await muette(jeune, q); assert.match(r, /Sans « Basic fit », c’est 29,90 € de plus par mois, soit 358,80 € sur un an\. Fin janvier, .*au lieu de/, q); assert.doesNotMatch(r, /épargn|plac/i, q); }
  assert.match(await muette(pro, "si j'arrête adobe j'économise combien ?"), /26 € de plus par mois, soit 312 € sur un an/); assert.match(await muette(pro, "si j'arrête le loyer je gagne combien ?"), /Ce mois-ci, c’est déjà payé : ça compte à partir de février/); assert.match(await muette(jeune, "si j'arrête netflix je gagne combien ?"), /« Netflix » n’est pas dans tes charges/);
  // Les voisines.
  assert.match(await dire(jeune, "supprime basic fit"), /Supprimer « Basic fit »/); for (const q of ["si j'arrête de travailler je tiens combien de temps ?", "si je supprime mon compte je perds tout ?", "si j'arrête mon salaire je gagne combien ?", "comment résilier basic fit ?", "si je gagne 200 euros de plus ?"]) assert.doesNotMatch(await muette(jeune, q), /de plus par mois, soit/, q);
});

test("T5-11. « et après Studio bleu ? » : jamais un refus pour une ligne notée", async () => {
  for (const Q of [["je peux mettre combien de coté ?", "et après studio bleu ?"], ["combien je peux épargner ?", "et après studio bleu ?"], ["je peux mettre combien de coté ?", "et une fois studio bleu payé ?"], ["combien je peux mettre de côté ?", "et quand studio bleu paiera ?"], ["je peux epargner combien ?", "et après la facture de studio bleu ?"], ["combien je peux épargner ?", "et une fois que studio bleu est arrivé ?"], ["je peux mettre combien de cote", "et avec studio bleu ?"], ["je peux mettre combien de coté ce mois-ci ?", "et apres studio bleu je peux combien ?"]]) assert.match(await muette(() => pro({ jour: 20 }), ...Q), /Studio bleu ».*de côté/, Q.join(" => "));
  assert.match(await muette(pro, "combien je peux épargner ?", "et après la mairie ?"), /« Mairie », 620 €, est déjà arrivé : c’est compté/); assert.match(await muette(pro, "il me reste combien ?", "et après studio bleu ?"), /« Studio bleu » : 1 450 €, à venir\..*Fin janvier, il te restera/); assert.doesNotMatch(await muette(pro, "studio bleu c'est qui ?"), REFUS);
  // En « Mon budget », jamais un mot d'épargne.
  assert.doesNotMatch(await muette(jeune, "il me reste combien ?", "et après le salaire ?"), /épargn|de côté|matelas/i);
  // Les voisines : hors finance reste hors finance.
  for (const q of ["raconte moi une blague", "quel temps fait il demain ?", "qui a gagné le match ?", "qui a écrit les misérables ?", "c'est quoi la capitale du pérou ?"]) assert.match(await muette(pro, q), REFUS, q);
});

test("T5-12. « j'ai payé combien le 3 janvier ? » : les dépenses, pas les revenus", async () => {
  for (const q of ["j'ai payé combien le 3 janvier ?", "jai payer combien le 3 janvier", "combien j'ai payé le 3 janvier ?", "j'ai réglé combien le 3 ?", "combien ai-je payé le 3 janvier ?", "j'ai payé combien en tout le 3 janvier ?", "g payé cb le 3 janvier", "on a payé combien le 3 janvier ?", "j'ai dépensé combien le 3 janvier ?"]) assert.match(await muette(pro, q), /^Le 3 janvier : 39,40 € sortis/, q);
  assert.match(await muette(pro, "j'ai payé combien hier ?"), /aucune dépense notée hier/);
  for (const q of ["j'ai été payé combien ?", "j'ai été payée combien ce mois-ci ?", "j'ai touché combien ce mois-ci ?"]) assert.match(await muette(pro, q), /revenus du mois/, q); assert.match(await muette(pro, "j'ai payé combien de loyer ?"), /Loyer/); assert.match(await dire(pro, "j'ai payé 45 euros d'essence le 6 janvier"), /45 €/);
});

test("T5-16. « et en courses ? » après une date", async () => {
  for (const Q of [["j'ai dépensé combien le 5 janvier ?", "et en courses ?"], ["combien j'ai dépensé en courses le 5 janvier ?"], ["combien en courses le 5 ?"], ["combien j'ai dépensé en courses le 5 ?"], ["j'ai payé combien le 5 janvier ?", "et en courses ?"], ["j'ai mis combien en courses le 5 janvier ?"], ["cb en courses le 5 janvier"], ["combien j'ai claqué en courses le 5 janvier ?"]]) assert.match(await muette(jeune, ...Q), /« Courses », le 5 janvier : 14,60 €/, Q.join(" => "));
  assert.match(await muette(jeune, "j'ai dépensé combien le 5 janvier ?", "et en essence ?"), /« Essence », le 5 janvier : 12 €/); assert.match(await muette(jeune, "j'ai dépensé combien le 5 janvier ?", "et en resto ?"), /rien de noté le 5 janvier/);
  for (const [q, dit] of [["j'ai dépensé combien le 5 janvier ?", /26,60 € sortis/], ["combien en courses ce mois-ci ?", /14,60 €/], ["combien en courses ?", /14,60 €/], ["il me reste combien en courses ?", /165,40 €/], ["j'ai dépensé combien le 5 ?", /26,60 € sortis/]]) assert.match(await muette(jeune, q), dit, q);
});

test("T5-R60. « il manque combien sur le perso ? » : ce compte, pas le total", async () => {
  for (const q of ["il manque combien sur le perso ?", "combien il manque sur perso à la fin du mois ?", "il me manque combien sur le compte perso ?", "ca manque combien sur perso", "combien va manquer sur mon compte perso ?", "il va me manquer combien sur le perso ?", "cb il manque sur le perso fin janvier ?", "il manque combien d'argent sur perso ?"]) assert.match(await muette(pro, q), /sur « Perso »/, q);
  assert.match(await muette(pro, "il manque combien sur le pro ?"), /sur « Pro »/); for (const q of ["il me manque combien ?", "il manque combien sur les courses ?", "il me reste combien ?", "qu'est ce qu'il manque dans l'appli ?", "il me reste combien sur mon livret ?"]) assert.doesNotMatch(await muette(pro, q), /sur « (?:Perso|Pro) »\.$/, q);
});

test("T7-8. plusieurs charges passées dans la même phrase", async () => {
  const passees = () => M().charges.filter((x) => x.etat !== "avenir").map((x) => x.nom).sort();
  for (const [q, N] of [["spotify, canal et eau sont passés", ["Canal", "Eau", "Spotify"]], ["impôts, eau et mutuelle sont passées", ["Eau", "Impôts", "Mutuelle"]], ["électricité, internet et mutuelle sont passés", ["Internet et mobiles", "Mutuelle", "Électricité, gaz"]], ["internet, canal et spotify sont passés", ["Canal", "Internet et mobiles", "Spotify"]], ["les impots l'eau et la mutuelle sont passé", null], ["spotify canal et eau ont été prélevés", null], ["spotify, canal, eau et mutuelle sont payés", ["Canal", "Eau", "Mutuelle", "Spotify"]], ["ça y est, spotify, canal et l'eau sont déjà passés", ["Canal", "Eau", "Spotify"]], ["edf, eau et canal sont passés", ["Canal", "Eau", "Électricité, gaz"]], ["spotify et canal et eau sont prélevés", ["Canal", "Eau", "Spotify"]], ["la mutuelle et les impôts sont passés", ["Impôts", "Mutuelle"]]]) { const r = await dire(famille, q); if (!N) { assert.doesNotMatch(r, /ajouter/i, q); continue; } await dire(famille, q, "oui"); assert.deepEqual(passees(), N, `${q} => ${r}`); assert.equal(M().charges.length, 9, q); }
  const r = await dire(famille, "téléphone, assurance logement et edf sont passés"); assert.match(r, /Je ne trouve pas « Téléphone » dans ton mois/); await dire(famille, "téléphone, assurance logement et edf sont passés", "oui"); assert.deepEqual(passees(), ["Assurance logement", "Électricité, gaz"]);
  await dire(famille, "spotify, canal et eau sont passés", "oui", "canal et eau ne sont pas passés", "oui"); assert.deepEqual(passees(), ["Spotify"]);
  // Les voisines.
  await dire(famille, "spotify est passé", "oui"); assert.deepEqual(passees(), ["Spotify"]); await dire(famille, "tout est passé sauf la mutuelle", "oui"); assert.ok(!passees().includes("Mutuelle")); await muette(famille, "spotify, canal et eau sont passés ?"); await dire(famille, "spotify passe à 20 euros", "oui"); assert.deepEqual(passees(), []); await muette(famille, "les vacances et noël sont passés");
});

test("T7-19. « j'ai une prime de 1200 qui tombe le 25 » : le revenu s'appelle « Prime »", async () => {
  for (const [q, nom, v] of [["j'ai une prime de 1200 qui tombe le 25", "Prime", 120000], ["j'ai un remboursement de 80 qui arrive le 15", "Remboursement", 8000], ["jai une prime de 1200 euros qui tombe le 25", "Prime", 120000], ["j ai une prime de 300 qui arrive le 20 janvier", "Prime", 30000], ["bon j'ai une prime de 1200 qui va tomber le 25", "Prime", 120000], ["j'ai aussi un remboursement de 80 euros qui doit arriver le 15", "Remboursement", 8000], ["j'ai un bonus de 500 qui tombe le 28", "Prime", 50000], ["j'ai une prime de 1200 € qui rentre le 25", "Prime", 120000]]) { await dire(famille, q, ">Compte courant", "oui"); const x = M().revenus.at(-1); assert.ok(x.nom.startsWith(nom) && !/^j ?ai/i.test(x.nom), `${q} => ${x.nom}`); assert.equal(x.montant, v, q); }
  for (const q of ["j'ai une prime ?", "j'ai une question", "j'ai une facture de 80 qui tombe le 25", "j'ai un crédit de 200 qui tombe le 5", "j'ai une amende de 90 qui tombe le 25"]) { await dire(famille, q); assert.equal(M().revenus.length, 2, q); }
});

test("T7-20. « coche l'électricité » coche une charge, pas le plan", async () => {
  const passees = () => M().charges.filter((x) => x.etat !== "avenir").map((x) => x.nom).sort();
  for (const [q, N] of [["coche l'électricité", ["Électricité, gaz"]], ["coche spotify et canal", ["Canal", "Spotify"]], ["coche les impôts et la taxe foncière", ["Impôts", "Taxe foncière"]], ["coche moi la mutuelle", ["Mutuelle"]], ["tu peux cocher spotify ?", ["Spotify"]], ["coche edf stp", ["Électricité, gaz"]], ["pépite, coche l'eau", ["Eau"]], ["coche spotify, canal et eau", ["Canal", "Eau", "Spotify"]]]) { await dire(famille, q, "oui"); assert.deepEqual(passees(), N, q); }
  await dire(famille, "coche spotify", "décoche spotify"); assert.deepEqual(passees(), []);
  // Le plan garde ses mots.
  const plan = () => { famille(); M().plan = { lignes: [{ id: "l1", nom: "Livret A", montant: 10000, enveloppe: "livret", classe: "livret-a", fait: false }] }; }; await dire(plan, "coche le livret a", "oui"); assert.equal(M().plan.lignes[0].fait, true); assert.deepEqual(passees(), []); for (const q of ["coche mes versements", "coche tout", "comment on coche une charge ?", "je coche où ?"]) { await dire(famille, q); assert.deepEqual(passees(), [], q); }
});

test("N1-15. « + un kebab 8,50 », « la paye de Jade 1980 le 30 », « le loyer est passé ? »", async () => {
  for (const q of ["+ un kebab 8,50", "+ kebab 8,50", "+un kebab à 8,50 €", "+ 8,50 de kebab", "+ kebab 8.50 euros"]) { await dire(loyer, q); assert.equal(M().depenses.flatMap((d) => d.ops).filter((o) => o.montant === 850).length, 1, q); } await dire(loyer, "+ courses 23"); assert.equal(M().depenses[0].ops.at(-1).montant, 2300); assert.match(await muette(loyer, "+ 50 euros"), /50 €, c’est pour quoi \?/); assert.match(await muette(loyer, "+40 babysitting hier"), /40 € pour « Babysitting » : tu les as reçus, ou dépensés \?/); await dire(loyer, "+40 babysitting hier", ">Je les ai reçus", "oui"); assert.deepEqual([M().revenus.at(-1).montant, M().revenus.at(-1).unefois], [4000, true]);
  for (const q of ["la paye de Jade 1980 le 30", "la paie de Jade 1980 le 30", "la paye de Jade 1980 euros le 30", "et la paye de Jade 1980 € le 30"]) { await dire(loyer, q, "oui"); const x = M().revenus.at(-1); assert.match(x.nom, /^Pa[iy]e de Jade$/, q); assert.deepEqual([x.montant, x.jour, x.etat], [198000, 30, "avenir"], q); assert.equal(M().revenus[0].montant, 145000, q); }
  for (const q of ["le loyer est passé ?", "est-ce que le loyer est passé ?", "mon loyer est passé ?", "le loyer est déjà passé ?", "le loyer a été prélevé ?", "il est passé le loyer ?", "le loyer est payé ?"]) assert.match(await muette(loyer, q), /Pas encore/, q);
  assert.match(await muette(loyer, "le loyer est passé ?"), /Pas encore noté comme passé : « Loyer », 480 €, c’était prévu le 5\..*Je le note comme passé \? \[Oui, c’est passé \| Non, pas encore\]/); await dire(loyer, "le loyer est passé ?", ">Oui, c’est passé"); assert.notEqual(M().charges[0].etat, "avenir"); await dire(loyer, "le loyer est passé ?", ">Non"); assert.equal(M().charges[0].etat, "avenir"); assert.match(await muette(() => loyer({ etat: "passe" }), "le loyer est passé ?"), /Oui, « Loyer », 480 €, c’est noté comme déjà passé/);
  // Les voisines.
  for (const q of ["paye de décembre 1150", "paye d'intérim 1150 le 12"]) { await dire(() => { loyer(); M().revenus = []; }, q); assert.ok(await dire(() => { loyer(); M().revenus = []; }, q), q); assert.doesNotMatch(M().revenus[0]?.nom || "", /c.est/, q); }
  await dire(loyer, "le loyer est passé"); assert.notEqual(M().charges[0].etat, "avenir"); await dire(loyer, "le loyer passe à 500", "oui"); assert.equal(M().charges[0].montant, 50000); assert.match(await muette(loyer, "c'est quoi mon loyer ?"), /480 €/); await dire(loyer, "mon salaire c'est 1500", "oui"); assert.equal(M().revenus[0].montant, 150000); await dire(loyer, "j'ai mangé un kebab 8,50"); assert.equal(M().depenses.flatMap((d) => d.ops).filter((o) => o.montant === 850).length, 1);
});
