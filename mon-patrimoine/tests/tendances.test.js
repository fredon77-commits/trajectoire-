// « Mes chiffres », côté calcul : des mois inventés, recomptés à la main.
import test from "node:test";
import assert from "node:assert/strict";
import { moisLus, surCent, memeJour, postesDuMois, histoirePoste, plusGros, habitudes, enUnAn, joursDevant, misDeCote, habituel, moisNormal, endroits, misParMois, chargesFixes, records } from "../app/js/calculs/tendances.js";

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
  assert.equal(habitudes(moisLus(E(DEC), "2026-12-15")), null); const H = habitudes(moisLus(E(NOV, DEC), "2026-12-15")); assert.equal(H.n, 7); assert.equal(H.total, 69000); assert.equal(H.moyen, 9857); assert.equal(H.jours, 39, "novembre entier, et décembre du 2 au 10 : après, rien n’est noté"); assert.equal(H.suivis, 26 + 9); assert.equal(H.sans, 28); assert.equal(H.semaine, null);
  const B = mois("2026-11", { postes: [poste("d1", "Courses", 90000, Array.from({ length: 14 }, (_, i) => op(`x${i}`, i % 7 === 5 ? 9000 : 1000, `2026-11-${String(i + 2).padStart(2, "0")}`)))] }), S = habitudes(moisLus(E(B), "2026-12-15")); assert.equal(S.top, 5, "le 7 et le 14 novembre 2026 sont des samedis"); assert.equal(S.semaine[5].v, 18000); assert.equal(S.sans, 0);
});
const OCT = mois("2026-10", { postes: [poste("d1", "Courses", 40000, [op("o1", 30000, "2026-10-03")]), poste("d2", "Restaurant", 5000, [op("o2", 6000, "2026-10-04")]), poste("v1", "Vacances", 0, [op("o3", 120000, "2026-10-12")], { unefois: true }), poste("k1", "Cadeaux", 0, [op("o4", 9000, "2026-10-13")])] });
test("en un an : la moyenne des mois finis, douze fois, et jamais ce qui n'est arrivé qu'une fois", () => {
  const U = enUnAn(moisLus(E(OCT, NOV, DEC), "2027-01-03")); assert.deepEqual(U.map((u) => [u.nom, u.mois, u.an, u.vrai]), [["Courses", 29000, 348000, false], ["Restaurant", 6000, 72000, false]]); assert.deepEqual(enUnAn(moisLus(E(NOV, DEC), "2027-01-03")), [], "deux mois ne font pas une année");
});
test("en un an, avec douze mois finis : ce qui est vraiment sorti, vacances comprises", () => {
  const M = Array.from({ length: 13 }, (_, i) => { const cle = new Date(Date.UTC(2026, i, 1)).toISOString().slice(0, 7); return mois(cle, { postes: [poste("d1", "Courses", 0, [op(`c${i}`, 10000 + i * 100, `${cle}-05`)]), ...(i === 7 ? [poste("v", "Vacances", 0, [op("vv", 120000, `${cle}-09`)], { unefois: true })] : [])] }); });
  const U = enUnAn(moisLus(E(...M), "2027-02-03")), total = Array.from({ length: 12 }, (_, i) => 10000 + (i + 1) * 100).reduce((a, b) => a + b); assert.deepEqual(U.map((u) => [u.nom, u.an, u.vrai]), [["Courses", total, true], ["Vacances", 120000, true]]);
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
test("d'habitude : un mois à 0 € compte, une seule moyenne partout", () => {
  const m = (cle, v) => mois(cle, { postes: [poste("d1", "Courses", 0, [op(`c${cle}`, 10000, `${cle}-02`)]), poste("g", "Cadeaux", 0, v ? [op(`g${cle}`, v, `${cle}-03`)] : [])] }), L = moisLus(E(m("2026-04", 20000), m("2026-05"), m("2026-06"), m("2026-07"), m("2026-08"), m("2026-09", 3000)), "2026-10-05"), p = postesDuMois(L, L.at(-1)).find((x) => x.cle === "cadeaux");
  assert.deepEqual([p.moyenne, p.sur, p.d], [4000, 5, -1000]); assert.deepEqual(habituel(L, "cadeaux"), { moyenne: Math.round(23000 / 6), sur: 6, avec: 2, cle: "2026-04" }); const un = moisLus(E(m("2026-04", 20000), m("2026-05", 1000)), "2026-06-02"), q = postesDuMois(un, un[1]).find((x) => x.cle === "cadeaux"); assert.deepEqual([q.sur, q.dernier, q.d], [1, "2026-04", -19000]);
});
test("une catégorie se suit quand on change son nom", () => {
  const A = mois("2026-10", { postes: [poste("d1", "Courses", 0, [op("a", 30000, "2026-10-02")])] }), B = mois("2026-11", { postes: [poste("d1", "Courses et maison", 0, [op("b", 31000, "2026-11-02")])] }), L = moisLus(E(A, B), "2026-12-05"); assert.deepEqual(histoirePoste(L, "courses et maison").map((x) => x.v), [30000, 31000]); assert.equal(L[0].postes[0].nom, "Courses et maison"); assert.equal(L[0].achats[0].nom, "Courses et maison");
  const C = mois("2026-11", { postes: [poste("d1", "Sorties", 0, [op("b", 5000, "2026-11-02")]), poste("d7", "Courses", 0, [op("c", 7000, "2026-11-03")])] }), K = moisLus(E(A, C), "2026-12-05"); assert.deepEqual(histoirePoste(K, "sorties").map((x) => x.v), [30000, 5000]); assert.deepEqual(histoirePoste(K, "courses").map((x) => x.v), [0, 7000]);
});
test("un relevé qui s'arrête au 14 ne fait pas un mois entier", () => {
  const r = (du, au) => ({ ...NOV, genere: null, apres: true, releves: [{ compte: "cc", du: `2026-11-${du}`, au: `2026-11-${au}`, ops: [] }] }), lu = (m) => moisLus(E(m, DEC), "2026-12-15")[0]; assert.equal(lu(r("01", "30")).entier, true); assert.equal(lu(r("01", "14")).entier, false); assert.deepEqual(lu(r("01", "14")).trous, [[15, 30]]); assert.equal(lu({ ...r("01", "14"), genere: 1 }).entier, true, "un mois rempli à la main se tient sans relevé");
});
test("une taxe payée une fois par an ne pèse que son douzième, sur les jours devant soi et sur le mois normal", () => {
  const taxe = { id: "tx", nom: "Taxe foncière", montant: 120000, tous: 12, etat: "passe", compte: "cc" }, avec = { ...DEC, charges: [...DEC.charges, taxe] }, L = moisLus(E(OCT, NOV, avec), "2027-01-10"), N = moisNormal(L);
  assert.equal(L[2].fixes, 90000); assert.equal(N.n, 3); assert.equal(N.entre, 200000); assert.equal(N.charges, 90000); const dep = [165000 + 10000, 41000 + 4000, 28000 + 19000]; assert.equal(N.depenses, Math.round(dep.reduce((a, b) => a + b) / 3)); assert.equal(N.reste, 200000 - 90000 - N.depenses);
  const d = joursDevant(L, 240000); assert.equal(d.jours, Math.floor(240000 / ((90000 + (175000 + 45000 + 47000) / 3) / 30.44))); assert.deepEqual(moisNormal(moisLus(E(NOV, DEC), "2027-01-10")), { encore: 1, n: 2 });
});
test("là où on retourne : un même endroit, plusieurs écritures", () => {
  const T = ["Lidl", "CARTE 10/11 LIDL 0455 VILLEURBANNE", "lidl courses", "Restaurant"].map((n, i) => op(`l${i}`, 3000, `2026-11-${10 + i}`, { note: n })), m = mois("2026-11", { postes: [poste("d1", "Courses", 0, T)] }), R = endroits(moisLus(E(m), "2026-12-02")); assert.equal(R.L.length, 1); assert.deepEqual([R.L[0].nom, R.L[0].n, R.L[0].v, R.L[0].moyen], ["Lidl", 3, 9000, 3000]);
});
test("mis de côté, mois par mois : ce qui est repris passe sous zéro, et rien avant deux mois", () => {
  const v = (m, x, r = 0) => ({ ...m, versements: x ? [{ montant: x, date: `${m.cle}-05` }] : [], revenus: [...m.revenus, ...(r ? [{ id: "r", nom: "Repris de mon livret", montant: r, etat: "passe", repris: true }] : [])] }), L = moisLus(E(v(OCT, 30000), v(NOV, 5000, 15000), v(DEC, 10000)), "2026-12-15"), C = misParMois(L, "2026-12-15"); assert.deepEqual(C.L.map((x) => x.v), [30000, -10000, 10000]); assert.equal(C.moyenne, 10000); assert.equal(C.depuis, 30000); assert.deepEqual(C.L.map((x) => x.part), [15, null, 5]); assert.equal(misParMois(moisLus(E(v(OCT, 30000), NOV), "2026-12-15"), "2026-12-15"), null);
});

test("mis de côté : un mois dont on ne sait rien n'est pas un mois à 0 €", () => {
  const V = (cle, v, ops = 1) => mois(cle, { genere: `${cle}-01`, versements: v ? [{ id: `v${cle}`, montant: v }] : [], postes: ops ? [poste("d1", "Courses", 40000, [op(`o${cle}`, 1000, `${cle}-03`)])] : [] });
  const C = misParMois(moisLus(E(V("2026-06", 30000), { ...V("2026-07", 0, 0), genere: null, apres: true }, V("2026-08", 10000), V("2026-09", 0), V("2026-10", 20000)), "2026-12-28"), "2026-12-28");
  assert.deepEqual(C.L.map((x) => [x.cle, x.v]), [["2026-06", 30000], ["2026-08", 10000], ["2026-09", 0], ["2026-10", 20000]]); assert.equal(C.moyenne, 15000); assert.equal(C.depuis, 60000);
});
test("les charges fixes : au mois, à l'année, et sur 100 € qui entrent ; une taxe annuelle ne pèse que son douzième", () => {
  const m = mois("2026-12", { salaire: 200000, loyer: 80000, postes: [poste("d1", "Courses", 40000, [op("a", 10000, "2026-12-03")])], genere: "2026-12-01" });
  m.charges.push({ id: "t", nom: "Taxe", montant: 120000, jour: 15, tous: 12, du: "2026-12" }, { id: "u", nom: "Réparation", montant: 50000, jour: 9, unefois: true });
  const x = moisLus(E(m), "2026-12-28").at(-1), C = chargesFixes(m, x);
  assert.equal(C.mois, 90000); assert.equal(C.an, 1080000); assert.equal(C.part, 45); assert.deepEqual(C.L.map((c) => [c.nom, c.mois, c.an]), [["Loyer", 80000, 960000], ["Taxe", 10000, 120000]]);
  assert.equal(chargesFixes({ ...m, genere: null }, x), null, "un mois pas encore rempli ne dit rien");
});
test("les records : trois mois finis au moins, jamais le mois en cours, et pas de « jours de suite » avec les dates d'une banque", () => {
  const suite = (cle, v, J) => mois(cle, { genere: `${cle}-01`, postes: [poste("d1", "Courses", 40000, J.map((j, i) => op(`${cle}${i}`, v, `${cle}-${String(j).padStart(2, "0")}`)))] }), plein = [1, 4, 7, 9, 15, 18, 22, 25, 28];
  const S = suite("2026-09", 1000, plein), O = suite("2026-10", 3000, plein), N = suite("2026-11", 2000, [2, 3, 5, 6, 8, 20, 21, 24, 27]), D = suite("2026-12", 90000, [1, 2]);
  assert.equal(records(moisLus(E(O, N, D), "2026-12-28")), null);
  const R = records(moisLus(E(S, O, N, D), "2026-12-28")); assert.equal(R.n, 3); assert.deepEqual([R.leger, R.charge], [{ cle: "2026-09", v: 9000 }, { cle: "2026-10", v: 27000 }]); assert.equal(R.gros.v, 3000); assert.deepEqual(R.calme, { n: 11, du: 9, au: 19, cle: "2026-11" });
  const lu = (m) => ({ ...m, releves: [{ compte: "cc", du: `${m.cle}-01`, au: `${m.cle}-28` }] }); assert.equal(records(moisLus(E(lu(S), lu(O), lu(N)), "2026-12-28")).calme, null);
});

test("un relevé du premier au dernier jour, sans solde : le mois compte, avec ses revenus et ses charges", () => {
  const nu = (cle, o = {}) => ({ ...mois(cle, { postes: [poste("d1", "Courses", 0, [op(`${cle}a`, 5000, `${cle}-04`), op(`${cle}b`, 7000, `${cle}-20`)])] }), genere: null, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: null }], releves: [{ compte: "cc", du: `${cle}-01`, au: `${cle}-28` }], ...o }), L = moisLus(E(nu("2026-07"), nu("2026-08"), nu("2026-09")), "2026-10-06");
  assert.deepEqual(L.map((x) => [x.entier, x.complet, x.releve]), [[true, true, true], [true, true, true], [true, true, true]]); const N = moisNormal(L); assert.deepEqual([N.entre, N.charges, N.depenses, N.reste], [200000, 80000, 12000, 108000]); assert.ok(chargesFixes({ ...nu("2026-09"), charges: [...nu("2026-09").charges, { id: "c2", nom: "Box", montant: 3000, etat: "passe", compte: "cc" }] }, L[2]));
  assert.equal(moisLus(E(nu("2026-09", { releves: [{ compte: "cc", du: "2026-09-12", au: "2026-09-28" }] })), "2026-10-06")[0].entier, false, "lu à moitié : il ne compte pas");
  assert.equal(moisLus(E(nu("2026-09", { comptes: [{ id: "cc", nom: "A" }, { id: "c2", nom: "B" }] })), "2026-10-06")[0].complet, false, "un compte n'a pas été lu");
});
test("un treizième mois est étalé comme une facture annuelle : le mois normal est le même toute l'année", () => {
  const an = (n, tous) => Array.from({ length: n }, (_, i) => { const cle = `2026-${String(i + 1).padStart(2, "0")}`, prime = { id: "r9", nom: "Treizième mois", montant: 240000, etat: "passe", compte: "cc", tous: 12, du: "2026-06" }, m = mois(cle, { postes: [poste("d1", "Courses", 40000, [op(`${cle}a`, 40000, `${cle}-05`)])] }); return i === 5 ? { ...m, revenus: [...m.revenus, prime] } : { ...m, dort: { revenus: [prime] } }; });
  for (const jour of ["2026-07-10", "2026-09-10", "2026-12-10"]) { const M = an(+jour.slice(5, 7)), N = moisNormal(moisLus(E(...M), jour)); assert.deepEqual([N.entre, N.reste], [220000, 100000], jour); }
  const M = an(7), L = moisLus(E(...M), "2026-07-10"), parts = [4, 5].map((i) => chargesFixes({ ...M[i], charges: [...M[i].charges, { id: "c2", nom: "Box", montant: 3000, etat: "passe", compte: "cc" }] }, L[i])?.part); assert.equal(parts[0], parts[1], "même part en juin et en mai");
});
test("le mois le plus léger n'est pas celui où l'on a cessé de noter", () => {
  const m = (cle, n, v) => mois(cle, { postes: [poste("d1", "Courses", 48000, Array.from({ length: n }, (_, i) => op(`${cle}${i}`, v, `${cle}-${String(i * 2 + 1).padStart(2, "0")}`)))] }), L = moisLus(E(m("2026-06", 10, 4500), m("2026-07", 10, 4200), m("2026-08", 1, 1200), m("2026-09", 12, 4000)), "2026-10-06"); assert.deepEqual(records(L).leger, { cle: "2026-07", v: 42000 });
});
