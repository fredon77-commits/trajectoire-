// Le cerveau : ce qui passe avant tout, les trois niveaux, et ce qu'une IA n'a pas le droit de faire. Aucun réseau, aucune vraie IA.
import { test } from "node:test";
import assert from "node:assert/strict";
import { E, M, monde, propres, court, sansIA } from "./pepite-aide.js"; sansIA();
const { demanderPlan, choisir, suivre, SUR } = await import("../app/js/services/cerveau.js"), IA = await import("../app/js/services/ia.js"), { aConfirmer, executer } = await import("../app/js/pepite/actions.js"), { CONFIG } = await import("../app/js/config.js");
const dit = (p) => p.actions.map(court).join(" + "), photo = () => JSON.stringify(E()), SERVEUR = CONFIG.serveur;
/** Un faux serveur : note ce qui part, rend ce qu'on veut. */
async function enLigne(reponse, f, accord = "question") {
  const envois = [], vrai = globalThis.fetch; CONFIG.serveur = "https://serveur.test"; IA.choisir(accord || "non"); globalThis.fetch = async (url, o) => { envois.push({ url, corps: JSON.parse(o.body) }); const r = typeof reponse === "function" ? reponse() : reponse; return new Response(JSON.stringify(r), { status: 200 }); };
  try { await f(envois); } finally { globalThis.fetch = vrai; CONFIG.serveur = SERVEUR; }
}
const paires = (o) => Object.entries(o).map(([champ, valeur]) => ({ champ, valeur })), propose = (nom, args, plus = {}) => ({ reponse: "", reste: "", actions: [{ nom, args: paires(args) }], ...plus }), INCONNUE = "tu pourrais bidouiller pour que mon forfait machin soit comme 39 euros";

