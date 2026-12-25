import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERIFIE, PLACEMENTS, ANNONCES, FISCAL } from "../app/js/contenu/taux.js";
import { PLATEFORMES } from "../app/js/contenu/plateformes.js";
import { THEMES, FAQ } from "../app/js/contenu/faq.js";
import { CONFIG } from "../app/js/config.js";

const ENVELOPPES = ["pea", "cto", "assurance-vie", "per", "crypto", "crowdfunding", "scpi", "metaux"];
const ids = (l) => l.map((x) => x.id);
const uniques = (l, nom) => assert.equal(new Set(ids(l)).size, l.length, `ids en double dans ${nom}`);
const texte = (x, ou) => assert.ok(typeof x === "string" && x.trim() === x && x.length > 1, `texte vide ou mal coupé : ${ou}`);
const slug = (x) => assert.match(x, /^[a-z0-9]+(-[a-z0-9]+)*$/, `id mal formé : ${x}`);

// VERIFIE date les taux ; une fiche de la FAQ peut avoir été contrôlée après, jamais au-delà de FAQ_VERIFIEE
const FAQ_VERIFIEE = "2026-12-25";
function source(x, ou, fin = VERIFIE) {
  assert.match(x.source ?? "", /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/?\S*$/, `source absente ou invalide : ${ou}`);
  date(x.verifie, ou, fin);
}
function date(d, ou, fin = VERIFIE) {
  assert.match(d ?? "", /^\d{4}-\d{2}-\d{2}$/, `date absente : ${ou}`);
  const t = new Date(d + "T00:00:00Z");
  assert.ok(!Number.isNaN(+t) && t.toISOString().slice(0, 10) === d, `date impossible : ${ou}`);
  assert.ok(d >= "2026-01-01" && d <= fin, `date hors période : ${ou}`);
}

// Ces fiches parlent à plusieurs personnes à la fois (un couple, des héritiers) : « vous » y est un pluriel, pas un vouvoiement.
const PLURIEL = new Set(["pacs-impots", "apl-sans-bail", "garde-alternee-impots", "qui-herite-couple", "heritier-garde-maison", "cest-quoi-indivision", "pension-versee-impots"]);
// Tout ce qui s'affiche passe par ici : typographie, pas d'emoji, pas de tiret long.
function propre(s, ou) {
  texte(s, ou);
  assert.ok(!s.includes("'"), `apostrophe droite : ${ou}`);
  assert.ok(!/[\u2012-\u2015]/.test(s), `tiret long : ${ou}`);
  assert.ok(!/\p{Extended_Pictographic}/u.test(s), `emoji : ${ou}`);
  assert.ok(!/ {2}|\.\.\./.test(s), `double espace ou points de suspension : ${ou}`);
  if (!PLURIEL.has(String(ou).split(".")[0])) assert.ok(!/\b(vous|votre|vos)\b/i.test(s.replace(/vous contacter|vous vendez|rendez-vous/gi, "")), `vouvoiement : ${ou}`);
  assert.ok(!/\d[%€]/.test(s), `espace manquante avant % ou € : ${ou}`);
  assert.ok(!/\d\.\d/.test(s.replace(/Starflit 1\.0/g, "")), `virgule décimale attendue : ${ou}`);
}

test("taux : champs, formats et ids", () => {
  date(VERIFIE, "VERIFIE");
  uniques(PLACEMENTS, "PLACEMENTS");
  for (const p of PLACEMENTS) {
    slug(p.id);
    for (const k of ["nom", "phrase", "impot", "conditions", "ou"]) propre(p[k], `${p.id}.${k}`);
    assert.ok(["immediate", "jours", "annees"].includes(p.dispo), `dispo : ${p.id}`);
    assert.ok(Number.isInteger(p.risque) && p.risque >= 1 && p.risque <= 5, `risque : ${p.id}`);
    assert.ok(p.taux === null || (Number.isFinite(p.taux) && p.taux > 0 && p.taux < 10), `taux : ${p.id}`);
    assert.ok(p.plafond === null || (Number.isInteger(p.plafond) && p.plafond > 0), `plafond : ${p.id}`);
    source(p, p.id);
  }
  for (const id of ["livret-a", "ldds", "lep", "livret-jeune", "cel", "pel", "fonds-euros", "pea-monde", "scpi", "crowdfunding"]) assert.ok(ids(PLACEMENTS).includes(id), `placement manquant : ${id}`);
});

test("taux : une estimation n'est jamais présentée comme un taux garanti", () => {
  for (const p of PLACEMENTS) {
    assert.equal(typeof p.estime, "boolean", p.id);
    if (!p.estime) { assert.equal(p.fourchette, null, p.id); continue; }
    assert.equal(p.taux, null, `${p.id} : estimé, donc sans taux ferme`);
    const [bas, haut] = p.fourchette;
    assert.ok(p.fourchette.length === 2 && bas >= 0 && bas < haut && haut <= 8, `fourchette : ${p.id}`);
  }
  for (const p of PLACEMENTS.filter((x) => x.taux !== null)) assert.equal(p.risque, 1, `${p.id} : un taux ferme suppose un capital garanti`);
});

