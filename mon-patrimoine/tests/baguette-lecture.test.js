// Ce que des testeurs simulés ont pris en défaut : une réponse mal écrite, des payes sous un autre nom, un compte annoté, un vieux solde. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
import { bilanDe } from "../app/js/etat.js";
import { lireReponse, proposer, peser } from "../app/js/calculs/reponse-ia.js";

let k = 0; const id = () => `l${k++}`, bloc = (...L) => lireReponse(["MON CAP", ...L, "FIN"].join("\n")), le = (j) => `${M().cle}-${String(j).padStart(2, "0")}`, fin = (X) => bilanDe(X.mois[M().cle]).finApres;
const lu = (champ, texte, type = "CHARGE") => bloc(`${type} | nom=Exemple | ${champ}=${texte}`).lignes[0]?.v, dit = (j, ...L) => { const P = proposer(E(), M(), bloc(...L), { parcours: "patrimoine", jour: le(j), id }); if (M().genere) peser(E(), M().cle, P.mois, fin, { jour: le(j), id }); return P; };
const ligne = (P, nom, n = 0) => P.mois.filter((r) => r.nom === nom)[n], compte = () => M().comptes[0].id, raisons = (P) => P.refus.map((r) => `${r.texte} : ${r.raison}`).join(" / ");

