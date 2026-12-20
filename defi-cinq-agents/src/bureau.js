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
