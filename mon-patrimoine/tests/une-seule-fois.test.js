// Un paiement ne compte qu'une fois : la charge notée à la main et la ligne lue dans un relevé, dans les deux sens. Données inventées.
import test from "node:test"; import assert from "node:assert/strict";
import { monde, E, M, propres } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.document.querySelector ??= () => null;
const U = await import("../app/js/ui.js"); await (await import("../app/js/services/moteur.js")).charger();
const { mois } = await import("../app/js/ecrans/mois.js"), Et = await import("../app/js/etat.js"), A = await import("../app/js/calculs/arbre.js"), S = await import("../app/js/calculs/scan.js"), { assainir } = await import("../app/js/calculs/surete.js"); await import("../app/js/ecrans/etapes.js");
const nu = (x) => propres(x).replace(/<[^>]*>/g, " ").replace(/[\u00a0\u202f\s]+/g, " "), e = (x) => Math.round(x * 100), el = { closest: () => null, animate() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }, J = "2026-12-28";
const poste = (id, nom, montant, date, libelle, x = {}) => ({ id, montant: e(montant), note: nom, date, sig: `${date}|${-e(montant)}|${libelle}`, compte: "tr", inclus: true, ...x });
/** Deux comptes, un relevé déjà lu sur « Banque Alpha », avec deux abonnements dans les dépenses. */
async function base(charges = [], ops = [poste("o1", "OPENAI", 21.99, "2026-12-23", "OPENAI *CHATGPT SUBSCR"), poste("o2", "Netflix", 13.99, "2026-12-10", "NETFLIX.COM"), poste("o3", "Librairie Exemple", 18.4, "2026-12-12", "CARTE LIBRAIRIE EXEMPLE")]) {
  await monde("vide", "budget"); const m = M(); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }]; U.nav.page = "mois"; U.nav.feuilles = []; U.nav.pile = [];
  Object.assign(m, { genere: +new Date(2026, 11, 1), dates: 1, comptes: [{ id: "tr", personne: "p1", nom: "Banque Alpha", solde: e(500), soldeLe: J }, { id: "ca", personne: "p1", nom: "Compte courant", solde: e(300), soldeLe: J }], charges, revenus: [], etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 },
    depenses: [{ id: "lo", nom: "Loisirs", icone: "gamepad-2", budget: e(100), compte: "tr", ops }], releves: [{ id: "r1", compte: "tr", solde: e(500), soldeAu: J, du: "2026-12-01", au: J, ops: ops.map((o) => ({ id: o.id, sig: o.sig, montant: -o.montant, ligne: "lo", inclus: true })) }] }); return M();
}
const loisirs = () => M().depenses.find((d) => d.id === "lo").ops.map((o) => o.id), taper = (nom, montant, jour, compte = "tr") => { U.faire("ligne-neuve", { l: "charges", c: compte }); const F = U.nav.feuilles.at(-1); assert.ok(F, "la fiche d’ajout"); U.faire("f-nom", {}, { value: nom }); U.faire("f-montant", {}, { value: String(montant).replace(".", ","), closest: () => ({ classList: { toggle() {} } }) }); if (jour) U.faire("f-jour", {}, { value: String(jour) }); };

