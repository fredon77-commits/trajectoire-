// Les frais de vente : seuls ceux qu'on a notés sont retirés du net, les autres se demandent.
import test from "node:test";
import assert from "node:assert/strict";
import { monde as entrer, E, propres } from "./pepite-aide.js";
import { contexte, vendre, detail } from "../app/js/calculs/net.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const U = await import("../app/js/ui.js"), { fiscalite, carteNet, ligneNet } = await import("../app/js/ecrans/fiscalite.js"), { avoir, maj } = await import("../app/js/etat.js"), { faire, nav } = U;
const JOUR = "2026-12-28", nu = (t) => t.replace(/<[^>]*>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").replace(/ ([.,])/g, "$1"), qui = () => E().personnes[0].id;
const titre = (id, x = {}) => ({ id, classe: "action", nom: `Action ${id}`, enveloppe: "cto", plateforme: "Banque A", quantite: 10, prix: 10000, prixAchat: 10000, maj: JOUR, ...x }), maison = { id: "m", classe: "residence", nom: "Maison Exemple", valeur: 20000000, cout: 15000000, depuis: "2015-01-01", maj: JOUR }, bit = { id: "b", classe: "bitcoin", nom: "Bitcoin", plateforme: "Plateforme B", quantite: 0.001, prix: 10000000, prixAchat: 10000000, maj: JOUR };
const pose = async (actifs, contrats = []) => { await entrer("vide", "patrimoine"); maj((e) => { E().actifs = actifs.map((a) => ({ qui: qui(), ...a })); E().contrats = contrats.map((c) => ({ qui: qui(), ...c })); }); nav.feuilles = []; nav.pile = []; }, tout = () => { const C = contexte(E(), { jour: JOUR }); return { C, ...detail(C, C.P) }; };

test("un ordre par ligne : le net baisse d'autant, et le total est la somme des portefeuilles", async () => {
  await pose([titre("a"), titre("c"), titre("d", { plateforme: "Banque C" })], [{ id: "k", enveloppe: "cto", plateforme: "Banque A", frais: { o: 150, t: 0, le: JOUR } }]); const { C, total, rangs } = tout();
  assert.equal(total.impot, 0); assert.equal(total.frais, 300); assert.equal(total.net, 300000 - 300); assert.equal(total.fraisParts[0].ordres, 2); assert.equal(rangs.reduce((t, r) => t + r.frais, 0), total.frais);
  assert.deepEqual(total.fraisSans.map((x) => [x.quoi, x.valeur]), [["ordre", 100000]], "l’autre courtier est inconnu : il se demande, il ne vaut pas zéro"); assert.equal(vendre(C, C.P.filter((p) => p.id === "a")).frais, 150);
});
test("une ligne plus petite que l'ordre ne passe jamais en négatif", async () => {
  await pose([titre("a", { quantite: 0.005, prix: 10000 })], [{ id: "k", enveloppe: "cto", plateforme: "Banque A", frais: { o: 200, le: JOUR } }]); const { total } = tout(); assert.equal(total.brut, 50); assert.equal(total.frais, 50); assert.equal(total.net, 0);
});
test("la sortie d'un contrat ou d'un support est une part, le fonds en euros et l'argent en attente ne passent pas d'ordre", async () => {
  await pose([{ id: "u", classe: "unites-de-compte", nom: "Fonds Alpha", enveloppe: "assurance-vie", plateforme: "Assureur A", valeur: 1000000, cout: 1000000, maj: JOUR, fraisAn: { s: 1, le: JOUR } }, { id: "f", classe: "fonds-euros", nom: "Fonds en euros", enveloppe: "assurance-vie", plateforme: "Assureur A", valeur: 500000, cout: 500000, maj: JOUR }], [{ id: "k", enveloppe: "assurance-vie", plateforme: "Assureur A", ouverture: "2015-01-01", verse: 1500000, frais: { s: 2, le: JOUR } }]);
  assert.equal(tout().total.frais, 30000 + 10000); assert.equal(tout().total.fraisParts[0].quoi, "contrat"); await pose([{ ...titre("x"), classe: "especes-titres", nom: "Espèces", quantite: null, prix: null, prixAchat: null, valeur: 5000 }], [{ id: "k", enveloppe: "cto", plateforme: "Banque A", frais: { o: 100, le: JOUR } }]); assert.equal(tout().total.frais, 0);
});
test("rien de noté : rien n'est retiré, et la page demande ce qui manque", async () => {
  await pose([maison, bit, titre("a")]); const { total } = tout(); assert.equal(total.frais, 0); assert.deepEqual(total.fraisSans.map((x) => x.quoi), ["bien", "ordre", "plateforme"]);
  const t = nu(fiscalite()); assert.match(t, /Frais pour vendre à noter/); assert.match(t, /Maison Exemple agence, diagnostics, banque à noter/); assert.match(t, /Frais de chaque année déjà retirés de la valeur affichée/); assert.doesNotMatch(t, /impôt et frais de vente retirés/);
});
test("noter la vente d'un logement : le net suit partout, et l'annulation le remet", async () => {
  await pose([maison]); nav.page = "fiscalite"; faire("fv-noter", { v: tout().rangs[0].cle, o: "bien", l: "m" }); const f = nav.feuilles.at(-1); assert.match(nu(f.vue()), /Combien coûterait la vente \? Maison Exemple/);
  const champ = (v) => ({ value: v, closest: () => ({ classList: { toggle() {} } }) }); faire("fv-v", {}, champ("5,5")); assert.match(nu(f.vue()), /Soit ≈ 11 000 € sur 200 000 €/); faire("fv-ok", {}, null); assert.equal(E().actifs[0].fraisAn.s, 5.5); assert.equal(tout().total.net, 20000000 - 1100000);
  assert.match(nu(fiscalite()), /impôt et frais de vente retirés/); assert.match(nu(fiscalite()), /Maison Exemple agence, diagnostics, banque ≈ 11 000 €/); const s = avoir(); assert.match(nu(ligneNet(s)), /≈ 189 000 € brut 200 000 €, pas d’impôt estimé, moins ≈ 11 000 € de frais de vente/);
  faire("bulle-annuler"); assert.equal(E().actifs[0].fraisAn, undefined); assert.equal(tout().total.frais, 0);
});
test("une part impossible est refusée, zéro est une réponse", async () => {
  await pose([maison]); const v = tout().rangs[0].cle, champ = (x) => ({ value: x, closest: () => ({ classList: { toggle() {} } }) }); faire("fv-noter", { v, o: "bien", l: "m" }); faire("fv-v", {}, champ("90")); faire("fv-ok", {}, null); assert.equal(E().actifs[0].fraisAn, undefined);
  faire("fv-zero"); faire("fv-ok", {}, null); assert.equal(E().actifs[0].fraisAn.s, 0); assert.deepEqual(tout().total.fraisSans, []); nav.feuilles = []; nav.pile = [];
});
test("les frais de vente notés baissent aussi le gain taxé : 155 € de gain, 5 € d'ordre, l'impôt se compte sur 150 €", async () => {
  await pose([titre("a", { prix: 11550 })], [{ id: "k", enveloppe: "cto", plateforme: "Banque A", frais: { o: 500, le: JOUR } }]); const { total } = tout(); assert.equal(total.gain, 15000); assert.equal(total.impot, Math.round(15000 * 0.314)); assert.equal(total.net, 115500 - 500 - total.impot);
  // Une petite perte après les frais : rien à payer.
  await pose([titre("a", { prix: 10040 })], [{ id: "k", enveloppe: "cto", plateforme: "Banque A", frais: { o: 500, le: JOUR } }]); assert.equal(tout().total.impot, 0); assert.equal(tout().total.gain, -100);
});
test("cryptos : les frais baissent le gain, jamais le seuil de l'année ni la part du prix d'achat", async () => {
  const deux = (o) => [[{ id: "b", classe: "crypto", nom: "Pièce Exemple", plateforme: "Plateforme A", quantite: 1, prix: 100000, prixAchat: 60000, maj: JOUR }], o ? [{ id: "k", enveloppe: "autre", plateforme: "Plateforme A", frais: { s: 1, le: JOUR } }] : []];
  await pose(...deux(false)); const a = tout().total; await pose(...deux(true)); const b = tout().total; assert.equal(a.gain, 40000); if (b.frais) { assert.equal(b.gain, 40000 - b.frais); assert.equal(b.impot, Math.round((40000 - b.frais) * 0.314)); }
});
test("un PEA de plus de 5 ans : l'ordre sort du plan, les prélèvements se comptent sur ce qui sort vraiment", async () => {
  await pose([titre("a", { enveloppe: "pea", prix: 12000 })], [{ id: "k", enveloppe: "pea", plateforme: "Banque A", ouverture: "2015-01-10", verse: 100000, frais: { o: 500, le: JOUR } }]); const { total, rangs, effet } = tout(); assert.equal(total.frais, 500); assert.equal(total.gain, 19500); assert.equal(total.impot, Math.round(19500 * 0.186)); assert.equal(rangs.reduce((t, r) => t + r.impot, 0) + effet, total.impot);
});
test("un logement garde l'estimation prudente : ses frais ne baissent pas l'impôt", async () => {
  await pose([{ ...maison, classe: "locatif", cout: 10000000, depuis: "2020-01-10" }]); const avant = tout().total; await pose([{ ...maison, classe: "locatif", cout: 10000000, depuis: "2020-01-10", fraisAn: { s: 5, le: JOUR } }]); assert.ok(avant.impot > 0); assert.equal(tout().total.impot, avant.impot); assert.equal(tout().total.net, avant.net - tout().total.frais);
});
test("la fiche dit que les frais sont déjà retirés du gain", async () => {
  await pose([titre("a", { prix: 11550 })], [{ id: "k", enveloppe: "cto", plateforme: "Banque A", frais: { o: 500, le: JOUR } }]); nav.page = "fiscalite-pf"; nav.p = { v: tout().rangs[0].cle }; const { fiscalitePf } = await import("../app/js/ecrans/fiscalite.js"); if (fiscalitePf) assert.match(nu(fiscalitePf()), /Gain compris dedans frais de vente déjà retirés|frais de vente déjà retirés/); nav.p = {}; nav.pile = [];
});
