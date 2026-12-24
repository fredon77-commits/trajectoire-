// Ce qui faussait ou perdait une donnée, et le même périmètre partout : total, courbe, pourcentages. Montants et noms inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { positions, periode, serieCours, bouclier } from "../app/js/calculs/performance.js";
import { ajouterOp, etatDe, modifierLigne, suivre, prixLoin, jourDe } from "../app/js/calculs/mouvements.js";
import { synthese, destination, cocherLigne, photographier } from "../app/js/calculs/patrimoine.js";
import { constats } from "../app/js/calculs/constats.js";
import { partCapital } from "../app/js/calculs/fiche.js";
import { moisVide, moisSuivant, planRepris, bilan } from "../app/js/calculs/budget.js";

const NOW = new Date(2026, 11, 24, 15).getTime(), JOUR = "2026-12-24", o = { jour: JOUR }; // un jeudi
const etf = (x = {}) => ({ id: "a", classe: "etf", nom: "ETF Monde", quantite: 10, prix: 11000, prixAchat: 8000, depuis: "2024-05-02", maj: JOUR, enveloppe: "pea", plateforme: "Courtier A", ...x });
const E = (...actifs) => ({ personnes: [{ id: "p1" }], actifs }), pos = (...a) => positions(E(...a)), biens = (...a) => positions(E(...a), { vue: "biens" }), per = (L, c, t = NOW) => periode(L, c, t), rond = (x) => Math.round(x * 100) / 100;
const suite = (a, L) => L.reduce((x, op) => { const r = ajouterOp(x, op, o); assert.ok(r.ok, r.erreur); return r.a; }, a), cc = (v = 520000) => ({ id: "cc", classe: "compte-courant", nom: "Compte courant", valeur: v, maj: JOUR });

