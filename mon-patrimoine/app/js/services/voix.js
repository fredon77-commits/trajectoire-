import { CONFIG } from "../config.js";
import { E, maj } from "../etat.js";
import { greffon, natif } from "./natif.js";
// La voix de Pépite : une seule, à elle. Vive, chaude, un peu rétro ; plus douce quand le sujet est lourd.
// Elle s'appuie sur la voix française du téléphone, réglée phrase par phrase. Rien n'est envoyé en ligne :
// dans un navigateur, les voix qui font lire le texte par un serveur (localService faux) sont écartées.
//
//   dire(texte, { ton })   ton : "vive" (d'habitude) | "douce" (peine, peur, urgence) | "fete" (c'est noté, bravo)
//   taire()                la coupe net ; basculer() : lire ou non les réponses à voix haute
//   brancher(source)       une autre voix, pour la page d'essai : { parler(phrases) -> Promise<bool>, taire(), exclusive }
//                          exclusive : elle ne peut pas parler tant que le micro est ouvert
//   Une source peut dessiner elle-même le bouton du son (page d'essai sur téléphone) : l'appli cache le sien, garde la place
//   (un élément [data-son]), et lui dit si le son est ouvert avec son(ouvert).
const TTS = () => greffon("TextToSpeech");
const TONS = { vive: { rate: 1.06, pitch: 1.24 }, douce: { rate: 0.95, pitch: 1.08 }, fete: { rate: 1.1, pitch: 1.32 } };
let voix = null, distantes = false, source = null;
const choisir = () => { try { const T = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang)), L = T.filter((v) => v.localService !== false); distantes = T.length > 0 && !L.length; const f = (r) => L.find((v) => r.test(v.name)); voix = f(/am[ée]lie|audrey|aurelie|denise|vivienne|marie|c[ée]line|julie|hortense|google fran/i) || L.find((v) => /fr[-_]FR/i.test(v.lang)) || L[0] || null; } catch { voix = null; } };
if (CONFIG.vocal && globalThis.speechSynthesis) { choisir(); try { speechSynthesis.addEventListener("voiceschanged", choisir); } catch { /* ancien */ } }
export const brancher = (s) => { source = s; pose = ouvert = false; };
let pose = false, ouvert = false; const oreilles = new Set();
export const son = (oui) => { const avant = ouvert, neuf = !pose; pose = true; ouvert = !!oui; if (!neuf && avant === ouvert) return; globalThis.document?.documentElement?.toggleAttribute?.("data-son", ouvert); if (!ouvert) taire(); oreilles.forEach((f) => { try { f(ouvert, neuf); } catch { /* l'écran n'est plus là */ } }); };
export const surSon = (f) => { oreilles.add(f); return () => oreilles.delete(f); };
/** Le bouton du son n'est pas le nôtre : on lui garde sa place. */
export const sonPose = () => pose;
/** Le son est coupé par ce bouton : rien ne s'entendrait. */
export const sonCoupe = () => pose && !ouvert;
/** Lire les réponses : son bouton à elle, ou celui qu'on nous pose. */
export const choisie = () => CONFIG.vocal && (pose ? ouvert : E.reglages.voix);
export const parlePossible = () => CONFIG.vocal && (!!source || (natif() ? !!TTS() : !!globalThis.speechSynthesis && !distantes));
export const exclusive = () => !!source?.exclusive;
let tour = 0, parle = false, couper = null;
const suiveurs = new Set();
/** Est-ce que Pépite parle, là, maintenant ? */
export const enTrainDeParler = () => parle;
/** Prévient quand Pépite commence (true) et finit (false) de parler. L'oreille s'en sert pour ne pas l'écouter, elle. */
export const surVoix = (f) => { suiveurs.add(f); return () => suiveurs.delete(f); };
const etat = (oui) => { if (oui === parle) return; parle = oui; globalThis.document?.documentElement?.toggleAttribute?.("data-parle", oui); suiveurs.forEach((f) => { try { f(oui); } catch { /* l'écran n'est plus là */ } }); };

