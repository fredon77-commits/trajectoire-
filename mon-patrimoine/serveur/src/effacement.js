// Tout ce qui efface. Chaque effacement passe par un « batch » : tout réussit, ou rien ne change.

/**
 * Recalcule les compteurs affichés, à partir de ce qui existe vraiment.
 * Les identifiants passent dans un seul paramètre JSON : une seule requête, quel que soit leur nombre.
 */
export function recompter(db, { groupes = [], sujets = [], reponses = [] }) {
  const requetes = [];
  if (sujets.length) requetes.push(db.prepare(
    `UPDATE sujets SET
       reponses = (SELECT COUNT(*) FROM reponses r WHERE r.sujet = sujets.id AND r.masque = 0),
       mercis = (SELECT COUNT(*) FROM mercis m WHERE m.type = 'sujet' AND m.cible = sujets.id)
     WHERE id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(sujets)));
  if (reponses.length) requetes.push(db.prepare(
    `UPDATE reponses SET mercis = (SELECT COUNT(*) FROM mercis m WHERE m.type = 'reponse' AND m.cible = reponses.id)
     WHERE id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(reponses)));
  if (groupes.length) requetes.push(db.prepare(
    `UPDATE groupes SET
       sujets = (SELECT COUNT(*) FROM sujets s WHERE s.groupe = groupes.id AND s.masque = 0),
       membres = (SELECT COUNT(*) FROM participations p WHERE p.groupe = groupes.id)
     WHERE id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(groupes)));
  return requetes;
}

/** Efface un sujet, ses réponses, leurs mercis et leurs signalements. */
export async function effacerSujet(db, sujet) {
  const r = (sql) => db.prepare(sql).bind(sujet.id);
  await db.batch([
    r("DELETE FROM mercis WHERE type = 'reponse' AND cible IN (SELECT id FROM reponses WHERE sujet = ?)"),
    r("DELETE FROM signalements WHERE type = 'reponse' AND cible IN (SELECT id FROM reponses WHERE sujet = ?)"),
    r("DELETE FROM mercis WHERE type = 'sujet' AND cible = ?"),
    r("DELETE FROM signalements WHERE type = 'sujet' AND cible = ?"),
    r("DELETE FROM reponses WHERE sujet = ?"),
    r("DELETE FROM sujets WHERE id = ?"),
    ...recompter(db, { groupes: [sujet.groupe] }),
  ]);
}

/**
 * Efface un groupe et les sujets de son créateur. Dès qu'une autre personne y a écrit (sujet ou réponse), rien ne bouge.
 * @returns {Promise<boolean>} vrai si le groupe est effacé
 */
export async function effacerGroupe(db, groupe) {
  const { n } = await db.prepare("SELECT (SELECT COUNT(*) FROM sujets WHERE groupe = ?1 AND auteur <> ?2) + (SELECT COUNT(*) FROM reponses r JOIN sujets s ON s.id = r.sujet WHERE s.groupe = ?1 AND r.auteur <> ?2) AS n").bind(groupe.id, groupe.createur).first();
  if (n) return false;
  const { results } = await db.prepare("SELECT * FROM sujets WHERE groupe = ?").bind(groupe.id).all();
  for (const s of results) await effacerSujet(db, s);
  const r = (sql) => db.prepare(sql).bind(groupe.id);
  const fin = await db.batch([
    r("DELETE FROM participations WHERE groupe = ?1 AND NOT EXISTS (SELECT 1 FROM sujets WHERE groupe = ?1)"),
    r("DELETE FROM signalements WHERE type = 'groupe' AND cible = ?"),
    r("DELETE FROM groupes WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM sujets WHERE groupe = ?1)"),
  ]);
  return fin[2].meta.changes > 0;
}

/** Efface une réponse, ses mercis et ses signalements. */
export async function effacerReponse(db, reponse) {
  const r = (sql) => db.prepare(sql).bind(reponse.id);
  await db.batch([
    r("DELETE FROM mercis WHERE type = 'reponse' AND cible = ?"),
    r("DELETE FROM signalements WHERE type = 'reponse' AND cible = ?"),
    r("DELETE FROM reponses WHERE id = ?"),
    ...recompter(db, { sujets: [reponse.sujet] }),
  ]);
}

/**
 * Efface un profil et tout ce qu'il a laissé : sujets (avec les réponses dessous), réponses, mercis, signalements.
 * Le pseudo redevient libre. Après une suppression par la modération, le journal reste 6 mois pour la contestation ;
 * quand la personne part d'elle-même, il est effacé aussi.
 */
export async function effacerCompte(db, id, { garderJournal = false } = {}) {
  const colonne = async (sql) => (await db.prepare(sql).bind(id).all()).results.map((l) => l.v);
  const [groupes, sujets, mercisSujets, mercisReponses, crees] = await Promise.all([
    colonne("SELECT groupe AS v FROM participations WHERE compte = ?"),
    colonne("SELECT DISTINCT sujet AS v FROM reponses WHERE auteur = ?"),
    colonne("SELECT cible AS v FROM mercis WHERE compte = ? AND type = 'sujet'"),
    colonne("SELECT cible AS v FROM mercis WHERE compte = ? AND type = 'reponse'"),
    colonne("SELECT id AS v FROM groupes WHERE createur = ?"),
  ]);
  const r = (sql) => db.prepare(sql).bind(id);
  const mesReponses = "(SELECT id FROM reponses WHERE auteur = ?1 OR sujet IN (SELECT id FROM sujets WHERE auteur = ?1))";
  const mesSujets = "(SELECT id FROM sujets WHERE auteur = ?1)";
  await db.batch([
    r(`DELETE FROM mercis WHERE compte = ?1 OR (type = 'reponse' AND cible IN ${mesReponses}) OR (type = 'sujet' AND cible IN ${mesSujets})`),
    r(`DELETE FROM signalements WHERE compte = ?1 OR (type = 'compte' AND cible = ?1) OR (type = 'reponse' AND cible IN ${mesReponses}) OR (type = 'sujet' AND cible IN ${mesSujets})`),
    r(`DELETE FROM reponses WHERE auteur = ?1 OR sujet IN ${mesSujets}`),
    r("DELETE FROM sujets WHERE auteur = ?"),
    r("DELETE FROM participations WHERE compte = ?"),
    r("UPDATE groupes SET createur = NULL WHERE createur = ?"),
    ...(garderJournal ? [] : [r("DELETE FROM journal WHERE compte = ?")]),
    r("DELETE FROM comptes WHERE id = ?"),
    ...recompter(db, { groupes, sujets: [...new Set([...sujets, ...mercisSujets])], reponses: mercisReponses }),
    // Un groupe créé par la personne et où plus rien n'est écrit disparaît avec elle.
    db.prepare("DELETE FROM groupes WHERE officiel = 0 AND id IN (SELECT value FROM json_each(?)) AND NOT EXISTS (SELECT 1 FROM sujets s WHERE s.groupe = groupes.id)").bind(JSON.stringify(crees)),
  ]);
}
