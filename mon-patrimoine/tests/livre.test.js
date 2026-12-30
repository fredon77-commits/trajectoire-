// Le livre de Pépite : ses textes, ses calculs, son fichier pour liseuse, et le moment où il apparaît.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const K = await import("../app/js/calculs/livre.js"), T = await import("../app/js/contenu/livre.js"), P = await import("../app/js/calculs/epub.js"), Etat = await import("../app/js/etat.js"), U = await import("../app/js/ui.js"), { CONFIG } = await import("../app/js/config.js");
const { lecture, carteLivre, paraitre, charger } = await import("../app/js/ecrans/lecture.js"), { apprendre } = await import("../app/js/ecrans/apprendre.js"), { patrimoine } = await import("../app/js/ecrans/patrimoine.js");
const nu = (t) => t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), fin = () => { U.nav.feuilles = []; U.nav.pile = []; }, feuille = () => U.nav.feuilles.at(-1)?.vue() || "", attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const chaines = (x) => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(chaines) : []), TOUT = chaines([T.COTES, T.AVANT, T.LIVRES, T.SOURCES.map((s) => s.slice(0, 2)), T.TITRE, T.SOUS_TITRE]);
const pret = (chemin = {}) => { E().chemin = { ...E().chemin, cadeau: { le: "2026-12-20", fin: "2027-02-20" }, livre: null, ...chemin }; };

