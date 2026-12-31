// « Tout remplacer » : le DCA complet donné par une IA, chaque portefeuille sous son nom, chaque support, résumé et accord d'abord. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, CLE, monde, propres } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const { nav, faire, taire } = await import("../app/js/ui.js"), { recevoirIA } = await import("../app/js/ecrans/avec-ia.js"), { importer } = await import("../app/js/ecrans/importer.js"), Plan = await import("../app/js/ecrans/plan.js"), { demande, lireTable } = await import("../app/js/calculs/table-ia.js"), { lireTableau, comparer, remplacer } = await import("../app/js/calculs/dca.js"), { nomPf, nommerPf } = await import("../app/js/calculs/mouvements.js"), { lieux } = await import("../app/js/calculs/lieux-dca.js"), { versions, revenirA } = await import("../app/js/services/versions.js"), { relire } = await import("../app/js/etat.js"), { reporterPlan } = await import("../app/js/calculs/budget.js"), { cocherLigne } = await import("../app/js/calculs/patrimoine.js");
await import("../app/js/ecrans/baguette.js"); taire?.(true);
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), el = (value = "") => ({ value, closest: () => ({ classList: { toggle() {} } }), classList: { add() {}, remove() {} } }), copie = (x) => JSON.parse(JSON.stringify(x));
const nid = () => `n${++nid.n}`; nid.n = 0;
const ligne = (nom, montant, x = {}) => ({ id: nom, nom, enveloppe: "cto", plateforme: "Courtier Exemple", montant, fait: false, actif: null, ...x });
const A = [{ id: "a1", nom: "Fonds Alpha", classe: "etf", enveloppe: "cto", plateforme: "Courtier Exemple", quantite: 10, prix: 1000 }, { id: "a2", nom: "Action Gamma", classe: "action", enveloppe: "cto", plateforme: "Courtier Exemple", quantite: 2, prix: 5000 }];
const depart = (lignes) => { monde("simple", "patrimoine"); E().abo = { actif: true, formule: "mensuel" }; E().actifs = copie(A); delete E().nomsPf; M().versements = []; M().plan = lignes ? { montant: lignes.reduce((t, l) => t + l.montant, 0), valide: false, ecrit: true, pas: 2, rythme: "mois", lignes } : null; nav.feuilles = []; nav.pile = []; nav.page = "dca"; nav.p = {}; };
const REP = `MON CAP DCA
Nom | Montant | Fréquence | Compte | Courtier | ISIN | Titulaire | Portefeuille
Fonds Alpha | 40 | chaque mois | Compte-titres | Courtier Exemple | | | Titres du soir
Action Gamma | 10 | chaque mois | Compte-titres | Courtier Exemple | | | Titres du soir
Fonds Delta | 60 | chaque mois | Assurance vie | Contrat Exemple | | | Contrat bleu
Fonds Epsilon | 0 | chaque mois | Assurance vie | Contrat Exemple | | | Contrat bleu
Parts Zeta | 20 | chaque mois | Private equity | Courtier Exemple | | | Non coté
FIN`;
const tous = () => [...M().plan.lignes, ...(M().plan.garde || [])], noms = () => tous().map((l) => [l.nom, l.montant]), pfs = () => lieux(M().plan, E().actifs, E().personnes[0].id).filter((g) => g.lignes.length || g.garde.length).map((g) => nomPf(E(), g.cle));

