// Le patrimoine réduit à l'essentiel : un seul chiffre, une courbe, une liste, des fiches justes, un plan aux montants fixes. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { E, M, CLE, monde, propres } from "./pepite-aide.js";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.requestIdleCallback ??= (f) => setTimeout(f, 0);
const { faire, nav } = await import("../app/js/ui.js"), Etat = await import("../app/js/etat.js"), Budget = await import("../app/js/calculs/budget.js"), { possede } = await import("../app/js/calculs/possede.js"), { simuler } = await import("../app/js/calculs/effets.js");
const { etatDe, ajouterOp, changerValeur } = await import("../app/js/calculs/mouvements.js"), { positions, periode, apports } = await import("../app/js/calculs/performance.js"), { resteProbable, finCredit, tauxDe } = await import("../app/js/calculs/fiche.js"), { chargesEnDouble } = await import("../app/js/calculs/repartition.js");
const Page = await import("../app/js/ecrans/patrimoine.js"), Periodes = await import("../app/js/ecrans/periodes.js"), Plan = await import("../app/js/ecrans/plan.js"), Simuler = await import("../app/js/ecrans/simuler.js"), Fiche = await import("../app/js/ecrans/actif.js"), { trajet } = await import("../app/js/ecrans/graphes.js");
const AN = +CLE.slice(0, 4), JOUR = Etat.auj(), eu = (x) => Math.round(x * 100), nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), page = () => { nav.page = "patrimoine"; return nu(Page.patrimoine()); };
const case_ = (v) => ({ value: String(v), closest: () => ({ classList: { toggle() {}, add() {}, remove() {} }, querySelector: () => null }) });
const ilya = (mois, j = 0) => { const d = new Date(`${JOUR}T12:00`); d.setMonth(d.getMonth() - mois); d.setDate(d.getDate() - j); return Etat.auj(d); };
// Un foyer simple : un compte du mois à solde connu, sans rien d'autre qui bouge.
const foyer = (actifs, o = {}) => { monde("riche"); const e = E(), m = M(); Object.assign(m, { charges: [], depenses: [], revenus: [], versements: [], plan: null }); m.comptes = o.comptes || [{ id: "cc", personne: "p1", nom: "Compte courant", solde: o.solde ?? eu(1000) }]; e.actifs = actifs; e.histo = []; e.contrats = []; nav.feuilles = []; nav.pile = []; nav.p = {}; return e; };
let n = 0; const geste = (g) => { const e = E(), s = simuler(e, g, { jour: JOUR, id: () => `t${++n}` }); assert.ok(s.ok, JSON.stringify([s.manque, s.refus])); return s.appliquer(e); }, net = () => possede(E(), { jour: JOUR }).net;

