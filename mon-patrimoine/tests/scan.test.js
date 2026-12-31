// Le scan : ce qu'il vérifie, ce qu'il laisse tranquille, et ce qu'il corrige quand on valide. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { monde, E, M, CLE, propres } from "./pepite-aide.js";
import { scannerMois, scannerPatrimoine, corriger } from "../app/js/calculs/scan.js";
import { appliquerReleve } from "../app/js/calculs/classement.js";
import { bilanDe } from "../app/js/etat.js"; import { semblable } from "../app/js/calculs/semblables.js";

const JOUR = `${CLE}-15`, OPT = { jour: JOUR }; let k = 0; const id = () => `n${k++}`, voir = (o = {}) => scannerMois(E(), M(), { ...OPT, bilan: bilanDe(M()), ...o }), pat = (o = {}) => scannerPatrimoine(E(), { ...OPT, ...o }), trouve = (R, r) => R.L.find((t) => r.test(t.cle));
const faire = (ou, L, choix) => corriger(E(), ou, CLE, L.map((t) => ({ t, v: choix })), { id, jour: JOUR }), n = (R, p) => R.points.find((x) => x.id === p)?.n;
const NEUTRE = () => { for (const c of M().comptes) c.soldeLe = JOUR; for (const d of M().depenses) d.ops = []; for (const x of [...M().charges, ...M().revenus]) x.jour ??= 5; };
const deux = () => { monde("simple", "epargne"); const m = M(); E().personnes = [{ id: "p1", nom: "Zoé", couleur: 1 }, { id: "p2", nom: "Ali", couleur: 2 }]; m.comptes = [{ id: "a", personne: "p1", nom: "Banque du port", solde: 100000, soldeLe: JOUR }, { id: "b", personne: "p2", nom: "Banque du port", solde: 50000, soldeLe: JOUR }]; m.charges = []; m.revenus = []; for (const d of m.depenses) { d.ops = []; d.compte = "a"; } return m; };
const op = (jour, montant, libelle, plus = {}) => { const date = `${CLE}-${String(jour).padStart(2, "0")}`; return { id: `i${k++}`, date, montant, libelle, nom: libelle, sig: `${date}|${montant}|${libelle}`, genre: "depense", sur: true, poste: "d1", cle: libelle, ...plus }; };
const importer = (ops, compte, o = {}) => { E().mois[CLE] = appliquerReleve(M(), { ops, compte, dansSolde: true, epargne: true, ...o }); };
const LIGNES = (p = "") => [op(1, -2340, `${p}MARCHE DU PORT`), op(2, -410, `${p}BOULANGERIE DU QUAI`), op(2, -9900, `${p}ACHAT FONDS EXEMPLE`, { genre: "epargne", poste: null }), op(3, 1250, `${p}DIVIDENDE EXEMPLE`, { genre: "revenu", poste: M().revenus[0]?.id ?? "Dividendes" })], compte = () => ({ ops: M().depenses.flatMap((d) => d.ops).length, v: M().versements.length, r: M().revenus.map((x) => [x.nom, x.montant, x.compte]) });

