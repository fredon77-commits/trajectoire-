// Défauts trouvés par les testeurs (partie patrimoine). Chaque test échouait avant la correction.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mesurer, enMode, synthese, pourcents, partsTexte, quantite, existant, pocheDe, classeDuNom, destination, cocherLigne, cleSupport } from "../app/js/calculs/patrimoine.js";
import { constats } from "../app/js/calculs/constats.js";
import { profil, repartir, adapter, completer, ajuster, ecart, fraisLigne, moinsCheres, ciblesDuPlan, TYPES, QUESTIONS } from "../app/js/calculs/repartition.js";
import { borner, effort, creditsConnus, credit } from "../app/js/calculs/simulations.js";
import { PLATEFORMES } from "../app/js/contenu/plateformes.js";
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
test("D4 : la crypto n'est pas une épargne de secours", () => {
  const actifs = [{ id: "b", classe: "bitcoin", quantite: 1, prix: 8000000 }, { id: "l", classe: "livret-a", valeur: 100000 }, { id: "t", classe: "compte-a-terme", valeur: 500000 }], c = constats({ personnes: [], actifs }, { depensesMois: 100000 })[0];
  assert.equal(synthese(actifs).disponible, 100000); assert.deepEqual([c.regle, c.ton], ["secours", "alerte"]);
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

// --- profil ----------------------------------------------------------------------------------------
const tous = (f) => { const total = QUESTIONS.reduce((t, q) => t * q.r.length, 1); for (let n = 0; n < total; n++) { let k = n; const rep = {}; for (const q of QUESTIONS) { rep[q.id] = q.r[k % q.r.length][1]; k = Math.floor(k / q.r.length); } f(rep, profil(rep)); } };
test("D2 : une réponse prudente plafonne le profil, « Offensif » est réservé à qui accepte les deux secousses", () => {
  tous((r, p) => {
    if (r.choix === 0) assert.ok(p.niveau <= 2, "+20 € sûrs"); if (r.choix === 1 || r.chute === 1 || r.savoir === 0) assert.ok(p.niveau <= 3); if (r.savoir === 1) assert.ok(p.niveau <= 4);
    if (p.niveau === 5) assert.ok(r.chute === 4 && r.choix === 4);
    assert.equal(p.court, r.but === 0); assert.equal(new Set(p.freins).size, p.freins.length);
  });
  const sansPeur = Object.fromEntries(QUESTIONS.map((q) => [q.id, 4])); assert.equal(profil({ ...sansPeur, choix: 0 }).niveau, 2); assert.ok(profil({ ...sansPeur, choix: 0 }).freins.length); assert.equal(profil({ ...sansPeur, choix: 3 }).niveau, 4);
});

// --- répartition selon l'existant ---------------------------------------------------------------------
const P = (niveau, o = {}) => ({ niveau, secours: false, dettes: false, court: false, ...o });
const X = (actifs, depensesMois = 0, personnes = [{ id: "a", nom: "Lou" }]) => existant(actifs, { depensesMois, personnes });
test("argent utile dans moins de 2 ans : tout reste disponible, rien en assurance vie", () => {
  assert.deepEqual(repartir(50000, P(1, { court: true })).map((l) => [l.id, l.montant]), [["livret", 50000]]);
});
test("T6 : livrets pleins, on n'y renvoie rien ; un seul plein, on nomme l'autre", () => {
  const plein = X([{ classe: "livret-a", valeur: 2295000 }, { classe: "ldds", valeur: 1200000 }]), L = repartir(100000, P(3), plein);
  assert.ok(!L.some((l) => l.id === "livret")); assert.equal(somme(L, (l) => l.montant), 100000); assert.ok(adapter(P(3), plein).notes.length);
  const un = repartir(100000, P(3), X([{ classe: "livret-a", valeur: 2300000 }])).find((l) => l.id === "livret"); assert.equal(un.support, "LDDS"); assert.equal(un.classe, "ldds");
  const deux = repartir(100000, P(3), X([{ classe: "livret-a", valeur: 2300000, qui: "a" }], 0, [{ id: "a", nom: "Lou" }, { id: "b", nom: "Sam" }, { id: "c", nom: "Commun", commun: true }])).find((l) => l.id === "livret"); assert.equal(deux.support, "Livret A de Sam");
});
test("T6 : un livret presque plein ne reçoit que la place qui reste", () => {
  const L = poids(repartir(100000, P(1), X([{ classe: "livret-a", valeur: 2295000 }, { classe: "ldds", valeur: 1200000 - 5000 }]))); assert.equal(L.livret, 5000); assert.equal(L.euros, 95000);
  const court = poids(repartir(100000, P(1, { court: true }), X([{ classe: "livret-a", valeur: 2295000 }, { classe: "ldds", valeur: 1200000 }]))); assert.deepEqual(court, { euros: 100000 });
});
test("T6 : épargne de secours déjà là, on ne la refait pas", () => {
  const x = X([{ classe: "livret-a", valeur: 800000 }], 100000); assert.equal(Math.floor(x.secours), 8);
  assert.ok(!repartir(100000, P(3, { secours: true }), x).some((l) => l.id === "livret")); assert.ok(adapter(P(3), x).notes.some((n) => /8 mois/.test(n)));
  assert.equal(repartir(100000, P(3, { secours: true }), X([{ classe: "livret-a", valeur: 80000 }], 100000))[0].id, "livret", "moins d'un mois : elle passe en premier");
});
test("T6 : 74 % d'immobilier hors résidence principale, pas de SCPI en plus, et on dit pourquoi", () => {
  const x = X([{ classe: "locatif", valeur: 7400000 }, { classe: "etf", valeur: 2600000 }, { classe: "residence", valeur: 90000000 }]);
  proche(x.parts.scpi, 74, 1e-9); const L = repartir(100000, P(3), x); assert.ok(!L.some((l) => l.id === "scpi")); assert.ok(adapter(P(3), x).notes.some((n) => /immobilier/i.test(n) && /74/.test(n)));
  assert.ok(repartir(100000, P(3), X([{ classe: "residence", valeur: 90000000 }, { classe: "etf", valeur: 100000 }, { classe: "livret-a", valeur: 200000 }])).some((l) => l.id === "scpi"), "la résidence principale ne compte pas");
});
test("la part libérée ne va jamais vers plus risqué, et le total tombe toujours juste", () => {
  const classes = ["livret-a", "ldds", "etf", "scpi", "locatif", "residence", "or", "bitcoin", "fonds-euros", "obligations"];
  for (let k = 0; k < 800; k++) {
    const x = X(Array.from({ length: alea(6) }, () => ({ classe: classes[alea(classes.length)], valeur: alea(4000000) })), alea(3) * 90000), p = P(1 + alea(5), { secours: !alea(2), dettes: !alea(4), court: !alea(6) }), montant = 100 + alea(300000), L = repartir(montant, p, x);
    assert.equal(somme(L, (l) => l.montant), montant); if (L.length > 1) assert.ok(L.every((l) => l.montant >= 1000));
    const A = adapter(p, x).poids; proche(somme(Object.values(A)), 100, 1e-9); for (const c of ["monde", "emergents", "or", "crypto", "scpi"]) assert.ok((A[c] || 0) <= (TYPES[p.niveau][c] || 0) + 1e-9, `${c} : ${A[c]} pour le niveau ${p.niveau}`);
  }
});
test("un crédit qui pèse passe avant les placements risqués", () => {
  const L = repartir(100000, P(2, { dettes: true }), X([{ classe: "credit-conso", valeur: 300000 }])); assert.equal(L[0].id, "dette"); assert.equal(L[0].montant, 50000);
  assert.equal(poids(repartir(100000, P(2, { dettes: true }), X([{ classe: "credit-conso", valeur: 20000 }]))).dette, 20000, "jamais plus que ce qui reste dû");
  assert.ok(!repartir(100000, P(2)).some((l) => l.id === "dette"));
});
test("D12 : une petite somme ne donne pas de lignes à 1 ou 2 €, et rien n'est perdu en revenant en arrière", () => {
  const p = { montant: 110000, lignes: repartir(110000, P(3)).map((l) => ({ ...l })) }, petit = ajuster({ ...p, montant: 1500 });
  assert.equal(ecart(petit), 0); for (const l of petit.lignes) assert.ok(l.montant === 0 || l.montant >= 1000, `${l.montant}`); assert.equal(petit.lignes.length, p.lignes.length);
  const retour = ajuster({ ...petit, montant: 110000 }); assert.equal(ecart(retour), 0); assert.deepEqual(retour.lignes.map((l) => l.montant), p.lignes.map((l) => l.montant));
  assert.equal(ecart(ajuster({ ...p, montant: 0 })), 0);
});
test("refaire le plan avec un versement déjà fait : on complète, on ne recommence pas", () => {
  const faits = [{ id: "z", poche: "monde", montant: 44000, fait: true }], L = completer(110000, P(3), faits);
  assert.equal(somme(L, (l) => l.montant), 66000); assert.ok(!L.some((l) => l.id === "monde"), "la part d'ETF est déjà versée"); assert.deepEqual(completer(40000, P(3), faits), []);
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
  E.puiser = false; cocherLigne(E, m, l, { cible: "la", id: idn }); assert.equal(E.actifs.at(-1).valeur, 200000); assert.equal(synthese(E.actifs).net, avant + 10000);
});
test("rembourser un crédit coché fait baisser la dette, et décocher la remet", () => {
  const E = { actifs: [{ id: "d", classe: "credit-conso", nom: "Crédit conso", valeur: 6000 }], cibles: {}, majAuto: true }, l = L1({ poche: "dette", nom: "Remboursement", classe: null, enveloppe: "autre", montant: 10000 }), m = mois();
  const d = destination(l, E.actifs, {}); assert.equal(d.cible, "d"); cocherLigne(E, m, l, { cible: "d", id: idn }); assert.equal(E.actifs[0].valeur, 0); cocherLigne(E, m, l, { id: idn }); assert.equal(E.actifs[0].valeur, 6000);
  const vide = { actifs: [], cibles: {}, majAuto: true }; cocherLigne(vide, m, l, { cible: null, id: idn }); assert.deepEqual(vide.actifs, [], "pas de dette connue : rien n'est inventé"); assert.equal(m.versements.length, 1);
});
test("les cibles gardées résistent au nettoyage d'une sauvegarde", () => { assert.match(cleSupport("Livret A, LDDS ou LEP « été » <b>"), /^[\w.:-]{1,64}$/); assert.match(cleSupport("…"), /^[\w.:-]{1,64}$/); });

// --- frais ----------------------------------------------------------------------------------------------
const pf = (id) => PLATEFORMES.find((x) => x.id === id);
test("T7 : les nombres calculés à 100 € par mois redonnent le coutAn déjà sourcé", () => {
  for (const p of PLATEFORMES.filter((x) => x.coutAn !== null)) { const env = p.enveloppes[0]; proche(fraisLigne(p, { enveloppe: env, classe: "etf", montant: 10000 }).premiere, p.coutAn, 0.06); }
});
test("T7 : frais au montant réel, 0,99 € sur 30 € font 3,3 %", () => {
  const f = fraisLigne(pf("bourse-direct"), { enveloppe: "pea", classe: "action", montant: 3000 }); assert.equal(f.achat, 0.99); proche(f.part, 3.3, 1e-9); assert.equal(f.cher, true); assert.equal(f.regrouper, true);
  const etf = fraisLigne(pf("bourse-direct"), { enveloppe: "pea", classe: "etf", montant: 3000 }); assert.equal(etf.achat, 0); assert.equal(etf.sinon, 0.99); assert.equal(etf.cher, false);
  const btc = fraisLigne(pf("bitstack"), { enveloppe: "crypto", classe: "bitcoin", montant: 5000 }); proche(btc.part, 1.5, 1e-9); assert.equal(btc.regrouper, false); proche(fraisLigne(pf("saxo"), { enveloppe: "pea", classe: "action", montant: 3000 }).achat, 0.15, 1e-9);
  assert.equal(fraisLigne(pf("trade-republic"), { enveloppe: "crypto", classe: "bitcoin", montant: 5000 }), null, "tarif crypto non sourcé : à vérifier");
});
test("T7 : une gestion déléguée n'est pas proposée pour un support choisi soi-même", () => {
  for (const classe of ["scpi", "fonds-euros"]) assert.notEqual(moinsCheres(PLATEFORMES, { enveloppe: "assurance-vie", classe, montant: 1000000 })[0].id, "yomoni", classe);
});
test("T7 : le classement suit le montant de la ligne, tarifs inconnus à la fin", () => {
  const ordre = (o) => moinsCheres(PLATEFORMES, o).map((x) => x.id); assert.equal(ordre({ enveloppe: "pea", classe: "etf", montant: 10000 })[0], "bourse-direct");
  const c = ordre({ enveloppe: "crypto", classe: "bitcoin", montant: 5000 }); assert.equal(c[0], "bitpanda"); assert.equal(c.at(-1), "trade-republic"); assert.equal(c.length, 6);
  const or = ordre({ enveloppe: "cto", classe: "or-papier", montant: 5500 }); assert.notEqual(or[0], "bourse-direct", "0,99 € sur 55 €, ce n'est pas le moins cher");
  for (const e of ["pea", "cto", "assurance-vie", "per", "crypto", "crowdfunding", "scpi", "metaux"]) for (const montant of [100, 3000, 10000, 5000000]) { const L = moinsCheres(PLATEFORMES, { enveloppe: e, classe: null, montant }), F = L.map((p) => fraisLigne(p, { enveloppe: e, classe: null, montant })?.premiere ?? null), n = F.filter((x) => x !== null); assert.deepEqual(n, [...n].sort((a, b) => a - b), e); assert.ok(F.slice(n.length).every((x) => x === null)); }
});
test("T7 : aucun texte de PEA pour une crypto, et les textes par usage sont propres", () => {
  for (const p of PLATEFORMES) for (const [e, s] of Object.entries(p.selon || {})) { assert.ok(p.enveloppes.includes(e), `${p.id} ${e}`); assert.ok(s.length > 20 && !/['—–]|\d[%€]|\d\.\d/.test(s), s); }
  for (const p of PLATEFORMES.filter((x) => x.enveloppes.includes("crypto"))) assert.ok(!/PEA|ETF/.test(p.selon?.crypto ?? p.attention), p.id);
  for (const p of PLATEFORMES) for (const c of p.calcul || []) assert.ok(c.env.every((e) => p.enveloppes.includes(e)), p.id);
});

// --- rééquilibrer --------------------------------------------------------------------------------------------
test("T5 : le rééquilibrage part du plan validé (or retiré, bitcoin ajouté)", () => {
  const plan = { valide: true, lignes: [{ nom: "ETF Monde", poche: "monde", enveloppe: "pea", montant: 60000 }, { nom: "Fonds en euros", poche: "euros", enveloppe: "assurance-vie", montant: 30000 }, { nom: "Bitcoin", enveloppe: "crypto", montant: 10000 }, { nom: "Mon PER", enveloppe: "per", montant: 5000 }] };
  const c = ciblesDuPlan(plan); assert.deepEqual(c.cibles, { monde: 60, euros: 30, crypto: 10 }); assert.equal(c.hors, 5000); assert.equal(ciblesDuPlan(null), null); assert.equal(ciblesDuPlan({ lignes: [] }), null);
  assert.equal(pocheDe("assurance-vie"), null); assert.equal(pocheDe("etf", "ETF Marchés Émergents"), "emergents"); assert.equal(pocheDe("residence"), null);
});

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

test("D16 : le nombre de types annoncé vient de la liste", () => { assert.equal(CLASSES.filter((c) => !c.dette).length, 80); assert.equal(CLASSES.filter((c) => c.dette).length, 9); });
