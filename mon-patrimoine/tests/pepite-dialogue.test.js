// La conversation guidée, jouée phrase par phrase. Chaque attendu est calculé à la main ; tout est inventé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { E, M, monde, propres } from "./pepite-aide.js";
const D = await import("../app/js/pepite/dialogue.js");
const ligne = (l) => `${l.nom} ${l.montant / 100}${l.jour ? ` j${l.jour}` : ""}${l.change === "neuf" ? "" : ` ${l.change}`}`, voir = (e) => e.lignes.map(ligne).join(", "), dire = (...P) => P.reduce((_, p) => D.entendre(p), null), photo = () => JSON.stringify(E());
const etape = (nom) => { M().etapes[nom] = 1; };

test("l'exemple du client, du début à la fin : l'étape passe au vert et tout s'annule d'un coup", () => {
  monde("vide"); M().comptes[0].solde = 100000; etape("comptes"); const avant = photo(); let e = D.ouvrir("charges");
  assert.match(e.dit, /^Dis-moi chaque charge et son montant/); assert.deepEqual([e.lignes, e.total, e.pret], [[], 0, false]);
  e = dire("loyer 600, box 25, l'électricité 80 le 12 et l'assurance de la voiture 41 euros 50"); assert.equal(voir(e), "Loyer 600, Internet 25, Électricité 80 j12, Assurance auto 41.5"); assert.equal(e.total, 74650);
  e = dire("Non, l'électricité c'est 90"); assert.equal(voir(e), "Loyer 600, Internet 25, Électricité 90 j12, Assurance auto 41.5");
  e = dire("Enlève la box"); assert.equal(voir(e), "Loyer 600, Électricité 90 j12, Assurance auto 41.5"); assert.equal(e.total, 73150);
  e = dire("Remets la box à 25"); assert.equal(e.total, 75650); assert.equal(photo(), avant, "rien n'est écrit avant le oui");
  e = dire("C'est tout"); assert.equal(propres(e.dit), "4 charges, 756,50 €. Je note ?"); assert.equal(e.pret, true); assert.equal(e.question.choix[0].texte, "Ajouter le téléphone");
  e = dire("oui"); assert.deepEqual([e.fini, e.fait.faits.length, e.fait.rates.length, e.fait.etape], [true, 4, 0, "charges"]); assert.ok(M().etapes.charges); assert.equal(M().charges.reduce((s, x) => s + x.montant, 0), 75650); assert.equal(D.etat(), null);
  e.fait.annuler(); assert.equal(M().charges.length, 0); assert.ok(!M().etapes.charges);
});
test("tout en une respiration, et une fin de phrase « c'est tout »", () => {
  monde("vide"); D.ouvrir("charges"); let e = dire("loyer six cents box vingt-cinq et c'est tout"); assert.equal(propres(e.dit), "2 charges, 625 €. Je note ?"); assert.ok(e.pret);
  e = dire("ah et l'eau 30 voilà c'est tout"); assert.equal(voir(e), "Loyer 600, Internet 25, Eau 30"); assert.ok(e.pret); e = dire("oui"); assert.equal(M().charges.length, 3);
  D.ouvrir("charges"); e = dire("cantine 45 machin truc et c'est tout"); assert.ok(!e.pret, "une partie n'a pas été comprise : pas de récapitulatif tout de suite"); assert.match(e.dit, /Je n’ai pas compris/);
});
test("le rappel d'un oubli se touche, une seule fois, et n'empêche pas de dire oui", () => {
  monde("vide"); D.ouvrir("charges"); let e = dire("loyer 600", "c'est tout"); assert.equal(e.question.choix[0].texte, "Ajouter l’électricité"); e = D.choisir(0); assert.match(e.dit, /Combien pour « Électricité, gaz »/); assert.ok(!e.pret);
  e = dire("80", "c'est tout"); assert.equal(e.question, null, "une seule fois"); assert.equal(e.total, 68000); e = dire("ok"); assert.ok(e.fini);
  monde("simple"); D.ouvrir("charges"); e = dire("supprime le loyer", "c'est tout"); assert.notEqual(e.question?.choix[0].texte, "Ajouter le loyer", "pas ce qui vient d'être enlevé"); assert.equal(e.dit, "Je supprime « Loyer » ?"); e = dire("oui"); assert.equal(e.dit, "C’est fait, j’ai supprimé « Loyer »."); assert.ok(!M().charges.some((x) => x.nom === "Loyer"));
});
test("ce qu'on dit s'affiche en direct sans rien garder", () => {
  monde("vide"); D.ouvrir("charges"); dire("loyer 600"); const e = D.entendre("box vingt", { provisoire: true }); assert.equal(voir(e), "Loyer 600, Internet 20"); assert.ok(e.provisoire); assert.equal(voir(D.etat()), "Loyer 600");
  D.entendre("c'est tout", { provisoire: true }); assert.ok(!D.etat().pret); dire("c'est tout"); D.entendre("oui", { provisoire: true }); assert.equal(M().charges.length, 0, "un oui provisoire ne note rien"); assert.ok(D.etat().pret);
});
test("plusieurs comptes : toutes les lignes sont gardées, et le compte se demande une seule fois, à la fin", () => {
  monde("couple"); M().charges = []; D.ouvrir("charges"); let e = dire("loyer 600, box 25", "l'électricité 80 euros le 12"); assert.equal(voir(e), "Loyer 600, Internet 25, Électricité 80 j12"); assert.equal(e.question, null); assert.deepEqual(e.lignes.map((l) => l.compte), [null, null, null], "le compte n'est pas encore connu, et ça se voit");
  e = dire("c'est tout"); assert.equal(e.dit, "Ces 3 lignes partent de quel compte ?"); assert.equal(e.question.choix.length, 3); assert.ok(!e.pret); assert.equal(D.valider().pret, false, "pas de oui tant que le compte manque");
  e = dire("sur le compte joint"); assert.equal(propres(e.dit), "3 charges, 705 €. Je note ?"); assert.ok(e.lignes.every((l) => l.compte === "cj")); dire("oui"); assert.deepEqual(M().charges.map((x) => [x.nom, x.montant, x.compte]), [["Loyer", 60000, "cj"], ["Internet", 2500, "cj"], ["Électricité", 8000, "cj"]]);
});
test("un compte dit pour une ligne vaut pour elle, le reste se demande, un toucher suffit", () => {
  monde("couple"); D.ouvrir("charges"); let e = dire("mutuelle 40", "cantine 30", "la mutuelle sur le compte de Noa"); assert.deepEqual(e.lignes.map((l) => l.compte), ["cn", null]);
  e = dire("c'est tout"); assert.equal(e.dit, "« Cantine », ça part de quel compte ?"); e = D.choisir(2); assert.ok(e.pret); assert.deepEqual(e.lignes.map((l) => l.compte), ["cn", "cj"]);
  e = dire("ah et l'eau 30"); assert.equal(e.lignes[2].compte, "cj", "le compte choisi sert aussi pour la suite");
});
test("une question sans réponse ne tourne jamais en boucle", () => {
  monde("couple"); D.ouvrir("charges"); let e = dire("mutuelle 40", "c'est tout"); assert.match(e.dit, /quel compte/); D.entendre("oui", { provisoire: true }); e = dire("oui"); assert.match(e.dit, /quel compte/, "ce qui est provisoire ne compte pas comme une réponse"); e = dire("c'est tout"); assert.ok(e.pret); assert.match(e.dit, /^Je mets ça sur « Alix · Compte courant », tu pourras changer\./, "le choix fait à sa place est dit");
  monde("vide"); D.ouvrir("charges"); e = dire("box 2500", "eau 30"); assert.equal(voir(e), "Eau 30"); assert.match(e.dit, /Internet/, "la question revient après"); e = dire("c'est tout", "c'est tout"); assert.ok(!/bien ça/.test(e.dit)); assert.equal(voir(D.etat()), "Eau 30");
});
test("un montant étonnant se confirme, et « non » laisse corriger", () => {
  monde("vide"); D.ouvrir("charges"); let e = dire("box 2500"); assert.deepEqual(e.question.choix.map((c) => propres(c.texte)), ["Oui, 2 500 €", "Non, 25 €", "Non, je corrige"]); assert.equal(e.lignes.length, 0);
  e = dire("non"); assert.match(e.dit, /combien/i); e = dire("29"); assert.equal(voir(e), "Internet 29");
});
test("se reprendre : une somme seule corrige la dernière ligne, « annule » enlève ce qui vient d'être dit", () => {
  monde("vide"); D.ouvrir("charges"); let e = dire("loyer 600", "euh non 650"); assert.equal(voir(e), "Loyer 650"); e = dire("box 25", "annule"); assert.equal(voir(e), "Loyer 650"); e = dire("40"); assert.match(propres(e.dit), /^40 €, c’est pour quoi/); assert.equal(voir(e), "Loyer 650");
  e = dire("laisse tomber"); assert.ok(e.fini); assert.equal(e.dit, "D’accord, je n’ai rien noté."); assert.equal(M().charges.length, 0); assert.equal(D.etat(), null);
});
test("les autres sujets : revenus, dépenses, comptes, matelas", () => {
  monde("vide"); D.ouvrir("revenus"); dire("salaire 1900 et la caf 200", "c'est tout", "oui"); assert.deepEqual(M().revenus.map((x) => [x.nom, x.montant]), [["Salaire", 190000], ["CAF", 20000]]);
  D.ouvrir("depenses"); dire("courses 300 essence 80 resto 60", "enlève le resto", "c'est tout", "oui"); assert.deepEqual(M().depenses.map((x) => [x.nom, x.budget]), [["Courses", 30000], ["Essence", 8000]]);
  D.ouvrir("comptes"); let e = dire("1250", "c'est tout"); assert.equal(propres(e.dit), "1 compte, 1 250 €. Je note ?"); dire("oui"); assert.equal(M().comptes[0].solde, 125000);
  D.ouvrir("matelas"); e = dire("200"); assert.equal(propres(e.dit), "Matelas de 200 €. Je note ?"); dire("oui"); assert.equal(M().matelas, 20000);
  monde("couple"); assert.deepEqual(D.ouvrir("comptes").ecran, ["soldes"], "mois calculé : la feuille des soldes"); M().genere = null; D.ouvrir("comptes"); dire("le mien 950 et le joint 300", "Noa 450", "c'est tout", "oui"); assert.deepEqual(M().comptes.map((c) => c.solde), [95000, 45000, 30000]);
});
test("en parcours budget, le matelas reste hors sujet", () => { monde("simple", "budget"); const e = D.ouvrir("matelas"); assert.ok(e.fini); assert.ok(!/épargne|matelas/i.test(e.dit)); assert.equal(D.etat(), null); });
test("la détresse passe avant les charges, et rien ne se perd", () => {
  monde("vide"); D.ouvrir("charges"); dire("loyer 600"); const e = dire("j'en peux plus je veux mourir"); assert.ok(e.reponse.urgence); assert.equal(voir(D.etat()), "Loyer 600"); assert.equal(M().charges.length, 0);
});
test("une demande hors sujet au milieu des charges : une réponse, et le brouillon ne bouge pas", () => { monde("vide"); D.ouvrir("charges"); dire("loyer 600"); let e = dire("raconte-moi une blague"); assert.equal(e.reponse.hors, "tout"); assert.equal(voir(D.etat()), "Loyer 600"); e = dire("foot 30"); assert.equal(voir(e), "Loyer 600, Foot 30"); });
test("changer de téléphone ou effacer ferme la conversation ; un sujet inconnu ne s'ouvre pas", () => { monde("vide"); D.ouvrir("charges"); assert.ok(D.etat()); monde("vide"); assert.equal(D.etat(), null); assert.equal(D.ouvrir("bourse"), null); assert.equal(D.entendre("loyer 600"), null); assert.equal(D.valider(), null); });
