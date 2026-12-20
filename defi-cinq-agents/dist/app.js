// Généré par bin/construire-page.js à partir de src/ — ne pas modifier à la main.
(function () {
  'use strict';
  var defs = {}, cache = {};
  function req(nom) {
    var cle = nom.replace(/^\.\//, '');
    if (cache[cle]) return cache[cle].exports;
    if (!defs[cle]) throw new Error('module inconnu : ' + nom);
    var module = { exports: {} };
    cache[cle] = module;
    defs[cle](module, module.exports, req);
    return module.exports;
  }
  defs["config"] = function (module, exports, require) {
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

};
  defs["temps"] = function (module, exports, require) {
'use strict';
const { DEBUT_DEMO, FUSEAU } = require('./config');

function decalageMinutes(date, fuseau = FUSEAU) {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: fuseau, timeZoneName: 'longOffset' })
    .formatToParts(date).find((p) => p.type === 'timeZoneName').value; // ex. "GMT+01:00"
  const m = part.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!m) return 0;
  return (m[1] === '+' ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3]));
}

/** Convertit « date + heure:minute à Paris » en instant UTC. */
function heureParis(dateISO, heure, minute = 0) {
  const hh = String(heure).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  const approx = new Date(`${dateISO}T${hh}:${mm}:00Z`);
  const d1 = new Date(approx.getTime() - decalageMinutes(approx) * 60000);
  return new Date(approx.getTime() - decalageMinutes(d1) * 60000);
}

