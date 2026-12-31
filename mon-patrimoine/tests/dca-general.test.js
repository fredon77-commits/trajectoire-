// Un seul DCA : sur la même page, chaque portefeuille, et dans chacun tous ses supports, avec leur montant (demande de Fred, 29/12). Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict";
import { monde, E, M, propres } from "./pepite-aide.js"; import { faire, nav, taire } from "../app/js/ui.js";
import * as Etat from "../app/js/etat.js"; import { lieux } from "../app/js/calculs/lieux-dca.js"; import { retenirIA } from "../app/js/ecrans/autres-ia.js"; import * as IA from "../app/js/services/ia.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; const Plan = await import("../app/js/ecrans/plan.js"); await import("../app/js/ecrans/dca-pf.js"); await import("../app/js/ecrans/avec-ia.js"); taire?.(true);
const brut = () => Plan.plan(), nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), page = () => nu(brut()), el = (value = "") => ({ value, closest: () => ({ classList: { toggle() {} } }), classList: { add() {}, remove() {} }, getBoundingClientRect: () => ({}) });
const ligne = (nom, montant, x = {}) => ({ id: nom, nom, enveloppe: "cto", plateforme: "Courtier Exemple", montant, fait: false, actif: null, ...x }), AV = { enveloppe: "assurance-vie", plateforme: "Contrat Exemple" };
const LIGNES = () => [ligne("Fonds Alpha", 5000, AV), ligne("Fonds Bêta", 3000, AV), ligne("Fonds Gamma", 2000, AV), ligne("Action Un", 4000), ligne("Action Deux", 1000), ligne("Pièces", 2500, { enveloppe: "metaux", plateforme: "Comptoir Exemple" })];
const plan = (lignes, x = {}) => ({ montant: lignes.reduce((t, l) => t + l.montant, 0), valide: false, ecrit: true, pas: 2, rythme: "mois", lignes, ...x });
const depart = (p, actifs = []) => { monde("simple", "patrimoine"); E().actifs = actifs; delete E().vus.dcaPlis; delete E().reglages.iaAutre; M().plan = p; M().versements = []; nav.feuilles = []; nav.pile = []; nav.page = "dca"; nav.p = {}; for (const f of ["vers-plan"]) faire(f); };
const cles = () => lieux(M().plan, E().actifs, E().personnes[0].id).map((g) => g.cle), TOUS = ["Fonds Alpha", "Fonds Bêta", "Fonds Gamma", "Action Un", "Action Deux", "Pièces"];

