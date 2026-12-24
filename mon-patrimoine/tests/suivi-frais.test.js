// Mes frais : par an, puis sur 10 et 20 ans. Chiffres inventés, calculs refaits à la main. Seuls les tarifs publiés viennent de contenu/plateformes.js.
import test from "node:test"; import assert from "node:assert/strict";
import { fraisDe, perte, avenirNet, plateformeConnue, publie, cleContrat, reglagesFrais, noterContrat, noterSupport, reglerFrais, fraisNotes } from "../app/js/calculs/frais.js";
import { positions } from "../app/js/calculs/performance.js"; import { PLATEFORMES } from "../app/js/contenu/plateformes.js"; import { classeDe } from "../app/js/calculs/mouvements.js";
const a = (id, classe, valeur, o = {}) => ({ id, classe, nom: id, valeur, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...o });
const foyer = (...actifs) => ({ personnes: [{ id: "p1", nom: "Moi" }], actifs }), lire = (e) => fraisDe(e, positions(e));
const av = (o = {}) => foyer(a("uc", "unites-de-compte", 1000000, { enveloppe: "assurance-vie", plateforme: "Assureur Exemple", ...o }));

test("sans rien savoir : zéro euro inventé, tout est à compléter", () => {
  const r = lire(av()); assert.equal(r.parAn, 0); assert.equal(r.taux, null); assert.equal(r.manque, 2); assert.equal(r.demandes, 2); assert.equal(r.contrats[0].su, false); assert.equal(perte(r.contrats, 20, 5), 0);
});
test("contrat et support s’ajoutent : 0,60 % + 1,40 % de 10 000 € font 200 € par an", () => {
  const e = av(), k = lire(e).contrats[0].cle; noterContrat(e, k, "pct", 0.6); noterSupport(e, "uc", 1.4); const r = lire(e); assert.equal(r.parAn, 20000); assert.equal(r.taux, 2); assert.equal(r.manque, 0); assert.equal(r.demandes, 2);
  // 10 ans à 5 % : 10 000 × 1,05^10 = 16 288,95 ; × 0,98^10 (0,817073) = 13 309,26 ; écart 2 979,69.
  assert.equal(perte(r.contrats, 10, 5), Math.round(1000000 * 1.05 ** 10 * (1 - 0.98 ** 10))); assert.equal(perte(r.contrats, 10, 5), 297969); assert.equal(perte(r.contrats, 1, 0), 20000);
  // Descendre à 0,5 % : 16 288,95 × (1 − 0,995^10) = 796,36 ; gardé en plus : 2 183,33.
  assert.equal(perte(r.contrats, 10, 5, 0.5), 79636); assert.equal(avenirNet(r.contrats, 10, 5, 0.5) - avenirNet(r.contrats, 10, 5), 297969 - 79636); assert.equal(perte(r.contrats, 10, 5, 3), 297969, "une cible plus haute ne change rien");
});
test("des frais fixes : 24 € par an, 240 € en dix ans sans rendement, disparus si la cible est plus basse", () => {
  const e = av(), k = lire(e).contrats[0].cle; noterContrat(e, k, "fixe", 2400); const r = lire(e); assert.equal(r.parAn, 2400); assert.equal(perte(r.contrats, 10, 0), 24000); assert.equal(perte(r.contrats, 10, 0, 0.1), Math.round(1000000 * (1 - 0.999 ** 10))); assert.equal(perte(r.contrats, 10, 0, 1), 24000);
});
test("un tarif publié est repris seulement quand le contrat est sûr", () => {
  assert.equal(plateformeConnue("Trade Republic", "pea").sure, true); assert.equal(plateformeConnue("BoursoBank", "pea").pf.id, "boursobank"); assert.equal(plateformeConnue("Linxea", "assurance-vie").sure, false); assert.equal(plateformeConnue("Ma banque", "pea"), null); assert.equal(plateformeConnue("", "pea"), null); assert.equal(plateformeConnue("Trade Republic", "assurance-vie"), null);
  const lucya = PLATEFORMES.find((x) => x.id === "lucya"), C = (id) => classeDe({ classe: id }); assert.equal(publie(lucya, "assurance-vie", C("etf")).pct, 0.5); assert.equal(publie(lucya, "assurance-vie", C("fonds-euros")).pct, 0.7); assert.equal(publie(lucya, "assurance-vie", C("assurance-vie")), null, "un contrat entier mélange les supports");
  assert.equal(publie(PLATEFORMES.find((x) => x.id === "fortuneo"), "per", C("etf")), null, "frais du PER non confirmés"); const x = PLATEFORMES.find((y) => y.id === "xtb"); assert.equal(publie(x, "pea", C("etf"), 24999900).pct, 0); assert.equal(publie(x, "pea", C("etf"), 25000100), null, "au-delà de 250 000 €, la grille change");
  const e = foyer(a("etf", "etf", 1000000, { enveloppe: "assurance-vie", plateforme: "Lucya Cardif (assurancevie.com)" }), a("eur", "fonds-euros", 1000000, { enveloppe: "assurance-vie", plateforme: "Lucya Cardif (assurancevie.com)" })), r = lire(e);
  assert.equal(r.parAn, 5000 + 7000); assert.deepEqual(r.contrats[0].taux, [0.5, 0.7]); assert.equal(r.contrats[0].origine, "publie"); assert.equal(r.manque, 1, "il manque les frais propres de l’ETF"); noterContrat(e, r.contrats[0].cle, "pct", 1); assert.equal(lire(e).parAn, 20000); assert.equal(lire(e).contrats[0].origine, "toi"); noterContrat(e, r.contrats[0].cle, "pct", null); assert.equal(lire(e).parAn, 12000); assert.deepEqual(e.frais.env, {});
});
test("un nom approchant est proposé, et compté seulement si la personne confirme", () => {
  const e = av({ classe: "etf", plateforme: "Linxea" }), r = lire(e); assert.equal(r.parAn, 0); assert.equal(r.contrats[0].propose.id, "linxea"); noterContrat(e, r.contrats[0].cle, "de", "linxea"); const s = lire(e); assert.equal(s.parAn, 5000); assert.equal(s.contrats[0].propose, null);
});
test("un minimum par an remplace le pourcentage : 48 € plutôt que 0,12 % de 1 000 €", () => {
  const e = (v) => foyer(a("or", "or", v, { enveloppe: "metaux", plateforme: "BullionVault" })); assert.equal(lire(e(100000)).parAn, 4800); assert.equal(lire(e(10000000)).parAn, 12000);
});
test("les livrets, les logements et les crédits n’ont rien à faire ici", () => {
  assert.equal(lire(foyer(a("l", "livret-a", 500000), a("m", "residence", 20000000), a("d", "credit-auto", 300000))).contrats.length, 0); assert.deepEqual([lire(foyer()).valeur, lire(foyer()).parAn], [0, 0]);
});
test("de très grands montants et des réglages abîmés", () => {
  const e = av({ valeur: 99999999900 }); noterContrat(e, lire(e).contrats[0].cle, "pct", 2); assert.equal(lire(e).parAn, 1999999998); assert.ok(Number.isSafeInteger(perte(lire(e).contrats, 20, 12)));
  for (const f of ["x", 3, [], { env: 2, lignes: [1], rendement: "a", cible: -1 }, { env: { k: { pct: 90, fixe: -3 } } }]) { const R = reglagesFrais({ frais: f }); assert.deepEqual(R, { env: {}, lignes: {}, rendement: 5, cible: null }); }
  reglerFrais(e, "rendement", 3); assert.equal(lire(e).rendement, 3); assert.equal(cleContrat("pea|trade-republic|p1"), "pea:trade-republic:p1"); assert.match(cleContrat("a|".repeat(80)), /^[\w.:-]{1,64}$/);
});
test("les frais notés au journal, sur douze mois seulement", () => { assert.equal(fraisNotes([{ ops: [{ t: "frais", d: "2026-05-01", montant: 300 }, { t: "frais", d: "2024-05-01", montant: 900 }, { t: "frais", d: null, montant: 50 }, { t: "achat", d: "2026-05-01", montant: 7 }] }], "2025-12-24"), 300); });
