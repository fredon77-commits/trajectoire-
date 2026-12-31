// Rangement des relevés : nettoyer, classer, corriger, ne rien doubler, remplir le mois. Relevés fabriqués, personnes inventées.
import test from "node:test";
import assert from "node:assert/strict";
import { nettoyer, classer as ranger, corriger, retenir, signer, dejaNotees, dejaImportees, soldeDuMois, soldePour, appliquerReleve, moisNeuf, remplir, categorieDe } from "../app/js/calculs/classement.js";
import { CATEGORIES, ENSEIGNES, MOTS } from "../app/js/contenu/marchands.js";
import { bilan, moisVide, nouvellePhoto, manquePour, comptesDe, partsDe } from "../app/js/calculs/budget.js";
import { assainir } from "../app/js/calculs/surete.js";

const E = (n) => Math.round(n * 100), JOUR = "2026-11-30";
const classer = (ops, m = {}) => ranger(ops, { postes: m.depenses, ...m }); // un mois se passe tel quel
const lire = (texte, compte) => signer(texte.trim().split("\n").map((l, i) => { const [d, m, t, type] = l.split("|"); return { id: `${compte || "o"}${i}`, date: d.length > 2 ? d : `2026-11-${d}`, montant: E(+m), libelle: t, ...(type ? { type } : {}), ...(compte ? { compte } : {}) }; }));
const un = (libelle, montant = -20, plus = {}, c = {}) => classer([{ id: "x", date: "2026-11-10", montant: E(montant), libelle, ...plus }], c)[0];
const poste = (id, nom, budget = null, plus = {}) => ({ id, nom, icone: "tag", budget, compte: "a", ops: [], ...plus });
const depart = (plus = {}) => ({ ...moisVide("2026-11"), comptes: [{ id: "a", nom: "Compte courant", solde: null }], depenses: [poste("p0", "Courses"), poste("p1", "Restaurants"), poste("p2", "Transport"), poste("p3", "Santé"), poste("p4", "Loisirs"), poste("p9", "Autres dépenses", null, { fin: true })], ...plus });
const tout = (m) => m.depenses.flatMap((d) => d.ops), total = (L) => L.reduce((t, x) => t + x, 0);

