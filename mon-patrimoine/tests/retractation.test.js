// Changer d'avis dans les 14 jours, année payée une fois : les dates, les écrans et la demande quand le serveur manque.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.window = globalThis; globalThis.addEventListener ??= () => {}; globalThis.document ??= { addEventListener() {}, querySelector: () => null, getElementById: () => null, body: { classList: { toggle() {}, remove() {} } } };
const R = await import("../app/js/calculs/retractation.js"), Etat = await import("../app/js/etat.js"), Achats = await import("../app/js/services/achats.js"), { abonnement, joursRestants } = await import("../app/js/ecrans/abonnement.js"), { faire } = await import("../app/js/ui.js"), { CONFIG } = await import("../app/js/config.js");
const JOUR = 864e5, neuf = () => { const x = Etat.neuf(); x.intro = true; x.parcours = "patrimoine"; Etat.remplacer(x); };

test("le dernier jour : 14 jours après l’achat, repoussé s’il tombe un samedi, un dimanche ou un jour férié", () => {
  for (const [achat, fin] of [["2026-12-01", "2026-12-15"], ["2026-12-26", "2027-01-11"], ["2026-12-11", "2026-12-28"], ["2026-12-18", "2027-01-04"], ["2027-03-15", "2027-03-30"], ["2027-04-30", "2027-05-14"]]) assert.equal(R.dernierJour(new Date(`${achat}T12:00:00`).getTime()), fin, achat);
  assert.equal(R.dernierJour(null), null);
});
test("le bouton reste ouvert pendant tout le délai, puis disparaît", () => {
  assert.equal(R.peutRenoncer(Date.now()), true); assert.equal(R.peutRenoncer(Date.now() - 13 * JOUR), true); assert.equal(R.peutRenoncer(Date.now() - 25 * JOUR), false);
});
test("l’année est payée une fois : elle a une fin, un rappel un mois avant, et aucun bouton pour résilier", async () => {
  neuf(); await Achats.acheter("annuel"); assert.equal(joursRestants(), 365); let e = abonnement(); assert.match(e, /s’arrête tout seul le/); assert.doesNotMatch(e, /Résilier mon abonnement|Reprendre un an/); assert.match(e, /Renoncer au contrat ici/);
  Etat.maj((E) => { E.abo.expire = new Date(Date.now() + 20 * JOUR).toISOString(); E.abo.achat = Date.now() - 345 * JOUR; }); e = abonnement(); assert.match(e, /Reprendre un an/); assert.doesNotMatch(e, /Renoncer au contrat ici/);
  neuf(); await Achats.acheter("mensuel"); assert.equal(joursRestants(), null); Etat.maj((E) => { E.abo.source = "play"; }); assert.match(abonnement(), /Résilier mon abonnement/);
});
test("renoncer demande un nom et un mail valables, puis montre un reçu daté", async () => {
  neuf(); await Achats.acheter("mensuel"); await faire("abo-renoncer-ok", {}); assert.ok(!Etat.E.abo.renonce, "sans nom ni mail, rien ne part");
  faire("abo-nom", {}, { value: "Camille Martin" }); faire("abo-mail", {}, { value: "camille@example.com" }); await faire("abo-renoncer-ok", {});
  await new Promise((r) => setTimeout(r, 5)); const r = Etat.E.abo.renonce; assert.equal(r.etat, "simulation"); assert.equal(Etat.E.abo.actif, false); assert.match(r.texte, /Je renonce à mon contrat/); assert.match(r.texte, /Camille Martin/); assert.match(abonnement(), /Rétractation simulée le/); assert.match(abonnement(), /Garder une copie/);
});
test("la communauté est fermée, et l’appli ne promet rien d’autre", () => { assert.equal(CONFIG.communaute, false); assert.equal(CONFIG.chiffresEnLigne, false); });
