// L'onglet DCA : les quatre étapes, l'import, et jamais le même argent compté deux fois. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M, propres } from "./pepite-aide.js";
import { ecran } from "./images-aide.js";
const { programme } = await import("../app/js/calculs/lecture/programme.js"), { pasDe, vusAuReleve, duReleve, duProgramme, lireTableau, comparer, ecrire, reunir } = await import("../app/js/calculs/dca.js"), Plan = await import("../app/js/ecrans/plan.js"), { importer } = await import("../app/js/ecrans/importer.js"), Oeil = await import("../app/js/services/oeil.js"), { faire, nav, taire } = await import("../app/js/ui.js"), { exemple, tuto } = await import("../app/js/ecrans/dca-tuto.js"), { cocherLigne } = await import("../app/js/calculs/patrimoine.js"), { appliquerReleve } = await import("../app/js/calculs/classement.js"), { reporterPlan } = await import("../app/js/calculs/budget.js"), { eur } = await import("../app/js/ui.js");
taire?.(true); globalThis.scrollY ??= 0;
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), page = () => nu(Plan.plan()), el = (value = "") => ({ value, closest: () => ({ classList: { toggle() {} } }) });
const depart = (plan = null, quoi = "riche") => { monde(quoi, "patrimoine"); M().plan = plan; M().versements = []; nav.feuilles = []; nav.pile = []; nav.page = "dca"; nav.p = {}; };
const ligne = (nom, montant, x = {}) => ({ id: nom, nom, enveloppe: "cto", plateforme: "Courtier Exemple", montant, fait: false, actif: null, ...x });
const P = (y, nom, sous, haut) => [[y, 34, nom, haut, { x: 184 }], ...(sous ? [[y + 52, 30, sous, "", { x: 184, encre: 160 }]] : [])], G = (T, tete = []) => ecran([...tete, ...T.flatMap(([n, s, h], i) => P(560 + 190 * i, n, s, h))]);
const lire = (e) => programme(e)?.lignes.map((l) => [l.nom, l.montant, l.chaque]);

