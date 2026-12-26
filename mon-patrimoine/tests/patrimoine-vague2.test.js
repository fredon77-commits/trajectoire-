// La deuxième vague d'essais du patrimoine : chaque panne rejouée avec ses gestes et ses montants. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
// Le calendrier du test : on peut passer du 20 mai au 2 juin.
const Vrai = Date, zero = Vrai.now(); let ici = new Vrai(2027, 4, 20, 10).getTime(); const ore = () => ici + Vrai.now() - zero;
globalThis.Date = class extends Vrai { constructor(...a) { a.length ? super(...a) : super(ore()); } static now() { return ore(); } };
const le = (d) => { const [a, m, j] = d.split("-").map(Number); ici = new Vrai(a, m - 1, j, 10).getTime(); };
const minuteur = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuteur(...a); t.unref?.(); return t; }; // le calendrier recule : une bulle ne doit pas retenir le test des mois
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.requestIdleCallback ??= (f) => setTimeout(f, 0);
const { E, M, monde, propres } = await import("./pepite-aide.js");
const { faire, nav } = await import("../app/js/ui.js"), Etat = await import("../app/js/etat.js"), { marquer, soldesDuJour } = await import("../app/js/calculs/budget.js"), { possede } = await import("../app/js/calculs/possede.js"), { simuler } = await import("../app/js/calculs/effets.js");
const { etatDe, relireActif } = await import("../app/js/calculs/mouvements.js"), { creditPaye } = await import("../app/js/calculs/credits.js");
const Page = await import("../app/js/ecrans/patrimoine.js"), Fiche = await import("../app/js/ecrans/actif.js"), Plan = await import("../app/js/ecrans/plan.js");
await import("../app/js/ecrans/mois.js");
const eu = (x) => Math.round(x * 100), nu = (s) => propres(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), JOUR = () => Etat.auj(), net = () => possede(E(), { jour: JOUR() }).net, actif = (i) => E().actifs.find((a) => a.id === i), bouton = { closest: () => null, getBoundingClientRect: () => ({}) };
/** Un foyer simple, un jour donné : un compte du mois, et ce qu'on lui donne. */
function foyer(jour, actifs, o = {}) {
  le(jour); monde("riche"); const e = E(), cle = jour.slice(0, 7), m = { ...M(), cle, charges: o.charges || [], depenses: [], revenus: o.revenus || [], versements: [], plan: o.plan || null, comptes: o.comptes || [{ id: "cc", personne: "p1", nom: "Compte courant", solde: o.solde ?? eu(1500), soldeLe: jour }], genere: o.genere === undefined ? 1 : o.genere };
  e.mois = { [cle]: m }; e.courant = cle; e.actifs = actifs; e.histo = []; e.contrats = []; e.personnes = o.personnes || [{ id: "p1", nom: "Moi", couleur: 1 }]; nav.feuilles = []; nav.pile = []; nav.p = {}; return e;
}
let n = 0; const essai = (g) => simuler(E(), g, { jour: JOUR(), id: () => `t${++n}` }), geste = (g) => { const s = essai(g); assert.ok(s.ok, JSON.stringify([s.manque, s.refus])); Etat.maj((e) => { s.appliquer(e); Etat.noterPatrimoine(); }); return s; };
const cocher = (i, oui = true) => Etat.maj(() => { const m = M(); m.charges = m.charges.map((c) => (c.id === i ? marquer(m, c, oui) : c)); });
const charge = (id, nom, montant, o = {}) => ({ id, nom, icone: "receipt", montant: eu(montant), etat: "avenir", compte: "cc", ...o });

