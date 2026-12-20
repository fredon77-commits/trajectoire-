'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Budget, ErreurBudget } = require('../src/budget');
const C = require('../src/config');

test('plafond global : une dépense au-delà du total est refusée, réservations déduites', () => {
  const b = new Budget({ env: 'DEMO', plafondTotal: 50, plafondJournalier: 20 });
  b.reserver('A', 30);
  assert.equal(b.restant(), 20);
  assert.throws(() => b.reserver('B', 25), ErreurBudget);
  b.enregistrer({ categorie: 'publicite', montant: 15, jour: 1, ref: 'A' });
  assert.equal(b.depense(), 15);
  assert.equal(b.reserve(), 15);
  assert.equal(b.restant(), 20);
});

test('plafond journalier : 20 € max par jour toutes dépenses incluses', () => {
  const b = new Budget({ env: 'DEMO', plafondTotal: 140, plafondJournalier: 20 });
  b.enregistrer({ categorie: 'publicite', montant: 18, jour: 2 });
  b.enregistrer({ categorie: 'ia', montant: 1.5, jour: 2 });
  assert.throws(() => b.enregistrer({ categorie: 'publicite', montant: 1, jour: 2 }), /journalier/);
  assert.doesNotThrow(() => b.enregistrer({ categorie: 'publicite', montant: 1, jour: 3 }));
  assert.equal(b.disponibleJour(2), 0.5);
});

test('budget réel par défaut = 0 € : toute dépense réelle est refusée', () => {
  assert.equal(C.BUDGET_REEL_EUR, 0);
  const r = new Budget({ env: 'REEL', plafondTotal: C.BUDGET_REEL_EUR, plafondJournalier: 20 });
  assert.throws(() => r.enregistrer({ categorie: 'publicite', montant: 0.01, jour: 1 }), ErreurBudget);
  assert.throws(() => r.reserver('X', 1), ErreurBudget);
});

test('les plafonds sont non modifiables', () => {
  const b = new Budget({ env: 'DEMO', plafondTotal: 140, plafondJournalier: 20 });
  assert.throws(() => { 'use strict'; b.plafondTotal = 1000; });
  assert.equal(b.plafondTotal, 140);
});

test('le plafond de référence 500 € n’est pas un budget', () => {
  assert.equal(C.PLAFOND_REFERENCE_EUR, 500);
  assert.ok(C.BUDGET_DEMO_EUR <= C.PLAFOND_REFERENCE_EUR);
  assert.equal(C.MODE, 'demo');
});
