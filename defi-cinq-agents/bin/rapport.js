#!/usr/bin/env node
'use strict';
// Régénère le rapport à partir du dernier état exporté (var/etat-demo.json).
const fs = require('fs');
const path = require('path');
const { genererRapport } = require('../src/rapport');

const racine = path.join(__dirname, '..');
const fichier = process.argv[2] || path.join(racine, 'var', 'etat-demo.json');
if (!fs.existsSync(fichier)) { console.error(`Aucun état trouvé (${fichier}). Lancez d’abord : npm run demo`); process.exit(1); }
const rapport = genererRapport(JSON.parse(fs.readFileSync(fichier, 'utf8')));
fs.writeFileSync(path.join(racine, 'rapports', 'rapport-demo.md'), rapport);
console.log(rapport);
