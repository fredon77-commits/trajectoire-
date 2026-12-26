// Starflit 1.0 : le cerveau de Pépite, montré agent par agent. On tape une phrase, chacun dit ce qu'il en fait. Rien n'est noté, rien ne sort du téléphone.
import { h, ico, agir, aller, bouton, pastille, rendre, faire, vibrer } from "../ui.js";
import { pepite } from "../pepite.js";
import { appareil } from "../grand.js";
import { equipe, observer } from "../services/equipe.js";
import { parcours } from "../etat.js";

const V = { phrase: "", vue: "", R: null, attente: false };
const essais = () => [parcours() === "patrimoine" ? "cest koi un pea" : "cb il me reste pr finir le moi", "J’ai payé 12 € de pizza", parcours() === "patrimoine" ? "Il me reste combien ?" : "Je peux dépenser combien par jour ?"];
export const NOM_CERVEAU = "Starflit 1.0";
export function starflit() {
  const R = V.R;
  return `<section class="page-starflit"><div class="sf-tete">${pepite({ t: 76, humeur: "content" })}<div><h1>${NOM_CERVEAU}</h1><p class="doux">Le cerveau de Pépite, dans ton ${appareil()}.</p></div></div>
  <p>Quand tu me parles, huit petits agents travaillent ensemble. Chacun a son métier, et ils ne se servent pas d’internet.</p>
  <form class="carte sf-essai" data-s="sf-voir"><label class="champ"><span class="et">Regarde-les travailler</span><input class="saisie" name="q" maxlength="200" autocomplete="off" enterkeyhint="go" placeholder="Écris une phrase" value="${h(V.phrase)}" data-i="sf-phrase"></label>
  <div class="puces">${essais().map((t) => `<button type="button" class="puce" data-a="sf-essai" data-v="${h(t)}">${h(t)}</button>`).join("")}</div><button class="btn plein large" ${V.phrase.trim() && !V.attente ? "" : 'aria-disabled="true"'}>Voir l’équipe au travail</button><small>C’est un essai : rien n’est noté.</small></form>
  <div aria-live="polite">${R ? `<div class="carte constat sf-fin" data-k="fin">${ico("crown", 22)}<div><b>${h(R.fin)}</b><p>« ${h(V.vue)} »</p>${bouton("Le demander à Pépite", "sf-demander", { cl: "creux", large: false })}</div></div>` : ""}</div>
  <ol class="sf-equipe">${equipe().map((a, i) => `<li class="carte ${R ? "dit" : ""}" data-k="${a.id}" style="--n:${i}">${pastille(a.icone, a.teinte, 44)}<div><b>${a.nom}</b><p class="doux">${a.role}</p>${R ? `<p class="sf-avis">${h(R.avis[a.id])}</p>` : ""}</div></li>`).join("")}</ol>
  <div class="carte constat">${ico("info", 22)}<div><b>Ce que Starflit n’est pas</b><p>Ce n’est pas une grande IA comme ChatGPT ou Claude : il est bien plus petit. Il connaît l’argent et Mon Cap, et il peut mal te comprendre. Il n’invente pas de texte : quand il ne sait pas, je te le dis.</p></div></div></section>`;
}
async function voir(t) {
  const phrase = String(t || "").trim(); if (!phrase || V.attente) return; V.attente = true; V.R = null; rendre();
  try {
    const R = await observer(phrase); // Un appel à l'aide ou un numéro sensible n'est pas un jeu : Pépite répond tout de suite, avec les bons numéros.
    if (R?.alerte) { V.phrase = V.vue = ""; faire("pepite", {}, document.body); return faire("chat-idee", { v: phrase }, document.body); } V.R = R; V.vue = phrase;
  } finally { V.attente = false; rendre(); }
}
agir({
  starflit: () => { Object.assign(V, { phrase: "", vue: "", R: null }); aller("starflit"); }, "sf-phrase": (d, el) => { V.phrase = el.value; rendre(); },
  "sf-voir": () => { vibrer(8); document.activeElement?.blur?.(); return voir(V.phrase); }, "sf-essai": (d) => { vibrer(8); V.phrase = d.v; return voir(d.v); },
  "sf-demander": () => { const v = V.vue; faire("pepite", {}, document.body); faire("chat-idee", { v }, document.body); },
});
