// Un relevé d'une année, ou de plusieurs mois : tous les mois concernés se remplissent d'un coup, et les mois d'après suivent (demande de Fred, 27/12). Tout est inventé.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 28, 10) });
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => minuterie(f, 0);
const { monde, E, M, propres } = await import("./pepite-aide.js"), { faire, nav, bulleVue } = await import("../app/js/ui.js"), { importer } = await import("../app/js/ecrans/importer.js"), Bu = await import("../app/js/calculs/budget.js"), Etat = await import("../app/js/etat.js");
const nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), dit = () => nu(importer());
const F = (name, x) => { const b = new TextEncoder().encode(x); return { name, size: b.length, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; }, attendre = async () => { for (let i = 0; i < 300 && (i < 4 || /imp-attente/.test(importer())); i++) await new Promise((ok) => minuterie(ok, 20)); };
const partir = async (texte) => { nav.feuilles = []; nav.pile = []; nav.page = "importer"; nav.p = { v: "releve" }; faire("imp-autre"); faire("imp-fichier", {}, { files: [F("annee.csv", texte)], value: "" }); await attendre(); };
const d2 = (n) => String(n).padStart(2, "0"), L = (j, m, nom, v) => `${d2(j)}/${d2(m)}/2026;${nom};${String((v / 100).toFixed(2)).replace(".", ",")}`;
/** De a à b : paye, loyer, électricité qui augmente en septembre, courses, restaurant. plus : d'autres lignes d'un mois. */
const annee = (a, b, plus = {}) => ["Date;Libellé;Montant", ...Array.from({ length: b - a + 1 }, (_, i) => a + i).flatMap((m) => [L(2, m, "VIR SALAIRE SOCIETE EXEMPLE", 210000), L(5, m, "PRLV LOYER AGENCE DU PARC", -70000), L(9, m, "PRLV ELECTRICITE DU LAC", m < 9 ? -6000 : -7200), L(4, m, "CARTE CARREFOUR MARKET", -8000 - m * 100), L(14, m, "CARTE CARREFOUR MARKET", -7500), L(20, m, "CARTE RESTAURANT LE PHARE", -3200), L(27, m, "CARTE CARREFOUR MARKET", -6400), ...(plus[m] || [])])].join("\n");
const neuf = (parcours = "budget") => { monde("vide", parcours); E().abo = { actif: true, formule: "mensuel" }; const m = M(); m.comptes = [{ id: "cc", personne: E().personnes[0].id, nom: "Compte courant", solde: null }]; m.charges = []; m.revenus = []; m.depenses = m.depenses.map((d) => ({ ...d, budget: null, ops: [] })); m.genere = null; m.etapes = {}; m.matelas = null; E().mois = { "2026-12": { ...m, cle: "2026-12" } }; E().courant = "2026-12"; };

test("douze mois d’un coup : chacun a ses lignes, une même charge se suit d’un mois sur l’autre, rien n’est inventé", async () => {
  neuf(); await partir(annee(1, 12)); const t = dit(); assert.match(t, /12 mois à jour d’un coup/); assert.match(t, /Remplir mes 12 mois/); assert.equal((importer().match(/data-a="imp-voir"/g) || []).length, 12); assert.doesNotMatch(t, /Mois à remplir/);
  faire("imp-voir", { v: "2026-03" }); assert.match(dit(), /Mars touche une ligne pour la changer/); faire("imp-voir", { v: "2026-12" }); faire("imp-ok", {}, null); assert.match(nu(bulleVue()), /12 mois remplis/);
  const K = Object.keys(E().mois).sort(); assert.equal(K.length, 12); assert.equal(K[0], "2026-01"); assert.equal(E().courant, "2026-12"); const loyers = new Set(), elec = [];
  for (const k of K) { const m = E().mois[k], n = +k.slice(5), l = m.charges.filter((c) => c.montant === 70000); assert.equal(l.length, 1, k); loyers.add(l[0].id); assert.equal(m.charges.length, 2, `${k} : ${m.charges.map((c) => c.nom)}`); assert.equal(Bu.somme(m.revenus, (r) => r.montant), 210000, k); elec.push(m.charges.find((c) => c !== l[0]).montant); assert.equal(Bu.somme(m.depenses.flatMap((d) => d.ops), (o) => o.montant), 8000 + n * 100 + 7500 + 3200 + 6400, k); }
  assert.deepEqual(elec, [...Array(8).fill(6000), ...Array(4).fill(7200)]); assert.ok(loyers.size <= 2, `le loyer garde son identité : ${loyers.size}`);
  for (const k of K.slice(0, 11)) for (const d of E().mois[k].depenses) assert.ok(d.budget === null || d.budget === Bu.depense(d) || !d.ops.length, `${k} ${d.nom} : un mois passé ne montre pas un budget inventé`);
  await partir(annee(1, 12)); assert.match(dit(), /Je connais déjà toutes ces opérations/, "le même relevé ne compte rien deux fois");
});
test("un mois se laisse de côté, jamais le dernier", async () => {
  neuf(); await partir(annee(10, 12)); faire("imp-plus", { v: "2026-10" }); assert.match(dit(), /2 mois à jour d’un coup/); faire("imp-plus", { v: "2026-12" }); faire("imp-plus", { v: "2026-11" }, { animate() {} }); assert.match(dit(), /Un mois à jour/); assert.match(nu(bulleVue()), /Garde au moins un mois/); faire("imp-plus", { v: "2026-12" }); faire("imp-ok", {}, null); assert.deepEqual(Object.keys(E().mois).sort(), ["2026-11", "2026-12"]);
});
test("un relevé qui s’arrête en novembre : décembre, encore vide, repart de novembre", async () => {
  neuf(); await partir(annee(8, 11)); assert.match(dit(), /4 mois à jour d’un coup/); assert.match(dit(), /Décembre suivra/); faire("imp-ok", {}, null); assert.match(nu(bulleVue()), /4 mois remplis, et décembre suit/);
  const d = E().mois["2026-12"]; assert.deepEqual(d.charges.map((c) => c.montant).sort(), [7200, 70000].sort()); assert.ok(d.charges.every((c) => c.etat === "avenir")); assert.equal(d.revenus[0]?.montant, 210000); assert.equal(d.genere, null); assert.ok(d.depenses.every((x) => !x.ops.length)); assert.equal(E().courant, "2026-11");
});
test("les mois déjà préparés reçoivent ce qui revient, sans doublon ; un mois lancé ne bouge pas", async () => {
  neuf(); const b = E().mois["2026-12"]; b.charges = [{ id: "x1", nom: "Loyer", icone: "house", montant: 70000, etat: "avenir", compte: "cc", jour: 5 }]; b.revenus = [{ id: "r1", nom: "Salaire", icone: "banknote", montant: 210000, etat: "avenir", compte: "cc", jour: 2 }]; b.comptes[0].solde = 50000;
  const lance = { ...structuredClone(b), cle: "2027-01", genere: 1, etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 } }; E().mois["2027-01"] = lance; const avant = JSON.stringify(lance);
  await partir(annee(10, 11)); faire("imp-ok", {}, null); const d = E().mois["2026-12"]; assert.equal(d.charges.length, 2, d.charges.map((c) => c.nom).join()); assert.equal(d.charges.filter((c) => c.montant === 70000).length, 1); assert.ok(d.charges.some((c) => c.montant === 7200)); assert.equal(d.revenus.length, 1); assert.equal(d.comptes[0].solde, 50000); assert.equal(JSON.stringify(E().mois["2027-01"]), avant, "le mois lancé est intact");
});
test("quelques jours d’un mois qui n’existe pas ici ne le créent pas sans le dire", async () => {
  neuf(); await partir(["Date;Libellé;Montant", L(29, 11, "CARTE CARREFOUR MARKET", -2000), L(30, 11, "CARTE CARREFOUR MARKET", -1500), ...annee(12, 12).split("\n").slice(1)].join("\n")); assert.match(dit(), /Un mois à jour/); assert.match(importer(), /class=" sans" data-a="imp-voir" data-v="2026-11"/); faire("imp-ok", {}, null); assert.deepEqual(Object.keys(E().mois), ["2026-12"]);
});
test("une grosse année, 2 400 lignes et trois comptes d’habitudes, se calcule vite", async () => {
  const plus = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, Array.from({ length: 190 }, (__, n) => L(1 + (n % 28), i + 1, `CARTE BOUTIQUE ${String.fromCharCode(65 + (n % 26))}${n % 60}`, -(300 + n * 7)))])); neuf("epargne"); await partir(annee(1, 12, plus)); const t0 = performance.now(); assert.match(dit(), /12 mois à jour/); const t = performance.now() - t0; faire("imp-ok", {}, null); assert.equal(Object.keys(E().mois).length, 12); assert.ok(t < 4000, `${Math.round(t)} ms`); console.log(`# calcul : ${Math.round(t)} ms`); assert.ok(Etat.B());
});
test("les premiers jours du mois en cours ne se perdent pas, et on revient au mois en cours même après avoir regardé le mois d’avant", async () => {
  mock.timers.setTime(+new Date(2027, 0, 2, 10)); neuf("epargne"); await partir([annee(12, 12).trim(), "01/01/2027;CARTE LIDL 01/01;-41,30"].join("\n")); assert.match(dit(), /2 mois à jour d’un coup/); assert.doesNotMatch(importer(), /class=" sans"[^>]*data-v="2027-01"/);
  faire("imp-voir", { v: "2026-12" }); faire("imp-ok", {}, null); assert.equal(E().courant, "2027-01"); assert.ok(E().mois["2027-01"].depenses.some((d) => (d.ops || []).some((o) => o.montant === 4130)), "l’achat du 1er janvier est dans janvier"); mock.timers.setTime(+new Date(2026, 11, 28, 10));
});
test("une assurance vue une seule fois : la question est posée, et le mois suivant ne la reprend pas à tort", async () => {
  neuf(); await partir(annee(10, 11, { 11: [L(15, 11, "PRLV SEPA MAIF ASSURANCE AUTO", -54000)] })); let t = dit(); assert.match(t, /Elle revient quand \? .*vue une seule fois 540,00 €|Elle revient quand \? .*540 €/); assert.match(importer(), /aria-pressed="true" data-a="imp-rythme" data-v="[^"]+" data-o="12"/); assert.equal((t.match(/vue une seule fois/g) || []).length, 1, "le loyer et l’électricité ne posent pas de question");
  faire("imp-ok", {}, null); const n = E().mois["2026-11"], d = E().mois["2026-12"], a = n.charges.find((c) => c.montant === 54000); assert.deepEqual([a.tous, a.du], [12, "2026-11"]); assert.ok(!d.charges.some((c) => c.montant === 54000)); assert.ok(d.dort.charges.some((c) => c.montant === 54000), "elle attend novembre prochain");
  neuf(); await partir(annee(10, 11, { 11: [L(15, 11, "PRLV SEPA MAIF ASSURANCE AUTO", -54000)] })); faire("imp-rythme", { v: /data-a="imp-rythme" data-v="([^"]+)"/.exec(importer())[1], o: "1" }); faire("imp-ok", {}, null); assert.ok(E().mois["2026-12"].charges.some((c) => c.montant === 54000)); 
  neuf(); await partir(annee(10, 11, { 10: [L(15, 10, "PRLV SEPA MAIF ASSURANCE AUTO", -54000)], 11: [L(15, 11, "PRLV SEPA MAIF ASSURANCE AUTO", -54000)] })); assert.doesNotMatch(dit(), /revient quand/, "vue deux mois de suite : elle est mensuelle");
});
