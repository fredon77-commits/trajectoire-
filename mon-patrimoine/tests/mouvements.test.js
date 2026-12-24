import test from "node:test";
import assert from "node:assert/strict";
import { ajouterOp, modifierOp, retirerOp, completerOp, etatDe, opsDe, valoriser, suivre, accorder, dater, verserOuGagner, changerValeur, relireActif, clePortefeuille, renommerPortefeuille, supprimerPortefeuille } from "../app/js/calculs/mouvements.js";

const JOUR = "2026-12-24", o = { jour: JOUR };
const etf = (x = {}) => ({ id: "a", classe: "etf", nom: "ETF Monde", quantite: 10, prix: 5200, prixAchat: 4500, valeur: null, cout: null, enveloppe: "pea", plateforme: "Courtier A", ...x });
const livret = (x = {}) => ({ id: "l", classe: "livret-a", nom: "Livret A", valeur: 500000, cout: null, enveloppe: "livret", plateforme: "Banque A", maj: "2026-12-01", ...x });
const suite = (a, L) => L.reduce((x, op) => { const r = ajouterOp(x, op, o); assert.ok(r.ok, r.erreur); return r.a; }, a);
const vide = { id: "n", classe: "action", nom: "Société Alpha", valeur: null, cout: null, quantite: null, prix: null, prixAchat: null };