test("compte courant, espèces et néobanque ne sont pas des placements, les espèces d'un courtier si", () => {
  const A = [etf(), cc(), { id: "es", classe: "especes", nom: "Espèces", valeur: 1000 }, { id: "nb", classe: "neobanque", nom: "Compte de poche", valeur: 2000 }, { id: "et", classe: "especes-titres", nom: "Espèces en attente", enveloppe: "pea", plateforme: "Courtier A", valeur: 3000 }], ids = (vue) => positions(E(...A), { vue }).map((p) => p.id).join();
  assert.equal(ids("tout"), "a,et"); assert.equal(ids("sans-crypto"), "a,et"); assert.equal(ids("biens"), "a,cc,es,nb,et"); const s = synthese(A); assert.equal(s.financier, 113000); assert.equal(s.net, 636000);
});
test("la courbe finit sur le total affiché, même avec un compte courant ou une ligne sans cours", () => {
  const a = etf({ suivi: [["2026-11-20", 10000], [JOUR, 11000]] }), muette = etf({ id: "m", nom: "Fonds B", quantite: 5, prix: 2000, prixAchat: 1500, maj: "2026-06-01", depuis: "2024-01-01" }), voiture = { id: "v", classe: "vehicule", nom: "Voiture", valeur: 700000, maj: "2026-10-01" }, L = biens(a, cc(), muette, voiture), T = L.reduce((t, p) => t + p.valeur, 0);
  for (const c of ["1m", "achat"]) { const r = per(L, c); assert.ok(r.serie.length > 1, c); assert.equal(r.serie.at(-1).v, T, c); assert.equal(r.serie.at(-1).g, r.g, c); }
  const r = per(L, "1m"); assert.equal(r.g, 10000); assert.equal(r.serie[0].v, T - 10000, "une ligne sans cours ne fait pas une fausse marche");
});
test("« aujourd'hui » seulement si le prix de départ est de la veille ouvrée", () => {
  const de = (d, t = NOW, x = {}) => per(pos(etf({ maj: jourDe(t), suivi: [[d, 10000], [jourDe(t), 11000]], ...x })), "1j", t); let r = de("2026-12-23"); assert.deepEqual([r.g, r.depuis, r.complet, r.raison], [10000, "2026-12-23", true, null]); r = de("2026-12-21"); assert.deepEqual([r.g, r.depuis, r.complet, r.raison], [10000, "2026-12-21", false, "cours"]);
  const lundi = new Date(2026, 11, 21, 15).getTime(); r = de("2026-12-18", lundi); assert.equal(r.complet, true, "vendredi, puis lundi : un seul jour de bourse"); r = de("2026-12-18", lundi, { classe: "bitcoin", enveloppe: "crypto" }); assert.deepEqual([r.complet, r.depuis], [false, "2026-12-18"], "une crypto cote aussi le week-end");
});
test("un même gain n'a qu'un pourcentage : 5 ans, 10 ans et depuis l'achat", () => {
  const a = suite(etf({ depuis: "2025-01-10" }), [{ id: "1", d: "2026-03-01", t: "vente", q: 4, prix: 10000 }, { id: "2", d: "2026-06-01", t: "achat", q: 4, prix: 10500 }]), L = pos(a), achat = per(L, "achat"); assert.equal(rond(achat.p), rond(L[0].totalPct)); for (const c of ["5a", "10a"]) { const r = per(L, c); assert.equal(r.g, achat.g, c); assert.equal(r.p, achat.p, c); }
});
test("le prix d'une part a sa propre variation, pas le gain de la personne", () => {
  const a = suite(etf({ suivi: [["2025-12-20", 5000], [JOUR, 6000]], prix: 6000 }), [{ id: "1", d: "2026-11-01", t: "achat", q: 90, prix: 5900 }]), [p] = pos(a), s = serieCours(p, "1a", NOW); assert.equal(s.g, 1000); assert.equal(s.p, 20); assert.notEqual(rond(per([p], "1a").p), 20); assert.equal(serieCours(p, "1j", NOW).g, null);
});
test("bouclier : ce qui est échangé n'est pas revenu, et chaque ligne dit ce qu'il reste", () => {
  const b = suite({ id: "b", classe: "bitcoin", nom: "Bitcoin", quantite: 0.04, prix: 5000000, prixAchat: 2500000, depuis: "2025-06-01", maj: JOUR }, [{ id: "1", d: "2026-12-01", t: "vente", q: 0.004, prix: 5000000, contre: "echange" }, { id: "2", d: "2026-12-02", t: "vente", q: 0.002, prix: 5000000 }]), e = suite({ id: "e", classe: "ethereum", nom: "Ethereum", quantite: null, prix: 200000, prixAchat: null, valeur: null }, [{ id: "3", d: "2026-12-01", t: "achat", q: 0.1, prix: 200000, contre: "echange" }]), r = bouclier(pos(b, e));
  assert.deepEqual([r.mise, r.recupere, r.part, r.reste, r.surplus], [100000, 10000, 10, 90000, 0]); assert.deepEqual(r.lignes.map((x) => x.p.id), ["b"]); const t = bouclier(pos(etf(), { id: "per", classe: "per", nom: "PER", valeur: 5000, cout: 4000 })); assert.equal(t.mise, 80000, "un contrat sans parts ne fausse pas le total"); assert.equal(per(pos(b, e), "achat").base, 100000, "l'argent échangé n'est pas compté deux fois");
});
test("vendre puis racheter le même jour garde l'ordre noté", () => {
  const a = suite(etf({ prixAchat: 10000 }), [{ id: "1", d: "2026-05-04", t: "vente", q: 10, prix: 15000 }, { id: "2", d: "2026-05-04", t: "achat", q: 10, prix: 16000 }]), e = etatDe(a); assert.equal(e.encaisse, 50000); assert.equal(e.pru, 16000); const b = etatDe({ ...etf({ quantite: null, prixAchat: null, depuis: null }), ops: [{ id: "v", d: "2026-05-04", t: "vente", q: 5, prix: 12000 }, { id: "a", d: "2026-05-04", t: "achat", q: 10, prix: 10000 }] }); assert.equal(b.q, 5); assert.equal(b.encaisse, 10000);
});
test("un prix très loin ne touche ni la ligne ni la courbe", () => {
  const a = etf({ maj: "2026-12-20" }); assert.equal(prixLoin(a, 5000, JOUR), true); assert.equal(prixLoin(a, 10500, JOUR), false); const r = ajouterOp(a, { id: "1", d: JOUR, t: "vente", q: 1, prix: 5000 }, o).a; assert.equal(r.prix, 11000); assert.equal(r.maj, "2026-12-20"); assert.ok(!pos(r)[0].points.some(([, v]) => v === 5000));
});
test("« Modifier » demande si l'argent est sorti, au lieu de compter une perte", () => {
  const a = { id: "s", classe: "scpi", nom: "SCPI A", valeur: 300000, cout: 300000, maj: "2026-11-01" }, b = { ...a, valeur: 120000 }; assert.deepEqual(modifierLigne(a, b, { jour: JOUR }), { ok: false, demander: true, dif: -180000 });
  const r = modifierLigne(a, b, { quoi: "versement", idOp: "x", jour: JOUR }); assert.ok(r.ok); assert.equal(etatDe(r.a).total, 0); const p = modifierLigne(a, b, { quoi: "gain", idOp: "x", jour: JOUR }); assert.equal(etatDe(p.a).latent, -180000); assert.ok(modifierLigne(a, { ...a, nom: "SCPI B" }, { jour: JOUR }).ok, "changer le nom ne demande rien");
});
test("un livret suivi tout seul garde le jour où la personne a écrit son montant", () => { const l = { id: "l", classe: "livret-a", nom: "Livret A", valeur: 100000, maj: "2026-12-01" }; photographier([l], JOUR); assert.equal(l.vu || l.maj, "2026-12-01"); assert.ok(suivre(l, JOUR)); });
test("une mensualité rembourse d'abord les intérêts", () => { assert.deepEqual(partCapital(10000000, 60000, 3), { interets: 25000, capital: 35000, reste: 9965000 }); assert.equal(partCapital(10000000, 60000, null), null); assert.equal(partCapital(20000, 60000, 3).reste, 0); });
test("le plan d'épargne se reporte : lignes, montants, reste non placé", () => {
  const plan = { valide: true, montant: 60000, rythme: "chaque", lignes: [{ id: "l1", nom: "ETF Monde", poche: "monde", enveloppe: "pea", plateforme: "Courtier A", montant: 40000, fait: true, actif: "a", pris: { id: "cc", montant: 40000 } }, { id: "l2", nom: "Livret A", poche: "livret", enveloppe: "livret", montant: 20000, fait: false }] }, m = { ...moisVide("2026-12"), genere: "x", plan }, s = moisSuivant(m, "2027-01"), p = s.plan;
  assert.deepEqual(p.lignes.map((l) => [l.nom, l.montant, l.fait, l.plateforme || ""]), [["ETF Monde", 40000, false, "Courtier A"], ["Livret A", 20000, false, ""]]); assert.ok(p.lignes.every((l) => !l.pris && l.id.endsWith("2027-01"))); assert.equal(p.restait.montant, 20000); assert.deepEqual([p.dernier.faits, p.dernier.sur, p.dernier.place], [1, 2, 40000]); assert.equal(plan.lignes[0].fait, true, "décembre ne change pas");
  assert.equal(planRepris({ "2026-12": m }, "2027-02").lignes.length, 2, "même s'il n'est pas juste avant"); assert.equal(moisSuivant({ ...m, plan: null }, "2027-01").plan ?? null, null);
});
test("de l'argent repris sur l'épargne n'est pas un salaire : le conseil ne bouge pas", () => {
  const m = { ...moisVide("2026-12"), genere: "x", matelas: 0, comptes: [{ id: "m1", nom: "Compte", personne: "p1", solde: 100000 }], revenus: [{ id: "s", nom: "Salaire", montant: 200000, etat: "inclus", compte: "m1" }] }, P = { personnes: [{ id: "p1" }] }, a = bilan(m, P), b = bilan({ ...m, revenus: [...m.revenus, { id: "r", nom: "Retrait Livret A", montant: 30000, etat: "passe", compte: "m1", unefois: true, repris: true }] }, P); assert.equal(b.finApres - a.finApres, 30000); assert.equal(b.resteAPlacer, a.resteAPlacer);
});
test("un support du plan chez un autre courtier : on demande, on ne range pas en silence", () => {
  const A = [etf()], l = { nom: "ETF Monde", poche: "monde", enveloppe: "pea", plateforme: "Courtier B", montant: 10000 }; assert.equal(destination(l, A, {}).cible, null); assert.equal(destination(l, A, {}).demander, true); assert.equal(destination({ ...l, plateforme: "courtier a" }, A, {}).cible, "a"); assert.equal(destination({ ...l, plateforme: "" }, A, {}).cible, "a"); assert.equal(destination(l, A, { "etf-monde": "a" }).cible, null, "un ancien choix, fait pour un autre courtier");
  const e = { actifs: A, majAuto: true, cibles: {} }, m = { versements: [] }, x = { ...l, id: "l1" }; cocherLigne(e, m, x, { cible: "a", id: () => "n", jour: JOUR }); assert.equal(destination(l, e.actifs, e.cibles).cible, "a", "une fois répondu, on ne redemande pas"); cocherLigne(e, m, x, { id: () => "n", jour: JOUR }); assert.equal(etatDe(e.actifs[0]).q, 10); assert.equal(destination(l, e.actifs, e.cibles).cible, null);
});
test("conseils : bon bouton, bon arrondi, prix inconnu et contrat compté deux fois", () => {
  const c = (...a) => constats({ personnes: [{ id: "p1" }], actifs: a }, { jour: JOUR, tous: true }), r = (L, x) => L.find((y) => y.regle === x); assert.equal(r(c(etf({ prixAchat: null })), "achat-manquant").action.a, "actif-achat"); assert.match(r(c(etf({ maj: "2026-09-25" })), "prix-anciens").texte, /3 mois/); assert.match(r(c(etf({ prix: null, prixAchat: null, maj: null })), "prix-inconnu").texte, /ne compte pas dans ton total/);
  const g = { id: "g", classe: "pea", nom: "PEA", enveloppe: "pea", plateforme: "Courtier A", valeur: 500000, cout: 400000, maj: JOUR }; assert.deepEqual(r(c(g, etf()), "compte-double").sur, ["g", "a"]); assert.equal(r(c(g, etf({ plateforme: "Courtier B" })), "compte-double"), undefined); assert.equal(r(c(g, { id: "es", classe: "especes-titres", nom: "Espèces", enveloppe: "pea", plateforme: "Courtier A", valeur: 100 }), "compte-double"), undefined);
});
