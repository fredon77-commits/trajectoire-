// Chaque événement et tout ce qu'il entraîne, chiffres refaits à la main. Noms, banques et montants inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { simuler, comparer, impotTitres } from "../app/js/calculs/effets.js";
import { etatDe, clePortefeuille } from "../app/js/calculs/mouvements.js";
import { synthese, photographier } from "../app/js/calculs/patrimoine.js";
import { moisVide, ajouterSuite, changerSuite, arreterSuite, moisSuivant, bilan } from "../app/js/calculs/budget.js";
import { positions, bouclier } from "../app/js/calculs/performance.js";

const JOUR = "2026-12-24"; let n = 0; const o = () => ({ jour: JOUR, id: () => `t${n++}` }), copie = (x) => JSON.parse(JSON.stringify(x));
const action = (x = {}) => ({ id: "alpha", classe: "action", nom: "Société Alpha", quantite: 2, prix: 15000, prixAchat: 10000, valeur: null, cout: null, enveloppe: "cto", plateforme: "Courtier A", depuis: "2026-02-01", maj: JOUR, ...x });
const compte = (x = {}) => ({ id: "cc", classe: "compte-courant", nom: "Compte courant", valeur: 90000, maj: "2026-12-20", plateforme: "Banque A", ...x });
const livret = (x = {}) => ({ id: "la", classe: "livret-a", nom: "Livret A", valeur: 280000, maj: "2026-12-01", plateforme: "Banque A", ...x });
const mois = (x = {}) => ({ ...moisVide("2026-12"), genere: "2026-12-02T08:00:00Z", matelas: 20000, comptes: [{ id: "m1", nom: "Compte courant", personne: "p1", solde: 90000, soldeLe: "2026-12-20" }], charges: [{ id: "loyer", nom: "Loyer", montant: 45000, etat: "avenir", compte: "m1" }], revenus: [{ id: "sal", nom: "Salaire", montant: 180000, etat: "inclus", compte: "m1" }], depenses: [{ id: "cou", nom: "Courses", budget: 12500, ops: [], compte: "m1" }], ...x }); // fin de mois 325 €, matelas 200 €, épargne proposée 125 €
const E = (actifs, x = {}) => ({ parcours: "patrimoine", personnes: [{ id: "p1", nom: "Alex" }], reglages: {}, mois: {}, courant: null, actifs, histo: [], ...x });
const ok = (e, g, oo = o()) => { const avant = JSON.stringify(e), s = simuler(e, g, oo); assert.equal(JSON.stringify(e), avant, "simuler ne change rien"); assert.ok(s.ok, JSON.stringify([s.manque, s.refus])); s.appliquer(e); return s; };
const ligne = (s, cle, i = 0) => s.lignes.filter((l) => l.cle === cle)[i], va = (s, cle, avant, apres, i = 0) => { const l = ligne(s, cle, i); assert.ok(l, `ligne ${cle} absente : ${s.lignes.map((x) => x.cle)}`); assert.deepEqual([l.avant, l.apres], [avant, apres], cle); }, net = (e) => synthese(e.actifs).net, trouver = (e, id) => e.actifs.find((a) => a.id === id);

