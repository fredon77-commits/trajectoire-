// Pépite répond à l’écrit, tout de suite. Elle n’a ni voix ni accès au micro. Montants inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { E, M, monde, propres } from "./pepite-aide.js";
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.scrollTo ??= () => {};
const ui = await import("../app/js/ui.js"), { puisje, geste } = await import("../app/js/pepite/puisje.js");
for (const f of ["etapes", "mois", "actif", "patrimoine", "periodes", "plan", "chat", "plus"]) await import(`../app/js/ecrans/${f}.js`);
const feuille = () => ui.nav.feuilles.find((f) => f.cle === "pepite" && !f.sort), ecran = () => propres(feuille()?.vue() || ""), texte = () => ecran().replace(/<p class="lu"[^>]*>.*?<\/p>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
globalThis.document.querySelector = (s) => (/data-k="pepite"/.test(s) && feuille() ? {} : null);
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ouvrir = (quoi = "simple", parcours = "budget") => { monde(quoi, parcours); ui.nav.feuilles = []; ui.faire("pepite", {}, {}); ui.faire("conv-neuve", {}, {}); };
const ecrire = async (q) => { ui.faire("chat-envoi", {}, { elements: { q: { value: q } } }); await pause(0); await pause(0); for (let i = 0; i < 40 && /data-k="attente"/.test(ecran()); i++) await pause(5); await pause(5); };

test("sans fenêtre d'écoute (page d'essai) : ni bouton, ni phrase qui invite à parler", async () => {
  ouvrir(); const e = ecran(); assert.doesNotMatch(e, /#mic|i-mic|volume-2|audio-lines|class="micro"|data-a="pep-(?:parler|dicter|stop)/); assert.doesNotMatch(texte(), /micro|à voix haute|dicte|parle-moi|touche-moi|t’écoute/i); assert.match(texte(), /Écris-moi/);
  const plus = await import("../app/js/ecrans/plus.js"), page = propres(Object.values(plus).filter((f) => typeof f === "function").map((f) => { try { return f({}); } catch { return ""; } }).join(" ")); assert.ok(page.length > 500); assert.doesNotMatch(page.replace(/<[^>]+>/g, " "), /micro\b|voix de Pépite|Hey Pépite|vocal|M’écouter/i);
});
test("l'appli n'a pas accès au micro et ne parle pas : ni autorisation, ni synthèse vocale, ni « Hey Pépite »", () => {
  const racine = new URL("../", import.meta.url), lire = (f) => readFileSync(new URL(f, racine), "utf8"), m = lire("android/app/src/main/AndroidManifest.xml"); assert.doesNotMatch(m, /RECORD_AUDIO|hardware\.microphone|RecognitionService/); assert.match(m, /android\.speech\.action\.RECOGNIZE_SPEECH/);
  assert.match(lire("android/app/src/main/java/fr/moncap/app/MainActivity.java"), /registerPlugin\(Dictee\.class\)/); assert.doesNotMatch(lire("package.json"), /text-to-speech/);
  const suivre = (d) => readdirSync(new URL(d, racine), { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? suivre(`${d}${x.name}/`) : /\.(?:js|html|css|java|gradle|pro|xml|md)$/.test(x.name) ? [`${d}${x.name}`] : [])), F = [...suivre("app/js/"), ...suivre("app/css/"), ...suivre("app/legal/"), ...suivre("android/app/src/main/java/"), ...suivre("play-store/"), "android/app/build.gradle", "android/app/proguard-rules.pro", "app/index.html"];
  for (const f of F) assert.doesNotMatch(lire(f), /Hey,? Pépite|[Vv]osk|modele-voix|speechSynthesis|webkitSpeechRecognition|getUserMedia|-Pvocal/, f);
  assert.match(lire("app/legal/confidentialite.html"), /ne reçoit que le texte compris, jamais ta voix, et ne demande pas l’accès au micro/); assert.match(lire("play-store/securite-des-donnees.md"), /L’appli n’a pas l’autorisation du micro/);
  const java = lire("android/app/src/main/java/fr/moncap/app/Dictee.java"), js = lire("app/js/services/dictee.js"); for (const [, nom] of js.matchAll(/D\(\)\??\.(\w+)\(/g)) assert.match(java, new RegExp(`public void ${nom}\\(PluginCall`), nom);
});
test("« peut-on ajouter un compte courant ? » : compris du premier coup, une seule question", async () => {
  for (const q of ["Peut-on ajouter un compte courant ?", "peut on ajouter un compte courant", "je peux ajouter un compte ?", "est-ce possible d’ajouter un compte courant", "ajouter un compte courant", "tu peux créer un compte joint ?"]) { monde("simple", "budget"); const r = puisje(q, E()); assert.equal(r?.actions?.[0]?.nom, "compte-ajouter", q); }
  for (const q of ["je peux mettre 200 € de côté ?", "peut-on vivre avec 1 000 euros ?", "je peux prendre un crédit ?", "supprimer mon compte", "puis-je investir ?"]) assert.ok(!puisje(q, E())?.actions, q);
  assert.equal(geste("peut-on changer le montant de mon loyer ?").verbe, "modifie");
  ouvrir(); await ecrire("Peut-on ajouter un compte courant ?"); assert.match(texte(), /Oui\. Tu as déjà « Compte courant ». J’en ajoute un autre/); await ecrire("oui"); assert.match(texte(), /Combien il y a sur « Compte courant 2 »/); await ecrire("350"); assert.match(texte(), /350/); assert.doesNotMatch(texte(), /Je n’ai pas compris|pas sûre/);
});
test("« peut-on ajouter un abonnement ? », puis « Netflix 13,49 » ou « coiffeur 30 » : c’est une charge du mois", async () => {
  for (const [q, nom, montant] of [["Netflix 13,49", "Netflix", 1349], ["Coiffeur 30", "Coiffeur", 3000]]) {
    ouvrir(); await ecrire("Peut-on ajouter un abonnement ?"); assert.match(texte(), /C’est quoi, et combien par mois/); await ecrire(q); if (!M().charges.some((c) => c.nom === nom)) { assert.match(texte(), new RegExp(nom)); ui.faire("pep-oui", {}, {}); await pause(10); }
    assert.deepEqual(M().charges.filter((c) => c.nom === nom).map((c) => c.montant), [montant], `${q} → ${texte().slice(-300)}`);
  }
});
test("tac au tac : la réponse est écrite sans attente ajoutée, sans barre grise ni « réfléchit »", async () => {
  ouvrir(); const t0 = performance.now(); ui.faire("chat-envoi", {}, { elements: { q: { value: "il me reste combien ?" } } }); assert.match(texte(), /il me reste combien/, "la phrase de la personne est à l’écran tout de suite"); assert.doesNotMatch(ecran(), /data-k="attente"/);
  while (!/\d €/.test(texte().split("il me reste combien")[1] || "") && performance.now() - t0 < 3000) await pause(1); const ms = performance.now() - t0; assert.ok(ms < 900, `${Math.round(ms)} ms`); assert.doesNotMatch(ecran(), /squelette|pc-vide|barre-grise/);
});
