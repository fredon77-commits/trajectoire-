// ChatGPT, Gemini, Mistral… en un toucher : le message se copie, leur page s'ouvre, l'IA choisie est retenue, et rien de la personne n'est dans le lien. Données inventées.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { E, monde, propres } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const U = await import("../app/js/ui.js"), IA = await import("../app/js/services/ia.js"), { AUTRES, autreIA, retenirIA } = await import("../app/js/ecrans/autres-ia.js"); await import("../app/js/ecrans/avec-ia.js"); await import("../app/js/ecrans/connecter.js"); await import("../app/js/ecrans/mon-ia.js");
const feuille = () => U.nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || "", pause = (n = 140) => new Promise((f) => setTimeout(f, n)), copies = [];
Object.defineProperty(globalThis.navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { copies.push(t); } } });
const neuf = (m = "riche", p = "patrimoine") => { monde(m, p); E().abo = { actif: true, formule: "mensuel" }; U.nav.feuilles.length = 0; U.nav.page = "mois"; U.nav.p = {}; copies.length = 0; IA.brancher(null); };
const liens = (t) => [...t.matchAll(/<a [^>]*data-a="(ia-ouvrir|mia-ouvrir)"[^>]*>/g)].map((x) => x[0]), but = (a) => a.match(/href="([^"]*)"/)[1];
test("des adresses officielles, en https, sans rien dedans", () => {
  assert.ok(AUTRES.length >= 5); for (const x of AUTRES) { const u = new URL(x.url); assert.equal(u.protocol, "https:"); assert.equal(u.search + u.hash, ""); } for (const n of ["ChatGPT", "Gemini", "Mistral"]) assert.ok(AUTRES.some((x) => x.nom === n));
});
test("sans choix : une puce par IA, chacune est un vrai lien qui s’ouvre dehors et ne dit rien de la personne", () => {
  for (const v of ["charges", "placements", "frais", "rangement"]) { neuf(); U.faire("ia-prompt", { v }); const t = propres(feuille()), L = liens(t); assert.equal(L.length, AUTRES.length, v); for (const a of L) { assert.match(a, /target="_blank"/); assert.match(a, /rel="noopener noreferrer"/); assert.ok(AUTRES.some((x) => x.url === but(a)), but(a)); } assert.match(t, /Copier le message/); }
});
test("un toucher : le message part au presse-papiers, l’IA est retenue, l’endroit où coller s’ouvre avec les gestes", async () => {
  neuf(); U.faire("ia-prompt", { v: "charges" }); U.faire("ia-ouvrir", { v: "gemini" }, null); assert.equal(copies.length, 1, "la copie part dans le geste, sans attendre"); assert.match(copies[0], /MON CAP/); await pause();
  const t = propres(feuille()); assert.equal(E().reglages.iaAutre, "gemini"); assert.equal(liens(t).length, 1); assert.match(t, /Message copié/); assert.match(t, /Colle ici la réponse de Gemini/); assert.match(t, /Dans Gemini, reste appuyé/); assert.match(t, /data-i="ia-colle"/);
  U.nav.feuilles.length = 0; U.faire("ia-prompt", { v: "revenus" }); const u = propres(feuille()); assert.match(u, /Avec Gemini/); assert.match(u, /Changer d’IA/); assert.doesNotMatch(u, /Colle ici la réponse/, "une autre section repart de zéro"); assert.equal(but(liens(u)[0]), "https://gemini.google.com/");
  U.faire("ia-changer", {}); assert.equal(liens(feuille()).length, AUTRES.length); assert.equal(E().reglages.iaAutre, null);
});
test("la copie refusée se dit, et le message reste à portée", async () => {
  neuf(); const avant = globalThis.navigator.clipboard.writeText; globalThis.navigator.clipboard.writeText = async () => { throw new Error("non"); };
  try { U.faire("ia-prompt", { v: "charges" }); U.faire("ia-ouvrir", { v: "chatgpt" }, null); await pause(); const t = propres(feuille()); assert.doesNotMatch(t, /<b>Message copié<\/b>/); assert.match(t, /Copier le message/); assert.match(t, /data-i="ia-colle"/); } finally { globalThis.navigator.clipboard.writeText = avant; }
});
test("Claude déjà relié : il garde sa voie directe, et ses conversations restent une autre voie", () => {
  neuf(); IA.brancher({ nom: "Claude", noms: true, budget: true, demander: async () => null, remplir: async () => "" }); E().reglages.enligne = "question"; E().reglages.iaOui = IA.OUI; U.faire("ia-prompt", { v: "charges" }); const t = propres(feuille()); assert.match(t, /Remplir tout de suite/); assert.match(t, /Ou dans une conversation avec ton IA/); assert.match(t, /ce que tu lui as déjà dit/); assert.match(t, /Partent chez Claude/); assert.doesNotMatch(t, /Le message contient/); assert.equal(liens(t).length, AUTRES.length); assert.match(liens(t).join(), /claude\.ai/);
  U.nav.feuilles.length = 0; U.faire("ia-connecter", {}); assert.match(propres(feuille()), /La baguette, en haut de l’écran, prépare ton message/); IA.brancher(null); U.nav.feuilles.length = 0; U.faire("ia-connecter", {}); const c = propres(feuille()); assert.match(c, /data-a="ia-mienne" data-v="chatgpt"/); assert.match(c, /aucun lien avec ces sociétés/); U.faire("ia-mienne", { v: "chatgpt" }); assert.equal(autreIA().nom, "ChatGPT"); assert.match(feuille(), /Avec ChatGPT/); U.faire("ia-mienne", { v: "chatgpt" }); assert.equal(autreIA(), null, "un second toucher l’oublie");
});
test("le message ouvert ailleurs dit ce qu’il contient, même quand Claude est relié", async () => {
  neuf(); IA.brancher({ nom: "Claude", noms: true, budget: true, demander: async () => null, remplir: async () => "" }); E().reglages.enligne = "question"; E().reglages.iaOui = IA.OUI; U.faire("ia-prompt", { v: "charges" }); U.faire("ia-ouvrir", { v: "chatgpt" }, null); await pause(); const t = propres(feuille()); assert.match(t, /Le message contient les noms que tu as notés, jamais tes montants/); assert.doesNotMatch(t, /Partent chez Claude/);
});
test("une question : copiée et l’IA ouverte ; sans question, rien à ouvrir", async () => {
  neuf(); U.faire("mon-ia", { v: "" }); assert.equal(liens(feuille()).length, 0); U.nav.feuilles.length = 0; U.faire("mon-ia", { v: "C’est quoi un fonds euros ?" }); assert.equal(liens(propres(feuille())).length, AUTRES.length); U.faire("mia-ouvrir", { v: "mistral" }, null); assert.match(copies[0], /fonds euros/); await pause(); const t = propres(feuille()); assert.match(t, /Ouvrir Mistral/); assert.match(t, /Copié, colle-le dans ton IA/); for (const a of liens(t)) assert.doesNotMatch(a, /fonds/);
});
test("un réglage inconnu ne casse rien, et le budget seul n’entend pas parler de placements", () => {
  neuf("simple", "budget"); E().reglages.iaAutre = "<b>x"; assert.equal(autreIA(), null); retenirIA("nimporte"); assert.equal(E().reglages.iaAutre, "<b>x"); U.faire("ia-prompt", { v: "charges" }); assert.equal(liens(propres(feuille())).length, AUTRES.length); assert.doesNotMatch(feuille().replace(/<[^>]+>/g, " "), /épargne|placement|livret|bourse|crypto/i);
});
test("un toucher avalé (deux doigts, défilement) n’ouvre pas le lien sans le message", () => {
  assert.match(readFileSync(new URL("../app/js/main.js", import.meta.url), "utf8"), /traverse\(el\) \|\| rebond\(el, ev\)\)\) return ev\.preventDefault\(\);/);
});
