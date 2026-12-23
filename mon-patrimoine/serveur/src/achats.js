// Vérification des abonnements auprès de Google Play.
// Documentation : https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2/get

import { base64url, HEURE, indisponible, invalide, iso, JOUR, MINUTE, sha256 } from "./outils.js";
import { compter, limiter } from "./limites.js";

const JETONS_GOOGLE = "https://oauth2.googleapis.com/token";
const API = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications";
const PORTEE = "https://www.googleapis.com/auth/androidpublisher";
// « Annulé » veut dire : ne se renouvellera pas, mais reste ouvert jusqu'à la date payée.
const ETATS_ACTIFS = ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"];

/** Lit la clé du compte de service (le fichier JSON donné par Google, collé tel quel dans le secret). */
function compteDeService(env) {
  try {
    const c = JSON.parse(env.GOOGLE_COMPTE_SERVICE);
    return c.client_email && c.private_key ? c : null;
  } catch { return null; }
}
export const achatsPrets = (env) => Boolean(env.PAQUET_ANDROID && compteDeService(env));

export async function verifierAchat({ env, db, corps, compte, ip }) {
  const { produit, jetonAchat } = corps;
  if (typeof produit !== "string" || !/^[a-z0-9_.]{1,100}$/.test(produit)) throw invalide("Cet abonnement n’existe pas.");
  if (typeof jetonAchat !== "string" || !/^[\w.:~-]{10,1500}$/.test(jetonAchat)) throw invalide("L’achat est mal formé.");
  if (!achatsPrets(env)) throw indisponible("La vérification des achats n’est pas encore ouverte.");
  await limiter(db, `achat:${ip}`, 60, HEURE);

  const google = await appelerGoogle(env);
  const paquet = `${API}/${encodeURIComponent(env.PAQUET_ANDROID)}`;
  const reponse = await google(`${paquet}/purchases/subscriptionsv2/tokens/${encodeURIComponent(jetonAchat)}`);
  if (!reponse.ok) return achatInconnu(reponse);

  const achat = await reponse.json();
  const lignes = (achat.lineItems ?? []).filter((l) => l.productId === produit);
  const expire = Math.max(0, ...lignes.map((l) => Date.parse(l.expiryTime) || 0));
  const actif = ETATS_ACTIFS.includes(achat.subscriptionState) && expire > Date.now();
  const renouvelle = actif && achat.subscriptionState !== "SUBSCRIPTION_STATE_CANCELED" && lignes.some((l) => l.autoRenewingPlan?.autoRenewEnabled === true);

  // Sans confirmation sous 3 jours, Google rembourse et ferme l'abonnement. En cas d'échec, la prochaine vérification réessaiera.
  if (actif && achat.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
    const c = await google(`${paquet}/purchases/subscriptions/${encodeURIComponent(produit)}/tokens/${encodeURIComponent(jetonAchat)}:acknowledge`, { method: "POST", body: "{}" });
    if (!c.ok) console.error("google confirmation", c.status);
  }

  if (compte) await noterAbonnement(db, compte, await sha256(jetonAchat), actif ? expire : null);
  return { actif, expire: iso(expire), renouvelle };
}

/** Un abonnement donne ses avantages à un seul profil : le dernier qui l'a présenté. */
async function noterAbonnement(db, compte, empreinte, expire) {
  if (compte.achat === empreinte && compte.abonne_jusqua === expire) return;
  // Changer de profil, oui ; prêter son abonnement à la ronde, non.
  if (compte.achat !== empreinte && !(await compter(db, `achat-profil:${empreinte}`, 3, 30 * JOUR))) return;
  await db.batch([
    db.prepare("UPDATE comptes SET achat = NULL, abonne_jusqua = NULL WHERE achat = ? AND id <> ?").bind(empreinte, compte.id),
    db.prepare("UPDATE comptes SET achat = ?, abonne_jusqua = ? WHERE id = ?").bind(empreinte, expire, compte.id),
  ]);
}

/** Google ne reconnaît pas l'achat : pas d'abonnement. Tout autre échec est une panne, pas un refus. */
async function achatInconnu(reponse) {
  const raison = (await reponse.json().catch(() => null))?.error?.errors?.[0]?.reason ?? "";
  if ([400, 404, 410].includes(reponse.status) && !/application|package/i.test(raison)) return { actif: false, expire: null, renouvelle: false };
  console.error("google achat", reponse.status, raison);
  throw indisponible("Google Play ne répond pas. Ton abonnement n’est pas perdu, réessaie dans quelques minutes.");
}

/* --- connexion à Google : un jeton signé, échangé contre un accès d'une heure --- */

let acces = { pour: null, jeton: null, fin: 0 };

async function appelerGoogle(env) {
  const service = compteDeService(env);
  if (acces.pour !== service.client_email || acces.fin < Date.now()) {
    const r = await joindre(JETONS_GOOGLE, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: await signerJwt(service) }).toString(),
    });
    const donnees = r.ok ? await r.json() : null;
    if (!donnees?.access_token) {
      console.error("google connexion", r.status);
      throw indisponible("La vérification des achats est en panne. Réessaie dans quelques minutes.");
    }
    acces = { pour: service.client_email, jeton: donnees.access_token, fin: Date.now() + ((donnees.expires_in ?? 3600) * 1000 - 5 * MINUTE) };
  }
  return (adresse, options = {}) => joindre(adresse, { ...options, headers: { authorization: `Bearer ${acces.jeton}`, "content-type": "application/json" } });
}

async function joindre(adresse, options) {
  try {
    return await fetch(adresse, { ...options, signal: AbortSignal.timeout(8000) });
  } catch {
    throw indisponible("Google Play ne répond pas. Réessaie dans quelques minutes.");
  }
}

/** Jeton JWT signé en RS256 avec la clé privée du compte de service. */
export async function signerJwt(service, maintenant = Math.floor(Date.now() / 1000)) {
  const enTexte = (objet) => base64url(new TextEncoder().encode(JSON.stringify(objet)));
  const contenu = `${enTexte({ alg: "RS256", typ: "JWT", kid: service.private_key_id })}.${enTexte({
    iss: service.client_email, scope: PORTEE, aud: JETONS_GOOGLE, iat: maintenant, exp: maintenant + 3600,
  })}`;
  const der = Uint8Array.from(atob(service.private_key.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const cle = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  return `${contenu}.${base64url(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", cle, new TextEncoder().encode(contenu)))}`;
}
