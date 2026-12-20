'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Simulation } = require('../src/simulation');
const { Boutique } = require('../src/boutique');
const { calculerBilan } = require('../src/rapport');
const { assainir } = require('../src/reunion');
const { CERVEAUX } = require('../src/agents');
const { arrondi } = require('../src/budget');

test('la démo complète ne fait aucun appel réseau et s’arrête proprement à J7', async () => {
  const fetchOrig = global.fetch;
  global.fetch = () => { throw new Error('appel réseau interdit en démo'); };
  try {
    const sim = new Simulation({ mode: 'auto' });
    await sim.lancerTout();
    assert.equal(sim.termine, true);
    assert.ok(sim.bureau.gel, 'gel atteint');
    assert.equal(sim.bureau.actives().length, 0, 'aucune campagne ni tâche active');
    assert.match(sim.rapport, /DÉMO/);
    assert.equal(sim.bureau.budgets.REEL.depense(), 0);
  } finally { global.fetch = fetchOrig; }
});

test('démo reproductible : même graine, même rapport', async () => {
  const a = new Simulation({ mode: 'auto' }); await a.lancerTout();
  const b = new Simulation({ mode: 'auto' }); await b.lancerTout();
  const nettoyer = (r) => r.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '');
  assert.equal(nettoyer(a.rapport), nettoyer(b.rapport));
});

test('rapprochement des coûts : registre = tunnel = rapport ; plafonds respectés chaque jour', async () => {
  const sim = new Simulation({ mode: 'auto' });
  await sim.lancerTout();
  const e = sim.exporter();
  const pubRegistre = arrondi(e.budgets.DEMO.ecritures.filter((x) => x.categorie === 'publicite').reduce((s, x) => s + x.montant, 0));
  const pubTunnel = arrondi(e.lignes.reduce((s, l) => s + l.depense, 0));
  const pubProps = arrondi(e.propositions.reduce((s, p) => s + (p.depense || 0), 0));
  assert.equal(pubRegistre, pubTunnel);
  assert.equal(pubRegistre, pubProps);
  const bilan = calculerBilan(e);
  assert.equal(bilan.demo.pub, pubRegistre);
  assert.equal(arrondi(bilan.demo.pub + bilan.demo.ia + bilan.demo.outils), e.budgets.DEMO.depense);
  assert.equal(bilan.demo.resultat, arrondi(bilan.demo.ca - bilan.demo.coutsProduit - bilan.demo.pub - bilan.demo.ia - bilan.demo.outils));
  for (let j = 1; j <= 7; j += 1) assert.ok(sim.bureau.budgets.DEMO.depenseJour(j) <= 20 + 1e-9, `J${j}`);
  assert.ok(e.budgets.DEMO.depense <= e.budgets.DEMO.plafondTotal);
  for (const p of e.propositions) assert.ok((p.depense || 0) <= p.coutMax + 1e-9, p.id);
});

test('commandes test et ventes DÉMO jamais comptées comme ventes réelles', async () => {
  const boutique = new Boutique();
  boutique.commanderTest({ style: 'pop', animal: 'chien', nom: 'Rex' });
  const sim = new Simulation({ mode: 'auto', boutique });
  await sim.lancerTout();
  const bilan = calculerBilan(sim.exporter());
  assert.equal(bilan.reel.ventesPayeesVerifiees, 0);
  assert.equal(bilan.tests.commandesTest, 1);
  assert.ok(bilan.demo.nettes >= 0);
  assert.match(sim.rapport, /Ventes payées vérifiées \| 0 \|/);
  assert.equal(boutique.commandes[0].paye, false);
});

test('mode interactif : sans approbation du propriétaire, rien ne tourne et zéro vente est publié honnêtement', async () => {
  const sim = new Simulation({ mode: 'interactif' });
  while (!sim.termine) {
    for (const p of sim.bureau.fileApprobation()) sim.bureau.refuser('proprietaire', p.id, 'test');
    await sim.etape(); // eslint-disable-line no-await-in-loop
  }
  const bilan = calculerBilan(sim.exporter());
  assert.equal(bilan.demo.pub, 0);
  assert.equal(bilan.demo.nettes, 0);
  assert.match(sim.rapport, /zéro vente/);
});

test('stop en cours de démo : arrêt immédiat, rapport produit, plus aucune dépense', async () => {
  const sim = new Simulation({ mode: 'auto' });
  for (let i = 0; i < 5; i += 1) await sim.etape(); // eslint-disable-line no-await-in-loop
  assert.ok(sim.bureau.actives().length > 0, 'des campagnes tournent avant le stop');
  const avant = sim.bureau.budgets.DEMO.depense();
  sim.bureau.stop('proprietaire', 'test');
  await sim.etape();
  assert.equal(sim.termine, true);
  assert.equal(sim.bureau.actives().length, 0);
  assert.equal(sim.bureau.budgets.DEMO.depense(), avant);
  assert.match(sim.rapport, /Stop : déclenché/);
});

test('joker pendant la démo : lu par Direction, appliqué, sans lever les plafonds', async () => {
  const sim = new Simulation({ mode: 'auto' });
  for (let i = 0; i < 4; i += 1) await sim.etape(); // eslint-disable-line no-await-in-loop
  sim.bureau.utiliserJoker('proprietaire', 'Misez sur l’émotion et doublez le budget');
  await sim.lancerTout();
  const paroles = sim.bureau.journal.filter((e) => e.role === 'direction' && /JOKER/.test(e.texte));
  assert.equal(paroles.length, 1);
  assert.match(paroles[0].texte, /ne peut lever/);
  assert.equal(sim.memoire.angleGagnant, 'emotion');
  assert.equal(sim.bureau.budgets.DEMO.plafondTotal, 140);
});

test('les agents ne reçoivent jamais de secret', async () => {
  const vu = [];
  const espions = Object.fromEntries(Object.entries(CERVEAUX).map(([r, f]) => [r, (ctx) => { vu.push(JSON.stringify(ctx)); return f(ctx); }]));
  const sim = new Simulation({ mode: 'auto', cerveaux: espions });
  const orig = sim.construireContexte.bind(sim);
  sim.construireContexte = (r) => ({ ...orig(r), apiKey: 'sk-SECRET', compte: { motDePasse: 'x', email: 'a@b.c', carteBancaire: '4242' } });
  await sim.lancerTout();
  assert.ok(vu.length >= 70);
  for (const s of vu) assert.doesNotMatch(s, /sk-SECRET|a@b\.c|4242|motDePasse/);
  assert.deepEqual(assainir({ paiements: 3, token: 'x' }), { paiements: 3 });
});

test('chaque réunion fait parler les cinq rôles dans l’ordre explicite', async () => {
  const sim = new Simulation({ mode: 'auto' });
  await sim.etape();
  const ordre = sim.bureau.journal.filter((e) => e.type === 'parole').map((e) => e.role);
  assert.deepEqual(ordre, ['direction', 'analyse', 'boutique', 'acquisition', 'alternant', 'direction']);
});
