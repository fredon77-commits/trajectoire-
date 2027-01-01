// Lire des captures d'écran et des photos : Pépite le fait seule, sur l'appareil. Rien ne part, aucun accord à donner, chaque chose va dans son compte, rien n'est perdu en silence. Les mots lus sont faux, tout est inventé ; la vraie lecture se mesure dans un navigateur.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, E, M, propres } = await import("./pepite-aide.js"), { faire, nav } = await import("../app/js/ui.js"), { importer } = await import("../app/js/ecrans/importer.js"), { plus } = await import("../app/js/ecrans/plus.js");
const Oeil = await import("../app/js/services/oeil.js"), Catalogue = await import("../app/js/services/catalogue.js"), { ranger, jourVu, isinJuste, chiffre } = await import("../app/js/calculs/lecture/vu.js"), { ensemble } = await import("../app/js/calculs/lecture/ensemble.js"), { auj, relire } = await import("../app/js/etat.js"), { ecran, courtier, compte, accueil } = await import("./images-aide.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), dit = () => nu(importer()), J = auj();
const F = (name, n = 0) => { const b = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, n]); return { name, size: b.length, arrayBuffer: async () => b.buffer.slice(0) }; };
const attendre = async () => { for (let i = 0; i < 300 && (i < 4 || /imp-attente|imp-lit/.test(importer())); i++) await new Promise((ok) => setTimeout(ok, 15)); };
const partir = (v = "releve") => { nav.feuilles = []; nav.pile = []; nav.page = "importer"; nav.p = { v }; faire("imp-autre"); }, donner = async (L) => { faire("imp-fichier", {}, { files: L, value: "" }); await attendre(); };
// Un faux lecteur : il rend des mots tout prêts, un écran par image, ou une phrase quand l'image ne se lit pas.
const VUS = [], poser = (P) => { VUS.length = 0; Oeil.brancher({ possible: () => true, preparer: () => {}, lire: async (B, o) => { VUS.push(B.map((b) => [b.name, b.type])); if (typeof P === "function") return P(B, o); return B.map((b, i) => { o.suivre({ fait: i, total: B.length, part: i / B.length, nom: b.name }); const x = P[i]; return typeof x === "string" ? { nom: b.name, l: 0, h: 0, mots: [], ms: 1, erreur: x } : { nom: b.name, ...x, ms: 1, erreur: null }; }); } }); };
const TR = [courtier("1500,00 €", [["Monde Exemple (Acc)", "1000,00 €", "25,00%"], ["Société Exemple", "400,00 €", "-20,00%"]], { achat: true }), courtier(null, [["Société Exemple", "400,00 €", "-20,00%"], ["Espèces", "100,00 €"]], { achat: true })];
const BANQUE = compte("Compte courant 1234", "812,50 €", [["Aujourd’hui", [["Boulangerie Test", "-6,80 €"], ["Supermarché Test", "-54,30 €"]]]]);
// Une réponse déjà toute faite pour chaque question « C'est quel type de placement ? ».
const typer = (T) => { for (const [nom, classe] of T) { const m = importer().split('class="carte imp-doute"').slice(1).find((x) => x.includes(nom)), k = m?.match(/data-a="imp-l-classe" data-v="([^"]+)"/)?.[1]; if (k) faire("imp-l-classe", { v: k, o: classe }); } };

test("sans lecteur d’images, elles sont refusées clairement ; avec, elles sont lues tout de suite, sans rien demander ni envoyer", async () => {
  Oeil.brancher({ possible: () => false, preparer: () => {}, lire: async () => [] }); monde("simple", "patrimoine"); partir("portefeuille"); await donner([F("a.jpg")]); assert.match(dit(), /a\.jpg C’est une image, et ce navigateur ne sait pas les lire/); assert.doesNotMatch(dit(), /Choisir des photos/);
  const sorties = [], avant = globalThis.fetch; globalThis.fetch = async (u) => { sorties.push(String(u)); throw new Error("rien ne sort"); };
  try { poser(TR); monde("simple", "patrimoine"); E().actifs = []; partir("portefeuille"); assert.match(dit(), /Choisir des photos ou des captures/); assert.match(dit(), /même les images\. Ils ne sont envoyés nulle part/); await donner([F("a.jpg"), F("b.jpg", 1)]); } finally { globalThis.fetch = avant; }
  assert.deepEqual(VUS, [[["a.jpg", "image/jpeg"], ["b.jpg", "image/jpeg"]]]); assert.match(dit(), /Tes placements/); assert.doesNotMatch(dit(), /accept|Claude/i); assert.deepEqual(sorties.filter((u) => !/^donnees\//.test(u)), [], "aucune image ne sort");
});
test("plus aucun réglage ni accord : l’ancien est effacé des données", () => {
  assert.doesNotMatch(nu(plus()).replace(/Avec ou sans IA \?.*?Qu’est-ce qui change \?/, ""), /images|photos/i); const x = JSON.parse(JSON.stringify(E())); x.reglages.photos = { oui: true, le: J, v: 1 }; assert.equal("photos" in relire(x).reglages, false);
  for (const f of ["app/js/services/oeil.js", "app/js/services/regard.js", "app/js/ecrans/importer.js", "outils/beta/beta.js"]) assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), /claude\.use\("sample"|envoie mes photos|brancherOeil/, f);
});
test("deux captures d’un courtier : un seul compte, le bon, chaque ligne une fois, le prix payé calculé", async () => {
  poser(TR); monde("simple", "patrimoine"); E().actifs = []; partir("portefeuille"); await donner([F("Screenshot_1_TradeRepublic.jpg"), F("Screenshot_2_TradeRepublic.jpg", 1)]);
  assert.match(dit(), /Tes placements/); assert.match(importer(), /class="puce on" aria-pressed="true" data-a="imp-env" data-v="cto"/); typer([["Monde Exemple", "etf"], ["Société Exemple", "action"]]); assert.match(dit(), /3 nouvelles lignes/); assert.match(dit(), /Lu sur une image/);
  faire("imp-lignes-ok"); assert.deepEqual(E().actifs.map((a) => [a.classe, a.enveloppe, a.plateforme, a.valeur, a.cout]), [["etf", "cto", "Trade Republic", 100000, 80000], ["action", "cto", "Trade Republic", 40000, 50000], ["especes-titres", "cto", "Trade Republic", 10000, null]]); assert.equal(E().actifs[0].nom, "Monde Exemple (Acc)");
  poser([TR[0]]); partir("portefeuille"); await donner([F("TradeRepublic.jpg")]); assert.match(dit(), /Rien n’a changé|C’est à jour/, "rien n’est compté deux fois");
});
test("le même placement dans deux captures : compté une fois si c’est le même montant, deux fois si les montants n’ont rien à voir", async () => {
  const deux = async (a, b) => { poser([courtier(null, [["Bitcoin", a, "1,00%"], ["Ethereum", "300,00 €", "2,00%"]], { titre: "Mes cryptos" }), courtier(null, [["Bitcoin", b, "1,00%"], ["Exemple Monde ETF", "90,00 €", "2,00%"]], { titre: "Portefeuille" })]); monde("simple", "patrimoine"); E().actifs = []; partir("portefeuille"); await donner([F("a.jpg"), F("b.jpg", 1)]); return dit(); };
  const un = await deux("645,99 €", "645,99 €"), autre = await deux("645,99 €", "1034,12 €"); assert.match(un, /645,99 €/); assert.match(un, /1 035,99 €/, "Bitcoin une seule fois"); assert.doesNotMatch(autre, /Déjà lue dans/); assert.match(autre, /Total de ces lignes 4 placements dans 2 documents 2 070,11 €/);
});
test("un titre connu n’a pas de question à poser : le catalogue donne son type, jamais un code ni un prix", async () => {
  await Catalogue.ouvrir(null, async (n) => readFileSync(new URL(`../app/donnees/${n}.txt`, import.meta.url), "utf8")); poser([courtier(null, [["LVMH", "402,10 €", "-9,85%"], ["Air Liquide", "318,66 €", "4,02%"], ["Amazon", "1210,00 €", "2,60%"], ["Zzyx Inconnue", "10,00 €", "1,00%"]])]);
  monde("simple", "patrimoine"); E().actifs = []; partir("portefeuille"); await donner([F("TradeRepublic.jpg")]); assert.equal((dit().match(/C’est quel type de placement/g) || []).length, 1); assert.match(dit(), /Zzyx Inconnue .*C’est quel type de placement/); typer([["Zzyx Inconnue", "fonds"]]); faire("imp-lignes-ok");
  assert.deepEqual(E().actifs.map((a) => [a.nom, a.classe, a.ref?.code ?? null, a.valeur]), [["LVMH", "action", null, 40210], ["Air Liquide", "action", null, 31866], ["Amazon", "action", null, 121000], ["Zzyx Inconnue", "fonds", null, 1000]]);
});
test("un compte noté en un seul montant, puis son détail : le même argent n’est jamais compté deux fois", async () => {
  poser(TR); monde("simple", "patrimoine"); E().actifs = [{ id: "g1", classe: "cto", nom: "Compte-titres", valeur: 150000, cout: null, enveloppe: "cto", plateforme: "", maj: J, ops: [{ id: "r1", d: J, t: "revenu", montant: 500 }] }]; partir("portefeuille"); await donner([F("TradeRepublic_1.jpg"), F("TradeRepublic_2.jpg", 1)]); typer([["Monde Exemple", "etf"], ["Société Exemple", "action"]]);
  assert.match(dit(), /déjà noté en un seul montant/); assert.match(dit(), /C’est le même argent \?/); assert.match(dit(), /Réponds d’abord en haut/); faire("imp-lignes-ok"); assert.equal(E().actifs.length, 1, "rien n’est écrit sans la réponse");
  faire("imp-l-double", { v: "g1", o: "oui" }); faire("imp-lignes-ok"); const g = E().actifs.find((a) => a.id === "g1"); assert.equal(g.valeur, 0); assert.equal(g.ops.length, 1, "le dividende reste"); assert.equal(E().actifs.reduce((t, a) => t + (a.valeur || 0), 0), 150000);
});
test("un écran d’accueil de banque : le compte courant dans le mois, le PEA et l’assurance vie dans le patrimoine", async () => {
  poser([accueil([["Compte courant", "812,50 €", "1234"], ["PEA", "5000,00 €"], ["Assurance vie Horizon", "12000,00 €"], ["Prêt auto", "-4000,00 €"]]), BANQUE]);
  monde("simple", "patrimoine"); E().actifs = [{ id: "p1", classe: "pea", nom: "Mon PEA", valeur: 480000, enveloppe: "pea", plateforme: "", maj: "2025-01-10" }]; const n = E().actifs.length; partir(); await donner([F("accueil.png"), F("operations.png", 1)]);
  assert.match(dit(), /Ton relevé/); assert.match(dit(), /2 opérations/); assert.match(dit(), /« Prêt auto » est un crédit/); for (const g of importer().matchAll(/data-a="imp-compte" data-g="([^"]+)" data-v="non"/g)) faire("imp-compte", { g: g[1], v: M().comptes[0].id }); faire("imp-ok", {}, null);
  assert.equal(nav.page, "importer"); assert.match(dit(), /Mon PEA/, "le PEA déjà noté est reconnu, pas ajouté une deuxième fois"); faire("imp-lignes-ok"); assert.equal(E().actifs.length, n + 1); assert.deepEqual([E().actifs.find((a) => a.id === "p1").valeur, E().actifs.at(-1).valeur, E().actifs.at(-1).classe], [500000, 1200000, "assurance-vie"]);
});
test("le total d’un compte déjà détaillé ligne par ligne est mis de côté", async () => {
  poser([accueil([["PEA", "5000,00 €"]])]); monde("simple", "patrimoine"); E().actifs = [{ id: "e1", classe: "etf", nom: "ETF Exemple", quantite: 10, prix: 5000, prixAchat: 4000, enveloppe: "pea", plateforme: "", maj: J }]; partir("portefeuille"); await donner([F("accueil.png")]); assert.match(dit(), /J’ai déjà le détail de ce compte/); assert.match(dit(), /Rien à ajouter/);
});
test("un chiffre mal lu se voit et se corrige avant d’ajouter", async () => {
  poser([courtier(null, [["Société Exemple", "400,00 €", "25,00%", { sur: false }]])]); monde("simple", "patrimoine"); E().actifs = []; partir("portefeuille"); await donner([F("TradeRepublic.jpg")]); typer([["Société Exemple", "action"]]); assert.match(dit(), /Je ne suis pas sûre du montant de « Société Exemple »\. Compare avec ton image/);
  const v = importer().match(/data-a="imp-l" data-v="([^"]+)"/)[1]; faire("imp-l", { v }); faire("imp-l-corr", { v, o: "quantite" }, { value: "4" }); faire("imp-l-corr", { v, o: "valeur" }, { value: "440,00" }); faire("imp-l-corr", { v, o: "prixAchat" }, { value: "90" }); faire("imp-l-fini"); faire("imp-lignes-ok"); const a = E().actifs[0]; assert.deepEqual([a.quantite, a.prix, a.prixAchat], [4, 11000, 9000]);
});
test("dans le parcours budget, une capture de placements est expliquée, une capture de banque est rangée", async () => {
  poser([TR[0], BANQUE]); monde("simple", "budget"); E().abo = { actif: true, formule: "mensuel" }; partir(); await donner([F("bourse.jpg"), F("banque.jpg", 1)]); assert.match(dit(), /bourse\.jpg C’est une liste de placements/); assert.match(dit(), /2 opérations/);
});
test("aucune image n’est perdue en silence, et la suite est toujours proposée", async () => {
  monde("simple", "patrimoine"); E().actifs = []; poser([TR[0], ecran([[600, 40, "Bonne journée à toi"]]), "Je ne vois pas de texte sur cette image."]); partir("portefeuille"); await donner([F("bon.jpg"), F("mot.jpg", 1), F("chat.jpg", 2)]);
  assert.match(dit(), /mot\.jpg Je n’y vois ni compte, ni opération, ni placement/); assert.match(dit(), /chat\.jpg Je ne vois pas de texte sur cette image/); assert.match(dit(), /Monde Exemple/); assert.equal((dit().match(/Choisir une autre image/g) || []).length, 1); assert.match(dit(), /Noter à la main/);
  faire("imp-main"); assert.notEqual(nav.page, "importer");
});
test("lecteur pas encore chargé, puis arrêt : les images restent là, rien ne repart tout seul", async () => {
  const CHARGE = "Le lecteur d’images n’est pas encore chargé. Il lui faut internet la toute première fois, ensuite il s’en passe."; monde("simple", "patrimoine"); poser([CHARGE, CHARGE]); partir("portefeuille"); await donner([F("a.jpg"), F("b.jpg", 1)]);
  assert.match(dit(), /Rien n’a été lu Le lecteur d’images n’est pas encore chargé/); assert.match(dit(), /Réessayer/); assert.equal(VUS.length, 1); const v = importer().match(/data-a="imp-im-oter" data-v="([^"]+)"/)[1]; faire("imp-im-oter", { v }); poser([TR[0]]); faire("imp-im-lire"); await attendre(); assert.deepEqual(VUS, [[["b.jpg", "image/jpeg"]]]); assert.match(dit(), /Tes placements/);
  poser((B, o) => new Promise((ok, ko) => o.signal.addEventListener("abort", () => ko(Object.assign(new Error("x"), { name: "AbortError" }))))); partir("portefeuille"); faire("imp-fichier", {}, { files: [F("a.jpg")], value: "" }); await new Promise((ok) => setTimeout(ok, 60)); assert.match(dit(), /Je lis ton image, ici, sur ton/); assert.match(dit(), /Rien n’est envoyé/); faire("imp-im-stop"); await attendre();
  assert.match(dit(), /Lire mon image/); assert.doesNotMatch(dit(), /Rien n’a été lu/); faire("imp-im-non"); assert.match(dit(), /Choisir mes documents/);
});
test("ce qui a été lu est relu : dates, codes, nombres, gain du jour, texte piégé", () => {
  assert.deepEqual(["3 déc.", "12-28", "28/12", "hier", "2026-12-03"].map((x) => jourVu(x, "2026-12-26")), ["2026-12-03", "2025-12-28", "2025-12-28", null, "2026-12-03"]); assert.deepEqual(["IE00B4L5Y983", "IE00B4L5Y988"].map(isinJuste), ["IE00B4L5Y983", null]); assert.deepEqual(["1 234,56 €", "1,234.56", "+12,5 %", "abc"].map(chiffre), [1234.56, 1234.56, 12.5, null]);
  const [{ lu }] = ranger({ documents: [{ images: [1], total: 900, lignes: [{ nom: "<img src=x onerror=alert(1)>Exemple", valeur: 400, gain: 5, gain_pct: 25 }] }] }, { jour: "2026-12-26" }); assert.equal(lu.lignes[0].nom.includes("<"), false); assert.equal(lu.lignes[0].cout, null, "un gain qui ne va pas avec son pourcentage ne sert à rien"); assert.match(lu.avis.join(" "), /il manque peut-être une capture/); assert.deepEqual(ranger("rien", { jour: "2026-12-26" }), []);
});
test("du non coté est reconnu : EQT, Apollo, ELTIF, FCPR ; l’action du même nom reste une action, et le choix de la personne gagne", async () => {
  const { devinerClasse: d } = await import("../app/js/calculs/rapprocher.js"), { envPossibles } = await import("../app/js/ecrans/actif.js"), { classeDe } = await import("../app/js/calculs/patrimoine.js");
  for (const l of [{ nom: "EQT" }, { nom: "Apollo" }, { nom: "EQT Nexus Fund SICAV ELTIF", isin: "LU3176111881", quantite: 3 }, { nom: "FCPR Exemple Avenir" }, { nom: "Private Markets Exemple" }]) assert.equal(d(l, "cto"), "private-equity", l.nom);
  for (const l of [{ nom: "EQT AB", isin: "SE0012853455", quantite: 2 }, { nom: "EQT", symbole: "EQT", quantite: 2 }, { nom: "EQT", classe: "action" }]) assert.equal(d(l, "cto"), "action", l.nom); assert.equal(d({ nom: "iShares Listed Private Equity UCITS ETF" }, "cto"), "etf");
  assert.deepEqual(ranger({ lignes: [{ nom: "EQT", type: "action", valeur: 100 }, { nom: "LVMH", type: "action", valeur: 20 }] }, { jour: "2026-12-26" })[0].lu.lignes.map((l) => l.classe), ["private-equity", "action"]);
  assert.ok(envPossibles(classeDe({ classe: "private-equity" })).includes("cto")); assert.match(classeDe({ classe: "private-equity" }).nom, /^Private equity/);
});
const lire = (P, nom = "IMG_1.png") => ensemble(P.map((p, i) => ({ nom: P.length > 1 ? `IMG_${i + 1}.png` : nom, pages: [p] })), { jour: "2026-12-26" }), ops = (r) => r.releve.comptes[0].ops.map((o) => [o.date, o.libelle, o.montant]);
test("deux captures d’un même compte qui se suivent : les opérations en commun une seule fois, la date du haut retrouvée", async () => {
  const A = compte("Compte courant 1234", "812,50 €", [["Aujourd’hui", [["Boulangerie Test", "-6,80 €"], ["Supermarché Test", "-54,30 €"]]], ["Hier", [["Station Test", "-40,00 €"]]]]), B = compte("Compte courant 1234", "812,50 €", [["", [["Supermarché Test", "-54,30 €"]]], ["Hier", [["Station Test", "-40,00 €"], ["Librairie Test", "-12,00 €"]]]]), R = await lire([A, B]);
  assert.equal(R.length, 1); assert.deepEqual(R[0].images, [1, 2]); assert.deepEqual(ops(R[0]), [["2026-12-26", "Boulangerie Test", -680], ["2026-12-26", "Supermarché Test", -5430], ["2026-12-25", "Station Test", -4000], ["2026-12-25", "Librairie Test", -1200]]);
});
test("un montant dont la lecture n’est pas sûre est toujours signalé", async () => {
  const [r] = await lire([compte("Compte courant 1234", "812,50 €", [["Aujourd’hui", [["Boulangerie Test", "-6,80 €", { sur: false }], ["Supermarché Test", "-54,30 €"]]]])]); assert.match(r.releve.avis.join(" "), /Boulangerie Test/); assert.doesNotMatch(r.releve.avis.join(" "), /Supermarché/);
});
test("un relevé en papier : lu colonne par colonne, comme un PDF, et vérifié par ses soldes", async () => {
  const c = (y, L) => L.map(([x, s]) => [y, 24, s, "", { x }]), P = ecran([[60, 34, "Banque Test"], ...c(300, [[80, "Date"], [330, "Libellé"], [1050, "Débit"], [1300, "Crédit"]]), ...c(360, [[80, "01/12/2026"], [330, "SOLDE PRECEDENT"], [1290, "1000,00"]]), ...c(420, [[80, "03/12/2026"], [330, "BOULANGERIE TEST"], [1070, "6,80"]]), ...c(480, [[80, "05/12/2026"], [330, "VIREMENT TEST"], [1300, "250,00"]]), ...c(540, [[80, "09/12/2026"], [330, "LOYER TEST"], [1050, "700,00"]]), ...c(600, [[80, "31/12/2026"], [330, "NOUVEAU SOLDE"], [1300, "543,20"]])], { l: 1600, h: 2260, heure: false });
  const [r] = await lire([P]); assert.equal(r.genre, "operations"); assert.deepEqual(r.releve.comptes[0].ops.map((o) => [o.date, o.montant]), [["2026-12-03", -680], ["2026-12-05", 25000], ["2026-12-09", -70000]]);
});
