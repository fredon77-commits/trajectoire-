// Changer d'avis dans les 14 jours : la demande est notée, l'argent rendu par Google, l'accusé envoyé. Et le salon fermé.

import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { JOUR, HEURE, monter } from "./banc.js";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
let numero = 0;
const json = (corps, status = 200) => new Response(JSON.stringify(corps), { status });
const RELAIS = "https://script.google.com/macros/s/test/exec";
const DEMANDE = { produit: "moncap_patrimoine", nom: "Camille  Martin", mail: "camille@example.com", jetonAchat: "jeton-achat-de-test.AO-J1Ox", commande: "GPA.3344-5566-7788-99001" };

function boutique({ depuis = 5 * JOUR, rendre = () => json({}), lire = null, env = {} } = {}) {
  const compte = JSON.stringify({ type: "service_account", client_email: `rt${++numero}@test.iam.gserviceaccount.com`, private_key_id: "c", private_key: privateKey });
  const b = monter({ env: { GOOGLE_COMPTE_SERVICE: compte, RELAIS_MAIL: RELAIS, CLE_RELAIS: "k".repeat(40), ...env } });
  b.vus = []; b.mails = []; b.debut = Date.now() - depuis; b.rendre = rendre;
  b.google = (url, options) => {
    if (url.startsWith("https://oauth2.googleapis.com/")) return json({ access_token: "acces", expires_in: 3600 });
    b.vus.push({ url, corps: options.body && JSON.parse(options.body) });
    if (url.endsWith(":revoke")) return b.rendre();
    return lire ? lire() : json({ subscriptionState: "SUBSCRIPTION_STATE_ACTIVE", acknowledgementState: "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED", startTime: new Date(b.debut).toISOString(), lineItems: [{ productId: "moncap_patrimoine", expiryTime: new Date(Date.now() + 300 * JOUR).toISOString(), offerDetails: { basePlanId: "annuel" }, prepaidPlan: {} }] });
  };
  b.relais = (m) => { b.mails.push(m); return json({ ok: true }); };
  b.renoncer = (plus = {}, options) => b.envoyer("POST", "/v1/retractation", { ...DEMANDE, ...plus }, options);
  b.ligne = () => b.db.lire("SELECT * FROM retractations")[0];
  return b;
}

test("dans les 14 jours : tout est remboursé, l'accusé part avec la date, le jeton est effacé", async () => {
  const b = boutique(), r = await b.renoncer();
  assert.deepEqual([r.statut, r.etat, r.accuse], [200, "rembourse", true]); assert.match(r.reference, /^MC-/); assert.equal(Date.parse(r.recu), Date.now());
  assert.ok(b.vus.at(-1).url.endsWith("/purchases/subscriptionsv2/tokens/jeton-achat-de-test.AO-J1Ox:revoke")); assert.deepEqual(b.vus.at(-1).corps, { revocationContext: { fullRefund: {} } });
  for (const t of ["Je renonce à mon contrat", "Nom : Camille Martin", "camille@example.com", "GPA.3344-5566-7788-99001", "heure de Paris"]) assert.ok(r.texte.includes(t), t);
  assert.equal(b.mails.length, 1); assert.deepEqual([b.mails[0].modele, b.mails[0].etat, b.mails[0].reference, b.mails[0].mail], ["accuse", "rembourse", r.reference, "camille@example.com"]);
  assert.equal(b.ligne().jeton, null); assert.ok(!JSON.stringify(b.ligne()).includes("jeton-achat"));
});

test("un double envoi rend la même référence, sans second remboursement ni second mail", async () => {
  const b = boutique(), a = await b.renoncer(), c = await b.renoncer({ nom: "Autre" });
  assert.equal(a.reference, c.reference); assert.equal(b.vus.filter((v) => v.url.endsWith(":revoke")).length, 1); assert.equal(b.mails.length, 1); assert.equal(b.db.lire("SELECT * FROM retractations").length, 1);
});

test("trop tard : aucun remboursement automatique, un humain regarde ; la marge couvre un long week-end", async () => {
  const b = boutique({ depuis: 25 * JOUR }), r = await b.renoncer();
  assert.equal(r.etat, "verifier"); assert.ok(!b.vus.some((v) => v.url.endsWith(":revoke"))); assert.deepEqual(b.mails.map((m) => m.modele), ["accuse", "equipe"]);
  assert.equal((await boutique({ depuis: 17 * JOUR }).renoncer()).etat, "rembourse");
});

test("Google en panne : la demande garde sa date, l'équipe est prévenue, et le remboursement repart tout seul", async () => {
  const b = boutique({ rendre: () => json({}, 500) }), le = Date.now(), r = await b.renoncer();
  assert.deepEqual([r.statut, r.etat], [200, "recue"]); assert.deepEqual(b.mails.map((m) => m.modele), ["accuse", "equipe"]);
  b.avancer(HEURE); b.rendre = () => json({}); await b.cron();
  assert.deepEqual([b.ligne().etat, b.ligne().jeton, b.ligne().date], ["rembourse", null, le]); assert.equal(b.mails.length, 2, "pas de mail en double");
  await b.cron(); assert.equal(b.vus.filter((v) => v.url.endsWith(":revoke")).length, 2);
});

