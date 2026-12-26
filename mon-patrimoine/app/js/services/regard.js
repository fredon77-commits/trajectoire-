// Le regard de Pépite : lire une image sur l'appareil, sans internet et sans rien envoyer. Le lecteur (app/lib/ocr-*.js) tourne dans un ouvrier, à part, pour que l'écran reste fluide.
//   preparer()                         charge le lecteur d'avance, sans jamais lever d'erreur : ensuite, plus besoin d'internet
//   possible()                         l'appareil sait lire une image
//   lire(fichiers, { suivre, signal }) -> [{ nom, l, h, mots, ms, erreur }], un par fichier, dans l'ordre. mots : voir calculs/lecture/lecteur.js
//   finir()                            rend la mémoire ; le lecteur reste prêt
import { lireImage } from "../calculs/lecture/lecteur.js";
import { HAUT, TROP, rangeeVide, taille } from "../calculs/lecture/coupes.js";

const clair = (t) => Object.assign(new Error(t), { clair: true }), arret = () => Object.assign(new Error("Lecture arrêtée."), { name: "AbortError" });
const FORMAT = "Je n’arrive pas à ouvrir cette image. Fais une capture d’écran de la photo, puis choisis la capture.", CHARGE = "Le lecteur d’images n’est pas encore chargé. Il lui faut internet la toute première fois, ensuite il s’en passe.", PANNE = "La lecture de cette image s’est arrêtée. Réessaie, avec une image à la fois si besoin.";
const PATIENCE = 90000; let equipe = [];
export const possible = () => typeof Worker === "function" && typeof WebAssembly === "object" && (typeof OffscreenCanvas === "function" || typeof document === "object");

function embaucher() {
  const w = new Worker(new URL("../../lib/ocr-ouvrier.js", import.meta.url)), attente = new Map(); let n = 0, ok, non; const o = { libre: true, vivant: true, pret: new Promise((a, b) => { ok = a; non = b; }) }; o.pret.catch(() => {});
  o.renvoyer = (e) => { if (!o.vivant) return; o.vivant = false; w.terminate(); non(e); for (const d of attente.values()) { clearTimeout(d.t); d.non(e); } attente.clear(); equipe = equipe.filter((x) => x !== o); };
  const lent = setTimeout(() => o.renvoyer(clair(CHARGE)), PATIENCE); o.pret.then(() => clearTimeout(lent), () => clearTimeout(lent));
  w.onmessage = ({ data }) => { if (data.pret) return ok(); const d = attente.get(data.id); if (!d) return; attente.delete(data.id); clearTimeout(d.t); data.erreur ? d.non(clair(PANNE)) : d.ok(data.mots); };
  w.onerror = (e) => { e.preventDefault?.(); o.renvoyer(clair(attente.size ? PANNE : CHARGE)); };
  o.lire = async (pgm, { psm, liste } = {}) => { await o.pret; if (!o.vivant) throw clair(PANNE); return new Promise((bon, mal) => { const id = ++n; attente.set(id, { ok: bon, non: mal, t: setTimeout(() => o.renvoyer(clair(PANNE)), PATIENCE) }); w.postMessage({ id, pgm, psm, liste }, [pgm.buffer]); }); };
  o.lacher = () => { for (const d of attente.values()) { clearTimeout(d.t); d.non(arret()); } attente.clear(); }; // on n'attend plus la réponse, mais le lecteur reste chargé : il resservira sans internet
  o.repos = () => w.postMessage({ repos: true }); equipe.push(o); return o;
}
export function preparer() { try { if (possible() && !equipe.length) embaucher(); } catch { /* on redira au moment de lire */ } return equipe[0]?.pret.then(() => true, () => false) ?? Promise.resolve(false); }
export const finir = () => { for (const o of equipe.slice(1)) o.renvoyer(arret()); equipe[0]?.repos(); };

