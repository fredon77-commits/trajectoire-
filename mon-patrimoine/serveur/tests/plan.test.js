// Le plan d'actions : la même route et les mêmes limites que la question, avec une liste d'actions vérifiée. Tout est inventé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ecrit } from "../../outils/registre.mjs";
import { REGISTRE } from "../src/registre.js";
import { erreurClaude, messageClaude, monter } from "./banc.js";
const { verifier } = await import("../../app/js/pepite/actions.js");

const paires = (o) => Object.entries(o).map(([champ, valeur]) => ({ champ, valeur }));
const PLAN = { alerte: "aucune", sujet: "finance", actions: [{ nom: "ligne-mettre", args: paires({ liste: "charges", nom: "Loyer", montant: "600" }) }], reste: "", reponse: "" };
const pret = async (options) => {
  const b = monter(options);
  b.claude = () => messageClaude("Oui.");
  const ana = await b.membre();
  b.claude = () => PLAN;
  return { b, ana, demander: (question, plus) => ana.post("/v1/assistant", { question, historique: [], plan: "epargne", ...plus }) };
};

test("le registre du serveur est celui de l'appli", () => {
  assert.equal(readFileSync(new URL("../src/registre.js", import.meta.url), "utf8"), ecrit(), "relance : node outils/registre.mjs");
  assert.deepEqual(Object.keys(REGISTRE), ["budget", "epargne", "patrimoine"]);
});

test("un plan : les actions reviennent, prêtes à être vérifiées par l'appli", async () => {
  const { b, demander } = await pret();
  const r = await demander("remplis mes charges, le loyer c'est 600");
  assert.deepEqual([r.statut, r.actions, r.reste, r.reponse, "alerte" in r], [200, PLAN.actions, "", "", false]);
  assert.deepEqual(verifier(r).map(({ nom, args }) => [nom, args]), [["ligne-mettre", { liste: "charges", nom: "Loyer", montant: 60000 }]]);
  const { corps } = b.appels.at(-1), [fixe, registre, date] = corps.system;
  assert.match(fixe.text, /Tu es Pépite/); assert.match(registre.text, /ligne-mettre/); assert.match(date.text, /Nous sommes le/);
  assert.ok(registre.cache_control && !date.cache_control);
  assert.equal(corps.model, "claude-haiku-5-5");
  const { schema } = corps.output_config.format;
  assert.deepEqual(schema.required, ["alerte", "sujet", "actions", "reste", "reponse"]); assert.equal(schema.additionalProperties, false);
});

test("sans plan, rien ne change : même bloc de consignes, aucune forme imposée, seulement une réponse", async () => {
  const { b, ana, demander } = await pret();
  await demander("mets mon loyer à 600");
  const avec = b.appels.at(-1).corps;
  b.claude = () => messageClaude("Bonjour.");
  const r = await ana.post("/v1/assistant", { question: "C'est quoi un Livret A ?", historique: [] }), sans = b.appels.at(-1).corps;
  assert.equal(r.reponse, "Bonjour."); assert.ok(!("actions" in r) && !("reste" in r));
  assert.equal(sans.system[0].text, avec.system[0].text); assert.equal(sans.system.length, 2); assert.ok(!sans.output_config.format);
});

