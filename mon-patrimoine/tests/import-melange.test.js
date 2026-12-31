// Plusieurs fichiers d'un coup, tous types mélangés : chacun est reconnu seul, aucun n'arrête les autres. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, E, M, propres, CLE } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { importer } = await import("../app/js/ecrans/importer.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), dit = () => nu(importer()), [AN, MM] = CLE.split("-"), j = (n) => `${String(n).padStart(2, "0")}/${MM}/${AN}`;
const F = (name, x) => { const b = typeof x === "string" ? new TextEncoder().encode(x) : x; return { name, size: b.length, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; }, vrai = (p) => new Uint8Array(readFileSync(new URL(p, import.meta.url)));
const attendre = async () => { for (let i = 0; i < 300 && (i < 4 || /imp-attente/.test(importer())); i++) await new Promise((ok) => setTimeout(ok, 25)); };
const partir = (v = "releve") => { nav.feuilles = []; nav.pile = []; nav.page = "importer"; nav.p = { v }; faire("imp-autre"); }, donner = async (L, a = "imp-fichier") => { faire(a, {}, { files: L, value: "" }); await attendre(); };
const RELEVE = `Date;Libellé;Montant\n${j(3)};CARTE CARREFOUR MARKET;-54,30\n${j(5)};PRLV LOYER AGENCE DU PARC;-720,00\n${j(8)};VIR SALAIRE SOCIETE EXEMPLE;2180,00\n`, SUITE = `Date;Libellé;Montant\n${j(3)};CARTE CARREFOUR MARKET;-54,30\n${j(12)};PRLV ELECTRICITE;-68,00\n`, LIGNES = "Nom;ISIN;Quantité;PRU;Cours\nETF Exemple;FR0011869353;12;30,5;35,25\n";
const PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]);

