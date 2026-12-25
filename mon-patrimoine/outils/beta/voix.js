// La voix de la page d'essai : dans claude.ai, le navigateur n'a pas toujours de voix française, on lui prête une voix de Claude.
// Une seule, toujours la même. Elle ne parle pas pendant une dictée : Pépite ferme d'abord le micro (exclusive), puis on réessaie un court instant.
import * as Voix from "../../app/js/services/voix.js";
export const VOIX = "glassy"; // la plus claire des quatre d'après son nom ; à confirmer à l'oreille
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
export function source(t, pause = attendre) {
  let tour = 0;
  return {
    exclusive: true,
    async parler(L, suite) {
      const moi = ++tour, lignes = L.map((x) => ({ text: x.texte.slice(0, 1900), voice: VOIX, rate: Math.min(1.5, Math.max(0.7, x.rate)), language: "fr" })); if (!lignes.length) return false;
      for (let i = 0; i < 12; i++) try { await t.speak(lignes); return moi === tour; } catch (e) { if (moi !== tour || !["busy", "rate_limited"].includes(e?.code) || (suite && !suite())) return false; await pause(e.code === "busy" ? 250 : 1200); if (moi !== tour) return false; }
      return false;
    },
    taire() { tour++; try { t.stop(); } catch { /* déjà silencieuse */ } },
  };
}
// Dans l'appli Claude, sur téléphone, c'est elle qui dessine le bouton du son. Sans place réservée, elle le pose en bas à droite, par-dessus « Parler avec Pépite ».
// On lui donne celle de notre haut-parleur, dans l'en-tête de Pépite ; ailleurs, on la reprend : le bouton disparaît tant que le son est coupé.
export const libre = (doc = document) => { // la place existe, et rien ne la recouvre
  const el = [...doc.querySelectorAll("[data-son].rond")].at(-1), r = el?.getBoundingClientRect(); if (!r?.width) return null;
  el.style.pointerEvents = "auto"; const dessus = doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); el.style.pointerEvents = ""; return dessus && (dessus === el || el.contains(dessus)) ? el : null;
};
export async function poserSon(t, doc = document) {
  if (!t.soundButton) return false;
  const pose = await t.soundButton(null).catch(() => false); if (!pose) return false; // ordinateur, Chrome : notre bouton reste
  let place = null, tard = 0, vite = 0; Voix.son(false); t.onSound?.((e) => { if (e.drawn) Voix.son(e.on); });
  const voir = () => { vite = 0; const el = libre(doc); if (el === place) return; place = el; t.soundButton(el).catch(() => { place = null; }); };
  const revoir = () => { vite ||= requestAnimationFrame(voir); clearTimeout(tard); tard = setTimeout(voir, 520); }; // puis une fois la feuille arrivée
  new MutationObserver(revoir).observe(doc.body, { childList: true, subtree: true }); addEventListener("resize", revoir); revoir(); return true;
}
export async function brancherVoix() { try { const t = await globalThis.claude?.use?.("tts"); if (t) { Voix.brancher(source(t)); await poserSon(t); } return !!t; } catch { return false; } }
