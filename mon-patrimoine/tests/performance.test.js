import test from "node:test";
import assert from "node:assert/strict";
import { positions, periode, serieCours, portefeuilles, debutDe, PERIODES } from "../app/js/calculs/performance.js";
import { ajouterOp, valoriser, jourDe } from "../app/js/calculs/mouvements.js";

const NOW = new Date(2026, 11, 24, 15).getTime(), JOUR = "2026-12-24", o = { jour: JOUR }, il = (n) => { const d = new Date(NOW); d.setDate(d.getDate() - n); return jourDe(d.getTime()); };
const suite = (a, L) => L.reduce((x, op) => { const r = ajouterOp(x, op, o); assert.ok(r.ok, r.erreur); return r.a; }, a);
const pos = (...actifs) => positions({ personnes: [{ id: "p1" }], actifs }), biens = (...actifs) => positions({ personnes: [{ id: "p1" }], actifs }, { vue: "biens" }); // un livret est de l'épargne : il est dans la vue des biens, pas dans celle des placements
const per = (L, c) => periode(L, c, NOW), rond = (x) => Math.round(x * 100) / 100;
// 10 parts, prix connus : 100 € il y a un an, 120 € il y a un mois, 126 € il y a 7 jours, 127 € hier, 130 € aujourd'hui
const suivi = [[il(365), 10000], [il(30), 12000], [il(7), 12600], [il(1), 12700], [JOUR, 13000]];
const etf = (x = {}) => ({ id: "a", classe: "etf", nom: "ETF Monde", quantite: 10, prix: 13000, prixAchat: 8000, depuis: "2024-05-02", maj: JOUR, suivi, enveloppe: "pea", plateforme: "Courtier A", ...x });

