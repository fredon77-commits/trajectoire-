// Avec ou sans IA : la personne choisit, d'un toucher (ecrans/bascule.js). Sans IA, aucun écran n'en parle, aucun modèle ne se charge et rien ne part vers une IA.
// Ce qui était réglé (l'accord, les conversations, la présence de Pépite) dort : il revient tel quel quand on la remet. Le reste du site ne change pas, les calculs non plus.
import { E } from "./etat.js";
export const sansIA = () => E.reglages?.sansIA === true;
/** Le bon texte pour chaque façon de faire. */
export const selon = (avec, sans = "") => (sansIA() ? sans : avec);
/** Les gestes qui mènent à une IA. Sans elle, ui.js les arrête, d'où qu'ils viennent. */
export const AVEC_IA = new Set(["pepite", "loupe-guide", "chat-idee", "baguette", "ia-prompt", "ia-vite", "ia-connecter", "mon-ia", "of-tout", "of-lancer", "of-chercher", "of-message", "of-aide", "de-ia", "sim-taux", "bs-chercher", "fr-moyennes", "lecture", "livre-ouvrir", "pep-raconter"]);
