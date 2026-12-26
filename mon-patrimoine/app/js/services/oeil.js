// L'œil de Pépite : lire des photos, des captures d'écran et des PDF scannés. Ton navigateur ne sait pas le faire : c'est une IA branchée (outils/beta/oeil.js : Claude) qui recopie ce qu'elle voit, et seulement après un oui.
//   accord   E.reglages.photos : { oui, le, v }. Il vaut un an, et pour ce texte-là (VERSION). Il se retire dans Plus.
//   source   { nom, limites() -> { max } ou null, lire(images, { signal }) -> l'objet lu }. Sans elle, une image reste refusée comme avant.
// Elle recopie, vu.js relit et calcule. Une photo où rien n'a été lu est toujours dite.
import { E, maj, auj } from "../etat.js";
import { ranger } from "../calculs/lecture/vu.js";
import { decouper } from "./images.js";

export const VERSION = 1; const PAR = 4, ENSEMBLE = 2, DELAI = 150000;
let source = null; export const brancher = (s) => { source = s; };
export const possible = () => !!source, nom = () => source?.nom || "une IA";
export const accord = () => { const p = E.reglages.photos; return !!p?.oui && p.v === VERSION && p.le <= auj() && (Date.parse(auj()) - Date.parse(p.le)) / 864e5 <= 365; };
export const accorder = (oui) => maj(() => { if (oui) E.reglages.photos = { oui: true, le: auj(), v: VERSION }; else delete E.reglages.photos; });

const DITS = { not_granted: "Claude n’a pas eu ton accord. Touche « Réessayer », puis accepte la demande de Claude.", sampling_disabled: "Ton compte Claude ne permet pas à une page de lui parler. Prends plutôt le PDF ou le CSV de ta banque.", images_unavailable: "Claude ne peut pas lire d’images ici. Ouvre le site dans l’appli Claude ou sur claude.ai, avec ton compte.", rate_limited: "Tu as atteint la limite de ton compte Claude pour l’instant. Réessaie un peu plus tard.", session_expired: "Ta connexion à Claude a expiré. Recharge la page, puis réessaie.", image_rejected: "Claude n’a pas pu ouvrir cette image. Essaie avec une capture d’écran plus nette.", refused: "Claude n’a pas voulu lire cette image. Vérifie que c’est bien un compte ou un relevé.", delai: "Ça a pris trop de temps. Réessaie avec moins d’images à la fois." };
export const raison = (e) => DITS[e?.code] || (e?.clair ? e.message : "Je n’ai pas réussi à lire ces images. Réessaie dans une minute.");
// Ces refus-là valent pour toutes les images : inutile d'essayer la suivante.
const TOUT = ["not_granted", "sampling_disabled", "images_unavailable", "rate_limited", "session_expired"];

/** fichiers : [{ nom, octets, genre: "image" ou "pdf", motDePasse? }]. suivre(fait, total) à chaque lot lu. signal : pour arrêter.
 * -> { documents: ce que ranger() a compris, chacun avec noms et nom, rates: [{ nom, texte }], arret: le code d'un refus général ou null } */
export async function lire(fichiers, { suivre = () => {}, signal } = {}) {
  const pieces = [], rates = [], documents = []; let arret = null;
  for (const f of fichiers) {
    try { const B = f.genre === "pdf" ? await (await import("../calculs/lecture/pdf.js")).enImages(f.octets, { motDePasse: f.motDePasse }) : await decouper(f.octets); B.forEach((blob) => pieces.push({ f, blob })); if (B.coupe) rates.push({ nom: f.nom, texte: B.coupe }); }
    catch (e) { rates.push({ nom: f.nom, texte: e?.clair || e?.constructor?.name === "Refus" ? e.message : raison(e) }); }
    if (signal?.aborted) return { documents, rates, arret: "stop" };
  }
  if (!pieces.length) return { documents, rates, arret };
  const lim = await source.limites().catch(() => null); if (!lim) return { documents, rates, arret: "images_unavailable" };
  // Les morceaux d'une même capture restent ensemble, sinon une ligne coupée se perdrait.
  const max = Math.max(1, Math.min(PAR, lim.max || PAR)), LOTS = []; for (const f of new Set(pieces.map((p) => p.f))) { const L = pieces.filter((p) => p.f === f), d = LOTS.at(-1); if (d && d.length + L.length <= max) d.push(...L); else for (let i = 0; i < L.length; i += max) LOTS.push(L.slice(i, i + max)); }
  const jour = auj(), vus = new Set(), dits = new Map(); let fait = 0; suivre(0, fichiers.length);
  const voir = async (lot) => {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), DELAI), couper = () => stop.abort(); signal?.addEventListener("abort", couper);
    try { const r = await source.lire(lot.map((p) => p.blob), { signal: stop.signal, jour }); return ranger(r, { jour }).map((d) => { const F = [...new Set((d.images.length ? d.images.map((n) => lot[n - 1]) : lot).filter(Boolean).map((p) => p.f))]; return { ...d, F: F.length ? F : [...new Set(lot.map((p) => p.f))] }; }); }
    catch (e) { if (signal?.aborted) throw Object.assign(new Error("stop"), { code: "stop" }); throw stop.signal.aborted ? Object.assign(new Error("délai"), { code: "delai" }) : e; }
    finally { clearTimeout(t); signal?.removeEventListener("abort", couper); }
  };
  const garder = (L) => { for (const d of L) { d.F.forEach((f) => vus.add(f)); documents.push(d); } }, noter = (lot, e) => { for (const p of lot) if (!dits.has(p.f)) dits.set(p.f, raison(e)); if (TOUT.includes(e?.code) || e?.code === "stop") arret ??= e.code; };
  const file = [...LOTS]; async function ouvrier() {
    for (let lot; !arret && !signal?.aborted && (lot = file.shift()); ) {
      try { garder(await voir(lot)); }
      // Une réponse abîmée sur plusieurs images : une par une, une seule fois.
      catch (e) { if (e?.code === "invalid_json" && lot.length > 1) { for (const p of lot) { if (arret) break; try { garder(await voir([p])); } catch (x) { noter([p], x); } } } else noter(lot, e); }
      fait += new Set(lot.map((p) => p.f)).size; suivre(Math.min(fait, fichiers.length), fichiers.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(ENSEMBLE, LOTS.length) }, ouvrier)); if (signal?.aborted) arret = "stop";
  if (arret !== "stop") for (const f of new Set(pieces.map((p) => p.f))) if (!vus.has(f) && !(arret && !dits.has(f))) rates.push({ nom: f.nom, texte: dits.get(f) || "Je n’y vois ni compte, ni opération, ni placement. Essaie avec une capture où on voit les noms et les montants." });
  return { documents: documents.map(({ F, ...d }) => ({ ...d, noms: F.map((f) => f.nom), nom: F.length > 1 ? `${F.length} images` : F[0].nom })), rates, arret };
}
