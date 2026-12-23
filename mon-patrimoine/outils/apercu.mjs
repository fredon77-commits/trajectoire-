// Prépare la version à essayer dans un navigateur (artefact claude.ai) : node outils/apercu.mjs <dossier de sortie>
import { cpSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
const sortie = process.argv[2]; if (!sortie) throw new Error("Donne un dossier de sortie.");
const app = new URL("../app/", import.meta.url).pathname;
cpSync(app, sortie, { recursive: true });
for (const f of ["sw.js", "manifest.webmanifest"]) rmSync(join(sortie, f), { force: true });
const ix = join(sortie, "index.html");
writeFileSync(ix, readFileSync(ix, "utf8")
  .replace("<title>Mon Patrimoine</title>", `<title>Mon Patrimoine, appli publique</title>\n<meta name="claude:search" content="Application française de budget et de patrimoine, pensée pour le téléphone, en version d'essai. On choisit entre budget seul, budget avec épargne, ou patrimoine complet, on remplit ses étapes du rouge au vert, puis on génère son reste de fin de mois. Simulateurs, foire aux questions, salon et assistante Pépite, une pépite d'or. Autres noms : appli budget, reste à vivre, suivi de patrimoine, MP.">`)
  .replace(/<!-- Seuls les fichiers[^\n]*\n<meta http-equiv="Content-Security-Policy"[^>]*>\n/, "") // claude.ai pose déjà la sienne
  .replace(/<link rel="manifest"[^>]*>\n/, "").replace(/<link rel="apple-touch-icon"[^>]*>\n/, "").replace(/<link rel="preload"[^>]*>\n/, ""));
const L = []; const voir = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? voir(p) : L.push(relative(sortie, p)); }); voir(sortie);
console.log(JSON.stringify(L));
