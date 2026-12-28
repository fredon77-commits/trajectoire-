// Images de la fiche Play Store, prises dans la vraie appli avec les chiffres d'exemple. Usage : node outils/captures.mjs (le serveur outils/servir.mjs doit tourner)
import { createRequire } from "node:module"; import { mkdirSync, readFileSync } from "node:fs";
import { signe } from "./logo.mjs";
const { chromium } = createRequire(import.meta.url)("playwright"), SITE = "http://localhost:4173/", S = "play-store/images/";
mkdirSync(S, { recursive: true });
const police = (n, f, w) => `@font-face{font-family:${n};src:url(data:font/woff2;base64,${readFileSync(`app/fonts/${f}.woff2`).toString("base64")});font-weight:${w}}`;
const BASE = `${police("G", "titres", "200 900")}${police("F", "inter", "100 900")}*{box-sizing:border-box;margin:0}body{font-family:F;overflow:hidden}`;
const FONDS = { bleu: ["radial-gradient(120% 70% at 20% 0,#1F5468,#123B4B 48%,#0A2430)", "#fff", "#C9DDE4"], or: ["linear-gradient(170deg,#F0A98C,#DE7F5E 58%,#C9674A)", "#1D0F09", "#3E1D10"], clair: ["linear-gradient(180deg,#ffffff,#DCE8EC)", "#0F2F3C", "#46616C"] };
const LISTE = [
  ["1-reste", "Sache ce qu’il te restera", "Un montant clair, dès le début du mois", "bleu"],
  ["2-etapes", "Une étape à la fois", "Rouge à renseigner, vert c’est fait", "clair"],
  ["3-epargne", "Épargne sans te mettre dans le rouge", "Ton matelas d’abord, le reste ensuite", "or"],
  ["4-patrimoine", "Tout ton patrimoine au même endroit", "Parcours patrimoine, sur abonnement. Chiffres d’exemple.", "bleu"],
  ["5-check", "Tu choisis, tu verses, tu coches", "Parcours patrimoine, sur abonnement. Chiffres d’exemple.", "clair"],
  ["6-pepite", "Une question ? Pépite t’explique", "Tu règles sa présence, ou tu la coupes", "or"],
];
const nav = await chromium.launch(), vues = {};
const prendre = async (etat, gestes) => {
  const c = await nav.newContext({ viewport: { width: 380, height: 640 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true, locale: "fr-FR", reducedMotion: "reduce" }), p = await c.newPage(); p.setDefaultTimeout(5000);
  await p.goto(SITE); const graine = await p.evaluate(async (etat) => { const { exemple } = await import("/js/demo.js"), { neuf, id } = await import("/js/etat.js"); const e = exemple(neuf(), id); Object.assign(e, { intro: true, accord: { version: "2", date: "2026-12-26" }, parcours: etat.parcours, abo: etat.parcours === "patrimoine" ? { actif: true, source: "simulation" } : { actif: false } }); // sans abonnement, on montre ce qu’une personne gratuite voit vraiment
    if (etat.etapes) { const m = e.mois[e.courant]; m.genere = null; m.etapes = Object.fromEntries(etat.etapes.map((x) => [x, true])); m.depenses.forEach((d) => { d.budget = null; d.ops = []; }); m.revenus = []; e.mois = { [m.cle]: m }; } return JSON.stringify(e); }, etat);
  await c.addInitScript((g) => { if (!sessionStorage.vu) { sessionStorage.vu = 1; localStorage.setItem("mon-patrimoine", g); } }, graine); await p.reload(); await p.waitForTimeout(900);
  const toucher = async (s, n = 0) => { await p.locator(s).nth(n).evaluate((e) => e.click()); await p.waitForTimeout(450); };
  await gestes({ p, toucher, vue: async (k) => { await p.waitForTimeout(700); vues[k] = (await p.screenshot()).toString("base64"); } }); await c.close();
};
await Promise.all([
  prendre({ parcours: "epargne" }, async ({ p, vue }) => { await vue("1-reste"); await p.evaluate(() => { const c = [...document.querySelectorAll("main .carte")].find((x) => /conseillée/.test(x.textContent)); scrollTo(0, c.getBoundingClientRect().top + scrollY - 214); }); await vue("3-epargne"); }),
  prendre({ parcours: "budget", etapes: ["comptes", "charges"] }, async ({ p, vue }) => { await p.evaluate(() => { const x = document.querySelector('main [data-a="etape"], main .etape, main .etapes'); scrollTo(0, Math.max(0, x.getBoundingClientRect().top + scrollY - 76)); }); await vue("2-etapes"); }),
  prendre({ parcours: "patrimoine" }, async ({ p, toucher, vue }) => { await toucher('nav [data-v="patrimoine"]'); await vue("4-patrimoine"); await toucher('nav [data-v="mois"]'); await toucher('[data-a="pepite"]'); await toucher('[data-a="chat-idee"][data-v="C’est quoi un ETF ?"]'); await p.waitForTimeout(700); await p.evaluate(() => document.querySelector(".pep .chat-fil").scrollTo({ top: 0, behavior: "instant" })); await vue("6-pepite"); }),
  prendre({ parcours: "patrimoine" }, async ({ p, toucher, vue }) => { await toucher('[data-a="vers-plan"]'); await toucher('[data-a="plan-libre"]'); for (const part of [0.5, 0.3, 1]) { await toucher('[data-a="plan-ligne-mienne"]', part === 0.5 ? 0 : 1); const m = p.locator('input[data-i="pl-montant"]'), reste = +(await m.inputValue()).replace(/[^\d,]/g, "").replace(",", "."); await m.fill(String(Math.round(reste * part))); await toucher('[data-a="pl-ok"]'); } await toucher('[data-a="plan-valider"]'); for (const i of [0, 1, 2]) { await toucher("button.dca-case", i); if (await p.locator('[data-a="payeur"]').count()) await toucher('[data-a="payeur"]', 0); } await p.waitForTimeout(2500); await p.evaluate(() => scrollTo(0, 0)); await vue("5-check"); }),
]);
const o = await nav.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [k, titre, sous, f] of LISTE) { const [fond, encre, doux] = FONDS[f];
  await o.setContent(`<style>${BASE}body{width:1080px;height:1920px;background:${fond};color:${encre};padding:104px 70px 0;text-align:center}h1{font:600 86px/1.06 G;letter-spacing:-.025em;text-wrap:balance}p{font-size:35px;margin-top:26px;color:${doux}}.t{position:absolute;left:105px;width:870px;top:${titre.length > 28 ? 430 : 400}px;border:16px solid #081B23;border-radius:84px;overflow:hidden;box-shadow:0 50px 90px #081B2366;background:#081B23}.t img{display:block;width:100%;border-radius:68px}</style><h1>${titre}</h1><p>${sous}</p><div class="t"><img src="data:image/png;base64,${vues[k]}"></div>`);
  await o.waitForTimeout(150); await o.screenshot({ path: `${S}capture-${k}.png` }); }
