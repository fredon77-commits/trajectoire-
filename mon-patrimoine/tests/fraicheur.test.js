// La pastille de fraîcheur : la date, l'état et les gestes. Données inventées.
import { test } from "node:test"; import assert from "node:assert/strict";
import { monde, E, M, CLE } from "./pepite-aide.js";
import { mesure, sorteDe, fraicheurActif, fraicheurCharge, reunir, lecteurs } from "../app/js/calculs/fraicheur.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); document.documentElement.hasAttribute ??= () => false;
const J = "2026-12-28", texte = (x) => x.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("un prix vieillit à son rythme : crypto en jours, logement en mois", () => {
  assert.equal(mesure("2026-12-26", "crypto", J).etat, "frais"); assert.equal(mesure("2026-12-20", "crypto", J).etat, "tiede"); assert.equal(mesure("2026-12-01", "crypto", J).etat, "vieux");
  assert.equal(mesure("2026-08-01", "murs", J).etat, "frais"); assert.equal(mesure("2025-10-01", "murs", J).etat, "vieux"); assert.equal(mesure(null, "murs", J).etat, "sans");
  assert.equal(mesure("2027-02-01", "murs", J).jours, 0, "une date à venir ne donne pas un âge négatif");
  assert.equal(sorteDe({ classe: "bitcoin" }), "crypto"); assert.equal(sorteDe({ classe: "etf", enveloppe: "pea" }), "bourse"); assert.equal(sorteDe({ classe: "etf", enveloppe: "assurance-vie" }), "contrat"); assert.equal(sorteDe({ classe: "livret-a" }), "livret"); assert.equal(sorteDe({ classe: "scpi" }), "lent"); assert.equal(sorteDe({ classe: "credit-immo" }), "dette");
});
test("un versement ne rajeunit pas un montant, une confirmation si", () => {
  const a = { id: "x", classe: "assurance-vie", nom: "Contrat Exemple", valeur: 100000, maj: "2026-12-20", vu: "2026-06-01" };
  assert.equal(fraicheurActif(a, { jour: J }).etat, "vieux"); assert.equal(fraicheurActif({ ...a, bon: J }, { jour: J }).etat, "frais");
});
test("une lecture automatique donne sa propre date", () => {
  const f = (a) => (a.id === "x" ? "2026-03-01" : null); lecteurs.push(f);
  try { assert.equal(fraicheurActif({ id: "x", classe: "livret-a", valeur: 1, maj: J }, { jour: J }).etat, "vieux"); assert.equal(fraicheurActif({ id: "y", classe: "livret-a", valeur: 1, maj: J }, { jour: J }).etat, "frais"); } finally { lecteurs.pop(); }
});
test("une charge date du premier mois où son montant apparaît, ou du jour où elle est confirmée", () => {
  const m = (montant, x = {}) => ({ charges: [{ id: "c", nom: "Loyer Exemple", montant, ...x }] }), mois = { "2025-10": m(60000), "2025-11": m(61000), "2026-06": m(61000), "2026-12": m(61000) };
  const f = fraicheurCharge(mois, "charges", mois["2026-12"].charges[0], "2026-12", J); assert.equal(f.date, "2025-11-01"); assert.equal(f.etat, "vieux"); assert.ok(f.depuis);
  assert.equal(fraicheurCharge(mois, "charges", { ...mois["2026-12"].charges[0], vuLe: "2026-12-05" }, "2026-12", J).etat, "frais");
});
test("un total suit 90 % de son argent, et compte les lignes à revoir", () => {
  const f = (d) => mesure(d, "bourse", J), r = reunir([{ v: 95000, f: f("2026-12-27") }, { v: 5000, f: f("2026-08-01") }]); assert.equal(r.etat, "frais"); assert.equal(r.aRevoir, 1); assert.equal(r.date, "2026-12-27");
  assert.equal(reunir([{ v: 50000, f: f("2026-12-27") }, { v: 50000, f: f("2026-08-01") }]).etat, "vieux"); assert.equal(reunir([]), null);
});
test("à l'écran : la date sous chaque nom, la feuille, et « c'est toujours juste » s'annule", async () => {
  await monde("riche", "patrimoine"); const U = await import("../app/js/ui.js"); await import("../app/js/ecrans/patrimoine.js"); await import("../app/js/ecrans/actif.js"); const P = await import("../app/js/ecrans/periodes.js"), R = await import("../app/js/ecrans/fraicheur.js");
  const a = E().actifs.find((x) => x.classe === "livret-a") || E().actifs.find((x) => !x.quantite); Object.assign(a, { maj: "2026-01-02" }); delete a.vu; delete a.bon;
  const p = P.lignes("biens", "tous").find((x) => x.id === a.id); assert.match(P.ligneActif(p, "achat"), /data-f="vieux"/); assert.match(texte(P.ligneActif(p, "achat")), /2 janv\.|janv\. 2026/);
  U.faire("fraicheur"); const vue = U.nav.feuilles.at(-1).vue(); assert.match(texte(vue), /À revoir/); assert.ok(vue.includes(a.nom)); assert.doesNotMatch(vue, /NaN|undefined|null/);
  U.faire("fra-bon", { o: "actif", v: a.id }); assert.equal(a.id && E().actifs.find((x) => x.id === a.id).bon, J); assert.equal(R.fDette(E().actifs.find((x) => x.id === a.id)).etat, "frais");
  U.faire("bulle-annuler"); assert.equal(E().actifs.find((x) => x.id === a.id).bon, undefined);
  for (const c of M().charges) for (const k of Object.keys(E().mois)) { const y = E().mois[k].charges.find((z) => z.id === c.id); if (y) delete y.vuLe; }
  E().mois["2025-01"] = { ...structuredClone(M()), cle: "2025-01" }; for (const c of M().charges) assert.ok(["vieux", "tiede", "frais"].includes(R.fCharge("charges", c)?.etat || "frais"));
  U.faire("fra-charges"); assert.ok(M().charges.filter((c) => c.montant > 0 && !c.unefois).every((c) => R.fCharge("charges", c).etat === "frais")); assert.equal(CLE, M().cle);
  U.nav.feuilles = []; U.nav.pile = [];
});
test("dans « Mon budget », la feuille ne parle ni de crypto ni de logement", async () => {
  await monde("simple", "budget"); const U = await import("../app/js/ui.js"); await import("../app/js/ecrans/fraicheur.js"); U.faire("fraicheur"); assert.doesNotMatch(texte(U.nav.feuilles.at(-1).vue()), /crypto|placement|épargne|livret/i); U.nav.feuilles = []; U.nav.pile = [];
});
test("un prix écrit à la main date la ligne du jour", async () => {
  await monde("riche"); const { simuler } = await import("../app/js/calculs/effets.js"), a = E().actifs.find((x) => x.quantite > 0 && x.prix > 0), s = simuler(E(), { type: "prix", actif: a.id, prix: a.prix * 1.01 }, { jour: J });
  assert.ok(s.ok); s.appliquer(E()); assert.equal(E().actifs.find((x) => x.id === a.id).bon, J);
});