// --- le grand chiffre ------------------------------------------------------------------------------------------------
test("un seul chiffre : biens et comptes du mois, moins crédits, avec la phrase qui l’explique", () => {
  foyer([{ id: "r", classe: "residence", nom: "Maison", valeur: eu(240000) }, { id: "k", classe: "credit-immo", nom: "Crédit", valeur: eu(91000), taux: 2 }], { solde: eu(6300) });
  assert.equal(net(), eu(155300)); assert.equal(Etat.avoir().net, eu(155300)); const t = page(); assert.match(t, /Ce que je possède vraiment/); assert.match(t, /246 300 € de biens et de comptes, moins 91 000 € de crédits/);
  assert.equal(Etat.noterPatrimoine().net, eu(155300), "la photo du jour, le même chiffre");
});
test("le compte courant noté des deux côtés n’est jamais compté deux fois, et les deux montants restent d’accord", () => {
  foyer([{ id: "c", classe: "compte-courant", nom: "Compte courant", valeur: eu(1000) }, { id: "l", classe: "livret-a", nom: "Livret A", valeur: eu(5000) }]); assert.equal(net(), eu(6000));
  Etat.maj(() => { M().comptes[0].solde = eu(800); }); assert.equal(E().actifs[0].valeur, eu(800), "le mois change, la ligne suit"); assert.equal(net(), eu(5800));
  Etat.maj((e) => { e.actifs[0].valeur = eu(650); }); assert.equal(M().comptes[0].solde, eu(650), "la ligne change, le mois suit"); assert.equal(net(), eu(5650));
});
test("deux comptes possibles : une question, et rien n’est compté en double en attendant", () => {
  foyer([{ id: "x", classe: "compte-courant", nom: "Mon autre compte", valeur: eu(300) }], { comptes: [{ id: "a", personne: "p1", nom: "Banque A", solde: eu(100) }, { id: "b", personne: "p1", nom: "Banque B", solde: eu(200) }] });
  assert.equal(net(), eu(300)); assert.match(page(), /c’est un des comptes de ton mois \? En attendant, je ne le compte pas/); faire("pat-lier", { v: "x", o: "autre" }); assert.equal(net(), eu(600)); assert.doesNotMatch(page(), /En attendant, je ne le compte pas/);
  faire("pat-lier", { v: "x", o: "b" }); assert.equal(net(), eu(300));
});
test("le même net partout : page, Actualiser", async () => {
  const e = foyer([{ id: "l", classe: "livret-a", nom: "Livret A", valeur: eu(5000), maj: JOUR }]); e.parcours = "patrimoine"; assert.match(Page.patrimoine(), new RegExp(`data-n="${eu(6000)}"`)); assert.match(Page.actualiser(), new RegExp(`data-n="${eu(6000)}"`));
});
test("une montre à 9 500 € vendue 8 800 € : le net baisse de 700 €, pas de 9 500 €", () => {
  for (const dedans of [false, true]) {
    foyer([{ id: "m", classe: "montre", nom: "Montre", valeur: eu(9500), cout: eu(7000), maj: ilya(3) }, ...(dedans ? [{ id: "c", classe: "compte-courant", nom: "Compte courant", valeur: eu(1000) }] : [])]); const avant = net(); assert.equal(avant, eu(10500));
    geste({ type: "vente", actif: "m", montant: eu(8800), date: JOUR, argent: dedans ? "c" : "cc" }); assert.equal(net() - avant, -eu(700), dedans ? "compte aussi noté dans le patrimoine" : "compte du mois"); assert.equal(E().actifs[0].valeur, 0);
  }
});

