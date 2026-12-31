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
  const v = nu(A.apprendre()); assert.doesNotMatch(v, /un badge t’attend|Le geste de «/); assert.match(v, /palier 1 sur 8/); fin();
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
  A.ouvrirNeuf({ classe: "livret-a" }); assert.match(U.nav.feuilles.at(-1).vue(), new RegExp(`puce on"[^>]* data-a="ac-qui" data-v="${y.id}"`)); fin();
});
test("un loyer tous les 3 mois se note tel qu’il tombe", async () => {
  const A = await import("../app/js/ecrans/actif.js"), { loyerDe } = await import("../app/js/calculs/rapporte.js"); monde("vide", "patrimoine"); A.ouvrirNeuf({ classe: "parking" }); U.faire("ac-valeur", {}, champ("9000")); U.faire("ac-credit", { o: "non" }); U.faire("ac-loyer", {}, champ("90")); U.faire("ac-tousles", { v: "3" }); U.faire("ac-ok", {}, champ(""));
  const a = E().actifs.at(-1); assert.equal(a.classe, "parking"); assert.deepEqual(loyerDe(a), { montant: 9000, mois: 3 }); assert.equal(a.loyer, 3000); fin();
});
test("un compte pro est signalé, et on peut le garder", async () => {
  const Et = await import("../app/js/ecrans/etapes.js"); monde("couple", "epargne"); S.maj(() => { M().comptes[0].nom = "Compte pro"; }); U.nav.p = { v: "comptes" }; assert.match(nu(Et.etape()), /« Compte pro » : un compte de ton activité \?.*Le mettre à part Le garder/); U.faire("compte-pro", { v: M().comptes[0].id }); assert.doesNotMatch(nu(Et.etape()), /un compte de ton activité/); S.maj(() => { M().comptes[1].nom = "Banque Provence"; }); assert.doesNotMatch(nu(Et.etape()), /un compte de ton activité/); U.nav.p = {}; fin();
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

test("à son compte : on le note, l'impôt et les cases suivent", async () => {
  monde("riche", "patrimoine"); S.maj((e) => { delete e.fiscal; e.fiscal = { profil: { situation: "celibataire", enfants: 0 } }; }); const I = await import("../app/js/ecrans/impots.js"), D = await import("../app/js/calculs/declaration.js"), { foyers } = await import("../app/js/calculs/profil.js");
  U.faire("im-rev", { o: "compte" }); let v = nu(U.nav.feuilles.at(-1).vue()); assert.match(v, /Je travaille à mon compte Ton activité Vente Services Libéral/); assert.match(v, /Tout ce que tes clients t’ont payé dans l’année/);
  const an = +J.slice(0, 4), champ = (x) => ({ value: x, closest: () => ({ classList: { toggle() {} } }) }); U.faire("im-ca", {}, champ("40000")); assert.match(nu(U.nav.feuilles.at(-1).vue()), /Abattement de 50 % : 20 000 € comptent pour l’impôt/); U.faire("im-metier", { o: "liberal" }); U.faire("im-regime", { o: "libere" }); assert.match(nu(U.nav.feuilles.at(-1).vue()), /déjà payé à peu près 880 €/); U.faire("im-regime", { o: "micro" }); U.faire("im-rev-ok", {}, null);
  const lire = () => { const f = foyers(E(), an)[0], Y = D.anneeImpot(E(), f, an); return { Y, C: D.casesDe(E(), f, an, Y).filter((c) => /^5/.test(c.c)) }; }; let { Y, C } = lire(); assert.equal(Y.revenus.gens[0].ca, 4000000); assert.equal(Y.calcul.activite, 26400); assert.deepEqual(C.map((c) => [c.c, c.montant]), [["5HQ", 4000000]]);
  assert.match(nu(I.impots()), /34 %|26 400 €|à peu près|40 000/); S.maj((e) => { e.fiscal.profil.revenus[0].regime = "libere"; }); ({ Y, C } = lire()); assert.equal(C[0].c, "5TE"); assert.equal(Y.lignes.find((l) => l.id === "libere").montant, 88000); assert.ok(Y.source >= 88000);
  S.maj((e) => { Object.assign(e.fiscal.profil.revenus[0], { regime: "reel", metier: "services" }); }); assert.equal(lire().C[0].c, "5KC"); const r = S.relire(JSON.parse(JSON.stringify(E()))); assert.deepEqual([r.fiscal.profil.revenus[0].ca, r.fiscal.profil.revenus[0].regime], [4000000, "reel"], "gardé à la réouverture");
  U.faire("im-rev", {}); U.faire("im-ca", {}, champ("")); U.faire("im-salaires", {}, champ("20000")); U.faire("im-rev-ok", {}, null); assert.equal(E().fiscal.profil.revenus[0].regime, undefined, "plus d'activité : rien ne traîne"); fin();
});

test("un compte à part : son argent, ses lignes et ses virements sortent du mois, et reviennent", async () => {
  const { bilan, virer } = await import("../app/js/calculs/budget.js"), Mo = await import("../app/js/ecrans/mois.js"), { aPart } = await import("../app/js/calculs/a-part.js"); monde("couple", "epargne"); const champ = (x) => ({ value: x, dataset: { pos: "1" }, closest: () => ({ classList: { toggle() {} } }) });
  S.maj((e) => { const m = M(); m.genere ||= Date.parse(`${J}T09:00:00`); m.comptes.push({ id: "pro", personne: m.comptes[0].personne, nom: "Compte pro", solde: 500000, soldeLe: J }); m.charges.push({ id: "urs", nom: "Cotisations", icone: "receipt", montant: 80000, compte: "pro", etat: "avenir", jour: 30 }); });
  const avec = S.bilanDe(M()).finApres; S.maj((e) => { e.mois[e.courant] = virer(M(), { de: "pro", vers: M().comptes[0].id, montant: 100000 }, "v1"); }); const vire = S.bilanDe(M()).finApres; assert.equal(vire, avec, "un virement ne change pas le total"); const cle = E().courant, avant = JSON.stringify(E().mois[cle]);
  U.faire("apart-mettre", { v: "pro" }); assert.equal(M().comptes.some((c) => c.id === "pro"), false); assert.equal(S.bilanDe(M()).finApres, vire - 400000 + 80000, "ce qu'il a versé à la maison reste à la maison"); assert.equal(M().charges.some((c) => c.id === "urs"), false); assert.equal(aPart(E())[0].solde, 400000); assert.equal(M().revenus.find((r) => /Versé par Compte pro/.test(r.nom)).etat, "inclus");
  assert.match(nu(Mo.mois()), /À part pas compté Compte pro/); const lu = S.relire(JSON.parse(JSON.stringify(E()))); assert.deepEqual(lu.aPart, E().aPart, "gardé à la réouverture");
  U.faire("apart-ouvrir", { v: "pro" }); assert.match(nu(U.nav.feuilles.at(-1).vue()), /ni ta fin de mois ni ton total ne le comptent/); U.faire("apart-retour"); const N = JSON.parse(avant), R = JSON.parse(JSON.stringify(M())), tri = (L) => [...L].sort((a, b) => (a.id < b.id ? -1 : 1)); for (const l of ["charges", "revenus", "depenses", "virementsFaits"]) assert.deepEqual(tri(R[l]), tri(N[l]), l); assert.equal(E().aPart, undefined); assert.equal(S.bilanDe(M()).finApres, vire);
  U.faire("apart-mettre", { v: "pro" }); U.faire("apart-ouvrir", { v: "pro" }); U.faire("apart-solde", {}, champ("6500")); U.faire("apart-ok", {}, null); assert.equal(aPart(E())[0].solde, 650000); assert.equal(S.bilanDe(M()).finApres, vire - 400000 + 80000, "son solde change, la maison non");
  U.faire("apart-ouvrir", { v: "pro" }); U.faire("apart-suppr"); assert.equal(E().aPart, undefined); fin();
});

test("un compte à part : le dernier compte laisse la place à un compte courant, et le mois suivant ne le reprend pas", async () => {
  const { moisSuivant, decaler } = await import("../app/js/calculs/budget.js"); monde("simple", "budget"); S.maj(() => { const m = M(); m.comptes = [{ ...m.comptes[0], nom: "Auto-entreprise" }]; }); const c = M().comptes[0].id; U.faire("apart-mettre", { v: c }); assert.deepEqual(M().comptes.map((x) => [x.nom, x.solde]), [["Compte courant", null]]);
  assert.equal(moisSuivant(M(), decaler(M().cle, 1)).comptes.some((x) => x.id === c), false); fin();
});

test("un bien à deux : « À nous deux », la part de chacun, le crédit suit, et « Annuler » reprend tout", async () => {
  const D = await import("../app/js/calculs/a-deux.js"), { parts } = await import("../app/js/ecrans/a-chacun.js"), P = await import("../app/js/ecrans/patrimoine.js"); monde("vide", "patrimoine"); globalThis.document.querySelector ??= () => null; const champ = (x) => ({ value: x, closest: () => ({ classList: { toggle() {} } }) });
  S.maj((e) => { e.actifs = []; e.personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }]; e.mois[e.courant].comptes = [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 0, soldeLe: J }]; }); const vue = () => nu(U.nav.feuilles.at(-1).vue()), avant = S.avoir().net;
  U.faire("actif-classe", { v: "residence" }); assert.match(vue(), /Il est à toi en entier \? Oui À nous deux La moitié Une autre part/); U.faire("ac-valeur", {}, champ("300000")); U.faire("ac-part", { o: "deux" }); assert.match(vue(), /La part de Alix % Alix : 150 000 €, Noa : 150 000 €/); assert.doesNotMatch(vue(), /Je compte ta part/); U.faire("ac-partage", {}, champ("60")); assert.match(vue(), /Alix : 180 000 €, Noa : 120 000 €/);
  U.faire("ac-credit", { o: "oui" }); U.faire("ac-du", {}, champ("100000")); U.faire("ac-ok", {}, null); const M1 = E().actifs.find((a) => a.classe === "residence"), C1 = E().actifs.find((a) => a.classe === "credit-immo"); assert.deepEqual([M1.valeur, M1.qui, M1.avec, C1.avec], [30000000, "p1", { qui: "p2", part: 40 }, { qui: "p2", part: 40 }]); assert.equal(S.avoir().net - avant, 20000000, "le total du foyer compte le bien entier");
  const X = parts(S.avoir()); assert.deepEqual(X.map((x) => [x.p.nom, x.v]), [["Alix", 12000000], ["Noa", 8000000]]); U.faire("a-chacun", { v: "p2" }); assert.match(vue(), /sa part, sur 300 000 €.*120 000 €/); assert.deepEqual(S.relire(JSON.parse(JSON.stringify(E()))).actifs.find((a) => a.id === M1.id).avec, { qui: "p2", part: 40 }, "gardé à la réouverture");
  U.nav.feuilles = []; U.faire("actif-modifier", { v: M1.id }); U.faire("ac-qui", { v: "p2" }); U.faire("ac-ok", {}, null); const M2 = E().actifs.find((a) => a.id === M1.id), C2 = E().actifs.find((a) => a.id === C1.id); assert.deepEqual([M2.qui, M2.avec, C2.qui, C2.avec], ["p2", undefined, "p2", undefined], "le crédit change de mains avec la maison"); U.faire("bulle-annuler"); assert.deepEqual(E().actifs.map((a) => a.avec?.part), [40, 40], "Annuler remet les deux");
  U.faire("personne-suppr", { v: "p1" }); assert.deepEqual(E().actifs.map((a) => [a.qui, a.avec]), [["p2", undefined], ["p2", undefined]]); fin();
});

