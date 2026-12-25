// Groupes, sujets, réponses, mercis et signalements.

import { clePseudo, masquer } from "../../app/js/services/moderation.js";
import { EQUIPE, Erreur, HEURE, JOUR, etiquette, identifiant, introuvable, invalide, iso, nouvelId, repere, texteEntre } from "./outils.js";
import { limiter } from "./limites.js";
import { exigerDroitEcrire, moderer, relire } from "./moderation.js";
import { effacerGroupe, effacerReponse, effacerSujet, recompter } from "./effacement.js";

const PAGE = 20;
const TITRE = 120, MESSAGE = 2000;
const GROUPES_PAR_COMPTE = 3;
const SIGNALEMENTS_POUR_MASQUER = 3;

/* --- mise en forme --- */

const groupeVisible = (g, compte) => ({
  id: g.id, nom: g.nom, sujet: g.sujet, couleur: repere(g.couleur), officiel: Boolean(g.officiel),
  membres: g.membres, sujets: g.sujets, dernier: iso(g.dernier), aMoi: Boolean(compte && g.createur === compte.id),
});
const auteurDe = (l) => ({ id: l.auteur, pseudo: l.pseudo, avatar: repere(l.avatar) });
const sujetVisible = (s) => ({
  id: s.id, groupe: s.groupe, titre: s.titre, texte: s.texte, auteur: auteurDe(s), date: iso(s.date),
  reponses: s.reponses, mercis: s.mercis, merci: Boolean(s.merci), epingle: Boolean(s.epingle),
});
const reponseVisible = (r) => ({ id: r.id, texte: r.texte, auteur: auteurDe(r), date: iso(r.date), mercis: r.mercis, merci: Boolean(r.merci) });

// ?1 est toujours le compte qui lit (vide pour un visiteur) : sert à savoir s'il a déjà dit merci.
const SELECT_SUJET = `SELECT s.*, c.pseudo, c.avatar, EXISTS (SELECT 1 FROM mercis m WHERE m.type = 'sujet' AND m.cible = s.id AND m.compte = ?1) AS merci
  FROM sujets s JOIN comptes c ON c.id = s.auteur JOIN groupes g ON g.id = s.groupe AND g.masque = 0`;

/** Trente envois par heure, cent par jour : personne n'en a besoin de plus. */
async function limiterEcriture(db, compte) {
  await limiter(db, `ecrire:${compte.id}`, 30, HEURE);
  await limiter(db, `ecrire-jour:${compte.id}`, 100, JOUR, "Tu as beaucoup écrit aujourd’hui. On se retrouve demain ?");
}

// Vérifié dans l'écriture elle-même : la personne a pu partir, ou être mise en pause, pendant la modération.
const PEUT_ECRIRE = "FROM comptes WHERE id = ?1 AND COALESCE(pause_jusqua, 0) <= ?2";
const plusLa = () => new Erreur(403, "pause", "Ton message n’a pas été publié : ton profil n’est plus actif.");

/* --- groupes --- */

export async function listerGroupes({ db, compte }) {
  const { results } = await db.prepare("SELECT * FROM groupes WHERE masque = 0 ORDER BY officiel DESC, dernier DESC LIMIT 100").all();
  return { groupes: results.map((g) => groupeVisible(g, compte)) };
}

async function trouverGroupe(db, id) {
  const groupe = await db.prepare("SELECT * FROM groupes WHERE id = ? AND masque = 0").bind(identifiant(id)).first();
  if (!groupe) throw introuvable("Ce groupe n’existe plus.");
  return groupe;
}

