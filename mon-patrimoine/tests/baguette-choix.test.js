// Ce que les testeurs simulés ont trouvé sur la baguette : une ligne qui ressemble à une autre pose la question, les payes à la semaine et les charges par trimestre passent, les comptes sont respectés, et revenir en arrière se confirme. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
import { avoir, bilanDe, maj, photo } from "../app/js/etat.js";
import { estMessage, estReponse, lireReponse, proposer, appliquerMois, peser, retenir } from "../app/js/calculs/reponse-ia.js";
import { absents, message } from "../app/js/calculs/demande-ia.js";
import { rapprocher, integrer, ressemble } from "../app/js/calculs/rapprocher.js";
import { appliquer, ausculterMois, ausculterPatrimoine } from "../app/js/calculs/baguette.js";
import { bilan, budgetDuMois, decaler, moisSuivant, prevuVu } from "../app/js/calculs/budget.js";
import { dormeurs } from "../app/js/calculs/rythme.js";
import { jumelle, semblable } from "../app/js/calculs/semblables.js";
import { garder, versions } from "../app/js/services/versions.js";

let k = 0; const id = () => `c${k++}`, bloc = (...L) => lireReponse(["MON CAP", ...L, "FIN"].join("\n")), le = (j) => `${M().cle}-${String(j).padStart(2, "0")}`, dit = (...L) => proposer(E(), M(), bloc(...L), { parcours: "budget", jour: le(3), id }), ligne = (P, nom) => P.mois.find((r) => r.nom === nom);
const ecrire = (P, choix = {}) => maj(() => appliquerMois(E(), M().cle, P.mois.map((r) => (r.options ? retenir(r, choix[r.nom]) : r.sur ? retenir(r) : null)).filter(Boolean), { jour: le(3), id }));

