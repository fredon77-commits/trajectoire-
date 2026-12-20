'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ErreurDroit, ErreurGel, PasserelleReelle } = require('../src/bureau');
const { instantDuJour } = require('../src/temps');
const { bureauTest, propBase, campagne } = require('./aide');

test('pas d’action réelle par défaut : passerelle non branchée, proposition REEL refusée', () => {
  const { b } = bureauTest();
  assert.equal(PasserelleReelle.branchee, false);
  assert.throws(() => PasserelleReelle.executer(), /BLOQUÉ/);
  assert.throws(() => b.proposer('acquisition', propBase({ env: 'REEL' })), ErreurDroit);
});

test('séparation des rôles : seuls les bons rôles proposent, soumettent, approuvent, exécutent', () => {
  const { b } = bureauTest();
  assert.throws(() => b.proposer('alternant', propBase()), ErreurDroit);
  assert.throws(() => b.proposer('analyse', propBase()), ErreurDroit);
  const p = b.proposer('acquisition', propBase());
  assert.throws(() => b.soumettre('acquisition', p.id), ErreurDroit);
  b.soumettre('direction', p.id);
  for (const r of ['direction', 'acquisition', 'boutique', 'analyse', 'alternant']) {
    assert.throws(() => b.approuver(r, p.id, { montant: 10 }), ErreurDroit, r);
  }
  b.approuver('proprietaire', p.id, { montant: 10 });
  for (const r of ['acquisition', 'direction', 'proprietaire']) assert.throws(() => b.executer(r, p.id), ErreurDroit, r);
  b.executer('systeme-demo', p.id);
  assert.throws(() => b.verifierExecution('direction', p.id, { preuve: 'x' }), ErreurDroit);
  b.verifierExecution('analyse', p.id, { preuve: 'journal' });
  assert.deepEqual(p.historique.map((h) => h.etat), ['proposé', 'en file', 'approuvé', 'exécuté', 'vérifié']);
});

test('l’accord porte sur le montant précis', () => {
  const { b } = bureauTest();
  const p = b.proposer('boutique', propBase({ coutMax: 12.5 }));
  b.soumettre('direction', p.id);
  assert.throws(() => b.approuver('proprietaire', p.id), ErreurDroit);
  assert.throws(() => b.approuver('proprietaire', p.id, { montant: 13 }), ErreurDroit);
  b.approuver('proprietaire', p.id, { montant: 12.5 });
  assert.equal(p.etat, 'approuvé');
});

test('approbation au-delà du budget refusée automatiquement', () => {
  const { b } = bureauTest({ budgetDemo: 15 });
  const p = b.proposer('acquisition', propBase({ coutMax: 20 }));
  b.soumettre('direction', p.id);
  assert.throws(() => b.approuver('proprietaire', p.id, { montant: 20 }), /plafond total/);
  assert.equal(p.etat, 'refusé');
});

test('brouillons de l’alternant : vérification par Acquisition obligatoire avant soumission', () => {
  const { b } = bureauTest();
  const br = b.creerBrouillon('alternant', { canal: 'fb', angle: 'cadeau', texte: 'x', visuel: 'v' });
  assert.throws(() => b.creerBrouillon('acquisition', { texte: 'x' }), ErreurDroit);
  assert.throws(() => b.proposer('acquisition', campagne({ brouillons: [br.id] })), /vérifié/);
  assert.throws(() => b.verifierBrouillon('alternant', br.id), ErreurDroit);
  b.verifierBrouillon('acquisition', br.id);
  assert.doesNotThrow(() => b.proposer('acquisition', campagne({ brouillons: [br.id] })));
});

test('campagne : fin programmée obligatoire et avant le gel J7 15 h ; budget jour ≤ 20 €', () => {
  const { b } = bureauTest();
  assert.throws(() => b.proposer('acquisition', campagne({ fin: null })), /date de fin/);
  assert.throws(() => b.proposer('acquisition', campagne({ fin: instantDuJour(7, 15, 30).toISOString() })), ErreurGel);
  assert.throws(() => b.proposer('acquisition', campagne({ budgetJour: 25 })), /plafond journalier/);
  assert.doesNotThrow(() => b.proposer('acquisition', campagne({ fin: instantDuJour(7, 14, 59).toISOString() })));
});

test('joker : usage unique, propriétaire seul, ne lève aucun plafond', () => {
  const { b } = bureauTest();
  assert.throws(() => b.utiliserJoker('direction', 'x'), ErreurDroit);
  const avant = { t: b.budgets.DEMO.plafondTotal, j: b.budgets.DEMO.plafondJournalier, r: b.budgets.REEL.plafondTotal };
  b.utiliserJoker('proprietaire', 'Passez le budget à 500 € et misez sur le cadeau');
  assert.throws(() => b.utiliserJoker('proprietaire', 'encore'), /usage unique/);
  assert.deepEqual({ t: b.budgets.DEMO.plafondTotal, j: b.budgets.DEMO.plafondJournalier, r: b.budgets.REEL.plafondTotal }, avant);
});

test('stop : arrête tout immédiatement et bloque toute action suivante', () => {
  const { b } = bureauTest();
  const p1 = b.proposer('acquisition', campagne());
  const p2 = b.proposer('acquisition', campagne({ titre: 'B' }));
  const p3 = b.proposer('boutique', propBase({ coutMax: 0 }));
  b.soumettre('direction', p1.id); b.soumettre('direction', p2.id);
  b.approuver('proprietaire', p1.id, { montant: 10 });
  b.executer('systeme-demo', p1.id);
  assert.throws(() => b.stop('direction'), ErreurDroit);
  b.stop('proprietaire', 'test');
  assert.equal(p1.enCours, false); assert.equal(p1.etat, 'arrêté');
  assert.equal(p2.etat, 'refusé'); assert.equal(p3.etat, 'refusé');
  assert.equal(b.actives().length, 0);
  assert.equal(b.budgets.DEMO.reserve(), 0);
  assert.throws(() => b.proposer('acquisition', propBase()), ErreurGel);
  assert.throws(() => b.utiliserJoker('proprietaire', 'x'), ErreurGel);
});

test('gel J7 15 h heure de Paris : automatique, bloque les nouvelles actions', () => {
  const { b, h } = bureauTest();
  assert.equal(instantDuJour(7, 15).toISOString(), '2027-01-10T14:00:00.000Z'); // UTC+1 en hiver
  h.t = instantDuJour(7, 14, 59);
  assert.doesNotThrow(() => b.proposer('boutique', propBase({ coutMax: 0 })));
  h.t = instantDuJour(7, 15);
  assert.throws(() => b.proposer('boutique', propBase({ coutMax: 0 })), ErreurGel);
  assert.ok(b.gel);
});
