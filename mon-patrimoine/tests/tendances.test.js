// « Mes chiffres », côté calcul : des mois inventés, recomptés à la main.
import test from "node:test";
import assert from "node:assert/strict";
import { moisLus, surCent, memeJour, postesDuMois, histoirePoste, plusGros, habitudes, enUnAn, joursDevant, misDeCote } from "../app/js/calculs/tendances.js";

const op = (id, montant, date, o = {}) => ({ id, montant, date, note: "", ...o }), poste = (id, nom, budget, ops = [], o = {}) => ({ id, nom, icone: "tag", budget, compte: "cc", ops, ...o });
const mois = (cle, { salaire = 200000, loyer = 80000, postes = [], ...o } = {}) => ({ cle, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 100000 }], charges: [{ id: "c1", nom: "Loyer", montant: loyer, etat: "passe", compte: "cc" }], revenus: [{ id: "r1", nom: "Salaire", montant: salaire, etat: "passe", compte: "cc" }], depenses: postes, versements: [], virementsFaits: [], matelas: 0, etapes: {}, genere: 1, ...o });
const E = (...M) => ({ mois: Object.fromEntries(M.map((m) => [m.cle, m])) });
const NOV = mois("2026-11", { postes: [poste("d1", "Courses", 40000, [op("a", 10000, "2026-11-03"), op("b", 20000, "2026-11-20"), op("c", 6000, "2026-11-28")]), poste("d2", "Restaurant", 5000, [op("d", 5000, "2026-11-14")])] });
const DEC = mois("2026-12", { postes: [poste("d1", "Courses", 40000, [op("e", 12000, "2026-12-02"), op("f", 9000, "2026-12-10")]), poste("d2", "Restaurant", 5000, [op("g", 7000, "2026-12-06")])] });

