import test from "node:test"; import assert from "node:assert/strict"; import { E, M, CLE, monde, propres } from "./pepite-aide.js"; const U = await import("../app/js/ui.js");
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const { demande, estDemande, lireTable, parCompte, periode } = await import("../app/js/calculs/table-ia.js"), { message } = await import("../app/js/calculs/demande-ia.js"), { recevoirIA } = await import("../app/js/ecrans/avec-ia.js"), { importer } = await import("../app/js/ecrans/importer.js"), { estReponse } = await import("../app/js/calculs/reponse-ia.js");
const JOUR = "2026-12-28", DCA = "```\nMON CAP DCA\nNom | Montant | Fréquence | Compte | Courtier | ISIN\nAmundi Emergents | 100 | chaque mois | PEA | Courtier Un | \nFonds Climat | 12,50 | chaque semaine | Compte-titres | Courtier Deux | \nFIN\n```";
const REL = "MON CAP RELEVÉ\nCompte | Date | Libellé | Montant\nCompte du jour | 2026-12-03 | MARCHE DU PORT | -23,40\nCompte du jour | 2026-12-28 | SALAIRE USINE | 1800,00\nCompte commun | 2026-12-05 | LOYER AGENCE | \u2212600,00 €\nFIN";
test("les messages : sans montant noté, sans mot de placement côté budget, avec les noms déjà là", () => {
  const r = demande("releve", { jour: JOUR, noms: ["Compte du jour", "Compte commun", "Compte du jour"], periode: "trois" }); assert.match(r, /du 2026-10-01 au 2026-12-28/); assert.equal(r.match(/- Compte du jour/g).length, 1);
  assert.doesNotMatch(r, /épargne|placement|livret|bourse|\bPEA\b|assurance.vie|\bETF\b|invest|crypto|SCPI|matelas/i, "le parcours budget ne parle pas de placements"); assert.doesNotMatch(r, /—|·/);
  const d = demande("dca", { jour: JOUR, noms: ["Fonds Monde Un"] }); assert.match(d, /MON CAP DCA\nNom \| Montant \| Fréquence \| Compte \| Courtier \| ISIN/); assert.match(d, /- Fonds Monde Un/); assert.match(d, /Aucun conseil/);
  assert.ok(estDemande(r) && estDemande(d)); assert.equal(lireTable(r), null, "le message recollé tel quel ne remplit rien"); assert.equal(lireTable(d), null);
  assert.equal(lireTable(`${d}\n\n${DCA}`).rangs.length, 3, "le message et la réponse collés ensemble : seule la réponse compte");
});
test("les périodes au choix", () => { assert.deepEqual(periode("mois", "2026-03-09"), { du: "2026-03-01", au: "2026-03-09" }); assert.deepEqual(periode("avant", "2026-03-09"), { du: "2026-02-01", au: "2026-02-28" }); assert.deepEqual(periode("douze", "2026-03-09"), { du: "2025-04-01", au: "2026-03-09" }); });
test("les lignes se lisent, même en tableau, en gras, ou avec l’exemple recopié", () => {
  const a = lireTable(DCA); assert.equal(a.quoi, "dca"); assert.equal(a.coupe, false); assert.equal(a.rangs.length, 3);
  const b = lireTable("Voici :\n\n**MON CAP DCA**\n| Nom | Montant | Fréquence | Compte | Courtier | ISIN |\n|---|---|---|---|---|---|\n| Support Exemple Un | 50 | chaque mois | PEA | Courtier Exemple | |\n| **Fonds Monde Un** | 100 | chaque mois | PEA | Courtier Un | |\n"); assert.deepEqual(b.rangs.slice(1).map((r) => r[0]), ["Fonds Monde Un"]); assert.equal(b.coupe, true);
  assert.equal(lireTable("Bonjour, je n’ai pas ces informations. Peux-tu me donner un relevé ?"), null); assert.equal(estReponse(DCA), false, "la baguette ne la prend pas pour une des siennes"); assert.equal(estReponse(REL), false);
  const c = parCompte(lireTable(REL)); assert.deepEqual(c.map((x) => [x.compte, x.n]), [["Compte du jour", 2], ["Compte commun", 1]]); assert.match(c[1].csv, /"-600,00"/);
});
test("sans IA ni internet : la réponse du DCA arrive au résumé à valider, rien n’est écrit avant", async () => {
  monde("riche", "patrimoine"); E().abo = { actif: true, formule: "mensuel" }; const avant = JSON.stringify(M().plan); assert.equal(await recevoirIA(DCA, "dca"), true); assert.equal(U.nav.page, "importer"); const t = importer(); propres(t);
  assert.match(t, /Amundi Emergents/); assert.match(t, /Fonds Climat/); assert.match(t, /compté 4 fois par mois, [^<]*Courtier Deux/, "le compte et le courtier écrits par l’IA sont gardés"); assert.equal(JSON.stringify(M().plan), avant);
});
test("le relevé de l’IA : chaque compte à sa place, à vérifier, puis le mois se remplit", async () => {
  monde("vide", "budget"); E().abo = { actif: true, formule: "mensuel" }; const m = M(); m.comptes = [{ id: "a", personne: E().personnes[0]?.id, nom: "Compte du jour", solde: 50000 }, { id: "b", personne: E().personnes[0]?.id, nom: "Compte commun", solde: 10000 }];
  const l = REL.replaceAll("2026-12", CLE); assert.equal(await recevoirIA(l, "releve"), true); const t = importer(); propres(t); assert.match(t, /compare avec ta banque/); assert.match(t, /Ton relevé/); assert.doesNotMatch(t, /C’est quel compte/); assert.equal(m.depenses.some((d) => d.ops.length), false);
});
test("une réponse au format de la baguette reste à la baguette, un DCA ne s’ouvre pas dans le parcours budget", async () => {
  monde("vide", "budget"); E().abo = { actif: true, formule: "mensuel" }; assert.equal(await recevoirIA(DCA, "releve"), false); assert.equal(await recevoirIA("MON CAP\nCHARGE | nom=Loyer | montant=650 | jour=5\nFIN", "releve"), false);
});
test("les placements : le message de la baguette, sans les comptes ni les dépenses", () => {
  monde("riche", "patrimoine"); const t = message(E(), M(), "patrimoine", JOUR, { placements: true }); assert.match(t, /PLACEMENT \| nom=/); assert.match(t, /DETTE \| nom=/); assert.doesNotMatch(t, /CHARGE \| nom=|DEPENSE|REVENU|MATELAS|undefined|null/); assert.match(t, /là où tu as pris ce message/);
});
test("collée dans la baguette ou chez Pépite, la réponse trouve quand même son chemin", async () => {
  await import("../app/js/ecrans/baguette.js"); await import("../app/js/ecrans/chat.js"); globalThis.getComputedStyle ??= () => ({ maxHeight: "200px" }); const attendre = async () => { for (let i = 0; i < 40 && U.nav.page !== "importer"; i++) await new Promise((ok) => setTimeout(ok, 10)); };
  for (const geste of ["bag-colle", "chat-frappe"]) { monde("riche", "patrimoine"); E().abo = { actif: true, formule: "mensuel" }; U.nav.page = "mois"; U.nav.p = {}; U.faire(geste, {}, { value: DCA.replaceAll("`", ""), style: {}, scrollHeight: 40, closest: () => null, querySelector: () => null }); await attendre(); assert.equal(U.nav.page, "importer", geste); assert.match(importer(), /Fonds Climat/); }
});
test("une réponse qui ne parle que de placements ne demande aucun mois, et sa monnaie n’est pas demandée", async () => {
  const { collee, baguette } = await import("../app/js/ecrans/baguette.js"); monde("riche", "patrimoine"); E().abo = { actif: true, formule: "mensuel" }; assert.equal(collee("MON CAP\nPLACEMENT | nom=Fonds Climat | type=fonds | compte=Compte-titres | valeur=300 | courtier=Courtier Deux\nFIN", "", "patrimoine"), true);
  const t = propres(baguette()); assert.match(t, /Fonds Climat/); assert.doesNotMatch(t, /Quel mois remplir|d’autres pour ton mois/); monde("vide", "budget"); E().abo = { actif: true, formule: "mensuel" }; await recevoirIA(REL.replaceAll("2026-12", CLE), "releve"); assert.doesNotMatch(importer(), /ne dit pas sa monnaie/);
});
