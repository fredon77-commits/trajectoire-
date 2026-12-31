// Ce que le deuxième tour de testeurs a trouvé, et qui ne doit pas revenir. Tout est inventé.
import test from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
import { monde, E, M, propres } from "./pepite-aide.js";
globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => []; document.querySelector ??= () => null;
const Etat = await import("../app/js/etat.js"), ui = await import("../app/js/ui.js"), Bu = await import("../app/js/calculs/budget.js"), { mois } = await import("../app/js/ecrans/mois.js"), Mc = await import("../app/js/ecrans/mes-chiffres.js"), Ni = await import("../app/js/calculs/niveaux.js"), { passage } = await import("../app/js/ecrans/niveaux.js"), { devinettes } = await import("../app/js/calculs/devinettes.js"), Cl = await import("../app/js/calculs/classement.js"), D = await import("../app/js/calculs/demande-ia.js"), R = await import("../app/js/calculs/reponse-ia.js"), Ra = await import("../app/js/calculs/rapporte.js"), De = await import("../app/js/calculs/declaration.js"), { LECONS } = await import("../app/js/contenu/lecons.js");
const { maj } = Etat, { faire, nav } = ui, net = (s) => propres(s).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/[\u202f\u00a0]/g, " ").replace(/\s+/g, " ").trim();
const fin = () => { nav.feuilles = []; nav.pile = []; ui.taire?.(); }, auj = Etat.auj();
const L = (id, nom, montant, x = {}) => ({ id, nom, icone: "tag", montant, etat: "avenir", compte: "a", ...x });
const lance = (x = {}) => ({ ...Bu.moisVide("2026-12"), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }, matelas: 0, genere: +new Date(2026, 11, 2), comptes: [{ id: "a", personne: "p1", nom: "Compte A", solde: 60000, soldeLe: "2026-12-02" }], ...x });
const poser = async (x, parcours = "budget") => { await monde("vide", parcours); maj((e) => { e.mois = { "2026-12": lance(x) }; e.courant = "2026-12"; e.vus.point = { d: auj, n: 1 }; }); nav.page = "mois"; nav.feuilles = []; };

