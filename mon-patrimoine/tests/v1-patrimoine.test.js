// Défauts trouvés en essayant l'appli comme une personne : chaque test échouait avant sa correction. Noms, banques et montants inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { etatDe, ajouterOp } from "../app/js/calculs/mouvements.js";
import { positions, periode } from "../app/js/calculs/performance.js";

const JOUR = "2026-12-24", MIDI = Date.parse(`${JOUR}T12:00:00`), copie = (x) => JSON.parse(JSON.stringify(x));
const suite = (a, L) => L.reduce((x, op, i) => { const r = ajouterOp(x, { id: `s${i}`, ...op }, { jour: JOUR }); assert.ok(r.ok, r.erreur); return r.a; }, a);
const T2 = (x = {}) => ({ id: "t2", classe: "locatif", nom: "T2 Lyon", valeur: 18500000, cout: 15000000, quantite: null, prix: null, prixAchat: null, depuis: "2024-03-01", maj: "2026-12-01", plateforme: "", enveloppe: null, ...x });
const T2note = () => suite(T2(), [{ t: "achat", montant: 600000, d: "2024-04-01" }, { t: "revenu", montant: 900000, d: "2026-06-05" }, { t: "frais", montant: 110000, d: "2026-07-10" }]);
const monde = (actifs, x = {}) => ({ parcours: "patrimoine", personnes: [{ id: "p1", nom: "Alex" }], reglages: {}, mois: {}, courant: null, actifs, histo: [], ...x });

test("18. un bien : les frais notés sont retirés du gain total, du pourcentage et du gain depuis l’achat", () => {
  const e = etatDe(T2note()); assert.deepEqual([e.latent, e.revenus, e.frais, e.total], [2900000, 900000, 110000, 3690000]); assert.ok(Math.abs(e.totalPct - 36900 / 1560) < 1e-9);
  const r = periode(positions(monde([T2note()]), { vue: "biens" }), "achat", MIDI); assert.equal(r.g, 3690000);
  const studio = suite({ ...T2(), nom: "Studio Nantes", valeur: 11000000, cout: 9500000 }, [{ t: "revenu", montant: 624000, d: "2026-05-05" }, { t: "frais", montant: 90000, d: "2026-05-06" }]); assert.equal(etatDe(studio).total, 2034000);
  assert.equal(etatDe(suite(studio, [{ t: "vente", montant: 11800000, d: JOUR }])).total, 2834000, "vendu 8 000 € de plus : les frais restent retirés");
});
test("18. un livret ou un contrat : les frais sont déjà dans la valeur, jamais retirés deux fois", () => {
  const av = suite({ id: "av", classe: "assurance-vie", nom: "Contrat", valeur: 1200000, cout: 1000000, maj: "2026-12-01" }, [{ t: "frais", montant: 5000, d: JOUR }]); assert.equal(av.valeur, 1195000); assert.equal(etatDe(av).total, 195000);
});

// --- les écrans, sans navigateur ----------------------------------------------------------------------------
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde: ouvrirMonde, E, M, propres } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const partir = (page = "patrimoine", p = {}) => { nav.feuilles = []; nav.pile = []; nav.page = page; nav.p = p; }, feuilleDite = () => nu(nav.feuilles.at(-1)?.vue() || "");
const Patrimoine = await import("../app/js/ecrans/patrimoine.js");

test("35. un plan validé avant la première ligne reste à cocher dans Patrimoine", () => {
  ouvrirMonde("simple", "patrimoine"); partir(); assert.equal(E().actifs.length, 0); assert.doesNotMatch(nu(Patrimoine.patrimoine()), /versements du mois/);
  M().plan = { valide: true, montant: 5000, lignes: [{ id: "l1", nom: "ETF Monde", montant: 2700, enveloppe: "pea", classe: "etf", fait: false }, { id: "l2", nom: "Fonds euros", montant: 1300, enveloppe: "assurance-vie", classe: "fonds-euros", fait: false }, { id: "l3", nom: "Livret A", montant: 1000, enveloppe: "livret", classe: "livret-a", fait: false }] };
  const t = nu(Patrimoine.patrimoine()); assert.match(t, /Ton patrimoine commence ici/); assert.match(t, /Mes versements du mois.*0 sur 3 faits/i);
});

// --- 29. quantité, prix et total donnés tous les trois -------------------------------------------------------
const { simuler } = await import("../app/js/calculs/effets.js"), { chiffrerOp, modifierOp, opsDe } = await import("../app/js/calculs/mouvements.js"), Actif = await import("../app/js/ecrans/actif.js");
const etf = (x = {}) => ({ id: "etf", classe: "etf", nom: "ETF Monde", quantite: 42, prix: 55100, prixAchat: 48000, valeur: null, cout: null, enveloppe: "pea", plateforme: "Courtier A", depuis: "2025-02-03", maj: "2026-12-20", ...x });
let n29 = 0; const outils = () => ({ jour: JOUR, id: () => `n${n29++}` });

