// Rien ne compte deux fois : une ligne tenue à jour par un compte relié n'est ni doublée ni écrasée par un document, et une ligne ajoutée à la main se compare à ce qui est déjà là.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E } from "./pepite-aide.js";
import { rapprocher, integrer } from "../app/js/calculs/rapprocher.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { nav, faire } = await import("../app/js/ui.js"), Il = await import("../app/js/ecrans/importer-lignes.js"), { doublons } = await import("../app/js/ecrans/actif.js"), etat = await import("../app/js/etat.js");
const nu = (s) => String(s).replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f\s]+/g, " "), J = "2026-12-28"; let k = 0; const id = () => `n${k++}`;
const part = (nom, quantite, prix, o = {}) => ({ id: `a-${nom}`, classe: "action", nom, quantite, prix, prixAchat: null, valeur: null, cout: null, enveloppe: "cto", plateforme: "Courtier Exemple", maj: J, ...o }), lien = (i, q) => ({ source: "essai", id: i, compte: "c1", lu: J, vu: { quantite: q, prixAchat: null } });
const lue = (nom, quantite, prix, o = {}) => ({ nom, isin: null, symbole: null, quantite, prix, prixAchat: null, valeur: null, cout: null, devise: "EUR", ...o }), C = { enveloppe: "cto", plateforme: "Courtier Exemple" };

