// Treizième tour : ce que cinq testeurs simulés ont relevé, du débutant à l'expert. Toutes les données sont inventées.
import { test } from "node:test"; import assert from "node:assert/strict";
import { E, M, monde } from "./pepite-aide.js";
const S = await import("../app/js/etat.js"), U = await import("../app/js/ui.js"), B = await import("../app/js/calculs/budget.js");
const nu = (t) => String(t).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/&#39;/g, "’").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim(), J = S.auj(), avant = B.decaler(M()?.cle || J.slice(0, 7), -1);
const Mois = await import("../app/js/ecrans/mois.js"), Tard = await import("../app/js/ecrans/tard.js"), page = () => nu(Mois.mois()), fiche = () => nu(U.nav.feuilles.filter((f) => !f.sort).at(-1).vue()), fin = () => { U.nav.feuilles = []; U.nav.pile = []; };
globalThis.scrollTo ??= () => {}; const champ = (value) => ({ value, closest: () => ({ classList: { toggle() {} } }), classList: { toggle() {} } });
// Le mois d'avant, lancé et rempli à la main, avec ce qui y a été mis de côté.
const passe = (versements, plus = {}) => S.maj((e) => { const m = e.mois[e.courant], k = B.decaler(m.cle, -1); e.mois[k] = { ...structuredClone(m), cle: k, versements, genere: Date.now() - 30 * 864e5, plan: null, ...plus }; });

