// ChatGPT, Gemini, Mistral… : elles ne se branchent pas à la page. Un toucher copie le message et ouvre la leur ; la personne colle, puis rapporte la réponse.
// L'IA choisie est retenue sur cet appareil (E.reglages.iaAutre). Rien de personnel n'est mis dans l'adresse du lien : le message voyage par le presse-papiers, et c'est la personne qui le colle.
//   lien(id, d, corps, cl) : un vrai lien, qui s'ouvre hors du site et copie dans le même geste (action « ia-ouvrir », chez l'écran qui l'affiche).
import { E, maj } from "../etat.js";
import { h, ico, agir, data, rendre, vibrer } from "../ui.js";

export const AUTRES = [
  { id: "chatgpt", nom: "ChatGPT", url: "https://chatgpt.com/" }, { id: "gemini", nom: "Gemini", url: "https://gemini.google.com/" }, { id: "mistral", nom: "Mistral", url: "https://chat.mistral.ai/" },
  { id: "copilot", nom: "Copilot", url: "https://copilot.microsoft.com/" }, { id: "perplexity", nom: "Perplexity", url: "https://www.perplexity.ai/" }, { id: "claude", nom: "Claude", url: "https://claude.ai/new" },
];
export const autreIA = (id = E.reglages.iaAutre) => AUTRES.find((x) => x.id === id) || null;
export const retenirIA = (id) => { if (autreIA(id) && E.reglages.iaAutre !== id) maj(() => { E.reglages.iaAutre = id; }); };
export const lien = (x, action, corps, cl) => `<a class="${cl}" data-k="${action}-${x.id}" href="${x.url}" target="_blank" rel="noopener noreferrer"${data({ a: action, v: x.id })}>${corps}</a>`;
/** Une puce par IA. ouvre : elle s'ouvre tout de suite, avec le message copié ; sinon elle est seulement retenue. */
export const pucesIA = (action, { ouvre = true, sauf = "" } = {}) => `<div class="puces ia-lui" role="group" aria-label="Quelle IA ?">${AUTRES.filter((x) => x.id !== sauf).map((x) => (ouvre ? lien(x, action, `${h(x.nom)}${ico("arrow-up-right", 16)}`, "puce") : `<button class="puce ${autreIA()?.id === x.id ? "on" : ""}" aria-pressed="${autreIA()?.id === x.id}" data-k="${action}-${x.id}" data-a="${action}" data-v="${x.id}">${h(x.nom)}</button>`)).join("")}</div>`;
/** Ce qu'il reste à faire là-bas, puis ici. */
export const troisGestes = (nom, retour, joindre = false) => `<ol class="ia-gestes"><li>Dans ${h(nom)}, reste appuyé dans la case et touche « Coller ».${joindre ? " Tu peux y joindre un relevé ou une capture." : ""}</li><li>Envoie, puis copie sa réponse.</li>${retour ? `<li>${retour}</li>` : ""}</ol>`;
agir({
  "ia-mienne": (d) => { vibrer(8); if (autreIA()?.id === d.v) maj(() => { E.reglages.iaAutre = null; }); else retenirIA(d.v); }, "ia-changer": () => { vibrer(8); maj(() => { E.reglages.iaAutre = null; }); rendre(); },
});
