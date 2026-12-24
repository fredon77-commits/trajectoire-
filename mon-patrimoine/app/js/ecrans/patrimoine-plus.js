// Ce que la page Patrimoine montre en plus, juste après « Où est l'argent ». Une seule ligne à brancher là-bas.
import { carteParts } from "./ma-repartition.js";
import { carteFrais } from "./mes-frais.js";
import { carteRapporte } from "./rapporte.js";
export const patrimoinePlus = () => carteParts() + carteRapporte() + carteFrais();
