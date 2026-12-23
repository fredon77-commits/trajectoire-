import { E, maj, parcours, auChangement } from "../etat.js";
import { demander } from "../services/assistant.js";
import { enLigne, salon } from "../services/api.js";
import * as Voix from "../services/voix.js";
import { h, ico, agir, bouton, aller, rendre, ouvrir, fermer, dire, faire, calme, vibrer, segments } from "../ui.js";
import { pepite } from "../pepite.js";
import { riche, source, appeler3114 } from "./aide.js";
import { besoin } from "./communaute.js";

// Pépite n'ouvre jamais la conversation d'elle-même : il faut toucher sa pièce.
const C = { fil: [], attente: false };
const IDEES = { budget: ["Combien il me reste ?", "Comment ajouter un compte ?", ["Comment réduire mes courses ?", "reduire-courses"], ["C’est quoi une charge fixe ?", "charge-ou-depense"]], epargne: ["Combien je peux mettre de côté ?", "Livret A ou LDDS ?", "C’est quoi le matelas ?", ["Où placer 100 € par mois ?", "par-quoi-commencer"]], patrimoine: ["Combien vaut mon patrimoine ?", ["C’est quoi un ETF ?", "cest-quoi-etf"], ["PEA ou compte-titres ?", "pea-ou-compte-titres"], ["Comment sont taxés mes gains ?", "flat-tax"]] };
// Une suggestion touchée mène à sa fiche par son identifiant, jamais par une nouvelle recherche.
const puce = (s) => { const [q, id] = Array.isArray(s) ? s : [s.q ?? s, s.id]; return `<button class="puce" data-a="chat-idee" data-v="${h(q)}"${id ? ` data-id="${h(id)}"` : ""}>${h(q)}</button>`; };
// L'œil fermé cache aussi ce qui a déjà été dit : les montants de la personne, pas les plafonds et les règles des fiches.
const SOMME = /[+\u2212-]?\d[\d\s\u00a0\u202f]*(?:[.,]\d+)?[\s\u00a0\u202f]*(?:€|euros?\b|balles\b)/gi;
const discret = (m) => (E.reglages.discret && (m.de === "moi" || m.perso || m.ia) ? m.texte.replace(SOMME, "•••\u00a0€") : m.texte);
const pied = (m) => (m.urgence || m.appui ? `${m.appui ? `<small class="appui">Et si c’est trop lourd, tu peux parler à quelqu’un, jour et nuit, gratuitement.</small>` : ""}${appeler3114()}` : "");
const vue = () => `<div class="chat"><div class="chat-tete">${pepite({ t: 58, humeur: C.attente ? "pense" : "content", cl: "bavarde" })}<div><h2>Pépite</h2><small>Ton assistante, une intelligence artificielle</small></div>${Voix.parlePossible() ? `<button class="rond ${E.reglages.voix ? "plein" : ""}" data-a="voix" aria-pressed="${E.reglages.voix}" aria-label="${E.reglages.voix ? "Couper la voix" : "Lire les réponses à voix haute"}">${ico(E.reglages.voix ? "volume-2" : "volume-x", 20)}</button>` : ""}<button class="rond" data-a="fermer" aria-label="Fermer">${ico("x", 20)}</button></div>
  <div class="chat-fil" aria-live="polite">${C.fil.length ? "" : `<div class="bot"><p>${E.prenom ? `Salut ${h(E.prenom)}, je` : "Je"} t’écoute. Une question sur l’appli, un mot que tu ne comprends pas, un doute sur ton mois ?</p></div>`}
  ${C.fil.map((m, i) => (m.de === "moi" ? `<div class="toi" data-k="m${i}"><p>${h(discret(m))}</p></div>` : `<div class="bot" data-k="m${i}">${riche(discret(m))}${m.source ? source(m) : ""}${pied(m)}${m.action ? bouton(m.action[2], "chat-action", { d: { n: i }, large: false, icone: "arrow-right" }) : ""}${m.contact ? bouton("Écrire à l’équipe", "contact", { cl: "creux", large: false, icone: "mail" }) : ""}${m.suites?.length ? `<div class="suites">${m.suites.map(puce).join("")}</div>` : ""}<span class="bot-pied">${Voix.parlePossible() ? `<button data-a="chat-lire" data-n="${i}" aria-label="Écouter">${ico("volume-2", 16)} Écouter</button>` : ""}${m.ia && enLigne() ? `<button data-a="chat-signaler" data-n="${i}">${ico("flag", 16)} Signaler</button>` : ""}</span></div>`)).join("")}
  ${C.attente ? `<div class="bot ecrit" data-k="attente"><i></i><i></i><i></i></div>` : ""}</div>
  ${enLigne() && E.reglages.enligne === null ? `<div class="carte accord"><b>Me laisser chercher en ligne ?</b><p>Quand je ne sais pas, je peux demander à une IA en ligne. Ta question part alors sur internet, tes chiffres seulement si tu le veux. Il faut un profil du salon : il sert à limiter les abus.</p>${segments("chat-accord", [["non", "Non"], ["question", "Ma question"], ["chiffres", "Avec mes chiffres"]], null, { nom: "Autorisation" })}</div>` : ""}
  ${C.fil.length ? "" : `<div class="suites bas">${IDEES[parcours() || "budget"].map(puce).join("")}</div>`}
  <form class="chat-saisie" data-s="chat-envoi"><input class="saisie" placeholder="Écris ta question" maxlength="400" autocomplete="off" enterkeyhint="send" aria-label="Ta question" name="q"><button class="rond plein" aria-label="Envoyer">${ico("send", 20)}</button></form></div>`;