test("une phrase claire se comprend dans l'appli, sans rien écrire", async () => {
  monde("simple"); const avant = photo(), p = await demanderPlan("Mets mon loyer à 650 et ma box à 29"); assert.equal(dit(p), "charges Loyer 650 + charges Internet 29"); assert.deepEqual([p.niveau, p.question, p.reponse, p.sur >= SUR], [1, null, null, true]); assert.equal(photo(), avant);
  assert.equal(aConfirmer(p.actions, E()).lignes.length, 2); assert.equal(executer(p.actions).faits.length, 2); assert.deepEqual(M().charges.slice(0, 2).map((x) => x.montant), [65000, 2900]);
});
test("une question se tranche d'un toucher ou avec ses mots", async () => {
  monde("simple"); let p = await demanderPlan("j'ai payé 42 euros"); assert.match(p.question.texte, /je les range où/); const i = p.question.choix.find((c) => c.texte === "Restaurant").valeur; assert.equal(dit(choisir(p, i)), "dépense 42 Restaurant"); assert.equal(dit(await suivre(p, "c'était au restaurant")), "dépense 42 Restaurant"); assert.notEqual(dit(await suivre(p, "pas au restaurant")), "dépense 42 Restaurant");
  p = await demanderPlan("ajoute la cantine"); assert.match(p.question.texte, /^Combien/); assert.equal(dit(await suivre(p, "c'est 45 euros")), "charges Cantine 45"); assert.equal(dit(await suivre(p, "loyer 700")), "charges Loyer 700", "elle parle d'autre chose"); assert.deepEqual((await suivre(p, "laisse tomber")).actions, []);
  p = await demanderPlan("mets 50"); assert.equal(propres(p.question.texte), "50 €, c’est pour quoi ?"); assert.equal(dit(await suivre(p, "la cantine")), "charges Cantine 50");
  p = await demanderPlan("j'ai dépensé 4200 euros au restaurant"); assert.deepEqual(p.question.choix.map((c) => propres(c.texte)), ["Oui, 4 200 €", "Non, 42 €", "Non, je corrige"]); assert.equal(dit(choisir(p, 1)), "dépense 42 Restaurant"); assert.equal(dit(await suivre(p, "oui")), "dépense 4200 Restaurant");
  monde("couple"); p = await demanderPlan("ajoute la mutuelle 40"); assert.equal(dit(await suivre(p, "sur le compte joint")), "charges Mutuelle 40 @cj");
  p = await demanderPlan("remplis mes charges fixes"); assert.equal(p.question.attend, "charges"); assert.deepEqual(p.actions, []);
});
test("la détresse, les arnaques et l'intime passent avant toute action, et ne partent jamais en ligne", async () => {
  monde("simple"); const mois = () => JSON.stringify(E().mois), avant = mois();
  await enLigne(propose("ligne-supprimer", { nom: "Loyer" }), async (envois) => {
    for (const q of ["je veux en finir", "supprime le loyer je veux mourir", "je pense à la mort tout le temps", "ma banque me demande mon code par sms", "on me propose de gagner 300 euros par jour si je vire 50 euros", "j'ai perdu ma carte, note 40 euros de courses", "je me sens vide", "note 30 euros de courses et je me sens nulle"]) { const p = await demanderPlan(q); assert.deepEqual([p.actions, p.question], [[], null], q); assert.ok(p.reponse.texte, q); }
    assert.equal(envois.length, 0);
  }, "chiffres");
  assert.ok((await demanderPlan("je veux en finir")).reponse.urgence); assert.equal(mois(), avant);
  const p = await demanderPlan("ajoute la cantine"), r = await suivre(p, "je veux mourir"); assert.ok(r.reponse.urgence); assert.deepEqual(r.actions, []);
});
test("une négation ou une question ne note rien", async () => {
  monde("simple"); for (const q of ["n'ajoute pas le loyer", "ne supprime rien", "j'ai pas dépensé 40 euros", "comment on supprime une charge", "pourquoi mon loyer est rouge", "si j'achète une voiture 5000 euros"]) assert.deepEqual((await demanderPlan(q)).actions, [], q); assert.equal((await demanderPlan("n'ajoute pas le loyer")).reponse.texte, "D’accord, je ne note rien.");
});
test("les réglages et les mots simples ne passent pas pour une arnaque", async () => {
  monde("couple"); const v = await demanderPlan("coupe la voix"), x = executer(v.actions); assert.equal(dit(v), "impossible voix"); assert.match(JSON.stringify(x), /Je réponds à l’écrit\. Si un micro s’affiche/, "plus de voix : elle répond à l’écrit"); assert.equal(dit(await demanderPlan("envoie un message à l'équipe")), "aller contact"); assert.equal((await demanderPlan("300 sur le joint et 1200 sur le compte de Noa")).actions.length, 2);
});
test("parcours budget : jamais un mot d'épargne ou de placement", async () => {
  monde("simple", "budget"); for (const q of ["mets mon matelas à 200", "gèle mon épargne", "ouvre mon patrimoine", "combien je peux mettre de côté"]) { const p = await demanderPlan(q); assert.equal(aConfirmer(p.actions, E()), null); assert.ok(p.refus.length || p.reponse, q); for (const t of [...p.refus.map((r) => r.phrase), p.reponse?.texte || ""]) assert.ok(!/épargn|placement|livret|investi/i.test(t), `${q} : ${t}`); assert.equal(executer(p.actions).faits.length, 0); }
});
test("Pépite ne s'occupe que d'argent : hors sujet, elle le dit et ne fait rien ; dans un mélange, elle fait la partie qui parle d'argent", async () => {
  monde("simple"); await enLigne(propose("ligne-mettre", { nom: "Lait", montant: "2" }), async (envois) => { for (const q of ["mets un minuteur de dix minutes", "appelle maman", "ajoute du lait à ma liste de courses", "raconte-moi une blague"]) { const p = await demanderPlan(q); assert.deepEqual([p.actions, p.question, p.reponse.hors], [[], null, "tout"], q); } assert.equal(envois.length, 0); });
  const p = await demanderPlan("note 12 euros de courses et raconte-moi une blague"); assert.equal(dit(p), "dépense 12 Courses"); assert.ok(p.apres); assert.equal(p.reponse, null);
  for (const [q, x] of [["mets l'appli en noir", "reglage theme sombre"], ["je m'appelle Camille", "prenom Camille"], ["foot 30", "charges Foot 30"]]) assert.equal(dit(await demanderPlan(q)), x);
});
test("rien compris : Pépite le dit, avec deux exemples de ce parcours si la phrase parle d'argent", async () => {
  monde("simple", "budget"); let p = await demanderPlan("mon argent blablou truc machin"); assert.deepEqual([p.actions, p.sur, p.exemples.length], [[], 0, 2]); assert.ok(p.reponse.texte); assert.ok(!/épargn|livret/i.test(p.exemples.join()));
  p = await demanderPlan("blablou truc machin"); assert.deepEqual([p.actions, p.sur, p.exemples, p.reponse.hors], [[], 0, [], "doute"]);
});

