// La réponse d'une IA, collée dans la baguette : lue ligne par ligne, montrée, puis écrite seulement si on valide. Rien n'est deviné, rien de déjà noté n'est écrasé d'office.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M } from "./pepite-aide.js";
import { estReponse, lireReponse, proposer, appliquerMois } from "../app/js/calculs/reponse-ia.js";
import { message, manques, absents } from "../app/js/calculs/demande-ia.js";
import { rapprocher, integrer, aCombler } from "../app/js/calculs/rapprocher.js";
import { CLASSES } from "../app/js/contenu/classes.js";

let k = 0; const id = () => `n${k++}`, JOUR = "2026-12-27", bloc = (...L) => ["MON CAP", ...L, "FIN"].join("\n"), lu = (...L) => lireReponse(bloc(...L)).lignes[0]?.v, dit = (parcours, ...L) => proposer(E(), M(), lireReponse(bloc(...L)), { parcours, jour: JOUR, id }), ecrire = (P, tout = false) => appliquerMois(E(), M().cle, P.mois.filter((x) => x.faire && (tout || x.sur)), { jour: JOUR, id });

test("le bloc se reconnaît, avec ce qu’une IA met autour, et une phrase ordinaire non", () => {
  assert.ok(estReponse("Voici !\n```\nMON CAP\nCHARGE | nom=Loyer | montant=650\nFIN\n```\nVoilà.")); assert.ok(estReponse("**CHARGE** | nom=Loyer | montant=650\n- REVENU | nom=Salaire | montant=1900")); assert.ok(estReponse("| CHARGE | nom=Loyer | montant=650 |\n| CHARGE | nom=Eau | montant=20 |"));
  for (const t of ["", null, "loyer 650", "MON CAP", "ajoute une charge | loyer", "Charge : loyer 650 €\nRevenu : salaire 1900 €", "MON CAP\nbonjour\nFIN"]) assert.equal(estReponse(t), false, String(t)); assert.equal(lireReponse("MON CAP\nCHARGE | nom=Loyer | montant=650").coupe, true);
});
test("les montants, les jours et les dates se lisent comme les écrit une IA", () => {
  for (const [t, v] of [["650", 65000], ["1 234,56 €", 123456], ["1234.56", 123456], ["1,234.50", 123450], ["120k€", 12000000], ["45 € par mois", 4500], ["13,49 €/mois", 1349], ["-20", -2000]]) assert.equal(lu(`CHARGE | nom=Eau | montant=${t}`)?.montant, v, t);
  for (const t of ["?", "inconnu", "à compléter", "entre 20 et 30", "20 ou 30", "beaucoup", ""]) assert.equal(lu(`CHARGE | nom=Eau | jour=5 | montant=${t}`)?.montant, undefined, t); assert.equal(lu("CHARGE | nom=Eau | montant=5 | jour=le 5")?.jour, 5); assert.equal(lu("CHARGE | nom=Eau | montant=5 | jour=42")?.jour, undefined);
  assert.equal(lu("COMPTE | nom=Eau | solde=5 | date=26/12/2026")?.date, "2026-12-26"); assert.equal(lu("DETTE | nom=Eau | reste=5 | taux=1,9 %")?.taux, 1.9); assert.equal(lu("PLACEMENT | nom=Eau | valeur=5 | isin=PASUNCODE")?.isin, undefined);
});
test("une ligne incomprise est dite, jamais remplie à moitié", () => {
  const { lignes, refus } = lireReponse(bloc("CHARGE | montant=20", "PLACEMENT | nom=Truc", "n’importe quoi", "CHARGE | nom=Eau | montant=env. 20")); assert.equal(refus.length, 3); assert.deepEqual(lignes.map((l) => [l.v.nom, l.flou]), [["Eau", ["montant"]]]);
});
test("le mois : ce qui manque est coché, ce qui remplace un chiffre ne l’est pas", () => {
  monde("riche", "budget"); const m = M(), a = m.charges[0]; delete a.jour; const x = m.depenses.find((d) => !d.fin), P = dit("budget", `CHARGE | nom=${a.nom} | montant=${a.montant / 100 + 50} | jour=9`, "CHARGE | nom=Mutuelle Exemple | montant=45 | jour=7", `DEPENSE | nom=${x.nom} | montant=1`, "REVENU | nom=Prime Exemple | montant=environ 100", "CHARGE | nom=Mutuelle Exemple | montant=46");
  assert.deepEqual(P.mois.map((r) => [r.nom, r.etat, r.sur]), [[a.nom, "complete", true], [a.nom, "change", false], ["Mutuelle Exemple", "neuf", true], [x.nom, "change", false], ["Prime Exemple", "neuf", false]]); assert.deepEqual(P.refus.map((r) => r.raison), ["Cette ligne est écrite deux fois."]);
  const avant = [a.montant, x.budget]; ecrire(P); const c = M().charges; assert.equal(c.find((y) => y.id === a.id).jour, 9); assert.equal(c.find((y) => y.id === a.id).montant, avant[0]); assert.equal(c.filter((y) => y.nom === "Mutuelle Exemple").length, 1); assert.equal(M().depenses.find((y) => y.id === x.id).budget, avant[1]); assert.ok(!M().revenus.some((y) => y.nom === "Prime Exemple"));
});
test("recoller deux fois la même réponse n’ajoute rien", () => {
  monde("riche", "budget"); const L = ["CHARGE | nom=Mutuelle Exemple | montant=45 | jour=7", "DEPENSE | nom=Loisirs Exemple | montant=80", "REVENU | nom=Aide Exemple | montant=30 | jour=3"]; assert.equal(ecrire(dit("budget", ...L)).fait, 3); const P = dit("budget", ...L); assert.ok(P.mois.every((r) => r.etat === "pareil" && !r.sur)); assert.equal(ecrire(P, true).fait, 0);
});
test("un nouveau départ : personnes, comptes et soldes se remplissent d’un coup", () => {
  monde("vide", "budget"); const P = dit("budget", "PERSONNE | nom=Camille", "PERSONNE | nom=Sacha", "COMPTE | nom=Compte principal | personne=Camille | solde=1250,40 | date=2026-12-26", "COMPTE | nom=Compte principal | personne=Sacha | solde=300 | date=2026-12-26", "COMPTE | nom=Compte joint | solde=90 | date=2026-12-26", "COMPTE | nom=Vieux compte | personne=Camille | solde=5 | date=2020-01-01", "CHARGE | nom=Loyer | montant=650 | jour=5 | compte=Compte principal");
  assert.equal(P.mois.find((r) => r.nom.startsWith("Vieux")).sur, false, "un solde trop vieux n’est pas coché"); ecrire(P); const e = E(), m = M(), nom = (c) => e.personnes.find((p) => p.id === c.personne)?.nom; assert.ok(e.personnes.some((p) => p.nom === "Sacha")); assert.ok(m.comptes.every((c) => e.personnes.some((p) => p.id === c.personne)), "chaque compte a une personne qui existe"); assert.ok(m.comptes.some((c) => c.solde === 125040)); assert.ok(m.comptes.some((c) => c.solde === 30000 && nom(c) === "Sacha")); assert.ok(m.comptes.some((c) => c.solde === 9000)); assert.ok(m.charges.some((c) => c.nom === "Loyer" && c.montant === 65000 && m.comptes.some((y) => y.id === c.compte)));
});
test("le parcours budget ne reçoit ni placement ni dette, et le dit", () => {
  monde("riche", "budget"); const n = E().actifs.length, P = dit("budget", "PLACEMENT | nom=Livret Exemple | type=Livret A | valeur=100", "DETTE | nom=Prêt Exemple | reste=100"); assert.deepEqual([P.patrimoine, P.mois, P.refus.length], [[], [], 1]); assert.equal(E().actifs.length, n);
});
test("le patrimoine : chaque type proposé dans le message est relu dans la bonne famille", () => {
  monde("vide", "patrimoine"); for (const c of CLASSES.filter((x) => !["compte-courant", "decouvert"].includes(x.id))) { const l = dit("patrimoine", c.dette ? `DETTE | nom=Ligne Exemple | type=${c.nom} | reste=100` : `PLACEMENT | nom=Ligne Exemple | type=${c.nom} | valeur=100`).patrimoine[0]; assert.equal(l?.classe, c.id, c.nom); }
});
test("une ligne déjà notée est complétée, jamais écrasée par un chiffre sans date ou plus vieux", () => {
  monde("riche", "patrimoine"); const e = E(); e.actifs = [{ id: "z1", classe: "etf", nom: "ETF Exemple", enveloppe: null, plateforme: "", quantite: 10, prix: 9000, prixAchat: null, valeur: null, maj: "2026-12-20" }, { id: "z2", classe: "livret-a", nom: "Livret A", valeur: 300000, maj: "2026-12-20" }];
  const L = ["PLACEMENT | nom=ETF Exemple | type=ETF | compte=PEA | etablissement=Courtier Exemple | quantite=12 | prix_achat=80 | prix=95 | date=2025-01-01", "PLACEMENT | nom=Livret A | valeur=9999"], P = dit("patrimoine", ...L), R = rapprocher(P.patrimoine, e.actifs, { premier: "p1" }); assert.equal(P.avis.length, 2); assert.ok(P.avis.every((x) => /je garde le tien/.test(x))); assert.ok(R.every((r) => r.actif));
  integrer(e, R.map((r) => ({ ligne: r.ligne, actif: r.actif, classe: r.classe })), { jour: JOUR, id }); const [a, b] = e.actifs; assert.deepEqual([a.quantite, a.prix, a.enveloppe, a.plateforme, b.valeur], [10, 9000, "pea", "Courtier Exemple", 300000]); assert.equal(e.actifs.length, 2);
  const Q = dit("patrimoine", "PLACEMENT | nom=Livret A | valeur=3500 | date=2026-12-26"); assert.equal(rapprocher(Q.patrimoine, e.actifs, { premier: "p1" })[0].change.valeur[1], 350000, "plus récent : proposé");
});
test("une dette : sa mensualité et son taux manquants se remplissent", () => {
  const a = { id: "d", classe: "credit-immo", nom: "Crédit", valeur: 100, plateforme: "" }; assert.deepEqual(aCombler(a, { taux: 1.9, plateforme: "Banque Exemple", fiche: { mensualite: 78000 } }), { mensualite: 78000, taux: 1.9, plateforme: "Banque Exemple" }); assert.equal(aCombler({ ...a, taux: 2, mensualite: 5, plateforme: "x" }, { taux: 1.9, plateforme: "y", fiche: { mensualite: 78000 } }), null); assert.equal(aCombler(a, { taux: 1.9 }), null, "un relevé de courtier garde ses règles");
});
test("le message : les noms, ce qui manque, les règles, et aucun montant de la personne", () => {
  for (const parcours of ["budget", "epargne", "patrimoine"]) {
    monde("riche", parcours); const m = M(); m.charges[0].montant = 98765; m.comptes[0].solde = 4567891; E().actifs[0].valeur = 7654321; const t = message(E(), m, parcours, JOUR); for (const x of ["987,65", "98765", "45678", "4567891", "76543"]) assert.ok(!t.includes(x), `${parcours} ${x}`);
    for (const x of ["MON CAP", "FIN", "N’invente rien", "mot de passe", "cinq au plus", "Garde exactement les noms", m.charges[0].nom]) assert.ok(t.includes(x), `${parcours} : ${x}`); assert.ok(!/\bconseill|placement conseillé|meilleur/i.test(t)); assert.ok(t.length < 12000, `${t.length} signes`);
    if (parcours === "budget") assert.equal(t.replace(/Bourse d’études/g, "").match(/épargne|\bplacements?\b|\blivrets?\b|\bbourse\b|\bPEA\b|assurance.vie|\bETF\b|\binvest\w*|\bLEP\b|crypto|SCPI|matelas/i)?.[0], undefined); // « Bourse d’études » est un revenu
    const ex = /```\n([\s\S]*?)```/.exec(t)[1]; assert.ok(estReponse(ex)); assert.equal(lireReponse(ex).refus.length, 0, "l’exemple du message se relit lui-même"); assert.ok(manques(E(), m, parcours).length >= 0 && absents(E(), m, parcours).length);
  }
});
test("mille réponses abîmées : aucune ne casse, et aucun montant ne sort de nulle part", () => {
  let s = 7; const h = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648, un = (L) => L[Math.floor(h() * L.length)], T = ["CHARGE", "REVENU", "COMPTE", "DEPENSE", "PLACEMENT", "DETTE", "PERSONNE", "MATELAS", "TRUC", "- CHARGE", "**PLACEMENT**"], C = ["nom=Loyer", "nom=ETF Monde", "nom=", "nom=<b>x</b>", "montant=12", "montant=-5", "montant=1e9", "solde=33", "valeur=44", "quantite=0", "quantite=3", "prix=7", "reste=55", "type=ETF", "type=Licorne", "compte=PEA", "compte=Nulle part", "date=2026-02-31", "date=hier", "date=2099-01-01", "jour=31", "jour=0", "personne=Camille", "isin=IE00B4L5Y983", "taux=900", "=", "|", "nom=__proto__", "nom=constructor"];
  for (let i = 0; i < 1000; i++) {
    const parcours = un(["budget", "epargne", "patrimoine"]); monde(un(["riche", "vide", "couple"]), parcours); const texte = bloc(...Array.from({ length: 1 + Math.floor(h() * 6) }, () => [un(T), ...Array.from({ length: 1 + Math.floor(h() * 6) }, () => un(C))].join(" | "))); const P = proposer(E(), M(), lireReponse(texte), { parcours, jour: JOUR, id }); ecrire(P, true); integrer(E(), rapprocher(P.patrimoine, E().actifs, {}).map((r) => ({ ligne: r.ligne, actif: r.actif, classe: r.classe })), { jour: JOUR, id });
    const m = M(); for (const x of [...m.charges, ...m.revenus, ...m.depenses.map((d) => ({ ...d, montant: d.budget })), ...m.comptes.map((c) => ({ ...c, montant: c.solde }))]) assert.ok(x.montant === null || x.montant === undefined || Number.isInteger(x.montant), texte); assert.ok(m.comptes.every((c) => E().personnes.some((p) => p.id === c.personne)), texte); assert.ok(m.charges.every((c) => !c.compte || m.comptes.some((y) => y.id === c.compte)), texte); assert.ok(E().actifs.every((a) => CLASSES.some((c) => c.id === a.classe)), texte);
  }
});
test("le message ne cite que ce qui revient chaque mois, et dit à qui est chaque ligne quand on est plusieurs", () => {
  monde("riche", "patrimoine"); const e = E(), m = M(); e.personnes = [{ id: "p1", nom: "Camille" }, { id: "p2", nom: "Sacha" }]; m.revenus.push({ id: "u1", nom: "Intérêts Exemple", montant: 412, unefois: true, etat: "inclus" }, { id: "u2", nom: "Intérêts Exemple", montant: 90, unefois: true, etat: "inclus" }); m.charges.push({ id: "u3", nom: "Achat unique Exemple", montant: 5000, unefois: true });
  e.actifs = [{ id: "l1", classe: "lep", nom: "LEP", valeur: 500000, maj: "2026-12-01", qui: "p1", plateforme: "Banque Une" }, { id: "l2", classe: "lep", nom: "LEP", valeur: 700000, maj: "2026-12-01", qui: "p2" }];
  const t = message(e, m, "patrimoine", JOUR); assert.doesNotMatch(t, /Intérêts Exemple|Achat unique Exemple/); assert.match(t, /« LEP » \([^)]*personne=Camille\)/); assert.match(t, /« LEP » \([^)]*personne=Sacha\)/); assert.doesNotMatch(t, /il manque etablissement/, "l’établissement d’un livret n’est pas réclamé"); assert.ok(!manques(e, m, "patrimoine").some((x) => /^u\d/.test(x.id)));
  // Recollée, la réponse complète la bonne des deux lignes.
  const P = dit("patrimoine", "PLACEMENT | nom=LEP | type=LEP | etablissement=Banque Deux | personne=Sacha"), R = rapprocher(P.patrimoine, e.actifs, { premier: "p1" }); assert.equal(R[0].actif, "l2"); integrer(e, R.map((r) => ({ ligne: r.ligne, actif: r.actif, classe: r.classe })), { jour: JOUR, id }); assert.deepEqual(e.actifs.map((a) => [a.plateforme, a.valeur]), [["Banque Une", 500000], ["Banque Deux", 700000]]);
  monde("riche", "patrimoine"); assert.doesNotMatch(message(E(), M(), "patrimoine", JOUR).split("CE QUI N’EST PAS")[0], /personne=/, "seule : rien à préciser");
});