test("29. la quantité donnée ne change jamais, l’écart devient des frais", () => {
  assert.deepEqual(chiffrerOp({ q: 3, prix: 55100, montant: 165550 }), { q: 3, prix: 55100, montant: 165550, frais: 250 });
  assert.deepEqual(chiffrerOp({ q: 5, prix: 17000, montant: 85495 }), { q: 5, prix: 17000, montant: 85495, frais: 495 });
  assert.deepEqual(chiffrerOp({ q: 3, prix: 55100, montant: 165050 }, ["q", "prix", "montant"], true), { q: 3, prix: 55100, montant: 165050, frais: 250 }, "une vente : les frais sont ce qui manque");
  assert.deepEqual(chiffrerOp({ q: 3, prix: 55100, montant: 150000 }, ["prix", "montant", "q"]), { q: 3, prix: 50000, montant: 150000, frais: 0 }, "un total trop petit : c’est le prix qui cède, pas la quantité");
  assert.deepEqual(chiffrerOp({ q: 3, prix: 55100, montant: 150000 }, ["montant", "q", "prix"]), { q: 3, prix: 55100, montant: 165300, frais: 0 });
  assert.deepEqual(chiffrerOp({ prix: 25000, montant: 100000 }), { q: 4, prix: 25000, montant: 100000, frais: 0 }, "deux suffisent toujours"); assert.deepEqual(chiffrerOp({ q: 2 }), { q: 2, prix: null, montant: null, frais: 0 });
});
test("29. l’achat est noté tel quel : 3 parts, 551 €, 1 655,50 € de coût, et le prix du jour reste 551 €", () => {
  const e = monde([etf({ enveloppe: "cto" })]), s = simuler(e, { type: "achat", actif: "etf", quantite: 3, prix: 55100, montant: 165550, argent: "rien" }, outils()); assert.ok(s.ok); s.appliquer(e);
  const a = e.actifs[0], o = a.ops.at(-1); assert.deepEqual([a.quantite, o.q, o.prix, o.montant, a.prix], [45, 3, 55100, 165550, 55100]); assert.equal(etatDe(a).cout, 42 * 48000 + 165550);
  const t = simuler(e, { type: "corriger", actif: "etf", op: o.id, date: "2026-12-22" }, outils()); t.appliquer(e); const p = e.actifs[0].ops.at(-1); assert.deepEqual([p.d, p.q, p.prix, p.montant], ["2026-12-22", 3, 55100, 165550], "changer la date garde les frais");
  const r = simuler(e, { type: "corriger", actif: "etf", op: p.id, quantite: 4 }, outils()); r.appliquer(e); const q = e.actifs[0].ops.at(-1); assert.deepEqual([q.q, q.prix, q.montant], [4, 55100, 4 * 55100 + 250], "changer la quantité aussi");
  assert.ok(simuler(monde([etf()]), { type: "achat", actif: "etf", quantite: 3, prix: 55100, montant: 500000, argent: "rien" }, outils()).alertes.some((x) => x.cle === "frais"), "des frais énormes se vérifient");
});
test("29. l’achat de départ corrigé avec ses frais garde sa quantité et son coût", () => {
  const r = modifierOp(etf({ quantite: 3 }), "depart", { q: 3, prix: 55100, montant: 165550, d: "2025-02-03" }, { jour: JOUR }); assert.ok(r.ok); assert.deepEqual([r.a.quantite, etatDe(r.a).cout], [3, 165550]); assert.equal(opsDe(r.a)[0].montant, 165550);
  assert.equal(etatDe(modifierOp(etf({ quantite: 3 }), "depart", { prix: 50000 }, { jour: JOUR }).a).cout, 150000, "le prix seul refait le total");
});
const taper = (i, v) => faire(i, {}, { value: v, closest: () => null });
test("29. à l’écran : on tape les trois, dans n’importe quel ordre, chiffre après chiffre", () => {
  ouvrirMonde("vide", "patrimoine"); E().actifs = [etf()]; partir("actif", { v: "etf" });
  for (const L of [[["mv-q", "3"], ["mv-prix", "551"], ["mv-montant", "1655,50"]], [["mv-montant", "1655,50"], ["mv-prix", "551"], ["mv-q", "3"]], [["mv-prix", "551"], ["mv-montant", "1655,50"], ["mv-q", "3"]]]) {
    faire("mouvement", { v: "etf", t: "achat" }); for (const [i, v] of L) for (let k = 1; k <= v.length; k++) taper(i, v.slice(0, k));
    const t = propres(nav.feuilles.at(-1).vue()); assert.match(t, /value="3"[^>]*data-i="mv-q"/); assert.match(t, /value="551[^"]*"[^>]*data-i="mv-prix"/); assert.match(t, /value="1 ?655,50"[^>]*data-i="mv-montant"/); assert.match(nu(t), /2,50 € de frais/); nav.feuilles = [];
  }
  faire("mouvement", { v: "etf", t: "achat" }); taper("mv-q", "3"); taper("mv-montant", "1500"); assert.match(propres(nav.feuilles.at(-1).vue()), /value="500[^"]*"[^>]*data-i="mv-prix"/, "sans prix tapé, il se déduit"); nav.feuilles = [];
});

// --- 30, 31, 37. réimporter le même portefeuille ------------------------------------------------------------
const { rapprocher, integrer } = await import("../app/js/calculs/rapprocher.js"), Import = await import("../app/js/ecrans/importer-lignes.js"), { auj } = await import("../app/js/etat.js");
const lue = (nom, isin, quantite, prix, prixAchat, x = {}) => ({ nom, isin, symbole: null, quantite, prix, prixAchat, valeur: Math.round(quantite * prix), cout: Math.round(quantite * prixAchat), devise: "EUR", ...x });
const AIR = (q = 15, pa = 15840) => lue("Air Fictif", "FR0000120073", q, 17286, pa), LUX = lue("Luxe Fictif", "FR0000121014", 4, 60000, 52000), TOT = lue("Total Fictif", "FR0000120271", 30, 5415, 4900);
const relire = (e, L, o = {}) => { const R = rapprocher(L, e.actifs, { enveloppe: "pea", plateforme: "", premier: "p1", date: JOUR, ...o }); return { R, x: integrer(e, R.map((r) => ({ ligne: r.ligne, actif: r.actif, classe: r.classe })), { jour: JOUR, id: outils().id }) }; };
const air = (x = {}) => ({ id: "air", classe: "action", nom: "Air Fictif", quantite: 15, prix: 17000, prixAchat: 15840, valeur: null, cout: null, enveloppe: "pea", plateforme: "Banque A", ref: { type: "isin", code: "FR0000120073" }, depuis: "2024-06-10", maj: "2026-12-01", ...x });

