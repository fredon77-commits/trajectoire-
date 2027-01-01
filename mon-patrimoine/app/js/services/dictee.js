// Dicter à Pépite : on touche le micro, on parle, le texte s'écrit dans le champ au fur et à mesure. On se tait : il part tout seul.
// Mon Cap ne reçoit jamais le son, seulement le texte compris. L'écoute vient du téléphone (sa fenêtre à lui) ou de la page qui héberge le site (globalThis.dicteeDuSite). Ni l'un ni l'autre, pas de bouton : le clavier a souvent son propre micro.
import { CONFIG } from "../config.js";
import { greffon } from "./natif.js";
import { sansIA } from "../sans-ia.js";

const D = () => (CONFIG.dictee ? globalThis.fausseDictee || greffon("Dictee") || globalThis.dicteeDuSite : null); // fausseDictee : posée par les essais seulement
let ici = false, ouverte = false;
/** Regarde une fois si cet appareil sait écouter. */
export async function preparer() { try { ici = !!(await D()?.possible())?.oui; } catch { ici = false; } return ici; }
export const possible = () => ici && CONFIG.dictee && !sansIA();
/** L'écoute est en cours. Sur un téléphone, sa fenêtre est à l'écran : l'appli passe derrière sans que la personne soit partie. */
export const enCours = () => ouverte;
/** Sur le site, rien ne dit que ça écoute : c'est le bouton qui le montre, et un second toucher termine. */
export const visible = () => ouverte && !!D()?.arreter;
export const arreter = () => { try { D()?.arreter?.(); } catch { /* déjà finie */ } };
/** suivre : reçoit le texte pendant qu'on parle, quand l'appareil sait le donner. Rend { texte, fini } : texte vide si la personne a renoncé ou si rien n'a été entendu ; fini, elle a terminé d'elle-même. */
export async function dicter(suivre = () => {}) {
  const rien = { texte: "", fini: false }, net = (t) => String(t ?? "").trim().slice(0, 1000); if (ouverte || !possible()) return rien; ouverte = true;
  try { const r = await (D().arreter ? D().ecouter((t) => suivre(net(t))) : D().ecouter()); return { texte: net(r?.texte), fini: r?.fini !== false }; } catch { return rien; } finally { if (D()?.arreter) ouverte = false; else setTimeout(() => { ouverte = false; }, 400); } // téléphone : le retour dans l'appli arrive juste après la réponse
}
