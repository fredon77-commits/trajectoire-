'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Boutique, apercuSVG, calculerPanier } = require('../src/boutique');
const { creerServeur } = require('../src/server');

test('aperçu : exemple par défaut, nom échappé, style appliqué', () => {
  assert.match(apercuSVG({}), /Votre animal/);
  assert.doesNotMatch(apercuSVG({ nom: '<img onerror=x>' }), /<img/);
  assert.match(apercuSVG({ style: 'pop', nom: 'Rex' }), /POP COLORÉ/);
});

test('panier : prix et livraison affichés, total cohérent', () => {
  const p = calculerPanier({ quantite: 2 });
  assert.equal(p.sousTotal, 58);
  assert.equal(p.livraison, 4.9);
  assert.equal(p.total, 62.9);
  assert.equal(p.prixStatut, 'proposition non validée');
});

test('commande TEST : jamais payée, jamais une vente réelle', () => {
  const b = new Boutique();
  const c = b.commanderTest({ style: 'trait', animal: 'lapin', nom: 'Neige' });
  assert.match(c.numero, /^TEST-/);
  assert.equal(c.paye, false);
  assert.equal(b.ventesReelles().length, 0);
  assert.throws(() => b.commanderTest({ style: 'trait', animal: 'lapin', nom: '' }), /nom/);
});

test('serveur : bureau privé protégé par clé, boutique publique', async () => {
  const { serveur, cle } = creerServeur({ cle: 'cle-test' });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${serveur.address().port}`;
  try {
    assert.equal((await fetch(`${base}/boutique`)).status, 200);
    assert.equal((await fetch(`${base}/bureau`)).status, 403);
    assert.equal((await fetch(`${base}/api/bureau/etat`)).status, 403);
    assert.equal((await fetch(`${base}/bureau?cle=mauvaise`, { redirect: 'manual' })).status, 403);
    const r = await fetch(`${base}/api/bureau/etat`, { headers: { 'x-bureau-cle': cle } });
    assert.equal(r.status, 200);
    const d = await r.json();
    assert.equal(d.tuiles.reel.ventesVerifiees, 0);
    assert.equal(d.tuiles.reel.restant, 0);
  } finally { serveur.close(); }
});
