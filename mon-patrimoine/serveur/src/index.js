// Serveur de « Mon Cap » : communauté, modération, assistant Pépite, vérification des achats.
// Cloudflare Worker + base D1. L'API est décrite dans ../../CONTRAT.md.

import { CINQ_ANS, Erreur, HEURE, SIX_MOIS, entetes, introuvable, invalide, indisponible, salonOuvert, sha256 } from "./outils.js";
import { empreinteIp, freinerRafale, limiter } from "./limites.js";
import { relire } from "./moderation.js";
import { creerCompte, lireCompte, supprimerCompte } from "./compte.js";
import * as salon from "./communaute.js";
import { demanderAPepite } from "./assistant.js";
import { achatsPrets, verifierAchat } from "./achats.js";
import { mailsPrets, reprendreRetractations, seRetracter } from "./retractation.js";

const CORPS_MAX = 32 * 1024;

// Le salon ne répond que si COMMUNAUTE vaut "oui" : voir play-store/ouvrir-le-salon.md avant de l'ouvrir.
const SALON = /^\/v1\/(?:groupes|sujets|reponses|merci)\b/;

// Accès : "libre" = sans compte ; "option" = ouvert à tous, le compte est lu s'il est donné ; sinon, compte obligatoire.
const ROUTES = [
  ["GET", /^\/sante$/, sante, "libre"],
  ["POST", /^\/v1\/compte$/, creerCompte, "libre"],
  ["GET", /^\/v1\/compte$/, lireCompte],
  ["DELETE", /^\/v1\/compte$/, supprimerCompte],
  ["GET", /^\/v1\/groupes$/, salon.listerGroupes, "option"],
  ["POST", /^\/v1\/groupes$/, salon.creerGroupe],
  ["DELETE", /^\/v1\/groupes\/([^/]+)$/, salon.supprimerGroupe],
  ["GET", /^\/v1\/groupes\/([^/]+)\/sujets$/, salon.listerSujets, "option"],
  ["POST", /^\/v1\/groupes\/([^/]+)\/sujets$/, salon.creerSujet],
  ["GET", /^\/v1\/sujets\/([^/]+)$/, salon.lireSujet, "option"],
  ["DELETE", /^\/v1\/sujets\/([^/]+)$/, salon.supprimerSujet],
  ["POST", /^\/v1\/sujets\/([^/]+)\/reponses$/, salon.repondre],
  ["DELETE", /^\/v1\/reponses\/([^/]+)$/, salon.supprimerReponse],
  ["POST", /^\/v1\/merci$/, salon.remercier],
  ["POST", /^\/v1\/signalements$/, salon.signaler, "option"],
  ["POST", /^\/v1\/assistant$/, demanderAPepite],
  ["POST", /^\/v1\/achats\/verifier$/, verifierAchat, "option"],
  ["POST", /^\/v1\/retractation$/, seRetracter, "libre"],
];

