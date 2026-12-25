// Une conversation entière avec Pépite, à la voix et sans écran : une fausse oreille, une fausse bouche, le vrai chat. Tout est inventé.
import "./vocal.js";
import { E, M, monde, propres } from "./pepite-aide.js";
import "./faux-oreille.js";

// Les petites attentes de l'écran (écho, animation) passent vite ; les longs silences gardent leur durée.
const vrai = globalThis.setTimeout; globalThis.setTimeout = (f, ms = 0, ...a) => vrai(f, ms < 1000 ? Math.min(ms, 1) : ms, ...a).unref?.() ?? 0;
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const pause = (ms) => new Promise((ok) => vrai(ok, ms)), ui = await import("../app/js/ui.js"), Voix = await import("../app/js/services/voix.js"), Oreille = await import("../app/js/services/oreille.js");
for (const f of ["etapes", "mois", "actif", "patrimoine", "periodes", "plan", "chat"]) await import(`../app/js/ecrans/${f}.js`);
const feuille = () => ui.nav.feuilles.find((f) => f.cle === "pepite" && !f.sort), F = globalThis.fauxOreille; globalThis.document.querySelector = (s) => (/data-k="pepite"/.test(s) && feuille() ? {} : null);
/** Ce que Pépite a dit à voix haute, dans l'ordre, tel qu'on l'entend. */
export const dits = []; Voix.brancher({ exclusive: true, parler: async (L) => { dits.push(L.map((x) => propres(x.texte)).join(" ")); return true; }, taire() {} });
/** Ce qui est écrit dans la page de Pépite. */
export const ecran = () => propres(feuille()?.vue() || "").replace(/<p class="lu"[^>]*>.*?<\/p>/gs, "");
export const texte = () => ecran().replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
export const micro = () => !!F.ouvert, faire = async (a, d = {}, el = {}) => { ui.faire(a, d, el); await calme(); };
/** Attend que plus rien ne bouge : ni phrase dite, ni micro qui s'ouvre, ni page qui change. On compte des tours, pas du temps : sur une machine chargée, chaque petite attente de l'écran prend un tour entier. */
export async function calme() { let avant = null, n = 0; for (let i = 0; i < 600 && n < 20; i++) { await pause(1); const t = `${dits.length} ${micro()} ${ecran().length}`; n = t === avant ? n + 1 : 0; avant = t; } }
/** Ouvre une conversation neuve dans un monde donné. voix : le micro est ouvert, sans rien toucher ensuite. */
export async function ouvrir(quoi, parcours, { voix = true, prepare } = {}) {
  F.refuser = false; F.panne = ""; F.permis = "oui"; F.nom = "essai"; await Oreille.preparer(); if (typeof quoi === "string") monde(quoi, parcours); else quoi(); prepare?.(E(), M()); ui.nav.feuilles = []; dits.length = 0;
  ui.faire("pepite", voix ? { ecoute: "1" } : {}, {}); ui.faire("conv-neuve", {}, {}); if (!voix) { ui.faire("pep-raccrocher", {}, {}); await Oreille.arreter({ jeter: true }); } await calme(); dits.length = 0;
}
/** Une phrase au micro. Rend ce que Pépite répond. Si le micro est fermé, la personne devrait toucher l'écran : c'est une erreur. */
export async function dire(phrase) { if (!micro()) throw new Error(`micro fermé avant « ${phrase} » ; dernière chose dite : ${dits.at(-1)}`); const n = dits.length; await F.dit(phrase, 0); await calme(); return dits.slice(n).join(" / "); }
/** Une phrase écrite. */
export async function ecrire(phrase) { const n = dits.length; ui.faire("chat-envoi", {}, { elements: { q: { value: phrase } } }); await calme(); return dits.slice(n).join(" / "); }
export { E, M, F, ui, propres, pause };
