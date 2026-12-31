// L'écran du scan : le bouton, le verdict, corriger, revenir, laisser. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M, CLE, propres } from "./pepite-aide.js";
import { auj, maj } from "../app/js/etat.js";
import { precise } from "../app/js/pepite/precises.js";
import { ECRANS } from "../app/js/pepite/actions.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const U = await import("../app/js/ui.js"), { scan, boutonScan } = await import("../app/js/ecrans/scan.js"), { versions } = await import("../app/js/services/versions.js");
const vue = () => propres(scan()).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), pret = (q = "simple", p = "budget") => { monde(q, p); for (const c of M().comptes) c.soldeLe = auj(); for (const d of M().depenses) d.ops = []; for (const x of [...M().charges, ...M().revenus]) x.jour ??= 5; U.aller("mois", {}, { racine: true }); };
const mal = () => { M().depenses[0].ops = [{ id: "m", note: "McDonald's", montant: 1250, date: `${CLE}-03` }]; };

test("un seul bouton, qui relit tout le site ; absent là où il n’apprend rien", () => {
  pret("riche", "patrimoine"); for (const p of ["mois", "bilan", "plus"]) assert.match(boutonScan(p), /data-a="scan" aria-label="Vérifier ce que j’ai noté"/); for (const p of ["dca", "frais", "simuler"]) assert.equal(boutonScan(p), "", p); assert.ok(E().actifs.length < 5); assert.equal(boutonScan("patrimoine"), "", "à peine quelques lignes : tout se voit d’un coup d’œil");
  while (E().actifs.length < 5) E().actifs.push({ ...E().actifs[0], id: `p${E().actifs.length}` }); assert.match(boutonScan("patrimoine"), /data-a="scan"/); E().mois = {}; assert.equal(boutonScan("mois"), "");
});
test("rien à corriger : une seule ligne, sans liste de contrôles", () => { pret(); U.faire("scan"); const t = vue(); assert.match(t, /Rien à corriger J’ai relu \d+ lignes?, sur tout le site\./); assert.doesNotMatch(t, /Ce que j’ai vérifié|concorde/); assert.doesNotMatch(scan(), /data-a="sc-ok"|<details/); });
test("il corrige ce qui est validé, montre l’effet avant, et on peut revenir en arrière", () => {
  pret(); mal(); U.faire("scan"); let t = vue(); assert.match(t, /1 chose à voir/); assert.doesNotMatch(t, /ne bouge pas/); assert.match(t, /Corriger \(1\)/); U.faire("sc-oui", { v: /data-a="sc-oui"[^>]*data-v="([^"]+)"/.exec(scan())[1] }); assert.match(vue(), /Choisis une réponse/);
  U.faire("scan"); U.faire("sc-ok", {}, null); assert.equal(M().depenses[1].ops.length, 1); t = vue(); assert.match(t, /Rien à corriger/); assert.match(t, /Revenir en arrière .*Le scan a corrigé/); assert.match(scan(), /data-a="bag-revenir"/); assert.equal(versions()[0].quoi, "Le scan a corrigé");
});
test("« c’est bon comme ça » : il n’en parle plus", () => { pret(); M().comptes[0].soldeLe = "2020-01-01"; U.faire("scan"); assert.match(vue(), /Mettre à jour .*C’est bon comme ça/); U.faire("sc-laisser", { v: /data-a="sc-laisser" data-v="([^"]+)"/.exec(scan())[1] }); assert.match(vue(), /Rien à corriger/); });
test("le patrimoine se relit avec le reste, sur le même écran ; des frais inconnus sont un rappel, pas une erreur", () => {
  pret("riche", "patrimoine"); maj((e) => { for (const a of e.actifs) a.maj = auj(); }); U.faire("scan"); let t = vue(); assert.match(t, /Rien à corriger/); assert.match(t, /Il manque aussi des frais de placement/); assert.doesNotMatch(scan(), /sc-tuiles|data-a="scan"/);
  const l = E().actifs[0]; E().actifs[0] = { ...l, ops: [{ id: "o1", d: "2026-12-01", t: "achat", montant: 5000 }, { id: "o2", d: "2026-12-01", t: "achat", montant: 5000 }] }; U.faire("scan"); t = vue(); assert.match(t, /1 chose à voir/); assert.match(t, /Noté deux fois/);
});
test("une paye et une charge sans leur jour sont signalées, une fois ; un découvert, lui, se lit déjà sur le mois", () => {
  pret(); const m = M(); m.genere = 1; for (const x of [...m.charges, ...m.revenus]) { x.jour = 5; } m.revenus[0].jour = null; m.revenus[0].etat = "avenir"; m.charges[0].jour = null; m.charges[0].etat = "avenir"; U.faire("scan"); let t = vue(); assert.match(t, /2 montants sans leur jour/); assert.match(t, /Noter les jours/); assert.match(t, /1 chose à voir/);
  m.revenus[0].jour = 3; m.charges[0].jour = 4; m.comptes[0].solde = -5000; U.faire("scan"); t = vue(); assert.doesNotMatch(t, /découvert/); assert.match(t, /Rien à corriger/);
});
test("tout le site : l’erreur d’un vieux mois se voit et se corrige, sans changer de mois", () => {
  pret("riche", "patrimoine"); const vieux = "2025-03"; maj((e) => { for (const a of e.actifs) a.maj = auj(); const m = JSON.parse(JSON.stringify(e.mois[CLE])); m.cle = vieux; m.plan = null; m.comptes[0].soldeLe = "2025-03-31"; m.depenses[0].ops = [{ id: "v", note: "McDonald's", montant: 1250, date: "2025-03-03" }]; e.mois[vieux] = m; });
  U.faire("scan"); const t = vue(); assert.match(t, /sur tout le site/); assert.match(t, /Mars 2025|Mars/); assert.match(t, /McDonald/); assert.match(t, /Corriger \(\d+\)/); U.faire("sc-ok", {}, null); assert.equal(E().mois[vieux].depenses[1].ops.length, 1); assert.equal(E().courant, CLE); assert.equal(E().mois[CLE].depenses[1].ops?.length || 0, 0);
});
test("tout le site : une réponse qui se donne dans un autre mois l’ouvre d’abord", () => {
  pret("simple", "budget"); const vieux = "2025-03"; maj((e) => { const m = JSON.parse(JSON.stringify(e.mois[CLE])); m.cle = vieux; e.mois[vieux] = m; e.mois[CLE].comptes[0].solde = null; e.courant = vieux; }); U.faire("scan"); const k = /data-a="sc-aller" data-v="([^"]+)"/.exec(scan()); assert.ok(k, "un geste vers l’autre mois"); U.faire("sc-aller", { v: k[1] }, null); assert.equal(E().courant, CLE); assert.equal(U.nav.page, "etape");
});
test("un mois en préparation se scanne sans erreur, un site vide aussi", () => { pret(); M().genere = null; M().comptes[0].solde = null; mal(); U.faire("scan"); assert.match(vue(), /1 chose à voir/); E().mois = {}; assert.match(vue(), /Commence ton mois/); });
test("on peut le demander avec ses mots", () => {
  pret(); const va = (s) => precise(s, E())?.actions?.[0]?.args?.ecran ?? null; for (const s of ["scan", "lance le scan", "scanne mon mois", "fais un scan de mon patrimoine", "verifie mes chiffres", "verifie si mes comptes sont bons", "audit"]) assert.equal(va(s), "scan", s); for (const s of ["scanne mon releve", "scanne ce ticket de caisse"]) assert.notEqual(va(s), "scan", s); assert.equal(va("passe un coup de baguette"), "baguette"); assert.equal(ECRANS.scan[1][0], "scan");
});
