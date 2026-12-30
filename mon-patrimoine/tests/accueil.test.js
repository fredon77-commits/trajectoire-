// La page d'accueil du site : la première chose que voit quelqu'un qui n'a jamais tenu un budget.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.window = globalThis; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: true }); globalThis.document ??= { addEventListener() {}, querySelector: () => null, getElementById: () => null, body: { classList: { toggle() {}, remove() {} } } };
const Etat = await import("../app/js/etat.js"), { accueil } = await import("../app/js/ecrans/accueil.js"), { faire, nav } = await import("../app/js/ui.js"), { PALIERS } = await import("../app/js/contenu/lecons.js");
const nu = (s) => s.replace(/<[^>]+>/g, " ").replace(/[\s\u00a0\u202f]+/g, " ");

test("le calcul de la page suit ce qu’on tape, et rien n’est enregistré", () => {
  const avant = JSON.stringify(Etat.E); assert.match(nu(accueil()), /Il devrait te rester 190 €/); assert.match(nu(accueil()), /Chiffres d’exemple/);
  faire("ac-montant", { k: "compte" }, { value: "50" }); faire("ac-montant", { k: "rentre" }, { value: "1 200,50" }); faire("ac-montant", { k: "part" }, { value: "1300" });
  const t = nu(accueil()); assert.match(t, /Il risque de te manquer 49,50 €/); assert.match(t, /Rien n’est enregistré ici/); assert.doesNotMatch(t, /par jour d’ici/);
  faire("ac-montant", { k: "part" }, { value: "" }); assert.match(nu(accueil()), /Il devrait te rester 1 250,50 €/); faire("ac-montant", { k: "part" }, { value: "-300" }); assert.match(nu(accueil()), /950,50 €/, "un moins tapé par habitude ne s’ajoute pas"); faire("ac-montant", { k: "part" }, { value: "abc" }); assert.match(nu(accueil()), /Je ne lis pas ce montant/); assert.doesNotMatch(nu(accueil()), /950,50 €/, "l’ancien résultat ne reste pas"); faire("ac-montant", { k: "part" }, { value: "300" }); assert.match(nu(accueil()), /950,50 €/); assert.equal(JSON.stringify(Etat.E), avant);
});
test("la mini-leçon répond une fois, avec le bon résultat", () => { faire("ac-dire", { v: "0" }); assert.match(nu(accueil()), /Pas tout à fait\. 500 moins 450 : il reste 50 €/); faire("ac-dire", { v: "1" }); assert.match(nu(accueil()), /Pas tout à fait/); });
test("tous les paliers y sont, le prix dit ce qui est gratuit et ce qui ne l’est pas, et aucun mot interdit", () => {
  const t = nu(accueil()); for (const p of PALIERS) assert.ok(t.includes(p.nom), p.nom); assert.match(t, /Budget et épargne sont gratuits\. .*Patrimoine est sur abonnement : 2,99 € par mois ou 24,99 € par an/);
  assert.doesNotMatch(t, /garanti|sans risque|100 % sécurisé|n° ?1|meilleur|fructifier|expert|agréé|certifié/i); assert.doesNotMatch(t, /\b(?:vous|votre|vos)\b/i); assert.doesNotMatch(accueil(), /[—–']s?(?=[a-zà-ü])/u);
});
test("« Commencer » ouvre la visite, et la page passe avant la visite pour une personne nouvelle", () => {
  faire("ac-go", {}); assert.equal(nav.page, "intro"); const main = readFileSync(new URL("../app/js/main.js", import.meta.url), "utf8"); assert.match(main, /E\.intro \? "choix" : E\.vus\.visite \? "intro" : "accueil"/);
});