test("un document qui montre une ligne reliée : reconnue, pas ajoutée, pas changée", () => {
  const A = part("Société Neuf", 10, 5000, { lien: lien("x1", 10) }), F = { actifs: [structuredClone(A)] }, R = rapprocher([lue("Société Neuf", 9, 4800)], F.actifs, { ...C, date: "2026-12-20" });
  assert.deepEqual([R[0].etat, R[0].suivi, R[0].actif, R[0].change], ["connu", true, A.id, {}]); integrer(F, [{ ligne: R[0].ligne, actif: A.id, classe: "action" }], { jour: J, id }); assert.deepEqual(F.actifs, [A]);
});
test("un document plus récent que la ligne reliée la met à jour, et la lecture suivante reprend la suite", () => {
  const F = { actifs: [part("Société Neuf", 10, 5000, { maj: "2026-11-01", lien: lien("x1", 10) })] }, R = rapprocher([lue("Société Neuf", 12, 5200)], F.actifs, { ...C, date: J });
  assert.equal(R[0].suivi, undefined); integrer(F, [{ ligne: R[0].ligne, actif: F.actifs[0].id, classe: "action" }], { jour: J, id }); assert.equal(F.actifs[0].quantite, 12); assert.equal(F.actifs[0].lien.vu.quantite, 12);
  integrer(F, [{ ligne: lue("Société Neuf", 15, 5300, { lien: { source: "essai", id: "x1", compte: "c1" }, date: J }), actif: F.actifs[0].id, classe: "action" }], { jour: J, id }); assert.equal(F.actifs[0].quantite, 15, "le compte relié n'est pas bloqué par le document"); assert.equal(F.actifs.length, 1);
});
test("une quantité corrigée à la main sur une ligne reliée reste comme la personne l'a mise", () => {
  const F = { actifs: [part("Société Neuf", 11, 5000, { maj: "2026-11-01", lien: lien("x1", 10) })] }; integrer(F, [{ ligne: lue("Société Neuf", 10, 5300, { lien: { source: "essai", id: "x1", compte: "c1" }, date: J }), actif: F.actifs[0].id, classe: "action" }], { jour: J, id }); assert.equal(F.actifs[0].quantite, 11);
});
test("un placement suivi en montant, avec son histoire, reconnaît une ligne lue en parts : sa valeur suit, et il se relie", () => {
  const F = { actifs: [{ id: "m1", classe: "unites-de-compte", nom: "Fonds Alpha", quantite: null, prix: null, prixAchat: null, valeur: 100000, cout: 90000, enveloppe: "assurance-vie", plateforme: "Assureur A", maj: "2026-11-01", ops: [{ id: "o1", t: "achat", d: "2026-01-10", montant: 90000 }] }] }, L = { ...lue("Fonds Alpha", 1, 103000), enveloppe: "assurance-vie", plateforme: "Assureur A", lien: { source: "essai", id: "z1", compte: "c1" }, date: J };
  integrer(F, [{ ligne: L, actif: "m1", classe: "unites-de-compte", quoi: "gain" }], { jour: J, id }); assert.equal(F.actifs[0].lien.id, "z1"); assert.equal(F.actifs[0].valeur, 103000); assert.equal(F.actifs[0].quantite, null); assert.equal(F.actifs[0].ops.length, 1);
  const R = rapprocher([L], F.actifs, {}); assert.deepEqual([R[0].etat, R[0].actif, R[0].change], ["connu", "m1", {}], "elle n'est plus redemandée");
});
test("un montant relié suit sans question ; un versement que le compte annonce est noté, un vrai saut se demande", () => {
  const F = { actifs: [{ id: "m1", classe: "unites-de-compte", nom: "Fonds Alpha", quantite: null, prix: null, prixAchat: null, valeur: 1000000, cout: 900000, enveloppe: "assurance-vie", plateforme: "Assureur A", maj: "2026-12-20" }] }, L = (valeur, cout, date = J) => ({ ...lue("Fonds Alpha", null, null, { valeur, cout }), classe: "unites-de-compte", enveloppe: "assurance-vie", plateforme: "Assureur A", lien: { source: "essai", id: "z1", compte: "c1" }, date }), passe = (l) => { const r = rapprocher([l], F.actifs, {})[0]; if (!r.demander) integrer(F, [{ ligne: r.ligne, actif: r.actif, classe: r.classe }], { jour: J, id }); return r.demander; }, a = () => F.actifs[0], mis = () => (a().ops || []).filter((o) => o.t === "achat").reduce((n, o) => n + (o.montant || 0), 0);
  assert.equal(passe(L(1003000, 905000)), false, "un écart de frais n'est pas un versement"); assert.deepEqual([a().valeur, a().cout, a().lien.vu.cout], [1003000, 900000, 905000]); const avant = mis();
  assert.equal(passe(L(1008000, 905000)), false); assert.deepEqual([a().valeur, a().cout], [1008000, 900000], "la valeur suit, ce qui a été mis ne bouge pas");
  assert.equal(passe(L(1030000, 925000)), false); assert.equal(a().valeur, 1030000); assert.equal(mis() - avant, 920000, "le versement de 200 € s'ajoute à ce qui était déjà mis");
  assert.equal(passe(L(1040000, null)), false, "1 % de plus, sans rien savoir : la valeur suit"); assert.equal(passe(L(1500000, null)), true, "un saut de 44 % se demande"); assert.equal(a().valeur, 1040000);
});
test("l'aperçu le dit : déjà chez toi, je ne l'ajoute pas en double", async () => {
  await monde("simple", "patrimoine"); etat.maj((e) => { e.actifs = [part("Société Neuf", 10, 5000, { qui: e.personnes[0]?.id, lien: lien("x1", 10) })]; });
  Il.poserLignes({ ok: true, format: "essai", lignes: [lue("Société Neuf", 9, 4800, { classe: "action", ...C }), lue("Société Dix", 3, 2000, { classe: "action", ...C })], liquidites: null, total: null, verifie: null, sur: 1, avis: [], banque: null, devise: "EUR", date: J, monCap: true }, "releve.pdf");
  const t = nu(Il.apercuLignes()); assert.match(t, /1 est déjà chez toi : je ne l’ajoute pas en double/); assert.match(t, /mise à jour toute seule par ton compte relié/); assert.match(t, /Ajouter à mon patrimoine \(1\)/);
  faire("imp-lignes-ok"); assert.equal(E().actifs.length, 2); assert.equal(E().actifs[0].quantite, 10);
});
test("à la main : un nom écrit autrement ou le même nombre de parts fait demander ; deux lignes différentes, non", async () => {
  await monde("simple", "patrimoine"); const qui = E().personnes[0]?.id, L = [part("ETF Monde Exemple", 12.345, 9000, { qui, classe: "etf", lien: lien("x2", 12.345) }), part("Société Neuf", 10, 5000, { qui })], n = (o) => ({ id: "neuf", classe: "etf", nom: "", quantite: null, prix: null, prixAchat: null, valeur: null, cout: null, enveloppe: "cto", plateforme: "", qui, ...o });
  assert.match(doublons(n({ nom: "Monde Exemple UCITS Acc", quantite: 5, prix: 9000 }), L)[0] || "", /ETF Monde Exemple.*se met à jour toute seule.*en plus \?/); assert.match(doublons(n({ nom: "Tracker planète", quantite: 12.345, prix: 9000 }), L)[0] || "", /ETF Monde Exemple/);
  assert.deepEqual(doublons(n({ nom: "ETF Europe Exemple Petites", quantite: 5, prix: 9000 }), L).length ? doublons(n({ nom: "ETF Europe Exemple Petites", quantite: 5, prix: 9000 }), L) : [], []); assert.deepEqual(doublons(n({ classe: "action", nom: "Société Dix", quantite: 10, prix: 700 }), L), [], "un nombre rond de parts ne prouve rien"); assert.deepEqual(doublons(n({ nom: "Monde Exemple UCITS Acc", quantite: 5, prix: 9000, enveloppe: "pea" }), L), [], "le même titre dans un autre compte est une autre ligne");
});
test("fin", () => { nav.feuilles = []; nav.pile = []; });
