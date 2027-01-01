// La boussole des prix : les chiffres de l'Insee enchaînés sans erreur, l'histoire de chaque prix, et une aiguille qui dit la même chose que les lignes.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, monde } from "./pepite-aide.js";
const U = await import("../app/js/ui.js"), I = await import("../app/js/calculs/inflation.js"), { PRIX, LOYERS } = await import("../app/js/contenu/inflation.js"), { maj } = await import("../app/js/etat.js");
await (await import("../app/js/services/moteur.js")).chargerTard();
const { boussole, carteBoussole, detailPrix } = await import("../app/js/ecrans/inflation.js"), { bilanPage } = await import("../app/js/ecrans/bilan.js"), { FISCAL } = await import("../app/js/contenu/taux.js");
const net = (t) => t.replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]*>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " "), proche = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`), saisir = (n, v, d = {}) => U.faire(n, d, { value: String(v), closest: () => ({ classList: { toggle() {} } }) });
const page = () => { U.nav.page = "boussole"; return net(boussole()); }, fin = () => { U.nav.feuilles = []; U.nav.pile = []; };

test("les hausses s’enchaînent comme le ferait une calculatrice", () => {
  proche(I.cumul(1), 2.8); proche(I.cumul(2), (1.028 * 1.009 - 1) * 100); proche(I.cumul(5), (1.028 * 1.009 * 1.013 * 1.035 * 1.062 - 1) * 100); proche(I.hausse("2021-11", "2026-11"), I.cumul(5)); proche(I.hausse("2026-11-15", "2026-11-15"), 0);
  proche(I.hausse("2026-12-01", "2030-01-01"), 0); assert.equal(I.hausse("1999-01", "2010-01"), 0, "avant les chiffres connus, rien n’est inventé"); assert.ok(I.hausse("2026-05", "2026-11") > 1 && I.hausse("2026-05", "2026-11") < 1.8);
  assert.equal(FISCAL.inflation.valeur, PRIX.novembre[2026], "un seul chiffre dans tout le site"); assert.match(PRIX.source, /insee\.fr/); proche((148.06 / 145.77 - 1) * 100, LOYERS.trimestres.at(-1)[2], 0.006);
});
test("un chiffre plus récent n’est gardé que s’il vient de l’Insee", () => {
  const bon = I.lirePrix("PRIX | 2,4 | 2026-12 | https://www.insee.fr/fr/statistiques/9200001"); assert.deepEqual([bon.t, bon.mois, bon.page], [2.4, "2026-12", 9200001]); proche(I.cumul(1, bon), 2.4); assert.equal(I.dernier(bon), "2026-12");
  for (const t of ["RIEN", "PRIX | 2,4 | 2026-12 | https://exemple.fr/9200001", "PRIX | 240 | 2026-12 | https://www.insee.fr/fr/statistiques/9200001", "PRIX | 2,4 | 2026-10 | https://www.insee.fr/fr/statistiques/9200001", "PRIX | 2,4 | décembre | https://www.insee.fr/fr/statistiques/9200001"]) assert.equal(I.lirePrix(t), null, t);
  proche(I.cumul(1, { t: 2.4, mois: "2026-12" }), 2.8);
});
test("l’histoire d’un prix suit les mois, sans compter un montant exceptionnel ni mélanger les rythmes", () => {
  const e = { mois: { "2025-11": { charges: [{ id: "a", nom: "Loyer", montant: 70000 }, { id: "e", nom: "Eau", montant: 3000 }] }, "2026-01": { charges: [{ id: "a", nom: "Loyer", montant: 71000 }] }, "2026-05": { charges: [{ id: "a", nom: "Loyer", montant: 40000, habituel: 71000 }] }, "2026-12": { charges: [{ id: "a", nom: "Loyer", montant: 72000 }, { id: "e2", nom: "Eau", montant: 9600, tous: 3 }] } } }, L = e.mois["2026-12"].charges;
  assert.deepEqual(I.histoire(e, "charges", L[0], "2026-12").map((p) => [p.des, p.montant]), [["2025-11", 70000], ["2026-01", 71000], ["2026-12", 72000]]);
  assert.deepEqual(I.histoire(e, "charges", L[1], "2026-12").map((p) => p.montant), [9000, 9600], "30 € par mois, c’est 90 € par trimestre");
  const c = I.comparer(e, "charges", "2026-12", 1); assert.equal(c.L.length, 2); assert.equal(c.total.avant, 73000); assert.equal(c.total.ici, 75200); proche(c.total.brut, 3.01); assert.equal(c.manquent.length, 0);
  I.noterAncien(e, "charges", "a", "2023-01", 66000); assert.equal(I.prixA(I.histoire(e, "charges", L[0], "2026-12"), "2024-12"), 66000);
  const A = I.changements(I.histoire(e, "charges", L[0], "2026-12")); assert.deepEqual(A.map((y) => [y.an, y.montant, y.d, y.entre]), [[2023, 66000, null, null], [2025, 70000, 4000, ["2023-01", "2025-11"]], [2026, 71000, 1000, ["2025-11", "2026-01"]], [2026, 72000, 1000, ["2026-05", "2026-12"]]]);
  I.noterAncien(e, "charges", "a", "2023-01", null); assert.deepEqual(e.anciens, {}, "un ancien prix effacé ne laisse rien");
});
test("un mois recopié ne prouve pas que le prix n’a pas bougé", () => {
  const L = (montant, plus) => [{ id: "a", nom: "Loyer", montant, ...plus }], e = { mois: { "2025-12": { apres: true, reprise: "2026-01", charges: L(70000) }, "2026-01": { apres: true, reprise: "2026-12", charges: L(70000) }, "2026-12": { genere: 1, charges: L(70000) }, "2027-01": { reprise: "2026-12", charges: L(71000) } } }, x = e.mois["2026-12"].charges[0];
  assert.deepEqual(I.histoire(e, "charges", x, "2027-01").map((p) => [p.des, p.montant]), [["2026-12", 70000], ["2027-01", 71000]]); assert.equal(I.comparer(e, "charges", "2026-12", 1).manquent.length, 1);
  e.mois["2025-12"].charges = L(68000); assert.equal(I.prixA(I.histoire(e, "charges", x, "2026-12"), "2025-12"), 68000, "corrigé à la main, il compte"); e.mois["2025-12"].charges = L(70000, { vuLe: "2025-12-05" }); assert.equal(I.prixA(I.histoire(e, "charges", x, "2026-12"), "2025-12"), 70000, "vu sur un relevé, il compte aussi");
});
test("une hausse de loyer est reconnue quand elle suit l’indice", () => {
  assert.deepEqual(I.indice({ nom: "Loyer" }, 80000, 80920, "2026-10"), { t: "2026-T2", v: 1.15 }); assert.deepEqual(I.indice({ nom: "Redevance foncière" }, 20000, 20314, "2027-01"), { t: "2026-T3", v: 1.57 });
  assert.deepEqual(I.indice({ nom: "Loyer" }, 80000, 83000, "2026-10"), { trop: 1.57 }); assert.equal(I.indice({ nom: "Loyer" }, 80000, 80300, "2026-10"), null); assert.equal(I.indice({ nom: "Loyer" }, 80000, 83000, "2024-10"), null, "les indices plus anciens ne sont pas dans le site"); for (const nom of ["Taxe foncière", "Assurance logement", "Internet"]) assert.equal(I.indice({ nom }, 80000, 80920, "2026-10"), null, nom);
});
test("ce que les prix mangent est compté depuis le jour de chaque versement", () => {
  const L = [{ id: "x", f: [{ d: "2021-11-15", m: -100000 }] }, { id: "y", f: [{ d: "2025-11-15", m: -100000 }, { d: "2026-11-15", m: 50000 }] }, { id: "z", f: [{ d: "2024-01-01", m: null }] }], r = I.erosion(L, (p) => p.f);
  proche(r.mange, 15490 + 2800, 12); assert.deepEqual(r.sans, []); assert.equal(r.part, 0); const s = I.erosion([{ id: "z", investi: 100000, recupere: 40000, f: [{ d: null, m: -100000 }] }], (p) => p.f); assert.deepEqual([s.mange, s.sans, s.part], [0, ["z"], 1]); proche(I.erosion([{ id: "z", investi: 100000, recupere: 40000, f: [{ d: null, m: -100000 }] }], (p) => p.f, null, "2025-11").mange, 1680, 1); assert.equal(r.depuis, "2021-11-15"); const l = I.livretReel(1000000, 1.7); proche(l.reel, -1.07); assert.ok(l.an < -10600 && l.an > -10800);
  assert.equal(I.cote(0.1), "tient"); assert.equal(I.cote(2), "avance"); assert.ok(I.angle(50) <= 75 && I.angle(-50) >= -75 && I.angle(0) === 0);
});
test("la page demande un seul chiffre, puis l’aiguille parle", async () => {
  await monde("simple", "budget"); let t = page(); assert.match(t, /Il me manque un chiffre/); assert.match(t, /Combien en décembre 2025/); assert.doesNotMatch(t, /placement|livret|épargne/i); assert.equal(carteBoussole(), "", "le premier mois, elle n’a rien à dire de la personne"); maj((e) => { e.mois["2026-11"] = { ...structuredClone(e.mois["2026-12"]), cle: "2026-11", genere: 1 }; e.mois["2026-12"].genere ||= 1; }); assert.match(net(carteBoussole()), /Et toi, tu avances ou tu recules/); maj((e) => { delete e.mois["2026-11"]; });
  const x = M().revenus[0]; U.faire("bs-avant", { v: "revenus" }); assert.match(net(U.nav.feuilles.at(-1).vue()), /Et en décembre 2025/); U.faire("bs-pareil", { v: x.id }); U.faire("bs-avant-ok", {}, null);
  t = page(); assert.match(t, /Tu recules/); assert.match(t, /n’ont pas bougé, et les prix \+2,8 %/); assert.match(net(carteBoussole()), /de moins que les prix/);
  const manque = Math.round(M().revenus.reduce((s, y) => s + (y.id === x.id ? y.montant : 0), 0) * 0.028); assert.ok(t.includes(net(U.eur(manque))), `il manque ${manque} centimes`);
  U.faire("bulle-annuler"); assert.match(page(), /Il me manque un chiffre/); fin();
});
test("dans une charge, l’histoire du prix et l’ancien montant noté à la main", async () => {
  await monde("riche", "patrimoine"); const c = M().charges.find((y) => !y.unefois && y.montant > 0); U.faire("bs-ancien", { l: "charges", v: c.id }); assert.match(net(U.nav.feuilles.at(-1).vue()), /c’était combien/); U.faire("bs-an", { v: "2024" }); saisir("bs-prix", "10"); U.faire("bs-ancien-ok", {}, null); fin();
  assert.deepEqual(E().anciens[I.cleLigne("charges", c.id)], [{ des: "2024-01", montant: 1000 }]); const t = net(detailPrix("charges", c)); assert.match(t, /L’histoire de ce prix/); assert.match(t, /2024/); assert.match(t, /Depuis janvier 2024/);
  U.faire("ligne-ouvrir", { l: "charges", v: c.id }); assert.match(net(U.nav.feuilles.at(-1).vue()), /L’histoire de ce prix/); fin();
  const { relire } = await import("../app/js/etat.js"); assert.deepEqual(relire(JSON.stringify(E())).anciens, E().anciens, "gardé à la réouverture");
});
test("les placements : le même gain qu’ailleurs, moins la hausse des prix, et aucun conseil", async () => {
  await monde("riche", "patrimoine"); U.faire("bs-cap", { o: "placements" }); const t = page(); assert.match(t, /Vrai résultat/); const { gainDesPlacements } = await import("../app/js/ecrans/patrimoine-vues.js"), { avoir } = await import("../app/js/etat.js"), g = gainDesPlacements(avoir()).g; assert.ok(t.includes(net(`Gain depuis l’achat ${U.eur(g, { signe: true, rond: true })}`)), "le même gain que sur Bilan");
  if (/sans date d’achat/.test(t)) { U.faire("bs-depuis", { v: "24" }); assert.match(page(), /à peu près/); assert.equal(E().placeDepuis, "2024-12"); } assert.doesNotMatch(t, /tu devrais|mieux vaut|conseil/i); assert.match(t, /Un gain passé ne dit rien de la suite|c’est une réserve/); U.faire("bs-cap", { o: "revenus" });
  assert.match(net(bilanPage()), /La boussole des prix/); fin();
});
test("la recherche d’un chiffre récent ne part qu’avec une question générale", async () => {
  await monde("riche", "patrimoine"); const IA = await import("../app/js/services/ia.js"); let vu = ""; IA.brancher({ nom: "Claude", noms: [], budget: async () => null, demander: async () => "", remplir: async () => "", chercher: async (q) => { vu = q.demande; return { texte: "PRIX | 2,5 | 2026-12 | https://www.insee.fr/fr/statistiques/9200001", sources: [] }; } }); maj((e) => { e.reglages.ia = true; });
  await U.faire("bs-chercher", {}); await new Promise((r) => setTimeout(r, 20)); assert.match(vu, /insee\.fr/); for (const c of [...M().charges, ...M().comptes]) assert.ok(!vu.includes(c.nom)); assert.deepEqual(E().prixLus, { t: 2.5, mois: "2026-12", page: 9200001 }); assert.match(page(), /\+2,5 % en un an , en décembre 2026/); IA.brancher(null); fin();
});

test("un prix vu quatorze mois plus tôt est comparé à quatorze mois de hausse, et on le dit", () => {
  const T = (v) => [{ id: "a", nom: "Loyer", montant: v }], e = { mois: { "2025-11": { charges: T(70000) }, "2026-12": { charges: T(71500) }, "2027-01": { charges: T(71500) } } }, c = I.comparer(e, "charges", "2027-01", 1), x = c.L[0];
  assert.equal(x.depuis, "2025-11"); proche(x.prix, I.hausse("2025-09", "2026-11")); assert.ok(x.prix > I.cumul(1) + 0.1); proche(c.total.prix, x.prix); e.mois["2025-12"] = { charges: T(70000) }; const d = I.comparer(e, "charges", "2027-01", 1); assert.equal(d.L[0].depuis, null); proche(d.total.prix, I.cumul(1)); delete e.mois["2025-12"]; e.mois["2026-12"].charges = T(70000); assert.equal(I.comparer(e, "charges", "2027-01", 1).L[0].depuis, null, "le prix n’a pas bougé entre les deux : il était le même il y a un an");
});
test("la boussole ne conclut pas sur une petite ligne, et « je n’existais pas » est une réponse", async () => {
  await monde("simple", "epargne"); const m = M(), cle = m.cle; maj(() => { m.charges = [{ id: "g", nom: "Loyer", montant: 90000, compte: m.comptes[0].id }, { id: "p", nom: "Musique", montant: 1000, compte: m.comptes[0].id }]; m.revenus = [{ id: "r", nom: "Aide", montant: 20000, compte: m.comptes[0].id }]; E().anciens = {}; }); const an = `${+cle.slice(0, 4) - 1}${cle.slice(4)}`;
  maj(() => I.noterAncien(E(), "charges", "p", an, 1000)); assert.match(net(carteBoussole()), /tu avances ou tu recules/, "1 % des charges ne dit rien de toutes les charges"); U.nav.p = { cap: "charges" }; assert.match(page(), /D’après 1 charge sur 2 : en un an/);
  U.faire("bs-ligne", { l: "charges", v: "p" }); assert.match(net(U.nav.feuilles.at(-1).vue()), /0 % &lt; Les prix.*Moins de 50 centimes d’écart/); fin();
  U.nav.p = { cap: "revenus" }; page(); U.faire("bs-avant", { v: "revenus" }); U.faire("bs-avant-ok", {}, null); assert.doesNotMatch(page(), /sans prix d’avant|Combien en/); assert.match(page(), /Aide Ancien montant inconnu, pas compté/, "laissé vide, c’est « je ne sais pas », pas zéro"); fin();
  U.faire("bs-avant", { v: "revenus" }); U.faire("bs-pasla", { v: "r" }); U.faire("bs-avant-ok", {}, null); assert.match(page(), /n’existait pas il y a un an/); fin();
  maj(() => I.noterAncien(E(), "charges", "g", an, 88000)); maj(() => I.noterAncien(E(), "revenus", "r", an, 15000)); assert.match(page(), /Les deux ensemble Entre ce qui rentre et tes charges, il te reste .* € de (plus|moins) par mois/); U.nav.p = null;
});
test("« pareil » reprend le plus vieux prix connu, pas celui du contrat changé depuis", async () => {
  await monde("simple", "epargne"); const m = M(), k = m.cle, avant = `${k.slice(0, 5)}${String(+k.slice(5) - 1).padStart(2, "0")}`; maj((e) => { e.anciens = {}; m.charges = [{ id: "b", nom: "Box", montant: 1599, compte: m.comptes[0].id }]; e.mois[avant] = { ...structuredClone(m), cle: avant, charges: [{ ...m.charges[0], montant: 2999 }] }; });
  U.nav.p = { cap: "charges" }; page(); U.faire("bs-avant", { v: "charges" }); assert.match(net(U.nav.feuilles.at(-1).vue()), /29,99 €/); U.faire("bs-pareil", { v: "b" }); U.faire("bs-avant-ok", {}, null); assert.match(page(), /Box Avant : 29,99 €/); assert.match(net(detailPrix("charges", M().charges[0])), /15,99 € -?−?14 €|15,99 €/); fin(); U.nav.p = null;
});
