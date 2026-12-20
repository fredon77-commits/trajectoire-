'use strict';
// Boutique test (bac à sable) : catalogue mono-produit, aperçus SVG synthétiques, commandes TEST.
// Aucune photo réelle, aucun paiement, aucune donnée client conservée au-delà du nom de l'animal.
const C = require('./config');
const { arrondi } = require('./budget');

const STYLES = Object.freeze({
  aquarelle: { nom: 'Aquarelle douce', fond: '#F6EBDD', encre: '#3E5C76', accent: '#E9A68B' },
  pop: { nom: 'Pop coloré', fond: '#FFD84D', encre: '#1D1D1F', accent: '#FF4F79' },
  trait: { nom: 'Trait minimal', fond: '#FAFAF7', encre: '#222222', accent: '#9BB8A0' },
});
const ANIMAUX = Object.freeze({ chat: 'Chat', chien: 'Chien', lapin: 'Lapin' });

function echapper(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function nettoyerNom(nom) {
  const n = String(nom || '').replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 20);
  return n;
}

function formeAnimal(animal, s) {
  const e = s.encre, a = s.accent;
  if (animal === 'chien') {
    return `<ellipse cx="150" cy="215" rx="70" ry="62" fill="${a}" opacity=".55"/>
      <ellipse cx="150" cy="170" rx="58" ry="54" fill="none" stroke="${e}" stroke-width="5"/>
      <path d="M96 140 q-28 30 -8 72 q18 -10 22 -44 z M204 140 q28 30 8 72 q-18 -10 -22 -44 z" fill="${e}"/>
      <circle cx="130" cy="165" r="6" fill="${e}"/><circle cx="170" cy="165" r="6" fill="${e}"/>
      <ellipse cx="150" cy="190" rx="12" ry="9" fill="${e}"/><path d="M150 199 v10 m-14 2 q14 10 28 0" stroke="${e}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  }
  if (animal === 'lapin') {
    return `<ellipse cx="150" cy="225" rx="66" ry="55" fill="${a}" opacity=".55"/>
      <ellipse cx="125" cy="95" rx="16" ry="52" fill="none" stroke="${e}" stroke-width="5"/><ellipse cx="175" cy="95" rx="16" ry="52" fill="none" stroke="${e}" stroke-width="5"/>
      <circle cx="150" cy="180" r="52" fill="none" stroke="${e}" stroke-width="5"/>
      <circle cx="132" cy="172" r="6" fill="${e}"/><circle cx="168" cy="172" r="6" fill="${e}"/>
      <path d="M144 192 l6 6 l6 -6 z" fill="${e}"/><path d="M150 198 q-8 10 -16 6 m16 -6 q8 10 16 6" stroke="${e}" stroke-width="3" fill="none"/>`;
  }
  return `<ellipse cx="150" cy="222" rx="70" ry="58" fill="${a}" opacity=".55"/>
    <path d="M100 150 l-6 -58 l40 32 z M200 150 l6 -58 l-40 32 z" fill="none" stroke="${e}" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="150" cy="170" r="56" fill="none" stroke="${e}" stroke-width="5"/>
    <ellipse cx="130" cy="165" rx="6" ry="9" fill="${e}"/><ellipse cx="170" cy="165" rx="6" ry="9" fill="${e}"/>
    <path d="M144 186 l6 6 l6 -6 z" fill="${e}"/>
    <path d="M96 182 h-26 M96 192 h-24 M204 182 h26 M204 192 h24" stroke="${e}" stroke-width="3" stroke-linecap="round"/>`;
}

/** Aperçu SVG synthétique (illustration générée par code, aucune image sous droits). */
function apercuSVG({ style = 'aquarelle', animal = 'chat', nom = '' } = {}) {
  const s = STYLES[style] || STYLES.aquarelle;
  const a = ANIMAUX[animal] ? animal : 'chat';
  const n = echapper(nettoyerNom(nom) || 'Votre animal');
  const deco = style === 'pop'
    ? `<circle cx="40" cy="40" r="22" fill="${s.accent}"/><circle cx="262" cy="330" r="30" fill="${s.accent}" opacity=".7"/>`
    : style === 'aquarelle'
      ? `<circle cx="70" cy="80" r="46" fill="${s.accent}" opacity=".18"/><circle cx="240" cy="300" r="60" fill="${s.encre}" opacity=".08"/>`
      : `<rect x="18" y="18" width="264" height="388" fill="none" stroke="${s.encre}" stroke-width="1.5"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 424" role="img" aria-label="Aperçu : portrait ${ANIMAUX[a]} style ${s.nom}, nom ${n}">
  <rect width="300" height="424" fill="${s.fond}"/>${deco}
  ${formeAnimal(a, s)}
  <text x="150" y="335" text-anchor="middle" font-family="Georgia, serif" font-size="34" fill="${s.encre}">${n}</text>
  <text x="150" y="362" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" letter-spacing="3" fill="${s.encre}" opacity=".7">${s.nom.toUpperCase()} · A4</text>
  <text x="150" y="410" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" fill="${s.encre}" opacity=".5">EXEMPLE — illustration synthétique</text>
</svg>`;
}

function calculerPanier({ quantite = 1 } = {}) {
  const q = Math.max(1, Math.min(5, Math.floor(Number(quantite) || 1)));
  const p = C.PRODUIT;
  const sousTotal = arrondi(p.prixPropose * q);
  const livraison = p.livraisonFacturee;
  return { quantite: q, prixUnitaire: p.prixPropose, sousTotal, livraison, total: arrondi(sousTotal + livraison), devise: 'EUR', prixStatut: 'proposition non validée' };
}

class Boutique {
  constructor() { this.commandes = []; this.evenements = []; this._n = 0; }

  evenement(type, { variante = 'standard', source = 'inconnue' } = {}) {
    const TYPES = ['visite_fiche', 'personnalisation', 'panier', 'paiement_test'];
    if (!TYPES.includes(type)) throw new Error('événement inconnu');
    const e = { type, variante, source: String(source || 'inconnue').slice(0, 30), env: 'TEST', ts: new Date().toISOString() };
    this.evenements.push(e);
    return e;
  }

  /** Commande de TEST : jamais un paiement, jamais une vente réelle. */
  commanderTest({ style, animal, nom, quantite = 1, variante = 'standard' }) {
    if (!STYLES[style]) throw new Error('style inconnu');
    if (!ANIMAUX[animal]) throw new Error('animal inconnu');
    const nomPropre = nettoyerNom(nom);
    if (!nomPropre) throw new Error('nom de l’animal requis');
    this._n += 1;
    const panier = calculerPanier({ quantite });
    const c = {
      numero: `TEST-${String(this._n).padStart(4, '0')}`, env: 'TEST', statut: 'test (non payée)', paye: false, verifie: false,
      style, animal, nom: nomPropre, variante, ...panier, ts: new Date().toISOString(),
    };
    this.commandes.push(c);
    this.evenement('paiement_test', { variante });
    return c;
  }

  /** Ventes réelles = commandes REEL payées ET vérifiées. Il n'en existe aucune dans ce prototype. */
  ventesReelles() { return this.commandes.filter((c) => c.env === 'REEL' && c.paye && c.verifie); }
  commandesTest() { return this.commandes.filter((c) => c.env === 'TEST'); }

  /** Contrôle fonctionnel du parcours, utilisé par la démo à J1 (le test navigateur mobile est test/mobile.e2e.js). */
  verifierParcours() {
    const erreurs = [];
    const svg = apercuSVG({ style: 'pop', animal: 'chien', nom: 'Biscuit' });
    if (!svg.includes('Biscuit')) erreurs.push('aperçu sans le nom');
    if (!apercuSVG({}).includes('Votre animal')) erreurs.push('exemple par défaut absent');
    if (apercuSVG({ nom: '<script>' }).includes('<script>')) erreurs.push('nom non échappé');
    const p = calculerPanier({ quantite: 1 });
    if (p.total !== arrondi(C.PRODUIT.prixPropose + C.PRODUIT.livraisonFacturee)) erreurs.push('total incohérent');
    if (!(p.livraison > 0)) erreurs.push('frais de livraison non affichés');
    return { ok: erreurs.length === 0, erreurs, panier: p };
  }
}

module.exports = { Boutique, STYLES, ANIMAUX, apercuSVG, calculerPanier, nettoyerNom };
