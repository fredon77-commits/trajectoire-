// Les pages ajoutées après coup, dans un seul endroit : main.js les réunit aux autres.
import { mesAbos } from "./mes-abos.js";
import { mesRevenus } from "./rapporte.js";
import { starflit } from "./starflit.js";
import { mesRegles } from "./mes-regles.js";
import { arbre } from "./arbre.js";
import { rangement } from "./ranger-actif.js";
export const PAGES_PLUS = {
  "mes-abos": { vue: mesAbos, titre: () => "Mon mois" },
  arbre: { vue: arbre, titre: () => "Mon mois" },
  rangement: { vue: rangement, niveau: 2, titre: () => "Patrimoine" },
  starflit: { vue: starflit, titre: () => "Pépite" },
  "mes-regles": { vue: mesRegles, titre: () => "Importer" },
  rapporte: { vue: mesRevenus, niveau: 2, titre: () => "Patrimoine" },
};
