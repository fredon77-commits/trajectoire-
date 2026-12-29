// Le même Mon Cap sur plusieurs appareils (outils/beta/parts.js et moteur.js). Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { E, monde, CLE } from "./pepite-aide.js";
import { fausseBase } from "./partage-aide.js";
const { enParts, enEtat, texte, fondre, vide, resume, couper, relireDocs } = await import("../outils/beta/parts.js"), { moteur } = await import("../outils/beta/moteur.js"), { relire, neuf } = await import("../app/js/etat.js");
const copie = (x) => JSON.parse(JSON.stringify(x)), dodo = (ms) => new Promise((ok) => setTimeout(ok, ms)), etat = (quoi, p) => { monde(quoi, p); return relire(copie(E())); };

/** Un appareil : son état, sa base commune, son réseau. */
function appareil(base, e = relire(neuf()), o = {}) {
  const A = { e, reseau: { coupe: false }, etats: [], sale: false, B: null, libre: true, chocs: 0, poses: 0 };
  A.allumer = () => { A.m?.arreter(); A.m = moteur({ col: base.collection(A.reseau), qui: o.qui || "essai", base: A.B && copie(A.B), lire: () => enParts(A.e), poser: (P) => { A.poses++; A.e = relire(enEtat(P, A.e)); A.m?.bouge(); }, libre: () => A.libre, garder: (B) => { A.B = copie(B); }, sale: (v) => (v === undefined ? A.sale : (A.sale = v)), vide: (P) => vide(enEtat(P, A.e)), dire: (x) => A.etats.push(x), choc: () => { A.chocs++; } }, { pause: 3, relance: 4, rythme: 1e4 }); A.m.ecouter(); return A; };
  A.change = (f) => { f(A.e); A.sale = true; A.m.bouge(); }; return A.allumer();
}
const calme = async (...L) => { for (let i = 0; i < 200; i++) { await dodo(12); if (L.every((a) => a.m.etat() === "ok") && new Set(L.map((a) => texte(enParts(a.e)))).size === 1) { await dodo(25); if (new Set(L.map((a) => texte(enParts(a.e)))).size === 1 && L.every((a) => a.m.etat() === "ok")) return; } } assert.fail(`pas d'accord : ${L.map((a) => `${a.m.etat()} ${texte(enParts(a.e)).length}`).join(" | ")}`); };
const op = (id, montant = 500) => ({ id, montant, note: "", date: `${CLE}-03` });

