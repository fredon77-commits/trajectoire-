// « Mes connexions », dans la page Claude de son propriétaire : tout ce qui remplit le site à sa place, et où ça en est. Une seule page, sans rien de caché.
// Chaque ligne vient de sources (services/cours.js) : une connexion de plus s'y ajoute toute seule.
import { h, ico, agir, aller, bouton, pastille } from "../../app/js/ui.js";
import { enDemo } from "../../app/js/etat.js";
import { sources } from "../../app/js/services/cours.js";
import { ailleurs } from "../../app/js/services/ailleurs.js";
import * as IA from "../../app/js/services/ia.js";
import { PAGES_PLUS } from "../../app/js/ecrans/pages-plus.js";
import { sansIA, selon } from "../../app/js/sans-ia.js";

const ligne = (i, teinte, nom, dit, a, on, d = "") => `<button class="rang" data-k="cx-${a}${d ? "-" + i : ""}" data-a="${a}" ${d}>${pastille(i, teinte, 40)}<span><b>${h(nom)}</b><small${on ? ' class="cx-on"' : ""}>${on ? ico("circle-check", 15) : ""}${h(dit)}</small></span>${ico("chevron-right", 18)}</button>`;
/** Ce qui est branché : la lecture des comptes d'abord, puis l'IA, puis le reste. */
const branchees = () => {
  const L = sources.filter((x) => ["partage", "cours"].includes(x.id) || x.haut).filter((x) => !x.carte?.()).map((x) => ({ x, dit: x.detail() })).filter((y) => y.dit !== null), rang = ({ x, dit }) => ligne(x.icone, x.haut ? 2 : 3, x.titre?.() || x.nom, dit, x.action, x.relie ? x.relie() : false);
  return `${L.filter((y) => y.x.haut).map(rang).join("")}${IA.possible() ? ligne("sparkles", 7, IA.accordee() ? `${IA.nom()} connecté` : "Mon IA", IA.accordee() ? "Elle remplit le site avec la baguette, et répond à tes questions" : "Pas encore connectée", "ia-connecter", IA.accordee()) : ""}${L.filter((y) => !y.x.haut).map(rang).join("")}`;
};
export function vue() {
  if (enDemo()) return `<section class="page-cx"><h1>Mes connexions</h1><p class="doux">Quitte la démo pour voir ce qui est relié à tes vrais chiffres.</p></section>`;
  const haut = sources.find((x) => x.haut && x.detail() !== null);
  return `<section class="page-cx"><h1>Mes connexions</h1><p class="doux">Tout ce qui remplit Mon Cap à ta place.</p>${sources.map((x) => x.carte?.() || "").join("")}${((L) => (L ? `<div class="carte rangs">${L}</div>` : ""))(branchees())}
  <div class="titre-bloc"><h2>Ajouter un compte</h2></div>
  <div class="carte rangs">${haut ? ligne("landmark", 2, "Une banque, un courtier, un contrat", `Relie-le chez ${haut.nom} : il arrive ici à la lecture suivante`, haut.action, false, 'data-o="autre"') : ""}${ligne("file-up", 5, selon("Avec un relevé ou une capture", "Avec un relevé"), selon("Pour tout ce qui ne se relie pas : un PDF, une photo, un tableau", "Pour tout ce qui ne se relie pas : un PDF ou un tableau"), "importer", false, 'data-v="portefeuille"')}${sansIA() ? "" : ligne("wand-sparkles", 4, "Avec mon IA", "Elle retrouve tes placements, tu vérifies", "ia-prompt", false, 'data-v="patrimoine"')}</div></section>`;
}
export function brancherConnexions() {
  if (PAGES_PLUS.connexions) return; PAGES_PLUS.connexions = { vue, titre: () => "Mes connexions" };
  agir({ connexions: () => aller("connexions") }); ailleurs.connexions = (rang) => rang("plug", 2, "Mes connexions", sources.filter((x) => x.haut && x.detail() !== null).map((x) => x.titre?.() || x.nom).join(", ") || "Ce qui remplit le site à ta place", "connexions");
}