// --- 1. en début de mois, l'argent d'une vente ne se perd plus -------------------------------------------------------
test("1 : le 2 juin, juin pas préparé, la montre vendue et le livret retiré gardent 8 500 €", () => {
  foyer("2027-05-20", [{ id: "la", classe: "livret-a", nom: "Livret A", valeur: eu(5000), maj: "2027-05-20" }, { id: "mo", classe: "montre", nom: "Montre", valeur: eu(2000), maj: "2027-05-20" }]); assert.equal(net(), eu(8500));
  le("2027-06-02"); assert.equal(net(), eu(8500)); const v = essai({ type: "vente", actif: "mo", montant: eu(2000), date: JOUR() }); assert.deepEqual(v.argents.map((x) => x.id), ["cc"], "la question se pose, avec le compte de mai"); assert.equal(v.argent, "cc");
  geste({ type: "vente", actif: "mo", montant: eu(2000), date: JOUR() }); assert.equal(net(), eu(8500)); geste({ type: "retrait", actif: "la", montant: eu(1000), date: JOUR() }); assert.equal(net(), eu(8500));
  assert.equal(actif("la").valeur, eu(4000)); assert.equal(soldesDuJour(M(), {}).cc, eu(4500), "l’argent est sur le compte du dernier mois rempli"); const nt = v.lignes.find((l) => l.cle === "net"); assert.equal(nt.avant, nt.apres); assert.doesNotMatch(nt.note, /aucun compte/);
  const op = actif("mo").ops.at(-1); geste({ type: "supprimer", actif: "mo", op: op.id }); assert.equal(net(), eu(8500)); assert.equal(actif("mo").valeur, eu(2000)); assert.equal(soldesDuJour(M(), {}).cc, eu(2500));
});
test("1 : pareil quand le compte est aussi noté dans le patrimoine, des deux côtés d’accord", () => {
  foyer("2027-05-20", [{ id: "c", classe: "compte-courant", nom: "Compte courant", valeur: eu(1500), maj: "2027-05-20" }, { id: "mo", classe: "montre", nom: "Montre", valeur: eu(2000), maj: "2027-05-20" }]); assert.equal(net(), eu(3500));
  le("2027-06-02"); const s = geste({ type: "vente", actif: "mo", montant: eu(2000), date: JOUR() }); assert.equal(s.argent, "c"); assert.equal(net(), eu(3500)); assert.equal(actif("c").valeur, eu(3500)); assert.equal(soldesDuJour(M(), {}).cc, eu(3500));
  Etat.maj(() => { E().actifs[0].valeur = eu(3000); E().actifs[0].maj = JOUR(); }); geste({ type: "achat", actif: { classe: "voiture", nom: "Voiture" }, montant: eu(1000), date: JOUR() }); assert.equal(net(), eu(3000), "3 000 € réécrits, dont 1 000 partis dans la voiture");
});
test("1 : deux comptes possibles, la question ; un loyer reçu en juin ne coche pas celui de mai", () => {
  foyer("2027-05-20", [{ id: "mo", classe: "montre", nom: "Montre", valeur: eu(2000), maj: "2027-05-20" }, { id: "st", classe: "locatif", nom: "Studio", valeur: eu(90000), loyer: eu(610), maj: "2027-05-20" }], { comptes: [{ id: "a", personne: "p1", nom: "Banque A", solde: eu(100) }, { id: "b", personne: "p1", nom: "Banque B", solde: eu(200) }], revenus: [{ id: "lo", nom: "Loyer studio", montant: eu(610), etat: "avenir", compte: "a", jour: 28 }] });
  le("2027-06-02"); const s = essai({ type: "vente", actif: "mo", montant: eu(2000), date: JOUR() }); assert.deepEqual(s.manque, ["argent"]); assert.deepEqual(s.argents.map((x) => x.id), ["a", "b"]);
  const avant = net(); geste({ type: "revenu", actif: "st", montant: eu(610), date: JOUR(), argent: "a" }); assert.equal(net(), avant + eu(610)); assert.equal(M().revenus.find((x) => x.id === "lo").etat, "avenir"); assert.equal(actif("st").ops.filter((o) => o.t === "revenu").length, 1, "un loyer, pas deux");
  foyer("2027-05-20", [{ id: "mo", classe: "montre", nom: "Montre", valeur: eu(2000), maj: "2027-05-20" }], { personnes: [{ id: "p1", nom: "Ana", couleur: 1 }, { id: "p2", nom: "Luis", couleur: 2 }], comptes: [{ id: "a", personne: "p1", nom: "Compte courant", solde: eu(100) }, { id: "b", personne: "p2", nom: "Compte courant", solde: eu(200) }] });
  assert.deepEqual(essai({ type: "vente", actif: "mo", montant: eu(2000), date: JOUR() }).argents.map((x) => x.nom), ["Compte courant, Ana", "Compte courant, Luis"], "à deux, chaque compte dit à qui il est");
});
test("1 : sans aucun compte noté, l’argent d’une vente ouvre une ligne « Compte courant »", () => {
  const e = foyer("2027-05-20", [{ id: "mo", classe: "montre", nom: "Montre", valeur: eu(2000), maj: "2027-05-20" }]); e.mois["2027-05"].comptes = []; assert.equal(net(), eu(2000)); const s = geste({ type: "vente", actif: "mo", montant: eu(1800), date: JOUR() });
  assert.equal(net(), eu(1800)); assert.deepEqual(s.argents.map((x) => x.nom), ["Compte courant"]); assert.equal(E().actifs.at(-1).classe, "compte-courant"); geste({ type: "supprimer", actif: "mo", op: actif("mo").ops.at(-1).id }); assert.equal(net(), eu(2000)); assert.equal(E().actifs.length, 1);
});

