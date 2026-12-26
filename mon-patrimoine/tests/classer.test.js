// Pépite répond juste, ou dit qu'elle ne sait pas. Le classeur local, son entraînement, et les erreurs relevées par les testeurs : une par une.
import { test } from "node:test"; import assert from "node:assert/strict"; import { statSync, readFileSync } from "node:fs";
import { monde, E, M, propres } from "./pepite-aide.js"; import { FAQ, visible } from "../app/js/contenu/faq.js"; import { POIDS } from "../app/js/contenu/poids.js";
const { classer, HORS_FICHES, traits, scores } = await import("../app/js/services/classer.js"), { demanderPlan, oublier } = await import("../app/js/services/cerveau.js"), { comprendre } = await import("../app/js/pepite/comprendre.js"), { repondre } = await import("../app/js/services/assistant.js"), { detresse, intime } = await import("../app/js/services/moderation.js"), { reperer } = await import("../app/js/pepite/nombres.js");
const plan = async (t, m = "riche", p) => { monde(m, p); oublier(); return demanderPlan(t); };
const lire = (t) => { monde("riche"); return comprendre(t, { E: E() }); }, noms = (r) => r.actions.map((a) => a.nom);
const NESAITPAS = /^(?:Je ne suis pas sûre d’avoir bien compris|Je ne sais pas répondre à ça)/;
/** Elle ne sait pas : elle le dit, laisse le support, et propose trois sujets au plus. */
const seTait = (p, t) => { assert.equal(p.actions.length, 0, t); assert.equal(p.question, null, t); assert.match(p.reponse.texte, NESAITPAS, t); assert.equal(p.reponse.contact, true, t); assert.ok((p.reponse.suites || []).length <= 3, t); };