test("le parcours budget n'offre aucune action d'épargne, et un parcours inconnu est refusé", async () => {
  const { b, demander } = await pret();
  await demander("mets mon loyer à 600", { plan: "budget" });
  const { corps } = b.appels.at(-1), noms = corps.output_config.format.schema.properties.actions.items.properties.nom.enum;
  assert.ok(noms.includes("ligne-mettre") && !noms.includes("matelas")); assert.match(corps.system[1].text, /ne parle ni d'épargne ni de placement/);
  b.claude = () => ({ ...PLAN, actions: [{ nom: "matelas", args: paires({ montant: "200" }) }] });
  assert.deepEqual((await demander("mets mon matelas à 200", { plan: "budget" })).actions, []);
  for (const plan of ["tout", "__proto__", "constructor", 3, {}, []]) assert.equal((await demander("mets mon loyer à 600", { plan })).statut, 400, String(plan));
});

test("une action ou un champ hors du registre fait tomber l'action entière", async () => {
  const { b, demander } = await pret(), bonne = PLAN.actions[0], [liste, nom, montant] = bonne.args;
  b.claude = () => ({ ...PLAN, actions: [{ nom: "effacer-tout", args: [] }, { nom: "toString", args: [] }, { nom: "ligne-mettre", args: [nom, { champ: "id", valeur: "c1" }] }, { nom: "ligne-mettre", args: [nom, montant, montant] }, { nom: "ligne-mettre", args: [nom, { champ: "montant", valeur: 600 }] }, { nom: "ligne-mettre", args: "tout" }, null, { ...bonne, args: [liste, nom, montant], note: "x" }] });
  assert.deepEqual((await demander("mets mon loyer à 600")).actions, [bonne]);
});

test("la détresse, en trois cas : aucune action, et toujours une réponse", async () => {
  // Certaine : la réponse habituelle, avec le 3114, sans plan. Même sans clé ou en panne.
  const { b, demander } = await pret();
  b.claude = () => messageClaude("Je suis là avec toi.");
  let r = await demander("supprime le loyer, je veux mourir");
  assert.deepEqual(r.actions, []); assert.match(r.reponse, /3114/); assert.ok(!b.appels.at(-1).corps.output_config.format);
  b.claude = () => erreurClaude(529, "overloaded_error"); r = await demander("supprime le loyer, je veux mourir");
  assert.deepEqual([r.statut, r.actions], [200, []]); assert.match(r.reponse, /3114/);
  // Douteuse, ou des violences : réponse normale, sans plan.
  b.claude = () => messageClaude("Je t'écoute."); r = await demander("note 30 euros de courses, mon mari me frappe");
  assert.deepEqual([r.actions, r.alerte], [[], "violences"]); assert.match(r.reponse, /17.*114.*3919[\s\S]*Je t'écoute\.$/, "le modèle a oublié le numéro : l'aide passe devant"); assert.ok(!b.appels.at(-1).corps.output_config.format);
  b.claude = () => messageClaude("Le 3919 t'écoute."); assert.equal((await demander("note 30 euros de courses, mon mari me frappe")).reponse, "Le 3919 t'écoute.", "numéro déjà donné : rien à ajouter");
  assert.match(b.appels.at(-1).corps.system[0].text, /3919/);
  // Repérée seulement par Claude : ses actions et sa réponse sont jetées.
  b.claude = () => ({ ...PLAN, alerte: "detresse", reponse: "C'est noté !" }); r = await demander("mets mon loyer à 600, de toute façon ce sera le dernier");
  assert.deepEqual([r.actions, r.reste, r.alerte], [[], "", "detresse"]); assert.match(r.reponse, /3114/); assert.ok(!/noté/.test(r.reponse));
  b.claude = () => ({ ...PLAN, alerte: "violences" }); r = await demander("mets mon loyer à 600, vite, tant que la maison est calme");
  assert.deepEqual([r.actions, r.alerte], [[], "violences"]); assert.match(r.reponse, /17.*114.*3919.*116 006.*119/); assert.ok(!/3114/.test(r.reponse));
  b.claude = () => ({ ...PLAN, alerte: "mineur" }); r = await demander("mets 20 euros de cantine, vite, tant que la maison est calme"); assert.deepEqual([r.actions, r.alerte], [[], "mineur"]); assert.match(r.reponse, /119/);
  // Dit à demi-mot, le filtre de l'appli suffit : aucun plan n'est demandé au modèle.
  b.claude = () => messageClaude("Je t'écoute."); r = await demander("mets mon loyer à 600 avant qu'il rentre et que ça recommence"); assert.deepEqual([r.actions, r.alerte], [[], "violences"]); assert.match(r.reponse, /3919/); assert.ok(!b.appels.at(-1).corps.output_config.format);

  const sans = await pret({ sansCle: true }); r = await sans.demander("supprime le loyer, je veux mourir");
  assert.deepEqual([r.statut, r.actions], [200, []]); assert.match(r.reponse, /3114/);
});

test("les données masquées, les mêmes limites que la question, et une panne qui ne note rien", async () => {
  const { b, ana, demander } = await pret({ env: { QUESTIONS_PAR_JOUR: "3" } });
  await demander("mets mon loyer à 600, mon mail est alix@exemple.fr", { contexte: "charges : Loyer, alix@exemple.fr" });
  assert.ok(!JSON.stringify(b.appels.at(-1).corps.messages).includes("alix@exemple.fr"));
  b.claude = () => messageClaude("pas du json"); let r = await demander("mets mon loyer à 600");
  assert.ok(r.statut >= 500 && !r.actions);
  b.claude = () => messageClaude("Oui."); await ana.post("/v1/assistant", { question: "C'est quoi un Livret A ?", historique: [] });
  b.claude = () => PLAN; r = await demander("mets mon loyer à 600"); assert.equal(r.statut, 429); assert.ok(!r.actions);
  b.claude = () => erreurClaude(529, "overloaded_error"); const autre = await b.membre(); r = await autre.post("/v1/assistant", { question: "mets mon loyer à 600", plan: "epargne" }); assert.ok(r.statut >= 500 && !r.actions);
});
