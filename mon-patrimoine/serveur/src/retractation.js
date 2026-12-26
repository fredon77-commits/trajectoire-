// Le droit de changer d'avis (14 jours). La personne confirme dans l'appli ; le serveur note la demande, fait rendre
// l'argent par Google Play et envoie un accusé de réception daté. Ce qui échoue est repris toutes les 10 minutes.
// Remboursement : https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2/revoke

import { HEURE, invalide, iso, JOUR, nouvelleReference, sha256, texteEntre } from "./outils.js";
import { API, achatsPrets, appelerGoogle } from "./achats.js";
import { limiter } from "./limites.js";

// 14 jours, plus la marge d'un long week-end : la loi repousse la fin d'un délai qui tombe un jour non ouvrable.
const DELAI = 19 * JOUR;
const MAIL = /^[^\s@<>"',;:]{1,64}@[^\s@<>"',;:]{1,190}\.[a-z]{2,24}$/i;
const PARIS = { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" };
const jour = (ms) => new Date(ms).toLocaleDateString("fr-FR", PARIS);
const moment = (ms) => new Date(ms).toLocaleString("fr-FR", { ...PARIS, hour: "2-digit", minute: "2-digit" });

export const mailsPrets = (env) => /^https:\/\//.test(env.RELAIS_MAIL ?? "") && Boolean(env.CLE_RELAIS);

/** La déclaration, telle qu'elle est gardée et renvoyée à la personne. */
export const declaration = (r) => [
  "Je renonce à mon contrat d’abonnement à Mon Cap (droit de rétractation).",
  `Nom : ${r.nom}`, `Mail : ${r.mail}`,
  ...(r.commande ? [`Commande Google Play : ${r.commande}`] : []),
  ...(r.achete ? [`Achat du : ${jour(r.achete)}`] : []),
  `Demande du : ${moment(r.date)} (heure de Paris)`,
].join("\n");

export async function seRetracter({ env, db, corps, ip }) {
  const nom = texteEntre(corps.nom, 2, 80, "ton nom").replace(/\s+/g, " ");
  const mail = texteEntre(corps.mail, 5, 200, "ton adresse mail");
  if (!MAIL.test(mail)) throw invalide("Cette adresse mail a l’air incomplète. Vérifie-la : l’accusé de réception y arrive.");
  const produit = /^[a-z0-9_.]{1,100}$/.test(corps.produit ?? "") ? corps.produit : null;
  if (!produit) throw invalide("Cet abonnement n’existe pas.");
  const jeton = /^[\w.:~-]{10,1500}$/.test(corps.jetonAchat ?? "") ? corps.jetonAchat : null;
  const commande = /^GPA\.[\d.-]{10,60}$/.test(corps.commande ?? "") ? corps.commande : null;
  const dit = Date.parse(corps.achat), achete = dit && dit <= Date.now() + JOUR ? dit : null;
  await limiter(db, `retract:${ip}`, 12, HEURE, "Trop de demandes en peu de temps. Réessaie dans une heure, ou écris-nous par mail : ta demande compte aussi.");

  const achat = jeton ? await sha256(jeton) : null;
  const deja = achat && await db.prepare("SELECT * FROM retractations WHERE achat = ?").bind(achat).first();
  if (deja) return reponse(deja.etat === "recue" ? await avancer(env, db, deja) : deja);

  // La demande est écrite avant tout le reste : même si Google ou le mail tombent en panne, elle a sa date.
  const r = { reference: nouvelleReference(), date: Date.now(), nom, mail, produit, commande, achete, achat, jeton, etat: "recue", rembourse: null, accuse: null, alerte: null, essais: 0 };
  const { meta } = await db.prepare("INSERT INTO retractations (reference, date, nom, mail, produit, commande, achete, achat, jeton, etat) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .bind(r.reference, r.date, nom, mail, produit, commande, achete, achat, jeton, r.etat).run();
  if (!meta.changes) return reponse(await db.prepare("SELECT * FROM retractations WHERE achat = ?").bind(achat).first());
  return reponse(await avancer(env, db, r));
}

const reponse = (r) => ({ reference: r.reference, recu: iso(r.date), etat: r.etat, accuse: Boolean(r.accuse), texte: declaration(r) });

/** Fait ce qui reste à faire : l'argent, l'accusé de réception, l'alerte à l'équipe. Chaque pas est noté dès qu'il est fait. */
async function avancer(env, db, r) {
  if (r.etat === "recue" && r.jeton && achatsPrets(env)) {
    try { Object.assign(r, await rembourser(env, r)); } catch (e) { console.error("retractation remboursement", e?.name); }
  }
  if (!r.accuse && await envoyer(env, "accuse", r)) r.accuse = Date.now();
  // Ce que le serveur ne peut pas finir seul va tout de suite à un humain : il reste 14 jours pour rembourser.
  if (r.etat !== "rembourse" && !r.alerte && await envoyer(env, "equipe", r)) r.alerte = Date.now();
  r.essais += 1;
  await db.prepare("UPDATE retractations SET etat = ?, achete = ?, jeton = ?, rembourse = ?, accuse = ?, alerte = ?, essais = ? WHERE reference = ?")
    .bind(r.etat, r.achete, r.jeton, r.rembourse, r.accuse, r.alerte, r.essais, r.reference).run();
  return r;
}

async function rembourser(env, r) {
  const google = await appelerGoogle(env), adresse = `${API}/${encodeURIComponent(env.PAQUET_ANDROID)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(r.jeton)}`;
  const lu = await google(adresse); if (!lu.ok) { console.error("retractation lecture", lu.status); return {}; }
  const debut = Date.parse((await lu.json()).startTime) || r.achete;
  if (debut && r.date - debut > DELAI) return { achete: debut, etat: "verifier", jeton: null };
  const rendu = await google(`${adresse}:revoke`, { method: "POST", body: JSON.stringify({ revocationContext: { fullRefund: {} } }) });
  if (!rendu.ok) { console.error("retractation google", rendu.status); return { achete: debut }; }
  return { achete: debut, etat: "rembourse", rembourse: Date.now(), jeton: null };
}

/** Le relais (Apps Script de la boîte du support) écrit lui-même le mail à partir de ces champs : il n'accepte aucun texte libre. */
async function envoyer(env, modele, r) {
  if (!mailsPrets(env)) return false;
  try {
    const rep = await fetch(env.RELAIS_MAIL, {
      method: "POST", redirect: "follow", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ cle: env.CLE_RELAIS, modele, reference: r.reference, nom: r.nom, mail: r.mail, etat: r.etat, commande: r.commande, demande: moment(r.date), achat: r.achete ? jour(r.achete) : null }),
    });
    const ok = rep.ok && (await rep.json().catch(() => null))?.ok === true;
    if (!ok) console.error("relais mail", rep.status);
    return ok;
  } catch (e) { console.error("relais mail", e?.name); return false; }
}

/** Toutes les 10 minutes : reprendre ce qui n'a pas abouti, pendant 14 jours. */
export async function reprendreRetractations(env) {
  if (!mailsPrets(env) && !achatsPrets(env)) return;
  const { results = [] } = await env.DB.prepare("SELECT * FROM retractations WHERE date > ? AND (accuse IS NULL OR (etat = 'recue' AND jeton IS NOT NULL) OR (etat <> 'rembourse' AND alerte IS NULL)) ORDER BY date LIMIT 5").bind(Date.now() - 14 * JOUR).all();
  for (const r of results) await avancer(env, env.DB, r);
}