test("j’ajoute ChatGPT à la main, le relevé l’a déjà : un seul paiement, et « Non » garde les deux pour de bon", async () => {
  const m = await base(), avant = Et.bilanDe(m).finApres; m.charges.push({ id: "c1", nom: "ChatGPT", icone: "sparkles", montant: e(21.99), jour: 23, compte: "tr", etat: "passe" });
  const { apresCharge } = await import("../app/js/ecrans/meme-paiement.js"); assert.equal(apresCharge(), true); assert.deepEqual(loisirs(), ["o2", "o3"]); assert.equal(M().charges.length, 1); assert.equal(M().charges[0].nom, "ChatGPT"); assert.equal(M().charges[0].montant, e(21.99)); assert.equal(M().charges[0].vuLe, "2026-12-23"); assert.equal(Et.bilanDe(M()).soldes, e(800));
  assert.match(nu(U.bulleVue()), /« ChatGPT » était déjà dans tes dépenses, payé le 23 déc\. : je ne le compte qu’une fois\. Non, garder les deux/); assert.ok(Object.values(E().appris.marchands).some((x) => x.genre === "charge" && x.nom === "ChatGPT"), "le marchand est retenu");
  U.faire("bulle-annuler"); assert.deepEqual(loisirs(), ["o1", "o2", "o3"]); assert.equal(M().charges.length, 1); assert.equal(apresCharge(), false, "la réponse est retenue"); assert.doesNotMatch(nu(mois()), /le même paiement/);
  // Et elle le reste après une réouverture du site : une clé que l'enregistrement refuse se perdrait.
  const relu = assainir(JSON.parse(JSON.stringify(E()))); assert.equal(A.doubles(relu.mois[M().cle]).filter((p) => !relu.vus.baguette[p.cle]).length, 0); assert.ok(avant);
});
test("un nom que rien ne rapproche, mais le même montant au même moment : une question, jamais un choix à ma place", async () => {
  const m = await base([], [poste("o1", "SAS Encaisse Exemple", 24.9, "2026-12-14", "PRLV SAS ENCAISSE EXEMPLE")]); m.charges.push({ id: "c1", nom: "Salle de sport", icone: "dumbbell", montant: e(24.9), jour: 14, compte: "tr", etat: "passe" });
  const { apresCharge } = await import("../app/js/ecrans/meme-paiement.js"); assert.equal(apresCharge(), false); let t = nu(mois()); assert.match(t, /« Salle de sport » : le même paiement \? 24,90 € dans tes charges, le 14\. Et « SAS Encaisse Exemple », le même montant, dans tes dépenses le 14/);
  const cle = A.doubles(M())[0].cle; U.faire("paye-non", { v: cle }); assert.doesNotMatch(nu(mois()), /le même paiement \?/); assert.deepEqual(loisirs(), ["o1"]);
  U.faire("bulle-annuler"); U.faire("paye-oui", { v: cle }); assert.deepEqual(loisirs(), []); assert.equal(M().charges.length, 1); assert.doesNotMatch(nu(mois()), /le même paiement \?/);
});
test("le même magasin, un autre montant : rien n’est réuni", async () => {
  const m = await base([], [poste("o1", "Amazon", 63.2, "2026-12-14", "AMAZON MARKETPLACE")]); m.charges.push({ id: "c1", nom: "Prime Video", icone: "tv", montant: e(6.99), jour: 14, compte: "tr", etat: "passe" }, { id: "c2", nom: "Loyer", icone: "house", montant: e(600), jour: 5, compte: "tr", etat: "passe" }); assert.deepEqual(A.doubles(M()), []);
});
test("le scan voit la même chose, et la corrige ; une charge écrite deux fois est vue même si une seule a son jour", async () => {
  const m = await base([{ id: "c1", nom: "Netflix", icone: "tv", montant: e(13.99), jour: 10, compte: "tr", etat: "passe" }]); const o = { jour: J, bilan: Et.bilanDe(m) }; let R = S.scannerMois(E(), m, o); const t = R.L.filter((x) => /^payee:/.test(x.cle)); assert.equal(t.length, 1); assert.equal(t[0].nom, "Netflix"); S.corriger(E(), "mois", m.cle, [{ t: t[0], v: "oui" }], { id: Et.id, jour: J }); assert.deepEqual(loisirs(), ["o1", "o3"]); assert.equal(M().charges.length, 1); assert.ok(!S.scannerMois(E(), M(), o).L.some((x) => /^payee:/.test(x.cle)));
  M().charges.push({ id: "c2", nom: "Box internet", icone: "wifi", montant: e(29.99), jour: 8, compte: "ca", etat: "passe" }, { id: "c3", nom: "Box internet", icone: "wifi", montant: e(29.99), compte: "ca", etat: "passe" }); assert.ok(S.scannerMois(E(), M(), o).L.some((x) => /^charge:c2,c3/.test(x.cle)));
});
test("le mois d’après : le relevé suivant retrouve la charge tout seul", async () => {
  const m = await base(); m.charges.push({ id: "c1", nom: "ChatGPT", icone: "sparkles", montant: e(21.99), jour: 23, compte: "tr", etat: "passe" }); const { apresCharge } = await import("../app/js/ecrans/meme-paiement.js"); apresCharge();
  const { classer } = await import("../app/js/calculs/classement.js"), [r] = classer([{ id: "n1", date: "2027-01-23", montant: -2210, libelle: "OPENAI *CHATGPT SUBSCR", compte: "tr" }], { charges: M().charges.map((c) => ({ ...c, etat: "avenir" })), comptes: M().comptes, postes: M().depenses, revenus: [], appris: E().appris }); assert.equal(r.genre, "charge"); assert.equal(r.poste, "c1");
});