export async function creerGroupe({ env, db, corps, compte, ip }) {
  exigerDroitEcrire(compte);
  const nom = texteEntre(corps.nom, 3, 40, "un nom de groupe").replace(/\s+/g, " ");
  const sujet = texteEntre(corps.sujet, 3, TITRE, "une phrase qui dit de quoi parle le groupe").replace(/\s+/g, " ");
  const couleur = etiquette(corps.couleur, "une couleur");
  const cle = clePseudo(nom);
  if (cle.length < 3) throw invalide("Choisis un nom de groupe avec quelques lettres.");
  await limiterEcriture(db, compte);

  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM groupes WHERE createur = ?").bind(compte.id).first();
  if (n >= GROUPES_PAR_COMPTE) throw invalide(`Tu as déjà créé ${GROUPES_PAR_COMPTE} groupes, c’est le maximum.`);
  const { aRevoir } = await moderer(env, compte, { nature: "groupe", nom, sujet }, ip);

  const id = nouvelId(), maintenant = Date.now();
  // La limite est revérifiée dans l'écriture elle-même, au cas où deux demandes arriveraient ensemble.
  const { meta } = await db.prepare(
    `INSERT INTO groupes (id, nom, cle_nom, sujet, couleur, createur, masque, a_revoir, date)
     SELECT ?3, ?4, ?5, ?6, ?7, ?1, ?8, ?8, ?2 ${PEUT_ECRIRE} AND (SELECT COUNT(*) FROM groupes WHERE createur = ?1) < ?9
     ON CONFLICT (cle_nom) DO NOTHING`,
  ).bind(compte.id, maintenant, id, nom, cle, sujet, couleur, aRevoir, GROUPES_PAR_COMPTE).run();
  if (!meta.changes) throw invalide("Un groupe porte déjà ce nom. Rejoins-le, ou choisis-en un autre.");
  return { groupe: groupeVisible({ id, nom, sujet, couleur, createur: compte.id, officiel: 0, membres: 0, sujets: 0, dernier: null }, compte), attente: Boolean(aRevoir) };
}

/** L'auteur peut retirer son groupe tant que personne d'autre n'y a écrit. */
export async function supprimerGroupe({ db, id, compte }) {
  const groupe = await db.prepare("SELECT * FROM groupes WHERE id = ? AND createur = ? AND officiel = 0").bind(identifiant(id), compte.id).first();
  if (!groupe) throw introuvable("Ce groupe n’existe plus, ou n’est pas à toi.");
  if (!(await effacerGroupe(db, groupe))) throw invalide("D’autres membres ont écrit dans ce groupe : il ne peut plus être supprimé.");
  return { ok: true };
}

/* --- sujets --- */

export async function listerSujets({ db, id, url, compte }) {
  const groupe = await trouverGroupe(db, id);
  const avant = url.searchParams.get("avant"); // valeur de « suite » donnée par la page précédente
  const debut = !avant ? [String(Number.MAX_SAFE_INTEGER), ""] : avant.match(/^(\d{1,16})_([a-z0-9-]{0,40})$/)?.slice(1);
  if (!debut) throw invalide("La demande est mal formée.");

  const epingles = avant ? [] : (await db.prepare(`${SELECT_SUJET} WHERE s.groupe = ?2 AND s.epingle = 1 AND s.masque = 0 ORDER BY s.date DESC`).bind(compte?.id ?? "", groupe.id).all()).results;
  const { results } = await db.prepare(
    `${SELECT_SUJET} WHERE s.groupe = ?2 AND s.epingle = 0 AND s.masque = 0 AND (s.date < ?3 OR (s.date = ?3 AND s.id < ?4))
     ORDER BY s.date DESC, s.id DESC LIMIT ?5`,
  ).bind(compte?.id ?? "", groupe.id, Number(debut[0]), debut[1], PAGE + 1).all();
  const page = results.slice(0, PAGE), dernier = page.at(-1);
  return { sujets: [...epingles, ...page].map(sujetVisible), suite: results.length > PAGE ? `${dernier.date}_${dernier.id}` : null };
}

async function trouverSujet(db, id, compte) {
  const sujet = await db.prepare(`${SELECT_SUJET} WHERE s.id = ?2 AND s.masque = 0`).bind(compte?.id ?? "", identifiant(id)).first();
  if (!sujet) throw introuvable("Ce sujet n’existe plus.");
  return sujet;
}

export async function lireSujet({ db, id, compte }) {
  const sujet = await trouverSujet(db, id, compte);
  const { results } = await db.prepare(
    `SELECT r.*, c.pseudo, c.avatar, EXISTS (SELECT 1 FROM mercis m WHERE m.type = 'reponse' AND m.cible = r.id AND m.compte = ?1) AS merci
     FROM reponses r JOIN comptes c ON c.id = r.auteur WHERE r.sujet = ?2 AND r.masque = 0 ORDER BY r.date, r.id LIMIT 300`,
  ).bind(compte?.id ?? "", sujet.id).all();
  return { sujet: sujetVisible(sujet), reponses: results.map(reponseVisible) };
}

/**
 * Écritures communes à une publication : l'activité du groupe avance, et l'auteur en devient membre s'il ne l'était pas.
 * Rien ne bouge si le message n'a pas été écrit, ou s'il attend sa relecture.
 */
