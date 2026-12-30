// Fabrique le livre en EPUB, dans le navigateur, sans rien envoyer. EPUB 3, avec une table des matières pour les anciennes liseuses (toc.ncx).
import { COTES, AVANT, LIVRES, SOURCES, TITRE, SOUS_TITRE, RELEVE } from "../contenu/livre.js";
import { mettreEnPage, typo, annees, reserves } from "./livre.js";

// --- l'archive : des fichiers rangés sans compression, « mimetype » en premier, comme le veut le format ---
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export const crc32 = (o) => { let c = 0xffffffff; for (const x of o) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function archive(fichiers) {
  const M = [], C = []; let ici = 0; const poser = (o) => { M.push(o); ici += o.length; };
  const tete = (sig, n, suite) => { const o = new Uint8Array(n), v = new DataView(o.buffer); v.setUint32(0, sig, true); let i = 4; for (const [t, x] of suite) { if (t === 2) v.setUint16(i, x, true); else v.setUint32(i, x, true); i += t; } return o; };
  const DATE = ((2026 - 1980) << 9) | (12 << 5) | 30; // une date fixe : le même livre donne toujours le même fichier
  for (const [nom, contenu] of fichiers) {
    const n = new TextEncoder().encode(nom), o = typeof contenu === "string" ? new TextEncoder().encode(contenu) : contenu, c = crc32(o), debut = ici, commun = [[2, 0], [2, 0], [2, 0], [2, DATE], [4, c], [4, o.length], [4, o.length], [2, n.length], [2, 0]];
    poser(tete(0x04034b50, 30, [[2, 20], ...commun.slice(0, 1), ...commun.slice(1)])); poser(n); poser(o);
    C.push([tete(0x02014b50, 46, [[2, 20], [2, 20], ...commun.slice(0, 1), ...commun.slice(1), [2, 0], [2, 0], [2, 0], [4, 0], [4, debut]]), n]);
  }
  const centre = ici; for (const [t, n] of C) { poser(t); poser(n); }
  poser(tete(0x06054b50, 22, [[2, 0], [2, 0], [2, C.length], [2, C.length], [4, ici - centre], [4, centre], [2, 0]]));
  const r = new Uint8Array(ici); let i = 0; for (const o of M) { r.set(o, i); i += o.length; } return r;
}

// --- les pages ---
const x = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const page = (titre, corps, cl = "") => `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="fr" xml:lang="fr">\n<head><meta charset="UTF-8"/><title>${x(titre)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>\n<body${cl ? ` class="${cl}"` : ""}>\n${corps}\n</body>\n</html>\n`;
const STYLE = `body{font-family:serif;line-height:1.5;margin:5%}h1,h2,h3{line-height:1.2;text-align:left;page-break-after:avoid;break-after:avoid}h1{font-size:1.7em;margin:.6em 0 1em}h3{font-size:1.15em;margin:1.6em 0 .4em}p{margin:0 0 .8em}ul{padding-left:1.1em;margin:0 0 1em}li{margin:0 0 .5em}.rang{font-size:.85em;margin:0}.lv-ex,.lv-toi{border-left:3px solid;padding:.1em 0 .1em .9em;margin:1.2em 0;page-break-inside:avoid;break-inside:avoid}.lv-ex p,.lv-toi p{margin:.2em 0}.lv-info{font-size:.9em;font-style:italic;margin:1em 0}table{border-collapse:collapse;width:100%;margin:1em 0;font-size:.92em}th,td{border-bottom:1px solid;padding:.4em .3em;text-align:left;vertical-align:top}.couv{margin:0;padding:0;text-align:center}.couv img{max-width:100%;height:auto}.titre{text-align:center;margin-top:22%}.titre h1,.titre p{text-align:center}.partie{text-align:center;margin-top:35%}.partie h1,.partie p{text-align:center}`;
const eur = (c) => `${(c / 100).toLocaleString("fr-FR", { maximumFractionDigits: 0 }).replace(/\s/g, "\u00a0")}\u00a0€`;
/** Sur une liseuse on ne touche pas aux curseurs : chaque outil devient une ligne ou un tableau à lire. */
export const outilALire = (nom) => mettreEnPage(nom === "heure" ? [{ info: "Le calcul : (salaire net − ce que coûte le travail) ÷ (heures payées + heures de trajet et de préparation). L’outil est dans Mon Cap, au même chapitre." }]
  : nom === "duree" ? [{ info: `Avec les mêmes hypothèses : 5 % épargnés, ${Math.round(annees(0.05))} ans ; 15 %, ${Math.round(annees(0.15))} ans ; 25 %, ${Math.round(annees(0.25))} ans ; 35 %, ${Math.round(annees(0.35))} ans.` }]
  : [{ t: { tete: ["Dépenses par mois", "Retrait de 4 %", "Retrait de 3 %"], rangs: [100000, 200000, 250000, 300000].map((m) => { const R = reserves(m); return [eur(m), eur(R[0].somme), eur(R[2].somme)]; }) } }]);

/** Le fichier EPUB, en octets. couverture : un JPEG en octets. editeur : le nom à écrire en première page, quand il est connu. */
export function fabriquer({ couverture = null, editeur = "" } = {}) {
  const P = []; const ajouter = (id, titre, html, { cl = "", niveau = 1 } = {}) => P.push({ id, titre, niveau, html: page(titre, html, cl) });
  ajouter("titre", TITRE, `<div class="titre"><h1>${TITRE}</h1><p>${typo(SOUS_TITRE)}</p><p>Signé Pépite</p></div><div style="margin-top:25%">${mettreEnPage([AVANT.corps[2], `Éditeur responsable : ${editeur || "[à compléter avant la mise en vente]"}.`, `Chiffres relevés le ${RELEVE}. Copie pour ton usage personnel.`])}</div>`);
  ajouter("avant", AVANT.titre, `<h1>${typo(AVANT.titre)}</h1>${mettreEnPage(AVANT.corps)}`);
  for (const c of COTES) {
    ajouter(`cote-${c.id}`, c.nom, `<div class="partie"><h1>${c.nom}</h1><p>${typo(c.dit)}</p></div>${c.id === "fire" ? mettreEnPage([AVANT.corps[3]]) : ""}`);
    c.chapitres.forEach((k, i) => ajouter(`${c.id}-${k.id}`, k.titre, `<p class="rang">${c.nom}, ${i + 1} sur ${c.chapitres.length}</p><h1>${typo(k.titre)}</h1>${mettreEnPage(k.corps, outilALire)}`, { niveau: 2 }));
  }
  ajouter("livres", LIVRES.titre, `<h1>${typo(LIVRES.titre)}</h1>${mettreEnPage(LIVRES.corps)}`);
  ajouter("sources", "D’où viennent les chiffres", `<h1>D’où viennent les chiffres</h1><p>Relevés le ${RELEVE}. Ils bougent : vérifie avant de décider.</p><ul>${SOURCES.map(([quoi, qui, url]) => `<li>${typo(x(quoi))}\u00a0: ${url ? `<a href="${x(url)}">${typo(x(qui))}</a>` : typo(x(qui))}</li>`).join("")}</ul>`);
  const f = (p) => `${p.id}.xhtml`, UID = "urn:uuid:6d2f6b0e-5a1c-4f0e-9d3b-10c0ca902026";
  const nav = () => { let r = "<ol>", ouvert = false; P.forEach((p, i) => { const s = P[i + 1]; r += `<li><a href="${f(p)}">${x(p.titre)}</a>`; if (p.niveau === 1 && s?.niveau === 2) { r += "<ol>"; ouvert = true; } else { r += "</li>"; if (ouvert && s?.niveau !== 2) { r += "</ol></li>"; ouvert = false; } } }); return `${r}</ol>`; };
  const ncx = () => { let n = 0, r = ""; P.forEach((p, i) => { const s = P[i + 1]; r += `<navPoint id="n${++n}" playOrder="${n}"><navLabel><text>${x(p.titre)}</text></navLabel><content src="${f(p)}"/>`; if (!(p.niveau === 1 && s?.niveau === 2)) { r += "</navPoint>"; if (p.niveau === 2 && s?.niveau !== 2) r += "</navPoint>"; } }); return r; };
  const M = [["nav", "nav.xhtml", "application/xhtml+xml", ' properties="nav"'], ["ncx", "toc.ncx", "application/x-dtbncx+xml", ""], ["style", "style.css", "text/css", ""], ...(couverture ? [["couv-image", "couverture.jpg", "image/jpeg", ' properties="cover-image"'], ["couverture", "couverture.xhtml", "application/xhtml+xml", ""]] : []), ...P.map((p) => [p.id, f(p), "application/xhtml+xml", ""])];
  const opf = `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="fr"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${UID}</dc:identifier><dc:title>${TITRE}</dc:title><dc:language>fr</dc:language><dc:creator>Pépite, le personnage de Mon Cap</dc:creator>${editeur ? `<dc:publisher>${x(editeur)}</dc:publisher>` : ""}<dc:description>${x(SOUS_TITRE)}. Guide écrit avec une intelligence artificielle.</dc:description><dc:date>2026-12-30</dc:date><meta property="dcterms:modified">2026-12-30T00:00:00Z</meta>${couverture ? '<meta name="cover" content="couv-image"/>' : ""}</metadata><manifest>${M.map(([id, h, t, p]) => `<item id="${id}" href="${h}" media-type="${t}"${p}/>`).join("")}</manifest><spine toc="ncx">${couverture ? '<itemref idref="couverture"/>' : ""}${P.map((p) => `<itemref idref="${p.id}"/>`).join("")}</spine></package>`;
  return archive([
    ["mimetype", "application/epub+zip"],
    ["META-INF/container.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/livre.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`],
    ["OEBPS/livre.opf", opf], ["OEBPS/style.css", STYLE],
    ["OEBPS/nav.xhtml", page("Sommaire", `<nav epub:type="toc" id="toc"><h1>Sommaire</h1>${nav()}</nav>`)],
    ["OEBPS/toc.ncx", `<?xml version="1.0" encoding="UTF-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="fr"><head><meta name="dtb:uid" content="${UID}"/><meta name="dtb:depth" content="2"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head><docTitle><text>${TITRE}</text></docTitle><navMap>${ncx()}</navMap></ncx>`],
    ...(couverture ? [["OEBPS/couverture.jpg", couverture], ["OEBPS/couverture.xhtml", page("Couverture", `<div><img src="couverture.jpg" alt="${TITRE}, signé Pépite"/></div>`, "couv")]] : []),
    ...P.map((p) => [`OEBPS/${f(p)}`, p.html]),
  ]);
}
