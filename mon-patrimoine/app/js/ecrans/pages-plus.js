// Les pages ajoutées après coup, dans un seul endroit : main.js les réunit aux autres.
import { parcours } from "../etat.js";
import { nav } from "../ui.js";
import { mesAbos } from "./mes-abos.js";
import { mesRevenus } from "./rapporte.js";
import { mesRegles } from "./mes-regles.js";
import { arbre } from "./arbre.js";
import { rangement } from "./ranger-actif.js";
import { fiscalite, fiscalitePf } from "./fiscalite.js";
import { pageTardive } from "./tard.js";
import { lecture } from "./lecture.js";
import { annee } from "./annee.js";
import { recompenses } from "./recompenses.js";
import { mesChiffres } from "./mes-chiffres.js";
import { tonMois } from "./ton-mois.js"; import { tonPoint } from "./point.js";
import { totalMois } from "./total.js";
// À côté de la flèche : le nom de la page où elle ramène vraiment, quel que soit le chemin pris.
const NOMS = { mois: "Mon mois", bilan: "Mon bilan", patrimoine: "Patrimoine", dca: "Mon DCA", frais: "Mes frais", simuler: "Simuler", apprendre: "Apprendre", placer: "Placer", plus: "Plus", fiscalite: "Ma fiscalité", impots: "Mes impôts", rapporte: "Mes revenus", recompenses: "Mes récompenses", "mes-chiffres": "Mes chiffres", boussole: "La boussole", "mes-abos": "Mes abonnements", revoir: "Revoir mes charges" };
const dou = (nom) => () => NOMS[nav.pile.at(-1)?.page] || (typeof nom === "function" ? nom() : nom);
export const PAGES_PLUS = {
  "mes-abos": { vue: mesAbos, titre: dou("Mon mois") },
  arbre: { vue: arbre, titre: dou("Mon mois") },
  rangement: { vue: rangement, niveau: 2, titre: dou("Patrimoine") },
  fiscalite: { vue: fiscalite, niveau: 2, titre: dou("Patrimoine") },
  "fiscalite-pf": { vue: fiscalitePf, niveau: 2, titre: dou("Ma fiscalité") },
  impots: { vue: pageTardive("impots"), titre: dou(() => (parcours() === "patrimoine" ? "Patrimoine" : "Plus")) },
  boussole: { vue: pageTardive("boussole"), titre: dou("Mon bilan") },
  revoir: { vue: pageTardive("revoir"), titre: dou("Mon mois") },
  lecture: { vue: lecture, titre: () => "Lecture" },
  annee: { vue: annee, nu: true },
  "ton-mois": { vue: tonMois, nu: true },
  point: { vue: tonPoint, nu: true },
  recompenses: { vue: recompenses, titre: dou("Apprendre") },
  "mes-chiffres": { vue: mesChiffres, titre: dou("Mon bilan") },
  "total-mois": { vue: totalMois, niveau: 2, titre: dou("Patrimoine") },
  "mes-regles": { vue: mesRegles, titre: () => "Importer" },
  rapporte: { vue: mesRevenus, niveau: 2, titre: dou("Patrimoine") },
};