test("le mois d’avant se refait d’un toucher, ligne par ligne, et rien n’est noté tout seul", () => {
  monde("simple", "epargne"); passe([{ id: "a", nom: "Livret Exemple", montant: 2500, date: `${avant}-28` }, { id: "b", nom: "Contrat Exemple", montant: 1500, date: `${avant}-28` }, { id: "s", nom: "VIR RELEVE", montant: 900, sig: "x|1", date: `${avant}-03` }]);
  const n = M().versements.length; let v = page(); assert.match(v, /Comme en novembre \? 40 € en tout\. Touche seulement ce que tu as viré\./); assert.match(v, /25 € Livret Exemple/); assert.doesNotMatch(v.slice(v.indexOf("Comme en novembre")), /VIR RELEVE/); assert.equal(M().versements.length, n);
  U.faire("refaire", { v: "a" }); assert.equal(M().versements.at(-1).nom, "Livret Exemple"); assert.equal(M().versements.at(-1).montant, 2500); v = page(); assert.match(v, /Comme en novembre \? 25 € déjà mis de côté sur 40 €/); assert.doesNotMatch(v, /25 € Livret Exemple C’est viré/);
  U.faire("refaire-non", { v: "b" }); assert.doesNotMatch(page(), /Comme en novembre/); U.faire("bulle-annuler"); assert.match(page(), /15 € Contrat Exemple/);
  U.faire("refaire", { v: "b" }); assert.doesNotMatch(page(), /Comme en novembre/); fin();
});
test("« Comme en novembre » se tait quand le mois ne le permet pas, et au niveau facile", () => {
  monde("simple", "epargne"); passe([{ id: "a", nom: "Livret Exemple", montant: 99000000, date: `${avant}-28` }]); assert.doesNotMatch(page(), /Comme en novembre/);
  monde("simple", "budget"); passe([{ id: "a", nom: "Livret Exemple", montant: 100, date: `${avant}-28` }]); assert.doesNotMatch(page(), /Comme en novembre|Livret/); fin();
});
test("un virement « tous les mois » revient, à cocher, jusqu’à ce qu’on l’arrête", () => {
  monde("couple", "epargne"); const [x, y] = M().comptes; passe([], { virementsFaits: [{ id: "v", de: x.id, vers: y.id, montant: 85000, tous: true }, { id: "w", de: y.id, vers: x.id, montant: 100 }] });
  const la = B.soldeNote(M(), M().comptes[1]), f = S.bilanDe(M()).finApres, v = page(); assert.match(v, /Mon virement de chaque mois 850 € de/); assert.doesNotMatch(v, /1 € de/);
  U.faire("fixe-ok", { v: "v" }); assert.equal(M().comptes[1].solde, la + 85000); assert.equal(S.bilanDe(M()).finApres, f, "la fin du mois ne bouge pas"); assert.equal(M().virementsFaits.at(-1).tous, true); assert.doesNotMatch(page(), /Mon virement de chaque mois/);
  U.faire("bulle-annuler"); assert.match(page(), /Mon virement de chaque mois/); U.faire("fixe-non", { v: "v", o: avant }); assert.doesNotMatch(page(), /Mon virement de chaque mois/); fin();
});
test("« J’ai reçu de l’argent » : une fois, ce mois-ci, dans le reste de fin de mois", () => {
  monde("simple", "budget"); const f = S.bilanDe(M()).finApres; U.faire("rentre-neuf", {}); assert.match(fiche(), /J’ai reçu de l’argent.*Remboursement.*Vente d’occasion/); U.faire("rentre-montant", {}, champ("45")); U.faire("rentre-ok", {}, champ("")); assert.equal(S.bilanDe(M()).finApres, f, "sans dire ce que c’est, rien n’est noté");
  U.faire("rentre-nom", { v: "Remboursement" }); U.faire("rentre-ok", {}, champ("")); assert.equal(S.bilanDe(M()).finApres, f + 4500); const r = M().revenus.at(-1); assert.equal(r.unefois, true); assert.equal(r.nom, "Remboursement"); assert.equal(B.moisSuivant(M(), B.decaler(M().cle, 1)).revenus.some((z) => z.nom === "Remboursement"), false); fin();
});
test("un versement coché dans le DCA n’est jamais proposé une deuxième fois pour un livret", async () => {
  const Mis = await import("../app/js/calculs/mis-de-cote.js"); monde("riche", "patrimoine");
  S.maj(() => { const m = M(); m.versements = [{ id: "l1", montant: 20000, date: J }, { id: "l2", montant: 10000, date: J }, { id: "main", montant: 5000, date: J }]; m.plan = { montant: 20000, valide: true, lignes: [{ id: "l1", nom: "ETF Exemple", montant: 20000, fait: true }] }; E().actifs[0].ops = [...(E().actifs[0].ops || []), { id: "vl2", t: "achat", montant: 10000, d: J }]; });
  assert.equal(Mis.sansPlace(E(), J).net, 5000, "seul l’argent noté à la main reste à ranger"); fin();
});
test("« matelas 1 500 » est le matelas, pas une dépense ; au niveau facile, c’est un achat", () => {
  const vide = (p) => { monde("vide", p); S.maj(() => { const m = M(); m.genere = null; m.comptes = [{ id: "cc", personne: "p1", nom: "Compte courant", solde: null }]; m.depenses = [{ id: "d", nom: "Courses", icone: "tag", budget: null, compte: "cc", ops: [] }]; m.charges = []; m.revenus = []; m.matelas = null; }); };
  for (const [t, v] of [["j’ai 900 €, courses 200, matelas 1 500", 150000], ["j’ai 900 €, courses 200, mon matelas est de 250 €", 25000], ["j’ai 900 €, courses 200, je veux garder 300 €", 30000]]) {
    vide("epargne"); U.faire("traite-ouvrir", {}); U.faire("traite", {}, { value: t }); U.faire("traite-duree", { o: "0" }); assert.match(fiche(), /Ton matelas de fin de mois/, t); U.faire("traite-ok", {}, null); assert.equal(M().matelas, v, t); assert.deepEqual(M().depenses.map((d) => d.nom), ["Courses"], t); fin();
  }
  vide("budget"); U.faire("traite-ouvrir", {}); U.faire("traite", {}, { value: "j’ai 900 €, courses 200, matelas 250" }); assert.doesNotMatch(fiche(), /Ton matelas/); fin();
});

