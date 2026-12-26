// Semaine 2, lot 8 : placements, titres, espèces chez le courtier, PEA. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { monde } from "./pepite-aide.js";
import { fil } from "./pepite-fil.js";

const Etat = await import("../app/js/etat.js"), { demanderPlan } = await import("../app/js/services/cerveau.js"), { placementsDits } = await import("../app/js/pepite/semaine2-8.js");
const a = (id, classe, nom, o) => ({ id, classe, nom, valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...o });
/** Un portefeuille inventé : deux compte-titres, un PEA, de la crypto, une assurance vie, un logement. */
function titres(parcours = "patrimoine", plus = []) {
  monde("riche", parcours);
  Etat.E.actifs = [
    a("ap", "action", "Apple", { quantite: 10, prix: 23000, prixAchat: 17000, enveloppe: "cto" }), a("e1", "especes-titres", "Espèces en attente", { valeur: 200000, enveloppe: "cto" }),
    a("nv", "action", "Nvidia", { quantite: 17, prix: 17840, prixAchat: 13255, enveloppe: "cto", plateforme: "Trade Republic" }), a("e2", "especes-titres", "Espèces en attente", { valeur: 90000, enveloppe: "cto", plateforme: "Trade Republic" }),
    a("et", "etf", "ETF Monde", { quantite: 10, prix: 50000, prixAchat: 40000, enveloppe: "pea" }), a("bt", "bitcoin", "Bitcoin", { quantite: 0.05, prix: 6000000, prixAchat: 5000000, enveloppe: "crypto" }),
    a("fe", "fonds-euros", "Fonds euros", { valeur: 4500000, enveloppe: "assurance-vie" }), a("rp", "residence", "Résidence principale", { valeur: 21000000, cout: 18000000 }), a("la", "livret-a", "Livret A", { valeur: 300000 }), ...plus,
  ];
  return Etat.E;
}
const ligne = (id) => Etat.E.actifs.find((x) => x.id === id), poche = (id) => ligne(id).valeur, mois = () => { const m = Etat.E.mois[Etat.E.courant]; return JSON.stringify([m.versements, m.revenus, m.depenses, m.charges]); };
/** Chaque phrase dans un monde neuf, sans rien écrire. */
const dites = async (L) => { for (const [q, t] of L) { titres(); const av = JSON.stringify(Etat.E.actifs); assert.match(await fil().parle(q), t, q); assert.equal(JSON.stringify(Etat.E.actifs), av, `rien d'écrit : ${q}`); } };
const muette = (L) => { titres(); for (const q of L) assert.equal(placementsDits(q, Etat.E), null, q); };

