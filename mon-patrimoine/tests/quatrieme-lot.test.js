// Demandes de fin décembre : importer ou passer par son IA depuis la fiche des soldes, tirer pour mettre à jour, la flèche retour du téléphone, le compteur fiscal crypto, la question posée là où il manque une réponse. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { monde, E, M } from "./pepite-aide.js";
globalThis.scrollY ??= 0; document.documentElement.hasAttribute ??= () => false; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const X = await import("../app/js/etat.js"), U = await import("../app/js/ui.js"), { mois } = await import("../app/js/ecrans/mois.js"), F = await import("../app/js/ecrans/fiscal.js"), { patrimoine } = await import("../app/js/ecrans/patrimoine.js"), T = await import("../app/js/tirer.js"), { ranger } = await import("../app/js/ecrans/avec-ia.js"), { resultats } = await import("../app/js/ecrans/recherche.js").catch(() => ({}));
const nu = (s) => String(s).replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " "), fin = () => { U.nav.feuilles = []; U.nav.pile = []; U.nav.avant = []; }, feuille = () => U.nav.feuilles.at(-1).vue();

test("la fiche des soldes : importer ses relevés ou recopier, sans détour par une IA", () => {
  monde("simple", "epargne"); M().genere = Date.now(); U.faire("soldes"); let v = feuille(); assert.match(v, /data-a="importer" data-v="releve"/); assert.doesNotMatch(v, /ia-prompt/, "taper le solde va plus vite que passer par son IA"); fin();
  E().abo = { ...E().abo, actif: false, expire: null }; U.faire("soldes"); v = feuille(); assert.doesNotMatch(nu(v), /importer un relevé|abonnement|Avec mon IA/i, "sans l'abonnement, l'import n'est pas dit ici : on recopie, c'est tout"); fin();
  monde("vide", "epargne"); M().genere = null; const f = nu(mois()); assert.doesNotMatch(f, /sd-vite/); fin();
});
test("sur « Mon mois », l'import est un vrai bouton, à côté de « Noter une dépense »", () => {
  monde("simple", "epargne"); M().genere = Date.now(); assert.match(mois(), /class="gestes".*data-a="importer" data-v="releve".*?Importer mes relevés/s); E().abo = { ...E().abo, actif: false, expire: null }; assert.doesNotMatch(/class="gestes".*?<\/div>/s.exec(mois())[0], /Importer mes relevés/); fin();
});
test("tirer vers le bas : seulement un geste franc vers le bas, et une course qui s'arrête", () => {
  assert.equal(T.sens(0, 3), "attend"); assert.equal(T.sens(2, 20), "oui"); assert.equal(T.sens(20, 20), "non"); assert.equal(T.sens(0, -20), "non"); assert.equal(T.course(-50), 0); assert.ok(T.course(100) < T.SEUIL); assert.ok(T.course(150) >= T.SEUIL); assert.equal(T.course(5000), T.COURSE);
});
test("la flèche retour ramène à la page d'avant, puis à l'onglet d'avant", () => {
  monde("riche"); fin(); U.nav.fonds = new Set(["mois", "patrimoine", "bilan"]); U.nav.page = "mois"; U.nav.p = {};
  U.aller("patrimoine", {}, { racine: true }); U.aller("fiscalite"); U.aller("bilan", {}, { racine: true }); assert.deepEqual(U.nav.avant.map((x) => x.page), ["mois", "patrimoine"]); U.ouvrir("x", () => "<p>x</p>"); assert.equal(U.arriere(), true); assert.equal(U.nav.feuilles.filter((f) => !f.sort).length, 0); U.nav.feuilles = [];
  for (const p of ["patrimoine", "mois"]) { assert.equal(U.arriere(), true); assert.equal(U.nav.page, p); } assert.equal(U.arriere(), false, "plus rien derrière : le site prévient avant de se fermer");
  U.aller("patrimoine", {}, { racine: true }); U.aller("mois", {}, { racine: true }); U.aller("patrimoine", {}, { racine: true }); assert.deepEqual(U.nav.avant.map((x) => x.page), ["mois"], "un onglet n'attend qu'une fois"); U.aller("choix", {}, { racine: true }); assert.equal(U.nav.avant.length, 2); fin();
});
test("le compteur crypto : réalisé, prévu, à vérifier, marge restante, et l'historique de l'année", () => {
  monde("riche"); const c = (id, d, montant, f = {}) => ({ id, d, annee: +d.slice(0, 4), contre: "euros", montant, statut: "fait", nom: `Vente ${id}`, plateforme: "Plateforme A", ...f });
  E().cessions = [c("a", "2026-03-02", 15000), c("b", "2026-06-10", 9250, { contre: "paiement" }), c("e", "2026-07-01", 40000, { contre: "echange" }), c("p", "2026-12-30", 3000, { statut: "prevu" }), c("q", "2026-11-02", 2000, { statut: "prevu" }), c("v", "2026-09-09", 4000, { statut: "verif" }), c("z", "2025-05-05", 7000)]; U.nav.p = {};
  U.faire("compteur-crypto", {}); const t = nu(F.compteurCrypto()); assert.match(t, /Compteur fiscal crypto Ventes et paiements en crypto de ton foyer fiscal, montants bruts/); assert.match(F.compteurCrypto(), /data-n="24250"/); assert.match(t, /sur 305 €, soit 79,51 %\. Sous le seuil/); assert.match(t, /Marge restante 62,50 €/);
  assert.match(t, /Total réalisé 242,50 € Total prévu 50 € Réalisé \+ prévu 292,50 € À vérifier, non compté 40 €/); assert.match(t, /tu arriverais à 332,50 € , au-dessus du seuil/); assert.match(t, /Historique 2026 6 lignes|Historique 2026 5 lignes/); assert.match(t, /Vente q .*prévue, à confirmer/); assert.match(t, /Vente e .*pas comptée/);
  assert.match(nu(F.carteCompteur()), /Compteur fiscal crypto 242,50 € sur 305 € Sous le seuil 2026, 79,51 % reste 62,50 €/); U.faire("fc-annee", { v: "2025" }); assert.match(nu(F.compteurCrypto()), /soit 22,95 %/); fin();
});
test("tout près du seuil, jamais un faux « 100 % »", () => {
  monde("riche"); const c = (montant) => [{ id: "a", d: "2026-03-02", annee: 2026, contre: "euros", montant, statut: "fait", nom: "X", plateforme: "" }]; U.faire("compteur-crypto", {});
  E().actifs = []; E().cessions = c(30499); assert.match(nu(F.compteurCrypto()), /presque 100 %\. Proche du seuil/); E().cessions = c(30500); assert.match(nu(F.compteurCrypto()), /soit 100 %\. Pile au seuil/); E().cessions = c(30501); assert.match(nu(F.compteurCrypto()), /plus de 100 %\. Seuil dépassé .*Dépassement de 0,01 €/); E().cessions = []; assert.equal(F.carteCompteur(), "", "sans crypto, rien"); fin();
});
test("le compteur se voit dans la vue Crypto du patrimoine", async () => {
  const { V } = await import("../app/js/ecrans/periodes.js"); monde("riche"); E().actifs = [{ id: "k", classe: "bitcoin", nom: "Bitcoin", quantite: 0.01, prix: 5000000, valeur: 50000, cout: 40000, maj: X.auj(), ops: [] }, { id: "s", classe: "etf", nom: "Fonds Alpha", quantite: 2, prix: 50000, valeur: 100000, cout: 90000, maj: X.auj(), ops: [] }, { id: "l", classe: "livret-a", nom: "Livret A", valeur: 100000, maj: X.auj() }]; U.nav.page = "patrimoine"; V.vue = "crypto"; assert.match(patrimoine(), /class="fc-mini/); V.vue = "tout"; assert.doesNotMatch(patrimoine(), /class="fc-mini/);
  E().actifs = E().actifs.filter((a) => a.id === "k"); V.vue = "placements"; assert.match(patrimoine(), /class="fc-mini/, "que des cryptos : le filtre s’appelle « Crypto » aussi"); V.vue = "tout"; fin();
});
test("un relevé qui contient aussi un compte-titres et un tableau de fonds : le site le dit, et ne compte pas leurs lignes", async () => {
  const { lireReleve } = await import("../app/js/calculs/import.js"), r = await lireReleve(new Uint8Array(readFileSync(new URL("./releves-pdf/titres-sur-trois-hauteurs.pdf", import.meta.url))), "Relevé.pdf", { aujourdhui: "2026-12-24" }); assert.equal(r.verifie, true); assert.equal(r.comptes.length, 1); assert.equal(r.comptes[0].ops.length, 12); assert.ok(r.avis.some((a) => /Compte titres/.test(a)), r.avis.join(" ")); assert.ok(r.comptes[0].ops.every((o) => !/\d,\d{2}/.test(o.libelle || o.note || "")));
});
test("deux montants d'un seul tenant se séparent, un montant seul ne se coupe jamais", async () => {
  const { deuxMontants } = await import("../app/js/calculs/lecture/pdf.js"), d = (s) => deuxMontants({ x: 0, x1: 100, y: 0, h: 8, s }).map((m) => m.s); assert.deepEqual(d("40,00 € 1520,30 €"), ["40,00 €", "1520,30 €"]); assert.deepEqual(d("100,00 € 2 077,90 €"), ["100,00 €", "2 077,90 €"]); for (const s of ["1 200,00 €", "12,00 € 3 titres", "Achat 12,00 € 13,00 €"]) assert.deepEqual(d(s), [s]);
});
