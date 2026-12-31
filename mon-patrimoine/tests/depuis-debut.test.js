// « Depuis le début, tout compté » : ce qui est déjà revenu explique le résultat, sans jamais compter deux fois. Tout est inventé.
import test, { after } from "node:test"; import assert from "node:assert/strict"; import { monde, E } from "./pepite-aide.js"; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const U = await import("../app/js/ui.js"), { positions } = await import("../app/js/calculs/performance.js"), { depuisDebut, interetsCourus, suivies } = await import("../app/js/calculs/depuis-debut.js"), { rapporte } = await import("../app/js/calculs/rapporte.js"), { vendre, contexte } = await import("../app/js/calculs/net.js"), Fi = await import("../app/js/ecrans/fiscalite.js");
const J = "2026-12-28", e = (x) => Math.round(x * 100), nu = (x) => x.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim(), P = () => positions(E(), { vue: "biens" });
const action = (id, o = {}) => ({ id, nom: `Action ${id}`, classe: "action", enveloppe: "cto", plateforme: "Courtier Exemple", qui: "p1", quantite: 7, prix: 10000, maj: J, ops: [{ id: `${id}a`, t: "achat", d: "2026-01-05", q: 10, prix: 10000, montant: 100000 }, { id: `${id}v`, t: "vente", d: "2026-06-05", q: 3, prix: 16667, montant: 50000 }, { id: `${id}d`, t: "revenu", d: "2026-09-05", montant: 2000 }], ...o });
const page = () => { U.nav.page = "fiscalite"; U.nav.p = {}; U.nav.pile = []; return nu(Fi.fiscalite()); };
const poser = async (A) => { await monde("vide", "patrimoine"); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }]; E().fiscal = {}; E().contrats = {}; E().actifs = A; U.nav.feuilles = []; };
after(() => { U.nav.feuilles = []; U.nav.pile = []; });

test("1 000 € mis, 500 € revenus, 700 € encore là, 20 € de dividendes : + 220 € avant impôt", async () => {
  await poser([action("A")]); const r = depuisDebut(P()), p = P()[0]; assert.deepEqual([r.mis, r.rendu, r.revenus, r.valeur, r.brut], [e(1000), e(500), e(20), e(700), e(220)]); assert.equal(r.brut, p.total, "le même résultat que la fiche de la ligne");
  const x = vendre(contexte(E(), { jour: J, positions: P() }), P()), t = page(); assert.match(t, /Depuis le début, tout compté/); assert.match(t, /Déjà revenu par tes ventes \+500 €/); assert.match(t, /Dividendes, loyers, intérêts reçus \+20 €/); assert.match(t, /Tout ce que tu as mis -1 000 €|Tout ce que tu as mis −1 000 €/); assert.match(t, /jamais une deuxième fois dans ton patrimoine/); assert.ok(x.impot >= 0);
});
test("une ligne tout vendue compte encore, une ligne sans prix d’achat est dite et laissée de côté", async () => {
  await poser([action("A", { quantite: 0, ops: [{ id: "a", t: "achat", d: "2026-01-05", q: 10, prix: 10000, montant: 100000 }, { id: "v", t: "vente", d: "2026-06-05", q: 10, prix: 13000, montant: 130000 }] }), { id: "B", nom: "Action B", classe: "action", enveloppe: "cto", plateforme: "Courtier Exemple", qui: "p1", quantite: 2, prix: 5000, maj: J }]);
  const r = depuisDebut(P()); assert.equal(r.brut, e(300)); assert.equal(r.sans, 1); assert.deepEqual(suivies(P()).map((p) => p.id), ["A"]); assert.match(page(), /sans une ligne dont je ne sais pas ce que tu as mis|sans 1 ligne dont je ne sais pas ce que tu as mis/);
});
test("les ventes d’avant le suivi (bouclier) entrent dans le résultat", async () => {
  await poser([action("A", { quantite: 1, ops: null, prixAchat: 40000, prix: 50000, avant: { mise: 60000, recupere: 42000, partiel: true, le: J, note: "Relevé inventé" } })]); const r = depuisDebut(P()); assert.deepEqual([r.mis, r.rendu, r.brut], [e(1000), e(420), e(-80)]);
});
test("un livret : ses intérêts pas encore versés sont estimés à part, et plus rien dès qu’ils sont notés", async () => {
  const L = { id: "L", nom: "Livret A", classe: "livret-a", valeur: e(10000), maj: J, qui: "p1", depuis: "2020-01-01" }; await poser([L]); const an = rapporte(P(), 2026, J).estime, c = interetsCourus(P(), J); assert.ok(an > 0); assert.ok(c > an * 0.97 && c <= an, `${c} sur ${an}`); assert.ok(interetsCourus(P(), "2026-07-01") < an * 0.51); assert.equal(depuisDebut(P()), null, "un livret n’a pas de résultat à part"); assert.match(page(), /Intérêts de 2026, pas encore versés à part, estimés avec le taux de tes livrets ≈ 1/); assert.doesNotMatch(page(), /tout compté/);
  E().actifs = [{ ...L, ops: [{ id: "i", t: "revenu", d: "2026-12-27", montant: 15000 }] }]; assert.equal(interetsCourus(P(), J), 0); E().actifs = [{ ...L, depuis: "2026-12-01" }]; assert.ok(interetsCourus(P(), J) < an * 0.09);
});
test("sa maison n’est pas un placement : elle n’entre pas dans le résultat", async () => {
  await poser([action("A"), { id: "M", nom: "Maison Exemple", classe: "residence", valeur: e(200000), cout: e(150000), maj: J, qui: "p1" }]); assert.equal(depuisDebut(P()).mis, e(1000));
});
test("rien n’est revenu : pas de carte, et le patrimoine ne bouge jamais", async () => {
  await poser([action("A", { quantite: 10, ops: [{ id: "a", t: "achat", d: "2026-01-05", q: 10, prix: 10000, montant: 100000 }] })]); assert.doesNotMatch(page(), /tout compté|deuxième fois/); await poser([action("A")]); const { avoir } = await import("../app/js/etat.js"), avant = avoir().net; page(); assert.equal(avoir().net, avant);
});

test("l’impôt déjà retenu sur un dividende n’est jamais arrivé : il ne compte pas dans le résultat", async () => {
  await poser([{ id: "A", nom: "Action A", classe: "action", enveloppe: "cto", plateforme: "Courtier Exemple", qui: "p1", quantite: 40, prix: 6200, maj: J, ops: [{ id: "a", t: "achat", d: "2026-01-05", q: 40, prix: 5000, montant: e(2000) }, { id: "d", t: "revenu", d: "2026-09-05", montant: e(100), impot: 3140 }] }, { id: "E", nom: "Espèces en attente", classe: "especes-titres", enveloppe: "cto", plateforme: "Courtier Exemple", qui: "p1", valeur: 6860, compte: true, maj: J }]);
  const r = depuisDebut(P()), t = page(), x = vendre(contexte(E(), { jour: J, positions: P() }), suivies(P())); assert.deepEqual([r.revenus, r.retenu, r.brut, r.sans], [e(100), 3140, e(548.6), 0]); assert.equal(r.brut - x.impot, e(548.6) - Math.round(e(480) * 0.314)); assert.match(t, /Impôt déjà retenu dessus [-−]31,40 €/); assert.doesNotMatch(t, /dont je ne sais pas/);
});