test("découper puis remettre ensemble rend les mêmes chiffres, sans ce qui est propre à l'appareil", () => {
  for (const q of ["simple", "couple", "riche"]) { const e = etat(q); e.reglages.theme = "sombre"; e.reglages.partage = "egal"; const ici = relire(neuf()), x = relire(enEtat(enParts(e), ici)); assert.equal(texte(enParts(x)), texte(enParts(e)), q); assert.equal(x.reglages.theme, "auto"); assert.equal(x.reglages.partage, "egal"); }
  assert.ok(!texte(enParts(etat("riche"))).includes("jeton")); assert.equal(vide(relire(neuf())), true); assert.equal(vide(etat("simple")), false); assert.ok(resume(etat("riche")).placements > 0);
});
test("deux versions parties du même point se rejoignent : chaque ajout reste, chaque retrait aussi", () => {
  const e = etat("riche"), c = enParts(e), k = `mois-${CLE}`, a = copie(c), b = copie(c); a[k].depenses[0].ops.push(op("a1")); a[k].charges[0].montant = 61000; b[k].depenses[0].ops.push(op("b1")); b[k].charges.pop(); b.actifs[0].valeur = 777;
  a.histo = [{ d: "2026-01-02", net: 5 }, { d: "2026-01-04", net: 7 }]; c.histo = [{ d: "2026-01-02", net: 5 }]; b.histo = [{ d: "2026-01-02", net: 5 }, { d: "2026-01-03", net: 6 }];
  const { P } = fondre(a, c, b), m = P[k]; assert.deepEqual(m.depenses[0].ops.map((o) => o.id).filter((x) => /^[ab]1$/.test(x)).sort(), ["a1", "b1"]); assert.equal(m.charges[0].montant, 61000); assert.equal(m.charges.length, c[k].charges.length - 1); assert.equal(P.actifs[0].valeur, 777); assert.deepEqual(P.histo.map((h) => h.d), ["2026-01-02", "2026-01-03", "2026-01-04"]); assert.ok(!texte(P).includes("jour:"));
});
test("un long mois part en morceaux et se relit ; s'il en manque un, la part attend", () => {
  const t = "é’x".repeat(60000), L = couper(t); assert.ok(L.length > 1 && L.join("") === t); const d = (id, x) => ({ id, data: () => x });
  const D = [d("m", { rev: "r", n: L.length, s: "a", t: L[0] }), ...L.slice(1).map((x, i) => d(`m~a${i + 1}`, { rev: "r", t: x })), d("m~b1", { rev: "vieux", t: "non" })]; assert.equal(relireDocs(D).R.m.texte, t);
  const x = relireDocs(D.slice(0, 2)); assert.equal(x.R.m, undefined); assert.ok(x.incomplet.has("m")); assert.equal(relireDocs([d("z", { rev: "r", n: 1, t: "null" })]).R.z.texte, null); assert.deepEqual(relireDocs([d("z", { t: 4 }), d("y", null)]).R, {});
});
test("le téléphone remplit, la tablette toute neuve reprend tout, puis chacun suit l'autre", async () => {
  const b = fausseBase(), tel = appareil(b, etat("riche")); await calme(tel); const n = b.j.ecrits; assert.ok(n >= 4); const tab = appareil(b); await calme(tel, tab); assert.ok(tab.e.actifs.length); assert.equal(b.j.ecrits, n, "la tablette n'a rien réécrit");
  tab.change((e) => e.mois[CLE].depenses[0].ops.push(op("t1"))); await calme(tel, tab); assert.ok(tel.e.mois[CLE].depenses[0].ops.some((o) => o.id === "t1")); assert.equal(b.j.ecrits, n + 1, "seul le mois est parti");
  tel.change((e) => { e.actifs.pop(); }); await calme(tel, tab); assert.equal(tab.e.actifs.length, tel.e.actifs.length); assert.ok(!tel.etats.includes("choix") && !tab.etats.includes("choix"));
});
test("deux appareils déjà remplis : on demande, et la réponse vaut partout", async () => {
  for (const ici of [true, false]) { const b = fausseBase(), a = appareil(b, etat("simple")); await calme(a); const c = appareil(b, etat("couple")); await dodo(60); assert.equal(c.m.etat(), "choix"); const avant = texte(enParts(c.e)), la = texte(enParts(a.e)); c.change((e) => { e.prenom = "Alix"; }); await dodo(40); assert.equal(c.m.etat(), "choix"); assert.equal(texte(enParts(a.e)), la, "rien ne part sans réponse"); c.e.prenom = ""; c.m.choisir(ici); await calme(a, c); assert.equal(texte(enParts(a.e)), ici ? avant : la); }
});
test("sans réseau : rien ne part, rien ne se perd, tout se rejoint au retour", async () => {
  const b = fausseBase(), a = appareil(b, etat("simple")); await calme(a); const c = appareil(b); await calme(a, c); c.reseau.coupe = true;
  c.change((e) => e.mois[CLE].depenses[0].ops.push(op("c1"))); a.change((e) => e.mois[CLE].depenses[0].ops.push(op("a1"))); a.change((e) => { e.mois[CLE].charges[0].nom = "Loyer neuf"; }); await dodo(60); assert.equal(c.m.etat(), "attente"); assert.ok(!a.e.mois[CLE].depenses[0].ops.some((o) => o.id === "c1"));
  c.allumer(); await dodo(40); assert.ok(c.e.mois[CLE].depenses[0].ops.some((o) => o.id === "c1"), "page rouverte sans réseau"); c.reseau.coupe = false; b.reveiller(); await calme(a, c);
  assert.deepEqual(a.e.mois[CLE].depenses[0].ops.map((o) => o.id).filter((x) => /^[ac]1$/.test(x)).sort(), ["a1", "c1"]); assert.equal(c.e.mois[CLE].charges[0].nom, "Loyer neuf");
});
test("un vieil appareil qui n'a rien changé prend ce qui est neuf, même s'il a recalculé ses propres chiffres", async () => {
  const b = fausseBase(), a = appareil(b, etat("riche")); await calme(a); const c = appareil(b); await calme(a, c); c.m.arreter(); a.change((e) => { e.actifs[0].valeur = 4242; }); await calme(a);
  c.e.actifs[0].valeur = 11; c.sale = false; c.allumer(); await calme(a, c); assert.equal(a.e.actifs[0].valeur, 4242);
});
test("un appareil resté fermé longtemps reprend tout, sans ramener ce qui a été supprimé ailleurs", async () => {
  const b = fausseBase({ delai: 0 }), a = appareil(b, etat("simple")); await calme(a); const c = appareil(b); await calme(a, c); c.m.arreter(); const parti = a.e.mois[CLE].charges[0].id; a.change((e) => { e.mois[CLE].charges.shift(); }); await calme(a);
  for (let i = 0; i < 130; i++) { a.change((e) => { e.mois[CLE].depenses[0].ops = [op(`x${i}`, 100 + i)]; }); await a.m.tour(); } await calme(a); c.e.mois[CLE].charges[1].montant = 1; c.sale = false; c.allumer(); await calme(a, c);
  assert.deepEqual(c.e.mois[CLE].depenses[0].ops.map((o) => o.id), ["x129"]); assert.ok(!c.e.mois[CLE].charges.some((x) => x.id === parti)); assert.notEqual(a.e.mois[CLE].charges[0].montant, 1);
});
test("pendant qu'on écrit ici, l'écran ne bouge pas ; ce qui vient d'ailleurs arrive après", async () => {
  const b = fausseBase(), a = appareil(b, etat("simple")); await calme(a); const c = appareil(b); await calme(a, c); c.libre = false; const p = c.poses; a.change((e) => { e.prenom = "Alix"; }); await dodo(60); assert.equal(c.poses, p); assert.notEqual(c.e.prenom, "Alix"); c.libre = true; await calme(a, c); assert.equal(c.e.prenom, "Alix");
});
test("tout effacer ici vide la base, et l'autre appareil demande avant de s'effacer", async () => {
  const b = fausseBase(), a = appareil(b, etat("simple")); await calme(a); const c = appareil(b); await calme(a, c); a.e = relire(neuf()); a.B = null; const le = Date.now(); a.m.vider(le); await dodo(80); assert.ok([...b.D.values()].every((x) => ["null", String(le)].includes(JSON.parse(x).t))); assert.equal(c.m.etat(), "efface"); assert.equal(vide(c.e), false);
  c.m.choisir(true); await calme(a, c); assert.equal(vide(a.e), false, "gardé là-bas, il revient ici");
});
test("la base vidée d'un coup ne vide aucun appareil", async () => { const b = fausseBase(), a = appareil(b, etat("simple")); await calme(a); b.D.clear(); b.reveiller(); await dodo(40); assert.equal(vide(a.e), false); a.change((e) => { e.prenom = "Noa"; }); await calme(a); assert.ok(b.D.size > 0); });
test("une personne qui n'a pas le droit d'écrire garde ses chiffres chez elle, sans insister", async () => { const b = fausseBase(), a = appareil(b); a.reseau.refus = "invalid_argument"; a.e = etat("simple"); a.m.bouge(); await dodo(60); assert.equal(a.m.etat(), "refus"); const n = b.j.lus; a.change((e) => { e.prenom = "X"; }); await dodo(40); assert.equal(b.j.lus, n); assert.equal(b.D.size, 0); });
test("trois appareils, des centaines de gestes au hasard et des coupures : à la fin, tous pareils, aucun ajout perdu", async () => {
  let g = 7; const h = (n) => (g = (g * 48271) % 2147483647) % n; const b = fausseBase({ delai: 6 }), a = appareil(b, etat("simple")); await calme(a); const T = [a, appareil(b), appareil(b)]; await calme(...T); const faits = new Set(), otes = new Set();
  for (let i = 0; i < 260; i++) { const x = T[h(3)]; if (h(12) === 0) { x.reseau.coupe = !x.reseau.coupe; if (!x.reseau.coupe) b.reveiller(); } if (h(25) === 0) x.allumer();
    x.change((e) => { const d = e.mois[CLE].depenses[h(4)]; if (h(5) === 0 && d.ops.length) { const o = d.ops[h(d.ops.length)]; otes.add(o.id); d.ops = d.ops.filter((y) => y !== o); } else { const id = `n${i}`; faits.add(id); d.ops.push(op(id, 100 + i)); } }); if (h(3) === 0) await dodo(h(14)); }
  for (const x of T) x.reseau.coupe = false; b.reveiller(); await calme(...T); const la = new Set(a.e.mois[CLE].depenses.flatMap((d) => d.ops.map((o) => o.id))), perdus = [...faits].filter((x) => !la.has(x) && !otes.has(x)), revenus = [...otes].filter((x) => la.has(x)); assert.deepEqual(perdus, []); assert.ok(revenus.length < otes.size / 2, `revenus : ${revenus}`); // au pire, une ligne supprimée au même instant ailleurs revient : jamais l'inverse
});
test("un autre appareil écrit juste après nous, et la base le dit avant de confirmer notre envoi : personne ne se croit à jour avec une version de moins", async () => {
  const b = fausseBase({ delai: 1 }); let lent = false, z; const ajoute = (x, id) => x.change((e) => e.mois[CLE].depenses[0].ops.push(op(id, 700)));
  const tardive = { collection: (r) => { const c = b.collection(r); return { ...c, doc: (id) => { const d = c.doc(id); return { ...d, set: async (x) => { await d.set(x); if (!lent || id.includes("~")) return; lent = false; const n = b.j.ecrits; ajoute(z, "z1"); while (b.j.ecrits === n) await dodo(2); await dodo(20); } }; } }; } };
  const a = appareil(tardive, etat("simple")); await calme(a); z = appareil(b); await calme(a, z); lent = true; ajoute(a, "a1"); await calme(a, z); assert.equal(lent, false);
  for (const x of [a, z]) for (const id of ["a1", "z1"]) assert.ok(x.e.mois[CLE].depenses[0].ops.some((o) => o.id === id), id);
});
test("beaucoup de petites parties très agitées : aucune ne finit avec deux versions qui se disent à jour", async () => {
  await Promise.all(Array.from({ length: 24 }, async (_, w) => { let g = 7919 * (w + 1); const h = (k) => (g = (g * 48271) % 2147483647) % k, b = fausseBase({ delai: 6 + (w % 3) * 8 }), a = appareil(b, etat("simple")); await calme(a); const T = [a, appareil(b), appareil(b)]; await calme(...T);
    for (let i = 0; i < 40; i++) { T[h(3)].change((e) => e.mois[CLE].depenses[h(4)].ops.push(op(`w${w}n${i}`, 100 + i))); if (h(3) === 0) await dodo(h(14)); } b.reveiller(); await calme(...T); assert.equal(T[1].e.mois[CLE].depenses.flatMap((d) => d.ops).filter((o) => o.id.startsWith(`w${w}n`)).length, 40); }));
});
