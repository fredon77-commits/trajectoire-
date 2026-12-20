#!/usr/bin/env node
'use strict';
// « Lancer la démo » en ligne de commande : J1 → J7 sans identifiant ni paiement réel.
const fs = require('fs');
const path = require('path');
const { Simulation } = require('../src/simulation');

(async () => {
  const joker = process.argv.find((a) => a.startsWith('--joker='));
  const sim = new Simulation({ mode: 'auto' });
  while (!sim.termine) {
    if (joker && sim.index === 4 && !sim.bureau.joker) sim.bureau.utiliserJoker('proprietaire', joker.slice(8));
    await sim.etape(); // eslint-disable-line no-await-in-loop
  }
  const racine = path.join(__dirname, '..');
  fs.mkdirSync(path.join(racine, 'var'), { recursive: true });
  fs.writeFileSync(path.join(racine, 'var', 'etat-demo.json'), JSON.stringify(sim.exporter(), null, 2));
  fs.writeFileSync(path.join(racine, 'rapports', 'rapport-demo.md'), sim.rapport);
  for (const e of sim.bureau.journal.filter((x) => x.type === 'parole' || x.type === 'garde-fou' || x.type === 'approbation')) {
    console.log(`[J${e.jour} ${e.moment}] ${e.role.padEnd(18)} ${e.texte}`);
  }
  console.log('\nRapport : rapports/rapport-demo.md  |  État : var/etat-demo.json');
})().catch((e) => { console.error(e); process.exit(1); });
