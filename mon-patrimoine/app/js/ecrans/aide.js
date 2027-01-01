import { moteur, fiches } from "../services/moteur.js"; import { nu } from "../pepite/mots.js";
import { copier } from "../services/fichiers.js";
import { CONFIG } from "../config.js";
import { parcours } from "../etat.js";
import { h, ico, agir, bouton, rendre, dire, dateCourte, feuille, ouvrir } from "../ui.js";
import { pepite, parle } from "../pepite.js"; import { sansIA, selon } from "../sans-ia.js";

const S = { theme: null, q: "" };
export const riche = (t) => h(t).split(/\n\n+/).map((b) => { const L = b.split("\n"), li = L.filter((l) => l.startsWith("- ")); return li.length ? `${L.filter((l) => !l.startsWith("- ")).length ? `<p>${L.filter((l) => !l.startsWith("- ")).join("<br>")}</p>` : ""}<ul>${li.map((l) => `<li>${l.slice(2)}</li>`).join("")}</ul>` : `<p>${L.join("<br>")}</p>`; }).join("");
export const source = (f) => (f.source ? `<p class="source">Source : <a href="${h(f.source)}" target="_blank" rel="noopener">${h(new URL(f.source).hostname.replace("www.", ""))}</a>${f.verifie ? `, vérifié le ${dateCourte(f.verifie)}` : ""}</p>` : "");
// Un appui compose le numéro : dans un moment très dur, rien d'autre à chercher.
export const appeler3114 = () => `<a class="btn plein large" href="tel:3114">${ico("phone", 20)}<span>Appeler le 3114</span></a>`;
// Les numéros qui vont avec une réponse grave : `secours` vaut "violence", "enfant", "danger", ou rien pour le 3114.
const appel = (n, texte, cl = "creux") => `<a class="btn ${cl} large" href="tel:${n.replace(/ /g, "")}">${ico("phone", 20)}<span>${texte}</span></a>`;
const ecrire114 = () => `<a class="btn creux large" href="sms:114">${ico("message-circle", 20)}<span>Écrire au 114</span></a>`;
export const numeros = (m) => (m?.secours === "enfant" ? `${appel("119", "Appeler le 119", "plein")}${appel("17", "Danger : appeler le 17")}${ecrire114()}` : m?.secours === "violence" ? `<a class="btn plein large" href="tel:3919">${ico("phone", 20)}<span>Appeler le 3919</span></a><a class="btn creux large" href="tel:17">${ico("phone", 20)}<span>Danger : appeler le 17</span></a><a class="btn creux large" href="sms:114">${ico("message-circle", 20)}<span>Écrire au 114</span></a>` : m?.secours === "danger" ? `<a class="btn plein large" href="tel:112">${ico("phone", 20)}<span>Urgence : appeler le 112</span></a><a class="btn creux large" href="sms:114">${ico("message-circle", 20)}<span>Écrire au 114</span></a>${appeler3114()}` : appeler3114());
// Sous chaque refus : une porte discrète, sans supposer que ça va mal. Elle rattrape ce que Pépite n'a pas vu.
export const besoinDeParler = () => `<span class="bot-pied"><button data-a="parler">${ico("phone", 16)} Besoin de parler à quelqu’un ?</button></span>`;
const ECOUTE = [["3114", "Tu vas mal, ou tu penses à mourir", "Jour et nuit, gratuit, confidentiel."], ["119", "Tu as moins de 18 ans, ou un enfant est en danger", "Jour et nuit, gratuit."], ["3919", "Une femme subit des violences", "Jour et nuit, gratuit et anonyme."], ["116 006", "Tu es victime, quelle que soit l’histoire", "Tous les jours, de 9 h à 20 h, gratuit."], ["17", "Tu es en danger maintenant", "La police ou la gendarmerie."], ["15", "Une urgence de santé", "Le 112 marche aussi, partout en Europe."]];
const parler = () => feuille("Parler à quelqu’un", `<p>Ces numéros sont faits pour ça. Tu peux appeler même si tu hésites.</p><div class="liste-liens ecoute">${ECOUTE.map(([n, quand, detail]) => `<div><b>${quand}</b><p class="doux">${detail}</p>${appel(n, `Appeler le ${n}`)}</div>`).join("")}<div><b>Tu ne peux pas parler</b><p class="doux">Un SMS au 114 prévient les secours sans bruit.</p>${ecrire114()}</div></div>`);
// Le parcours budget ne montre que ses propres questions.
const permises = () => { const F = fiches(rendre); return F ? F.FAQ.filter((f) => F.visible(f, parcours(), sansIA())) : []; };
const themes = () => (fiches()?.THEMES || []).filter((t) => permises().some((f) => f.theme === t.id));