const animer = (db, table, message, groupe, compte, sujetsEnPlus) => {
  const visible = `EXISTS (SELECT 1 FROM ${table} WHERE id = ?1 AND masque = 0)`;
  return [
    db.prepare(
      `UPDATE groupes SET sujets = sujets + ?2, dernier = ?3,
         membres = membres + (NOT EXISTS (SELECT 1 FROM participations WHERE groupe = ?4 AND compte = ?5)) WHERE id = ?4 AND ${visible}`,
    ).bind(message.id, sujetsEnPlus, message.date, groupe, compte.id),
    db.prepare(`INSERT OR IGNORE INTO participations (groupe, compte) SELECT ?2, ?3 WHERE ${visible}`).bind(message.id, groupe, compte.id),
  ];
};

export async function creerSujet({ env, db, id: idGroupe, corps, compte, ip }) {
  exigerDroitEcrire(compte);
  const titre = texteEntre(corps.titre, 3, TITRE, "un titre").replace(/\s+/g, " ");
  const texte = texteEntre(corps.texte, 1, MESSAGE, "un message");
  const groupe = await trouverGroupe(db, idGroupe);
  await limiterEcriture(db, compte);
  const { aRevoir } = await moderer(env, compte, { nature: "sujet", titre, texte }, ip);

  const s = { id: nouvelId(), groupe: groupe.id, auteur: compte.id, titre, texte, date: Date.now() };
  const [ecrit] = await db.batch([
    db.prepare(`INSERT INTO sujets (id, groupe, auteur, titre, texte, masque, a_revoir, date) SELECT ?3, ?4, ?1, ?5, ?6, ?7, ?7, ?2 ${PEUT_ECRIRE}`).bind(compte.id, s.date, s.id, s.groupe, titre, texte, aRevoir),
    ...animer(db, "sujets", s, groupe.id, compte, 1),
  ]);
  if (!ecrit.meta.changes) throw plusLa();
  return { sujet: sujetVisible({ ...s, pseudo: compte.pseudo, avatar: compte.avatar, reponses: 0, mercis: 0, merci: 0, epingle: 0 }), attente: Boolean(aRevoir) };
}

export async function supprimerSujet({ db, id, compte }) {
  const sujet = await db.prepare("SELECT * FROM sujets WHERE id = ? AND auteur = ?").bind(identifiant(id), compte.id).first();
  if (!sujet) throw introuvable("Ce sujet n’existe plus, ou n’est pas à toi.");
  await effacerSujet(db, sujet);
  return { ok: true };
}

/* --- réponses --- */

export async function repondre({ env, db, id, corps, compte, ip }) {
  exigerDroitEcrire(compte);
  const texte = texteEntre(corps.texte, 1, MESSAGE, "un message");
  const sujet = await trouverSujet(db, id, compte);
  await limiterEcriture(db, compte);
  const { aRevoir } = await moderer(env, compte, { nature: "reponse", texte }, ip);

  const r = { id: nouvelId(), sujet: sujet.id, auteur: compte.id, texte, date: Date.now() };
  const [ecrit] = await db.batch([
    db.prepare(`INSERT INTO reponses (id, sujet, auteur, texte, masque, a_revoir, date) SELECT ?3, ?4, ?1, ?5, ?6, ?6, ?2 ${PEUT_ECRIRE}`).bind(compte.id, r.date, r.id, r.sujet, texte, aRevoir),
    db.prepare("UPDATE sujets SET reponses = reponses + 1 WHERE id = ?2 AND EXISTS (SELECT 1 FROM reponses WHERE id = ?1 AND masque = 0)").bind(r.id, sujet.id),
    ...animer(db, "reponses", r, sujet.groupe, compte, 0),
  ]);
  if (!ecrit.meta.changes) throw plusLa();
  return { reponse: reponseVisible({ ...r, pseudo: compte.pseudo, avatar: compte.avatar, mercis: 0, merci: 0 }), attente: Boolean(aRevoir) };
}

export async function supprimerReponse({ db, id, compte }) {
  const reponse = await db.prepare("SELECT * FROM reponses WHERE id = ? AND auteur = ?").bind(identifiant(id), compte.id).first();
  if (!reponse) throw introuvable("Cette réponse n’existe plus, ou n’est pas à toi.");
  await effacerReponse(db, reponse);
  return { ok: true };
}

/* --- mercis --- */

const TABLES = { sujet: "sujets", reponse: "reponses" }; // seuls noms de table possibles

