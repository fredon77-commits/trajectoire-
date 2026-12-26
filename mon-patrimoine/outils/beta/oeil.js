// L'œil de la page d'essai : Claude, avec le compte de la personne, lit les images qu'elle a choisi d'envoyer (services/oeil.js demande son oui avant).
import * as Oeil from "../../app/js/services/oeil.js";
import { OEIL } from "../../serveur/src/consignes.js";

// Une réponse entourée de texte, ou coupée juste après un document complet : on garde ce qui est entier.
export function reparer(t) { const s = String(t || ""), i = s.indexOf("{"), j = s.lastIndexOf("}"); if (i < 0) return null; try { return JSON.parse(s.slice(i, j + 1)); } catch { return null; } }
export const source = (sample) => ({
  nom: "Claude",
  async limites() { const l = (await sample.limits?.())?.images; return l ? { max: l.maxCount || 1 } : null; },
  async lire(images, { signal, jour }) {
    const texte = `${OEIL}\n\nNous sommes le ${jour}. ${images.length > 1 ? `Voici ${images.length} images, numérotées de 1 à ${images.length}.` : "Voici une image, la numéro 1."}`;
    try { return await sample.json(texte, { images, modelTier: "default", cache: false, signal }); } catch (e) { const r = e?.code === "invalid_json" && reparer(e.text); if (r) return r; throw e; }
  },
});
export async function brancherOeil() { try { const s = await globalThis.claude?.use?.("sample"); if (!s?.json) return false; const x = source(s); if (!(await x.limites().catch(() => null))) return false; Oeil.brancher(x); return true; } catch { return false; } }
