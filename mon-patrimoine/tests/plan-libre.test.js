// Le plan de versements est composé par la personne : ni répartition, ni placement proposé. Noms, banques et montants inventés.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { E, M, monde, propres } from "./pepite-aide.js";
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { faire, nav } = await import("../app/js/ui.js"), Plan = await import("../app/js/ecrans/plan.js"), Etat = await import("../app/js/etat.js"), { bilanDe } = Etat;
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/\s+/g, " ").trim(), page = () => propres(Plan.plan()), feuille = () => propres(nav.feuilles.at(-1)?.vue() || ""), clic = (a, d = {}, el = { value: "" }) => faire(a, d, el);
const neuf = () => { monde("riche"); M().plan = null; nav.feuilles = []; nav.pile = []; nav.page = "plan"; nav.p = {}; };

await import("../app/js/ecrans/dca-gel.js");
test("un plan neuf est vide : ni somme ni placement n’est proposé", () => {
  neuf(); assert.ok(bilanDe(M()).epargne > 0); clic("vers-plan"); assert.equal(M().plan, null, "aucune somme n’est mise à sa place"); clic("plan-libre-montant", {}, { value: "300", closest: () => ({ classList: { toggle() {} } }) });
  let t = nu(page()); assert.match(t, /Mon DCA, à mon choix 300 €/); assert.match(t, /tu choisis où va cet argent, support par support/); clic("plan-libre", {}, null); assert.deepEqual([M().plan.montant, M().plan.lignes], [30000, []]); t = nu(page()); assert.match(t, /C’est toi qui choisis tes supports, je n’en propose aucun/); assert.match(t, /Livret A .*ETF Monde .*Bitcoin .*Nouveau support Nouveau portefeuille/, "ses propres lignes, toutes à 0 €"); assert.doesNotMatch(t, /profil|conseillée pour toi|recommand|répartition type/i);
  clic("plan-valider", {}, null); assert.equal(M().plan.valide, false, "rien à valider");
});
test("ses propres lignes sont déjà là, dans l’ordre où elle les a notées : un montant écrit suffit, et rien ne saute", () => {
  neuf(); M().plan = { montant: 20000, ecrit: true, valide: false, lignes: [] }; const ordre = () => ["Livret A", "ETF Monde", "Bitcoin"].map((n) => nu(page()).indexOf(n)); const avant = ordre(); assert.deepEqual(avant, [...avant].sort((a, b) => a - b)); assert.ok(avant[0] > 0); assert.equal(M().plan.lignes.length, 0, "les voir n’écrit rien");
  clic("plan-ligne-montant", { v: "m-a2" }, { value: "200", closest: () => ({ classList: { toggle() {} } }) }); const l = M().plan.lignes[0]; assert.deepEqual([l.nom, l.enveloppe, l.classe], ["ETF Monde", "pea", "etf"]);
  const apres = ordre(); assert.deepEqual(apres, [...apres].sort((a, b) => a - b), "elle garde sa place"); assert.equal(nu(page()).split("ETF Monde").length, 2, "une seule fois");
});
test("un versement neuf : ni type de compte ni banque cochés, la liste de noms est la même pour tous et par ordre alphabétique", () => {
  neuf(); M().plan = { montant: 20000, ecrit: true, valide: false, lignes: [] }; clic("plan-ligne-neuve"); assert.doesNotMatch(feuille(), /puce on/); clic("pl-autre"); let f = feuille(); assert.doesNotMatch(f.split("Quel type de compte")[1], /puce on/); assert.match(f, /value=""/);
  const noms = [...f.split('data-k="noms"')[1].split("</div>")[0].matchAll(/data-v="([^"]+)"/g)].map((x) => x[1]); assert.deepEqual(noms, [...noms].sort((a, b) => a.localeCompare(b, "fr"))); assert.ok(noms.length >= 10);
  clic("pl-nom", {}, { value: "Parts de ma boîte" }); clic("pl-ok", {}, null); assert.equal(M().plan.lignes.length, 0, "sans type de compte, rien n’est ajouté");
  clic("pl-env", { v: "cto" }); assert.match(feuille(), /Chez qui/); clic("pl-ok"); assert.deepEqual([M().plan.lignes[0].enveloppe, M().plan.lignes[0].plateforme], ["cto", ""]);
});
test("« Livret A » se range tout seul en livret, un choix de la personne n’est jamais défait", () => {
  neuf(); M().plan = { montant: 20000, ecrit: true, valide: false, lignes: [] }; clic("plan-ligne-neuve"); clic("pl-nom-mettre", { v: "Livret A" }); let f = feuille(); assert.match(f, /puce on" aria-pressed="true" data-a="pl-lieu" data-v="livret\|/); assert.doesNotMatch(f, /data-k="noms"/); clic("pl-ok"); assert.deepEqual([M().plan.lignes[0].enveloppe, M().plan.lignes[0].plateforme], ["livret", "Ma banque"]);
  clic("plan-ligne-neuve"); clic("pl-env", { v: "assurance-vie" }); clic("pl-nom", {}, { value: "ETF Monde" }); clic("pl-ok"); assert.equal(M().plan.lignes[1].enveloppe, "assurance-vie");
});
test("le plafond se dit tout de suite, sous la ligne, sans rien bloquer", () => {
  neuf(); E().actifs[0].valeur = 2290000; M().plan = { montant: 50000, valide: false, lignes: [{ id: "l", nom: "Livret A", enveloppe: "livret", plateforme: "Ma banque", montant: 50000, poids: 10, fait: false }] };
  assert.match(nu(page()), /Livret A .*Il ne reste que 50 € avant le plafond de versements/); clic("dca-ligne", { v: "l" }); assert.match(nu(feuille()), /Il ne reste que 50 € avant le plafond de versements/); clic("fermer"); clic("plan-ligne-montant", { v: "l" }, { value: "50", closest: () => ({ classList: { toggle() {} } }) }); assert.doesNotMatch(nu(page()), /le plafond/);
});
test("changer la somme garde les proportions de la personne, sauf pour un montant gelé", () => {
  neuf(); M().plan = { montant: 20000, valide: false, lignes: [{ id: "l", nom: "Livret A", enveloppe: "livret", plateforme: "Ma banque", montant: 20000, poids: 10, fait: false }] };
  const passer = (v) => { clic("dca-degeler"); clic("plan-libre-montant", {}, { value: v, closest: () => ({ classList: { toggle() {} } }) }); clic("plan-libre", {}, null); }; passer("300"); assert.deepEqual([M().plan.montant, M().plan.lignes[0].montant], [30000, 30000]);
  clic("dca-geler", { v: "l" }); clic("dca-geler-ok", { o: "tous" }); passer("400"); assert.deepEqual([M().plan.montant, M().plan.lignes[0].montant], [40000, 30000]); assert.match(nu(page()), /Il manque 100 €/);
});
test("données d’avant : profil effacé, plan automatique jamais validé retiré, plan de la personne gardé", () => {
  const avant = (plan) => { monde("riche"); const e = JSON.parse(JSON.stringify(E())); e.profil = { niveau: 3, score: 50 }; e.reponses = { horizon: 2 }; e.mois[e.courant].plan = plan; Etat.remplacer(Etat.relire(e)); return Etat.E; };
  const L = [{ id: "x", nom: "ETF Monde", enveloppe: "pea", plateforme: "", montant: 100, poids: 70, pourquoi: "Le moteur de ton plan.", fait: false }];
  let e = avant({ montant: 100, niveau: 3, valide: false, lignes: L }); assert.equal(e.profil, undefined); assert.equal(e.reponses, undefined); assert.equal(M().plan, null);
  e = avant({ montant: 100, niveau: 3, valide: true, lignes: L }); assert.equal(M().plan.lignes.length, 1); assert.equal(M().plan.niveau, undefined); assert.equal(M().plan.lignes[0].pourquoi, undefined);
  e = avant({ montant: 100, valide: false, perso: true, lignes: L }); assert.equal(M().plan.lignes[0].nom, "ETF Monde");
});
// soi.js et veille.js reconnaissent le nom des autres applis dans une question (« tu fais mieux que… ? ») : ils ne proposent rien.
test("aucun écran ni aucun texte ne propose encore une répartition, un profil de risque ou Finary", () => {
  const dir = new URL("../app/", import.meta.url), fichiers = (d) => readdirSync(new URL(d, dir), { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? fichiers(`${d}${x.name}/`) : [`${d}${x.name}`])), interdit = /répartitions? (?:type|conseillée|proposée)|(?:ton|votre) profil (?:de risque|d’investisseur|prudent|équilibré|dynamique)|vers-profil|plan-proposer|\bfinary\b/i;
  const trouve = []; for (const f of fichiers("").filter((f) => /\.(?:js|html|css)$/.test(f) && !/poids\.js|souvenirs\.js|services\/(?:soi|veille)\.js/.test(f))) for (const l of readFileSync(new URL(f, dir), "utf8").split("\n")) if (interdit.test(l)) trouve.push(`${f} : ${l.match(interdit)[0]} … ${l.slice(Math.max(0, l.search(interdit) - 60), l.search(interdit) + 60)}`);
  assert.deepEqual(trouve, []);
});