test("un bien à deux : ajouté puis annulé, le crédit part aussi", async () => {
  monde("vide", "patrimoine"); S.maj((e) => { e.actifs = []; }); const champ = (x) => ({ value: x, closest: () => ({ classList: { toggle() {} } }) }); U.faire("actif-classe", { v: "residence" }); U.faire("ac-valeur", {}, champ("200000")); U.faire("ac-credit", { o: "oui" }); U.faire("ac-du", {}, champ("90000")); U.faire("ac-ok", {}, null); assert.equal(E().actifs.length, 2); U.faire("bulle-annuler"); assert.equal(E().actifs.length, 0); fin();
});

test("un bien à deux : sans mariage ni pacs, chacun déclare sa part du loyer ; mariés, une seule fois", async () => {
  const { placementsDe } = await import("../app/js/calculs/declaration.js"), { foyers } = await import("../app/js/calculs/profil.js"); monde("vide", "patrimoine"); const an = +J.slice(0, 4);
  S.maj((e) => { e.personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }]; e.fiscal = { profil: { situation: "couple", enfants: 0 } }; e.actifs = [{ id: "st", classe: "locatif", nom: "Studio Exemple", valeur: 10000000, plateforme: "", loue: "vide", qui: "p1", avec: { qui: "p2", part: 25 }, maj: J, ops: [{ id: "o1", d: `${an}-11-02`, t: "revenu", montant: 60000 }, { id: "o2", d: `${an}-12-02`, t: "revenu", montant: 60000 }] }]; });
  const loyers = () => foyers(E(), an).map((f) => placementsDe(E(), f, an).loyers.reduce((s, l) => s + l.loyers, 0)); const seuls = loyers(); assert.equal(seuls.length, 2); assert.equal(seuls[0], 3 * seuls[1]); S.maj((e) => { e.fiscal.profil.situation = "marie"; }); const maries = loyers(); assert.equal(maries.length, 1); assert.equal(maries[0], seuls[0] + seuls[1]); fin();
});
