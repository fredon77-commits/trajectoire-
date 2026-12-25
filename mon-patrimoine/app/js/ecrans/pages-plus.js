// Les pages ajoutées après coup, dans un seul endroit : main.js les réunit aux autres.
import { mesAbos } from "./mes-abos.js";
import { mesFrais } from "./mes-frais.js";
import { mesRevenus } from "./rapporte.js";
import { maRepartition } from "./ma-repartition.js";
import { starflit } from "./starflit.js";
import { mesRegles } from "./mes-regles.js";
export const PAGES_PLUS = {
  "mes-abos": { vue: mesAbos, titre: () => "Mon mois" },
  starflit: { vue: starflit, titre: () => "Pépite" },
  "mes-regles": { vue: mesRegles, titre: () => "Importer" },
  rapporte: { vue: mesRevenus, niveau: 2, titre: () => "Patrimoine" },
  "ma-repartition": { vue: maRepartition, niveau: 2, titre: () => "Patrimoine" },
  "mes-frais": { vue: mesFrais, niveau: 2, titre: () => "Patrimoine" },
};
