// Les pages qu'on n'ouvre pas en premier : elles arrivent après le premier écran (services/moteur.js, chargerTard), pour que le site s'ouvre vite.
export { impots, carteImpots, rappelImpot } from "./impots.js";
export { boussole, carteBoussole, detailPrix } from "./inflation.js";
export { revoir, carteRevoir, lienRevoir, aRevoir } from "./revoir.js";
// Simuler ne sert qu’au parcours Patrimoine : un débutant n’a pas à l’attendre.
export { simuler } from "./simuler.js";
// La loupe : 50 Ko de réponses toutes prêtes, qui ne servent qu’une fois la page ouverte.
export { recherche } from "./recherche.js";
// Ce que l’argent rapporte, et la part de chacun : sous le total du patrimoine.
export { mesRevenus, carteRapporte, carteDividendes } from "./rapporte.js";
export { aChacun } from "./a-chacun.js";
// L’historique : où en étaient le total, un portefeuille, un placement, à chaque date connue.
export { historique, carteHisto } from "./historique.js";
// Ce qui a été viré le mois d’avant, à refaire d’un toucher, l’argent reçu, et celui repris sur son épargne.
export { commeAvant, carteFixes, ligneARefaire } from "./comme-avant.js";
// De la fin de mois annoncée le premier jour à celle d’aujourd’hui.
export { ligneEcart, porteEcart } from "./ecart.js";
// Vérifier : le scan, ouvert d’un toucher.
export { scan } from "./scan.js";
// L’épreuve des deux paliers Expert.
import "./epreuve.js";
// Plusieurs placements écrits à la suite, sur un seul écran.
import "./grille.js";
// Un portefeuille du DCA, ouvert d’un toucher.
import "./dca-pf.js";
// Geler un montant du DCA, et dire pour combien de temps une charge est payée.
import "./dca-gel.js";
export { pilulePaye, blocPaye, ditAvance, lienPaye } from "./payee.js";
// À son compte : la part de l’Urssaf et de l’impôt sur ce qu’on encaisse.
export { lienGarder } from "./garder.js";
