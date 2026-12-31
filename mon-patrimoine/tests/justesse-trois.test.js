// Les faux calculs trouvés par le troisième tour de testeurs simulés, un par un. Tout est inventé.
import test, { after } from "node:test"; import assert from "node:assert/strict"; import { monde, E, M } from "./pepite-aide.js"; globalThis.scrollY ??= 0; globalThis.scrollTo ??= () => {};
const U = await import("../app/js/ui.js"), { positions } = await import("../app/js/calculs/performance.js"), { cocherLigne } = await import("../app/js/calculs/patrimoine.js"), { vendre, contexte } = await import("../app/js/calculs/net.js"), Fi = await import("../app/js/ecrans/fiscalite.js");
const J = "2026-12-28", e = (x) => Math.round(x * 100), nu = (x) => x.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]*>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim(), P = () => positions(E(), { vue: "biens" });
const poser = async (A, contrats = []) => { await monde("vide", "patrimoine"); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }]; E().fiscal = {}; E().contrats = contrats; E().actifs = A; U.nav.feuilles = []; };
const net = () => vendre(contexte(E(), { jour: J, positions: P() }), P());
after(() => { U.nav.feuilles = []; U.nav.pile = []; });

test("un versement du DCA monte le total versé du PEA : l’impôt ne bouge pas, et le décocher remet tout", async () => {
  await poser([{ id: "A", nom: "ETF Exemple", classe: "etf", enveloppe: "pea", plateforme: "Courtier Exemple", qui: "p1", quantite: 100, prix: 10000, maj: J, ops: [{ id: "a", t: "achat", d: "2022-01-10", q: 100, prix: 8000, montant: e(8000) }] }], [{ id: "c", enveloppe: "pea", plateforme: "Courtier Exemple", qui: "p1", ouverture: "2020-01-10", verse: e(8000) }]);
  const avant = net().impot; assert.ok(avant > 0); const l = { id: "l1", nom: "ETF Exemple", enveloppe: "pea", plateforme: "Courtier Exemple", qui: "p1", poche: "actions", montant: e(500), fait: false }; M().versements ??= []; let n = 0; const id = () => `n${n++}`;
  assert.equal(cocherLigne(E(), M(), l, { cible: "A", id, jour: J }).ok, true); assert.equal(E().contrats[0].verse, e(8500)); assert.equal(net().impot, avant);
  cocherLigne(E(), M(), l, { cible: "A", id, jour: J }); assert.equal(E().contrats[0].verse, e(8000)); assert.equal(net().impot, avant); assert.equal(l.contrat, undefined);
});
test("sans total noté, rien n’est inventé dans le contrat", async () => {
  await poser([{ id: "A", nom: "ETF Exemple", classe: "etf", enveloppe: "pea", plateforme: "Courtier Exemple", qui: "p1", quantite: 100, prix: 10000, maj: J, ops: [{ id: "a", t: "achat", d: "2022-01-10", q: 100, prix: 8000, montant: e(8000) }] }], [{ id: "c", enveloppe: "pea", plateforme: "Courtier Exemple", qui: "p1", ouverture: "2020-01-10" }]);
  const avant = net().impot, l = { id: "l1", nom: "ETF Exemple", enveloppe: "pea", plateforme: "Courtier Exemple", qui: "p1", poche: "actions", montant: e(500), fait: false }; M().versements ??= []; cocherLigne(E(), M(), l, { cible: "A", id: () => "n", jour: J }); assert.equal("verse" in E().contrats[0], false); assert.equal(net().impot, avant);
});
test("crypto : vendre le reste au-dessus de 305 € rend taxable aussi la vente déjà faite", async () => {
  const a = { id: "B", nom: "Bitcoin", classe: "bitcoin", enveloppe: "crypto", plateforme: "Plateforme Exemple", qui: "p1", quantite: 0.015, prix: e(60000), maj: "2026-12-28", suivi: [["2026-12-20", e(60000)], ["2026-12-28", e(60000)]], ops: [{ id: "a", t: "achat", d: "2026-02-01", q: 0.02, prix: e(45000), montant: e(900) }, { id: "v", t: "vente", d: "2026-12-20", q: 0.005, prix: e(60000), montant: e(300), contre: "euros" }] };
  await poser([a]); const r = net(), x = r.parts.find((y) => y.regime === "crypto"); assert.equal(x.gain, e(225)); assert.equal(x.avant, e(75)); assert.equal(x.impot, Math.round(e(300) * 0.314));
  U.nav.page = "fiscalite-pf"; U.nav.p = { v: P()[0].portefeuille }; const t = nu(Fi.fiscalitePf()); assert.match(t, /Tes gains déjà notés cette année comptés aussi : tu passerais au-dessus du seuil \+75 €/);
});
test("un DCA versé en septembre reste en septembre : octobre repart à verser, même sans rien noter dans le mois", async () => {
  const { avancerVide } = await import("../app/js/etat.js"), { moisVide } = await import("../app/js/calculs/budget.js"), l = (id, x = {}) => ({ id: `${id}-2026-09`, nom: `ETF ${id}`, enveloppe: "pea", plateforme: "Courtier Exemple", poche: "monde", montant: e(250), fait: true, actif: "A", actifs: true, ...x });
  const plan = { montant: e(500), valide: true, ecrit: true, pas: 3, lignes: [l("a"), l("b")] }, mois = (p, x = {}) => ({ mois: { "2026-09": { ...moisVide("2026-09"), plan: p, versements: [{ id: "a-2026-09", montant: e(250) }], ...x } }, courant: "2026-09" });
  const r = avancerVide(mois(plan), "2026-10"); assert.deepEqual(Object.keys(r.mois).sort(), ["2026-09", "2026-10"]); assert.equal(r.courant, "2026-10"); assert.ok(r.mois["2026-09"].plan.lignes.every((x) => x.fait));
  const o = r.mois["2026-10"]; assert.deepEqual(o.versements, []); assert.ok(o.plan.lignes.every((x) => !x.fait && x.id.endsWith("-2026-10") && x.montant === e(250))); assert.equal(o.plan.montant, e(500));
  const n = avancerVide(r, "2026-11"); assert.deepEqual(Object.keys(n.mois).sort(), ["2026-09", "2026-11"], "octobre, jamais versé, laisse sa place"); assert.ok(n.mois["2026-11"].plan.lignes.every((x) => !x.fait));
  const une = avancerVide(mois({ ...plan, rythme: "une" }), "2026-10"); assert.equal(une.mois["2026-10"].plan, null); const vide = avancerVide(mois(null, { versements: [] }), "2026-10"); assert.deepEqual(Object.keys(vide.mois), ["2026-10"]);
});
test("les virements proposés tiennent dans l’argent du compte ; le reste attend la paye", async () => {
  const { aVirer, moisVide, virer, soldesDuJour } = await import("../app/js/calculs/budget.js"), jour = new Date(2026, 8, 2, 12), L = (id, montant, x = {}) => ({ id, nom: id, icone: "receipt", montant, etat: "avenir", ...x });
  const m = { ...moisVide("2026-09"), genere: +new Date(2026, 8, 2, 9), dates: 1, comptes: [{ id: "com", personne: "c", nom: "Commun", solde: e(640), soldeLe: "2026-09-02" }, { id: "a", personne: "p1", nom: "Perso", solde: e(285), soldeLe: "2026-09-02" }, { id: "b", personne: "p2", nom: "Perso", solde: e(410), soldeLe: "2026-09-02" }],
    charges: [L("Loyer", e(780), { jour: 10, compte: "com" }), L("Crédit", e(585), { jour: 15, compte: "com" })], revenus: [L("Paye A", e(1930), { jour: 28, compte: "a", etat: null }), L("Paye B", e(1480), { jour: 12, compte: "b", etat: null })], depenses: [{ id: "co", nom: "Courses", icone: "cart", budget: e(996), compte: "com", ops: [] }] };
  const options = { personnes: [{ id: "c", nom: "Commun", commun: true }, { id: "p1", nom: "Alix" }, { id: "p2", nom: "Noa" }], jour }, V = aVirer(m, { jour, options }).liste, ici = V.filter((v) => !v.tard), total = V.reduce((t, v) => t + v.montant, 0);
  assert.equal(total, e(1721)); assert.ok(ici.length && V.some((v) => v.tard)); for (const v of ici) assert.ok(v.montant <= m.comptes.find((c) => c.id === v.de).solde, `${v.montant} de ${v.de}`);
  const apres = soldesDuJour(ici.reduce((x, v) => virer(x, v, `${v.de}x`), m), options); assert.ok(Object.values(apres).every((x) => x >= 0), JSON.stringify(apres));
});
test("dans le rouge : le site ne dit d’appeler quelqu’un que si une charge ne passe pas", async () => {
  const { quiManque, moisVide } = await import("../app/js/calculs/budget.js"), L = (id, montant, jour, x = {}) => ({ id, nom: id, icone: "receipt", montant, jour, etat: "avenir", compte: "k", ...x }), m = (solde, le, x) => ({ ...moisVide("2026-09"), genere: +new Date(2026, 8, 1), dates: 1, comptes: [{ id: "k", personne: "p1", nom: "Compte", solde, soldeLe: `2026-09-${String(le).padStart(2, "0")}` }], ...x });
  // 71,36 € sur le compte, Internet 29,99 € le 21 : la charge passe, ce sont les courses prévues qui manquent.
  assert.equal(quiManque(m(7136, 19, { charges: [L("Internet", 2999, 21)], depenses: [{ id: "c", nom: "Courses", icone: "cart", budget: 7075, compte: "k", ops: [] }] }), { jour: new Date(2026, 8, 19) }), null);
  // −35 €, transports le 3, loyer et paye le 5 : il manque 73 € pour les transports, pas pour le loyer.
  const x = quiManque({ ...m(-3500, 2, { charges: [L("Loyer", 48000, 7), L("Transports", 3800, 3)], revenus: [L("Salaire", 142000, 7, { etat: null })] }) }, { jour: new Date(2026, 8, 2) }); assert.equal(x.c.nom, "Transports"); assert.equal(x.manque, 7300); assert.equal(x.revenu.nom, "Salaire");
});
test("un loyer du jour même : le site demande s’il est déjà parti, et n’en retire jamais deux fois", async () => {
  await monde("vide", "budget"); const { mois } = await import("../app/js/ecrans/mois.js"), Et = await import("../app/js/etat.js"), m = M(); E().personnes = [{ id: "p1", nom: "Alix", couleur: 1 }];
  Object.assign(m, { genere: Date.now(), dates: 1, comptes: [{ id: "k", personne: "p1", nom: "Compte", solde: e(846), soldeLe: J }], charges: [{ id: "l", nom: "Loyer", icone: "house", montant: e(480), jour: 26, compte: "k", etat: "avenir" }], depenses: [{ id: "c", nom: "Courses", icone: "cart", budget: e(200), compte: "k", ops: [] }], revenus: [], etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 } }); U.nav.page = "mois";
  let t = nu(mois()); assert.match(t, /« Loyer », 480 € : déjà parti de ton compte \? Le 26 tombait un week-end : la banque le passe le lundi\. Tes 846 € le comptent déjà \?/); U.faire("charge-partie", { v: "l" }, { animate() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }); assert.equal(Et.bilanDe(M()).finApres, e(646)); assert.doesNotMatch(nu(mois()), /déjà parti de ton compte/);
  M().charges[0] = { id: "l", nom: "Loyer", icone: "house", montant: e(480), jour: 26, compte: "k", etat: "avenir" }; U.faire("charge-reste", { v: "l" }); assert.equal(Et.bilanDe(M()).finApres, e(166)); t = nu(mois()); assert.doesNotMatch(t, /déjà parti de ton compte/); assert.equal(M().charges[0].main, undefined, "demain, la date la cochera toute seule");
});
test("la baguette : un bien loué garde son loyer et ses charges par mois", async () => {
  const { lireReponse } = await import("../app/js/calculs/reponse-ia.js"), { formatDirect } = await import("../app/js/calculs/demande-ia.js");
  assert.match(formatDirect("patrimoine"), /nom=Studio loué \| type=Appartement ou maison en location .*loyer=450 \| charges=80/); assert.doesNotMatch(formatDirect("budget"), /Studio loué/);
  const R = lireReponse("MON CAP\nPLACEMENT | nom=Studio Exemple | type=Appartement ou maison en location | valeur=90000 | loyer_mensuel=450 | charges_mensuelles=80\nFIN"); assert.equal(R.lignes[0].v.loyer, 45000); assert.equal(R.lignes[0].v.frais, 8000);
});