test("un mois propre : tout est vert, et chaque vérification est nommée", () => {
  monde("simple", "budget"); NEUTRE(); const R = voir(); assert.deepEqual(R.L, []); assert.ok(R.points.length >= 5); assert.ok(R.points.every((p) => p.n === 0 && p.nom)); assert.equal(n(R, "total"), 0); assert.equal(R.points.find((p) => p.id === "releve"), undefined, "sans relevé, on n’en parle pas");
  assert.deepEqual(scannerMois(E(), null, OPT), { vus: 0, L: [], points: [] });
});
test("le même relevé sur deux comptes : il demande à qui il est, et retire l’autre en entier", () => {
  deux(); importer([...LIGNES(), op(9, -5000, "GARAGE DU LAC"), op(10, -700, "KIOSQUE")], "a"); const avant = compte(); importer(LIGNES("EXECUTION "), "b"); const double = compte(); assert.equal(double.ops, avant.ops + 2); assert.equal(double.v, avant.v + 1); assert.equal(double.r[0][1], 2500);
  const R = voir(), t = trouve(R, /^releve:/); assert.equal(t.point, "releve"); assert.equal(t.lignes.length, 4); assert.match(t.dit, /4 lignes, du 1er au 3 .*« Banque du port \(Zoé\) » et sur « Banque du port \(Ali\) ».*sans doute le sien/); assert.deepEqual(t.choix.map((c) => c.texte), ["Banque du port (Zoé)", "Banque du port (Ali)", "Les deux sont justes"]); assert.equal(R.L[0].cle, t.cle, "en tête"); assert.doesNotMatch(JSON.stringify(R.L.map((x) => x.dit)), /\.\./);
  assert.equal(faire("mois", [t], t.geste.a).n, 1); assert.deepEqual(compte(), avant); assert.equal(M().revenus[0].compte, "a", "le revenu revient sur son compte"); assert.equal(M().releves.length, 1); assert.equal(trouve(voir(), /^releve:/), undefined);
});
test("le même relevé sur deux comptes : l’autre réponse marche aussi, et « les deux sont justes » est retenu", () => {
  deux(); importer([...LIGNES(), op(9, -5000, "GARAGE DU LAC"), op(10, -700, "KIOSQUE")], "a"); importer(LIGNES(), "b"); let t = trouve(voir(), /^releve:/); const x = compte(); faire("mois", [t], "non"); assert.deepEqual(compte(), x); assert.equal(trouve(voir(), /^releve:/), undefined);
  E().vus.baguette = {}; t = trouve(voir(), /^releve:/); faire("mois", [t], t.geste.b); assert.deepEqual(M().releves.map((r) => [r.compte, r.ops.length]), [["a", 2], ["b", 4]]); assert.deepEqual(compte().r, [["Dividendes", 1250, "b"]]); assert.equal(M().depenses.flatMap((d) => d.ops).filter((o) => o.compte === "a").length, 2);
});
test("une charge notée à la main reste quand le relevé en double s’en va, et reprend son montant", () => {
  const m = deux(); m.charges = [{ id: "loy", nom: "Loyer", montant: 60000, etat: "avenir", compte: "a", jour: 5 }]; const L = () => [op(5, -61000, "LOYER AGENCE DU PORT", { genre: "charge", poste: "loy" }), op(6, -300, "PEAGE NORD"), op(7, -450, "CANTINE")]; importer(L(), "a"); importer(L(), "b"); assert.equal(M().charges[0].montant, 122000);
  let t = trouve(voir(), /^releve:/); faire("mois", [t], t.geste.a); assert.deepEqual([M().charges[0].montant, M().charges[0].compte], [61000, "a"]); const r = M().releves[0]; t = { scan: true, cle: "x", geste: { t: "releve", a: "rien", b: r.id, ops: { rien: [], [r.id]: r.ops.map((o) => o.id) } } }; faire("mois", [t], "rien"); assert.equal(M().charges.length, 1, "la ligne écrite par la personne n’est jamais supprimée");
});
test("le solde qui venait du relevé retiré est à revoir", () => { deux(); importer([...LIGNES(), op(9, -5000, "GARAGE DU LAC")], "a"); importer(LIGNES(), "b", { solde: 7700, date: `${CLE}-03` }); const t = trouve(voir(), /^releve:/); assert.equal(faire("mois", [t], t.geste.a).soldes, true); });
test("deux achats identiques dans un même relevé ne sont pas des doublons ; la même ligne sur deux comptes est une question", () => {
  deux(); importer([op(4, -500, "CAFE DU QUAI"), op(4, -500, "CAFE DU QUAI", { sig: `${CLE}-04|-500|CAFE DU QUAI#2` })], "a"); assert.equal(trouve(voir(), /^releve:/), undefined); importer([op(4, -500, "CAFE DU QUAI"), op(8, -1900, "PRESSING")], "b"); const t = trouve(voir(), /^releve:/); assert.equal(t.point, "double"); assert.equal(t.lignes.length, 1); faire("mois", [t], t.geste.a); assert.equal(M().depenses.flatMap((d) => d.ops).length, 3);
});
test("un transfert entre deux comptes compté des deux côtés", () => {
  deux(); importer([op(4, -30000, "VIREMENT VERS BANQUE DU PORT")], "a"); importer([op(5, 30000, "VIREMENT RECU", { genre: "revenu", poste: "Autre rentrée" })], "b"); const R = voir(), t = trouve(R, /^transfert:/); assert.match(t.dit, /dépense d’un côté, en revenu de l’autre/); assert.equal(faire("mois", [t], "oui").n, 1); assert.equal(M().revenus.length, 0); assert.equal(M().depenses.flatMap((d) => d.ops).length, 0); assert.equal(M().releves.flatMap((r) => r.ops).length, 2, "les lignes restent dans leur relevé"); assert.equal(trouve(voir(), /^transfert:/), undefined);
  deux(); importer([op(4, -3000, "GARAGE")], "a"); importer([op(5, 3000, "AVOIR MAGASIN", { genre: "revenu", poste: "Remboursement" })], "b"); assert.equal(trouve(voir(), /^transfert:/), undefined, "deux montants égaux ne suffisent pas");
});
test("le même compte écrit deux fois : réunis, son argent compte une fois", () => {
  const m = deux(); m.comptes[1].personne = "p1"; m.revenus = [{ id: "r", nom: "Paye", montant: 1000, etat: "inclus", compte: "b" }]; importer([op(4, -500, "CAFE")], "b"); const t = trouve(voir(), /^jumeaux:/); assert.deepEqual(t.choix.map((c) => propres(c.texte)), ["Un seul, avec 1000,00 €", "Un seul, avec 500,00 €", "Ce sont deux comptes"]); faire("mois", [t], "b");
  assert.deepEqual(M().comptes.map((c) => [c.id, c.solde]), [["a", 50000]]); assert.equal(M().revenus[0].compte, "a"); assert.equal(M().releves[0].compte, "a"); assert.ok(M().depenses.every((d) => !JSON.stringify(d).includes('"b"'))); assert.equal(n(voir(), "total"), 0); deux(); assert.equal(trouve(voir(), /^jumeaux:/), undefined, "un compte du même nom par personne, c’est normal");
});
test("une dépense prévue écrite deux fois, une charge aussi notée en dépense", () => {
  monde("simple", "budget"); NEUTRE(); const m = M(); m.depenses.splice(1, 0, { id: "dx", nom: "courses", icone: "tag", budget: 10000, compte: "cc", ops: [{ id: "z", montant: 700, note: "Marché", date: `${CLE}-03` }] }); const t = trouve(voir(), /^postes2:/); assert.equal(faire("mois", [t], "oui").n, 1); const C = M().depenses.filter((d) => /courses/i.test(d.nom)); assert.deepEqual([C.length, C[0].budget, C[0].ops.length], [1, 40000, 1]);
  M().depenses[1].ops = [{ id: "y", montant: 2500, note: "internet", date: `${CLE}-28` }]; const c = trouve(voir(), /^payee:/); assert.equal(c.nom, "Internet"); faire("mois", [c], "oui"); assert.equal(M().depenses[1].ops.length, 0); assert.ok(M().charges.some((x) => x.nom === "Internet"));
});
test("un zéro de trop par rapport au mois d’avant", () => {
  monde("simple", "budget"); NEUTRE(); const [a, mo] = CLE.split("-").map(Number), d = new Date(a, mo - 2, 1), P = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; E().mois[P] = { ...JSON.parse(JSON.stringify(M())), cle: P }; M().charges[1].montant = 25000; M().depenses[1].budget = 12000; const R = voir(); assert.equal(n(R, "montant"), 1); const t = trouve(R, /^zero:/); assert.match(propres(t.dit), /25,00 € le mois d’avant, 250,00 € ce mois-ci\. Un zéro de trop/); faire("mois", [t], "oui"); assert.equal(M().charges[1].montant, 2500); assert.equal(n(voir(), "montant"), 0);
});
test("les soldes : manquant, vieux, ou différent du relevé", () => {
  monde("simple", "budget"); NEUTRE(); M().comptes[0].soldeLe = `${CLE}-01`; let t = trouve(voir(), /^vieux:/); assert.deepEqual(t.action[0], "soldes"); assert.equal(t.choix, null); M().comptes[0].solde = null; t = trouve(voir(), /^sans:/); assert.equal(t.action[0], "etape");
  deux(); importer([op(4, -500, "CAFE")], "a", { solde: 4400, date: JOUR }); assert.equal(n(voir(), "solde"), 0); M().comptes[0].solde = 9900; t = trouve(voir(), /^ecart:/); assert.match(propres(t.dit), /44,00 €.*99,00 €/); faire("mois", [t], "oui"); assert.equal(M().comptes[0].solde, 4400);
});
test("un total qui ne tombe pas juste est dit", () => { monde("simple", "budget"); NEUTRE(); const R = voir({ bilan: { finApres: 1000, parCompte: [{ apres: 700 }] } }); assert.equal(n(R, "total"), 1); assert.equal(trouve(R, /^total:/).action[0], "contact"); });
test("les trouvailles de la baguette y sont aussi, et se corrigent ensemble", () => {
  monde("simple", "budget"); NEUTRE(); M().depenses[0].ops = [{ id: "m", note: "McDonald's", montant: 1250, date: `${CLE}-03` }]; const R = voir(); assert.equal(n(R, "place"), 1); assert.equal(R.L[0].sur, true); assert.equal(corriger(E(), "mois", CLE, [{ t: R.L[0], v: null }], { id, jour: JOUR }).n, 1); assert.equal(M().depenses[1].ops.length, 1);
});
test("au budget, aucun mot de placement", () => { deux(); E().parcours = "budget"; importer(LIGNES(), "a", { epargne: false }); importer(LIGNES(), "b", { epargne: false }); M().comptes[0].soldeLe = `${CLE}-01`; const R = voir(), t = JSON.stringify([R.points, R.L.map(({ geste, lignes, ...x }) => x)]); assert.ok(R.L.length > 1); assert.doesNotMatch(t, /épargne|placement|livret|\bbourse\b|\bPEA\b|assurance.vie|\bETF\b|invest|\bLEP\b|crypto|SCPI|matelas/i); });
test("le patrimoine : propre, puis un plafond, un prix, un mouvement en double et des montants anciens", () => {
  monde("riche"); for (const a of E().actifs) a.maj = JOUR; let R = pat({ total: 300000 + 500000 + 300000 }); assert.deepEqual(R.L, []); assert.ok(R.points.length >= 7); assert.equal(n(pat({ total: 5 }), "total"), 1);
  const [l, e, b] = E().actifs; l.valeur = 3000000; e.prixAchat = 400; b.maj = "2020-01-01"; E().actifs.push({ id: "s", classe: "action", nom: "Exemple SA", enveloppe: "cto", quantite: null, prix: 1000, maj: JOUR, ops: [{ id: "1", t: "achat", d: "2026-02-03", q: 2, prix: 900, montant: 1800 }, { id: "2", t: "achat", d: "2026-02-03", q: 2, prix: 900, montant: 1800 }] }); R = pat();
  assert.deepEqual(["plafond", "prix", "double", "jour"].map((p) => n(R, p)), [1, 1, 1, 1]); assert.deepEqual(trouve(R, /^plafond:/).action.slice(0, 2), ["actif-modifier", { v: "a1" }]); assert.equal(trouve(R, /^prix:/).action[1].v, "a2"); const t = trouve(R, /^mouvement:/); assert.equal(corriger(E(), "patrimoine", CLE, [{ t, v: "oui" }], { id, jour: JOUR }).n, 1); assert.equal(E().actifs.find((x) => x.id === "s").quantite ?? E().actifs.find((x) => x.id === "s").ops.length, 2 - (E().actifs.find((x) => x.id === "s").quantite === null ? 1 : 0)); assert.equal(n(pat(), "double"), 0);
});

