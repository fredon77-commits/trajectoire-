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
