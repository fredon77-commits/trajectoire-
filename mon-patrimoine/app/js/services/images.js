// Préparer une image avant de la lire : une capture très longue est coupée en morceaux qui se chevauchent, une photo trop lourde est allégée. Tout se passe ici, sur l'appareil.
const LISIBLES = ["image/jpeg", "image/png", "image/webp", "image/gif"], GRAND = 2400, LONG = 2.7;
const genreDe = (b) => (b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b[0] === 0x89 && b[1] === 0x50 ? "image/png" : b[0] === 0x47 && b[1] === 0x49 ? "image/gif" : b[0] === 0x52 && b[8] === 0x57 ? "image/webp" : b[4] === 0x66 && b[5] === 0x74 ? "image/heic" : "application/octet-stream");
const clair = (t) => Object.assign(new Error(t), { clair: true });
const FORMAT = "Je n’arrive pas à ouvrir cette image. Fais une capture d’écran de la photo, puis choisis la capture.";
/** Où couper une image très haute : [{ y, h }], chaque morceau reprend le bas du précédent pour ne perdre aucune ligne. Une image normale : un seul morceau. */
export function morceaux(l, h) {
  if (!(h > l * LONG)) return [{ y: 0, h }]; const pas = Math.round(l * 2), garde = Math.round(l * 0.3), L = [];
  for (let y = 0; ; y += pas - garde) { if (y + pas >= h - garde) { L.push({ y, h: h - y }); return L; } L.push({ y, h: pas }); }
}
async function dessiner(bmp, m, larg) {
  const e = Math.min(1, larg / bmp.width, GRAND / m.h), l = Math.max(1, Math.round(bmp.width * e)), h = Math.max(1, Math.round(m.h * e)), c = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(l, h) : Object.assign(document.createElement("canvas"), { width: l, height: h }), x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, l, h); x.drawImage(bmp, 0, m.y, bmp.width, m.h, 0, 0, l, h);
  const b = c.convertToBlob ? await c.convertToBlob({ type: "image/jpeg", quality: 0.9 }) : await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.9)); if (!b) throw clair(FORMAT); return b;
}
/** octets -> [Blob], prêts à être lus. Lève une phrase claire si l'appareil ne sait pas ouvrir cette image. */
export async function decouper(octets) {
  const type = genreDe(octets), brut = new Blob([octets], { type }); if (typeof createImageBitmap !== "function") { if (LISIBLES.includes(type)) return [brut]; throw clair(FORMAT); }
  let bmp; try { bmp = await createImageBitmap(brut, { imageOrientation: "from-image" }); } catch { throw clair(FORMAT); }
  try {
    const { width: l, height: h } = bmp; if (l < 40 || h < 40) throw clair("Cette image est trop petite pour être lue."); const M = morceaux(l, h); if (M.length > 24) throw clair("Cette capture est trop longue. Coupe-la en deux, puis choisis les deux.");
    return M.length === 1 && LISIBLES.includes(type) && Math.max(l, h) <= GRAND && brut.size < 4e6 ? [brut] : await Promise.all(M.map((m) => dessiner(bmp, m, 1600)));
  } finally { bmp.close?.(); }
}