test("une ligne suivie : chaque période part du bon prix", () => {
  const P = pos(etf()); for (const [c, g] of [["1j", 3000], ["7j", 4000], ["1m", 10000], ["1a", 30000], ["achat", 50000]]) { const r = per(P, c); assert.equal(r.g, g, c); assert.equal(r.complet, true, c); assert.equal(r.raison, null, c); assert.equal(r.part, 1); }
  assert.equal(rond(per(P, "1a").p), 30); assert.equal(rond(per(P, "achat").p), 62.5); assert.equal(per(P, "achat").depuis, "2024-05-02");
});
test("début de période : fin de mois et week-end", () => {
  assert.equal(debutDe("1m", new Date(2026, 2, 31, 12).getTime()), "2026-02-28"); assert.equal(debutDe("1a", new Date(2028, 1, 29, 12).getTime()), "2027-02-28"); assert.equal(debutDe("7j", NOW), "2026-12-17"); assert.equal(debutDe("achat", NOW), null);
});
test("sans prix assez ancien, on ne dit jamais 0 % : on part du premier prix connu, ou on dit qu'on ne sait pas", () => {
  const P = pos(etf({ suivi: [[il(12), 12500], [JOUR, 13000]] })), r = per(P, "1m"); assert.equal(r.g, 5000); assert.equal(r.depuis, il(12)); assert.equal(r.complet, false); assert.equal(r.raison, "cours");
  const seul = per(pos(etf({ suivi: [[JOUR, 13000]] })), "1m"); assert.equal(seul.g, null); assert.equal(seul.p, null); assert.equal(seul.raison, "cours"); assert.deepEqual(seul.serie, []);
  const vieux = per(pos(etf({ maj: il(60), suivi: [[il(400), 9000], [il(60), 13000]] })), "1m"); assert.equal(vieux.g, null, "un prix vieux de deux mois ne dit rien du dernier mois");
});
test("un versement n'est jamais un gain", () => {
  const a = suite(etf({ maj: il(20), prix: 12000, suivi: [[il(30), 12000], [il(20), 12000]] }), [{ id: "1", d: il(10), t: "achat", q: 5, prix: 12000 }]), r = per(pos(valoriser(a, 13000, JOUR)), "1m");
  assert.equal(r.g, 15000); assert.equal(r.base, 180000); assert.equal(rond(r.p), 8.33);
  const v = suite({ id: "v", classe: "assurance-vie", nom: "Contrat", valeur: 100000, cout: 100000, depuis: "2024-01-01", maj: il(35), suivi: [[il(35), 100000]] }, [{ id: "1", d: il(10), t: "achat", montant: 50000 }]); assert.equal(per(pos({ ...v, suivi: [...v.suivi, [il(10), 150000]], maj: il(10) }), "1m").g, 0);
});
test("un livret garanti ne gagne que ses intérêts, tout autre écart est un versement", () => {
  const l = { id: "l", classe: "livret-a", nom: "Livret A", valeur: 900000, cout: null, maj: JOUR, suivi: [[il(400), 500000], [il(30), 700000], [JOUR, 900000]] }; assert.equal(pos(l).length, 0); assert.equal(per(biens(l), "1a").g, null); assert.equal(per(biens(l), "1a").raison, "interets", "aucun intérêt noté : on le dit au lieu d'annoncer 0 %");
  assert.equal(per(biens(suite({ ...l, maj: il(1) }, [{ id: "i", d: JOUR, t: "revenu", montant: 9000 }])), "1a").g, 9000);
});
test("les livrets n'empêchent pas de connaître le reste, et ne le cachent pas non plus", () => {
  const l = { id: "l", classe: "livret-a", nom: "Livret A", valeur: 400000, cout: null, maj: JOUR }, r = per(biens(etf(), l), "1m"); assert.equal(r.g, 10000); assert.equal(r.complet, true); assert.equal(r.part, 1); assert.equal(r.base, 520000); assert.deepEqual(r.manquent, []);
  const x = per(biens(etf(), l), "achat"); assert.equal(x.g, 50000); assert.equal(x.raison, null); assert.equal(x.base, 480000); assert.equal(x.depuis, "2024-05-02");
  assert.equal(per(biens(etf({ suivi: [[JOUR, 13000]] }), l), "1m").g, null, "l'ETF n'est pas suivi : le livret seul ne fait pas un 0 %"); assert.equal(per(biens(etf({ suivi: [[il(9), 12500], [JOUR, 13000]] }), l), "1m").depuis, il(9));
});
test("vendre une partie : la valeur baisse, le gain reste", () => {
  const a = suite(etf({ maj: il(20), suivi: [[il(30), 12000], [il(20), 12000]], prix: 12000 }), [{ id: "v", d: il(5), t: "vente", q: 4, prix: 13000 }]), r = per(pos(valoriser(a, 13000, JOUR)), "1m"); assert.equal(r.g, 10000); assert.equal(r.base, 120000);
  const tout = suite(etf({ maj: il(20), suivi: [[il(30), 12000], [il(20), 12000]], prix: 12000 }), [{ id: "v", d: il(5), t: "vente", q: 10, prix: 13000 }]), P = pos(tout); assert.equal(P[0].valeur, 0); assert.equal(per(P, "1m").g, 10000, "une ligne vendue compte encore dans la période"); assert.equal(per(P, "achat").g, 50000);
});
test("dividendes comptés, frais retirés, sur la période seulement", () => {
  const a = suite(etf(), [{ id: "r", d: il(10), t: "revenu", montant: 700 }, { id: "f", d: il(10), t: "frais", montant: 200 }, { id: "r2", d: il(300), t: "revenu", montant: 5000 }]); assert.equal(per(pos(a), "1m").g, 10500); assert.equal(per(pos(a), "achat").g, 55500);
});
test("tout acheté pendant la période : c'est dit, avec la date", () => {
  const r = per(pos(etf({ depuis: il(40), prixAchat: 11000, suivi: [[il(40), 11000], [JOUR, 13000]] })), "1a"); assert.equal(r.g, 20000); assert.equal(r.raison, "recent"); assert.equal(r.depuis, il(40)); assert.equal(r.complet, false); assert.equal(r.base, 110000); assert.equal(r.serie[0].g, 0);
  assert.equal(per(pos(etf({ depuis: JOUR, prixAchat: 13000, suivi: [[JOUR, 13000]] })), "1m").g, null, "acheté aujourd'hui : rien à dire encore");
});
test("un portefeuille : les gains s'additionnent, les lignes sans prix sont nommées", () => {
  const b = etf({ id: "b", prixAchat: null, depuis: undefined, quantite: 2, suivi: [[JOUR, 13000]] }), P = pos(etf(), b), r = per(P, "1m"); assert.equal(r.g, 10000); assert.equal(r.raison, "partiel"); assert.deepEqual(r.manquent, ["b"]); assert.equal(rond(r.part), 0.83); assert.equal(r.complet, false);
  const c = etf({ id: "c", quantite: 1 }), d = per(pos(etf(), c), "1m"); assert.equal(d.g, 11000); assert.equal(rond(d.p), 8.33); assert.equal(d.complet, true);
  const x = per(P, "achat"); assert.equal(x.g, 50000); assert.equal(x.raison, "partiel"); assert.deepEqual(x.manquent, ["b"]);
});
test("quand presque tout est récent, on part du jour où la moitié est suivie", () => {
  const vieux = etf({ id: "v", quantite: 1 }), neuf = etf({ id: "n", quantite: 20, suivi: [[il(9), 12500], [JOUR, 13000]] }), r = per(pos(vieux, neuf), "1m"); assert.equal(r.depuis, il(9)); assert.equal(r.raison, "cours"); assert.equal(r.g, 10000 + 1000);
});
test("depuis l'achat : date ou prix manquants, chacun sa raison", () => {
  const r = per(pos(etf({ depuis: undefined })), "achat"); assert.equal(r.g, 50000); assert.equal(r.depuis, null); assert.equal(r.raison, "date"); assert.equal(r.serie.at(-1).g, 50000);
  assert.equal(per(pos(etf({ prixAchat: null })), "achat").raison, "mise"); assert.equal(per(pos(etf({ prix: null, maj: undefined, suivi: undefined })), "achat").raison, "cours"); assert.equal(per([], "1m").raison, "vide"); assert.equal(per(pos({ id: "c", classe: "compte-courant", valeur: 5000, suivi: [[il(30), 1], [JOUR, 5000]] }), "1m").raison, "vide");
});
test("depuis l'achat : une petite ligne sans date ne fait pas disparaître la courbe", () => {
  const P = pos(etf(), { id: "z", classe: "action", quantite: 3, prix: 2000, prixAchat: 1500, maj: JOUR }), r = per(P, "achat"); assert.equal(r.g, 51500); assert.equal(r.raison, "date"); assert.ok(r.serie.length > 3); assert.equal(r.serie[0].t, new Date(2024, 4, 2, 12).getTime()); assert.equal(r.serie[0].g, 0); assert.equal(r.serie.at(-2).g, 47000); assert.equal(r.serie.at(-1).g, 51500); assert.equal(r.serie.at(-1).v, 136000);
});
test("la courbe : temps croissant, commence à zéro gain, finit sur le gain annoncé", () => {
  const a = suite(etf(), [{ id: "1", d: il(15), t: "achat", q: 3, prix: 12300 }]), P = pos(a, etf({ id: "b", quantite: 4 }));
  for (const [c] of PERIODES) { const r = per(P, c); if (!r.serie.length) { assert.equal(r.g, null); continue; } assert.ok(r.serie.every((x, i) => !i || x.t > r.serie[i - 1].t), c); assert.equal(r.serie.at(-1).g, r.g, c); assert.equal(r.serie.at(-1).v, P[0].valeur + P[1].valeur); if (c !== "achat") assert.equal(r.serie[0].g, 0); }
});
test("les cours du marché remplacent un prix plus ancien et donnent l'historique", () => {
  const a = etf({ ref: { type: "isin", code: "fr0000000001" }, maj: il(3), suivi: undefined }), P = positions({ personnes: [], actifs: [a] }, { cours: { "isin:FR0000000001": { p: 14000, d: JOUR, histo: [[il(31), 10000], [il(7), 13500]] } } }); assert.equal(P[0].prix, 14000); assert.equal(per(P, "1m").g, 40000); assert.equal(a.prix, 13000, "l'actif enregistré ne change pas");
});
test("filtres : personne, crypto, biens ; les dettes n'y sont jamais", () => {
  const E = { personnes: [{ id: "p1" }, { id: "p2" }], actifs: [etf(), etf({ id: "b", qui: "p2" }), { id: "c", classe: "bitcoin", quantite: 1, prix: 100 }, { id: "d", classe: "residence", valeur: 9 }, { id: "e", classe: "credit-immo", valeur: 9 }] }, ids = (f) => positions(E, f).map((p) => p.id).join("");
  assert.equal(ids({}), "abc"); assert.equal(ids({ vue: "biens" }), "abcd"); assert.equal(ids({ vue: "crypto" }), "c"); assert.equal(ids({ qui: "p1" }), "ac"); assert.equal(ids({ qui: "p2" }), "b");
});
test("cours d'une part, portefeuilles", () => {
  const a = suite(etf(), [{ id: "1", d: il(15), t: "vente", q: 5, prix: 12300 }]), P = pos(a, etf({ id: "b", enveloppe: "cto" })), s = serieCours(P[0], "1m", NOW); assert.equal(s.serie[0].v, 12000); assert.equal(s.serie.at(-1).v, 13000); assert.equal(s.ops.length, 1); assert.equal(s.pru, 8000); assert.equal(s.complet, true); assert.equal(serieCours(P[0], "10a", NOW).raison, "recent");
  const G = portefeuilles(P); assert.deepEqual(G.map((g) => g.cle), ["cto|courtier-a|p1", "pea|courtier-a|p1"]); assert.equal(Math.round(G[0].part + G[1].part), 100);
});
test("rapide avec 200 lignes et beaucoup d'historique", () => {
  const L = Array.from({ length: 200 }, (_, i) => etf({ id: `x${i}`, suivi: Array.from({ length: 130 }, (_, k) => [il(130 - k), 10000 + k]) })), t = performance.now(), P = pos(...L); for (const [c] of PERIODES) per(P, c); assert.ok(performance.now() - t < 1500, `${Math.round(performance.now() - t)} ms`);
});

