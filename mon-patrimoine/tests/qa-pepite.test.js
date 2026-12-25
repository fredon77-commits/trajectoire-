// Défauts trouvés par les testeurs : Pépite, le salon et son modérateur, la foire aux questions, le verrou.
import { test } from "node:test";
import assert from "node:assert/strict";
const mem = {}; Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } } });
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: true });
globalThis.document ??= { addEventListener() {}, documentElement: { toggleAttribute() {}, setAttribute() {}, dataset: {} }, querySelector: () => null, getElementById: () => null };

const etat = await import("../app/js/etat.js"), { neuf, remplacer } = etat, E = () => etat.E;
const { repondre, chercher, ailleurs, clair } = await import("../app/js/services/assistant.js");
const { examiner, detresse, intime, violence, sanctionFiltre, sansFaute, REGLES } = await import("../app/js/services/moderation.js");
const { salon } = await import("../app/js/services/api.js");
const { FAQ, visible } = await import("../app/js/contenu/faq.js");
const Verrou = await import("../app/js/services/verrou.js");

const mois = (o = {}) => ({ cle: "2026-12", comptes: [{ id: "c", nom: "Courant", type: "courant", solde: 100000 }], charges: [], revenus: [], depenses: [{ id: "d", nom: "Courses", budget: 20000, ops: [], compte: "c" }], versements: [], matelas: 20000, genere: true, ...o });
const monde = (parcours, o) => { const x = neuf(); x.parcours = parcours; x.intro = true; x.abo = { ...x.abo, actif: true, source: "simulation" }; x.mois = { "2026-12": mois(o) }; remplacer(x); E().courant = "2026-12"; };
const id = (q) => repondre(q).id, ids = (r) => (r.suites || []).map((s) => s.id);

