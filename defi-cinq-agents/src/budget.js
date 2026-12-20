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
