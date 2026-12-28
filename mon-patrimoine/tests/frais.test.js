// Les frais : ce que coûte chaque support et chaque contrat, sur un an et sur plusieurs années.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cherchables, demander, demanderMoyennes, estDemandeFrais, lire, lireMoyennes, noterFrais, rapprocher, scannerFrais, simuler, tableauFrais } from "../app/js/calculs/frais.js";
import { positions } from "../app/js/calculs/performance.js";
import { renommerPortefeuille, clePortefeuille } from "../app/js/calculs/mouvements.js";
import { MOYENNES } from "../app/js/contenu/moyennes-frais.js";

const JOUR = "2026-12-28"; let n = 0; const id = () => `n${++n}`;
const monde = () => ({ personnes: [{ id: "p1", nom: "Alix" }], contrats: [], actifs: [
  { id: "a", classe: "etf", nom: "ETF Monde Exemple", enveloppe: "assurance-vie", plateforme: "Assureur Exemple", valeur: 1000000, ref: { type: "isin", code: "FR0000000001" } },
  { id: "b", classe: "fonds-euros", nom: "Fonds euros Exemple", enveloppe: "assurance-vie", plateforme: "Assureur Exemple", valeur: 500000 },
  { id: "c", classe: "action", nom: "Action Exemple", enveloppe: "cto", plateforme: "Courtier Exemple", valeur: 200000 },
  { id: "d", classe: "etf", nom: "ETF Monde Exemple", enveloppe: "pea", plateforme: "Courtier Exemple", valeur: 100000, ref: { type: "isin", code: "FR0000000001" } },
  { id: "l", classe: "livret-a", nom: "Livret A", valeur: 300000 }, { id: "x", classe: "credit-auto", nom: "Crédit", valeur: 100000 } ] });
const T = (E) => tableauFrais(E, positions(E, { vue: "tout" })), AV = (E) => clePortefeuille(E.actifs[0], "p1");

test("un frais inconnu reste inconnu, jamais zéro ; une action, un livret et un crédit n'en ont pas", () => {
  const E = monde(), t = T(E); assert.equal(t.an, 0); assert.equal(t.pf.length, 3); assert.equal(t.valeur, 1800000);
  // deux supports et le contrat d'assurance vie, l'ETF et le PEA, le compte-titres : six choses à trouver ; l'action est connue.
  assert.equal(t.attendus, 7); assert.equal(t.manquent, 6); assert.ok(!t.pf.some((g) => g.lignes.some((l) => ["l", "x"].includes(l.id)))); assert.equal(t.pf.flatMap((g) => g.lignes).find((l) => l.id === "c").auto, true);
});

test("les frais du support et du contrat s'ajoutent, sauf sur le fonds en euros qui a les siens", () => {
  const E = monde(); assert.ok(noterFrais(E, { actif: "a" }, { t: 0.2 }, { jour: JOUR, id })); assert.ok(noterFrais(E, { actif: "b" }, { t: 0.6 }, { jour: JOUR, id })); assert.ok(noterFrais(E, { portefeuille: AV(E) }, { t: 0.5, fixe: 1200 }, { jour: JOUR, id }));
  const g = T(E).pf[0]; assert.equal(g.supports, 2000 + 3000); assert.equal(g.contrat.an, 5000 + 1200); assert.equal(Math.round(g.an), 11200); assert.equal(g.manquent, 0); assert.equal(E.contrats.length, 1);
  // Renommer le portefeuille garde ses frais ; tout effacer enlève la fiche vide.
  renommerPortefeuille(E, AV(E), { plateforme: "Autre Assureur" }); assert.equal(T(E).pf[0].contrat.t, 0.5); assert.ok(noterFrais(E, { portefeuille: AV(E) }, { t: null, fixe: null }, { jour: JOUR, id })); assert.equal(E.contrats.length, 0); assert.equal(T(E).pf[0].contrat.sait, false);
});

test("un frais impossible n'est pas noté", () => {
  const E = monde(); for (const t of [-1, 55, NaN]) assert.equal(noterFrais(E, { actif: "a" }, { t }, { jour: JOUR, id }), false); assert.equal(E.actifs[0].fraisAn, undefined); assert.equal(noterFrais(E, { portefeuille: "rien||" }, { t: 1 }, { jour: JOUR, id }), false);
  noterFrais(E, { actif: "a" }, { t: 1, url: "javascript:alert(1)", src: "<b>x</b>" }, { jour: JOUR, id }); assert.equal(E.actifs[0].fraisAn.url, undefined);
  E.actifs[1].fraisAn = { t: "0.5" }; assert.equal(T(E).pf[0].lignes.find((l) => l.id === "b").t, null); // une valeur abîmée ne casse rien
});

test("sur plusieurs années : sans rendement, la somme des frais ; avec, l'écart grandit", () => {
  const E = monde(); noterFrais(E, { actif: "a" }, { t: 1 }, { jour: JOUR, id }); const t = T(E), [un, , dix, , vingt] = simuler(t, { taux: 0 });
  // 1 % par an pris chaque mois sur 10 000 € : 99,54 € la première année, comme à la main : 10000 × (1 − (1 − 0,01/12)^12).
  assert.ok(Math.abs(un.frais - 1000000 * (1 - (1 - 0.01 / 12) ** 12)) < 0.01); assert.ok(Math.abs(dix.frais - 1000000 * (1 - (1 - 0.01 / 12) ** 120)) < 0.01); assert.ok(Math.abs(un.ecart - un.frais) < 0.01);
  const v = simuler(t, { taux: 5 }).at(-1); assert.ok(v.ecart > v.frais && v.frais > vingt.frais); assert.ok(Math.abs(v.sans - v.avec - v.ecart) < 0.01);
  // Avec un versement de 100 € par mois et 2 % pris dessus : 24 € par an de plus.
  noterFrais(E, { portefeuille: AV(E) }, { v: 2 }, { jour: JOUR, id }); const d = simuler(T(E), { taux: 0, verse: new Map([["b", 10000]]) })[0]; assert.ok(Math.abs(d.frais - un.frais - 2400) < 0.01);
  // Des frais fixes plus gros que l'argent placé ne rendent jamais un placement négatif.
  noterFrais(E, { portefeuille: AV(E) }, { fixe: 1e7 }, { jour: JOUR, id }); assert.ok(simuler(T(E), { taux: 0 }).every((x) => x.avec >= -0.01));
});

