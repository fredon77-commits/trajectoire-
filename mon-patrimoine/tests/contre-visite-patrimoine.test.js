// Ce que la contre-visite du patrimoine a trouvé (essai « n » de l'armée, 26/12/2026). Chiffres inventés.
import test from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
const { monde, E, propres } = await import("./pepite-aide.js"), { faire, nav, bulleVue, taire } = await import("../app/js/ui.js"), { demanderPlan, oublier } = await import("../app/js/services/cerveau.js"), { ACTIONS } = await import("../app/js/pepite/actions.js"), { simuler } = await import("../app/js/calculs/effets.js"), { positions } = await import("../app/js/calculs/performance.js");
await import("../app/js/ecrans/patrimoine.js"); const { ouvrirNeuf, actif: fiche } = await import("../app/js/ecrans/actif.js"), nu = (x) => propres(x).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), vue = () => nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || "", dite = () => nu(vue());
const champ = (i, v, d = {}) => faire(i, d, { value: v, closest: () => ({ classList: { toggle() {} }, querySelector: () => ({ animate() {} }) }), animate() {} }), JOUR = new Date().toISOString().slice(0, 10);
const partir = (actifs) => { monde("vide", "patrimoine"); nav.feuilles = []; nav.pile = []; nav.page = "patrimoine"; nav.p = {}; taire(); E().actifs = actifs; };
const plan = async (x, monde2 = "riche", parcours = "patrimoine", plus = []) => { monde(monde2, parcours); E().actifs?.push(...plus); oublier(); return demanderPlan(x, {}); }, noms = (p) => p.actions.map((a) => [a.nom, a.args.montant]);
const MAISON = [{ id: "h", classe: "residence", nom: "Maison", valeur: 23000000 }, { id: "k", classe: "credit-immo", nom: "Crédit immobilier", valeur: 9100000, mensualite: 74500, taux: 1.6, maj: "2026-12-01" }];

