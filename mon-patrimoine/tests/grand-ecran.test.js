// Tablette et ordinateur : le téléphone ne bouge pas, les seuils sont les mêmes partout, rien ne bloque la rotation.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync, existsSync } from "node:fs";
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), css = lire("app/css/grand.css").replace(/\/\*[\s\S]*?\*\//g, ""), index = lire("app/index.html"), sw = lire("app/sw.js");
let large = 0, haute = 0; const suivis = [];
const vrai = (q) => q.split(",").some((x) => [...x.matchAll(/\((min|max)-(width|device-height): (\d+)px\)/g)].every(([, m, d, n]) => { const v = d === "width" ? large : haute; return m === "min" ? v >= +n : v <= +n; }));
const stock = { getItem: () => null, setItem() {}, removeItem() {} }, media = (q) => ({ media: q, get matches() { return /width|height/.test(q) && vrai(q); }, addEventListener: (n, f) => suivis.push([q, n, f]) });
let verrou = false, champs = [];
Object.assign(globalThis, { window: { localStorage: stock }, addEventListener() {}, matchMedia: media, CSS: { escape: (x) => x }, document: { documentElement: { hasAttribute: () => verrou }, addEventListener() {}, activeElement: null, getElementById: () => null, querySelectorAll: () => [], querySelector: (s) => (/voile/.test(s) ? { querySelector: () => ({}), querySelectorAll: () => champs } : null) } });
const G = await import("../app/js/grand.js"), U = await import("../app/js/ui.js"), { barreDuBas } = await import("../app/js/ecrans/pepite-accueil.js");
const taille = (w, h) => { large = w; haute = h; };
// Découpe la feuille de style en blocs de premier niveau : [condition ou sélecteur, contenu].
const blocs = (s) => { const L = []; let n = 0, d = 0, tete = ""; for (let i = 0; i < s.length; i++) { if (s[i] === "{" && n++ === 0) { tete = s.slice(d, i).trim(); d = i + 1; } else if (s[i] === "}" && --n === 0) { L.push([tete, s.slice(d, i)]); d = i + 1; } } assert.equal(n, 0, "accolades équilibrées"); return L; };

test("grand.css se charge en dernier et reste disponible hors ligne", () => {
  const L = [...index.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]); assert.equal(L.at(-1), "css/grand.css");
  assert.match(sw, /"css\/grand\.css"/); assert.match(sw, /"grand"/);
});
test("sous 600 px de large, grand.css ne change rien, hormis les colonnes rendues transparentes", () => {
  for (const [q, dedans] of blocs(css)) {
    if (!q.startsWith("@media")) { assert.match(q, /\.cols/, q); assert.match(dedans.trim(), /^(display: contents;|margin-top: 6px;)$/, q); continue; }
    for (const x of q.replace("@media", "").split(",")) assert.ok(+x.match(/\(min-width: (\d+)px\)/)?.[1] >= 600, `« ${x.trim()} » toucherait un téléphone tenu droit`);
  }
});
test("les seuils de la barre sur le côté sont les mêmes dans le code et dans le style", () => {
  const js = [...lire("app/js/grand.js").matchAll(/"(\(min-width[^"]+)"/g)].map((m) => m[1]); assert.equal(js.length, 2); for (const q of js) assert.ok(css.includes(`@media ${q} {`), q);
});
test("téléphone, tablette debout, tablette couchée, ordinateur, téléphone couché : la bonne barre", () => {
  for (const [w, h, grand, cote] of [[360, 740, false, false], [390, 844, false, false], [480, 1000, false, false], [599, 1000, false, false], [600, 1024, true, false], [700, 1000, true, false], [640, 360, true, true], [800, 1280, true, false], [999, 700, true, false], [1000, 700, true, true], [1280, 800, true, true], [844, 390, true, true], [2560, 1440, true, true]]) { taille(w, h); assert.equal(G.grand(), grand, `${w}×${h}`); assert.equal(G.lateral(), cote, `${w}×${h}`); }
});
test("le clavier qui s’ouvre ne change pas la mise en page : les seuils portent sur l’appareil, pas sur la fenêtre", () => {
  const hauteurs = blocs(css).filter(([q]) => /\((min|max)-height/.test(q)); assert.equal(hauteurs.length, 1); assert.doesNotMatch(hauteurs[0][1], /onglets|#app|--cote|cols/, "seule la façon de défiler d’une fenêtre en dépend"); assert.doesNotMatch(lire("app/js/grand.js"), /\((min|max)-height/); assert.match(css, /max-device-height/);
});
test("les graphiques gardent leur dessin sur téléphone et doublent de largeur au-delà", () => {
  taille(390, 844); assert.deepEqual(G.cadre(170), [340, 170]); taille(1280, 800); assert.equal(G.cadre(170)[0], 680); taille(390, 844);
});
test("tourner l’appareil redessine l’écran, à chacun des deux seuils", () => {
  suivis.length = 0; let n = 0; G.surveiller(() => n++); assert.equal(suivis.length, 2); suivis.forEach(([, quoi, f]) => { assert.equal(quoi, "change"); f(); }); assert.equal(n, 2);
});
test("la barre : le nom de l’appli seulement sur le côté, Pépite entre les onglets dans les deux cas", () => {
  const noms = { mois: ["calendar-days", "Mois"], patrimoine: ["gem", "Patrimoine"], simuler: ["chart-line", "Simuler"], plus: ["menu", "Plus"] }, L = Object.keys(noms);
  const bas = barreDuBas(L, "mois", noms), cote = barreDuBas(L, "mois", noms, true); assert.doesNotMatch(bas, /n-marque/); assert.match(cote, /n-marque/);
  for (const x of [bas, cote]) { const p = x.indexOf('data-a="pepite"'); assert.ok(p > x.indexOf('data-v="patrimoine"') && p < x.indexOf('data-v="simuler"'), "Pépite au milieu"); assert.match(x, /aria-current="page"/); }
});
test("Échap : ferme la feuille du dessus, garde une saisie la première fois, ne touche à rien derrière le verrou", () => {
  const f = (cle, touchee = false) => { const x = { cle, touchee }; U.nav.feuilles.push(x); return x; };
  U.echapper(); assert.equal(U.nav.feuilles.length, 0, "sans feuille, rien");
  const bas = f("bas"), haut = f("haut"); U.echapper(); assert.ok(haut.sort && !bas.sort, "celle du dessus seulement");
  bas.touchee = true; champs = [{ value: "45", isConnected: true }]; U.echapper(); assert.ok(!bas.sort, "la saisie est gardée"); U.echapper(); assert.ok(bas.sort, "la deuxième fois ferme");
  champs = []; const x = f("x"); verrou = true; U.echapper(); assert.ok(!x.sort, "appli verrouillée"); verrou = false; U.nav.feuilles.length = 0;
});
test("rien ne bloque la rotation ni le redimensionnement", () => {
  assert.equal(JSON.parse(lire("app/manifest.webmanifest")).orientation, "any");
  const m = lire("android/app/src/main/AndroidManifest.xml"), j = lire("android/app/src/main/java/fr/moncap/app/MainActivity.java");
  assert.doesNotMatch(m, /screenOrientation/); assert.match(m, /resizeableActivity="true"/); assert.doesNotMatch(j, /setRequestedOrientation/);
  for (const x of ["orientation", "screenSize", "smallestScreenSize", "screenLayout", "keyboard", "density"]) assert.match(m, new RegExp(`configChanges="[^"]*\\b${x}\\b`), x); // sans eux, Android relance l'appli en tournant et la saisie se perd
});
test("captures tablette : six images aux formats de Google, citées dans la fiche", () => {
  const fiche = lire("play-store/fiche.md");
  for (const [k, w, h] of [["portrait-1-reste", 1080, 1920], ["portrait-2-etapes", 1080, 1920], ["portrait-3-pepite", 1080, 1920], ["paysage-1-patrimoine", 1920, 1080], ["paysage-2-ligne", 1920, 1080], ["paysage-3-simuler", 1920, 1080]]) {
    const u = new URL(`../play-store/images/tablette/${k}.png`, import.meta.url); assert.ok(existsSync(u), k); const b = readFileSync(u); assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20), b[25]], [w, h, 2], `${k} : taille, et pas de transparence`); assert.ok(fiche.includes(k), k);
  }
});