test("1. « j'ai vendu 30 € d'Alpha » en compte-titres : tout suit, et le patrimoine net ne bouge pas", () => {
  const e = E([action(), compte()]), s = ok(e, { type: "vente", actif: "alpha", montant: 3000 });
  assert.deepEqual([s.operation.q, s.operation.prix, s.operation.montant, s.operation.gain, s.operation.prixDu], [0.2, 15000, 3000, 1000, JOUR]);
  va(s, "quantite", 2, 1.8); va(s, "encaisse", 0, 1000); va(s, "bouclier", 0, 15); va(s, "argent", null, 3000); va(s, "impot", 0, 314); va(s, "net", 120000, 120000); va(s, "valeur", 30000, 27000); va(s, "gain", 10000, 9000);
  assert.deepEqual(s.lignes.slice(0, 5).map((l) => l.cle), ["quantite", "encaisse", "bouclier", "argent", "impot"]); assert.equal(ligne(s, "impot").estime, true); assert.match(ligne(s, "argent").nom, /Courtier A/); assert.deepEqual(s.suppose, ["argent"]);
  assert.equal(net(e), 120000); const x = e.actifs.find((a) => a.classe === "especes-titres"); assert.deepEqual([x.valeur, x.enveloppe, x.plateforme], [3000, "cto", "Courtier A"]); assert.equal(trouver(e, "cc").valeur, 90000);
  const t = ok(e, { type: "vente", actif: "alpha", quantite: 0.1, prix: 15000 }); va(t, "argent", 3000, 4500); assert.equal(e.actifs.length, 3, "une seule ligne d'espèces");
});
test("1. vendre à perte : la perte se retire des gains de l'année, l'impôt ne passe jamais sous zéro", () => {
  const e = E([action(), compte()]), s = ok(e, { type: "vente", actif: "alpha", quantite: 0.5, prix: 8000 }); va(s, "encaisse", 0, -1000); assert.equal(ligne(s, "encaisse").nom, "Perte encaissée"); va(s, "impot", 0, 0); assert.match(ligne(s, "impot").note, /10 suivantes/);
  const f = E([action(), action({ id: "beta", nom: "Société Bêta", prixAchat: 20000 }), compte()]); ok(f, { type: "vente", actif: "alpha", part: 0.5 }); assert.equal(impotTitres(f, 2026, "p1").impot, 1570); const t = ok(f, { type: "vente", actif: "beta", part: 0.5 }); va(t, "impot", 1570, 0);
});
test("2. tout vendre : zéro part, gain entier, bouclier à 100 %", () => {
  const e = E([action(), compte()]), s = ok(e, { type: "vente", actif: "alpha", part: 1 }); va(s, "quantite", 2, 0); va(s, "encaisse", 0, 10000); va(s, "bouclier", 0, 100); va(s, "impot", 0, 3140); va(s, "argent", null, 30000); assert.equal(net(e), 120000);
  assert.equal(simuler(E([action()]), { type: "vente", actif: "alpha", montant: 30100 }, o()).operation.q, 2, "à 0,5 % près, c'est tout");
});
test("3. PEA : vendre dedans ne coûte rien, en sortir après 5 ans coûte les prélèvements sociaux", () => {
  const pea = (x) => action({ enveloppe: "pea", quantite: 100, prix: 10000, prixAchat: 8000, ...x }), k = "pea|courtier-a|p1", e = E([pea(), compte()], { contrats: [{ id: "c1", enveloppe: "pea", plateforme: "Courtier A", qui: "p1", ouverture: "2018-03-01", verse: 800000 }] });
  const s = ok(e, { type: "vente", actif: "alpha", montant: 50000 }); va(s, "argent", null, 50000); va(s, "impot", 0, 0); assert.match(ligne(s, "impot").note, /reste dans le PEA/); ok(e, { type: "vente", actif: "alpha", montant: 50000, argent: "courtier" });
  const r = ok(e, { type: "retrait", portefeuille: k, montant: 100000 }); va(r, "impot", 0, 3720); va(r, "net", 1090000, 1090000); va(r, "valeur", 100000, 0); va(r, "argent", 90000, 190000); assert.equal(e.contrats[0].verse, 720000, "le versé restant suit la part retirée");
  const jeune = E([pea(), compte(), { id: "es", classe: "especes-titres", nom: "Espèces en attente", enveloppe: "pea", plateforme: "Courtier A", valeur: 100000 }]), j = ok(jeune, { type: "retrait", portefeuille: k, montant: 100000, ouverture: "2024-01-01", verse: 900000 }); va(j, "impot", null, null); assert.ok(j.alertes.some((a) => a.cle === "pea-jeune"));
  const flou = ok(E([pea(), compte(), { id: "es", classe: "especes-titres", nom: "Espèces", enveloppe: "pea", plateforme: "Courtier A", valeur: 100000 }]), { type: "retrait", portefeuille: k, montant: 1000 }); va(flou, "impot", null, null); assert.deepEqual(flou.facultatif, ["ouverture", "verse"]); assert.match(ligne(flou, "impot").note, /je ne peux pas le calculer : il me manque la date/i);
  const v = ok(E([{ ...pea(), quantite: 1 }, compte({ valeur: 300000 })], { contrats: [{ id: "c1", enveloppe: "pea", plateforme: "Courtier A", qui: "p1", verse: 750000 }] }), { type: "versement", portefeuille: k, montant: 50000 }); va(v, "place", 14250000, 14200000); va(v, "net", 310000, 310000);
});
test("4. assurance vie : un rachat avant et après 8 ans, et un arbitrage sans impôt", () => {
  const av = (x) => ({ id: "av", classe: "assurance-vie", nom: "Contrat Long", valeur: 1200000, cout: 1000000, enveloppe: "assurance-vie", plateforme: "Assureur A", maj: JOUR, ...x }), g = { type: "retrait", actif: "av", montant: 120000 };
  const a = ok(E([av(), compte()]), { ...g, ouverture: "2022-01-01" }); va(a, "impot", 0, 6000); const e = E([av(), compte()]), b = ok(e, { ...g, ouverture: "2015-01-01" }); va(b, "impot", 0, 3440); va(b, "abattement", 460000, 440000); assert.equal(net(e), 1290000); assert.equal(e.contrats[0].verse, 900000);
  const c = ok(e, { ...g }); va(c, "impot", 0, 3440); va(c, "abattement", 440000, 420000); assert.deepEqual(ok(E([av(), compte()]), g).facultatif, ["ouverture"]);
  const uc = E([{ id: "u", classe: "unites-de-compte", nom: "Fonds Monde", valeur: 300000, cout: 250000, enveloppe: "assurance-vie", plateforme: "Assureur A", maj: JOUR }, { id: "f", classe: "fonds-euros", nom: "Fonds euros", valeur: 200000, cout: 190000, enveloppe: "assurance-vie", plateforme: "Assureur A", maj: JOUR }]);
  const r = ok(uc, { type: "echange", actif: "u", contre: "f", montant: 50000 }); va(r, "valeur", 300000, 250000); va(r, "recu", 200000, 250000); va(r, "net", 500000, 500000); va(r, "impot", 0, 0);
});
test("5. PER : l'économie d'impôt seulement si la tranche est connue, la sortie aussi", () => {
  const per = { id: "per", classe: "per", nom: "PER", valeur: 500000, cout: 400000, enveloppe: "per", plateforme: "Assureur A", maj: JOUR }, e = E([{ ...per }, compte({ valeur: 200000 })]);
  const s = ok(e, { type: "versement", actif: "per", montant: 100000, tranche: 30 }); va(s, "economie", 0, 30000); va(s, "net", 700000, 700000); const f = ok(E([{ ...per }, compte({ valeur: 200000 })]), { type: "versement", actif: "per", montant: 100000 }); assert.equal(ligne(f, "economie"), undefined); assert.deepEqual(f.facultatif, ["tranche"]);
  const r = ok(E([{ ...per, valeur: 120000, cout: 100000 }, compte()]), { type: "retrait", actif: "per", part: 1, tranche: 30 }); va(r, "impot", 0, 36280);
});
const btc = (x = {}) => ({ id: "btc", classe: "bitcoin", nom: "Bitcoin", quantite: 0.04, prix: 5000000, prixAchat: 2500000, valeur: null, cout: null, enveloppe: "crypto", plateforme: "Plateforme A", depuis: "2025-06-01", maj: JOUR, ...x });
test("6. vendre 100 € de bitcoin : le seuil de 305 € avance, l'impôt ne naît qu'au-dessus", () => {
  const e = E([btc(), compte()]), s = ok(e, { type: "vente", actif: "btc", montant: 10000 }); va(s, "quantite", 0.04, 0.038); va(s, "valeur", 200000, 190000); va(s, "encaisse", 0, 5000); va(s, "gain", 100000, 95000); va(s, "bouclier", 0, 10); va(s, "seuil", 0, 10000); assert.equal(ligne(s, "impot"), undefined); va(s, "net", 290000, 290000);
  const t = ok(e, { type: "vente", actif: "btc", montant: 25000 }); va(t, "seuil", 10000, 35000); va(t, "impot", 0, 5495); assert.equal(ligne(t, "impot").estime, true);
  const p = ok(E([btc(), compte()]), { type: "vente", actif: "btc", montant: 10000, contre: "paiement" }); va(p, "net", 290000, 280000); va(p, "seuil", 0, 10000); assert.match(ligne(p, "net").note, /dépensé/);
});
test("7. acheter 0,001 bitcoin pour 90 € : prix moyen refait, le compte paie", () => {
  const e = E([btc({ quantite: 0.01, prixAchat: 8000000, prix: 9000000 }), compte()]), s = ok(e, { type: "achat", actif: "btc", quantite: 0.001, montant: 9000 }); va(s, "quantite", 0.01, 0.011); va(s, "valeur", 90000, 99000); assert.equal(ligne(s, "gain"), undefined, "acheter ne fait rien gagner"); assert.equal(etatDe(trouver(e, "btc")).latent, 10000); assert.equal(etatDe(trouver(e, "btc")).cout, 89000); assert.equal(trouver(e, "cc").valeur, 81000); assert.equal(net(e), 180000);
});
test("8. échanger du bitcoin contre de l'ethereum : ni impôt, ni seuil, ni bouclier", () => {
  const e = E([btc(), compte()]), s = ok(e, { type: "echange", actif: "btc", montant: 20000, contre: { classe: "ethereum", nom: "Ethereum", enveloppe: "crypto", plateforme: "Plateforme A" }, recu: 0.1 });
  va(s, "quantite", 0.04, 0.036); va(s, "recu", null, 0.1); va(s, "net", 290000, 290000); va(s, "seuil", 0, 0); va(s, "impot", 0, 0); assert.equal(ligne(s, "bouclier"), undefined); const L = positions(e, { vue: "crypto" }), b = bouclier(L); assert.deepEqual([b.recupere, b.mise, b.part], [0, 100000, 0]);
  assert.deepEqual(simuler(E([btc()]), { type: "echange", actif: "btc", montant: 20000, contre: { classe: "ethereum", nom: "Ethereum", enveloppe: "crypto", plateforme: "Plateforme A" } }, o()).manque, ["recu"]); assert.deepEqual(simuler(E([btc()]), { type: "echange", actif: "btc", montant: 20000 }, o()).manque, ["contre"]);
});
test("9. acheter 50 € d'Alpha : le compte et le mois suivent, le bouclier se dilue", () => {
  const a = action({ quantite: 2, ops: [{ id: "x1", d: "2026-02-01", t: "achat", q: 2.2, prix: 9090.909090909, montant: 20000 }, { id: "x2", d: "2026-06-01", t: "vente", q: 0.2, prix: 15000, montant: 3000 }] }), e = E([a, compte()], { mois: { "2026-12": mois() }, courant: "2026-12" }), s = ok(e, { type: "achat", actif: "alpha", montant: 5000 });
  assert.equal(s.operation.q, 0.33333333); va(s, "argent", 90000, 85000); va(s, "finMois", 32500, 27500); va(s, "epargne", 12500, 7500); va(s, "net", 120000, 120000); assert.equal(+ligne(s, "bouclier").avant.toFixed(2), 15); assert.equal(+ligne(s, "bouclier").apres.toFixed(2), 12); assert.equal(e.mois["2026-12"].versements[0].montant, 5000);
  const f = E([action(), compte()]); ok(f, { type: "achat", actif: "alpha", montant: 5000 }); assert.equal(Math.round(etatDe(trouver(f, "alpha")).pru), 10714); assert.equal(etatDe(trouver(f, "alpha")).valeur, 35000);
});
test("10. un dividende : il arrive en espèces, imposé en compte-titres, pas dans un PEA", () => {
  const e = E([action(), compte()]), s = ok(e, { type: "revenu", actif: "alpha", montant: 1000 }); va(s, "revenus", 0, 1000); va(s, "argent", null, 1000); va(s, "impot", 0, 314); va(s, "net", 120000, 121000); assert.equal(etatDe(trouver(e, "alpha")).total, 11000);
  const p = ok(E([action({ enveloppe: "pea" })]), { type: "revenu", actif: "alpha", montant: 1000 }); va(p, "impot", 0, 0);
});
test("11. un loyer : revenu du bien et du mois, sans compter deux fois celui qu'on attendait", () => {
  const bien = { id: "lo", classe: "locatif", nom: "Studio", valeur: 9000000, cout: 8000000, maj: JOUR }, m = mois({ revenus: [...mois().revenus, { id: "lp", nom: "Loyer perçu", montant: 65000, etat: "avenir", compte: "m1" }] }), e = E([bien, compte()], { mois: { "2026-12": m }, courant: "2026-12" });
  const s = ok(e, { type: "revenu", actif: "lo", montant: 65000 }); va(s, "revenus", 0, 65000); va(s, "argent", 90000, 155000); va(s, "impot", 0, 7826); assert.equal(ligne(s, "finMois"), undefined, "il était déjà attendu"); assert.equal(e.mois["2026-12"].revenus.find((r) => r.id === "lp").etat, "passe"); assert.equal(e.mois["2026-12"].revenus.length, 2);
  const f = E([{ ...bien }, compte()], { mois: { "2026-12": mois() }, courant: "2026-12" }), t = ok(f, { type: "revenu", actif: "lo", montant: 65000 }); va(t, "finMois", 32500, 97500);
});
test("12. 200 € sur le livret : le compte et la fin de mois baissent, le plafond est surveillé", () => {
  const e = E([livret(), compte()], { mois: { "2026-12": mois() }, courant: "2026-12" }), s = ok(e, { type: "versement", actif: "la", montant: 20000 }); va(s, "valeur", 280000, 300000); va(s, "argent", 90000, 70000); va(s, "net", 370000, 370000); va(s, "finMois", 32500, 12500); va(s, "epargne", 12500, 0); va(s, "place", 2015000, 1995000);
  const p = simuler(E([livret({ valeur: 2290000 }), compte()]), { type: "versement", actif: "la", montant: 20000 }, o()); assert.ok(p.ok); assert.match(p.alertes[0].texte, /tu peux encore y mettre 50/); assert.equal(p.alertes[0].cle, "plafond");
});
test("13. reprendre 300 € sur le livret : la fin de mois monte, l'épargne proposée ne bouge pas", () => {
  const e = E([livret({ valeur: 300000 }), compte()], { mois: { "2026-12": mois() }, courant: "2026-12" }), s = ok(e, { type: "retrait", actif: "la", montant: 30000 }); va(s, "valeur", 300000, 270000); va(s, "argent", 90000, 120000); va(s, "net", 390000, 390000); va(s, "finMois", 32500, 62500); assert.equal(ligne(s, "epargne"), undefined); const b = bilan(e.mois["2026-12"], { personnes: e.personnes }); assert.equal(b.resteAPlacer, 12500);
  assert.deepEqual(simuler(E([livret({ valeur: 1000 }), compte()]), { type: "retrait", actif: "la", montant: 30000 }, o()).manque, ["depasse"]);
});
test("14. un nouveau prix vaut pour le même titre, partout où il est", () => {
  const e = E([action({ quantite: 1.8 }), action({ id: "a2", enveloppe: "pea", quantite: 1 })]), s = ok(e, { type: "prix", actif: "alpha", prix: 16500 }); va(s, "valeur", 27000, 29700); va(s, "valeur", 15000, 16500, 1); va(s, "gain", 9000, 11700); va(s, "net", 42000, 46200); assert.deepEqual(e.actifs.map((a) => a.prix), [16500, 16500]);
  assert.deepEqual(simuler(E([{ id: "s", classe: "scpi", nom: "SCPI A", valeur: 300000, cout: 300000, maj: "2026-11-01" }]), { type: "prix", actif: "s", montant: 120000 }, o()).manque, ["quoi"]); assert.ok(simuler(E([action()]), { type: "prix", actif: "alpha", prix: 1500 }, o()).alertes.some((a) => a.cle === "prix-loin"));
});
const deux = () => ({ parcours: "patrimoine", personnes: [{ id: "p1" }], actifs: [], courant: "2026-12", mois: { "2026-12": mois(), "2027-01": { ...moisSuivant(mois(), "2027-01"), genere: "2026-12-26T08:00:00Z" } } });
test("15. un abonnement de 22 € par mois : ce mois-ci, sur un an, et dans le mois déjà préparé", () => {
  const e = deux(), x = { id: "abo", nom: "Assistant", montant: 2200, etat: "avenir", compte: "m1" }, s = comparer(e, (F) => ajouterSuite(F.mois, "2026-12", "charges", x), { jour: JOUR }); va(s, "finMois", 32500, 30300); va(s, "epargne", 12500, 10300); assert.equal(ligne(s, "an").apres, 26400); assert.deepEqual(s.mois, ["2026-12", "2027-01"]); s.appliquer(e); assert.equal(e.mois["2027-01"].charges.length, 2);
  const f = deux(); ajouterSuite(f.mois, "2026-12", "charges", { ...x, unefois: true }); assert.equal(f.mois["2027-01"].charges.length, 1);
});
test("16. l'abonnement passe à 25 € : dès maintenant s'il n'est pas passé, sinon le mois suivant", () => {
  const e = deux(); ajouterSuite(e.mois, "2026-12", "charges", { id: "abo", nom: "Assistant", montant: 2200, etat: "avenir", compte: "m1" }); const s = comparer(e, (F) => changerSuite(F.mois, "2026-12", "charges", "abo", { montant: 2500 }), { jour: JOUR }); va(s, "finMois", 30300, 30000); assert.equal(ligne(s, "an").apres, 3600); assert.equal(s.mois.length, 2);
  e.mois["2026-12"].charges[1].etat = "passe"; assert.deepEqual(changerSuite(e.mois, "2026-12", "charges", "abo", { montant: 2500 }), { mois: ["2027-01"], des: "2027-01" }); assert.equal(e.mois["2026-12"].charges[1].montant, 2200, "ce qui est payé est payé"); assert.equal(e.mois["2027-01"].charges[1].montant, 2500); assert.equal(moisSuivant(e.mois["2026-12"], "2027-02").charges[1].montant, 2500, "et les mois pas encore préparés aussi");
});
test("17. résilier un abonnement déjà passé : il reste ce mois-ci, et disparaît ensuite", () => {
  const e = deux(); ajouterSuite(e.mois, "2026-12", "charges", { id: "abo", nom: "Assistant", montant: 2200, etat: "passe", compte: "m1" }); const s = comparer(e, (F) => arreterSuite(F.mois, "2026-12", "charges", "abo"), { jour: JOUR }); assert.equal(ligne(s, "finMois"), undefined, "la somme est vraiment partie"); assert.equal(ligne(s, "an").apres, 26400); assert.deepEqual(arreterSuite(e.mois, "2026-12", "charges", "abo"), { mois: ["2026-12", "2027-01"], gardee: true });
  assert.equal(e.mois["2026-12"].charges.length, 2); assert.equal(e.mois["2027-01"].charges.length, 1); assert.equal(moisSuivant(e.mois["2026-12"], "2027-02").charges.length, 1);
});
test("18 à 20. salaire, dépense, remboursement : la même carte", () => {
  const e = E([], { mois: { "2026-12": mois({ revenus: [{ id: "sal", nom: "Salaire", montant: 180000, etat: "avenir", compte: "m1" }] }) }, courant: "2026-12" }), s = comparer(e, (F) => changerSuite(F.mois, "2026-12", "revenus", "sal", { montant: 185000 }), { jour: JOUR }); assert.equal(ligne(s, "finMois").ecart, 5000); assert.equal(ligne(s, "an").apres, 60000);
  const f = E([], { mois: { "2026-12": mois() }, courant: "2026-12" }), depenser = (v, i) => (F) => F.mois["2026-12"].depenses[0].ops.push({ id: i, montant: v }); comparer(f, depenser(4200, "d1")).appliquer(f); const d = comparer(f, depenser(16700, "d2"), { jour: JOUR }); va(d, "finMois", 32500, 24100); d.appliquer(f); const r = comparer(f, depenser(-2500, "d3"), { jour: JOUR }); va(r, "finMois", 24100, 26600); va(r, "depense", 20900, 18400);
});
test("21. une mensualité de crédit : les intérêts d'abord, le capital ensuite", () => {
  const cr = (x = {}) => ({ id: "cr", classe: "credit-immo", nom: "Crédit maison", valeur: 10000000, mensualite: 60000, taux: 3, ...x }), m = () => ({ "2026-12": mois({ charges: [...mois().charges, { id: "mc", nom: "Crédit maison", montant: 60000, etat: "avenir", compte: "m1" }] }) }), e = E([cr(), compte()], { mois: m(), courant: "2026-12" });
  const s = ok(e, { type: "credit", actif: "cr" }); va(s, "du", 10000000, 9965000); va(s, "argent", 90000, 30000); va(s, "net", -9910000, -9935000); assert.deepEqual([s.operation.interets, s.operation.capital], [25000, 35000]); assert.equal(e.mois["2026-12"].charges.find((c) => c.id === "mc").etat, "passe"); assert.equal(e.mois["2026-12"].charges.length, 2);
  assert.deepEqual(simuler(E([cr({ taux: null }), compte()]), { type: "credit", actif: "cr" }, o()).manque, ["taux"]); const r = ok(E([cr({ taux: null }), compte()]), { type: "credit", actif: "cr", reste: 9964000 }); va(r, "du", 10000000, 9964000); const a = ok(E([cr(), compte()]), { type: "credit", actif: "cr", montant: 80000, anticipe: true }); va(a, "du", 10000000, 9920000); va(a, "net", -9910000, -9910000);
  assert.ok(ok(E([cr({ valeur: 30000 }), compte()]), { type: "credit", actif: "cr" }).alertes.some((x) => x.cle === "credit-fini"));
});