test("relevé, liste de placements, photo et PDF protégé ensemble : chacun à sa place, rien n’est perdu", async () => {
  monde("simple", "patrimoine"); partir(); const avant = E().actifs.length; await donner([F("releve.csv", RELEVE), F("placements.csv", LIGNES), F("photo.jpg", PHOTO), F("protege.pdf", vrai("./import-lecture/mdp.pdf")), F("placements-2.csv", LIGNES.replace("ETF Exemple", "Fonds Exemple").replace("FR0011869353", "FR0000120073"))]);
  assert.match(dit(), /Un mot de passe \? Fichier 4 sur 5 : protege\.pdf/); assert.match(dit(), /Passer ce fichier/); faire("imp-passer"); await attendre();
  assert.match(dit(), /photo\.jpg C’est une image, et ce navigateur ne sait pas les lire/); assert.match(dit(), /3 documents lus dont 2 listes de placements, juste après/); assert.match(dit(), /Ajouter un autre document/); assert.match(dit(), /3 opérations/);
  faire("imp-ok", {}, null); assert.ok(M().releves?.length, "le relevé est dans le mois"); assert.equal(nav.page, "importer"); assert.match(dit(), /Tes placements J’ai trouvé 2 lignes dans 2 documents/, "les listes s’ouvrent juste après, ensemble"); assert.match(dit(), /2 à vérifier/); assert.match(dit(), /Réponds d’abord en haut/);
  const [un, deux] = [...new Set([...importer().matchAll(/data-k="imp-q([^"]+)"/g)].map((m) => m[1]))]; faire("imp-env", { v: "cto", d: un }); assert.match(dit(), /1 à vérifier/); faire("imp-lignes-ok"); assert.equal(E().actifs.length, avant, "rien n’est écrit tant qu’un compte manque"); faire("imp-env", { v: "pea", d: deux }); assert.match(dit(), /Ajouter à mon patrimoine \(2\)/); faire("imp-lignes-ok");
  assert.equal(E().actifs.length, avant + 2); assert.deepEqual(E().actifs.slice(-2).map((a) => a.enveloppe), ["cto", "pea"]); assert.equal(nav.page, "patrimoine");
});
test("un fichier ajouté ensuite s’additionne, le même jour n’est pas compté deux fois, et un fichier se retire", async () => {
  monde("simple", "budget"); E().abo = { actif: true, formule: "mensuel" }; partir(); await donner([F("a.csv", RELEVE)]); assert.match(dit(), /3 opérations/); assert.doesNotMatch(dit(), /documents lus/);
  await donner([F("b.csv", SUITE)], "imp-encore"); assert.match(dit(), /2 documents lus/); const puces = [...importer().matchAll(/data-a="imp-compte" data-g="([^"]+)" data-v="([^"]+)"/g)].map((m) => ({ g: m[1], v: m[2] })), compte = M().comptes[0].id;
  for (const g of new Set(puces.map((p) => p.g))) faire("imp-compte", { g, v: compte }); assert.match(dit(), /J’ai rangé 4 opérations|Tout est rangé : 4 opérations|4 opérations/, "3 + 2, moins le même achat vu deux fois");
  const b = importer().match(/data-a="imp-oter" data-v="([^"]+)" aria-label="Retirer b\.csv"/)[1]; faire("imp-oter", { v: b }); assert.doesNotMatch(dit(), /documents lus/); assert.doesNotMatch(dit(), /b\.csv/);
});
test("le compte déjà choisi le reste quand on ajoute un fichier", async () => {
  monde("simple", "budget"); M().comptes.push({ id: "c-bis", nom: "Compte joint", solde: 1000 }); partir(); await donner([F("a.csv", RELEVE)]); const g = importer().match(/data-a="imp-compte" data-g="([^"]+)" data-v="c-bis"/)[1]; faire("imp-compte", { g, v: "c-bis" });
  await donner([F("b.csv", SUITE)], "imp-encore"); assert.match(importer(), /class="puce on" aria-pressed="true" data-a="imp-compte" data-g="[^"]+" data-v="c-bis"/, "la réponse donnée n’est pas redemandée");
});
test("sans le parcours patrimoine, les listes de placements sont expliquées en une seule carte, et le relevé passe quand même", async () => {
  monde("simple", "budget"); partir(); await donner([F("placements.csv", LIGNES), F("releve.csv", RELEVE), F("autres.csv", LIGNES)]); assert.match(dit(), /placements\.csv, autres\.csv Ce sont des listes de placements, pas des relevés de compte\. Elles se rangent dans le parcours « Tout mon patrimoine »/); assert.equal((importer().match(/Voir ce parcours/g) || []).length, 1); assert.match(dit(), /3 opérations/);
});
test("depuis l’onglet des placements : un relevé glissé par erreur est reconnu, et un fichier inconnu ne parle pas de colonnes de banque", async () => {
  monde("simple", "patrimoine"); partir("portefeuille"); await donner([F("releve.csv", RELEVE)]); assert.match(dit(), /Ton relevé/); assert.match(dit(), /3 opérations/);
  partir("portefeuille"); await donner([F("placements.csv", LIGNES)]); assert.match(dit(), /1 ligne dans placements\.csv/); partir("portefeuille"); await donner([F("note.txt", "bonjour\nceci est une note\n")]); assert.match(dit(), /note\.txt/); assert.doesNotMatch(dit(), /undefined|\bnull\b/);
});