export default {
  async fetch(requete, env, contexte) {
    const h = entetes(requete, env);
    if (requete.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    try {
      const resultat = await traiter(requete, env, contexte);
      return new Response(JSON.stringify(resultat), { headers: h });
    } catch (e) {
      // Une erreur imprévue ne dit rien au dehors ; le journal technique n'a ni texte ni identifiant.
      const connue = e instanceof Erreur ? e : new Erreur(500, "indisponible", "Le serveur a eu un souci. Réessaie dans un instant.");
      if (connue !== e) console.error("imprevu", new URL(requete.url).pathname.replace(/[^/]{12,}/g, "…"), e?.name, String(e?.message).slice(0, 200));
      if (connue.details.attendre) h["Retry-After"] = String(connue.details.attendre);
      return new Response(JSON.stringify({ erreur: { code: connue.code, message: connue.message, ...connue.details } }), { status: connue.statut, headers: h });
    }
  },

  // Toutes les 10 minutes : effacer ce qui a fait son temps, relire ce qui attend un second avis.
  async scheduled(_evenement, env) {
    await purger(env.DB);
    await relire(env);
    await reprendreRetractations(env);
  },
};

async function traiter(requete, env, contexte) {
  const url = new URL(requete.url);
  const route = ROUTES.map(([methode, chemin, action, acces]) => ({ methode, action, acces, m: url.pathname.match(chemin) })).find((x) => x.m && x.methode === requete.method);
  if (!route) throw introuvable("Cette adresse n’existe pas.");
  if (SALON.test(url.pathname) && !salonOuvert(env)) throw new Erreur(403, "ferme", "Le salon n’est pas ouvert dans cette version.");

  const ip = await empreinteIp(requete, env);
  freinerRafale(ip, 120);
  if (requete.method !== "GET") await limiter(env.DB, `ip:${ip}`, 600, HEURE);

  return route.action({
    env,
    db: env.DB,
    ip,
    url,
    id: route.m[1],
    corps: requete.method === "POST" ? await lireCorps(requete) : null,
    compte: route.acces === "libre" ? null : await authentifier(requete, env.DB, route.acces === "option"),
    plusTard: (promesse) => contexte?.waitUntil?.(promesse.catch((e) => console.error("plus tard", e?.name))),
  });
}

async function lireCorps(requete) {
  if (Number(requete.headers.get("Content-Length")) > CORPS_MAX) throw invalide("C’est trop long.");
  const octets = await requete.arrayBuffer();
  if (octets.byteLength > CORPS_MAX) throw invalide("C’est trop long.");
  let corps;
  try { corps = JSON.parse(new TextDecoder().decode(octets)); } catch { /* traité juste après */ }
  if (!corps || typeof corps !== "object" || Array.isArray(corps)) throw invalide("La demande est mal formée.");
  return corps;
}

/** Retrouve le compte à partir du jeton. Seule son empreinte est connue de la base. */
async function authentifier(requete, db, facultatif) {
  const jeton = requete.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (jeton) {
    const empreinte = await sha256(jeton);
    const compte = await db.prepare("SELECT * FROM comptes WHERE empreinte = ?").bind(empreinte).first();
    if (compte) return compte;
    const banni = await db.prepare("SELECT reference FROM bannis WHERE empreinte = ?").bind(empreinte).first();
    if (banni && !facultatif) throw new Erreur(403, "supprime", `Ce profil a été supprimé par la modération. Pour contester, donne la référence ${banni.reference} par mail.`, { reference: banni.reference });
  }
  if (facultatif) return null;
  throw new Erreur(401, "non-connecte", "Crée d’abord ton profil pour continuer.");
}

async function sante({ env, db }) {
  try { await db.prepare("SELECT id FROM groupes LIMIT 1").first(); } catch { throw indisponible("La base de données n’est pas prête."); }
  const claude = Boolean(env.ANTHROPIC_API_KEY);
  // moderation : le filtre immédiat marche toujours ; secondAvis dit si Claude relit aussi.
  return { ok: true, services: { assistant: claude, moderation: true, secondAvis: claude, achats: achatsPrets(env), salon: salonOuvert(env), accuses: mailsPrets(env) } };
}

async function purger(db) {
  const maintenant = Date.now(), vieux = maintenant - SIX_MOIS, preuve = maintenant - CINQ_ANS;
  await db.batch([
    db.prepare("DELETE FROM limites WHERE fin <= ?").bind(maintenant),
    db.prepare("DELETE FROM journal WHERE date < ?").bind(vieux),
    db.prepare("DELETE FROM signalements WHERE date < ?").bind(vieux),
    db.prepare("DELETE FROM bannis WHERE date < ?").bind(vieux),
    // Les preuves servent en cas de litige : cinq ans, la durée pendant laquelle on peut agir (article 2224 du code civil).
    db.prepare("DELETE FROM accords WHERE fin < ?").bind(preuve),
    db.prepare("DELETE FROM retractations WHERE date < ?").bind(preuve),
  ]);
}
