// Dicter à Pépite : on touche le micro, l'appareil écoute, on parle, le texte arrive dans le champ. La personne le relit, puis elle l'envoie.
// Mon Cap ne reçoit jamais le son, seulement le texte compris. L'écoute vient du téléphone (sa fenêtre à lui) ou de la page qui héberge le site (globalThis.dicteeDuSite). Ni l'un ni l'autre, pas de bouton : le clavier a souvent son propre micro.
import { CONFIG } from "../config.js";
import { greffon } from "./natif.js";

const D = () => (CONFIG.dictee ? globalThis.fausseDictee || greffon("Dictee") || globalThis.dicteeDuSite : null); // fausseDictee : posée par les essais seulement
let ici = false, ouverte = false;
/** Regarde une fois si cet appareil sait écouter. */
export async function preparer() { try { ici = !!(await D()?.possible())?.oui; } catch { ici = false; } return ici; }
export const possible = () => ici && CONFIG.dictee;
/** L'écoute est en cours. Sur un téléphone, sa fenêtre est à l'écran : l'appli passe derrière sans que la personne soit partie. */
export const enCours = () => ouverte;
/** Sur le site, rien ne dit que ça écoute : c'est le bouton qui le montre, et un second toucher termine. */
export const visible = () => ouverte && !!D()?.arreter;
export const arreter = () => { try { D()?.arreter?.(); } catch { /* déjà finie */ } };
/** Rend ce qui a été compris, ou "" si la personne a renoncé ou si rien n'a été entendu. */
export async function dicter() {
  if (ouverte || !possible()) return ""; ouverte = true;
  try { return String((await D().ecouter())?.texte ?? "").trim().slice(0, 1000); } catch { return ""; } finally { if (D()?.arreter) ouverte = false; else setTimeout(() => { ouverte = false; }, 400); } // téléphone : le retour dans l'appli arrive juste après la réponse
}