test("un montant expliqué entre parenthèses ne se colle pas au premier", () => {
  for (const [t, v] of [["45 (540/an)", 4500], ["45 (540)", 4500], ["45 €/mois (soit 540 €/an)", 4500], ["1 250,50 €", 125050], ["45 # estimation", 4500], ["45 // à vérifier", 4500]]) assert.equal(lu("montant", t)?.montant, v, t);
  assert.notEqual(lu("montant", "45 €/mois (soit 540 €/an)").frequence, 12, "chaque mois, pas une fois par an");
  const s = lu("montant", "100 €/semaine (400 €/mois)", "DEPENSE"); assert.equal(s.montant, 40000);
});
test("une autre monnaie n’est pas prise pour des euros", () => {
  const r = bloc("COMPTE | nom=Espèces | solde=40 | devise=GBP"); assert.equal(r.lignes.length, 0); assert.match(r.refus[0].raison, /en GBP : demande à ton IA de les donner en euros/);
  assert.equal(bloc("COMPTE | nom=Espèces | solde=40 | devise=EUR").lignes.length, 1);
});
test("deux-points, tableau avec ses titres : la réponse se lit quand même", () => {
  assert.deepEqual(bloc("CHARGE | nom : Loyer | montant : 700 | jour : 5").lignes[0].v, { nom: "Loyer", montant: 70000, jour: 5 });
  const T = bloc("| Type | Nom | Montant | Jour |", "|---|---|---|---|", "| CHARGE | Loyer | 700 | 5 |", "| REVENU | Salaire | 1900 | 28 |").lignes; assert.deepEqual(T.map((x) => [x.type, x.v.nom, x.v.montant, x.v.jour]), [["charge", "Loyer", 70000, 5], ["revenu", "Salaire", 190000, 28]]);
});
test("un mot de passe collé n’est pas gardé, et ça se dit", () => {
  const r = lireReponse("MON CAP\nREVENU | nom=Salaire | montant=1900 | motdepasse=Exemple2026\nFIN\nMot de passe : Exemple2026"); assert.equal(r.lignes.length, 1); assert.ok(!JSON.stringify(r).includes("Exemple2026")); assert.ok(r.refus.some((x) => /mot de passe/i.test(x.texte)));
  assert.equal(lireReponse("MON CAP\nREVENU | nom=Salaire | montant=1900\nFIN\nNe donne jamais ton mot de passe.").refus.filter((x) => /code secret/.test(x.texte)).length, 0);
});
test("plusieurs payes sous un autre nom : la même se reconnaît, une proche se demande", () => {
  monde("vide", "budget"); const c = compte(); M().revenus = [{ id: "a", nom: "Salaire", montant: 45000, jour: 18, compte: c, unefois: true }, { id: "b", nom: "Salaire", montant: 30000, jour: 25, compte: c, unefois: true }];
  const P = dit(3, "REVENU | nom=Paie mission | montant=430 | jour=18", "REVENU | nom=Paie mission | montant=300 | jour=25", "REVENU | nom=Paie mission | montant=200 | jour=8");
  assert.equal(P.mois.filter((r) => r.etat === "pareil").length, 1); const Q = P.mois.filter((r) => r.options); assert.equal(Q.length, 1); assert.match(Q[0].doute, /Ressemble à « Salaire »/); assert.equal(Q[0].sur, false);
  assert.deepEqual(P.mois.filter((r) => r.etat === "neuf" && !r.options).map((r) => r.faire.neuf.montant), [20000]);
});
test("la même paye à une autre date : garder, mettre, ou c’est en plus", () => {
  monde("vide", "budget"); M().revenus = [{ id: "a", nom: "Salaire", montant: 38000, jour: 16, compte: compte() }]; const r = ligne(dit(3, "REVENU | nom=Salaire | montant=400 | jour=30"), "Salaire");
  assert.deepEqual(r.options.map((o) => o.v), ["garder", "meme:a", "autre"]); assert.equal(r.choix, "garder"); assert.equal(r.options[2].faire.neuf.jour, 30);
});
test("une rentrée d’un autre mois ne s’ajoute pas à celui-ci", () => {
  monde("vide", "budget"); const m = +M().cle.slice(5), autre = (m % 12) + 1; const P = dit(3, `REVENU | nom=Prime | montant=180 | frequence=une fois | mois=${autre}`, `REVENU | nom=Bonus | montant=90 | frequence=une fois | mois=${m}`); assert.match(raisons(P), /Prime : Une seule fois, en/); assert.deepEqual(P.mois.map((r) => r.nom), ["Bonus"]);
});
test("un compte annoté reste le même compte, un compte inconnu se dit", () => {
  monde("vide", "budget"); const c = compte(); M().comptes[0].nom = "Compte courant"; M().comptes.push({ id: "j", nom: "Compte joint", personne: M().comptes[0].personne, solde: 50000 }); M().revenus = [{ id: "a", nom: "Salaire", montant: 180000, jour: 28, compte: c }];
  const P = dit(3, "CHARGE | nom=Eau | montant=20 | compte=Compte courant (prélevé le 3)", "REVENU | nom=Prime | montant=600", "CHARGE | nom=Gaz | montant=40 | compte=Banque Exemple"); assert.ok(P.mois.every((r) => r.faire.neuf.compte === c), "ni le joint d’office, ni un autre"); assert.match(P.avis.join(" "), /Je ne connais pas de compte « Banque Exemple »/); assert.deepEqual(P.poser, [{ l: "revenus", n: 1, sur: [0], comptes: P.poser[0].comptes }, { l: "charges", n: 1, sur: [0], comptes: P.poser[0].comptes }].sort((x, y) => P.poser.findIndex((z) => z.l === x.l) - P.poser.findIndex((z) => z.l === y.l))); assert.equal(P.poser[0].comptes.length, 2);
});
test("un pass en charge et le même poste en dépense : une question, pas deux fois l’argent", () => {
  monde("vide", "budget"); M().depenses = [{ id: "t", nom: "Transport", budget: null, ops: [], compte: compte() }]; const P = dit(3, "CHARGE | nom=Pass Navigo | montant=80 | jour=3", "DEPENSE | nom=Transport | montant=80", "DEPENSE | nom=Courses | montant=200"), r = ligne(P, "Transport"); assert.match(r.doute, /Peut-être déjà compté avec « Pass Navigo »/); assert.equal(r.sur, false); assert.equal(ligne(P, "Courses").sur, true);
});
test("un solde plus ancien que le mien ne le remplace jamais", () => {
  monde("vide", "budget"); const x = M().comptes[0]; Object.assign(x, { solde: 130000, soldeLe: le(3) }); for (const g of [undefined, 1]) { M().genere = g; const P = dit(16, `COMPTE | nom=${x.nom} | solde=1350 | date=${le(1)}`); assert.equal(P.mois.length, 0); assert.match(raisons(P), /je garde le tien, plus récent/); }
});
test("une charge du jour même reste à payer, celle d’hier est déjà partie", () => {
  monde("vide", "budget"); const x = M().comptes[0]; M().genere = 1; Object.assign(x, { solde: 100000, soldeLe: le(8) }); const P = dit(8, "CHARGE | nom=Taxe | montant=145 | jour=8", "CHARGE | nom=Cantine | montant=20 | jour=7"); assert.equal(ligne(P, "Taxe").effet, -14500); assert.equal(ligne(P, "Cantine").effet, 0);
});
test("une charge annuelle sans son mois n’annonce aucun effet", () => {
  monde("vide", "budget"); const x = M().comptes[0]; M().genere = 1; Object.assign(x, { solde: 100000, soldeLe: le(8) }); const r = ligne(dit(8, "CHARGE | nom=Taxe | montant=456 € par an | jour=20"), "Taxe"); assert.equal(r.rythme.flou, true); assert.equal(r.effet, 0); assert.equal(r.sur, false);
});
test("un seul Livret A par personne, et le loyer d’un parking donné à l’année", () => {
  monde("vide", "patrimoine"); E().actifs = []; const P = dit(3, "PLACEMENT | nom=Livret A | type=Livret A | valeur=3300", "PLACEMENT | nom=Livret A Banque Exemple | type=Livret A | valeur=3900", "PLACEMENT | nom=Parking Exemple | type=Parking | valeur=15000 | dividendes_an=1080"); assert.equal(P.patrimoine.filter((x) => x.classe === "livret-a").length, 1); assert.match(raisons(P), /qu’un par personne/); assert.equal(P.patrimoine.find((x) => x.classe === "parking").fiche.loyer, 9000);
});
test("un premier remplissage en cours de mois prévient que seuls les jours qui restent comptent", () => {
  monde("vide", "budget"); const P = dit(14, "DEPENSE | nom=Courses | montant=250"); assert.match(P.avis.join(" "), /On est le 14 : pour tes budgets, je compte seulement les jours qui restent/); assert.equal(dit(2, "DEPENSE | nom=Courses | montant=250").avis.length, 0);
});
test("un montant proche ne fait pas un doublon entre deux choses connues et différentes, mais il se demande quand le nom ne dit rien", () => {
  monde("vide", "budget"); const m = M(); m.charges = [{ id: "ch-net", nom: "Internet", montant: 2999, jour: 4, compte: m.comptes[0].id, icone: "receipt" }];
  const gym = dit(3, "CHARGE | nom=Club de gym | montant=30").mois.find((x) => x.nom === "Club de gym"); assert.equal(gym.etat, "neuf"); assert.equal(gym.doute, undefined);
  const flou = dit(3, "CHARGE | nom=Exemple SARL | montant=30").mois.find((x) => x.nom === "Exemple SARL"); assert.match(flou.doute, /Presque le même montant que « Internet »/); assert.deepEqual(flou.options.length, 2);
});