test("une ligne sans mouvement compte comme un seul achat, à la date si elle est connue", () => {
  const e = etatDe(etf()); assert.deepEqual([e.valeur, e.cout, e.latent, e.mise, e.encaisse, e.depuis], [52000, 45000, 7000, 45000, 0, null]);
  assert.equal(etatDe(etf({ depuis: "2025-03-12" })).depuis, "2025-03-12"); assert.deepEqual(opsDe(etf()).map((x) => [x.t, x.q, x.d, x.initial]), [["achat", 10, null, true]]);
  assert.equal(etatDe(etf({ prixAchat: null })).latent, null, "prix d'achat inconnu : pas de gain annoncé"); assert.equal(etatDe(etf({ prix: null })).latent, null, "prix du jour inconnu : pas de gain annoncé");
});
test("achats et ventes : prix de revient moyen pondéré, gain encaissé, gain restant", () => {
  const a = suite(vide, [{ id: "1", d: "2025-01-10", t: "achat", q: 10, prix: 10000 }, { id: "2", d: "2025-06-10", t: "achat", q: 10, prix: 12000 }, { id: "3", d: "2026-02-10", t: "vente", q: 5, prix: 15000 }]);
  const e = etatDe(valoriser(a, 14000, JOUR));
  assert.deepEqual([e.q, e.pru, e.cout, e.encaisse, e.latent, e.total], [15, 11000, 165000, 20000, 45000, 65000]); assert.deepEqual([e.mise, e.recupere, e.depuis], [220000, 75000, "2025-01-10"]);
  assert.ok(Math.abs(e.totalPct - 65000 / 2200) < 1e-9); assert.equal(a.quantite, 15); assert.equal(a.prixAchat, 11000);
});
test("l'ordre de saisie ne change rien, la date décide", () => {
  const L = [{ id: "1", d: "2025-01-10", t: "achat", q: 10, prix: 10000 }, { id: "2", d: "2025-06-10", t: "achat", q: 10, prix: 12000 }, { id: "3", d: "2026-02-10", t: "vente", q: 5, prix: 15000 }], x = etatDe(suite(vide, L)), y = etatDe(suite(vide, [L[1], L[0], L[2]]));
  assert.deepEqual([x.q, x.cout, x.encaisse], [y.q, y.cout, y.encaisse]);
});
test("vendre plus qu'on ne possède est refusé, même à une date où on en avait moins", () => {
  const a = suite(vide, [{ id: "1", d: "2025-01-10", t: "achat", q: 3, prix: 10000 }, { id: "2", d: "2025-06-10", t: "achat", q: 7, prix: 10000 }]);
  const r = ajouterOp(a, { id: "3", d: "2025-07-01", t: "vente", q: 11, prix: 10000 }, o); assert.equal(r.ok, false); assert.equal(r.champ, "q"); assert.match(r.erreur, /Tu avais 10 parts/);
  assert.equal(ajouterOp(a, { id: "3", d: "2025-02-01", t: "vente", q: 5, prix: 10000 }, o).ok, false); assert.equal(ajouterOp(a, { id: "3", d: "2024-02-01", t: "vente", q: 1, prix: 10000 }, o).ok, false);
  assert.equal(ajouterOp(a, { id: "3", d: "2025-07-01", t: "vente", q: 10, prix: 10000 }, o).ok, true); assert.equal(a.ops.length, 2, "l'actif de départ n'a pas bougé");
});
test("tout vendre au millionième près laisse zéro, et le gain est entier", () => {
  const a = suite({ ...vide, classe: "bitcoin" }, [{ id: "1", d: "2025-01-10", t: "achat", q: 0.1, prix: 5000000 }, { id: "2", d: "2025-02-10", t: "achat", q: 0.2, prix: 5000001 }, { id: "3", d: "2025-03-10", t: "vente", q: 0.3, prix: 6000000 }]), e = etatDe(a);
  assert.equal(e.q, 0); assert.equal(e.cout, 0); assert.equal(e.valeur, 0); assert.equal(e.encaisse, 1800000 - e.mise); assert.equal(e.total, e.recupere - e.mise);
});
test("au centime : gain latent plus gain encaissé tombent juste sur mille achats et ventes", () => {
  let a = vide, g = 7; const h = () => (g = (g * 48271) % 2147483647) / 2147483647, d = (i) => new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10);
  for (let i = 0; i < 300; i++) { const q = +(h() * 3 + 0.001).toFixed(6), tenu = etatDe(a).q || 0, t = h() > 0.6 && tenu > q ? "vente" : "achat", r = ajouterOp(a, { id: String(i), d: d(i), t, q, prix: 1000 + h() * 9000 }, o); assert.ok(r.ok); a = r.a; }
  const e = etatDe(valoriser(a, 7777.77, JOUR)); assert.equal(e.latent + e.encaisse, e.valeur + e.recupere - e.mise); assert.ok(Number.isInteger(e.total));
});
test("dividendes et frais entrent dans le gain total, pas dans le prix de revient", () => {
  const a = suite(etf({ depuis: "2025-01-02" }), [{ id: "r", d: "2025-06-01", t: "revenu", montant: 300 }, { id: "f", d: "2025-06-02", t: "frais", montant: 99 }]), e = etatDe(a);
  assert.deepEqual([e.pru, e.revenus, e.frais, e.latent, e.total], [4500, 300, 99, 7000, 7201]);
});
test("un achat sur une ligne sans prix d'achat : le gain reste inconnu, jamais zéro", () => {
  const e = etatDe(suite(etf({ prixAchat: null }), [{ id: "1", d: "2026-12-20", t: "achat", q: 1, prix: 5000 }])); assert.equal(e.cout, null); assert.equal(e.latent, null); assert.equal(e.total, null); assert.equal(e.q, 11);
});
test("un achat récent met le prix à jour, un vieil achat complète seulement l'histoire", () => {
  const a = etf({ maj: "2026-12-10" }); assert.equal(suite(a, [{ id: "1", d: "2026-12-20", t: "achat", q: 1, prix: 6000 }]).prix, 6000); assert.equal(suite(a, [{ id: "1", d: "2024-12-20", t: "achat", q: 1, prix: 3000 }]).prix, 5200);
});
test("versement et retrait sur un livret : la valeur suit, un retrait trop gros est refusé", () => {
  const a = suite(livret(), [{ id: "1", d: "2026-12-10", t: "achat", montant: 20000 }]); assert.equal(a.valeur, 520000); assert.equal(etatDe(a).latent, null);
  assert.equal(suite(a, [{ id: "2", d: "2026-12-11", t: "vente", montant: 120000 }]).valeur, 400000); assert.equal(ajouterOp(a, { id: "2", d: "2026-12-11", t: "vente", montant: 900000 }, o).champ, "montant");
  assert.equal(suite(livret(), [{ id: "1", d: "2026-01-10", t: "achat", montant: 20000 }]).valeur, 500000, "un vieux versement est déjà dans la valeur");
  const r = retirerOp(a, "1"); assert.ok(r.ok); assert.equal(r.a.valeur, 500000);
});
test("les intérêts d'un livret montent la valeur et ne sont pas comptés deux fois", () => {
  const e = etatDe(suite(livret({ cout: 500000 }), [{ id: "i", d: "2026-12-20", t: "revenu", montant: 8500 }])); assert.equal(e.valeur, 508500); assert.equal(e.latent, 8500); assert.equal(e.total, 8500);
});
test("vendre une maison : sa valeur tombe à zéro et le gain est encaissé", () => {
  const m = { id: "m", classe: "locatif", nom: "Studio", valeur: 10000000, cout: 8000000, maj: "2026-10-01" }, e = etatDe(suite(m, [{ id: "v", d: "2026-12-01", t: "vente", montant: 11000000 }])); assert.equal(e.valeur, 0); assert.equal(e.encaisse, 3000000); assert.equal(e.total, 3000000);
});
test("modifier puis retirer un mouvement revient exactement au départ", () => {
  const a = etf({ maj: "2026-12-10" }), b = suite(a, [{ id: "1", d: "2026-12-20", t: "achat", q: 2, prix: 6000 }]), m = modifierOp(b, "1", { q: 4 }, o); assert.ok(m.ok); assert.equal(m.a.quantite, 14);
  const r = retirerOp(m.a, "1"); assert.ok(r.ok); assert.deepEqual([r.a.quantite, r.a.prixAchat, r.a.prix, r.a.maj, r.a.ops], [10, 4500, 5200, "2026-12-10", undefined]);
});
test("retirer un achat dont dépend une vente est refusé avec une phrase claire", () => {
  const a = suite(vide, [{ id: "1", d: "2025-01-10", t: "achat", q: 3, prix: 10000 }, { id: "2", d: "2025-06-10", t: "vente", q: 3, prix: 11000 }]), r = retirerOp(a, "1"); assert.equal(r.ok, false); assert.match(r.erreur, /ventes/); assert.equal(modifierOp(a, "1", { q: 2 }, o).ok, false);
});
test("corriger l'achat de départ : date, quantité, prix", () => {
  const r = modifierOp(etf(), "depart", { d: "2025-05-05", prix: 4000 }, o); assert.ok(r.ok); assert.equal(r.a.prixAchat, 4000); assert.equal(r.a.depuis, "2025-05-05"); assert.equal(r.a.ops, undefined); assert.equal(r.a.prix, 5200);
  assert.equal(dater(etf(), "2025-05-05").depuis, "2025-05-05"); const b = suite(etf(), [{ id: "1", d: "2026-12-20", t: "achat", q: 1, prix: 5000 }]); assert.equal(etatDe(dater(b, "2025-05-05")).depuis, "2025-05-05");
});
test("les saisies impossibles sont refusées", () => {
  const non = (op, champ, a = etf()) => { const r = ajouterOp(a, { id: "x", d: "2026-12-01", ...op }, o); assert.equal(r.ok, false); assert.equal(r.champ, champ); assert.ok(r.erreur.endsWith(".")); };
  non({ t: "achat", q: 0, prix: 1 }, "q"); non({ t: "achat", q: 1 }, "prix"); non({ t: "achat", q: 1, prix: -5 }, "prix"); non({ t: "achat", q: 1, prix: 5, d: "2027-01-01" }, "d"); non({ t: "achat", q: 1, prix: 5, d: "" }, "d"); non({ t: "achat", q: 1, prix: 5, d: "2026-13-01" }, "d"); non({ t: "autre" }, "t"); non({ t: "revenu", montant: 0 }, "montant", livret());
});
test("deux champs suffisent, le troisième se calcule", () => {
  assert.equal(completerOp({ q: 3, prix: 1050 }, ["q", "prix"]).montant, 3150); assert.equal(completerOp({ q: 4, prix: 1, montant: 1000 }, ["q", "montant"]).prix, 250); assert.equal(completerOp({ prix: 250, montant: 1000 }, ["prix", "montant"]).q, 4); assert.equal(completerOp({ q: 0, montant: 1000 }, ["q", "montant"]).prix, null);
});
test("les photos s'éclaircissent avec l'âge et gardent la date du dernier vrai prix", () => {
  let a = etf({ quantite: 1, maj: undefined }); for (let i = 0; i < 1200; i++) { const d = new Date(Date.UTC(2023, 0, 1 + i)).toISOString().slice(0, 10); a = valoriser(a, 5000 + (i % 7), d); }
  assert.ok(a.suivi.length < 140, `${a.suivi.length} photos`); assert.equal(a.suivi.at(-1)[1], a.prix); assert.equal(a.suivi[0][0], "2023-01-01");
  const b = suivre(a, "2027-01-01"); assert.equal(b.maj, a.maj, "rouvrir l'appli ne rajeunit pas un prix");
});
test("une quantité écrite sans passer par un mouvement (import) est rattrapée", () => {
  const a = suite(etf(), [{ id: "1", d: "2026-11-01", t: "achat", q: 2, prix: 5000 }]), plus = accorder({ ...a, quantite: 15, prixAchat: 4700 }, JOUR); assert.equal(etatDe(plus).q, 15); assert.equal(etatDe(plus).cout, 70500);
  const moins = accorder({ ...a, quantite: 6 }, JOUR); assert.equal(etatDe(moins).q, 6); assert.equal(etatDe(moins).encaisse, 0, "une correction n'invente pas de gain"); assert.equal(accorder(a, JOUR), a);
});
test("de l'argent ajouté ou un gain ? On ne devine pas quand on ne sait pas", () => {
  assert.equal(verserOuGagner(livret({ maj: "2025-12-24" }), 508000, JOUR), "gain"); assert.equal(verserOuGagner(livret(), 600000, JOUR), "versement"); assert.equal(verserOuGagner(livret(), 400000, JOUR), "versement"); assert.equal(verserOuGagner(livret({ classe: "compte-courant" }), 500100, JOUR), "versement");
  assert.equal(verserOuGagner({ id: "v", classe: "assurance-vie", valeur: 100000, maj: "2026-12-01" }, 104000, JOUR), "demander"); assert.equal(verserOuGagner({ id: "m", classe: "residence", valeur: 100 }, 200, JOUR), "gain");
  const v = changerValeur({ id: "v", classe: "assurance-vie", valeur: 100000, cout: 90000, maj: "2026-12-01" }, 120000, "versement", "op", JOUR); assert.ok(v.ok); assert.equal(v.a.valeur, 120000); assert.equal(etatDe(v.a).latent, 10000);
  assert.equal(etatDe(changerValeur({ id: "v", classe: "assurance-vie", valeur: 100000, cout: 90000, maj: "2026-12-01" }, 120000, "gain", "op", JOUR).a).latent, 30000);
});
test("une sauvegarde abîmée reste lisible", () => {
  const r = relireActif({ id: "a", classe: "etf", ops: [null, { t: "achat", d: "hier", q: 1 }, { id: "1", t: "achat", d: "2026-01-01", q: 1, prix: 100, montant: 100 }, { id: "1", t: "vente", d: "2026-02-01", q: "x", montant: -4 }], suivi: [["2026-02-01", 5], ["2026-01-01", 4], ["x", 1], 3], ref: { type: "autre", code: "x" }, maj: 12 });
  assert.equal(r.ops.length, 2); assert.notEqual(r.ops[0].id, r.ops[1].id); assert.deepEqual([r.ops[1].q, r.ops[1].montant], [null, null]); assert.deepEqual(r.suivi, [["2026-01-01", 4], ["2026-02-01", 5]]); assert.equal(r.ref, undefined); assert.equal(r.maj, undefined);
  assert.deepEqual(relireActif({ id: "a", classe: "etf", valeur: 5 }), { id: "a", classe: "etf", valeur: 5 });
});
test("portefeuilles : renommer, déplacer, tout supprimer", () => {
  const E = { personnes: [{ id: "p1" }, { id: "p2" }], actifs: [etf(), etf({ id: "b", nom: "Autre", qui: "p1" }), etf({ id: "c", qui: "p2" }), livret(), { id: "d", classe: "credit-immo", valeur: 5, enveloppe: "pea", plateforme: "Courtier A" }] }, cle = clePortefeuille(E.actifs[0], "p1");
  assert.equal(cle, "pea|courtier-a|p1"); renommerPortefeuille(E, cle, { plateforme: "Courtier B" }); assert.deepEqual(E.actifs.map((a) => a.plateforme), ["Courtier B", "Courtier B", "Courtier A", "Banque A", "Courtier A"]);
  assert.equal(supprimerPortefeuille(E, "pea|courtier-b|p1"), 2); assert.equal(E.actifs.length, 3);
});
