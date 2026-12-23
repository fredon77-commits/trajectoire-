// Google Play est imité ; la signature RS256, elle, est faite et vérifiée pour de vrai.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "node:crypto";
import { HEURE, JOUR, monter } from "./banc.js";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
let numero = 0;
const service = () => JSON.stringify({ type: "service_account", client_email: `mp${++numero}@test.iam.gserviceaccount.com`, private_key_id: "cle1", private_key: privateKey });
const ACHAT = { produit: "moncap_patrimoine", jetonAchat: "jeton-achat-de-test.AO-J1Ox" };
const json = (corps, status = 200) => new Response(JSON.stringify(corps), { status });

function boutique(etat, plus = {}) {
  const b = monter({ env: { GOOGLE_COMPTE_SERVICE: service() } });
  b.vus = [];
  b.google = (url, options) => {
    b.vus.push({ url, options });
    if (url.startsWith("https://oauth2.googleapis.com/")) return json({ access_token: "acces-test", expires_in: 3600 });
    if (url.endsWith(":acknowledge")) return json({});
    if (etat instanceof Function) return etat();
    return json({ subscriptionState: `SUBSCRIPTION_STATE_${etat}`, acknowledgementState: "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED", lineItems: [{ productId: "moncap_patrimoine", expiryTime: new Date(Date.now() + 30 * JOUR).toISOString(), autoRenewingPlan: { autoRenewEnabled: true } }], ...plus });
  };
  b.verifier = (corps = ACHAT, options) => b.envoyer("POST", "/v1/achats/verifier", corps, options);
  return b;
}

test("sans secret Google : indisponible, sans contournement", async () => {
  const b = monter();
  const r = await b.envoyer("POST", "/v1/achats/verifier", ACHAT);
  assert.deepEqual([r.statut, r.erreur.code], [503, "indisponible"]);
  const c = monter({ env: { GOOGLE_COMPTE_SERVICE: "pas du json" } });
  assert.equal((await c.envoyer("POST", "/v1/achats/verifier", ACHAT)).erreur.code, "indisponible");
});

test("abonnement actif : jeton signé, bonne adresse, bonne réponse", async () => {
  const b = boutique("ACTIVE");
  const r = await b.verifier();
  assert.deepEqual([r.actif, r.renouvelle, new Date(r.expire) - Date.now()], [true, true, 30 * JOUR]);

  const [entree, lecture] = b.vus;
  const demande = new URLSearchParams(entree.options.body);
  assert.equal(demande.get("grant_type"), "urn:ietf:params:oauth:grant-type:jwt-bearer");
  const [tete, contenu, signature] = demande.get("assertion").split(".");
  assert.ok(createVerify("RSA-SHA256").update(`${tete}.${contenu}`).verify(publicKey, signature, "base64url"), "signature RS256 valide");
  const lu = JSON.parse(Buffer.from(contenu, "base64url"));
  assert.deepEqual([lu.aud, lu.scope, lu.exp - lu.iat], ["https://oauth2.googleapis.com/token", "https://www.googleapis.com/auth/androidpublisher", 3600]);
  assert.equal(lecture.url, "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/fr.moncap.app/purchases/subscriptionsv2/tokens/jeton-achat-de-test.AO-J1Ox");
  assert.equal(lecture.options.headers.authorization, "Bearer acces-test");
  await b.verifier();
  assert.equal(b.vus.filter((v) => v.url.includes("oauth2")).length, 1, "l'accès Google est réutilisé pendant une heure");
});

test("un achat neuf est confirmé auprès de Google", async () => {
  const b = boutique("ACTIVE", { acknowledgementState: "ACKNOWLEDGEMENT_STATE_PENDING" });
  assert.equal((await b.verifier()).actif, true);
  assert.equal(b.vus.at(-1).options.method, "POST");
  assert.match(b.vus.at(-1).url, /\/purchases\/subscriptions\/moncap_patrimoine\/tokens\/jeton-achat-de-test\.AO-J1Ox:acknowledge$/);
});

