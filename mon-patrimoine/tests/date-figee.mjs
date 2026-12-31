// Les essais vivent toujours le même jour : leurs foyers inventés sont en décembre 2026, et « le mois dernier » ou « le 29 » changent de sens avec la vraie date.
// Un autre jour, pour voir : JOUR=2027-01-05 npm test
const Vraie = Date, ecart = new Vraie(`${process.env.JOUR || "2026-12-28"}T12:00:00+01:00`).getTime() - Vraie.now();
globalThis.Date = class Date extends Vraie {
  constructor(...a) { if (a.length) super(...a); else super(Vraie.now() + ecart); }
  static now() { return Vraie.now() + ecart; }
};
// Un message « Annuler » reste 8 secondes, et plus longtemps encore tant qu'une fiche est ouverte (elle s'ouvre seule après un relevé sans solde). Cette attente-là, et elle seule, ne retient pas la fin d'un essai.
const attendre = globalThis.setTimeout;
globalThis.setTimeout = Object.assign((f, ms, ...a) => { const t = attendre(f, ms, ...a); if (ms >= 4000 && String(f).includes("bulles")) t.unref?.(); return t; }, attendre);
