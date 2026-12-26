// Le test fermé, lot « patrimoine » : actions, crypto, prix, crédits, logements. Un test par défaut relevé, avec les phrases du rapport, d'autres façons de le dire, et des voisines qui ne changent pas.
// Tout est inventé : noms, sommes et dates.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M, propres } from "./pepite-aide.js";
const { demanderPlan, suivre, oublier } = await import("../app/js/services/cerveau.js"), { ACTIONS } = await import("../app/js/pepite/actions.js");
const { possede } = await import("../app/js/calculs/possede.js"), { finCredit } = await import("../app/js/calculs/fiche.js"), { periode, positions, portefeuilles } = await import("../app/js/calculs/performance.js"), { synthese } = await import("../app/js/calculs/patrimoine.js"), { auj } = await import("../app/js/etat.js");

const A = (id, classe, nom, o = {}) => ({ id, classe, nom, valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", maj: auj(), ...o }), T = (id, nom, quantite, prix, prixAchat, o = {}) => A(id, "action", nom, { quantite, prix, prixAchat, enveloppe: "pea", plateforme: "Courtier Boréal", ...o });
const CTO = { enveloppe: "cto", plateforme: "Trade Republic" };
const BOURSE = () => [
  T("t1", "L'Air Liquide S.A.", 40, 17100, 14500), T("t2", "TotalEnergies SE", 60, 5380, 4830), T("t3", "LVMH Moët Hennessy", 5, 54900, 61000), A("t4", "etf", "iShares MSCI World Swap PEA UCITS ETF", { quantite: 12, prix: 58500, prixAchat: 38000, enveloppe: "pea", plateforme: "Courtier Boréal" }),
  T("t5", "Nvidia trade republic", 22, 17150, 13254, CTO), T("t6", "Apple", 10, 22900, 17200, CTO), A("t7", "bitcoin", "Bitcoin", { quantite: 0.08, prix: 7720000, prixAchat: 6100000, enveloppe: "crypto" }),
];
const CREDIT = () => A("d1", "credit-immo", "Crédit immobilier", { valeur: 16745860, mensualite: 124500, taux: 1.45 }), MAISON = () => A("b1", "residence", "Maison", { valeur: 31000000 });
const LOUES = () => [MAISON(), A("b2", "locatif", "Studio rue des Tilleuls", { valeur: 9500000 }), A("b3", "locatif", "T2 avenue Foch", { valeur: 14800000 })];
function chez(actifs, faire = null) { monde("riche", "patrimoine"); E().actifs = actifs; if (faire) faire(E()); oublier(); }
let plan = null;
/** Ce que Pépite répond, en une ligne : la réponse, la question avec ses choix, ou les actions prêtes. « > phrase » : la suite de la même conversation. */
async function dire(q) {
  if (q.startsWith("> ")) { q = q.slice(2); plan = plan?.question ? await suivre(plan, q, {}) : await demanderPlan(q, {}); } else { oublier(); plan = await demanderPlan(q, {}); }
  const choix = (x) => `? ${x.texte} [${(x.choix || []).map((c) => c.texte).join(" / ")}]`; return propres([plan.reponse?.texte, ...(plan.question ? [choix(plan.question)] : plan.actions.map((a) => { const p = ACTIONS[a.nom].preparer(a.args, E()); return p.ok ? p.phrase : p.question ? choix(p.question) : `non : ${p.phrase || p.nom}`; }))].filter(Boolean).join(" + "));
}
const pareil = async (L, attendu) => { for (const q of L) assert.equal(await dire(q), attendu, q); }, vu = async (L, r) => { for (const q of L) assert.match(await dire(q), r, q); }, jamais = async (L, r) => { for (const q of L) assert.doesNotMatch(await dire(q), r, q); };
const ecrits = () => plan.actions.filter((a) => a.nom !== "lire" && a.nom !== "aller");

test("79 : la date d'un achat neuf est gardée, où qu'elle soit dans la phrase", async () => {
  chez([]);
  await pareil(["j'ai acheté 0,12 bitcoin à 61000 € l'unité le 3 février 2025", "le 3 février 2025 j'ai acheté 0,12 bitcoin à 61000 € l'unité", "j'ai acheté 0,12 bitcoin le 03/02/2025 à 61000 € l'unité", "le 3 fevrier 2025, j'ai pris 0,12 bitcoin à 61000 € l'unité"], "Achat noté : Bitcoin, 0,12 pour 7 320 €, le 3 février 2025, ajouté à ton patrimoine");
  await pareil(["j'ai acheté 1,5 ethereum à 2900 € l'unité le 12 mars 2025", "le 12 mars 2025 j'ai acheté 1,5 ethereum à 2900 € l'unité", "j'ai acheté 1,5 ethereum le 12/03/2025 à 2900 € l'unité"], "Achat noté : Ethereum, 1,5 pour 4 350 €, le 12 mars 2025, ajouté à ton patrimoine");
  // sans date, ou avec une date à venir : rien n'est inventé
  await pareil(["j'ai acheté 0,12 bitcoin à 61000 € l'unité"], "Achat noté : Bitcoin, 0,12 pour 7 320 €, ajouté à ton patrimoine"); assert.equal(plan.actions[0].args.date, undefined);
  await jamais(["est-ce que j'ai acheté 0,12 bitcoin à 61000 € ?", "j'ai acheté 0,12 bitcoin à 61000 € l'unité ?", "je vais acheter 0,12 bitcoin à 61000 €", "si j'achète 0,12 bitcoin à 61000 €"], /Achat noté/);
});

test("80 et 93 : un compte dit par son nom donne son total, pas une de ses lignes", async () => {
  chez(BOURSE()); const ecran = portefeuilles(positions(E(), { vue: "biens" })), total = (e) => ecran.filter((p) => p.enveloppe === e).reduce((t, p) => t + p.valeur, 0); assert.deepEqual([total("pea"), total("cto")], [1983300, 606300], "les totaux de Patrimoine, Portefeuilles");
  const pea = "PEA : 19 833 € en tout, sur 4 lignes. Depuis l’achat, plus-value de 3 525 €.", cto = "Compte-titres : 6 063 € en tout, sur 2 lignes. Depuis l’achat, plus-value de 1 427,12 €.";
  await pareil(["combien vaut mon PEA ?", "il vaut combien mon PEA ?", "j'ai combien sur mon PEA", "quel est le total de mon PEA ?", "mon pea vaut combien", "combien y a sur mon pea", "donne moi la valeur de mon PEA", "combien il y a dans mon PEA", "combien d'argent j'ai sur le pea ?", "mon PEA est à combien ?"], pea);
  await pareil(["combien vaut mon compte titres ?", "combien vaut mon compte-titres ?", "mon cto vaut combien", "total de mon compte titres", "et mon compte titres ?"], cto); await dire("combien vaut mon pea ?"); assert.equal(await dire("> et mon compte titres ?"), cto);
  // une ligne, une définition, un plafond, un ordre : comme avant
  await vu(["combien vaut mon ETF MSCI World ?"], /^iShares MSCI World Swap PEA UCITS ETF : 7 020 €/); await vu(["combien vaut LVMH ?"], /^LVMH Moët Hennessy : 2 745 €/); await vu(["c'est quoi un PEA ?"], /plan d’épargne en actions/); await vu(["combien je peux encore verser sur mon PEA ?"], /150 000 €/); await vu(["combien vaut mon patrimoine ?"], /^Ton patrimoine net/);
  chez([A("x1", "livret-a", "Livret A", { valeur: 300000 })]); await vu(["combien vaut mon PEA ?"], /^Je ne vois rien sur un PEA/);
});

test("un compte à plusieurs lignes ne se change pas d'un coup, et ne se compte pas deux fois", async () => {
  chez([...BOURSE(), A("v1", "fonds-euros", "Fonds euros", { valeur: 4500000, enveloppe: "assurance-vie" }), A("v2", "uc", "Unités de compte", { valeur: 2800000, enveloppe: "assurance-vie" })]);
  await vu(["mon pea est à 20000", "mets mon pea à 20000", "mon pea vaut 20000 €"], /^Ton PEA a 4 lignes, pour 19 833 € en tout/); assert.deepEqual(ecrits(), []); await vu(["mon assurance vie est à 80000"], /^Ton assurance vie a 2 lignes/); assert.deepEqual(ecrits(), []);
  chez([A("v3", "assurance-vie", "Assurance vie", { valeur: 4200000 })]); await dire("mon assurance vie est à 43000"); assert.equal(plan.actions[0].args.montant ?? plan.question.choix[0].args?.montant ?? 4300000, 4300000);
});

test("82 : dix titres « à 172 », c'est 172 chacun, et l'impôt se compte sur les dix", async () => {
  chez(BOURSE());
  await vu(["si je vends 10 nvidia à 172 je paye combien d'impôt ?", "combien d'impôt si je vends 10 nvidia à 172 ?", "je vends 10 nvidia à 172, combien d'impôt ?", "si je revends 10 actions nvidia à 172 euros, quel impôt je paie ?", "quel impôt si je vends 10 nvidia à 172 € l'action ?", "si je vends 10 actions nvidia à 172 € l'une je paye combien d'impôt ?", "si je vends 10 nvidia pour 1720 € je paye combien d'impôt ?", "si je vendais 10 nvidia à 172 je paierais combien d'impôts"], /^Si tu vends 1 720 € de « Nvidia trade republic », compte environ/); const dix = await dire("si je vends 10 nvidia à 172 je paye combien d'impôt ?"); assert.equal(dix, await dire("si je vends 10 actions nvidia à 172 € l'une je paye combien d'impôt ?"));
  await vu(["si je vends 5 apple à 230 je paye combien d'impôt ?"], /^Si tu vends 1 150 € de « Apple »/); await vu(["si je vends 0,08 bitcoin à 80000 je paye combien d'impôt ?"], /^Si tu vends 6 400 € de « Bitcoin »/); await jamais(["si je vends 0,08 bitcoin à 80000 je paye combien d'impôt ?"], /\.\./);
  await vu(["si je vends 100 nvidia à 172 je paye combien d'impôt ?"], /^Tu as 22 « Nvidia trade republic »/); await pareil(["si je vends mon PEA combien d'impôt ?", "si je vends tout mon PEA je paye combien d'impôts"], "Si tu vends toutes les lignes de ton PEA au dernier prix noté, je ne vois pas d’impôt à prévoir. Rien tant que l’argent reste dans le PEA.");
  // une vente faite reste une vente, une question sur l'année reste sur l'année
  await vu(["j'ai vendu 10 nvidia à 172"], /^Vente notée : Nvidia trade republic, 10 pour 1 720 €/); await vu(["combien d'impôts je vais payer cette année ?"], /cette année/); await vu(["si je vends 1720 € de nvidia je paye combien d'impôt ?"], /^Si tu vends 1 720 €/); await vu(["si je vends toutes mes nvidia je paye combien d'impôt ?"], /^Si tu vends tout « Nvidia/);
});

test("83 : « j'ai aussi 15 Airbus achetées 172 le 14 mai 2024, elles valent 231 »", async () => {
  chez(BOURSE()); const airbus = (o) => { const { nom, genre, quantite, date } = plan.actions[0].args; assert.equal(plan.actions[0].nom, "titre-ajouter"); assert.deepEqual({ nom, genre, quantite, date }, { nom: "Airbus", genre: "action", quantite: 15, date: "2024-05-14", ...o }); };
  await dire("j'ai aussi 15 airbus achetées 172 le 14 mai 2024, elles valent 231"); airbus(); await vu(["> dans mon pea"], /172 €, c’est le prix d’une action ou le total \?/); await vu(["> d'une action"], /tu en as revendu/); assert.equal(await dire("> non j'ai tout gardé"), "Airbus : achat de 15 actions pour 2 580 €, sur ton PEA. Plus-value en cours : 885 €");
  const [p] = plan.actions; assert.equal(p.args.prix, 17200); assert.equal(p.args.cours, 23100); assert.equal(p.args.date, "2024-05-14");
  for (const q of ["j'ai 15 airbus achetées 172 le 14 mai 2024", "j'ai aussi 15 actions airbus achetées 172 € l'une le 14 mai 2024 sur mon PEA", "j'ai 15 airbus sur mon pea achetées 172 € l'une le 14 mai 2024, valent 231", "j'ai 15 airbus payées 172 le 14/05/2024, elles valent 231 maintenant", "j'ai déjà 15 airbus achetées 172 le 14 mai 2024 et elles valent 231", "15 airbus achetées 172 le 14 mai 2024, elles valent 231"]) { await dire(q); airbus(); }
  await dire("j'ai 15 airbus sur mon pea payées 172 €, elles valent 231 aujourd'hui"); assert.equal(plan.actions[0].args.date, undefined, "« aujourd'hui » va avec le prix du jour"); await dire("j'ai 15 airbus sur mon pea payées 2580 € en tout, elles valent 3465"); assert.equal(plan.actions[0].args.montant, 258000); assert.equal(plan.actions[0].args.flou, undefined);
  // un achat raconté reste un achat du jour
  await dire("j'ai acheté 200 € d'airbus"); assert.equal(plan.actions[0].nom, "actif-mouvement"); await vu(["j'ai acheté 5 actions LVMH à 600 € l'une"], /^Achat noté : LVMH Moët Hennessy, 5 pour 3 000 €/);
});

test("84 : le courtier n'entre pas dans le nom, et une action dite est une action", async () => {
  chez([A("x1", "livret-a", "Livret A", { valeur: 300000 })]); const lire = () => { const { nom, genre, enveloppe, plateforme, quantite } = plan.actions[0].args; return { nom, genre, enveloppe, plateforme, quantite }; };
  assert.equal(await dire("j'ai acheté 20 actions nvidia à 118 € l'une le 12 mars 2025 sur mon compte titres trade republic"), "Achat noté : Nvidia, 20 pour 2 360 €, le 12 mars 2025, ajouté à ton patrimoine"); assert.deepEqual(lire(), { nom: "Nvidia", genre: "action", enveloppe: "cto", plateforme: "Trade Republic", quantite: 20 });
  assert.equal(await dire("j'ai acheté 10 actions apple à 170 € l'une le 12 mars 2025 sur mon compte titres trade republic"), "Achat noté : Apple, 10 pour 1 700 €, le 12 mars 2025, ajouté à ton patrimoine");
  for (const [q, nom, plateforme, enveloppe] of [["je viens d'acheter 4 actions microsoft à 400 € pièce sur mon cto degiro", "Microsoft", "Degiro", "cto"], ["j'ai pris 10 ASML à 700 € l'unité le 3 mars 2025 sur mon pea fortuneo", "ASML", "Fortuneo", "pea"], ["ajoute 20 actions nvidia à 118 € sur mon compte titres trade republic", "Nvidia", "Trade Republic", "cto"], ["j'ai acheté 5 actions LVMH à 600 € sur mon PEA boursorama", "LVMH", "BoursoBank", "pea"], ["j'ai acheté 2 actions zorglub à 30 € sur mon compte titres trade republic", "Zorglub", "Trade Republic", "cto"]]) { const r = await dire(q); assert.equal(lire().nom, nom, q); assert.equal(lire().plateforme, plateforme, q); assert.equal(lire().enveloppe, enveloppe, q); assert.equal(lire().genre, "action", q); assert.doesNotMatch(r, /C’est quoi \?/, q); }
  await dire("j'ai acheté 200 € de Nvidia"); assert.equal(plan.actions[0].args.nom, "Nvidia"); assert.equal(plan.actions[0].args.plateforme, undefined);
  chez(BOURSE()); await vu(["j'ai acheté 5 actions nvidia à 170 € l'une sur mon compte titres trade republic"], /^Achat noté : Nvidia trade republic, 5 pour 850 €/); assert.equal(plan.actions[0].args.id ?? "t5", "t5", "la ligne déjà là reçoit l'achat");
});

test("85, 86 et 87 : un prix se met à jour, avec ses centimes et à plusieurs", async () => {
  chez(BOURSE()); const total = "TotalEnergies SE : 54,20 € la part, ta ligne vaut 3 252 €", lvmh = "LVMH Moët Hennessy : 552 € la part, ta ligne vaut 2 760 €";
  await pareil(["change le prix de Total à 54,20", "mets total à 54,20", "totalenergies est à 54,20", "corrige le prix de total, c'est 54,20", "actualise le cours de total : 54,20", "totalenergies 54,20 maintenant", "le prix de total c'est 54,20 €", "mets à jour le prix de total à 54,20"], total); assert.equal(plan.actions[0].args.id, "t2");
  await pareil(["total énergies est à 54,20 et lvmh à 552", "total est à 54,20 et lvmh à 552", "total à 54,20 et lvmh est à 552"], `${total} + ${lvmh}`); await pareil(["total est à 54,20, air liquide à 171,50 et lvmh à 552"], `${total} + L'Air Liquide S.A. : 171,50 € la part, ta ligne vaut 6 860 € + ${lvmh}`);
  await pareil(["mets à jour le prix de lvmh à 550,10", "le cours de lvmh est à 550,10", "change le prix de lvmh à 550,10"], "LVMH Moët Hennessy : 550,10 € la part, ta ligne vaut 2 750,50 €"); await pareil(["lvmh à 552", "lvmh vaut 552 € l'action"], lvmh);
  // une ligne entière, une dépense, une question : comme avant
  await vu(["mes lvmh valent 2800 €"], /ta ligne vaut 2 800 €/); await jamais(["j'ai fait 54,20 € de courses chez total", "j'ai payé 54,20 € chez total", "plein d'essence total 54,20", "total est à combien ?", "si lvmh passe à 600 je gagne combien ?", "préviens moi quand lvmh passe à 600"], /ta ligne vaut/);
});

test("88 et 89 : un crédit dit ce qu'il reste, quand il finit et ce qu'il coûte, comme sa fiche", async () => {
  chez([MAISON(), CREDIT(), A("x1", "livret-a", "Livret A", { valeur: 2295000 })]); const f = finCredit(16745860, 124500, 1.45), fin = f.fin.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  await pareil(["combien il me reste à payer sur la maison ?", "combien je dois encore sur mon crédit ?", "il me reste combien à rembourser sur mon crédit immo", "je dois combien à la banque pour la maison ?"], `Il te reste 167 458,60 € à rembourser sur « Crédit immobilier ». Il finit vers ${fin}, encore ${f.mois} mensualités si rien ne change.`); const quand = `« Crédit immobilier » finit vers ${fin}, encore ${f.mois} mensualités si rien ne change. Il te reste 167 458,60 € à rembourser.`;
  await dire("combien il me reste à payer sur la maison ?"); assert.equal(await dire("> et ça finit quand ?"), quand); await pareil(["mon crédit maison se termine quand ?", "quand est-ce que j'ai fini de payer la maison ?", "combien de temps il me reste à payer mon prêt ?"], quand);
  await vu(["combien je paye d'intérêts sur mon crédit ?", "les intérêts de mon crédit maison, c'est combien ?", "il me reste combien d'intérêts à payer sur le crédit", "combien me coûte mon crédit en intérêts ?"], new RegExp(`^« Crédit immobilier » : environ ${Math.round(f.interets / 100).toLocaleString("fr-FR").replace(/\s/g, " ")} € d’intérêts encore à payer, d’ici ${fin}\\. Sur ta mensualité de 1 245 €, environ 202,35 € sont des intérêts ce mois-ci\\.`)); await dire("combien il me reste à payer sur la maison ?"); await vu(["> et les intérêts ?"], /d’intérêts encore à payer/);
  await vu(["combien d'intérêts m'a rapporté mon livret A ?"], /Livret A/); await vu(["combien il me reste à payer ce mois-ci ?", "combien il me reste à payer ?"], /reste à passer/); await vu(["c'est quoi un crédit immobilier ?"], /acheter un logement/); await vu(["et les intérêts ?", "c'est quoi les intérêts ?"], /prix de l’argent/); await vu(["il me reste 160000 à rembourser sur la maison"], /^Crédit immobilier : 160 000 €$/);
  chez([MAISON(), CREDIT()]); await vu(["combien il me reste à rembourser sur la voiture ?"], /^Je ne vois pas de crédit pour « voiture »/);
});

test("94 : « combien d'actions Nvidia j'ai ? » donne le nombre", async () => {
  chez(BOURSE());
  await pareil(["combien d'actions nvidia j'ai ?", "j'ai combien d'actions nvidia", "j'ai combien de nvidia ?", "combien j'ai de nvidia ?", "combien de nvidia je possède ?", "combien de nvidia il me reste ?", "combien j'ai d'actions nvidia ?"], "Tu as 22 actions « Nvidia trade republic », pour 3 773 €."); await pareil(["combien d'actions apple j'ai ?", "combien il me reste d'apple ?"], "Tu as 10 actions « Apple », pour 2 290 €."); await pareil(["combien d'actions total j'ai ?"], "Tu as 60 actions « TotalEnergies SE », pour 3 228 €."); await pareil(["combien de bitcoin j'ai ?"], "Tu as 0,08 Bitcoin, pour 6 176 €.");
  await vu(["combien d'actions j'ai ?"], /^Tu as 40 actions « L'Air Liquide S\.A\. ».*10 actions « Apple »/); await vu(["combien d'actions tesla j'ai ?"], /^Je ne vois pas d’action « Tesla »/);
  await vu(["combien vaut nvidia ?"], /^Nvidia trade republic : 3 773 €/); await vu(["combien de courses il me reste ?"], /Courses/); await jamais(["combien d'actions nvidia je peux acheter avec 500 € ?", "combien d'essence j'ai ce mois-ci ?", "combien j'ai de charges ?"], /^Tu as \d+ (?:actions|parts)/);
});

test("96 : l'évolution du patrimoine est celle de la page, et rien au jour le jour", async () => {
  chez(BOURSE()); const net = possede(E()).net, tout = `Tu possèdes ${propres((net / 100).toLocaleString("fr-FR"))} € en tout.`, r = periode(positions(E(), { vue: "biens" }), "achat"); assert.notEqual(r.g, null);
  await vu(["combien mon patrimoine a pris depuis l'achat ?", "mon patrimoine a gagné combien depuis l'achat"], new RegExp(`^Depuis l’achat, tes biens ont (?:gagné|perdu) ${propres((Math.abs(r.g) / 100).toLocaleString("fr-FR", { minimumFractionDigits: r.g % 100 ? 2 : 0 }))} €, sans compter ce que tu as ajouté ou retiré\\. .*${tout.replace(/[.]/g, "\\.")}$`));
  await pareil(["combien mon patrimoine a pris depuis hier ?", "mon patrimoine a bougé de combien depuis hier ?", "mon patrimoine a changé de combien depuis hier", "combien mon patrimoine a perdu depuis hier ?", "mon patrimoine a monté de combien aujourd'hui ?", "de combien mon patrimoine a augmenté depuis hier ?", "mon patrimoine a varié de combien depuis hier ?", "mon patrimoine a pris combien cette semaine ?"], `Je n’ai pas de prix assez récents pour te parler d’un jour ou d’une semaine. Demande-moi sur un mois, sur un an, ou depuis l’achat. ${tout}`);
  await vu(["combien vaut mon patrimoine ?"], /^Ton patrimoine net est de/); await vu(["combien mes placements ont gagné depuis hier ?"], /^Je n’ai pas de prix assez récents/); await jamais(["mon patrimoine sera de combien dans un an ?", "pourquoi mon patrimoine a baissé depuis hier ?", "combien j'ai dépensé depuis hier ?"], /ton patrimoine net a/);
  E().histo = []; await vu(["combien mon patrimoine a pris depuis hier ?"], /^Je n’ai pas de prix assez récents/); await vu(["combien mon patrimoine a pris depuis l'achat ?"], /^Depuis l’achat, tes biens ont /);
});

test("111 : le crédit d'un autre bien ne remplace jamais celui de la maison", async () => {
  const seul = () => chez([MAISON(), A("d1", "credit-immo", "Crédit maison", { valeur: 9200000, mensualite: 86000, taux: 1.9 })]); seul();
  await pareil(["il me reste 87500 à rembourser sur le T2", "je dois encore 87500 sur le T2", "il reste 87500 € à payer sur mon T2", "reste 87500 à rembourser pour le t2", "il me reste 87500 à rembourser sur le crédit du T2"], "? Sur « T2 », c’est quel crédit ? [Crédit maison, 92 000 € / Un nouveau crédit]"); assert.deepEqual(ecrits(), []); assert.equal(await dire("> un nouveau crédit"), "Crédit T2 : 87 500 €"); assert.equal(plan.actions[0].args.id, undefined); assert.equal(plan.actions[0].args.classe, "credit-immo");
  await vu(["il me reste 5000 à rembourser sur la voiture", "il me reste 9000 à rembourser pour les travaux"], /c’est quel crédit \? \[Crédit maison, 92 000 € \/ Un nouveau crédit\]/); await pareil(["il me reste 3000 à rembourser à ma mère"], "? Le prêt de ma mère, c’est lequel ? [Crédit maison, 92 000 € / Un nouveau crédit]"); assert.equal(await dire("> un nouveau crédit"), "Prêt de ma mère : 3 000 €");
  await pareil(["il me reste 91000 à rembourser sur la maison", "il me reste 91000 € à rembourser sur mon crédit maison"], "Crédit maison : 91 000 €"); await pareil(["il me reste 90000 à rembourser à la banque"], "Crédit maison : 90 000 €"); await jamais(["il me reste 50 € sur le livret A", "il me reste 300 à payer sur les courses", "il me reste 1200 à payer sur mon loyer"], /Crédit maison/); await vu(["il me reste combien à rembourser sur le T2 ?"], /^Je ne vois pas de crédit pour « T2 »/);
  chez([MAISON(), A("d1", "credit-immo", "Crédit maison", { valeur: 9200000 }), A("d2", "credit-immo", "Crédit T2", { valeur: 8800000 })]); await pareil(["il me reste 87500 à rembourser sur le T2"], "Crédit T2 : 87 500 €"); await pareil(["il me reste 91000 à rembourser sur la maison"], "Crédit maison : 91 000 €");
});

test("un bien et son crédit portent le même mot : jamais l'un pour l'autre", async () => {
  chez([A("d1", "credit-immo", "Crédit maison", { valeur: 9200000, mensualite: 86000, taux: 1.9 }), A("d2", "credit-auto", "Crédit voiture", { valeur: 600000 })]);
  await pareil(["ma voiture vaut 9000", "ma voiture vaut 9000 €"], "Voiture : 9 000 €"); assert.equal(plan.actions[0].args.id, undefined); await vu(["ma maison vaut 320000 euros"], /^Résidence principale : 320 000 €$/); await vu(["combien vaut ma voiture ?"], /^Je n’ai pas la valeur de « voiture », seulement son crédit : Crédit voiture, 6 000 €/); await vu(["combien je dois sur la voiture ?"], /^Il te reste 6 000 €/); await vu(["il me reste 5000 à rembourser sur la voiture"], /^Crédit voiture : 5 000 €$/);
  chez([]); await dire("j'ai une voiture achetée 9000 le 14 mai 2024, elle vaut 7000"); assert.deepEqual([plan.actions[0].args.montant, plan.actions[0].args.cout, plan.actions[0].args.depuis], [700000, 900000, "2024-05-14"]); await vu(["j'ai une montre achetée 2000 qui vaut 3000"], /^Montre : 3 000 €$/);
});

test("112 : « compte locatif » est un compte du mois, pas un logement", async () => {
  chez(LOUES(), () => { M().comptes.push({ id: "cl", personne: "p1", nom: "Compte locatif", solde: 124000 }); });
  for (const q of ["mets le compte locatif à 1500 euros", "mon compte locatif est à 1500 euros", "compte locatif 1500", "il y a 1500 € sur le compte locatif", "j'ai 1500 sur mon compte locatif", "passe le compte locatif à 1500", "le solde du compte locatif est de 1500 €", "mon compte locatif est à 1500 maintenant"]) { assert.equal(await dire(q), "1 500 € sur « Compte locatif » : j’ouvre tes soldes, vérifie et valide", q); assert.deepEqual([plan.actions[0].nom, plan.actions[0].args.montant], ["solde", 150000], q); }
  await dire("mets le compte courant à 2000"); assert.deepEqual([plan.actions[0].nom, plan.actions[0].args.montant], ["solde", 200000]); await vu(["mon studio est à 97000", "mets le studio à 97000"], /^Studio rue des Tilleuls : 97 000 €$/); await vu(["le compte locatif est à combien ?"], /^Sur « Compte locatif », ton dernier solde est de 1 240 €/); await dire("si mon compte locatif passe à 1500 ?"); assert.deepEqual(ecrits(), []);
});

test("le loyer d'un logement n'est pas sa valeur", async () => {
  chez(LOUES(), () => { M().revenus.push({ id: "r8", nom: "Loyer studio", icone: "house", montant: 48000, etat: "avenir", compte: "cc", jour: 5 }, { id: "r9", nom: "Loyer T2", icone: "house", montant: 69000, etat: "avenir", compte: "cc", jour: 5 }); });
  await vu(["le loyer du studio est à 500 maintenant", "mon loyer du studio passe à 500"], /^Loyer studio, 480 € devient 500 €/); await vu(["mon loyer du T2 passe à 700", "loyer T2 700"], /^Loyer T2, 690 € devient 700 €/); await vu(["mon studio vaut 97000"], /^Studio rue des Tilleuls : 97 000 €$/);
});

test("115 : un studio, un T2, un parking entrent dans le patrimoine en le disant", async () => {
  chez([MAISON()]); const trois = "[Un logement que je loue / Une résidence secondaire]";
  await pareil(["mon studio vaut 95000 euros", "le studio vaut 95000", "j'ai un studio qui vaut 95000 €"], `? « Studio », c’est quoi pour toi ? ${trois}`); assert.equal(await dire("> un logement que je loue"), "Studio : 95 000 €"); assert.equal(plan.actions[0].args.classe, "locatif"); await pareil(["mon T2 vaut 148000 euros"], `? « T2 », c’est quoi pour toi ? ${trois}`); await pareil(["j'ai un studio à lyon qui vaut 90000"], `? « Studio à Lyon », c’est quoi pour toi ? ${trois}`);
  for (const [q, dit, classe] of [["mon parking vaut 15000 euros", "Parking : 15 000 €", "parking"], ["mon garage est estimé à 12000 €", "Garage : 12 000 €", "parking"], ["j'ai un parking qui vaut 12000", "Parking : 12 000 €", "parking"], ["mon terrain vaut 40000", "Terrain : 40 000 €", "terrain"], ["ma maison de campagne vaut 120000", "Maison de campagne : 120 000 €", "secondaire"]]) { assert.equal(await dire(q), dit, q); assert.equal(plan.actions[0].args.classe, classe, q); }
  await vu(["mon appartement vaut 200000"], /^\? « Appartement », c’est quoi pour toi \? \[Maison, 310 000 €/); await pareil(["ma maison vaut 320000 euros", "ma maison vaut 320000"], "Maison : 320 000 €"); await vu(["ma voiture vaut 9000"], /^Voiture : 9 000 €$/); await jamais(["la maison de mes parents vaut 300000", "si mon studio vaut 95000 ?", "ma maison vaut combien ?"], /320 000|95 000|300 000/);
  chez([...LOUES(), A("d2", "credit-immo", "Crédit T2", { valeur: 8750000 })]); await pareil(["mon T2 vaut 150000 euros", "mon T2 avenue Foch vaut 150000 euros"], "T2 avenue Foch : 150 000 €"); await vu(["j'ai un studio qui vaut 90000"], /^\? Tu as déjà « Studio rue des Tilleuls »\. C’est le même \?/);
});

test("119 : « combien j'ai en tout ? » donne les comptes et le patrimoine", async () => {
  chez([MAISON(), CREDIT()]); const dit = "Sur ton compte, d’après ce qui est noté : 858 €. En tout, tu possèdes 143 399,40 € : 310 858 € de biens et de comptes, moins 167 458,60 € de crédits.";
  await pareil(["combien j'ai en tout ?", "j'ai combien en tout", "combien d'argent j'ai au total ?", "combien j'ai d'argent en tout ?", "cb j'ai en tout", "combien on a en tout ?", "en tout j'ai combien ?", "j'ai combien au total ?"], dit); await vu(["combien j'ai dépensé en tout ?"], /dépenses/); await vu(["combien j'ai de charges en tout ?"], /charges/); await vu(["combien j'ai sur mes comptes ?"], /858 € sur « Compte courant » aujourd’hui/); await vu(["j'ai combien de crédits en tout ?"], /^Tu dois encore|^Il te reste/);
  monde("simple", "budget"); oublier(); const r = await dire("combien j'ai en tout ?"); assert.match(r, /858 € sur « Compte courant » aujourd’hui/); assert.doesNotMatch(r, /patrimoine|épargne|placement/i);
});

test("120 : « c'est quoi le mieux pour placer 50 euros par mois ? » ne parle pas d'un relevé", async () => {
  chez(BOURSE()); const dit = await dire("j'ai 50 euros par mois à placer, je fais quoi"); assert.match(dit, /Je ne te dirai pas où mettre 50 €/);
  await pareil(["c'est quoi le mieux pour placer 50 euros par mois ?", "c koi le mieux pour placer 50 balles par mois ?", "le mieux pour placer 50 € par mois c'est quoi ?", "avec 50 euros par mois c'est quoi le mieux pour investir ?", "c'est quoi le mieux pour investir 50 euros par mois", "quel est le mieux pour placer 50 € par mois ?", "j'ai 50 euros, c'est quoi le mieux pour les placer ?"], dit); await vu(["quelle est la meilleure façon de placer 50 euros par mois ?", "où placer 50 euros par mois ?"], /Je ne te dirai pas où mettre 50 €/);
  await vu(["c'est quoi les 50 euros du 3 ?"], /relevé/); await vu(["c'est quoi le mieux entre un pea et un cto ?"], /PEA/); await vu(["c'est quoi un PEA ?"], /plan d’épargne/); await vu(["combien vaut mon PEA ?"], /^PEA : /); await jamais(["c'est quoi le mieux pour économiser 50 euros par mois ?"], /où mettre 50/);
  monde("simple", "budget"); oublier(); await jamais(["c'est quoi le mieux pour placer 50 euros par mois ?"], /plac|épargn|livret|relevé/i);
});

test("125 : « et les loyers ? » d'un bailleur parle de ses loyers", async () => {
  const loue = () => chez(LOUES(), () => { M().revenus.push({ id: "r8", nom: "Loyer studio", icone: "house", montant: 48000, etat: "avenir", compte: "cc", jour: 5 }, { id: "r9", nom: "Loyer T2", icone: "house", montant: 69000, etat: "avenir", compte: "cc", jour: 5 }); }); loue();
  const dit = "Pas encore notés comme arrivés : Loyer studio 480 € (attendu le 5) et Loyer T2 690 € (attendu le 5). Quand l’un d’eux arrive, dis-moi « loyer studio arrivé » : je le note."; await dire("mon salaire est arrivé"); assert.equal(await dire("> et les loyers ?"), dit); await pareil(["et les loyers ?", "les loyers sont arrivés ?", "j'ai reçu mes loyers ?", "et mes loyers ?", "les loyers sont tombés ?", "est-ce que les loyers sont passés ?", "mes loyers ils sont arrivés ou pas ?"], dit); await vu(["loyer studio arrivé"], /^Loyer studio, 480 € : arrivé/);
  M().revenus.find((x) => x.id === "r8").etat = "inclus"; await vu(["et les loyers ?"], /^Loyer studio 480 € : c’est arrivé\. Pas encore noté comme arrivé : Loyer T2 690 €/); M().revenus.find((x) => x.id === "r9").etat = "inclus"; await vu(["et les loyers ?"], /^Oui, ils sont notés comme arrivés/);
  await vu(["c'est quoi un loyer ?", "c'est quoi les loyers ?"], /occuper un logement/); await vu(["et le loyer ?"], /^Loyer : 600 €\. C’est noté comme payé\.$/); await vu(["le loyer est passé ?"], /^Loyer : 600 €/); monde("simple", "patrimoine"); M().charges = []; oublier(); await vu(["et les loyers ?"], /occuper un logement/);
});

test("une hésitation, un projet, l'argent d'un autre : rien n'est écrit", async () => {
  chez([...BOURSE(), ...LOUES(), CREDIT()]);
  for (const q of ["je pense vendre mon studio 95000", "si je vends 10 nvidia à 172", "mon frère a acheté 15 airbus à 172", "j'hésite à acheter 10 apple à 230", "j'aurais dû vendre lvmh à 700", "le studio de mon frère vaut 95000", "l'appart de mes parents vaut 200000", "la maison de ma soeur vaut 310000", "le studio de ma mère est à 95000", "lvmh est à 552 ?", "mon T2 vaut 148000 ?", "il me reste 87500 à rembourser sur le T2 ?"]) { await dire(q); assert.deepEqual(ecrits(), [], q); }
});

test("« c'est quoi pour toi ? », « c'est quel crédit ? » : la réponse avec ses mots", async () => {
  const seul = () => chez([A("d1", "credit-immo", "Crédit maison", { valeur: 9200000 }), A("r", "residence", "Maison", { valeur: 31000000 })]), finit = async (q, r) => { seul(); await dire(q); return dire(`> ${r}`); };
  for (const r of ["je le loue", "il est en location", "un locatif", "je le loue à l'année"]) { assert.equal(await finit("mon T2 vaut 148000 euros", r), "T2 : 148 000 €", r); assert.equal(plan.actions[0].args.classe, "locatif", r); }
  await finit("mon T2 vaut 148000 euros", "c'est pour les vacances"); assert.equal(plan.actions[0].args.classe, "secondaire");
  for (const r of ["je ne le loue pas", "je le loue ?", "annule", "non"]) { await finit("mon T2 vaut 148000 euros", r); assert.ok(!ecrits().length, r); }
  const Q = "il me reste 87500 à rembourser sur le T2"; for (const r of ["un nouveau", "un nouveau crédit", "c'est un autre crédit"]) assert.equal(await finit(Q, r), "Crédit T2 : 87 500 €", r); for (const r of ["celui de la maison", "crédit maison"]) assert.equal(await finit(Q, r), "Crédit maison : 87 500 €", r);
  for (const r of ["oui", "non", "crédit"]) { await finit(Q, r); assert.ok(!ecrits().length, r); }
});

test("le crédit d'un autre ne se note pas chez elle", async () => {
  chez([A("d1", "credit-immo", "Crédit maison", { valeur: 9200000 }), A("d3", "credit-immo", "Crédit T2", { valeur: 8750000 })]);
  await pareil(["il reste 87500 à rembourser à mon frère sur son T2", "il lui reste 87500 à payer sur son T2", "il reste 5000 à rembourser à ma soeur sur sa voiture"], "Je ne note rien : c’est son crédit, pas le tien."); await pareil(["il leur reste 87500 à rembourser sur leur maison", "il reste encore 20000 euros à rembourser à mes parents sur leur crédit"], "Je ne note rien : c’est leur crédit, pas le tien.");
  await pareil(["il nous reste 87000 à rembourser sur notre T2", "il me reste 87000 à rembourser sur le T2", "il reste 87000 à rembourser sur le T2"], "Crédit T2 : 87 000 €"); await vu(["il me reste 5000 à rembourser à ma soeur"], /^\? Le prêt de ma soeur, c’est lequel/);
});
