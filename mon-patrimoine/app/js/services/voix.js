import { E, maj } from "../etat.js";
import { greffon, natif } from "./natif.js";
// La voix de Pépite : une voix française du téléphone, claire et posée. Rien n'est envoyé en ligne :
// dans un navigateur, les voix qui font lire le texte par un serveur (localService faux) sont écartées.
const TTS = () => greffon("TextToSpeech");
let voix = null, distantes = false;
const choisir = () => { try { const T = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang)), L = T.filter((v) => v.localService !== false); distantes = T.length > 0 && !L.length; const f = (r) => L.find((v) => r.test(v.name)); voix = f(/am[ée]lie|audrey|aurelie|denise|vivienne|marie|c[ée]line|julie|hortense|google fran/i) || L.find((v) => /fr[-_]FR/i.test(v.lang)) || L[0] || null; } catch { voix = null; } };
if (globalThis.speechSynthesis) { choisir(); try { speechSynthesis.addEventListener("voiceschanged", choisir); } catch { /* ancien */ } }
export const parlePossible = () => natif() ? !!TTS() : !!globalThis.speechSynthesis && !distantes;
let tour = 0, parle = false, couper = null;
const suiveurs = new Set();
/** Est-ce que Pépite parle, là, maintenant ? */
export const enTrainDeParler = () => parle;
/** Prévient quand Pépite commence (true) et finit (false) de parler. L'oreille s'en sert pour ne pas l'écouter, elle. */
export const surVoix = (f) => { suiveurs.add(f); return () => suiveurs.delete(f); };
const etat = (oui) => { if (oui === parle) return; parle = oui; globalThis.document?.documentElement?.toggleAttribute?.("data-parle", oui); suiveurs.forEach((f) => { try { f(oui); } catch { /* l'écran n'est plus là */ } }); };
/** Lit un texte à voix haute. Rend true quand la lecture est allée au bout, false si elle a été coupée ou impossible. */
export async function dire(texte) {
  taire(); const moi = ++tour, t = String(texte ?? "").replace(/[*_#]/g, "").replace(/\n- /g, ". ").replace(/€/g, " euros").slice(0, 1500); if (!t.trim() || !parlePossible()) return false;
  etat(true); const coupee = new Promise((ok) => { couper = () => ok(false); });
  const lue = natif() ? TTS().speak({ text: t, lang: "fr-FR", rate: 1.02, pitch: 1.18, volume: 1, category: "playback" }).then(() => true, () => false) : new Promise((ok) => {
    const u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; if (voix) u.voice = voix; u.rate = 1.03; u.pitch = 1.18; const finir = (x) => { clearInterval(voir); ok(x); }; u.onend = () => finir(true); u.onerror = () => finir(false);
    const voir = setInterval(() => { if (moi !== tour || !(speechSynthesis.speaking || speechSynthesis.pending)) finir(false); }, 1200); // certains navigateurs ne préviennent jamais de la fin
    speechSynthesis.speak(u);
  });
  const fini = await Promise.race([lue, coupee]).catch(() => false);
  if (moi === tour) etat(false);
  return fini && moi === tour;
}
export function taire() { tour++; const c = couper; couper = null; c?.(); etat(false); try { if (natif()) TTS()?.stop?.()?.catch?.(() => {}); else globalThis.speechSynthesis?.cancel(); } catch { /* rien à couper */ } }
export const basculer = () => { maj(() => { E.reglages.voix = !E.reglages.voix; }); if (!E.reglages.voix) taire(); };
