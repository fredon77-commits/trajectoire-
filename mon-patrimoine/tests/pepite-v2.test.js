// Rien de ce qui a été dit ne se perd en silence : des familles de phrases, avec des fautes et des phrases dictées sans ponctuation. Tout est inventé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { E, M, monde, propres, court } from "./pepite-aide.js";
import { jusquauDe } from "../app/js/etat.js";
const C = await import("../app/js/services/cerveau.js"), { ACTIONS, executer } = await import("../app/js/pepite/actions.js"), D = await import("../app/js/pepite/dialogue.js"), { reponse, patience } = await import("../app/js/pepite/comprendre.js"), { prononcer } = await import("../app/js/services/voix.js");
const plan = (q) => { C.oublier(); return C.demanderPlan(q, { maintenant: new Date() }); }, dit = (p) => p.actions.map(court).join(" + ");
const texte = (p) => propres([p.reponse?.texte, p.question?.texte, ...p.actions.map((a) => { const x = ACTIONS[a.nom].preparer(a.args || {}, E()); return (typeof x.phrase === "function" ? x.phrase() : x.phrase) || x.question?.texte; })].filter(Boolean).join(" / "));
const ECRIT = (p) => p.actions.some((a) => a.nom !== "lire");
/** Chaque tournure donne la même chose. Une ligne [phrase, attendu], ou une phrase seule avec l'attendu de la famille. */
const fait = async (L, attendu) => { for (const [q, a] of L.map((x) => (Array.isArray(x) ? x : [x, attendu]))) { const p = await plan(q); assert.equal(dit(p), a, `${q} (${texte(p)})`); assert.ok(!p.reste, `${q} : reste « ${p.reste} »`); } };
const dis = async (L, attendu) => { for (const q of L) { const p = await plan(q); assert.match(texte(p), attendu, q); } };

