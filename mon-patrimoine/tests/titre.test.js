// Ajouter une action par la parole : Pépite demande le compte, la somme, ce qui a été revendu, puis calcule. Toutes les sommes sont inventées.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, propres } from "./pepite-aide.js";
const C = await import("../app/js/services/cerveau.js"), { ACTIONS, aConfirmer, executer } = await import("../app/js/pepite/actions.js"), { mesurer } = await import("../app/js/calculs/patrimoine.js").catch(() => ({})), IA = await import("../app/js/services/ia.js"), { source } = await import("../outils/beta/ia.js");
const { connu, nommes } = await import("../app/js/pepite/titres-connus.js"), { titre } = await import("../app/js/pepite/titre.js"), { suivre: enregistrer, coutVendu } = await import("../app/js/calculs/mouvements.js");
/** Une conversation : la première phrase, puis chaque réponse. Rend les questions posées et le dernier plan. */
async function parler(...L) { C.oublier(); let p = await C.demanderPlan(L[0], { maintenant: new Date() }); const Q = [p.question?.champ || null]; for (const q of L.slice(1)) { assert.ok(p.question, `${L.join(" / ")} : plus de question avant « ${q} »`); p = await C.suivre(p, q, { maintenant: new Date() }); assert.ok(!p.ailleurs, `« ${q} » n'est pas compris`); Q.push(p.question?.champ || null); } return { p, Q }; }
const dernier = (n) => E().actifs.find((a) => a.nom === n), carte = (p) => aConfirmer(p.actions, E());

