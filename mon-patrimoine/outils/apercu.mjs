// Prépare la version à essayer dans un navigateur (artefact claude.ai) : node outils/apercu.mjs <dossier de sortie>
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
const sortie = process.argv[2]; if (!sortie) throw new Error("Donne un dossier de sortie.");
const app = new URL("../app/", import.meta.url).pathname;
cpSync(app, sortie, { recursive: true });
for (const f of ["sw.js", "manifest.webmanifest"]) rmSync(join(sortie, f), { force: true });
// La bêta privée lit CoinGecko : ces fichiers viennent de outils/beta et n'existent nulle part dans app/. Capacités à déclarer dans la page : DECLARATION, dans outils/beta/pont.js.
const beta = new URL("beta/", import.meta.url).pathname; mkdirSync(join(sortie, "js/beta"), { recursive: true });
for (const f of readdirSync(beta)) writeFileSync(join(sortie, "js/beta", f), readFileSync(join(beta, f), "utf8").replaceAll('"../../app/js/', '"../').replaceAll('"../../serveur/src/', '"./'));
// L'IA connectée de la bêta suit les consignes du serveur : les trois mêmes fichiers, sans rien d'autre du serveur.
for (const f of ["consignes.js", "contenu.js", "outils.js"]) writeFileSync(join(sortie, "js/beta", f), readFileSync(new URL(`../serveur/src/${f}`, import.meta.url), "utf8").replaceAll('"../../app/js/', '"../'));
const ix = join(sortie, "index.html");
writeFileSync(ix, readFileSync(ix, "utf8")
  .replace("<title>Mon Cap</title>", `<title>Mon Cap, version bêta</title>\n<meta name="claude:search" content="Application française de budget et de patrimoine, pensée pour le téléphone, en version d'essai. On choisit entre budget seul, budget avec épargne, ou patrimoine complet, on remplit ses étapes du rouge au vert, puis on génère son reste de fin de mois. Simulateurs, foire aux questions, salon et assistante Pépite, une pépite d'or. Autres noms : appli budget, reste à vivre, suivi de patrimoine, Mon Cap.">`)
  .replace(/<!-- Seuls les fichiers[^\n]*\n<meta http-equiv="Content-Security-Policy"[^>]*>\n/, "") // claude.ai pose déjà la sienne
  .replace(/<link rel="manifest"[^>]*>\n/, "").replace(/<link rel="apple-touch-icon"[^>]*>\n/, "").replace(/<link rel="preload"[^>]*>\n/, "")
  .replace('<script type="module" src="js/main.js"></script>', '$&\n<script type="module" src="js/beta/beta.js"></script>'));
// Une phrase vraie seulement ici : les réponses en ligne de la bêta passent par le compte Claude de la personne.
const cf = join(sortie, "legal/confidentialite.html"), avant = readFileSync(cf, "utf8"), repere = "<h3>L’abonnement, si tu en prends un</h3>"; if (!avant.includes(repere)) throw new Error("confidentialite.html a changé : repère introuvable");
writeFileSync(cf, avant.replace(repere, `<p>Dans la version à essayer sur internet, ouverte dans claude.ai, les réponses en ligne passent par ton propre compte Claude, après ton accord.</p>\n\n${repere}`));
const L = []; const voir = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? voir(p) : L.push(relative(sortie, p)); }); voir(sortie);
console.log(JSON.stringify(L));
