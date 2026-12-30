// Rejouer les récompenses, dans la version privée : le vrai parcours revient à l'identique, et aucun chiffre ne bouge.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const Etat = await import("../app/js/etat.js"), U = await import("../app/js/ui.js"), { recompenses } = await import("../app/js/ecrans/recompenses.js"), { ailleurs } = await import("../app/js/services/ailleurs.js"), J = await import("../outils/beta/essai-jeu.js"), Parts = await import("../outils/beta/parts.js");
const nu = (t) => t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), copie = (x) => JSON.parse(JSON.stringify(x)), chiffres = (e) => copie({ mois: e.mois, actifs: e.actifs, histo: e.histo, personnes: e.personnes }), fin = () => { U.nav.feuilles = []; U.nav.pile = []; U.nav.page = "mois"; };
const vrai = () => { Etat.maj((e) => { e.parcours = "patrimoine"; e.abo = { actif: true, source: "simulation", base: "annuel", expire: new Date(Date.now() + 400 * 864e5).toISOString(), achat: Date.now(), commande: null, vu: Date.now() }; e.chemin = { ...e.chemin, lues: { frugal: "2026-12-20" }, niveau: 3, cadeau: { le: "2026-12-21T10:00:00.000Z", sorte: "annee", fin: new Date(Date.now() + 400 * 864e5).toISOString() } }; e.vus = { ...e.vus, coffre: true }; }); };

test("chaque moment se joue, puis le vrai parcours revient à l’identique", async () => {
  await monde("riche", "patrimoine"); vrai(); const avant = copie({ chemin: E().chemin, abo: E().abo, vus: E().vus, parcours: E().parcours }), C = chiffres(E());
  assert.ok(J.essayer("zero")); assert.equal(E().chemin.cadeau, null); assert.equal(Etat.premium(), false); assert.equal(Etat.parcours(), "epargne"); assert.match(nu(recompenses()), /Le coffre de Pépite.*0 clé sur 3/);
  assert.ok(J.essayer("cles")); assert.match(nu(recompenses()), /Ton coffre s’ouvre.*3 clés sur 3.*Activer mes 2 mois offerts/); U.faire("cadeau-activer", {}); fin(); assert.match(nu(recompenses()), /Badge gagné.*Encore 62 jours/); assert.equal(Etat.premium(), true);
  assert.ok(J.essayer("fin")); assert.match(nu(recompenses()), /Encore 3 jours/); assert.ok(J.essayer("fini")); assert.match(nu(recompenses()), /le badge reste à toi/); assert.equal(Etat.premium(), false);
  assert.deepEqual(chiffres(E()), C, "aucun chiffre ne bouge"); assert.ok(J.remettre()); assert.deepEqual(copie({ chemin: E().chemin, abo: E().abo, vus: E().vus, parcours: E().parcours }), avant); assert.equal(J.remettre(), false);
});
test("l’essai survit à une fermeture et passe d’un appareil à l’autre : on peut toujours revenir", async () => {
  await monde("riche", "patrimoine"); vrai(); const avant = copie(E().chemin), abo = copie(E().abo), P0 = copie(Parts.enParts(E())); J.essayer("zero"); const relu = Etat.relire(JSON.stringify(E())); assert.deepEqual(copie(relu.vus.essaiJeu.chemin), avant); assert.deepEqual(copie(relu.vus.essaiJeu.abo), abo);
  const P1 = copie(Parts.enParts(E())), { P } = Parts.fondre(P0, P0, P1); assert.equal(P.base.chemin.cadeau, null); assert.equal(P.base.abo.actif, false); assert.ok(P.base.vus.essaiJeu); J.remettre();
  const P2 = copie(Parts.enParts(E())), r = Parts.fondre(P1, P1, P2).P; assert.deepEqual(r.base.chemin, copie(avant)); assert.equal(r.base.vus.essaiJeu, undefined); assert.equal(r.base.parcours, "patrimoine");
});
test("le bouton, le bandeau et la feuille : seulement une fois branchés, et rien dans la démo", async () => {
  await monde("riche", "patrimoine"); vrai(); assert.equal(ailleurs.bande, null); assert.doesNotMatch(nu(recompenses()), /Retester/); J.brancherEssaiJeu(); assert.match(nu(recompenses()), /Rien que dans ta version.*Retester les récompenses/); assert.equal(ailleurs.bande(), "");
  U.faire("jeu-ouvrir", {}); assert.match(nu(U.nav.feuilles.at(-1).vue()), /Tes comptes, tes mois et ton patrimoine ne bougent pas.*Repartir de zéro.*Avoir les trois clés.*3 jours de la fin.*Voir la fin/); U.faire("jeu-essai", { v: "cles" }); assert.match(nu(ailleurs.bande()), /Essai des récompenses Remettre/); U.faire("jeu-remettre", {}); assert.equal(ailleurs.bande(), ""); fin();
  Object.assign(ailleurs, { bande: null, recompenses: null, essais: null });
});
test("rien de cet essai n’existe dans la version publique", async () => {
  const { readdirSync, readFileSync } = await import("node:fs"), base = new URL("../app/", import.meta.url); for (const f of readdirSync(base, { recursive: true })) if (/\.(js|html|css)$/.test(f) && !/^lib\//.test(f)) assert.doesNotMatch(readFileSync(new URL(f.replaceAll("\\", "/"), base), "utf8"), /essaiJeu|jeu-essai|jeu-ouvrir|jeu-remettre|Retester les récompenses/, f);
});
