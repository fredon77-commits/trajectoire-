// Les intérêts d'un compte courant ou d'un compte chez un courtier : un revenu de plus dans « Ce que mon argent me rapporte », en moyenne sur un an, sans toucher au patrimoine. Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { E, monde, propres } from "./pepite-aide.js";
import * as Et from "../app/js/etat.js"; import * as ui from "../app/js/ui.js"; import { lignes } from "../app/js/ecrans/periodes.js"; import { moisVide } from "../app/js/calculs/budget.js";
import { comptesRemuneres, dividendes, rapporte, surUnAn } from "../app/js/calculs/rapporte.js"; import { remunere } from "../app/js/calculs/mouvements.js"; import { placementsDe } from "../app/js/calculs/declaration.js"; import { foyers } from "../app/js/calculs/profil.js";
const { nav, faire } = ui, minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { chargerTard } = await import("../app/js/services/moteur.js"); await chargerTard(); const { mesRevenus } = await import("../app/js/ecrans/rapporte.js");
const nu = (x) => propres(x).replace(/<[^>]+>/g, " ").replace(/[\s\u202f\u00a0]+/g, " ").trim(), fin = () => { nav.feuilles = []; nav.pile = []; nav.page = "mois"; }, vue = () => nu(nav.feuilles.filter((x) => !x.sort).at(-1).vue()), saisie = (v) => ({ value: String(v), dataset: {}, classList: { toggle() {} }, closest: () => ({ classList: { toggle() {} } }) });
const J = "2026-12-28", AN = 2026, B = () => lignes("biens", "tous"), ligne = () => E().actifs.find(remunere), op = (id, d, montant) => ({ id, d, t: "revenu", q: null, prix: null, montant });
const compte = (id, nom, qui, montant, ops = []) => ({ id, classe: "autre", genre: "Compte rémunéré", nom, qui, valeur: 0, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", verse: [{ id: "loyer", nom, montant, mois: 1 }], ops });
const poser = (actifs, revenus = [], gens = [["p1", "Alix"], ["p7", "Camille"]]) => {
  monde("vide", "patrimoine"); const m = { ...moisVide("2026-12"), comptes: gens.map(([p], i) => ({ id: `c${i + 1}`, personne: p, nom: "Compte courant", solde: 100000, soldeLe: J })), charges: [], depenses: [], revenus, matelas: 0, genere: Date.parse("2026-12-10T10:00"), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 } };
  Object.assign(E(), { personnes: gens.map(([id, nom]) => ({ id, nom, couleur: 1 })), actifs, mois: { "2026-12": m }, courant: "2026-12" }); fin();
};

test("un compte qui verse des intérêts s'ajoute en une feuille : il compte sur un an, pas dans le patrimoine ni dans les dividendes", () => {
  poser([]); const avant = Et.avoir().net; faire("verse-neuf", { v: "interets" }); assert.match(vue(), /Quel compte \?/); assert.doesNotMatch(vue(), /Il vaut combien|Combien tu as dedans/); assert.match(vue(), /ton patrimoine ne bouge pas/);
  faire("verse-montant", {}, saisie("2,40")); faire("verse-ok", {}, null); assert.equal(E().actifs.length, 0, "sans nom, rien ne s’ajoute"); faire("verse-nom", {}, saisie("Courtier Exemple")); faire("verse-qui", { v: "p7" }); faire("verse-ok", {}, null); fin();
  const a = ligne(); assert.deepEqual([a.nom, a.qui, a.valeur, a.verse[0].montant], ["Courtier Exemple", "p7", 0, 240]); assert.equal(Et.avoir().net, avant); assert.deepEqual(surUnAn(B(), AN, J), { verses: 0, interets: 2880, total: 2880 }); assert.equal(dividendes(B(), AN, J).L.length, 0);
  const page = nu(mesRevenus()); assert.match(page, /Intérêts de tes comptes.*Courtier Exemple.*2,40 € par mois.*Sur un an : environ 28,80 €/); assert.match(page, /Noter des intérêts reçus/); assert.doesNotMatch(page, /Attendu depuis/);
});
test("les intérêts changent chaque mois : dès deux versements notés, l'année suit leur moyenne", () => {
  poser([compte("k", "Courtier Exemple", "p1", 240, [op("a", "2026-11-01", 160)])]); assert.equal(surUnAn(B(), AN, J).interets, 2880, "un seul versement : ce que la personne a écrit");
  poser([compte("k", "Courtier Exemple", "p1", 240, [op("a", "2026-11-01", 160), op("b", "2026-12-01", 240)])]); assert.equal(comptesRemuneres(B(), AN, J)[0].dit, 200); assert.equal(surUnAn(B(), AN, J).interets, 2400); const page = nu(mesRevenus());
  assert.match(page, /2 € par mois, en moyenne/); assert.match(page, /4 € reçus en 2026\. Sur un an : environ 24 €/); const s = rapporte(B(), AN, J).sources[0]; assert.deepEqual([s.genre, s.note], ["Intérêts", 400]);
  const long = Array.from({ length: 14 }, (_, i) => op(`x${i}`, `${i < 2 ? 2025 : 2026}-${String(i < 2 ? i + 11 : i - 1).padStart(2, "0")}-01`, i < 2 ? 9900 : 100)); poser([compte("k", "Courtier Exemple", "p1", 240, long)]); assert.equal(comptesRemuneres(B(), AN, J)[0].dit, 100, "les douze derniers, pas plus");
});
test("une ligne « Intérêts » cochée dans le mois se note sur le compte de la bonne personne, une seule fois", () => {
  const R = (id, nom, montant, compte) => ({ id, nom, icone: "banknote", montant, jour: 1, compte, etat: "avenir" }), deux = () => [compte("k", "Courtier Exemple", "p1", 240), compte("l", "Courtier Exemple", "p7", 100)], cocher = (id) => Et.maj(() => { Et.M().revenus.find((x) => x.id === id).etat = "passe"; }), recus = (v) => (E().actifs.find((a) => a.id === v).ops || []).filter((o) => o.t === "revenu").map((o) => o.montant);
  poser(deux(), [R("r1", "Intérêts", 131, "c2"), R("r2", "Intérêts et dividendes", 900, "c1"), R("r3", "Intérêts du livret", 700, "c1")]); cocher("r1"); cocher("r2"); cocher("r3"); assert.deepEqual([recus("k"), recus("l")], [[], [131]]); Et.maj(() => {}); assert.deepEqual(recus("l"), [131]);
  Et.maj(() => { Et.M().revenus.find((x) => x.id === "r1").etat = "avenir"; }); assert.deepEqual(recus("l"), [], "décoché : il s’enlève");
});
test("ces intérêts entrent dans l'impôt comme des intérêts, et la ligne se modifie ou se supprime", () => {
  poser([compte("k", "Courtier Exemple", "p1", 240, [op("a", "2026-11-01", 160), op("b", "2026-12-01", 240)])]); assert.equal(placementsDe(E(), foyers(E(), AN)[0], AN, { jour: J }).interets, 400);
  faire("verse-voir", { v: "k", s: "loyer" }); assert.match(vue(), /Quel compte \?/); faire("verse-nom", {}, saisie("Banque Exemple")); faire("verse-ok", {}, null); fin(); assert.equal(ligne().nom, "Banque Exemple"); assert.equal(ligne().ops.length, 2);
  Et.remplacer(Et.relire(JSON.parse(JSON.stringify({ ...E(), v: Et.neuf().v })))); assert.equal(ligne()?.genre, "Compte rémunéré", "son type garde ses accents après un rechargement"); assert.equal(Et.relire({ ...E(), v: Et.neuf().v, actifs: [{ id: "z", classe: "autre", genre: "<b onclick=x>É" }] }).actifs[0].genre, "b onclickxÉ");
  faire("verse-voir", { v: "k", s: "loyer" }); faire("verse-suppr", {}); fin(); assert.equal(E().actifs.length, 0); faire("bulle-annuler"); assert.equal(E().actifs.length, 1); fin();
});
