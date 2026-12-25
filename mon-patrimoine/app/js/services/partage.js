// Ce qui vient d'une autre appli : un texte copié, ou envoyé par « Partager » d'Android. Toujours sur un geste de la personne, jamais en douce.
// presse() -> le texte copié (refus : une erreur). peutLire() : vrai si ce téléphone peut coller tout seul. copieLe() -> l'heure de la dernière copie, sans lire le texte, ou 0.
// surPartage(f) : f({ texte }) ou f({ fichier }) quand on partage quelque chose vers Mon Cap.
import { greffon, natif } from "./natif.js";

const P = () => (natif() ? greffon("Partage") : null);
export const peutLire = () => !!P() || typeof globalThis.navigator?.clipboard?.readText === "function";
export async function presse() { const g = P(); return g ? String((await g.presse())?.texte ?? "") : navigator.clipboard.readText(); }
export async function copieLe() { try { return +(await P()?.copie())?.quand || 0; } catch { return 0; } }
// Un fichier arrive en base64 : on en refait un vrai fichier, comme s'il avait été choisi à la main.
export function enFichier({ nom, type = "", donnees }) { const b = atob(donnees), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return new File([o], String(nom || "fichier").slice(0, 120), { type }); }
export function surPartage(f) {
  P()?.addListener?.("recu", (x) => { try { if (typeof x?.texte === "string" && x.texte.trim()) f({ texte: x.texte }); else if (x?.donnees) f({ fichier: enFichier(x) }); else if (x?.souci) f({ souci: x.souci }); } catch { f({ souci: "illisible" }); } });
}