test("31. plus de parts au réimport : le premier achat reste, un achat de l’écart s’ajoute à la date du fichier", () => {
  const e = monde([air()]), { R } = relire(e, [AIR(25, 16440)]), ops = opsDe(e.actifs[0]); assert.deepEqual(R[0].mouvement, { t: "achat", q: 10, d: JOUR });
  assert.deepEqual(ops.map((o) => [o.d, o.t, o.q, o.montant]), [["2024-06-10", "achat", 15, 237600], [JOUR, "achat", 10, 411000 - 237600]]); const s = etatDe(e.actifs[0]); assert.deepEqual([s.q, s.cout, s.depuis, e.actifs[0].prix], [25, 411000, "2024-06-10", 17286]);
  const avant = JSON.stringify(e.actifs[0].ops), deux = relire(e, [AIR(25, 16440)]); assert.equal(JSON.stringify(e.actifs[0].ops), avant, "le même fichier une deuxième fois n’ajoute rien"); assert.deepEqual(deux.R[0].change, {}); assert.equal(deux.R[0].mouvement, undefined);
});
test("31. le gain d’une période ne prend pas les nouvelles parts pour un gain", () => {
  const e = monde([air({ suivi: [["2026-11-20", 16500], ["2026-12-01", 17000]] })]); relire(e, [AIR(25, 16440)]); const r = periode(positions(e), "1m", MIDI); assert.equal(r.g, 25 * 17286 - 15 * 16500 - (411000 - 237600));
});
test("31. moins de parts : une vente de l’écart, sans gain inventé ; un fichier sans prix d’achat garde le premier achat", () => {
  const e = monde([air()]); const { R } = relire(e, [AIR(10, 15840)]); assert.deepEqual(R[0].mouvement, { t: "vente", q: 5, d: JOUR }); const s = etatDe(e.actifs[0]); assert.deepEqual([s.q, s.encaisse, s.pru, s.ops.length], [10, 0, 15840, 2]);
  const f = monde([air()]); relire(f, [{ ...AIR(25), prixAchat: null, cout: null }]); assert.deepEqual(opsDe(f.actifs[0]).map((o) => [o.d, o.q, o.montant]), [["2024-06-10", 15, 237600], [JOUR, 10, 172860]], "au prix du fichier, à corriger d’un doigt");
  const g = monde([air({ depuis: "2024-06-10", prixAchat: null })]); relire(g, [AIR(25, 16440)]); assert.deepEqual(opsDe(g.actifs[0]).map((o) => [o.d, o.q, o.montant]), [["2024-06-10", 15, 246600], [JOUR, 10, 164400]], "la date du premier achat reste");
});
test("31. un relevé d’avant le premier achat ne touche pas à la quantité", () => {
  const e = monde([air({ depuis: "2026-12-10" })]), { R, x } = relire(e, [AIR(25, 16440)], { date: "2026-11-30" }); assert.equal(e.actifs[0].quantite, 15); assert.equal(R[0].garde.lu, 25); assert.deepEqual(x.aVerifier, ["air"]);
  const f = monde([air({ depuis: "2026-12-10" })]); assert.equal(relire(f, [AIR(15)], { date: "2026-11-30" }).R[0].garde, undefined, "la même quantité ne pose aucune question");
});
const poserFichier = (L, o = {}) => Import.poserLignes({ lignes: L, liquidites: 0, avis: [], sur: 1, verifie: null, date: null, banque: null, devise: "EUR", ...o }, "export-pea.csv"), apercu = () => propres(Import.apercuLignes()), dit = () => nu(Import.apercuLignes());
const dansPea = () => { ouvrirMonde("vide", "patrimoine"); partir("importer", { v: "portefeuille" }); E().actifs = [air({ maj: auj(), prix: 17286 }), { ...air({ id: "lux", nom: "Luxe Fictif", quantite: 4, prix: 60000, prixAchat: 52000, ref: { type: "isin", code: "FR0000121014" }, maj: auj() }) }, { ...air({ id: "tot", nom: "Total Fictif", quantite: 30, prix: 5415, prixAchat: 4900, ref: { type: "isin", code: "FR0000120271" }, maj: auj() }) }]; };
test("30. une ligne qui n’est plus dans le fichier se dit tout de suite, et sa vente se note d’ici", () => {
  dansPea(); poserFichier([AIR(), LUX]); assert.match(apercu(), /value="Banque A"[^>]*data-i="imp-pf"/, "la banque déjà connue est reprise"); assert.match(dit(), /Cette ligne n’est pas dans le fichier : Total Fictif/); assert.match(apercu(), /data-a="mouvement" data-v="tot" data-t="vente"/);
  faire("imp-pf", {}, { value: "" }); assert.match(dit(), /pas dans le fichier : Total Fictif/, "même sans nom de banque"); assert.equal(E().actifs.length, 3);
  E().actifs.push({ ...air({ id: "ail", nom: "Ailleurs", plateforme: "Banque B", ref: { type: "isin", code: "FR0000000001" } }) }); assert.doesNotMatch(dit(), /Ailleurs/, "un autre PEA n’est pas concerné");
});
test("30. un tout nouveau portefeuille ne signale rien", () => { dansPea(); poserFichier([lue("Neuve", "FR0000000099", 3, 1000, 900)]); faire("imp-env", { v: "pea" }); assert.doesNotMatch(dit(), /pas dans le fichier/); });
test("37. le bouton dit ce qui va vraiment se passer", () => {
  dansPea(); poserFichier([AIR(), LUX, TOT]); assert.match(dit(), /C’est à jour/); assert.doesNotMatch(dit(), /Ajouter à mon patrimoine/); faire("imp-lignes-ok"); assert.equal(E().actifs.length, 3); assert.equal(E().actifs.every((a) => !a.ops), true);
  dansPea(); poserFichier([AIR(25, 16440), LUX, TOT]); assert.match(dit(), /Mettre à jour \(1\)/); assert.match(dit(), /10 parts de plus : je note un achat au/);
  dansPea(); poserFichier([AIR(25, 16440), LUX, TOT, { ...lue("Neuve", "FR0000000099", 3, 1000, 900), classe: "action" }]); assert.match(dit(), /Ajouter et mettre à jour \(2\)/);
  dansPea(); poserFichier([AIR(), LUX, TOT, { ...lue("Neuve", "FR0000000099", 3, 1000, 900), classe: "action" }]); assert.match(dit(), /Ajouter à mon patrimoine \(1\)/);
});

// --- 33. « Tout tombe juste » ---------------------------------------------------------------------------------
const Relais = await import("../app/js/calculs/relais.js"), EcranRelais = await import("../app/js/ecrans/relais.js");
const reponse = (L, avoirs) => ["```", `MONCAP;1;${auj()}`, "type;nom;code;compte;enveloppe;etablissement;quantite;prix;prix_achat;valeur;monnaie;taux", ...L, `LIGNES;${L.length}`, `AVOIRS;${avoirs}`, "DETTES;0", "FIN", "```"].join("\n");
test("33. une ligne qui se contredit empêche « Tout tombe juste », même si les totaux suivent l’erreur", async () => {
  const LIV = "livret;Livret A;;Livret A;livret;Banque A;;;;5000.00;EUR;1.5", BTC = (v) => `crypto;Bitcoin;BTC;Compte crypto;crypto;Courtier B;0.12;58000.00;40000.00;${v};EUR;`, AIR10 = (v) => `action;Air Fictif;FR0000120073;PEA;PEA;Banque A;15;172.86;158.40;${v};EUR;`;
  const lire1 = (L, a) => Relais.lire(reponse(L, a), { jour: auj(), noms: [] }).controle; assert.equal(lire1([LIV, BTC("6960.00")], "11960.00").juste, true); assert.deepEqual(lire1([LIV, BTC("6960.00")], "11960.00").contredites, []);
  assert.equal(lire1([LIV, BTC("69600.00")], "74600.00").juste, null); assert.deepEqual(lire1([LIV, BTC("69600.00")], "74600.00").contredites, ["Bitcoin"]); assert.equal(lire1([LIV, AIR10("25929.00")], "30929.00").juste, null); assert.equal(lire1([LIV, AIR10("25929.00")], "7592.90").juste, false);
  globalThis.navigator.clipboard ?? Object.defineProperty(globalThis.navigator, "clipboard", { configurable: true, value: {} }); navigator.clipboard.readText = async () => reponse([LIV, BTC("69600.00")], "74600.00");
  ouvrirMonde("vide", "patrimoine"); partir(); faire("relais"); faire("relais-ia", { v: "claude" }); faire("relais-relie"); faire("relais-etape", { v: 4 }); await faire("relais-coller"); const t = nu(EcranRelais.relais()); assert.doesNotMatch(t, /Tout tombe juste/); assert.match(t, /Une ligne se contredit/); assert.match(t, /Bitcoin/);
});

