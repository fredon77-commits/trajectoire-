'use strict';
// Version navigateur : mêmes modules, même API que src/server.js, sans serveur ni réseau.
const { Simulation } = require('./simulation');
const { Boutique, apercuSVG, calculerPanier, STYLES, ANIMAUX } = require('./boutique');
const { ROLES } = require('./bureau');
const { calculerBilan } = require('./rapport');
const C = require('./config');

const boutique = new Boutique();
let sim = new Simulation({ mode: 'interactif', boutique });

function etatBureau() {
  const e = sim.exporter();
  const bilan = calculerBilan(e);
  return {
    roles: ROLES, mode: sim.mode, termine: sim.termine, etape: sim.etapeCourante, index: sim.index, raisonFin: sim.raisonFin,
    tuiles: {
      reel: { pub: e.budgets.REEL.parCategorie.publicite || 0, restant: e.budgets.REEL.restant, ventesVerifiees: bilan.reel.ventesPayeesVerifiees, ia: e.budgets.REEL.parCategorie.ia || 0 },
      demo: { pub: bilan.demo.pub, restant: e.budgets.DEMO.restant, reserve: e.budgets.DEMO.reserve, plafond: e.budgets.DEMO.plafondTotal, ventes: bilan.demo.nettes, annulees: bilan.demo.annulees, ia: bilan.demo.ia, ca: bilan.demo.ca, resultat: bilan.demo.resultat },
      tests: { commandes: boutique.commandesTest().length, evenements: boutique.evenements.length },
      referenceEur: C.PLAFOND_REFERENCE_EUR, plafondJournalier: C.PLAFOND_JOURNALIER_PROPOSE_EUR,
    },
    journal: e.journal, propositions: e.propositions, file: e.propositions.filter((p) => p.etat === 'en file'),
    lignes: e.lignes, joker: e.joker, arret: e.arret, gel: e.gel, rapport: sim.rapport,
  };
}

async function traiter(methode, chemin, corps) {
  try {
    if (methode === 'GET' && chemin === '/api/produit') return [200, { produit: C.PRODUIT, styles: STYLES, animaux: ANIMAUX, panier: calculerPanier({}), env: 'TEST' }];
    if (methode === 'POST' && chemin === '/api/evenements') return [201, boutique.evenement(corps.type, { variante: corps.variante, source: corps.source })];
    if (methode === 'POST' && chemin === '/api/commandes') return [201, boutique.commanderTest(corps)];
    if (methode === 'GET' && chemin === '/api/bureau/etat') return [200, etatBureau()];
    if (methode !== 'POST') return [404, { erreur: 'introuvable' }];
    if (chemin === '/api/bureau/reinitialiser') { sim = new Simulation({ mode: corps.mode === 'auto' ? 'auto' : 'interactif', boutique }); return [200, etatBureau()]; }
    if (chemin === '/api/bureau/etape') { await sim.etape(); return [200, etatBureau()]; }
    if (chemin === '/api/bureau/lancer') { await sim.lancerTout(); return [200, etatBureau()]; }
    if (chemin === '/api/bureau/stop') { sim.bureau.stop('proprietaire', corps.motif || 'bouton stop'); await sim.etape(); return [200, etatBureau()]; }
    if (chemin === '/api/bureau/joker') { sim.bureau.utiliserJoker('proprietaire', corps.consigne); return [200, etatBureau()]; }
    const m = chemin.match(/^\/api\/bureau\/propositions\/(P-\d+)\/(approuver|refuser)$/);
    if (m) {
      if (m[2] === 'approuver') sim.bureau.approuver('proprietaire', m[1], { montant: corps.montant });
      else sim.bureau.refuser('proprietaire', m[1], corps.motif || 'refus du propriétaire');
      return [200, etatBureau()];
    }
    return [404, { erreur: 'introuvable' }];
  } catch (e) { return [400, { erreur: e.message }]; }
}

module.exports = { traiter, apercuSVG };
