// Une conversation entière avec Pépite, dictée puis envoyée : une fausse fenêtre d'écoute, le vrai champ, le vrai chat. Tout est inventé.
import { E, M, feuilleValidee, monde, propres } from "./pepite-aide.js";

// Les petites attentes de l'écran (écho, animation) passent vite ; les longs silences gardent leur durée.
const vrai = globalThis.setTimeout; globalThis.setTimeout = (f, ms = 0, ...a) => vrai(f, ms < 1000 ? Math.min(ms, 1) : ms, ...a).unref?.() ?? 0;
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
/** La fausse fenêtre d'écoute du téléphone : rend « entendu », ou rien si la personne la ferme. */
export const F = globalThis.fausseDictee = { oui: true, entendu: "", ouvertures: 0, possible: async () => ({ oui: F.oui }), ecouter: async () => { F.ouvertures++; if (F.entendu === null) throw new Error("fermée"); return { texte: F.entendu }; } };
const pause = (ms) => new Promise((ok) => vrai(ok, ms)), ui = await import("../app/js/ui.js"), Dictee = await import("../app/js/services/dictee.js");
for (const f of ["etapes", "mois", "actif", "patrimoine", "periodes", "plan", "chat"]) await import(`../app/js/ecrans/${f}.js`); ui.agir({ "soldes-dits": (d) => feuilleValidee(["soldes-dits", d]) });
const feuille = () => ui.nav.feuilles.find((f) => f.cle === "pepite" && !f.sort);
/** Le champ où l'on écrit. */
export const champ = { value: "", focus() {}, setSelectionRange() {} };
globalThis.document.querySelector = (s) => (/data-k="pepite"/.test(s) ? (feuille() ? {} : null) : /chat-saisie/.test(s) && feuille() ? champ : null);
/** Ce qui est écrit dans la page de Pépite. */
export const ecran = () => propres(feuille()?.vue() || "").replace(/<p class="lu"[^>]*>.*?<\/p>/gs, "");
export const texte = () => ecran().replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
// La réponse, telle qu'un lecteur d'écran la donne : « 2 000 € » se lit « 2000 euros ».
const lu = () => /<p class="lu"[^>]*>(.*?)<\/p>/s.exec(propres(feuille()?.vue() || ""))?.[1].replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g, "$1").replace(/[\s\u00a0\u202f]€/g, " euros").trim() || "";
export const faire = async (a, d = {}, el = {}) => { ui.faire(a, d, el); await calme(); };
/** Attend que plus rien ne bouge. On compte des tours, pas du temps : sur une machine chargée, chaque petite attente de l'écran prend un tour entier. */
export async function calme() { let avant = null, n = 0; for (let i = 0; i < 600 && n < 12; i++) { await pause(1); const t = `${ecran().length} ${lu()}`; n = t === avant ? n + 1 : 0; avant = t; } }
/** Ouvre une conversation neuve dans un monde donné. */
export async function ouvrir(quoi, parcours, { prepare } = {}) {
  F.oui = true; champ.value = ""; await Dictee.preparer(); if (typeof quoi === "string") monde(quoi, parcours); else quoi(); prepare?.(E(), M()); ui.nav.feuilles = []; ui.faire("pepite", {}, {}); ui.faire("conv-neuve", {}, {}); await calme();
}
const envoyer = async (q) => { champ.value = q; ui.faire("chat-envoi", {}, { elements: { q: champ } }); await calme(); return lu(); };
/** Une phrase dictée, relue, envoyée. Rend ce que Pépite répond. */
export async function dire(phrase) { champ.value = ""; F.entendu = phrase; ui.faire("pep-dicter", {}, {}); for (let i = 0; i < 50 && !champ.value; i++) await pause(1); return envoyer(champ.value); }
/** Une phrase tapée au clavier. */
export const ecrire = envoyer;
export { E, M, ui, propres, pause, Dictee };
