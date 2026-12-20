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
