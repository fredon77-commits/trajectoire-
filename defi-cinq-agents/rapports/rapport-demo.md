# Bilan du défi « cinq agents, sept jours, un produit »

> **DÉMO** — tous les chiffres de tunnel, de ventes et de dépenses ci-dessous sont fictifs et reproductibles (graine 20270104). Ils ne sont jamais additionnés au réel.
> Les cinq rôles ont été simulés dans une seule session (cerveaux déterministes), pas par cinq instances de Claude indépendantes.

Produit : affiche personnalisée « Portrait de mon animal », A4 non encadrée. Prix proposé 29,00 € (non validé), livraison facturée 4,90 € (hypothèse).
Mode : automatique (approbations par un propriétaire SIMULÉ). Fin : fin du défi J7.

## Réel (vérifié)

| Indicateur | Valeur |
| --- | --- |
| Ventes payées vérifiées | 0 |
| Dépenses réelles (pub, outils, IA) | 0,00 € sur un budget réel de 0,00 € |
| Chiffre d’affaires réel | 0,00 € |
| Résultat réel | 0,00 € |

Commandes de test passées dans la boutique : 0 (exclues des ventes). Remboursements : 0.

## DÉMO (fictif)

| Ligne | Valeur DÉMO |
| --- | --- |
| Paiements simulés | 7 |
| dont annulés | 1 |
| Ventes nettes simulées | 6 |
| Chiffre d’affaires (prix + livraison facturée) | 203,40 € |
| Coûts produit + livraison (hypothèses, aucun imprimeur vérifié) | 81,00 € |
| Marge sur coûts directs | 122,40 € |
| Publicité | 101,25 € |
| Outils | 0,00 € |
| Frais IA (estimation) | 0,30 € |
| **Résultat** | **20,85 €** |

Rapprochement : dépenses du registre DÉMO 101,55 € = publicité 101,25 € + IA 0,30 € + outils 0,00 € ; dépense pub dans le tunnel 101,25 €.

### Tunnel cumulé (DÉMO)

| Impressions | Visites de fiche | Personnalisations | Paniers | Paiements |
| --- | --- | --- | --- | --- |
| 13665 | 208 | 75 | 13 | 7 |

### Par jour (DÉMO)

| Jour | Source | Variante | Dépense | Impr. | Visites | Perso. | Paniers | Paiements |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| J1 | source inconnue | standard | 0,00 € | 0 | 1 | 0 | 0 | 0 |
| J2 | P-003 | standard | 9,00 € | 1062 | 8 | 1 | 0 | 0 |
| J2 | P-004 | standard | 9,00 € | 1291 | 22 | 4 | 0 | 0 |
| J2 | source inconnue | standard | 0,00 € | 0 | 3 | 1 | 0 | 0 |
| J3 | P-003 | standard | 9,00 € | 1084 | 8 | 2 | 0 | 0 |
| J3 | P-004 | standard | 9,00 € | 1177 | 24 | 9 | 1 | 0 |
| J3 | source inconnue | standard | 0,00 € | 0 | 4 | 0 | 0 | 0 |
| J4 | P-005 | standard | 18,00 € | 2375 | 53 | 18 | 3 | 2 |
| J4 | source inconnue | standard | 0,00 € | 0 | 1 | 0 | 0 | 0 |
| J5 | P-005 | prerempli | 18,00 € | 2697 | 30 | 18 | 2 | 1 |
| J5 | source inconnue | prerempli | 0,00 € | 0 | 2 | 0 | 0 | 0 |
| J6 | P-005 | prerempli | 18,00 € | 2592 | 31 | 11 | 4 | 3 |
| J6 | source inconnue | prerempli | 0,00 € | 0 | 2 | 0 | 0 | 0 |
| J7 | P-005 | prerempli | 11,25 € | 1387 | 19 | 11 | 3 | 1 |
| J7 | source inconnue | prerempli | 0,00 € | 0 | 0 | 0 | 0 | 0 |

## Propositions et statuts

| Id | Titre | Responsable | Coût max | État final | Dépensé |
| --- | --- | --- | --- | --- | --- |
| P-003 | Campagne A — Émotion | acquisition | 18,00 € | vérifié | 18,00 € |
| P-004 | Campagne B — Cadeau | acquisition | 18,00 € | vérifié | 18,00 € |
| P-005 | Campagne retenue — Cadeau | acquisition | 65,25 € | vérifié | 65,25 € |
| P-006 | Test fiche : modèle prérempli | boutique | 0,00 € | vérifié | 0,00 € |

## Décisions clés

- J1 soir — P-003 approuvée par le propriétaire SIMULÉ (démo automatique) pour 18,00 € exactement.
- J1 soir — P-004 approuvée par le propriétaire SIMULÉ (démo automatique) pour 18,00 € exactement.
- J3 soir — Décision enregistrée : angleGagnant = "cadeau"
- J3 soir — P-005 approuvée par le propriétaire SIMULÉ (démo automatique) pour 65,25 € exactement.
- J4 soir — P-006 approuvée par le propriétaire SIMULÉ (démo automatique) pour 0,00 € exactement.
- J6 soir — Décision enregistrée : varianteJ7 = "prerempli"
- J7 soir — GEL — J7 15 h heure de Paris (automatique). Plus aucune nouvelle action ; campagnes et tâches arrêtées.

## Garde-fous déclenchés

- Aucun.

## Constat, erreurs, limites

- Constat : 6 vente(s) DÉMO ; résultat DÉMO 20,85 €. Angle conservé : cadeau. Modèle prérempli meilleur sur faible volume.
- direction : Réunion de bilan après le gel. Faits d’abord, erreurs ensuite, un seul test suivant.
- analyse : P-005 (Cadeau) : 1387 impressions → 19 visites (1,4 %) → 11 personnalisations (57,9 %) → 3 paniers (27,3 %) → 1 paiements DÉMO pour 11,25 €. Bilan DÉMO J1–J7 : 13665 impressions → 208 visites (1,5 %) → 75 personnalisations (36,1 %) → 13 paniers (17,3 %) → 7 paiements DÉMO ; 1 annulation(s). Dépense pub DÉMO 101,25 €, frais IA estimés 0,27 €. Ventes réelles payées vérifiées : 0. Commandes test : exclues. Limite : sans traceur ni accord visiteur, l’attribution annonce → vente reste approximative. Mon erreur : j’ai présenté des taux au jour le jour alors que les volumes ne le permettaient pas ; il fallait cumuler plus tôt.
- boutique : Leçon fiche : le prérempli a aidé, signe que la saisie libre freinait. Mon erreur : avoir lancé J1 avec un champ vide alors que l’exemple prérempli était prêt.
- acquisition : Angle retenu : Cadeau. Mon erreur : avoir suggéré de « pousser le reste du budget », recadré à juste titre par Direction.
- alternant : Leçon contenu : une accroche simple et vraie suffit. Mon erreur : la fausse rareté du J1.
- Limite d’attribution : visites « source inconnue » non attribuées ; aucune variation sur ces volumes n’est une preuve statistique.
- Joker : non utilisé. Stop : non déclenché. Gel : J7 15 h heure de Paris (automatique).
- Campagnes ou tâches encore actives à la fin : aucune.

## Un seul test suivant

- garder le prérempli et tester un second visuel avec la même accroche, 7 jours, même plafond.
