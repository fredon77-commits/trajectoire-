// La baguette compare avant de remplir : fichier joint, résumé, accord, et ce que le fichier ne contient plus. Toutes les données sont inventées.
import test from "node:test"; import assert from "node:assert/strict"; import { E, M, CLE, monde, propres } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const U = await import("../app/js/ui.js"), IA = await import("../app/js/services/ia.js"), { message } = await import("../app/js/calculs/demande-ia.js"), { lireReponse, proposer, appliquerRetraits } = await import("../app/js/calculs/reponse-ia.js"), { baguette, recevoir } = await import("../app/js/ecrans/baguette.js"), Import = await import("../app/js/ecrans/importer-lignes.js"), { versions, revenirA } = await import("../app/js/services/versions.js"), { auj } = await import("../app/js/etat.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), JOUR = `${CLE}-28`; let n = 0; const id = () => `t${++n}`;
// Le 28 du mois, la baguette vise d'elle-même le mois suivant : les essais disent lequel ils veulent.
const ouvrir = (m = "simple", p = "budget", cible = CLE) => { monde(m, p); IA.brancher(null); U.nav.feuilles.length = 0; U.nav.pile = []; U.nav.page = "mois"; U.nav.p = {}; U.faire("baguette", { v: "mois" }); U.faire("bag-mois", { o: cible }); };
const coller = (t) => { assert.equal(recevoir(t), true, "la réponse est reconnue"); U.nav.page = "baguette"; return propres(baguette()); }, bloc = (...L) => `Voici le résultat.\n\`\`\`\nMON CAP\n${L.join("\n")}\nFIN\n\`\`\``;
const INTERDITS = /épargne|placement|livret|bourse|\bPEA\b|assurance[- ]vie|\bETF\b|invest|\bLEP\b|crypto|SCPI|matelas/i;

test("le message : le fichier joint fait foi, comparer d’abord, résumé avant le bloc, rien sans accord", () => {
  ouvrir(); const t = message(E(), M(), "budget", JOUR, { zones: ["charges"] });
  assert.match(t, /Si je joins un fichier, un relevé ou une capture à ce message, pars de lui/); assert.match(t, /Compare d’abord avec ce qui est déjà noté/); assert.match(t, /Ce qui est juste, ne le répète pas\. Ce qui manque, ajoute-le\. Ce qui est faux, corrige-le sous le même nom/);
  assert.match(t, /rien ne changera sans mon accord/); assert.match(t, /pose-moi d’abord tes questions/); assert.match(t, /Juste avant le bloc, dis-moi en trois lignes au plus/);
  assert.match(t, /ABSENT \| type=CHARGE \| nom=/); assert.match(t, /Sans fichier complet, n’écris aucune ligne ABSENT/); assert.doesNotMatch(t, INTERDITS, "le parcours budget ne parle que de budget"); assert.doesNotMatch(t, /600|1 ?800|25(?:,00)? ?€/, "les noms partent, jamais les montants");
});
test("le message : la ligne ABSENT n’est proposée que là où quelque chose est déjà noté", () => {
  ouvrir("vide", "budget"); assert.doesNotMatch(message(E(), M(), "budget", JOUR, { zones: ["charges"] }), /ABSENT/, "rien de noté : rien à retirer");
  ouvrir("riche", "patrimoine"); const t = message(E(), M(), "patrimoine", JOUR, {}); assert.match(t, /ABSENT \| type=/); assert.match(t, /REVENU, CHARGE ou PLACEMENT|REVENU, CHARGE, PLACEMENT/);
});
test("la réponse : les lignes ABSENT se lisent à part, sous toutes leurs formes, et ne remplissent rien", () => {
  const L = lireReponse(bloc("CHARGE | nom=Assurance du vélo | montant=12 | jour=5", "ABSENT | type=CHARGE | nom=Internet", "ABSENT | CHARGE | Salle du port", "Absente | nom=« Vieux forfait »", "ABSENT | type=CHARGE | nom=Internet", "ABSENT | type=CHARGE"));
  assert.deepEqual(L.absents, [{ type: "charge", nom: "Internet" }, { type: "charge", nom: "Salle du port" }, { nom: "Vieux forfait" }]); assert.equal(L.lignes.length, 1); assert.equal(L.refus.length, 0);
  assert.deepEqual(lireReponse(bloc("CHARGE | nom=Eau | montant=30")).absents, []);
});
test("comparer : un nom noté se retrouve ; un compte, un nom inconnu, un nom porté deux fois ou une dépense prévue ne partent pas", () => {
  ouvrir(); M().charges.push({ id: "c8", nom: "Mutuelle", montant: 3000, etat: "avenir" }, { id: "c9", nom: "Mutuelle", montant: 4500, etat: "avenir" });
  const P = proposer(E(), M(), lireReponse(bloc("ABSENT | type=CHARGE | nom=internet", "ABSENT | nom=CAF", "ABSENT | type=COMPTE | nom=Compte courant", "ABSENT | nom=Abonnement lunaire", "ABSENT | type=CHARGE | nom=Mutuelle", "ABSENT | type=DEPENSE | nom=Courses")), { parcours: "budget", jour: JOUR, id });
  assert.deepEqual(P.retraits.map((x) => [x.l, x.ref, x.nom]), [["charges", "c2", "Internet"], ["revenus", "r2", "CAF"]]); assert.match(P.retraits[0].dit.join(" "), /Charge fixe/);
  const R = P.refus.map((x) => `${x.texte} : ${x.raison}`).join(" | "); assert.match(R, /Compte courant : Un compte ou une personne ne se retire pas/); assert.match(R, /Abonnement lunaire : Je ne trouve pas cette ligne/); assert.match(R, /Mutuelle : Plusieurs lignes portent ce nom/); assert.match(R, /Courses : Une dépense prévue se retire à la main/);
});
test("comparer : une ligne que l’IA donne aussi comme juste n’est pas retirée, et le budget ne touche jamais au patrimoine", () => {
  ouvrir(); let P = proposer(E(), M(), lireReponse(bloc("CHARGE | nom=Internet | montant=27 | jour=28", "ABSENT | type=CHARGE | nom=Internet")), { parcours: "budget", jour: JOUR, id }); assert.equal(P.retraits.length, 0);
  ouvrir("riche", "patrimoine"); const L = lireReponse(bloc("ABSENT | type=PLACEMENT | nom=Bitcoin"));
  assert.equal(proposer(E(), M(), L, { parcours: "budget", jour: JOUR, id }).retraits.length, 0); P = proposer(E(), M(), L, { parcours: "patrimoine", jour: JOUR, id }); assert.deepEqual(P.retraits.map((x) => [x.l, x.ref]), [["actifs", "a3"]]);
});
test("l’écran : un résumé d’abord, « juste, mais incomplet », et rien ne change avant l’accord", () => {
  ouvrir(); const avant = JSON.stringify(E()), t = coller(bloc("CHARGE | nom=Loyer | montant=600", "CHARGE | nom=Assurance du vélo | montant=12 | jour=5")), dit = nu(t);
  assert.match(dit, /Ce que tu avais noté est juste, mais incomplet : il manquait une ligne\./); assert.match(dit, /Regarde, puis valide : rien ne change avant\./); assert.match(t, /data-k="bag-bilan"/); assert.match(dit, /1 à ajouter/); assert.match(dit, /1 déjà juste/); assert.doesNotMatch(t, /bag-abs/);
  assert.equal(JSON.stringify(E()), avant, "regarder ne remplit rien"); assert.match(dit, /Remplir 1 ligne/);
});
test("l’écran : ce que le fichier ne contient plus reste chez toi tant que tu ne l’allumes pas", () => {
  ouvrir(); const avant = JSON.stringify(M().charges); let t = coller(bloc("CHARGE | nom=Assurance du vélo | montant=12 | jour=5", "ABSENT | type=CHARGE | nom=Internet")), dit = nu(t);
  assert.match(dit, /J’ai comparé avec ce que tu avais noté : 1 à ajouter, et une ligne que ton fichier ne contient plus\./); assert.match(dit, /Plus dans ton fichier/); assert.match(dit, /Ce que tu n’actives pas reste chez toi/); assert.match(t, /role="switch" aria-checked="false"[^>]*data-a="bag-retirer"/); assert.match(dit, /Retirer « Internet » Charge fixe, 25 €, dès décembre/); assert.match(dit, /1 plus dans ton fichier/);
  assert.match(dit, /Remplir 1 ligne(?!, en retirer)/); U.faire("bag-remplir", {}, null); assert.ok(M().charges.some((c) => c.nom === "Internet"), "éteinte : elle reste"); assert.ok(M().charges.some((c) => c.nom === "Assurance du vélo")); assert.notEqual(JSON.stringify(M().charges), avant);
});
test("reconstruire : la ligne allumée quitte ce mois et les suivants, la fin de mois le montre, et tout se défait", () => {
  ouvrir(); E().mois["2027-01"] = { ...JSON.parse(JSON.stringify(M())), cle: "2027-01", genere: null, charges: M().charges.map((c) => ({ ...c, etat: "avenir" })) }; const avant = JSON.stringify(E().mois);
  coller(bloc("ABSENT | type=CHARGE | nom=Internet")); assert.match(nu(baguette()), /une ligne n’est plus dans ton fichier/); assert.match(baguette(), /data-a="bag-remplir"[^>]*disabled|disabled[^>]*data-a="bag-remplir"/, "rien d’allumé : rien à valider");
  U.faire("bag-retirer", { v: "x0" }); const t = propres(baguette()), dit = nu(t); assert.match(t, /aria-checked="true"[^>]*data-a="bag-retirer"/); assert.match(dit, /Retirer 1 ligne/); assert.match(t, /data-k="bag-fin"[\s\S]*<s>/, "la fin de mois d’avant et d’après");
  assert.equal(JSON.stringify(E().mois), avant, "allumer ne retire encore rien"); const v = versions()[0]?.n || 0; U.faire("bag-remplir", {}, null);
  assert.ok(!M().charges.some((c) => c.nom === "Internet")); assert.ok(!E().mois["2027-01"].charges.some((c) => c.nom === "Internet"), "le mois suivant suit"); assert.equal(M().charges.length, 2); assert.ok(versions()[0].n > v, "une version d’avant est gardée"); assert.equal(versions()[0].quoi, "La réponse de ton IA"); assert.equal(versions()[0].moins, 1, "retirée de deux mois, comptée une fois"); U.faire("baguette", { v: "mois" }); assert.match(nu(baguette()), /La réponse de ton IA [^.]*1 ligne retirée/);
  revenirA(versions()[0].n); assert.equal(JSON.stringify(E().mois), avant, "revenir à la version précédente remet tout");
});
test("reconstruire d’un geste : « Mon fichier couvre tout » allume toutes les lignes, une par une elles se rééteignent", () => {
  ouvrir(); coller(bloc("REVENU | nom=Pension | montant=300 | jour=6", "ABSENT | type=CHARGE | nom=Internet", "ABSENT | type=REVENU | nom=CAF")); assert.match(nu(baguette()), /Mon fichier couvre tout : retirer les 2/);
  U.faire("bag-reconstruire", {}, null); let dit = nu(baguette()); assert.match(dit, /Remplir 1 ligne, en retirer 2/); assert.doesNotMatch(dit, /Mon fichier couvre tout/); U.faire("bag-retirer", { v: "x1" }); dit = nu(baguette()); assert.match(dit, /Remplir 1 ligne, en retirer 1/);
  U.faire("bag-remplir", {}, null); assert.ok(!M().charges.some((c) => c.nom === "Internet")); assert.ok(M().revenus.some((r) => r.nom === "CAF"), "rééteinte : elle reste"); assert.ok(M().revenus.some((r) => r.nom === "Pension"));
});
test("un mois pas encore ouvert : il s’ouvre sans la ligne retirée, et le mois d’avant ne bouge pas", () => {
  ouvrir("simple", "budget", "2027-01"); const avant = JSON.stringify(M()); assert.equal(E().mois["2027-01"], undefined); const dit = nu(coller(bloc("ABSENT | type=CHARGE | nom=Internet"))); assert.match(dit, /Quel mois remplir/); assert.match(dit, /dès janvier/);
  U.faire("bag-retirer", { v: "x0" }); assert.equal(E().mois["2027-01"], undefined, "allumer n’ouvre pas le mois"); U.faire("bag-remplir", {}, null); assert.ok(E().mois["2027-01"], "valider l’ouvre"); assert.ok(!E().mois["2027-01"].charges.some((c) => c.nom === "Internet")); assert.ok(E().mois["2027-01"].charges.some((c) => c.nom === "Loyer")); assert.equal(JSON.stringify(E().mois[CLE]), avant);
});
test("tout est déjà juste : la baguette le dit, et ne propose rien", () => {
  ouvrir(); const avant = JSON.stringify(E()), dit = nu(coller(bloc("CHARGE | nom=Loyer | montant=600", "REVENU | nom=Salaire | montant=1800"))); assert.match(dit, /J’ai comparé avec ce que tu avais noté : tout est déjà juste\. Rien à changer\./); assert.match(dit, /Rien à remplir/); assert.equal(JSON.stringify(E()), avant);
});
test("patrimoine : un placement absent du fichier se retire seulement à la demande, avec les lignes à ajouter", () => {
  ouvrir("riche", "patrimoine"); const avant = E().actifs.length; coller(bloc("ABSENT | type=PLACEMENT | nom=Bitcoin")); assert.match(nu(baguette()), /Retirer « Bitcoin »/); U.faire("bag-remplir", {}, null); assert.equal(E().actifs.length, avant, "rien d’allumé");
  ouvrir("riche", "patrimoine"); coller(bloc("ABSENT | type=PLACEMENT | nom=Bitcoin")); U.faire("bag-retirer", { v: "x0" }); U.faire("bag-remplir", {}, null); assert.equal(E().actifs.length, avant - 1); assert.ok(!E().actifs.some((a) => a.nom === "Bitcoin")); assert.equal(U.nav.page, "patrimoine");
  ouvrir("riche", "patrimoine"); const t = coller(bloc("PLACEMENT | type=SCPI | nom=Pierre Exemple | valeur=1200 | etablissement=Plateforme Exemple", "ABSENT | type=PLACEMENT | nom=Bitcoin")); assert.equal(Import.lignesLues("bag-retour"), true); assert.match(nu(t), /Retirer « Bitcoin »/);
  U.faire("bag-retirer", { v: "x0" }); assert.match(nu(baguette()), /en retirer 1/); U.faire("imp-lignes-ok", {}, {}); assert.ok(!E().actifs.some((a) => a.nom === "Bitcoin")); assert.ok(E().actifs.some((a) => a.nom === "Pierre Exemple"));
});
test("appliquer deux fois le même retrait ne casse rien", () => {
  ouvrir(); const R = [{ id: "x0", l: "charges", ref: "c2" }, { id: "x1", l: "charges", ref: "c2" }, { id: "x2", l: "charges", ref: "absente" }]; assert.equal(appliquerRetraits(E(), CLE, R), 1); assert.equal(appliquerRetraits(E(), CLE, R), 0); assert.equal(appliquerRetraits(E(), "2031-01", R), 0);
});
const lue = (nom, isin, quantite, prix) => ({ nom, isin, symbole: null, quantite, prix, prixAchat: prix, valeur: Math.round(quantite * prix), cout: Math.round(quantite * prix), devise: "EUR" });
const titre = (id, nom, code, quantite, prix) => ({ id, classe: "action", nom, quantite, prix, prixAchat: prix, valeur: null, cout: null, enveloppe: "pea", plateforme: "Courtier Exemple", ref: { type: "isin", code }, depuis: "2024-06-10", maj: auj() });
const dansPea = () => { monde("vide", "patrimoine"); IA.brancher(null); U.nav.feuilles.length = 0; U.nav.pile = []; U.nav.page = "importer"; U.nav.p = { v: "portefeuille" }; E().actifs = [titre("un", "Air Exemple", "FR0000120073", 15, 17000), titre("deux", "Luxe Exemple", "FR0000121014", 4, 60000), titre("trois", "Doublon Exemple", "FR0000120271", 30, 5400)]; Import.poserLignes({ lignes: [lue("Air Exemple", "FR0000120073", 15, 17000), lue("Luxe Exemple", "FR0000121014", 4, 60000)], liquidites: 0, avis: [], sur: 1, verifie: null, date: null, banque: null, devise: "EUR" }, "export-exemple.csv"); };
test("un document : la ligne absente du fichier reste, sauf si tu dis que le fichier couvre tout le compte", () => {
  dansPea(); let dit = nu(Import.apercuLignes()); assert.match(dit, /Cette ligne n’est pas dans le fichier : Doublon Exemple\. Je n’y touche pas\./); assert.match(Import.apercuLignes(), /role="switch" aria-checked="false"[^>]*data-a="imp-reconstruire"/); assert.match(dit, /Mon fichier couvre tout ce compte : retirer cette ligne/);
  U.faire("imp-lignes-ok", {}, {}); assert.equal(E().actifs.length, 3, "éteint : rien ne part");
  dansPea(); U.faire("imp-reconstruire", { d: "d1" }); dit = nu(Import.apercuLignes()); assert.match(dit, /Je la retire quand tu valides\./); assert.match(dit, /Retirer 1 ligne/); assert.equal(E().actifs.length, 3); const v = versions()[0]?.n || 0;
  U.faire("imp-lignes-ok", {}, {}); assert.deepEqual(E().actifs.map((a) => a.id), ["un", "deux"]); assert.ok(versions()[0].n > v); revenirA(versions()[0].n); assert.equal(E().actifs.length, 3, "et ça se défait");
});
test("une phrase dite à son IA : un budget divisé par deux ou plus attend un oui, un petit changement est déjà allumé", () => {
  ouvrir("riche", "patrimoine"); const d = M().depenses[0]; d.budget = 45000; d.ops = [];
  const dire = (n) => { recevoir(`MON CAP\nDEPENSE | nom=${d.nom} | montant=${n}\nFIN`, true); U.nav.page = "baguette"; return propres(baguette()).replace(/<svg.*?<\/svg>/gs, ""); }, choisi = (t) => /<button class="puce on"[^>]*>(?:<[^>]+>|\s)*([^<]+)/.exec(t.slice(t.indexOf("bag-q2")))?.[1].trim();
  assert.match(choisi(dire(60)), /^Garder/); assert.match(choisi(dire(420)), /^Mettre/);
});
