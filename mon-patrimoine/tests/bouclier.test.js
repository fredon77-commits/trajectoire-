// « Bouclier investi » : ce que les ventes ont rendu face à la mise, avec les ventes d'avant le suivi. Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict";
const { monde, propres, sansDates, E } = await import("./pepite-aide.js"); globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); document.documentElement.hasAttribute ??= () => false;
const Etat = await import("../app/js/etat.js"), { faire, nav } = await import("../app/js/ui.js"), B = await import("../app/js/ecrans/bouclier.js"), Actif = await import("../app/js/ecrans/actif.js"), Pat = await import("../app/js/ecrans/patrimoine.js");
const { bouclier, positions } = await import("../app/js/calculs/performance.js"), { etatDe, relireActif } = await import("../app/js/calculs/mouvements.js"), { impotAnnee } = await import("../app/js/calculs/effets.js"), { rapprocher, integrer } = await import("../app/js/calculs/rapprocher.js"), { assainir } = await import("../app/js/calculs/surete.js");
const eu = (n) => Math.round(n * 100), JOUR = "2026-12-28", nu = (t) => propres(sansDates(t).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*data-n="(-?\d+)"[^>]*>/g, (_, n) => ` ${(n / 100).toLocaleString("fr-FR")} € `).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
const op = (id, d, t, q, montant, x = {}) => ({ id, d, t, q, prix: eu(montant) / q, montant: eu(montant), ...x }), action = (ops, x = {}) => ({ id: "a", classe: "action", nom: "Action Exemple", enveloppe: "cto", plateforme: "Courtier Exemple", prix: eu(50), maj: JOUR, ops, quantite: +ops.filter((o) => o.q).reduce((n, o) => n + (o.t === "achat" ? o.q : -o.q), 0).toFixed(8), ...x });
const de = (a) => bouclier(positions({ personnes: [{ id: "p" }], actifs: [a] }, { vue: "biens" })), ligne = (a) => de(a).lignes[0], chez = (actifs) => { monde("vide", "patrimoine"); Etat.maj((e) => { e.actifs = structuredClone(actifs); e.histo = []; }); return E(); };