test("le message ne contient aucun montant, et l'exemple recopié ne se note pas", () => {
  const E = monde(), t = T(E), m = demander(t, { jour: "28 décembre 2026" }); assert.ok(!/10 ?000|5 ?000|2 ?000 €|1000000/.test(m)); assert.match(m, /ETF Monde Exemple \(ISIN FR0000000001\)/); assert.equal(cherchables(t).filter((x) => x.nom === "ETF Monde Exemple").length, 1); assert.ok(!m.includes("Action Exemple"));
  assert.ok(estDemandeFrais(m)); assert.deepEqual(lire(m)?.L ?? [], []); assert.equal(lire("Bonjour"), null); assert.equal(lire("MON CAP\nCHARGE | nom=Loyer | montant=500\nFIN"), null);
  assert.ok(!demander(t, { jour: "x", noms: false }).includes("ETF Monde Exemple"));
});

test("la réponse d'une IA retrouve chaque ligne, avec sa source", () => {
  const E = monde(), t = T(E), C = cherchables(t), num = (nom, x) => C.find((y) => y.nom.includes(nom) && y.t === x).n;
  const r = lire(`Voici :\n\`\`\`\nMON CAP FRAIS\nCONTRAT | ${num("Assurance vie", "contrat")} | Assurance vie, Assureur Exemple | 0,50 % | 12 € | 0 | Conditions générales | https://exemple.fr/cg.pdf\nSUPPORT | ${num("ETF", "support")} | ETF Monde Exemple | 0,20 | DIC | https://exemple.fr/dic.pdf\nSUPPORT | 99 | Fonds Inconnu | 1,5 | DIC |\nSUPPORT | | Fonds euros Exemple | 0,6 | |\nSUPPORT | 3 | Truc | je ne sais pas | |\nFIN\n\`\`\``);
  assert.equal(r.coupe, false); assert.equal(r.L.length, 4); const x = rapprocher(t, r.L); assert.deepEqual(x.perdus, ["Fonds Inconnu"]); assert.equal(x.L.length, 3); const c = x.L.find((y) => y.t === "contrat"); assert.deepEqual([c.apres.t, c.apres.fixe, c.apres.v, c.apres.url], [0.5, 1200, 0, "https://exemple.fr/cg.pdf"]);
  assert.deepEqual(x.L.find((y) => y.nom === "ETF Monde Exemple").ids, ["a", "d"]); assert.equal(x.L.find((y) => y.nom === "Fonds euros Exemple").apres.url, null);
  // Un numéro qui ne va pas avec le nom : c'est le nom qui compte.
  assert.equal(rapprocher(t, lire(`MON CAP FRAIS\nSUPPORT | ${num("Fonds euros", "support")} | ETF Monde Exemple | 0,2 | |\nFIN`).L).L[0].nom, "ETF Monde Exemple");
  // Déjà noté pareil : rien à revoir.
  for (const v of ["a", "d"]) noterFrais(E, { actif: v }, { t: 0.2 }, { jour: JOUR, id }); assert.equal(rapprocher(T(E), r.L).L.length, 2);
});

test("le scan dit ce qui manque, ce qui a l'air faux et ce qui a vieilli", () => {
  const E = monde(); noterFrais(E, { actif: "a" }, { t: 12 }, { jour: JOUR, id }); noterFrais(E, { actif: "d" }, { t: 0.2 }, { jour: "2025-01-02", id }); const s = scannerFrais(E, T(E), { jour: JOUR }), n = (p) => s.points.find((x) => x.id === p).n;
  assert.equal(n("manque"), 3); assert.equal(n("faux"), 1); assert.equal(n("pareil"), 1); assert.equal(n("vieux"), 1); assert.ok(s.L.every((x) => x.action && x.cle && x.nom && x.dit)); assert.ok(!/trop cher|économis/i.test(JSON.stringify(s)));
  assert.equal(scannerFrais(E, T(E), { jour: JOUR, vu: () => true }).L.length, 0);
});

test("les moyennes : officielles, datées, et jamais un autre site", () => {
  for (const m of MOYENNES) { assert.match(m.src.url, /^https:\/\/www\.amf-france\.org\//); assert.ok(m.t > 0 && m.t < 5 && m.an >= 2023); assert.ok(!/—|·/.test(m.nom + m.dit)); }
  const q = demanderMoyennes(MOYENNES); assert.match(q, /amf-france\.org/); const ok = "https://www.amf-france.org/x.pdf", R = lireMoyennes(`MOYENNE | etf | 0,30 | 2026 | ${ok}\nMOYENNE | actions | 1,3 | 2026 | https://comparateur.fr/x\nMOYENNE | diversifie | 9 | 2026 | ${ok}\nMOYENNE | garde | 0,3 | 2020 | ${ok}\nMOYENNE | indiciel | 0,7 | 2031 | ${ok}\nMOYENNE | faux-amf | 1 | 2026 | https://amf-france.org.exemple.fr/`, MOYENNES, 2026);
  assert.deepEqual(R, { etf: { t: 0.3, an: 2026, url: ok } });
});