const NOVEMBRE = `
01|-745.00|PRLV SEPA FONCIA PARIS RIVE DROITE LOYER 11/2026 REF 88812
01|-4.10|COTISATION CARTE VISA PREMIER
02|-34.27|CARTE 01/11 CARREFOUR CITY 75011 PARIS CB*1234
02|-3.40|CARTE 01/11 BOULANGERIE DUPAIN 75011 PARIS CB*1234
03|-19.99|PRLV SEPA FREE MOBILE FMPMT-4452 ECH/031126 ID EMETTEUR/FR33ZZZ459654
03|-29.99|PRLV SEPA FREE TELECOM FREE HAUTDEBIT 88712
03|-86.13|CARTE 02/11 E.LECLERC MONTREUIL CB*1234
04|-14.60|CARTE 03/11 MCDONALDS 0231 PARIS 11 CB*1234
04|-60.00|RETRAIT DAB 03/11 17H42 BNP PARIBAS VOLTAIRE
05|-89.90|PRLV SEPA EDF CLIENTS PARTICULIERS MM9870
05|-13.49|CARTE 04/11 NETFLIX.COM AMSTERDAM CB*1234
05|-11.12|CARTE 04/11 SPOTIFY P2F3A STOCKHOLM CB*1234
06|-38.40|PRLV SEPA MAIF ASSURANCES AUTO 2231
06|-15.80|PRLV SEPA MACIF ASSURANCE HABITATION
06|-47.20|CARTE 05/11 MONOPRIX 4412 PARIS CB*1234
07|-8.90|CARTE 06/11 PHARMACIE CENTRALE PARIS CB*1234
07|-63.70|CARTE 06/11 TOTALENERGIES 9912 BAGNOLET CB*1234
08|-22.35|CARTE 07/11 PICARD 0812 PARIS CB*1234
08|-86.40|PRLV SEPA RATP NAVIGO ANNUEL
09|-41.00|CARTE 08/11 LE PETIT BISTROT PARIS CB*1234
09|-9.99|CARTE 08/11 KEBAB ISTANBUL PARIS CB*1234
10|-29.99|CARTE 09/11 AMAZON EU SARL PAYLI2441 CB*1234
10|148.52|VIR SEPA RECU CAF DE PARIS ALLOCATIONS NOV
10|26.50|VIR CPAM PARIS REMBOURSEMENT SOINS
11|-112.00|PRLV SEPA DIRECTION GENERALE DES FINANCES PUBLIQUES IMPOT REVENU
11|-18.60|CARTE 10/11 SUPER U VINCENNES CB*1234
12|-35.50|CARTE 11/11 FNAC PARIS CB*1234
12|-150.00|VIR SEPA LIVRET A MME DURAND ZOE
13|-40.00|VIR INST VERS KARIM BENALI MOTIF RESTO
13|-7.20|CARTE 12/11 COLUMBUS CAFE PARIS CB*1234
14|-52.10|CARTE 13/11 LIDL 1482 VINCENNES CB*1234
14|-24.90|CARTE 13/11 BASIC FIT CB*1234
15|-47.98|CARTE 14/11 DECATHLON BERCY CB*1234
15|-5.50|CARTE 14/11 PAYBYPHONE PARIS CB*1234
16|-58.00|CARTE 15/11 SNCF CONNECT PARIS CB*1234
16|-12.30|CARTE 15/11 UBER *EATS PARIS CB*1234
17|-31.90|CARTE 16/11 ZARA RIVOLI CB*1234
17|-16.00|CARTE 16/11 UGC CINE CITE BERCY CB*1234
18|-29.99|CARTE 17/11 AMZN MKTP FR CB*1234
18|29.99|AVOIR CARTE 18/11 AMAZON EU
19|-44.80|CARTE 18/11 AUCHAN BAGNOLET CB*1234
19|-25.00|CARTE 18/11 DR MARTIN LUC PARIS CB*1234
20|-12.00|CARTE 19/11 SUMUP *CHEZ LILY PARIS CB*1234
20|-39.90|PRLV SEPA HARMONIE MUTUELLE
21|-17.30|CARTE 20/11 FRANPRIX 5512 PARIS CB*1234
21|-120.00|CHEQUE 0000123
22|-65.40|CARTE 21/11 LEROY MERLIN IVRY CB*1234
22|-9.80|CARTE 21/11 TABAC DE LA GARE CB*1234
23|-33.00|CARTE 22/11 COIFFURE NINA CB*1234
23|-21.45|CARTE 22/11 PAYPAL *VINTED CB*1234
24|-14.20|CARTE 23/11 DELIVEROO PARIS CB*1234
24|-55.10|CARTE 23/11 INTERMARCHE MONTREUIL CB*1234
25|-6.50|CARTE 24/11 RELAY GARE DE LYON CB*1234
25|-23.90|CARTE 24/11 NOCIBE PARIS CB*1234
26|-18.75|CARTE 25/11 GRIZZLI MARKET CB*1234
26|-11.99|PRLV SEPA DISNEY PLUS
27|-27.60|CARTE 26/11 CARREFOUR MARKET PARIS CB*1234
27|-42.00|PRLV SEPA GLOBALIA SERVICES 9981
28|2134.56|VIR SEPA RECU ACME INGENIERIE SAS SALAIRE NOVEMBRE
28|-13.00|CARTE 27/11 SUSHI SHOP PARIS CB*1234`;

test("base des commerçants : assez large, dans au moins dix langues, chaque rangement existe", () => {
  const n = Object.values(ENSEIGNES).join(",").split(",").filter((x) => x.trim()).length; assert.ok(n >= 600, `${n} enseignes`);
  for (const T of [ENSEIGNES, MOTS]) for (const c in T) assert.ok(CATEGORIES[c], c);
  for (const [c, mots] of Object.entries({ courses: ["BOULANGERIE X", "GROCERY X", "BÄCKEREI X", "SUPERMERCADO X", "PANETTERIA X", "PADARIA X", "BAKKERIJ X", "PIEKARNIA X", "MARKET EKMEK FIRIN", "ΣΟΥΠΕΡ ΜΑΡΚΕΤ", "СУПЕРМАРКЕТ", "超市", "سوبرماركت"], sante: ["PHARMACIE X", "PHARMACY X", "APOTHEKE X", "FARMACIA X", "APOTEKA X", "ECZANE X", "LÉKÁRNA X", "ΦΑΡΜΑΚΕΙΟ", "АПТЕКА", "药房", "صيدلية"] })) for (const m of mots) assert.equal(un(m).cat, c, m);
});

test("libellés nettoyés, avec les tournures des banques", () => {
  for (const [brut, propre] of [
    ["CARTE 12/12 CARREFOUR CITY 75011 PARIS CB*1234", "Carrefour City"], ["PAIEMENT PSC 1212 PARIS BOULANGERIE DUPAIN CARTE 1234", null], ["ACHAT CB LA CIVETTE 12.11.26", "La Civette"],
    ["PRLV SEPA EDF CLIENTS PARTICULIERS MANDAT 12", "Edf Clients Particuliers"], ["VIR SEPA RECU /DE ACME SAS /MOTIF SALAIRE /REF 12", "Acme"], ["CB PAYPAL *ETSY 4029357733", "Etsy"], ["VDP-TESCO STORES 5312", null], ["Salaire", "Salaire"], ["", ""],
  ]) { const x = nettoyer(brut); assert.ok(x === "" ? !brut : true); if (propre !== null) assert.equal(x, propre); assert.doesNotMatch(x, /\d{4}|CB\*|\*/); }
});

