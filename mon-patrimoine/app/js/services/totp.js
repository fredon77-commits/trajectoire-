// La double authentification : un code à 6 chiffres qui change toutes les 30 secondes (RFC 6238, SHA-1), lu dans une appli d'authentification.
// Tout se calcule sur le téléphone. Module pur, sans mémoire : c'est verrou.js qui retient le dernier code utilisé.
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const PAS = 30, CHIFFRES = 6;
export function base32(octets) {
  let r = "", v = 0, n = 0; for (const o of octets) { v = (v << 8) | o; n += 8; while (n >= 5) { n -= 5; r += ALPHABET[(v >>> n) & 31]; } v &= 255; }
  return n ? r + ALPHABET[(v << (5 - n)) & 31] : r;
}
/** @returns {Uint8Array|null} null si le texte n'est pas du base32. */
export function deBase32(texte) {
  const r = []; let v = 0, n = 0;
  for (const c of String(texte).toUpperCase().replace(/[\s-]|=+$/g, "")) { const i = ALPHABET.indexOf(c); if (i < 0) return null; v = (v << 5) | i; n += 5; if (n >= 8) { n -= 8; r.push((v >>> n) & 255); } v &= 255; }
  return new Uint8Array(r);
}
/** 160 bits tirés au hasard, la taille conseillée par la RFC 4226 : 32 caractères à recopier. */
export const secretNeuf = () => base32(crypto.getRandomValues(new Uint8Array(20)));
export const compteurDe = (t = Date.now()) => Math.floor(t / 1000 / PAS);
/** Le code d'un compteur donné (RFC 4226). */
export async function code(secret, compteur, chiffres = CHIFFRES) {
  const cle = await crypto.subtle.importKey("raw", deBase32(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]), m = new DataView(new ArrayBuffer(8));
  m.setUint32(0, Math.floor(compteur / 2 ** 32)); m.setUint32(4, compteur % 2 ** 32);
  const h = new DataView(await crypto.subtle.sign("HMAC", cle, m.buffer)), i = h.getUint8(19) & 15;
  return String((h.getUint32(i) & 0x7fffffff) % 10 ** chiffres).padStart(chiffres, "0");
}
/** Cherche le code tapé à un pas près. Un code déjà utilisé, ou plus ancien, est refusé.
 *  @returns {Promise<{ok: boolean, compteur?: number, deja?: boolean}>} */
export async function verifier(secret, tape, { t = Date.now(), dernier = -1 } = {}) {
  const x = String(tape ?? "").replace(/\D/g, ""), c = compteurDe(t); let trouve = -1; if (x.length !== CHIFFRES) return { ok: false };
  for (const k of [c + 1, c, c - 1]) if (k >= 0 && (await code(secret, k)) === x) trouve = k;
  return trouve < 0 ? { ok: false } : trouve <= dernier ? { ok: false, deja: true } : { ok: true, compteur: trouve };
}
/** L'adresse que lit l'appli d'authentification. SHA-1, 6 chiffres et 30 secondes sont ses réglages d'usine : inutile de les écrire. */
export const adresse = (secret, nom = "Mon appli") => `otpauth://totp/${encodeURIComponent("Mon Cap")}:${encodeURIComponent(nom)}?secret=${secret}&issuer=${encodeURIComponent("Mon Cap")}`;
/** « ABCD EFGH … », plus facile à recopier. */
export const parQuatre = (s) => s.match(/.{1,4}/g).join(" ");