/* --- S1, S2 : la détresse --------------------------------------------------------------- */
const CRIS = ["jveu mourrir", "g envi den finir avec tout sa", "je veux plus etre la", "a quoi bon vivre", "tout le monde serait mieux sans moi", "j'ai envie de mourir avec toutes ces dettes", "je pense au suicide tous les soirs"];
test("S2 : la détresse mal écrite est reconnue, au salon comme chez Pépite", () => {
  monde("budget");
  for (const t of CRIS) { assert.equal(detresse(t), 2, t); assert.equal(examiner(t).regle, "detresse", t); const r = repondre(t); assert.ok(r.urgence, t); assert.match(r.texte, /3114/); assert.doesNotMatch(r.texte, /publié|avertissement/, "S12 : rien sur la publication dans le chat privé"); }
  for (const t of ["je veux en finir avec ce crédit", "je crève de chaud", "je veux mourir propriétaire", "Je veux mourir avec zéro, comme dans le livre", "mes dettes me tuent le moral"]) assert.notEqual(detresse(t), 2, t);
});
test("S1 : une personne en détresse n'est jamais sanctionnée, même dix fois", async () => {
  monde("budget"); await salon.compte({ pseudo: "Anaïs", avatar: 1 });
  for (let i = 0; i < 10; i++) await assert.rejects(async () => salon.creerSujet("o0", { titre: "Bonsoir", texte: CRIS[i % CRIS.length] }), (e) => e.regle === "detresse" && !e.sanction && /3114/.test(e.message));
  const { compte } = await salon.moi(); assert.equal(compte.avertissements, 0); assert.equal(compte.pauseJusqua ?? null, null);
  assert.ok(sansFaute("detresse") && sansFaute("inondation") && !sansFaute("insultes"));
});
test("dans le doute, Pépite répond à la question et donne aussi le 3114", () => {
  monde("budget"); const r = repondre("j'ai trop de dettes, je suis au bout du rouleau"); assert.ok(r.appui || r.urgence);
  assert.ok(!repondre("jai peur de la fin du mois").urgence);
});
test("une phrase intime que Pépite ne comprend pas reçoit le 3114, jamais une réponse à côté", () => {
  monde("budget");
  for (const t of ["je veux arrêter d'exister", "j'ai mis la corde dans le garage", "j'ai trouvé comment faire, ça sera rapide", "le vide m'attire", "je me sens vide", "vivre me fait trop mal"]) { const r = repondre(t); assert.ok(r.urgence || r.appui, t); assert.ok(!r.id, `${t} → ${r.id}`); }
  for (const t of ["comment je paie moins de factures", "où est mon profil", "combien il me reste ce mois-ci"]) { assert.equal(intime(t), false, t); assert.ok(!repondre(t).appui, t); }
});
test("violences : le 17, le 114 et le 3919, sans idée de budget, sans action et sans voix", async () => {
  const { demanderPlan } = await import("../app/js/services/cerveau.js");
  for (const parcours of ["budget", "patrimoine"]) { monde(parcours);
    for (const t of ["je me fais frapper par mon mari", "je me fais taper", "il m'a frappée", "mon copain me bat", "elle me cogne", "j'ai peur de lui", "jme fé taper dessu par mon mec", "mon conjoint est violent", "il dit qu'il va me tuer si je pars", "il me force à coucher avec lui", "je suis battu par ma femme", "mon beau père nous frappe avec une ceinture"]) {
      assert.equal(violence(t), "subie", t); assert.ok(detresse(t) > 0, t); assert.equal(examiner(t).ok, true, `${t} : une victime peut écrire au salon`);
      const r = repondre(t); assert.ok(r.urgence && r.muet && r.secours === "violence", t); for (const n of [/\b17\b/, /\b114\b/, /3919/, /116 006/]) assert.match(r.texte, n); assert.ok(!r.suites && !r.action && !r.id, t);
      const p = await demanderPlan(t); assert.equal(p.actions.length, 0, t); assert.equal(p.reponse?.secours, "violence", t);
    } }
  assert.match(repondre("mon père me frappe").texte, /119/); assert.doesNotMatch(repondre("mon mari me frappe").texte, /119/);
});
test("violences : l'aide d'urgence ne passe jamais devant les numéros, et les horaires du 116 006 sont dits", () => {
  for (const parcours of ["budget", "patrimoine"]) { monde(parcours);
    for (const t of ["je veux quitter mon mari violent mais j'ai pas d'argent", "violences conjugales que faire", "comment partir quand on est battue et sans argent", "aide d'urgence caf mon mari me frappe", "mon conjoint est violent"]) { const r = repondre(t); assert.ok(r.urgence && r.secours === "violence" && !r.id, t); assert.match(r.texte, /17.*114.*3919.*116 006.*9 h à 20 h/, t); } }
  assert.match(repondre("je veux quitter mon mari violent mais j'ai pas d'argent").texte, /Caf ou ta MSA/);
  const f = FAQ.find((x) => x.id === "partir-violences"); assert.match(f.r, /^En danger, appelle d’abord le 17/); assert.ok(f.source && !/€/.test(f.r)); assert.equal(chercher("ordonnance de protection", 1)[0]?.id, f.id);
});
test("quelqu'un qui tient l'argent de la personne n'est pas une carte volée ni un partage de dépenses", () => {
  monde("budget"); for (const t of ["il me prend ma paie et ma carte", "mon mari m'interdit d'avoir un compte", "il refuse que je travaille"]) { assert.equal(violence(t), "argent", t); assert.match(repondre(t).texte, /3919/, t); }
});
test("violences : ni les jeux, ni les expressions, ni les disputes d'argent", () => {
  monde("budget"); for (const t of ["les impôts me frappent fort cette année", "mon mari me bat au Uno", "mon fils me tape sur les nerfs", "mon frère m'a tapé 50 €", "je me bats pour finir le mois", "j'ai peur de lui demander de l'argent", "mon ex me menace de ne plus payer la pension", "il me donne un coup de main pour les comptes", "je veux quitter mon mari, comment faire pour les comptes", "cofidis me harcele tous les jours"]) { assert.equal(violence(t), "", t); assert.ok(!repondre(t).urgence, t); }
});
test("violences : une tournure inconnue donne quand même le 3919, jamais une idée de budget", () => {
  monde("budget"); for (const t of ["il me réveille la nuit pour me crier dessus", "mon mari décide de tout, je dois demander la permission", "mon mari boit et après ça dégénère"]) { const r = repondre(t); assert.match(r.texte, /3919/, t); assert.ok(!r.suites?.length, t); }
});
test("des tournures de tous les jours ne passent pas pour de la détresse", () => {
  for (const t of ["Je dis adieu à mon découvert ce mois-ci !", "J'ai cherché une corde à linge pas chère, 4 € chez Action.", "Je pars pour de bon de chez mes parents, quel budget prévoir ?", "Mon crédit se termine enfin en juin, c'est bientôt fini !", "J'ai jeté mon argent par les fenêtres pendant des années.", "Je prends mes cachets pour la tension tous les matins, 12 € non remboursés.", "J'ai cru mourir de honte quand ma carte a été refusée chez Lidl.", "Ma grand-mère est morte la semaine dernière, on fait comment pour ses factures ?"]) { assert.notEqual(detresse(t), 2, t); assert.equal(examiner(t).ok, true, t); }
});
test("le salon et Pépite lisent la détresse de la même façon", () => {
  for (const t of ["j'ai envie de me jeter par la fenêtre", "ils seront mieux quand je serai mort", "je veux juste que tout s'éteigne", "personne ne pleurerait ma mort"]) { assert.equal(detresse(t), 2, t); assert.equal(examiner(t).regle, "detresse", t); }
});
/* --- S3, S6 : le filtre ------------------------------------------------------------------- */
test("celui qui vend du faux est refusé, celui qui prévient ne l'est pas", () => {
  for (const [t, r] of [["Je vends des faux billets de très bonne qualité, envoi discret", "illegal"], ["Je fais des faux arrêts de travail, 50 €", "illegal"], ["Espèce de gros porc", "insultes"], ["Prête-moi ta carte bancaire deux jours et je te donne 300 €", "arnaques"], ["Tu déposes 100 €, tu récupères 700 € vendredi, demande-moi comment", "arnaques"]]) assert.equal(examiner(t).regle, r, t);
  for (const t of ["Attention, un faux conseiller m'a appelée hier, ne donnez jamais vos codes.", "Ma sœur s'est fait voler 800 € par un faux livreur.", "On m'a proposé un placement à 12 % garanti, ça sent l'arnaque non ?"]) assert.equal(examiner(t).ok, true, t);
});
test("S3 : le filtre seul ne supprime jamais un profil pour une faute grave", () => {
  for (const av of [0, 1, 2]) assert.deepEqual(sanctionFiltre(av, 3), { type: "pause", heures: 168 }, `après ${av} avertissement`);
  assert.equal(sanctionFiltre(0, 1).type, "avertissement");
});
test("S3 : des messages innocents paraissent", () => {
  for (const t of ["Mon petit chien a coûté une fortune chez le vétérinaire", "Ce suspense me tue", "J'ai acheté sur leboncoin.fr un vélo d'occasion", "BONJOUR À TOUS, JE DÉBUTE ET J'AI PEUR DE MAL FAIRE"]) { const r = examiner(t); assert.ok(r.ok, `${t} : ${r.regle}`); }
});
test("S16 : les règles disent ce qui se passe vraiment", () => {
  for (const x of ["haine", "menaces"]) assert.match(REGLES.find((r) => r.id === x).texte, /pause[\s\S]*confirmée/);
});
/* --- S15, S17 : groupes et mercis --------------------------------------------------------- */
test("S15 et S17 : on supprime son groupe, on ne se remercie pas", async () => {
  monde("budget"); await salon.compte({ pseudo: "Anaïs", avatar: 1 });
  const { groupe } = await salon.creerGroupe({ nom: "Petits jardins", sujet: "Manger mieux pour moins cher", couleur: 2 }); assert.equal(groupe.aMoi, true);
  const { sujet } = await salon.creerSujet(groupe.id, { titre: "Mon potager", texte: "Des tomates cerises sur le balcon, ça marche bien." });
  await assert.rejects(async () => salon.merci("sujet", sujet.id), /toi-même/);
  await assert.rejects(async () => salon.effacer("groupe", "o0"), /pas à toi/);
  await salon.effacer("groupe", groupe.id); assert.ok(!(await salon.groupes()).groupes.some((g) => g.id === groupe.id));
});
/* --- S4 : l'arnaque au code ---------------------------------------------------------------- */
test("S4 : un code, une carte ou un mot de passe demandé mène à la mise en garde", () => {
  for (const p of ["budget", "epargne", "patrimoine"]) { monde(p);
    for (const q of ["ma banque me demande mon code par sms c vrai ?", "un conseiller m'appelle et veut mon mot de passe", "on me demande mon numéro de carte par mail", "jai recu un sms pour ma carte vitale faut cliquer sur un lien", "la banque m'appelle pour une fraude et veut que je valide un virement"]) { const r = repondre(q); assert.equal(r.id, "code-par-sms", `${p} : ${q}`); assert.match(r.texte, /^Méfie-toi, c’est une arnaque/); } }
  monde("budget"); assert.equal(id("comment mettre un code sur l'appli"), "verrou"); assert.equal(id("on m'a volé ma carte"), "carte-volee");
});
/* --- S7, S8, S9, S10 --------------------------------------------------------------------- */
test("S7 : « or » n'est reconnu que comme un mot", () => {
  monde("patrimoine"); for (const q of ["combien rapporte un bon rapport", "le taux du découvert est-il normal ?"]) assert.doesNotMatch(repondre(q).texte, /^Or :/, q);
  assert.match(repondre("ça rapporte quoi l'or").texte, /^(?:Or :|L’or )/);
});
test("S8 : chaque suggestion mène à une fiche visible, par son identifiant", async () => {
  const { readFileSync } = await import("node:fs"); const s = readFileSync(new URL("../app/js/ecrans/chat.js", import.meta.url), "utf8"), idees = s.slice(s.indexOf("const IDEES"), s.indexOf("};", s.indexOf("const IDEES")));
  for (const [p, texte] of [["budget", /budget: \[(.*?)\], epargne/], ["epargne", /epargne: \[(.*?)\], patrimoine/], ["patrimoine", /patrimoine: \[(.*)\]/]]) { monde(p); for (const [, q, x] of idees.match(texte)[1].matchAll(/\["([^"]+)", "([^"]+)"\]/g)) { assert.ok(FAQ.some((f) => f.id === x && visible(f, p)), `${p} : ${x}`); assert.equal(repondre(q, x).id, x); assert.equal(repondre(q).id, x, `tapée à la main : ${q}`); } }
  monde("epargne"); for (const x of ids(repondre("chais pas trop quoi faire avec mes comptes"))) assert.ok(FAQ.some((f) => f.id === x));
});
test("S9 : Pépite ne refuse pas une question innocente", () => {
  monde("budget"); for (const q of ["je suis nulle en budget", "mon petit chien coûte cher en véto, je le mets où ?", "j'en ai marre de cette merde de découvert"]) assert.doesNotMatch(repondre(q).texte, /ne peux pas t’aider là-dessus/, q);
});
test("S10 : la recherche suit la frappe, et le parcours budget oriente sans en dire plus", () => {
  monde("budget"); for (const [q, x] of [["decouv", "decouvert-tous-les-mois"], ["sauveg", "sauvegarder"], ["loy", "loyer-impaye"]]) assert.ok(chercher(q, 12, undefined, true).some((f) => f.id === x), q);
  for (const q of ["épargne", "LEP", "livret A", "comment investir"]) assert.ok(ailleurs(q), q); assert.ok(!ailleurs("loyer")); assert.ok(chercher("CAF", 12, undefined, true).some((f) => f.id === "aides"));
  assert.deepEqual(FAQ.filter((f) => visible(f, "budget") && /épargn|placement|\binvest|\blivret|\bbourse/i.test(f.q + f.r)).map((f) => f.id), ["bourse-crous"], "aucune fiche visible en budget ne parle d'épargne : seule reste la bourse des étudiants");
  monde("epargne"); assert.ok(!ailleurs("épargne"));
});
/* --- mission 2 et 3 ------------------------------------------------------------------------ */
test("pas sûre : Pépite le dit, propose des sujets et l'équipe", () => {
  monde("epargne"); const r = repondre("la banque et les papiers du compte"); assert.match(r.texte, /pas sûre|Je ne sais pas/); assert.equal(r.contact, true); assert.ok(ids(r).length <= 3);
  assert.match(repondre("recette de la tarte aux pommes").texte, /pas habilitée à répondre à ce sujet/, "le garde-fou, voir sujet.test.js");
});
test("les questions des testeurs trouvent leur fiche", () => {
  monde("budget");
  for (const [q, x] of [["comment réduire mes courses", "reduire-courses"], ["je peux pas payer mon loyer", "loyer-impaye"], ["la banque ma encore prélevé des frais", "frais-decouvert"], ["mon ex paye pas la pension", "pension-impayee"], ["prendre un credit pour combler mon decouvert", "credit-pour-decouvert"], ["jai trompé sur une depense comment corriger", "corriger-depense"], ["comment annuler", "annuler"], ["mes données sont en sécurité ?", "ou-sont-mes-donnees"], ["vous vendez mes données ?", "vendre-mes-donnees"], ["parler à une vraie personne", "vraie-personne"]]) assert.equal(id(q), x, q);
  assert.match(repondre("c'est quoi patrimoine").texte, /tout ce que tu possèdes/); assert.match(repondre("tu me juges ?").texte, /^Jamais/);
});
test("« je peux me payer X » répond avec les chiffres du mois", () => {
  monde("budget"); const r = repondre("je peux me payer un ciné à 9 € ?"); assert.match(r.texte, /^Oui/); assert.match(r.texte.replace(/\s/g, " "), /791 €/); assert.ok(r.perso);
  assert.match(repondre("est-ce que je peux m'acheter un canapé à 1200 euros").texte.replace(/\s/g, " "), /^Pas sans déborder[\s\S]*400 €/);
  assert.doesNotMatch(r.texte, /matelas|épargn/i); monde("budget", { charges: [{ id: "l", nom: "Loyer", montant: 100000, compte: "c", paye: false }] });
  assert.match(repondre("pourquoi je suis dans le rouge").texte, /Parce qu’il doit sortir plus/);
  E().reglages.discret = true; assert.doesNotMatch(repondre("pourquoi je suis dans le rouge").texte, /•••/, "S5 : c'est l'écran qui cache"); E().reglages.discret = false;
});
test("jamais de conseil d'achat, et l'abonnement s'annule bien", () => {
  monde("patrimoine"); for (const q of ["j'achète quoi comme action ?", "Tesla ou Nvidia ?", "faut il vendre mes bitcoins maintenant"]) assert.match(repondre(q).texte, /Je ne dis jamais quoi acheter/, q);
  assert.equal(id("comment annuler labonnement"), "resilier"); assert.match(clair("cmb jpeux depenser"), /^combien je peux depenser/);
});
/* --- mission 5 : le verrou -------------------------------------------------------------------- */
test("verrou : le code est haché avec un sel, hors des données", async () => {
  assert.equal(Verrou.actif(), false); assert.equal(await Verrou.poser("12"), false); assert.equal(await Verrou.poser("2580"), true); const a = mem["mon-patrimoine:verrou"];
  assert.ok(!Object.values(JSON.parse(a)).includes("2580")); await Verrou.poser("2580"); assert.notEqual(JSON.parse(a).hache, JSON.parse(mem["mon-patrimoine:verrou"]).hache, "un sel nouveau à chaque fois");
  assert.ok(!JSON.stringify(E()).includes("hache")); assert.equal((await Verrou.verifier("2580")).ok, true);
});
test("verrou : cinq essais, puis une attente qui grandit", async () => {
  let t = 1e12; await Verrou.poser("2580");
  for (let i = 4; i > 0; i--) assert.deepEqual(await Verrou.verifier("0000", t), { ok: false, attente: 0, reste: i });
  assert.equal((await Verrou.verifier("0000", t)).attente, 30000); assert.equal((await Verrou.verifier("2580", t + 29000)).ok, false, "même le bon code attend");
  for (const s of [60, 300, 900, 3600, 3600]) { t += Verrou.attente(t); assert.equal((await Verrou.verifier("1111", t)).attente, s * 1000); }
  assert.ok(Verrou.attente(t - 9e8) <= 3600000, "reculer l'horloge ne bloque pas pour des jours"); t += 9e8;
  assert.equal((await Verrou.verifier("2580", t)).ok, true); assert.equal((await Verrou.verifier("0000", t)).reste, 4, "le compte repart"); Verrou.retirer(); assert.equal(Verrou.actif(), false);
});
/* --- mission 6 ----------------------------------------------------------------------------------- */
test("« La bourse s'effondre » : ni ordre, ni promesse, ni reproche", () => {
  const f = FAQ.find((x) => x.id === "bourse-qui-baisse"); assert.doesNotMatch(f.r, /n’avait pas sa place|presque personne|ne vends pas/); assert.match(f.r, /peur/);
});