// --- un seul bouton pour tout ---------------------------------------------------------------------------------
const LISTE = (L) => `Nom;ISIN;Quantité;PRU;Cours\n${L.join("\n")}\n`, MONDE = "ETF Exemple;FR0011869353;12;30,5;35,25", ACTION = "Action Exemple;FR0000120073;3;100;120", docs = () => [...new Set([...importer().matchAll(/data-k="imp-g([^"]+)"/g)].map((m) => m[1]))];
test("chaque liste va seule dans son compte : Linxea en assurance vie, Trade Republic en compte-titres, PEA en PEA", async () => {
  monde("vide", "patrimoine"); E().actifs = []; partir(); await donner([F("Linxea_export.csv", LISTE([MONDE])), F("trade_republic.csv", LISTE([ACTION, MONDE])), F("mon PEA.csv", LISTE([MONDE]))]);
  assert.match(dit(), /4 lignes dans 3 documents/); assert.match(dit(), /Assurance vie, Linxea 1 placement/); assert.match(dit(), /Compte-titres, Trade Republic 2 placements/); assert.doesNotMatch(dit(), /à vérifier|undefined|\bnull\b/); assert.match(dit(), /Trade Republic propose surtout ce compte, alors je l’ai mis là/, "ce qui est déduit se dit");
  faire("imp-lignes-ok"); assert.deepEqual(E().actifs.map((a) => [a.nom, a.enveloppe, a.plateforme]), [["ETF Exemple", "assurance-vie", "Linxea"], ["Action Exemple", "cto", "Trade Republic"], ["ETF Exemple", "cto", "Trade Republic"], ["ETF Exemple", "pea", ""]]);
});
test("le même document donné deux fois ne compte qu’une fois, et on peut choisir l’inverse", async () => {
  monde("vide", "patrimoine"); E().actifs = []; partir(); await donner([F("PEA.csv", LISTE([MONDE, ACTION])), F("PEA (1).csv", LISTE([MONDE, ACTION]))]); assert.match(dit(), /Déjà lue dans PEA\.csv/); assert.match(dit(), /Ajouter à mon patrimoine \(2\)/);
  const [, b] = docs(); faire("imp-l-a", { v: `${b}-0`, o: "" }); assert.match(dit(), /Ajouter à mon patrimoine \(3\)/); faire("imp-oter", { v: b }); assert.match(dit(), /2 lignes dans PEA\.csv/); faire("imp-lignes-ok"); assert.equal(E().actifs.length, 2);
});
test("un document ajouté après coup garde les réponses déjà données", async () => {
  monde("vide", "patrimoine"); E().actifs = []; partir("portefeuille"); await donner([F("export.csv", LISTE([MONDE]))]); assert.match(dit(), /Choisis d’abord le portefeuille/); faire("imp-env", { v: "per" });
  await donner([F("trade republic.csv", LISTE([ACTION]))], "imp-encore"); assert.match(dit(), /2 lignes dans 2 documents/); assert.match(dit(), /PER 1 placement, export\.csv/); await donner([F("releve.csv", RELEVE)], "imp-encore"); assert.match(dit(), /Ton relevé/); faire("imp-ok", {}, null); assert.match(dit(), /PER 1 placement, export\.csv/, "même après un relevé"); faire("imp-lignes-ok"); assert.deepEqual(E().actifs.map((a) => a.enveloppe), ["per", "cto"]);
});
test("à deux : le prénom écrit dans le document dit à qui il est, sinon on demande", async () => {
  monde("vide", "patrimoine"); E().actifs = []; E().personnes = [{ id: "p1", nom: "Alix" }, { id: "p2", nom: "Camille" }]; partir(); await donner([F("PEA Camille.csv", LISTE([MONDE])), F("trade republic.csv", LISTE([ACTION]))]);
  assert.match(dit(), /PEA, Camille/); assert.match(dit(), /1 à vérifier/); assert.match(dit(), /Il est à qui \? Alix Camille Sans réponse, je le mets chez Alix/); const q = importer().match(/data-k="imp-q([^"]+)"/)[1]; faire("imp-l-qui", { v: "p2", d: q }); assert.doesNotMatch(dit(), /à vérifier/); faire("imp-lignes-ok"); assert.deepEqual(E().actifs.map((a) => a.qui), ["p2", "p2"]);
});
test("une valeur seule, pour une ligne suivie en parts : les parts restent, et un grand saut se demande", async () => {
  const VAL = (v) => `Nom;ISIN;Valeur\nETF Exemple;FR0011869353;${v}\n`, poser = async (v) => { monde("vide", "patrimoine"); E().actifs = [{ id: "x", classe: "etf", nom: "ETF Exemple", enveloppe: "pea", plateforme: "", quantite: 12, prix: 3500, prixAchat: 3000, valeur: null, cout: null, ref: { type: "isin", code: "FR0011869353" } }]; partir(); await donner([F("PEA.csv", VAL(v))]); };
  await poser("426,00"); faire("imp-lignes-ok"); assert.equal(E().actifs[0].quantite, 12); assert.equal(Math.round(E().actifs[0].prix), 3550);
  await poser("840,00"); assert.match(dit(), /Tu as toujours 12 parts \?/); faire("imp-l-parts", { v: importer().match(/data-a="imp-l-parts" data-v="([^"]+)"/)[1] }); assert.doesNotMatch(dit(), /à vérifier/); faire("imp-lignes-ok"); assert.equal(E().actifs[0].prix, 7000);
});
test("autant de documents qu’on veut : quarante relevés d’un coup", async () => {
  monde("simple", "patrimoine"); partir(); await donner(Array.from({ length: 40 }, (_, i) => F(`r${i}.csv`, `Date;Libellé;Montant\n${j(1 + (i % 20))};CARTE MAGASIN ${i};-${10 + i},00\n${j(2 + (i % 20))};CARTE CAFE ${i};-3,00\n`))); assert.match(dit(), /40 documents lus/);
});
test("l’écran du choix : un seul bouton pour tout, et ce qu’on peut donner", () => {
  monde("simple", "patrimoine"); partir(); assert.match(dit(), /Importer mes documents/); assert.match(dit(), /Choisir mes documents/); assert.match(dit(), /Placements PEA, compte-titres, assurance vie, crypto/); assert.equal((importer().match(/type="file"/g) || []).length, 1); assert.doesNotMatch(importer(), /imp-type"/);
  monde("simple", "budget"); partir(); assert.doesNotMatch(dit(), /PEA|assurance vie/);
});
test("un classeur avec une feuille par compte donne un document par compte ; un résumé n’est pas compté en plus", async () => {
  const feuille = (nom, L) => `<Worksheet ss:Name="${nom}"><Table>${[["Nom", "ISIN", "Quantité", "PRU", "Cours"], ...L].map((l) => `<Row>${l.map((c) => `<Cell><Data ss:Type="${typeof c === "number" ? "Number" : "String"}">${c}</Data></Cell>`).join("")}</Row>`).join("")}</Table></Worksheet>`, livre = (...X) => `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${X.join("")}</Workbook>`, A = ["ETF Exemple", "FR0011869353", 12, 30.5, 35.25], B = ["Action Exemple", "FR0000120073", 3, 100, 120];
  monde("vide", "patrimoine"); E().actifs = []; partir(); await donner([F("mes comptes.xls", livre(feuille("Résumé", [A, B]), feuille("PEA", [A]), feuille("Compte-titres", [B])))]); assert.match(dit(), /2 lignes dans 2 documents/); assert.doesNotMatch(dit(), /à vérifier/); faire("imp-lignes-ok"); assert.deepEqual(E().actifs.map((a) => [a.nom, a.enveloppe]).sort(), [["Action Exemple", "cto"], ["ETF Exemple", "pea"]]);
});
test("une sortie se range en « Investissement » ou en « DCA » : pas une dépense, retenu pour la suite, absent du parcours budget", async () => {
  const L = `Date;Libellé;Montant\n${j(2)};Exécution Ordre d'achat Private Markets;-23,00\n${j(3)};Exécution Ordre d'achat Private Markets;-31,00\n${j(4)};Savings plan execution ETF Exemple;-100,00\n${j(5)};CARTE CARREFOUR MARKET;-54,30\n${j(6)};VIR PLATEFORME INVEST EXEMPLE;-40,00\n`, ouvre = (r) => { const id = [...importer().matchAll(/<button class="imp-op" data-k="([^"]+)"[^>]*><span>([^<]+)/g)].find((m) => r.test(propres(m[2])))?.[1]; assert.ok(id, String(r)); faire("imp-ranger", { v: id }); return nu(nav.feuilles.at(-1).vue()); };
  const toucher = (t) => { const h = nav.feuilles.at(-1).vue(), b = [...h.matchAll(/<button class="puce ([^"]*)" data-a="imp-dire" data-v="f" data-i2="(\d+)">(?:<svg.*?<\/svg>)?([^<]*)/gs)].find((m) => m[3].trim() === t); assert.ok(b, `« ${t} » est proposé`); faire("imp-dire", { v: "f", i2: b[2] }); };
  for (const p of ["epargne", "patrimoine"]) {
    monde("simple", p); E().appris = undefined; partir(); await donner([F("r.csv", L)]); assert.match(dit(), /Investissements de l’argent placé/); assert.match(dit(), /DCA de l’argent placé/, "un plan automatique est un DCA");
    const f = ouvre(/Private Markets/); assert.match(f, /De l’argent placé Investissement DCA Mis de côté Pas compté dans tes dépenses/); assert.ok(f.indexOf("De l’argent placé") < f.indexOf("Une dépense"), "en premier quand la ligne y ressemble");
    toucher("DCA"); assert.match(dit(), /DCA de l’argent placé, pas des dépenses 154 €/, "les deux lignes suivent"); const g = ouvre(/Carrefour/i); assert.ok(g.indexOf("De l’argent placé") > g.indexOf("Une dépense"), "après les dépenses pour des courses"); nav.feuilles = [];
    if (/imp-doute/.test(importer())) { assert.match(dit(), /Investissement DCA/); const d = importer().match(/data-a="imp-dire" data-v="([^"]+)" data-i2="0">Investissement/); assert.ok(d); faire("imp-dire", { v: d[1], i2: "0" }); }
    const dep = M().depenses.flatMap((d) => d.ops || []).length; faire("imp-ok", {}, null); const V = M().versements.filter((v) => v.sig); assert.deepEqual(V.map((v) => [v.montant, v.sorte]).sort((a, b) => a[0] - b[0]), [[2300, "DCA"], [3100, "DCA"], [4000, "Investissement"], [10000, "DCA"]]); assert.equal(M().depenses.flatMap((d) => d.ops || []).length, dep + 1, "une seule dépense : les courses");
    const M2 = MM === "01" ? "12" : String(+MM - 1).padStart(2, "0"), A2 = MM === "01" ? +AN - 1 : AN; nav.feuilles = []; partir(); await donner([F("r2.csv", `Date;Libellé;Montant\n02/${M2}/${A2};Exécution Ordre d'achat Private Markets;-23,00\n`)]); assert.match(dit(), /DCA de l’argent placé, pas des dépenses 23 €/, "retenu au prochain import");
  }
  monde("simple", "budget"); E().abo = { actif: true, formule: "mensuel" }; E().appris = undefined; partir(); await donner([F("r.csv", L)]); assert.doesNotMatch(dit() + ouvre(/Carrefour/i), /Investissement|DCA|placé/); nav.feuilles = [];
});
// Un relevé sans solde demande de le recopier : la fiche s'ouvre un instant après, et « Annuler » attend tant qu'elle est là. On la referme, sinon l'essai ne finit jamais.
test("un relevé sans solde : la fiche pour le recopier s’ouvre, et se referme", async () => {
  await new Promise((ok) => setTimeout(ok, 500)); assert.ok(nav.feuilles.every((f) => f.cle === "soldes"), "aucune autre fiche ne s’ouvre seule"); nav.feuilles = []; nav.pile = [];
});
