// Le montant que montre le courtier passe devant le compte relié, tant que la bourse est fermée. Et une ligne dit le gain de ce qu'on a encore. Chiffres inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E } from "./pepite-aide.js";
import { bourseOuverte, reouverture, caler, tient, relacher } from "../app/js/calculs/courtier.js";
import { rapprocher, integrer } from "../app/js/calculs/rapprocher.js";
import { enUnites, relireActif } from "../app/js/calculs/mouvements.js";
import { positions, periode } from "../app/js/calculs/performance.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { nav, faire } = await import("../app/js/ui.js"), etat = await import("../app/js/etat.js"), Il = await import("../app/js/ecrans/importer-lignes.js"), Fiche = await import("../app/js/ecrans/actif.js"), Pf = await import("../app/js/ecrans/portefeuille.js"), Per = await import("../app/js/ecrans/periodes.js"); await import("../app/js/ecrans/courtier.js");
const nu = (s) => String(s).replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f\s]+/g, " "), vue = () => nu(nav.feuilles.at(-1).vue()), fin = () => { nav.feuilles = []; nav.pile = []; }, saisie = (value) => ({ value, dataset: {}, closest: () => ({ classList: { toggle() {} } }) });
const FERME = "2027-01-01", OUVERT = "2027-01-04"; let k = 0; const id = () => `n${k++}`;
// Un jour choisi, le temps d'un test.
async function le(jour, f) { const D = globalThis.Date, t = D.parse(`${jour}T12:00:00`); globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(t); } static now() { return t; } }; try { return await f(); } finally { globalThis.Date = D; } }
const lien = (i, q) => ({ source: "essai", id: i, compte: "c1", lu: FERME, vu: { quantite: q, prixAchat: 8000 } }), part = (o = {}) => ({ id: "a1", classe: "action", nom: "Société Alpha", quantite: 10, prix: 10000, prixAchat: 8000, valeur: null, cout: null, enveloppe: "cto", plateforme: "Courtier Exemple", maj: FERME, lien: lien("x1", 10), ...o });
const lue = (prix, o = {}) => ({ nom: "Société Alpha", isin: null, symbole: null, quantite: 10, prix, prixAchat: 8000, valeur: null, cout: null, devise: "EUR", enveloppe: "cto", plateforme: "Courtier Exemple", lien: { source: "essai", id: "x1", compte: "c1" }, date: FERME, ...o }), lit = (F, prix, jour, o) => integrer(F, [{ ligne: lue(prix, { date: jour, ...o }), actif: "a1", classe: "action" }], { jour, id });

