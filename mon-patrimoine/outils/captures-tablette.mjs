// Images de la fiche Play Store pour les tablettes, prises dans la vraie appli avec des chiffres d'exemple. Usage : node outils/captures-tablette.mjs
import { createRequire } from "node:module"; import { execFileSync } from "node:child_process"; import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright"), ici = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url)), S = ici("play-store/images/tablette/"), D = mkdtempSync(join(tmpdir(), "tablette-"));
const PLUS = "Parcours patrimoine, sur abonnement. Chiffres d’exemple.";
const LISTE = [
  ["portrait-1-reste", "800x1280", "mois-epargne", "Sache ce qu’il te restera", "Un montant clair, dès le début du mois", "bleu"],
  ["portrait-2-etapes", "800x1280", "mois-etapes", "Une étape à la fois", "Rouge à renseigner, vert c’est fait", "clair"],
  ["portrait-3-pepite", "800x1280", "pepite-reponse", "Une question ? Pépite t’explique", "Tu règles sa présence, ou tu la coupes", "or"],
  ["paysage-1-patrimoine", "1280x800", "patrimoine", "Tout ton patrimoine au même endroit", PLUS, "bleu"],
  ["paysage-2-ligne", "1280x800", "actif-etf", "Chaque ligne, en détail", PLUS, "clair"],
  ["paysage-3-simuler", "1280x800", "simuler-projection", "Et si je continue ?", `Une simulation, pas une promesse. ${PLUS}`, "or"],
];
const FONDS = { bleu: ["radial-gradient(120% 70% at 20% 0,#1F5468,#123B4B 48%,#0A2430)", "#fff", "#C9DDE4"], or: ["linear-gradient(170deg,#F0A98C,#DE7F5E 58%,#C9674A)", "#1D0F09", "#3E1D10"], clair: ["linear-gradient(180deg,#ffffff,#DCE8EC)", "#0F2F3C", "#46616C"] };
const police = (n, f, w) => `@font-face{font-family:${n};src:url(data:font/woff2;base64,${readFileSync(ici(`app/fonts/${f}.woff2`)).toString("base64")});font-weight:${w}}`;
mkdirSync(S, { recursive: true });
for (const t of ["800x1280", "1280x800"]) execFileSync(process.execPath, [ici("outils/ecrans.mjs"), D, "--tailles", t, "--ecrans", LISTE.filter((x) => x[1] === t).map((x) => x[2]).join(","), "--points", "2", "--muet"]);
const nav = await chromium.launch(), p = await nav.newPage();
for (const [k, t, vue, titre, sous, f] of LISTE) { const [fond, encre, doux] = FONDS[f], haut = t === "800x1280", [W, H] = haut ? [1080, 1920] : [1920, 1080]; await p.setViewportSize({ width: W, height: H }); // Google veut du 9:16 ou du 16:9
  await p.setContent(`<style>${police("G", "source-serif", "200 900")}${police("F", "inter", "100 900")}*{box-sizing:border-box;margin:0}body{font-family:F;overflow:hidden;width:${W}px;height:${H}px;background:${fond};color:${encre};padding-top:${haut ? 104 : 52}px;text-align:center}h1{font:600 ${haut ? 78 : 64}px/1.06 G;letter-spacing:-.025em;text-wrap:balance;padding:0 60px}p{font-size:${haut ? 34 : 29}px;margin-top:${haut ? 24 : 14}px;color:${doux}}img{display:block;width:${haut ? 900 : 1290}px;margin:${haut ? 62 : 36}px auto 0;border:16px solid #081B23;border-radius:44px;box-shadow:0 40px 80px #081B2366}</style><h1>${titre}</h1><p>${sous}</p><img src="data:image/png;base64,${readFileSync(join(D, t, `${vue}.png`)).toString("base64")}">`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150); await p.screenshot({ path: `${S}${k}.png` }); }
await nav.close(); rmSync(D, { recursive: true, force: true }); console.log("ok", LISTE.length);