// --- de l'image aux points ---
async function ouvrir(fichier) {
  if (typeof createImageBitmap === "function") try { return await createImageBitmap(fichier, { imageOrientation: "from-image" }); } catch { /* deuxième façon */ }
  if (typeof document !== "object") throw clair(FORMAT); const url = URL.createObjectURL(fichier); try { const i = new Image(); i.src = url; await i.decode(); return i; } catch { throw clair(FORMAT); } finally { URL.revokeObjectURL(url); }
}
function points(img, L, H, l, y, h, haut) { // un morceau de l'image, déjà à la bonne taille, sur fond blanc
  const c = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(l, haut) : Object.assign(document.createElement("canvas"), { width: l, height: haut }), x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingQuality = "high"; x.fillStyle = "#fff"; x.fillRect(0, 0, l, haut); const e = H / h; x.drawImage(img, 0, y * e, L, haut * e, 0, 0, l, haut); return x.getImageData(0, 0, l, haut);
}
async function* morceaux(fichier) { // { y, image }, l'un après l'autre : jamais toute une longue capture en mémoire
  const img = await ouvrir(fichier), L = img.width || img.naturalWidth, H = img.height || img.naturalHeight;
  try {
    if (L < 40 || H < 40) throw clair("Cette image est trop petite pour être lue."); const { l, h } = taille(L, H); if (h > HAUT * TROP) throw clair("Cette capture est trop longue. Coupe-la en deux, puis choisis les deux.");
    for (let y = 0; y < h;) { const reste = h - y, haut = Math.min(reste, HAUT); let image = points(img, L, H, l, y, h, haut); if (reste > haut) { const k = rangeeVide(image, Math.round(haut * 0.7), haut); image = { data: image.data.subarray(0, k * l * 4), width: l, height: k }; } yield { y, image, l, h }; y += image.height; }
  } finally { img.close?.(); }
}

const souffle = () => new Promise((ok) => setTimeout(ok, 0));
export async function lire(fichiers, { suivre = () => {}, signal = null } = {}) {
  const F = [...fichiers], R = F.map((f) => ({ nom: f.name || "", l: 0, h: 0, mots: [], ms: 0, erreur: null })), parts = F.map(() => 0); let suivant = 0, vu = 0; if (!F.length) return R; if (signal?.aborted) throw arret(); if (!possible()) return R.map((r) => ({ ...r, erreur: "Ce navigateur ne sait pas lire les images. Mets-le à jour, ou ouvre le site avec Chrome." }));
  const dire = (i, part) => { parts[i] = Math.max(parts[i], part); suivre({ fait: parts.filter((p) => p >= 1).length, total: F.length, nom: R[i].nom, part: parts.reduce((a, b) => a + b, 0) / F.length }); };
  const stop = () => { for (const o of equipe) o.lacher(); }; signal?.addEventListener("abort", stop, { once: true });
  // Deux images à la fois quand l'appareil le permet. Si le deuxième ouvrier ne vient pas, le premier fait tout.
  const seul = F.length < 2 || (navigator.hardwareConcurrency || 2) < 4 || (navigator.deviceMemory || 4) < 4;
  const travailler = async (renfort) => {
    let o = renfort ? null : equipe[0]; if (renfort) { o = equipe[1] || embaucher(); try { await o.pret; } catch { return; } }
    while (suivant < F.length && !signal?.aborted) {
      const i = suivant++, r = R[i], t0 = Date.now(); dire(i, 0.01);
      try {
        for await (const { y, image, l, h } of morceaux(F[i])) { if (signal?.aborted) break; if (!o?.vivant) o = embaucher(); await o.pret; await souffle(); const X = await lireImage(image, o.lire, { suivre: (p) => dire(i, Math.min(0.99, (y + p * image.height) / h)) }); r.l = l; r.h = h; r.mots.push(...X.mots.map((m) => ({ ...m, y: m.y + y, y1: m.y1 + y }))); }
        if (!r.mots.length) r.erreur = "Je ne vois pas de texte sur cette image.";
      } catch (e) { if (signal?.aborted) break; r.mots = []; r.erreur = e?.clair ? e.message : PANNE; }
      r.ms = Date.now() - t0; vu++; dire(i, 1);
    }
  };
  try { if (!equipe.length) embaucher(); await Promise.all([travailler(false), ...(seul ? [] : [travailler(true)])]); } finally { signal?.removeEventListener("abort", stop); finir(); }
  if (signal?.aborted) throw arret(); return R;
}