test("le mail en panne : l'accusé repart au passage suivant, une seule fois", async () => {
  const b = boutique(); b.relais = () => json({ ok: false }); const r = await b.renoncer(); assert.deepEqual([r.etat, r.accuse], ["rembourse", false]);
  b.relais = (m) => { b.mails.push(m); return json({ ok: true }); }; b.avancer(HEURE); await b.cron(); await b.cron(); assert.equal(b.mails.length, 1); assert.ok(b.ligne().accuse);
});

test("sans Google ni boîte mail branchés, ou sans jeton : la demande est notée quand même", async () => {
  const b = monter({ env: {} }), r = await b.envoyer("POST", "/v1/retractation", DEMANDE); assert.deepEqual([r.statut, r.etat, r.accuse], [200, "recue", false]); await b.cron();
  const c = boutique(), s = await c.renoncer({ jetonAchat: undefined }); assert.equal(s.etat, "recue"); assert.equal(c.vus.length, 0); assert.deepEqual(c.mails.map((m) => m.modele), ["accuse", "equipe"]);
});

test("demandes mal formées ou en rafale", async () => {
  const b = boutique();
  for (const x of [{ nom: "" }, { nom: 3 }, { mail: "camille" }, { mail: "a@b.fr, c@d.fr" }, { mail: null }, { produit: "../x" }, { produit: undefined }]) assert.equal((await b.renoncer(x)).statut, 400, JSON.stringify(x));
  assert.equal(b.db.lire("SELECT * FROM retractations").length, 0);
  let dernier; for (let i = 0; i < 14; i++) dernier = await b.renoncer({ jetonAchat: `jeton-numero-${i}-xx` }); assert.equal(dernier.statut, 429);
  assert.ok(!/camille|jeton-/i.test(b.logs.join()), "rien de personnel dans les journaux");
});

test("l'achat rend sa date et sa formule, et garde la preuve de l'accord sans nom", async () => {
  const b = boutique(), quand = new Date(Date.now() - HEURE).toISOString(), empreinte = "a".repeat(64), corps = { produit: "moncap_patrimoine", jetonAchat: DEMANDE.jetonAchat, accord: { version: "2", date: quand, empreinte } };
  const r = await b.envoyer("POST", "/v1/achats/verifier", corps); assert.deepEqual([r.actif, r.formule, r.renouvelle, Date.parse(r.debut)], [true, "annuel", false, b.debut]);
  await b.envoyer("POST", "/v1/achats/verifier", corps); const L = b.db.lire("SELECT * FROM accords"); assert.equal(L.length, 1); assert.deepEqual([L[0].version, L[0].texte, L[0].accepte], ["2", empreinte, Date.parse(quand)]); assert.ok(!L[0].achat.includes("jeton"));
  for (const accord of [null, "x", { version: 2 }, { version: "3", date: "hier" }, { version: "a".repeat(40), date: quand }]) assert.equal((await b.envoyer("POST", "/v1/achats/verifier", { ...corps, accord })).actif, true); assert.equal(b.db.lire("SELECT * FROM accords").length, 1);
});

test("les preuves partent au bout de cinq ans, pas avant", async () => {
  const b = boutique(); await b.renoncer(); await b.envoyer("POST", "/v1/achats/verifier", { produit: "moncap_patrimoine", jetonAchat: "autre-jeton-achat", accord: { version: "2", date: new Date(Date.now()).toISOString() } });
  b.avancer(4 * 365 * JOUR); await b.cron(); assert.equal(b.db.lire("SELECT * FROM retractations").length, 1);
  b.avancer(369 * JOUR); await b.cron(); assert.equal(b.db.lire("SELECT * FROM retractations").length, 0); assert.equal(b.db.lire("SELECT * FROM accords").length, 1, "l'accord se garde cinq ans après la fin de l'abonnement");
  b.avancer(366 * JOUR); await b.cron(); assert.equal(b.db.lire("SELECT * FROM accords").length, 0);
});

test("salon fermé : aucune route du salon ne répond, un profil au hasard suffit pour Pépite", async () => {
  const b = monter({ env: { COMMUNAUTE: "non" } });
  assert.equal((await b.envoyer("GET", "/v1/groupes")).erreur.code, "ferme"); assert.equal((await b.envoyer("POST", "/v1/compte", { pseudo: "Anaïs", avatar: 1, majeur: true, regles: true })).statut, 400);
  const r = await b.envoyer("POST", "/v1/compte", { technique: true }), s = await b.envoyer("POST", "/v1/compte", { technique: true }); assert.equal(r.statut, 200); assert.notEqual(r.compte.id, s.compte.id);
  assert.equal((await b.envoyer("GET", "/v1/groupes", undefined, { jeton: r.jeton })).statut, 403); assert.equal((await b.envoyer("DELETE", "/v1/compte", undefined, { jeton: r.jeton })).statut, 200); assert.deepEqual(b.db.lire("SELECT id FROM comptes WHERE cle_pseudo LIKE 'technique:%'").map((x) => x.id), [s.compte.id]);
  assert.equal((await b.envoyer("GET", "/sante")).services.salon, false);
});