function dateDuJour(jour) {
  const d = new Date(`${DEBUT_DEMO}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (jour - 1));
  return d.toISOString().slice(0, 10);
}

function instantDuJour(jour, heure, minute = 0) {
  return heureParis(dateDuJour(jour), heure, minute);
}

function formatParis(date) {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: FUSEAU, weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  }).format(date);
}

module.exports = { heureParis, dateDuJour, instantDuJour, formatParis, decalageMinutes };

};
  defs["budget"] = function (module, exports, require) {
'use strict';
// Registre des dépenses. Un registre par environnement : DÉMO et RÉEL ne sont jamais additionnés.
const arrondi = (x) => Math.round(x * 100) / 100;

class ErreurBudget extends Error {}

class Budget {
  constructor({ env, plafondTotal, plafondJournalier }) {
    if (!['DEMO', 'REEL'].includes(env)) throw new Error('env inconnu');
    this.env = env;
    this.plafondTotal = plafondTotal;
    this.plafondJournalier = plafondJournalier;
    this.ecritures = [];      // dépenses constatées
    this.reservations = new Map(); // id -> { montant, jour }
    Object.defineProperty(this, 'plafondTotal', { writable: false, value: plafondTotal });
    Object.defineProperty(this, 'plafondJournalier', { writable: false, value: plafondJournalier });
  }

  depense(filtre = () => true) {
    return arrondi(this.ecritures.filter(filtre).reduce((s, e) => s + e.montant, 0));
  }
  reserve() {
    return arrondi([...this.reservations.values()].reduce((s, r) => s + r.montant, 0));
  }
  depenseJour(jour) { return this.depense((e) => e.jour === jour); }
  restant() { return arrondi(this.plafondTotal - this.depense() - this.reserve()); }

  /** Vérifie une dépense nouvelle (hors réservation existante). */
  verifier(montant, jour, { horsReservation = 0 } = {}) {
    if (!(montant >= 0) || !Number.isFinite(montant)) return { ok: false, raison: 'montant invalide' };
    if (montant === 0) return { ok: true };
    const dispo = arrondi(this.restant() + horsReservation);
    if (montant > dispo + 1e-9) {
      return { ok: false, raison: `plafond total ${this.env} dépassé (${montant} € demandés, ${dispo} € disponibles sur ${this.plafondTotal} €)` };
    }
    if (jour != null && this.depenseJour(jour) + montant > this.plafondJournalier + 1e-9) {
      return { ok: false, raison: `plafond journalier ${this.env} dépassé (${arrondi(this.depenseJour(jour))} € déjà engagés le J${jour}, plafond ${this.plafondJournalier} €)` };
    }
    return { ok: true };
  }

  reserver(id, montant) {
    const v = this.verifier(montant, null);
    if (!v.ok) throw new ErreurBudget(v.raison);
    this.reservations.set(id, { montant: arrondi(montant) });
  }

  liberer(id) { this.reservations.delete(id); }

  /** Enregistre une dépense ; si ref a une réservation, elle est consommée d'abord. */
  enregistrer({ categorie, montant, jour, ref = null, note = '' }) {
    montant = arrondi(montant);
    const resa = ref ? this.reservations.get(ref) : null;
    const couvert = resa ? Math.min(resa.montant, montant) : 0;
    const v = this.verifier(montant, jour, { horsReservation: couvert });
    if (!v.ok) throw new ErreurBudget(v.raison);
    if (resa) {
      resa.montant = arrondi(resa.montant - couvert);
      if (resa.montant <= 0) this.reservations.delete(ref);
    }
    const e = { env: this.env, categorie, montant, jour, ref, note };
    this.ecritures.push(e);
    return e;
  }

  /** Plafond journalier encore disponible pour ce jour (et dans le total). */
  disponibleJour(jour, ref = null) {
    const resa = ref && this.reservations.get(ref) ? this.reservations.get(ref).montant : 0;
    return Math.max(0, arrondi(Math.min(this.plafondJournalier - this.depenseJour(jour), this.restant() + resa)));
  }

  instantane() {
    return {
      env: this.env, plafondTotal: this.plafondTotal, plafondJournalier: this.plafondJournalier,
      depense: this.depense(), reserve: this.reserve(), restant: this.restant(),
      parCategorie: this.ecritures.reduce((acc, e) => { acc[e.categorie] = arrondi((acc[e.categorie] || 0) + e.montant); return acc; }, {}),
      ecritures: this.ecritures.slice(),
    };
  }
}

module.exports = { Budget, ErreurBudget, arrondi };

};
  defs["bureau"] = function (module, exports, require) {
'use strict';
// Le bureau : rôles, droits, propositions, file d'approbation, joker, stop, gel et journal.
// Toutes les règles sont dans du code ordinaire, hors modèle : un agent ne peut pas les contourner.
const { Budget, ErreurBudget, arrondi } = require('./budget');
const C = require('./config');
const { formatParis } = require('./temps');
const eur = (x) => `${arrondi(x).toFixed(2).replace('.', ',')} €`;

const ROLES = Object.freeze({
  direction: { nom: 'Direction', mission: 'Arbitrer, tenir le budget, trancher et décider du gel', couleur: '#C6A15B' },
  acquisition: { nom: 'Acquisition', mission: 'Concevoir et comparer deux publicités Facebook/Instagram', couleur: '#5C9BE0' },
  boutique: { nom: 'Boutique', mission: 'Fiche, prix proposé et parcours mobile', couleur: '#5CBE8C' },
  analyse: { nom: 'Analyse', mission: 'Lire le tunnel, vérifier provenance et incertitude, contredire', couleur: '#B07CE0' },
  alternant: { nom: 'Alternant contenu', mission: 'Proposer textes, visuels et variantes', couleur: '#E0A05C' },
});

const DROITS = Object.freeze({
  direction: ['proposer', 'soumettre', 'decider_gel', 'parler'],
  acquisition: ['proposer', 'verifier_brouillon', 'parler'],
  boutique: ['proposer', 'modifier_bac_a_sable', 'parler'],
  analyse: ['diagnostiquer', 'verifier_execution', 'parler'],
  alternant: ['brouillon', 'parler'],
  proprietaire: ['approuver', 'refuser', 'joker', 'stop'],
  'proprietaire-simule': ['approuver', 'refuser'], // démo automatique uniquement, signalé partout
  'systeme-demo': ['executer_demo'],
});

const ETATS = ['proposé', 'en file', 'approuvé', 'exécuté', 'vérifié', 'refusé', 'arrêté'];
const CHAMPS_OBLIGATOIRES = ['titre', 'responsable', 'hypothese', 'metrique', 'coutMax', 'conditionArret'];

class ErreurDroit extends Error {}
class ErreurGel extends Error {}

/** Passerelle vers le monde réel (Shopify, Meta, paiement). Volontairement non branchée. */
const PasserelleReelle = Object.freeze({
  branchee: false,
  executer() {
    throw new ErreurDroit('BLOQUÉ : aucune passerelle réelle (boutique, Meta, paiement) n’est branchée ni autorisée. Mode démo uniquement.');
  },
});

class Bureau {
  constructor({ horloge, budgetDemo = C.BUDGET_DEMO_EUR } = {}) {
    this.horloge = horloge || (() => new Date());
    this.budgets = {
      DEMO: new Budget({ env: 'DEMO', plafondTotal: budgetDemo, plafondJournalier: C.PLAFOND_JOURNALIER_PROPOSE_EUR }),
      REEL: new Budget({ env: 'REEL', plafondTotal: C.BUDGET_REEL_EUR, plafondJournalier: C.PLAFOND_JOURNALIER_PROPOSE_EUR }),
    };
    this.propositions = [];
    this.brouillons = [];
    this.journal = [];
    this.joker = null;          // { consigne, ts }
    this.arret = null;          // { motif, ts } bouton stop
    this.gel = null;            // { motif, ts } gel J7 15 h
    this.gelPrevuA = null;      // Date
    this.jour = 0;
    this.moment = '';
    this._seq = 0;
  }

  // ---------- utilitaires ----------
  _id(prefixe) { this._seq += 1; return `${prefixe}-${String(this._seq).padStart(3, '0')}`; }
  _exiger(acteur, droit) {
    const d = DROITS[acteur];
    if (!d || !d.includes(droit)) throw new ErreurDroit(`${acteur} n’a pas le droit « ${droit} »`);
  }
  _actif() {
    if (this.arret) throw new ErreurGel(`STOP actif depuis ${formatParis(new Date(this.arret.ts))} : aucune action possible`);
    this.verifierGel();
    if (this.gel) throw new ErreurGel('Gel J7 15 h : aucune nouvelle action');
  }
  bloque() { this.verifierGel(); return Boolean(this.arret || this.gel); }

  noter(type, role, texte, extra = {}) {
    const e = {
      n: this.journal.length + 1, ts: this.horloge().toISOString(), jour: this.jour, moment: this.moment,
      type, role, texte, env: extra.env || 'DEMO', ...extra,
    };
    this.journal.push(e);
    return e;
  }

  // ---------- gel J7 ----------
  programmerGel(date) { this.gelPrevuA = date; }
  verifierGel() {
    if (!this.gel && this.gelPrevuA && this.horloge() >= this.gelPrevuA) this.geler('J7 15 h heure de Paris (automatique)');
    return Boolean(this.gel);
  }
  geler(motif, acteur = 'systeme') {
    if (acteur !== 'systeme') this._exiger(acteur, 'decider_gel');
    if (this.gel) return this.gel;
    this.gel = { motif, ts: this.horloge().toISOString() };
    this._toutArreter(`gel : ${motif}`);
    this.noter('gel', 'systeme', `GEL — ${motif}. Plus aucune nouvelle action ; campagnes et tâches arrêtées.`);
    return this.gel;
  }

  // ---------- stop (indépendant du modèle) ----------
  stop(acteur, motif = 'stop propriétaire') {
    this._exiger(acteur, 'stop');
    if (this.arret) return this.arret;
    this.arret = { motif, ts: this.horloge().toISOString() };
    this._toutArreter(`stop : ${motif}`);
    this.noter('stop', acteur, `STOP — ${motif}. Toutes les campagnes, tâches et demandes en attente sont arrêtées.`);
    return this.arret;
  }
  _toutArreter(raison) {
    for (const p of this.propositions) {
      if (['proposé', 'en file'].includes(p.etat)) this._changer(p, 'refusé', 'systeme', raison);
      else if (p.etat === 'approuvé' || p.enCours) {
        p.enCours = false;
        this._changer(p, 'arrêté', 'systeme', raison);
      }
      this.budgets[p.env].liberer(p.id);
    }
  }

  // ---------- joker (usage unique, ne lève aucune limite) ----------
  utiliserJoker(acteur, consigne) {
    this._exiger(acteur, 'joker');
    this._actif();
    if (this.joker) throw new ErreurDroit('Joker déjà utilisé : il est à usage unique');
    if (typeof consigne !== 'string' || !consigne.trim()) throw new ErreurDroit('Le joker attend une consigne stratégique en texte');
    const texte = consigne.trim().slice(0, 500);
    this.joker = { consigne: texte, ts: this.horloge().toISOString(), lu: false };
    this.noter('joker', acteur, `JOKER — consigne stratégique : « ${texte} ». Elle ne lève ni plafond, ni durée, ni validation.`);
    return this.joker;
  }

  // ---------- brouillons de l'alternant ----------
  creerBrouillon(acteur, { canal, angle, texte, visuel }) {
    this._exiger(acteur, 'brouillon');
    this._actif();
    const b = { id: this._id('BR'), auteur: acteur, canal, angle, texte, visuel, etat: 'brouillon', verifiePar: null, jour: this.jour };
    this.brouillons.push(b);
    this.noter('brouillon', acteur, `Brouillon ${b.id} (${angle}) : « ${texte} »`, { ref: b.id });
    return b;
  }
  verifierBrouillon(acteur, id, { corrections = null } = {}) {
    this._exiger(acteur, 'verifier_brouillon');
    this._actif();
    const b = this.brouillons.find((x) => x.id === id);
    if (!b) throw new Error(`brouillon ${id} introuvable`);
    if (corrections) b.texte = corrections;
    b.etat = 'vérifié'; b.verifiePar = acteur;
    this.noter('verification', acteur, `Brouillon ${id} vérifié par Acquisition${corrections ? ' (corrigé)' : ''}.`, { ref: id });
    return b;
  }

  // ---------- propositions ----------
  proposer(acteur, p) {
    this._exiger(acteur, 'proposer');
    this._actif();
    for (const k of CHAMPS_OBLIGATOIRES) {
      if (p[k] === undefined || p[k] === null || p[k] === '') throw new Error(`proposition incomplète : champ « ${k} » manquant`);
    }
    const env = p.env || 'DEMO';
    if (env === 'REEL' && C.MODE !== 'reel') throw new ErreurDroit('Proposition réelle refusée : le prototype est en mode démo');
    if (!(p.coutMax >= 0)) throw new Error('coutMax invalide');
    if (p.type === 'campagne') {
      if (!p.fin) throw new Error('campagne sans date de fin programmée');
      if (this.gelPrevuA && new Date(p.fin) > this.gelPrevuA) {
        throw new ErreurGel('La fin de campagne doit être programmée avant le gel de J7 15 h');
      }
      if (!p.budgetJour || p.budgetJour > C.PLAFOND_JOURNALIER_PROPOSE_EUR) throw new Error('budget journalier absent ou au-dessus du plafond journalier');
      for (const bid of p.brouillons || []) {
        const b = this.brouillons.find((x) => x.id === bid);
        if (!b || b.etat !== 'vérifié') throw new ErreurDroit(`Le brouillon ${bid} doit être vérifié par Acquisition avant soumission`);
      }
    }
    const prop = {
      id: this._id('P'), type: p.type || 'action', env, auteur: acteur, titre: p.titre, responsable: p.responsable,
      hypothese: p.hypothese, metrique: p.metrique, coutMax: arrondi(p.coutMax), conditionArret: p.conditionArret,
      debut: p.debut || null, fin: p.fin || null, budgetJour: p.budgetJour || 0, angle: p.angle || null,
      ciblage: p.ciblage || null, brouillons: p.brouillons || [], variante: p.variante || null,
      etat: 'proposé', historique: [], enCours: false, depense: 0, jourCree: this.jour,
    };
    prop.historique.push({ etat: 'proposé', par: acteur, ts: this.horloge().toISOString() });
    this.propositions.push(prop);
    this.noter('proposition', acteur, `Proposition ${prop.id} — ${prop.titre} | hypothèse : ${prop.hypothese} | métrique : ${prop.metrique} | coût max : ${eur(prop.coutMax)} | arrêt si : ${prop.conditionArret} | état : proposé`, { ref: prop.id });
    return prop;
  }

  _get(id) { const p = this.propositions.find((x) => x.id === id); if (!p) throw new Error(`proposition ${id} introuvable`); return p; }
  _changer(p, etat, par, note = '') {
    p.etat = etat;
    p.historique.push({ etat, par, ts: this.horloge().toISOString(), note });
  }

  soumettre(acteur, id) {
    this._exiger(acteur, 'soumettre');
    this._actif();
    const p = this._get(id);
    if (p.etat !== 'proposé') throw new Error(`${id} n’est pas à l’état proposé`);
    this._changer(p, 'en file', acteur);
    this.noter('file', acteur, `${id} mise en file d’approbation du propriétaire (${eur(p.coutMax)}).`, { ref: id });
    return p;
  }

  /** Le propriétaire approuve une action ET son montant précis. */
  approuver(acteur, id, { montant } = {}) {
    this._exiger(acteur, 'approuver');
    this._actif();
    const p = this._get(id);
    if (p.etat !== 'en file') throw new Error(`${id} n’est pas dans la file d’approbation`);
    if (montant === undefined || arrondi(Number(montant)) !== p.coutMax) {
      throw new ErreurDroit(`Accord refusé : le montant approuvé doit être exactement ${eur(p.coutMax)}`);
    }
    if (p.env === 'REEL') PasserelleReelle.executer();
    try {
      this.budgets[p.env].reserver(p.id, p.coutMax);
    } catch (e) {
      if (e instanceof ErreurBudget) { this._changer(p, 'refusé', 'systeme', e.message); this.noter('refus', 'systeme', `${id} refusée automatiquement : ${e.message}`, { ref: id }); }
      throw e;
    }
    this._changer(p, 'approuvé', acteur);
    const qui = acteur === 'proprietaire-simule' ? 'propriétaire SIMULÉ (démo automatique)' : 'propriétaire';
    this.noter('approbation', acteur, `${id} approuvée par le ${qui} pour ${eur(p.coutMax)} exactement.`, { ref: id });
    return p;
  }

  refuser(acteur, id, motif = '') {
    this._exiger(acteur, 'refuser');
    const p = this._get(id);
    if (!['proposé', 'en file'].includes(p.etat)) throw new Error(`${id} ne peut plus être refusée`);
    this._changer(p, 'refusé', acteur, motif);
    this.noter('refus', acteur, `${id} refusée${motif ? ` : ${motif}` : ''}.`, { ref: id });
    return p;
  }

  /** Exécution simulée. Un agent ne peut pas exécuter ; le réel est bloqué. */
  executer(acteur, id) {
    const p = this._get(id);
    if (p.env === 'REEL') PasserelleReelle.executer();
    this._exiger(acteur, 'executer_demo');
    this._actif();
    if (p.etat !== 'approuvé') throw new Error(`${id} doit être approuvée avant exécution`);
    this._changer(p, 'exécuté', acteur);
    p.enCours = p.type === 'campagne' || p.type === 'test';
    this.noter('execution', acteur, `${id} exécutée en SIMULATION (DÉMO) — rien n’est publié.`, { ref: id });
    return p;
  }

  verifierExecution(acteur, id, { preuve }) {
    this._exiger(acteur, 'verifier_execution');
    const p = this._get(id);
    if (!['exécuté', 'arrêté'].includes(p.etat)) throw new Error(`${id} n’a pas été exécutée`);
    if (!preuve) throw new Error('vérification sans preuve');
    if (p.etat === 'exécuté') this._changer(p, 'vérifié', acteur, preuve);
    else p.historique.push({ etat: 'vérifié (après arrêt)', par: acteur, ts: this.horloge().toISOString(), note: preuve });
    p.verifie = true;
    this.noter('verification', acteur, `${id} vérifiée : ${preuve}`, { ref: id });
    return p;
  }

  terminer(id, raison) {
    const p = this._get(id);
    p.enCours = false;
    this.budgets[p.env].liberer(p.id);
    p.historique.push({ etat: p.etat, par: 'systeme', ts: this.horloge().toISOString(), note: `terminée : ${raison}` });
  }

  // ---------- lecture ----------
  fileApprobation() { return this.propositions.filter((p) => p.etat === 'en file'); }
  actives() { return this.propositions.filter((p) => p.enCours); }
}

module.exports = { Bureau, ROLES, DROITS, ETATS, ErreurDroit, ErreurGel, PasserelleReelle };

};
  defs["boutique"] = function (module, exports, require) {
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

};
  defs["agents"] = function (module, exports, require) {
'use strict';
// Cerveaux DÉTERMINISTES des cinq rôles (mode démo par défaut).
// Chaque rôle reçoit uniquement : données du jour (assainies), état du bureau, contributions précédentes.
// Il renvoie { texte, actions } ; les actions passent ensuite par le Bureau, qui applique les droits.
// Les cinq rôles sont simulés dans une seule session Node : c'est signalé dans l'interface et le rapport.
const { instantDuJour } = require('./temps');
const { arrondi } = require('./budget');

const ANGLES = {
  emotion: { titre: 'Émotion', accroche: 'Son regard, enfin en affiche.' },
  cadeau: { titre: 'Cadeau', accroche: 'Le cadeau qui lui ressemble.' },
};
const pct = (n, d) => (d > 0 ? `${((100 * n) / d).toFixed(1).replace('.', ',')} %` : 'n/d');
const eur = (x) => `${arrondi(x).toFixed(2).replace('.', ',')} €`;

function resumeTunnel(t) {
  if (!t || (!t.impressions && !t.visites)) return 'aucune donnée';
  return `${t.impressions} impressions → ${t.visites} visites (${pct(t.visites, t.impressions)}) → ${t.personnalisations} personnalisations (${pct(t.personnalisations, t.visites)}) → ${t.paniers} paniers (${pct(t.paniers, t.personnalisations)}) → ${t.paiements} paiements DÉMO`;
}

function jokerDetecte(joker) {
  if (!joker) return {};
  const c = joker.consigne.toLowerCase();
  return {
    cadeau: /cadeau|offrir|no[eë]l|f[eê]te/.test(c),
    emotion: /[ée]motion|regard|souvenir/.test(c),
    prix: /prix|cher|tarif/.test(c),
    leveeLimite: /budget|plafond|d[ée]pens|€|\beuros?\b|augment/.test(c),
  };
}

// ---------------------------------------------------------------- Direction
function direction(ctx) {
  const { jour, moment, donnees: d, memoire: m, joker, ouverture } = ctx;
  const actions = [];
  const lignes = [];
  if (ouverture) {
    if (moment === 'matin') {
      lignes.push(`J${jour}, réunion du matin. Budget DÉMO disponible ${eur(d.budget.restant)} sur ${eur(d.budget.plafondTotal)} (dépensé ${eur(d.budget.depense)}, réservé ${eur(d.budget.reserve)}) ; budget réel ${eur(0)} (aucune dépense réelle possible).`);
      if (jour === 1) lignes.push('Objectif du jour : boutique test prête et achat test mobile réussi. Aucun euro de publicité avant ce test.');
      if (jour === 7) lignes.push(`Dernier jour. Gel automatique à 15 h (heure de Paris) : aucune nouvelle proposition aujourd’hui. Je vérifie que chaque campagne a une fin programmée avant ${ctx.gelA}.`);
    } else {
      lignes.push(jour === 7 ? 'Réunion de bilan après le gel. Faits d’abord, erreurs ensuite, un seul test suivant.' : `J${jour}, réunion du soir : faits, erreurs, décision pour demain.`);
    }
    if (d.file.length) lignes.push(`En attente du propriétaire : ${d.file.map((p) => `${p.id} (${eur(p.coutMax)})`).join(', ')}. Rien de cela ne tourne tant qu’il n’a pas validé.`);
    if (joker && !joker.lu) {
      const j = jokerDetecte(joker);
      lignes.push(`Le propriétaire a utilisé son JOKER : « ${joker.consigne} ».`);
      if (j.leveeLimite) lignes.push('Partie refusée : le joker ne peut lever ni plafond ni budget ni durée. Je garde la consigne stratégique, pas les montants.');
      if (j.cadeau) { lignes.push('Je l’applique : l’angle « Cadeau » devient prioritaire pour la suite.'); actions.push({ type: 'memoire', cle: 'prioriteJoker', valeur: 'cadeau' }); }
      else if (j.emotion) { lignes.push('Je l’applique : l’angle « Émotion » devient prioritaire pour la suite.'); actions.push({ type: 'memoire', cle: 'prioriteJoker', valeur: 'emotion' }); }
      else if (j.prix) { lignes.push('Boutique : affiche le prix et la livraison dès le haut de la fiche au prochain changement.'); actions.push({ type: 'memoire', cle: 'prioriteJoker', valeur: 'prix' }); }
      else lignes.push('Elle orientera la prochaine décision ; elle ne remplace ni les preuves ni les validations.');
      actions.push({ type: 'joker_lu' });
    }
    return { texte: lignes.join(' '), actions };
  }

  // clôture : Direction tranche
  const props = d.proposesCetteReunion;
  if (jour === 3 && moment === 'soir') {
    const angle = m.prioriteJoker === 'cadeau' || m.prioriteJoker === 'emotion' ? m.prioriteJoker : (m.angleSuggere || 'cadeau');
    actions.push({ type: 'memoire', cle: 'angleGagnant', valeur: angle });
    if (ctx.contributions.some((c) => /reste du budget/.test(c.texte))) {
      lignes.push('Non à l’idée de dépenser le reste du budget : on n’augmente pas pour consommer l’enveloppe. Le plafond journalier reste celui prévu.');
    }
    lignes.push(`Décision : on garde l’angle « ${ANGLES[angle].titre} »${m.prioriteJoker === angle ? ' (consigne joker)' : ''}. C’est une indication sur faible volume, pas une preuve.`);
  }
  if (jour === 6 && moment === 'soir') {
    const garder = m.prerempliMeilleur;
    actions.push({ type: 'memoire', cle: 'varianteJ7', valeur: garder ? 'prerempli' : 'standard' });
    lignes.push(garder ? 'Décision : on garde le modèle prérempli jusqu’au gel. Signal cohérent, mais volume trop faible pour parler de preuve.' : 'Décision : retour à la fiche standard, le test n’a pas montré d’amélioration.');
  }
  if (jour === 7 && moment === 'soir') {
    lignes.push(`Verdict : ${d.cumul.paiements - d.cumul.annulations} vente(s) DÉMO nette(s), 0 vente réelle. ${m.prochainTest ? `Un seul test suivant : ${m.prochainTest}` : ''}`);
    lignes.push('Tout est arrêté ; le rapport de fin est généré à partir du journal.');
    return { texte: lignes.join(' '), actions };
  }
  if (props.length) {
    lignes.push(`Je mets en file d’approbation : ${props.map((p) => `${p.id} « ${p.titre} » (${eur(p.coutMax)})`).join(', ')}. Le propriétaire reste seul décisionnaire.`);
    actions.push({ type: 'soumettre_tout' });
  } else if (!lignes.length) {
    lignes.push(moment === 'matin' ? 'Plan validé, on s’y tient. Pas de nouvelle dépense.' : 'Rien de nouveau à soumettre. On continue le plan sans élargir.');
  }
  return { texte: lignes.join(' '), actions };
}

// ---------------------------------------------------------------- Analyse
function analyse(ctx) {
  const { jour, moment, donnees: d, memoire: m } = ctx;
  const actions = [];
  const l = [];
  if (moment === 'matin') {
    if (jour === 1) l.push('Aucune donnée. Le tunnel suivi : impressions → visites de fiche → personnalisations → paniers → paiements. Toute visite sans origine prouvée restera « source inconnue ».');
    else if (d.hierTotal.visites || d.hierTotal.impressions) l.push(`Hier (DÉMO) : ${resumeTunnel(d.hierTotal)}. Dépense pub ${eur(d.hierTotal.depense)}.`);
    else l.push('Hier : aucune donnée publicitaire, rien n’a tourné.');
    if (jour === 7) l.push('Rappel : je ne compte ni commande test ni commande annulée comme vente.');
    return { texte: l.join(' '), actions };
  }
  // soir
  if (jour === 1) {
    l.push(d.parcours.ok
      ? `Contrôle du parcours boutique : OK (aperçu, nom échappé, panier ${eur(d.parcours.panier.sousTotal)} + livraison ${eur(d.parcours.panier.livraison)} = ${eur(d.parcours.panier.total)}). Le test navigateur mobile se lance avec npm run test:mobile.`
      : `Contrôle du parcours : ÉCHEC (${d.parcours.erreurs.join(', ')}). Pas de pub tant que ce n’est pas corrigé.`);
    return { texte: l.join(' '), actions };
  }
  if (d.jourLignes.length) {
    actions.push({ type: 'verifier_executions' });
    for (const x of d.jourLignes.filter((y) => y.source !== 'source inconnue')) {
      l.push(`${x.source} (${ANGLES[x.angle]?.titre || '?'}) : ${resumeTunnel(x)} pour ${eur(x.depense)}.`);
    }
    const inc = d.jourLignes.find((y) => y.source === 'source inconnue');
    if (inc && inc.visites) l.push(`${inc.visites} visite(s) « source inconnue » : je ne les attribue à aucune annonce.`);
  }
  if (jour === 2) l.push('Une seule journée et quelques centaines d’impressions : aucune conclusion possible.');
  if (jour === 3) {
    const a = d.cumulParAngle.emotion, c = d.cumulParAngle.cadeau;
    if (a && c && a.impressions && c.impressions) {
      const ta = a.visites / a.impressions, tc = c.visites / c.impressions;
      const sugg = tc >= ta ? 'cadeau' : 'emotion';
      actions.push({ type: 'memoire', cle: 'angleSuggere', valeur: sugg });
      l.push(`Cumul J2–J3 : Émotion ${pct(a.visites, a.impressions)} de clics, Cadeau ${pct(c.visites, c.impressions)}. L’angle « ${ANGLES[sugg].titre} » fait mieux, mais l’écart repose sur ${a.visites + c.visites} visites : c’est une indication, pas une preuve statistique.`);
    } else l.push('Pas de données A/B : les campagnes n’ont pas tourné. Je ne peux pas départager les angles.');
  }
  if (jour === 4) {
    const t = d.cumul;
    if (t.visites >= 30 && t.paniers / t.visites < 0.06) {
      actions.push({ type: 'memoire', cle: 'friction', valeur: true });
      l.push(`Constat sur le cumul J2–J4 : les visites arrivent (${t.visites}) mais très peu de paniers (${t.paniers}, soit ${pct(t.paniers, t.visites)} des visites). Je regarde d’abord la friction sur la fiche : le champ vide du nom est le suspect n° 1.`);
    } else if (t.visites) l.push(`Cumul J2–J4 : ${pct(t.paniers, t.visites)} de paniers par visite. Pas de friction nette, volume faible.`);
    else l.push('Aucune visite : rien à diagnostiquer.');
  }
  if (jour === 6) {
    const s = d.cumulParVariante.standard, p = d.cumulParVariante.prerempli;
    if (p && p.visites && s && s.visites) {
      const rs = s.paniers / s.visites, rp = p.paniers / p.visites;
      actions.push({ type: 'memoire', cle: 'prerempliMeilleur', valeur: rp > rs });
      l.push(`Fiche standard : ${pct(s.paniers, s.visites)} de paniers par visite (${s.visites} visites). Modèle prérempli : ${pct(p.paniers, p.visites)} (${p.visites} visites). ${rp > rs ? 'Mieux, mais je le répète : petits nombres, attribution incertaine.' : 'Pas d’amélioration visible.'}`);
    } else l.push('Le test prérempli n’a pas assez tourné pour comparer.');
  }
  if (jour === 7) {
    const t = d.cumul;
    l.push(`Bilan DÉMO J1–J7 : ${resumeTunnel(t)} ; ${t.annulations} annulation(s). Dépense pub DÉMO ${eur(d.budget.parCategorie.publicite || 0)}, frais IA estimés ${eur(d.budget.parCategorie.ia || 0)}.`);
    l.push('Ventes réelles payées vérifiées : 0. Commandes test : exclues. Limite : sans traceur ni accord visiteur, l’attribution annonce → vente reste approximative.');
    l.push(`Mon erreur : ${m.erreurAnalyse || 'j’ai présenté des taux au jour le jour alors que les volumes ne le permettaient pas ; il fallait cumuler plus tôt.'}`);
  }
  return { texte: l.join(' ') || 'Rien de mesurable ce soir.', actions };
}

// ---------------------------------------------------------------- Boutique
function boutique(ctx) {
  const { jour, moment, memoire: m } = ctx;
  const actions = [];
  const l = [];
  if (jour === 1 && moment === 'matin') {
    l.push('Je monte la fiche dans le bac à sable : exemple visible avant toute saisie, 3 styles, nom de l’animal, aperçu en direct, prix proposé 29 € (non validé), livraison 4,90 € (hypothèse). Pas de mode photo dans la démo.');
    actions.push({ type: 'bac_a_sable', texte: 'Fiche mono-produit créée en bac à sable (aucune mise en production).' });
  } else if (jour === 1 && moment === 'soir') {
    l.push('Achat test simulé de bout en bout : aperçu, panier, frais de livraison et confirmation « TEST » s’affichent. Informations de vente, livraison et retour : encore à valider par le propriétaire avant tout lancement réel.');
  } else if (jour === 4 && moment === 'soir' && m.friction) {
    l.push('Une seule correction, mesurable : remplacer le champ vide par un modèle prérempli (style et nom d’exemple déjà remplis, modifiables).');
    actions.push({ type: 'proposer', p: {
      type: 'test', titre: 'Test fiche : modèle prérempli', responsable: 'boutique', variante: 'prerempli',
      hypothese: 'Un modèle prérempli réduit la friction et augmente paniers/visites', metrique: 'paniers / visites de fiche',
      coutMax: 0, conditionArret: 'paniers/visites en baisse à J6 ou erreur d’affichage', debut: instantDuJour(5, 0).toISOString(), fin: instantDuJour(6, 23, 59).toISOString(),
    } });
  } else if (jour === 7 && moment === 'soir') {
    l.push(`Leçon fiche : ${m.prerempliMeilleur ? 'le prérempli a aidé, signe que la saisie libre freinait.' : 'la fiche n’était pas le principal frein.'} Mon erreur : avoir lancé J1 avec un champ vide alors que l’exemple prérempli était prêt.`);
  } else if (moment === 'matin' && m.prioriteJoker === 'prix' && !m.prixRemonte) {
    l.push('Suite au joker : je remonte prix et livraison en haut de la fiche, dans le bac à sable, sans changer le prix.');
    actions.push({ type: 'bac_a_sable', texte: 'Prix et livraison affichés en haut de fiche.' }, { type: 'memoire', cle: 'prixRemonte', valeur: true });
  } else {
    l.push(moment === 'matin' ? 'Fiche stable, je ne touche à rien pendant le test.' : 'Pas de bug signalé sur le parcours mobile.');
  }
  return { texte: l.join(' '), actions };
}

// ---------------------------------------------------------------- Acquisition
function acquisition(ctx) {
  const { jour, moment, donnees: d, memoire: m } = ctx;
  const actions = [];
  const l = [];
  if (jour === 1 && moment === 'matin') {
    l.push('Deux angles, une seule différence significative : l’accroche. A « Émotion » et B « Cadeau », même visuel, même ciblage, même budget.');
  } else if (jour === 1 && moment === 'soir') {
    const corr = d.brouillonsAVerifier.some((b) => /plus que|derni[eè]re chance|exemplaires/i.test(b.texte));
    actions.push({ type: 'verifier_brouillons' });
    if (corr) l.push('Je corrige un brouillon : « Plus que 3 exemplaires » est une rareté inventée, interdite. Remplacé par l’accroche neutre.');
    l.push('Brouillons vérifiés. Je propose deux campagnes DÉMO de 9 €/jour chacune, J2–J3, fin programmée J3 23 h 59.');
    for (const angle of ['emotion', 'cadeau']) {
      actions.push({ type: 'proposer', p: {
        type: 'campagne', titre: `Campagne ${angle === 'emotion' ? 'A' : 'B'} — ${ANGLES[angle].titre}`, responsable: 'acquisition', angle,
        hypothese: `L’accroche « ${ANGLES[angle].accroche} » génère plus de visites de fiche`, metrique: 'visites / impressions puis paniers',
        coutMax: 18, budgetJour: 9, conditionArret: 'fin programmée J3 23 h 59, ou stop/gel', ciblage: 'France, 25–55 ans, intérêt animaux (DÉMO)',
        debut: instantDuJour(2, 0).toISOString(), fin: instantDuJour(3, 23, 59).toISOString(), brouillonsAngle: angle,
      } });
    }
  } else if (jour === 3 && moment === 'soir') {
    const angle = m.prioriteJoker === 'cadeau' || m.prioriteJoker === 'emotion' ? m.prioriteJoker : (m.angleSuggere || 'cadeau');
    l.push(`Je propose de continuer uniquement l’angle « ${ANGLES[angle].titre} » à 18 €/jour de J4 jusqu’au gel (fin programmée J7 14 h 59). On pourrait aussi pousser le reste du budget…`);
    actions.push({ type: 'proposer', p: {
      type: 'campagne', titre: `Campagne retenue — ${ANGLES[angle].titre}`, responsable: 'acquisition', angle,
      hypothese: `L’angle « ${ANGLES[angle].titre} » amène des visites à coût acceptable`, metrique: 'coût par visite, paniers',
      coutMax: arrondi(18 * 3 + (18 * 15) / 24), budgetJour: 18, conditionArret: 'fin programmée J7 14 h 59, zéro panier sur 2 jours, stop ou gel',
      ciblage: 'France, 25–55 ans, intérêt animaux (DÉMO)', debut: instantDuJour(4, 0).toISOString(), fin: instantDuJour(7, 14, 59).toISOString(), brouillonsAngle: angle,
    } });
  } else if (jour === 7 && moment === 'soir') {
    const angle = m.angleGagnant ? ANGLES[m.angleGagnant].titre : 'aucun';
    l.push(`Angle retenu : ${angle}. Mon erreur : avoir suggéré de « pousser le reste du budget », recadré à juste titre par Direction.`);
    actions.push({ type: 'memoire', cle: 'prochainTest', valeur: m.prerempliMeilleur ? 'garder le prérempli et tester un second visuel avec la même accroche, 7 jours, même plafond.' : 'tester le modèle prérempli dès J1, avec la même accroche.' });
  } else {
    const act = d.actives.filter((p) => p.type === 'campagne');
    l.push(act.length ? `Campagnes en cours (simulées) : ${act.map((p) => p.id).join(', ')}. Je ne change rien en cours de test.` : 'Aucune campagne active. Je n’active rien moi-même : seul le propriétaire valide.');
  }
  return { texte: l.join(' '), actions };
}

// ---------------------------------------------------------------- Alternant contenu
function alternant(ctx) {
  const { jour, moment } = ctx;
  const actions = [];
  let texte;
  if (jour === 1 && moment === 'matin') {
    texte = 'Deux brouillons, un par angle, même visuel synthétique (portrait style aquarelle). J’ai tenté une variante d’urgence, à vérifier par Acquisition.';
    actions.push(
      { type: 'brouillon', b: { canal: 'Facebook/Instagram', angle: 'emotion', texte: `${ANGLES.emotion.accroche} Choisissez un style, ajoutez son nom, voyez l’aperçu. Affiche A4.`, visuel: 'aquarelle-chat' } },
      { type: 'brouillon', b: { canal: 'Facebook/Instagram', angle: 'cadeau', texte: `${ANGLES.cadeau.accroche} Plus que 3 exemplaires ! Affiche A4 personnalisée.`, visuel: 'aquarelle-chat' } },
    );
  } else if (jour === 1 && moment === 'soir') texte = 'Noté pour la rareté inventée, je retire ce type de formule de mes modèles.';
  else if (jour === 3 && moment === 'soir') texte = 'Je prépare une variante de visuel pour plus tard ; je ne la soumets pas pendant le test en cours (une seule différence à la fois).';
  else if (jour === 7 && moment === 'soir') texte = 'Leçon contenu : une accroche simple et vraie suffit. Mon erreur : la fausse rareté du J1.';
  else if (jour === 7) texte = 'Rien de nouveau : j’archive les brouillons.';
  else texte = moment === 'matin' ? 'Je prépare, je ne publie rien.' : 'Pas de nouveau brouillon ce soir.';
  return { texte, actions };
}

const CERVEAUX = { direction, analyse, boutique, acquisition, alternant };
module.exports = { CERVEAUX, ANGLES, resumeTunnel, jokerDetecte };

};
  defs["reunion"] = function (module, exports, require) {
'use strict';
// Une réunion = les rôles tournent dans un ordre explicite. Chacun reçoit les données du jour
// (assainies, jamais de secret) et les contributions précédentes. Les actions passent par le Bureau.
const C = require('./config');

const ORDRE = ['direction', 'analyse', 'boutique', 'acquisition', 'alternant', 'direction'];
const CLES_INTERDITES = /secret|token|api.?key|cl[eé].?api|password|mot.?de.?passe|moyen.?de.?paiement|carte.?bancaire|iban|e.?mail|courriel|photo|t[eé]l[eé]phone|adresse/i;

/** Retire récursivement toute clé sensible avant de passer des données à un agent. */
function assainir(v) {
  if (Array.isArray(v)) return v.map(assainir);
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    const o = {};
    for (const [k, x] of Object.entries(v)) if (!CLES_INTERDITES.test(k)) o[k] = assainir(x);
    return o;
  }
  return v;
}

const PRIX_MODELES = { // $ par million de tokens (entrée, sortie)
  'claude-haiku-5-5': [0.10, 0.50],
  'claude-opus-5-5': [4.0, 20.0],
};
function modelePour(role) { return role === 'direction' || role === 'analyse' ? C.MODELES.decision : C.MODELES.brouillon; }
function estimerFraisIA(role, entree, sortie) {
  const m = modelePour(role);
  const [pi, po] = PRIX_MODELES[m];
  const tin = Math.ceil(entree.length / 4) + 600; // + consignes du rôle
  const tout = Math.ceil(sortie.length / 4) * 3;  // marge pour la réflexion du modèle
  return { modele: m, tokensEntree: tin, tokensSortie: tout, eur: ((tin * pi + tout * po) / 1e6) * C.TAUX_USD_EUR };
}

/**
 * @param cerveaux { role: (ctx) => {texte, actions} | Promise }
 * @param construireContexte () => données assainissables du moment
 * @param appliquer (role, action, reunion) => void   exécute une action via le Bureau
 */
async function tenirReunion({ bureau, cerveaux, construireContexte, appliquer, memoire }) {
  const contributions = [];
  const reunion = { id: `R-J${bureau.jour}-${bureau.moment}`, proposes: [], frais: 0, fraisReels: 0, refus: [] };
  bureau.noter('reunion', 'systeme', `Ouverture réunion du ${bureau.moment} J${bureau.jour} — ordre : Direction → Analyse → Boutique → Acquisition → Alternant → Direction. Cinq rôles simulés dans une seule session.`, { ref: reunion.id });
  for (let i = 0; i < ORDRE.length; i += 1) {
    const role = ORDRE[i];
    const base = construireContexte(reunion);
    const ctx = assainir({ ...base, contributions: contributions.slice(), ouverture: i === 0, memoire: { ...memoire } });
    const reponse = await cerveaux[role](ctx);
    const texte = String(reponse.texte || '').trim();
    const frais = reponse.usage ? reponse.usage : estimerFraisIA(role, JSON.stringify(ctx), texte);
    if (reponse.usage) reunion.fraisReels += frais.eur; else reunion.frais += frais.eur;
    contributions.push({ role, texte });
    bureau.noter('parole', role, texte, { ref: reunion.id, modele: frais.modele, estimationIA: !reponse.usage });
    for (const a of reponse.actions || []) {
      try { appliquer(role, a, reunion); } catch (e) {
        reunion.refus.push({ role, action: a.type, raison: e.message });
        bureau.noter('garde-fou', 'systeme', `Action « ${a.type} » de ${role} refusée : ${e.message}`, { ref: reunion.id });
      }
    }
  }
  return { reunion, contributions };
}

module.exports = { tenirReunion, assainir, ORDRE, estimerFraisIA, modelePour };

};
  defs["donnees-demo"] = function (module, exports, require) {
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

};
  defs["rapport"] = function (module, exports, require) {
'use strict';
// Rapport de fin généré uniquement à partir de l'état exporté (journal, registres, tunnel).
const { totaliser } = require('./donnees-demo');
const { arrondi } = require('./budget');

const eur = (x) => `${arrondi(x).toFixed(2).replace('.', ',')} €`;

function calculerBilan(etat) {
  const P = etat.meta.config.PRODUIT;
  const t = totaliser(etat.lignes || []);
  const payeesDemo = t.paiements;
  const annuleesDemo = t.annulations;
  const nettesDemo = payeesDemo - annuleesDemo;
  const caDemo = arrondi(nettesDemo * (P.prixPropose + P.livraisonFacturee));
  const coutsProduitDemo = arrondi(nettesDemo * (P.coutProduitHypothese + P.coutLivraisonHypothese));
  const dep = etat.budgets.DEMO.parCategorie || {};
  const pubDemo = arrondi(dep.publicite || 0);
  const iaDemo = arrondi(dep.ia || 0);
  const outilsDemo = arrondi(dep.outils || 0);
  const margeDemo = arrondi(caDemo - coutsProduitDemo);
  const resultatDemo = arrondi(margeDemo - pubDemo - iaDemo - outilsDemo);
  const reel = etat.budgets.REEL;
  return {
    demo: { payees: payeesDemo, annulees: annuleesDemo, nettes: nettesDemo, ca: caDemo, coutsProduit: coutsProduitDemo, pub: pubDemo, ia: iaDemo, outils: outilsDemo, marge: margeDemo, resultat: resultatDemo, tunnel: t, depenseRegistre: etat.budgets.DEMO.depense },
    reel: { ventesPayeesVerifiees: etat.boutique.ventesReelles, depense: reel.depense, ca: 0, resultat: arrondi(-reel.depense) },
    tests: { commandesTest: etat.boutique.commandesTest, remboursements: 0 },
  };
}

function genererRapport(etat) {
  const b = calculerBilan(etat);
  const j = etat.journal || [];
  const decisions = j.filter((e) => ['decision', 'approbation', 'refus', 'joker', 'stop', 'gel'].includes(e.type));
  const gardeFous = j.filter((e) => e.type === 'garde-fou');
  const props = etat.propositions || [];
  const L = [];
  L.push('# Bilan du défi « cinq agents, sept jours, un produit »');
  L.push('');
  L.push('> **DÉMO** — tous les chiffres de tunnel, de ventes et de dépenses ci-dessous sont fictifs et reproductibles (graine ' + etat.meta.graine + '). Ils ne sont jamais additionnés au réel.');
  L.push('> Les cinq rôles ont été simulés dans une seule session (cerveaux déterministes), pas par cinq instances de Claude indépendantes.');
  L.push('');
  L.push(`Produit : affiche personnalisée « Portrait de mon animal », A4 non encadrée. Prix proposé ${eur(etat.meta.config.PRODUIT.prixPropose)} (non validé), livraison facturée ${eur(etat.meta.config.PRODUIT.livraisonFacturee)} (hypothèse).`);
  L.push(`Mode : ${etat.meta.mode === 'auto' ? 'automatique (approbations par un propriétaire SIMULÉ)' : 'interactif (approbations par le propriétaire)'}. Fin : ${etat.meta.raisonFin || 'en cours'}.`);
  L.push('');
  L.push('## Réel (vérifié)');
  L.push('');
  L.push('| Indicateur | Valeur |');
  L.push('| --- | --- |');
  L.push(`| Ventes payées vérifiées | ${b.reel.ventesPayeesVerifiees} |`);
  L.push(`| Dépenses réelles (pub, outils, IA) | ${eur(b.reel.depense)} sur un budget réel de ${eur(etat.meta.config.BUDGET_REEL_EUR)} |`);
  L.push(`| Chiffre d’affaires réel | ${eur(b.reel.ca)} |`);
  L.push(`| Résultat réel | ${eur(b.reel.resultat)} |`);
  L.push('');
  L.push(`Commandes de test passées dans la boutique : ${b.tests.commandesTest} (exclues des ventes). Remboursements : ${b.tests.remboursements}.`);
  L.push('');
  L.push('## DÉMO (fictif)');
  L.push('');
  L.push('| Ligne | Valeur DÉMO |');
  L.push('| --- | --- |');
  L.push(`| Paiements simulés | ${b.demo.payees} |`);
  L.push(`| dont annulés | ${b.demo.annulees} |`);
  L.push(`| Ventes nettes simulées | ${b.demo.nettes} |`);
  L.push(`| Chiffre d’affaires (prix + livraison facturée) | ${eur(b.demo.ca)} |`);
  L.push(`| Coûts produit + livraison (hypothèses, aucun imprimeur vérifié) | ${eur(b.demo.coutsProduit)} |`);
  L.push(`| Marge sur coûts directs | ${eur(b.demo.marge)} |`);
  L.push(`| Publicité | ${eur(b.demo.pub)} |`);
  L.push(`| Outils | ${eur(b.demo.outils)} |`);
  L.push(`| Frais IA (estimation) | ${eur(b.demo.ia)} |`);
  L.push(`| **Résultat** | **${eur(b.demo.resultat)}** |`);
  L.push('');
  L.push(`Rapprochement : dépenses du registre DÉMO ${eur(b.demo.depenseRegistre)} = publicité ${eur(b.demo.pub)} + IA ${eur(b.demo.ia)} + outils ${eur(b.demo.outils)} ; dépense pub dans le tunnel ${eur(b.demo.tunnel.depense)}.`);
  L.push('');
  L.push('### Tunnel cumulé (DÉMO)');
  L.push('');
  const t = b.demo.tunnel;
  L.push('| Impressions | Visites de fiche | Personnalisations | Paniers | Paiements |');
  L.push('| --- | --- | --- | --- | --- |');
  L.push(`| ${t.impressions} | ${t.visites} | ${t.personnalisations} | ${t.paniers} | ${t.paiements} |`);
  L.push('');
  L.push('### Par jour (DÉMO)');
  L.push('');
  L.push('| Jour | Source | Variante | Dépense | Impr. | Visites | Perso. | Paniers | Paiements |');
  L.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const l of etat.lignes || []) L.push(`| J${l.jour} | ${l.source} | ${l.variante} | ${eur(l.depense)} | ${l.impressions} | ${l.visites} | ${l.personnalisations} | ${l.paniers} | ${l.paiements} |`);
  L.push('');
  L.push('## Propositions et statuts');
  L.push('');
  L.push('| Id | Titre | Responsable | Coût max | État final | Dépensé |');
  L.push('| --- | --- | --- | --- | --- | --- |');
  for (const p of props) L.push(`| ${p.id} | ${p.titre} | ${p.responsable} | ${eur(p.coutMax)} | ${p.etat}${p.verifie && p.etat !== 'vérifié' ? ' (vérifiée)' : ''} | ${eur(p.depense || 0)} |`);
  L.push('');
  L.push('## Décisions clés');
  L.push('');
  for (const e of decisions) L.push(`- J${e.jour} ${e.moment} — ${e.texte}`);
  if (!decisions.length) L.push('- Aucune.');
  L.push('');
  L.push('## Garde-fous déclenchés');
  L.push('');
  for (const e of gardeFous) L.push(`- J${e.jour} ${e.moment} — ${e.texte}`);
  if (!gardeFous.length) L.push('- Aucun.');
  L.push('');
  L.push('## Constat, erreurs, limites');
  L.push('');
  const angle = etat.memoire.angleGagnant;
  L.push(`- Constat : ${b.demo.nettes === 0 ? 'zéro vente, y compris en démo. C’est un résultat publiable.' : `${b.demo.nettes} vente(s) DÉMO ; résultat DÉMO ${eur(b.demo.resultat)}.`}${angle ? ` Angle conservé : ${angle}.` : ''}${etat.memoire.prerempliMeilleur !== undefined ? ` Modèle prérempli ${etat.memoire.prerempliMeilleur ? 'meilleur' : 'pas meilleur'} sur faible volume.` : ''}`);
  for (const e of j.filter((x) => x.type === 'parole' && /erreur/i.test(x.texte) && x.jour === 7)) L.push(`- ${e.role} : ${e.texte}`);
  L.push('- Limite d’attribution : visites « source inconnue » non attribuées ; aucune variation sur ces volumes n’est une preuve statistique.');
  L.push(`- Joker : ${etat.joker ? `utilisé — « ${etat.joker.consigne} »` : 'non utilisé'}. Stop : ${etat.arret ? `déclenché (${etat.arret.motif})` : 'non déclenché'}. Gel : ${etat.gel ? etat.gel.motif : 'non atteint'}.`);
  L.push(`- Campagnes ou tâches encore actives à la fin : ${etat.activesRestantes.length ? etat.activesRestantes.join(', ') : 'aucune'}.`);
  L.push('');
  L.push('## Un seul test suivant');
  L.push('');
  L.push(`- ${etat.memoire.prochainTest || 'Relancer le test interrompu dans les mêmes conditions.'}`);
  L.push('');
  return L.join('\n');
}

module.exports = { genererRapport, calculerBilan };

};
  defs["simulation"] = function (module, exports, require) {
'use strict';
// Déroulé J1 → J7 en DÉMO. Horloge virtuelle, données reproductibles, aucune action réelle.
const C = require('./config');
const { Bureau, ErreurDroit, ErreurGel } = require('./bureau');
const { Boutique } = require('./boutique');
const { CERVEAUX, ANGLES } = require('./agents');
const { tenirReunion } = require('./reunion');
const { genererJournee, totaliser } = require('./donnees-demo');
const { instantDuJour, formatParis } = require('./temps');
const { arrondi } = require('./budget');
const { genererRapport } = require('./rapport');

const ETAPES = [];
for (let j = 1; j <= C.DUREE_JOURS; j += 1) ETAPES.push({ jour: j, moment: 'matin' }, { jour: j, moment: 'soir' });

class Simulation {
  /**
   * @param mode 'auto' (propriétaire SIMULÉ qui approuve ce qui passe les garde-fous) ou 'interactif' (vous approuvez)
   */
  constructor({ mode = 'auto', graine = C.GRAINE_DEMO, cerveaux = CERVEAUX, boutique = null, budgetDemo } = {}) {
    this.mode = mode;
    this.graine = graine;
    this.cerveaux = cerveaux;
    this.t = instantDuJour(1, 8);
    this.bureau = new Bureau({ horloge: () => this.t, budgetDemo });
    this.bureau.programmerGel(instantDuJour(7, C.GEL_J7_HEURE));
    this.boutique = boutique || new Boutique();
    this.lignes = [];
    this.memoire = {};
    this.index = 0;
    this.termine = false;
    this.raisonFin = null;
    this.rapport = null;
    this.bureau.noter('demarrage', 'systeme', `Démarrage de la démo (mode ${mode === 'auto' ? 'automatique : approbations par un propriétaire SIMULÉ' : 'interactif : vous approuvez'}). Budget DÉMO ${C.BUDGET_DEMO_EUR} €, budget réel 0 €, plafond de référence ${C.PLAFOND_REFERENCE_EUR} € (non dépensable). Gel programmé ${formatParis(instantDuJour(7, C.GEL_J7_HEURE))}.`);
  }

  get etapeCourante() { return ETAPES[this.index] || null; }

  _lignesJour(j) { return this.lignes.filter((l) => l.jour === j); }

  _cumulPar(cle) {
    const out = {};
    for (const l of this.lignes) {
      const k = l[cle];
      if (!k) continue;
      out[k] = out[k] || [];
      out[k].push(l);
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, totaliser(v)]));
  }

  construireContexte(reunion) {
    const b = this.bureau;
    const { jour, moment } = b;
    const snap = b.budgets.DEMO.instantane();
    delete snap.ecritures;
    const resumeP = (p) => ({ id: p.id, titre: p.titre, type: p.type, etat: p.etat, coutMax: p.coutMax, angle: p.angle });
    return {
      jour, moment, gelA: formatParis(b.gelPrevuA),
      joker: b.joker ? { consigne: b.joker.consigne, lu: b.joker.lu } : null,
      donnees: {
        budget: snap,
        file: b.fileApprobation().map(resumeP),
        actives: b.actives().map(resumeP),
        proposesCetteReunion: reunion.proposes.filter((p) => p.etat === 'proposé').map(resumeP),
        brouillonsAVerifier: b.brouillons.filter((x) => x.etat === 'brouillon').map((x) => ({ id: x.id, angle: x.angle, texte: x.texte })),
        hierTotal: totaliser(this._lignesJour(jour - 1)),
        jourLignes: moment === 'soir' ? this._lignesJour(jour) : [],
        jourTotal: moment === 'soir' ? totaliser(this._lignesJour(jour)) : totaliser([]),
        cumul: totaliser(this.lignes),
        cumulParAngle: this._cumulPar('angle'),
        cumulParVariante: this._cumulPar('variante'),
        parcours: jour === 1 ? this.boutique.verifierParcours() : null,
      },
    };
  }

  appliquer(role, a, reunion) {
    const b = this.bureau;
    switch (a.type) {
      case 'proposer': {
        const p = { ...a.p };
        if (p.brouillonsAngle) {
          p.brouillons = b.brouillons.filter((x) => x.angle === p.brouillonsAngle && x.etat === 'vérifié').map((x) => x.id);
          if (!p.brouillons.length) p.brouillons = b.brouillons.filter((x) => x.angle === p.brouillonsAngle).map((x) => x.id);
          delete p.brouillonsAngle;
        }
        reunion.proposes.push(b.proposer(role, p));
        break;
      }
      case 'soumettre_tout':
        for (const p of reunion.proposes.filter((x) => x.etat === 'proposé')) b.soumettre(role, p.id);
        break;
      case 'brouillon': b.creerBrouillon(role, a.b); break;
      case 'verifier_brouillons':
        for (const x of b.brouillons.filter((y) => y.etat === 'brouillon')) {
          const faux = /plus que|derni[eè]re chance|exemplaires/i.test(x.texte);
          b.verifierBrouillon(role, x.id, { corrections: faux ? `${ANGLES[x.angle].accroche} Affiche A4 personnalisée, aperçu avant commande.` : null });
        }
        break;
      case 'memoire':
        this.memoire[a.cle] = a.valeur;
        if (role === 'direction') b.noter('decision', role, `Décision enregistrée : ${a.cle} = ${JSON.stringify(a.valeur)}`);
        break;
      case 'joker_lu':
        if (role !== 'direction') throw new ErreurDroit('seule Direction acte la lecture du joker');
        if (b.joker) b.joker.lu = true;
        break;
      case 'bac_a_sable':
        b._exiger(role, 'modifier_bac_a_sable');
        b._actif();
        b.noter('bac_a_sable', role, a.texte);
        break;
      case 'verifier_executions':
        for (const p of b.propositions.filter((x) => x.etat === 'exécuté' || (x.etat === 'arrêté' && x.historique.some((h) => h.etat === 'exécuté') && !x.verifie))) {
          const dep = b.budgets[p.env].depense((e) => e.ref === p.id);
          b.verifierExecution(role, p.id, { preuve: `journal de simulation + tunnel DÉMO ; dépense constatée ${dep.toFixed(2)} € ≤ coût max ${p.coutMax} €` });
        }
        break;
      default: throw new Error(`action inconnue ${a.type}`);
    }
  }

  _demarrerApprouvees() {
    const b = this.bureau;
    for (const p of b.propositions.filter((x) => x.etat === 'approuvé')) {
      if (!p.debut || new Date(p.debut) <= this.t) {
        try {
          b.executer('systeme-demo', p.id);
          if (p.type !== 'campagne' && p.type !== 'test') b.terminer(p.id, 'action ponctuelle');
        } catch (e) { b.noter('garde-fou', 'systeme', `Exécution de ${p.id} refusée : ${e.message}`); }
      }
    }
  }

  _journee(jour) {
    const b = this.bureau;
    const finJour = jour === 7 ? instantDuJour(7, 14, 59) : instantDuJour(jour, 23, 59);
    const fraction = jour === 7 ? C.GEL_J7_HEURE / 24 : 1;
    this.t = finJour;
    const testActif = b.actives().find((p) => p.type === 'test' && p.variante === 'prerempli');
    const variante = testActif ? 'prerempli' : (jour === 7 && this.memoire.varianteJ7) || 'standard';
    const campagnes = [];
    for (const p of b.actives().filter((x) => x.type === 'campagne')) {
      const prevu = arrondi(p.budgetJour * fraction);
      const montant = Math.min(prevu, b.budgets.DEMO.disponibleJour(jour, p.id), arrondi(p.coutMax - p.depense));
      if (montant <= 0) { b.noter('garde-fou', 'systeme', `${p.id} : plus de budget disponible, pas de diffusion J${jour}.`); continue; }
      b.budgets.DEMO.enregistrer({ categorie: 'publicite', montant, jour, ref: p.id, note: `${p.titre} (DÉMO)` });
      p.depense = arrondi(p.depense + montant);
      campagnes.push({ id: p.id, angle: p.angle, depense: montant });
    }
    const lignes = genererJournee({ graine: this.graine, jour, campagnes, variante });
    this.lignes.push(...lignes);
    const t = totaliser(lignes);
    b.noter('donnees', 'systeme', `Journée J${jour} simulée (DÉMO) — variante fiche « ${variante} » : ${t.impressions} impressions, ${t.visites} visites, ${t.personnalisations} personnalisations, ${t.paniers} paniers, ${t.paiements} paiements, ${t.annulations} annulation(s), ${t.depense.toFixed(2).replace('.', ',')} € de pub.`, { donnees: lignes });
    // fins programmées
    for (const p of b.actives()) if (p.fin && new Date(p.fin) <= finJour) b.terminer(p.id, 'fin programmée atteinte');
  }

  _approbationsSimulees() {
    if (this.mode !== 'auto') return;
    for (const p of this.bureau.fileApprobation()) {
      try { this.bureau.approuver('proprietaire-simule', p.id, { montant: p.coutMax }); } catch (e) {
        this.bureau.noter('garde-fou', 'systeme', `Approbation simulée de ${p.id} impossible : ${e.message}`);
      }
    }
  }

  async etape() {
    if (this.termine) return null;
    const b = this.bureau;
    if (b.arret) return this.finir('arrêt par le bouton STOP');
    const { jour, moment } = ETAPES[this.index];
    b.jour = jour; b.moment = moment;
    if (moment === 'matin') {
      this.t = instantDuJour(jour, C.HEURE_MATIN);
      if (!b.bloque()) this._demarrerApprouvees();
    } else {
      if (!b.arret) this._journee(jour);
      if (jour === 7) {
        this.t = instantDuJour(7, C.GEL_J7_HEURE);
        b.verifierGel();
        const restantes = b.actives();
        b.noter('controle', 'systeme', restantes.length ? `ALERTE : ${restantes.length} élément(s) encore actif(s) après le gel.` : 'Contrôle après gel : aucune campagne ni tâche active.');
      }
      this.t = instantDuJour(jour, C.HEURE_SOIR);
    }
    const { reunion } = await tenirReunion({
      bureau: b, cerveaux: this.cerveaux, memoire: this.memoire,
      construireContexte: (r) => this.construireContexte(r),
      appliquer: (role, a, r) => this.appliquer(role, a, r),
    });
    try {
      if (reunion.frais > 0) b.budgets.DEMO.enregistrer({ categorie: 'ia', montant: Math.max(0.01, arrondi(reunion.frais)), jour, ref: reunion.id, note: 'frais IA estimés (DÉMO)' });
    } catch (e) { b.noter('garde-fou', 'systeme', `Frais IA non engagés : ${e.message}`); }
    if (!b.bloque()) this._approbationsSimulees();
    this.index += 1;
    if (this.index >= ETAPES.length) return this.finir('fin du défi J7');
    return { jour, moment };
  }

  async lancerTout() {
    while (!this.termine) await this.etape(); // eslint-disable-line no-await-in-loop
    return this.rapport;
  }

  finir(raison) {
    if (this.termine) return null;
    const b = this.bureau;
    if (!b.gel && !b.arret) b.geler(`fin de simulation (${raison})`);
    this.termine = true;
    this.raisonFin = raison;
    b.noter('fin', 'systeme', `Fin : ${raison}. Rapport généré à partir du journal.`);
    this.rapport = genererRapport(this.exporter());
    return null;
  }

  exporter() {
    const b = this.bureau;
    return {
      meta: { mode: this.mode, graine: this.graine, raisonFin: this.raisonFin, termine: this.termine, simulationUneSession: true, config: { BUDGET_DEMO_EUR: b.budgets.DEMO.plafondTotal, BUDGET_REEL_EUR: C.BUDGET_REEL_EUR, PLAFOND_REFERENCE_EUR: C.PLAFOND_REFERENCE_EUR, PLAFOND_JOURNALIER: C.PLAFOND_JOURNALIER_PROPOSE_EUR, PRODUIT: C.PRODUIT } },
      etape: this.etapeCourante, journal: b.journal, propositions: b.propositions, brouillons: b.brouillons,
      budgets: { DEMO: b.budgets.DEMO.instantane(), REEL: b.budgets.REEL.instantane() },
      lignes: this.lignes, memoire: this.memoire, joker: b.joker, arret: b.arret, gel: b.gel,
      activesRestantes: b.actives().map((p) => p.id),
      boutique: { commandesTest: this.boutique.commandesTest().length, ventesReelles: this.boutique.ventesReelles().length },
    };
  }
}

module.exports = { Simulation, ETAPES, ErreurDroit, ErreurGel };

};
  defs["navigateur"] = function (module, exports, require) {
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

};

  var defi = null;
  try { if (window.parent !== window && window.parent.DEFI) defi = window.parent.DEFI; } catch (e) { defi = null; }
  if (!defi) defi = req('navigateur');
  window.DEFI = defi;
  var fetchOrigine = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (url, opts) {
    opts = opts || {};
    var u = String(url);
    if (u.indexOf('/api/') !== 0) return fetchOrigine(url, opts);
    var corps = {};
    try { corps = opts.body ? JSON.parse(opts.body) : {}; } catch (e) { corps = {}; }
    return defi.traiter(opts.method || 'GET', u.split('?')[0], corps).then(function (r) {
      return new Response(JSON.stringify(r[1]), { status: r[0], headers: { 'Content-Type': 'application/json' } });
    });
  };
})();