test("l’invitation à monter ouvre le bon parcours, et le pas montré est celui de son palier", async () => {
  const A = await import("../app/js/ecrans/apprendre.js"), C = await import("../app/js/calculs/chemin.js"); monde("simple", "epargne"); S.maj((e) => { e.vus.demo = false; });
  const p = (x) => C.avancer({ ...E(), ...x }).paliers.find((y) => y.id === "grandir").pas.fait; assert.equal(p({ actifs: [], chemin: { ...E().chemin, cadeau: null } }), false); assert.equal(p({ chemin: { ...E().chemin, cadeau: { le: `${J}T00:00:00.000Z` } } }), true, "les 2 mois finis, le pas reste fait");
  const v = nu(A.apprendre()); assert.doesNotMatch(v, /un badge t’attend|Le geste de «/); assert.match(v, /Palier 1 sur 8/); fin();
});
test("un loyer arrivé ici en cours d’année : rien n’est dit « à recevoir » pour les mois d’avant", async () => {
  const An = +J.slice(0, 4); monde("vide", "patrimoine"); S.maj((e) => { e.actifs = [{ id: "st", classe: "locatif", nom: "Studio Exemple", valeur: 10540000, cout: 9280000, depuis: "2019-06-01", loyer: 56000, enveloppe: null, plateforme: "", maj: J, suivi: [[`${An}-11-02`, 10540000]], ops: [{ id: "o1", d: `${An}-12-01`, t: "revenu", montant: 56000 }] }]; });
  const { dividendes } = await import("../app/js/ecrans/rapporte.js").catch(() => ({})); U.nav.page = "dividendes"; U.nav.p = {}; const Pl = await import("../app/js/ecrans/plus-tard.js"); U.faire("rap-vue", { o: "dividendes" }); const f = Pl.mesRevenus || dividendes; const v = nu(f()); U.faire("rap-vue", { o: "tout" }); assert.match(v, /560 € notés ici en 20\d\d, sur 6 720 € par an/); assert.doesNotMatch(v, /Reste 6 160 €/); fin();
});
test("les revenus notés pour « l’autre personne » la suivent quand elle a un prénom", async () => {
  const P = await import("../app/js/calculs/profil.js"), R = await import("../app/js/calculs/revenus-impot.js"); monde("simple", "patrimoine"); const an = +J.slice(0, 4);
  S.maj((e) => { P.noterProfil(e, { situation: "marie" }); R.noterRevenu(e, { annee: an, qui: "p1", salaires: 3480000 }); R.noterRevenu(e, { annee: an, qui: P.SECOND, salaires: 2100000 }); }); assert.equal(P.foyers(E(), an)[0].gens[1], P.SECOND);
  S.maj((e) => { e.personnes = [...e.personnes, { id: "zz9", nom: "Camille", couleur: 2 }]; }); assert.deepEqual(P.foyers(E(), an)[0].gens, ["p1", "zz9"]); assert.equal(P.profilDe(E(), an).revenus.find((r) => r.qui === "zz9").salaires, 2100000);
  S.maj((e) => R.noterRevenu(e, { annee: an, qui: "zz9", salaires: 2200000 })); const L = P.profilDe(E(), an).revenus.filter((r) => r.annee === an); assert.deepEqual(L.map((r) => [r.qui, r.salaires]).sort(), [["p1", 3480000], ["zz9", 2200000]]); assert.equal(E().fiscal.profil.revenus.some((r) => r.qui === P.SECOND), false); fin();
});
test("un deuxième bien ne reprend pas la mensualité du premier, un deuxième livret va à l’autre personne", async () => {
  const A = await import("../app/js/ecrans/actif.js"); monde("couple", "patrimoine"); const [x, y] = E().personnes;
  S.maj((e) => { M().charges = [{ id: "cr", nom: "Crédit maison", icone: "house", montant: 105000, compte: M().comptes[0].id, etat: "avenir" }]; e.actifs = []; });
  A.ouvrirNeuf({ classe: "residence" }); U.faire("ac-credit", { o: "oui" }); assert.match(U.nav.feuilles.at(-1).vue(), /value="1[\u202f\u00a0 ]?050"/, "le premier la reprend"); fin();
  S.maj((e) => { e.actifs = [{ id: "c1", classe: "credit-immo", nom: "Crédit maison", valeur: 8400000, mensualite: 105000 }, { id: "la", classe: "livret-a", nom: "Livret A", valeur: 2295000, qui: x.id }]; });
  for (const classe of ["residence", "locatif"]) { A.ouvrirNeuf({ classe }); U.faire("ac-credit", { o: "oui" }); assert.doesNotMatch(U.nav.feuilles.at(-1).vue(), /value="1[\u202f\u00a0 ]?050"/, classe); fin(); }
  A.ouvrirNeuf({ classe: "livret-a" }); assert.match(U.nav.feuilles.at(-1).vue(), new RegExp(`puce on" data-a="ac-qui" data-v="${y.id}"`)); fin();
});
test("un loyer tous les 3 mois se note tel qu’il tombe", async () => {
  const A = await import("../app/js/ecrans/actif.js"), { loyerDe } = await import("../app/js/calculs/rapporte.js"); monde("vide", "patrimoine"); A.ouvrirNeuf({ classe: "parking" }); U.faire("ac-valeur", {}, champ("9000")); U.faire("ac-credit", { o: "non" }); U.faire("ac-loyer", {}, champ("90")); U.faire("ac-tousles", { v: "3" }); U.faire("ac-ok", {}, champ(""));
  const a = E().actifs.at(-1); assert.equal(a.classe, "parking"); assert.deepEqual(loyerDe(a), { montant: 9000, mois: 3 }); assert.equal(a.loyer, 3000); fin();
});
test("un compte pro est signalé, et on peut le garder", async () => {
  const Et = await import("../app/js/ecrans/etapes.js"); monde("couple", "epargne"); S.maj(() => { M().comptes[0].nom = "Compte pro"; }); U.nav.p = { v: "comptes" }; assert.match(nu(Et.etape()), /« Compte pro » : un compte de ton activité \?.*Enlever ce compte Le garder/); U.faire("compte-pro", { v: M().comptes[0].id }); assert.doesNotMatch(nu(Et.etape()), /un compte de ton activité/); S.maj(() => { M().comptes[1].nom = "Banque Provence"; }); assert.doesNotMatch(nu(Et.etape()), /un compte de ton activité/); U.nav.p = {}; fin();
});
test("un achat coché au dernier prix noté se corrige avec le vrai", async () => {
  const Mv = await import("../app/js/calculs/mouvements.js"); const a = Mv.ajouterOp({ id: "e", classe: "etf", nom: "ETF Exemple", quantite: 10, prix: 1000, prixAchat: 900, valeur: 10000, ops: [{ id: "i", t: "achat", q: 10, prix: 900, montant: 9000, d: null, initial: true }] }, { id: "vl", d: J, t: "achat", q: 5, prix: 1000, montant: 5000, estime: true }, { jour: J }); assert.ok(a.ok, a.erreur); assert.equal(Mv.opsDe(a.a).find((o) => o.id === "vl").estime, true);
  const r = Mv.modifierOp(a.a, "vl", { q: 4.8, prix: 1041, montant: 5000 }, { jour: J }); assert.ok(r.ok, r.erreur); assert.equal(Mv.opsDe(r.a).find((o) => o.id === "vl").estime, undefined); assert.equal(Mv.opsDe(r.a).find((o) => o.id === "vl").q, 4.8);
});

