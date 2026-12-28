import test from "node:test"; import assert from "node:assert/strict"; import { E, M, CLE, monde } from "./pepite-aide.js";
const { SECTIONS, CASES, OFFICIEL, demanderCases, lireCases, lireQuestions, nombreDit, nomsArrives, pseudos } = await import("../app/js/calculs/sections-ia.js"), { message, messageDirect, nomsNotes } = await import("../app/js/calculs/demande-ia.js"), { demande, dcaDedans } = await import("../app/js/calculs/table-ia.js");
const JOUR = "2026-12-28", INTERDIT = /épargne|placement|livret|\bbourse\b(?! d’études)|\bPEA\b|assurance.vie|\bETF\b|invest|\bLEP\b|crypto|SCPI|matelas/i;
test("un nombre écrit par une IA : les façons courantes, et rien quand deux nombres se suivent", () => {
  for (const [t, v] of [["3,2 %", 3.2], ["220 000 €", 220000], ["220\u202f000", 220000], ["25 ans", 25], ["190k", 190000], ["1.250.000", 1250000], ["12.5", 12.5], ["1500", 1500], ["\u22122", -2], ["0,3 % par an", 0.3]]) assert.equal(nombreDit(t), v, t);
  for (const t of ["", "entre 3 et 4", "environ", "3 4,2,1", "12 / 20", null]) assert.equal(nombreDit(t), null, String(t));
});
test("chaque simulateur : le message donne ses cases, et recollé tel quel il ne remplit rien", () => {
  for (const id of Object.keys(CASES)) {
    assert.equal(SECTIONS[id].outil, id); const t = demanderCases(id, { jour: JOUR }), d = demanderCases(id, { jour: JOUR, direct: { mots: "ce que je sais", dits: [] } }); for (const k of Object.keys(CASES[id])) assert.match(t, new RegExp(`- ${k} : `));
    assert.doesNotMatch(t + d, /undefined|null|NaN|—|·/, id); assert.match(t, /Aucun conseil/); assert.match(d, /ce que je sais/); assert.ok(!lireCases(id, t)?.cases.length, `${id} : le message n’est pas une réponse`); assert.ok(!lireCases(id, d)?.cases.length, id);
  }
});
test("la réponse : les cases connues, dans leurs limites, une seule fois", () => {
  const R = lireCases("credit", "Voilà :\n```\nMON CAP SIMULATION\nCASE | montant | 190 000 € | le prix moins l’apport |\nCASE | années | 25 ans | c’est moi qui l’ai dit |\nCASE | annees | 12 | encore |\nCASE | taux | 95 | trop haut |\nCASE | inconnue | 12 | rien |\nFIN\n```"); assert.deepEqual(R.cases.map((c) => [c.k, c.v]), [["montant", 190000], ["annees", 25]]); assert.equal(R.coupe, false);
  assert.equal(lireCases("credit", "Bonjour, je ne sais pas"), null); assert.equal(lireCases("objectif", "MON CAP SIMULATION\nCASE | cible | 30000 | dit |").coupe, true);
});
test("un taux de crédit : le lien de la Banque de France seulement, jamais celui d’un prêteur", () => {
  assert.ok(OFFICIEL.test("https://www.banque-france.fr/fr/statistiques/credit")); for (const u of ["https://banque-france.fr.exemple.com/x", "https://exemple.com/banque-france.fr/", "http://www.banque-france.fr/", "https://faux-banque-france.fr/"]) assert.equal(OFFICIEL.test(u), false, u);
  const lu = (u) => lireCases("credit", `MON CAP SIMULATION\nCASE | taux | 3,1 | Courtier Exemple, le moins cher | ${u}\nFIN`).cases[0]; assert.equal(lu("https://www.banque-france.fr/x").url, "https://www.banque-france.fr/x"); assert.equal(lu("https://courtier.exemple/").url, null); assert.doesNotMatch(lu("https://courtier.exemple/").dit, /Courtier/);
});
test("les questions de l’IA connectée : quatre au plus, avec leurs choix", () => {
  assert.deepEqual(lireQuestions("Je regarde.\nQUESTION | Quel jour part le loyer ? | Le 1 | Le 5\n2. QUESTION | Et la box ?\nQUESTION : Autre chose ?\nMerci"), [{ q: "Quel jour part le loyer ?", choix: ["Le 1", "Le 5"] }, { q: "Et la box ?", choix: [] }, { q: "Autre chose ?", choix: [] }]);
  assert.equal(lireQuestions(Array(9).fill("QUESTION | Combien par mois ?").join("\n")).length, 4); assert.deepEqual(lireQuestions("MON CAP\nCHARGE | nom=Loyer | montant=650\nFIN"), []);
});
test("les noms arrivent pendant qu’elle écrit, sans la ligne en cours", () => { assert.deepEqual(nomsArrives("MON CAP\nCHARGE | nom=Loyer | montant=650\nDCA | nom=Fonds Climat | montant=20\nCASE | taux | 3\nCHARGE | nom=Inter"), ["Loyer", "Fonds Climat", "taux"]); });
test("les prénoms deviennent « Personne 1 » avant de partir, et reviennent à l’arrivée", () => {
  const p = pseudos([{ nom: "Alix" }, { nom: "Jean-Loup" }, { nom: "Commun", commun: true }, { nom: "Moi" }]), t = "Le compte d’Alix et de Jean-Loup, pour Alixandre et moi"; const c = p.cacher(t); assert.doesNotMatch(c, /Alix(?!andre)|Jean/); assert.match(c, /Alixandre et moi/); assert.equal(p.devoiler(c), t); assert.equal(p.devoiler("personne=Personne 9"), "personne=Personne 9");
});
test("ce qui part chez l’IA connectée : jamais un montant noté, un jour, une banque ; les noms seulement s’ils sont donnés", () => {
  monde("riche", "patrimoine"); const e = E(), m = M(); m.charges = [{ id: "c1", nom: "Abonnement Zyx", montant: 98765, jour: 23, compte: m.comptes[0]?.id }]; e.actifs.push({ id: "a9", classe: "etf", nom: "Fonds Zyx", enveloppe: "pea", plateforme: "Courtier Zyx", quantite: 3, prix: 45678 });
  const sans = messageDirect(m, "patrimoine", JOUR, { zones: SECTIONS.tout.zones, noms: [], mots: "Ma salle, 30 le 12", dits: [] }), avec = messageDirect(m, "patrimoine", JOUR, { zones: SECTIONS.tout.zones, noms: nomsNotes(e, m, { zones: SECTIONS.tout.zones }), mots: "", dits: [{ q: "Quel jour ?", r: "Le 7" }] });
  assert.doesNotMatch(sans, /Zyx/); assert.match(sans, /Ma salle, 30 le 12/); assert.match(avec, /Abonnement Zyx/); assert.match(avec, /Fonds Zyx/); assert.match(avec, /Le 7/); for (const t of [sans, avec]) { assert.doesNotMatch(t, /987[.,]?65|456[.,]?78|Courtier Zyx|undefined|null|NaN|—|·/); assert.doesNotMatch(t, /\b23\b/); }
});
test("une section du mois ne demande que la sienne, et le parcours budget ne parle jamais de placements", () => {
  monde("simple", "budget"); for (const id of ["mois", "comptes", "revenus", "charges", "depenses"]) for (const t of [message(E(), M(), "budget", JOUR, { zones: SECTIONS[id].zones }), messageDirect(M(), "budget", JOUR, { zones: SECTIONS[id].zones, noms: [], mots: "x", dits: [] })]) assert.equal(INTERDIT.exec(t)?.[0] ?? null, null, id);
  const t = message(E(), M(), "budget", JOUR, { zones: ["charges"] }); assert.match(t, /CHARGE \| nom=/); assert.doesNotMatch(t, /REVENU \| nom=|DEPENSE \| nom=|COMPTE \| nom=/); assert.match(t, /là où tu as pris ce message/);
});
test("tout d’un coup : les lignes DCA se lisent dans la même réponse que le mois", () => {
  const T = dcaDedans("MON CAP\nCHARGE | nom=Loyer | montant=650 | jour=5\nDCA | nom=Fonds Climat | montant=50 | frequence=chaque semaine | compte=PEA | etablissement=Courtier Exemple | personne= | isin=\nDCA | nom=Fonds Monde Un | montant=100 | frequence=chaque mois | compte=Assurance vie | etablissement=Contrat Exemple\nFIN");
  assert.equal(T.sorte, "dca"); assert.equal(T.rangs.length, 3); assert.ok(T.rangs[1].includes("Fonds Climat")); assert.equal(dcaDedans("MON CAP\nCHARGE | nom=Loyer | montant=650\nFIN"), null); const d = demande("dca", { jour: JOUR, groupes: [{ nom: "PEA, Courtier Exemple", supports: ["Fonds Climat"] }] }); assert.match(d, /PEA, Courtier Exemple/); assert.match(d, /Fonds Climat/); assert.equal(dcaDedans(d), null);
});