test("un mois lu : ce qui est noté, ce qui était prévu, ce qui entre", () => {
  const [n, d] = moisLus(E(NOV, DEC), "2026-12-15"); assert.equal(n.cle, "2026-11"); assert.equal(n.depenses, 41000); assert.equal(n.entre, 200000); assert.equal(n.charges, 80000); assert.equal(n.jours, 30); assert.equal(n.entier, true); assert.equal(n.encours, false);
  assert.equal(d.depenses, 28000); assert.equal(d.prevu, 47000, "400 € de courses prévus, et 70 € de restaurant déjà partis"); assert.equal(d.jours, 15); assert.equal(d.encours, true);
});
test("un mois préparé d'avance, ou jamais commencé, n'est pas un mois vécu", () => {
  const vide = { ...mois("2026-10"), genere: null }; assert.deepEqual(moisLus(E(vide, NOV, mois("2027-01")), "2026-12-15").map((x) => x.cle), ["2026-11"]);
});
test("un remboursement se retire de l'achat, même noté le mois d'après", () => {
  const n = mois("2026-11", { postes: [poste("d1", "Achats", 30000, [op("a", 20000, "2026-11-03"), op("b", 5000, "2026-11-04")])] }), d = mois("2026-12", { postes: [poste("d1", "Achats", 30000, [op("z", -15000, "2026-12-02", { rembourse: "a" }), op("y", 3000, "2026-12-03")])] });
  const L = moisLus(E(n, d), "2026-12-15"); assert.deepEqual(plusGros(L[0]).map((a) => a.v), [5000, 5000]); assert.equal(L[1].achats.length, 1);
});
test("sur 100 € qui entrent : la somme fait toujours 100, le prévu compte pour le mois en cours", () => {
  const [n, d] = moisLus(E(NOV, DEC), "2026-12-15"), c = surCent(d); assert.equal(c.charges + c.depenses + c.cote + c.reste, 100); assert.equal(c.charges, 40); assert.equal(c.trop, 0); assert.equal(c.reste, 36);
  const f = surCent(n); assert.equal(f.charges + f.depenses + f.reste, 100);
  const T = surCent(moisLus(E(mois("2026-12", { salaire: 100000, loyer: 90000, postes: [poste("d1", "Courses", 30000, [op("a", 1000, "2026-12-02")])] })), "2026-12-15")[0]); assert.equal(T.trop, 20); assert.equal(T.reste, 0);
  assert.equal(surCent({ entier: true, entre: 0 }), null); assert.equal(surCent(moisLus(E({ ...DEC, partiel: "2026-12-10" }), "2026-12-15")[0]), null, "un mois commencé en route ne dit pas tout");
});
test("mis de côté : ce qui est versé, moins ce qui est repris", () => {
  const m = mois("2026-12", { postes: DEC.depenses, versements: [{ montant: 30000, date: "2026-12-05" }], revenus: [{ id: "r1", nom: "Salaire", montant: 200000, etat: "passe" }, { id: "r2", nom: "Repris de mon livret", montant: 10000, etat: "passe", repris: true }] });
  assert.equal(misDeCote(m), 20000); const x = moisLus(E(m), "2026-12-15")[0]; assert.equal(x.entre, 200000); const c = surCent(x, { cote: true }); assert.equal(c.cote, 10); assert.equal(c.charges + c.depenses + c.cote + c.reste, 100);
});
test("au même jour du mois : jamais un demi-mois contre un mois entier", () => {
  assert.deepEqual(memeJour(moisLus(E(NOV, DEC), "2026-12-15")), { v: 28000, avant: 15000, cle: "2026-11", jour: 15 });
  assert.equal(memeJour(moisLus(E(NOV), "2026-12-15")), null); const flou = { ...NOV, depenses: [poste("d1", "Courses", 40000, [op("a", 10000, ""), op("b", 20000, "2026-11-20"), op("c", 20000, "2026-11-21")])] }; assert.equal(memeJour(moisLus(E(flou, DEC), "2026-12-15")), null, "une dépense sans date fausserait la comparaison");
});
test("un poste contre son habitude, et son histoire", () => {
  const J = mois("2027-01", { postes: [poste("d1", "courses", 40000, [op("h", 50000, "2027-01-02")]), poste("d9", "Cadeaux", 3000, [op("i", 3000, "2027-01-04")])] }), L = moisLus(E(NOV, DEC, J), "2027-02-01"), P = postesDuMois(L, L[2]);
  assert.equal(P[0].moyenne, (36000 + 21000) / 2); assert.equal(P[0].d, 21500); assert.equal(P[0].sur, 2); assert.equal(P[1].moyenne, null); assert.equal(P[1].d, null);
  assert.deepEqual(histoirePoste(L, "courses").map((x) => x.v), [36000, 21000, 50000]); assert.deepEqual(histoirePoste(L, "cadeaux").map((x) => x.v), [0, 0, 3000]);
  const enCours = moisLus(E(NOV, DEC), "2026-12-15"); assert.equal(postesDuMois(enCours, enCours[1])[0].d, null, "le mois en cours n'est pas fini : pas d'écart");
});
test("les habitudes : assez de dépenses, sinon rien", () => {
  assert.equal(habitudes(moisLus(E(DEC), "2026-12-15")), null); const H = habitudes(moisLus(E(NOV, DEC), "2026-12-15")); assert.equal(H.n, 7); assert.equal(H.total, 69000); assert.equal(H.moyen, 9857); assert.equal(H.jours, 45); assert.equal(H.sans, 38); assert.equal(H.semaine, null);
  const B = mois("2026-11", { postes: [poste("d1", "Courses", 90000, Array.from({ length: 14 }, (_, i) => op(`x${i}`, i % 7 === 5 ? 9000 : 1000, `2026-11-${String(i + 2).padStart(2, "0")}`)))] }), S = habitudes(moisLus(E(B), "2026-12-15")); assert.equal(S.top, 5, "le 7 et le 14 novembre 2026 sont des samedis"); assert.equal(S.semaine[5].v, 18000); assert.equal(S.sans, 16);
});
test("en un an : la moyenne des mois finis, douze fois", () => {
  const [a, b] = enUnAn(moisLus(E(NOV, DEC), "2027-01-03")); assert.deepEqual([a.nom, a.mois, a.an], ["Courses", 28500, 342000]); assert.deepEqual([b.nom, b.an], ["Restaurant", 72000]); assert.deepEqual(enUnAn(moisLus(E(DEC), "2026-12-15")), []);
});
test("combien de jours devant soi", () => {
  const L = moisLus(E(NOV, DEC), "2026-12-15"), r = joursDevant(L, 100000); assert.equal(r.cle, "2026-11"); assert.equal(r.jour, Math.round((80000 + 41000 + 4000) / 30)); assert.equal(r.jours, 24); assert.equal(joursDevant(L, -500), null); assert.equal(joursDevant([], 1000), null);
});
test("un mois connu par un relevé : ses dépenses comptent, pas ses revenus ni ses charges", () => {
  const n = { ...NOV, genere: null, apres: true, releves: { cc: { fin: "2026-11-30" } } }, L = moisLus(E(n, DEC), "2026-12-15"); assert.equal(L[0].entier, true); assert.equal(L[0].complet, false); assert.equal(L[0].releve, true); assert.equal(surCent(L[0]), null);
  assert.equal(memeJour(L), null, "un relevé complet contre des notes à la main, ça ne se compare pas"); assert.deepEqual(memeJour(moisLus(E(n, { ...DEC, releves: { cc: {} } }), "2026-12-15")), { v: 28000, avant: 15000, cle: "2026-11", jour: 15 });
});
test("un mois commencé en route redevient entier quand un relevé rapporte ses premières lignes", () => {
  const ops = Array.from({ length: 12 }, (_, i) => op(`o${i}`, 1000, `2026-12-${String(i + 1).padStart(2, "0")}`)), m = mois("2026-12", { postes: [poste("d1", "Courses", 40000, ops)], partiel: "2026-12-20" }), lu1 = (x) => moisLus(E(x), "2026-12-28")[0];
  assert.equal(lu1(m).entier, true); assert.equal(lu1(m).complet, false); assert.equal(surCent(lu1(m)), null);
  assert.equal(lu1({ ...m, depenses: [poste("d1", "Courses", 40000, ops.slice(6))] }).entier, false); assert.equal(lu1({ ...m, partiel: "2026-12-05" }).entier, false);
});