// --- exporter en tableau, et le relire ------------------------------------------------------------------------
const { lignesExport, texteCsv, cellule } = await import("../app/js/calculs/tableau-export.js"), { lirePortefeuille } = await import("../app/js/calculs/import.js"), { decouper } = await import("../app/js/calculs/lecture/csv.js"), { compteNom, bilanDe } = await import("../app/js/etat.js");
const exporte = (e = E()) => texteCsv(lignesExport(e, { jour: auj(), compteNom, bilanDe }));
test("34 et 43. un nom qui ressemble à une formule reste du texte dans un tableur, quoi qu’il contienne", () => {
  const lue = (s) => decouper(`${cellule(s)};`, ";")[0][0]; for (const f of ['=LIEN_HYPERTEXTE("http://a.fr";"Voir")', "=SOMME(1;2)", "=1+1", "-2+3", "- box internet", "+33 6 00", "@SOMME(A1)", "\t=1+1", "\r=1", "  =1+1", "=1\n+2", "＝1+1"]) assert.equal(lue(f), `'${f}`, f);
  for (const n of ["-45,20", "12", "Loyer ; charges", 'Le "petit" bar', "Prix = 3", ""]) assert.equal(lue(n), n, "un vrai nombre ou un texte simple ne change pas");
});
test("34. le tableau dit tout : quantité, ISIN, prix d’achat, portefeuille, mouvements et chaque dépense", () => {
  ouvrirMonde("vide", "patrimoine"); E().actifs = [suite(air({ quantite: null, prixAchat: null, ops: [], prix: 17286, maj: JOUR }), [{ t: "achat", q: 10, prix: 15000, montant: 150500, d: "2025-02-03" }, { t: "vente", q: 4, prix: 16000, d: "2026-01-09" }, { t: "revenu", montant: 1200, d: "2026-05-04" }])];
  M().depenses = [{ id: "c", nom: "Courses", budget: 40000, compte: M().comptes[0].id, ops: [{ id: "1", montant: 4210, date: "2026-12-03", note: "=Marché" }, { id: "2", montant: 990, date: "2026-12-05" }] }];
  const t = exporte(), T = decouper(t.slice(1), ";"), ligne = (titre, k) => { const i = T.findIndex((l) => l[0] === titre); return Object.fromEntries(T[i + 1].map((c, j) => [c, T[i + 2 + k][j]])); };
  const a = ligne("Mon patrimoine", 0); assert.deepEqual([a.Nom, a.Portefeuille, a.Plateforme, a.ISIN, a["Quantité"], a["Prix d’achat moyen"], a["Prix actuel"], a.Valeur], ["Air Fictif", "PEA", "Banque A", "FR0000120073", "6", "150,5", "172,86", "1037,16"]);
  assert.deepEqual([0, 1, 2].map((k) => ligne("Mes achats, ventes, revenus et frais", k)).map((o) => [o.Date, o.Mouvement, o["Quantité"], o.Montant, o["Dont frais"]]), [["03/02/2025", "Achat", "10", "1505,00", "5,00"], ["09/01/2026", "Vente", "4", "640,00", ""], ["04/05/2026", "Revenu", "", "12,00", ""]]);
  assert.deepEqual([0, 1].map((k) => ligne("Mes dépenses, une par une", k)).map((o) => [o.Date, o.Poste, o.Note, o.Montant]), [["03/12/2026", "Courses", "'=Marché", "42,10"], ["05/12/2026", "Courses", "", "9,90"]]); assert.match(t, /;Dépense;Courses;400,00;52,00;/);
  assert.doesNotMatch(exporte({ ...E(), parcours: "budget" }), /patrimoine|PEA|Air Fictif/i, "dans Mon budget, rien sur le patrimoine");
});
test("34. l’appli relit son propre tableau : le même patrimoine dans un téléphone vide, et rien de neuf dans le même", async () => {
  ouvrirMonde("riche", "patrimoine"); E().actifs = [...E().actifs, suite(air({ id: "air2", nom: "- Air; \"Fictif\"", quantite: null, prixAchat: null, ops: [], prix: 17286, maj: JOUR }), [{ t: "achat", q: 10, prix: 15000, montant: 150500, d: "2025-02-03" }, { t: "vente", q: 4, prix: 16000, d: "2026-01-09" }, { t: "revenu", montant: 1200, d: "2026-05-04" }]), T2note()];
  const avant = copie(E().actifs), octets = new TextEncoder().encode(exporte()), r = await lirePortefeuille(octets, "mon-cap.csv"); assert.ok(r.ok, r.erreur); assert.equal(r.lignes.length, avant.length); assert.deepEqual(r.avis, []);
  const poser = () => { partir("importer", { v: "portefeuille" }); Import.poserLignes(copie(r), "mon-cap.csv"); };
  poser(); assert.match(dit(), /C’est à jour/, "dans le même téléphone, rien ne bouge"); faire("imp-lignes-ok", {}, {}); const f = (L) => L.map((a) => { const e = etatDe(a); return [a.nom, a.classe, a.enveloppe || null, a.plateforme || "", a.ref?.code || null, e.q, e.valeur, e.cout, e.total, e.revenus, e.frais, e.depuis || a.depuis || null, a.taux || null, a.mensualite || null]; });
  assert.equal(E().actifs.length, avant.length); assert.deepEqual(f(E().actifs), f(avant));
  E().actifs = []; poser(); faire("imp-lignes-ok", {}, {}); assert.deepEqual(f(E().actifs), f(avant), "dans un téléphone vide, tout revient");
});

