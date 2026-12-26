// Les pannes trouvées par trois personnes simulées, quatre mois chacune, dans le parcours « Tout mon patrimoine ». Tout est inventé.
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

const Rapporte = await import("../app/js/calculs/rapporte.js"), { positions } = await import("../app/js/calculs/performance.js"), { ventesBiens } = await import("../app/js/calculs/effets.js"), { biensPayes } = await import("../app/js/calculs/loyers.js");
const vue = (i) => { nav.page = "actif"; nav.p = { v: i }; return nu(Fiche.actif()); }, page = () => { nav.page = "patrimoine"; return Page.patrimoine(); };

test("un crédit noté sans son taux : « intérêts compris » partout, et chaque mensualité le baisse en entier", () => {
  foyer("2027-05-20", [{ id: "k", classe: "credit-immo", nom: "Crédit maison", valeur: eu(159432), mensualite: eu(876), compris: true, maj: "2027-05-20" }, { id: "s", classe: "locatif", nom: "Studio", valeur: eu(200000), maj: "2027-05-20" }], { charges: [charge("cr", "Crédit maison", 876)] });
  assert.match(vue("k"), /Il reste à payer, intérêts compris/); assert.doesNotMatch(vue("k"), /un peu plus|au moins/); assert.match(nu(page()), /intérêts compris\. Tu possèdes donc un peu plus/);
  cocher("cr"); assert.equal(actif("k").valeur, eu(158556)); assert.equal(actif("k").compris, true); assert.match(vue("k"), /intérêts compris/);
  assert.equal(relireActif({ id: "v", classe: "voiture", nom: "Voiture", valeur: 1, compris: true }).compris, undefined, "réservé aux crédits");
});

test("les intérêts estimés comptent l'argent versé à partir de sa date", () => {
  foyer("2026-12-31", [{ id: "l", classe: "ldds", nom: "LDDS", valeur: eu(10000), depuis: "2020-01-01", ops: [{ id: "a", d: "2020-01-01", t: "achat", montant: eu(2050), initial: true }, { id: "b", d: "2026-10-12", t: "achat", montant: eu(7950) }], maj: "2026-12-31" }]);
  const P = positions(E(), { vue: "biens" }), p = P.find((x) => x.id === "l"), taux = Rapporte.tauxDe(p).taux, R = Rapporte.rapporte(P, 2026, JOUR());
  const S = (R.sources || [])[0];
  const juste = (eu(2050) + (eu(7950) * 81) / 365) * (taux / 100); assert.ok(Math.abs(S.estime - juste) < eu(2), `${S.estime / 100} € au lieu de ${juste / 100} €`); assert.ok(S.estime < (eu(10000) * taux) / 200, "bien moins que sur toute l’année");
});

test("un loyer reçu dans le mois va au bien loué, même si son loyer n'a jamais été noté", () => {
  const s = { id: "s", classe: "locatif", nom: "Studio de ville", valeur: eu(90000) }; assert.deepEqual(biensPayes({ nom: "Loyer perçu", montant: eu(420) }, [s]).map((x) => [x.a.id, x.montant]), [["s", eu(420)]]);
  assert.deepEqual(biensPayes({ nom: "Loyer perçu", montant: eu(420) }, [s, { ...s, id: "t", nom: "Garage", classe: "parking" }]), [], "deux biens possibles : rien au hasard"); assert.deepEqual(biensPayes({ nom: "Salaire", montant: eu(420) }, [s]), []);
});

test("la courbe garde les creux : une dépense du mois se voit le jour même", () => {
  const e = foyer("2027-05-20", [{ id: "la", classe: "livret-a", nom: "Livret A", valeur: eu(8000), maj: "2027-05-20" }], { charges: [charge("ta", "Travaux", 1000)], solde: eu(3000) }); e.parcours = "patrimoine"; Etat.maj(() => Etat.noterPatrimoine()); const der = () => { const x = E().histo.at(-1); return x.net + (x.comptes || 0) === net() || x.net === net(); }; assert.ok(der());
  cocher("ta"); assert.equal(net(), eu(10000)); assert.ok(der(), JSON.stringify(E().histo.at(-1))); assert.equal(E().histo.at(-1).d, "2027-05-20");
});

test("après une vente, l'écran et Pépite tiennent la même liste", () => {
  foyer("2027-05-20", [{ id: "t", classe: "terrain", nom: "Terrain", valeur: eu(130000), cout: eu(40000), depuis: "2015-01-01", maj: "2027-05-20" }, { id: "e", classe: "etf", nom: "ETF Monde", quantite: 10, prix: 600, prixAchat: 500, enveloppe: "pea", maj: "2027-05-20" }]);
  const s = geste({ type: "vente", actif: "t", montant: eu(130000), date: JOUR() }); geste({ type: "vente", actif: "e", quantite: 2, prix: 600, date: JOUR() }); const V = ventesBiens(E(), 2027); assert.equal(V.biens.length, 1); assert.equal(V.biens[0].montant, eu(130000)); assert.match(propres(V.biens[0].impot.note), /90 000 €/); assert.ok(s.lignes.length); assert.deepEqual(V.enveloppes.length, 1); assert.deepEqual(ventesBiens(E(), 2026), { biens: [], enveloppes: [] });
});

test("la liste : le nom d'une famille est dans le même bloc que sa ligne du haut, pour les deux colonnes", () => {
  foyer("2027-05-20", [{ id: "la", classe: "livret-a", nom: "Livret A", valeur: eu(5000), maj: "2027-05-20" }, { id: "te", classe: "terrain", nom: "Terre", valeur: eu(13000), maj: "2027-05-20" }, { id: "s", classe: "locatif", nom: "Studio", valeur: eu(90000), maj: "2027-05-20" }]); const html = page(), T = [...html.matchAll(/<div class="r-tete"[^>]*><p class="r-titre"><b>([^<]+)<\/b><b>.*?<\/p>(<button.*?<\/button>)<\/div>/gs)].map((x) => x[1]);
  assert.ok(T.includes("Immobilier"), T.join(", ")); assert.equal((html.match(/<div/g) || []).length, (html.match(/<\/div>/g) || []).length); assert.equal((html.match(/data-a="actif" data-v="(?:la|te|s)"/g) || []).length, 3); assert.doesNotMatch(html, /sans gain/);
});