test("deux opérations dans la même phrase : chaque somme va avec son nom", async () => {
  for (const x of ["j'ai fait 92 de courses et mis 200 sur mon livret A", "92 de courses et 200 sur mon livret A", "j'ai mis 200 sur mon livret A et fait 92 de courses"]) { const p = await plan(x); assert.equal(p.question, null, x); assert.deepEqual(noms(p).sort((a, b) => a[1] - b[1]), [["depense-noter", 9200], ["actif-mouvement", 20000]], x); assert.ok(!p.reste, x); }
  const q = await plan("j'ai payé 30 de pharmacie puis viré 50 sur mon livret A"); assert.match(propres(q.question.texte), /^30 € pour « Pharmacie »/); for (const c of q.question.choix) assert.ok(c.suite.some((a) => a.nom === "actif-mouvement" && a.args.montant === 5000), c.texte);
  const b = await plan("j'ai 0,025 bitcoin acheté 1500 euros et 4000 sur mon livret A"), dit = JSON.stringify(b.actions); assert.ok(dit.includes("150000") && dit.includes("400000"), dit); assert.equal(b.actions.length, 2);
  const e = await plan("j'ai fait 92 de courses et mis 200 sur mon livret A", "simple", "epargne"); assert.equal(e.actions.length, 2);
});
test("une phrase à deux sommes qui ne se coupe pas : une chose à la fois, jamais une somme sur le mauvais nom", async () => {
  const p = await plan("j'ai payé 60 et 40 de courses et mis 100 sur mon livret A"); assert.equal(p.actions.length, 0); assert.match(p.reponse.texte, /une par une/); assert.equal(p.exemples.length, 2);
  for (const x of ["est-ce que je mets 200 sur mon livret A et 90 de courses ?", "si je mets 200 sur mon livret A et 90 de courses", "mon frère a mis 200 sur son livret A et fait 92 de courses"]) { const y = await plan(x); assert.ok(!y.actions.some((a) => ["actif-mettre", "actif-mouvement"].includes(a.nom)), x); }
});
test("un versement du plan dit à Pépite est compris en entier", async () => { const p = await plan("j'ai mis 100 sur mon livret A"); assert.equal(p.actions[0].nom, "versement-cocher"); assert.equal(p.reste, ""); });
test("« qu'est-ce que je possède » : le total et la liste, la même réponse pour toutes les façons de le dire", async () => {
  for (const x of ["qu'est-ce que je possède ?", "je possède quoi", "c'est quoi que j'ai", "montre moi ce que j'ai", "j'ai quoi comme argent", "liste ce que j'ai"]) { const p = await plan(x, "riche", "patrimoine", MAISON); assert.match(propres(p.reponse?.texte), /^En tout, tu possèdes vraiment 150 858 €, crédits retirés :\n- Maison : 230 000 €[^]*Crédit immobilier : −91 000 €/, x); }
  assert.match(propres((await plan("quelle part j'ai en crypto ?")).reponse.texte), /^« Bitcoin » : 3 000 €, soit/); assert.deepEqual((await plan("je possède quoi", "simple", "budget")).actions.map((a) => a.nom), ["lire"]);
});
test("« j'ai remboursé 745 de crédit maison » est la mensualité, pas une question sur les indemnités", async () => {
  for (const x of ["j'ai remboursé 745 de crédit maison", "745 sur mon crédit maison", "j’ai remboursé 745 sur mon crédit"]) { const p = await plan(x, "riche", "patrimoine", MAISON); assert.deepEqual([p.actions[0]?.nom, p.actions[0]?.args.id, p.actions[0]?.args.montant], ["actif-mouvement", "k", 74500], x); assert.match(propres(ACTIONS["actif-mouvement"].preparer(p.actions[0].args, E()).phrase), /745 € remboursés/); }
  assert.deepEqual((await plan("j'ai remboursé 745 de crédit maison")).actions.map((a) => [a.nom, a.args.liste, a.args.montant]), [["ligne-mettre", "charges", 74500]]);
});
test("une somme en plus sur un crédit peut venir d'un livret, sans que rien soit choisi d'avance", () => {
  const F = { ...structuredClone(E()), actifs: [...MAISON, { id: "l", classe: "livret-a", nom: "Livret A", valeur: 900000, maj: JOUR }, { id: "c", classe: "compte-courant", nom: "Compte courant", valeur: 300000, maj: JOUR }], mois: {} };
  const s = simuler(F, { type: "credit", actif: "k", montant: 200000, anticipe: true }); assert.deepEqual(s.manque, ["argent"]); assert.deepEqual(s.argents.map((a) => a.nom), ["Compte courant", "Livret A"]);
  const t = simuler(F, { type: "credit", actif: "k", montant: 200000, anticipe: true, argent: "l" }); assert.ok(t.ok); const G = structuredClone(F); t.appliquer(G); assert.equal(G.actifs.find((a) => a.id === "l").valeur, 700000); assert.equal(G.actifs.find((a) => a.id === "k").valeur, 8900000);
  assert.deepEqual(simuler(F, { type: "credit", actif: "k", montant: 74500 }).argents.map((a) => a.nom), ["Compte courant"], "la mensualité part du compte");
});
test("un double compte possible : deux boutons qui disent ce qu'ils font", () => {
  const neuf = () => { partir([{ id: "g", classe: "bitcoin", nom: "Bitcoin", valeur: 100000, maj: JOUR }]); ouvrirNeuf({ classe: "bitcoin", nom: "Bitcoin" }); champ("ac-valeur", "300"); faire("ac-ok", {}, {}); };
  neuf(); assert.match(dite(), /Déjà compté \?.*Tu as déjà « Bitcoin », 1 000 €.*Non, c’est en plus : l’ajouter.*Déjà compté : ne pas l’ajouter/); assert.doesNotMatch(dite(), /Oui, c’est bien ça/);
  faire("confirmer-non", {}); assert.equal(E().actifs.length, 1); assert.equal(vue(), ""); neuf(); faire("confirmer-oui", {}); assert.equal(E().actifs.length, 2);
});
test("le prix d'une crypto : toute la ligne ou un entier, et un doute s'il ne va pas avec le prix d'achat", () => {
  const poser = () => { partir([{ id: "b", classe: "bitcoin", nom: "Bitcoin", quantite: 0.02, prix: null, prixAchat: 6000000, depuis: "2025-02-01", ops: [{ id: "1", d: "2025-02-01", t: "achat", q: 0.02, prix: 6000000 }] }]); faire("actif-prix", { v: "b" }); }, un = () => E().actifs[0].prix;
  poser(); assert.match(dite(), /Ce que vaut toute ta ligne .*Ou le prix d’un entier .*Tu as 0,02/); champ("prix-t", "1400"); faire("prix-ok", {}, {}); assert.equal(Math.round(un()), 7000000); assert.equal(positions(E(), { vue: "biens" })[0].valeur, 140000);
  poser(); champ("prix-x", "1400"); faire("prix-ok", {}, {}); assert.match(dite(), /Bitcoin vaudrait 1 400 € l’unité, et tu l’as payé 60 000 €\. Toute ta ligne vaudrait 28 €/); assert.equal(un(), null, "rien n'est noté sans un oui");
});
test("après une vente, la fiche et la liste disent le même gain : celui des parts gardées, comme chez le courtier", async () => {
  partir([{ id: "e", classe: "etf", nom: "ETF Monde", enveloppe: "cto", quantite: 6, prix: 12000, prixAchat: 10000, depuis: "2025-02-01", maj: JOUR, ops: [{ id: "1", d: "2025-02-01", t: "achat", q: 10, prix: 10000 }, { id: "2", d: "2026-03-01", t: "vente", q: 4, prix: 11000 }] }]);
  const p = positions(E())[0]; assert.deepEqual([p.total, p.latent], [16000, 12000]); nav.page = "actif"; nav.p = { v: "e" }; const f = nu(fiche()); assert.match(f, /\+120 € \(\+20 %\) ton gain si tu vendais tout/); assert.match(f, /Gain déjà encaissé \+40 €/); assert.match(f, /Gain en tout \+160 €/);
  const { ligneActif } = await import("../app/js/ecrans/periodes.js"), l = nu(ligneActif(p, "achat")); assert.match(l, /\+40 € déjà encaissés/); assert.match(l, /\+120 € \(\+20 %\)/);
});
test("supprimer une maison rappelle que son crédit reste noté", () => { partir(structuredClone(MAISON)); faire("actif-suppr", { v: "h" }); assert.match(dite(), /Son crédit « Crédit immobilier », 91 000 €, reste noté dans ta liste/); });
test("un compte à terme n'a pas d'intérêts devinés", async () => { const { rapporte } = await import("../app/js/calculs/rapporte.js"); partir([{ id: "t", classe: "compte-a-terme", nom: "Compte à terme", valeur: 1000000, depuis: "2026-01-01", maj: JOUR, ops: [{ id: "1", d: "2026-01-01", t: "achat", montant: 1000000 }, { id: "2", d: "2026-04-01", t: "revenu", montant: 6000 }] }]); const r = rapporte(positions(E(), { vue: "biens" }), 2026, "2026-12-20"); assert.ok(!(r.sources || []).some((s) => s.estime > 6000), JSON.stringify(r.sources)); });
