import { FAQ, THEMES } from "../contenu/faq.js";
import { chercher } from "../services/assistant.js";
import { copier } from "../services/fichiers.js";
import { CONFIG } from "../config.js";
import { parcours } from "../etat.js";
import { h, ico, agir, bouton, rendre, dire, dateCourte, feuille, ouvrir } from "../ui.js";
import { pepite, parle } from "../pepite.js";

const S = { theme: null, q: "" };
export const riche = (t) => h(t).split(/\n\n+/).map((b) => { const L = b.split("\n"), li = L.filter((l) => l.startsWith("- ")); return li.length ? `${L.filter((l) => !l.startsWith("- ")).length ? `<p>${L.filter((l) => !l.startsWith("- ")).join("<br>")}</p>` : ""}<ul>${li.map((l) => `<li>${l.slice(2)}</li>`).join("")}</ul>` : `<p>${L.join("<br>")}</p>`; }).join("");
export const source = (f) => (f.source ? `<p class="source">Source : <a href="${h(f.source)}" target="_blank" rel="noopener">${h(new URL(f.source).hostname.replace("www.", ""))}</a>${f.verifie ? `, vérifié le ${dateCourte(f.verifie)}` : ""}</p>` : "");
// Sans épargne dans le parcours budget : on ne montre que ses thèmes, le reste s'ouvre à la demande.
const themes = () => (parcours() === "budget" && !S.tout ? THEMES.filter((t) => ["budget", "appli"].includes(t.id)) : THEMES);

export function aide() {
  const L = S.q.trim().length > 1 ? chercher(S.q, 12) : FAQ.filter((f) => (S.theme ? f.theme === S.theme : themes().some((t) => t.id === f.theme)));
  return `<section class="page-aide"><h1>Questions fréquentes</h1><label class="recherche">${ico("search", 20)}<input type="search" placeholder="Cherche un mot : loyer, PEA, impôt…" value="${h(S.q)}" data-i="faq-q" aria-label="Chercher dans les questions"></label>
  ${S.q.trim().length > 1 ? "" : `<div class="puces glisse">${[[null, "Tout"], ...themes().map((t) => [t.id, t.nom])].map(([v, t]) => `<button class="puce ${S.theme === v ? "on" : ""}" data-a="faq-theme" data-v="${v ?? ""}">${t}</button>`).join("")}${themes().length < THEMES.length ? `<button class="puce" data-a="faq-tout">${ico("plus", 16)}Plus de thèmes</button>` : ""}</div>`}
  <div class="faq">${L.map((f) => `<details data-k="${f.id}"><summary>${h(f.q)}${ico("chevron-down", 18)}</summary><div>${riche(f.r)}${source(f)}</div></details>`).join("") || `<div class="etat-vide petit">${pepite({ t: 90, humeur: "pense" })}<p class="doux">Rien trouvé pour « ${h(S.q)} ».</p></div>`}</div>
  <div class="titre-bloc"><h2>Pas trouvé ?</h2></div><div class="duo">${bouton("Demander à Pépite", "pepite", { icone: "message-circle" })}${bouton("Nous écrire", "contact", { cl: "creux", icone: "mail" })}</div></section>`;
}
const infos = () => `\n\n\n---\nAppli ${CONFIG.version}, parcours ${parcours() || "non choisi"}`;
const lien = (sujet) => `mailto:${CONFIG.mail}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(`Bonjour,\n\n${infos()}`)}`;
const contact = () => feuille("Nous écrire", `${parle("Choisis un sujet, ton appli de mail s’ouvre avec l’adresse déjà remplie.")}<div class="liste-liens">${[["circle-question-mark", "Une question"], ["bug", "Quelque chose ne marche pas"], ["lightbulb", "Une idée"], ["credit-card", "Mon abonnement"], ["shield-alert", "Contester une modération"]].map(([i, t]) => `<a class="btn creux large" href="${h(lien(`Mon Patrimoine : ${t.toLowerCase()}`))}" target="_blank" rel="noopener">${ico(i, 20)}<span>${t}</span></a>`).join("")}</div><button class="adresse" data-a="mail-copier">${ico("copy", 18)}<span>${CONFIG.mail}</span></button><p class="aide">${ico("info", 16)} Un assistant automatique répond aux questions courantes. S’il ne sait pas, une personne reprend. N’envoie jamais de mot de passe ni de numéro de carte.</p>`);
agir({
  "faq-q": (d, el) => { S.q = el.value.slice(0, 80); rendre(); }, "faq-theme": (d) => { S.theme = d.v || null; rendre(); }, "faq-tout": () => { S.tout = true; rendre(); },
  contact: () => ouvrir("contact", contact), "mail-copier": async () => dire((await copier(CONFIG.mail)) ? "Adresse copiée" : CONFIG.mail),
});
