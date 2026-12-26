// Petits outils communs : erreurs, réponses, empreintes, contrôles de saisie.

export const MAIL = "contactmonpatrimoine1@gmail.com";
export const EQUIPE = "equipe-moncap"; // compte qui signe les sujets épinglés ; personne ne peut s'y connecter
export const MINUTE = 60_000, HEURE = 60 * MINUTE, JOUR = 24 * HEURE;
export const SIX_MOIS = 183 * JOUR;
export const CINQ_ANS = 1827 * JOUR;

/** Erreur prévue, envoyée telle quelle à l'application. Les codes sont ceux du contrat. */
export class Erreur extends Error {
  constructor(statut, code, message, details = {}) {
    super(message);
    Object.assign(this, { statut, code, details });
  }
}
export const invalide = (message) => new Erreur(400, "invalide", message);
export const introuvable = (message = "On ne trouve pas ce que tu cherches. C’est peut-être supprimé.") => new Erreur(404, "introuvable", message);
export const indisponible = (message) => new Erreur(503, "indisponible", message);

/** Origines autorisées à appeler le serveur depuis un navigateur : l'appli Android/iOS, puis celles de ORIGINES_WEB. */
function origineAutorisee(origine, env) {
  const liste = ["https://localhost", "capacitor://localhost", ...String(env.ORIGINES_WEB ?? "").split(",").map((o) => o.trim()).filter(Boolean)];
  return liste.includes(origine) ? origine : null;
}

export function entetes(requete, env) {
  const h = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Strict-Transport-Security": "max-age=31536000",
    Vary: "Origin",
  };
  const origine = origineAutorisee(requete.headers.get("Origin"), env);
  if (origine) Object.assign(h, {
    "Access-Control-Allow-Origin": origine,
    "Access-Control-Allow-Methods": "GET, POST, DELETE",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Expose-Headers": "Retry-After",
    "Access-Control-Max-Age": "86400",
  });
  return h;
}

/* --- empreintes et hasard --- */

const hexa = (octets) => [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, "0")).join("");
export const base64url = (octets) => btoa(String.fromCharCode(...new Uint8Array(octets))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function sha256(texte) {
  return hexa(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte)));
}

export async function hmac(cle, texte) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(cle), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hexa(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(texte)));
}

const hasard = (n) => crypto.getRandomValues(new Uint8Array(n));
export const nouveauJeton = () => base64url(hasard(32)); // 256 bits
export const nouvelId = () => hexa(hasard(10));

/** Référence d'une décision, facile à recopier dans un mail : MC-7KQ2-M9XD. */
export function nouvelleReference() {
  const lettres = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sans O, 0, I, 1, L
  const s = [...hasard(8)].map((o) => lettres[o % lettres.length]).join("");
  return `MC-${s.slice(0, 4)}-${s.slice(4)}`;
}

/* --- contrôles de saisie --- */

/** Texte obligatoire, nettoyé, entre `min` et `max` caractères. */
export function texteEntre(valeur, min, max, nom) {
  if (typeof valeur !== "string") throw invalide(`Il manque ${nom}.`);
  // Caractères de contrôle retirés (sauf retour à la ligne) ; au plus deux sauts de ligne de suite.
  const t = valeur.normalize("NFC").replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (t.length < min) throw invalide(`Il manque ${nom}.`);
  if (t.length > max) throw invalide(`C’est trop long : ${max} caractères au maximum pour ${nom}.`);
  return t;
}

/** Petit repère décoratif choisi par l'application (avatar, couleur) : le plus souvent un numéro. */
export function etiquette(valeur, nom) {
  const t = String(valeur ?? "");
  if (!/^[\p{L}\p{N}#_.:-]{1,24}$/u.test(t)) throw invalide(`Choisis ${nom} dans la liste.`);
  return t;
}

export function identifiant(valeur) {
  if (typeof valeur !== "string" || !/^[a-z0-9-]{1,40}$/.test(valeur)) throw introuvable();
  return valeur;
}

/** Un numéro ressort en nombre, tel que l'application l'a envoyé. */
export const repere = (valeur) => (/^\d{1,3}$/.test(valeur) ? Number(valeur) : valeur);

/** Les dates sortent toujours au format ISO : new Date(…) les lit partout. */
export const iso = (ms) => (ms ? new Date(ms).toISOString() : null);
export const nombre = (valeur, defaut) => (Number(valeur) > 0 ? Number(valeur) : defaut);

/** Le salon ne vit que si COMMUNAUTE vaut « oui » dans wrangler.toml. */
export const salonOuvert = (env) => String(env.COMMUNAUTE ?? "").trim().toLowerCase() === "oui";