test("taux : règles fiscales et annonces sourcées", () => {
  for (const [k, x] of Object.entries(FISCAL)) {
    assert.ok(x.valeur !== undefined, `valeur manquante : ${k}`);
    assert.ok(typeof x.unite === "string" && x.unite, `${k}.unite`); propre(x.note, `${k}.note`); source(x, k);
  }
  assert.equal(Math.round((FISCAL.impotForfaitaire.valeur + FISCAL.prelevementsSociaux.valeur) * 10) / 10, FISCAL.pfu.valeur);
  const bareme = FISCAL.baremeRevenus2025.valeur;
  assert.equal(bareme.at(-1).jusqua, null);
  bareme.slice(1).forEach((t, i) => { assert.ok(t.taux > bareme[i].taux); if (t.jusqua) assert.ok(t.jusqua > bareme[i].jusqua); });
  for (const e of FISCAL.exoneres.valeur) assert.ok(ids(PLACEMENTS).includes(e), `exonéré inconnu : ${e}`);
  uniques(ANNONCES, "ANNONCES");
  for (const a of ANNONCES) { slug(a.id); propre(a.texte, a.id); source(a, a.id); assert.match(a.date, /^\d{4}-\d{2}$/); assert.ok(ids(PLACEMENTS).includes(a.placement)); }
});

test("plateformes : champs, formats et couverture", () => {
  uniques(PLATEFORMES, "PLATEFORMES");
  assert.ok(PLATEFORMES.length >= 14 && PLATEFORMES.length <= 22, `${PLATEFORMES.length} plateformes`);
  for (const p of PLATEFORMES) {
    slug(p.id); propre(p.nom, p.id); propre(p.bon, `${p.id}.bon`);
    propre(p.attention, `${p.id}.attention`); assert.ok(p.attention.length > 40, `limite trop vague : ${p.id}`);
    assert.ok(p.enveloppes.length && p.enveloppes.every((e) => ENVELOPPES.includes(e)), `enveloppes : ${p.id}`);
    assert.deepEqual(Object.keys(p.frais), ["ordre", "garde", "gestion", "versement"], p.id);
    for (const [k, f] of Object.entries(p.frais)) if (f !== null) propre(f, `${p.id}.${k}`);
    assert.ok(Object.values(p.frais).some((f) => f !== null), `aucun frais connu : ${p.id}`);
    assert.ok(p.coutAn === null || (Number.isFinite(p.coutAn) && p.coutAn >= 0 && p.coutAn < 100), `coutAn : ${p.id}`);
    source(p, p.id);
  }
  const mini = { pea: 3, cto: 3, "assurance-vie": 3, per: 3, crypto: 3, crowdfunding: 2, scpi: 2, metaux: 2 };
  for (const [e, n] of Object.entries(mini)) assert.ok(PLATEFORMES.filter((p) => p.enveloppes.includes(e)).length >= n, `pas assez d'acteurs : ${e}`);
});

test("plateformes : ton neutre, sans promesse ni publicité", () => {
  for (const p of PLATEFORMES) for (const s of [p.bon, p.attention]) assert.ok(!/meilleur|idéal|parfait|incontournable|numéro 1|parrain|bonus|garanti sans/i.test(s), `ton publicitaire : ${p.id}`);
});

test("faq : thèmes, nombre et ids", () => {
  assert.deepEqual(ids(THEMES), ["budget", "epargne", "patrimoine", "bourse", "fiscalite", "immobilier", "crypto", "retraite", "appli"]);
  THEMES.forEach((t) => propre(t.nom, t.id));
  uniques(FAQ, "FAQ");
  assert.ok(FAQ.length >= 60 && FAQ.length <= 400, `${FAQ.length} questions`);
  for (const t of THEMES) assert.ok(FAQ.filter((f) => f.theme === t.id).length >= 5, `moins de 5 questions : ${t.id}`);
  assert.equal(new Set(FAQ.map((f) => f.q)).size, FAQ.length, "question en double");
});

test("faq : réponses courtes, claires et cherchables", () => {
  for (const f of FAQ) {
    slug(f.id); assert.ok(ids(THEMES).includes(f.theme), `thème inconnu : ${f.id}`);
    propre(f.q, `${f.id}.q`); propre(f.r, `${f.id}.r`);
    assert.match(f.q, /[?]$/, `question sans point d'interrogation : ${f.id}`);
    assert.match(f.r, /[.!?]$/, `réponse coupée : ${f.id}`);
    const phrases = (f.r.replace(/\n- [^\n]*/g, "").match(/[.!?](?=\s|$)/g) || []).length;
    // Une réponse d'aide donne des étapes : dix phrases courtes au plus, et jamais plus de 130 mots.
    assert.ok(phrases >= 2 && phrases <= 10, `${phrases} phrases : ${f.id}`); assert.ok(f.r.split(/\s+/).length <= 130, `trop long : ${f.id}`);
    assert.ok(f.mots.length >= 3, `mots : ${f.id}`);
    for (const m of f.mots) assert.match(m, /^[a-z0-9][a-z0-9 ,]*$/, `mot avec accent ou majuscule : ${f.id} « ${m} »`);
  }
});

