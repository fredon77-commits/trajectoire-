// Affichage : œil fermé, typographie, contrastes, contrôle avant publication.
import test from "node:test"; import assert from "node:assert/strict"; import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs"; import { join, dirname } from "node:path"; import { tmpdir } from "node:os";
const ecoute = {}, stock = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: { localStorage: stock }, addEventListener() {}, matchMedia: () => ({ matches: true }), document: { addEventListener: (n, f) => { (ecoute[n] ??= []).push(f); }, activeElement: null, querySelectorAll: () => [] } });
const U = await import("../app/js/ui.js"), { E } = await import("../app/js/etat.js"), { controler } = await import("../outils/publier.mjs");
const css = readFileSync(new URL("../app/css/app.css", import.meta.url), "utf8");
const discret = (f) => { E.reglages.discret = true; try { f(); } finally { E.reglages.discret = false; } };
const emettre = (n, target) => (ecoute[n] || []).forEach((f) => f({ target }));

test("S5 : œil fermé, un montant saisi devient des points, un champ vide reste vide", () => {
  assert.equal(U.saisie(231055), "2\u202f310,55");
  discret(() => { assert.equal(U.saisie(231055), "•••"); assert.equal(U.saisie(null), ""); assert.equal(U.saisie(612, 2), "•••"); });
});
test("S5 : les points ne peuvent jamais être enregistrés comme un montant", () => {
  assert.ok(Number.isNaN(U.lire("•••"))); assert.ok(Number.isNaN(U.nombre("•••")));
});
test("S5 : le vrai montant revient quand on entre dans le champ, et suit la frappe", () => {
  assert.doesNotMatch(U.montant("x", 231055), /data-vrai/);
  discret(() => {
    const html = U.montant("x", 231055, { nom: "Solde" }); assert.match(html, /value="•••"/); assert.match(html, /data-vrai="2\u202f310,55"/);
    const champ = { dataset: { vrai: "2\u202f310,55", euro: "" }, value: "•••", matches: () => false, closest: () => null };
    emettre("focusin", champ); assert.equal(champ.value, "2\u202f310,55"); assert.equal(U.lire(champ.value), 231055);
    champ.value = "99,5"; emettre("input", champ); assert.equal(champ.dataset.vrai, "99,5");
  });
});
test("typographie : la ponctuation et l’unité restent collées au mot", () => {
  assert.equal(U.typo("C’est bien ça ? Oui !"), "C’est bien ça\u00a0? Oui\u00a0!"); assert.equal(U.typo("dans « Loyer » : 12 € ; 3 %"), "dans «\u00a0Loyer\u00a0»\u00a0: 12\u00a0€\u00a0; 3\u00a0%");
  assert.equal(U.typo("https://moncap.fr à 12:30"), "https://moncap.fr à 12:30"); assert.equal(U.typo(U.typo("a ?")), "a\u00a0?");
});

// --- couleurs : chaque texte se lit sur chacun de ses fonds, en clair et en sombre
const lum = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const rapport = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const jeux = [...css.matchAll(/\{([^{}]*--fond:[^{}]*)\}/g)].map((m) => Object.fromEntries([...m[1].matchAll(/--([\w-]+):\s*(#[0-9A-F]{6})/gi)].map((x) => [x[1], x[2]])));
test("contrastes : 4,5 au moins pour les textes et les boutons, dans chaque thème", () => {
  assert.ok(jeux.length >= 2, "un thème clair et un thème sombre");
  jeux.forEach((j, n) => {
    const v = { ...jeux[0], ...j }, P = [["pale", "carte"], ["pale", "fond"], ["pale", "creux"], ["doux", "carte"], ["doux", "fond"], ["doux", "creux"], ["bleu-t", "carte"], ["bleu-t", "bleu-f"], ["vert-t", "vert-f"], ["rouge-t", "rouge-f"], ["or-t", "or-f"], ["orange-t", "carte"], ["orange-t", "fond"]];
    for (const [t, f] of P) assert.ok(rapport(v[t], v[f]) >= 4.5, `thème ${n} : --${t} sur --${f} = ${rapport(v[t], v[f]).toFixed(2)}`);
    for (const f of ["vert", "rouge"]) assert.ok(rapport("#FFFFFF", v[f]) >= 4.5, `thème ${n} : blanc sur --${f} = ${rapport("#FFFFFF", v[f]).toFixed(2)}`);
    // La couleur d'action change de texte selon le thème, et le bandeau reste pétrole dans les deux.
    for (const [t, f] of [["sur-bleu", "bleu"], ["sur-corail", "corail"], ["sur-deep", "deep"], ["sur-deep", "deep-2"], ["deep-d", "deep"], ["deep-d", "deep-2"], ["encre", "panneau"], ["doux", "panneau"], ["bleu-t", "panneau"]]) assert.ok(rapport(v[t], v[f]) >= 4.5, `thème ${n} : --${t} sur --${f} = ${rapport(v[t], v[f]).toFixed(2)}`);
    for (const c of ["#8FE0B1", "#FFB3A8"]) for (const f of ["deep", "deep-2"]) assert.ok(rapport(c, v[f]) >= 4.5, `${c} sur --${f}`);
  });
});

// --- contrôle avant publication
const PRET = { "app/js/essai.js": "export const ESSAI = false;", "app/js/config.js": 'export const CONFIG = { version: "1.1.0", serveur: "https://api.moncap.fr" };', "app/sw.js": 'const VERSION = "moncap-1.1.0";', "package.json": '{ "version": "1.1.0" }', "android/app/build.gradle": 'versionCode 2\nversionName "1.1.0"', "play-store/derniere-version.json": '{"code":1,"nom":"1.0.0"}', "play-store/fiche.md": "ok", "play-store/mode-emploi.md": "Remplis les [À COMPLÉTER]" };
const essayer = (o = {}) => { const d = mkdtempSync(join(tmpdir(), "publier-")); try { for (const [f, t] of Object.entries({ ...PRET, ...o })) { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), t); } return controler(d).problemes; } finally { rmSync(d, { recursive: true }); } };
test("publier : rien à dire quand tout est prêt", () => assert.deepEqual(essayer(), []));
test("publier : refuse chaque oubli, avec le fichier à corriger", () => {
  const cas = [[{ "app/legal/conditions.html": "<p>[À COMPLÉTER : nom] et [À COMPLÉTER]</p>" }, /conditions\.html : 2 passages/], [{ "app/legal/conditions.html": '<p class="essai">Version d’essai.</p>' }, /conditions\.html : retire la ligne « Version d’essai »/], [{ "app/js/essai.js": "export const ESSAI = true;" }, /Abonnement simulé/], [{ "app/js/essai.js": "" }, /Abonnement simulé/], [{ "app/js/config.js": 'version: "1.1.0", serveur: ""' }, /Serveur vide.*Rétractation : sans serveur/s], [{ "app/js/config.js": 'version: "1.1.0", serveur: "http://localhost:8787"' }, /Adresse du serveur/], [{ "play-store/derniere-version.json": '{"code":2}' }, /Code de version à monter/], [{ "app/sw.js": 'const VERSION = "moncap-1.0.0";' }, /Version différente : app\/sw\.js/]];
  for (const [o, r] of cas) assert.match(essayer(o).join("\n"), r);
});