test("les trois temps montrent chaque portefeuille et chaque support, sans rien ouvrir", () => {
  depart(plan(LIGNES())); let t = page(); for (const n of TOUS) assert.match(t, new RegExp(n)); assert.match(t, /Assurance vie, Contrat Exemple 3 supports 100 €.*Fonds Alpha.*Fonds Bêta.*Fonds Gamma.*Compte-titres, Courtier Exemple 2 supports 50 €.*Action Un.*Action Deux.*Comptoir Exemple.*Pièces.*Total 175 €/); assert.equal((brut().match(/data-i="plan-ligne-montant"/g) || []).length, 6, "chaque montant s’écrit sur la page");
  faire("plan-valider", {}, el()); t = page(); for (const n of TOUS) assert.match(t, new RegExp(n)); assert.match(t, /3 à faire.*Fonds Alpha 50 €.*2 à faire.*Action Un 40 €/); assert.equal((brut().match(/data-a="plan-cocher"/g) || []).length, 6); assert.doesNotMatch(brut(), /data-i="plan-ligne-montant"/);
  faire("dca-degeler"); t = page(); for (const n of TOUS) assert.match(t, new RegExp(n));
});
test("répartir sur la page : le compte suit, et une ligne ne saute pas pendant qu’on écrit", () => {
  const A = [{ id: "a1", nom: "Fonds Delta", classe: "obligations", ...AV, quantite: 5, prix: 1000 }, { id: "a2", nom: "Fonds Epsilon", classe: "obligations", ...AV, quantite: 5, prix: 1000 }, { id: "a3", nom: "Jeton Exemple", classe: "altcoin", enveloppe: "crypto", plateforme: "Plateforme Exemple", quantite: 1, prix: 9000 }]; depart(plan(LIGNES()), A);
  faire("plan-ligne-montant", { v: "Fonds Alpha" }, el("60")); assert.match(page(), /10 € de trop/); assert.match(page(), /Contrat Exemple 3 supports 110 €/); assert.doesNotMatch(page(), /Fonds Epsilon/); assert.match(page(), /Voir aussi 2 autres supports de ton patrimoine/);
  faire("dca-plus", { v: cles()[0] }); const rang = () => TOUS.concat("Fonds Delta", "Fonds Epsilon").sort((a, b) => brut().indexOf(`>${a}<`) - brut().indexOf(`>${b}<`)); const avant = rang(); faire("plan-ligne-montant", { v: "m-a2" }, el("5")); assert.deepEqual(rang(), avant); assert.equal(M().plan.lignes.at(-1).vers, "a2"); faire("plan-ligne-montant", { v: "m-a2" }, el("")); assert.deepEqual(rang(), avant); assert.equal(M().plan.lignes.at(-1).veille, true);
  // Un portefeuille d'un seul support tient sur une ligne, avant comme après son premier montant.
  assert.match(page(), /Plateforme Exemple Jeton Exemple/); const n = brut().split('class="dca-g"').length; faire("plan-ligne-montant", { v: "m-a3" }, el("5")); assert.equal(brut().split('class="dca-g"').length, n); assert.match(page(), /Plateforme Exemple Jeton Exemple/);
});
test("replier un portefeuille, ou tous : le site s’en souvient, et le total reste lisible", () => {
  depart(plan(LIGNES())); const [av, cto] = cles(); faire("dca-plier", { v: av }); let t = page(); assert.doesNotMatch(t, /Fonds Alpha/); assert.match(t, /Contrat Exemple 3 supports 100 €/); assert.match(t, /Action Un/); assert.equal(E().vus.dcaPlis.length, 1); Etat.remplacer(Etat.relire(JSON.parse(JSON.stringify(E())))); assert.doesNotMatch(page(), /Fonds Alpha/);
  faire("dca-plier-tout", { v: "1" }); t = page(); assert.doesNotMatch(t, /Fonds|Action/); assert.match(t, /Tout déplier/); faire("dca-plier", { v: cto }); assert.match(page(), /Action Un/); faire("dca-plier-tout", { v: "" }); assert.match(page(), /Fonds Alpha.*Action Un.*/); assert.match(page(), /Tout replier/);
});
test("cocher tout un portefeuille ne coche que lui, même après une question", () => {
  depart(plan(LIGNES())); E().majAuto = false; faire("plan-valider", {}, el()); const [av, cto] = cles(), faits = () => M().plan.lignes.filter((l) => l.fait).map((l) => l.nom);
  faire("dca-cocher-pf", { v: cto }, el()); if (nav.feuilles.length) faire("payeur", { v: M().comptes[0].id }); assert.deepEqual(faits(), ["Action Un", "Action Deux"]); assert.match(page(), /Courtier Exemple 2 supports, tout est fait/);
  nav.feuilles = []; faire("dca-cocher-pf", { v: cto }, el()); assert.equal(faits().length, 2, "déjà fait : rien ne bouge"); faire("dca-cocher-pf", { v: av }, el()); if (nav.feuilles.length) faire("payeur", { v: M().comptes[0].id }); assert.deepEqual(faits(), ["Fonds Alpha", "Fonds Bêta", "Fonds Gamma", "Action Un", "Action Deux"]);
});
test("un support qui ne reçoit plus rien reste dans son portefeuille, une seule fois, et compte dans l’ancien total", () => {
  depart(null); E().mois["2026-11"] = { ...JSON.parse(JSON.stringify(M())), cle: "2026-11", plan: plan([...LIGNES(), ligne("Action Trois", 700), ligne("Action Quatre", 300)], { valide: true }) };
  M().plan = plan([...LIGNES()], { valide: true, garde: [ligne("Action Quatre", 0, { veille: true, id: "q4" })] }); const t = page(); assert.match(t, /Courtier Exemple .*?60 € 50 €.*Action Deux.*Action Quatre Rien ce mois-ci .*?3 € 0 €.*Action Trois Rien ce mois-ci .*?7 € 0 €.*Pièces/); assert.equal(t.split("Action Quatre").length, 2); assert.match(t, /Total .*?185 € 175 €/);
});
test("ajouter un support depuis son portefeuille : il y est déjà rangé, il ne reste qu’à écrire son nom", () => {
  depart(plan(LIGNES())); faire("dca-ajouter", { v: cles()[1] }); assert.match(nu(nav.feuilles.at(-1).vue()), /Nouveau support/); faire("pl-nom", {}, el("Action Neuve")); faire("pl-montant", {}, el("12")); faire("pl-ok", {}, el()); const l = M().plan.lignes.at(-1); assert.deepEqual([l.nom, l.montant, l.enveloppe, l.plateforme], ["Action Neuve", 1200, "cto", "Courtier Exemple"]); assert.match(page(), /Courtier Exemple 3 supports 62 €/);
  faire("dca-pf-nommer", { v: cles()[1] }); faire("dpf-nom", {}, el("Mes actions")); faire("dpf-ok", {}, el()); assert.match(page(), /Mes actions Compte-titres, 3 supports 62 €/);
});
test("la Baguette DCA : un choix la première fois, un seul geste ensuite", () => {
  depart(plan(LIGNES())); assert.match(brut(), /class="btn creux" data-a="ia-prompt" data-v="dca"/, "un DCA déjà rempli : un simple bouton"); assert.doesNotMatch(brut(), /data-k="bag-dca"/); const tout = plan(LIGNES()); M().plan = null; assert.match(brut(), /<button class="carte bag-carte" data-k="bag-dca" data-a="ia-prompt" data-v="dca">/); retenirIA("chatgpt"); const t = brut(); assert.match(t, /<a class="carte bag-carte" data-k="bag-dca" href="https:\/\/chatgpt\.com\/" target="_blank" rel="noopener noreferrer" data-a="ia-vite" data-v="chatgpt" data-q="dca">/); assert.match(page(), /En un geste avec ChatGPT/);
  let copie = ""; const avant = Object.getOwnPropertyDescriptor(globalThis, "navigator"); Object.defineProperty(globalThis, "navigator", { configurable: true, value: { ...globalThis.navigator, clipboard: { writeText: async (x) => { copie = x; } } } });
  try { faire("ia-vite", { v: "chatgpt", q: "dca" }); assert.match(copie, /MON CAP DCA/); assert.equal(nav.feuilles.at(-1).cle, "avec-ia"); } finally { if (avant) Object.defineProperty(globalThis, "navigator", avant); }
  M().plan = null;
  // Son IA est branchée à la page : la carte ouvre la voie directe.
  IA.brancher({ nom: "Claude", noms: true, budget: true, demander: async () => null, remplir: async () => "" }); E().reglages.enligne = "question"; E().reglages.iaOui = IA.OUI; assert.match(brut(), /<button class="carte bag-carte" data-k="bag-dca"/); IA.brancher(null); nav.feuilles = []; nav.pile = [];
});
