// Profils : un pseudo, un avatar, et c'est tout. Ni mail, ni nom, ni téléphone.

import { clePseudo } from "../../app/js/services/moderation.js";
import { HEURE, etiquette, invalide, iso, nouveauJeton, nouvelId, repere, salonOuvert, sha256, texteEntre } from "./outils.js";
import { bloquer, estBloque, limiter } from "./limites.js";
import { moderer } from "./moderation.js";
import { effacerCompte } from "./effacement.js";

const visible = (c) => ({ id: c.id, pseudo: c.pseudo, avatar: repere(c.avatar) });

export async function creerCompte({ env, db, corps, ip }) {
  if (corps.technique === true) return creerTechnique(db, ip);
  if (!salonOuvert(env)) throw invalide("Le salon n’est pas ouvert dans cette version.");
  if (corps.majeur !== true) throw invalide("La communauté est réservée aux personnes majeures.");
  if (corps.regles !== true) throw invalide("Accepte d’abord les règles de la communauté.");
  const pseudo = texteEntre(corps.pseudo, 3, 20, "un pseudo de 3 à 20 caractères").replace(/\s+/g, " ");
  if (!/^[\p{Script=Latin}\p{N}][\p{Script=Latin}\p{N} ._-]*$/u.test(pseudo)) throw invalide("Un pseudo ne contient que des lettres, des chiffres, des espaces, des points et des tirets.");
  const avatar = etiquette(corps.avatar, "un avatar");
  const cle = clePseudo(pseudo);
  if (cle.length < 2) throw invalide("Choisis un pseudo avec quelques lettres.");

  // Large exprès : en 4G, beaucoup de gens partagent la même adresse IP. Fenêtre de 12 h, donc effacée en moins de 24 h.
  await limiter(db, `compte:${ip}`, 10, 12 * HEURE, "Trop de profils ont été créés depuis cette connexion. Réessaie plus tard.");
  if (await estBloque(db, `sorti:${ip}`)) throw invalide("Un profil sanctionné vient de quitter le salon depuis cette connexion. Réessaie demain.");
  if (await db.prepare("SELECT 1 FROM bannis WHERE cle_pseudo = ?").bind(cle).first()) throw invalide("Ce pseudo est déjà pris. Essaie une variante.");
  const { aRevoir } = await moderer(env, null, { nature: "pseudo", pseudo }, ip);

  const compte = { id: nouvelId(), pseudo, avatar }, jeton = nouveauJeton();
  const { meta } = await db.prepare(
    "INSERT INTO comptes (id, empreinte, pseudo, cle_pseudo, avatar, a_revoir, date) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (cle_pseudo) DO NOTHING",
  ).bind(compte.id, await sha256(jeton), pseudo, cle, avatar, aRevoir, Date.now()).run();
  if (!meta.changes) throw invalide("Ce pseudo est déjà pris. Essaie une variante.");
  return { compte: visible(compte), jeton }; // le jeton n'est montré qu'ici, une seule fois
}

/** Salon fermé, l'assistante en ligne a seulement besoin de compter les questions : un identifiant au hasard suffit. */
async function creerTechnique(db, ip) {
  await limiter(db, `compte:${ip}`, 10, 12 * HEURE, "Trop de profils ont été créés depuis cette connexion. Réessaie plus tard.");
  const id = nouvelId(), jeton = nouveauJeton(), compte = { id, pseudo: `Profil ${id.slice(0, 12)}`, avatar: "1" };
  await db.prepare("INSERT INTO comptes (id, empreinte, pseudo, cle_pseudo, avatar, a_revoir, date) VALUES (?, ?, ?, ?, ?, 0, ?)").bind(id, await sha256(jeton), compte.pseudo, `technique:${id}`, compte.avatar, Date.now()).run();
  return { compte: visible(compte), jeton };
}

export function lireCompte({ compte }) {
  return { compte: { ...visible(compte), avertissements: compte.avertissements, pauseJusqua: compte.pause_jusqua > Date.now() ? iso(compte.pause_jusqua) : null } };
}

export async function supprimerCompte({ db, compte, ip }) {
  // On peut toujours partir, mais pas repartir de zéro dans la minute après une sanction.
  if (compte.avertissements > 0) await bloquer(db, `sorti:${ip}`, Date.now() + 23 * HEURE);
  await effacerCompte(db, compte.id);
  return { ok: true };
}
