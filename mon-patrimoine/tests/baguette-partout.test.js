// La baguette dans chaque section : les deux voies, les questions, ce qui part, et le remplissage. L'IA est fausse, les données inventées.
import test from "node:test"; import assert from "node:assert/strict"; import { E, M, CLE, monde, propres } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const U = await import("../app/js/ui.js"), IA = await import("../app/js/services/ia.js"), { voies, baguetteDe } = await import("../app/js/ecrans/avec-ia.js"), { baguette } = await import("../app/js/ecrans/baguette.js"), { simuler } = await import("../app/js/ecrans/simuler.js"), { etape } = await import("../app/js/ecrans/etapes.js"), { portefeuille } = await import("../app/js/ecrans/portefeuille.js"), { SECTIONS } = await import("../app/js/calculs/sections-ia.js"), { apresRetour } = await import("../app/js/services/versions.js");
const feuille = () => U.nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || "", net = (t) => t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), pause = (n = 30) => new Promise((f) => setTimeout(f, n)), dits = [];
const brancher = (...R) => { dits.length = 0; IA.brancher({ nom: "Claude", noms: true, budget: true, demander: async () => null, remplir: async ({ message, direct }) => { dits.push(message); const r = R.shift(); if (r instanceof Error || r?.code) throw r; direct?.(r); return r; } }); E().reglages.enligne = "question"; E().reglages.iaOui = IA.OUI; };
const abonne = (m, p) => { monde(m, p); E().abo = { actif: true, formule: "mensuel" }; U.nav.feuilles.length = 0; U.nav.page = "mois"; U.nav.p = {}; };
const repondre = async (i, t) => { U.faire("ia-rep", { v: String(i) }, { value: t }); U.faire("ia-repondre", {}, null); await pause(); };
test("la grande baguette : six sections en parcours patrimoine, une seule sinon", () => {
  abonne("riche", "patrimoine"); IA.brancher(null); for (const v of ["mois", "patrimoine", "rangement", "dca", "frais", "tout"]) { U.faire("baguette", { v }); const t = propres(baguette()); assert.equal((t.match(/data-a="bag-section"/g) || []).length, 6); assert.match(t, /Copier le message/); assert.doesNotMatch(t, /Vérifier ce qui est déjà noté/, "c’est le bouton Vérifier, en haut"); }
  U.faire("baguette", { v: "patrimoine" }); assert.doesNotMatch(baguette(), /Quel mois remplir/); U.faire("baguette", { v: "tout" }); assert.match(baguette(), /Quel mois remplir/); abonne("simple", "budget"); U.faire("baguette", { v: "patrimoine" }); const t = propres(baguette()); assert.doesNotMatch(t, /bag-section|DCA|Patrimoine/);
});
test("trois mois au choix : le précédent, celui en cours, le suivant", () => {
  abonne("simple", "budget"); U.faire("baguette", { v: "mois" }); const t = baguette(), n = (t.match(/data-a="bag-mois"/g) || []).length; assert.equal(n, 3, net(t).slice(0, 300));
});
test("sans IA connectée : connecter ou copier, et rien ne part", async () => {
  abonne("simple", "budget"); IA.brancher(null); U.faire("ia-prompt", { v: "charges" }); let t = feuille(); assert.match(t, /Copier le message/); assert.doesNotMatch(t, /Remplir tout de suite|Connecter mon IA/); brancher("x"); E().reglages.enligne = "non"; t = feuille(); assert.match(t, /Connecter mon IA/); U.faire("ia-direct", {}, null); await pause(); assert.equal(dits.length, 0);
});
test("connectée, sans rien dire : elle demande de quoi lire au lieu de poser les questions des cases à remplir", () => {
  abonne("simple", "budget"); brancher("x"); U.faire("ia-prompt", { v: "charges" }); assert.match(feuille(), /Remplir tout de suite/); U.faire("ia-direct", {}, null); assert.equal(dits.length, 0); assert.match(feuille(), /Il me faut de quoi lire/); assert.match(feuille(), /data-a="ia-documents"/); assert.doesNotMatch(feuille(), /Quelques questions/);
});
test("connectée, une phrase dite : sa question seulement si elle doute, puis les lignes à valider, sans rien écrire avant", async () => {
  abonne("simple", "budget"); brancher("Un instant.\nQUESTION | Quel jour part la salle ? | Le 12 | Le 20", "```\nMON CAP\nCHARGE | nom=Salle du port | montant=30 | jour=12\nFIN\n```"); const avant = JSON.stringify(M().charges);
  U.faire("ia-prompt", { v: "charges" }); U.faire("ia-mots", {}, { value: "Une salle de sport à 30" }); U.faire("ia-direct", {}, null); await pause(); assert.match(feuille(), /Quel jour part la salle/); U.faire("ia-choix", { v: "0", o: "Le 12" }); U.faire("ia-repondre", {}, null); await pause(); assert.equal(dits.length, 2); assert.match(dits[1], /Une salle de sport à 30/); assert.match(dits[1], /Le 12/);
  assert.equal(U.nav.page, "baguette"); const t = propres(baguette()); assert.match(t, /Salle du port/); assert.match(t, /Voici ce que je remplis/); assert.equal(JSON.stringify(M().charges), avant); U.faire("bag-remplir", {}, null); assert.ok(M().charges.some((c) => c.nom === "Salle du port" && c.montant === 3000 && c.jour === 12)); assert.ok(apresRetour, "un retour en arrière reste possible");
});
test("déjà notée : la même charge ne vient pas deux fois", async () => {
  abonne("simple", "budget"); const c = M().charges[0]; c.nom = "Loyer du quai"; c.montant = 65000; c.jour = 5; brancher("MON CAP\nCHARGE | nom=Loyer du quai | montant=650 | jour=5\nFIN"); const n = M().charges.length; U.faire("ia-prompt", { v: "charges" }); U.faire("ia-mots", {}, { value: "loyer 650 le 5" }); U.faire("ia-direct", {}, null); await pause(); if (U.nav.page === "baguette") U.faire("bag-remplir", {}, null); assert.equal(M().charges.length, n);
});
test("ce qui part : les prénoms cachés, les noms notés seulement avec leur case", async () => {
  abonne("couple", "epargne"); E().personnes[0].nom = "Alix"; M().charges = [{ id: "c1", nom: "Cantine de Zoubida", montant: 4321, jour: 9, compte: M().comptes[0].id, etat: "prevu" }]; const R = "MON CAP\nCHARGE | nom=Garde | montant=80 | jour=3\nFIN"; brancher(R, R);
  const dire = async () => { U.nav.page = "mois"; U.faire("ia-prompt", { v: "charges" }); U.faire("ia-mots", {}, { value: "Alix paie la garde, 80 le 3" }); U.faire("ia-direct", {}, null); await pause(); }; await dire(); assert.doesNotMatch(dits[0], /Alix|Zoubida|43[.,]21/); assert.match(dits[0], /Personne 1 paie la garde/); assert.equal(E().reglages.iaNoms ?? null, null, "la case est éteinte au départ");
  IA.montrerNoms(true); await dire(); assert.match(dits[1], /Cantine de Zoubida/); assert.doesNotMatch(dits[1], /Alix|43[.,]21/); IA.choisir("non"); assert.equal(IA.montreNoms(), false);
});
test("un refus, une panne ou un forfait au bout : la phrase dit quoi faire, et ce qui est écrit reste", async () => {
  for (const code of ["not_granted", "rate_limited", "autre"]) { abonne("simple", "budget"); brancher({ code }); U.faire("ia-prompt", { v: "charges" }); U.faire("ia-mots", {}, { value: "loyer 650" }); U.faire("ia-direct", {}, null); await pause(); assert.match(feuille(), /loyer 650/, code); assert.match(feuille(), /Copier le message/); }
});
test("rien trouvé : elle le dit, et dit quoi lui donner", async () => { abonne("simple", "budget"); brancher("Je ne sais pas."); U.faire("ia-prompt", { v: "charges" }); U.faire("ia-mots", {}, { value: "bof" }); U.faire("ia-direct", {}, null); await pause(); assert.match(feuille(), /Il me faut de quoi lire/); });
test("emprunter : le taux moyen du moment vient de la Banque de France, avec sa source, et jamais d’un prêteur", async () => {
  abonne("riche", "patrimoine"); E().reglages.enligne = "question"; E().reglages.iaOui = IA.OUI; let fois = 0; IA.brancher({ nom: "Claude", noms: true, budget: true, demander: async () => null, remplir: async () => "", chercher: async () => (fois++ ? { texte: "TAUX | 3,1 | novembre 2026 | https://www.banque-france.fr/x", sources: [] } : { texte: "TAUX | 2,2 | novembre 2026 | https://courtier.exemple/", sources: [] }) });
  U.nav.page = "simuler"; U.nav.p = { o: "credit" }; assert.match(simuler(), /data-a="sim-taux"/); await U.faire("sim-taux", {}, null); await pause(); assert.doesNotMatch(simuler(), /courtier\.exemple|2,2 %/); await U.faire("sim-taux", {}, null); await pause(); const t = propres(simuler()); assert.match(t, /value="3,1/); assert.match(t, /banque-france\.fr\/x/); assert.match(t, /TAEG/); IA.brancher(null);
});
test("la baguette ne reste que là où elle épargne du travail", () => {
  abonne("riche", "patrimoine"); for (const v of ["comptes", "depenses"]) { U.nav.page = "etape"; U.nav.p = { v }; assert.doesNotMatch(etape(), /class="bag-ici/, v); }
  for (const o of ["projection", "revenu", "objectif", "retrait", "bouclier", "credit"]) { U.nav.page = "simuler"; U.nav.p = { o }; assert.doesNotMatch(simuler(), /class="bag-ici/, o); } assert.match(baguetteDe("releve", { nom: "" }), /class="bag-ici seule"[^>]*aria-label=/);
  for (const id of Object.keys(SECTIONS)) { U.nav.feuilles.length = 0; IA.brancher(null); if (["mois", "patrimoine", "tout"].includes(id)) continue; U.faire("ia-prompt", { v: id }); propres(feuille()); assert.match(feuille(), /Copier le message/, id); }
});
test("un DCA rempli par son IA : la version d’avant reste à portée", async () => {
  abonne("riche", "patrimoine"); IA.brancher(null); const { recevoirIA } = await import("../app/js/ecrans/avec-ia.js"), { importer } = await import("../app/js/ecrans/importer.js"), { versions } = await import("../app/js/services/versions.js"), avant = JSON.stringify(M().plan ?? null);
  assert.equal(await recevoirIA("MON CAP DCA\nNom | Montant | Fréquence | Compte | Courtier | ISIN\nFonds Climat | 40 | chaque mois | PEA | Courtier Deux | \nFIN", "dca"), true); importer(); U.faire("dcai-ok", {}, null); assert.ok(M().plan.lignes.some((l) => l.nom === "Fonds Climat")); assert.equal(versions()[0].quoi, "DCA mis à jour");
  U.faire("baguette", { v: "dca" }); const t = propres(baguette()); assert.match(t, /DCA mis à jour/); assert.match(t, /Revenir à la version précédente/); U.faire("bag-revenir", { v: String(versions()[0].n) }, null); const f = feuille(); if (/Mon DCA/.test(f)) { const oui = /data-a="(oui|conf[a-z-]*)"/.exec(f)?.[1]; if (oui) U.faire(oui, {}, null); } assert.equal(JSON.stringify(M().plan ?? null), avant);
});

test("sans abonnement, la baguette remplit le mois section par section ; le relevé ligne à ligne et le patrimoine restent dans l’abonnement", async () => {
  const { CONFIG } = await import("../app/js/config.js"); if (CONFIG.importsOfferts) return;
  for (const v of ["charges"]) { monde("simple", "budget"); E().abo.actif = false; U.nav.feuilles.length = 0; U.nav.page = "mois"; U.faire("ia-prompt", { v }); assert.equal(U.nav.page, "mois", v); assert.match(feuille(), /Copier le message/, v); }
  for (const v of ["releve", "portefeuille", "rangement"]) { monde("simple", "budget"); E().abo.actif = false; U.nav.feuilles.length = 0; U.nav.page = "mois"; U.faire("ia-prompt", { v }); assert.equal(U.nav.page, "abonnement", v); }
});