test("la page du DCA a sa baguette, et son message demande tout : chaque portefeuille sous son nom, chaque support", () => {
  depart([ligne("Vieux fonds", 3000)]); const t = Plan.plan(); propres(t); assert.match(t, /data-a="ia-prompt" data-v="dca"/); assert.match(nu(t), /Avec mon IA/); M().plan = null; assert.match(nu(Plan.plan()), /Baguette DCA/); depart([ligne("Vieux fonds", 3000)]);
  const d = demande("dca", { jour: "2026-12-28", noms: ["Fonds Alpha"] }); assert.match(d, /Portefeuille/); assert.match(d, /Titulaire/); assert.equal(lireTable(d), null); assert.doesNotMatch(d, /—|·/);
});
test("le résumé d’abord : rien ne change avant l’accord, puis tout est remplacé, avec les vrais noms", async () => {
  depart([ligne("Vieux fonds", 3000), ligne("Fonds Alpha", 5000, { vers: "a1" })]); const avant = copie(M().plan); assert.equal(await recevoirIA(REP, "dca"), true); const t = nu(importer());
  assert.match(t, /3 portefeuilles 5 supports 130 € par mois 1 ligne retirée/); assert.match(t, /Tout remplacer par ce DCA/); for (const n of ["Titres du soir", "Contrat bleu", "Non coté", "Fonds Epsilon", "Vieux fonds"]) assert.match(t, new RegExp(n)); assert.match(t, /Remplacer tout mon DCA/); assert.deepEqual(copie(M().plan), avant);
  faire("dcai-ok", {}, el()); assert.deepEqual(noms().sort(), [["Action Gamma", 1000], ["Fonds Alpha", 4000], ["Fonds Delta", 6000], ["Fonds Epsilon", 0], ["Parts Zeta", 2000]]); assert.deepEqual(pfs().sort(), ["Contrat bleu", "Non coté", "Titres du soir"]); assert.equal(M().plan.lignes.reduce((s, l) => s + l.montant, 0), 13000); assert.equal(M().plan.montant, 13000);
  const p = nu(Plan.plan()); for (const n of ["Titres du soir", "Contrat bleu", "Non coté"]) assert.match(p, new RegExp(n)); assert.doesNotMatch(p, /Vieux fonds/);
  const v = versions().findIndex((x) => x.quoi === "DCA remplacé"); assert.ok(v >= 0, "la version d’avant est gardée");
});
test("un ancien versement coché s’en va avec ce qu’il avait ajouté au patrimoine, sans toucher au reste", () => {
  depart([ligne("Fonds Alpha", 5000, { vers: "a1" }), ligne("Ligne ratée", 700)]); const e = E(), m = M(), n0 = copie(e.actifs); cocherLigne(e, m, m.plan.lignes[0], { id: nid, cible: "a1" }); cocherLigne(e, m, m.plan.lignes[1], { id: nid }); assert.equal(e.actifs.length, 3); assert.equal(m.versements.length, 2);
  const c = comparer(m.plan, lireTableau([["Nom", "Montant", "Compte", "Courtier"], ["Action Gamma", "30", "Compte-titres", "Courtier Exemple"]]).lignes || [], e.actifs); m.plan = remplacer(e, m, m.plan, c.lignes, { id: nid });
  assert.deepEqual(m.plan.lignes.map((l) => [l.nom, l.montant, l.fait]), [["Action Gamma", 3000, false]]); assert.equal(m.versements.length, 0); assert.deepEqual(e.actifs.map((a) => [a.nom, a.quantite, a.prix]), n0.map((a) => [a.nom, a.quantite, a.prix]));
});
test("on peut garder une ligne, ou ne pas tout remplacer ; une petite réponse n’efface rien d’avance", async () => {
  depart([ligne("Vieux fonds", 3000)]); await recevoirIA(REP, "dca"); importer(); faire("dcai-garder", { v: "Vieux fonds" }, el()); faire("dcai-ok", {}, el()); assert.ok(noms().some(([n]) => n === "Vieux fonds")); assert.equal(tous().length, 6);
  depart([ligne("Un", 1000), ligne("Deux", 1000), ligne("Trois", 1000), ligne("Quatre", 1000)]); await recevoirIA("MON CAP DCA\nNom | Montant | Fréquence | Compte | Courtier | ISIN\nFonds Alpha | 40 | chaque mois | Compte-titres | Courtier Exemple |\nFonds Delta | 60 | chaque mois | PEA | Courtier Exemple |\nFIN", "dca"); const t = nu(importer()); assert.match(t, /Mettre mon DCA à jour/); assert.match(t, /Pas vus dans tes documents/);
  faire("dcai-tout", {}, el()); assert.match(nu(importer()), /4 lignes retirées/); faire("dcai-tout", {}, el()); faire("dcai-ok", {}, el()); assert.equal(tous().length, 6);
});
test("un support à 0 € reste noté : après un rechargement, et le mois d’après", () => {
  depart([ligne("Fonds Alpha", 5000, { fait: true }), ligne("Fonds Pause", 0, { veille: true })]); const m = M(); m.plan.lignes = [m.plan.lignes[0]]; m.plan.garde = [ligne("Fonds Pause", 0, { veille: true }), null, { nom: "sans id" }]; m.plan.valide = true;
  const e = relire(copie(E())); assert.deepEqual(e.mois[CLE].plan.garde.map((l) => l.nom), ["Fonds Pause"]); assert.ok(reporterPlan(e.mois[CLE].plan, CLE, "2027-01").lignes.some((l) => l.nom === "Fonds Pause"));
  m.plan.garde = "abîmé"; assert.equal("garde" in relire(copie(E())).mois[CLE].plan, false);
});
test("un portefeuille garde le nom qu’on lui donne ; un nom vide rend le nom d’avant", () => {
  depart([ligne("Fonds Alpha", 5000, { vers: "a1" })]); const cle = lieux(M().plan, E().actifs, E().personnes[0].id)[0].cle; nommerPf(E(), cle, "  Titres   du soir "); assert.equal(nomPf(E(), cle), "Titres du soir"); assert.match(nu(Plan.plan()), /Titres du soir/); assert.equal(nomPf(relire(copie(E())), cle), "Titres du soir");
  nommerPf(E(), cle, " "); assert.ok(!nomPf(E(), cle)); assert.match(nu(Plan.plan()), /Compte-titres, Courtier Exemple/);
});