test("trois mois, et depuis le 1er janvier", () => {
  const t = (j) => new Date(`${j}T12:00:00`).getTime(); assert.equal(debutDe("3m", t("2026-12-24")), "2026-09-24"); assert.equal(debutDe("3m", t("2026-05-31")), "2026-02-28"); assert.equal(debutDe("6m", t("2026-12-24")), "2026-06-24"); assert.equal(debutDe("6m", t("2026-08-31")), "2026-02-28"); assert.equal(debutDe("an", t("2026-12-24")), "2025-12-31"); assert.equal(debutDe("an", t("2026-01-01")), "2025-12-31");
  const a = (suivi, x = {}) => positions({ personnes: [{ id: "p1" }], actifs: [{ id: "a", classe: "etf", quantite: 10, prix: 12000, prixAchat: 8000, depuis: "2024-01-02", maj: "2026-12-24", suivi, ...x }] }), T = t("2026-12-24");
  const L = a([["2025-12-30", 10000], ["2026-09-24", 11000], ["2026-12-24", 12000]]); assert.deepEqual([periode(L, "an", T).g, periode(L, "an", T).depuis, periode(L, "an", T).complet], [20000, "2025-12-31", true]); assert.deepEqual([periode(L, "3m", T).g, periode(L, "3m", T).p.toFixed(2)], [10000, "9.09"]);
  assert.equal(periode(a([["2026-12-24", 12000]], { depuis: null }), "an", T).g, null, "sans prix de janvier, on ne montre pas 0 %");
  const v = positions({ personnes: [], actifs: [{ id: "l", classe: "livret-a", valeur: 101000, ops: [{ id: "1", d: "2025-06-01", t: "achat", montant: 100000 }, { id: "2", d: "2026-01-01", t: "revenu", montant: 1000 }] }] }, { vue: "biens" }); assert.equal(periode(v, "an", T).g, 1000, "les intérêts du 1er janvier comptent dans l'année");
});