// --- 2. la mensualité cochée fait baisser le crédit -------------------------------------------------------------------
const auto = (o = {}) => foyer("2027-05-20", [{ id: "vo", classe: "voiture", nom: "Voiture", valeur: eu(6800), maj: "2027-05-20" }, { id: "cr", classe: "credit-auto", nom: "Crédit Voiture", valeur: eu(5100), maj: "2027-05-20", ...o }], { solde: eu(10000), charges: [charge("ch", "Crédit auto", 187.4, { jour: 5 })] });
test("2 : cocher « Crédit auto » 187,40 € baisse le crédit, décocher le remonte, une seule fois par mois", () => {
  for (const o of [{ mensualite: eu(187.4) }, {}]) {
    auto(o); assert.equal(net(), eu(11700)); cocher("ch"); assert.equal(actif("cr").valeur, eu(4912.6)); assert.equal(net(), eu(11700), "sans taux, toute la mensualité : le total ne bouge pas"); nav.p = { v: "cr" }; assert.match(nu(Fiche.actif()), /à peu près/i);
    Etat.maj(() => {}); assert.equal(actif("cr").valeur, eu(4912.6)); cocher("ch", false); assert.equal(actif("cr").valeur, eu(5100)); assert.equal(net(), eu(11700)); assert.equal(actif("cr").maj, "2027-05-20"); cocher("ch"); cocher("ch", false); cocher("ch"); assert.equal(actif("cr").valeur, eu(4912.6));
  }
});
test("2 : avec le taux, seule la part de capital baisse ; le calcul fait à part tombe juste", () => {
  const e = foyer("2027-05-20", [{ id: "ma", classe: "residence", nom: "Maison", valeur: eu(240000), maj: "2027-05-20" }, { id: "cr", classe: "credit-immo", nom: "Crédit Maison", valeur: eu(118400), mensualite: eu(1148.32), taux: 1.65, maj: "2027-05-20" }], { solde: eu(3000), charges: [charge("ch", "Crédit immobilier", 1148.32)] });
  const interets = Math.round(11840000 * 1.65 / 1200), avant = net(); assert.equal(interets, 16280); cocher("ch"); assert.equal(e.actifs.length, 2); assert.equal(actif("cr").valeur, 11840000 - (114832 - interets)); assert.equal(net(), avant - interets, "le total ne perd que les intérêts, 162,80 €"); nav.p = { v: "cr" }; assert.doesNotMatch(nu(Fiche.actif()), /à peu près/i);
  Etat.maj(() => { M().charges[0].montant = eu(1150); }); assert.equal(actif("cr").valeur, 11840000 - (115000 - interets), "la charge corrigée, le crédit suit"); Etat.maj(() => { M().charges = []; }); assert.equal(actif("cr").valeur, 11840000, "supprimée, il remonte");
  const c = actif("cr"); c.assurance = eu(30); M().charges = [charge("c2", "Prêt maison", 1148.32)]; cocher("c2"); assert.equal(actif("cr").valeur, 11840000 - (114832 - interets - 3000), "l’assurance connue n’est pas du capital");
});
test("2 : au moindre doute, rien ne baisse", () => {
  const C = [{ id: "a", classe: "credit-conso", nom: "Crédit conso", valeur: eu(3000), mensualite: eu(100) }, { id: "b", classe: "credit-conso", nom: "Crédit cuisine", valeur: eu(2000), mensualite: eu(100) }], x = (nom, m = 100) => creditPaye({ nom, montant: eu(m) }, C)?.id ?? null;
  assert.equal(x("Crédit"), null, "deux crédits du même montant"); assert.equal(x("Crédit cuisine"), "b"); assert.equal(x("Électricité"), null); assert.equal(x("Assurance crédit"), null); assert.equal(x("Crédit cuisine", 60), null, "ce n’est pas sa mensualité"); assert.equal(creditPaye({ nom: "Remboursement", montant: eu(100) }, [C[0]])?.id, "a", "un seul crédit de ce montant");
  assert.equal(creditPaye({ nom: "Assurance auto", montant: eu(60) }, [{ id: "c", classe: "credit-auto", nom: "Crédit Voiture", valeur: 1 }]), null);
});
test("2 : « J’ai remboursé », le reste écrit à la main ou la proposition acceptée ne comptent pas deux fois", () => {
  auto({ mensualite: eu(187.4) }); geste({ type: "credit", actif: "cr", montant: eu(187.4), date: JOUR() }); assert.equal(actif("cr").valeur, eu(4912.6)); assert.ok(["passe", "inclus"].includes(M().charges[0].etat), "la charge est cochée par le même geste"); assert.equal(net(), eu(11700));
  cocher("ch", false); assert.equal(actif("cr").valeur, eu(5100), "la décocher remonte le crédit"); cocher("ch"); assert.equal(actif("cr").valeur, eu(4912.6)); assert.match(essai({ type: "credit", actif: "cr", montant: eu(187.4), date: JOUR() }).refus, /mensualité de mai est déjà comptée/);
  geste({ type: "credit", actif: "cr", montant: eu(500), anticipe: true, date: JOUR() }); assert.equal(actif("cr").valeur, eu(4412.6)); cocher("ch", false); assert.equal(actif("cr").valeur, eu(4600), "la somme en plus reste remboursée");
  auto({ mensualite: eu(187.4) }); geste({ type: "credit", actif: "cr", montant: eu(187.4), date: JOUR(), argent: "rien" }); cocher("ch"); assert.equal(actif("cr").valeur, eu(4912.6), "noté sans toucher au compte, puis coché : une seule fois");
  auto({ mensualite: eu(187.4), maj: "2027-04-18" }); faire("credit-suivre", { v: "cr" }); assert.equal(actif("cr").valeur, eu(4912.6)); cocher("ch"); assert.equal(actif("cr").valeur, eu(4912.6), "proposition acceptée"); cocher("ch", false); assert.equal(actif("cr").valeur, eu(4912.6));
  auto({ mensualite: eu(187.4), maj: "2027-04-18" }); geste({ type: "prix", actif: "cr", montant: eu(4915), date: JOUR() }); cocher("ch"); assert.equal(actif("cr").valeur, eu(4915), "le chiffre lu à la banque reste");
});
test("2 : un retour en arrière, le mois d’après, un mois rempli après coup", () => {
  auto({ mensualite: eu(187.4) }); const r = Etat.photo(); cocher("ch"); r(); assert.equal(actif("cr").valeur, eu(5100)); assert.equal(M().charges[0].etat, "avenir"); const r2 = (cocher("ch"), Etat.photo()); cocher("ch", false); r2(); assert.equal(actif("cr").valeur, eu(4912.6)); assert.equal(net(), eu(11700));
  le("2027-06-06"); Etat.maj((e) => { e.mois["2027-06"] = { ...JSON.parse(JSON.stringify(e.mois["2027-05"])), cle: "2027-06", charges: [charge("ch", "Crédit auto", 187.4, { jour: 5 })], versements: [], genere: null, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: eu(9625.2), soldeLe: "2027-06-06" }] }; e.courant = "2027-06"; }); assert.equal(actif("cr").valeur, eu(4912.6));
  cocher("ch"); assert.equal(M().charges[0].etat, "inclus", "déjà dans le solde recopié"); assert.equal(actif("cr").valeur, eu(4725.2), "la mensualité de juin"); assert.equal(net(), eu(6800 - 4725.2 + 9625.2)); assert.deepEqual(relireActif(JSON.parse(JSON.stringify(actif("cr")))).paye.map((p) => p.cle), ["2027-05", "2027-06"]);
  foyer("2027-05-20", [{ id: "cr", classe: "credit-auto", nom: "Crédit auto", valeur: eu(5100), mensualite: eu(187.4), maj: "2027-05-20" }], { genere: null, charges: [charge("ch", "Crédit auto", 187.4, { jour: 5 })] }); cocher("ch"); assert.equal(actif("cr").valeur, eu(5100), "payé le 5 et déjà dans le solde, reste lu le 20 : il la contient déjà");
});