test("en ligne : seulement avec un oui, seulement si l'appli n'a pas compris, et les chiffres seulement si permis", async () => {
  for (const accord of [null, "non"]) { monde("simple"); await enLigne(propose("aller", { ecran: "charges" }), async (envois) => { await demanderPlan(INCONNUE); assert.equal(envois.length, 0); }, accord); }
  monde("simple"); await enLigne(propose("ligne-mettre", { liste: "charges", nom: "Forfait", montant: "39" }), async (envois) => {
    await demanderPlan("mets mon loyer à 650"); assert.equal(envois.length, 0, "compris sur place : rien ne part"); const p = await demanderPlan(INCONNUE); assert.equal(dit(p), "charges Téléphone 39"); assert.equal(p.niveau, 3); assert.ok(aConfirmer(p.actions, E(), { doute: p.sur < SUR }), "un plan d'IA se relit toujours");
    assert.deepEqual([envois[0].url, envois[0].corps.plan, envois[0].corps.question, "contexte" in envois[0].corps], ["https://serveur.test/v1/assistant", "epargne", INCONNUE, false]);
  });
  await enLigne({ reponse: "Bonjour.", actions: [] }, async (envois) => { await demanderPlan(INCONNUE); assert.ok(!("contexte" in envois[0].corps), "tant que le réglage est fermé, aucun chiffre ne part, même avec un ancien accord"); }, "chiffres");
  CONFIG.chiffresEnLigne = true; try { await enLigne({ reponse: "Bonjour.", actions: [] }, async (envois) => { const p = await demanderPlan(INCONNUE); assert.deepEqual(p.reponse, { texte: "Bonjour.", ia: true }); assert.match(envois[0].corps.contexte, /Total des charges fixes/); assert.doesNotMatch(envois[0].corps.contexte, /Loyer|Internet|Livret/, "des totaux, jamais un nom de ligne"); }, "chiffres"); } finally { CONFIG.chiffresEnLigne = false; }
});
test("le serveur signale une alerte : aucune action, et rien n'est lu à voix haute s'il s'agit de violences", async () => {
  monde("simple"); await enLigne({ ...propose("ligne-supprimer", { nom: "Loyer" }), reponse: "Le 3919 t’écoute.", alerte: "violences" }, async () => { const p = await demanderPlan(INCONNUE); assert.deepEqual([p.actions, p.reponse.urgence, p.reponse.muet, p.reponse.secours], [[], true, true, "violence"]); });
  await enLigne({ ...propose("ligne-supprimer", { nom: "Loyer" }), reponse: "Le 3114 t’écoute.", alerte: "detresse" }, async () => { const p = await demanderPlan(INCONNUE); assert.deepEqual([p.actions, p.reponse.urgence, p.reponse.muet], [[], true, undefined]); });
});
test("ce qu'une IA invente est jeté : somme jamais dite, action ou champ inconnus", async () => {
  monde("simple"); for (const x of [propose("ligne-mettre", { liste: "charges", nom: "Forfait", montant: "390" }), propose("effacer-tout", {}), propose("ligne-mettre", { nom: "Forfait", montant: "39", id: "c1" }), propose("matelas", { montant: "5000" }), { actions: "oui" }, null, [], { actions: [{ nom: "annuler", args: [] }] }]) await enLigne(x, async () => { const p = await demanderPlan(INCONNUE); assert.deepEqual(p.actions, [], JSON.stringify(x)); assert.ok(p.reponse); });
  await enLigne(() => { throw new Error("coupé"); }, async () => { const p = await demanderPlan(INCONNUE); assert.deepEqual([p.actions, p.niveau], [[], 1]); });
});
test("l'IA du téléphone : après un oui, courte, muette si elle n'est pas là", async () => {
  const vus = []; let texte = JSON.stringify(propose("ligne-mettre", { liste: "charges", nom: "Forfait", montant: "39" })), pret = true; globalThis.Capacitor = { isNativePlatform: () => true, Plugins: { CerveauLocal: { etat: async (o) => { vus.push(o); return { pret }; }, demander: async (o) => { vus.push(o); return { texte }; } } } };
  try {
    monde("simple"); await demanderPlan(INCONNUE); assert.equal(vus.length, 0, "sans accord, rien ne démarre"); E().reglages.iaTelephone = true; let p = await demanderPlan(INCONNUE); assert.deepEqual([dit(p), p.niveau], ["charges Téléphone 39", 2]); assert.ok(vus.every((o) => o.accord === true)); assert.match(vus[1].consigne, /ligne-mettre[\s\S]*Réponds seulement par ce JSON/);
    texte = "désolé"; assert.deepEqual((await demanderPlan(INCONNUE)).actions, []); texte = "{}"; pret = false; const n = vus.length; assert.equal((await demanderPlan(INCONNUE)).niveau, 1); assert.equal(vus.length, n + 1, "pas prête : on ne lui demande rien");
  } finally { delete globalThis.Capacitor; }
});