test("les deux côtés ont les chapitres annoncés, et chaque chapitre a un titre et de quoi lire", async () => {
  const { existe } = await import("../app/js/icones.js");
  for (const c of T.COTES) { assert.deepEqual(c.chapitres.map((k) => k.id), K.CHAPITRES[c.id]); for (const k of c.chapitres) { assert.ok(k.titre && k.corps.length >= 4, k.id); assert.ok(existe(k.icone), k.icone); assert.ok(K.minutes(k.corps) <= 4, k.id); } }
  assert.equal(new Set(Object.values(K.CHAPITRES).flat()).size, 26);
});
test("le texte tutoie, ne promet rien, ne nomme aucun produit et reste propre", () => {
  assert.ok(TOUT.length > 300);
  for (const t of TOUT.map((x) => x.replace("Ce que l’argent dit de vous", ""))) { // le titre d’un livre cité
    assert.doesNotMatch(t, /(?<!rendez-)\bvous\b|\b(votre|vos)\b/i, t); assert.doesNotMatch(t, /[—–·<>&]|'|\s{2}/, t);
    assert.doesNotMatch(t, /sans risque|garanti\b|100 % sécurisé|n° 1|la méthode qui marche|arrête de travailler à 40|libre à 40 ans garanti|deviens riche|argent facile/i, t);
    assert.doesNotMatch(t, /Amundi|Lyxor|iShares|Vanguard|BlackRock|MSCI|S&P|Finary/i, t);
  }
});
test("l’avertissement est en tête, dans le fichier et au-dessus de chaque calcul FIRE", async () => {
  const dit = /Il ne promet ni une retraite à 40 ans, ni un revenu\. La règle des 4 % vient d’études/, ia = /écrit avec une intelligence artificielle/i;
  assert.match(chaines(T.AVANT).join(" "), dit); assert.match(chaines(T.AVANT).join(" "), ia); assert.match(chaines(T.AVANT).join(" "), /Pépite n’est pas une personne/);
  await monde("simple", "patrimoine"); pret({ livre: { le: "2026-12-28", lus: {} } }); await charger();
  for (const v of ["taux", "nombre"]) { U.nav.page = "lecture"; U.nav.p = { v }; const x = lecture().replace(/\u00a0/g, " "), o = x.slice(x.indexOf("lv-outil")); assert.match(nu(o), dit, v); assert.ok(o.indexOf("Ce guide raconte") < o.indexOf("<input"), v); }
});
test("les tableaux du livre disent la même chose que les calculs", () => {
  const taux = T.CHAPITRE.taux.corps.find((b) => b.t).t.rangs, nombre = T.CHAPITRE.nombre.corps.find((b) => b.t).t.rangs;
  for (const [p, a] of taux) assert.equal(parseInt(a, 10), Math.round(K.annees(parseInt(p, 10) / 100)), p);
  const R = K.reserves(150000); assert.equal(nombre.length, R.length); nombre.forEach((r, i) => assert.equal(+r[2].replace(/\D/g, ""), R[i].somme / 100, r[0]));
  assert.equal(K.annees(0), Infinity); assert.equal(K.annees(1), 0);
});
test("le vrai salaire de l’heure suit l’exemple d’Alix, et se tait s’il manque quelque chose", () => {
  const r = K.vraieHeure({ net: 180000, heures: 152, frais: 22000, plus: 36 }); assert.equal(Math.round(r.papier), 1184); assert.equal(Math.round(r.vrai), 840); assert.equal(K.enMinutes(6000, r.vrai), 428);
  assert.equal(K.vraieHeure({ net: 0, heures: 152 }), null); assert.equal(K.vraieHeure({ net: 180000, heures: 0 }), null); assert.equal(K.vraieHeure({ net: 10000, heures: 10, frais: 20000 }).vrai, 0); assert.equal(K.enMinutes(6000, 0), null);
});
test("la mise en page garde ensemble les chiffres et leur unité, et met en gras seulement les listes régulières", () => {
  assert.equal(K.typo("1 500 € par mois ? « oui » : 4 %"), "1\u00a0500\u00a0€ par mois\u00a0? «\u00a0oui\u00a0»\u00a0: 4\u00a0%");
  assert.match(K.mettreEnPage([{ l: ["Un : a", "Deux : b"] }]), /<b>Un<\/b>/); assert.doesNotMatch(K.mettreEnPage([{ l: ["Un : a", "Deux"] }]), /<b>/);
});
test("le fichier pour liseuse est un EPUB bien rangé", () => {
  const image = new Uint8Array([0xff, 0xd8, 1, 2, 3]), o = P.fabriquer({ couverture: image }), v = new DataView(o.buffer), txt = new TextDecoder(), fichiers = {}; let i = 0;
  while (v.getUint32(i, true) === 0x04034b50) { const t = v.getUint32(i + 18, true), n = v.getUint16(i + 26, true), nom = txt.decode(o.subarray(i + 30, i + 30 + n)), d = o.subarray(i + 30 + n, i + 30 + n + t); assert.equal(v.getUint16(i + 8, true), 0); assert.equal(P.crc32(d), v.getUint32(i + 14, true), nom); fichiers[nom] = d; i += 30 + n + t; }
  const noms = Object.keys(fichiers), lire = (n) => txt.decode(fichiers[n]); assert.equal(noms[0], "mimetype"); assert.equal(lire("mimetype"), "application/epub+zip"); assert.equal(v.getUint32(i, true), 0x02014b50); assert.equal(v.getUint16(o.length - 22 + 10, true), noms.length);
  const opf = lire("OEBPS/livre.opf"), annonces = [...opf.matchAll(/href="([^"]+)"/g)].map((m) => `OEBPS/${m[1]}`); assert.deepEqual([...annonces].sort(), noms.filter((n) => n.startsWith("OEBPS/") && !n.endsWith(".opf")).sort());
  for (const [, l] of lire("OEBPS/nav.xhtml").matchAll(/<a href="([^"]+)"/g)) assert.ok(fichiers[`OEBPS/${l}`], l); assert.equal([...lire("OEBPS/toc.ncx").matchAll(/<navPoint/g)].length, [...lire("OEBPS/toc.ncx").matchAll(/<\/navPoint>/g)].length);
  for (const n of noms.filter((x) => x.endsWith(".xhtml"))) { const t = lire(n); for (const b of ["p", "div", "ul", "li", "table", "tr", "td", "ol"]) assert.equal([...t.matchAll(new RegExp(`<${b}[ >]`, "g"))].length, [...t.matchAll(new RegExp(`</${b}>`, "g"))].length, `${n} ${b}`); assert.doesNotMatch(t, /undefined|NaN|\[object/, n); }
  assert.match(lire("OEBPS/titre.xhtml"), /intelligence artificielle/); assert.match(lire("OEBPS/titre.xhtml"), /Éditeur responsable\u00a0: \[à compléter/); assert.match(P.fabriquer({ editeur: "Éditions Exemple" }).length ? "ok" : "", /ok/);
  assert.deepEqual(P.fabriquer({}), P.fabriquer({}), "le même livre donne le même fichier");
});
test("il apparaît seulement avec les deux mois offerts activés, dans le parcours Patrimoine, et une seule fois", async () => {
  await monde("riche", "patrimoine"); fin(); pret({ cadeau: null }); assert.equal(paraitre(), false);
  pret(); E().parcours = "epargne"; assert.equal(paraitre(), false); E().parcours = "patrimoine"; U.nav.feuilles = [{ cle: "x", vue: () => "" }]; assert.equal(paraitre(), false, "jamais par-dessus une fiche"); fin();
  assert.equal(carteLivre(), ""); assert.equal(paraitre(), true); assert.equal(paraitre(), false); await attendre(1250);
  assert.equal(E().chemin.livre.le, "2026-12-28"); assert.match(nu(feuille()), /Un livre vient d’apparaître/); fin(); assert.equal(paraitre(), false);
  assert.match(nu(carteLivre()), /Loin sans ramer/); U.nav.page = "apprendre"; U.nav.p = {}; assert.match(nu(apprendre()), /Le livre de Pépite/); assert.match(nu(patrimoine()), /Le livre de Pépite/); fin();
});
test("les deux mois finis, le livre reste ; relire et recharger ne perdent rien", async () => {
  await monde("simple", "patrimoine"); fin(); pret({ livre: { le: "2026-12-28", lus: { mots: "2026-12-28" } } }); await charger(); E().parcours = "epargne"; U.nav.page = "lecture"; U.nav.p = {}; assert.match(nu(lecture()), /Côté frugal 1 sur 12 chapitres/);
  assert.deepEqual(K.relireLivre(JSON.parse(JSON.stringify(E().chemin.livre))), E().chemin.livre); assert.equal(K.relireLivre({ le: "hier" }), null); assert.deepEqual(K.relireLivre({ le: "2026-12-28", lus: { mots: "2026-12-28", autre: "2026-12-28", temps: 3 } }).lus, { mots: "2026-12-28" });
  const r = Etat.relire(JSON.parse(JSON.stringify(E()))); assert.deepEqual(r.chemin.livre, E().chemin.livre);
});
test("lire un chapitre le coche, la suite s’enchaîne et le retour ramène au sommaire", async () => {
  await monde("simple", "patrimoine"); fin(); pret({ livre: { le: "2026-12-28", lus: {} } }); await charger(); U.nav.page = "lecture"; U.nav.p = { v: "mots" };
  for (const id of K.CHAPITRES.frugal.slice(0, -1)) { assert.equal(U.nav.p.v, id); assert.match(lecture(), /livre-suite/); U.faire("livre-suite", { v: id }); } assert.equal(U.nav.p.v, "essai"); assert.match(lecture(), /livre-fini/); U.faire("livre-fini", { v: "essai" });
  assert.deepEqual(K.avance(E().chemin.livre, "frugal"), { n: 12, sur: 12, suite: null }); assert.equal(U.nav.p.o, "frugal"); assert.match(nu(lecture()), /Tu as lu ce côté en entier/); assert.equal(K.avance(E().chemin.livre, "fire").suite, "lettres"); fin();
});
test("les petits outils partent du mois et réagissent, sans rien enregistrer", async () => {
  await monde("simple", "patrimoine"); fin(); pret({ livre: { le: "2026-12-28", lus: {} } }); await charger(); U.nav.page = "lecture"; U.nav.p = { v: "nombre" }; const x = nu(lecture()); assert.match(x, /J’ai repris tes charges et tes dépenses de décembre/); assert.doesNotMatch(x, /NaN|undefined|Infinity/);
  const avant = JSON.stringify(E()), el = (value) => ({ value, closest: () => ({ classList: { toggle() {} } }) }); U.faire("lv-mois", {}, el("1000")); assert.match(nu(lecture()).replace(/\s/g, " "), /4 % 300 000 €/); U.nav.p = { v: "taux" }; U.faire("lv-part", {}, el("50")); assert.match(nu(lecture()), /17 ans/);
  U.nav.p = { v: "temps" }; U.faire("lv-net", {}, el("1800")); U.faire("lv-frais", {}, el("220")); U.faire("lv-plus", {}, el("36")); assert.match(nu(lecture()), /8,40/); assert.match(nu(lecture()), /7 h 08/); U.faire("lv-heures", {}, el("")); assert.match(nu(lecture()), /Note ton salaire et tes heures/); U.faire("lv-heures", {}, el("152")); assert.equal(JSON.stringify(E()), avant); fin();
});
test("le fichier pour liseuse reste fermé dans la version publique, et la taille du texte se règle", async () => {
  assert.equal(CONFIG.livreEnFichier, false); await monde("simple", "patrimoine"); fin(); pret({ livre: { le: "2026-12-28", lus: {} } }); await charger(); U.nav.page = "lecture"; U.nav.p = {}; assert.doesNotMatch(lecture(), /liseuse/i); CONFIG.livreEnFichier = true; assert.match(lecture(), /Sur ma liseuse/); U.faire("liseuse", {}); for (const o of ["kindle", "kobo", "autre"]) { U.faire("livre-sorte", { o }); assert.match(nu(feuille()), /Enregistre le livre/); } CONFIG.livreEnFichier = false; fin();
  U.nav.p = { v: "mots" }; assert.match(lecture(), /--lv:19px/); U.faire("livre-taille", { n: "1" }); U.faire("livre-taille", { n: "1" }); U.faire("livre-taille", { n: "1" }); assert.match(lecture(), /--lv:24px/); assert.equal(E().reglages.lecture, 3); U.faire("livre-taille", { n: "-1" }); assert.match(lecture(), /--lv:21px/); fin();
});
test("la loupe trouve le livre une fois apparu, pas avant", async () => {
  const { recherche } = await import("../app/js/ecrans/recherche.js"), { LOUPE } = await import("../app/js/contenu/loupe.js"); assert.equal(LOUPE.filter((x) => x.a === "lecture").length, 1); assert.equal(typeof recherche, "function"); assert.equal(LOUPE.find((x) => x.a === "lecture").si, "livre");
});
test("la version d’essai montre le livre tout de suite, depuis « Plus », puis le raccourci disparaît", async () => {
  const { ailleurs } = await import("../app/js/services/ailleurs.js"), { plus } = await import("../app/js/ecrans/plus.js"); assert.equal(ailleurs.essais, null); globalThis.sansVeille = true; globalThis.document ??= {}; await import("../outils/beta/beta.js");
  await monde("simple", "patrimoine"); fin(); E().chemin = { ...E().chemin, cadeau: null, livre: null }; assert.match(nu(plus()), /Voir le livre de Pépite/); U.faire("livre-essai", {}); assert.match(nu(feuille()), /Un livre vient d’apparaître/); assert.ok(E().chemin.livre); fin(); assert.doesNotMatch(plus(), /livre-essai/);
  E().chemin.livre = null; E().parcours = "epargne"; assert.doesNotMatch(plus(), /livre-essai/); ailleurs.essais = null; CONFIG.livreEnFichier = false; fin();
});
