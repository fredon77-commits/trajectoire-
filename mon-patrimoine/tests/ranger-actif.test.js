// Ranger son patrimoine : les règles, sans écran. Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict";
import { CLASSES, ENVELOPPES, GROUPES } from "../app/js/contenu/classes.js";
import { classeDe, clePortefeuille, contratsA, enveloppeDe, familleDe, relireActif, relirePortefeuilles, renommerPortefeuille } from "../app/js/calculs/mouvements.js";
import { integrer, rapprocher } from "../app/js/calculs/rapprocher.js";
import { lignesExport, relireExport } from "../app/js/calculs/tableau-export.js";
import * as R from "../app/js/calculs/ranger-actif.js";
const a = (id, classe, nom, valeur = 100000, o = {}) => ({ id, classe, nom, valeur, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...o });
const foyer = () => ({ parcours: "patrimoine", courant: "2099-03", personnes: [{ id: "p1", nom: "Alix" }, { id: "p2", nom: "Noa" }], mois: {}, contrats: [], actifs: [a("a1", "autre", "Contrat Exemple 7"), a("a2", "autre", "Plateforme Exemple"), a("b1", "etf", "ETF Monde Exemple", null, { enveloppe: "pea", plateforme: "Courtier Exemple", qui: "p1", quantite: 10, prix: 5000, prixAchat: 4000, ops: [{ id: "o1", d: "2098-01-05", t: "achat", q: 10, montant: 40000 }] }), a("c1", "livret-a", "Livret A"), a("d1", "credit-immo", "Crédit maison", 5000000), a("e1", "etf", "ETF sans compte")] });
const l = (E, id) => E.actifs.find((x) => x.id === id);
test("ce qui attend sa place : sans type ou sans portefeuille ; jamais un crédit, un livret, ni une ligne laissée exprès", () => {
  const E = foyer(); assert.deepEqual(E.actifs.filter(R.aRanger).map((x) => x.id), ["a1", "a2", "e1"]); assert.equal(R.aRanger({ ...l(E, "a1"), range: true }), false); assert.equal(R.aRanger({ ...l(E, "a1"), genre: "Troupeau" }), false); for (const c of ["voiture", "residence", "or", "bitcoin", "perco", "pel"]) assert.equal(R.aRanger(a("x", c, "x")), c === "pel" ? false : R.places(CLASSES.find((z) => z.id === c)).length > 0 && enveloppeDe(a("x", c, "x")) === "autre", c);
});
test("chaque type a des portefeuilles qui existent, et chaque portefeuille a des types", () => {
  const ids = ENVELOPPES.map((e) => e.id); for (const c of CLASSES) for (const e of R.places(c)) assert.ok(ids.includes(e), `${c.id} ${e}`); for (const e of ids.filter((x) => x !== "livret")) assert.ok(R.typesPour(e).length, e); for (const g of GROUPES.filter((x) => x.id !== "dettes")) { assert.ok(R.typesDe(g.id).length, g.id); const c = CLASSES.find((x) => x.id === R.classeLibre({ groupe: g.id })); assert.ok(c && c.groupe === g.id, `le type libre de ${g.id} reste dans sa famille`); }
});
test("déplacer garde l'histoire : mouvements, prix, lien ; ce qui n'a pas de sens dans la nouvelle place s'en va", () => {
  const E = foyer(); l(E, "b1").lien = { source: "x", id: "9" }; const x = R.deplacer(E, "b1", { enveloppe: "cto", plateforme: "Autre Courtier", qui: "p2" }); assert.deepEqual([x.enveloppe, x.plateforme, x.qui, x.classe], ["cto", "Autre Courtier", "p2", "etf"]); assert.equal(x.ops.length, 1); assert.equal(x.prixAchat, 4000); assert.deepEqual(x.lien, { source: "x", id: "9" });
  assert.equal(R.deplacer(E, "b1", { classe: "voiture" }).enveloppe, null); assert.equal(R.deplacer(E, "b1", { classe: "bitcoin" }).enveloppe, "crypto"); assert.equal(R.deplacer(E, "b1", { classe: "credit-immo" }).classe, "bitcoin", "rien ne devient une dette"); assert.equal(R.deplacer(E, "zz", { classe: "etf" }), null);
});
test("un type nommé par la personne se lit partout, garde les règles de sa famille, et part quand le type change", () => {
  const E = foyer(), x = R.deplacer(E, "a2", { classe: R.classeLibre({ groupe: "projets" }), genre: "  Club\u0000 deal | " }); assert.equal(x.genre, "Club deal"); assert.equal(classeDe(x).nom, "Club deal"); assert.equal(classeDe(x).id, "crowdlending"); assert.equal(familleDe(x), "projets"); assert.equal(x.enveloppe, "crowdfunding"); assert.equal(R.aRanger(x), false);
  const y = relireActif(JSON.parse(JSON.stringify(x))); assert.equal(classeDe(y).nom, "Club deal"); assert.equal("genre" in relireActif({ ...x, genre: 12 }), false); assert.equal(R.deplacer(E, "a2", { classe: "etf" }).genre, undefined);
});
test("un nom déjà connu redevient le type de la liste", () => { for (const [n, id] of [["crowdlending", "crowdlending"], ["ASSURANCE VIE", "assurance-vie"], ["tracker", "etf"], ["Livret A", "livret-a"]]) assert.equal(R.classeDitePar(n)?.id, id, n); assert.equal(R.classeDitePar("Club deal"), null); assert.equal(R.classeDitePar(" "), null); });
test("une ligne comptée en parts ne devient pas un contrat entier", () => { const E = foyer(); assert.ok(!R.typesPour("assurance-vie", l(E, "b1")).some((c) => c.contrat)); assert.ok(R.typesPour("assurance-vie", l(E, "a1")).some((c) => c.id === "assurance-vie")); });
test("les portefeuilles créés d'avance : visibles, sans doublon, remplis puis oubliés, relus au rechargement", () => {
  const E = foyer(); assert.equal(R.creer(E, { enveloppe: "pea", plateforme: "Courtier Exemple", qui: "p1" }), false, "il l'a déjà"); assert.equal(R.creer(E, { enveloppe: "per", plateforme: "Assureur Exemple", qui: "p1" }), true); assert.equal(R.creer(E, { enveloppe: "per", plateforme: "assureur exemple", qui: "p1" }), false); assert.equal(R.creer(E, { enveloppe: "livret" }), false); assert.equal(R.creer(E, { enveloppe: "nimporte" }), false);
  const v = R.endroits(E).find((x) => x.vide); assert.equal(v.enveloppe, "per"); assert.ok(R.arbre(E, []).familles.some((g) => g.id === "retraite" && g.B[0].L.length === 0)); E.portefeuilles = relirePortefeuilles(JSON.parse(JSON.stringify([...E.portefeuilles, null, 3, { enveloppe: "x" }]))); assert.equal(E.portefeuilles.length, 1);
  R.deplacer(E, "a1", { classe: "fonds-euros", enveloppe: "per", plateforme: "Assureur Exemple", qui: "p1" }); assert.equal(E.portefeuilles.length, 0); assert.equal(clePortefeuille(l(E, "a1"), "p1"), v.cle); R.creer(E, { enveloppe: "cto", plateforme: "Z", qui: "p1" }); R.oublier(E, R.endroits(E).find((x) => x.vide).cle); assert.equal(E.portefeuilles.length, 0);
});
test("les versements du DCA à venir suivent la ligne ; ceux déjà cochés et les mois passés restent écrits comme ils ont été faits", () => {
  const E = foyer(), p = (id, fait) => ({ id, nom: "ETF Monde Exemple", actif: "b1", enveloppe: "pea", plateforme: "Courtier Exemple", montant: 5000, fait }); E.mois = { "2099-02": { plan: { lignes: [p("v0", false)] } }, "2099-03": { plan: { lignes: [p("v1", true), p("v2", false)] } } };
  R.deplacer(E, "b1", { enveloppe: "cto", plateforme: "Autre Courtier" }); const L = E.mois["2099-03"].plan.lignes; assert.equal(L[0].enveloppe, "pea"); assert.deepEqual([L[1].enveloppe, L[1].plateforme], ["cto", "Autre Courtier"]); assert.equal(E.mois["2099-02"].plan.lignes[0].enveloppe, "pea");
});
test("les frais du contrat suivent quand tout le portefeuille part", () => { const E = foyer(); const C = () => contratsA(E, clePortefeuille(l(E, "b1"), "p1")); E.contrats = [{ enveloppe: "pea", plateforme: "Courtier Exemple", qui: "p1", frais: { t: 0.4 } }]; assert.equal(C().length, 1); renommerPortefeuille(E, clePortefeuille(l(E, "b1"), "p1"), { enveloppe: "cto", plateforme: "Neuf", qui: "p1" }); assert.equal(C()[0]?.frais.t, 0.4); R.deplacer(E, "b1", { enveloppe: "per", plateforme: "Encore" }); assert.equal(C()[0]?.frais.t, 0.4); });
test("l'arbre : ce qui attend, puis les familles ; chaque ligne une seule fois, les totaux tombent juste", () => {
  const E = foyer(), P = E.actifs.filter((x) => !classeDe(x).dette).map((x) => ({ id: x.id, a: x, valeur: x.valeur || 50000 })), T = R.arbre(E, P), vus = [...T.attend, ...T.familles.flatMap((g) => g.B.flatMap((b) => b.L))].map((p) => p.id).sort(); assert.deepEqual(vus, P.map((p) => p.id).sort()); assert.equal(T.familles.reduce((t, g) => t + g.total, 0) + T.attend.reduce((t, p) => t + p.valeur, 0), P.reduce((t, p) => t + p.valeur, 0));
});
test("une ligne reliée à une lecture automatique reste où la personne l'a mise, même après une nouvelle lecture", () => {
  const E = { ...foyer(), actifs: [] }, lue = (v) => ({ nom: "Contrat Exemple 7", valeur: v, enveloppe: null, classe: null, plateforme: "", lien: { source: "x", id: "77", compte: "9", lu: "2099-03-02", vu: { valeur: v } } }); let n = 0; const lire = (v) => { const X = rapprocher([lue(v)], E.actifs, { premier: "p1", date: "2099-03-02" }); integrer(E, X, { jour: "2099-03-02", id: () => `n${n++}` }); };
  lire(100000); assert.equal(E.actifs.length, 1); R.deplacer(E, E.actifs[0].id, { classe: "assurance-vie", enveloppe: "assurance-vie", plateforme: "Banque Exemple" }); lire(120000); assert.equal(E.actifs.length, 1); assert.deepEqual([E.actifs[0].classe, E.actifs[0].enveloppe, E.actifs[0].plateforme], ["assurance-vie", "assurance-vie", "Banque Exemple"]);
});
test("un tableau exporté puis relu garde le type nommé", () => {
  const E = foyer(); R.deplacer(E, "a2", { classe: "crowdlending", genre: "Club deal" }); const T = lignesExport(E, { jour: "2099-03-02" }), csv = `\ufeff${T.map((x) => x.map((y) => `"${String(y ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n")}`, x = relireExport(new TextEncoder().encode(csv)); const y = x.lignes.find((z) => z.nom === "Plateforme Exemple"); assert.equal(y.classe, "crowdlending"); assert.equal(y.fiche.genre, "Club deal");
});

// --- avec une IA ---
const bloc = (...L) => ["Voilà :", "```", "MON CAP RANGEMENT", ...L, "FIN", "```"].join("\n"), num = (E, id) => R.rangeables(E).find((x) => x.id === id).n;
test("le message : tous les noms, ceux à ranger marqués, jamais un montant ; collé tel quel, ce n'est pas une réponse", () => {
  const E = foyer(); for (const direct of [false, true]) { const t = R.demander(E, { jour: "2099-03-02", direct }); for (const x of ["Contrat Exemple 7 | ? |", "ETF Monde Exemple", "à ranger", "MON CAP RANGEMENT"]) assert.ok(t.includes(x), x); assert.ok(!/Crédit maison/.test(t), "pas les crédits"); assert.ok(!/1\s?000|50\s?000|\b(?:100000|50000|5000)\b|€/.test(t), "aucun montant"); assert.equal(R.estDemande(t), true); assert.ok(!R.lire(t)?.L.length); assert.ok(!/—|undefined|NaN|null/.test(t)); }
  assert.ok(!R.demander(E, { jour: "x", seuls: new Set(["a1"]) }).includes("ETF Monde Exemple"));
});
test("la réponse : type de la liste, type inconnu avec sa famille, compte, établissement ; ce qui ne change rien se tait", () => {
  const E = foyer(), x = R.lire(bloc(`LIGNE | ${num(E, "a1")} | type=Assurance vie (contrat entier) | compte=Assurance vie | etablissement=Banque Exemple | nom=Contrat Exemple 7`, `- LIGNE | ${num(E, "a2")} | type=Club deal | famille=Prêts et entreprises | compte= | etablissement= | nom=Plateforme Exemple`, `LIGNE | ${num(E, "b1")} | type=ETF (tracker) | compte=PEA | etablissement=Courtier Exemple | nom=ETF Monde Exemple`)); assert.equal(x.coupe, false); const p = R.proposer(E, x.L); assert.deepEqual(p.L.map((y) => y.id), ["a1", "a2"]); assert.deepEqual(p.perdus.map((y) => y.id), ["e1"]);
  for (const y of p.L) R.deplacer(E, y.id, y.faire); assert.deepEqual([l(E, "a1").classe, l(E, "a1").enveloppe, l(E, "a1").plateforme], ["assurance-vie", "assurance-vie", "Banque Exemple"]); assert.equal(classeDe(l(E, "a2")).nom, "Club deal"); assert.deepEqual(R.proposer(E, x.L).L, [], "la même réponse, deux fois : plus rien à faire");
});
test("une réponse bancale ne range rien de travers", () => {
  const E = foyer(), P = (...L) => R.proposer(E, R.lire(bloc(...L))?.L || []).L; assert.deepEqual(P(`LIGNE | ${num(E, "a1")} | type=Assurance vie | nom=ETF sans compte autre`), [], "le numéro et le nom ne vont pas ensemble"); assert.deepEqual(P("LIGNE | 99 | type=ETF | nom=Inconnu"), []); assert.deepEqual(P(`LIGNE | ${num(E, "a1")} | type=Crédit immobilier | nom=Contrat Exemple 7`), []); assert.deepEqual(P(`LIGNE | ${num(E, "a1")} | type=? | compte=aucun | etablissement=inconnu`), []); assert.deepEqual(P(`LIGNE | ${num(E, "a1")} | type=Truc bizarre | nom=Contrat Exemple 7`), [], "un type inconnu sans famille");
  assert.equal(R.lire("bonjour"), null); assert.equal(R.lire(bloc(`LIGNE | 1 | type=ETF`).replace("FIN", "")).coupe, true); const y = P(`LIGNE | ${num(E, "e1")} | compte=PEA | nom=ETF sans compte`); assert.deepEqual(y[0].faire, { enveloppe: "pea" }); assert.deepEqual(P(`LIGNE | ${num(E, "e1")} | compte=Compte crypto | nom=ETF sans compte`), [], "un ETF ne va pas dans un compte crypto");
});
test("un nom caché à l'IA se retrouve quand même", () => { const E = foyer(); l(E, "a1").nom = "Contrat 5550001234"; const net = (t) => String(t).replace(/\d{6,}/g, "•••"), L = R.lire(bloc(`LIGNE | ${num(E, "a1")} | type=Assurance vie | nom=Contrat •••`)).L; assert.equal(R.proposer(E, L, { net }).L[0]?.id, "a1"); });
test("le private equity est un portefeuille comme un autre : un fonds peut y aller, et « non coté » le désigne", () => {
  assert.ok(R.places(CLASSES.find((c) => c.id === "fonds")).includes("private-equity")); const E = foyer(), P = (...L) => R.proposer(E, R.lire(bloc(...L))?.L || []).L, y = P(`LIGNE | ${num(E, "e1")} | type=Fonds | compte=Non coté | nom=ETF sans compte`);
  assert.equal(y[0]?.faire.enveloppe, "private-equity");
});