test("chaque état de l'abonnement", async () => {
  const bientot = [{ productId: "moncap_patrimoine", expiryTime: "2030-01-01T00:00:00Z", autoRenewingPlan: { autoRenewEnabled: true } }];
  for (const [etat, actif, renouvelle] of [["ACTIVE", true, true], ["IN_GRACE_PERIOD", true, true], ["CANCELED", true, false], ["ON_HOLD", false, false], ["PAUSED", false, false], ["EXPIRED", false, false], ["PENDING", false, false]]) {
    const r = await boutique(etat, { lineItems: bientot }).verifier();
    assert.deepEqual([r.actif, r.renouvelle], [actif, renouvelle], etat);
  }
  assert.equal((await boutique("CANCELED", { lineItems: [{ productId: "moncap_patrimoine", expiryTime: "2026-01-01T00:00:00Z" }] }).verifier()).actif, false, "date passée");
  assert.equal((await boutique("ACTIVE", { lineItems: [{ productId: "autre", expiryTime: "2030-01-01T00:00:00Z" }] }).verifier()).actif, false, "autre produit");
});

test("faux achat : pas d'abonnement ; Google en panne : on ne conclut rien", async () => {
  for (const s of [400, 404, 410]) {
    const r = await boutique(() => json({ error: { errors: [{ reason: "purchaseTokenNoLongerValid" }] } }, s)).verifier();
    assert.deepEqual([r.statut, r.actif, r.expire, r.renouvelle], [200, false, null, false]);
  }
  for (const s of [401, 403, 500, 503]) assert.equal((await boutique(() => json({}, s)).verifier()).erreur.code, "indisponible", String(s));
  assert.equal((await boutique(() => json({ error: { errors: [{ reason: "applicationNotFound" }] } }, 404)).verifier()).erreur.code, "indisponible", "mauvais réglage");
  assert.equal((await boutique(() => { throw new TypeError("réseau"); }).verifier()).erreur.code, "indisponible");
});

test("demandes mal formées, et rien de secret dans les journaux", async () => {
  const b = boutique(() => json({}, 500));
  for (const corps of [{}, { produit: "moncap_patrimoine" }, { produit: "../x", jetonAchat: ACHAT.jetonAchat }, { produit: "moncap_patrimoine", jetonAchat: "a/../../b?c" }, { produit: 1, jetonAchat: 2 }]) assert.equal((await b.verifier(corps)).statut, 400);
  assert.equal(b.vus.length, 0);
  await b.verifier();
  assert.ok(!/jeton-achat|acces-test|PRIVATE/.test(b.logs.join()));
});

test("l'abonnement donne ses avantages à un seul profil à la fois", async () => {
  const b = boutique("ACTIVE");
  const [ana, leo] = [await b.membre(), await b.membre()];
  const abonne = (qui) => b.db.lire("SELECT abonne_jusqua AS j, achat FROM comptes WHERE id = ?", qui.id)[0];
  await ana.post("/v1/achats/verifier", ACHAT);
  assert.equal(abonne(ana).j, Date.now() + 30 * JOUR);
  assert.ok(!abonne(ana).achat.includes("jeton-achat"), "seule l'empreinte est gardée");
  await leo.post("/v1/achats/verifier", ACHAT);
  assert.deepEqual([abonne(ana).j, abonne(leo).j], [null, Date.now() + 30 * JOUR]);
  b.avancer(HEURE);
  assert.equal((await b.verifier(ACHAT, { jeton: "x" })).actif, true, "la vérification marche aussi sans profil");
  // Ana, Léo, puis un troisième : au-delà, l'achat ne passe plus de profil en profil pendant un mois.
  const [eva, tom] = [await b.membre(), await b.membre()];
  await eva.post("/v1/achats/verifier", ACHAT);
  await tom.post("/v1/achats/verifier", ACHAT);
  assert.deepEqual([Boolean(abonne(eva).j), abonne(tom).j], [true, null]);
});
