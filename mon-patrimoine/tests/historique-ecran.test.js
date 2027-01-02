// La page « Historique » : au global, par portefeuille, par placement, et un jour précis. Données inventées.
import { E, monde, propres } from "./pepite-aide.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as X from "../app/js/etat.js";
import { nav, faire } from "../app/js/ui.js";
import { chargerTard, tardives } from "../app/js/services/moteur.js";
import { lignes, portefeuilles } from "../app/js/ecrans/periodes.js";
import "../app/js/ecrans/actif.js"; import "../app/js/ecrans/portefeuille.js";
await chargerTard(); const T = tardives(), texte = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), fin = () => { nav.feuilles = []; nav.pile = []; nav.p = {}; };
const J = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return X.auj(d); }, page = (v, o) => { nav.page = "historique"; nav.p = { v, ...(o ? { o } : {}) }; return T.historique(); };
const cent = (t) => Math.round(parseFloat(t.replace(/[^\d,−-]/g, "").replace("−", "-").replace(",", ".")) * 100);
function patrimoine() {
  const e = E(), qui = e.personnes[0].id, pea = { enveloppe: "pea", plateforme: "Courtier A", qui };
  e.actifs = [
    { id: "a1", classe: "etf", nom: "ETF Exemple", ...pea, quantite: 10, prix: 11000, maj: J(0), suivi: [[J(40), 10000], [J(8), 10900], [J(7), 10800], [J(2), 10700], [J(1), 10800]], ops: [{ id: "o1", t: "achat", d: J(40), q: 10, prix: 10000, montant: 100000 }] },
    { id: "a2", classe: "action", nom: "Société Alpha", ...pea, quantite: 2, prix: 5000, maj: J(0), suivi: [[J(8), 4500], [J(1), 5200]] },
    { id: "l1", classe: "livret-a", nom: "Livret Exemple", plateforme: "Banque Exemple", qui, valeur: 150000, maj: J(0), suivi: [[J(8), 100000], [J(3), 150000]] },
    { id: "m1", classe: "residence-principale", nom: "Maison Exemple", qui, valeur: 20000000, maj: J(3), suivi: [[J(3), 20000000]] }, { id: "d1", classe: "credit-immo", nom: "Prêt Exemple", qui, valeur: 12000000, mensualite: 80000, maj: J(3) }];
  X.maj((y) => { y.histo = [8, 7, 3, 2, 1].map((n) => ({ d: J(n), net: n > 3 ? 220000 : 8260000, brut: n > 3 ? 220000 : 20260000, comptes: 100000 })); });
}

test("« Tout » : chaque date connue avec son total, l’écart, et la maison notée après coup n’est pas un gain", async () => {
  await monde("simple", "patrimoine"); patrimoine(); const t = texte(page("tout")); assert.match(t, /Historique Tout ce que je possède/); assert.match(t, /Hier/); assert.match(t, /Il y a 1 semaine/); assert.doesNotMatch(t, /Il y a 1 mois [a-z]{3}\./, "un mois : pas encore connu, donc pas de montant"); assert.match(t, /Le site connaît ton total depuis le .*« Il y a 2 semaines » se remplira le/);
  const s = X.avoir(), H = X.histoire(); assert.ok(Math.abs(s.net - (H[0].net + H[0].comptes)) < 500000, "quatre-vingt mille euros de maison moins crédit ne tombent pas du ciel"); assert.match(t, /Index.*Maison Exemple.*Jour après jour.*Aujourd’hui/); fin();
});

test("un jour précis : les comptes, les lignes et les crédits font exactement le total de ce jour-là", async () => {
  await monde("simple", "patrimoine"); patrimoine();
  for (const n of [1, 2, 3, 7, 8]) {
    const html = propres(page("tout", J(n))), grand = +/data-k="grand" data-n="(-?\d+)"/.exec(html)[1], h = X.histoire().find((x) => x.d === J(n)); assert.equal(grand, h.net + h.comptes, J(n));
    const lus = [...html.matchAll(/class="(?:actif|tt-m)"[^>]*>.*?<\/span>\s*<span[^>]*><b>([^<]+)<\/b>/gs)].map((x) => cent(x[1])); assert.ok(lus.length >= 5); assert.ok(Math.abs(lus.reduce((a, b) => a + b, 0) - grand) <= 100, `${J(n)} : ${lus} pour ${grand}`);
  }
  const t = texte(page("tout", J(7))); assert.match(t, /Maison Exemple premier montant connu/); assert.match(t, /Crédits à rembourser/); assert.match(texte(page("tout", J(30))), /Je ne connais pas ce jour-là/); fin();
});

test("un placement : sa valeur, son gain à chaque date et depuis l’achat, et ses prix jour après jour", async () => {
  await monde("simple", "patrimoine"); patrimoine(); const t = texte(page("a:a1")); assert.match(t, /Hier [^€]*1 080 € \+20 € \(\+1,85 %\)/); assert.match(t, /Depuis l’achat [^€]*1 000 € mis \+100 € \(\+10 %\)/); assert.match(t, /Il y a 3 mois, tu ne l’avais pas encore/); assert.match(t, /110 € × 10/); assert.match(t, /Prix le plus haut/); assert.match(t, /Voir sa fiche/);
  faire("actif", { v: "a1" }); const f = (await import("../app/js/ecrans/actif.js")).actif(), g = texte(f); assert.match(g, /Sa performance, date par date.*Hier/); assert.match(f, /data-a="hi-ouvrir" data-v="a:a1"/); fin();
});

test("un portefeuille : la somme de ses lignes, et chaque ligne à un toucher", async () => {
  await monde("simple", "patrimoine"); patrimoine(); const pf = portefeuilles(lignes("biens", "tous")).find((x) => x.positions.length === 2), html = page(`pf:${pf.cle}`), t = texte(html); assert.match(t, /1 200 € aujourd’hui/); assert.match(t, /Hier [^€]*1 184 € \+16 €/); assert.match(t, /Ligne par ligne/); assert.match(html, /data-a="hi-ouvrir" data-v="a:a2"/); const d = page(`pf:${pf.cle}`, J(8)); assert.match(d, /data-n="118000"/); assert.match(texte(d), /Société Alpha 45 € × 2 90 € \+10 €/); fin();
});

test("les gestes : changer de vue, de rythme, de date, et jamais une panne sur une ligne supprimée", async () => {
  await monde("simple", "patrimoine"); patrimoine(); nav.page = "historique"; nav.p = { v: "tout" }; faire("hi-vue", { o: "placements" }); assert.equal(nav.p.v, "placements"); assert.match(texte(T.historique()), /Mon capital financier|Mes placements/); for (const o of ["semaines", "mois", "annees", "jours"]) { faire("hi-par", { o }); assert.ok(T.historique().length > 500, o); }
  faire("hi-jour", { v: "tout", o: J(2) }); assert.deepEqual(nav.p, { v: "tout", o: J(2) }); faire("hi-pas", { o: J(1) }); assert.equal(nav.p.o, J(1)); faire("hi-date", {}, { value: J(3) }); assert.equal(nav.p.o, J(3)); faire("hi-date", {}, { value: "" }); assert.equal(nav.p.o, J(3)); faire("hi-date", {}, { value: "2999-01-01" }); assert.equal(nav.p.o, X.auj());
  assert.match(texte(page("a:disparu")), /Cette ligne n’est plus là/); assert.match(texte(page("pf:rien")), /n’est plus là/); X.maj((e) => { e.actifs = []; e.histo = []; }); assert.match(texte(page("tout")), /L’histoire commence demain/); fin();
});
