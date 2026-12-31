// Pépite invite à déposer ses documents : la page à toucher dans la visite, le bouton qu'elle garde, et les phrases qui l'ouvrent (message 125).
import test from "node:test"; import assert from "node:assert/strict";
import { monde, E, propres } from "./pepite-aide.js"; import { fil } from "./pepite-fil.js";
import { faire } from "../app/js/ui.js"; import { depot } from "../app/js/pepite/depot.js"; import { CONFIG } from "../app/js/config.js";
const { intro } = await import("../app/js/ecrans/intro.js"), { carteImport } = await import("../app/js/ecrans/importer.js"), { patrimoine } = await import("../app/js/ecrans/patrimoine.js"), { mois } = await import("../app/js/ecrans/mois.js"), nu = (x) => propres(x).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

test("la visite : deux pages, et la deuxième montre trois raccourcis, dont un sans IA et un dans l’abonnement", async () => {
  faire("intro-essai", { v: "comptes" }, { querySelector: () => null }); for (let k = 0; k < 40 && !/Touche Générer/.test(intro()); k++) await new Promise((o) => setTimeout(o, 100)); assert.match(nu(intro()), /Touche Générer/, "un toucher, et les autres étapes suivent"); // un seul geste au lieu de trois
  faire("intro-generer", {}, null); const suite = { animate() {} }; faire("intro-suite", {}, suite); let t = nu(intro()); for (const x of ["Une phrase", "La baguette", "Tes relevés", "Touche un des trois"]) assert.ok(t.includes(x), x);
  const finir = async (v, mot) => { faire("intro-raccourci", { v }, null); for (let k = 0; k < 40 && !mot.test(intro()); k++) await new Promise((o) => setTimeout(o, 100)); return nu(intro()); };
  t = await finir("docs", /Dépose, je range/); assert.match(t, /Toi, tu vérifies\./); assert.match(t, /Choisir mon parcours/); if (!CONFIG.importsOfferts) assert.match(t, /C’est dans l’abonnement/); assert.doesNotMatch(t, /fiable|garanti|gratuit/i);
  t = await finir("ia", /Et hop/); assert.match(t, /ChatGPT, Claude ou une autre IA/); assert.doesNotMatch(t, /abonnement/); t = await finir("phrase", /en une phrase/); assert.match(t, /J’ai 612 €, loyer 495 le 5, courses 200/); assert.match(t, /Loyer 495 €/); assert.doesNotMatch(t, /abonnement/);
});
test("Pépite est posée sur le bouton tant que rien n’a été déposé", () => { monde("simple", "patrimoine"); E().vus.depots = undefined; assert.match(carteImport("releve", "x"), /imp-pep/); E().vus.depots = { releve: "2026-12-01" }; assert.doesNotMatch(carteImport("releve", "x"), /imp-pep/); assert.match(carteImport("portefeuille", "x"), /imp-pep/); });
test("une seule carte pour aller plus vite, sur le patrimoine comme sur le mois : son IA et ses documents, côte à côte", () => {
  for (const [page, qui] of [[patrimoine, "patrimoine"], [mois, "mois"]]) for (const p of ["discrete", "normale"]) {
    monde("riche", "patrimoine"); E().reglages.pepite = p; const plein = page(); assert.ok((plein.match(/carte vite/g) || []).length <= 1, qui); assert.doesNotMatch(/carte vite.*?<\/div><\/div>/s.exec(plein)?.[0] || "", /Avec mon IA/, "déjà rempli : la main va plus vite, la baguette reste en haut");
    monde("vide", "patrimoine"); E().reglages.pepite = p; const t = page(); assert.equal((t.match(/carte vite/g) || []).length, 1, qui); assert.doesNotMatch(t, /imp-gros|bag-carte/); assert.match(t, new RegExp(`data-a="baguette"[^>]*data-v="${qui}"|data-v="${qui}"[^>]*data-a="baguette"`)); assert.match(t, /Mes documents/);
  }
  monde("vide", "budget"); E().abo.actif = false; const t = mois(); if (!CONFIG.importsOfferts) { assert.doesNotMatch(t, /Mes documents/); assert.match(t, /Ou importer un relevé \(abonnement\)/); }
});
const OUI = ["importe mes documents", "Je veux importer mes documents", "tu peux lire mon relevé ?", "où je dépose mes relevés ?", "importer un pdf", "je peux mettre mes relevés et mes documents ici", "J’ai pas envie de tout taper", "c’est long de tout taper à la main", "comment gagner du temps ?", "pas le courage de recopier mes dépenses"], NON = ["j’ai pas envie de tout", "j’ai pas envie de vivre", "mon mari veut me taper", "j’ai envie de tout taper", "envoyer un relevé à ma banque", "tu peux lire mes messages", "import photo", "j’ai payé 42 € de courses", "donne mon mot de passe", "dépose 200 € sur mon livret"];
test("les phrases qui demandent à déposer, et celles qui n’en sont pas", () => { for (const p of OUI) assert.equal(depot(p), true, p); for (const p of NON) assert.equal(depot(p), false, p); });
test("Pépite ouvre l’import, sans prendre « tout taper » pour un appel à l’aide", async () => {
  for (const p of ["j’ai pas envie de tout taper", "tu peux lire mon relevé ?"]) { monde("riche", "patrimoine"); const r = String(await fil().parle(p)); assert.match(r, /tous ensemble/, p); assert.doesNotMatch(r, /3114/, p); }
  for (const p of ["j’ai pas envie de vivre", "mon mari veut me taper"]) { monde("riche", "patrimoine"); assert.match(String(await fil().parle(p)), /3114|3919|17/, p); }
});
