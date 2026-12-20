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
