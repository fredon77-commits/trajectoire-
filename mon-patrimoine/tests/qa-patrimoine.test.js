// Défauts trouvés par les testeurs (partie patrimoine). Chaque test échouait avant la correction.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mesurer, enMode, synthese, pourcents, partsTexte, quantite, existant, pocheDe, classeDuNom, destination, cocherLigne, cleSupport } from "../app/js/calculs/patrimoine.js";
import { ajuster, ecart } from "../app/js/calculs/repartition.js";
import { borner, effort, creditsConnus, credit } from "../app/js/calculs/simulations.js";
import { CLASSES } from "../app/js/contenu/classes.js";

const proche = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} au lieu de ${b}`);
const somme = (L, f = (x) => x) => L.reduce((t, x) => t + f(x), 0);
const poids = (L) => Object.fromEntries(L.map((l) => [l.id, l.montant]));
let g = 7; const alea = (n) => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g % n; };

// --- mesure des lignes --------------------------------------------------------------------------
test("D7 : une crypto à 0,00000349 € garde son prix et sa valeur", () => {
  const x = mesurer({ classe: "altcoin", quantite: 12000000, prix: 0.000349, prixAchat: 0.0002 });
  assert.equal(x.valeur, 4188); assert.equal(x.cout, 2400); assert.equal(x.gain, 1788);
});
test("D11 : la fiche mesure le mode affiché, pas l'autre", () => {
  const a = { classe: "etf", quantite: 10, prix: 5000, prixAchat: 4000, valeur: 70000, cout: 60000 };
  assert.equal(mesurer(enMode(a, "valeur")).valeur, 70000); assert.equal(mesurer(enMode(a, "quantite")).valeur, 50000); assert.equal(mesurer(enMode({ ...a, prix: null, prixAchat: null }, "quantite")).valeur, 0);
});
test("prix actuel et prix d'achat facultatifs : on compte au prix d'achat, sans inventer de plus-value", () => {
  const x = mesurer({ classe: "etf", quantite: 10, prix: null, prixAchat: 4000 }); assert.equal(x.valeur, 40000); assert.equal(x.gain, null); assert.equal(x.sansPrix, true);
  assert.equal(mesurer({ classe: "etf", quantite: 10, prix: null, prixAchat: null }).valeur, 0); assert.equal(mesurer({ classe: "etf", quantite: 10, prix: 5000 }).sansPrix, false);
});
test("D4 : la crypto ne compte pas dans l'argent disponible tout de suite", () => {
  const actifs = [{ id: "b", classe: "bitcoin", quantite: 1, prix: 8000000 }, { id: "l", classe: "livret-a", valeur: 100000 }, { id: "t", classe: "compte-a-terme", valeur: 500000 }];
  assert.equal(synthese(actifs).disponible, 100000);
});
test("D14 : les pourcentages font 100, et une petite part n'est pas « 0 % »", () => {
  assert.deepEqual(pourcents([1, 1, 1]), [34, 33, 33]);
  for (let k = 0; k < 400; k++) { const L = Array.from({ length: 1 + alea(8) }, () => 1 + alea(100000)); assert.equal(somme(pourcents(L)), 100, L.join()); }
  assert.deepEqual(partsTexte([99700, 300]), ["> 99\u00a0%", "< 1\u00a0%"]); assert.deepEqual(partsTexte([50, 50, 0]), ["50\u00a0%", "50\u00a0%", "0\u00a0%"]); assert.deepEqual(partsTexte([5]), ["100\u00a0%"]); assert.deepEqual(pourcents([]), []);
  assert.equal(somme(pourcents([30, 30], 100)), 60, "un total plus grand que la somme est respecté");
});
test("T8 : une quantité de crypto se lit jusqu'à 8 décimales, jamais en 1e-7", () => {
  assert.equal(quantite(0.12345678), "0,12345678"); assert.equal(quantite(1e-7), "0,0000001"); assert.equal(quantite(42.7185433167), "42,71854332"); assert.equal(quantite(1500), "1500"); assert.equal(quantite(null), "");
});

// --- ce que la personne a déjà ---------------------------------------------------------------------
const X = (actifs, personnes = [{ id: "a", nom: "Lou" }]) => existant(actifs, { personnes });
test("T6 : épargne de secours et part d'immobilier, la résidence principale à part", () => {
  proche(X([{ classe: "locatif", valeur: 7400000 }, { classe: "etf", valeur: 2600000 }, { classe: "residence", valeur: 90000000 }]).parts.scpi, 74, 1e-9);
});
test("D12 : une petite somme garde les proportions que la personne a choisies, sans favoriser aucune ligne, et rien n'est perdu en revenant en arrière", () => {
  const p = { montant: 110000, lignes: [["a", 30000], ["b", 40000], ["c", 22000], ["d", 18000]].map(([id, montant]) => ({ id, nom: id, montant, poids: montant / 1000 })) }, petit = ajuster({ ...p, montant: 1500 });
  assert.equal(ecart(petit), 0); for (const [i, l] of petit.lignes.entries()) assert.ok(l.montant > 0 && Math.abs(l.montant - (p.lignes[i].montant * 1500) / 110000) <= 100, `${l.montant}`); assert.equal(petit.lignes.length, p.lignes.length);
  const retour = ajuster({ ...petit, montant: 110000 }); assert.equal(ecart(retour), 0); assert.deepEqual(retour.lignes.map((l) => l.montant), p.lignes.map((l) => l.montant));
  assert.equal(ecart(ajuster({ ...p, montant: 0 })), 0);
});

// --- cocher un versement ---------------------------------------------------------------------------------
const monde = () => ({ actifs: [{ id: "la", classe: "livret-a", nom: "Mon livret", valeur: 100000 }, { id: "e1", classe: "etf", nom: "Amundi World", quantite: 10, prix: 5000, prixAchat: 4000, enveloppe: "pea" }, { id: "e2", classe: "etf", nom: "S&P 500", valeur: 50000, cout: 40000, enveloppe: "cto" }], cibles: {}, majAuto: true });
const mois = () => ({ versements: [] }), idn = () => "neuf" + alea(1e6);
const L1 = (o) => ({ id: "v1", poche: "monde", nom: "ETF Monde", classe: "etf", enveloppe: "pea", montant: 10000, fait: false, actif: null, ...o });
test("T2 : plusieurs lignes du même type, on demande laquelle ; la dernière choisie est retenue ; pas de doublon", () => {
  const E = monde(), m = mois(), l = L1(); const d = destination(l, E.actifs, E.cibles);
  assert.equal(d.demander, true); assert.deepEqual(d.choix.map((a) => a.id).sort(), ["e1", "e2"]);
  cocherLigne(E, m, l, { cible: "e1", id: idn }); assert.equal(E.actifs.length, 3); assert.equal(E.actifs[1].quantite, 12); assert.equal(E.actifs[1].prixAchat, 50000 / 12); assert.equal(m.versements[0].montant, 10000);
  const d2 = destination(L1({ id: "v2" }), E.actifs, E.cibles); assert.equal(d2.demander, false); assert.equal(d2.cible, "e1");
  cocherLigne(E, m, l, { id: idn }); assert.deepEqual(E.actifs, monde().actifs, "décocher remet exactement comme avant"); assert.deepEqual(m.versements, []); assert.equal(destination(L1(), E.actifs, E.cibles).demander, true, "après avoir décoché, on peut choisir une autre ligne");
});
test("T2 : même nom, une seule ligne : pas de question ; aucune ligne du même type : création", () => {
  const E = monde(); E.actifs[1].nom = "etf monde "; assert.deepEqual([destination(L1(), E.actifs, {}).demander, destination(L1(), E.actifs, {}).cible], [false, "e1"]);
  const l = L1({ poche: "crypto", nom: "Bitcoin ou Ethereum", classe: "bitcoin", enveloppe: "crypto" }), m = mois(); assert.deepEqual([destination(l, E.actifs, {}).demander, destination(l, E.actifs, {}).cible], [false, null]);
  cocherLigne(E, m, l, { cible: null, id: idn }); const n = E.actifs.at(-1); assert.equal(n.classe, "bitcoin"); assert.equal(n.nom, "Bitcoin"); assert.equal(n.valeur, 10000); cocherLigne(E, m, l, { id: idn }); assert.equal(E.actifs.length, 3);
});
test("support renommé « LEP » : il ne part plus sur le Livret A", () => {
  const E = monde(), l = L1({ poche: "livret", nom: "LEP", classe: "livret-a", enveloppe: "livret" }), d = destination(l, E.actifs, {}); assert.equal(d.demander, true); assert.equal(d.conseil, null, "la proposition de départ est une nouvelle ligne");
  cocherLigne(E, mois(), l, { cible: null, id: idn }); assert.equal(E.actifs.at(-1).classe, "lep"); assert.equal(E.actifs[0].valeur, 100000);
  for (const [n, c] of [["LEP", "lep"], ["LDDS de Sam", "ldds"], ["Livret A", "livret-a"], ["Livret A, LDDS ou LEP", null], ["ETF obligations d’État zone euro", "obligations"], ["Fonds en euros", "fonds-euros"], ["SCPI diversifiée", "scpi"], ["Bitcoin ou Ethereum", null], ["Ethereum", "ethereum"], ["Truc", null], ["ETF Monde", "etf"], ["Action Total", "action"], ["ETF Actions monde", "etf"]]) assert.equal(classeDuNom(n), c, n);
});
test("argent compté deux fois : le versement quitte le compte courant du patrimoine, et y revient si on décoche", () => {
  const E = monde(); E.actifs.push({ id: "cc", classe: "compte-courant", nom: "Compte courant", valeur: 200000 }); const avant = synthese(E.actifs).net, l = L1({ poche: "livret", nom: "Livret A", enveloppe: "livret" }), m = mois();
  cocherLigne(E, m, l, { cible: "la", id: idn }); assert.equal(synthese(E.actifs).net, avant); assert.equal(E.actifs.at(-1).valeur, 190000); cocherLigne(E, m, l, { id: idn }); assert.equal(E.actifs.at(-1).valeur, 200000); assert.equal(E.actifs[0].valeur, 100000);
  const avecMois = { ...mois(), comptes: [{ id: "m1", nom: "Compte courant", solde: 200000 }] }; cocherLigne(E, avecMois, l, { cible: "la", id: idn }); assert.equal(E.actifs.at(-1).valeur, 200000, "le mois a ses soldes : c’est lui qui retire l’argent, une seule fois");
});
test("rembourser un crédit coché fait baisser la dette, et décocher la remet", () => {
  const E = { actifs: [{ id: "d", classe: "credit-conso", nom: "Crédit conso", valeur: 6000 }], cibles: {}, majAuto: true }, l = L1({ poche: "dette", nom: "Remboursement", classe: null, enveloppe: "autre", montant: 10000 }), m = mois();
  const d = destination(l, E.actifs, {}); assert.equal(d.cible, "d"); cocherLigne(E, m, l, { cible: "d", id: idn }); assert.equal(E.actifs[0].valeur, 0); cocherLigne(E, m, l, { id: idn }); assert.equal(E.actifs[0].valeur, 6000);
  const vide = { actifs: [], cibles: {}, majAuto: true }; cocherLigne(vide, m, l, { cible: null, id: idn }); assert.deepEqual(vide.actifs, [], "pas de dette connue : rien n'est inventé"); assert.equal(m.versements.length, 1);
});
test("les cibles gardées résistent au nettoyage d'une sauvegarde", () => { assert.match(cleSupport("Livret A, LDDS ou LEP « été » <b>"), /^[\w.:-]{1,64}$/); assert.match(cleSupport("…"), /^[\w.:-]{1,64}$/); });

// --- simulateurs ------------------------------------------------------------------------------------------------
test("D9 : une valeur hors limite est ramenée, et on dit laquelle", () => {
  assert.deepEqual(borner(60, { min: 1, max: 40, unite: "ans" }), { v: 40, limite: "40\u00a0ans au plus" }); assert.deepEqual(borner(3000, { min: 0, max: 1e8, unite: "€" }), { v: 3000, limite: "" }); assert.equal(borner(0, { min: 1, max: 40, unite: "ans" }).limite, "1\u00a0an au moins"); assert.equal(borner(55, { min: 0, max: 30, unite: "%" }).v, 30);
});
test("T1 : le taux d'effort compte les crédits déjà là, et la coche verte s'arrête à 35 %", () => {
  const n = credit({ montant: 200000, annees: 20, taux: 3.5, assurance: 0.3 }).mensualite, e = effort({ mensualite: n, revenus: 3900, credits: 655 });
  proche(e.seul, 31.02, 0.01); proche(e.total, 47.82, 0.01); assert.equal(e.ton, "rouge"); proche(e.reste, 3900 - 655 - n, 1e-9);
  assert.equal(effort({ mensualite: 1000, revenus: 3900 }).ton, "ok"); assert.equal(effort({ mensualite: 1500, revenus: 3900 }).ton, "alerte"); assert.equal(effort({ mensualite: 1500, revenus: 0 }), null); assert.equal(effort({ mensualite: 1365, revenus: 3900 }).ton, "ok", "35 % pile");
});
test("T1 : les crédits viennent du patrimoine, sinon des charges, sans compter deux fois le même", () => {
  const actifs = [{ id: "i", classe: "credit-immo", nom: "Appart", valeur: 9000000, mensualite: 65500 }, { id: "s", classe: "credit-conso", nom: "Conso", valeur: 300000 }], charges = [{ id: "1", nom: "Crédit immobilier", montant: 65500 }, { id: "2", nom: "Crédit auto", montant: 14500 }, { id: "3", nom: "Loyer", montant: 70000 }, { id: "4", nom: "Électricité", montant: 5000 }, { id: "5", nom: "Prêt conso", montant: 9000 }];
  const c = creditsConnus(actifs, charges); assert.deepEqual(c.credits.map((x) => [x.id, x.montant]), [["i", 65500], ["2", 14500], ["5", 9000]]); assert.deepEqual(c.loyers.map((x) => x.id), ["3"]); assert.deepEqual(c.inconnus, []);
  assert.deepEqual(creditsConnus(actifs, []).inconnus, ["Conso"]); assert.deepEqual(creditsConnus([], charges).credits.map((x) => x.id), ["1", "2", "5"]);
});

test("D16 : le nombre de types annoncé vient de la liste", () => { assert.equal(CLASSES.filter((c) => !c.dette).length, 81); assert.equal(CLASSES.filter((c) => c.dette).length, 9); });
