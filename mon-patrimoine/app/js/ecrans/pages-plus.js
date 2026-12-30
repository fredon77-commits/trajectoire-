// Les pages ajoutées après coup, dans un seul endroit : main.js les réunit aux autres.
import { parcours } from "../etat.js";
import { mesAbos } from "./mes-abos.js";
import { mesRevenus } from "./rapporte.js";
import { starflit } from "./starflit.js";
import { mesRegles } from "./mes-regles.js";
import { arbre } from "./arbre.js";
import { rangement } from "./ranger-actif.js";
import { fiscalite, fiscalitePf } from "./fiscalite.js";
import { impots } from "./impots.js";
import { lecture } from "./lecture.js";
export const PAGES_PLUS = {
  "mes-abos": { vue: mesAbos, titre: () => "Mon mois" },
  arbre: { vue: arbre, titre: () => "Mon mois" },
  rangement: { vue: rangement, niveau: 2, titre: () => "Patrimoine" },
  fiscalite: { vue: fiscalite, niveau: 2, titre: () => "Patrimoine" },
  "fiscalite-pf": { vue: fiscalitePf, niveau: 2, titre: () => "Ma fiscalité" },
  impots: { vue: impots, titre: () => (parcours() === "patrimoine" ? "Patrimoine" : "Plus") },
  lecture: { vue: lecture, titre: () => "Lecture" },
  starflit: { vue: starflit, titre: () => "Pépite" },
  "mes-regles": { vue: mesRegles, titre: () => "Importer" },
  rapporte: { vue: mesRevenus, niveau: 2, titre: () => "Patrimoine" },
};