test("une ligne qui ressemble à une autre : la même est mise à jour, une autre s’ajoute, sans réponse rien ne bouge", () => {
  const neuf = () => { monde("vide", "budget"); M().revenus = [{ id: "a", nom: "Aide parents", montant: 20000, jour: 3, compte: M().comptes[0].id }, { id: "j", nom: "Job week-end", montant: 42000, jour: 28, compte: M().comptes[0].id }]; return dit("REVENU | nom=Job étudiant | montant=430 | jour=28", "REVENU | nom=Aide de mes parents | montant=200 | jour=3"); };
  let P = neuf(); const x = ligne(P, "Job étudiant"); assert.match(x.doute, /Ressemble à « Job week-end »/); assert.deepEqual(x.options.map((o) => o.v), ["meme:j", "autre"]); assert.equal(P.mois.filter((r) => r.etat === "neuf").length, 1, "l’aide des parents est reconnue"); ecrire(P); assert.deepEqual(M().revenus.map((r) => r.montant), [20000, 42000]);
  P = neuf(); ecrire(P, { "Job étudiant": "meme:j" }); assert.deepEqual(M().revenus.map((r) => [r.nom, r.montant]), [["Aide parents", 20000], ["Job week-end", 43000]]); assert.ok(M().revenus[1].alias.includes("job etudiant")); assert.equal(ligne(dit("REVENU | nom=Job étudiant | montant=430 | jour=28"), "Job week-end").etat, "pareil", "le nom est retenu");
  P = neuf(); ecrire(P, { "Job étudiant": "autre" }); assert.equal(M().revenus.length, 3);
});
test("le meilleur jumeau d’abord, et jamais deux personnes ni deux semaines confondues", () => {
  const L = [{ nom: "APL", montant: 19500, jour: 5 }, { nom: "Aide parents", montant: 20000, jour: 3 }]; assert.equal(jumelle("CAF", 19500, L, { ecart: 0.1, jour: 5, revenu: true }).x.nom, "APL"); assert.equal(jumelle("Aide parentale", 20000, L, { ecart: 0.1, jour: 3, revenu: true }).x.nom, "Aide parents");
  assert.equal(semblable("Paie semaine 40", "Paie semaine 37"), ""); assert.equal(jumelle("Salaire Sacha", 210000, [{ nom: "Salaire Camille", montant: 245000 }], { revenu: true, noms: ["Sacha", "Camille"] }), null); assert.ok(jumelle("Salaire", 145000, [{ nom: "Paie semaine 37", montant: 35600 }], { revenu: true }));
});
test("des payes à la semaine : chacune sa ligne, ce mois-ci seulement ; une prime aussi", () => {
  monde("vide", "budget"); const P = dit("REVENU | nom=Paie | montant=310 | jour=5", "REVENU | nom=Paie | montant=355 | jour=12", "REVENU | nom=Paie | montant=310 | jour=19", "REVENU | nom=Prime de fin d’année | montant=200 | jour=20", "REVENU | nom=Prime d’activité | montant=120 | jour=5"); assert.equal(P.refus.length, 0); assert.deepEqual(P.mois.map((r) => r.rythme.v), ["fois", "fois", "fois", "fois", "mois"]); ecrire(P);
  assert.equal(M().revenus.length, 5); assert.deepEqual(moisSuivant(M(), decaler(M().cle, 1)).revenus.map((r) => r.nom), ["Prime d’activité"]); assert.match(bloc("REVENU | nom=Paie | montant=300 | frequence=par semaine").refus[0].raison, /une ligne par versement/);
});
test("une charge par trimestre ou par an : elle attend son mois, et l’IA qui ne le dit pas fait poser la question", () => {
  monde("vide", "budget"); const n = +M().cle.slice(5), dans = ((n + 1) % 12) + 1, P = dit(`CHARGE | nom=Cotisations | montant=610 | jour=30 | frequence=trimestriel | mois=${dans}`, "CHARGE | nom=Taxe foncière | montant=900 | jour=15", "CHARGE | nom=Assurance Exemple | montant=60 | frequence=mensuel"), t = ligne(P, "Taxe foncière"); assert.deepEqual([t.rythme.v, t.rythme.flou, t.sur], ["12", true, false]);
  ecrire(P); assert.deepEqual(M().charges.map((c) => c.nom), ["Assurance Exemple"]); assert.deepEqual(dormeurs(M(), "charges").map((c) => [c.nom, c.tous]), [["Cotisations", 3]]); const z = decaler(M().cle, 1), y = moisSuivant(M(), z), w = moisSuivant(y, decaler(z, 1)); assert.equal(y.charges.length, 1); assert.deepEqual(w.charges.map((c) => c.nom), ["Assurance Exemple", "Cotisations"]);
  const Q = dit("CHARGE | nom=Cotisations | montant=640"); assert.equal(Q.mois[0].etat, "change", "celle qui attend est reconnue"); Q.mois[0].sur = true; ecrire(Q); assert.equal(dormeurs(M(), "charges")[0].montant, 64000); assert.equal(M().charges.length, 1);
});
test("un foyer à deux : le compte donné par l’IA est respecté sur un poste encore vide", () => {
  monde("couple", "budget"); const m = M(), a = m.comptes[0], b = m.comptes.find((c) => c.id !== a.id); m.genere = null; m.depenses = [{ id: "d1", nom: "Courses", budget: null, ops: [], compte: a.id }, { id: "d2", nom: "Essence", budget: null, ops: [], compte: a.id }]; const quel = `${b.nom} ${E().personnes.find((p) => p.id === b.personne).nom}`;
  const P = dit(`DEPENSE | nom=Courses | montant=400 | compte=${quel}`, `DEPENSE | nom=Carburant | montant=90 | compte=${quel}`); assert.deepEqual(P.mois.map((r) => [r.nom, r.etat]), [["Courses", "complete"], ["Essence", "complete"]]); ecrire(P); assert.deepEqual(M().depenses.map((d) => [d.compte, prevuVu(d)]), [[b.id, 40000], [b.id, 9000]]);
});
test("le nom que l’IA donne à un compte et à une personne est retenu", () => {
  monde("vide", "budget"); const m = M(), c = m.comptes[0]; c.nom = "Mon compte à moi"; c.solde = 5000; const P = dit("COMPTE | nom=Compte Camille | personne=Camille | solde=120"), x = P.mois[0]; assert.equal(x.options[0].texte, "C’est « Mon compte à moi »"); ecrire(P, { [x.nom]: `meme:${c.id}` }); assert.equal(M().comptes.length, 1); assert.equal(M().comptes[0].solde, 12000);
  const Q = dit("COMPTE | nom=Compte Camille | personne=Camille | solde=90", "CHARGE | nom=Loyer | montant=500 | compte=Compte Camille"); assert.deepEqual(Q.mois.map((r) => [r.quoi, r.etat]), [["comptes", "change"], ["charges", "neuf"]]); assert.equal(Q.mois[1].faire.neuf.compte, c.id);
});
test("un mois lancé : le solde donné par l’IA part vers la mise à jour des soldes, sans rien écraser", () => {
  monde("riche", "budget"); const m = M(); assert.ok(m.genere); const avant = JSON.stringify(m.comptes), P = dit(`COMPTE | nom=${m.comptes[0].nom} | solde=333`), x = P.mois[0]; assert.equal(x.etat, "solde"); assert.deepEqual(x.faire.soldes, { [m.comptes[0].id]: 33300 }); ecrire(P); assert.equal(JSON.stringify(M().comptes), avant);
});
test("un mois validé à son début : changer un budget en fin de mois ne le recoupe pas", () => {
  monde("vide", "budget"); const m = M(); m.etapes = { ...m.etapes, depenses: 1 }; m.depenses = [{ id: "d", nom: "Courses", budget: 25000, ops: [], compte: m.comptes[0].id }]; maj(() => appliquerMois(E(), m.cle, [{ faire: { liste: "depenses", ligne: "d", champs: { montant: 28000 } } }], { jour: le(28), id })); assert.equal(M().depenses[0].budget, 28000);
});
test("l’historique compte les lignes de l’IA, même quand elle crée le mois", () => {
  monde("simple", "budget"); const m = M(), z = decaler(m.cle, 1), n = { ...moisSuivant(m, z), reprise: m.cle }, base = JSON.parse(JSON.stringify(n)), r = photo(), P = proposer(E(), n, bloc("CHARGE | nom=Mutuelle Exemple | montant=45 | jour=7", "CHARGE | nom=Vélo Exemple | montant=12 | jour=8"), { parcours: "budget", jour: le(3), id }); maj(() => { E().mois[z] = n; appliquerMois(E(), z, P.mois.filter((x) => x.sur), { jour: le(3), id }); }); garder(r, { quoi: "Essai", cle: z, base }); const v = versions()[0]; assert.equal(v.L.filter((x) => x.l === "mois").length, 1); assert.equal(v.L.filter((x) => x.l === "charges").length, 2);
});
test("le message ne réclame pas ce qui est noté sous un autre nom, et explique les rythmes", () => {
  monde("vide", "budget"); const c = M().comptes[0].id; M().charges = [{ id: "t", nom: "Tel", montant: 1000, compte: c }, { id: "v", nom: "Assurance voiture", montant: 5000, compte: c }]; const t = message(E(), M(), "budget", le(3)), vide = t.split("CE QUI N’EST PAS ENCORE REMPLI")[1].split("LE FORMAT")[0]; assert.ok(!/Téléphone|Assurance auto/.test(vide)); assert.match(t, /« frequence »/); assert.match(t, /frequence=annuel/);
});
test("une IA qui répond en anglais : milliers, jours et noms sont compris", () => {
  const v = (l) => bloc(l).lignes[0].v; for (const [t, x] of [["EUR 1,745", 174500], ["€1,250", 125000], ["1,180 EUR", 118000], ["1.700", 170000], ["1,650.00 EUR", 165000], ["12,50", 1250], ["1 234,56 €", 123456], ["1,234,567", 123456700]]) assert.equal(v(`CHARGE | nom=Eau | montant=${t}`).montant, x, t);
  for (const [t, x] of [["28th", 28], ["3rd of the month", 3], ["le 5", 5], ["1st", 1], ["1er", 1]]) assert.equal(v(`CHARGE | nom=Eau | montant=5 | jour=${t}`).jour, x, t); assert.equal(v("COMPTE | nom=Current account | solde=5 | date=09/20/2026").date, "2026-09-20"); assert.equal(v("COMPTE | nom=Current account | solde=5").nom, "Compte courant");
  assert.equal(semblable("Rent", "Loyer"), "meme"); assert.equal(semblable("Groceries", "Courses"), "meme"); assert.equal(v("CHARGE | nom=Tax | montant=90 | frequence=quarterly").frequence, 3);
  monde("vide", "budget"); M().charges = [{ id: "r", nom: "Rent", montant: 62000, compte: M().comptes[0].id }]; const P = dit("CHARGE | nom=Loyer | montant=635", "CHARGE | nom=Internet | montant=30 | jour=soon"); assert.equal(P.mois[0].etat, "change"); assert.match(P.mois[1].dit.join(), /pas su lire : jour/);
});
test("un nom large ne recompte pas ce qu’il réunit, dans la réponse comme dans la relecture", () => {
  monde("vide", "budget"); const cc = M().comptes[0].id; M().charges = [{ id: "n", nom: "Netflix", montant: 1399, compte: cc }, { id: "s", nom: "Spotify", montant: 1112, compte: cc }]; const P = dit("CHARGE | nom=Streaming | montant=25,11", "DEPENSE | nom=Abonnements | montant=47", "CHARGE | nom=Abonnements vidéo et musique | montant=25,11", "CHARGE | nom=Cantine | montant=60");
  assert.deepEqual(P.mois.map((r) => r.sur), [false, false, false, true]); assert.match(P.mois[0].doute, /déjà compté avec « Netflix » et « Spotify », 25,11.€/); assert.equal(retenir(P.mois[0], "deja"), null); assert.equal(retenir(P.mois[0], "autre").faire.neuf.montant, 2511);
  assert.doesNotMatch(absents(E(), M(), "budget").flatMap((x) => x.noms).join("|"), /Streaming/); M().charges.push({ id: "x", nom: "Streaming", montant: 2511, compte: cc }); const A = ausculterMois(E(), M()).L; assert.deepEqual(A.map((t) => t.cle), ["reunis:x"]); assert.match(A[0].dit, /« Netflix », « Spotify »/);
});
test("un livret donné comme un compte n’entre pas dans la fin du mois sans un oui", () => {
  monde("vide", "epargne"); const P = dit("COMPTE | nom=Livret A | solde=3000"), r = P.mois[0]; assert.equal(r.sur, false); assert.equal(r.choix, "hors"); assert.equal(retenir(r, r.choix), null); assert.equal(retenir(r, "autre").faire.neuf.solde, 300000);
  M().comptes[0].solde = 100000; M().comptes.push({ id: "l", nom: "Livret A", personne: M().comptes[0].personne, solde: 300000 }); const t = ausculterMois(E(), M()).L.find((x) => x.cle === "compte:l"); assert.ok(t); maj(() => { appliquer(E(), M().cle, [{ t, v: "oui" }], { id }); }); assert.deepEqual(M().comptes.map((c) => c.nom.includes("Livret")), [false]);
});
test("redire le même budget en cours de mois ne change rien, et un autre garde le même départ", () => {
  monde("vide", "budget"); const m = M(); m.partiel = `${m.cle}-18`; m.depenses = [{ ...budgetDuMois(m, { id: "c", nom: "Courses", budget: null, compte: m.comptes[0].id, ops: [] }, 35000, new Date(`${m.cle}-18T12:00`)) }]; const part = m.depenses[0].budget; m.depenses[0].ops = [{ id: "o", montant: 4200, date: `${m.cle}-19` }];
  assert.equal(proposer(E(), m, bloc("DEPENSE | nom=Courses | montant=350"), { parcours: "budget", jour: `${m.cle}-20`, id }).mois[0].etat, "pareil"); const z = budgetDuMois(m, m.depenses[0], 70000, new Date(`${m.cle}-20T12:00`)); assert.ok(Math.abs(z.budget - 2 * part) <= 100, "deux fois plus, à partir du même jour"); assert.equal(z.mois, 70000);
});
test("le message de la baguette collé à la place de la réponse n’est jamais lu", () => {
  monde("vide", "epargne"); const t = message(E(), M(), "epargne", le(3)); assert.ok(estMessage(t)); assert.equal(estReponse(t), false); assert.equal(lireReponse(t).lignes.length, 0); const suite = `${t}\n\nMON CAP\nCHARGE | nom=Cantine | montant=61\nFIN\nCopie ce bloc et colle-le dans Mon Cap, avec la baguette.`; assert.deepEqual(lireReponse(suite).lignes.map((l) => l.v.nom), ["Cantine"]); assert.ok(estReponse(suite));
  assert.equal(estReponse(t.slice(0, t.indexOf("Ce que veut dire"))), false, "copié à moitié");
});
test("un code ou un numéro de compte collé par erreur n’est pas réaffiché", () => {
  const R = lireReponse(["MON CAP", "Mon IBAN : FR76 3000 6000 0112 3456 7890 189 et mot de passe Exemple123!", "CHARGE | nom=Eau | montant=5", "FIN"].join("\n")).refus; assert.equal(R.length, 1); assert.doesNotMatch(JSON.stringify(R), /3000|Exemple123/); assert.match(R[0].raison, /ne la garde pas/);
});
test("placements : BTC est Bitcoin, le total d’un PEA déjà détaillé est refusé, un nouveau cours et un dividende sont pris", () => {
  monde("vide", "patrimoine"); E().actifs = [{ id: "b", nom: "Bitcoin", classe: "bitcoin", quantite: 0.15, prix: 6000000, valeur: 900000, maj: le(1) }, { id: "a", nom: "Action Exemple", classe: "action", enveloppe: "pea", plateforme: "Courtier", quantite: 30, prix: 17000, valeur: 510000, maj: le(1) }];
  const lire = (...L) => proposer(E(), M(), bloc(...L), { parcours: "patrimoine", jour: le(15), id }), P = lire(`PLACEMENT | nom=BTC | type=Bitcoin | quantite=0,15 | prix=64000 | valeur=9600 | date=${le(15)}`, "PLACEMENT | nom=PEA Courtier | type=PEA | etablissement=Courtier | valeur=26550", `PLACEMENT | nom=Action Exemple | type=Action | compte=PEA | prix=176 | date=${le(15)}`, "PLACEMENT | nom=Autre action | type=Action | compte=CTO | quantite=50 | valeur=2500 | dividendes_an=170");
  assert.equal(P.patrimoine.length, 3); assert.equal(P.patrimoine[0].nom, "Bitcoin"); assert.equal(rapprocher([P.patrimoine[0]], E().actifs)[0].actif, "b"); assert.match(P.refus[0].raison, /déjà détaillé : « Action Exemple »/); assert.deepEqual([P.patrimoine[1].quantite, P.patrimoine[1].prix, P.patrimoine[1].valeur], [30, 17600, 528000]); assert.equal(P.patrimoine[2].fiche.divPart, 340);
  E().actifs.push({ id: "p", nom: "PEA Courtier", classe: "pea", plateforme: "Courtier", valeur: 535000 }, { id: "b2", nom: "BTC", classe: "bitcoin", quantite: 0.15, prix: 6400000 }); assert.deepEqual(ausculterPatrimoine(E()).L.map((t) => t.cle).sort(), ["copie:b,b2", "total:p"]);
});
test("un crédit, une maison, un PER ou un ETF sous un autre nom : une question, jamais un double d’office", () => {
  monde("vide", "patrimoine"); E().actifs = [{ id: "m", nom: "Maison", classe: "residence", valeur: 21000000, maj: le(1) }, { id: "c", nom: "Crédit maison", classe: "credit-immo", valeur: 9000000, mensualite: 80000, maj: le(1) }, { id: "p", nom: "PER", classe: "per", enveloppe: "per", valeur: 700000, maj: le(1) }, { id: "v", nom: "Assurance vie Exemple", classe: "assurance-vie", enveloppe: "assurance-vie", plateforme: "Exemple", valeur: 3100000, maj: le(1) }, { id: "e", nom: "ETF Monde", classe: "etf", enveloppe: "pea", quantite: 12, prix: 5000, valeur: 60000, maj: le(1) }];
  const X = ["PLACEMENT | nom=Résidence principale | type=Résidence principale | valeur=215000", "DETTE | nom=Prêt immobilier | type=Crédit immobilier | reste=89300 | mensualite=800", "PLACEMENT | nom=Plan épargne retraite | type=PER individuel | valeur=7000", "PLACEMENT | nom=Exemple Avenir | type=Fonds euros | compte=Assurance vie | etablissement=Exemple | valeur=31000", "PLACEMENT | nom=ETF MSCI World | type=ETF | compte=PEA | quantite=12 | prix=51"].map((l) => `${l} | date=${le(10)}`), P = proposer(E(), M(), bloc(...X), { parcours: "patrimoine", jour: le(15), id });
  const R = rapprocher(P.patrimoine, E().actifs); assert.deepEqual(R.map((r) => [r.etat, r.choix.join()]), [["proche", "m"], ["proche", "c"], ["proche", "p"], ["proche", "v"], ["proche", "e"]]);
  integrer(E(), R.map((r) => ({ ligne: r.ligne, actif: r.choix[0], classe: r.classe })), { jour: le(15), id }); assert.equal(E().actifs.length, 5); assert.equal(E().actifs[1].valeur, 8930000);
  const S = proposer(E(), M(), bloc(...X), { parcours: "patrimoine", jour: le(15), id }); assert.deepEqual(rapprocher(S.patrimoine, E().actifs).map((r) => r.actif), ["m", "c", "p", "v", "e"], "la fois d’après, elle est reconnue");
  assert.equal(rapprocher(proposer(E(), M(), bloc("DETTE | nom=Prêt travaux | type=Crédit immobilier | reste=12000 | mensualite=150"), { parcours: "patrimoine", jour: le(15), id }).patrimoine, E().actifs)[0].etat, "nouveau");
});
test("une charge oubliée, passée depuis le solde, compte ; d’avant le solde, non", () => {
  monde("simple", "budget"); const m = M(); m.genere = Date.now(); for (const c of m.comptes) { c.solde ??= 100000; c.soldeLe = le(2); } const c = m.comptes[0], fin = (X) => bilan(X.mois[m.cle]).finApres;
  const P = proposer(E(), m, bloc("CHARGE | nom=Club des petits | montant=45 | jour=10", "CHARGE | nom=Cotisation | montant=20 | jour=1"), { parcours: "budget", jour: le(12), id }); peser(E(), m.cle, P.mois, fin, { jour: le(12), id }); assert.deepEqual(P.mois.map((r) => r.effet), [-4500, 0]); assert.ok(c);
});
test("sans compte indiqué, le compte joint d’abord, et c’est dit", () => {
  monde("vide", "budget"); const P = proposer(E(), M(), bloc("PERSONNE | nom=Ana", "PERSONNE | nom=Léo", "COMPTE | nom=Compte courant | personne=Ana | solde=100", "COMPTE | nom=Compte joint | solde=900", "CHARGE | nom=Box | montant=30", "CHARGE | nom=Eau | montant=20"), { parcours: "budget", jour: le(3), id });
  assert.ok(P.mois.filter((r) => r.quoi === "charges").every((r) => r.dit.some((t) => t.includes("Compte joint")))); assert.deepEqual(P.poser.map((x) => [x.l, x.n]), [["charges", 2]], "la page demande : elles partent de quel compte ?");
});
test("même montant et même jour sous un tout autre nom : une question", () => {
  monde("vide", "epargne"); M().charges = [{ id: "s", nom: "Sport", montant: 2499, jour: 14, etat: "avenir", compte: M().comptes[0].id }, { id: "t", nom: "Assurance", montant: 4000, jour: null, etat: "avenir", compte: M().comptes[0].id }]; const P = dit("CHARGE | nom=Club Exemple | montant=24,99 | jour=14", "CHARGE | nom=Cantine | montant=40"); assert.deepEqual(P.mois.map((r) => [r.nom, !!r.doute, r.sur]), [["Club Exemple", true, false], ["Cantine", false, true]]);
});
test("un virement vers un livret n’est pas une facture", () => {
  monde("vide", "epargne"); const P = dit("CHARGE | nom=Virement Livret A | montant=200 | jour=3", "CHARGE | nom=Frais assurance vie | montant=10"); assert.deepEqual(P.mois.map((r) => [r.nom, r.choix ?? null]), [["Virement Livret A", "hors"], ["Frais assurance vie", null]]); assert.equal(retenir(P.mois[0], "hors"), null); ecrire(P, { "Virement Livret A": "autre" }); assert.ok(M().charges.some((c) => c.nom === "Virement Livret A"));
  assert.ok(ausculterMois(E(), M()).L.some((t) => t.cle.startsWith("cote:")));
});
test("« ETF Amundi S&P500 » et « Amundi S&P 500 » sont la même ligne", () => { assert.ok(ressemble("ETF Exemple S&P500 UCITS", "Exemple S&P 500")); assert.ok(!ressemble("Exemple S&P 500", "Exemple Nasdaq 100")); });
test("une aide a un sigle et un nom long : jamais comptée deux fois", () => {
  for (const [a, b] of [["APL", "Aide au logement"], ["APL", "Allocation logement"], ["RSA", "Revenu de solidarité active"], ["AAH", "Allocation aux adultes handicapés"], ["Prime d’activité", "Prime activité Caf"]]) assert.equal(semblable(a, b), "meme", `${a} / ${b}`);
  for (const [a, b] of [["Téléphone", "SFR"], ["Sport", "Basic Fit"], ["Transports", "Navigo"]]) assert.equal(semblable(a, b), "proche", `${a} / ${b}`); assert.equal(semblable("Aide au logement", "Loyer"), "");
  monde("vide", "budget"); const c = M().comptes[0].id; M().revenus = [{ id: "a", nom: "APL", montant: 29000, jour: 25, etat: "avenir", compte: c }]; const P = dit("REVENU | nom=Aide au logement | montant=290 | jour=25"); assert.ok(!P.mois.some((r) => r.etat === "neuf" && r.sur));
  M().revenus.push({ id: "b", nom: "Aide au logement", montant: 29000, jour: 25, etat: "avenir", compte: c }); const t = ausculterMois(E(), M()).L.find((x) => x.cle.startsWith("revenu:")); assert.equal(t?.geste.id, "b"); assert.equal(t.sur, false);
});
test("un IBAN glissé dans une ligne part, un code ISIN reste, un nom trop long se coupe entre deux mots", () => {
  const l = lireReponse("MON CAP\nPLACEMENT | nom=Livret A | valeur=5500 | etablissement=FR76 3000 6000 0112 3456 7890 189\nPLACEMENT | nom=Exemple Monde | isin=IE00B4L5Y983 | quantite=3 | prix=90\nFIN"); assert.ok(!JSON.stringify(l).includes("3000 6000")); assert.equal(l.lignes[1].v.isin, "IE00B4L5Y983"); assert.equal(l.lignes.length, 2); assert.match(JSON.stringify(l.refus), /Je l’ai retiré/);
  monde("vide", "budget"); const P = dit("CHARGE | nom=Cotisation annuelle (association des habitants du grand quartier) | montant=12 | jour=9"); assert.equal(P.mois[0].nom, "Cotisation annuelle");
});
test("« Autres dépenses » déjà noté : reconnu, jamais un deuxième, et dit à l'IA", () => {
  monde("vide", "budget"); const c = M().comptes[0].id; M().depenses = [{ id: "s", nom: "Autres dépenses", icone: "package", budget: 15000, compte: c, ops: [], fin: true }];
  for (const nom of ["Autres dépenses", "Autres dépense"]) { const P = dit(`DEPENSE | nom=${nom} | montant=150`); assert.deepEqual(P.mois.map((r) => r.etat), ["pareil"], nom); }
  assert.match(message(E(), M(), "budget", `${M().cle}-10`), /DEPENSE « Autres dépenses »/); M().depenses[0].budget = null; assert.equal(dit("DEPENSE | nom=Autres dépenses | montant=90").mois[0].etat, "complete");
});
test("le reste d'un crédit daté de la prochaine échéance vaut pour aujourd'hui", () => {
  monde("vide", "patrimoine"); const cle = M().cle; E().actifs = [{ id: "k", nom: "Crédit auto", classe: "credit-auto", valeur: 642000, maj: `${cle}-02`, mensualite: 21580 }];
  const P = proposer(E(), M(), lireReponse(`MON CAP\nDETTE | nom=Crédit auto | reste=6225,40 | mensualite=215,80 | date=${cle}-15\nFIN`), { parcours: "patrimoine", jour: `${cle}-12`, id: () => "z" }); assert.equal(P.patrimoine[0].valeur, 622540); assert.equal(P.avis.length, 0);
});
test("une IA qui sort du format : tout est lu juste, ou dit, rien ne se perd en silence", () => {
  const lu = (t) => lireReponse(t), un = (t) => lu(`MON CAP\n${t}\nFIN`).lignes[0]?.v;
  assert.equal(un("COMPTE | nom=Compte courant | solde=1.850").solde, 185000); assert.equal(un("CHARGE | nom=Loyer | montant=1.050 | jour=5").montant, 105000);
  for (const t of ["montant=131,88 par an", "montant=131,88 €/an", "montant=131,88 | frequence=annuelle", "montant=131,88 | periodicite=an"]) assert.deepEqual([un(`CHARGE | nom=Vidéo | ${t}`).montant, un(`CHARGE | nom=Vidéo | ${t}`).frequence], [13188, 12], t);
  const an = lu("MON CAP\nDEPENSE | nom=Cadeaux | montant=600 /an\nFIN"); assert.deepEqual([an.lignes[0].v.montant, an.lignes[0].v.total.montant], [5000, 60000], "600 € par an, c’est 50 € par mois, et l’aperçu montre la division");
  const deux = lu("| CHARGE | Gaz | 55 |\nMON CAP\nDEPENSE | nom=Cadeaux | montant=30\nDEPENSE | Beauté | 25\nCHARGE | Box | 30 | le 7\nCHARGE | Sport | 12 | 40 | oui\nFIN\nEt encore :\nMON CAP\nDEPENSE | nom=Tabac | montant=55\nDEPENSE | nom=Cadeaux | montant=35\nFIN");
  assert.deepEqual(deux.lignes.map((l) => [l.type, l.v.nom, l.v.montant, l.v.jour ?? null]), [["depense", "Beauté", 2500, null], ["charge", "Box", 3000, 7], ["depense", "Tabac", 5500, null], ["depense", "Cadeaux", 3500, null]]); assert.match(JSON.stringify(deux.refus), /Sport/); assert.match(JSON.stringify(deux.refus), /Gaz.*en dehors du bloc/);
  const en = lu("MON CAP\n1. **EXPENSE** | name=Food | amount=300\nINCOME | name=Salary | amount=1800 | day=28\nACCOUNT | name=Compte courant | balance=900\nCHARGE | nom=Téléphone | prix=15\nDEBT | name=Prêt | remaining=5000\nFIN"); assert.equal(en.refus.length, 0); assert.deepEqual(en.lignes.map((l) => l.type), ["depense", "revenu", "compte", "charge", "dette"]); assert.equal(en.lignes[1].v.nom, "Salaire"); assert.equal(en.lignes[2].v.solde, 90000); assert.equal(en.lignes[4].v.reste, 500000);
  monde("vide", "budget"); assert.match(dit("DEPENSE | nom=Restaurant | montant=environ 90").mois[0].dit.join(" "), /approximatif/);
});
test("patrimoine : le compte courant donné en espèces ne compte pas deux fois, deux ETF Monde font poser la question", () => {
  monde("riche", "patrimoine"); const P = proposer(E(), M(), bloc("PLACEMENT | nom=Compte courant | type=Espèces | valeur=800", "PLACEMENT | nom=Espèces à la maison | type=Espèces | valeur=100", "PLACEMENT | nom=ETF World | type=ETF | compte=PEA | quantite=100 | prix=95", "PLACEMENT | nom=ETF World ex Europe | type=ETF | compte=PEA | quantite=3 | prix=95"), { parcours: "patrimoine", jour: le(3), id }), x = (nom) => P.patrimoine.find((a) => a.nom === nom);
  assert.equal(x("Compte courant").classe, "compte-courant"); assert.equal(x("Espèces à la maison").classe, "especes"); assert.deepEqual(x("ETF World").peut, [E().actifs.find((a) => a.nom === "ETF Monde").id]); assert.equal(x("ETF World ex Europe").peut, undefined);
  const avant = avoir().net; E().actifs.push({ id: "cc", classe: "compte-courant", nom: "Compte courant", valeur: 80000, plateforme: "" }); assert.equal(avoir().net, avant);
});
