// L'écran du scan : le bouton, le verdict, corriger, revenir, laisser. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M, CLE, propres } from "./pepite-aide.js";
import { auj, maj } from "../app/js/etat.js";
import { precise } from "../app/js/pepite/precises.js";
import { ECRANS } from "../app/js/pepite/actions.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const U = await import("../app/js/ui.js"), { scan, boutonScan } = await import("../app/js/ecrans/scan.js"), { versions } = await import("../app/js/services/versions.js");
const vue = () => propres(scan()).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), pret = (q = "simple", p = "budget") => { monde(q, p); for (const c of M().comptes) c.soldeLe = auj(); for (const d of M().depenses) d.ops = []; U.aller("mois", {}, { racine: true }); };
const mal = () => { M().depenses[0].ops = [{ id: "m", note: "McDonald's", montant: 1250, date: `${CLE}-03` }]; };

test("le bouton vérifie la page où l’on est", () => { pret("riche", "patrimoine"); assert.match(boutonScan("mois"), /data-v="mois"/); for (const p of ["patrimoine", "dca", "simuler"]) assert.match(boutonScan(p), /data-v="patrimoine"/); assert.match(boutonScan("bilan"), /data-v="mois"/); pret(); assert.match(boutonScan("patrimoine"), /data-v="mois"/); });
test("tout concorde : c’est dit, avec ce qui a été vérifié, et rien à corriger", () => { pret(); U.faire("scan", { v: "mois" }); const t = vue(); assert.match(t, /Tout concorde/); assert.match(t, /Ce que j’ai vérifié (\d) sur \1/); assert.doesNotMatch(scan(), /data-a="sc-ok"/); });
test("il corrige ce qui est validé, montre l’effet avant, et on peut revenir en arrière", () => {
  pret(); mal(); U.faire("scan", { v: "mois" }); let t = vue(); assert.match(t, /1 chose à voir/); assert.match(t, /Avec ces corrections/); assert.match(t, /Corriger \(1\)/); U.faire("sc-oui", { v: /data-a="sc-oui"[^>]*data-v="([^"]+)"/.exec(scan())[1] }); assert.match(vue(), /Choisis une réponse/);
  U.faire("scan", { v: "mois" }); U.faire("sc-ok", {}, null); assert.equal(M().depenses[1].ops.length, 1); t = vue(); assert.match(t, /Tout concorde/); assert.match(t, /Le scan a corrigé/); assert.match(scan(), /data-a="bag-revenir"/); assert.equal(versions()[0].quoi, "Le scan a corrigé");
});
test("« c’est bon comme ça » : il n’en parle plus", () => { pret(); M().comptes[0].soldeLe = "2020-01-01"; U.faire("scan", { v: "mois" }); assert.match(vue(), /À compléter .*Mettre à jour .*C’est bon comme ça/); U.faire("sc-laisser", { v: /data-a="sc-laisser" data-v="([^"]+)"/.exec(scan())[1] }); assert.match(vue(), /Tout concorde/); });
test("le patrimoine se scanne aussi, et chacun mène à l’autre", () => { pret("riche", "patrimoine"); maj((e) => { for (const a of e.actifs) a.maj = auj(); }); U.faire("scan", { v: "patrimoine" }); let t = vue(); assert.match(t, /Tout concorde J’ai vérifié 3 lignes dans ton patrimoine/); assert.match(t, /Scanner aussi mon mois/); U.faire("scan", { v: "mois" }); assert.match(vue(), /Scanner aussi mon patrimoine/); });
test("un mois en préparation se scanne sans erreur, un site vide aussi", () => { pret(); M().genere = null; M().comptes[0].solde = null; mal(); U.faire("scan", { v: "mois" }); assert.match(vue(), /1 chose à voir/); E().mois = {}; assert.match(vue(), /Commence ton mois/); });
test("on peut le demander avec ses mots", () => {
  pret(); const va = (s) => precise(s, E())?.actions?.[0]?.args?.ecran ?? null; for (const s of ["scan", "lance le scan", "scanne mon mois", "fais un scan de mon patrimoine", "verifie mes chiffres", "verifie si mes comptes sont bons", "audit"]) assert.equal(va(s), "scan", s); for (const s of ["scanne mon releve", "scanne ce ticket de caisse"]) assert.notEqual(va(s), "scan", s); assert.equal(va("passe un coup de baguette"), "baguette"); assert.equal(ECRANS.scan[1][0], "scan");
});
