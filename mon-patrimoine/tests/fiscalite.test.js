// « Ma fiscalité » : le bouton et ses trois montants, la page de tout, celle d'un portefeuille, les questions, et la vente en brut et net.
import test, { after } from "node:test"; import assert from "node:assert/strict";
import { monde, E } from "./pepite-aide.js"; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const { faire, nav, eur } = await import("../app/js/ui.js"), { PAGES_PLUS } = await import("../app/js/ecrans/pages-plus.js"), { patrimoine } = await import("../app/js/ecrans/patrimoine.js"), { bilanPage } = await import("../app/js/ecrans/bilan.js"), { portefeuille } = await import("../app/js/ecrans/portefeuille.js"), { actif } = await import("../app/js/ecrans/actif.js"), { V } = await import("../app/js/ecrans/periodes.js");
const { FICHES, ficheDe, SUPPOSE } = await import("../app/js/contenu/fiches-fiscales.js"), { contexte, detail, vendre, reduire, regimeDe } = await import("../app/js/calculs/net.js"), { positions } = await import("../app/js/calculs/performance.js"), { CLASSES } = await import("../app/js/contenu/classes.js"), { relire } = await import("../app/js/etat.js"), { loupe } = { loupe: await import("../app/js/contenu/loupe.js") };
const JOUR = "2026-12-28", nu = (x) => x.replace(/<[^>]*>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim(), page = (n = "fiscalite") => PAGES_PLUS[n].vue(), aller = (n, p = {}) => { nav.pile = [{ page: "patrimoine", p: {} }]; nav.page = n; nav.p = p; return page(n); };
const poser = (A, C = []) => { monde("vide", "patrimoine"); V.vue = "tout"; Object.assign(E(), { actifs: A.map((a) => ({ maj: JOUR, ...a })), contrats: C }); }, qui = () => E().personnes[0].id;
const titre = (x) => ({ id: "t", classe: "action", nom: "Exemple", enveloppe: "cto", plateforme: "Banque A", quantite: 10, prix: 10000, prixAchat: 6000, ...x }), pea = (x) => titre({ id: "p", nom: "Fonds Alpha", enveloppe: "pea", ...x }), av = (x) => ({ id: "u", classe: "unites-de-compte", nom: "Fonds Monde", enveloppe: "assurance-vie", plateforme: "Assureur A", valeur: 1200000, cout: 1000000, ...x });
after(() => { nav.feuilles = []; nav.pile = []; });

test("chaque régime a sa fiche, chaque classe a un régime, et aucune fiche ne conseille", () => {
  for (const c of CLASSES.filter((x) => x.groupe !== "dettes")) for (const e of [undefined, "pea", "cto", "assurance-vie", "per"]) { const r = regimeDe({ a: { classe: c.id, enveloppe: e }, c, groupe: c.groupe }); assert.ok(FICHES[r], `${c.id} dans ${e} : ${r}`); }
  for (const [k, f] of Object.entries(FICHES)) { const t = JSON.stringify(f); assert.ok(f.nom && f.passe && f.taxe && f.temps && /^https:\/\//.test(f.source), k); assert.doesNotMatch(t, /tu devrais|mieux vaut|profite|optimis|garanti|choisis plutôt|moins d’impôt en/i, k); assert.doesNotMatch(t, /—|·|undefined|NaN/, k); if (f.quiz) assert.equal(typeof f.quiz[1], "boolean"); }
  assert.equal(ficheDe("nimporte").nom, FICHES.inconnu.nom); assert.ok(Object.values(SUPPOSE).every((x) => x.endsWith(".")));
});
test("le bouton « Fiscalité » montre le brut, l'impôt et le net, sur Patrimoine, Placements, le bilan, un portefeuille et une ligne", () => {
  poser([titre()]); const P = nu(patrimoine()); assert.match(P, /Fiscalité si tu vendais tout aujourd’hui Brut 1 000 € Impôt estimé ≈ 126 € Net estimé ≈ 874 €/); assert.match(nu(bilanPage()), /Net, si tu vendais tout ≈ 874 € brut 1 000 €, moins ≈ 126 € d’impôt estimé/);
  V.vue = "placements"; assert.match(nu(patrimoine()), /Brut 1 000 € Impôt estimé ≈ 126 €/); V.vue = "tout"; nav.p = { v: `cto|banque-a|${qui()}` }; assert.match(nu(portefeuille()), /Impôt estimé ≈ 126 €/); nav.p = { v: "t" }; assert.match(nu(actif()), /Impôt estimé ≈ 126 €/);
  poser([{ id: "l", classe: "livret-a", nom: "Livret A", valeur: 300000 }]); assert.match(nu(patrimoine()), /Impôt estimé 0 € Net estimé 3 000 €/); assert.match(nu(bilanPage()), /pas d’impôt estimé/); poser([]); assert.doesNotMatch(nu(bilanPage()), /si tu vendais tout/);
});
test("ce qui manque est demandé, jamais remplacé par un chiffre, et un doigt suffit", () => {
  poser([pea(), titre()]); let t = nu(aller("fiscalite")); assert.match(t, /Une réponse à me donner Ton PEA a plus de 5 ans \? Oui Non J’ai la date/); assert.match(t, /sans l’impôt de 1 ligne à compléter/); assert.match(t, /PEA .*1 000 € plus de 5 ans \?/);
  const cle = `pea|banque-a|${qui()}`; faire("fi-dit", { v: cle, o: "oui" }); assert.equal(E().contrats[0].mur, true); t = nu(page()); assert.doesNotMatch(t, /à me donner|à compléter/); assert.match(t, /≈ 926 € impôt ≈ 74 €/, "18,6 % de 400 €");
  t = nu(aller("fiscalite-pf", { v: cle })); assert.match(t, /Prélèvements sociaux, et rien d’autre 18,6 % du gain, car le plan a plus de 5 ans ≈ 74 €/); E().contrats = []; assert.match(nu(page("fiscalite-pf")), /Impôt estimé à compléter Net estimé à compléter Une réponse à me donner Ton PEA a plus de 5 ans \? Oui Non J’ai la date/, "la question se pose sous le résultat");
  faire("fi-dit", { v: cle, o: "non" }); t = nu(aller("fiscalite-pf", { v: cle })); assert.match(t, /Avant 5 ans, un retrait ferme le plan/); assert.match(t, /Impôt estimé ≈ 126 €/); assert.doesNotMatch(t, /Je sors/, "le plan se ferme : pas de curseur");
  const z = relire(JSON.parse(JSON.stringify(E()))); assert.equal(z.contrats[0].mur, false, "la réponse reste après une sauvegarde"); assert.ok(z.contrats[0].murLe);
});
test("deux questions : l'une peut attendre, puis elle revient", () => {
  poser([pea({ quantite: 100 }), av({ cout: null })]); let t = nu(aller("fiscalite")); assert.match(t, /2 réponses à me donner Ton assurance vie a plus de 8 ans/); const cle = /data-a="fi-passer" data-v="([^"]+)"/.exec(page())[1]; faire("fi-passer", { v: cle }); assert.match(nu(page()), /Ton PEA a plus de 5 ans/); faire("fi-passer", { v: /data-a="fi-passer" data-v="([^"]+)"/.exec(page())[1] }); assert.match(nu(page()), /Ton assurance vie a plus/);
  faire("fi-dit", { v: `assurance-vie|assureur-a|${qui()}`, o: "oui" }); t = nu(aller("fiscalite-pf", { v: `assurance-vie|assureur-a|${qui()}` })); assert.match(t, /Combien as-tu versé sur ton assurance vie/);
});
test("un portefeuille : vendre, sortir une partie, arbitrer, et la même règle pour tous", () => {
  poser([av()], [{ id: "c", enveloppe: "assurance-vie", plateforme: "Assureur A", ouverture: "2020-03-01", verse: 1000000 }]); E().contrats[0].qui = qui(); const v = `assurance-vie|assureur-a|${qui()}`, k = `${v}|`; let t = nu(aller("fiscalite-pf", { v }));
  assert.match(t, /Arbitrer Racheter/); assert.match(t, /Brut 12 000 € Impôt estimé ≈ 600 € Net estimé ≈ 11 400 €/); assert.match(t, /Ce que change la date Aujourd’hui ≈ 600 € d’impôt À partir du 1er mars 2028 ≈ 344 € d’impôt/); assert.match(t, /Il ne dit pas s’il faut attendre/); assert.match(t, /Elle ne te dit pas de vendre, ni de garder/); assert.match(t, /Ce n’est ni ta déclaration, ni un conseil fiscal/);
  faire("fi-part-pose", { v: k, o: "50" }); assert.match(nu(page("fiscalite-pf")), /Brut 6 000 € Impôt estimé ≈ 300 €/); faire("fi-geste", { v: k, o: "arbitrer" }); t = nu(page("fiscalite-pf")); assert.match(t, /0 € d’impôt Un arbitrage déplace l’argent/); assert.doesNotMatch(t, /Je sors/); faire("fi-geste", { v: k, o: "vendre" });
  assert.match(page("fiscalite-pf"), /href="https:\/\/www\.economie\.gouv\.fr[^"]*assurance-vie/); assert.match(nu(aller("fiscalite-pf", { v: "rien|x|y" })), /Rien à calculer ici/);
});
test("le petit quiz répond, une fois, et s'en souvient", () => {
  poser([titre()]); aller("fiscalite-pf", { v: `cto|banque-a|${qui()}` }); faire("fi-quiz", { v: "titres", o: "1" }); assert.match(nu(page("fiscalite-pf")), /Bien vu\. Elle se retire des gains/); assert.equal(E().vus.quizFiscal.titres, 1); assert.equal(relire(JSON.parse(JSON.stringify(E()))).vus.quizFiscal.titres, 1);
});
test("les lignes de la page font le total : portefeuilles, comptes, dettes et effet d'une même année", () => {
  poser([titre(), titre({ id: "b", nom: "Perdante", plateforme: "Banque B", prixAchat: 13000 }), pea(), av(), { id: "d", classe: "credit-conso", nom: "Crédit", valeur: 50000 }], []); for (const v of [`pea|banque-a|${qui()}`, `assurance-vie|assureur-a|${qui()}`]) faire("fi-dit", { v, o: "oui" });
  const P = positions(E(), { vue: "biens" }), C = contexte(E(), { jour: JOUR, positions: P }), d = detail(C, P); assert.equal(d.rangs.reduce((s, r) => s + r.net, 0) - d.effet, d.total.net); assert.ok(d.effet < 0, "la perte réduit l’impôt du gain"); assert.match(nu(aller("fiscalite")), /Tout vendre la même année une perte réduit l’impôt d’un gain −94 € d’impôt/);
  for (const f of [0.05, 0.25, 0.5, 1]) { const r = vendre(C, reduire(P, f)); assert.ok(Math.abs(r.brut - d.total.brut * f) < 5); assert.ok(r.impot <= d.total.impot + 2 && r.net <= r.brut); }
});
test("une vente notée : brut, impôt, net, bouclier et impôt de l'année", async () => {
  poser([titre(), titre({ id: "b", nom: "Autre", prixAchat: 5000 })]); const { essai, carteVente } = await import("../app/js/ecrans/bouge.js"); let s = essai({ type: "vente", actif: "t", part: 0.5, argent: "rien" }); assert.deepEqual([s.vente.brut, s.vente.gain, s.vente.impot, s.vente.net, s.vente.mise, s.vente.recupere, s.vente.an], [50000, 20000, 6280, 43720, 60000, 50000, null]);
  assert.match(nu(carteVente(s.vente)), /Brut 500 € Impôt estimé ≈ 63 € Net estimé ≈ 437 € Bouclier 83 % 500 € récupérés sur 600 € investis\. Profit sur cette vente \+200 €/); s.appliquer(E()); s = essai({ type: "vente", actif: "b", part: 1, argent: "rien" }); assert.equal(s.vente.impot, 15700); assert.equal(s.vente.an, 21980); assert.match(nu(carteVente(s.vente)), /Tu as récupéré toute ta mise, et 500 € de plus\..*Impôt de 2026, avec tes autres ventes ≈ 220 €/); assert.doesNotMatch(nu(carteVente(s.vente, { court: true })), /Bouclier/);
  poser([pea()]); s = essai({ type: "vente", actif: "p", part: 0.5 }); assert.deepEqual([s.vente.impot, s.vente.net, s.vente.dedans], [0, 50000, "pea"]); assert.match(nu(carteVente(s.vente)), /Tant que l’argent reste dans le PEA/); s = essai({ type: "achat", actif: "p", quantite: 1, prix: 10000, argent: "rien" }); assert.equal(s.vente, null);
  poser([titre({ prixAchat: null })]); s = essai({ type: "vente", actif: "t", part: 0.5, argent: "rien" }); assert.equal(s.vente.net, null); assert.match(nu(carteVente(s.vente)), /Impôt estimé à compléter Net estimé à compléter/); assert.equal(carteVente(null), "");
  // La feuille de vente montre le net avant de valider, puis la carte le garde.
  poser([titre()]); nav.feuilles = []; faire("mouvement", { v: "t", t: "vente" }); faire("mv-moitie", {}); assert.match(nu(nav.feuilles.at(-1).vue()), /Net estimé ≈ 437 €/);
});
test("la loupe trouve la fiscalité avec les mots de tout le monde", () => { const L = Object.values(loupe).flat(2).filter((x) => x?.a === "fiscalite"); assert.equal(L.length, 1); for (const m of ["net", "brut", "rachat", "arbitrage", "impot"]) assert.ok(L[0].m.includes(m)); });
test("un retrait de contrat : ce qui arrive sur le compte est estimé, et la vraie somme peut s'écrire", () => {
  const vue = () => nu(nav.feuilles.at(-1).vue()), compte = () => E().actifs.find((x) => x.id === "cc").valeur, geste = (n) => { faire("mouvement", { v: "av", t: "vente" }); faire("mv-montant", {}, { value: String(n), closest: () => ({ classList: { toggle() {} } }) }); };
  const depart = (x) => { nav.feuilles = []; poser([{ id: "av", classe: "assurance-vie", nom: "Contrat Long", valeur: 3000000, cout: 2000000, plateforme: "Assureur A", depuis: "2015-03-01", ...x }, { id: "cc", classe: "compte-courant", nom: "Compte courant", valeur: 100000, plateforme: "Banque B" }]); };
  depart(); geste(6000); let t = vue(); assert.match(t, /Arrivé sur ton compte € Vide : je compte le retrait sans l’impôt gardé au passage/); assert.match(nav.feuilles.at(-1).vue(), /placeholder="5.506"|placeholder="5506"/, "2 000 € de gain : 17,2 % et 7,5 % gardés"); faire("mv-ok", {}, null); assert.equal(compte(), 100000 + 550600);
  assert.match(vue(), /Impôt de ce retrait/); assert.match(vue(), /rendue l’année d’après/);
  depart(); geste(6000); faire("mv-arrive", {}, { value: "5656", closest: () => ({ classList: { toggle() {} } }) }); faire("mv-ok", {}, null); assert.equal(compte(), 100000 + 565600); assert.equal(E().actifs[0].ops.at(-1).arrive, 565600);
  nav.feuilles = []; faire("mv-voir", { v: "av", op: E().actifs[0].ops.at(-1).id }); assert.match(nav.feuilles.at(-1).vue(), /mv-arrive[^>]*/); assert.match(nav.feuilles.at(-1).vue(), /value="5.?656"/);
  depart({ depuis: null, cout: null }); geste(6000); assert.match(vue(), /Arrivé sur ton compte € Facultatif\. L’impôt est souvent gardé au passage/);
  depart(); E().actifs[0].cout = 3000000; geste(6000); assert.doesNotMatch(vue(), /Arrivé sur ton compte/, "sans gain, rien n'est gardé"); nav.feuilles = [];
});
test("l'impôt des ventes déjà faites reste visible à côté du net, jusqu'au prélèvement de l'année d'après", async () => {
  const { dejaDu } = await import("../app/js/calculs/net.js"), vendu = (d) => poser([titre({ ops: [{ id: "a", t: "achat", d: "2024-01-05", q: 20, prix: 6000, montant: 120000 }, { id: "v", t: "vente", d, q: 10, prix: 10000, montant: 100000 }] })]);
  vendu("2026-06-10"); assert.deepEqual(dejaDu(E(), { jour: JOUR }), [{ annee: 2026, montant: 12560 }]); assert.match(nu(patrimoine()), /Impôt déjà à prévoir, à part : ≈ 126 € sur tes ventes de 2026/); assert.match(nu(bilanPage()), /Déjà à prévoir, à part : ≈ 126 €/); assert.match(nu(aller("fiscalite")), /Impôt déjà à prévoir, à part ≈ 126 € sur tes ventes de 2026, à payer l’année d’après\. Il n’est pas retiré du net/);
  assert.deepEqual(dejaDu(E(), { jour: "2027-03-01" }), [{ annee: 2026, montant: 12560 }], "pas encore payé en mars"); assert.deepEqual(dejaDu(E(), { jour: "2027-11-01" }), [], "prélevé en septembre");
  poser([titre()]); assert.deepEqual(dejaDu(E(), { jour: JOUR }), []); assert.doesNotMatch(nu(patrimoine()), /déjà à prévoir/i);
});
test("plusieurs biens : la tête de la fiche donne le total, jamais la règle d'un seul", () => {
  const bien = (id, classe, valeur, cout) => ({ id, classe, nom: id, valeur, cout, depuis: "2020-01-01" }); poser([bien("Maison", "residence", 30000000, 20000000), bien("Studio", "locatif", 25000000, 10000000)]); const cle = /data-a="fiscalite-pf" data-v="([^"]+)"/.exec(aller("fiscalite"))[1], t = nu(aller("fiscalite-pf", { v: cle }));
  assert.match(t, /Si tu vendais tout ce qui est ici\. Plusieurs règles se mélangent : touche une ligne pour voir la sienne/); assert.doesNotMatch(t, /0 € d’impôt/); assert.match(t, /Impôt estimé ≈ [\d ]{5,} €/); assert.match(t, /Ligne par ligne/); assert.match(nu(aller("fiscalite-pf", { v: cle, o: "Maison" })), /0 € d’impôt/);
});
test("« Ce que change la date » suit la part choisie", () => {
  poser([av()], [{ id: "c", enveloppe: "assurance-vie", plateforme: "Assureur A", ouverture: "2020-03-01", verse: 1000000 }]); E().contrats[0].qui = qui(); const v = `assurance-vie|assureur-a|${qui()}`, k = `${v}|`; aller("fiscalite-pf", { v }); faire("fi-part-pose", { v: k, o: "100" }); assert.match(nu(page("fiscalite-pf")), /Ce que change la date Aujourd’hui ≈ 600 € d’impôt/);
  faire("fi-part-pose", { v: k, o: "50" }); assert.match(nu(page("fiscalite-pf")), /Ce que change la date[^A]*Aujourd’hui ≈ 300 € d’impôt/); faire("fi-part-pose", { v: k, o: "100" });
});
test("supprimer une ligne déjà vendue en partie prévient que la vente part aussi des impôts", () => {
  poser([titre({ ops: [{ id: "a", t: "achat", d: "2024-01-05", q: 20, prix: 6000, montant: 120000 }, { id: "v", t: "vente", d: "2026-06-10", q: 10, prix: 10000, montant: 100000 }] })]); faire("actif-suppr", { v: "t" }); assert.match(nu(nav.feuilles.at(-1).vue()), /Tu y as noté 1 vente cette année\. Si tu supprimes la ligne, elle disparaît aussi de tes impôts de 2026/); nav.feuilles = [];
});

test("des crédits en cours : le bilan dit que le brut les a déjà retirés, et la flèche porte le nom de la page d’où l’on vient", async () => {
  poser([titre()]); const { bilanPage } = await import("../app/js/ecrans/bilan.js"); assert.doesNotMatch(nu(bilanPage()), /crédits retirés/); poser([titre(), { id: "cr", classe: "credit-conso", nom: "Crédit", valeur: 20000 }]); assert.match(nu(bilanPage()), /brut [\d ]+ €, crédits retirés/);
  const { PAGES_PLUS } = await import("../app/js/ecrans/pages-plus.js"); for (const [de, nom] of [["patrimoine", "Patrimoine"], ["plus", "Plus"], ["bilan", "Mon bilan"], ["simuler", "Simuler"]]) { nav.pile = [{ page: de, p: {} }]; assert.equal(PAGES_PLUS.fiscalite.titre(), nom); assert.equal(PAGES_PLUS.impots.titre(), nom); } nav.pile = []; assert.equal(PAGES_PLUS.fiscalite.titre(), "Patrimoine");
});
