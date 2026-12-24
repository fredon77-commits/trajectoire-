// Faux moteur d'écoute pour les essais. Dans une page : page.addInitScript({ path: "tests/faux-oreille.js" }), puis
// page.evaluate(() => fauxOreille.dit("loyer six cents euros")). Jamais chargé par l'appli, jamais lu sur Android.
globalThis.fauxOreille = {
  nom: "essai", local: true, permis: "ademander", refuser: false, panne: "", ouvert: null, garde: null, ouvertures: 0,
  autoriser() { return this.refuser ? "non" : "oui"; },
  async ouvrir(o, r) { if (this.refuser) throw { code: "refus" }; if (this.panne) throw { code: this.panne }; this.permis = "oui"; this.ouvert = r; this.options = o; this.ouvertures++; },
  async fermer() { this.ouvert = null; },
  async veiller(appel) { this.garde = appel; }, async finir() { this.garde = null; },
  /** Une phrase, mot par mot puis en entier. */
  async dit(texte, pas = 40) { const mots = texte.split(" "); for (let i = 1; i <= mots.length; i++) { this.ouvert?.niveau(0.3 + 0.6 * Math.random()); this.ouvert?.partiel(mots.slice(0, i).join(" ")); if (pas) await new Promise((ok) => setTimeout(ok, pas)); } this.ouvert?.phrase(texte); },
  provisoire(texte) { this.ouvert?.partiel(texte); },
  sArrete(raison) { const r = this.ouvert; this.ouvert = null; r?.fini(raison); }, echoue(code) { const r = this.ouvert; this.ouvert = null; r?.erreur(code); },
  heyPepite() { const f = this.garde; this.garde = null; f?.(); return !!f; },
};