test("les montants avec centimes restent chacun sur leur ligne", async () => {
  monde("simple", "budget"); await fait([["83 euros 40 de courses j'ai mis 45 euros d'essence et 12 euros 50 au café", "dépense 83.4 Courses + dépense 45 Essence + dépense 12.5 Restaurant (Café)"], ["j'ai fait les courses 83 40 et l'essence 45", "dépense 83.4 Courses + dépense 45 Essence"], ["j'ai payé 83 euros 40 de courses et 45 euros d'essence", "dépense 83.4 Courses + dépense 45 Essence"], ["j'ai dépensé 12 euros 50 au resto 45 euros d'essence et 83 euros 40 de courses", "dépense 12.5 Restaurant + dépense 45 Essence + dépense 83.4 Courses"]]);
  await dis(["essence 45 courses 83 euros 40 pharmacie 7 euros 90"], /45 € pour « Essence », 83,40 € pour « Courses » et 7,90 € pour « Pharmacie »/); await dis(["3 euros 20 de pain 14 euros de tabac et 60 centimes de parking"], /3,20 € pour « Pain », 14 € pour « Tabac » et 0,60 € pour « Parking »/);
  for (const q of ["ai dépensé 18 euros 5 en boulangerie et 40 en resto", "j'ai payé 3 euros 5 de pain"]) assert.match(texte(await plan(q)), /5 (?:€|centimes?).* ou .*50/, "« 5 » seul : elle demande, elle ne devine pas");
});
test("un verbe mal écrit n'est pas un nom de dépense", async () => {
  monde("simple", "budget"); await fait([["j'ai achter du pain 3 euros", "dépense 3 Courses (Pain)"], ["jai pri de lessence 45 euros", "dépense 45 Essence"], ["g fé les cource 62 euros", "dépense 62 Courses"], ["jé payé 12 euro de macdo", "dépense 12 Restaurant (Macdo)"], ["jai depenser 30 euros o restau", "dépense 30 Restaurant"], ["on a manger au resto pour 48 euros", "dépense 48 Restaurant"],
    ["j'ai commander un uber eats 23 euros", "dépense 23 Restaurant (Uber eats)"], ["j'ai bu un café 2 euros 50", "dépense 2.5 Restaurant (Café)"], ["et payé 12 euros de pizza", "dépense 12 Restaurant (Pizza)"], ["j'ai mangé au resto 48 euros", "dépense 48 Restaurant"]]);
  for (const q of ["j'ai aché des chaussures 59 euros", "j'ai regler le garagiste 210 euros", "jsuis allé au cinema 11 euros", "je suis allée chez le coiffeur 25 euros"]) assert.doesNotMatch(texte(await plan(q)), /« (?:Aché|Regler|Jsuis|All)/, q);
});
test("« je pense faire, dépenser, prévoir » est un prévu, jamais un nom de poste", async () => {
  monde("simple", "budget"); await fait([["je pense dépenser 300 en courses ce mois-ci", "depenses Courses 300"], ["je pense faire 80 d'essence", "depenses Essence 80"], ["je vais prévoir 50 pour les sorties", "depenses Loisirs 50"], ["j'ai prévu 120 de cadeaux", "depenses Cadeaux 120"], ["je compte mettre 60 dans le resto", "depenses Restaurant 60"], ["on prévoit 200 pour noël", "depenses Noël 200"],
    ["il faudra que je paye 90 de garage", "depenses Voiture 90"], ["je devrais dépenser 40 au coiffeur", "depenses Beauté 40"], ["je m'attends à 150 de courses", "depenses Courses 150"], ["je pense faire trois cents de courses", "depenses Courses 300"], ["je vais dépenser soixante euros d'essence", "depenses Essence 60"]]);
});
test("un solde dit avec d'autres lignes ne se perd pas, et deux comptes font deux comptes", async () => {
  monde("simple", "budget"); for (const [q, ...L] of [["1240 euros sur mon compte, loyer 610, box 30", "charges Loyer 610", "charges Internet 30"], ["compte courant 1240 et loyer 610", "charges Loyer 610"], ["j'ai 1240 sur le compte et le loyer c'est 610", "charges Loyer 610"]]) { const r = dit(await plan(q)); for (const x of L) assert.ok(r.includes(x), `${q} → ${r}`); assert.match(texte(await plan(q)), /1 240 €/, q); }
  for (const q of ["le compte joint est à 450 euros", "compte joint 450"]) { monde("simple", "budget"); const p = await plan(q); assert.doesNotMatch(dit(p), /solde Compte courant/, q); executer(p.actions); assert.deepEqual([M().comptes[0].solde, M().comptes[1]?.solde], [90000, 45000], q); }
  monde("vide", "budget"); D.ouvrir("comptes"); D.entendre("mon compte courant 1240 et sur le joint 350"); assert.deepEqual(D.etat().lignes.map((x) => [x.liste, x.montant]), [["comptes", 124000], ["comptes", 35000]]);
});
test("adopter un premier compte joint ne remplit pas le récapitulatif de postes vides", () => {
  monde("vide", "budget"); M().depenses = ["Courses", "Restaurant"].map((nom, i) => ({ id: `d${i}`, nom, icone: "tag", budget: null, compte: "cc", ops: [] })); D.ouvrir("comptes"); D.entendre("compte joint 350"); assert.deepEqual(D.etat().lignes.map((x) => x.nom), ["Compte joint"]);
});
test("corriger vise la chose nommée : la charge qui existe, la dépense notée, jamais le budget", async () => {
  const cantine = () => { monde("simple", "budget"); M().charges.push({ id: "c9", nom: "Cantine des petits", montant: 8600, etat: "avenir", icone: "tag", compte: "cc" }); };
  for (const q of ["la cantine c'est pas 86 c'est 68", "nan la cantine c'était 68 pas 86", "corrige la cantine à 68", "la cantine passe à 68", "change la cantine à 68", "la cantine c'est 68 au lieu de 86", "en fait la cantine c'est 68", "corrige la cantine c'est 68"]) { cantine(); const p = await plan(q); assert.equal(dit(p), "charges Cantine des petits 68", q); executer(p.actions); assert.equal(M().charges.length, 4, q); }
  monde("simple", "budget"); await fait(["les courses c'était 38 euros 40", "finalement les courses c'était 38,40", "en fait les courses c'était 38 euros 40"], "depense-corriger 38.4"); assert.equal(M().depenses[0].budget, 40000);
  await fait([["l'essence c'était 52 en fait", "dépense 52 Essence"], ["pour l'essence c'était plutôt 47", "dépense 47 Essence"], ["le loyer c'était 610", "charges Loyer 610"]]);
});
test("supprimer une dépense vise celle qui porte ce nom, pas tout le poste", async () => {
  monde("simple", "budget"); M().depenses[0].ops.push({ id: "o9", montant: 1850, note: "Marché", date: M().depenses[0].ops[0].date }); await fait(["supprime la dépense du marché", "enlève le marché", "efface le marché"], "depense-supprimer Marché"); executer((await plan("enlève le marché")).actions); assert.deepEqual([M().depenses[0].nom, M().depenses[0].ops.map((o) => o.montant)], ["Courses", [4200]]);
});
test("sans revenu : une question qui se calcule, et rien n'est écrit", async () => {
  monde("simple", "budget"); for (const q of ["combien de mois je tiens sans revenu", "je n'ai pas de revenu ce mois-ci, est-ce que je tiens ?", "j'ai plus de revenu combien de temps je tiens", "combien de temps je peux tenir sans salaire", "si je perds mon travail je tiens combien de mois", "sans revenus on tient jusqu'à quand", "j'ai pas de paye ce mois ci est ce que ça passe", "si j'ai plus de salaire je tiens combien", "je tiens combien de mois si je touche plus rien", "je suis au chômage sans revenu ce mois-ci, ça va aller ?", "pas de salaire en décembre est ce que ça suffit", "j'ai pas de paye ce mois ci je fais comment"]) { const p = await plan(q); assert.ok(!ECRIT(p), q); assert.equal(p.actions[0]?.args.quoi, "sans-revenu", q); assert.match(texte(p), /^Sans nouveau revenu, .*\d €/, q); }
  M().comptes[0].solde = null; assert.match(texte(await plan("combien de mois je tiens sans revenu")), /compte/i, "sans solde, elle dit ce qui manque");
});
test("« il me reste combien jusqu'à la paye » est le chiffre de l'accueil", async () => {
  for (const q of ["il me reste combien jusqu'à la paye", "combien j'ai jusqu'à ma paye", "je tiens jusqu'à la paye ?", "il me reste quoi jusqu'au salaire"]) { monde("simple", "budget"); const d = new Date(); M().revenus[0].jour = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); M().revenus[0].etat = "avenir"; const T = jusquauDe(M()), p = await plan(q); assert.ok(!ECRIT(p), q); assert.ok(texte(p).replace(/\s/g, "").includes(`${T.reste / 100}€`.replace(".", ",")), `${q} → ${texte(p)} ≠ ${T.reste}`); }
  monde("simple", "budget"); M().revenus[0].jour = 1; assert.match(texte(await plan("il me reste combien jusqu'à la paye")), /le 1er, il te reste .*C’est en \p{L}+, et je n’ai pas le jour de « Loyer » et « Électricité, gaz » : ce mois-là, je n’en tiens pas compte\./u, "le loyer du mois prochain n'est pas oublié en silence");
});
test("l'argent repris est une rentrée du mois, sans un mot d'épargne ni de payant en « Mon budget »", async () => {
  monde("simple", "budget"); for (const [q, n] of [["j'ai repris 1500 € de mon livret", 1500], ["j'ai sorti 200 de mon livret A", 200], ["j'ai pioché 300 dans mes économies", 300], ["j'ai retiré 150 euros du ldd pour finir le mois", 150], ["j'ai cassé mon pel j'ai eu 4000", 4000], ["j'ai tapé dans mon épargne 250 euros", 250], ["on a pris 400 sur le livret", 400], ["j'ai remis 200 du livret sur mon compte", 200], ["j'ai récupéré 500 de mon livret A", 500], ["j'ai transféré 100 du livret vers le compte courant", 100]]) {
    monde("simple", "budget"); const p = await plan(q); assert.equal(dit(p), `revenus Argent repris ${n} passé une fois`, q); assert.doesNotMatch(texte(p), /épargne|livret|patrimoine|parcours/i, q); executer(p.actions); const r = M().revenus.at(-1); assert.deepEqual([r.montant, r.repris, r.etat], [n * 100, true, "passe"], q);
  }
});
test("du compte pro vers le compte perso, et l'inverse", async () => {
  monde("simple", "budget"); await fait(["j'ai viré 800 du pro vers le perso", "j'ai viré du pro vers le perso 800", "virement de 800 du compte pro au compte perso", "j'ai passé 800 du compte pro sur mon compte courant"], "revenus Virement du compte pro 800 @cc passé une fois"); await fait(["j'ai fait un virement de 800 du perso vers le pro"], "charges Virement au compte pro 800 @cc passé une fois");
  await dis(["j'ai viré du pro vers le perso", "je me suis viré 800 de mon compte pro"], /\?$/); assert.equal(M().comptes[0].solde, 90000);
});
test("une autre monnaie : elle ne convertit pas, le dit, et demande les euros", async () => {
  monde("simple", "budget"); for (const q of ["40 francs suisses chez Migros", "j'ai payé 40 CHF de resto", "j'ai dépensé 25 dollars sur amazon", "15 livres sterling de taxi", "100 CHF en euros", "combien font 100 dollars en euros"]) { const p = await plan(q); assert.match(texte(p), /ne convertis pas/, q); assert.doesNotMatch(dit(p), /dépense \d/, q); }
  await fait([["j'ai acheté 3 livres 25 euros", "?poste"]]); monde("riche", "patrimoine"); await fait([["j'ai acheté 3 livres 25 euros", dit(await plan("j'ai acheté 3 livres 25 euros"))]]); assert.doesNotMatch(dit(await plan("j'ai acheté 3 livres 25 euros")), /Livret/);
});
test("un paiement à la Banque de France coche la charge du plan, si elle existe", async () => {
  for (const q of ["j'ai payé 210 à la Banque de France", "j'ai payé 210 euros banque de france", "j'ai réglé la banque de france 210 euros"]) { monde("simple", "budget"); M().charges.push({ id: "c9", nom: "Plan Banque de France", montant: 21000, etat: "avenir", icone: "tag", compte: "cc" }); const p = await plan(q); executer(p.actions); const x = M().charges.at(-1); assert.deepEqual([M().charges.length, x.montant, x.etat], [4, 21000, "passe"], `${q} → ${dit(p)}`); }
  monde("simple", "budget"); await dis(["j'ai payé 210 à la Banque de France"], /Banque de France/i);
});
test("ce qu'il reste à payer ne change pas le montant des mois suivants", async () => {
  monde("simple", "budget"); await dis(["il me reste 45 € de cantine"], /pas de budget « Cantine »\. Ces 45 €, c’est quoi \?/); await fait([["il me reste 45 euros à payer pour la cantine", "charges Cantine 45 à venir une fois"], ["il reste 45 à payer pour la cantine", "charges Cantine 45 à venir une fois"], ["il me reste 600 à payer pour le loyer", "ligne-passee Loyer non"]]);
  for (const q of ["il me reste 300 euros à payer sur mon loyer", "il me reste 300 euros de loyer à payer"]) { monde("simple", "budget"); const p = await plan(q); assert.match(texte(p), /« Loyer » est noté 600 €\. Il en reste 300 € à payer ce mois-ci \?/, q); executer(p.question.choix[0].suite); assert.deepEqual([M().charges[0].montant, M().charges.at(-1).nom, M().charges.at(-1).montant, !!M().charges.at(-1).unefois], [60000, "Loyer, le reste", 30000, true]); }
});
test("reculer ou avancer une ligne de quelques jours", async () => {
  for (const [q, j] of [["recule la CAF de 2 jours", 7], ["décale la caf de 3 jours", 8], ["la caf aura 2 jours de retard", 7], ["avance la CAF d'un jour", 4], ["repousse la caf d'une semaine", 12]]) { monde("simple", "budget"); M().revenus[1].jour = 5; executer((await plan(q)).actions); assert.equal(M().revenus[1].jour, j, q); }
  monde("simple", "budget"); M().revenus[1].jour = null; await dis(["recule la CAF de 2 jours"], /C’est quel jour, maintenant \?/);
});
test("un appartement n'est pas un loyer", async () => {
  monde("simple", "budget"); for (const q of ["j'ai acheté un appartement 140 000 €", "on vient d'acheter une maison à 230000 euros", "j'ai acheté un appart 95000"]) { const p = await plan(q); assert.ok(!ECRIT(p), q); assert.doesNotMatch(texte(p), /Loyer/, q); assert.match(texte(p), /trop gros pour une dépense du mois/, q); }
});
test("les réponses courtes : oui, non, c'est tout, et le temps qu'on prend", () => {
  for (const q of ["oui", "vas-y", "on continue", "ok", "allez", "c'est parti", "valide tout", "note tout", "on enchaîne", "ça marche"]) assert.equal(reponse(q), "oui", q); for (const q of ["c'est tout", "rien d'autre", "j'ai rien d'autre", "j'ai fini", "c'est bon c'est tout", "voilà", "non c'est tout"]) assert.equal(reponse(q), "tout", q);
  for (const q of ["non", "nan", "non merci"]) assert.equal(reponse(q), "non", q); for (const q of ["annule", "laisse tomber"]) assert.equal(reponse(q), "annuler", q); for (const q of ["attends", "deux secondes", "attends deux secondes", "minute", "bouge pas"]) assert.equal(patience(q), "attends", q); for (const q of ["hum", "euh", "bah euh"]) assert.equal(patience(q), "hesite", q);
  for (const q of ["loyer 600", "oui mais le loyer 620", "non le loyer c'est 640", "c'est tout ce que j'ai payé en courses 40"]) assert.deepEqual([reponse(q), patience(q)], [null, null], q);
});
test("45 · les centimes se disent justes", () => {
  for (const [t, a] of [["162,01 €", "162 euros et 1 centime"], ["1 586,02 €", "1586 euros et 2 centimes"], ["0,60 €", "60 centimes"], ["41,50 €", "41 euros 50"], ["1 €", "1 euro"], ["18,05 €", "18 euros et 5 centimes"], ["0,01 €", "1 centime"]]) assert.equal(propres(prononcer(t)).replace(/(\d) (?=\d{3}\b)/g, "$1"), a, t);
});