test("un mois français ordinaire : 60 opérations, quelques lignes à vérifier", () => {
  const R = classer(lire(NOVEMBRE), depart()), quoi = Object.fromEntries(R.map((o) => [o.libelle, o])), a = R.filter((o) => !o.sur);
  assert.equal(R.length, 60); assert.ok(a.length <= 6, a.map((o) => o.libelle).join("\n"));
  const v = (debut) => { const o = quoi[Object.keys(quoi).find((k) => k.includes(debut))]; return [o.genre, o.poste]; };
  assert.deepEqual(v("CARREFOUR CITY"), ["depense", "p0"]); assert.deepEqual(v("FONCIA"), ["charge", "Loyer"]); assert.deepEqual(v("TOTALENERGIES"), ["depense", "Essence"]); assert.deepEqual(v("EDF"), ["charge", "Électricité, gaz"]);
  assert.deepEqual(v("CAF DE PARIS"), ["revenu", "CAF"]); assert.deepEqual(v("CPAM"), ["remboursement", "p3"]); assert.deepEqual(v("SALAIRE"), ["revenu", "Salaire"]); assert.deepEqual(v("LIVRET A"), ["epargne", null]);
  assert.deepEqual(v("RETRAIT"), ["retrait", "Espèces"]); assert.deepEqual(v("AVOIR"), ["remboursement", "Achats en ligne"]);
  // Sans indice, jamais de poste inventé.
  for (const m of ["CHEZ LILY", "CHEQUE", "KARIM", "GLOBALIA"]) assert.equal(quoi[Object.keys(quoi).find((k) => k.includes(m))].sur, false, m);
});

test("rubrique de la banque, code commerçant, et lignes déjà dans le mois", () => {
  assert.equal(un("XYZW 12", -30, { categorie: "Alimentation" }).poste, "Courses"); assert.equal(un("XYZW 12", -30, { mcc: "5411" }).poste, "Courses"); assert.equal(un("XYZW", -30).sur, false);
  assert.equal(un("TESCO STORES 3297", -30, { categorie: "SHOPPING" }).poste, "Courses"); assert.equal(un("SALARY EXAMPLE LTD", 1900, { categorie: "Groceries" }).poste, "Salaire"); // une rubrique vague ou à contresens ne l'emporte pas
  const m = { charges: [{ id: "c1", nom: "Loyer", montant: E(700), etat: "avenir", compte: "a" }, { id: "c2", nom: "Prêt voiture", montant: E(212.3), etat: "avenir", compte: "a" }], revenus: [{ id: "r1", nom: "Ma paye", montant: E(2000), etat: null, compte: "a" }] };
  assert.deepEqual(["genre", "poste", "sur"].map((k) => un("PRLV FONCIA LOYER", -745, {}, m)[k]), ["charge", "c1", true]);
  assert.deepEqual(["genre", "poste", "sur"].map((k) => un("PRLV SEPA ZORGLUB 99", -212.3, {}, m)[k]), ["charge", "c2", true]); // même montant exact
  assert.equal(un("CARTE CARREFOUR", -212.3, {}, m).genre, "depense"); // un achat reconnu n'est pas une charge
  assert.equal(un("VIR ACME SAS SALAIRE NOVEMBRE", 2040, {}, m).poste, "r1");
  assert.equal(categorieDe("Restos", "depense"), "restaurant");
});

test("entre deux comptes à la maison : ni dépense ni revenu, et le mot épargne n'apparaît pas", () => {
  const ops = [...lire("05|-300|VIR SEPA COMPTE COMMUN", "a"), ...lire("06|300|VIR SEPA RECU DUPONT", "b")], R = classer(ops, { comptes: [{ id: "a", nom: "Perso" }, { id: "b", nom: "Commun" }] });
  assert.deepEqual(R.map((o) => o.genre), ["virement-interne", "virement-interne"]);
  assert.equal(un("VIR VERS TRADE REPUBLIC", -100, { compte: "a" }, { comptes: [{ id: "a", nom: "BNP Paribas" }, { id: "t", nom: "Trade Republic" }] }).genre, "virement-interne");
  for (const t of ["VIR LIVRET A", "VIR SEPA PEL", "VIR TRADE REPUBLIC"]) assert.doesNotMatch(un(t, -50).raison, /épargn|plac/i);
});

