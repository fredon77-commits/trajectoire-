import test from "node:test";
import assert from "node:assert/strict";
import "./vocal.js";
import "./pepite-aide.js";
const V = await import("../app/js/services/voix.js");
const lu = (t) => V.prononcer(t);

test("Pépite lit les sommes, les pourcentages et les sigles comme on les dit", () => {
  assert.equal(lu("Il te reste 1\u202f234,50\u00a0€ ce mois-ci."), "Il te reste 1234 euros 50 ce mois-ci.");
  assert.equal(lu("Ta box : 25 €"), "Ta box : 25 euros"); assert.equal(lu("1 €"), "1 euro"); assert.equal(lu("12,00 €"), "12 euros");
  assert.equal(lu("12 500 € à 1,7 %"), "12500 euros à 1,7 pour cent"); assert.equal(lu("−30 € puis +60 €"), "moins 30 euros puis plus 60 euros");
  assert.equal(lu("Ton PEA et ton LEP"), "Ton P E A et ton L E P"); assert.equal(lu("4,99 €/mois"), "4 euros 99 par mois");
  assert.equal(lu("••• €"), "un montant caché"); assert.equal(lu("**Bravo** : « Loyer »"), "Bravo : Loyer");
  assert.equal(lu("Voici :\n- le loyer\n- la box"), "Voici : le loyer. la box");
  assert.equal(lu("Le 12 300 personnes"), "Le 12300 personnes"); assert.equal(lu("en 2026 600 euros"), "en 2026 600 euros");
});
test("Une phrase à la fois, chacune avec son intonation", () => {
  assert.deepEqual(V.phrases("C’est noté ! On continue ? Il reste 3 étapes."), ["C’est noté !", "On continue ?", "Il reste 3 étapes."]);
  assert.ok(V.phrases(`${"un mot, ".repeat(80)}fin.`).every((p) => p.length <= 220)); assert.deepEqual(V.phrases(" … "), []);
  const q = V.jeu("On continue ?"), n = V.jeu("On continue."), d = V.jeu("Je suis là.", "douce"), f = V.jeu("Bravo !", "fete"); assert.ok(q.pitch > n.pitch && d.pitch < n.pitch && d.rate < n.rate && f.pitch > q.pitch);
  assert.ok(V.jeu("Tu as 1200 euros, 300 euros et 40 euros.").rate < n.rate);
});
test("Une autre voix se branche, se coupe, et prévient quand elle parle", async () => {
  const dits = []; let libre; V.brancher({ exclusive: true, parler: (L) => { dits.push(...L.map((x) => x.texte)); return new Promise((ok) => { libre = ok; }); }, taire: () => dits.push("coupe") });
  const E = []; const non = V.surVoix((x) => E.push(x)); assert.ok(V.parlePossible() && V.exclusive());
  const a = V.dire("Bonjour. Ça va ?"); await 0; await 0; assert.ok(V.enTrainDeParler()); libre(true); assert.equal(await a, true); assert.equal(V.enTrainDeParler(), false);
  const b = V.dire("Encore."); await 0; await 0; V.taire(); assert.equal(await b, false); assert.deepEqual(E, [true, false, true, false]); assert.ok(dits.includes("Ça va ?"));
  V.brancher({ parler: async () => { throw new Error("panne"); } }); assert.equal(await V.dire("Oui."), false); assert.equal(V.enTrainDeParler(), false); non(); V.brancher(null);
});
test("Le bouton du son posé par un autre : coupé, elle se tait ; ouvert, elle parle ; et l'appli le sait", async () => {
  const dits = [], vus = []; V.brancher({ exclusive: true, parler: async (L) => { dits.push(...L.map((x) => x.texte)); return true; }, taire() {} }); const non = V.surSon((oui, neuf) => vus.push([oui, neuf]));
  assert.ok(!V.sonPose() && !V.sonCoupe()); V.son(false); assert.ok(V.sonPose() && V.sonCoupe() && !V.choisie()); assert.equal(await V.dire("Bonjour."), false); assert.deepEqual(dits, []);
  V.son(true); V.son(true); assert.ok(!V.sonCoupe() && V.choisie()); assert.equal(await V.dire("Bonjour."), true); assert.deepEqual(vus, [[false, true], [true, false]]); non(); V.brancher(null); assert.ok(!V.sonPose());
});
test("La page d'essai garde une place au bouton du son, et ne change rien là où il n'existe pas", async () => {
  const { poserSon } = await import("../outils/beta/voix.js"); assert.equal(await poserSon({}), false); assert.equal(await poserSon({ soundButton: async () => false }), false); assert.equal(await poserSon({ soundButton: async () => { throw new Error("non"); } }), false); assert.ok(!V.sonPose());
});
