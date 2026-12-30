// Plus d'épargne que ce que les comptes peuvent donner : le même texte à l'écran et chez Pépite.
import { eur as ecrire } from "../ui.js";
import { leJour } from "../calculs/budget.js";
const eur = (c) => ecrire(c, { clair: true });
/** « 482 € de plus que conseillé » : le même texte à l'écran et chez Pépite. b : bilanDe(m). "" quand tout va bien. */
export const motDuTrop = (b) => (b?.trop > 0 ? `C’est ${eur(b.trop)} de plus que conseillé : ton compte passerait sous ${b.matelas ? `ton matelas de ${eur(b.matelas)}` : "zéro"}. Tu peux en reprendre une partie.` : "");
/** Ce qui se dit au moment où elle note une somme : trop, ou trop tôt. "" : tout va bien. */
export const motDuMis = (b) => motDuTrop(b) || (b?.tot && b.paye?.jour ? `C’est un peu tôt : avant « ${b.paye.nom} », ${leJour(b.paye.jour)}, ton compte passerait sous ${b.matelas ? `ton matelas de ${eur(b.matelas)}` : "zéro"}.` : "");