test("1 000 € mis, une vente de 500 € net pour des parts payées 300 € : 50 %, reste 500 €, plus-value 200 €", () => {
  const a = action([op("1", "2026-01-05", "achat", 100, 1000), op("2", "2026-06-05", "vente", 30, 500)]), x = ligne(a), e = etatDe(a);
  assert.deepEqual([x.mise, x.recupere, x.taux, x.reste, x.surplus], [eu(1000), eu(500), 50, eu(500), 0]); assert.equal(e.encaisse, eu(200)); assert.equal(e.realise, eu(200)); assert.equal(e.cout, eu(700), "le prix d'achat des parts gardées");
  const I = impotAnnee({ personnes: [{ id: "p" }], actifs: [a], cessions: [] }, 2026, { jour: JOUR }); assert.match(JSON.stringify(I), /20000/, "l'impôt part du gain, jamais des 500 € récupérés");
});
test("un dividende, des intérêts ou un achat ne sont pas une vente ; un renfort augmente la mise", () => {
  const a = action([op("1", "2026-01-05", "achat", 100, 1000), op("2", "2026-06-05", "vente", 30, 500), { id: "3", d: "2026-07-01", t: "revenu", montant: eu(40) }]); assert.equal(ligne(a).recupere, eu(500)); assert.equal(etatDe(a).revenus, eu(40));
  const b = action([...a.ops, op("4", "2026-08-01", "achat", 10, 250)]); assert.deepEqual([ligne(b).mise, ligne(b).recupere, ligne(b).taux], [eu(1250), eu(500), 40]);
});
test("tout vendu puis racheté : la ligne vendue reste consultable, le rachat repart sur la même mise en tout", () => {
  const O = [op("1", "2026-01-05", "achat", 10, 100), op("2", "2026-06-05", "vente", 10, 150)], v = de(action(O)); assert.equal(v.vendues.length, 1); assert.deepEqual([v.lignes[0].taux, v.lignes[0].surplus, v.aRevenir, v.auDela], [150, eu(50), 0, eu(50)]); assert.equal(v.lignes[0].p.realise, eu(50));
  const r = de(action([...O, op("3", "2026-09-05", "achat", 5, 100)])); assert.equal(r.vendues.length, 0); assert.deepEqual([r.mise, r.recupere, r.lignes[0].taux], [eu(200), eu(150), 75]);
});
test("une ligne au-dessus de sa mise ne rembourse pas les autres", () => {
  const a = action([op("1", "2026-01-05", "achat", 10, 100), op("2", "2026-06-05", "vente", 5, 180)]), b = { ...action([op("1", "2026-01-05", "achat", 10, 200)]), id: "b" }, L = bouclier(positions({ personnes: [{ id: "p" }], actifs: [a, b] }, { vue: "biens" }));
  assert.deepEqual([L.mise, L.recupere, L.aRevenir, L.auDela, L.taux], [eu(300), eu(180), eu(200), eu(80), 60]);
});
test("des ventes d'avant le suivi : comptées dans le bouclier, jamais dans le gain, la valeur ou l'impôt", () => {
  const O = [{ id: "depart", d: null, t: "achat", q: 10, prix: eu(30), montant: eu(300), initial: true }], sans = action(O), avec = action(O, { avant: { recupere: eu(120), le: "2026-10-16", note: "Mon tableau d’avant" } }), s = etatDe(sans), v = etatDe(avec);
  for (const k of ["valeur", "cout", "latent", "encaisse", "total", "totalPct", "mise", "recupere", "pru", "q"]) assert.equal(v[k], s[k], k); assert.deepEqual([v.investi, v.rendu, v.realise, v.avant.flou], [eu(300), eu(120), null, true]);
  assert.deepEqual([ligne(avec).taux, ligne(avec).reste], [40, eu(180)]); const su = etatDe(action(O, { avant: { recupere: eu(120), mise: eu(100) } })); assert.deepEqual([su.investi, su.rendu, su.realise], [eu(400), eu(120), eu(20)]);
  const I = (a) => JSON.stringify(impotAnnee({ personnes: [{ id: "p" }], actifs: [a], cessions: [] }, 2026, { jour: JOUR })); assert.equal(I(avec), I(sans));
  assert.deepEqual(relireActif(assainir(avec)).avant, avec.avant, "la source garde ses accents"); assert.equal("avant" in relireActif(action(O, { avant: { recupere: -3 } })), false); assert.equal("avant" in relireActif(action(O, { avant: "x" })), false);
});
test("les ventes d'avant sans prix d'achat sont citées dans la page des ventes, jamais ajoutées à l'impôt ; un total recopié ne donne pas de gain", async () => {
  const Fi = await import("../app/js/ecrans/fiscal.js"), O = [{ id: "depart", d: null, t: "achat", q: 10, prix: eu(30), montant: eu(300), initial: true, note: "Relevé d’exemple" }]; chez([action(O, { avant: { recupere: eu(120), le: "2026-12-01" } })]); assert.match(nu(Fi.fiscal()), /120 € de ventes plus anciennes ne sont pas dans ce calcul \(1 ligne\) : leur date ou leur prix d’achat manque/); nav.p = { v: "a" }; assert.match(nu(Actif.actif()), /Source : Relevé d’exemple/);
  chez([action(O)]); assert.doesNotMatch(nu(Fi.fiscal()), /plus anciennes/); const e = etatDe(relireActif(action(O, { avant: { recupere: eu(120), mise: eu(50), partiel: true } }))); assert.deepEqual([e.investi, e.rendu, e.realise], [eu(350), eu(120), null]);
});
test("le prénom n'est pas dit deux fois quand le nom du portefeuille le porte déjà", async () => {
  const B = await import("../app/js/ecrans/bouclier.js"); chez([action([{ id: "depart", d: null, t: "achat", q: 10, prix: eu(30), montant: eu(300), initial: true }, { id: "v", d: "2026-12-10", t: "vente", q: 1, prix: eu(50), montant: eu(50) }])]);
  E().personnes = [{ id: E().actifs[0].qui || "p1", nom: "Alix" }, { id: "p2", nom: "Noa" }]; E().actifs[0].qui = E().personnes[0].id; const cle = (await import("../app/js/calculs/performance.js")).portefeuilles((await import("../app/js/ecrans/periodes.js")).lignes("biens", "tous"))[0].cle;
  assert.match(nu(B.pageBouclier()), /, Alix/); const nommer = (await import("../app/js/calculs/mouvements.js")).nommerPf, R = nommer(E(), cle, "Titres d’Alix"); if (Array.isArray(R)) E().nomsPf = R; const t = nu(B.pageBouclier()); assert.match(t, /Titres d’Alix/); assert.doesNotMatch(t, /Titres d’Alix, Alix/);
});
test("un échange entre cryptos n'est ni une mise en plus, ni de l'argent récupéré", () => {
  const a = { ...action([op("1", "2026-01-05", "achat", 10, 100), op("2", "2026-06-05", "vente", 5, 80, { contre: "echange" })]), classe: "bitcoin", enveloppe: "crypto" }; assert.deepEqual([ligne(a).mise, ligne(a).recupere], [eu(100), 0]);
});
test("la page, la carte et la fiche disent le même chiffre ; noter, changer et retirer des ventes d'avant", () => {
  chez([action([op("1", "2026-01-05", "achat", 100, 1000), op("2", "2026-06-05", "vente", 30, 500)]), { ...action([op("1", "2026-01-05", "achat", 10, 200)]), id: "b", nom: "Fonds Alpha" }]);
  assert.match(nu(Pat.patrimoine()), /Bouclier investi 500 € déjà récupérés sur 1 ligne 42 %/); let t = nu(B.pageBouclier()); assert.match(t, /Déjà récupéré, avant impôt 500 € sur 1 200 € investis, soit 42 %/); assert.match(t, /Action Exemple Reste 500 € sur 1 000 € 50 %/); assert.match(t, /Voir la ligne sans vente/); faire("bc-zero"); assert.match(nu(B.pageBouclier()), /Fonds Alpha Rien de vendu, 200 € mis 0 %/); faire("bc-zero");
  assert.match(nu(B.bouclierDe("a")), /500 € récupérés sur 1 000 € 50 %.*Mise encore à récupérer 500 €.*Gain déjà pris par tes ventes \+200 €/); assert.match(nu(B.bouclierDe("b")), /0 € récupérés sur 200 € 0 %/);
  faire("bc-avant", { v: "b" }); assert.match(nav.feuilles.at(-1).vue(), /Mes ventes d’avant/); const el = (v) => ({ value: v, closest: () => ({ classList: { toggle() {} } }), classList: { add() {}, remove() {}, toggle() {} }, animate() {} }); faire("bc-ok", {}, el("")); assert.equal(E().actifs[1].avant, undefined, "sans montant, rien n'est noté");
  faire("bc-rendu", {}, el("90")); faire("bc-note", {}, el("Mon tableau")); faire("bc-ok", {}, el("")); assert.deepEqual(E().actifs[1].avant, { recupere: 9000, le: Etat.auj(), note: "Mon tableau" }); assert.match(nu(B.bouclierDe("b")), /90 € récupérés sur 200 € 45 %.*Gain déjà pris par tes ventes à compléter.*Dont 90 €.*Mon tableau\. Le prix d’achat des parts vendues alors n’est pas connu/);
  assert.match(nu(B.pageBouclier()), /Pour « Fonds Alpha », le prix d’achat des parts vendues avant le suivi n’est pas connu/); const relu = Etat.relire(JSON.stringify(E())); assert.deepEqual(relu.actifs[1].avant, E().actifs[1].avant, "gardé après un rechargement");
  faire("bc-avant", { v: "b" }); faire("bc-suppr"); assert.equal("avant" in E().actifs[1], false); faire("bulle-annuler"); assert.equal(E().actifs[1].avant.recupere, 9000); nav.feuilles = []; nav.pile = [];
});
test("un compte relié en retard ne rachète pas ce qu'on vient de noter vendu ; quand il rattrape, on le suit", () => {
  const isin = "FR0000000001", l = (q, le, date = "2026-12-31") => ({ nom: "Action Exemple", isin, quantite: q, prix: eu(50), prixAchat: 1000, cout: Math.round(q * 1000), devise: "EUR", enveloppe: "cto", plateforme: "Courtier Exemple", date, le, lien: { source: "banque", id: "h1", compte: "c1" } });
  const depart = () => ({ personnes: [{ id: "p" }], actifs: [action([{ id: "depart", d: null, t: "achat", q: 10, prix: 1000, montant: 10000, initial: true }, op("v", "2026-12-28", "vente", 4, 200)], { ref: { type: "isin", code: isin }, prixAchat: 1000 })] }); let n = 0; const id = () => `n${n++}`;
  const lire = (e, x, jour = "2026-12-31") => { const R = rapprocher([x], e.actifs, { premier: "p" }); integrer(e, R.map((r) => ({ ligne: r.ligne, actif: r.actif, classe: r.classe })), { jour, id }); return e.actifs[0]; };
  let e = depart(); let a = lire(e, l(10, "2026-12-26")); assert.equal(a.quantite, 6); assert.equal(a.ops.length, 2, "aucun faux achat"); assert.equal(a.prix, eu(50));
  a = lire(e, l(10, "2026-12-30")); assert.equal(a.quantite, 6, "sa quantité n'a pas bougé : il n'a pas vu la vente"); assert.equal(a.ops.length, 2);
  a = lire(e, l(6, "2027-01-02", "2027-01-02"), "2027-01-02"); assert.equal(a.quantite, 6); assert.equal(a.ops.length, 2);
  e = depart(); lire(e, l(10, "2026-12-26")); a = lire(e, l(6.5, "2027-01-02", "2027-01-02"), "2027-01-02"); assert.equal(a.quantite, 6.5, "il a vu la vente et un petit achat"); assert.deepEqual(a.ops.slice(2).map((o) => [o.t, +o.q.toFixed(6), o.d]), [["achat", 0.5, "2027-01-02"]]);
});
