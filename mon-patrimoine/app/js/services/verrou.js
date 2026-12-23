// Le code à 4 chiffres. Il protège des regards, pas d'un voleur équipé : 4 chiffres se devinent avec un ordinateur.
// Rangé à part des données : jamais en clair, jamais dans une sauvegarde.
const CLE = "mon-patrimoine:verrou", TOURS = 150000;
export const ESSAIS = 5, PAUSES = [30, 60, 300, 900, 3600]; // secondes d'attente, à partir du cinquième code faux
const lire = () => { try { return JSON.parse(globalThis.localStorage.getItem(CLE)); } catch { return null; } };
const ecrire = (v) => { try { globalThis.localStorage.setItem(CLE, JSON.stringify(v)); return true; } catch { return false; } };
const hexa = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""), octets = (s) => new Uint8Array(s.match(/../g).map((x) => parseInt(x, 16)));
async function hacher(code, sel, tours) {
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), "PBKDF2", false, ["deriveBits"]);
  return hexa(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: octets(sel), iterations: tours }, cle, 256));
}
export const possible = () => !!globalThis.crypto?.subtle;
export const valable = (code) => /^\d{4}$/.test(code);
export const actif = () => !!lire()?.hache;
export const retirer = () => { try { globalThis.localStorage.removeItem(CLE); } catch { /* rien à retirer */ } };
/** Enregistre un nouveau code. Rend false si le téléphone n'a pas pu l'écrire : mieux vaut pas de verrou qu'un faux. */
export async function poser(code) {
  if (!possible() || !valable(code)) return false;
  const sel = hexa(crypto.getRandomValues(new Uint8Array(16)));
  return ecrire({ sel, hache: await hacher(code, sel, TOURS), tours: TOURS, essais: 0, jusqua: 0 }) && actif();
}
/** Temps restant avant le prochain essai, en millisecondes. Une horloge reculée ne rallonge pas l'attente. */
export function attente(t = Date.now()) {
  const v = lire(); if (!v?.jusqua || v.jusqua <= t) return 0;
  if (v.jusqua - t > v.pause) { ecrire({ ...v, jusqua: t + v.pause }); return v.pause; }
  return v.jusqua - t;
}
/** @returns {Promise<{ok: boolean, attente?: number, reste?: number}>} */
export async function verifier(code, t = Date.now()) {
  const v = lire(); if (!v?.hache) return { ok: true };
  const a = attente(t); if (a) return { ok: false, attente: a, reste: 0 };
  const n = (v.essais || 0) + 1, pause = n < ESSAIS ? 0 : PAUSES[Math.min(n - ESSAIS, PAUSES.length - 1)] * 1000;
  // L'essai est compté avant le calcul : fermer l'appli au bon moment n'en offre pas un de plus.
  ecrire({ ...v, essais: n, pause, jusqua: pause ? t + pause : 0 });
  if (valable(code) && (await hacher(code, v.sel, v.tours)) === v.hache) { ecrire({ ...v, essais: 0, pause: 0, jusqua: 0 }); return { ok: true }; }
  return { ok: false, attente: pause, reste: Math.max(0, ESSAIS - n) };
}