// --- 5. un versement coché ajoute des parts au dernier prix connu, au centime ----------------------------------------------
const versement = (id, nom, m, o = {}) => ({ id, nom, montant: eu(m), enveloppe: "pea", classe: "etf", poche: "monde", plateforme: "", fait: false, actif: null, ...o });
test("5 : ETF 104 parts à 5,62 €, 150 € versés : le total ne bouge pas d’un centime, rien à compléter", () => {
  foyer("2027-05-20", [{ id: "e", classe: "etf", nom: "Amundi PEA Monde", quantite: 104, prix: 562, prixAchat: 500, enveloppe: "pea", maj: "2027-05-10" }, { id: "la", classe: "livret-a", nom: "Livret A", valeur: eu(171700), maj: "2027-05-20" }], { solde: eu(2900), plan: { valide: true, montant: eu(150), lignes: [versement("v", "Amundi PEA Monde", 150)] } });
  const avant = net(); assert.equal(avant, 58448 + eu(171700) + eu(2900)); faire("plan-cocher", { v: "v" }, bouton); assert.ok(M().plan.lignes[0].fait); assert.equal(net(), avant); assert.equal(etatDe(actif("e")).valeur, 58448 + 15000); assert.ok(Math.abs(actif("e").quantite - (104 + 15000 / 562)) < 1e-6);
  nav.p = { v: "e" }; const t = nu(Fiche.actif()); assert.doesNotMatch(t, /attendent/); assert.equal(actif("e").maj, "2027-05-10", "le prix n’a pas été revu"); faire("plan-cocher", { v: "v" }, bouton); assert.equal(net(), avant); assert.equal(actif("e").quantite, 104);
});
test("5 : un ancien versement resté sans quantité devient des parts au dernier prix, sans changer le total", () => {
  const a = { id: "p", classe: "pieces-or", nom: "Pièces d’or", quantite: 2, prix: eu(500), prixAchat: eu(400), ops: [{ id: "i", d: "2026-01-05", t: "achat", q: 2, prix: eu(400), montant: eu(800) }, { id: "w", d: "2027-04-02", t: "achat", montant: eu(200), attente: true }], maj: "2027-04-01" }, r = relireActif(a);
  assert.equal(etatDe(r).valeur, eu(1200)); assert.ok(Math.abs(r.quantite - 2.4) < 1e-9); assert.ok(r.ops.every((o) => o.q > 0)); assert.equal(etatDe(r).cout, eu(1000)); assert.equal(r.maj, "2027-04-01"); assert.deepEqual(relireActif(JSON.parse(JSON.stringify(r))), r, "relu deux fois, il ne change plus");
});

// --- 7. en couple, le versement sort du même compte partout ------------------------------------------------------------------
test("7 : Ana 1 000 €, compte joint 2 000 €, 300 € versés : la question une fois, le même compte partout", async () => {
  const { comptesDuJour } = await import("../app/js/calculs/possede.js"), { bilan } = await import("../app/js/calculs/budget.js");
  const P = [{ id: "p1", nom: "Ana", couleur: 1 }, { id: "p2", nom: "Luis", couleur: 2 }, { id: "p3", nom: "Commun", couleur: 5, commun: true }], C = [{ id: "a", personne: "p1", nom: "Compte courant", solde: eu(1000) }, { id: "j", personne: "p3", nom: "Compte joint", solde: eu(2000) }];
  const L = [{ id: "l1", classe: "livret-a", nom: "Livret A", valeur: eu(4000), qui: "p1", maj: "2027-05-20" }, { id: "l2", classe: "livret-a", nom: "Livret A", valeur: eu(3000), qui: "p2", maj: "2027-05-20" }], livret = (id, m, qui, vers) => versement(id, "Livret A", m, { enveloppe: "livret", classe: "livret-a", poche: "livret", qui, vers });
  foyer("2027-05-20", L, { personnes: P, comptes: C, plan: { valide: true, montant: eu(500), lignes: [livret("v1", 300, "p1", "l1"), livret("v2", 100, "p1", "l1"), livret("v3", 100, "p2", "l2")] } }); const total = net(), S = () => Object.fromEntries(comptesDuJour(E(), JOUR()).map((c) => [c.id, c.solde]));
  assert.match(nu(Plan.plan()), /Livret A, Ana/); assert.match(nu(Plan.plan()), /Livret A, Luis/); faire("plan-cocher", { v: "v1" }, bouton); assert.equal(M().plan.lignes[0].fait, false); const t = nu(nav.feuilles.at(-1).vue()); assert.match(t, /De quel compte part l’argent \?/); assert.match(t, /Compte joint Commun 2 000 €/);
  faire("payeur", { v: "a" }, bouton); assert.ok(M().plan.lignes[0].fait); assert.equal(net(), total); assert.deepEqual(S(), { a: eu(700), j: eu(2000) }); const b = bilan(M(), { personnes: P }); assert.deepEqual(b.parCompte.map((c) => c.apres), [eu(700), eu(2000)], "« Compte par compte » dit pareil"); assert.match(nu(Plan.plan()), /Parti de « Compte courant, Ana »/);
  const n = nav.feuilles.length; faire("plan-cocher", { v: "v2" }, bouton); assert.equal(nav.feuilles.length, n, "retenu : pas de deuxième question"); assert.deepEqual(S(), { a: eu(600), j: eu(2000) }); assert.equal(net(), total);
  faire("plan-cocher", { v: "v3" }, bouton); assert.equal(M().plan.lignes[2].fait, false, "le livret de Luis : une réponse à part"); faire("payeur", { v: "j" }, bouton); assert.deepEqual(S(), { a: eu(600), j: eu(1900) }); assert.equal(net(), total); assert.equal(actif("l1").valeur, eu(4400)); assert.equal(actif("l2").valeur, eu(3100));
  faire("plan-cocher", { v: "v1" }, bouton); assert.deepEqual(S(), { a: eu(900), j: eu(1900) }); assert.equal(net(), total); assert.equal(actif("l1").valeur, eu(4100));
});

