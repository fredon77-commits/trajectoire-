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