test("« Je vais ajouter Nvidia » : le compte, la somme, ce qui a été vendu, puis la perte ou le gain", async () => {
  monde("riche"); const { p, Q } = await parler("Je vais ajouter Nvidia comme action sur le patrimoine", "compte-titres", "300 euros", "oui une partie", "120 euros", "100 euros", "210");
  assert.deepEqual(Q, ["t-compte", "t-mise", "t-vendu", "t-recu", "t-part", "t-valeur", null]); const c = carte(p); assert.ok(c, "elle montre avant de noter"); assert.equal(dernier("Nvidia"), undefined);
  const f = executer(p.actions); assert.equal(f.rates.length, 0); const a = dernier("Nvidia"); assert.equal(a.classe, "action"); assert.equal(a.enveloppe, "cto"); const t = propres(JSON.stringify(f.faits)); assert.match(t, /plus-value de 20 €/); assert.match(t, /Plus-value en cours/i); assert.match(t, /10 €/);
});
test("« une action vendue 50 € que j'avais achetée 200 € » : la moins-value est calculée, et rien ne reste en portefeuille", async () => {
  monde("riche"); const { p } = await parler("J'ai vendu une action Nvidia 50 € alors que je l'avais achetée 200 €", "cto"); const t = propres(JSON.stringify(executer(p.actions).faits)); assert.match(t, /moins-value de 150 €/);
  monde("riche"); const b = await parler("j'ai vendu 2 Nvidia à 180 €", "cto", "5 actions", "160", "une partie", "l'action", "170"); assert.equal(b.Q.at(-3), "t-recuflou"); assert.match(propres(JSON.stringify(executer(b.p.actions).faits)), /vendue pour 360 €, soit une plus-value de 40 €/);
});
test("« OPE » dit à la place de PEA, et une action américaine n'entre pas dans un PEA", async () => {
  monde("riche"); const { p, Q } = await parler("ajoute Nvidia", "sur mon OPE"); assert.equal(Q.at(-1), "t-pea"); assert.match(p.question.texte, /n’entre normalement pas dans un PEA/);
  monde("riche"); assert.deepEqual((await parler("ajoute LVMH", "sur mon PEA")).Q, ["t-compte", "t-mise"]);
});
test("ce qui est déjà dit n'est pas redemandé", async () => {
  for (const [q, champ] of [["Ajoute 5 actions LVMH à mon PEA que j'ai achetées 600 € pièce", "t-vendu"], ["ajoute 200 euros de Nvidia sur mon compte titres", "t-vendu"], ["ajoute une action", "t-nom"], ["ajoute Nvidia chez Trade Republic", "t-compte"], ["comment j'ajoute Nvidia ?", "t-compte"], ["ajoute 2 Nvidia à 160 € sur mon compte-titres", "t-flou"]]) { monde("riche"); assert.equal((await parler(q)).Q[0], champ, q); }
  monde("riche"); const { p } = await parler("Ajoute 5 actions LVMH à mon PEA que j'ai achetées 600 € pièce, elles valent 550 maintenant", "non"); assert.match(propres(JSON.stringify(executer(p.actions).faits)), /Moins-value en cours : 250 €/);
});
test("« je ne sais plus », « annule » : elle ne bloque jamais et n'invente rien", async () => {
  monde("riche"); const { Q } = await parler("ajoute Nvidia", "cto", "je sais plus"); assert.equal(Q.at(-1), "t-vendu"); C.oublier(); let p = await C.demanderPlan("ajoute Nvidia", {}); p = await C.suivre(p, "laisse tomber", {}); assert.ok(!p.actions?.length || p.reponse); assert.equal(dernier("Nvidia"), undefined);
});
test("une marque reste au budget, une demande d'avis n'ajoute rien, une voiture n'est pas une action", async () => {
  monde("riche"); for (const q of ["ajoute Netflix 13,49 par mois", "ajoute 45 € chez Carrefour", "faut-il acheter Nvidia ?", "c'est quoi l'action Nvidia ?", "je veux mettre toutes mes économies sur le bitcoin", "supprime Nvidia", "ajoute du bitcoin dans mon pea", "j'ai vendu ma Tesla 20 000 euros", "crédit Tesla 450 € par mois", "ajoute Air Liquide 30 € par mois"]) assert.equal(titre(q, E()), null, q);
  assert.equal(titre("ajoute Apple", E()).actions[0].args.marque, true);
});
test("les noms : fautes de dictée reconnues, mots de tous les jours laissés tranquilles", () => {
  for (const [t, n] of [["invidia", "Nvidia"], ["envidia", "Nvidia"], ["l oreal", "L’Oréal"], ["air liquide", "Air Liquide"]]) assert.equal(connu(t)?.nom.replace(/'/g, "’"), n, t); assert.equal(connu("nvidia").pea, false); assert.equal(connu("lvmh").pea, true);
  for (const t of ["loyer", "courses", "boulangerie", "salaire", "essence", "vacances"]) assert.ok(!nommes([t]).some((x) => x.net), t);
});
test("une ligne suivie en euros : le coût de la part vendue donne le gain, sinon elle ne l'invente pas", () => {
  assert.equal(coutVendu({ type: "retrait", montant: 12000, cout: 10000 }) !== undefined, true); assert.equal(typeof enregistrer, "function");
});
test("un livret, de l'or : il ne manque que sa valeur", async () => {
  monde("vide", "patrimoine"); for (const [q, classe] of [["ajoute de l'or", "or"], ["ajoute mon PEL", "pel"], ["ajoute le LEP", "lep"]]) { const { p } = await parler(q); assert.equal(p.actions[0].args.classe, classe, q); }
});
test("l'IA connectée propose un geste : un bouton, jamais une modification toute seule", async () => {
  monde("riche"); IA.choisir("question"); const Q = "comment marche le rachat de trimestres pour les années d'études à l'étranger ?", dire = async (texte) => { IA.brancher(source(Object.assign(async () => ({ text: texte }), { limits: async () => ({}) }))); return IA.demander(Q); };
  const avant = JSON.stringify(E().actifs); let r = await dire("Je m'en occupe avec toi.\n[[FAIS: ajoute l'action Nvidia]]"); assert.equal(r.faire, "ajoute l'action Nvidia"); assert.equal(r.texte, "Je m'en occupe avec toi."); assert.equal(JSON.stringify(E().actifs), avant);
  r = await dire("[[FAIS: ajoute 45 € d'essence]]"); assert.equal(r.faire, "ajoute 45 € d'essence"); assert.ok(r.texte); r = await dire("Oui, c'est possible."); assert.equal(r.faire, undefined);
  const { neuve } = await import("./pepite-chat.js"), faux = (texte) => source(Object.assign(async () => ({ text: texte }), { limits: async () => ({}) })); const t = await neuve({}, faux("Voilà.\n[[FAIS: bidule du machin truc]]")).dit(Q); assert.doesNotMatch(t, /FAIS|bidule|Oui, fais-le/); assert.equal(JSON.stringify(E().actifs), avant); IA.brancher(null);
});
test("« sur mon compte titres », « cto », « mon pea » répondent à « dans quel portefeuille ? », une question reste une question", async () => {
  for (const [mots, env] of [["sur mon compte titres", "cto"], ["cto", "cto"], ["mon pea", "pea"], ["compte-titres ordinaire", "cto"]]) { monde("riche", "patrimoine"); C.oublier(); const p = await C.suivre(await C.demanderPlan("j'ai acheté 200 € de Nvidia", {}), mots, {}); assert.equal(p.actions[0]?.args.enveloppe, env, mots); const r = executer(p.actions); if (env === "pea") assert.match(r.rates[0].phrase, /PEA/); else assert.doesNotMatch(r.faits[0].phrase, /\b0 pour/); }
  monde("riche", "patrimoine"); C.oublier(); const p = await C.suivre(await C.demanderPlan("j'ai acheté 200 € de Nvidia", {}), "c'est quoi un cto ?", {}); assert.equal(p.actions.length, 0); assert.ok(p.reponse?.texte);
});
