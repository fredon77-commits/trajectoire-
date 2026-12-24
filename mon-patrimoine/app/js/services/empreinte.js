// L'empreinte (ou le visage, si le téléphone le juge assez sûr). Elle passe par le greffon Android « Protection » de Mon Cap, écrit dans android/.
// Sans lui (navigateur, ancienne version), tout répond « absent » et l'appli ne propose rien : aucun bouton qui ne marcherait pas.
import { greffon, natif } from "./natif.js";
const P = () => (natif() && globalThis.Capacitor?.isPluginAvailable?.("Protection") !== false ? greffon("Protection") : null);
let su = { etat: "absent" };
/** « pret », « aucune » (le téléphone sait faire, mais aucune empreinte n'est enregistrée) ou « absent ». Le dernier état connu, sans attendre. */
export const etat = () => su.etat;
export async function regarder() { try { su = { etat: (await P()?.etat())?.etat || "absent" }; } catch { su = { etat: "absent" }; } return su.etat; }
const raison = (e) => ({ ok: false, raison: ["annule", "changee", "bloquee"].includes(e?.code) ? e.code : "absent" });
/** Confie la clé au coffre d'Android : elle n'en ressort qu'avec le doigt ou le visage de la personne. */
export async function confier(secret) { try { await P().confier({ secret }); return { ok: true }; } catch (e) { return raison(e); } }
/** @returns {Promise<{ok: boolean, secret?: string, raison?: "annule"|"changee"|"bloquee"|"absent"}>} changee : les empreintes du téléphone ne sont plus les mêmes. */
export async function demander() { try { const { secret } = await P().demander(); return secret ? { ok: true, secret } : { ok: false, raison: "absent" }; } catch (e) { return raison(e); } }
export async function oublier() { try { await P()?.oublier(); } catch { /* rien à oublier */ } }
/** Masque l'appli dans la liste des applis récentes d'Android, où elle serait lisible sans mot de passe. */
export async function voiler(oui) { try { await P()?.voiler({ oui }); } catch { /* version sans greffon */ } }
/** Les essais ratés, écrits aussitôt par Android : la mémoire de la page, elle, attend quelques secondes, et couper l'appli les ferait oublier. */
export async function noter(texte) { try { await P()?.noter({ texte }); } catch { /* version sans greffon */ } }
export async function relire() { try { return (await P()?.relire())?.texte || ""; } catch { return ""; } }
