import { E, maj, vraies, enDemo, auj } from "../etat.js";
import { h, ico, agir, bouton, rendre, aller, vibrer, secouer, jourLocal } from "../ui.js";
import { pepite } from "../pepite.js";
import { CONDITIONS, RISQUE } from "../contenu/risque.js";
import { legal } from "./legal.js";
import { accueilUtile, accueilProteger } from "./connexion.js";

// L'accord sur les conditions : demandé avant la première utilisation, jamais coché d'avance, redemandé quand le texte change.
const V = { oui: false, proteger: false };
export const accorde = () => vraies().accord?.version === CONDITIONS.version;
/** La page d'accord passe avant tout le reste, juste après la visite d'accueil. */
export const aDemander = () => (E.intro && !accorde()) || V.proteger;
/** Une ligne pour la page Plus : quelle version a été acceptée, et quand. */
export const ligneAccord = () => { const a = vraies().accord; return a ? `Conditions version ${h(a.version)} acceptées le ${jourLocal(a.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.` : ""; };
const POINTS = [
  ["target", "C’est toi qui décides", RISQUE],
  ["info", "Des repères, pas un conseil personnalisé", "Mon Cap n’est ni une banque, ni un conseiller en investissements financiers, ni un conseiller fiscal."],
  ["sparkles", "Pépite est un programme", "Elle peut se tromper. Vérifie avant une décision importante."],
];
export function accord() {
  if (V.proteger) return accueilProteger(finir);
  const neuf = !vraies().accord;
  return `<section class="intro cgu" data-k="accord"><div class="cg-haut">${pepite({ t: 84, humeur: "content" })}<h1>${neuf ? "On se met d’accord ?" : "Nos conditions ont changé"}</h1>${!neuf && CONDITIONS.change ? `<p class="doux">${h(CONDITIONS.change)}</p>` : ""}</div>
  <div class="carte cg-points">${POINTS.map(([i, t, x]) => `<div>${ico(i, 22)}<p><b>${t}</b>${x}</p></div>`).join("")}</div>
  <div class="cg-textes">${legal("conditions", "Lire les conditions générales")}${legal("confidentialite", "Lire la page Confidentialité")}</div>
  <button type="button" class="carte cg-case ${V.oui ? "ok" : ""}" role="checkbox" aria-checked="${V.oui}" data-a="accord-case"><span class="case">${ico("check", 20)}</span><span>J’ai lu les conditions générales d’utilisation et de vente, et je les accepte.</span></button>
  ${bouton("Accepter et continuer", "accord-ok", { off: !V.oui, cl: V.oui ? "plein" : "creux" })}</section>`;
}
function finir() { V.proteger = V.oui = false; if (E.parcours) return rendre(); aller("choix", {}, { racine: true }); }
agir({
  "accord-case": () => { V.oui = !V.oui; vibrer(); rendre(); },
  "accord-ok": () => {
    if (!V.oui) return secouer(document.querySelector(".cg-case"));
    const premier = !vraies().accord; maj(() => { vraies().accord = { version: CONDITIONS.version, date: auj() }; });
    if (premier && !E.parcours && !enDemo() && accueilUtile()) { V.proteger = true; return rendre(); }
    finir();
  },
});