// --- la courbe -------------------------------------------------------------------------------------------------------
test("les périodes : toutes là dès qu’il y a une courbe, aucune sans courbe", () => {
  const e = (depuis) => foyer([{ id: "t", classe: "etf", nom: "ETF Monde", quantite: 10, prix: 5500, prixAchat: 5000, depuis, enveloppe: "pea", maj: JOUR, suivi: [[depuis, 5000], ...(depuis < ilya(12) ? [[ilya(12, 1), 5200]] : []), ...(depuis < ilya(1) ? [[ilya(1, 1), 5400]] : []), [JOUR, 5500]] }]);
  e(ilya(0, 6)); assert.deepEqual(Periodes.periodesVues(Periodes.lignes("biens", "tous")), ["achat"]); assert.doesNotMatch(Page.patrimoine(), /class="periodes"/);
  e(ilya(20)); assert.deepEqual(Periodes.periodesVues(Periodes.lignes("biens", "tous")), ["1m", "1a", "achat"]);
  E().histo = [ilya(20), ilya(12, 1), ilya(1, 1), ilya(0, 1)].map((d, i) => ({ d, brut: eu(500 + 10 * i), net: eu(500 + 10 * i), comptes: eu(1000) })); const t = page(); assert.match(t, /1 jour 1 semaine 1 mois 6 mois 1 an 5 ans 10 ans Depuis le début/, "toutes les périodes, tout de suite"); assert.doesNotMatch(t, /7 J|Janv|Je n’ai pas ton total/);
});
test("sans historique : pas de courbe, une phrase simple", () => {
  foyer([{ id: "m", classe: "montre", nom: "Montre", valeur: eu(900), maj: JOUR }]); const t = Page.patrimoine(); assert.doesNotMatch(t, /class="trajet/); assert.match(nu(t), /Pas encore de courbe\. Elle se dessine au fil de tes mises à jour/);
});
test("une baisse de 1,5 % reste une petite baisse à l’écran", () => {
  const haut = (S, o) => { const Y = [...trajet(S, o).match(/d="([^"]+)" class="t-trait"/)[1].matchAll(/[ML][\d.-]+ ([\d.-]+)/g)].map((x) => +x[1]); return Math.max(...Y) - Math.min(...Y); }, S = [{ t: 0, v: 100000 }, { t: 5e8, v: 99500 }, { t: 9e8, v: 98500 }], forte = [{ t: 0, v: 100000 }, { t: 9e8, v: 60000 }];
  assert.ok(haut(S, { haut: 150 }) < haut(forte, { haut: 150 }) * 0.25, `${haut(S, { haut: 150 })} contre ${haut(forte, { haut: 150 })}`);
});
test("un retrait, un versement ou une vente ne se lit ni comme une perte ni comme un gain", () => {
  const D = ilya(0, 10), f = foyer([{ id: "v", classe: "assurance-vie", nom: "Assurance vie", valeur: eu(20000), cout: eu(20000), depuis: ilya(30), maj: ilya(1, 3), suivi: [[ilya(30), eu(20000)], [ilya(1, 3), eu(20000)]] }]);
  geste({ type: "vente", actif: "v", montant: eu(5000), date: D, argent: "cc" }); Etat.maj(() => Etat.noterPatrimoine()); const L = Periodes.lignes("biens", "tous"), r = periode(L, "1m"); assert.equal(r.g, 0); assert.ok(r.serie.every((x) => x.g === 0), "la courbe du gain ne bouge pas"); assert.deepEqual(apports(L, r.depuis), { ajoute: 0, retire: eu(5000) });
  assert.equal(net(), eu(21000)); E().histo.unshift({ d: ilya(1, 1), brut: eu(20000), net: eu(20000), comptes: eu(1000) }); faire("pat-periode", { v: "1m" }); assert.match(page(), /Le même total en 1 mois/);
});
test("le gain affiché est le dernier point de la courbe, et une maison réévaluée ne fait pas de falaise", () => {
  foyer([{ id: "r", classe: "residence", nom: "Maison", valeur: eu(200000), cout: eu(100000), depuis: `${AN - 10}-01-15`, maj: ilya(1) }, { id: "p", classe: "parking", nom: "Garage", valeur: eu(10000), cout: eu(10000), depuis: `${AN - 5}-01-15`, maj: ilya(1) }]);
  const r = periode(Periodes.lignes("biens", "tous"), "achat"); assert.equal(r.g, eu(100000)); assert.equal(r.serie.at(-1).g, r.g); const milieu = r.serie.find((x) => new Date(x.t).getFullYear() === AN - 5); assert.ok(milieu.g > eu(35000) && milieu.g < eu(65000), `à mi-chemin : ${milieu.g}`);
});

// --- la liste ---------------------------------------------------------------------------------------------------------
test("peu de lignes : une seule liste, par famille, dont les totaux font le grand chiffre", () => {
  foyer([{ id: "l", classe: "livret-a", nom: "Livret A", valeur: eu(5000) }, { id: "e", classe: "etf", nom: "ETF Monde", quantite: 10, prix: eu(500), prixAchat: eu(400), enveloppe: "pea", plateforme: "Courtier A" }, { id: "g", classe: "etf", nom: "ETF Europe", quantite: 5, prix: eu(200), prixAchat: eu(200), enveloppe: "pea", plateforme: "Courtier A" }, { id: "r", classe: "residence", nom: "Maison", valeur: eu(200000) }, { id: "k", classe: "credit-immo", nom: "Crédit maison", valeur: eu(90000), taux: 2 }]);
  const t = Page.patrimoine(), F = [...t.matchAll(/class="r-titre"><b>([^<]+)<\/b><b>([^<]+)</g)].map((x) => [x[1], propres(x[2])]); assert.deepEqual(F, [["Comptes et épargne", "6 000 €"], ["Placements", "6 000 €"], ["Immobilier", "200 000 €"], ["Crédits et dettes", "−90 000 €"]]);
  assert.equal(net(), eu(6000 + 6000 + 200000 - 90000)); assert.match(nu(t), /PEA Courtier A 6 000 €/, "l’enveloppe et son total"); for (const id of ["l", "e", "g", "r", "k"]) assert.match(t, new RegExp(`data-a="actif" data-v="${id}"`), `${id} ouvre sa fiche`);
  assert.doesNotMatch(nu(t), /Où est l’argent|Portefeuilles|Météo|Bouclier|Sans crypto|Rééquilibrer|Mes frais|répartition/i); for (const a of ["ajouter", "actualiser"]) assert.match(t, new RegExp(`data-(?:a|v)="(?:actif-)?${a}"`));
});
test("deux lignes du même nom se distinguent toujours", () => {
  foyer([{ id: "a", classe: "livret-a", nom: "Livret A", plateforme: "Banque A", valeur: eu(100) }, { id: "b", classe: "livret-a", nom: "Livret A", plateforme: "Banque B", valeur: eu(100) }, { id: "c", classe: "montre", nom: "Montre", valeur: eu(100) }, { id: "d", classe: "montre", nom: "Montre", valeur: eu(100) }]);
  const L = [...Page.patrimoine().matchAll(/<button class="actif"[^>]*>(.*?)<\/button>/gs)].map((x) => nu(x[1])).filter((x) => /Livret|Montre/.test(x)); assert.equal(L.length, 4); assert.equal(new Set(L).size, 4, L.join(" | "));
});
test("un patrimoine vide invite à commencer, sans chiffre inventé", () => { foyer([]); const t = page(); assert.match(t, /Ton patrimoine commence ici/); assert.doesNotMatch(t, /NaN|undefined|null/); });

// --- Actualiser --------------------------------------------------------------------------------------------------------
test("Actualiser : la plateforme, l’ancien montant, et un seul prix pour deux Bitcoin", () => {
  foyer([{ id: "b1", classe: "bitcoin", nom: "Bitcoin", plateforme: "Plateforme A", quantite: 0.1, prix: eu(50000), prixAchat: eu(30000), maj: ilya(3) }, { id: "b2", classe: "bitcoin", nom: "Bitcoin", plateforme: "Plateforme B", quantite: 0.2, prix: eu(50000), prixAchat: eu(40000), maj: ilya(3) }]);
  const t = Page.actualiser(); assert.equal([...t.matchAll(/data-i="act-valeur"/g)].length, 1); assert.match(nu(t), /Bitcoin Plateforme A et Plateforme B Avant : 50 000 € l’unité, vu il y a 3 mois/);
  faire("act-valeur", { v: "b1" }, case_("60000")); faire("act-ok", {}, { closest: () => null }); assert.deepEqual(E().actifs.map((a) => a.prix), [eu(60000), eu(60000)]); assert.equal(net(), eu(1000 + 18000));
});
test("Actualiser propose le nouveau reste dû, et ne change rien tant qu’on n’a pas répondu", () => {
  const credit = (o) => foyer([{ id: "k", classe: "credit-immo", nom: "Crédit maison", valeur: eu(100000), mensualite: eu(1000), maj: ilya(2), ...o }]);
  credit({ taux: 3 }); const reste = 100000 - 750; const deux = reste - (1000 - reste * 0.0025); const r = resteProbable(E().actifs[0], JOUR); assert.equal(r.mois, 2); assert.ok(Math.abs(r.reste - eu(deux)) <= 2, `${r.reste} contre ${eu(deux)}`); assert.equal(r.auPlus, false);
  assert.match(nu(Page.actualiser()), /2 mensualités sont passées\. Il devrait rester 98 498,13 €/); faire("act-ok", {}, { closest: () => null }); assert.equal(E().actifs[0].valeur, eu(100000), "jamais en silence");
  faire("act-reste", { v: "k", o: String(r.reste) }); faire("act-ok", {}, { closest: () => null }); assert.equal(E().actifs[0].valeur, r.reste); assert.equal(resteProbable(E().actifs[0], JOUR), null, "la question ne revient pas tout de suite");
  credit({}); assert.equal(resteProbable(E().actifs[0], JOUR).auPlus, true); assert.match(nu(Page.actualiser()), /Sans le taux, je sais seulement que tu as remboursé au plus 2 000 €\. Il resterait au moins 98 000 €/);
});

// --- les fiches ---------------------------------------------------------------------------------------------------------
test("2 hectares vendus sur 18 : le montant reçu, la valeur de ce qui reste, et un seul gain", () => {
  foyer([{ id: "t", classe: "terrain", nom: "Terres, 18 hectares", valeur: eu(126000), cout: eu(90000), depuis: `${AN - 9}-03-01`, maj: ilya(4) }]); const avant = net();
  geste({ type: "vente", actif: "t", montant: eu(14000), reste: eu(112000), date: JOUR, argent: "cc" }); const e = etatDe(E().actifs[0]); assert.equal(e.valeur, eu(112000)); assert.equal(e.cout, eu(80000), "les hectares gardés, à leur prix d’achat"); assert.equal(e.encaisse, eu(4000)); assert.equal(net(), avant, "vendu à sa valeur : rien ne change au total");
  foyer([{ id: "t", classe: "terrain", nom: "Terres", valeur: eu(126000), cout: eu(90000), depuis: `${AN - 9}-03-01`, maj: ilya(4) }]); faire("mouvement", { v: "t", t: "vente" }); assert.match(nu(nav.feuilles.at(-1).vue()), /En entier J’en ai vendu une partie/); faire("mv-part", { o: "partie" }); assert.match(nu(nav.feuilles.at(-1).vue()), /Combien as-tu reçu \?.*Ce qui te reste vaut/);
});
test("un prêt de famille sans taux s’enregistre, et vaut 0 %", () => {
  assert.equal(tauxDe(null, { classe: "pret-familial" }), 0); assert.equal(tauxDe(undefined, { classe: "credit-immo" }), null, "un taux de banque manquant ne devient pas zéro"); const f = finCredit(eu(4000), eu(200), tauxDe(null, { classe: "pret-familial" })); assert.equal(f.mois, 20); assert.equal(f.interets, 0);
  const src = readdirSync(new URL("../app/js/ecrans/", import.meta.url)).map((x) => readFileSync(new URL(`../app/js/ecrans/${x}`, import.meta.url), "utf8")).join("\n"); assert.doesNotMatch(src, /non\([^;]*Il manque le taux/, "aucun écran ne bloque pour un taux vide");
});
test("assurance vie : 85 000 € dont 70 000 versés, retrait de 5 000 : 882,35 € de gain, partout", () => {
  const e = foyer([{ id: "v", classe: "assurance-vie", nom: "Assurance vie", plateforme: "Assureur A", valeur: eu(85000), cout: eu(70000), depuis: `${AN - 10}-01-10`, maj: ilya(1) }]); e.contrats = [{ id: "k", enveloppe: "assurance-vie", plateforme: "Assureur A", qui: "p1", ouverture: `${AN - 10}-01-10`, verse: eu(70000) }];
  const avant = net(), s = simuler(e, { type: "vente", actif: "v", montant: eu(5000), date: JOUR, argent: "cc" }, { jour: JOUR, id: () => `t${++n}` }); assert.match(propres(JSON.stringify([s.impot, s.lignes])), /882,35 €|88235/);
  s.appliquer(e); const x = etatDe(e.actifs[0]); assert.equal(x.encaisse, 88235); assert.equal(x.cout, eu(70000) - (eu(5000) - 88235)); assert.equal(e.contrats[0].verse, x.cout, "le contrat et la ligne disent la même somme versée"); assert.equal(e.contrats[0].retraits[0].gain, 88235); assert.equal(x.valeur, eu(80000)); assert.equal(x.latent + x.encaisse, eu(15000), "aucun gain perdu ni inventé"); assert.equal(net(), avant - 21794, "l’assureur garde 24,7 % du gain au passage");
  nav.p = { v: "v" }; const t = nu(Fiche.actif()); assert.match(t, /Gain déjà encaissé \+882,35 €/); assert.match(t, /Ce que j’ai versé 65 882,35 €/); assert.doesNotMatch(t, /Ce que ça m’a coûté|Acheté le/); assert.doesNotMatch(t, /65 000 €/);
});
test("corriger 180 000 en 90 000 réécrit l’historique, une vraie nouvelle valeur se lit comme une perte", () => {
  const appart = () => { const e = foyer([{ id: "r", classe: "residence", nom: "Maison", valeur: eu(180000), maj: ilya(3), depuis: ilya(14), suivi: [[ilya(14), eu(180000)], [ilya(3), eu(180000)]] }]); e.histo = [{ d: ilya(3), net: eu(181000), brut: eu(181000) }, { d: ilya(1), net: eu(181000), brut: eu(181000) }]; return e; };
  let e = appart(); faire("act-valeur", { v: "r" }, case_("90000")); assert.match(nu(Page.actualiser()), /C’est sa nouvelle valeur Je corrige une erreur/); faire("act-ok", {}, { closest: () => null }); assert.equal(e.actifs[0].valeur, eu(180000), "sans réponse, rien ne part"); faire("act-ou", { v: "r", o: "erreur" }); faire("act-ok", {}, { closest: () => null });
  e = E(); assert.equal(e.actifs[0].valeur, eu(90000)); assert.equal(net(), eu(91000)); const r = periode(positions(e, { vue: "biens" }), "1a"); assert.ok(r.g === null || r.g === 0, `aucune perte : ${r.g}`); assert.ok(e.histo.every((h) => h.net <= eu(91000)), JSON.stringify(e.histo));
  e = appart(); geste({ type: "prix", actif: "r", prix: eu(90000), date: JOUR }); assert.equal(periode(positions(E(), { vue: "biens" }), "1a").g, -eu(90000));
});

// --- le plan --------------------------------------------------------------------------------------------------------------
const planDe = (o = {}) => ({ montant: eu(350), valide: true, rythme: "mois", lignes: [{ id: "l1", nom: "Livret A", enveloppe: "livret", classe: "livret-a", plateforme: "Ma banque", montant: eu(300), fait: false }, { id: "l2", nom: "ETF Monde", enveloppe: "pea", classe: "etf", plateforme: "", montant: eu(50), fait: false }], ...o });
test("la panne rejouée : 350 € validés, une case cochée, mois suivant : 350 €, mêmes lignes, cases vides", () => {
  for (const o of [{}, { rythme: "deux", mensuel: eu(1007) }, { rythme: undefined, mensuel: eu(1007) }]) {
    monde("riche"); E().majAuto = true; M().plan = planDe(o); faire("plan-cocher", { v: "l1" }, { closest: () => null, getBoundingClientRect: () => ({}) }); assert.equal(M().plan.lignes[0].fait, true); assert.equal(E().actifs[0].valeur, eu(3300));
    const cle = CLE.endsWith("-12") ? `${AN + 1}-01` : `${AN}-${String(+CLE.slice(5) + 1).padStart(2, "0")}`, p = Budget.moisSuivant(M(), cle).plan; assert.equal(p.montant, eu(350), JSON.stringify(o)); assert.deepEqual(p.lignes.map((l) => [l.nom, l.montant, !!l.fait]), [["Livret A", eu(300), false], ["ETF Monde", eu(50), false]]);
    let m = Budget.moisSuivant(M(), cle); for (let i = 2; i < 14; i++) { const y = AN + Math.floor((+CLE.slice(5) - 1 + i) / 12), k = `${y}-${String(((+CLE.slice(5) - 1 + i) % 12) + 1).padStart(2, "0")}`; m = Budget.moisSuivant(m, k); assert.equal(m.plan.montant, eu(350), `${k} : un an plus tard, toujours 350 €`); }
  }
});
test("le plan ne suit pas l’argent du mois : revenus, dépenses et versements n’y changent rien", () => {
  monde("riche"); M().plan = planDe(); const image = () => JSON.stringify([M().plan.montant, M().plan.lignes.map((l) => l.montant)]), avant = image(); Etat.maj(() => { M().revenus.push({ id: "p", nom: "Prime", montant: eu(5000), etat: "avenir", compte: "cc" }); M().depenses = []; }); faire("vers-plan"); nu(Plan.plan()); assert.equal(image(), avant); Etat.maj(() => { M().comptes[0].solde = 0; }); faire("vers-plan"); assert.equal(image(), avant);
});
test("le même virement dans les charges et dans le plan : prévenu, et un seul est gardé", () => {
  const depart = () => { monde("riche"); M().charges.push({ id: "pea", nom: "Virement PEA", icone: "chart-line", montant: eu(150), etat: "avenir", compte: "cc" }); M().plan = { montant: eu(150), valide: true, rythme: "mois", lignes: [{ id: "x", nom: "ETF Monde", enveloppe: "pea", classe: "etf", montant: eu(150), fait: false }] }; };
  depart(); assert.deepEqual(chargesEnDouble(M().plan, M()), [{ charge: "pea", lignes: ["x"] }]); assert.match(nu(Plan.plan()), /« Virement PEA » de 150 € est déjà dans tes charges/); const d = { v: "pea", l: "x" };
  faire("double-plan", d); assert.ok(!M().charges.some((c) => c.id === "pea")); assert.equal(M().plan.lignes.length, 1); assert.deepEqual(chargesEnDouble(M().plan, M()), []);
  depart(); faire("double-charge", d); assert.ok(M().charges.some((c) => c.id === "pea")); assert.equal(M().plan.lignes.length, 0); assert.deepEqual(chargesEnDouble(M().plan, M()), []);
  depart(); faire("double-deux", d); assert.deepEqual(chargesEnDouble(M().plan, M()), [], "deux vrais versements : on n’en reparle plus"); depart(); M().charges.at(-1).nom = "Électricité"; assert.deepEqual(chargesEnDouble(M().plan, M()), [], "une charge du même montant n’est pas un placement");
});
test("cocher 200 € sur une ligne en parts ajoute des parts au dernier prix connu, 200 € tout ronds, et décocher les reprend", () => {
  const cocher = (a) => { monde("riche"); E().majAuto = true; E().actifs = [a]; M().plan = { montant: eu(200), valide: true, rythme: "mois", lignes: [{ id: "x", nom: a.nom, enveloppe: a.enveloppe || "autre", classe: a.classe, montant: eu(200), fait: false, actif: a.id }] }; const v = etatDe(E().actifs[0]).valeur; faire("plan-cocher", { v: "x" }, { closest: () => null, getBoundingClientRect: () => ({}) }); assert.equal(M().plan.lignes[0].fait, true); return { a: E().actifs[0], plus: etatDe(E().actifs[0]).valeur - v }; };
  for (const prix of [null, eu(490)]) { const r = cocher({ id: "or", classe: "or", nom: "Pièce d’or", quantite: 3, prix, prixAchat: eu(480), maj: prix ? JOUR : null }); assert.ok(Math.abs(r.a.quantite - (3 + 200 / (prix ? 490 : 480))) < 1e-6, String(r.a.quantite)); assert.equal(r.plus, eu(200)); nav.p = { v: "or" }; assert.doesNotMatch(nu(Fiche.actif()), /attendent|Compléter|quantité à compléter/); faire("plan-cocher", { v: "x" }, { closest: () => null }); assert.equal(E().actifs[0].quantite, 3); assert.ok(!E().actifs[0].ops?.some((o) => !o.initial), "décoché : le versement repart"); }
  const vieux = cocher({ id: "e", classe: "etf", nom: "ETF Monde", quantite: 10, prix: eu(50), prixAchat: eu(40), enveloppe: "pea", maj: ilya(5) }); assert.equal(vieux.a.quantite, 14, "même un prix ancien : le total bouge de 200 €, pas plus"); assert.equal(vieux.a.maj, ilya(5), "le prix n’a pas été revu"); assert.equal(vieux.plus, eu(200)); const frais = cocher({ id: "e", classe: "etf", nom: "ETF Monde", quantite: 10, prix: eu(50), prixAchat: eu(40), enveloppe: "pea", maj: JOUR }); assert.equal(frais.a.quantite, 14);
});

// --- les simulateurs et ce qui n'existe plus -----------------------------------------------------------------------------
test("huit simulateurs, et un versement que seule la personne écrit", () => {
  monde("riche"); M().depenses = []; nav.page = "simuler"; nav.p = {}; faire("sim-outil", { v: "projection" }); const t = Simuler.simuler(); assert.equal([...t.matchAll(/data-a="sim-outil"/g)].length, 5, "les cinq qui servent, le reste derrière « Plus »"); faire("sim-plus"); assert.equal([...Simuler.simuler().matchAll(/data-a="sim-outil"/g)].length, 8); assert.match(t, /data-k="sim-projection"/, "on arrive droit sur le premier, sans page de choix"); assert.match(nu(Simuler.simuler()), /Projection.*Me verser un revenu.*Objectif.*Retraits.*Répartir.*Argent récupéré.*Emprunter.*Enchaîner/); assert.doesNotMatch(nu(t), /Vivre de mon capital|Effet des prix|Rééquilibrer|Bouclier|Projets/);
  M().plan = null; nav.p = { o: "projection" }; const p = nu(Simuler.simuler()); assert.match(p, /Écris combien tu verses par mois/); for (const o of ["revenu", "inflation", "equilibre"]) { nav.p = { o }; assert.doesNotMatch(nu(Simuler.simuler()), /undefined|NaN/, `${o} : une ancienne adresse ne casse rien`); }
});
test("les écrans retirés n’existent plus, et aucun écran gardé n’y renvoie", () => {
  for (const f of ["ecrans/ma-repartition.js", "ecrans/mes-frais.js", "ecrans/patrimoine-plus.js", "calculs/parts.js", "contenu/plateformes.js"]) assert.equal(existsSync(new URL(`../app/js/${f}`, import.meta.url)), false, f); const sw = readFileSync(new URL("../app/sw.js", import.meta.url), "utf8"); assert.doesNotMatch(sw, /ma-repartition|mes-frais|patrimoine-plus|calculs\/parts/); assert.match(sw, /"calculs\/possede"/);
  const D = new URL("../app/js/ecrans/", import.meta.url); for (const f of readdirSync(D).filter((x) => x.endsWith(".js") && x !== "chat.js")) { const s = readFileSync(new URL(f, D), "utf8").replace(/\/\/ Des pages qui n'existent plus[^\n]*\n[^\n]*\n/, ""); assert.doesNotMatch(s, /Ma répartition|Rééquilibrer|Vivre de mon capital|Effet des prix|Six simulateurs|"mes-frais"|"ma-repartition"/, f); }
});
test("une période plus longue que l’histoire connue : le bouton reste allumé, et la courbe dit d’où elle part", () => {
  foyer([{ id: "t", classe: "etf", nom: "ETF Monde", quantite: 10, prix: 5500, prixAchat: 5000, depuis: ilya(0, 6), enveloppe: "pea", maj: JOUR }]); E().histo = [3, 2, 1, 0].map((j) => { const d = new Date(Date.now() - j * 864e5); return { d: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, brut: eu(500 + j), net: eu(500 + j), comptes: eu(1000) }; });
  const allume = () => /aria-checked="true" data-a="pat-periode" data-v="(\w+)"/.exec(Page.patrimoine())?.[1];
  for (const [v, dit] of [["6m", "d’il y a 6 mois"], ["5a", "d’il y a 5 ans"], ["10a", "d’il y a 10 ans"], ["7j", "d’il y a 1 semaine"]]) { faire("pat-periode", { v }); const t = page(); assert.equal(allume(), v); assert.match(t, new RegExp(`Je n’ai pas ton total ${dit}. Voici depuis le \\S+ \\S+. La courbe s’allonge à chaque mise à jour.`)); assert.match(t, /€ depuis le |Le même total depuis le /); }
  faire("pat-periode", { v: "1j" }); assert.equal(allume(), "1j"); assert.doesNotMatch(page(), /Je n’ai pas ton total/); faire("pat-periode", { v: "achat" }); assert.doesNotMatch(page(), /Je n’ai pas ton total/);
  E().reglages.periode = "3m"; assert.doesNotMatch(page(), /3 mois|Je n’ai pas/, "un ancien choix de 3 mois ne laisse aucune trace"); assert.ok(allume());
});
