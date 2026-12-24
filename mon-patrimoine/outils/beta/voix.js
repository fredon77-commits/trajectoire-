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
export async function brancherVoix() { try { const t = await globalThis.claude?.use?.("tts"); if (t) Voix.brancher(source(t)); return !!t; } catch { return false; } }
