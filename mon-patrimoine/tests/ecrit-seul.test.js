// Pépite répond à l’écrit, tout de suite. Le vocal est mis de côté : aucun micro à l’écran, aucune permission demandée. Montants inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { E, M, monde, propres } from "./pepite-aide.js";
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.scrollTo ??= () => {};
const { CONFIG } = await import("../app/js/config.js"), ui = await import("../app/js/ui.js"), Oreille = await import("../app/js/services/oreille.js"), Voix = await import("../app/js/services/voix.js"), { puisje, geste } = await import("../app/js/pepite/puisje.js");
for (const f of ["etapes", "mois", "actif", "patrimoine", "periodes", "plan", "chat", "plus"]) await import(`../app/js/ecrans/${f}.js`);
const feuille = () => ui.nav.feuilles.find((f) => f.cle === "pepite" && !f.sort), ecran = () => propres(feuille()?.vue() || ""), texte = () => ecran().replace(/<p class="lu"[^>]*>.*?<\/p>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
globalThis.document.querySelector = (s) => (/data-k="pepite"/.test(s) && feuille() ? {} : null);
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ouvrir = (quoi = "simple", parcours = "budget") => { monde(quoi, parcours); ui.nav.feuilles = []; ui.faire("pepite", {}, {}); ui.faire("conv-neuve", {}, {}); };
const ecrire = async (q) => { ui.faire("chat-envoi", {}, { elements: { q: { value: q } } }); await pause(0); await pause(0); for (let i = 0; i < 40 && /data-k="attente"/.test(ecran()); i++) await pause(5); await pause(5); };

test("vocal éteint : ni micro, ni conversation, ni son, ni phrase qui invite à parler", async () => {
  assert.equal(CONFIG.vocal, false); assert.equal(Oreille.possible(), false); ouvrir(); const e = ecran(); assert.doesNotMatch(e, /#mic|i-mic|volume-2|audio-lines|pep-micro|pep-direct|data-a="pep-parler/); assert.doesNotMatch(texte(), /micro|à voix haute|dicte|parle-moi|touche-moi/i);
  await Oreille.preparer(); assert.equal(Oreille.possible(), false); assert.ok(await Voix.dire?.("Bonjour") !== true);
  const plus = await import("../app/js/ecrans/plus.js"), page = propres(Object.values(plus).filter((f) => typeof f === "function").map((f) => { try { return f({}); } catch { return ""; } }).join(" ")); assert.ok(page.length > 500); assert.doesNotMatch(page.replace(/<[^>]+>/g, " "), /micro\b|voix de Pépite|Hey Pépite|vocal/i);
});
test("le téléphone ne demande pas le micro : manifeste, code et règlement", () => {
  const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), m = lire("android/app/src/main/AndroidManifest.xml"); assert.doesNotMatch(m, /RECORD_AUDIO|microphone|RecognitionService/); assert.match(lire("android/app/src/vocal/AndroidManifest.xml"), /RECORD_AUDIO/);
  assert.match(lire("android/app/build.gradle"), /findProperty\("vocal"\)/); assert.match(lire("android/app/src/main/java/fr/moncap/app/MainActivity.java"), /if \(BuildConfig\.VOCAL\)/);
  for (const f of ["app/legal/confidentialite.html", "play-store/securite-des-donnees.md"]) assert.doesNotMatch(lire(f), /micro(?:phone)? (?:est|sert|s’allume)|ta voix est/i, f);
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