test("les jours sans bourse : fins de semaine, 1er janvier, Vendredi saint, lundi de Pâques, 1er mai, 25 et 26 décembre", () => {
  for (const d of ["2027-01-01", "2027-01-02", "2027-01-03", "2027-03-26", "2027-03-29", "2026-05-01", "2026-12-25", "2028-12-26"]) assert.equal(bourseOuverte(d), false, d);
  for (const d of ["2026-12-31", "2027-01-04", "2027-03-25", "2027-03-30", "2027-05-06", "2027-07-14", "2027-11-11"]) assert.equal(bourseOuverte(d), true, d);
  assert.equal(reouverture("2027-01-01"), "2027-01-04"); assert.equal(reouverture("2027-03-26"), "2027-03-30");
});
test("bourse fermée : le compte relié change de cours sans arrêt, le montant du courtier ne bouge pas ; à la réouverture, le compte relié reprend la main dès que son cours bouge", () => {
  const F = { actifs: [part()] }, a = () => F.actifs[0]; F.actifs[0] = caler(a(), 10250, FERME); assert.deepEqual([a().prix, a().cale], [10250, { d: FERME, vu: 10000 }]);
  for (const [p, j] of [[10000, FERME], [10120, FERME], [9950, "2027-01-02"], [10040, "2027-01-03"]]) { lit(F, p, j); assert.equal(a().prix, 10250, `${j} ${p}`); assert.equal(a().cale.vu, p); }
  lit(F, 10040, OUVERT); assert.equal(a().prix, 10250, "le compte relié n'a pas encore de nouveau cours"); lit(F, 10310, OUVERT); assert.equal(a().prix, 10310); assert.equal(a().cale, undefined); assert.equal(a().maj, OUVERT);
});
test("bourse ouverte : le montant noté tient jusqu'au cours suivant du compte relié, et la quantité suit toujours", () => {
  const F = { actifs: [part({ maj: OUVERT })] }, a = () => F.actifs[0]; F.actifs[0] = caler(a(), 10250, OUVERT); lit(F, 10000, OUVERT); assert.equal(a().prix, 10250); lit(F, 10000, OUVERT, { quantite: 12 }); assert.deepEqual([a().quantite, a().prix], [12, 10250]); lit(F, 10100, OUVERT, { quantite: 12 }); assert.deepEqual([a().prix, a().cale], [10100, undefined]);
});
test("une crypto s'échange tous les jours : le compte relié reprend la main même un jour férié", () => { const c = caler(part({ classe: "bitcoin" }), 10250, FERME); assert.ok(tient(c, 10000, FERME)); assert.equal(tient(c, 10100, FERME), null); });
test("le même cours que le compte relié, une ligne sans compte relié : rien à garder. Revenir au compte relié rend son cours", () => {
  assert.equal(caler(part(), 10000, FERME).cale, undefined); assert.equal(caler(part({ lien: undefined }), 10250, FERME).cale, undefined); const c = caler(part(), 10250, FERME); assert.equal(caler(c, 10000, FERME).cale, undefined, "retaper le cours relié revient à lui");
  const r = relacher(c, FERME); assert.deepEqual([r.prix, r.cale], [10000, undefined]); assert.deepEqual(relireActif(c).cale, c.cale); assert.equal(relireActif({ ...c, cale: { d: "x", vu: 3 } }).cale, undefined);
});
test("une capture du jour passe devant le compte relié ; un fichier, une vieille capture ou une autre quantité ne changent rien", () => le(FERME, () => {
  const C = { enveloppe: "cto", plateforme: "Courtier Exemple", date: FERME }, l = (o) => ({ ...lue(null, { lien: undefined, prixAchat: null, quantite: null, valeur: 102500, photo: true }), date: undefined, ...o }), lis = (o, c = C) => { const F = { actifs: [part()] }, R = rapprocher([l(o)], F.actifs, c); integrer(F, [{ ligne: R[0].ligne, actif: "a1", classe: "action" }], { jour: FERME, id }); return [R[0].courtier, F.actifs[0].prix]; };
  assert.deepEqual(lis({}), [true, 10250]); assert.deepEqual(lis({ photo: undefined }), [undefined, 10000]); assert.deepEqual(lis({}, { ...C, date: "2026-12-20" }), [undefined, 10000]); assert.deepEqual(lis({ quantite: 7, prix: 10250, valeur: null }), [undefined, 10000]); assert.deepEqual(lis({ valeur: 100000 }), [undefined, 10000]);
}));
const poser = async (A) => { await monde("simple", "patrimoine"); etat.maj((e) => { e.actifs = A.map((a) => ({ qui: e.personnes[0]?.id, ...a })); }); };
test("l'écran : je recopie le montant du courtier, il reste, et je peux revenir", () => le(FERME, async () => {
  await poser([part(), part({ id: "b1", nom: "Société Bêta", quantite: 4, prix: 5000, lien: lien("x2", 4) })]); const a = () => E().actifs.find((x) => x.id === "a1"), cle = Per.portefeuilles(Per.lignes("biens", "tous"))[0].cle;
  nav.page = "portefeuille"; nav.p = { v: cle }; assert.match(Pf.portefeuille(), /data-a="recaler"/); faire("recaler", { v: cle }); assert.match(vue(), /Je les garde jusqu’à la réouverture de la bourse, lundi 4 janvier/); assert.match(nav.feuilles.at(-1).vue(), /data-n="120000"/);
  faire("recaler-x", { v: "a1" }, saisie("1 025,40")); assert.match(vue(), /Recaler 1 montant/); assert.match(nav.feuilles.at(-1).vue(), /data-n="122540"/); faire("recaler-ok", {}, saisie("")); assert.equal(Math.round(a().prix * 10), 102540); assert.equal(E().actifs.find((x) => x.id === "b1").cale, undefined);
  nav.page = "actif"; nav.p = { v: "a1" }; let t = nu(Fiche.actif()); assert.match(t, /C’est le montant de ton courtier, noté le 1er janvier\. Je le garde jusqu’à la réouverture de la bourse, lundi 4 janvier\./); assert.match(t, /Revenir au compte relié, 1 000 €/);
  faire("recaler-rendre", { v: "a1" }); assert.deepEqual([a().prix, a().cale], [10000, undefined]); t = nu(Fiche.actif()); assert.match(t, /La bourse est fermée aujourd’hui\. Ton courtier peut afficher un autre montant que ton compte relié\./);
  faire("bulle-annuler"); assert.equal(Math.round(a().prix * 10), 102540); fin();
}));
test("le même titre, tenu aussi ailleurs par un compte relié, prend le même prix ; les autres lignes ne bougent pas", () => le(FERME, async () => {
  const ref = { type: "isin", code: "XX0000000001" }; await poser([part({ ref }), part({ id: "a2", ref, enveloppe: "pea", plateforme: "Courtier Autre", quantite: 3, lien: lien("x3", 3) }), part({ id: "b1", nom: "Société Bêta", lien: lien("x2", 10) })]); const un = (i) => E().actifs.find((x) => x.id === i), { clePortefeuille } = await import("../app/js/calculs/mouvements.js");
  faire("recaler", { v: clePortefeuille(un("a1"), E().personnes[0].id) }); faire("recaler-x", { v: "a1" }, saisie("1 025,00")); faire("recaler-ok", {}, saisie("")); assert.deepEqual(["a1", "a2", "b1"].map((i) => Math.round(un(i).prix)), [10250, 10250, 10000]); fin();
}));
test("la feuille du prix garde aussi le montant du courtier, sans demander d'où vient la différence", () => le(FERME, async () => {
  await poser([part()]); faire("actif-prix", { v: "a1" }); faire("prix-t", {}, saisie("1 025,00")); const t = vue(); assert.match(t, /Ta ligne vaut maintenant 1 025 €\. Je garde ce montant jusqu’à la réouverture de la bourse, lundi 4 janvier\./); assert.doesNotMatch(t, /Je corrige une erreur/);
  faire("prix-ok", {}, { closest: () => null }); const a = E().actifs[0]; assert.deepEqual([Math.round(a.prix), a.cale], [10250, { d: FERME, vu: 10000 }]); fin();
}));
test("un jour de bourse, sans montant recopié, la fiche ne dit rien de plus ; une ligne sans compte relié non plus", () => le(OUVERT, async () => { await poser([part({ maj: OUVERT })]); nav.page = "actif"; nav.p = { v: "a1" }; assert.doesNotMatch(Fiche.actif(), /ac-courtier/); await poser([part({ lien: undefined })]); assert.doesNotMatch(Fiche.actif(), /ac-courtier/); assert.doesNotMatch(Pf.portefeuille(), /data-a="recaler"/); fin(); }));

