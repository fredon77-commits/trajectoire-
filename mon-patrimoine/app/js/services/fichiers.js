import { greffon, natif } from "./natif.js";
// Enregistre un fichier : feuille de partage sur Android, téléchargement ailleurs.
export async function enregistrer(nom, contenu, type = "application/json") {
  if (natif()) {
    const F = greffon("Filesystem"), S = greffon("Share"); if (!F || !S) throw new Error("partage indisponible");
    const { uri } = await F.writeFile({ path: nom, data: contenu, directory: "CACHE", encoding: "utf8" });
    await S.share({ title: nom, files: [uri], dialogTitle: "Où ranger ce fichier ?" }); return "partage";
  }
  if (globalThis.claude?.use) { // aperçu publié sur claude.ai : le téléchargement passe par la page hôte
    const D = await globalThis.claude.use("downloads"); if (!D) throw new Error("téléchargement indisponible"); await D.save({ filename: nom, data: new Blob([contenu], { type }) }); return "fichier";
  }
  const u = URL.createObjectURL(new Blob([contenu], { type })), a = Object.assign(document.createElement("a"), { href: u, download: nom }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); return "fichier";
}
/** Sur Android, un fichier partagé passe par le cache, en clair. On l'efface au lancement suivant : l'appli qui l'a reçu a eu le temps de le lire. */
export async function menage() { const F = greffon("Filesystem"); if (!natif() || !F) return; const { files = [] } = await F.readdir({ path: "", directory: "CACHE" }); for (const f of files) if (/^mon-cap-/.test(f.name)) await F.deleteFile({ path: f.name, directory: "CACHE" }).catch(() => {}); }
export const lireFichier = async (f) => { const b = new Uint8Array(await f.arrayBuffer()); try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("windows-1252").decode(b); } };
export async function copier(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* repli */ }
  try { const z = Object.assign(document.createElement("textarea"), { value: t }); z.style.cssText = "position:fixed;opacity:0"; document.body.append(z); z.select(); const r = document.execCommand("copy"); z.remove(); return r; } catch { return false; }
}
/** Dans le même geste qu'un lien qui s'ouvre : la copie part tout de suite, avant que l'autre appli prenne la main. */
export function copierVite(t) {
  const suite = globalThis.navigator?.clipboard?.writeText?.(t); let r = false;
  try { const z = Object.assign(document.createElement("textarea"), { value: t }); z.style.cssText = "position:fixed;opacity:0"; document.body.append(z); z.select(); r = document.execCommand("copy"); z.remove(); } catch { /* l'autre façon répondra */ }
  return suite ? suite.then(() => true, () => r) : Promise.resolve(r);
}