test("un découvert se lit sur la page du mois : ici, il n’est pas répété ; une grosse ligne sans son jour, si", () => {
  monde("simple", "budget"); NEUTRE(); const c = M().comptes[0]; assert.deepEqual(voir({ bilan: { finApres: -2000, parCompte: [{ id: c.id, apres: -2000 }] } }).L, []);
  const x = M().charges[0]; x.jour = null; x.etat = "avenir"; x.montant = 60000; let t = trouve(voir(), /^sansjour:/); assert.equal(t.nom, x.nom); assert.deepEqual(t.action.slice(0, 2), ["etape", { v: "charges" }]); x.montant = 900; assert.equal(trouve(voir(), /^sansjour:/), undefined, "un petit montant n’inquiète personne"); x.montant = 60000; x.etat = "passe"; assert.equal(trouve(voir(), /^sansjour:/), undefined, "déjà partie : le jour ne sert plus ce mois-ci");
});
test("« Carburant scooter » et « Scooter essence » : le scan demande si c’est le même poste, puis les réunit", () => {
  monde("simple", "budget"); NEUTRE(); M().depenses.push({ id: "s1", nom: "Carburant scooter", icone: "fuel", budget: 4000, ops: [], compte: M().comptes[0].id }, { id: "s2", nom: "Scooter essence", icone: "fuel", budget: 5000, ops: [], compte: M().comptes[0].id }); const t = trouve(voir(), /^postes2:s1,s2/); assert.match(t.dit, /Ressemble à « Scooter essence »/); assert.equal(t.sur, false);
  for (const [a, b] of [["Assurance auto", "Assurance habitation"], ["Essence voiture", "Essence scooter"], ["Restaurant", "Courses"], ["Téléphone Alix", "Téléphone Noa"]]) assert.notEqual(semblable(a, b), "meme", `${a} / ${b}`); for (const [a, b] of [["Essence voiture", "Carburant auto"], ["Resto midi", "Restaurant du midi"]]) assert.equal(semblable(a, b), "meme", `${a} / ${b}`);
});