test("T7-2 : payé avec l'argent du compte-titres, dit après la question", async () => {
  for (const r of ["mon compte-titres", "sur mon compte titres", "depuis mon compte-titres", "cto", "avec le cash du compte titres", "le conte titre", "largent de mon compte titres", "les espèces en attente", "chez mon courtier"]) {
    titres(); const f = fil(), av = mois(); assert.match(await f.parle("j'ai acheté 4 apple à 228 € l'une"), /payé depuis où/); assert.match(await f.parle(r), /\[noté\] Achat noté : Apple, 4 pour 912 €/, r); assert.equal(poche("e1"), 108800, r); assert.equal(mois(), av, r);
  }
  for (const r of ["mon compte courant", "la banque"]) { titres(); const f = fil(); await f.parle("j'ai acheté 4 apple à 228 € l'une"); assert.match(await f.parle(r), /Achat noté/, r); assert.equal(poche("e1"), 200000, r); }
  titres(); let f = fil(); await f.parle("j'ai acheté 4 apple à 228 € l'une"); assert.match(await f.parle("pas mon compte-titres"), /payé depuis où/); assert.equal(ligne("ap").quantite, 10);
  titres(); f = fil(); await f.parle("j'ai acheté 4 apple à 228 € l'une"); assert.match(await f.parle("mon pea"), /payé depuis où/); assert.equal(ligne("ap").quantite, 10);
});
test("T7-2 : payé avec l'argent du compte-titres, dit dans la phrase", async () => {
  for (const q of ["j'ai acheté 4 apple à 228 € l'une avec l'argent de mon compte-titres", "j'ai acheté 4 apple à 228 € l'une depuis mon compte-titres", "j'ai acheté 4 apple à 228 € l'une, payées depuis mon compte titres", "j'ai acheté 4 apple à 228 € l'une avec les espèces en attente", "j'ai acheté 4 apple à 228 € l'une avec le cash de mon cto", "hier jai acheté 4 apple a 228 lune avec largent de mon compte titres", "achat de 4 apple à 228 € l'une depuis mon compte-titres"]) { titres(); const av = mois(); assert.match(await fil().parle(q), /\[noté\] Achat noté : Apple, 4 pour 912 €/, q); assert.equal(poche("e1"), 108800, q); assert.equal(mois(), av, q); }
  titres(); await fil().parle("j'ai acheté 2 nvidia à 180 € l'une avec l'argent de trade republic"); assert.equal(poche("e2"), 54000); assert.equal(poche("e1"), 200000);
  for (const q of ["j'ai acheté du pain à 2 € avec ma carte trade republic", "je pense acheter 4 apple avec l'argent de mon compte-titres", "mon frère a acheté 4 apple à 228 € avec l'argent de son compte-titres", "j'ai acheté 4 apple avec l'argent de mon compte-titres ?"]) { titres(); await fil().parle(q); assert.equal(poche("e1"), 200000, q); assert.equal(ligne("ap").quantite, 10, q); }
});
test("T7-R84 : le courtier cité ne fait pas de l'achat un bout de la ligne qui porte son nom", async () => {
  const vieux = () => { titres("patrimoine", []); Etat.E.actifs = Etat.E.actifs.filter((x) => x.id !== "e2"); Object.assign(ligne("nv"), { nom: "Nvidia trade republic", plateforme: "" }); };
  for (const [q, nom, n] of [["j'ai acheté 20 actions microsoft à 380 € l'une le 12 mars 2025 sur mon compte titres trade republic", "Microsoft", 20], ["le 12 mars 2025 j'ai pris 8 actions asml à 640 € l'une sur trade republic", "ASML", 8], ["acheté 3 lvmh 610 euros l'action sur trade republic", "LVMH", 3], ["j ai achete 6 airbus a 145 euros chacune sur trade republic", "Airbus", 6]]) {
    vieux(); assert.match(await fil().parle(q), /Achat noté/, q); const x = Etat.E.actifs.find((y) => y.nom === nom); assert.deepEqual([x?.quantite, x?.enveloppe, x?.plateforme, ligne("nv").quantite], [n, "cto", "Trade Republic", 17], q);
  }
  for (const q of ["j'ai acheté un vélo à 200 € chez decathlon", "je veux acheter 10 airbus sur trade republic", "quelles actions acheter sur trade republic ?"]) { vieux(); const n = Etat.E.actifs.length; await fil().parle(q); assert.deepEqual([Etat.E.actifs.length, ligne("nv").quantite], [n, 17], q); }
  vieux(); await fil().parle("j'ai vendu 2 nvidia à 175 € l'une"); assert.equal(ligne("nv").quantite, 15);
});
test("T7-6 : ce que valent les placements, sans le logement", async () => {
  await dites([["combien valent mes placements ?", /^Tes placements valent 61 232,80 €, sur 7 lignes\. C’est sans compter ton épargne et ton logement/], ["combien vale mes placements", /61 232,80 €/], ["mes placements valent combien ?", /61 232,80 €/], ["cb valent mes placemens", /61 232,80 €/], ["valeur de mes placements", /61 232,80 €/], ["combien vaut mon patrimoine ?", /Ton patrimoine net est de 275 090,80 €/]]);
  muette(["quels placements choisir ?", "combien valent les placements de mon frère ?", "où placer 1000 euros ?", "mes placements ont gagné combien ?", "c'est quoi un placement ?"]);
});
test("T7-10 : si je vends la moitié, avec ou sans le nom", async () => {
  await dites([["si je vends la moitié de nvidia je touche combien ?", /^La moitié de « Nvidia », c’est 8,5 parts, soit 1 516,40 € au dernier prix noté[\s\S]*122,37 € d’impôt[\s\S]*pas un conseil/], ["si jvends la moitie de mes nvidia ça fait combien", /1 516,40 €/], ["si je vends 5 nvidia je récupère combien", /892 €/], ["si je vends la moitié ?", /La moitié de quelle ligne \?/], ["si je vends 40 nvidia je touche combien ?", /Tu as 17 parts/i]]);
  titres(); const f = fil(); await f.parle("combien je gagne sur nvidia ?");
  for (const [q, t] of [["et si je vends la moitié ?", /^La moitié de « Nvidia »/], ["et un tiers ?", /un tiers|Un tiers/i], ["et si jen vends 5", /892 €/], ["et si je vends tout ?", /3 032,80 €/]]) assert.match(await f.parle(q), t, q);
  assert.equal(ligne("nv").quantite, 17);
  muette(["est-ce que je dois vendre nvidia ?", "je veux vendre la moitié de mes meubles", "si je vends ma voiture je touche combien ?", "j'ai vendu la moitié de mes nvidia à 180", "quand vendre bitcoin ?"]);
});
test("T7-11 : les plus grosses lignes, et combien on a investi", async () => {
  await dites([["mon plus gros placement ?", /^Ton plus gros placement : Fonds euros, 45 000 €/], ["ma plus grosse position", /Fonds euros, 45 000 €/], ["cest quoi mes 3 plus gros placements", /^Tes 3 plus gros placements[\s\S]*Fonds euros[\s\S]*ETF Monde/], ["quelle est ma plus grosse ligne ?", /Fonds euros/], ["combien j'ai investi en tout ?", /^Tu as investi 10 453,35 €/]]);
  muette(["quel est le meilleur placement ?", "quel est le plus gros placement des français ?", "ma plus grosse dépense ?", "combien je dois investir par mois ?", "où investir ?"]);
});
test("T7-12 : les espèces en attente chez le courtier", async () => {
  await dites([["j'ai combien d'espèces en attente ?", /^Tu as 2 900 € d’espèces en attente :[\s\S]*Compte-titres : 2 000 €[\s\S]*Trade Republic : 900 €/], ["mes especes en atente", /2 900 €/], ["combien de cash j'ai chez mon courtier", /2 900 €/], ["combien j'ai en attente chez trade republic", /Trade Republic, tu as 900 €/], ["j'ai du cash sur mon cto ?", /2 900 €/], ["c'est quoi les espèces en attente ?", /^C’est l’argent resté chez ton courtier/]]);
  muette(["j'ai combien sur mes comptes ?", "j'ai 50 € en liquide", "que faire de mes espèces en attente ?", "combien je peux dépenser ?", "paiement en attente"]);
});
test("les espèces en attente dites ou sorties : la bonne poche, jamais le compte courant", async () => {
  titres(); let f = fil(), av = mois(); await f.parle("mes espèces en attente chez trade republic sont à 950 €"); if (f.attend()) await f.parle("oui"); assert.equal(poche("e2"), 95000); assert.equal(mois(), av);
  titres(); assert.match(await fil().parle("j'ai 500 € en attente sur mon compte-titres"), /Sur quel portefeuille/); assert.match(await fil().parle("j'ai 120 € de cash sur mon pea"), /Espèces en attente : 120 €/);
  titres(); f = fil(); assert.match(await f.parle("j'ai retiré 300 € de mon compte-titres"), /Les espèces de quel portefeuille/); f.toucher("Compte-titres Trade Republic"); assert.deepEqual([poche("e1"), poche("e2")], [200000, 60000]);
  titres(); av = JSON.stringify(Etat.E.mois[Etat.E.courant].depenses); assert.match(await fil().parle("j'ai retiré 300 € de trade republic sur mon compte courant"), /Retrait noté : Espèces en attente, 300 €/); assert.equal(JSON.stringify(Etat.E.mois[Etat.E.courant].depenses), av);
  muette(["j'ai sorti 100 euros de mon livret A", "j'ai retiré 50 euros au distributeur", "j'ai 500 € en espèces", "j'ai viré 200 € à mon frère", "j'ai mis 50 € d'essence avec ma carte trade republic"]);
});
test("T7-13 : combien vaut une ligne, le logement, une part", async () => {
  await dites([["combien vaut nvidia ?", /^Nvidia : 3 032,80 €, plus-value de 779,45 €/], ["combien vaut ma résidence principale ?", /^Résidence principale : 210 000 €/], ["combien vaut ma maison ?", /210 000 €/], ["cb vaut mon appart", /210 000 €/], ["quelle est la valeur de mon etf ?", /5 000 €/], ["combien valent mes apple", /2 300 €/], ["combien vaut l'action apple", /une part « Apple » vaut 230 €/], ["combien vaut mon livret a ?", /3 000 €/]]);
  muette(["combien vaut 100 dollars en euros", "combien vaut une maison ?", "combien vaut mon vélo ?", "combien vaut mon patrimoine ?", "combien coûte un crédit ?"]);
  monde("riche", "patrimoine"); assert.match(await fil().parle("combien vaut ma maison ?"), /Je ne vois pas ce logement/);
});
test("T7-15 : l'impôt d'un retrait du PEA, avec ce que la personne a noté", async () => {
  titres(); let f = fil(); assert.match(await f.parle("si je retire 2000 de mon pea je paye combien d'impôt ?"), /il me manque sa date d’ouverture et le total/);
  assert.match(await f.parle("mon pea est ouvert depuis le 6 avril 2020, j'ai versé 4 000 dessus"), /PEA/); if (f.attend()) await f.parle("oui");
  for (const [q, t] of [["si je retire 2000 de mon pea je paye combien d'impôt ?", /compte environ 74,40 € d’impôt[\s\S]*400 € de gain/], ["et si je retire 3000 ?", /111,60 €/], ["combien d'impots si je sors 1000 euros du pea", /37,20 €/], ["je retire 2000 du pea, ça me coute combien en impots", /74,40 €/], ["si je retire tout de mon pea il me reste combien ?", /4 814 €/], ["si je retire 200000 de mon pea combien d'impot", /tu ne peux pas en sortir/]]) assert.match(await f.parle(q), t, q);
  assert.equal(ligne("et").quantite, 10);
  muette(["je peux retirer 2000 de mon pea ?", "j'ai retiré 200 euros de mon pea", "comment sont imposés les retraits du pea ?", "combien d'impôt je paye ?", "si je retire 2000 de mon livret a il reste combien ?"]);
});
test("T7-16 : « depuis le 1er janvier », la période est celle de l'année", async () => {
  for (const [q, id] of [["combien mes placements ont pris depuis le 1er janvier ?"], ["combien mon pea a gagné depuis le début de l'année ?"], ["combien nvidia a pris depuis janvier", "nv"], ["mes placements ont fait combien depuis le premier janvier"], ["performance de mes placements depuis début janvier"], ["combien mes cryptos ont pris depuis le 1er janvier ?"]]) { titres(); const x = (await demanderPlan(q, {})).actions[0]; assert.deepEqual([x?.nom, x?.args.quoi, x?.args.periode], ["lire", "gain", "an"], q); if (id) assert.equal(x.args.id, id, q); }
  muette(["combien j'ai dépensé depuis le 1er janvier ?", "mon loyer a augmenté depuis janvier", "combien j'ai épargné depuis le 1er janvier ?", "ça a pris combien de temps ?", "mon salaire a pris 3 % depuis janvier"]);
});
test("T7-22 : « nvidia 178,40 la part », c'est son prix", async () => {
  for (const [q, id, prix] of [["nvidia 179,40 la part", "nv", 17940], ["apple 229 la part", "ap", 22900], ["nvidia 181 € l'action", "nv", 18100], ["action apple 230,5 euros la part", "ap", 23050], ["nvidia à 180 la part", "nv", 18000], ["bitcoin 77000 l'unité", "bt", 7700000], ["apple 231 € par action", "ap", 23100], ["mon etf 510 la part", "et", 51000]]) { titres(); const n = ligne(id).quantite, av = mois(), f = fil(); await f.parle(q); if (f.attend()) await f.parle("oui"); assert.deepEqual([ligne(id).prix, ligne(id).quantite, mois()], [prix, n, av], q); }
  muette(["baguette 1,20 la pièce", "3 nvidia à 178 la part", "j'ai acheté 3 nvidia à 178 la part", "airbus 145 la part", "restaurant 25 € la part"]);
});
test("T7-23 : les frais d'un achat ou d'une vente vont sur la ligne", async () => {
  for (const [q, id] of [["ajoute 10 € de frais sur ma vente de nvidia", "e2"], ["note 10 € de frais de courtage sur nvidia", "e2"], ["rajoute 10 euros de frais sur nvidia", "e2"], ["frais de 10 € sur mon achat apple", "e1"], ["10 euros de frais pour apple", "e1"], ["note 10 € de commission sur apple", "e1"], ["j'ai oublié 10 € de frais sur apple", "e1"]]) { titres(); const v = poche(id), av = mois(); assert.match(await fil().parle(q), /\[noté\] Frais notés : (?:Nvidia|Apple), 10 €/, q); assert.equal(poche(id), v - 1000, q); assert.equal(mois(), av, q); }
  titres(); assert.match(await fil().parle("ajoute 12 € de dividende sur apple"), /Dividende noté : Apple, 12 €/);
  muette(["j'ai payé 20 euros de frais de dossier", "10 euros de frais bancaires", "5 € de frais de livraison sur ma commande", "combien de frais sur nvidia ?", "mon prêt a 300 € de frais"]);
});
test("T9-13 : « et en pourcentage ? » après un gain", async () => {
  for (const q of ["et en pourcentage ?", "ça fait combien en % ?", "et en pourcent", "en %", "c'est quoi en pourcentage", "et en pourcentages stp"]) { titres(); const f = fil(); await f.parle("j'ai gagné combien avec mon etf"); assert.match(await f.parle(q), /^ETF Monde : \+25 % depuis l’achat\.$/, q); }
  titres(); const f = fil(); await f.parle("combien je gagne sur nvidia ?"); await f.parle("et en pourcentage ?"); assert.match(await f.parle("et en euros ?"), /plus-value de 779,45 €/);
  for (const q of ["et en pourcentage ?", "en %"]) { titres(); assert.doesNotMatch(await fil().parle(q), /depuis l’achat/, q); }
});
test("ailleurs que dans « Mon patrimoine », rien ne change", () => {
  for (const p of ["budget", "epargne"]) { titres(p); for (const q of ["combien valent mes placements ?", "si je vends la moitié de nvidia je touche combien ?", "mes espèces en attente", "combien vaut nvidia ?", "ajoute 10 € de frais sur nvidia", "j'ai acheté 4 apple à 228 € l'une avec l'argent de mon compte-titres"]) assert.equal(placementsDits(q, Etat.E), null, `${p} : ${q}`); }
});
