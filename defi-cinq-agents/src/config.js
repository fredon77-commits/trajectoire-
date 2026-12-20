'use strict';
// Paramètres du défi. Rien ici n'autorise une dépense : le budget réel vaut 0 €.
module.exports = Object.freeze({
  MODE: 'demo',                       // 'demo' uniquement : aucune passerelle réelle n'est branchée
  PLAFOND_REFERENCE_EUR: 500,         // plafond de référence (vidéo), PAS une autorisation de dépenser
  BUDGET_REEL_EUR: 0,                 // budget réel par défaut
  PLAFOND_JOURNALIER_PROPOSE_EUR: 20, // plafond journalier initial proposé, toutes dépenses incluses
  BUDGET_DEMO_EUR: 140,               // enveloppe FICTIVE de la démo (7 × 20 €), jamais additionnée au réel
  DUREE_JOURS: 7,
  FUSEAU: 'Europe/Paris',
  DEBUT_DEMO: '2027-01-04',           // lundi J1 (dates virtuelles de la simulation)
  HEURE_MATIN: 9,
  HEURE_SOIR: 18,
  GEL_J7_HEURE: 15,                   // J7, 15 h heure de Paris : gel de toute nouvelle action
  GRAINE_DEMO: 20270104,
  TAUX_USD_EUR: 0.92,                 // conversion d'estimation des frais IA (DÉMO)
  PRODUIT: Object.freeze({
    nom: 'Portrait de mon animal',
    format: 'Affiche A4 non encadrée',
    prixPropose: 29.0,                // proposition de Boutique, NON validée
    livraisonFacturee: 4.9,           // hypothèse, à valider
    coutProduitHypothese: 9.0,        // hypothèse : aucun imprimeur vérifié
    coutLivraisonHypothese: 4.5,      // hypothèse : aucun transporteur vérifié
  }),
  MODELES: Object.freeze({
    brouillon: 'claude-haiku-5-5',    // rôles qui écrivent des brouillons
    decision: 'claude-opus-5-5',      // Direction et Analyse
  }),
});