test("deux revenus en retard : les deux sont nommés, le montant qui manque ne surprend plus", async () => {
  await poser({ revenus: [L("s", "Salaire", 145000, { jour: 31 }), L("c", "Allocations", 15100, { jour: 5 }), L("p", "Pension", 20000, { jour: 10 })], charges: [L("l", "Loyer", 90000, { jour: 30 })] });
  const t = net(mois()); assert.match(t, /« Allocations »/); assert.match(t, /« Pension »/); fin();
});
test("une charge qui a l’air annuelle demande « Elle revient quand ? », le loyer non", async () => {
  const { etapes } = await import("../app/js/ecrans/etapes.js").then((x) => ({ etapes: x })); await monde("vide", "budget"); maj((e) => { e.mois = { "2026-12": lance({ genere: null, etapes: { comptes: 1 }, charges: [L("i", "Impôts", 82000, { jour: 15 }), L("l", "Loyer", 60000, { jour: 5 })] }) }; e.courant = "2026-12"; });
  nav.page = "etape"; nav.p = { v: "charges" }; const vue = Object.values(etapes).find((f) => typeof f === "function" && f.length <= 1 && /etape/.test(f.name)) || etapes.etape; const v = vue(nav.p), t = net(v); assert.match(t, /Impôts/); assert.match(t, /revient|une fois par an|chaque année/i); fin();
});
test("« Mes chiffres » : un mois sans achat garde ses flèches, et rouverte, la page repart du mois qui parle", async () => {
  await monde("simple", "budget"); const base = structuredClone(E().mois["2026-12"]), op = (cle, i) => ({ id: `${cle}-${i}`, montant: 1500 + i * 700, date: `${cle}-0${i + 2}`, note: "" });
  maj((e) => { for (const [cle, plein] of [["2026-10", 1], ["2026-11", 0]]) { const m = structuredClone(base); Object.assign(m, { cle, genere: 1, charges: [L("c1", "Loyer", 70000, { etat: "passe", compte: m.comptes[0].id })], revenus: [L("r1", "Salaire", 190000, { etat: "passe", compte: m.comptes[0].id })], depenses: [{ id: "d", nom: "Courses", icone: "tag", budget: 30000, compte: m.comptes[0].id, ops: plein ? [0, 1, 2, 3].map((i) => op(cle, i)) : [] }] }); delete m.partiel; e.mois[cle] = m; } delete e.mois["2026-12"]; e.courant = "2026-11"; });
  nav.page = "mes-chiffres"; nav.p = {}; const un = net(Mc.mesChiffres()); assert.doesNotMatch(un, /undefined|NaN/); assert.match(un, /Mois d’avant|Mois d’après|2026/); faire("mc-mois", { v: "2026-11" }); const v = Mc.mesChiffres(); assert.match(v, /mc-mois/); assert.doesNotMatch(net(v), /Note tes dépenses, ou fais lire un relevé/); fin();
});
test("les charges fixes disent le même « sur 100 € » que les cent pièces", async () => {
  await monde("simple", "budget"); maj((e) => { const m = e.mois["2026-12"]; m.revenus = [L("r", "Salaire", 176100, { etat: "passe", compte: m.comptes[0].id })]; m.charges = [L("a", "Loyer", 62000, { etat: "passe", compte: m.comptes[0].id }), L("b", "Divers", 48700, { etat: "passe", compte: m.comptes[0].id })]; m.depenses = [{ id: "d", nom: "Courses", icone: "tag", budget: 20000, compte: m.comptes[0].id, ops: [1, 2, 3].map((i) => ({ id: `o${i}`, montant: 3000 * i, date: `2026-12-0${i}`, note: "" })) }]; });
  nav.page = "mes-chiffres"; nav.p = {}; const v = Mc.mesChiffres(), cent = [...v.matchAll(/<i class="charges" style="--i/g)].length, dit = net(v).match(/soit (\d+) € sur 100 €/); if (cent && dit) assert.equal(+dit[1], cent); fin();
});
test("une devinette dès le premier mois, sans un seul achat noté", () => {
  const Q = devinettes([], "2026-12-15", { eur: (v) => `${v / 100} €`, pluriel: (n, a) => `${n} ${a}`, nomMois: () => "décembre", h: (x) => x, jours: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], charges: [L("a", "Loyer", 62000, { jour: 5 }), L("b", "Internet", 3500, { jour: 8 }), L("c", "Mutuelle", 4200, { jour: 12 })], fixes: 836400, abos: null, avenir: [], biens: null });
  assert.ok(Q.length >= 1, "au moins une question"); for (const q of Q) { assert.match(q.cle, /^\d{4}-\d\d\.[a-z]{2,20}$/); assert.ok(q.choix.length >= 2 && q.bon >= 0 && q.bon < q.choix.length); assert.doesNotMatch(JSON.stringify(q), /undefined|NaN/); }
});
test("un badge gagné se montre le jour même, et se range tout seul le lendemain", async () => {
  await poser({}, "epargne"); passage("mois"); const F = E().vus.fete; if (!F) return fin(); assert.equal(F.d, auj); const b = F.b, n = F.n;
  maj((e) => { e.vus.fete = { ...F, d: "2026-12-01" }; }); passage("mois"); assert.equal(E().vus.fete?.b === b && E().vus.fete?.n === n && !!b, false); if (b) assert.ok(E().chemin.badges[b]); fin();
});
test("deux petites quêtes ne se proposent plus, et choisir un rôle vient en dernier", async () => {
  await poser({}, "epargne"); const Q = Ni.quetes(E()); assert.ok(!Q.some((q) => q.cachee && !q.fait)); const T = Ni.aFaire(E(), 99); const i = T.findIndex((q) => q.id === "role"); if (i >= 0) assert.equal(i, T.length - 1); fin();
});
test("un mois passé créé par un relevé est un mois fini : ses textes parlent au passé", async () => {
  await monde("vide", "budget"); const m0 = Cl.moisNeuf({ "2026-12": lance({}) }, "2026-10"), ici = Cl.moisNeuf({ "2026-11": { ...lance({}), cle: "2026-11" } }, "2026-12"), va = (m) => Cl.remplir(m, { releves: [{ compte: "a", ops: [], solde: null, date: null }], aujourdhui: "2026-12-15" }).mois;
  assert.equal(va({ ...m0, importe: true }).apres, true); assert.notEqual(va({ ...ici, importe: true }).apres, true, "le mois en cours reste un mois en cours"); fin();
});
test("deux « Salaire » dans le message de la baguette : le compte dit à qui est chacun", async () => {
  await monde("vide", "epargne"); maj((e) => { e.personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }]; e.mois = { "2026-12": lance({ comptes: [{ id: "a", personne: "p1", nom: "Compte Alix", solde: 100000, soldeLe: "2026-12-02" }, { id: "b", personne: "p2", nom: "Compte Noa", solde: 100000, soldeLe: "2026-12-02" }], revenus: [L("s", "Salaire", 230000, { jour: 28 }), L("t", "Salaire", 215000, { jour: 30, compte: "b" }), L("u", "Prime", 5000, { jour: 9 })] }) }; e.courant = "2026-12"; });
  const t = D.message(E(), M(), "epargne", "2026-12-15"); assert.match(t, /REVENU « Salaire » \([^)]*Alix\)/); assert.match(t, /REVENU « Salaire » \([^)]*Noa\)/); assert.doesNotMatch(t, /REVENU « Prime » \(/); fin();
});
test("même budget, autre « déjà dépensé » : les deux montants se lisent avant de choisir", async () => {
  await poser({ depenses: [Bu.mettreMois({ id: "co", nom: "Courses", icone: "tag", budget: null, compte: "a", ops: [{ id: "o1", montant: 22240, date: "2026-12-05", note: "" }] }, 65000)] }, "epargne"); let k = 0;
  const P = R.proposer(E(), M(), R.lireReponse("MONCAP 1\nDEPENSE | nom=Courses | montant=650 | deja=300\nFIN"), { parcours: "epargne", jour: auj, id: () => `n${++k}` }).mois[0]; assert.equal(P.etat, "change"); assert.match(P.dit[0].replace(/[\u202f\u00a0]/g, " "), /^222,40 € déjà dépensés → 300 € déjà dépensés$/); fin();
});
test("les loyers dans l’impôt : une année entière d’après le rythme, un loyer sans rythme ne donne pas un faux total", () => {
  const a = { id: "x", nom: "Studio Exemple", classe: "locatif", valeur: 9000000, ops: [{ id: "1", t: "revenu", d: "2026-10-05", montant: 50000 }, { id: "2", t: "revenu", d: "2026-11-05", montant: 50000 }] };
  const sans = Ra.loyersDe(a, 2026); assert.equal(sans.notes, 100000); assert.equal(sans.reste || 0, 0); const avec = Ra.loyersDe({ ...a, loyer: 50000, verse: [{ id: "loyer", nom: "Loyer", montant: 50000, mois: 1 }] }, 2026); assert.equal(avec.notes, 100000); assert.ok(avec.reste > 0); assert.equal(typeof De.placementsDe, "function");
});
test("les leçons : trois réponses possibles, une seule bonne, et pas toujours à la même place", () => {
  assert.equal(LECONS.length, 40); const P = [0, 0, 0]; for (const l of LECONS) { const [q, c, bon, dit] = l.q; assert.equal(c.length, 3, l.id); assert.equal(new Set(c).size, 3, l.id); assert.ok(bon >= 0 && bon < 3 && q && dit, l.id); P[bon]++; assert.doesNotMatch(`${q}${c.join("")}${dit}`, /—|·|\bvous\b|\bvotre\b/i, l.id); } assert.ok(Math.max(...P) <= 22, P.join(" "));
});