/* --- ce qui s'entend n'est pas ce qui s'écrit --- */
const LETTRES = /\b(PEA|LEP|CTO|DCA|ETF|LDDS|SCPI|OPCI|PEL|CEL|CSG|CRDS|PFU|TMI|IFU|KYC|RIB|BNP|LCL)\b/g;
// « 162,01 € » : « 162 euros 1 » s'entend « 162 euros un ». Sous dix centimes, et sans euro devant, le mot se dit.
const centimes = (e, c) => { const mot = `${c} centime${c > 1 ? "s" : ""}`; if (!+e && c) return mot; return `${e} euro${+e > 1 ? "s" : ""}${!c ? "" : c < 10 ? ` et ${mot}` : ` ${c}`}`; };
/** Le texte tel qu'il doit être lu : « 1 234,50 € par mois, 1,7 % » devient « 1234 euros 50 par mois, 1,7 pour cent ». */
export const prononcer = (texte) => String(texte ?? "").replace(/[*_#`]/g, "").replace(/\s*\n+\s*- /g, ". ").replace(/^- /, "").replace(/\s*\n+\s*/g, ". ").replace(/•{2,}(?:[\s\u00a0\u202f]*€)?/g, "un montant caché")
  .replace(/(?<!\d)\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?!\d)/g, (n) => n.replace(/\D/g, "")).replace(/(\d+),(\d{2})[\s\u00a0\u202f]*€/g, (_, e, c) => centimes(e, +c)).replace(/(\d+(?:,\d)?)[\s\u00a0\u202f]*€/g, (_, e) => `${e} euro${parseFloat(e.replace(",", ".")) >= 2 ? "s" : ""}`).replace(/€/g, "euros")
  .replace(/[\s\u00a0\u202f]*%/g, " pour cent").replace(/[\u2212–](?=\d)/g, "moins ").replace(/\+(?=\d)/g, "plus ").replace(/\s*\/ ?mois\b/g, " par mois").replace(/\s*\/ ?an\b/g, " par an").replace(/https?:\/\/(?:www\.)?([^\s/]+)\S*/g, "$1").replace(LETTRES, (m) => m.split("").join(" "))
  .replace(/[«»"]/g, "").replace(/[\u00a0\u202f]/g, " ").replace(/ +(?=[,.](?:\s|$))/g, "").replace(/([.!?…:])\s*\.(?=\s|$)/g, "$1").replace(/ {2,}/g, " ").trim();
/** Coupé en phrases : chacune a son intonation, et les longues lectures ne se bloquent pas. */
export function phrases(texte) {
  const L = prononcer(texte).slice(0, 1500).split(/(?<=[.!?…])\s+(?=[A-ZÀ-Ý0-9])/).filter((x) => /[\p{L}\d]/u.test(x)), R = [];
  for (const p of L) { if (p.length <= 220) { R.push(p); continue; } let c = ""; for (const b of p.split(/(?<=[,;:])\s+/)) { if (c && (c + b).length > 200) { R.push(c); c = ""; } c += (c ? " " : "") + b; } if (c) R.push(c); }
  return R;
}
// Une question monte, une exclamation pétille, une phrase pleine de chiffres se pose.
export const jeu = (p, ton = "vive") => { const T = TONS[ton] || TONS.vive, doux = ton === "douce"; return { rate: +(T.rate + (/\d.*\d.*\d/.test(p) ? -0.08 : !doux && /!$/.test(p) ? 0.04 : 0)).toFixed(2), pitch: +(T.pitch + (/\?$/.test(p) ? 0.06 : !doux && /!$/.test(p) ? 0.08 : 0)).toFixed(2) }; };

const surTelephone = async (L, ton, suite) => { for (const p of L) { if (!suite()) return false; await TTS().speak({ text: p, lang: "fr-FR", ...jeu(p, ton), volume: 1, category: "playback" }); } return true; };
const surNavigateur = (L, ton, suite) => new Promise((ok) => {
  const finir = (x) => { clearInterval(voir); ok(x); };
  const voir = setInterval(() => { if (!suite() || !(speechSynthesis.speaking || speechSynthesis.pending)) finir(false); }, 1200); // certains navigateurs ne préviennent jamais de la fin
  L.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p); u.lang = "fr-FR"; if (voix) u.voice = voix; Object.assign(u, jeu(p, ton)); u.onerror = () => finir(false); if (i === L.length - 1) u.onend = () => finir(true); speechSynthesis.speak(u); });
});
/** Lit un texte à voix haute. Rend true quand la lecture est allée au bout, false si elle a été coupée ou impossible. */
export async function dire(texte, { ton = "vive" } = {}) {
  taire(); const moi = ++tour, suite = () => moi === tour, L = phrases(texte); if (!L.length || !parlePossible() || sonCoupe() || globalThis.document?.documentElement?.hasAttribute?.("data-verrou")) return false; // verrouillée, elle ne lit rien
  etat(true); const coupee = new Promise((ok) => { couper = () => ok(false); });
  let lue; try { lue = source ? source.parler(L.map((p) => ({ texte: p, ...jeu(p, ton) })), suite) : natif() ? surTelephone(L, ton, suite) : surNavigateur(L, ton, suite); } catch { lue = false; } // tout de suite : certains navigateurs ne parlent que dans le toucher
  const fini = await Promise.race([lue, coupee]).catch(() => false);
  if (suite()) etat(false);
  return !!fini && suite();
}
export function taire() { tour++; const c = couper; couper = null; c?.(); etat(false); try { if (source) source.taire?.(); else if (natif()) TTS()?.stop?.()?.catch?.(() => {}); else globalThis.speechSynthesis?.cancel(); } catch { /* rien à couper */ } }
export const basculer = () => { maj(() => { E.reglages.voix = !E.reglages.voix; }); if (!E.reglages.voix) taire(); };