test("faq : aucun chiffre de marché ou de fiscalité sans source", () => {
  // Ces réponses ne contiennent que des exemples de calcul ou des repères internes à l'application.
  const exemples = new Set(["cout-enfant", "epargner-petit-salaire", "charge-ou-depense", "reste-fin-de-mois", "revenus-irreguliers", "budget-a-deux", "grosses-depenses", "epargner-sans-y-penser",
    "calcul-patrimoine", "diversifier", "quel-risque", "cest-quoi-dca", "poids-des-frais", "combien-en-crypto", "commencer-tot", "perte-puis-gain", "interets-composes", "epargner-pour-projet", "rendement-locatif", "appli-gratuite", "contenu-abonnement"]);
  for (const f of FAQ) {
    if (f.source || f.verifie) source(f, f.id, FAQ_VERIFIEE);
    if (/\d ?[%€]/.test(f.r) && !exemples.has(f.id)) assert.ok(f.source, `chiffre sans source : ${f.id}`);
  }
  for (const id of exemples) assert.ok(ids(FAQ).includes(id), `exemple disparu : ${id}`);
  assert.ok(FAQ.filter((f) => f.source).length >= 40, "trop de réponses sans source");
});

test("faq : le prix de l'abonnement est celui de l'appli, partout", () => {
  const A = CONFIG.abonnement, prix = [A.mensuel.prix, A.annuel.prix].map((x) => x.toFixed(2).replace(".", ","));
  for (const id of ["appli-gratuite", "contenu-abonnement"]) { const f = FAQ.find((x) => x.id === id); for (const p of prix) assert.ok(f.r.includes(`${p} €`), `${id} : ${p}`); }
});

test("faq : le thème budget ne parle jamais d'épargne", () => {
  for (const f of FAQ.filter((x) => x.theme === "budget")) assert.ok(!/épargn|placement|invest/i.test(f.q + f.r), f.id);
});

test("faq : le thème appli couvre l'essentiel", () => {
  const tout = FAQ.filter((f) => f.theme === "appli").map((f) => f.q + f.r).join(" ");
  for (const m of [/téléphone/, /Restaurer/, /parcours/, /import de tes relevés/, /Paiements et abonnements/, /mode démo/, /prestataire agréé/, /Pépite/, /pause de 24 heures/, /contactmonpatrimoine1@gmail\.com/, /tu choisis tes supports/]) assert.match(tout, m); assert.doesNotMatch(tout, /répartitions? types?|profil de risque/);
});

test("cohérence : la faq et les taux disent la même chose", () => {
  const fr = (n) => String(n).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const r = (id) => FAQ.find((f) => f.id === id).r, p = (id) => PLACEMENTS.find((x) => x.id === id);
  assert.ok(r("livret-a-plein").includes(fr(p("livret-a").plafond)) && r("livret-a-plein").includes(fr(p("lep").taux) + " %"));
  assert.ok(r("livret-a-plein").includes(fr(p("ldds").plafond)) && r("livret-a-et-inflation").includes(fr(FISCAL.inflation.valeur) + " %"));
  assert.ok(r("flat-tax").includes(fr(FISCAL.prelevementsSociaux.valeur) + " %") && r("impot-crypto").includes(fr(FISCAL.cryptoSeuil.valeur) + " €"));
  assert.ok(r("retirer-du-pea").includes(fr(FISCAL.pfu.valeur) + " %") && r("impot-sur-or").includes(fr(FISCAL.metauxTaxe.valeur) + " %"));
  assert.ok(r("tranches-impot").includes(fr(FISCAL.baremeRevenus2025.valeur[1].jusqua)) && r("combien-emprunter").includes(fr(FISCAL.tauxEffort.valeur.part) + " %"));
  assert.ok(r("donner-aux-enfants").includes(fr(FISCAL.donArgent.valeur.montant)) && r("assurance-vie-deces").includes(fr(FISCAL.assuranceVieDeces.valeur.avant70)));
});

test("SOURCES.md : cite chaque placement et chaque plateforme, et avoue ses limites", () => {
  const md = readFileSync(new URL("../play-store/SOURCES.md", import.meta.url), "utf8");
  for (const u of [...PLACEMENTS, ...PLATEFORMES, ...ANNONCES].map((x) => x.source)) assert.ok(md.includes(u), `source absente du tableau : ${u}`);
  assert.match(md, /Ce que je n’ai pas pu confirmer/); assert.match(md, /Pour Fred/);
});
