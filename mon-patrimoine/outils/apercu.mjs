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
  .replace("<title>Mon Cap</title>", `<title>Mon Cap</title>\n<meta name="claude:search" content="Site français pour tenir son budget quand on débute : on note son compte et ses charges, et on voit ce qu'il restera à la fin du mois. Pépite, la mascotte, donne une leçon d'une minute par jour. Budget et épargne gratuits, patrimoine par abonnement simulé. Version d'essai.">`)
  .replace(/<!-- Seuls les fichiers[^\n]*\n<meta http-equiv="Content-Security-Policy"[^>]*>\n/, "") // claude.ai pose déjà la sienne
  .replace(/<link rel="manifest"[^>]*>\n/, "").replace(/<link rel="apple-touch-icon"[^>]*>\n/, "").replace(/<link rel="preload"[^>]*>\n/, "")
  .replace('<script type="module" src="js/main.js"></script>', '$&\n<script type="module" src="js/beta/beta.js"></script>'));
// Une phrase vraie seulement ici : les réponses en ligne de la bêta passent par le compte Claude de la personne.
const cf = join(sortie, "legal/confidentialite.html"), avant = readFileSync(cf, "utf8"), repere = "<h3>L’abonnement, si tu en prends un</h3>"; if (!avant.includes(repere)) throw new Error("confidentialite.html a changé : repère introuvable");
// Les images : lues par Claude avec le compte de la personne, après son accord (js/beta/oeil.js). Chaque phrase de la page qui dirait le contraire est corrigée ici, et l'aperçu s'arrête si l'une d'elles a changé.
const IMAGES = `<h3>Quand tu importes une photo ou un PDF scanné</h3>
<p>Ton navigateur ne sait pas les lire. Si tu es d’accord, Mon Cap les envoie à Claude, l’intelligence artificielle d’Anthropic, avec ton compte Claude. Sans ton accord, rien ne part.</p>
<p>Claude reçoit toute l’image, même un nom, un bout d’IBAN ou une dépense de santé. Cache ce qui ne sert pas. Si on y voit un proche, demande-lui d’abord.</p>
<p>Mon Cap ne reçoit pas l’image. Ce que tu valides reste dans ton navigateur : les noms, les dates et les montants.</p>
<p>Anthropic peut traiter l’image aux États-Unis, selon <a href="https://www.anthropic.com/legal/privacy">ses règles</a>. Pour refuser qu’elle serve à entraîner Claude, va dans les réglages de Claude, « Confidentialité », puis « Aider à améliorer Claude ».</p>
<p>Tu peux retirer ton accord dans Plus. Ce qui est déjà parti suit les règles d’Anthropic.</p>`;
const plat = (s) => s.replace(/[\u00a0\u202f]/g, " "); let page = plat(avant); const corriger = (a, b) => { if (page.split(plat(a)).length !== 2) throw new Error(`confidentialite.html a changé : « ${a.slice(0, 50)} » introuvable`); page = page.replace(plat(a), () => b); };
corriger(repere, `${IMAGES}\n\n<p>Dans la version à essayer sur internet, ouverte dans claude.ai, les réponses en ligne passent par ton propre compte Claude, après ton accord.</p>\n\n${repere}`);
corriger("une question que tu colles dans une autre intelligence artificielle", "une question que tu colles dans une autre intelligence artificielle, une photo ou un PDF scanné que tu fais lire à Claude");
corriger("et les relevés que tu importes. L’appli les lit et les calcule sur place, dans ton navigateur.", "et les opérations de tes relevés. Tout se calcule sur place, dans ton navigateur. Tes CSV, Excel, OFX et PDF avec du texte y sont lus aussi. Les photos et les PDF scannés sont lus par Claude, si tu l’acceptes.");
corriger("Pépite réfléchit sur ton appareil. Ta phrase n’en sort pas.", "Pépite réfléchit d’abord sur ton appareil. Si tu l’autorises, elle peut envoyer ta question à Claude.");
corriger("Nous ne donnons tes données à personne d’autre, sauf si", "Nous ne donnons tes données à personne d’autre, sauf à Claude avec ton accord, si");
writeFileSync(cf, page);
// Tant que rien n'est vendu, les blancs des pages légales deviennent des phrases claires, avec la raison en haut. Les pages de app/ gardent leurs blancs : ils se remplissent avant l'ouverture de la vente (docs/ouvrir-la-vente.md).
const BLANCS = { "nom et prénom": "le fondateur de Mon Cap", "adresse postale": "ajoutée avant l’ouverture", téléphone: "ajouté avant l’ouverture", SIRET: "ajouté avant l’ouverture", "date de mise en ligne": "26 décembre 2026, version d’essai", hébergeur: "claude.ai", "hébergeur, son adresse et son téléphone": "claude.ai, le temps des essais", "médiateur, son adresse et son site": "ses coordonnées seront ajoutées avant l’ouverture de l’abonnement" };
for (const f of ["conditions.html", "confidentialite.html"]) {
  const p = join(sortie, "legal", f), t = readFileSync(p, "utf8").replace(/<mark>\[À COMPLÉTER\s:\s([^\]]+)\]<\/mark>/g, (_, x) => { if (!BLANCS[x]) throw new Error(`Blanc sans phrase dans ${f} : ${x}`); return BLANCS[x]; }).replace("le fondateur de Mon Cap EI<", "le fondateur de Mon Cap<").replaceAll("de le fondateur", "du fondateur").replaceAll("fondateur de Mon Cap, ajoutée avant l’ouverture", "fondateur de Mon Cap").replaceAll("Ce qui est surligné sera rempli avant la mise en vente.", "Rien n’est vendu pour l’instant. Les coordonnées de l’éditeur seront ajoutées avant la mise en vente.");
  if (/À COMPLÉTER/.test(t)) throw new Error(`Il reste un blanc dans ${f}`); writeFileSync(p, t);
}
const L = []; const voir = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? voir(p) : L.push(relative(sortie, p)); }); voir(sortie);
console.log(JSON.stringify(L));