// 20 parts à 50 €, 10 vendues à 90 €, 10 gardées qui valent 60 € : le gain de ce qui reste est de 100 €, celui des ventes de 400 €.
const VENDUE = () => part({ quantite: 10, prix: 6000, prixAchat: 5000, lien: undefined, ops: [{ id: "o1", t: "achat", d: "2026-02-02", q: 20, prix: 5000, montant: 100000 }, { id: "o2", t: "vente", d: "2026-06-02", q: 10, prix: 9000, montant: 90000 }] });
test("une ligne en partie vendue : la liste dit le gain de ce qu'on a encore, et à côté ce qui est déjà encaissé", async () => {
  await poser([VENDUE()]); const p = positions(E())[0]; assert.deepEqual([p.latent, p.total], [10000, 50000]); const l = nu(Per.ligneActif(p, "achat", { sous: false })); assert.match(l, /\+100 € \(\+20 %\)/); assert.match(l, /\+400 € déjà encaissés/); assert.doesNotMatch(l, /\+500 €/);
  assert.equal(Per.gainLigne(p, "achat").g, 10000); assert.equal(periode([p], "achat").g, 50000, "le total du portefeuille compte toujours les ventes");
  nav.page = "actif"; nav.p = { v: "a1" }; const f = nu(Fiche.actif()); assert.match(f, /\+100 € \(\+20 %\) ton gain si tu vendais tout/); assert.match(f, /Gain si tu vendais tout \+100 € \(\+20 %\).*Gain déjà encaissé \+400 €.*Gain en tout \+500 € \(\+50 %\)/); assert.doesNotMatch(f, /dans ta liste/); fin();
});

// Une ligne notée en montant, puis suivie en parts : le total d'avant ne doit pas se lire comme le prix d'une part.
test("quand une ligne passe d'un montant à un nombre de parts, son historique change d'unité avec elle", async () => {
  const notee = { id: "a1", classe: "etf", nom: "Société Alpha", valeur: 80000, cout: 70000, quantite: null, prix: null, prixAchat: null, enveloppe: "cto", plateforme: "Courtier Exemple", maj: "2026-12-26", suivi: [["2026-12-20", 78000], ["2026-12-26", 80000]] }, F = { actifs: [notee] };
  integrer(F, [{ ligne: lue(8200), actif: "a1", classe: "etf" }], { jour: FERME, id }); assert.deepEqual(F.actifs[0].suivi, [["2026-12-20", 7800], ["2026-12-26", 8000], [FERME, 8200]]);
  assert.deepEqual(enUnites({ ...F.actifs[0], quantite: null, valeur: 82000 }, F.actifs[0]).suivi, [["2026-12-20", 78000], ["2026-12-26", 80000], [FERME, 82000]]); assert.equal(enUnites(notee, notee), notee);
});
