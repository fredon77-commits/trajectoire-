// Les intérêts d'un livret tombent le 31 décembre : ce sont des intérêts, jamais un versement, et un compte relié en retard ne les efface pas. Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { E, monde, propres } from "./pepite-aide.js";
import * as Et from "../app/js/etat.js"; import { nav, faire } from "../app/js/ui.js"; import "../app/js/ecrans/actif.js";
import { changerValeur, interetsDeLAn, verserOuGagner, etatDe } from "../app/js/calculs/mouvements.js"; import { integrer } from "../app/js/calculs/rapprocher.js"; import { interetsANoter } from "../app/js/calculs/rapporte.js"; import { candidates } from "../app/js/calculs/priorites.js";
globalThis.document.querySelector ??= () => null; globalThis.document.querySelectorAll ??= () => []; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { chargerTard } = await import("../app/js/services/moteur.js"); await chargerTard();
const AN = "2026-12-31", JAN = "2027-01-02"; let k = 0; const id = () => `n${k++}`;
const lep = (x = {}) => ({ id: "l", classe: "lep", nom: "LEP Exemple", plateforme: "Banque A", valeur: 800000, maj: AN, suivi: [["2026-11-30", 800000], [AN, 800000]], ...x });

test("une hausse avec des centimes, juste après le 31 décembre, ce sont les intérêts de l'année", () => {
  assert.equal(interetsDeLAn(lep(), 818045, JAN), 2026); assert.equal(verserOuGagner(lep(), 818045, JAN), "gain", "même si le solde a été relu la veille");
  const r = changerValeur(lep(), 818045, "gain", "i", JAN).a, o = r.ops.find((x) => x.id === "i"); assert.deepEqual([o.t, o.montant, o.d], ["revenu", 18045, AN]); assert.deepEqual([r.valeur, r.maj], [818045, JAN]); assert.equal(etatDe(r).revenus, 18045);
  const t = changerValeur(lep({ maj: "2027-01-01" }), 818045, "gain", "i", JAN).a; assert.deepEqual([t.valeur, t.ops.find((x) => x.id === "i").d], [818045, AN], "relu le 1er janvier sans changement, puis crédité");
});
test("ce qui n'est pas des intérêts reste un versement", () => {
  assert.equal(interetsDeLAn(lep(), 820000, JAN), null, "200 € tout ronds"); assert.equal(interetsDeLAn(lep(), 850045, JAN), null, "plus qu'un an d'intérêts"); assert.equal(interetsDeLAn(lep(), 780012, JAN), null, "une baisse");
  assert.equal(interetsDeLAn(lep({ maj: "2026-10-01" }), 818045, "2026-12-30"), null, "avant le 31"); assert.equal(interetsDeLAn(lep({ maj: "2027-02-10" }), 818045, "2027-02-20"), null, "déjà relu bien après"); assert.equal(interetsDeLAn(lep({ maj: "2026-12-20" }), 818045, "2027-03-02"), null, "trop tard pour le savoir");
  for (const classe of ["compte-courant", "especes", "neobanque", "compte-a-terme", "assurance-vie", "etf"]) assert.equal(interetsDeLAn(lep({ classe }), 818045, JAN), null, classe);
  const a = changerValeur(lep(), 818045, "gain", "i", JAN).a; assert.equal(interetsDeLAn(a, 818045 + 1234, "2027-01-20"), null, "une seule fois par an"); assert.equal(verserOuGagner(a, 818045 + 31234, "2027-01-20"), "versement");
});
test("un compte relié qui redit son ancien montant n'efface pas celui noté ici, puis reprend la main dès qu'il bouge", () => {
  const lien = { source: "banque", id: "c:1" }, lire = (e, valeur, jour) => integrer(e, [{ actif: "l", ligne: { nom: "LEP Exemple", quantite: null, prix: null, prixAchat: null, cout: null, valeur, devise: "EUR", date: jour, lien } }], { jour, id }), e = { personnes: [{ id: "p1" }], actifs: [lep({ lien })] };
  lire(e, 800000, AN); assert.equal(e.actifs[0].lien.vu.valeur, 800000); e.actifs[0] = changerValeur(e.actifs[0], 818045, "gain", "i", "2027-01-01").a;
  lire(e, 800000, "2027-01-01"); lire(e, 800000, JAN); assert.equal(e.actifs[0].valeur, 818045, "il est en retard : rien ne bouge"); assert.equal(e.actifs[0].ops.filter((o) => !o.initial).length, 1, "aucun retrait inventé");
  lire(e, 818045, JAN); assert.equal(e.actifs[0].valeur, 818045); assert.equal(e.actifs[0].ops.filter((o) => !o.initial).length, 1, "les mêmes intérêts ne comptent pas deux fois"); lire(e, 828045, "2027-01-15"); assert.equal(e.actifs[0].valeur, 828045); assert.equal(e.actifs[0].ops.at(-1).t, "achat");
  const s = { personnes: [{ id: "p1" }], actifs: [lep({ lien })] }; lire(s, 818045, "2027-01-01"); const o = s.actifs[0].ops.find((x) => !x.initial); assert.deepEqual([o.t, o.montant, o.d], ["revenu", 18045, AN], "lus tout seuls, ils sont bien des intérêts");
});
test("la fiche le dit, laisse répondre autre chose, et le plafond ne bloque pas les intérêts", () => {
  const Vraie = globalThis.Date, T = Vraie.parse("2027-01-02T12:00:00"); globalThis.Date = class extends Vraie { constructor(...a) { super(...(a.length ? a : [T])); } static now() { return T; } }; assert.equal(Et.auj(), JAN);
  try { monde("vide", "patrimoine"); E().abo = { ...E().abo, actif: true }; E().actifs = [lep({ valeur: 1000000, suivi: [[AN, 1000000]] })]; const vue = () => propres(nav.feuilles.at(-1).vue()).replace(/<[^>]+>/g, " ").replace(/[\s\u202f\u00a0]+/g, " "), ecrire = (value) => { const el = { value, dataset: {}, closest: () => ({ classList: { toggle() {} } }) }; faire("prix-x", {}, el); return el.value; };
  faire("actif-prix", { v: "l" }); for (const t of ["1", "10", "102", "1021", "10214", "10214,2", "10214,37"]) assert.equal(ecrire(t), t, "rien n'est bloqué pendant la frappe"); assert.match(vue(), /tes intérêts de 2026, tombés le 31 décembre\. .*Mes intérêts de 2026 J’ai ajouté de l’argent Je corrige une erreur/);
  faire("prix-ou", { o: "versement" }); assert.match(vue(), /compté comme un versement/); assert.equal(ecrire("11000").replace(/\s/g, ""), "10000", "au-delà, le plafond tient toujours");
    faire("prix-ou", { o: "nouvelle" }); ecrire("10214,37"); faire("prix-ok", {}, { closest: () => ({ querySelector: () => null }), dataset: {}, classList: { add() {}, remove() {} } }); const a = E().actifs[0], o = a.ops.find((x) => !x.initial); assert.deepEqual([a.valeur, o.t, o.montant, o.d], [1021437, "revenu", 21437, AN]); } finally { globalThis.Date = Vraie; nav.feuilles = []; nav.pile = []; }
});
test("en janvier, le bilan propose de noter les intérêts qui manquent, et se tait ensuite", () => {
  const P = (a) => [{ a, c: { id: "lep", taux: "lep" }, groupe: "disponible", parts: false, valeur: a.valeur, ops: a.ops || [] }]; assert.equal(interetsANoter(P(lep()), JAN).length, 1); assert.equal(interetsANoter(P(lep()), "2026-12-30").length, 0); assert.equal(interetsANoter(P(lep({ suivi: [[JAN, 800000]] })), JAN).length, 0, "ajouté après : les intérêts sont déjà dedans");
  assert.equal(interetsANoter(P(lep({ lien: { source: "banque", id: "c:1" } })), JAN).length, 0); assert.equal(interetsANoter(P(changerValeur(lep(), 818045, "gain", "i", JAN).a), JAN).length, 0);
  const x = candidates({ interets: { an: 2026, L: [{ id: "l", nom: "LEP Exemple" }] } })[0]; assert.match(`${x.titre}. ${x.texte}`, /^Note tes intérêts de 2026\. .*« LEP Exemple »/); assert.deepEqual(x.action, ["actif-prix", { v: "l" }]);
});
