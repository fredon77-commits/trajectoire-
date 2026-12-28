// « Avec mon IA », à côté de chaque import : la personne copie un message, le donne à l'IA qui la connaît, et colle la réponse. Elle passe ensuite par le même résumé à valider qu'un document.
// Rien ne part d'ici tout seul, et rien n'est écrit avant sa validation.
import { E, M, auj, parcours, auChangement } from "../etat.js";
import { h, ico, agir, aller, bouton, dire, feuille, fermer, ouvrir, rendre, secouer, vibrer } from "../ui.js";
import { demande, estDemande, lireTable, PERIODES } from "../calculs/table-ia.js";
import { estMessage, estReponse } from "../calculs/reponse-ia.js";
import { message, nomCompte } from "../calculs/demande-ia.js";
import { planRepris } from "../calculs/budget.js";
import { lieux } from "../calculs/lieux-dca.js";
import { copierVite } from "../services/fichiers.js";
import { importPermis, recevoirTable } from "./importer.js";
import { collee } from "./baguette.js";

export const boutonIA = (quoi, cl = "") => `<button class="${cl}" data-a="ia-prompt" data-v="${quoi}">${ico("sparkles", 20)}<span>Avec mon IA</span></button>`;

const SUJETS = {
  dca: { titre: "Mon DCA, avec mon IA", quoi: "tes portefeuilles : chaque support, son montant et son compte", debut: "MON CAP DCA…" },
  releve: { titre: "Mes dépenses, avec mon IA", quoi: "tes opérations, une par une, avec leur date et leur montant", debut: "MON CAP RELEVÉ…" },
  portefeuille: { titre: "Mes placements, avec mon IA", quoi: "tes placements, tes biens et tes crédits, un par un", debut: "MON CAP…" },
};
let I = {}; const remettre = (quoi = "releve") => { I = { quoi, periode: "mois", copie: false, colle: "" }; }; remettre(); auChangement(() => remettre());
const comptes = () => (M()?.comptes || []).map((c) => ({ id: c.id, nom: c.nom, dit: nomCompte(E, c) }));
const portefeuilles = () => lieux(M()?.plan || planRepris(E.mois, M()?.cle), E.actifs, E.personnes[0]?.id || "").filter((g) => g.cle !== "dette").map((g) => ({ nom: [g.nom, E.personnes.length > 1 && E.personnes.find((p) => p.id === g.qui)?.nom].filter(Boolean).join(", "), supports: [...g.lignes, ...g.garde, ...g.miens].map((l) => l.nom) }));
const texte = () => (I.quoi === "portefeuille" ? message(E, M(), parcours(), auj(), { placements: true }) : demande(I.quoi, { jour: auj(), periode: I.periode, noms: I.quoi === "dca" ? [] : comptes().map((c) => c.dit), groupes: I.quoi === "dca" ? portefeuilles() : [] }));

const vue = () => { const X = SUJETS[I.quoi]; return feuille(X.titre, `<p class="doux">Claude, ChatGPT, Gemini… Si une IA te connaît, elle retrouve ${X.quoi}. Je range, et tu vérifies.</p>
  ${I.quoi === "releve" ? `<div><p class="et">Quelle période ?</p><div class="puces" role="group" aria-label="La période">${PERIODES.map(([v, t]) => `<button class="puce ${I.periode === v ? "on" : ""}" aria-pressed="${I.periode === v}" data-a="ia-periode" data-v="${v}">${t}</button>`).join("")}</div></div>` : ""}
  <ol class="bag-pas"><li><b>Copie mon message</b>${bouton(I.copie ? "Message copié" : "Copier le message", "ia-copier", { icone: I.copie ? "check" : "copy", cl: I.copie ? "creux" : "plein" })}<small>Il contient les noms que tu as notés, jamais tes montants.</small></li>
  <li><b>Colle-le dans ton IA</b><small>Elle te répond par un bloc à copier. S’il lui manque quelque chose, elle te le demande.</small></li>
  <li><b>Colle sa réponse ici</b><textarea class="saisie" rows="4" data-i="ia-colle" placeholder="${X.debut}" aria-label="La réponse de ton IA" autocomplete="off" spellcheck="false">${h(I.colle)}</textarea>${bouton("Lire la réponse", "ia-lire", { icone: "sparkles", cl: I.colle.trim() ? "plein" : "creux" })}</li></ol>
  <p class="aide">${ico("lock", 16)} <span>C’est toi qui copies et qui colles. Rien n’est rempli avant ta validation.</span></p>`); };

/** Une réponse collée, ici ou dans la baguette. Faux si ce n'est pas un tableau que je sais lire. */
export async function recevoirIA(t, quoi = null) {
  const T = lireTable(t); if (!T || T.rangs.length < 2 || (!T.quoi && !quoi)) return false; const sorte = T.quoi || (quoi === "dca" ? "dca" : T.sorte);
  if (sorte === "dca" && parcours() !== "patrimoine") return false; if (!importPermis()) { fermer("avec-ia"); aller("abonnement", { suite: "importer", quoi: sorte }); return true; }
  const lu = await recevoirTable({ ...T, sorte }, comptes()); if (lu) { fermer("avec-ia"); vibrer(12); } return lu;
}
async function lire(t, el) {
  if (await recevoirIA(t, I.quoi)) return remettre(I.quoi);
  // La réponse au message de la baguette se range aussi : peu importe où elle est collée.
  if (estReponse(t)) { fermer("avec-ia"); if (collee(t, "", I.quoi === "portefeuille" ? "patrimoine" : "")) return remettre(I.quoi); return dire("Commence d’abord ton mois, puis recolle la réponse.", { ton: "non" }); }
  secouer(el); dire(estDemande(t) || estMessage(t) ? "Ça, c’est le message pour ton IA. Colle-le chez elle, puis rapporte ici sa réponse." : t.trim() ? "Je ne reconnais pas la réponse. Copie tout le bloc, de MON CAP jusqu’à FIN." : "Colle d’abord la réponse de ton IA.", { ton: "non" });
}
agir({
  "ia-prompt": (d) => { const v = SUJETS[d.v] ? d.v : "releve"; if (E.parcours && !importPermis()) return aller("abonnement", { suite: "importer", quoi: v }); if (I.quoi !== v) remettre(v); vibrer(8); ouvrir("avec-ia", vue); },
  "ia-periode": (d) => { if (I.periode === d.v) return; I.periode = d.v; I.copie = false; vibrer(8); rendre(); },
  "ia-copier": async (d, el) => { const suite = copierVite(texte()); vibrer(); if (!(await suite)) { secouer(el); return dire("Ton navigateur refuse la copie. Touche encore, ou essaie depuis un autre navigateur.", { ton: "non" }); } I.copie = true; rendre(); dire("Message copié. Colle-le dans ton IA."); },
  "ia-colle": (d, el) => { const avant = !!I.colle.trim(); I.colle = el.value; if (el.value.length > 40 && /^\s*FIN\s*[`\s]*$/im.test(el.value) && !estDemande(el.value)) return lire(el.value, el); if (avant !== !!I.colle.trim()) rendre(); },
  "ia-lire": (d, el) => lire(document.querySelector('.feuille [data-i="ia-colle"]')?.value ?? I.colle, el),
});
