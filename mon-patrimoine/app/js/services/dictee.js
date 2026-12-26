// Dicter à Pépite : on touche le micro, la fenêtre d'écoute du téléphone s'ouvre, on parle, le texte arrive dans le champ. La personne le relit, puis elle l'envoie.
// Mon Cap n'ouvre jamais le micro lui-même : aucune autorisation à donner, aucun son reçu. Pas de fenêtre d'écoute sur cet appareil, pas de bouton : le clavier a souvent son propre micro.
import { CONFIG } from "../config.js";
import { greffon } from "./natif.js";

const D = () => (CONFIG.dictee ? globalThis.fausseDictee || greffon("Dictee") : null); // fausseDictee : posée par les essais seulement
let ici = false, ouverte = false;
/** Regarde une fois si cet appareil sait écouter. */
export async function preparer() { try { ici = !!(await D()?.possible())?.oui; } catch { ici = false; } return ici; }
export const possible = () => ici && CONFIG.dictee;
/** La fenêtre d'écoute est à l'écran : l'appli passe derrière sans que la personne soit partie. */
export const enCours = () => ouverte;
/** Rend ce qui a été compris, ou "" si la personne a renoncé ou si rien n'a été entendu. */
export async function dicter() {
  if (ouverte || !possible()) return ""; ouverte = true;
  try { return String((await D().ecouter())?.texte ?? "").trim().slice(0, 1000); } catch { return ""; } finally { setTimeout(() => { ouverte = false; }, 400); } // le retour dans l'appli arrive juste après la réponse
}
