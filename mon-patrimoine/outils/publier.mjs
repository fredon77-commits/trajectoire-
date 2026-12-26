// Contrôle avant publication : npm run publier:controle. S'arrête en erreur tant qu'il reste un point à régler.
// Une fois la version en ligne sur Google Play : npm run publier:controle -- publiee
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs"; import { join } from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
const TROU = "[À COMPLÉTER", MEMOIRE = "play-store/derniere-version.json";
const EXCLUS = ["play-store/mode-emploi.md", "play-store/fabriquer.md"]; // ils expliquent quoi compléter
const lister = (base, d) => (existsSync(join(base, d)) ? readdirSync(join(base, d), { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.(html|md|js|json|webmanifest|xml)$/.test(f.name)).map((f) => join(f.parentPath, f.name).slice(base.length).replace(/^[/\\]/, "").replaceAll("\\", "/")) : []);

export function controler(base) {
  const lire = (f) => { try { return readFileSync(join(base, f), "utf8"); } catch { return ""; } }, un = (f, r) => lire(f).match(r)?.[1] ?? null, P = [];
  for (const f of [...lister(base, "app"), ...lister(base, "play-store")]) {
    if (EXCLUS.includes(f)) continue; const n = lire(f).split(TROU).length - 1; if (n) P.push(`${f} : ${n} passage${n > 1 ? "s" : ""} « ${TROU}] » à remplir.`);
    if (/class="essai"/.test(lire(f))) P.push(`${f} : retire la ligne « Version d’essai » en haut de la page.`);
  }
  if (un("app/js/essai.js", /ESSAI\s*=\s*(\w+)/) !== "false") P.push("Abonnement simulé : app/js/essai.js doit contenir ESSAI = false.");
  if (lire("android/app/src/main/assets/public/js/essai.js").includes("ESSAI = true")) P.push("Abonnement simulé dans les fichiers Android : relance « npx cap sync android ».");
  const serveur = un("app/js/config.js", /\bserveur:\s*"([^"]*)"/);
  if (!serveur) P.push("Serveur vide : app/js/config.js, « serveur ». Sans lui, aucun achat n’est vérifié.", "Rétractation : sans serveur, la demande passe par un mail que la personne envoie elle-même. Aucun remboursement ne part tout seul.");
  else if (!/^https:\/\/[^/]+\.[a-z]+/.test(serveur) || /localhost|exemple|example/.test(serveur)) P.push(`Adresse du serveur à corriger : « ${serveur} ». Elle doit commencer par https://.`);
  const code = +un("android/app/build.gradle", /versionCode\s+(\d+)/), nom = un("android/app/build.gradle", /versionName\s+"([^"]+)"/); let avant = { code: 0 }; try { avant = JSON.parse(lire(MEMOIRE)); } catch { /* jamais publié */ }
  if (!code) P.push("Code de version introuvable dans android/app/build.gradle.");
  else if (code <= avant.code) P.push(`Code de version à monter : ${code} est déjà publié (dernier : ${avant.code}). Dans android/app/build.gradle, mets ${avant.code + 1}.`);
  for (const [f, v] of [["app/js/config.js", un("app/js/config.js", /version:\s*"([^"]+)"/)], ["app/sw.js", un("app/sw.js", /VERSION\s*=\s*"moncap-([^"]+)"/)], ["package.json", un("package.json", /"version":\s*"([^"]+)"/)]]) if (v !== nom) P.push(`Version différente : ${f} dit ${v ?? "rien"}, build.gradle dit ${nom}.`);
  return { problemes: P, code, nom };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = fileURLToPath(new URL("..", import.meta.url)), { problemes: P, code, nom } = controler(base);
  if (process.argv[2] === "publiee") { writeFileSync(join(base, MEMOIRE), `${JSON.stringify({ code, nom })}\n`); console.log(`Noté : version ${nom} (code ${code}) publiée. La prochaine devra avoir un code plus grand.`); }
  else if (P.length) { console.error(`Ne publie pas encore : ${P.length} point${P.length > 1 ? "s" : ""} à régler.\n${P.map((p) => `  ✗ ${p}`).join("\n")}`); process.exitCode = 1; }
  else console.log(`Tout est prêt : version ${nom}, code ${code}. Lance « npm test », puis fabrique le fichier.`);
}