const bas = () => requestAnimationFrame(() => { const f = document.querySelector(".chat-fil"); f?.scrollTo({ top: f.scrollHeight, behavior: calme() ? "instant" : "smooth" }); });
async function poser(q, id) {
  q = q.trim(); if (!q || C.attente) return; Voix.taire(); C.fil.push({ de: "moi", texte: q }); C.attente = true; const tour = C.tour; rendre(); bas();
  const [r] = await Promise.all([demander(q, C.fil.slice(0, -1), id).catch(() => ({ texte: "Je n’ai pas réussi à répondre. Réessaie dans un instant." })), new Promise((ok) => setTimeout(ok, calme() ? 0 : 380))]);
  if (tour !== C.tour) return;
  C.fil.push({ de: "pepite", ...r }); C.attente = false; if (C.fil.length > 60) C.fil.splice(0, 20); rendre(); bas(); if (E.reglages.voix) Voix.dire(discret({ ...r, de: "pepite" }));
}
agir({
  pepite: () => { vibrer(8); ouvrir("pepite", vue, { chat: true, auRevoir: Voix.taire }); bas(); },
  voix: () => { Voix.basculer(); if (E.reglages.voix) Voix.dire("D’accord, je te parle."); },
  "chat-envoi": (d, el) => { const i = el.elements.q, q = i.value; i.value = ""; poser(q); }, "chat-idee": (d) => poser(d.v, d.id),
  "chat-lire": (d) => Voix.dire(discret(C.fil[+d.n])),
  "chat-action": (d) => { const [nom, p] = C.fil[+d.n].action; fermer("pepite"); setTimeout(() => { if (E.parcours) return faire(nom, p, document.body); dire("Choisis d’abord ton parcours."); aller("choix", {}, { racine: true }); }, 60); },
  "chat-accord": (d) => { const f = () => maj(() => { E.reglages.enligne = d.o; }); if (d.o === "non" || besoin(f)) f(); },
  "chat-signaler": async (d) => { try { await salon.signaler({ type: "assistant", id: "reponse", raison: "Réponse signalée", extrait: C.fil[+d.n].texte.slice(0, 500) }); dire("Merci, c’est signalé"); } catch (e) { dire(e.message, { ton: "non" }); } },
});
// Une réponse citait peut-être les chiffres de la démo, ou les vrais : la conversation repart de zéro.
auChangement(() => { C.fil = []; C.attente = false; C.tour = (C.tour || 0) + 1; });