await o.setViewportSize({ width: 1024, height: 500 }); const logo = readFileSync("app/img/logo.svg", "utf8").match(/<defs>.*<\/defs>/s)[0];
await o.setContent(`<style>${BASE}body{width:1024px;height:500px;background:${FONDS.bleu[0]};color:#fff}h1{position:absolute;left:64px;top:206px;font:600 68px/1.04 G;letter-spacing:-.025em;width:520px}p{position:absolute;left:66px;top:362px;font-size:27px;color:#C9DDE4;width:380px;line-height:1.35;text-wrap:balance}.s{position:absolute;left:48px;top:34px;width:172px}.t{position:absolute;width:290px;border:8px solid #081B23;border-radius:38px;overflow:hidden;box-shadow:0 26px 60px #0008;background:#081B23}.t img{display:block;width:100%;border-radius:30px}</style><svg class="s" viewBox="0 0 512 512">${logo}${signe}</svg><h1>Ton mois,<br>enfin clair.</h1><p>Budget, épargne et patrimoine, pas à pas.</p><div class="t" style="right:40px;top:110px;transform:rotate(5deg)"><img src="data:image/png;base64,${vues["4-patrimoine"]}"></div><div class="t" style="right:262px;top:48px;transform:rotate(-4deg)"><img src="data:image/png;base64,${vues["1-reste"]}"></div>`);
await o.waitForTimeout(150); await o.screenshot({ path: `${S}banniere-1024x500.png` }); await nav.close(); console.log("ok", Object.keys(vues).join(" "));
