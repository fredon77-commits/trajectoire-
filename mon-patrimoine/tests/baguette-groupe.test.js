// Ce que les testeurs de fin décembre ont trouvé dans la baguette : deux abonnements notés sur une seule ligne, un montant donné à l'année, une ligne éteinte sans explication, une IA qui répond par une question.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
import { lireReponse, proposer, appliquerMois, retenir, peser, finAvec } from "../app/js/calculs/reponse-ia.js";
import { passeLundi, jourIci } from "../app/js/calculs/budget.js";
import { bilanDe } from "../app/js/etat.js";
const net = (t) => String(t).replace(/[\u00a0\u202f]/g, " ");
const JOUR = "2026-12-10"; let k = 0; const id = () => `g${k++}`, bloc = (...L) => ["MON CAP", ...L, "FIN"].join("\n"), dit = (...L) => proposer(E(), M(), lireReponse(bloc(...L)), { parcours: "budget", jour: JOUR, id }), lu = (l) => lireReponse(bloc(l)).lignes[0]?.v;
const groupe = (montant) => { monde("simple", "budget"); const m = M(); m.charges = m.charges.filter((c) => !/netflix|spotify/i.test(c.nom)); m.charges.push({ id: "gr", nom: "Spotify & Netflix", icone: "tv", montant, jour: 18, compte: m.comptes[0].id, etat: "avenir" }); };

test("deux abonnements pour une ligne qui les contient : aucun ne la remplace, et la fin du mois ne bouge pas", async () => {
  groupe(2548); const P = dit("CHARGE | nom=Netflix | montant=13,49 | jour=18", "CHARGE | nom=Spotify | montant=11,99 | jour=18"), L = P.mois.filter((r) => /Netflix|Spotify/.test(r.nom)); assert.equal(L.length, 2);
  for (const r of L) { assert.deepEqual(r.options.map((o) => o.texte), ["Oui, c’est dedans", "C’est en plus"]); assert.equal(r.choix, "deja", "la somme tombe juste : c’est déjà choisi"); assert.match(net(r.doute), /Peut-être compris dans « Spotify & Netflix », 25,48 €/); assert.equal(retenir(r, "deja"), null); }
  appliquerMois(E(), M().cle, L.map((r) => retenir(r, r.choix)).filter(Boolean), { jour: JOUR, id }); assert.equal(M().charges.find((c) => c.id === "gr").montant, 2548); assert.equal(M().charges.filter((c) => /netflix|spotify/i.test(c.nom)).length, 1);
});
test("si la somme ne tombe pas juste, rien n’est choisi à sa place", () => { groupe(9900); const L = dit("CHARGE | nom=Netflix | montant=13,49 | jour=18", "CHARGE | nom=Spotify | montant=11,99 | jour=18").mois.filter((r) => r.options); assert.equal(L.length, 2); assert.ok(L.every((r) => r.choix === undefined)); });
test("un seul abonnement qui ressemble garde la question d’avant", () => { groupe(1349); const [r] = dit("CHARGE | nom=Netflix | montant=15 | jour=18").mois.filter((x) => x.options); assert.match(net(r.options[0].texte), /C’est la même, je mets 15 €/); });
test("un salaire ou un budget donné à l’année se compte par mois, et l’aperçu montre la division", () => {
  assert.deepEqual([lu("REVENU | nom=Salaire | montant=28200 | frequence=annuel").montant, lu("REVENU | nom=Salaire | montant=28200 | frequence=annuel").frequence], [235000, 1]); assert.equal(lu("CHARGE | nom=Impôts mensualisés | montant=1380/an").montant, 11500); assert.equal(lu("DEPENSE | nom=Vacances | montant=600 | frequence=annuel").montant, 5000); assert.equal(lu("DEPENSE | nom=Vêtements | montant=90 | frequence=trimestriel").montant, 3000);
  const t = lu("CHARGE | nom=Taxe foncière | montant=900 | frequence=annuel"); assert.equal(t.montant, 90000, "une taxe tombe vraiment une fois par an"); assert.equal(t.frequence, 12); const p = lu("REVENU | nom=Prime de fin d’année | montant=1200 | frequence=annuel"); assert.equal(p.montant, 120000); const s = lu("REVENU | nom=Prime sur salaire | montant=1200 | frequence=annuel"); assert.equal(s.montant, 120000);
  monde("simple", "budget"); M().revenus = []; const [r] = dit("REVENU | nom=Salaire | montant=28200 | frequence=annuel | jour=28").mois; assert.match(net(r.dit.join(", ")), /28 200 € par an, divisé par 12/); assert.ok(!r.rythme?.flou);
});
test("en cours de mois, une ligne laissée éteinte porte son explication", () => {
  monde("simple", "budget"); M().genere = Date.now(); for (const c of M().comptes) c.soldeLe = "2026-12-03"; const P = dit("CHARGE | nom=Mutuelle Exemple | montant=28 | jour=8", "CHARGE | nom=Eau Exemple | montant=45 | jour=20"); peser(E(), M().cle, P.mois, (e) => bilanDe(e.mois[M().cle]).finApres, { jour: JOUR, id });
  const [a, b] = ["Mutuelle Exemple", "Eau Exemple"].map((n) => P.mois.find((r) => r.nom === n)); assert.equal(a.sur, false); assert.equal(a.passe, true); assert.equal(b.sur, true); assert.ok(!b.passe); assert.ok(finAvec);
});
test("« le 31 » dans un mois de 30 jours, c’est le 30, et ce n’est pas un week-end", () => { assert.equal(jourIci("2026-09", 31), 30); assert.equal(jourIci("2026-12", 31), 31); assert.equal(passeLundi({ cle: "2026-09" }, { jour: 31 }, new Date(2026, 8, 3)), ""); assert.equal(passeLundi({ cle: "2026-10" }, { jour: 31 }, new Date(2026, 9, 3)), "", "le samedi 31 octobre ne peut pas passer après la fin du mois"); assert.match(passeLundi({ cle: "2026-10" }, { jour: 10 }, new Date(2026, 9, 3)), /passe lundi/); });