test("une correction s'applique au même commerçant et se retient ; d’une personne, on retient la réponse, jamais le nom", () => {
  const R = classer(lire("02|-12|CARTE 01/11 CHEZ LILY PARIS CB*1\n09|-15|CARTE 08/11 CHEZ LILY PARIS CB*1\n10|15|AVOIR CARTE CHEZ LILY\n11|-40|VIR INST VERS KARIM BENALI")), choix = { genre: "depense", poste: "p1", nom: "Restaurants" };
  assert.deepEqual(R.map((o) => o.sur), [false, false, true, false]);
  const C = corriger(R, R[0], choix); assert.deepEqual(C.slice(0, 2).map((o) => [o.poste, o.sur]), [["p1", true], ["p1", true]]); assert.equal(C[3].sur, false);
  const appris = assainir(JSON.parse(JSON.stringify(retenir({ marchands: {}, formats: {} }, R[0], choix)))); assert.deepEqual(Object.keys(appris.marchands), ["chez-lily"]);
  const x = un("CARTE 03/12 CHEZ LILY 2 CB*1", -9, {}, { appris, postes: depart().depenses }); assert.deepEqual([x.genre, x.poste, x.sur], ["depense", "p1", true]);
  assert.equal(R[3].apprenable, false); const proche = assainir(JSON.parse(JSON.stringify(retenir({ marchands: {}, formats: {} }, R[3], { genre: "virement-interne" })))); // une personne : la réponse est retenue, son nom jamais
  assert.doesNotMatch(JSON.stringify(proche), /karim|benali/i); assert.deepEqual(["genre", "sur"].map((k) => un("VIR INST VERS KARIM BENALI", -55, {}, { appris: proche })[k]), ["virement-interne", true]); assert.equal(un("VIR INST VERS NADIA FOURNIER", -55, {}, { appris: proche }).sur, false);
  assert.equal(un("CARTE CARREFOUR", -9, {}, { appris: { marchands: { carrefour: { genre: "depense", nom: "Resto du midi" } } } }).poste, "Resto du midi"); // la personne a toujours raison
});

test("ce qui revient chaque mois au même montant devient une charge", () => {
  const R = classer(lire("2026-09-05|-31.90|PRLV ZORGLUB CLUB 1\n2026-10-05|-31.90|PRLV ZORGLUB CLUB 2\n2026-11-05|-31.90|PRLV ZORGLUB CLUB 3\n2026-09-28|1900|VIR BIDULE SARL\n2026-10-28|1950|VIR BIDULE SARL"));
  assert.deepEqual(R.map((o) => [o.genre, o.sur]), [["charge", true], ["charge", true], ["charge", true], ["revenu", true], ["revenu", true]]); assert.equal(R[3].poste, "Salaire");
});

test("dépenses déjà notées : même montant, à trois jours près, une seule fois", () => {
  const op = (id, montant, date) => ({ id, montant, date, note: "" }), d = [{ id: "d", ops: [op("m1", 1250, "2026-11-03"), op("m2", 1250, "2026-11-10"), { ...op("s", 1250, "2026-11-03"), sig: "x" }] }];
  assert.deepEqual([...dejaNotees([{ id: "1", date: "2026-11-11", montant: -1250 }, { id: "2", date: "2026-11-04", montant: -1250 }, { id: "3", date: "2026-11-04", montant: -1250 }, { id: "4", date: "2026-11-20", montant: -999 }], d)], [["1", "m2"], ["2", "m1"]]);
  assert.ok(soldeDuMois([{ date: "2026-10-30" }, { date: "2026-11-02" }], "2026-11")); assert.ok(!soldeDuMois([{ date: "2026-10-30" }], "2026-11")); assert.ok(!soldeDuMois([], "2026-11"));
});

test("le solde d'un fichier suit le mois rempli", () => {
  const ops = lire("2026-10-30|-10|A\n2026-11-02|-20|B\n2026-12-03|-30|C"), f = { ops, soldeFin: E(1000), dateSolde: "2026-12-03" };
  assert.equal(soldePour(f, "2026-12", { aujourdhui: "2026-12-04" }).solde, E(1000)); assert.equal(soldePour(f, "2026-11", { aujourdhui: "2026-12-04" }).solde, E(1030)); assert.equal(soldePour(f, "2026-10", { aujourdhui: "2026-12-04" }).solde, E(1050));
  assert.equal(soldePour(f, "2027-03", { aujourdhui: "2026-12-04" }), null); assert.equal(soldePour(f, "2026-11", { verifie: false, aujourdhui: "2026-12-04" }), null);
});

