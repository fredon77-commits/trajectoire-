// L'ouvrier du lecteur d'images. Il travaille à part, pour que l'écran reste fluide, et sans internet : tout ce qu'il lit reste sur l'appareil.
// Reçoit { id, pgm, psm, liste } et rend { id, mots: [{ t, c, x0, y0, x1, y1 }] } ou { id, erreur }. { repos: true } rend la mémoire. Prévient { pret: true } une fois ses fichiers chargés.
"use strict";
(() => {
  // Un petit programme qui demande une addition sur seize cases à la fois : l'appareil dit s'il sait le faire. Sinon, on prend le moteur simple.
  const rapide = (() => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } })();
  importScripts(rapide ? "ocr-coeur-simd.js" : "ocr-coeur.js", "ocr-langue.js");
  let moteur = null; // { TM, api }
  async function ouvrir() {
    const TM = await self.TesseractCore({ TesseractProgress() {} }), T = atob(self.OCR_LANGUE), L = new Uint8Array(T.length); for (let i = 0; i < T.length; i++) L[i] = T.charCodeAt(i);
    TM.FS.writeFile("/fra.traineddata", L); const api = new TM.TessBaseAPI(); if (api.Init("/", "fra", 1)) throw new Error("ouverture"); return { TM, api };
  }
  function lire({ TM, api }, { pgm, psm = 11, liste = "" }) {
    TM.FS.writeFile("/input", pgm); api.SetVariable("tessedit_pageseg_mode", String(psm)); api.SetPageSegMode(psm); api.SetVariable("tessedit_char_whitelist", liste); api.SetVariable("user_defined_dpi", "300");
    if (api.SetImageFile(1, 0) === 1) throw new Error("image"); api.Recognize(null); const mots = [];
    for (const b of JSON.parse(api.GetJSONText()).blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) mots.push({ t: w.text, c: Math.round(w.confidence), x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 });
    return mots;
  }
  let suite = Promise.resolve(); // une demande après l'autre
  self.onmessage = ({ data }) => { suite = suite.then(async () => {
    if (data.repos) { try { moteur?.api.End(); } catch { /* déjà fermé */ } moteur = null; return; }
    try { moteur ||= await ouvrir(); self.postMessage({ id: data.id, mots: lire(moteur, data) }); }
    catch (e) { moteur = null; self.postMessage({ id: data.id, erreur: String(e?.message || e).slice(0, 200) }); }
  }); };
  self.postMessage({ pret: true, rapide });
})();