// Avant de choisir un thème : quelques questions pour commencer, pas les centaines d'un coup.
const DEBUT = ["commencer-appli", "baguette-magique", "reste-fin-de-mois", "charge-ou-depense", "ou-sont-mes-donnees", "corriger-depense", "epargne-de-secours", "calcul-patrimoine", "actualiser-prix", "tranches-impot"];
// Le temps que la vraie recherche arrive : les questions qui contiennent tous les mots tapés.
const parMots = (q) => { const M = nu(q).split(" ").filter((m) => m.length > 2); return M.length ? permises().filter((f) => M.every((m) => nu(f.q).includes(m))).slice(0, 12) : []; };
export function aide() {
  const th = themes().some((t) => t.id === S.theme) ? S.theme : null, q = S.q.trim().length > 1, X = q ? moteur(rendre) : null, L = q ? (X ? X.chercher(S.q, 12, undefined, true) : parMots(S.q)) : th ? permises().filter((f) => f.theme === th) : DEBUT.map((i) => permises().find((f) => f.id === i)).filter(Boolean).slice(0, 8);
  const loin = q && X?.ailleurs(S.q);
  return `<section class="page-aide"><h1>Questions fréquentes</h1><label class="recherche">${ico("search", 20)}<input type="search" placeholder="Cherche un mot : ${parcours() === "budget" ? "loyer, courses, découvert" : "loyer, PEA, impôt"}…" value="${h(S.q)}" data-i="faq-q" aria-label="Chercher dans les questions"></label>
  ${S.q.trim().length > 1 ? "" : `<div class="puces glisse">${[[null, "Pour commencer"], ...themes().map((t) => [t.id, t.nom])].map(([v, t]) => `<button class="puce ${th === v ? "on" : ""}" data-a="faq-theme" data-v="${v ?? ""}">${t}</button>`).join("")}</div>`}
  ${loin ? `<div class="carte constat">${ico("signpost", 22)}<div><b>Ce sujet n’est pas dans ton parcours</b><p>Le tien s’occupe du budget du quotidien.</p>${bouton("Voir les autres parcours", "aller", { cl: "creux", d: { v: "choix" }, large: false })}</div></div>` : ""}<div class="faq">${L.map((f) => `<details data-k="${f.id}"><summary>${h(f.q)}${ico("chevron-down", 18)}</summary><div>${riche(fiches().texteDe(f, parcours(), sansIA()))}${source(f)}</div></details>`).join("") || (loin ? "" : !fiches() ? `<p class="aide attente" role="status">${ico("loader-circle", 18)} Les réponses arrivent…</p>` : `<div class="etat-vide petit">${pepite({ t: 90, humeur: "pense" })}<p class="doux">Rien trouvé pour « ${h(S.q)} ». Essaie un seul mot${selon(", ou laisse Pépite te guider")}.</p></div>`)}</div>
  <div class="titre-bloc"><h2>Pas trouvé ?</h2></div><div class="${selon("duo", "seul")}">${selon(bouton("Me laisser guider", "pepite", { icone: "signpost" }))}${bouton("Nous écrire", "contact", { cl: "creux", icone: "mail" })}</div></section>`;
}
const infos = () => `\n\n\n---\nAppli ${CONFIG.version}, parcours ${parcours() || "non choisi"}`;
const lien = (sujet) => `mailto:${CONFIG.mail}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(`Bonjour,\n\n${infos()}`)}`;
/** Un mail prêt à partir, avec la question que Pépite n’a pas su traiter. Rien ne part sans la personne : son appli de mail s’ouvre, elle relit et envoie. */
export const support = (question) => `mailto:${CONFIG.mail}?subject=${encodeURIComponent("Mon Cap : une question pour le support")}&body=${encodeURIComponent(`Bonjour,\n\nPépite n’a pas su répondre à ma question :\n« ${String(question).slice(0, 400)} »${infos()}`)}`;
/** Signaler une réponse de Pépite : le même principe, la personne relit et envoie elle-même. */
export const signalement = (reponse, question, raison = "") => `mailto:${CONFIG.mail}?subject=${encodeURIComponent("Mon Cap : je signale une réponse de Pépite")}&body=${encodeURIComponent(`Bonjour,\n\nJe signale cette réponse de Pépite :\n« ${String(reponse).slice(0, 500)} »${question ? `\n\nMa question était :\n« ${String(question).slice(0, 300)} »` : ""}\n\nCe qui ne va pas :\n${raison}${infos()}`)}`;
const contact = () => feuille("Nous écrire", `${parle("Choisis un sujet, ton appli de mail s’ouvre avec l’adresse déjà remplie.")}<div class="liste-liens">${[["circle-question-mark", "Une question"], ["bug", "Quelque chose ne marche pas"], ["lightbulb", "Une idée"], ["credit-card", "Mon abonnement"], ...(CONFIG.communaute ? [["shield-alert", "Contester une modération"]] : [])].map(([i, t]) => `<a class="btn creux large" href="${h(lien(`Mon Cap : ${t.toLowerCase()}`))}" target="_blank" rel="noopener">${ico(i, 20)}<span>${t}</span></a>`).join("")}</div><button class="adresse" data-a="mail-copier">${ico("copy", 18)}<span>${CONFIG.mail}</span></button><p class="aide">${ico("info", 16)} Une personne te lit et te répond. N’envoie jamais de mot de passe ni de numéro de carte.</p>`);
agir({
  "faq-q": (d, el) => { S.q = el.value.slice(0, 80); rendre(); }, "faq-theme": (d) => { S.theme = d.v || null; rendre(); },
  contact: () => ouvrir("contact", contact), parler: () => ouvrir("parler", parler), "mail-copier": async () => dire((await copier(CONFIG.mail)) ? "Adresse copiée" : CONFIG.mail),
});
