// Lire des papiers en texte simple, sur l'appareil : PDF, photo ou capture. Rien ne part, et rien n'est gardé ici : l'appelant prend quelques montants, le reste est oublié.
import * as Regard from "./regard.js";
import { enTextes } from "../calculs/lecture/ensemble.js";
import { enCellules, enImages, lirePdf } from "../calculs/lecture/pdf.js";

let lecteur = Regard; /** Un faux lecteur, pour les essais. */ export const brancher = (r) => { lecteur = r || Regard; };
const POIDS = 40e6, estPdf = (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;
const enLignes = (R) => enCellules(R.filter((r) => r.mots.length).map(enTextes));
/** fichiers : File ou Blob. -> [{ nom, lignes: [[cellules]], erreur }], dans l'ordre. */
export async function lirePapiers(fichiers, { suivre = () => {}, signal = null } = {}) {
  const F = [...fichiers], S = []; for (const [i, f] of F.entries()) {
    const r = { nom: f.name || `document ${i + 1}`, lignes: [], erreur: null }; S.push(r); if (signal?.aborted) break; const part = (p) => suivre((i + p) / F.length); part(0.02);
    try {
      if (f.size > POIDS) throw new Error("Ce fichier est trop lourd. Fais plutôt une capture de la page utile."); const b = new Uint8Array(await f.arrayBuffer()); let B = [f];
      if (estPdf(b)) { try { r.lignes = await lirePdf(b, { textes: true }); part(1); continue; } catch (e) { if (!e?.image) throw e; B = await enImages(b, { max: 8 }); } }
      const R = await lecteur.lire(B, { signal, suivre: (s) => part(Math.min(0.99, s.part || 0)) }); r.lignes = enLignes(R); if (!r.lignes.length) r.erreur = R.map((x) => x.erreur).find(Boolean) || "Je ne vois pas de texte sur cette image.";
    } catch (e) { if (e?.name === "AbortError") break; r.erreur = e?.motDePasse ? "Ce PDF est protégé par un mot de passe. Fais une capture de la page, puis choisis la capture." : e?.message && e.message.length < 200 ? e.message : "Je n’arrive pas à lire ce document."; }
    part(1);
  }
  lecteur.finir?.(); return S;
}