test("premier usage : un relevé remplit tout le mois, et le reste tombe juste", () => {
  const m0 = depart(), ops = classer(lire(NOVEMBRE), m0).map((o) => ({ ...o, compte: "a" })), copie = structuredClone(m0);
  const { mois: m } = remplir(m0, { releves: [{ compte: "a", ops, solde: E(1200), date: "2026-11-28" }], aujourdhui: "2026-11-28" });
  assert.deepEqual(m0, copie); // rien n'est écrit sans validation
  assert.equal(m.comptes[0].solde, E(1200)); for (const e of ["comptes", "charges", "depenses", "revenus"]) assert.equal(manquePour(e, m), "", e);
  // Chaque euro sorti est dans une charge ou un poste, une seule fois ; les virements à soi n'y sont pas.
  const sortie = -total(ops.filter((o) => o.montant < 0 && o.genre !== "epargne").map((o) => o.montant)), rendu = total(ops.filter((o) => o.genre === "remboursement").map((o) => o.montant));
  const aPart = total(m.revenus.filter((r) => r.nom === "Remboursement").map((r) => r.montant));
  assert.equal(total(m.charges.map((c) => c.montant)) + total(tout(m).map((o) => o.montant)), sortie - rendu + aPart);
  assert.equal(m.revenus.find((r) => r.nom === "Salaire").montant, E(2134.56)); assert.ok(!m.revenus.some((r) => /sant|cpam/i.test(r.nom))); assert.equal(m.versements.length, 0);
  // Tout est déjà dans le solde : ce qu'il reste ne bouge que des budgets encore à dépenser.
  const b = bilan(m); assert.equal(b.fin, E(1200) - total(m.depenses.map((d) => Math.max(0, d.budget - total(d.ops.map((o) => o.montant))))));
  assert.ok(tout(m).find((o) => o.note === "Cheque" || o.note === "Chèque"));
});

test("deux fois le même fichier : rien ne double, même dans un autre format", () => {
  const m0 = depart(), ops = classer(lire(NOVEMBRE), m0), une = remplir(m0, { releves: [{ compte: "a", ops, solde: E(1200), date: "2026-11-28" }], aujourdhui: JOUR }).mois;
  const encore = lire(NOVEMBRE), vus = dejaImportees(une, encore, "a"); assert.equal(vus.size, 60);
  const deux = remplir(une, { releves: [{ compte: "a", ops: classer(encore, une).map((o) => ({ ...o, deja: vus.has(o.id) })), solde: E(1200), date: "2026-11-28" }], aujourdhui: JOUR }).mois;
  assert.deepEqual([deux.charges, deux.revenus, deux.depenses], [une.charges, une.revenus, une.depenses]);
  assert.equal(dejaImportees(une, signer(encore.map((o) => ({ ...o, libelle: o.libelle.toLowerCase() + " x" }))), "a").size, 60);
  assert.equal(dejaImportees(une, lire("29|-18.60|CARTE 28/11 SUPER U"), "a").size, 0); // une vraie nouvelle dépense passe
  assert.equal(new Set(lire("02|-1.5|CAFE\n02|-1.5|CAFE").map((o) => o.sig)).size, 2);
});

test("une dépense notée à la main puis retrouvée n'est pas doublée", () => {
  const m0 = depart(); m0.depenses[0] = { ...m0.depenses[0], budget: E(300), ops: [{ id: "n1", montant: E(34.27), note: "courses", date: "2026-11-01" }, { id: "n2", montant: E(5), note: "pain", date: "2026-11-30" }] };
  const ops = classer(lire("02|-34.27|CARTE 01/11 CARREFOUR CITY CB*1\n03|-10|CARTE 02/11 LIDL CB*1"), m0), paires = dejaNotees(ops, m0.depenses);
  const { mois: m } = remplir(m0, { releves: [{ compte: "a", ops, paires, solde: E(500), date: "2026-11-03" }], aujourdhui: JOUR }), L = m.depenses[0].ops;
  assert.deepEqual(L.map((o) => [o.montant, !!o.inclus]), [[E(34.27), true], [E(5), false], [E(10), true]]); assert.equal(L[0].note, "courses"); assert.equal(dejaImportees(m, lire("02|-34.27|CARTE 01/11 CARREFOUR CITY CB*1"), "a").size, 1);
  assert.equal(m.depenses[0].budget, E(300)); // un budget déjà choisi ne bouge pas
});

