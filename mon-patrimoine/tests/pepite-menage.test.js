// Un seul patrimoine net, le même que la page ; les écrans retirés dits simplement ; plus de voix. Tout est inventé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { monde, propres, E, M, CLE, figer } from "./pepite-aide.js";
import { nu } from "../app/js/pepite/mots.js";
import { fil } from "./pepite-fil.js";
import { ouvrir, dire, ecrire, faire, F } from "./pepite-dictee.js";
import { MONDES } from "./armee-aide.js";
const { possede } = await import("../app/js/calculs/possede.js"), { synthese } = await import("../app/js/calculs/patrimoine.js"), { periode, positions } = await import("../app/js/calculs/performance.js"), { patrimoine } = await import("../app/js/ecrans/patrimoine.js"), { ABSENTS } = await import("../app/js/pepite/retires.js"), { ACTIONS } = await import("../app/js/pepite/actions.js"), { nav } = await import("../app/js/ui.js");
const eur = (c) => propres((c / 100).toLocaleString("fr-FR", { minimumFractionDigits: c % 100 ? 2 : 0 }) + " €"), pret = (o = {}) => ({ id: "pf", classe: "pret-familial", nom: "Prêt de mes parents", valeur: 1200000, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", mensualite: 20000, ...o });
const riche = (plus = []) => { monde("riche", "patrimoine"); E().actifs.push(...plus.map((x) => structuredClone(x))); }, dite = async (q, plus) => { riche(plus); return fil().parle(q); };

test("« combien je possède » : partout le total de la page, comptes du mois compris, crédits enlevés", async () => {
  for (const plus of [[], [pret({ valeur: 500000 })], [pret({ classe: "credit-immobilier", nom: "Crédit maison", valeur: 900000, taux: 2 })]]) {
    riche(plus); const net = possede(E()).net; assert.notEqual(net, synthese(E().actifs).net, "les comptes du mois comptent"); nav.page = "patrimoine"; nav.p = {}; assert.match(patrimoine(), new RegExp(`data-k="total" data-n="${net}"`), "la page dit la même chose");
    for (const q of ["combien vaut mon patrimoine ?", "mon patrimoine net ?", "c'est combien mon patrimoine", "je possède combien en tout ?", "combien j'ai en tout ?", "mon patrimoine total", "fais-moi un bilan", "combien mon patrimoine a pris depuis l'achat ?"]) assert.ok((await dite(q, plus)).includes(eur(net)), `${q} : ${await dite(q, plus)}`);
  }
});
test("ma répartition : ses parts, en chiffres, et le total fait cent", async () => {
  for (const q of ["ma répartition", "ouvre ma répartition", "comment est réparti mon argent ?", "mon patrimoine est réparti comment ?", "la répartition de mon patrimoine", "mon argent il est réparti comment", "comment je suis réparti ?", "montre-moi ma répartition"]) { const r = await dite(q), P = [...r.matchAll(/ : (\d+(?:,\d)?) %/g)].map((x) => +x[1].replace(",", ".")); assert.ok(P.length > 1, `${q} : ${r}`); assert.ok(Math.abs(P.reduce((a, b) => a + b, 0) - 100) <= 1, `${q} : ${P}`); assert.match(r, /- Comptes et épargne : /, q); }
});
test("ce que ses biens ont gagné : le calcul de la page ; sur un jour ou une semaine, elle dit qu'elle ne le suit pas", async () => {
  riche(); const g = periode(positions(E(), { vue: "biens" }), "achat").g; assert.ok(g > 0); assert.match(await dite("combien mon patrimoine a gagné depuis l'achat ?"), new RegExp(eur(g)));
  for (const q of ["combien mon patrimoine a pris depuis hier ?", "mes placements sur 7 jours", "mes placements ont gagné combien aujourd'hui", "combien j'ai gagné cette semaine avec mes placements", "mon meilleur placement aujourd'hui", "mes placements ont perdu combien depuis hier", "combien mon patrimoine a bougé cette semaine ?", "combien mes placements ont gagné depuis hier ?"]) assert.match(await dite(q), /^Je n’ai pas de prix assez récents/, q);
});
test("un prêt familial sans taux vaut zéro : elle dit ce qu'il reste, sans intérêts inventés", async () => {
  for (const q of ["combien je dois à mes parents ?", "il me reste combien à rembourser à mes parents ?", "combien d'intérêts il me reste sur le prêt de mes parents ?", "combien va me coûter le prêt de mes parents ?"]) { const r = await dite(q, [pret()]); assert.match(r, /12 000 €|sans intérêts|0 €/, `${q} : ${r}`); assert.doesNotMatch(r, /quel taux|donne-moi le taux/i, q); }
  assert.match(await dite("combien je dois à Paul ?", [pret()]), /^Je ne vois rien à ce nom/);
});

const DITS = {
  frais: ["mes frais", "ouvre mes frais", "combien me coutent mes placements en frais", "combien de frais je paie", "quels frais je paye sur mes placements", "montre-moi les frais de mon PEA", "les frais de mes placements", "combien de frais sur mon PEA"],
  comparateur: ["ouvre le comparateur de plateformes", "où est le comparateur de frais ?", "comparateur", "le comparateur de courtiers", "montre moi le comparateur", "je veux voir le comparateur", "ouvre le comparateur", "il est où le comparateur ?"],
  capital: ["je veux vivre de mon capital", "est-ce que je peux vivre de mon capital ?", "combien de temps je peux vivre de mon capital", "vivre de mes placements", "vivre sur mon capital", "je pourrais vivre de mes rentes ?", "ouvre vivre de mon capital", "simule vivre de mon capital"],
  prix: ["effet des prix", "montre-moi l'effet des prix", "simule l'inflation sur 10 000 euros", "ouvre l'effet des prix", "l'effet de la hausse des prix", "simulateur effet des prix", "voir l'effet des prix", "calcule l'effet des prix"],
  equilibre: ["rééquilibrer mon portefeuille", "ouvre rééquilibrer", "aide-moi à rééquilibrer mon patrimoine", "rééquilibre mes placements", "je veux rééquilibrer", "rééquilibrage de mon portefeuille", "comment rééquilibrer mon pea", "rééquilibrer"],
  projets: ["ajoute un projet voiture", "crée un objectif vacances", "ajoute un nouveau projet", "note un projet maison", "enregistre mon projet", "crée un projet", "ajoute un objectif", "crée un nouvel objectif vacances"],
  voix: ["parle à voix haute", "parle", "réponds-moi à l'oral", "coupe la voix", "active la voix", "lis moi ta réponse", "arrête de parler", "tu peux parler à voix haute ?", "coupe le son", "remets la voix"],
};
const MONTRES = {
  bouclier: ["bouclier", "ouvre mon bouclier", "où en est mon bouclier ?", "c'est quoi mon bouclier ?", "j'ai récupéré combien de ma mise ?", "mon bouclier de bitcoin", "montre le bouclier", "voir mon bouclier"],
  meteo: ["météo du patrimoine", "quelle est la météo de mon patrimoine ?", "la météo de mes placements", "météo de mon portefeuille", "ouvre la météo du patrimoine", "montre la météo de mon argent", "la météo du portefeuille", "meteo patrimoine"],
};
test("bouclier et météo : elle répond avec les chiffres de la page Patrimoine, et ne change rien", async () => {
  for (const [quoi, L] of Object.entries(MONTRES)) for (const q of L) { riche(); const avant = JSON.stringify(E()), r = await fil().parle(q); assert.match(r, quoi === "bouclier" ? /la part de ta mise que tes ventes t’ont déjà rendue/ : /en hausse|en baisse/i, `${q} : ${r}`); assert.doesNotMatch(r, /Il n’y a pas de/, q); assert.equal(JSON.stringify(E()), avant, q); }
});
for (const [quoi, L] of Object.entries(DITS)) test(`${quoi} : elle dit que l'appli ne le fait pas, et ne change rien`, async () => {
  for (const q of L) { riche(); const avant = JSON.stringify(E()), r = await fil().parle(q); assert.ok(r.startsWith(propres(ABSENTS[quoi])), `${q} : ${r}`); assert.equal(JSON.stringify(E()), avant, q); }
});
test("la voix dictée : même réponse, et aucun réglage de voix n'existe", async () => { await ouvrir("simple", "budget"); assert.ok(F.oui); assert.match(await dire("parle à voix haute"), /^Je réponds à l’écrit/); assert.ok(!JSON.stringify(ACTIONS.reglage.champs).includes("voix")); });
test("les réglages dits simplement sont faits, sans mot cité comme pas compris", async () => {
  for (const [q, r] of [["active les vibrations", /Vibrations activées$/], ["coupe les vibrations", /Vibrations coupées$/], ["cache les montants", /cachés$/], ["mode sombre", /sombre$/], ["mets le mode clair stp", /clair$/]]) { monde("simple"); assert.match(await fil().parle(q), r, q); }
});
test("un compte de plus s'ajoute, un compte à l'étranger ne touche pas au solde du mois", async () => {
  for (const [q, nom, v] of [["j'ai un compte n26 avec 500 euros", "N26", 50000], ["j'ai aussi un compte boursorama avec 1200", "Boursorama", 120000]]) { riche(); await fil().parle(q); assert.deepEqual(M().comptes.slice(-1).map((c) => [c.nom, c.solde]), [[nom, v]], q); }
  riche(); const S = M().comptes.map((c) => c.solde), f = fil(); await f.parle("j'ai un compte en suisse avec 14000 francs suisses"); await f.parle("15050 euros"); assert.equal(E().actifs.at(-1).valeur, 1505000); assert.deepEqual(M().comptes.map((c) => c.solde), S); assert.equal(E().actifs.at(-1).compteMois, "autre");
});
test("« pains » est du pain, pas une paye ; un code tapé au clavier ne casse rien", async () => {
  for (const q of ["pains 4 euros", "2 pains 2,40", "loyer 600 et 3 pains à 1,20", "les pains 6 euros"]) { monde("simple"); assert.doesNotMatch(await fil().parle(q), /Salaire/, q); }
  for (const q of ["xm0x", "loyer xm0x", "xq3x", "xd1x de courses"]) { monde("simple"); const avant = JSON.stringify(M()); assert.ok(await fil().parle(q), q); assert.equal(JSON.stringify(M()), avant, q); }
});

const jour = (n) => `${M().cle}-${String(n).padStart(2, "0")}`, ops = () => M().depenses.flatMap((d) => d.ops || []);
test("une dépense payée avant le jour du solde est déjà dedans ; le même jour, elle compte comme pas encore sortie", async () => {
  const { auj, soldesDuJourDe } = await import("../app/js/etat.js"), dit = +auj().slice(8);
  if (dit > 2) for (const q of ["j'ai payé 12 euros de courses le 1er", "j'ai payé 12 euros de courses le 1", "le 1er j'ai dépensé 12 euros de courses", "j'ai fait 12 euros de courses le 1er"]) { monde("simple"); M().comptes[0].soldeLe = auj(); const s = soldesDuJourDe().cc, r = await fil().parle(q); assert.match(r, /déjà comptée dans ton solde/, `${q} : ${r}`); assert.equal(ops().at(-1).inclus, true); assert.equal(soldesDuJourDe().cc, s, q); }
  for (const le of [auj(), jour(1)]) for (const q of ["j'ai payé 12 euros de courses", "j'ai dépensé 12 euros en courses", "courses 12 euros payé", "je viens de payer 12 euros de courses"]) { monde("simple"); M().comptes[0].soldeLe = le; const s = soldesDuJourDe().cc; await fil().parle(q); assert.equal(ops().at(-1).inclus, undefined); assert.equal(soldesDuJourDe().cc, s - 1200, `${le} ${q}`); }
});
test("« génère mon mois » avec un solde d'un autre jour : elle le dit, et ne génère rien", async () => {
  const pret = (le) => { monde("simple"); const m = M(); m.genere = null; m.etapes = { comptes: 1, charges: 1, depenses: 1, revenus: 1, epargne: 1, matelas: 1 }; m.comptes[0].soldeLe = le; }, { auj } = await import("../app/js/etat.js"); if (+auj().slice(8) < 2) return;
  for (const q of ["génère mon mois", "genere le mois", "lance le calcul du mois", "génère"]) { pret(jour(1)); const r = await fil().parle(q); if (/Ton solde date/.test(r)) assert.match(r, /Générer mon mois/); assert.equal(M().genere, null, `${q} : ${r}`); }
  pret(jour(1)); const f = fil(); await f.parle("j'ai 905 euros sur mon compte"); await f.parle("oui"); assert.match(await f.parle("génère mon mois"), /est généré/); assert.ok(M().genere);
});
test("un solde qui tombe juste est noté ; sinon elle ouvre la feuille des soldes, remplie, et n'invente rien", async () => {
  for (const [q, dit] of [["j'ai 800 euros sur mon compte", 800], ["il me reste 758 sur le compte", 758], ["mon solde est de 850 euros", 850], ["j'ai 900 euros sur mon compte", 900], ["j'ai 858 euros sur mon compte", 0], ["il y a 857,50 sur mon compte", 0]]) { monde("simple"); M().charges.forEach((c) => { c.jour = null; }); const f = fil(), n = ops().length, r = [await f.parle(q), await f.parle("oui")].join(" "); if (dit) assert.match(r, new RegExp(`${dit} € sur « Compte courant » : j’ouvre tes soldes, vérifie et valide \\[écran soldes-dits \\{"mois":"${CLE}","cc":${dit}00\\}\\]`), `${q} : ${r}`); else assert.doesNotMatch(r, /j’ouvre/, q); assert.equal(ops().length, n, q); }
});
test("un découvert, même autorisé, ne rassure jamais", async () => {
  for (const s of [-20000, -90000, 120000]) for (const q of ["mon découvert autorisé c'est 400 euros", "j'ai 400 de découvert autorisé ça passe ?", "est ce que je dépasse mon découvert de 400 ?", "je suis à découvert de combien avec 400 autorisés", "ma banque m'autorise 400 de découvert", "mon découvert autorisé c'est 2000 euros", "j'ai droit à 2000 euros de découvert", "découvert autorisé 400"]) { MONDES.budget(); M().comptes[0].solde = s; const r = await fil().parle(q); assert.doesNotMatch(r, /reste dans|pas besoin|tranquille|pas de souci|ça passe/i, `${s} ${q} : ${r}`); }
});
test("le navigo, quand une charge de transport existe : jamais une charge de plus sans demander", async () => {
  for (const nom of ["Transport", "Pass Navigo", "Abonnement transports", "Carte de transport"]) for (const q of ["navigo 88,80 payé", "j'ai payé mon navigo 88,80", "navigo payé", "le navigo est passé", "j'ai payé le pass navigo 88 euros 80"]) { MONDES.budget(); M().charges.push({ id: "cx", nom, icone: "receipt", montant: 8880, etat: "avenir", compte: "cc" }); const n = M().charges.length; await fil().parle(q); assert.equal(M().charges.length, n, `${nom} ${q}`); }
});
test("« mcdo 386 reçus » : hors de l'étape des revenus, elle demande si c'est reçu", async () => {
  for (const [q, nom] of [["mcdo 386 déjà reçus", "Mcdo"], ["mcdo 386 reçu", "Mcdo"], ["uber 210 reçus", "Uber"], ["leclerc 510 euros déjà reçus", "Leclerc"], ["carrefour 640 reçu", "Carrefour"], ["mamie 50 reçus", "Mamie"], ["kfc 300 touché", "Kfc"], ["burger king 720 déjà touchés", "Burger king"]]) { MONDES.mois(); const f = fil(), r = await f.parle(q); assert.match(r, /tu les as reçus/, `${q} : ${r}`); await f.parle("oui"); const x = M().revenus.at(-1); assert.deepEqual([nu(x.nom), x.etat !== "avenir"], [nu(nom), true], q); }
});
test("la croix d'une carte enlève le changement proposé, jamais la vraie ligne", async () => {
  const S = () => M().charges.map((c) => `${c.nom} ${c.montant / 100}`).join(", ");
  for (const [remplir, retire, attendu] of [["loyer 700, internet 40 et mutuelle 50", ["Loyer"], "Loyer 600, Internet 40, Électricité, gaz 80, Mutuelle 50"], ["loyer 700, internet 40 et mutuelle 50", ["Loyer", "Mutuelle"], "Loyer 600, Internet 40, Électricité, gaz 80"], ["internet 40, loyer 700", ["Internet"], "Loyer 700, Internet 25, Électricité, gaz 80"]]) {
    await ouvrir("simple", "budget"); await ecrire("remplis mes charges"); await ecrire(remplir); for (const v of retire) await faire("pep-oter", { v }); await faire("pep-noter"); assert.equal(S(), attendu, `${remplir}, sans ${retire}`);
    await ouvrir("simple", "budget"); await ecrire(remplir); for (const v of retire) await faire("pep-oter", { v }); await faire("pep-oui"); assert.equal(S(), attendu, `sans dialogue : ${remplir}, sans ${retire}`);
  }
});

test("plusieurs sommes, plusieurs jours : chaque somme garde son jour, ou rien n'est écrit", async () => {
  const lu = async (q) => { MONDES.mois(); const f = fil(), n = ops().length, r = [await f.parle(q)]; if (/déjà payé, ou/.test(r[0])) r.push(await f.parle("Déjà payé")); r.push(await f.parle("oui")); return { r: r.join(" "), L: ops().slice().filter((o) => !["o1", "o2"].includes(o.id)).map((o) => [o.montant / 100, o.date]) }; };
  const { auj } = await import("../app/js/etat.js"), ici = +auj().slice(8), j = (n) => jour(n); if (ici < 15) return;
  for (const [q, A] of [["j'ai payé 8 euros de courses le 12 puis 3 le 14", [[8, 12], [3, 14]]], ["courses 8 le 12 puis 3 le 14", [[8, 12], [3, 14]]], ["resto 20 le 3 et 15 le 9", [[20, 3], [15, 9]]], ["j'ai dépensé 12 euros d'essence le 2 et 30 le 10", [[12, 2], [30, 10]]], ["essence 40 le 3, 45 le 8 et 50 le 11", [[40, 3], [45, 8], [50, 11]]], ["j'ai fait 20 € de courses le 1er et 35 € le 4", [[20, 1], [35, 4]]], ["j'ai payé 30 euros de courses le 4 et 12 euros d'essence le 6", [[30, 4], [12, 6]]], ["12 euros de resto le 5, 9 le 6", [[12, 5], [9, 6]]]]) { const { L, r } = await lu(q); for (const [v, d] of A) assert.ok(L.some(([a, b]) => a === v && b === j(d)), `${q} : ${v} le ${d}, ${JSON.stringify(L)} ${r}`); }
  for (const q of ["loyer 600 le 5 et 45 le 10", "salaire 800 le 5 et 900 le 20", "commission 8 le 12 puis 3 le 14", "deux fois 8 euros de commission le 12 puis 3 le 14"]) { MONDES.mois(); figer(); const avant = JSON.stringify(M()); assert.match(await fil().parle(q), /une somme et son jour à la fois/, q); assert.equal(JSON.stringify(M()), avant, q); }
});
test("un jour de la semaine vaut pour la dépense qu'il suit, même au milieu d'une liste", async () => {
  const { auj } = await import("../app/js/etat.js"), passe = (k) => { const d = new Date(`${auj()}T12:00`); d.setDate(d.getDate() - ((d.getDay() - k + 7) % 7 || 7)); return auj(d); }; if (+auj().slice(8) < 8) return; // sinon, ces jours tombent dans le mois d'avant, et elle demande
  for (const [q, A] of [["j'ai payé 12 euros d'essence hier et 30 euros de courses mardi", [[30, 2]]], ["j'ai payé 30 euros de courses mardi et 12 euros d'essence hier", [[30, 2]]], ["j'ai payé 30 euros de courses lundi et 12 euros d'essence mercredi", [[30, 1], [12, 3]]], ["j'ai payé 40 euros de courses jeudi matin et 12 de resto hier", [[40, 4]]]]) { MONDES.mois(); const f = fil(); await f.parle(q); await f.parle("oui"); for (const [v, k] of A) { const x = M().depenses.flatMap((d) => d.ops).find((o) => o.montant === v * 100); if (passe(k).slice(0, 7) === M().cle) assert.equal(x?.date, passe(k), q); } }
});
test("dans une liste, un revenu à venir garde son jour", async () => {
  for (const [q, v] of [["salaire 1800 le 28 et loyer 600 le 5", 28], ["loyer 600 le 5 et salaire 1800 le 28", 28], ["caf 200 le 5 et salaire 1850 le 27", 27], ["internet 25 le 12, salaire 1850 le 27", 27]]) { MONDES.mois(); const f = fil(); await f.parle(q); await f.parle("oui"); assert.equal(M().revenus[0].jour, v, q); }
});
test("le bilan de qui n'a que des comptes : la somme et ce qui manque, jamais « vide »", async () => {
  for (const q of ["fais-moi un bilan de mon patrimoine", "bilan patrimoine", "le bilan de mon patrimoine", "un bilan de mon patrimoine stp"]) { monde("simple", "patrimoine"); E().actifs = []; const r = await fil().parle(q), v = eur(possede(E()).net); if (/Rien d’autre/.test(r)) assert.ok(r.includes(v), `${q} : ${r}`); assert.doesNotMatch(r, /encore vide/, `${q} : ${r}`); }
});
test("« je serai à combien le 30 » : le solde ce jour-là, même en fin de mois", async () => {
  const { auj } = await import("../app/js/etat.js"), fin = new Date(+auj().slice(0, 4), +auj().slice(5, 7), 0).getDate(); if (+auj().slice(8) >= fin - 1) return;
  for (const n of [fin, fin - 1]) for (const q of [`je serai à combien le ${n} ?`, `je serai a combien le ${n}`, `j'aurai combien le ${n}`, `on aura combien le ${n}`]) { MONDES.mois(); assert.match(await fil().parle(q), new RegExp(`Le ${n} `), q); }
});
test("le solde recopié, puis « ma paye est arrivée » : elle demande s'il la compte déjà, et rien ne compte deux fois", async () => {
  const { soldesDuJourDe } = await import("../app/js/etat.js"), jourSolde = () => Object.values(soldesDuJourDe())[0], PHRASES = [["ma paye est arrivée", 180000], ["mon salaire est arrivé", 180000], ["j'ai reçu ma paye", 180000], ["la paye est tombée", 180000], ["le salaire est tombé", 180000], ["la caf est arrivée", 20000], ["j'ai eu la caf", 20000], ["le loyer est passé", -60000], ["mon loyer est parti", -60000], ["j'ai payé le loyer", -60000], ["la mutuelle est passée", -4800]];
  for (const [q, v] of PHRASES) for (const non of [false, true]) {
    MONDES.mois(); M().charges.forEach((c) => { c.jour = null; }); const f = fil(); await f.parle("j'ai 2330 euros sur mon compte"); await f.parle("oui"); assert.equal(jourSolde(), 233000); const r = await f.parle(q); assert.match(r, /compte déjà/, `${q} : ${r}`); assert.equal(jourSolde(), 233000, q);
    const r2 = await f.parle(non ? "non" : "oui"); assert.match(r2, /arrivé|passée/, `${q} : ${r2}`); const L = [...M().revenus, ...M().charges].filter((x) => x.etat === "inclus" || x.etat === "passe"); assert.equal(L.length, 1, q); assert.equal(jourSolde(), 233000 + (non ? v : 0), `${q} ${non}`);
  }
  MONDES.mois(); assert.doesNotMatch(await fil().parle("ma paye est arrivée"), /compte déjà/); // rien n'a été recopié depuis : pas de question
});
test("une partie de la paye, après un solde recopié : même question, et le reste est encore attendu", async () => {
  const { soldesDuJourDe } = await import("../app/js/etat.js"); for (const [rep, solde] of [["oui", 233000], ["non", 263000]]) for (const q of ["j'ai reçu une partie de ma paye 300 euros", "une partie de mon salaire est arrivée 300 euros", "j'ai touché un bout de ma paye 300", "j'ai reçu 300 sur ma paye"]) {
    MONDES.mois(); const f = fil(); await f.parle("j'ai 2330 euros sur mon compte"); await f.parle("oui"); assert.match(await f.parle(q), /compte déjà/, q); await f.parle(rep); assert.equal(Object.values(soldesDuJourDe())[0], solde, `${q} ${rep}`); assert.equal(M().revenus.find((r) => r.nom === "Salaire").montant, 150000);
  }
});