test("un écran de versements programmés : chaque nom, son montant, son rythme", () => {
  assert.deepEqual(lire(G([["Exemple Monde Acc", "Hebdomadaire", "25,00 €"], ["Exemple Or", "Toutes les 2 semaines", "40,00 €"], ["Bitcoin", "Mensuel", "30,00 €"]], [[172, 42, "Plans d’investissement"], [300, 72, "210,00 €"], [390, 30, "par mois"]])), [["Exemple Monde Acc", 2500, "semaine"], ["Exemple Or", 4000, "quinzaine"], ["Bitcoin", 3000, "mois"]], "le total du haut n’est pas un versement");
  assert.deepEqual(lire(ecran([[172, 42, "DCA"], [400, 38, "Chaque semaine"], ...P(500, "Exemple Monde Acc", "", "25 €"), [800, 38, "Chaque mois"], ...P(900, "Bitcoin", "", "30 €")])), [["Exemple Monde Acc", 2500, "semaine"], ["Bitcoin", 3000, "mois"]], "le rythme peut être un titre");
  assert.deepEqual(lire(ecran([[172, 42, "Mes plans"], ...["Exemple Monde Acc", "Exemple Or"].flatMap((n, i) => [[500 + 200 * i, 36, n], [552 + 200 * i, 30, `${[25, 40][i]} € / mois`, "", { encre: 160 }]])])), [["Exemple Monde Acc", 2500, "mois"], ["Exemple Or", 4000, "mois"]], "le montant sous le nom");
  assert.deepEqual(lire(ecran([[172, 42, "Plan d’investissement"], [300, 36, "Exemple Monde Acc"], [400, 72, "50,00 €"], [560, 32, "Fréquence", "Mensuelle"], [640, 32, "Compte", "PEA"]])), [["Exemple Monde Acc", 5000, "mois"]], "la fiche d’un seul versement");
  const pause = programme(G([["Exemple Monde Acc", "Actif", "€25.00"], ["Exemple Or", "En pause", "€40.00"]], [[172, 42, "Savings plans"], [300, 30, "Monthly"]])); assert.deepEqual(pause.lignes.map((l) => !!l.pause), [false, true]);
  assert.equal(programme({ l: 1080, h: 2340, mots: [] }), null); assert.equal(programme(ecran([[172, 42, "Bonjour"], [300, 40, "Rien ici"]])), null);
});
test("ramené au mois : chaque semaine compte quatre fois, un rythme trimestriel ne se devine pas", () => {
  const L = duProgramme({ lignes: [{ nom: "A", montant: 2500, chaque: "semaine", sur: true }, { nom: "B", montant: 30000, chaque: "rare", sur: true }, { nom: "C", montant: 200, chaque: "jour", sur: true }, { nom: "D", montant: 5000, chaque: null, sur: true }] }); assert.deepEqual(L.map((x) => [x.montant, x.fois, x.sur]), [[10000, 4, true], [null, 1, false], [null, 1, false], [5000, 1, true]]);
});
test("un relevé : les achats qui reviennent, réunis par mois, sans arrondis ni courses", () => {
  const O = [], o = (date, libelle, montant) => O.push({ id: date + libelle, date, libelle, montant }); for (const m of ["2026-11", "2026-12"]) { for (const j of ["02", "09", "16", "23"]) o(`${m}-${j}`, "Savings plan execution IE00B4L5Y983 EXEMPLE MONDE UCITS ETF, quantity: 0.21", -2500); o(`${m}-06`, "CB BOULANGERIE EXEMPLE", -420); o(`${m}-07`, "VIR EPARGNE LIVRET A", -10000); } o("2026-12-12", "Buy trade EXEMPLE INC, quantity: 1", -13000); o("2026-12-13", "Round up EXEMPLE", -120);
  const L = duReleve(O); assert.deepEqual(L.map((x) => [x.nom, x.montant, x.fois, x.sur]), [["Exemple Monde Ucits Etf", 10000, 4, true], ["Livret A", 10000, 1, true], ["Exemple Inc", 13000, 1, false]]); assert.equal(L[0].isin, "IE00B4L5Y983");
});
test("un tableau à soi : Nom et Montant, avec ou sans titres, jamais un portefeuille ni un relevé", () => {
  assert.deepEqual(lireTableau([["Nom", "Montant"], ["Exemple Monde", "80,00"], ["Exemple Or", "60"], ["Total", "140"]]).lignes.map((l) => [l.nom, l.montant]), [["Exemple Monde", 8000], ["Exemple Or", 6000]]);
  assert.deepEqual(lireTableau([["Exemple Monde", "80 €"], ["Exemple Or", "1 060,5 €"]]).lignes.map((l) => l.montant), [8000, 106050]);
  const [l] = lireTableau([["Support", "Versement mensuel", "Compte", "Courtier"], ["Exemple Monde", "1 200,50 €", "PEA", "Courtier Exemple"]]).lignes; assert.deepEqual([l.montant, l.enveloppe, l.plateforme, l.chaque], [120050, "pea", "Courtier Exemple", "mois"]); assert.equal(lireTableau([["Nom", "Montant par semaine"], ["Exemple", "25"]]).lignes[0].chaque, "semaine");
  for (const T of [[["Nom", "Quantité", "Prix"], ["Exemple", "3", "25"]], [["Date", "Libellé", "Montant"], ["02/12/2026", "CB", "-3"]], [["Bonjour"]], [], null]) assert.equal(lireTableau(T), null);
});
test("comparer : nouveau, changé, pareil, déjà versé ; écrire ne touche pas à ce qui est versé", () => {
  const p = { montant: 30000, valide: true, rythme: "mois", lignes: [ligne("Exemple Monde", 10000), ligne("Exemple Or", 5000), ligne("Bitcoin", 5000, { enveloppe: "crypto", fait: true }), ligne("Exemple Vieux", 10000)] }, x = (nom, montant) => ({ nom, montant, unite: montant, fois: 1, chaque: "mois", sur: true });
  const c = comparer(p, [x("Exemple Monde", 12000), x("Exemple Or", 5000), x("Bitcoin", 9000), x("Exemple Neuf", 3000)], []); assert.deepEqual(c.lignes.map((l) => l.etat), ["change", "pareil", "fait", "neuf"]); assert.deepEqual(c.reste.map((l) => l.nom), ["Exemple Vieux"]);
  let n = 0; const q = ecrire(p, c.lignes.map((l) => ({ ...l, enveloppe: l.enveloppe || "cto" })), { id: () => `n${++n}`, retirer: ["Exemple Vieux", "Bitcoin"] }); assert.deepEqual(q.lignes.map((l) => [l.nom, l.montant]), [["Exemple Monde", 12000], ["Exemple Or", 5000], ["Bitcoin", 5000], ["Exemple Neuf", 3000]]); assert.equal(q.montant, 25000); assert.equal(q.valide, true); assert.equal(p.lignes[0].montant, 10000, "l’ancien plan n’est pas modifié");
  assert.equal(reunir([x("Exemple Monde", 10000), x("EXEMPLE MONDE", 10000)]).length, 1, "lu deux fois, compté une fois");
});
test("les quatre étapes, une par une, puis chacune se rouvre d’un geste", () => {
  depart(); let t = page(); assert.match(t, /Étape 1 sur 4/); assert.match(t, /Écris un montant$|Écris un montant /, "aucune somme n’est écrite d’avance"); assert.match(t, /Rien ne t’oblige à les placer/); assert.match(t, /1 Combien 2 Où 3 Répartir 4 Verser/); assert.match(t, /Importer mon DCA/); faire("dca-pas", { v: "2" }, null); assert.equal(M().plan, null, "on ne saute pas une étape");
  faire("plan-libre-montant", {}, el("250")); faire("plan-libre", {}, null); assert.deepEqual([M().plan.montant, M().plan.pas, M().plan.valide], [25000, 1, false]);
  faire("plan-ligne-neuve"); assert.doesNotMatch(nu(nav.feuilles.at(-1).vue()), /Combien par mois/, "le montant vient après"); faire("pl-nom", {}, el("Exemple Or")); faire("pl-env", { v: "cto" }); faire("pl-fois", { o: "4" }); faire("pl-ok"); faire("plan-ligne-mienne", { v: E().actifs.find((a) => a.classe === "etf").id }); assert.deepEqual(M().plan.lignes.map((l) => l.montant), [0, 0]);
  faire("dca-choisi", {}, null); t = page(); assert.match(t, /Il manque 250 € 0 € répartis sur 250 €/); assert.doesNotMatch(t, /Valider mon DCA|parts égales|Ajuster/, "personne ne répartit à sa place"); for (const l of M().plan.lignes) faire("plan-ligne-montant", { v: l.id }, el("125")); assert.deepEqual(M().plan.lignes.map((l) => l.montant), [12500, 12500]); assert.match(page(), /Le compte est bon.*Valider mon DCA/);
  faire("plan-valider", {}, null); assert.equal(pasDe(M().plan), 3); t = page(); assert.match(t, /0 € placés sur 250 €/); assert.match(t, /2 versements pas encore cochés, 250 € prévus/); assert.match(t, /Soit 4 achats de 31,25 €/);
  faire("dca-pas", { v: "0" }, null); assert.equal(pasDe(M().plan), 0); faire("dca-pas", { v: "3" }, null); assert.equal(pasDe(M().plan), 3, "rien n’a changé : on revient droit à la check-list"); assert.equal(M().plan.lignes[0].fois, 4);
});
test("un seul versement : toute la somme y va ; un ancien plan reprend là où il en était", () => {
  depart(); faire("plan-libre-montant", {}, el("90")); faire("plan-libre", {}, null); faire("plan-ligne-mienne", { v: E().actifs[0].id }); faire("dca-choisi", {}, null); assert.equal(M().plan.lignes[0].montant, 9000);
  assert.deepEqual([null, { montant: 5, lignes: [] }, { montant: 5, ecrit: true, lignes: [] }, { montant: 5, lignes: [{}] }, { montant: 5, lignes: [{}], valide: true }, { montant: 5, lignes: [], pas: 9 }].map(pasDe), [0, 0, 1, 2, 3, 2]);
});
test("le relevé puis la case : l’argent déjà parti n’est retiré qu’une fois, et décocher remet tout comme avant", () => {
  const achats = (nom) => [1, 2, 3].map((i) => ({ id: `v-${i}`, montant: 2500, nom, date: `2026-12-0${i}`, sig: `s${i}`, inclus: true }));
  depart({ montant: 10000, valide: true, lignes: [ligne("Exemple Monde", 10000)] }); M().versements = achats("EXEMPLE MONDE ETF"); const avant = JSON.stringify(M().versements); assert.match(page(), /Un de tes versements est déjà sur ton relevé Exemple Monde : 75 €, en 3 achats/); assert.equal(vusAuReleve(M().plan, M(), []).get("Exemple Monde").length, 3);
  E().majAuto = false; E().actifs = []; faire("dca-vus"); assert.equal(M().plan.lignes[0].fait, true); assert.equal(M().versements.reduce((t, v) => t + v.montant, 0), 10000, "75 € du relevé, plus les 25 € qui manquent"); assert.doesNotMatch(page(), /déjà sur ton relevé/);
  cocherLigne(E(), M(), M().plan.lignes[0], { cible: null, id: () => "x", eur }); assert.equal(JSON.stringify(M().versements), avant);
  depart({ montant: 7500, valide: true, lignes: [ligne("Mon fonds", 7500), ligne("Exemple Or", 5000)] }); M().versements = achats("EXEMPLE MONDE ETF"); assert.deepEqual([...vusAuReleve(M().plan, M(), []).keys()], ["Mon fonds"], "un autre nom, mais le même total, et une seule ligne possible");
});
test("la case puis le relevé : les achats lus prennent la place du versement noté", () => {
  const m = { cle: "2026-12", comptes: [{ id: "cc", nom: "Compte", solde: 100000 }], charges: [], revenus: [], depenses: [], plan: { montant: 10000, valide: true, lignes: [ligne("Exemple Monde", 10000, { fait: true })] }, versements: [{ id: "Exemple Monde", montant: 10000, compte: "cc" }] }, ops = ["02", "09", "16", "23"].map((j, i) => ({ id: `o${i}`, date: `2026-12-${j}`, libelle: "EXEMPLE MONDE ETF", nom: "Exemple Monde ETF", montant: -2500, genre: "epargne", nature: "epargne", poste: "", cle: "x", sig: `s${i}` }));
  const total = (n) => appliquerReleve(m, { ops: ops.slice(0, n), compte: "cc", epargne: true }).versements.reduce((t, v) => t + v.montant, 0); assert.deepEqual([1, 2, 3, 4].map(total), [10000, 10000, 10000, 10000]);
});
test("le mois d’après retrouve le même DCA, avec ses quatre achats", () => {
  const p = reporterPlan({ montant: 10000, valide: true, rythme: "mois", pas: 2, lignes: [ligne("Exemple Monde", 10000, { fois: 4, fait: true })] }, "2026-12", "2027-01"); assert.deepEqual([p.lignes[0].fois, p.lignes[0].fait, p.montant], [4, false, 10000]);
});
test("le tuto dit la méthode et ses limites, jamais un placement ni une part", () => {
  const x = exemple(); assert.ok(x.paye < x.moyen); assert.equal(x.total, 30000); const t = nu(tuto()); assert.match(t, /Ça ne protège pas des pertes/); assert.match(t, /étaler rapporte moins que tout placer dès le début/); assert.match(t, /Un placement peut perdre de la valeur, parfois en totalité/); assert.match(t, /381,25 €.*244 € : tu as perdu 56 €/); assert.doesNotMatch(t, /\bETF\b|\bPEA\b|livret|crypto|bitcoin|assurance vie|garanti|sans risque|conseillé/i); assert.doesNotMatch(t, /undefined|NaN/);
  depart(); faire("dca-vue", { o: "tuto" }); assert.match(page(), /Le DCA, comment ça marche/); faire("dca-commencer"); assert.match(page(), /Combien veux-tu placer/);
});