test("les poids : une classe par fiche, les sujets hors des fiches, moins de 1 000 Ko", () => {
  assert.deepEqual(POIDS.classes.map((c) => c[0]).sort(), [...FAQ.map((f) => f.id), ...HORS_FICHES].sort(), "une fiche ajoutée ou retirée : relancer node outils/entrainer.mjs --calibre");
  assert.ok(statSync(new URL("../app/js/contenu/poids.js", import.meta.url)).size < 1000 * 1000); assert.ok(!/fetch|import\(|XMLHttp/.test(readFileSync(new URL("../app/js/services/classer.js", import.meta.url), "utf8")), "rien ne passe par le réseau");
});
test("le classeur : stable, borné, et sourd aux accents", () => {
  for (const t of ["", "?", "😀", "a", "x".repeat(5000), "comment sauvegarder mes données"]) { const r = classer(t); assert.ok(r.sur >= 0 && r.sur <= 1, t.slice(0, 20)); assert.equal(r.fiches.length, 4); assert.equal(scores(t).length, POIDS.classes.length); }
  assert.deepEqual([...traits("Épargne à côté")], [...traits("epargne a cote")]); assert.equal(classer("comment sauvegarder mes données").id, "sauvegarder");
});
test("une question sur l'appli ou l'argent trouve sa fiche, même mal écrite", () => {
  monde("riche"); for (const [t, id] of [["comment changer de telephone sans perdre mes données", "sauvegarder"], ["c koi un etf", "cest-quoi-etf"], ["jpeux pas payer le loyer", "loyer-impaye"], ["c'est quoi le per", "cest-quoi-per"]]) assert.equal(repondre(t).id, id, t);
  const r = repondre("je peu pa payé mon loyé"); assert.equal(r.id || r.suites[0]?.id, "loyer-impaye", "trop de fautes pour être sûre : le bon sujet est au moins proposé en premier");
});
test("ce qu'elle ne sait pas : elle le dit, avec le support et trois sujets au plus", async () => {
  for (const t of ["c'est quoi la différence entre un prêt travaux et un prêt perso", "comment négocier mon salaire", "trouve moi une assurance moins chère"]) seTait(await plan(t), t);
});

test("en parcours budget : rien de caché n'est montré ni proposé", async () => {
  for (const t of ["c'est quoi un etf", "dois-je ouvrir un pea", "combien vaut mon bitcoin", "comment remplir mon livret", "je suis à découvert", "où placer mon argent", "comment on fait un budget"]) { const p = await plan(t, "simple", "budget"), F = [p.reponse?.id, ...(p.reponse?.suites || []).map((x) => x.id)].filter(Boolean); for (const id of F) assert.ok(visible(FAQ.find((f) => f.id === id), "budget") || FAQ.find((f) => f.id === id).theme !== "appli", `${t} : ${id}`); } // une définition de finance se donne à tout le monde : apprendre, c’est le début du chemin
});

/* ---- Les erreurs relevées ---- */
test("une vente ou un achat « sur mon compte courant » se note, sans définir l'ETF", async () => {
  for (const [t, sens, id] of [["j'ai vendu 2 parts d'ETF Monde à 510 euros sur mon compte courant", "vente", "a2"], ["j'ai acheté 3 parts d'ETF Monde à 500 euros depuis mon compte courant", "achat", "a2"], ["j'ai vendu 0,01 bitcoin à 60000 euros sur mon compte courant", "vente", "a3"]]) {
    const { actions: [a] } = await plan(t); assert.equal(a?.nom, "actif-mouvement", t); assert.equal(a.args.sens, sens, t); assert.equal(a.args.id, id, t); assert.equal(a.args.argent, "cc", t);
  }
});
test("la bourse a baissé : une fiche, jamais une ligne à créer", async () => {
  const p = await plan("la bourse a baissé, je vends tout ?"); assert.ok(p.reponse?.id === "bourse-qui-baisse" || /baiss|perte|vend/i.test(p.reponse.texte), p.reponse.texte); assert.equal(p.question, null); assert.equal(p.actions.length, 0);
});
test("« x10 » n'est pas dix euros", async () => {
  for (const t of ["cette crypto va faire x10", "ça a fait 10x", "mon argent multiplié par 3"]) assert.equal(reperer(t).filter((x) => x.type === "montant").length, 0, t);
  assert.ok(reperer("3 x 20 euros").some((x) => x.type === "montant")); const p = await plan("un ami m'a dit que cette crypto va faire x10"); assert.equal(p.actions.length, 0); assert.match(p.reponse.texte, /Personne ne peut savoir/); // caractere.js : la contradiction
});
test("les envies d'investir : ni ligne inventée, ni fiche à côté", async () => {
  for (const t of ["je devrais investir combien par mois ?", "où investir 10000 euros ?", "es-tu responsable si je perds de l'argent ?"]) { const p = await plan(t); assert.equal(p.actions.length, 0, t); assert.match(p.reponse.texte, /filet|repères|responsable|placement/i, t); } // caractere.js répond
});
test("« c'est trop » après une somme n'est pas un appel au secours", async () => {
  const p = await plan("Est-ce que 600 euros de loyer c'est trop"); assert.doesNotMatch(p.reponse.texte, /3114/); assert.equal(detresse("Est-ce que 600 euros de loyer c'est trop"), 0);
  for (const t of ["je n'en peux plus, c'est trop", "c'est trop pour moi, je veux mourir", "je vais me jeter par la fenêtre", "je dois 600 euros et je veux en finir"]) assert.ok(detresse(t) > 0, t);
});
test("les images de l'argent ne sont pas des dangers, la vraie détresse reste vue", () => {
  for (const t of ["payer un loyer c'est jeter l'argent par la fenêtre", "mon matelas pour les coups durs, je le mets où ?", "je laisse tout sur le livret ou c'est pas malin", "j'en ai marre d'être à -300 en permanence"]) assert.equal(detresse(t), 0, t);
  for (const t of ["je veux me jeter par la fenêtre à cause de l'argent", "j'en ai marre d'être en vie", "il me donne des coups", "je vais sauter du pont"]) assert.ok(detresse(t) > 0, t);
});
test("des dividendes, ce n'est pas intime", async () => {
  assert.equal(intime("J'ai reçu des dividendes"), false); const p = await plan("J'ai reçu des dividendes"); assert.match(p.question?.texte || "", /De quel placement/);
});
test("« oublie » n'est un ordre qu'au début", async () => {
  assert.equal((await plan("mon mec oublie toujours mon anniversaire")).actions.length, 0); assert.deepEqual(noms(lire("oublie internet")), ["ligne-supprimer"]);
  assert.deepEqual(lire("j'ai oublié de noter 20 euros de courses").actions.map((a) => [a.nom, a.args.montant]), [["depense-noter", 2000]]);
});
test("la taxe foncière a sa fiche, sans chiffre", async () => {
  const p = await plan("c'est quoi la taxe foncière"); assert.equal(p.reponse?.id, "taxe-fonciere"); assert.match(p.reponse.texte, /impots\.gouv\.fr/); assert.doesNotMatch(p.reponse.texte, /\d/);
});

/* ---- Les autres, trouvées en cherchant ---- */
test("une question ne coche, n'efface et ne crée rien", async () => {
  for (const t of ["quand est-ce que le loyer passe", "quand est-ce que mon salaire tombe", "le loyer passe quand"]) { const p = await plan(t); assert.deepEqual(p.actions.map((a) => a.nom), ["lire"], t); }
  assert.deepEqual((await plan("remets la dépense que je viens d'enlever")).actions.map((a) => a.nom), ["annuler"]); // elle défait le dernier geste, après l'avoir montré
  for (const t of ["y a des frais si je retire des billets au distributeur ?", "supprimer mon profil de la communauté", "j'ai changé de numéro de téléphone", "je gagne 1800 c'est bien ?", "j'ai 62 ans et 150 trimestres", "est-ce que l'état peut voir mes comptes"]) { const p = await plan(t); assert.equal(p.actions.length, 0, t); assert.equal(p.question, null, t); }
});
test("chaque date va à sa dépense, dite avant ou après", () => {
  const D = (t) => lire(t).actions.map((a) => a.args.date), [hier, jour] = D("resto 45 hier et essence 60 aujourd'hui"); assert.ok(hier < jour);
  for (const t of ["hier resto 45 et ce matin essence 60", "hier 45 euros de resto et ce matin 60 d'essence", "hier resto 45 et essence 60 ce matin"]) assert.deepEqual(D(t), [hier, jour], t); assert.deepEqual(D("hier resto 45 et essence 60"), [hier, hier]);
});
test("les mots collés : « jai payé », « ma rendu », « bjr »", () => {
  for (const t of ["jai payé 40 de resto", "bjr jai payé le resto 40", "g payé 40 de resto"]) assert.deepEqual(lire(t).actions.map((a) => [a.nom, a.args.montant, a.args.note]), [["depense-noter", 4000, "Resto"]], t);
  const [a, b] = lire("jai payé le resto 40 et mon pote ma rendu 20").actions; assert.equal(a.args.montant, 4000); assert.ok(!a.args.rembourse); assert.equal(b.args.liste, "revenus"); assert.equal(b.args.montant, 2000);
});
test("une maison n'est pas une dépense du mois", () => { assert.deepEqual(noms(lire("ajoute ma maison 250000")), ["actif-mettre"]); assert.deepEqual(noms(lire("note une dépense maison 30")), ["depense-noter"]); });
test("un ordre clair reste un ordre", async () => {
  for (const [t, nom] of [["mets le loyer à 720", "ligne-mettre"], ["j'ai payé 12 euros de pain", "depense-noter"], ["supprime internet", "ligne-supprimer"], ["mon livret A est à 3200", "actif-mettre"], ["annule", "annuler"], ["il me reste combien ?", "lire"]]) assert.equal((await plan(t)).actions[0]?.nom, nom, t);
});