test("mois déjà rempli : la charge attendue est cochée au vrai montant, le nouveau compte rejoint le poste", () => {
  const m0 = depart({ comptes: [{ id: "a", nom: "BNP", solde: E(900) }, { id: "b", nom: "Trade Republic", solde: E(100) }], charges: [{ id: "c1", nom: "Électricité", montant: E(80), etat: "avenir", compte: "a" }, { id: "c2", nom: "Loyer", montant: E(700), etat: "avenir", compte: "a" }], revenus: [{ id: "r1", nom: "Salaire", montant: E(2000), etat: null, compte: "a" }], etapes: { charges: 1, depenses: 1, revenus: 1, comptes: 1 }, genere: 1 });
  m0.depenses[0].budget = E(400);
  const ops = classer(lire("05|-89.90|PRLV EDF\n06|-50|CARTE LIDL\n28|2100|VIR ACME SAS SALAIRE", "b"), m0), { mois: m } = remplir(m0, { releves: [{ compte: "b", ops, solde: null, date: null }], aujourdhui: JOUR });
  assert.deepEqual(m.charges.map((c) => [c.id, c.montant, c.etat, c.compte]), [["c1", E(89.9), "passe", "b"], ["c2", E(700), "avenir", "a"]]); assert.deepEqual([m.revenus[0].montant, m.revenus[0].etat, m.revenus[0].compte], [E(2100), "passe", "b"]);
  const d = m.depenses[0]; assert.deepEqual([comptesDe(d), partsDe(d), d.ops[0].compte, d.budget], [["a", "b"], { a: E(400), b: 0 }, "b", E(400)]);
  const b = bilan(m); assert.equal(total(b.parCompte.map((c) => c.fin)), b.fin);
  // Un deuxième relevé du même mois s'ajoute à la charge déjà réglée.
  const o2 = classer(lire("20|-40|PRLV EDF REGUL", "b2"), m), n = remplir(m, { releves: [{ compte: "b", ops: o2, solde: null }], aujourdhui: JOUR }).mois; assert.equal(n.charges[0].montant, E(129.9));
});

test("remboursement : diminue le poste s'il a dépensé autant, sinon rentrée à part", () => {
  const f = (t) => { const m0 = depart(); return remplir(m0, { releves: [{ compte: "a", ops: classer(lire(t), m0), solde: E(100), date: "2026-11-28" }], aujourdhui: JOUR }).mois; };
  const m = f("02|-60|CARTE AMAZON EU\n09|25|AVOIR CARTE AMAZON EU"); assert.equal(total(tout(m).map((o) => o.montant)), E(35)); assert.equal(m.revenus.length, 0);
  const n = f("09|25|AVOIR CARTE AMAZON EU"); assert.deepEqual(n.revenus.map((r) => [r.nom, r.montant, r.unefois]), [["Remboursement", E(25), true]]);
});

test("un relevé de plusieurs mois : le mois courant reçoit ce qui n'est pas encore passé et des budgets déduits", () => {
  const t = ["09", "10"].map((k) => `2026-${k}-01|-3|FRAIS TENUE DE COMPTE\n2026-${k}-05|-700|PRLV LOYER FONCIA\n2026-${k}-15|-40|PRLV SEPA MAIF\n2026-${k}-10|-100|CARTE LIDL\n2026-${k}-12|-103|CARTE LIDL\n2026-${k}-29|2000|VIR ACME SAS SALAIRE\n2026-${k}-30|-1|CARTE LIDL`).join("\n") + "\n2026-11-05|-700|PRLV LOYER FONCIA\n2026-11-07|-30|CARTE LIDL";
  const m0 = depart(), r = remplir(m0, { releves: [{ compte: "a", ops: classer(lire(t), m0), solde: E(900), date: "2026-11-07" }], aujourdhui: "2026-11-08" }), m = r.mois;
  assert.deepEqual(m.charges.map((c) => [c.nom, c.etat]).sort(), [["Assurance MAIF", "avenir"], ["Frais bancaires", "avenir"], ["Loyer", "inclus"]].sort()); assert.deepEqual(m.revenus.map((x) => [x.nom, x.etat]), [["Salaire", "avenir"]]);
  assert.equal(m.depenses[0].budget, E(205)); assert.equal(total(m.depenses[0].ops.map((o) => o.montant)), E(30));
  const sans = remplir(m0, { releves: [{ compte: "a", ops: classer(lire(t), m0), solde: E(900), date: "2026-11-07" }], aujourdhui: "2026-11-08", refus: new Set(r.prevues.filter((p) => p.ligne.nom === "Assurance MAIF").map((p) => p.ligne.id)) }); assert.ok(!sans.mois.charges.some((c) => c.nom === "Assurance MAIF"));
});

test("un relevé peut remplir un mois qui n'existait pas", () => {
  const nov = depart({ charges: [{ id: "c1", nom: "Loyer", montant: E(700), etat: "inclus", compte: "a" }, { id: "c2", nom: "Salle", montant: E(30), etat: "inclus", compte: "a" }] }); nov.depenses[0].budget = E(300);
  const m0 = moisNeuf({ "2026-11": nov }, "2026-03"); assert.equal(m0.cle, "2026-03");
  const { mois: m } = remplir(m0, { releves: [{ compte: "a", ops: classer(lire("2026-03-05|-690|PRLV LOYER FONCIA\n2026-03-07|-30|CARTE LIDL"), m0), solde: E(50), date: "2026-03-31" }], aujourdhui: JOUR });
  assert.deepEqual(m.charges.map((c) => [c.id, c.montant, c.etat]), [["c1", E(690), "inclus"]]); assert.ok(!("importe" in m)); assert.equal(bilan(m, { fini: true }).fin, E(50));
  assert.equal(moisNeuf({}, "2026-03").depenses.length, 0);
});