export async function remercier({ db, corps, compte }) {
  const table = Object.hasOwn(TABLES, corps.type) ? TABLES[corps.type] : null;
  if (!table) throw invalide("La demande est mal formée.");
  const cible = await db.prepare(`SELECT id, auteur FROM ${table} WHERE id = ? AND masque = 0`).bind(identifiant(corps.id)).first();
  if (!cible) throw introuvable("Ce message n’existe plus.");
  if (cible.auteur === compte.id) throw invalide("Tu ne peux pas te remercier toi-même.");
  await limiter(db, `merci:${compte.id}`, 120, HEURE);

  const retire = await db.prepare("DELETE FROM mercis WHERE type = ? AND cible = ? AND compte = ?").bind(corps.type, cible.id, compte.id).run();
  const merci = !retire.meta.changes;
  if (merci) await db.prepare("INSERT OR IGNORE INTO mercis (type, cible, compte) VALUES (?, ?, ?)").bind(corps.type, cible.id, compte.id).run();
  const { mercis } = await db.prepare(
    `UPDATE ${table} SET mercis = (SELECT COUNT(*) FROM mercis WHERE type = ?1 AND cible = ?2) WHERE id = ?2 RETURNING mercis`,
  ).bind(corps.type, cible.id).first();
  return { merci, mercis };
}

/* --- signalements --- */

export async function signaler({ env, db, ip, corps, compte, plusTard }) {
  const { type } = corps;
  // Une réponse de Pépite se signale sans profil : c'est une IA, chacun doit pouvoir le faire. Le reste du Salon demande un profil.
  if (type !== "assistant" && !compte) throw new Erreur(401, "non-connecte", "Crée d’abord ton profil pour continuer.");
  if (!["sujet", "reponse", "compte", "groupe", "assistant"].includes(type)) throw invalide("La demande est mal formée.");
  const raison = masquer(texteEntre(corps.raison, 1, 300, "la raison du signalement")), qui = compte || { id: `sans-profil:${ip}`.slice(0, 80) };
  const extrait = typeof corps.extrait === "string" ? masquer(corps.extrait.slice(0, 500)) : null;
  await limiter(db, `signaler:${qui.id}`, 20, HEURE, "Merci, on a bien reçu tes signalements. Laisse-nous un moment pour les lire.");

  // Une réponse de Pépite : il n'y a rien à masquer, une personne lira l'extrait.
  if (type === "assistant") {
    await enregistrer(db, type, nouvelId(), compte || { id: "sans-profil" }, raison, extrait);
    return { ok: true };
  }

  const table = { ...TABLES, compte: "comptes", groupe: "groupes" }[type];
  const cible = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(identifiant(corps.id)).first();
  if (!cible) throw introuvable("Ce que tu signales n’existe déjà plus. Merci quand même.");
  if (cible.auteur === compte.id || cible.id === compte.id) throw invalide("Tu ne peux pas te signaler toi-même. Tu peux supprimer ton message.");
  await enregistrer(db, type, cible.id, compte, raison, extrait);

  // Trois personnes différentes : on cache, puis on relit. Un contenu déjà jugé correct demande trois nouvelles personnes.
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM signalements WHERE type = ? AND cible = ? AND traite = 0").bind(type, cible.id).first();
  const protege = cible.officiel || cible.id === EQUIPE || cible.auteur === EQUIPE;
  if (n < SIGNALEMENTS_POUR_MASQUER || protege) return { ok: true };

  if (type === "compte") {
    // Un profil n'est pas caché : son pseudo et ses derniers messages repartent en relecture.
    await db.batch([
      db.prepare("UPDATE comptes SET a_revoir = 1 WHERE id = ?").bind(cible.id),
      ...Object.values(TABLES).map((t) => db.prepare(`UPDATE ${t} SET a_revoir = 1 WHERE id IN (SELECT id FROM ${t} WHERE auteur = ? ORDER BY date DESC LIMIT 5)`).bind(cible.id)),
    ]);
  } else {
    await db.batch([
      db.prepare(`UPDATE ${table} SET masque = 1, a_revoir = 1 WHERE id = ?`).bind(cible.id),
      ...recompter(db, { sujet: { groupes: [cible.groupe] }, reponse: { sujets: [cible.sujet] }, groupe: {} }[type]),
    ]);
  }
  plusTard(relire(env, 5));
  return { ok: true };
}

const enregistrer = (db, type, cible, compte, raison, extrait) => db.prepare(
  "INSERT OR IGNORE INTO signalements (type, cible, compte, raison, extrait, date) VALUES (?, ?, ?, ?, ?, ?)",
).bind(type, cible, compte.id, raison, extrait, Date.now()).run();