// --- minimums des plateformes ---------------------------------------------------------------------------------
const Plan = await import("../app/js/ecrans/plan.js"), { minimums } = await import("../app/js/calculs/repartition.js"), { PLATEFORMES } = await import("../app/js/contenu/plateformes.js"), pf = (i) => PLATEFORMES.find((x) => x.id === i);
test("36. une petite somme : le minimum connu se dit, celui que l’appli ne connaît pas aussi", () => {
  const m = (i, o) => minimums(pf(i), { classe: null, montant: 1000, ...o });
  assert.deepEqual(m("lucya", { enveloppe: "assurance-vie", classe: "obligations" }).sur, [{ quand: "programme", euros: 50, mot: "sur les ETF", dessous: true }]); assert.equal(m("lucya", { enveloppe: "assurance-vie", classe: "obligations", montant: 5000 }).sur[0].dessous, false);
  const euros = m("lucya", { enveloppe: "assurance-vie", classe: "fonds-euros" }); assert.ok(euros.inconnu && !euros.sur.length && euros.ailleurs[0].euros === 50, "connu pour les ETF, pas pour le fonds en euros"); assert.ok(m("trade-republic", { enveloppe: "pea" }).inconnu);
  assert.equal(m("yomoni", { enveloppe: "pea", montant: 300000 }).sur[0].dessous, true); assert.deepEqual([m("yomoni", { enveloppe: "pea", ouvert: true }).sur, m("yomoni", { enveloppe: "pea", ouvert: true }).inconnu], [[], false], "un compte déjà ouvert n’a plus de minimum pour commencer");
  for (const p of PLATEFORMES) for (const x of p.mini || []) { const dit = `${p.bon} ${p.attention}`.replace(/\u00a0|\u202f/g, " "); assert.ok(dit.includes(`${String(x.euros).replace(/\B(?=(\d{3})+$)/, " ")} €`), `${p.nom} : ${x.euros} € doit être dans ses textes`); assert.ok(x.env.every((e) => p.enveloppes.includes(e))); }
  ouvrirMonde("vide", "patrimoine"); E().profil = { niveau: 3, score: 50, date: auj(), freins: [], secours: false }; E().reponses = {}; M().plan = Plan.proposer(5000, { rythme: "mois", mensuel: 5000 }); partir("plan"); const page = nu(Plan.plan());
  assert.match(page, /Je ne le connais pas pour ce plan chez .*Lucya Cardif/); const l = M().plan.lignes.find((x) => x.nom === "Fonds en euros"); faire("plan-ligne", { v: l.id }, {}); assert.match(feuilleDite(), /Minimum pas connu ici pour ce placement \(50 € par mois sur les ETF\) : vérifie-le avant d’ouvrir/); assert.match(feuilleDite(), /Au moins 1 000 € pour commencer/);
  M().plan.lignes.push({ ...l, id: "ob", nom: "ETF obligations", classe: "obligations", montant: 1000 }); assert.match(nu(Plan.plan()), /demande au moins 50 € par mois sur les ETF. Avec 10 €, tu peux regrouper plusieurs mois/); partir(); // une feuille restée ouverte garderait un message en attente, et le fichier de test ne finirait pas
});