test("au hasard : importer ne crée ni ne perd un centime, avec ou sans solde", () => {
  let g = 7; const h = (n) => (g = (g * 48271) % 2147483647) % n, noms = ["CARTE LIDL", "CARTE ZORGL", "PRLV EDF", "PRLV BIDULE", "VIR SEPA KARIM BENALI", "RETRAIT DAB", "CHEQUE 12", "CARTE AMAZON", "VIR LIVRET A"], plus = ["VIR ACME SAS SALAIRE", "AVOIR CARTE AMAZON", "VIR KARIM BENALI", "VIR CPAM"];
  for (let k = 0; k < 150; k++) {
    const m0 = depart({ comptes: [{ id: "a", nom: "A1", solde: E(h(2000)) }, { id: "b", nom: "B1", solde: E(h(2000)) }], charges: [{ id: "c1", nom: "Électricité", montant: E(80), etat: ["avenir", "passe", "inclus"][h(3)], compte: "ab"[h(2)] }], genere: 1, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 } }); m0.depenses.forEach((d) => { d.budget = E(h(300)); });
    const ops = classer(signer(Array.from({ length: 3 + h(25) }, (_, i) => { const p = h(4) === 0; return { id: `z${k}-${i}`, date: `2026-11-${String(1 + h(28)).padStart(2, "0")}`, montant: (p ? 1 : -1) * (100 + h(20000)), libelle: (p ? plus : noms)[h(p ? plus.length : noms.length)], compte: "b" }; })), m0);
    const net = total(ops.filter((o) => o.sur ? !["epargne", "virement-interne", "a-ignorer"].includes(o.genre) : true).map((o) => o.montant));
    const flux = (m) => total(m.revenus.map((r) => r.montant)) - total(m.charges.filter((c) => c.id !== "c1").map((c) => c.montant)) - total(tout(m).map((o) => o.montant)), touche = ops.filter((o) => o.poste === "c1" && o.sur);
    for (const solde of [null, E(777)]) {
      const m = remplir(m0, { releves: [{ compte: "b", ops, solde, date: solde === null ? null : "2026-11-28" }], aujourdhui: JOUR }).mois, b = bilan(m), c1 = m.charges.find((c) => c.id === "c1");
      assert.equal(flux(m) - (touche.length ? c1.montant : 0), net); assert.equal(total(b.parCompte.map((c) => c.fin)), b.fin);
      if (solde !== null) { assert.equal(m.comptes[1].solde, E(777)); assert.ok(tout(m).every((o) => o.inclus)); } else { const ph = nouvellePhoto(m, { a: m.comptes[0].solde, b: E(777) }); assert.ok(tout(ph).every((o) => o.inclus)); }
    }
  }
});

test("cinq mille opérations se rangent vite", () => {
  const L = lire(NOVEMBRE), ops = Array.from({ length: 5000 }, (_, i) => ({ ...L[i % 60], id: `k${i}`, compte: "a" })), t = performance.now(); classer(signer(ops), depart()); assert.ok(performance.now() - t < 4000, `${Math.round(performance.now() - t)} ms`);
});

test("les noms bizarres ne cassent rien", () => { for (const t of ["", "   ", "<img src=x onerror=1>", "__proto__", "constructor", "💸💸", "1234", "CB*", "/DE /MOTIF", "a".repeat(5000)]) for (const m of [-5, 5, 0]) { const o = un(t, m); assert.ok(o.nom.length <= 60 && o.genre); assert.match(o.cle, /^[\w.:-]{1,64}$/); } });