// --- la suite du rapport : 3, 4, 6 à 12, et les écrans allégés ---------------------------------------------------------
const case_ = (v) => ({ value: String(v), closest: () => ({ classList: { toggle() {}, add() {}, remove() {} }, querySelector: () => null }) }), haute = () => nu(nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || ""), fiche = (v) => { nav.page = "actif"; nav.p = { v }; return nu(Fiche.actif()); }, page = () => { nav.page = "patrimoine"; nav.p = {}; return nu(Page.patrimoine()); }, revoir = () => { nav.page = "actualiser"; return nu(Page.actualiser()); };
const { ouvrirNeuf } = Fiche;
test("3 et 10 : 10 000 € sur le compte, 1 087 € de dépenses, un crédit : aucune leçon fausse", async () => {
  const { constats } = await import("../app/js/calculs/constats.js"); foyer("2027-05-20", [{ id: "vo", classe: "voiture", nom: "Voiture", valeur: eu(6800), maj: "2027-05-20" }, { id: "k", classe: "credit-auto", nom: "Crédit auto", valeur: eu(5100), mensualite: eu(187.4), maj: "2027-05-20" }], { solde: eu(10000), charges: [charge("c", "Loyer", 1087)] });
  assert.equal(net(), eu(11700)); assert.doesNotMatch(page(), /[ÉE]pargne de secours|pèsent lourd|% de tes biens|moins d’un mois/); assert.deepEqual(constats(E(), { jour: JOUR(), tous: true }).filter((c) => /secours|endettement/.test(c.regle)), []);
});
test("4 : un versement de 100 €, puis une action achetée 121 € : les deux restent dans Actualiser, et « vu le » ne change que si le prix a été montré", () => {
  foyer("2027-04-05", [{ id: "e", classe: "etf", nom: "Amundi PEA Monde", quantite: 100, prix: 500, prixAchat: 500, enveloppe: "pea", maj: "2027-04-05" }, { id: "x", classe: "action", nom: "Société Bleue", quantite: 10, prix: eu(120), prixAchat: eu(120), enveloppe: "cto", maj: "2027-04-05" }], { solde: eu(3000), plan: { valide: true, montant: eu(100), lignes: [versement("v", "Amundi PEA Monde", 100)] } }); const total = net(); assert.equal(total, eu(500 + 1200 + 3000));
  le("2027-04-10"); faire("plan-cocher", { v: "v" }, bouton); geste({ type: "achat", actif: "x", quantite: 1, montant: eu(121), date: JOUR() }); assert.equal(net(), total + eu(10), "la onzième action vaut 121 €, les dix autres aussi");
  for (const j of ["2027-04-10", "2027-04-11", "2027-05-12"]) { le(j); const t = revoir(); assert.match(t, /Amundi PEA Monde/, j); assert.match(t, /Société Bleue/, j); }
  assert.equal(actif("e").maj, "2027-04-05", "ni le versement ni le mois ne disent « vu »"); assert.match(fiche("e"), /vu le 5 avril/); revoir(); faire("act-ok", {}, bouton); assert.equal(actif("e").maj, "2027-05-12"); assert.match(fiche("e"), /vu aujourd’hui|vu le 12 mai/); assert.match(revoir(), /Amundi PEA Monde/, "même juste après, il reste là");
});
test("6 : toucher un compte montre le montant de la liste, et « Mettre à jour mon solde »", () => {
  foyer("2027-05-20", [{ id: "la", classe: "livret-a", nom: "Livret A", valeur: eu(5000), maj: "2027-05-20" }], { solde: eu(10000), charges: [charge("c", "Crédit auto", 187.4)] }); cocher("c"); assert.match(page(), /Compte courant de ton mois 9 812,60 €/); faire("compte-mois", { v: "cc" }); const f = nav.feuilles.at(-1).vue(); assert.match(f, /data-n="981260"/); assert.match(nu(f), /Mettre à jour mon solde/);
  faire("cm-ouvrir", {}); faire("cm-solde", {}, case_("9700")); faire("cm-ok", {}, bouton); assert.match(page(), /Compte courant de ton mois 9 700 €/); assert.equal(net(), eu(14700)); assert.equal(soldesDuJour(M(), {}).cc, eu(9700), "« Mon mois » dit pareil");
  foyer("2027-05-20", [{ id: "c", classe: "compte-courant", nom: "Compte courant", valeur: eu(10000), maj: "2027-05-20" }], { solde: eu(10000), charges: [charge("c1", "Crédit auto", 187.4)] }); Etat.avoir(); cocher("c1"); assert.match(page(), /Compte courant.*9 812,60 €/); nav.page = "actif"; nav.p = { v: "c" }; const g = Fiche.actif(); assert.match(g, /data-n="981260"/); assert.match(nu(g), /Mettre à jour mon solde/); assert.doesNotMatch(nu(g), /10 000 €/);
});
test("8 : la dernière année donnée s’affiche telle quelle ; sans elle ni taux, aucune date", () => {
  const credit = (o) => { foyer("2027-05-20", [{ id: "k", classe: "credit-immo", nom: "Crédit maison", valeur: eu(118400), mensualite: eu(1148.32), maj: "2027-05-20", ...o }]); return fiche("k"); };
  assert.match(credit({ fin: 2036 }), /Terminé en 2036/); assert.doesNotMatch(credit({ fin: 2036 }), /2035|104 mensualités/); const sans = credit({}); assert.doesNotMatch(sans, /Terminé|20[34]\d|Intérêts encore/); assert.match(sans, /Ajoute le taux, ou la dernière année/); assert.match(credit({ taux: 1.65 }), /Terminé vers septembre 2036/, "112 mensualités : ln(1 − 118 400 × 0,001375 ÷ 1 148,32)");
  credit({}); faire("actif-modifier", { v: "k" }); faire("ac-annee", {}, case_("2020")); faire("ac-ok", {}, bouton); assert.equal(actif("k").fin, undefined, "une année passée est refusée"); faire("ac-annee", {}, case_("2036")); faire("ac-ok", {}, bouton); assert.equal(actif("k").fin, 2036); assert.equal(relireActif({ ...actif("k"), fin: "x" }).fin, undefined);
});
test("9 : une voiture de 6 800 à 5 000 € : une perte se dit « une perte »", () => {
  foyer("2027-05-20", [{ id: "vo", classe: "voiture", nom: "Voiture", valeur: eu(6800), cout: eu(7000), maj: "2027-04-20" }]); faire("actif-prix", { v: "vo" }); faire("prix-x", {}, case_("5000")); assert.match(haute(), /−1 800 €.*comptée? comme une perte/); assert.doesNotMatch(haute(), /comme un gain/); faire("prix-x", {}, case_("7000")); assert.match(haute(), /compté comme un gain/);
});
test("11 : 3 000 € retirés d’un fonds euros vont sur le compte courant, et une ligne d’espèces vide ne traîne pas dans Actualiser", () => {
  foyer("2027-05-20", [{ id: "f", classe: "fonds-euros", nom: "Fonds euros", enveloppe: "assurance-vie", plateforme: "Assureur A", valeur: eu(20000), cout: eu(18000), maj: "2027-04-20" }, { id: "es", classe: "especes-titres", nom: "Espèces", enveloppe: "pea", plateforme: "Courtier A", valeur: 0, maj: "2027-04-20" }], { solde: eu(1000) }); const s = essai({ type: "retrait", actif: "f", montant: eu(3000), date: JOUR() }); assert.equal(s.argent, "cc"); assert.equal(s.argents[0].id, "cc");
  geste({ type: "retrait", actif: "f", montant: eu(3000), date: JOUR() }); assert.equal(net(), eu(21000)); assert.equal(soldesDuJour(M(), {}).cc, eu(4000)); assert.equal(E().actifs.length, 2, "aucune ligne « Espèces en attente » en plus"); assert.doesNotMatch(revoir(), /Espèces/);
});
test("12 : montre 2 000 €, bague 6 400 €, voiture 8 000 € : rien à payer, la fiche officielle, rien à payer", async () => {
  const { bouge } = await import("../app/js/ecrans/bouge.js"), vendre = (classe, m) => { foyer("2027-05-20", [{ id: "o", classe, nom: "Objet", valeur: eu(m), maj: "2027-05-20" }]); const s = essai({ type: "vente", actif: "o", montant: eu(m), date: JOUR() }); return { s, i: s.lignes.find((l) => l.cle === "impot"), t: propres(bouge(s.lignes, "essai")) }; };
  for (const [c, m] of [["montre", 2000], ["bijoux", 5000], ["voiture", 8000]]) { const { i } = vendre(c, m); assert.equal(i.apres, 0, c); assert.doesNotMatch(i.note, /il me manque la règle/); } assert.match(propres(vendre("montre", 2000).i.note), /Rien à payer jusqu’à 5 000 €/);
  const b = vendre("bijoux", 6400); assert.equal(b.i.apres, null, "aucun montant sans règle confirmée"); assert.match(propres(b.i.note), /Vendu plus de 5 000 €/); assert.match(b.t, /href="https:\/\/www\.service-public\.gouv\.fr[^"]*F31725"[^>]*>Voir la fiche officielle/); assert.doesNotMatch(b.t, /416|6,5/);
});
test("le haut de page : la courbe du grand chiffre, en neutre, et rien que les périodes connues", () => {
  const e = foyer("2027-05-20", [{ id: "vo", classe: "voiture", nom: "Voiture", valeur: eu(4100), cout: eu(6800), depuis: "2026-01-10", maj: "2027-05-20" }], { solde: eu(3000) }); assert.match(page(), /Pas encore de courbe/); assert.doesNotMatch(page(), /[Pp]erdu depuis l’achat/);
  e.histo = [{ d: "2026-05-18", brut: eu(5000), net: eu(5000), comptes: eu(405) }, { d: "2026-12-01", brut: eu(4500), net: eu(4500), comptes: eu(2000) }, { d: "2027-04-19", brut: eu(4200), net: eu(4200), comptes: eu(2700) }]; faire("pat-periode", { v: "1a" }); nav.page = "patrimoine"; const html = Page.patrimoine(), t = nu(html); assert.equal(net(), eu(7100)); assert.match(t, /\+1 695 € en 1 an, ajouts et versements compris/); assert.match(t, /1 mois 1 an Depuis le début/); assert.doesNotMatch(t, /5 ans|10 ans/);
  assert.doesNotMatch(html.match(/class="p-gain">.*?<\/p>/s)[0], /plus|moins/, "ni vert ni rouge"); faire("pat-periode", { v: "1m" }); assert.match(page(), /\+200 € en 1 mois/);
});
test("la fiche : un gain en haut, pas de répétition ; « encaissé » et « total » seulement après une vente", () => {
  foyer("2027-05-20", [{ id: "e", classe: "etf", nom: "ETF Monde", quantite: 60, prix: 600, prixAchat: 500, depuis: "2026-05-20", enveloppe: "pea", maj: "2027-05-20", suivi: [["2026-05-20", 500], ["2026-12-01", 560], ["2027-05-20", 600]] }, { id: "vo", classe: "voiture", nom: "Voiture", valeur: eu(5000), cout: eu(6800), maj: "2027-05-20" }]); const t = fiche("e"); assert.match(t, /\+60 € \(\+20 %\) ton gain si tu vendais tout/); assert.equal((t.match(/\+20 %/g) || []).length, 1); assert.doesNotMatch(t, /Gain en cours|Gain déjà encaissé|Gain total|plus-value|Ce que j’ai gagné/);
  geste({ type: "vente", actif: "e", quantite: 10, prix: 600, date: JOUR() }); const v = fiche("e"); assert.match(v, /Gain déjà encaissé \+10 €/); assert.match(v, /Gain total \+60 €/); const o = fiche("vo"); assert.match(o, /réparation/); assert.doesNotMatch(o, /Frais payés/); assert.equal((o.match(/réparation|travaux|dépensé dessus/g) || []).length, 1);
});
test("donner un bien : la suppression dit quel bouton prendre", () => { foyer("2027-05-20", [{ id: "vo", classe: "voiture", nom: "Voiture", valeur: eu(3000), maj: "2027-05-20" }]); faire("actif-suppr", { v: "vo" }); assert.match(haute(), /Vendue? \? Touche « J’ai vendu ». Donné, perdu ou noté par erreur : je l’enlève\./); });
test("un zéro en trop à l’ajout : 1 350 000 € pour un studio payé 78 000 €, on demande", () => {
  const ajout = (v, c) => { foyer("2027-05-20", []); ouvrirNeuf({ classe: "bijoux", nom: "Bague" }); faire("ac-valeur", {}, case_(v)); faire("ac-plus", {}); faire("ac-cout", {}, case_(c)); faire("ac-ok", {}, bouton); return haute(); };
  assert.match(ajout("1350000", "78000"), /Ça vaudrait 1 350 000 €, pour 78 000 € payés/); assert.equal(E().actifs.length, 0, "rien n’est noté avant la réponse"); assert.match(ajout("700", "78000"), /Ça vaudrait 700 €/); ajout("135000", "78000"); assert.equal(E().actifs.length, 1);
});
test("assurance vie, PER, fonds euros, livrets : versé et ouvert, jamais acheté", () => {
  for (const [c, mot] of [["assurance-vie", "Ouverte le"], ["per", "Ouvert le"], ["fonds-euros", "Ouvert le"]]) { foyer("2027-05-20", []); ouvrirNeuf({ classe: c }); faire("ac-plus", {}); const t = haute(); assert.match(t, /Ce que j’ai versé/, c); assert.match(t, new RegExp(mot), c); assert.doesNotMatch(t, /coûté|Acheté le|prix d’achat/, c); }
  for (const c of ["assurance-vie", "per", "fonds-euros", "livret-a", "pel"]) { foyer("2027-05-20", [{ id: "z", classe: c, nom: "Ligne", valeur: eu(5000), maj: "2027-05-20" }]); assert.doesNotMatch(fiche("z"), /coûté|Acheté|date d’achat|prix d’achat/i, c); assert.doesNotMatch(page(), /date d’achat|prix d’achat/i, c); }
  foyer("2027-05-20", [{ id: "z", classe: "assurance-vie", nom: "Contrat", valeur: eu(5300), cout: eu(5000), depuis: "2025-01-10", maj: "2027-05-20", suivi: [["2026-05-10", eu(5100)], ["2027-05-20", eu(5300)]] }]); const t = fiche("z"); assert.match(t, /Depuis le début/); assert.doesNotMatch(t, /[Dd]epuis l’achat|chaque prix/);
  faire("completer", { q: "ouverture,verse", v: "z" }); const f = nav.feuilles.at(-1).vue(); assert.match(f, /value="2025-01-10"/); assert.match(f, /value="5\s?000"/); // déjà dits sur la ligne : proposés, pas redemandés
});
test("chercher : « Autre bien » toujours là, en tête quand rien ne ressemble, et les mots de tous les jours vont au bon endroit", async () => {
  const { readFileSync } = await import("node:fs"), Cat = await import("../app/js/services/catalogue.js"), { recherche } = await import("../app/js/ecrans/recherche.js"); const court = globalThis.setTimeout; globalThis.setTimeout = minuteur; await Cat.ouvrir(null, (x) => readFileSync(new URL(`../app/donnees/${x}.txt`, import.meta.url), "utf8")); globalThis.setTimeout = court; foyer("2027-05-20", []); E().parcours = "patrimoine"; nav.page = "recherche"; nav.p = { v: "ajout" };
  const noms = (q) => { faire("rech-q", {}, { value: q }); return [...propres(recherche()).matchAll(/class="actif"[^>]*>.*?<b>([^<]+)<\/b>/g)].map((x) => x[1]); };
  for (const [q, tete] of [["scpi corum", "SCPI"], ["bague", "Bijoux"], ["collection de BD", "Cartes, jouets, collection"], ["cheval", "Autre bien : « cheval »"], ["corum", "Autre bien : « corum »"], ["apple", "Apple Inc."]]) { const L = noms(q); assert.equal(L[0], tete, `${q} : ${L.slice(0, 3)}`); assert.ok(L.includes(`Autre bien : « ${q} »`), q); }
  noms("cheval"); faire("rech-autre", {}); assert.match(haute(), /Cheval/); assert.match(nu(nav.feuilles.at(-1).vue()), /Autre bien/); nav.feuilles = []; noms("bague"); faire("rech-ajouter", { v: "0" }); assert.match(nav.feuilles.at(-1).vue(), /Bague/);
});
test("« Ce qui a bougé » : trois lignes, et les mêmes mots que la page", () => {
  foyer("2027-05-20", [{ id: "e", classe: "etf", nom: "ETF Monde", quantite: 60, prix: 600, prixAchat: 500, enveloppe: "cto", maj: "2027-05-20" }]); faire("mouvement", { v: "e", t: "vente" }); const s = essai({ type: "vente", actif: "e", quantite: 10, prix: 600, date: JOUR() }); assert.ok(s.lignes.length > 3); assert.ok(s.lignes.some((l) => l.nom === "Ce que je possède vraiment")); assert.doesNotMatch(JSON.stringify(s.lignes), /Patrimoine net/);
  return import("../app/js/ecrans/bouge.js").then(({ bouge, phrase }) => { const t = propres(bouge(s.lignes, "v2")); assert.equal(t.match(/<li/g).length, 3); assert.match(t, /Ce que je possède vraiment/); assert.match(t, /Impôt à prévoir/); assert.doesNotMatch(propres(phrase("Vente", s.lignes)), /ce que je possède/); });
});
test("les simulateurs : le taux des livrets de la personne, l’hypothèse sous le résultat, et aucun reproche sur un exemple", async () => {
  const { simuler: ecran } = await import("../app/js/ecrans/simuler.js"), { projection } = await import("../app/js/calculs/simulations.js"), voir = (o) => { nav.page = "simuler"; nav.p = { o }; return ecran(); }, revenus = [{ id: "r", nom: "Salaire", montant: eu(2130), etat: "inclus", compte: "cc" }];
  foyer("2027-05-20", [{ id: "la", classe: "livret-a", nom: "Livret A", valeur: eu(20000), maj: "2027-05-20" }, { id: "ld", classe: "ldds", nom: "LDDS", valeur: eu(10000), maj: "2027-05-20" }], { revenus }); const h = voir("projection"), t = nu(h); assert.match(t, /Avec 1,7 % par an , le taux de tes livrets aujourd’hui/); assert.ok(t.indexOf("pareil chaque année") < t.indexOf("J’ai déjà"), "sous le résultat, avant les réglages"); const juste = projection({ capital: 30000, versement: 0, annees: 20, taux: 1.7, frais: 0 }).final; assert.match(h, new RegExp(`data-n="${Math.round(juste) * 100}"`)); assert.ok(juste < 45000);
  E().actifs.push({ id: "e", classe: "etf", nom: "ETF Monde", quantite: 10, prix: eu(100), prixAchat: eu(90), maj: "2027-05-20" }); assert.match(nu(voir("projection")), /Un exemple, avec 5 % par an/);
  const c = voir("credit"); assert.match(nu(c), /Emprunter pour un logement/); assert.match(nu(c), /Un exemple, avec 200 000 € empruntés sur 20 ans/); assert.doesNotMatch(c, /conseil-rouge|triangle-alert/); assert.doesNotMatch(nu(c), /au-dessus|difficile/); faire("sim-c", { o: "credit", k: "montant" }, { value: "200000" }); assert.match(voir("credit"), /conseil-rouge/, "avec sa vraie somme, on le dit");
});
test("« Ce que mon argent me rapporte » : plus de moyenne par mois ; « Vu récemment » compte juste", async () => {
  const { mesRevenus } = await import("../app/js/ecrans/rapporte.js"); foyer("2027-04-20", [{ id: "st", classe: "locatif", nom: "Studio", valeur: eu(78000), cout: eu(78000), depuis: "2020-01-01", maj: "2027-04-19", ops: [{ id: "i", d: "2020-01-01", t: "achat", montant: eu(78000) }, { id: "l", d: "2027-04-05", t: "revenu", montant: eu(610) }] }, { id: "la", classe: "livret-a", nom: "Livret A", valeur: eu(5000), maj: "2027-04-19" }]); nav.page = "rapporte"; const t = nu(mesRevenus()); assert.match(t, /Loyers/); assert.doesNotMatch(t, /En moyenne|par mois/);
  actif("st").maj = "2027-01-05"; E().actifs.push({ id: "v", classe: "voiture", nom: "Voiture", valeur: eu(3000), maj: "2027-04-18" }); const html = propres(Page.actualiser()), k = html.indexOf("Vu récemment"), lignes = (x) => (x.match(/class="ligne act/g) || []).length; assert.match(html.slice(0, k), /À revoir<\/h2><span>1 ligne</); assert.equal(lignes(html.slice(0, k)), 1); assert.match(html.slice(k), /^Vu récemment<\/h2><span>3 lignes</); assert.equal(lignes(html.slice(k)), 3, "le compte du mois, le livret, la voiture");
});
