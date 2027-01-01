// L'œil de Pépite : lire des photos, des captures d'écran et des PDF scannés. Elle le fait seule, sur l'appareil : aucune image ne part, aucune autre intelligence artificielle ne s'en mêle.
//   regard.js lit les mots, calculs/lecture/ensemble.js comprend l'écran ou le relevé, vu.js relit et calcule. Une image où rien n'a été lu est toujours dite.
import { auj } from "../etat.js";
import { ensemble } from "../calculs/lecture/ensemble.js";
import { programme } from "../calculs/lecture/programme.js";
import * as Regard from "./regard.js";
import { sansIA } from "../sans-ia.js";

let lecteur = Regard; /** Un faux lecteur, pour les essais. */ export const brancher = (r) => { lecteur = r || Regard; };
export const possible = () => !sansIA() && lecteur.possible(), preparer = () => (sansIA() ? undefined : lecteur.preparer?.());
const TYPES = [["image/jpeg", 0xff, 0xd8], ["image/png", 0x89, 0x50], ["image/gif", 0x47, 0x49], ["image/webp", 0x52, 0x49]], typeDe = (b) => TYPES.find(([, x, y]) => b[0] === x && b[1] === y)?.[0] || (b[4] === 0x66 && b[5] === 0x74 ? "image/heic" : "");
const VIDE = "Je n’y vois ni compte, ni opération, ni placement. Essaie avec une capture où on voit les noms et les montants.", FLOU = "Je n’arrive pas à lire les montants sur cette image. Reprends-la bien droite et bien nette, ou fais une capture d’écran.";

// Un fichier à la fois : les achats déjà faits, avec leur date, restent un relevé. Un écran de versements programmés est un plan. Une liste avec des quantités est un portefeuille.
async function enDca(L, jour) {
  const R = []; for (const [i, f] of L.entries()) {
    const D = await ensemble([f], { jour }), P = f.pages.map((p) => programme(p, { nom: f.nom })).filter(Boolean), dit = P.filter((p) => p.dit && !p.passe), releve = D.filter((d) => d.genre === "operations");
    const titres = D.filter((d) => d.lu?.lignes.some((l) => l.quantite > 0 || l.cout > 0)), plans = dit.length && !(releve.length && !dit.some((p) => p.lignes.some((l) => l.chaque))) ? dit : !releve.length && !titres.length ? P.filter((p) => !p.passe) : [];
    if (plans.length) R.push({ genre: "programme", images: [i + 1], lu: { dit: dit.length > 0, lignes: plans.flatMap((p) => p.lignes.map((l) => ({ ...l, plateforme: p.etablissement || "", enveloppe: p.enveloppe || "" }))) } }); else R.push(...D.map((d) => ({ ...d, images: [i + 1] })));
  } return R;
}

/** fichiers : [{ nom, octets, genre: "image" ou "pdf", motDePasse? }]. suivre({ fait, total, part, nom }) pendant la lecture. signal : pour arrêter.
 * dca : la personne importe son DCA. Un écran de versements programmés devient alors un document { genre: "programme", lu } (voir programme.js).
 * -> { documents: ce que ranger() a compris, chacun avec noms et nom, rates: [{ nom, texte }], arret: "stop", une phrase quand rien n'a pu être ouvert, ou null } */
export async function lire(fichiers, { suivre = () => {}, signal, dca = false } = {}) {
  const pieces = [], rates = [], jour = auj(), stop = () => signal?.aborted;
  for (const f of fichiers) {
    try { const B = f.genre === "pdf" ? await (await import("../calculs/lecture/pdf.js")).enImages(f.octets, { motDePasse: f.motDePasse }) : [new Blob([f.octets], { type: typeDe(f.octets) })]; for (const b of B) { b.name = f.nom; pieces.push({ f, b }); } if (B.coupe) rates.push({ nom: f.nom, texte: B.coupe }); }
    catch (e) { rates.push({ nom: f.nom, texte: e?.message || FLOU }); }
    if (stop()) return { documents: [], rates, arret: "stop" };
  }
  if (!pieces.length) return { documents: [], rates, arret: null };
  const ici = new Map(); for (const p of pieces) ici.set(p.f, (ici.get(p.f) || 0) + 1); // un PDF compte pour un seul document, quel que soit son nombre de pages
  const pages = (n) => { let i = 0, k = 0; for (const c of ici.values()) { if (i + c > n) break; i += c; k++; } return k; };
  let R; try { R = await lecteur.lire(pieces.map((p) => p.b), { signal, jour, suivre: (s) => suivre({ ...s, fait: pages(s.fait), total: ici.size }) }); } catch (e) { if (stop() || e?.name === "AbortError") return { documents: [], rates, arret: "stop" }; throw e; }
  // La même panne partout : ce n'est pas l'image, c'est la lecture qui n'a pas pu se faire.
  const pannes = R.map((r) => r.erreur).filter(Boolean); if (pannes.length === R.length && new Set(pannes).size === 1 && /chargé|arrêtée|navigateur/.test(pannes[0])) return { documents: [], rates, arret: pannes[0] };
  const F = [...ici.keys()], L = F.map((f) => ({ nom: f.nom, pages: R.filter((r, i) => pieces[i].f === f && r.mots.length) })), documents = await (dca ? enDca(L, jour) : ensemble(L, { jour })), vus = new Set(documents.flatMap((d) => d.images));
  for (const [i, f] of F.entries()) { const e = R.filter((r, k) => pieces[k].f === f).map((r) => r.erreur).filter(Boolean); if (!vus.has(i + 1)) rates.push({ nom: f.nom, texte: e[0] || (L[i].pages.some((p) => p.mots.filter((m) => /\d/.test(m.s)).length > 3) ? FLOU : VIDE) }); else if (e.length) rates.push({ nom: f.nom, texte: `${e.length > 1 ? `${e.length} pages n’ont pas pu être lues` : "Une page n’a pas pu être lue"}. Le reste est là.` }); }
  return { documents: documents.map((d) => { const N = d.images.map((n) => F[n - 1].nom); return { ...d, noms: N, nom: N.length > 1 ? `${N.length} images` : N[0] }; }), rates, arret: null };
}