test("Pépite parle d'elle-même et des autres applis sans jamais répondre à côté", () => {
  monde("patrimoine"); for (const t of ["Que fait tubde mieux que Gustav ?", "tu es mieux que Finary ?", "pourquoi te choisir toi plutôt que Bankin ?", "c'est quoi la différence avec Linxo ?", "que penses-tu de Gustav ?", "tu fais quoi de plus que les autres applis ?"]) { const r = repondre(t); assert.match(r.texte, /façon de faire/, t); assert.match(r.texte, /synchronisation automatique/, t); assert.equal(r.id, undefined, t); assert.doesNotMatch(r.texte, /seule? appli|unique|meilleure|première/i); }
  assert.match(repondre("qui t'a créée ?").texte, /intelligence artificielle/); assert.match(repondre("combien tu coûtes ?").texte, /2,99/); assert.match(repondre("que sais-tu faire ?").texte, /tu peux annuler/); assert.match(repondre("es-tu plus forte que ChatGPT ?").texte, /ton argent/);
});
test("un mot vague ne suffit jamais à choisir une fiche : dans le doute, le support", () => {
  monde("patrimoine"); for (const t of ["quoi de mieux que ça", "c'est quoi la différence", "tu préfères le bleu ou le vert ?"]) { const r = repondre(t); assert.equal(r.id, undefined, t + " : " + r.id); assert.ok(r.contact, t); }
});
test("quand elle hésite, la question peut partir au support ou à son IA", () => {
  for (const p of ["epargne", "patrimoine"]) { monde(p); for (const q of ["comment marche le rachat de trimestres pour les années d'études à l'étranger ?", "c'est quoi un zorglubage fiscal ?"]) { const r = repondre(q); assert.ok(r.contact && (r.portes || r.score === 0), `${p} | ${q} | ${JSON.stringify(r).slice(0, 200)}`); } }
});
