// Douzième tour : un seul chiffre pour ce que l'argent rapporte, loyers et SCPI sous un seul régime. Noms et montants inventés.
import test from "node:test"; import assert from "node:assert/strict";
import { E, M, monde } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.document.querySelector ??= () => null;
const S = await import("../app/js/etat.js"), U = await import("../app/js/ui.js"), R = await import("../app/js/calculs/rapporte.js"), D = await import("../app/js/calculs/declaration.js"), Ra = await import("../app/js/ecrans/rapporte.js"), { lignes } = await import("../app/js/ecrans/periodes.js"), { foyers } = await import("../app/js/calculs/profil.js");
const nu = (t) => String(t).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/[\s\u00a0\u202f]+/g, " ").trim(), J = S.auj(), an = +J.slice(0, 4);
const bien = (id, classe, valeur, plus = {}) => ({ id, classe, nom: `Bien ${id}`, valeur, cout: valeur, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", qui: "p1", maj: J, ...plus });
const chez = async (actifs) => { await monde("simple", "patrimoine"); S.maj((e) => { e.actifs = actifs; }); U.nav.feuilles = []; U.nav.pile = []; };
const loyer = (n, v, m = 1) => Array.from({ length: n }, (_, i) => ({ id: `l${i}`, t: "revenu", d: `${an}-${String(i + 1).padStart(2, "0")}-0${m}`, montant: v })), foyer = () => foyers(E(), an)[0];

test("un logement loué vide et des SCPI : un seul régime, une seule case, sous 15 000 €", async () => {
  await chez([bien("a", "locatif", 15000000, { loue: "vide", loyer: 60000, ops: loyer(12, 60000) }), bien("s", "scpi", 2000000, { divAn: 90000, ops: [{ id: "x", t: "revenu", d: `${an}-04-20`, montant: 22500 }] })]);
  const X = D.anneeImpot(E(), foyer(), an, { jour: J }); assert.equal(X.placements.micro, true); assert.equal(X.placements.scpi, 90000, "ce qui est noté, et le reste de ce qui est écrit pour l’année"); assert.equal(X.placements.loyers[0].loyers, 720000);
  const l = X.lignes.find((y) => y.id === "loyers"); assert.equal(l.montant, Math.round((810000 * 0.7 * 17.2) / 100)); assert.ok(!X.manque.some((m) => m.quoi === "charges"));
  S.maj((e) => { e.actifs.find((x) => x.id === "s").divAn = 900000; }); const Y = D.anneeImpot(E(), foyer(), an, { jour: J }); assert.equal(Y.placements.micro, false, "7 200 € et 9 000 € : au-dessus de 15 000 €"); assert.ok(Y.manque.some((m) => m.quoi === "charges")); assert.equal(Y.lignes.some((y) => y.id === "loyers"), false, "jamais un chiffre faux quand il manque les charges");
  S.maj((e) => { e.actifs = e.actifs.filter((x) => x.id === "s"); e.actifs[0].divAn = 90000; }); const Z = D.anneeImpot(E(), foyer(), an, { jour: J }); assert.equal(Z.placements.micro, false, "des SCPI seules : au réel"); assert.equal(Z.lignes.find((y) => y.id === "loyers").montant, Math.round(90000 * 0.172));
});
test("ce que l’argent rapporte sur un an : le même chiffre sur la carte et sur la page", async () => {
  await chez([bien("l", "livret-a", 1000000), bien("s", "scpi", 2000000, { divAn: 90000 }), bien("a", "locatif", 15000000, { loyer: 60000 })]); const A = R.surUnAn(lignes("biens", "tous"), an, J); assert.equal(A.verses, 810000); assert.equal(A.interets, 17000, "10 000 € à 1,7 %"); assert.equal(A.total, 827000);
  assert.match(nu(Ra.carteRapporte()), /Environ 8 270 € sur un an/); U.faire("rap-vue", { o: "tout" }); const t = Ra.mesRevenus(); assert.match(t, /data-n="827000"/); assert.match(nu(t), /Environ, sur un an.*Dividendes et loyers ≈ 8 100 € Intérêts ≈ 170 €/);
  S.maj((e) => { e.actifs[2].ops = [{ id: "z", t: "revenu", d: `${an}-12-05`, montant: 60000 }]; }); assert.match(nu(Ra.carteRapporte()), /Environ 8 270 € sur un an, 600 € notés/); assert.match(nu(Ra.mesRevenus()), /Reçu en \d{4}.*Encore estimé ≈ 170 € Sur un an ≈ 8 270 €/);
});
test("un loyer acheté en décembre n’attend pas douze mois, et un bien arrivé ici tard ne dit pas « il reste »", async () => {
  await chez([bien("a", "locatif", 15000000, { loyer: 60000, depuis: `${an}-12-01`, ops: [{ id: "d", t: "achat", d: `${an}-12-01`, montant: 15000000 }] })]); U.faire("rap-vue", { o: "dividendes" }); assert.match(nu(Ra.mesRevenus()), /0 € reçus sur 600 € attendus en \d{4}\. Reste 600 €/);
  await chez([bien("a", "parking", 1500000, { cout: null, loyer: 10000, suivi: [[`${an}-12-10`, 1500000]] })]); const t = nu(Ra.mesRevenus()); assert.match(t, /0 € notés ici en \d{4}, sur 1 200 € par an/); assert.doesNotMatch(t, /Reste/); U.faire("rap-vue", { o: "tout" });
});
test("un compte ajouté ici n’est pas une rentrée d’argent dans « D’où ça vient ? »", async () => {
  const { bouge } = await import("../app/js/calculs/total.js"); await chez([bien("l", "livret-a", 1000000, { maj: `${an}-12-01`, suivi: [[`${an}-12-01`, 1000000]] })]); S.maj((e) => { const c = M().comptes[0]; c.solde = 50000; e.histo = [{ d: `${an}-12-05`, net: 1000000, brut: 1000000, comptes: 50000, cpt: [c.id] }]; M().charges = []; M().revenus = []; M().versements = []; M().depenses = []; M().comptes.push({ id: "nv", personne: "p1", nom: "Banque Exemple", solde: 80000, soldeLe: J }); });
  const b = bouge(E(), S.avoir(), "1m"), v = (k) => b?.L.find((x) => x.cle === k); assert.equal(b.total, 0); assert.equal(v("comptes"), undefined, JSON.stringify(b.L)); assert.deepEqual(b.hors.comptes.map((x) => [x.nom, x.v]), [["Banque Exemple", 80000]]);
  S.noterPatrimoine(); assert.deepEqual(S.relire(JSON.stringify(E())).histo.at(-1).cpt.sort(), M().comptes.map((c) => c.id).sort(), "gardé après une fermeture");
});
test("une SCPI cochée « C’est arrivé » dans le mois se note sur sa fiche, une seule fois, et se retire si on décoche", async () => {
  await chez([bien("s", "scpi", 2000000, { nom: "Pierre Exemple", divAn: 90000 }), bien("t", "scpi", 1000000, { nom: "Fonds Exemple" })]); const cle = J.slice(0, 7);
  S.maj(() => { M().revenus = [{ id: "r1", nom: "SCPI Pierre Exemple", montant: 22500, compte: "cc", etat: "avenir", jour: 20 }, { id: "r2", nom: "SCPI", montant: 4000, compte: "cc", etat: "avenir", jour: 20 }]; });
  S.maj(() => { M().revenus[0].etat = "passe"; M().revenus[1].etat = "passe"; }); const O = () => (E().actifs[0].ops || []).filter((o) => o.t === "revenu"); assert.deepEqual(O().map((o) => [o.t, o.montant, o.d.slice(0, 7)]), [["revenu", 22500, cle]]); assert.equal((E().actifs[1].ops || []).filter((o) => o.t === "revenu").length, 0, "« SCPI » tout court, deux SCPI : on ne devine pas");
  S.maj(() => { M().revenus[0].nom = "SCPI Pierre Exemple"; }); assert.equal(O().length, 1); assert.equal(R.dividendes(lignes("biens", "tous"), an, J).recu, 22500); S.maj(() => { M().revenus[0].etat = "avenir"; }); assert.equal(O().length, 0);
  await chez([bien("s", "scpi", 2000000, { nom: "Pierre Exemple", enveloppe: "assurance-vie" })]); S.maj(() => { M().revenus = [{ id: "r1", nom: "SCPI Pierre Exemple", montant: 22500, compte: "cc", etat: "avenir", jour: 20 }]; }); S.maj(() => { M().revenus[0].etat = "passe"; }); assert.equal(O().length, 0);
});
test("à chacun : les parts font le total, avec les comptes et les crédits, et une personne seule ne voit rien de plus", async () => {
  const { aChacun, parts } = await import("../app/js/ecrans/a-chacun.js"), { patrimoine } = await import("../app/js/ecrans/patrimoine.js"); await monde("couple", "patrimoine"); const [un, deux] = E().personnes.map((p) => p.id);
  S.maj((e) => { e.actifs = [bien("l", "livret-a", 1000000, { qui: un }), bien("a", "etf", 500000, { qui: deux }), bien("s", "scpi", 200000, { qui: deux }), bien("r", "residence", 20000000, { qui: un }), { ...bien("c", "credit-immo", 9000000, { qui: un }), cout: null }]; });
  const s = S.avoir(), P = parts(s); assert.ok(P.length >= 2); assert.equal(P.reduce((n, x) => n + x.v, 0), s.net, "les parts font le total"); const t = nu(patrimoine()); assert.match(t, /À chacun/); assert.match(t, /Immobilier en direct/); assert.ok(aChacun(s).includes('data-a="a-chacun"'));
  U.faire("a-chacun", { v: deux }); const f = nu(U.nav.feuilles.at(-1).vue()); assert.match(f, /Bien a/); assert.doesNotMatch(f, /Bien l/); U.nav.feuilles = []; await chez([bien("l", "livret-a", 1000000)]); assert.equal(aChacun(S.avoir()), ""); assert.doesNotMatch(nu(patrimoine()), /À chacun/);
});
test("la fin des 2 mois offerts est annoncée 7 jours avant, une fois, et le loyer se note dès l’ajout", async () => {
  const { carteHaut } = await import("../app/js/ecrans/apprendre.js"), A = await import("../app/js/ecrans/actif.js"), t0 = Date.now(), don = (j) => { const fin = new Date(t0 + j * 864e5).toISOString(); S.maj((e) => { e.abo = { actif: true, source: "cadeau", base: "offert", expire: fin, achat: null, commande: null, vu: t0 }; e.chemin.cadeau = { le: new Date(t0 - (60 - j) * 864e5).toISOString(), sorte: "seul", fin }; }); };
  await chez([]); don(20); assert.doesNotMatch(nu(carteHaut(true)), /tes 2 mois offerts/); don(5); assert.match(nu(carteHaut(true)), /Encore 5 jours sur tes 2 mois offerts Ils s’arrêtent tout seuls, rien n’est prélevé/); U.faire("fin-notee", {}); assert.doesNotMatch(nu(carteHaut(true)), /tes 2 mois offerts/i); don(-1); assert.match(nu(carteHaut(false)), /Tes 2 mois offerts sont terminés Rien n’a été prélevé.*gardé pour toi/); U.faire("fin-notee", { v: "fini" }); assert.doesNotMatch(nu(carteHaut(true)), /2 mois offerts/); S.maj((e) => { e.chemin.cadeau = null; e.abo = { ...e.abo, expire: null }; });
  A.ouvrirNeuf({ classe: "locatif" }); assert.match(nu(U.nav.feuilles.at(-1).vue()), /Loyer reçu.*par mois tous les 3 mois par an/); U.nav.feuilles = []; A.ouvrirNeuf({ classe: "etf" }); assert.doesNotMatch(nu(U.nav.feuilles.at(-1).vue()), /Loyer/); U.nav.feuilles = []; U.nav.pile = [];
});
test("un grade gagné avec l’ancien compte reste, et il ne descend pas à la relecture suivante", async () => {
  const { rang } = await import("../app/js/calculs/niveaux.js"), { suivante } = await import("../app/js/calculs/chemin.js"); await monde("simple", "patrimoine"); const J1 = `${an}-12-20`;
  const x = JSON.parse(JSON.stringify(E())); x.chemin = { ...x.chemin, vus: ["voir"], lues: { budget: J1 }, justes: {}, niveau: 4 }; const y = S.relire(x); assert.equal(rang(y).n, 4); assert.equal(rang(y).grade.nom, "Timonier"); assert.equal(y.chemin.niveau, undefined); assert.equal(rang(S.relire(JSON.stringify(y))).n, 4);
  S.remplacer(S.relire(x)); const A = await import("../app/js/ecrans/apprendre.js"), H = A.apprendre(); assert.equal((H.split('class="ap-trajet"')[1].split("</div>")[0].match(/width:100%/g) || []).length, 3, "les trois paliers franchis sont pleins"); U.nav.feuilles = []; U.nav.pile = [];
  const l = suivante(y, null, J); assert.ok(l && l.id !== "budget", "une leçon jamais lue reste proposée"); for (const faux of ["4", -3, 99, null]) assert.ok(rang(S.relire({ ...x, chemin: { ...x.chemin, niveau: faux } })).n >= 1);
});
test("« De côté depuis… » : le total de ce qui a été mis de côté, dès deux mois, en « Budget et épargne » seulement", async () => {
  const { mois } = await import("../app/js/ecrans/mois.js"), page = () => nu(mois()); const pose = (p) => { monde("simple", p); const cle = J.slice(0, 7), k = `${an}-11`; S.maj((e) => { const m = e.mois[cle]; e.mois[k] = { ...JSON.parse(JSON.stringify(m)), cle: k, depenses: [], versements: [{ id: "w1", montant: 20000, date: `${k}-05`, compte: "cc" }] }; m.versements = [{ id: "w2", montant: 15000, date: `${cle}-03`, compte: "cc" }]; }); U.nav.page = "mois"; };
  pose("epargne"); assert.match(page(), /De côté depuis novembre 350 €/); pose("patrimoine"); assert.doesNotMatch(page(), /De côté depuis/); pose("budget"); assert.doesNotMatch(page(), /De côté depuis/);
  pose("epargne"); S.maj((e) => { e.mois[`${an}-11`].versements = []; }); assert.doesNotMatch(page(), /De côté depuis/, "un seul mois : rien à cumuler"); U.nav.feuilles = []; U.nav.pile = [];
});
test("« Me verser un revenu » : les loyers d’un bien loué s’ajoutent à côté, tant que le capital est le sien", async () => {
  const base = (o) => ({ ops: [], enveloppe: null, plateforme: null, qui: null, quantite: null, prix: null, taux: null, cout: null, depuis: null, note: "", ref: null, alias: [], maj: J, vu: J, ...o }), { simuler } = await import("../app/js/ecrans/simuler.js");
  const vue = async (L) => { await chez(L); U.nav.page = "simuler"; U.nav.p = { o: "revenu" }; return nu(simuler()); };
  const F = base({ id: "f", classe: "etf", nom: "Fonds Exemple", valeur: 10000000 }), P = base({ id: "p", classe: "parking", nom: "Parking Exemple", valeur: 2000000, verse: [{ id: "s", nom: "Loyer", montant: 30000, mois: 3 }] });
  const a = await vue([F, P]); assert.match(a, /Avec tes loyers d’aujourd’hui, environ 100 € par mois, cela ferait [\d ]+ € par mois/); assert.doesNotMatch(await vue([F]), /Avec tes loyers/); U.nav.feuilles = []; U.nav.pile = [];
});