// --- l'import, de l'image au DCA --------------------------------------------------------------------------------------------
const F = (name, texte = "") => { const t = texte ? new TextEncoder().encode(texte) : new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]); return { name, size: t.length, arrayBuffer: async () => t.buffer }; }, dit = () => nu(importer()), attendre = async () => { for (let i = 0; i < 80 && (i < 4 || /imp-attente|imp-lit/.test(importer())); i++) await new Promise((ok) => setTimeout(ok, 20)); };
const donner = async (pages, L) => { Oeil.brancher({ possible: () => true, preparer: () => {}, lire: async (B) => B.map((b, i) => ({ nom: b.name, ...pages[i] })) }); nav.page = "importer"; nav.p = { v: "dca" }; faire("imp-autre"); faire("imp-fichier", {}, { files: L, value: "" }); await attendre(); };
const PLANS = G([["Exemple Monde Acc", "Hebdomadaire", "25,00 €"], ["Fonds Inventé", "En pause, mensuel", "40,00 €"]], [[172, 42, "Plans d’investissement"]]);
test("une capture de ses versements programmés met le DCA à jour, après accord", async () => {
  depart({ montant: 8000, valide: true, rythme: "mois", lignes: [ligne("Exemple Monde Acc", 8000)] }); E().actifs = []; await donner([PLANS], [F("a.jpg")]); let t = dit(); assert.match(t, /Ton DCA .*J’ai lu 2 versements/); assert.match(t, /25 € chaque semaine, compté 4 fois par mois/); assert.match(t, /80 € avant/); assert.match(t, /Mon DCA par mois 80 € → 100 €/); assert.match(t, /en pause sur ton document/); assert.equal(M().plan.montant, 8000, "rien n’est écrit avant");
  faire("dcai-on", { v: "1" }); assert.match(dit(), /C’est sur quel type de compte \?.*Complète une ligne/); faire("dcai-ok", {}, null); assert.equal(M().plan.montant, 8000); faire("dcai-env", { v: "1", o: "metaux" }); assert.match(dit(), /80 € → 140 €.*Mettre mon DCA à jour/); faire("dcai-ok", {}, null); assert.equal(nav.page, "dca"); assert.deepEqual(M().plan.lignes.map((l) => [l.nom, l.montant, l.enveloppe, l.fois]), [["Exemple Monde Acc", 10000, "cto", 4], ["Fonds Inventé", 4000, "metaux", undefined]]); assert.equal(pasDe(M().plan), 3);
});
test("un tableau, un portefeuille, un document muet : chacun a sa réponse claire", async () => {
  depart(); await donner([], [F("dca.csv", "Nom;Montant\nExemple Monde;80,00\nExemple Or;60,00\n")]); assert.match(dit(), /J’ai lu 2 versements/); assert.match(dit(), /Mon DCA par mois 140 €/);
  await donner([G([["Exemple Monde Acc", "Qté 12", "700,08 €"], ["Exemple Or", "Qté 3", "310,00 €"]], [[172, 42, "Portefeuille"], [300, 72, "1 010,08 €"]])], [F("b.jpg")]); assert.match(dit(), /C’est la liste de tes placements, pas tes versements réguliers/); assert.match(dit(), /Choisir mes documents/);
  await donner([], [F("c.csv", "Date;Libellé;Montant\n02/12/2026;CB BOULANGERIE EXEMPLE;-4,20\n03/12/2026;CB MARCHE EXEMPLE;-12,00\n")]); assert.match(dit(), /Je n’y vois aucun achat ni versement régulier/); assert.equal(M().plan, null);
  Oeil.brancher(null);
});
test("l’onglet est dans la barre du parcours patrimoine, et l’import du DCA n’ouvre jamais celui du mois", () => { nav.page = "dca"; nav.p = {}; assert.match(Plan.plan(), /data-a="importer" data-v="dca"/); });
test("la mention de risque est sur chaque étape, une seule fois", () => {
  const n = () => (page().match(/Mon Cap ne te conseille aucun placement/g) || []).length; depart(); assert.equal(n(), 1); faire("plan-libre-montant", {}, el("90")); faire("plan-libre", {}, null); assert.equal(n(), 1); faire("plan-ligne-mienne", { v: E().actifs[0].id }); faire("dca-choisi", {}, null); assert.equal(n(), 1); faire("plan-valider", {}, null); assert.equal(n(), 1); assert.equal(pasDe(M().plan), 3);
});
test("Pépite ouvre l’onglet DCA ou son import, et « c’est quoi le DCA ? » reste une question", async () => {
  const { precise } = await import("../app/js/pepite/precises.js"); depart(); const va = (p) => precise(p, E())?.actions?.[0]?.args?.ecran;
  for (const p of ["ouvre mon DCA", "va dans l’onglet DCA", "où est mon DCA ?", "DCA", "je veux faire un DCA de 200 euros par mois"]) assert.equal(va(p), "dca", p); for (const p of ["importe mon DCA", "mets à jour mon DCA stp", "je veux importer mes versements programmés"]) assert.equal(va(p), "dca-import", p); for (const p of ["c’est quoi le DCA ?", "le DCA c’est bien ?", "explique-moi le DCA", "mets à jour mon livret A à 3000"]) assert.notEqual(va(p)?.slice(0, 3), "dca", p);
});
