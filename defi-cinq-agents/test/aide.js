'use strict';
const { Bureau } = require('../src/bureau');
const { instantDuJour } = require('../src/temps');

/** Bureau à horloge contrôlée, gel programmé à J7 15 h. */
function bureauTest(opts = {}) {
  const h = { t: instantDuJour(1, 9) };
  const b = new Bureau({ horloge: () => h.t, ...opts });
  b.programmerGel(instantDuJour(7, 15));
  b.jour = 1; b.moment = 'matin';
  return { b, h };
}
const propBase = (extra = {}) => ({
  titre: 'Test', responsable: 'acquisition', hypothese: 'h', metrique: 'm', coutMax: 10, conditionArret: 'c', ...extra,
});
const campagne = (extra = {}) => propBase({
  type: 'campagne', budgetJour: 5, coutMax: 10, debut: instantDuJour(2, 0).toISOString(), fin: instantDuJour(3, 23, 59).toISOString(), ...extra,
});
module.exports = { bureauTest, propBase, campagne };