// --- ce qui manque se complète, et l'impôt de l'année ----------------------------------------------------------
const { noterContrat, contratPour, impotAnnee, impotLoyers, noterCharges } = await import("../app/js/calculs/effets.js"), { fiscal, fiscalResume } = await import("../app/js/ecrans/fiscal.js"), { portefeuille } = await import("../app/js/ecrans/portefeuille.js");
await import("../app/js/ecrans/completer.js"); const { recherche } = await import("../app/js/ecrans/recherche.js"), Mouv = await import("../app/js/calculs/mouvements.js"), { relire: rouvrir } = await import("../app/js/etat.js");
const compteCourant = (x = {}) => ({ id: "cc", classe: "compte-courant", nom: "Compte courant", valeur: 100000, ...x }), impotDe = (L) => L.find((l) => l.cle === "impot"), saisirNb = (i, v) => { const el = { value: v, closest: () => ({ classList: { toggle() {} } }) }; faire(i, {}, el); };
const toucher = (html, texte) => { const b = [...propres(html).matchAll(/<button[^>]*data-a="([^"]+)"([^>]*)>(.*?)<\/button>/gs)].find((m) => nu(m[3]).includes(texte)); assert.ok(b, `« ${texte} » se touche`); const d = Object.fromEntries([...b[2].matchAll(/data-([a-z-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]])); faire(b[1], d, {}); };
test("19. un retrait de PEA : « à compléter » se touche, et l’impôt se calcule", () => {
  ouvrirMonde("vide", "patrimoine"); partir(); E().actifs = [air({ quantite: 100, prix: 20000, prixAchat: 10000, depuis: "2015-02-01", maj: auj() }), compteCourant()];
  faire("mouvement", { v: "air", t: "vente" }); saisirNb("mv-q", "10"); saisirNb("mv-prix", "200"); faire("arg-choix", { v: "cc" }); faire("mv-ok", {}, {});
  const carte = nav.feuilles.at(-1).vue(); assert.match(nu(carte), /date d’ouverture du PEA et le total que tu y as versé/); assert.equal(E().actifs[0].quantite, 90);
  toucher(carte, "à compléter"); assert.match(feuilleDite(), /À propos de ton PEA/); faire("cp-ouverture", {}, { value: "2015-02-01" }); saisirNb("cp-verse", "10000"); faire("cp-ok", {}, {});
  const apres = nu(nav.feuilles.find((f) => f.cle === "bouge").vue()); assert.match(apres, /Impôt à prévoir.*186 €/, "2 000 € retirés dont 1 000 € de gain, à 18,6 %"); assert.equal(E().actifs[0].quantite, 90, "la vente n’est notée qu’une fois"); assert.equal(E().actifs[1].valeur, 300000);
  assert.deepEqual([contratPour(E(), { actif: "air" }).ouverture, contratPour(E(), { actif: "air" }).verse], ["2015-02-01", 900000], "les versements qui restent suivent le retrait");
  partir("portefeuille", { v: contratPour(E(), { actif: "air" }).cle }); const page = portefeuille(); assert.match(nu(page), /Ouvert le 1er février 2015, 9 000 € versés/); toucher(page, "Date d’ouverture"); faire("cp-ouverture", {}, { value: "2016-03-01" }); faire("cp-ok", {}, {}); assert.equal(contratPour(E(), { actif: "air" }).ouverture, "2016-03-01", "et ça se corrige plus tard"); partir();
});
test("19. depuis une carte de Pépite, l’opération déjà notée est refaite une seule fois, et tout s’annule", () => {
  ouvrirMonde("vide", "patrimoine"); partir(); E().actifs = [air({ quantite: 100, prix: 20000, prixAchat: 10000, depuis: "2015-02-01", maj: auj() }), compteCourant()]; let n = 0;
  const s = simuler(E(), { type: "vente", actif: "air", quantite: 10, prix: 20000, argent: "cc" }, { jour: auj(), id: () => `n${n++}` }), { op } = s.appliquer(E()), l = impotDe(s.lignes); assert.deepEqual([l.completer.quoi, l.completer.actif], [["ouverture", "verse"], "air"]);
  faire("completer", { v: "air", op, q: l.completer.quoi.join(","), c: "chat-7" }); assert.match(feuilleDite(), /juste avant cette opération/); faire("cp-ouverture", {}, { value: "2015-02-01" }); saisirNb("cp-verse", "10000"); faire("cp-ok", {}, {});
  assert.match(nu(nav.feuilles.find((f) => f.cle === "bouge").vue()), /C’est complété.*Impôt à prévoir.*186 €/); assert.deepEqual([E().actifs[0].quantite, E().actifs[0].ops.filter((o) => o.t === "vente").length, E().actifs[1].valeur, contratPour(E(), { actif: "air" }).verse], [90, 1, 300000, 900000]);
  faire("bouge-annuler", {}, {}); assert.equal(contratPour(E(), { actif: "air" }).verse, null); assert.equal(E().actifs[0].quantite, 90, "la vente, elle, reste notée"); partir();
});
test("19. des espèces sorties du PEA, sans mouvement sur la ligne : complétées aussi", () => {
  ouvrirMonde("vide", "patrimoine"); partir(); E().actifs = [air({ quantite: 10, prix: 90000, prixAchat: 80000, maj: auj() }), { id: "es", classe: "especes-titres", nom: "Espèces", enveloppe: "pea", plateforme: "Banque A", valeur: 100000 }, compteCourant()];
  faire("mouvement", { v: "es", t: "vente" }); saisirNb("mv-montant", "1000"); faire("arg-choix", { v: "cc" }); faire("mv-ok", {}, {}); toucher(nav.feuilles.at(-1).vue(), "à compléter"); faire("cp-ouverture", {}, { value: "2015-02-01" }); saisirNb("cp-verse", "8000"); faire("cp-ok", {}, {});
  assert.match(nu(nav.feuilles.find((f) => f.cle === "bouge").vue()), /Impôt à prévoir.*37,20 €/, "1 000 € retirés, 20 % de gain, à 18,6 %"); assert.equal(E().actifs.find((a) => a.id === "cc").valeur, 200000); partir();
});
test("19. les informations d’une enveloppe : notées par une fonction, vérifiées, effaçables, et elles suivent le portefeuille", () => {
  const e = monde([air()]), c = { jour: JOUR, id: () => "k1" }; assert.deepEqual(contratPour(e, { actif: "air" }), { cle: "pea|banque-a|p1", enveloppe: "pea", ouverture: null, verse: null, foyer: null, tranche: null });
  assert.ok(noterContrat(e, { actif: "air", ouverture: "2019-05-02", verse: 1200000 }, c).ok); assert.ok(noterContrat(e, { portefeuille: "pea|banque-a|p1", verse: 1300000 }, c).ok); assert.deepEqual([e.contrats.length, e.contrats[0].ouverture, e.contrats[0].verse], [1, "2019-05-02", 1300000], "ce qu’on ne redit pas ne change pas");
  for (const x of [{ ouverture: "2027-01-01" }, { ouverture: "hier" }, { verse: -5 }, { tranche: 12 }, { foyer: 3 }]) assert.equal(noterContrat(e, { actif: "air", ...x }, c).ok, false); assert.equal(noterContrat(monde([T2()]), { actif: "t2", verse: 5 }, c).ok, false, "un logement n’est pas une enveloppe");
  Mouv.renommerPortefeuille(e, "pea|banque-a|p1", { plateforme: "Banque Z" }); assert.equal(contratPour(e, { actif: "air" }).verse, 1300000, "le portefeuille renommé garde ses informations");
  noterContrat(e, { actif: "air", ouverture: null, verse: null }, c); assert.deepEqual(e.contrats, []); const abime = { ...monde([air()]), contrats: "?" }; assert.equal(contratPour(abime, { actif: "air" }).verse, null); assert.ok(noterContrat(abime, { actif: "air", verse: 100 }, c).ok);
});
const vendreBien = (a, x) => { const e = monde([a, compteCourant()]), s = simuler(e, { type: "vente", actif: a.id, argent: "cc", ...x }, { jour: JOUR }); assert.ok(s.ok, JSON.stringify(s.manque) + s.refus); return impotDe(s.lignes); };
test("19. un logement ou une SCPI : 0 € sans gain, aucun chiffre inventé avec un gain, et le prix d’achat manquant se demande", () => {
  const scpi = { id: "sc", classe: "scpi", nom: "SCPI Fictive", quantite: 10, prix: 91000, prixAchat: 100000, enveloppe: "scpi", plateforme: "", maj: JOUR };
  assert.deepEqual([vendreBien(scpi, { quantite: 10, prix: 91000 }).apres, vendreBien(T2(), { montant: 14000000 }).apres], [0, 0]); assert.match(vendreBien(scpi, { quantite: 10, prix: 91000 }).note, /900\s€ de moins que ton prix d’achat : rien à payer/);
  const gagne = vendreBien(T2(), { montant: 18000000 }); assert.equal(gagne.apres, null); assert.match(gagne.note, /30\s000\s€.*je n’ai pas ce barème/); assert.equal(gagne.completer, undefined, "rien à demander : la règle manque"); assert.equal(vendreBien(T2({ depuis: "1990-01-01" }), { montant: 18000000 }).apres, 0, "plus de 30 ans");
  assert.deepEqual(vendreBien(T2({ cout: null }), { montant: 18000000 }).completer.quoi, ["cout"]); assert.match(vendreBien({ ...scpi, enveloppe: "assurance-vie", plateforme: "Contrat" }, { quantite: 1, prix: 120000 }).note, /date d’ouverture du contrat/, "dans une assurance vie, c’est la règle de l’assurance vie");
});
test("19 et 24. tout ce qui a été complété est encore là après une sauvegarde", () => {
  ouvrirMonde("vide", "patrimoine"); partir(); E().actifs = [air(), suite(T2({ loyer: 75000, charges: 9500, sansLoyer: ["2026-11"] }), [{ t: "revenu", montant: 1600000, d: "2026-06-05" }])]; noterCharges(E(), 2026, "p1", 400000); noterContrat(E(), { actif: "air", ouverture: "2019-05-02", verse: 1200000 }, { jour: auj(), id: () => "k" });
  const x = rouvrir(JSON.parse(JSON.stringify(E()))); assert.equal(impotLoyers(x, 2026).charges, 400000); assert.equal(impotLoyers(x, 2026).impot, 206400); assert.deepEqual([contratPour(x, { actif: "air" }).ouverture, contratPour(x, { actif: "air" }).verse], ["2019-05-02", 1200000]); assert.deepEqual([x.actifs[1].loyer, x.actifs[1].charges, x.actifs[1].sansLoyer], [75000, 9500, ["2026-11"]]);
  for (const f of ["?", { charges: { a: 1 } }, { charges: [null, 3, { annee: 2026, qui: "p1", montant: "x" }] }]) assert.equal(impotLoyers({ ...x, fiscal: f }, 2026).impot, null, "abîmé : on redemande, sans erreur"); noterCharges(x, 2026, "p1", null); assert.deepEqual(x.fiscal.charges, []); partir();
});
test("un contrat sans total versé : un retrait ne dit pas « 0 € de gain encaissé »", () => {
  const av = suite({ id: "av", classe: "assurance-vie", nom: "Contrat", valeur: 2000000, cout: null, maj: JOUR }, [{ t: "vente", montant: 500000, d: JOUR }]); assert.deepEqual([etatDe(av).encaisse, etatDe(av).recupere, etatDe(av).total], [null, 500000, null]);
  assert.equal(etatDe({ ...av, ops: av.ops.map((o) => (o.t === "achat" ? { ...o, montant: 1000000 } : o)) }).encaisse, 0, "avec un total versé, rien ne change");
});
test("19. les loyers au-dessus de 15 000 € : les charges réelles se donnent, avec les frais déjà notés", () => {
  ouvrirMonde("vide", "patrimoine"); partir(); const an = +auj().slice(0, 4); E().actifs = [suite(T2({ depuis: `${an - 2}-03-01` }), []), compteCourant()].map((a) => ({ ...a })); E().actifs[0].ops = [{ id: "o0", d: `${an - 2}-03-01`, t: "achat", q: null, prix: null, montant: 15000000, initial: true }, { id: "o1", d: `${an}-01-01`, t: "revenu", q: null, prix: null, montant: 1450000 }, { id: "o2", d: `${an}-01-01`, t: "frais", q: null, prix: null, montant: 300000 }];
  faire("mouvement", { v: "t2", t: "revenu" }); saisirNb("mv-montant", "1000"); faire("arg-choix", { v: "cc" }); faire("mv-ok", {}, {}); const carte = nav.feuilles.at(-1).vue(); assert.match(nu(carte), /tes charges réelles, au-dessus de 15 000 €/); toucher(carte, "à compléter"); assert.match(feuilleDite(), /J’ai repris les frais que tu as déjà notés/); saisirNb("cp-charges", "5500"); faire("cp-ok", {}, {});
  assert.match(nu(nav.feuilles.find((f) => f.cle === "bouge").vue()), /1 720 €/, "(15 500 − 5 500) × 17,2 %"); assert.equal(impotLoyers(E(), an).impot, 172000); assert.equal(E().actifs[0].ops.filter((o) => o.t === "revenu").length, 2); partir(); assert.match(nu(fiscal()), /Changer mes charges/); noterCharges(E(), an, null, null); assert.equal(impotLoyers(E(), an).impot, null);
});
const annee20 = () => monde([suite({ id: "ap", classe: "action", nom: "Pomme Fictive", enveloppe: "cto", plateforme: "Courtier", quantite: null, prix: null, prixAchat: null, valeur: null, cout: null }, [{ t: "achat", q: 10, prix: 14000, d: "2025-01-10" }, { t: "vente", q: 5, prix: 22000, d: "2026-05-04" }]), suite({ id: "bt", classe: "bitcoin", nom: "Bitcoin", enveloppe: "crypto", plateforme: "Appli", quantite: null, prix: null, prixAchat: null, valeur: null, cout: null }, [{ t: "achat", q: 0.1, prix: 3200000, d: "2025-01-10" }, { t: "vente", q: 0.05, prix: 8400000, d: "2026-05-04" }])]);
test("20. mes ventes et mon impôt de l’année : titres et crypto s’additionnent", () => {
  const x = impotAnnee(annee20(), 2026, { jour: JOUR }); assert.deepEqual([x.titres.gains, x.titres.impot, x.crypto.gain, x.crypto.impot, x.impot], [40000, 12560, 260000, 81640, 94200]); assert.deepEqual(impotAnnee(annee20(), 2025, { jour: JOUR }).impot, 0);
  const flou = annee20(); flou.actifs[0].ops[0].montant = flou.actifs[0].ops[0].prix = null; const y = impotAnnee(flou, 2026, { jour: JOUR }); assert.deepEqual([y.impot, y.titres.sans, y.crypto.impot], [null, ["ap"], 81640], "un prix d’achat manque : aucun total");
});
test("20. un seul endroit, retrouvable depuis Patrimoine, la fiche et la recherche, même sans crypto", () => {
  ouvrirMonde("vide", "patrimoine"); partir("fiscal"); const an = +auj().slice(0, 4), decale = (a) => ({ ...a, maj: auj(), ops: a.ops.map((o) => ({ ...o, d: o.d.replace("2026-05-04", `${an}-01-01`) })) }); E().actifs = annee20().actifs.map(decale);
  const t = nu(fiscal()); assert.match(t, /Mes ventes et mon impôt de l’année/); assert.match(t, /Titres en compte-titres 31,4 % de 400 € de gain ≈ 125,60 €/); assert.match(t, /Crypto 31,4 % de 2 600 € de gain ≈ 816,40 €/); assert.match(propres(fiscal()), /data-n="94200"/); assert.match(nu(fiscalResume("tout")), /≈ 942 € d’impôt à prévoir/);
  E().actifs = E().actifs.slice(0, 1); assert.match(nu(fiscal()), /≈ 125,60 €/); assert.match(nu(Patrimoine.patrimoine()), /Mes ventes et mon impôt \d{4} ≈ 125,60 €/); partir("actif", { v: "ap" }); assert.match(propres(Actif.actif()), /data-a="fiscal"/);
  partir("recherche"); faire("rech-q", {}, { value: "impot" }); assert.match(nu(recherche()), /Mes ventes et mon impôt de l’année/); faire("rech-q", {}, { value: "" }); partir();
});

// --- un bien loué : rendement, et le loyer du mois en un geste ---------------------------------------------------
const { rendementLoyer, loyersAttendus } = await import("../app/js/calculs/rapporte.js"), { mesRevenus } = await import("../app/js/ecrans/rapporte.js"), un = (x) => x === null ? null : Math.round(x * 10) / 10;
test("24. le rendement d’un bien loué : brut sur l’achat et les travaux, net charges retirées, et rien d’inventé", () => {
  const r = rendementLoyer(T2note(), JOUR); assert.deepEqual([un(r.brut), un(r.net), r.base, r.loyersDe, r.chargesDe], [5.8, 5.1, 15600000, "notes", "notes"], "9 000 € sur 156 000 €, puis 7 900 €");
  const m = rendementLoyer({ ...T2note(), loyer: 80000, charges: 10000 }, JOUR); assert.deepEqual([m.loyers, m.charges, un(m.brut), un(m.net)], [960000, 120000, 6.2, 5.4], "le loyer du mois passe avant les loyers notés");
  assert.deepEqual([rendementLoyer(T2({ loyer: 75000 }), JOUR).net, rendementLoyer(T2({ loyer: 75000 }), JOUR).manque], [null, ["charges"]]); assert.equal(rendementLoyer(T2({ loyer: 75000, charges: 0 }), JOUR).net, 6); assert.deepEqual(rendementLoyer(T2({ loyer: 75000, cout: null }), JOUR).manque, ["cout", "charges"]);
  assert.equal(rendementLoyer(suite(T2({ depuis: "2026-10-01" }), [{ t: "revenu", montant: 70000, d: "2026-11-05" }]), JOUR).brut, null, "un mois de loyer n’est pas un an de loyers"); assert.equal(rendementLoyer({ ...T2(), classe: "residence" }, JOUR), null); assert.equal(rendementLoyer(suite(T2({ loyer: 75000 }), [{ t: "vente", montant: 18000000, d: JOUR }]), JOUR), null, "vendu");
});
test("24. les loyers à confirmer : le mois en cours, le mois d’avant quand on en notait déjà, jamais deux fois", () => {
  const a = T2({ loyer: 75000 }), mois = (x, j = JOUR) => loyersAttendus([x], j).map((l) => [l.mois, l.date]); assert.deepEqual(mois(a), [["2026-12", JOUR]]); assert.deepEqual(mois(T2()), [], "sans loyer donné, rien à demander");
  const b = suite(a, [{ t: "revenu", montant: 75000, d: "2026-10-04" }]); assert.deepEqual(mois(b), [["2026-11", "2026-11-30"], ["2026-12", JOUR]]); assert.deepEqual(mois(suite(b, [{ t: "revenu", montant: 74000, d: "2026-12-03" }])), [["2026-11", "2026-11-30"]]); assert.deepEqual(mois(b, "2027-01-02"), [["2026-12", "2026-12-31"], ["2027-01", "2027-01-02"]]); assert.deepEqual(mois(T2({ loyer: 75000, depuis: "2027-03-01" })), []);
  const lu = Mouv.relireActif({ ...a, loyer: "abc", charges: 12.4 }); assert.deepEqual(["loyer" in lu, lu.charges], [false, 12]);
});
test("24. la fiche d’un logement demande le loyer et les charges, sans « Quantité × prix » ni banque", () => {
  ouvrirMonde("vide", "patrimoine"); partir(); E().actifs = [T2({ maj: auj() }), compteCourant()]; faire("actif-modifier", { v: "t2" }); const f = feuilleDite(); assert.match(f, /Loyer par mois/); assert.match(f, /Charges par mois/); assert.doesNotMatch(f, /Quantité × prix|Banque ou plateforme/);
  saisirNb("ac-loyer", "750"); saisirNb("ac-charges", "95"); faire("ac-ok", {}, {}); assert.deepEqual([E().actifs[0].loyer, E().actifs[0].charges, E().actifs[0].ops], [75000, 9500, undefined], "rien n’est noté en silence");
  partir("actif", { v: "t2" }); const t = nu(Actif.actif()); assert.match(t, /Rendement brut 6 % par an/); assert.match(t, /Rendement net 5,2 % par an/); assert.match(t, /Brut : un an de loyers, divisé par le prix d’achat et les travaux/);
  toucher(Actif.actif(), "J’ai reçu 750 €"); assert.equal(E().actifs[0].ops.filter((o) => o.t === "revenu").length, 1); assert.equal(E().actifs[1].valeur, 175000, "le loyer arrive sur le seul compte"); partir("actif", { v: "t2" }); assert.doesNotMatch(nu(Actif.actif()), /J’ai reçu/); partir();
  faire("actif-modifier", { v: "t2" }); saisirNb("ac-loyer", ""); saisirNb("ac-charges", ""); faire("ac-ok", {}, {}); assert.deepEqual(["loyer" in E().actifs[0], "charges" in E().actifs[0]], [false, false], "et ça s’efface"); partir();
});
test("24. un logement vide : le mois se passe, sans revenir ni rien noter, et ça s’annule", () => {
  ouvrirMonde("vide", "patrimoine"); partir("rapporte"); E().actifs = [T2({ maj: auj(), loyer: 75000 }), compteCourant()]; toucher(mesRevenus(), "Passer"); assert.doesNotMatch(nu(mesRevenus()), /Loyers? à confirmer/); assert.deepEqual([E().actifs[0].sansLoyer, E().actifs[0].ops, E().actifs[1].valeur], [[auj().slice(0, 7)], undefined, 100000]); partir();
  assert.deepEqual(Mouv.relireActif(T2({ sansLoyer: ["2026-12", 5, "x"] })).sansLoyer, ["2026-12"]); assert.equal("sansLoyer" in Mouv.relireActif(T2({ sansLoyer: "?" })), false);
});
test("24. plusieurs loyers se confirment ensemble, et le rendement se lit dans « Ce que mon argent me rapporte »", () => {
  ouvrirMonde("vide", "patrimoine"); partir("rapporte"); E().actifs = [T2({ maj: auj(), loyer: 75000, charges: 0 }), T2({ id: "st", nom: "Studio", maj: auj(), loyer: 52000 }), compteCourant()];
  assert.match(nu(mesRevenus()), /Loyers à confirmer/); faire("loyers-recus", {}); assert.equal(E().actifs[2].valeur, 227000); assert.deepEqual(E().actifs.slice(0, 2).map((a) => a.ops.filter((o) => o.t === "revenu").length), [1, 1]); const t = nu(mesRevenus()); assert.doesNotMatch(t, /Loyers? à confirmer/); assert.match(t, /6 % brut, 6 % net par an/); partir();
});