test("ce qui manque se demande, une chose à la fois, et rien n'est inventé", () => {
  const vieux = E([action({ maj: "2026-12-01", suivi: [["2026-12-01", 15000]] }), compte()]), s = simuler(vieux, { type: "vente", actif: "alpha", montant: 3000 }, o()); assert.deepEqual([s.ok, s.manque, s.dernierPrix], [false, ["prix"], { prix: 15000, jour: "2026-12-01" }]); assert.deepEqual(s.lignes, []); assert.equal(simuler(vieux, { type: "vente", actif: "alpha", montant: 3000, prix: 15000 }, o()).ok, true);
  const d = simuler(E([action()]), { type: "vente", actif: "alpha", quantite: 5, prix: 15000 }, o()); assert.deepEqual([d.manque, d.possede, d.operation.q], [["depasse"], 2, 5]); assert.deepEqual(simuler(E([action()]), { type: "vente", actif: "alpha" }, o()).manque, ["quantite"]); assert.deepEqual(simuler(E([]), { type: "vente", actif: "rien" }, o()).manque, ["actif"]);
  const deuxComptes = E([livret(), compte(), compte({ id: "c2", nom: "Compte joint" })]), q = simuler(deuxComptes, { type: "versement", actif: "la", montant: 1000 }, o()); assert.deepEqual([q.manque, q.argents.map((x) => x.id)], [["argent"], ["cc", "c2"]]); const r = ok(deuxComptes, { type: "versement", actif: "la", montant: 1000, argent: "c2" }); va(r, "argent", 90000, 89000); assert.equal(trouver(deuxComptes, "c2").valeur, 89000);
  assert.deepEqual(simuler(E([livret(), compte({ valeur: 500 })]), { type: "versement", actif: "la", montant: 1000 }, o()).manque, ["solde"]); const b = ok(E([livret(), compte({ valeur: 500 })]), { type: "versement", actif: "la", montant: 1000, solde: 60000 }); va(b, "argent", 500, 59000);
  const rien = ok(E([livret()]), { type: "versement", actif: "la", montant: 1000 }); va(rien, "net", 280000, 281000); assert.match(ligne(rien, "net").note, /sur aucun compte/); assert.match(simuler(E([action({ prixAchat: null })]), { type: "vente", actif: "alpha", montant: 3000 }, o()).lignes.find((l) => l.cle === "impot").note, /il me manque le prix d’achat/); assert.ok(simuler(E([]), { type: "danse" }, o()).refus);
});
test("un compte noté seulement dans le mois sert aussi à payer et à recevoir", () => {
  const monde = (comptes) => E([action()], { mois: { "2026-12": mois(comptes ? { comptes } : {}) }, courant: "2026-12" }), e = monde(), s = ok(e, { type: "achat", actif: "alpha", montant: 5000 }); assert.equal(s.argent, "m1"); va(s, "finMois", 32500, 27500); assert.equal(e.mois["2026-12"].versements[0].compte, "m1");
  const deuxC = [{ id: "m1", nom: "Compte courant", personne: "p1", solde: 90000 }, { id: "m2", nom: "Compte joint", personne: "p1", solde: 40000 }], q = simuler(monde(deuxC), { type: "achat", actif: "alpha", montant: 5000 }, o()); assert.deepEqual([q.manque, q.argents.map((x) => x.id)], [["argent"], ["m1", "m2"]]);
  const r = ok(monde(), { type: "vente", actif: "alpha", montant: 3000, argent: "m1" }); va(r, "finMois", 32500, 35500);
});
test("la réponse « où va l'argent » est retenue pour ce portefeuille, pas « je ne sais pas »", () => {
  const e = E([action(), compte()]); ok(e, { type: "vente", actif: "alpha", montant: 3000, argent: "rien" }); assert.equal(e.contrats, undefined); assert.equal(e.actifs.length, 2); ok(e, { type: "vente", actif: "alpha", montant: 3000, argent: "cc" }); assert.equal(e.contrats[0].vente, "cc"); assert.equal(trouver(e, "cc").valeur, 93000); ok(e, { type: "vente", actif: "alpha", montant: 1500 }); assert.equal(trouver(e, "cc").valeur, 94500);
});
test("un prix de vente particulier ou ancien ne change pas le prix de la ligne", () => {
  const e = E([action({ maj: "2026-12-20" }), compte()]), s = ok(e, { type: "vente", actif: "alpha", quantite: 0.5, prix: 9000 }); assert.equal(trouver(e, "alpha").prix, 15000); assert.ok(s.alertes.some((a) => a.cle === "prix-loin")); va(s, "valeur", 30000, 22500); assert.ok(!positions(e)[0].points.some(([, v]) => v === 9000), "ni la courbe");
  const f = E([action(), compte()]); ok(f, { type: "vente", actif: "alpha", quantite: 0.5, prix: 12000, date: "2026-12-10" }); assert.equal(trouver(f, "alpha").prix, 15000); const g = E([action({ maj: "2026-12-20" }), compte()]); ok(g, { type: "vente", actif: "alpha", quantite: 0.5, prix: 15500 }); assert.equal(trouver(g, "alpha").prix, 15500);
});
test("supprimer ou corriger un mouvement : l'argent et le mois reviennent avec lui", () => {
  const e = E([action(), compte()], { mois: { "2026-12": mois() }, courant: "2026-12" }), avant = copie(e), s = simuler(e, { type: "achat", actif: "alpha", montant: 5000 }, o()), { op } = s.appliquer(e); assert.equal(trouver(e, "cc").valeur, 85000); const c = ok(e, { type: "corriger", actif: "alpha", op, montant: 4000 }); va(c, "argent", 85000, 86000); assert.equal(e.mois["2026-12"].versements.length, 1); assert.equal(e.mois["2026-12"].versements[0].montant, 4000); assert.equal(net(e), 120000);
  const o2 = trouver(e, "alpha").ops.find((x) => !x.initial).id; ok(e, { type: "supprimer", actif: "alpha", op: o2 }); assert.equal(trouver(e, "cc").valeur, 90000); assert.deepEqual(e.mois["2026-12"].versements, []); assert.equal(etatDe(trouver(e, "alpha")).q, etatDe(trouver(avant, "alpha")).q); assert.equal(net(e), 120000);
  const f = E([btc(), compte()]), x = simuler(f, { type: "echange", actif: "btc", montant: 20000, contre: { classe: "ethereum", nom: "Ethereum", enveloppe: "crypto", plateforme: "Plateforme A" }, recu: 0.1 }, o()).appliquer(f); ok(f, { type: "corriger", actif: "btc", op: x.op, montant: 30000 }); assert.equal(net(f), 290000); assert.equal(f.actifs.length, 3); ok(f, { type: "supprimer", actif: "btc", op: trouver(f, "btc").ops.find((y) => y.t === "vente").id }); assert.equal(f.actifs.length, 2); assert.equal(net(f), 290000);
  const v = E([action(), compte()]), w = simuler(v, { type: "vente", actif: "alpha", montant: 3000 }, o()).appliquer(v), t = ok(v, { type: "corriger", actif: "alpha", op: w.op, montant: 4500 }); va(t, "quantite", 1.8, 1.7); va(t, "argent", 3000, 4500); assert.equal(net(v), 120000);
});
test("doublon, contrat noté deux fois, argent déjà dans le solde, vieille opération : je préviens", () => {
  const e = E([action(), compte()]); ok(e, { type: "vente", actif: "alpha", montant: 3000 }); assert.ok(simuler(e, { type: "vente", actif: "alpha", montant: 3000 }, o()).alertes.some((a) => a.cle === "doublon"));
  const g = E([{ id: "g", classe: "pea", nom: "PEA", enveloppe: "pea", plateforme: "Courtier A", valeur: 500000, cout: 400000, maj: JOUR }]); assert.ok(simuler(g, { type: "achat", actif: { classe: "action", nom: "Société Gamma", enveloppe: "pea", plateforme: "Courtier A" }, quantite: 1, prix: 5000 }, o()).alertes.some((a) => a.cle === "global-et-detail"));
  const h = E([livret(), compte({ maj: JOUR })]), s = ok(h, { type: "versement", actif: "la", montant: 1000, date: "2026-12-22" }); assert.ok(s.alertes.some((a) => a.cle === "deja-compte")); assert.equal(trouver(h, "cc").valeur, 90000);
  const v = E([action({ depuis: "2025-01-01" }), compte()]), w = ok(v, { type: "vente", actif: "alpha", quantite: 1, prix: 9000, date: "2025-06-01" }); assert.ok(w.alertes.some((a) => a.cle === "ancien")); assert.equal(v.actifs.length, 2);
});
test("une ligne nouvelle, un montant seul, une ligne déjà là", () => {
  const e = E([compte()]), x = { classe: "etf", nom: "ETF Monde", enveloppe: "pea", plateforme: "Courtier A" }, s = ok(e, { type: "achat", actif: x, quantite: 2, prix: 10000 }); va(s, "quantite", null, 2); va(s, "net", 90000, 90000); ok(e, { type: "achat", actif: x, quantite: 1, prix: 10000 }); assert.equal(e.actifs.length, 2, "pas de doublon"); assert.equal(etatDe(e.actifs[1]).q, 3);
  const f = E([compte()]); ok(f, { type: "achat", actif: x, montant: 5000 }); assert.deepEqual([f.actifs[1].valeur, f.actifs[1].cout, f.actifs[1].quantite], [5000, 5000, null]); assert.equal(net(f), 90000);
});
test("mille gestes au hasard : le patrimoine net ne bouge que des revenus et des frais", () => {
  let g = 7; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647, e = E([action({ quantite: 50 }), btc({ quantite: 1 }), compte({ valeur: 500000 }), livret()]), depart = net(e); let attendu = 0;
  for (let i = 0; i < 400; i++) { const m = 100 + Math.floor(alea() * 5000), t = ["vente", "achat", "versement", "retrait", "revenu", "frais"][Math.floor(alea() * 6)], actif = ["versement", "retrait"].includes(t) ? "la" : alea() < 0.5 ? "alpha" : "btc", s = simuler(e, { type: t, actif, montant: m, ...(["achat", "versement"].includes(t) ? { argent: "cc" } : {}) }, o()); if (!s.ok) continue; const a = net(e); s.appliquer(e); if (i % 7 === 0) photographier(e.actifs, JOUR); const d = net(e) - a; if (t === "revenu") { assert.equal(d, m); attendu += m; } else if (t === "frais") { assert.ok(d === -m || d === 0); attendu += d; } else { assert.ok(Math.abs(d) <= 1, `${t} ${d}`); attendu += d; } assert.ok(e.actifs.every((x) => (x.valeur ?? 0) >= 0)); }
  assert.equal(net(e) - depart, attendu);
});
test("compte du mois absent du patrimoine : le net bouge, et la carte dit pourquoi", () => {
  const seul = (a, x = {}) => E([a], { mois: { "2026-12": mois(x) }, courant: "2026-12" }), dit = (s) => ligne(s, "net").note, cr = { id: "cr", classe: "credit-conso", nom: "Crédit auto", valeur: 500000, mensualite: 15000, taux: 3 };
  const c = ok(seul({ ...cr }), { type: "credit", actif: "cr", argent: "m1" }); va(c, "net", -500000, -486250); assert.match(dit(c), /pas dans ton patrimoine/); assert.doesNotMatch(dit(c), /intérêts/); // 5 000 € à 3 % : 12,50 € d'intérêts, 137,50 € de capital
  const v = ok(seul(livret()), { type: "versement", actif: "la", montant: 10000, argent: "m1" }); va(v, "net", 280000, 290000); assert.match(dit(v), /pas dans ton patrimoine/); const a = ok(seul(action()), { type: "vente", actif: "alpha", montant: 3000, argent: "m1" }); va(a, "net", 30000, 27000); assert.match(dit(a), /pas dans ton patrimoine/);
  const r = ok(seul(action()), { type: "revenu", actif: "alpha", montant: 1000, argent: "m1" }); va(r, "net", 30000, 30000); assert.match(dit(r), /pas dans ton patrimoine/, "un dividende n'a pas « changé de place »");
  const lie = ok(E([cr, compte()], { mois: { "2026-12": mois() }, courant: "2026-12" }), { type: "credit", actif: "cr" }); va(lie, "net", -410000, -411250); assert.match(dit(lie), /Seuls les intérêts/);
});