test("les loyers à recevoir : mois par mois, au rythme de chacun, sans rien supposer", async () => {
  const R = await import("../app/js/calculs/rapporte.js"), { lignes } = await import("../app/js/ecrans/periodes.js"); monde("vide", "patrimoine"); const o = (d, montant) => ({ id: `r${d}`, d, t: "revenu", montant });
  S.maj((e) => { e.actifs = [{ id: "st", classe: "locatif", nom: "Studio Exemple", valeur: 10000000, loyer: 56000, plateforme: "", maj: J, ops: [o("2026-12-02", 56000)] }, { id: "pk", classe: "parking", nom: "Parking Exemple", valeur: 900000, loyer: 3000, verse: [{ id: "loyer", nom: "x", montant: 9000, mois: 3 }], plateforme: "", maj: J, ops: [o("2026-11-05", 9000)] }, { id: "mu", classe: "locatif", nom: "Muet", valeur: 5000000, loyer: 40000, plateforme: "", maj: J, ops: [] }]; });
  const X = R.loyersAVenir(lignes("biens", "tous"), "2026-12-28"); assert.deepEqual(X.map((x) => [x.cle, x.total]), [["2027-01", 56000], ["2027-02", 65000], ["2027-03", 56000]]);
  U.nav.page = "rapporte"; U.nav.p = {}; const P = await import("../app/js/ecrans/plus-tard.js"); U.faire("rap-vue", { o: "dividendes" }); assert.match(nu(P.mesRevenus()), /À recevoir Janvier 2027 Studio Exemple 560 € Février 2027 Studio Exemple, Parking Exemple 650 €/); S.maj((e) => { e.actifs = e.actifs.slice(0, 1); }); assert.doesNotMatch(nu(P.mesRevenus()), /À recevoir/); assert.match(nu(P.mesRevenus()), /560 € notés ici en 2026, sur 6 720 € par an/, "onze loyers passés ne sont pas « à recevoir »"); assert.doesNotMatch(nu(P.mesRevenus()), /Reste/); U.faire("rap-vue", { o: "tout" }); fin();
});
