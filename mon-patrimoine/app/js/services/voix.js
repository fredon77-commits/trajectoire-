import { E, maj } from "../etat.js";
import { greffon, natif } from "./natif.js";
// La voix de Pépite : une voix française du téléphone, claire et posée. Rien n'est envoyé en ligne.
const TTS = () => greffon("TextToSpeech");
let voix = null;
const choisir = () => { try { const L = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang)); const f = (r) => L.find((v) => r.test(v.name)); voix = f(/am[ée]lie|audrey|aurelie|denise|vivienne|marie|c[ée]line|julie|hortense|google fran/i) || L.find((v) => v.localService && /fr[-_]FR/i.test(v.lang)) || L[0] || null; } catch { voix = null; } };
if (globalThis.speechSynthesis) { choisir(); try { speechSynthesis.addEventListener("voiceschanged", choisir); } catch { /* ancien */ } }
export const parlePossible = () => natif() ? !!TTS() : !!globalThis.speechSynthesis;
let tour = 0;
const etat = (oui) => document.documentElement.toggleAttribute("data-parle", oui);
export async function dire(texte) {
  taire(); const moi = ++tour, t = texte.replace(/[*_#]/g, "").replace(/\n- /g, ". ").replace(/€/g, " euros").slice(0, 1500); if (!t.trim()) return;
  etat(true); const fin = () => moi === tour && etat(false);
  try {
    if (natif() && TTS()) { await TTS().speak({ text: t, lang: "fr-FR", rate: 1.02, pitch: 1.18, volume: 1, category: "playback" }); return fin(); }
    if (!globalThis.speechSynthesis) return fin();
    const u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; if (voix) u.voice = voix; u.rate = 1.03; u.pitch = 1.18; u.onend = u.onerror = fin; speechSynthesis.speak(u); setTimeout(() => { if (moi === tour && !speechSynthesis.speaking && !speechSynthesis.pending) fin(); }, 1200);
  } catch { fin(); }
}
export function taire() { tour++; etat(false); try { if (natif()) TTS()?.stop?.()?.catch?.(() => {}); else globalThis.speechSynthesis?.cancel(); } catch { /* rien à couper */ } }
export const basculer = () => { maj(() => { E.reglages.voix = !E.reglages.voix; }); if (!E.reglages.voix) taire(); };