test("règles générales : forme de société, « & », assureur et son objet, amendes et timbres", () => {
  const m = { depenses: [["c", "Courses"], ["t", "Transport"], ["v", "Vêtements"], ["b", "Beauté"], ["a", "Autres dépenses"]].map(([id, nom]) => ({ id, nom, budget: 0, ops: [] })), charges: [], revenus: [], comptes: [{ id: "k", nom: "Compte courant" }] };
  const un = (libelle, plus = {}) => classer([{ id: "x", date: "2026-11-15", montant: -4200, libelle, ...plus }], { postes: plus.postes ?? m.depenses, charges: plus.charges ?? [], comptes: m.comptes })[0];
  const place = (l, p) => { const r = un(l, p); return [r.genre, r.poste, r.sur]; };
  // Le mot seul et le nom d'une société ne disent pas la même chose.
  assert.deepEqual(place("METRO ETS 2233"), ["depense", "c", true]); assert.deepEqual(place("CB METRO SAS LILLE"), ["depense", "c", true]);
  assert.deepEqual(place("CB METRO PARIS 12/11"), ["depense", "t", true]);
  assert.deepEqual(place("TIM SPA"), ["charge", "Téléphone", true]); assert.deepEqual(place("CB SPA DES LYS"), ["depense", "b", true]);
  assert.equal(un("CB ROSSINI SPA").sur, false); // institut ou société italienne : on demande
  for (const l of ["MARKS&SPENCER", "MARKS & SPENCER", "CB MARKS AND SPENCER", "MARKS ET SPENCER", "MARKS SPENCER PARIS"]) assert.deepEqual(place(l), ["depense", "v", true], l);
  for (const l of ["PRLV SWISSLIFE PREVOYANCE SANTE", "PRLV SEPA AXA COMPLEMENTAIRE SANTE", "PRLV SEPA MAIF SANTE"]) assert.deepEqual(place(l), ["charge", "Mutuelle", true], l);
  assert.deepEqual(place("PRLV SEPA MAIF AUTO"), ["charge", "Assurance auto", true]); assert.deepEqual(place("PRLV SEPA AXA HABITATION"), ["charge", "Assurance logement", true]); assert.deepEqual(place("PRLV SEPA MAIF"), ["charge", "Assurance", true]);
  for (const l of ["CB TIMBRE FISCAL DEMATERIALISE", "CB AMENDE.GOUV 12/11/26", "CB ANTAI PARIS"]) assert.deepEqual(place(l), ["charge", "Impôts", true], l);
  // Une amende n'est pas l'impôt du mois, et ne revient pas le mois d'après.
  const impot = [{ id: "i", nom: "Impôts", montant: 9000, compte: "k", etat: "avenir" }]; assert.notEqual(un("CB AMENDE.GOUV", { charges: impot }).poste, "i"); assert.equal(un("PRLV DGFIP IMPOT", { charges: impot }).poste, "i");
  const apres = appliquerReleve({ ...moisVide("2026-11"), comptes: m.comptes }, { ops: [un("CB AMENDE.GOUV"), { ...un("PRLV DGFIP IMPOT"), id: "y" }], compte: "k" });
  assert.deepEqual(apres.charges.map((c) => !!c.unefois), [true, false]);
  // « Platba kartou » : le mot carte l'emporte dans le type donné par la banque.
  assert.equal(un("ALBERT", { type: "Platba kartou" }).nature, "carte"); assert.equal(un("ALBERT", { type: "Platba" }).nature, "virement");
});

test("un virement vers son livret ne garde pas le nom de la personne", () => {
  const r = un("VIR SEPA LIVRET A MME FICTIVE ZOE EPARGNE", -150); assert.equal(r.genre, "epargne"); assert.equal(r.nom, "Livret A");
});

test("un loyer prélevé deux fois : les deux sorties comptent, une seule ligne, et le mois prochain n'en attend qu'un", async () => {
  const L = (...j) => signer(j.map((d, i) => ({ id: `o${d}${i}`, date: `2026-11-${d}`, montant: -78000, libelle: "PRLV SEPA AGENCE EXEMPLE LOYER 11/2026" }))), { moisSuivant } = await import("../app/js/calculs/budget.js"), importer = (m, ...j) => appliquerReleve(m, { ops: classer(L(...j), m), compte: "a", solde: E(500), date: "2026-11-20" });
  for (const charges of [[], [{ id: "loy", nom: "Loyer", montant: 78000, compte: "a", jour: 5 }]]) {
    const m = importer({ ...depart(), charges }, "05", "12"); assert.deepEqual(m.charges.map((x) => [x.montant, x.habituel, x.fois]), [[156000, 78000, 2]]); const s = moisSuivant(m, "2026-12"); assert.deepEqual(s.charges.map((x) => [x.montant, x.fois ?? null]), [[78000, null]]); assert.equal(s.charges[0].deux, true);
  }
  let m = importer(depart(), "05"); m = importer(m, "12"); assert.deepEqual(m.charges.map((x) => [x.montant, x.fois]), [[156000, 2]], "lu dans deux relevés, pareil");
  const chaque = importer({ ...depart(), charges: [{ id: "loy", nom: "Loyer", montant: 78000, compte: "a", deux: true }] }, "05", "12"); assert.deepEqual(chaque.charges.map((x) => [x.montant, x.habituel ?? null, x.fois ?? null]), [[156000, null, null]], "déjà deux fois le mois d’avant : c’est une habitude");
  const quatre = importer(depart(), "02", "09", "16", "19"); assert.deepEqual(quatre.charges.map((x) => [x.montant, x.fois ?? null]), [[312000, null]], "une cantine à la semaine n’est pas une erreur");
});
