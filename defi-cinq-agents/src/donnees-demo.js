'use strict';
// Données FICTIVES et reproductibles (graine fixe). Tout ce qui sort d'ici porte env: 'DEMO'.
function mulberry32(graine) {
  let a = graine >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Paramètres du « monde » simulé : les agents ne les connaissent pas, ils ne voient que le tunnel.
const MONDE = Object.freeze({
  cpm: [6.5, 8.5],                 // € pour 1000 impressions
  ctr: { emotion: 0.011, cadeau: 0.015 },
  tauxPerso: { standard: 0.30, prerempli: 0.52 },
  tauxPanier: { standard: 0.07, prerempli: 0.19 }, // paniers / personnalisations
  tauxPaiement: 0.55,              // paiements / paniers
  visitesInconnues: [0, 4],
  probaAnnulation: 0.2,
});

function tirage(rng, n, taux) {
  // binomiale exacte pour de petits volumes : reste honnête sur le bruit des faibles effectifs
  let k = 0;
  for (let i = 0; i < n; i += 1) if (rng() < taux) k += 1;
  return k;
}

/**
 * Génère le tunnel d'une journée.
 * @param campagnes [{ id, angle, depense }] dépenses réellement enregistrées dans le registre DÉMO
 */
function genererJournee({ graine, jour, campagnes, variante }) {
  const rng = mulberry32(graine * 31 + jour * 7919);
  const lignes = [];
  const v = variante === 'prerempli' ? 'prerempli' : 'standard';
  const etape = (source, angle, depense, impressions, visites) => {
    const personnalisations = tirage(rng, visites, MONDE.tauxPerso[v]);
    const paniers = tirage(rng, personnalisations, MONDE.tauxPanier[v]);
    const paiements = tirage(rng, paniers, MONDE.tauxPaiement);
    const annulations = tirage(rng, paiements, MONDE.probaAnnulation);
    lignes.push({ env: 'DEMO', jour, source, angle, variante: v, depense, impressions, visites, personnalisations, paniers, paiements, annulations });
  };
  for (const c of campagnes) {
    const cpm = MONDE.cpm[0] + rng() * (MONDE.cpm[1] - MONDE.cpm[0]);
    const impressions = Math.round((c.depense / cpm) * 1000);
    const ctr = (MONDE.ctr[c.angle] || 0.01) * (0.85 + 0.3 * rng());
    etape(c.id, c.angle, c.depense, impressions, tirage(rng, impressions, ctr));
  }
  const [a, b] = MONDE.visitesInconnues;
  etape('source inconnue', null, 0, 0, a + Math.floor(rng() * (b - a + 1)));
  return lignes;
}

function totaliser(lignes) {
  const t = { depense: 0, impressions: 0, visites: 0, personnalisations: 0, paniers: 0, paiements: 0, annulations: 0 };
  for (const l of lignes) for (const k of Object.keys(t)) t[k] += l[k];
  t.depense = Math.round(t.depense * 100) / 100;
  return t;
}

module.exports = { mulberry32, genererJournee, totaliser, MONDE };
