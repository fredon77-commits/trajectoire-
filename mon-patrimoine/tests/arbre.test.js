// L'arbre du mois : toutes les lignes, une seule place pour chacune, et rien de faux après un déplacement. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { signer, classer, remplir, dejaImportees } from "../app/js/calculs/classement.js";
import { moisVide, bilan, depenseVue, prevuVu } from "../app/js/calculs/budget.js";
import { lignes, branches, basculer, possibles, aPlacer, memes, relire } from "../app/js/calculs/arbre.js";
const K = "2025-12", BRUT = [["01", -65000, "PRLV SEPA LOYER RESIDENCE EXEMPLE"], ["02", -4210, "CB CARREFOUR CITY 02/12"], ["03", -3999, "PRLV SEPA FREE TELECOM"], ["04", -1890, "CB ZORGLUB 04/12"], ["05", -900, "CB ZORGLUB 05/12"], ["06", -2875, "CB LIDL 4417"], ["07", 198000, "VIR SEPA SALAIRE SOCIETE EXEMPLE"], ["08", -30000, "Buy trade IE00ESSAI007 EXEMPLE MSCI WORLD UCITS ETF, quantity: 3"], ["09", 1500, "AVOIR CB DECATHLON"], ["10", -1250, "CB BOULANGERIE DU LAC"], ["10", -1250, "CB BOULANGERIE DU LAC"], ["11", -2000, "RETRAIT DAB 11/12"]];
const ops = (compte = "a") => signer(BRUT.map(([j, montant, libelle], i) => ({ id: `${compte}${i}`, date: `${K}-${j}`, montant, libelle })));
const poste = (id, nom, budget, o = {}) => ({ id, nom, icone: "tag", budget, compte: "a", ops: [], ...o });
function mois({ deux = false, solde = 120000, partiel } = {}) {
  let m = { ...moisVide(K), genere: 1, ...(partiel ? { partiel } : {}), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, comptes: [{ id: "a", nom: "Compte courant", solde: 50000, soldeLe: `${K}-01` }, ...(deux ? [{ id: "b", nom: "Autre compte", solde: 20000, soldeLe: `${K}-01` }] : [])], charges: [{ id: "ci", nom: "Internet", montant: 3999, compte: "a", jour: 3, etat: "avenir", main: true }, { id: "ca", nom: "Assurance auto", montant: 4500, compte: "a", jour: 28, etat: "avenir", main: true }], revenus: [], versements: [], depenses: [poste("dc", "Courses", 40000), poste("dr", "Restaurant", 0), poste("df", "Autres dépenses", 10000, { fin: true, ops: [{ id: "main", montant: 700, date: `${K}-09`, note: "Marché" }] })] };
  const lire = (c) => classer(ops(c), { postes: m.depenses, charges: m.charges, revenus: m.revenus, comptes: m.comptes });
  return remplir(m, { releves: [{ compte: "a", ops: lire("a"), solde, date: `${K}-12` }, ...(deux ? [{ compte: "b", ops: lire("b").slice(1, 6), solde: null }] : [])], epargne: true, aujourdhui: "2025-12-27" }).mois;
}
const total = (m) => lignes(m).reduce((t, l) => t + l.montant, 0), ou = (m, id) => { const l = lignes(m).find((x) => x.id === id); return l && (l.quoi === "depense" ? l.d.nom : l.quoi); };
/** Une ligne importée est à un seul endroit, une charge ou une rentrée née d'un relevé vaut la somme de ses lignes, et le même relevé n'ajoute rien. */
function sain(m, n, dit) {
  const L = lignes(m), S = L.filter((l) => l.sig); assert.equal(new Set(S.map((l) => `${l.compte}|${l.sig}`)).size, S.length, dit); assert.equal(new Set(L.map((l) => l.id)).size, L.length, dit); assert.equal(L.length, n, `${dit} : ${n} lignes`);
  for (const l of S) { const ici = m.depenses.flatMap((d) => d.ops).filter((o) => o.id === l.id).length + m.versements.filter((v) => v.id === `v-${l.id}`).length + [...m.charges, ...m.revenus].filter((x) => m.releves.some((r) => r.ops.some((t) => t.id === l.id && t.ligne === x.id))).length; assert.ok(ici <= 1, `${dit} : ${l.nom} à ${ici} endroits`); assert.equal(ici === 0, l.quoi === "rien", dit); }
  for (const x of [...m.charges, ...m.revenus]) { const T = m.releves.flatMap((r) => r.ops).filter((t) => t.ligne === x.id); if (T.length) assert.equal(x.montant, T.reduce((t, y) => t + Math.abs(y.montant), 0), `${dit} : ${x.nom}`); }
  for (const c of m.comptes) { const O = ops(c.id).slice(...(c.id === "b" ? [1, 6] : [0])), deja = dejaImportees(m, O, c.id); assert.equal(deja.size, O.length, `${dit} : le relevé de ${c.nom} compterait deux fois`); }
  const b = bilan(m); assert.ok(Number.isFinite(b.finApres ?? b.fin), dit); for (const d of m.depenses) assert.ok(Number.isFinite(prevuVu(d)) && Number.isFinite(depenseVue(d)), dit);
}
test("toutes les lignes du relevé sont dans l'arbre, plus ce qui est noté à la main", () => {
  const m = mois(), L = lignes(m); assert.equal(L.length, BRUT.length + 1); sain(m, BRUT.length + 1, "départ"); assert.equal(total(m), BRUT.reduce((t, x) => t + x[1], 0) - 700);
  assert.equal(ou(m, "a0"), "charge"); assert.equal(ou(m, "a1"), "Courses"); assert.equal(ou(m, "a3"), "Autres dépenses"); assert.equal(ou(m, "a6"), "revenu"); assert.equal(ou(m, "a7"), "cote"); assert.equal(ou(m, "main"), "Autres dépenses"); assert.ok(L.find((l) => l.id === "main").main);
  const B = branches(m); assert.equal(B.reduce((t, b) => t + b.L.length, 0), L.length, "aucune ligne hors des branches"); assert.equal(B[0].nom, "Autres dépenses", "ce qui attend une place est devant"); assert.ok(L.filter(aPlacer).some((l) => l.id === "a3")); assert.deepEqual([...new Set(B.map((b) => b.groupe))].sort(), ["entre", "hors", "sort"]);
});
test("d'un poste à l'autre : l'argent suit, un poste à 0 € prend la taille de ce qu'on y met, et rend tout quand on repart", () => {
  const m = mois(), fin = bilan(m).fin, n = lignes(m).length; assert.deepEqual(basculer(m, "a3", { quoi: "depense", id: "dr" }), { nom: lignes(m).find((l) => l.id === "a3").nom, poste: "dr", avec: "Restaurant" }); sain(m, n, "déplacée");
  const r = m.depenses.find((d) => d.id === "dr"); assert.equal(depenseVue(r), 1890); assert.equal(prevuVu(r), 1890); assert.ok(!aPlacer(lignes(m).find((l) => l.id === "a3")));
  basculer(m, "a3", { quoi: "depense", id: "df" }); assert.equal(bilan(m).fin, fin); assert.equal(prevuVu(m.depenses.find((d) => d.id === "dr")), 0); assert.ok(!aPlacer(lignes(m).find((l) => l.id === "a3")), "remise là par la personne : c'est sa place");
  assert.equal(basculer(m, "a3", { quoi: "depense", id: "df" }), null, "déjà là"); basculer(m, "a3", { quoi: "depense", nom: "Cadeaux", icone: "gift" }); assert.equal(ou(m, "a3"), "Cadeaux"); assert.ok(m.depenses.findIndex((d) => d.nom === "Cadeaux") < m.depenses.findIndex((d) => d.fin), "devant le poste de secours"); sain(m, n, "poste créé");
});
test("vers les charges : une charge déjà prévue sous un nom proche est reconnue, jamais ajoutée en double, et retrouve son montant", () => {
  const m = mois(), n = lignes(m).length; assert.equal(m.charges.filter((c) => c.nom === "Internet").length, 1); assert.equal(ou(m, "a2"), "charge");
  const x = structuredClone(m); x.charges.push({ id: "cz", nom: "Zorglub", montant: 2000, compte: "a", jour: 4, etat: "avenir", main: true }); const r = basculer(x, "a3", { quoi: "charge" }); assert.equal(r.avec, "Zorglub"); assert.equal(x.charges.filter((c) => /zorglub/i.test(c.nom)).length, 1); assert.deepEqual([x.charges.find((c) => c.id === "cz").montant, x.charges.find((c) => c.id === "cz").etat], [1890, "inclus"]); sain(x, n, "jumelle");
  basculer(x, "a3", { quoi: "depense", id: "dc" }); assert.deepEqual(x.charges.find((c) => c.id === "cz"), { id: "cz", nom: "Zorglub", montant: 2000, compte: "a", jour: 4, etat: "avenir", main: true }); sain(x, n, "rendue");
  const avant = m.charges.length; basculer(m, "a3", { quoi: "charge" }); assert.equal(m.charges.length, avant + 1); basculer(m, "a0", { quoi: "depense", nom: "Logement" }); assert.equal(ou(m, "a0"), "Logement"); assert.ok(!m.charges.some((c) => c.montant === 65000), "le loyer n'est pas compté deux fois"); sain(m, n, "loyer en dépense");
});
test("ne pas compter, puis recompter : le mois revient comme avant", () => { for (const id of ["a1", "a3", "a10", "a11"]) { const m = mois(), av = bilan(m).fin, l = lignes(m).find((x) => x.id === id); assert.ok(basculer(m, id, { quoi: "rien" }), id); assert.equal(ou(m, id), "rien"); basculer(m, id, { quoi: "depense", id: l.d.id }); assert.equal(bilan(m).fin, av, id); } });
test("chaque ligne ne va que là où elle a un sens", () => {
  const m = mois(), l = (id) => lignes(m).find((x) => x.id === id); assert.deepEqual(possibles(l("main")), []); assert.deepEqual(possibles(l("a6")), ["revenu", "rien"]); assert.deepEqual(possibles(l("a3"), { epargne: false }), ["charge", "rien"]); assert.equal(basculer(m, "main", { quoi: "rien" }), null); assert.equal(basculer(m, "a6", { quoi: "charge" }), null); assert.equal(basculer(m, "zzz", { quoi: "rien" }), null);
  assert.ok(basculer(m, "main", { quoi: "depense", id: "dc" })); assert.equal(ou(m, "main"), "Courses");
  basculer(m, "a8", { quoi: "depense", id: "dc" }); assert.equal(ou(m, "a8"), "Courses"); assert.equal(m.depenses.find((d) => d.id === "dc").ops.find((o) => o.id === "a8").montant, -1500, "un remboursement baisse le poste");
});
test("les lignes du même commerçant se retrouvent, un remboursement lié ne bouge pas seul", () => {
  const m = mois(), C = new Map([...relire({ personnes: [], prenom: "", appris: { marchands: {}, formats: {} } }, m)].map(([k, o]) => [k, o.cle])), l = lignes(m).find((x) => x.id === "a3"); assert.deepEqual(memes(m, l, C).map((x) => x.id), ["a4"]);
  m.depenses[0].ops.push({ id: "rb", montant: -300, date: `${K}-12`, note: "Remboursé : essai", rembourse: "a1" }); assert.equal(basculer(m, "rb", { quoi: "depense", id: "dr" }), null);
});
test("une ligne supprimée du mois reste visible, et peut revenir", () => { const m = mois(), d = m.depenses.find((x) => x.id === "dc"); d.ops = d.ops.filter((o) => o.id !== "a1"); assert.equal(ou(m, "a1"), "rien"); basculer(m, "a1", { quoi: "depense", id: "dc" }); assert.equal(ou(m, "a1"), "Courses"); });
test("mille déplacements au hasard, un ou deux comptes, en cours de mois ou non : jamais deux fois, jamais perdue", () => {
  let g = 7; const hasard = (n) => (g = (g * 48271) % 2147483647) % n;
  for (const o of [{}, { deux: true }, { partiel: `${K}-06` }, { deux: true, partiel: `${K}-20`, solde: null }, { solde: null }]) {
    const m = mois(o), n = lignes(m).length, t = total(m); let k = 0; for (let i = 0; i < 200; i++) {
      const L = lignes(m), l = L[hasard(L.length)], P = [...m.depenses.map((d) => ({ quoi: "depense", id: d.id })), { quoi: "depense", nom: ["Cadeaux", "Vacances", "Animaux"][hasard(3)] }, ...possibles(l).map((quoi) => ({ quoi }))], c = P[hasard(P.length)]; if (basculer(m, l.id, c)) k++;
      sain(m, n, `${JSON.stringify(o)} tour ${i}, ${l.nom} vers ${JSON.stringify(c)}`); assert.equal(total(m), t);
    } assert.ok(k > 120, `${k} déplacements`);
  }
});
