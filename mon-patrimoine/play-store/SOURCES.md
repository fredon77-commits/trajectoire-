# Sources du contenu

Vérification du 23/12/2026. Ce fichier accompagne `app/js/contenu/taux.js`, `plateformes.js` et `faq.js`.

**Méthode, à lire avant de s’y fier.** Le réseau de la session bloquait l’ouverture directe des sites. Tout a été vérifié par un moteur de recherche qui résume les pages, en visant d’abord les sites officiels. Aucune page n’a donc été relue en entier à l’écran. Avant la publication, ouvrir à la main au moins les liens des livrets, du prélèvement forfaitaire et des six courtiers.

**Confiance.** Élevé : source officielle ou grille de l’acteur, sans contradiction. Moyen : source commerciale, secondaire ou ancienne. Faible : contradiction non levée.

## 1. Placements

| Donnée | Valeur | Plafond | Source | Vérifié le | Confiance |
|---|---|---|---|---|---|
| Livret A | 1,7 % | 22 950 € | https://www.service-public.gouv.fr/particuliers/actualites/A18000 | 23/12/2026 | élevé |
| LDDS | 1,7 % | 12 000 € | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/livret-de-developpement-durable-et-solidaire-ldds-comment-ca-marche | 23/12/2026 | élevé |
| LEP | 2,5 % | 10 000 € | https://www.service-public.gouv.fr/particuliers/actualites/A18261 | 23/12/2026 | élevé, tableau complet par nombre de parts non relevé |
| Livret Jeune | 1,7 % | 1 600 € | https://www.service-public.gouv.fr/particuliers/vosdroits/F2904 | 23/12/2026 | élevé pour le minimum, chaque banque fixe son taux |
| CEL | 1,25 % | 15 300 € | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/compte-epargne-logement-cel-comment-ca-fonctionne | 23/12/2026 | élevé |
| PEL ouvert en 2026 | 2 % | 61 200 € | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/plan-epargne-logement-pel-comment-ca-marche | 23/12/2026 | élevé |
| Fonds euros | pas de taux ferme, fourchette 2,1 à 3,1 % | aucun ou sans objet | https://acpr.banque-france.fr/system/files/2026-06/20260630_AS180_revalorisation_2025.pdf | 23/12/2026 | élevé pour 2025, inconnu pour 2026 |
| Actions du monde dans un PEA | pas de taux ferme, fourchette 4 à 7 % | 150 000 € | https://www.msci.com/documents/10199/255599/msci-world-high-dividend-yield-index-eur-net.pdf | 23/12/2026 | élevé pour l’historique, hypothèse maison pour la fourchette |
| Actions du monde dans un compte-titres | pas de taux ferme, fourchette 4 à 7 % | aucun ou sans objet | https://www.msci.com/documents/10199/255599/msci-world-high-dividend-yield-index-eur-net.pdf | 23/12/2026 | idem PEA |
| PER | null (aucun rendement affiché) | aucun ou sans objet | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/comment-fonctionne-le-plan-depargne-retraite-individuel | 23/12/2026 | élevé pour la règle, pas de rendement affiché |
| SCPI | pas de taux ferme, fourchette 0 à 5 % | aucun ou sans objet | https://www.aspim.fr/content/uploads/2026/02/ASPIM_CP-4T-2025_V4.pdf | 23/12/2026 | moyen : chiffres 2025, fourchette maison |
| Or | null (aucun rendement affiché) | aucun ou sans objet | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/vente-dobjets-precieux-quelle | 23/12/2026 | élevé pour la taxe |
| Crowdfunding immobilier | null (aucun rendement affiché) | aucun ou sans objet | https://www.forvismazars.com/fr/fr/a-propos/communiques-de-presse/communiques-de-presse-2026/cp-mars-2026-barometre-du-crowdfunding-2025 | 23/12/2026 | moyen : baromètre lu en partie sur des sites secondaires |
| Crypto | null (aucun rendement affiché) | aucun ou sans objet | https://www.impots.gouv.fr/particulier/questions/comment-declarer-les-plus-ou-moins-values-sur-cessions-dactifs-numeriques | 23/12/2026 | élevé pour la règle fiscale |

**D’où viennent les fourchettes.** Ce sont des hypothèses pour les simulateurs, jamais des promesses.

- Fonds euros, 2,1 à 3,1 % : la moitié des encours se situait dans cet intervalle en 2025 selon l’ACPR, moyenne 2,63 %, nette de frais de gestion et avant prélèvements sociaux.
- Actions du monde, 4 à 7 % : l’indice MSCI World en euros, dividendes nets réinvestis, a fait 7,31 % par an du 31/12/1998 au 30/11/2026. Le haut de la fourchette reste en dessous, car il faut encore retirer les frais, et les dix dernières années (12,14 % par an) sont exceptionnelles. Le 7,31 % se lit dans la fiche de l’indice à hauts dividendes, qui rappelle celui de l’indice mondial. Chute maximale affichée par MSCI : 57,82 % entre octobre 2007 et mars 2009, devise non précisée (https://www.msci.com/indexes/index/990100/msci-world-index).
- SCPI, 0 à 5 % : distribution moyenne de 4,91 % en 2025, mais prix des parts en baisse de 3,45 %, soit environ 1,5 % au total. Sur les neuf premiers mois de 2026, 3,52 % distribués et 6,38 % de baisse. Zéro n’est donc pas un plancher.

## 2. Annonces pas encore officielles

| Donnée | Valeur | Source | Vérifié le | Confiance |
|---|---|---|---|---|
| Plafond du Livret A en février 2027 | Le Premier ministre a annoncé un plafond du Livret A relevé entre 25 000 et 30 000 € en février 2027. Le montant exact et le décret ne sont pas encore connus. | https://lcp.fr/actualites/livret-a-lecornu-annonce-un-plafond-entre-25000-et-30000-euros-des-fevrier-2027-444677 | 23/12/2026 | moyen : annonce politique, pas de décret trouvé |

Le taux du Livret A au 1er février 2027 n’est pas fixé. Le gouverneur de la Banque de France a évoqué « environ 2,5 % » le 18/12/2026, décision attendue mi-janvier (https://bourse.fortuneo.fr/actualites/livret-a-le-taux-pourrait-etre-revalorise-a-environ-2-5-selon-la-banque-de-france-830339). L’application n’en parle pas.

## 3. Fiscalité et repères

| Donnée | Valeur | Précision | Source | Vérifié le | Confiance |
|---|---|---|---|---|---|
| pfu | 31,4 % | Prélèvement forfaitaire unique : 12,8 % d’impôt et 18,6 % de prélèvements sociaux. | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement-forfaitaire-unique-pfu | 23/12/2026 | élevé |
| impotForfaitaire | 12,8 % | Part impôt du prélèvement forfaitaire unique. | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement-forfaitaire-unique-pfu | 23/12/2026 | élevé |
| prelevementsSociaux | 18,6 % | Compte-titres, dividendes, intérêts, PEA, gains du PER, crypto, location meublée. | https://entreprendre.service-public.gouv.fr/actualites/A18796 | 23/12/2026 | élevé |
| prelevementsSociauxReduits | 17,2 % | Restent à l’ancien taux : assurance vie, PEL, CEL, loyers fonciers et plus-values immobilières. | https://www.legifrance.gouv.fr/jorf/article_jo/JORFARTI000053226452 | 23/12/2026 | élevé, liste recoupée avec des cabinets |
| exoneres | livret-a, ldds, lep, livret-jeune | Aucun impôt et aucun prélèvement social sur les intérêts. | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/tout-savoir-sur-les-produits-depargne | 23/12/2026 | élevé |
| baremeRevenus2025 | 0 % jusqu’à 11 600 €, 11 % jusqu’à 29 579 €, 30 % jusqu’à 84 577 €, 41 % jusqu’à 181 917 €, 45 % au-delà | Barème de l’impôt payé en 2026 sur les revenus de 2025. | https://www.service-public.gouv.fr/particuliers/vosdroits/F1419 | 23/12/2026 | élevé |
| abattementDividendes | 40 % | Seulement si tu choisis le barème progressif. | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement-forfaitaire-unique-pfu | 23/12/2026 | élevé |
| reportMoinsValues | 10 ans | Pertes sur titres imputables sur les gains de même nature des 10 années suivantes. | https://www.impots.gouv.fr/particulier/questions/j-ai-realise-une-moins-value-mobiliere-comment-est-elle-prise-en-compte | 23/12/2026 | élevé |
| peaPlafond | 150 000 € | Plafond des versements, les gains peuvent le dépasser. | https://www.banque-france.fr/system/files/2026-11/OPEF2026.pdf | 23/12/2026 | élevé |
| peaPmePlafondTotal | 225 000 € | PEA et PEA-PME réunis. | https://www.banque-france.fr/system/files/2026-11/OPEF2026.pdf | 23/12/2026 | élevé |
| peaDuree | 5 ans | Avant 5 ans, un retrait ferme le plan et les gains sont taxés à 31,4 %. Après, 18,6 % seulement. | https://www.impots.gouv.fr/particulier/questions/jai-un-plan-depargne-en-actions-pea-les-retraits-sont-ils-imposables | 23/12/2026 | élevé |
| assuranceVieAbattement | seul 4 600, couple 9 200 | Gains retirés sans impôt chaque année après 8 ans, hors prélèvements sociaux. | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quelle-est-la-fiscalite-de-lassurance-vie | 23/12/2026 | élevé |
| assuranceVieApres8Ans | taux 7,5, jusqua 150 000, audela 12,8 | Impôt sur les gains après abattement, selon le total versé. Ajouter 17,2 % de prélèvements sociaux. | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quelle-est-la-fiscalite-de-lassurance-vie | 23/12/2026 | élevé |
| assuranceVieAvant8Ans | 30 % | 12,8 % d’impôt et 17,2 % de prélèvements sociaux sur les gains. | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quelle-est-la-fiscalite-de-lassurance-vie | 23/12/2026 | élevé |
| assuranceVieDeces | avant70 152 500, apres70 30 500 | Avant 70 ans : par bénéficiaire. Après 70 ans : pour l’ensemble des bénéficiaires, sur les versements. | https://www.impots.gouv.fr/particulier/questions/je-suis-beneficiaire-dune-assurance-vie-comment-la-declarer | 23/12/2026 | élevé |
| perDeduction | part 10, maximum 37 680, minimum 4 710 | Versements de 2026 : 10 % des revenus professionnels de 2025, dans ces bornes. Ton plafond exact est sur ton avis d’impôt. | https://www.impots.gouv.fr/particulier/epargne-retraite | 23/12/2026 | moyen : 38 448 € est aussi affiché, voir plus bas |
| cryptoSeuil | 305 €/an | Total des ventes, pas des gains, sous lequel rien n’est taxé. | https://www.impots.gouv.fr/particulier/questions/comment-declarer-les-plus-ou-moins-values-sur-cessions-dactifs-numeriques | 23/12/2026 | élevé |
| metauxTaxe | 11,5 % | Taxe forfaitaire sur le prix de vente de l’or et des métaux précieux. | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/vente-dobjets-precieux-quelle | 23/12/2026 | élevé |
| microFoncier | plafond 15 000, abattement 30 | Location vide : loyers bruts maximum et abattement forfaitaire. | https://www.service-public.gouv.fr/particuliers/vosdroits/F1991 | 23/12/2026 | élevé |
| microBicMeuble | revenus2025 77 700, revenus2026 83 600, abattement 50 | Location meublée de longue durée au régime micro. | https://bofip.impots.gouv.fr/bofip/14765-PGP.html/ACTU-2025-00127 | 23/12/2026 | élevé |
| plusValueImmobiliere | impot 19, sociaux 17,2, exonerationImpot 22, exonerationSociaux 30 | Hors résidence principale, qui est exonérée. | https://www.service-public.gouv.fr/particuliers/vosdroits/F10864 | 23/12/2026 | élevé |
| donEnfant | montant 100 000, tousLes 15 | Par parent et par enfant, sans droits à payer. | https://www.impots.gouv.fr/particulier/questions/que-puis-je-donner-mes-enfants-petits-enfants-sans-avoir-payer-de-droits | 23/12/2026 | élevé |
| donArgent | montant 31 865, tousLes 15 | Don d’argent en plus, si le donateur a moins de 80 ans et le bénéficiaire est majeur. | https://www.impots.gouv.fr/particulier/dons-exoneres | 23/12/2026 | élevé |
| ifi | seuil 1 300 000, abattementResidence 30 | Patrimoine immobilier net. Le barème démarre à 800 000 € une fois le seuil dépassé. | https://www.impots.gouv.fr/particulier/calcul-de-lifi | 23/12/2026 | élevé |
| tauxEffort | part 35, duree 25 | Mensualités de crédit, assurance comprise, rapportées aux revenus. | https://www.economie.gouv.fr/hcsf/mesures/mesure-relative-loctroi-de-credits-immobiliers | 23/12/2026 | élevé |
| garantie | depots 100 000, titres 70 000, assuranceVie 70 000 | Par personne et par établissement. Livret A, LDDS et LEP sont garantis à part. | https://www.economie.gouv.fr/particuliers/garantie-bancaire-des-depots | 23/12/2026 | élevé |
| fraisDecouvert | parOperation 8, parMois 80, fragileParOperation 4, fragileParMois 20 | Plafonds des commissions d’intervention. | https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/compte-frais/les-frais-bancaires | 23/12/2026 | élevé |
| inflation | 2,8 % | Hausse des prix sur un an en novembre 2026. | https://www.insee.fr/fr/statistiques/9161375 | 23/12/2026 | élevé, valeur mensuelle à rafraîchir |

## 4. Plateformes

Critères : frais d’abord, puis largeur de l’offre. Aucun lien rémunéré. BoursoBank a deux lignes, car ses frais n’ont rien à voir entre la bourse et l’assurance vie : 22 lignes, 21 acteurs. Quand `coutAn` est inconnu, l’ordre du fichier sert de classement, du moins cher au plus cher pour un achat d’ETF.

| Acteur | Enveloppes | Frais retenus | coutAn | Source | Vérifié le | Confiance |
|---|---|---|---|---|---|---|
| Bourse Direct | pea, cto | ordre : Achat programmé : 0 € sur une sélection d’ETF. Sinon 0,99 € jusqu’à 500 €, 1,90 € jusqu’à 1 000 € ; garde : 0 € | 0 € | https://www.boursedirect.fr/fr/investissements-programmes | 23/12/2026 | moyen : offre récente, liste d’ETF variable |
| Trade Republic | pea, cto, crypto | ordre : Achat programmé : 0 €. Ordre ponctuel : 1 € ; garde : 0 € | 0 € | https://traderepublic.com/fr-fr/pea | 23/12/2026 | moyen : pages commerciales |
| BoursoBank, la bourse | pea, cto | ordre : Plan programmé : 0 €. Ordre ponctuel dans un PEA : 0,5 % au plus ; garde : 0 € ; gestion : 0,59 % par an sur le plan programmé | 3,8 € | https://www.boursobank.com/bourse/plan-epargne | 23/12/2026 | moyen : 0,59 % inclut peut-être les frais du fonds |
| XTB | pea, cto | ordre : 0 % jusqu’à 100 000 € par mois, puis 0,2 % ; garde : 0 € jusqu’à 250 000 € | null | https://www.xtb.com/fr/pea | 23/12/2026 | moyen |
| Lucya Cardif (assurancevie.com) | assurance-vie, per | ordre : 0,10 % au plus sur les ETF ; gestion : 0,50 % par an sur les unités de compte, 0,70 % sur le fonds euros ; versement : 0 % | 4,5 € | https://www.assurancevie.com/nos-contrats/assurance-vie/lucya-cardif/ | 23/12/2026 | élevé pour les frais, moyen pour l’achat programmé |
| Linxea Spirit 2 et Spirit PER | assurance-vie, per | ordre : 0,06 % sur les ETF ; gestion : 0,50 % par an sur les unités de compte, jusqu’à 2 % sur les fonds euros ; versement : 0 % | null | https://www.linxea.com/assurance-vie/linxea-spirit-2/ | 23/12/2026 | élevé pour les frais, contradictoire pour l’achat programmé |
| BoursoBank, assurance vie et PER | assurance-vie, per | gestion : Assurance vie : 0,75 % par an au plus sur les unités de compte. PER Matla : 0,50 % | null | https://www.boursobank.com/brochure-tarifaire/epargne-et-placements-financiers | 23/12/2026 | élevé |
| Placement-direct | assurance-vie, per | ordre : 0,10 % sur les ETF ; gestion : 0,50 % par an sur les fonds, 0,80 % sur les ETF, 0,60 % dans le PER | null | https://www.placement-direct.fr/assurance-vie/placement-direct-vie | 23/12/2026 | moyen : pages d’âges différents |
| Fortuneo | pea, cto, assurance-vie, per | ordre : Un ordre gratuit par mois jusqu’à 500 €, puis 0,35 % ; garde : 0 € ; gestion : Assurance vie : 0,75 % par an sur les unités de compte | null | https://www.fortuneo.fr/bourse/tarifs | 23/12/2026 | moyen |
| Saxo | pea, cto | ordre : 0,08 %, 2 € au moins, 0,5 % au plus dans un PEA. Plan programmé : 0 € à l’achat ; garde : 0 € | null | https://www.home.saxo/fr-fr/products/autoinvest-b | 23/12/2026 | moyen : page officielle des tarifs illisible |
| Yomoni | assurance-vie, pea, cto, per | ordre : 0 € ; gestion : 1,6 % par an au plus, tout compris. PER : jusqu’à 2,2 % ; versement : 0 € | null | https://www.yomoni.fr/tarifs | 23/12/2026 | élevé |
| Bitpanda | crypto | ordre : 0,99 % sur le bitcoin, 1,49 % sur les autres, 2,49 % sur les plus petites ; garde : 0 € ; versement : 0 € | null | https://support.bitpanda.com/hc/en-us/articles/360000902525 | 23/12/2026 | élevé |
| Coinhouse | crypto | ordre : Achat 0,99 % par virement, 1,99 % par carte. Vente 1,29 % ; garde : 0 € ; versement : 0 € | null | https://cms-www.coinhouse.com/wp-content/uploads/2026/08/CH_-GrilleTarifaire_Web_FR_AUG26.pdf | 23/12/2026 | élevé, grille du 18/08/2026 |
| Kraken | crypto | ordre : Achat simple 1 %. Version Pro : 0,40 à 0,80 % | null | https://www.kraken.com/en-fr/features/fee-schedule | 23/12/2026 | élevé |
| Paymium | crypto | ordre : Achat immédiat 1,49 %. Ordre à prix limité : 0,40 à 0,60 % ; versement : Carte : jusqu’à 3,5 % | null | https://www.paymium.com/en/pricing | 23/12/2026 | élevé |
| Bitstack | crypto | ordre : 1,50 % sous 250 € par mois, puis 1,25 % et 1 % ; versement : Carte : 0,70 % en plus | null | https://www.bitstack-app.com/en-FR/pricing | 23/12/2026 | élevé, grille de septembre 2026 |
| La Première Brique | crowdfunding | ordre : 0 € pour celui qui prête | null | https://www.lapremierebrique.fr/indicateurs-de-performance | 23/12/2026 | moyen : retards lus sur des sites tiers |
| Homunity | crowdfunding | ordre : 0 € pour celui qui prête | null | https://www.homunity.com/faq/risque-et-securite | 23/12/2026 | moyen : retards lus sur un site tiers |
| Iroko Zen | scpi | gestion : 14,4 % des loyers encaissés ; versement : 0 % à l’entrée | null | https://www.iroko.eu/nos-frais | 23/12/2026 | élevé |
| Corum Origin | scpi | gestion : 12,4 % des loyers encaissés ; versement : 11,96 % à l’entrée, compris dans le prix de la part | null | https://www.corum.fr/nos-scpi/corum-origin/frais | 23/12/2026 | élevé, 12,4 % retenu contre 13,2 % sur une page ancienne |
| BullionVault | metaux | ordre : 0,5 % au plus par transaction ; garde : Or : 0,12 % par an, 4 dollars par mois au moins | null | https://or.bullionvault.fr/help/QuickStart.html | 23/12/2026 | élevé, page non datée |
| VeraCash | metaux | ordre : Achat : 3 % sur l’or, 7 % sur l’argent ; garde : 0,15 % par an | null | https://www.veracash.com/fr/tarifs | 23/12/2026 | élevé |

**Calcul de coutAn.** Douze achats de 100 € représentent 650 € investis en moyenne sur la première année.

- Bourse Direct et Trade Republic : 0 € de frais d’ordre en achat programmé, 0 € de garde, donc 0 €.
- BoursoBank : 0 € de frais d’ordre, mais 0,59 % par an, soit 650 × 0,59 % = 3,8 €. Ce coût monte avec la somme placée : environ 59 € par an pour 10 000 €.
- Lucya Cardif : 0,10 % sur 1 200 € (1,20 €) et 0,50 % par an sur 650 € (3,25 €), soit 4,5 €.
- Les frais internes des ETF et l’écart entre prix d’achat et de vente ne sont pas comptés. Tous les autres sont à null, faute d’achat programmé d’ETF confirmé ou parce qu’il n’y a pas d’ETF.
- Attention pour l’écran : `coutAn` parle d’ETF. Pour la crypto, l’or, les SCPI et le crowdfunding, il faut afficher les frais en texte, pas ce nombre.

**Agréments vérifiés sur les listes de l’AMF.** Crypto (https://www.amf-france.org/fr/espace-epargnants/proteger-son-epargne/listes-blanches) : Coinhouse A2026-013, Bitstack A2025-003, Paymium A2026-018 ; passeports européens pour Bitpanda (Autriche), Kraken (Irlande) et Trade Republic (Allemagne). Financement participatif (https://protectepargne.amf-france.org/acteurs-listes-blanches/psfp) : La Première Brique FP-2023-15, Homunity FP-2023-31.

**Laissés dehors.** Binance : ancien enregistrement français caduc depuis le 02/07/2026 et aucun agrément MiCA trouvé. Coinbase : agréée au Luxembourg, mais frais non confirmés. Meria : agréée (A2026-020), frais non cherchés. Godot & Fils : tarifs non trouvés. ClubFunding : agréée, non retenue faute de place.

## 5. Questions fréquentes

349 questions, dont 219 avec source et date dans `faq.js`. Les autres sont des explications, des modes d’emploi ou des exemples de calcul, sans vérification extérieure. Sources propres à la FAQ :

| Question | Source | Vérifié le |
|---|---|---|
| Je suis à découvert tous les mois, par où commencer ? | https://solidarites.gouv.fr/point-conseil-budget-pcb | 23/12/2026 |
| Prendre un crédit pour combler mon découvert, bonne idée ? | https://solidarites.gouv.fr/point-conseil-budget-pcb | 23/12/2026 |
| Ma banque me prélève des frais, c’est normal ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/compte-frais/les-frais-bancaires | 23/12/2026 |
| Ma banque me demande des justificatifs pour un découvert, c’est normal ? | https://www.service-public.gouv.fr/particuliers/actualites/A18569 | 23/12/2026 |
| Je n’arrive plus à rembourser mes crédits, que faire ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/dossier-surendettement | 23/12/2026 |
| Je ne peux pas payer mon loyer, que faire ? | https://solidarites.gouv.fr/point-conseil-budget-pcb | 23/12/2026 |
| Je veux quitter un conjoint violent, sans argent : qui peut m’aider ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F12544 | 24/12/2026 |
| Comment bien répartir mon argent dans le mois ? | https://www.mesquestionsdargent.fr/budget/cest-quoi-la-regle-des-503020-pour-gerer-son-budget | 24/12/2026 |
| Le crédit renouvelable, c’est quoi le piège ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F2436 | 24/12/2026 |
| Regrouper tous mes crédits en un seul, bonne idée ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/credit-regroupement-credits | 24/12/2026 |
| Je suis fiché à la Banque de France, ça change quoi ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/fichiers-incident-bancaire/fichier-incidents-remboursement-credits | 24/12/2026 |
| Aucune banque ne veut m’ouvrir un compte, que faire ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/faire-valoir-droit-au-compte-bancaire | 24/12/2026 |
| Je n’ai plus rien pour manger, que faire ? | https://solidarites.gouv.fr/les-distributions-de-colis-alimentaires-ou-paniers-alimentaires | 24/12/2026 |
| Je ne sais pas où dormir ce soir, qui appeler ? | https://www.ecologie.gouv.fr/dossiers/comment-faciliter-lacces-logement/lhebergement-durgence-solution-temporaire-personnes | 24/12/2026 |
| On va m’expulser de mon logement, que faire ? | https://www.ecologie.gouv.fr/politiques-publiques/prevention-expulsions-treve-hivernale | 24/12/2026 |
| On va me couper l’électricité ou le gaz, que faire ? | https://www.energie-info.fr/fiche_pratique/jai-des-difficultes-de-paiement/ | 24/12/2026 |
| Un huissier vient ou m’écrit, que faire ? | https://www.inc-conso.fr/content/que-faire-si-vous-recevez-la-visite-dun-commissaire-de-justice-ou-huissier-de-justice | 24/12/2026 |
| Une société de recouvrement me harcèle, que faire ? | https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/recouvrement-amiable-de-creances-les-regles-connaitre | 24/12/2026 |
| Un proche cache ou prend mon argent, que faire ? | https://www.economie.gouv.fr/violence-economique | 24/12/2026 |
| Mon ex a vidé notre compte joint, que faire ? | https://www.banque-france.fr/fr/foire-aux-questions-comptes-collectifs | 24/12/2026 |
| Combien de temps dure un dossier de surendettement ? | https://www.banque-france.fr/fr/foire-aux-questions-dossier-de-surendettement | 24/12/2026 |
| Mon dossier de surendettement est déposé, je fais quoi en attendant ? | https://www.banque-france.fr/fr/foire-aux-questions-dossier-de-surendettement | 24/12/2026 |
| Mon dossier de surendettement a été refusé, je fais quoi ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F34642 | 24/12/2026 |
| C’est quoi le reste à vivre ? | https://www.banque-france.fr/system/files/2026-04/Typologie-surendettement-2025.pdf | 24/12/2026 |
| On a saisi mon compte, que doit-on me laisser ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/compte-frais/solde-bancaire-insaisissable-sbi | 24/12/2026 |
| Est-ce qu’on peut effacer mes dettes ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F16978 | 24/12/2026 |
| C’est quoi un Point conseil budget ? | https://www.mesquestionsdargent.fr/budget/se-faire-aider/quest-ce-que-les-points-conseil-budget-pcb | 24/12/2026 |
| Ma banque ferme mon compte, que faire ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/compte-frais/avoir-gerer-cloturer-compte | 24/12/2026 |
| On me propose un crédit pour rembourser mes dettes, j’accepte ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/credit-regroupement-credits | 24/12/2026 |
| C’est quoi l’offre pour les clients fragiles ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/compte-frais/le-plafonnement-des-frais-bancaires-et-loffre-clientele-fragile | 24/12/2026 |
| Je travaille à mon compte, combien garder pour l’Urssaf ? | https://mon-entreprise.urssaf.fr/simulateurs/auto-entrepreneur | 24/12/2026 |
| Puis-je avoir l’APL si je ne suis pas sur le bail ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F34661 | 25/12/2026 |
| Le chèque énergie arrive-t-il tout seul ou faut-il le demander ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/comment-beneficier-du-cheque-energie | 25/12/2026 |
| L’allocation de rentrée scolaire, c’est à partir de quel âge ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F1878 | 25/12/2026 |
| Quel jour la Caf verse-t-elle les allocations ? | https://www.caf.fr/allocataires/actualites/actualites-nationales/calendrier-2027-mois-par-mois-la-date-des-versements-de-la-caf | 25/12/2026 |
| La prime à la naissance arrive-t-elle avant ou après l’accouchement ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F2550 | 25/12/2026 |
| Ai-je droit au RSA avant 25 ans ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F286 | 25/12/2026 |
| Quand la bourse du Crous est-elle versée ? | https://www.etudiant.gouv.fr/fr/quand-la-bourse-est-elle-versee-2968 | 25/12/2026 |
| En apprentissage, est-ce qu’on paie des impôts ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F11249 | 25/12/2026 |
| Combien sont payées les heures sup ? | https://travail-emploi.gouv.fr/les-heures-supplementaires-contreparties | 25/12/2026 |
| Les heures de nuit sont-elles payées plus ? | https://travail-emploi.gouv.fr/le-travail-de-nuit | 25/12/2026 |
| En arrêt maladie, est-ce que je touche mon salaire ? | https://www.ameli.fr/assure/remboursements/indemnites-journalieres-maladie-maternite-paternite/indemnites-journalieres-pour-maladie/arret-maladie-salarie | 25/12/2026 |
| Si je passe à 80 %, je perds combien ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F486 | 25/12/2026 |
| La prime d’activité, qui y a droit et comment la demander ? | https://www.caf.fr/allocataires/aides-et-demarches/droits-et-prestations/vie-professionnelle/la-prime-d-activite | 25/12/2026 |
| J’ai plusieurs employeurs, dois-je tout déclarer ? | https://www.impots.gouv.fr/particulier/questions/mes-salaires-ou-mes-pensions-ne-sont-pas-preremplis-que-faire | 25/12/2026 |
| J’ai fait un petit boulot au noir, qu’est-ce que je risque ? | https://travail-emploi.gouv.fr/les-droits-du-salarie-victime-de-travail-illegal | 25/12/2026 |
| Faut-il déclarer les paniers repas aux impôts ? | https://www.impots.gouv.fr/particulier/questions/mes-remboursements-de-frais-de-grands-deplacements-et-mes-primes-de-paniers | 25/12/2026 |
| Où trouver mon quotient familial de la Caf ? | https://www.caf.fr/allocataires/actualites/la-caf-et-vous/comment-obtenir-son-quotient-familial-qf | 25/12/2026 |
| Peut-on ouvrir un compte bancaire avant 18 ans ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F21035 | 25/12/2026 |
| J’ai donné de l’argent à mon petit-enfant pour son anniversaire, faut-il le déclarer ? | https://www.impots.gouv.fr/particulier/questions/jai-fait-un-cadeau-loccasion-dun-evenement-particulier-doit-il-etre-declare | 25/12/2026 |
| Un proche me prête de l’argent, faut-il le déclarer ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/emprunter-et-sassurer/pret-entre-particuliers-quelques-conseils-de-prudence | 25/12/2026 |
| Dois-je déclarer mes ventes sur Vinted ou Leboncoin ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mon-impot-sur-le-revenu/vente-de-biens-personnels-faut-il-declarer-ces-revenus | 25/12/2026 |
| Si je paie mon amende vite, est-ce moins cher ? | https://www.amendes.gouv.fr/fr/tai/faq | 25/12/2026 |
| Prélèvement rejeté, ça veut dire quoi ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/compte-frais/les-frais-bancaires | 25/12/2026 |
| C’est quoi un prélèvement ? | https://www.banque-france.fr/fr/foire-aux-questions-le-prelevement-sepa | 25/12/2026 |
| Ai-je le droit de garder beaucoup d’argent liquide chez moi ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F10999 | 25/12/2026 |
| En garde alternée, qui déclare les enfants aux impôts ? | https://www.impots.gouv.fr/particulier/questions/nous-sommes-separes-comment-declarer-les-enfants-charge | 25/12/2026 |
| Puis-je déduire de mes impôts la pension versée pour mon enfant ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mon-impot-sur-le-revenu/impot-tout-savoir-sur-la-deduction-des-pensions-alimentaires | 25/12/2026 |
| Ma nounou, c’est à moi de la déclarer ? | https://www.urssaf.fr/accueil/services/services-particuliers/service-pajemploi.html | 25/12/2026 |
| Le crédit d’impôt pour la garde d’enfant rembourse-t-il tout ? | https://www.impots.gouv.fr/particulier/questions/je-fais-garder-mon-jeune-enfant-lexterieur-du-domicile-que-puis-je-deduire | 25/12/2026 |
| Je joue ou je trade trop, qui peut m’aider ? | https://www.joueurs-info-service.fr/Actualites/Joueurs-info-service-change-ses-horaires | 25/12/2026 |
| On me propose une isolation à 1 € et on veut mon numéro fiscal, c’est une arnaque ? | https://france-renov.gouv.fr/fraudes | 25/12/2026 |
| On me demande de l’argent d’avance pour un crédit, c’est normal ? | https://www.abe-infoservice.fr/fr/prevention-arnaques/savoir-detecter-une-arnaque/les-faux-produits-proposes/attention-aux-faux-rachats-de-credit | 25/12/2026 |
| Il me reste presque rien, comment tenir jusqu’à la paye ? | https://code.travail.gouv.fr/information/demande-dacompte-ou-davance-sur-salaire-les-regles-a-savoir | 25/12/2026 |
| Qui peut m’aider à remplir mes papiers ? | https://www.france-services.gouv.fr/demarches-et-services | 25/12/2026 |
| Un proche est mort, par quoi commencer pour l’argent ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F16507 | 25/12/2026 |
| Le compte est bloqué, comment payer les obsèques ? | https://www.justice.fr/fiche/payer-frais-obseques | 25/12/2026 |
| Quel délai pour déclarer une succession ? | https://www.impots.gouv.fr/particulier/questions/quand-dois-je-deposer-les-declarations-de-revenu-et-de-succession-en-cas-de | 25/12/2026 |
| Concubins, pacsés, mariés : qui hérite de l’autre ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F904?lang=en | 25/12/2026 |
| L’Aspa est-elle reprise sur l’héritage de mes enfants ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F16871 | 25/12/2026 |
| Assurance obsèques, à quoi faire attention ? | https://www.abe-infoservice.fr/fr/assurance/assurance-obseques/quoi-faut-il-faire-attention-avant-de-souscrire-un-contrat-obseques | 25/12/2026 |
| Gros travaux de copropriété, peut-on étaler ? | https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000025577030 | 25/12/2026 |
| La taxe d’habitation existe-t-elle encore ? | https://www.impots.gouv.fr/particulier/questions/pourquoi-ai-je-recu-un-avis-de-taxe-dhabitation-payer-alors-que-cette-taxe | 25/12/2026 |
| Dois-je déclarer mon compte à l’étranger ? | https://www.impots.gouv.fr/particulier/questions/dois-je-declarer-mon-compte-paypal-ou-un-compte-bancaire-ouvert-letranger-et | 25/12/2026 |
| Puis-je quitter mon assurance ou ma mutuelle quand je veux ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/emprunter-et-sassurer/assurance-habitation-auto-complementaire-sante-comment-resilier-son-contrat | 25/12/2026 |
| En congé maternité, qui me paie et combien ? | https://www.ameli.fr/assure/remboursements/indemnites-journalieres-maladie-maternite-paternite/indemnites-journalieres-et-prestations-maternite-paternite-adoption/conge-maternite-salariee | 25/12/2026 |
| Le congé paternité, combien de jours et qui paie ? | https://www.ameli.fr/assure/droits-demarches/famille/maternite-paternite-adoption/conge-paternite-accueil-enfant | 25/12/2026 |
| Ai-je droit au minimum vieillesse, l’Aspa ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F16871 | 25/12/2026 |
| L’aide de 500 € au permis pour les apprentis existe-t-elle encore ? | https://www.service-public.gouv.fr/particuliers/actualites/A18840 | 25/12/2026 |
| J’ai oublié ma déclaration trimestrielle à la Caf, que faire ? | https://www.caf.fr/allocataires/actualites/actualites-nationales/pensez-faire-votre-declaration-trimestrielle | 25/12/2026 |
| En intérim, ai-je droit à la prime d’activité, et que faire quand la mission s’arrête ? | https://www.francetravail.fr/candidat/mes-droits-aux-aides-et-allocati/lessentiel-a-savoir-sur-lallocat/ai-je-droit-a-lallocation-chomag.html | 25/12/2026 |
| Si je reprends à temps plein, quelles aides vont baisser ? | https://www.caf.fr/allocataires/aides-et-demarches/ma-situation/vie-professionnelle/je-beneficie-du-rsa-et-j-ai-trouve-du-travail | 25/12/2026 |
| Quand déclarer mon chiffre d’affaires en micro-entreprise ? | https://www.autoentrepreneur.urssaf.fr/portail/accueil/sinformer-sur-le-statut/lessentiel-du-statut.html | 25/12/2026 |
| Le Cesu, c’est quoi et comment ça marche ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F13607 | 25/12/2026 |
| J’ai signé à la maison pour des panneaux solaires ou des travaux, puis-je annuler ? | https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/faq-contrats-conclus-hors-etablissement-et-demarchage-domicile | 25/12/2026 |
| Comment envoyer de l’argent à l’étranger au meilleur prix ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/mieux-connaitre-moyens-paiement/virement-international | 25/12/2026 |
| Est-ce que je peux déposer des espèces à la banque sans problème ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F10999 | 25/12/2026 |
| À partir de combien de rejets la banque me fiche-t-elle ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/fichiers-incident-bancaire/fichier-incidents-remboursement-credits | 25/12/2026 |
| Une dette s’efface-t-elle au bout de deux ans si je ne réponds pas ? | https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/delais-de-prescription | 25/12/2026 |
| Mon enfant me demande une procuration sur mon compte, est-ce une bonne idée ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F1474 | 25/12/2026 |
| Combien coûte un bébé la première année ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F2552 | 25/12/2026 |
| Peut-on encore échanger des francs, et combien valent-ils en euros ? | https://www.economie.gouv.fr/dgfip/tableau-des-parites-euro-monnaies-des-douze-pays | 25/12/2026 |
| Combien garder de côté pour les coups durs ? | https://www.mesquestionsdargent.fr/epargne-et-placements/pourquoi-epargner/lepargne-de-precaution-indispensable-pour-les-imprevus | 23/12/2026 |
| Mon Livret A est plein, je fais quoi ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F2365 | 23/12/2026 |
| Est-ce que j’ai droit au LEP ? | https://www.service-public.gouv.fr/particuliers/actualites/A18261 | 23/12/2026 |
| Est-ce que je perds de l’argent sur mon Livret A ? | https://www.insee.fr/fr/statistiques/9161375 | 23/12/2026 |
| Dois-je rembourser mon crédit ou investir ? | https://www.service-public.gouv.fr/particuliers/actualites/A18000 | 23/12/2026 |
| Si ma banque fait faillite, je perds tout ? | https://www.economie.gouv.fr/particuliers/garantie-bancaire-des-depots | 23/12/2026 |
| C’est quoi un fonds euros ? | https://acpr.banque-france.fr/system/files/2026-06/20260630_AS180_revalorisation_2025.pdf | 23/12/2026 |
| Ouvrir un PEL en 2026, ça vaut le coup ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/plan-epargne-logement-pel-comment-ca-marche | 23/12/2026 |
| C’est quoi le Livret A, et combien il rapporte ? | https://www.service-public.gouv.fr/particuliers/actualites/A18000 | 24/12/2026 |
| C’est quoi le LDDS ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/livret-de-developpement-durable-et-solidaire-ldds-comment-ca-marche | 24/12/2026 |
| C’est quoi l’inflation ? | https://www.insee.fr/fr/statistiques/9161375 | 24/12/2026 |
| Comment protéger mon épargne ? | https://www.economie.gouv.fr/particuliers/garantie-bancaire-des-depots | 24/12/2026 |
| Comment mettre de côté pour mon enfant ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quels-produits-depargne-pouvez-vous | 24/12/2026 |
| C’est quoi une assurance vie ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quelle-est-la-fiscalite-de-lassurance-vie | 24/12/2026 |
| À 16 ans, mon enfant peut-il retirer l’argent de son Livret A sans moi ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F2365 | 25/12/2026 |
| Que deviennent les livrets d’une personne décédée ? | https://www.justice.fr/fiche/devient-compte-bancaire-cas-deces | 25/12/2026 |
| C’est quoi, la règle des quinzaines ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/epargne/livret-a | 25/12/2026 |
| Qui peut ouvrir un Livret A ? | https://www.justice.fr/fiche/livret | 25/12/2026 |
| L’argent d’une assurance vie est-il bloqué pendant 8 ans ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/pourquoi-souscrire-un-contrat-dassurance-vie | 25/12/2026 |
| Le Livret A est-il compatible avec l’islam ? Existe-t-il des placements halal ? | https://www.lafinancepourtous.com/decryptages/finance-et-societe/nouvelles-economies/finance-islamique/origines-et-fondements-de-la-finance-islamique/ | 25/12/2026 |
| Mon conseiller touche-t-il une commission sur les unités de compte ? | https://www.lafinancepourtous.com/pratique/placements/assurance-vie/quels-sont-les-frais-preleves/ | 25/12/2026 |
| Combien puis-je donner à mes enfants sans impôt ? | https://www.impots.gouv.fr/particulier/questions/que-puis-je-donner-mes-enfants-petits-enfants-sans-avoir-payer-de-droits | 23/12/2026 |
| L’assurance vie sert-elle à transmettre ? | https://www.impots.gouv.fr/particulier/questions/je-suis-beneficiaire-dune-assurance-vie-comment-la-declarer | 23/12/2026 |
| Comment repérer une arnaque au placement ? | https://protectepargne.amf-france.org/s-informer/faq | 23/12/2026 |
| J’ai hérité ou reçu une grosse somme, je fais quoi ? | https://www.economie.gouv.fr/particuliers/garantie-bancaire-des-depots | 24/12/2026 |
| Acheter de l’or, bonne idée ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/vente-dobjets-precieux-quelle | 24/12/2026 |
| Combien d’impôt sur l’héritage d’un parent ? | https://www.economie.gouv.fr/particuliers/preparer-ma-retraite-et-ma-succession/droits-de-succession-que-devez-vous-payer-sur-votre-part | 25/12/2026 |
| C’est quoi, l’indivision ? | https://www.economie.gouv.fr/particuliers/preparer-ma-retraite-et-ma-succession/succession-quest-ce-que-lindivision | 25/12/2026 |
| Un héritier peut-il garder la maison sans payer les autres ? | https://www.economie.gouv.fr/particuliers/preparer-ma-retraite-et-ma-succession/succession-quest-ce-que-lindivision | 25/12/2026 |
| Usufruit et nue-propriété, ça veut dire quoi ? | https://www.economie.gouv.fr/particuliers/preparer-ma-retraite-et-ma-succession/tout-savoir-sur-le-demembrement-de-propriete | 25/12/2026 |
| L’assurance vie après 70 ans, encore utile ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quelle-est-la-fiscalite-de-lassurance-vie | 25/12/2026 |
| Une holding, à quoi ça sert ? | https://bpifrance-creation.fr/sites/default/files/encyclopedie/file/80/0/30.montage_par_holding.99800.pdf | 25/12/2026 |
| Combien vaut ma petite entreprise ? | https://bpifrance-creation.fr/encyclopedie/reprendre-entreprise-etapes/diagnostiquer-evaluer/evaluation-dentreprise | 25/12/2026 |
| Puis-je refuser un héritage ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F1199 | 25/12/2026 |
| C’est quoi un ETF ? | https://www.lafinancepourtous.com/pratique/placements/produits-de-gestion-collective-opc/trackers/que-sont-les-trackers/ | 23/12/2026 |
| PEA ou assurance vie ? | https://www.impots.gouv.fr/particulier/questions/jai-un-plan-depargne-en-actions-pea-les-retraits-sont-ils-imposables | 23/12/2026 |
| PEA ou compte-titres ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement-forfaitaire-unique-pfu | 23/12/2026 |
| Puis-je retirer l’argent de mon PEA quand je veux ? | https://www.impots.gouv.fr/particulier/questions/jai-un-plan-depargne-en-actions-pea-les-retraits-sont-ils-imposables | 23/12/2026 |
| Combien rapporte la bourse, en vrai ? | https://www.msci.com/documents/10199/255599/msci-world-high-dividend-yield-index-eur-net.pdf | 23/12/2026 |
| Puis-je changer de banque sans perdre l’ancienneté de mon PEA ? | https://www.lafinancepourtous.com/2020/02/19/pea-les-frais-de-transaction-de-gestion-et-de-transfert-plafonnes/ | 23/12/2026 |
| Faut-il beaucoup d’argent pour commencer en bourse ? | https://www.boursobank.com/bourse/plan-epargne | 23/12/2026 |
| C’est risqué, la bourse ? Je peux tout perdre ? | https://www.msci.com/documents/10199/255599/msci-world-high-dividend-yield-index-eur-net.pdf | 24/12/2026 |
| C’est quoi une action ? | https://www.economie.gouv.fr/facileco/la-bourse-quoi-ca-sert | 24/12/2026 |
| C’est quoi une obligation ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/placements-quest-ce-quune-obligation | 24/12/2026 |
| C’est quoi un dividende ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement-forfaitaire-unique-pfu | 24/12/2026 |
| C’est quoi un PEA ? | https://www.impots.gouv.fr/particulier/questions/jai-un-plan-depargne-en-actions-pea-les-retraits-sont-ils-imposables | 24/12/2026 |
| C’est quoi un compte-titres ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement-forfaitaire-unique-pfu | 24/12/2026 |
| C’est quoi une plus-value ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement-forfaitaire-unique-pfu | 24/12/2026 |
| Comment choisir une plateforme ou un courtier ? | https://www.amf-france.org/fr/espace-epargnants/proteger-son-epargne/listes-blanches | 24/12/2026 |
| Peut-on vivre du trading ? | https://www.amf-france.org/sites/institutionnel/files/contenu_simple/rapport_etude_analyse/epargne_prestataire/Etude%20des%20resultats%20des%20investisseurs%20particuliers%20sur%20le%20trading%20de%20CFD%20et%20de%20Forex%20en%20France.pdf | 24/12/2026 |
| Quel est le plafond du PEA, et que faire s’il est plein ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quest-ce-que-le-plan-depargne-en-actions-pea | 25/12/2026 |
| Les ETF synthétiques sont-ils dangereux ? | https://www.amf-france.org/sites/institutionnel/files/contenu_simple/lettre_ou_cahier/risques_tendances/Les%20ETF%20%20caracteristiques,%20etat%20des%20lieux%20et%20analyse%20des%20risques%20-%20Le%20cas%20du%20marche%20francais.pdf | 25/12/2026 |
| Un fonds ISR, est-ce vraiment responsable ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/label-investissement-socialement-responsable-isr-comment-ca-marche | 25/12/2026 |
| Effet de levier, peut-on tout perdre ? | https://www.abe-infoservice.fr/fr/epargne/autres-placements-risque/trading-en-ligne-forex-crypto-actifs-produits-derives-sur-crypto-actifs-cfd-de-quoi-parle-t | 25/12/2026 |
| Faut-il vivre en France pour avoir un PEA ? | https://www.impots.gouv.fr/international-particulier/questions/puis-je-garder-mon-pea-plan-depargne-en-actions | 25/12/2026 |
| ETF Monde ou S&P 500, quelle différence ? | https://www.msci.com/indexes/index/990100/msci-world-index | 25/12/2026 |
| Le PEA jeune, c’est pour qui ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F2385 | 25/12/2026 |
| Ordre au marché ou ordre à cours limité, quelle différence ? | https://www.amf-france.org/fr/espace-epargnants/comprendre-les-marches-financiers/les-ordres-de-bourse/choisir-et-passer-un-ordre-de-bourse-ce-quil-faut-savoir | 25/12/2026 |
| Vendre à découvert, c’est quoi et qu’est-ce que je risque ? | https://www.lafinancepourtous.com/decryptages/marches-financiers/produits-financiers/vente-a-decouvert/ | 25/12/2026 |
| ETF capitalisant ou distribuant, que deviennent les dividendes ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/comment-investir-dans-les-etf | 25/12/2026 |
| Un call ou un put en bourse, comment ça marche ? | https://www.amf-france.org/fr/espace-epargnants/comprendre-les-produits-financiers/produits-complexes/options | 25/12/2026 |
| Un dividende est-il garanti ? C’est quoi la date de détachement ? | https://www.amf-france.org/fr/le-mediateur-de-lamf/journal-de-bord-du-mediateur/dossiers-du-mois/quelle-date-sapprecie-la-qualite-dactionnaire-permettant-de-beneficier-du-droit-au-dividende-qui-y | 25/12/2026 |
| Peut-on avoir deux PEA, ou deux LDDS dans un même foyer ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F2385 | 25/12/2026 |
| C’est quoi la flat tax de 31,4 % ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement-forfaitaire-unique-pfu | 23/12/2026 |
| Flat tax ou barème, que cocher sur ma déclaration ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/comment-fonctionne-le-prelevement-forfaitaire-unique-pfu | 23/12/2026 |
| Je change de tranche, je vais tout perdre en impôt ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F1419 | 23/12/2026 |
| Quels livrets ne sont pas taxés ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/tout-savoir-sur-les-produits-depargne | 23/12/2026 |
| Combien d’impôt si je retire de mon assurance vie ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quelle-est-la-fiscalite-de-lassurance-vie | 23/12/2026 |
| J’ai vendu à perte, est-ce que ça sert à quelque chose ? | https://www.impots.gouv.fr/particulier/questions/j-ai-realise-une-moins-value-mobiliere-comment-est-elle-prise-en-compte | 23/12/2026 |
| Quel impôt si je revends de l’or ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mes-autres-impots-et-taxes/vente-dobjets-precieux-quelle | 23/12/2026 |
| Quand et comment déclarer mes revenus ? | https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mon-impot-sur-le-revenu/impot-sur-le-revenu-le-calendrier-de-la-declaration-en-2026 | 24/12/2026 |
| C’est quoi le prélèvement à la source ? | https://www.impots.gouv.fr/gerer-mon-prelevement-la-source-1 | 24/12/2026 |
| Comment payer moins d’impôts, sans tricher ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/beneficier-daides-et-de-reductions-dimpots/particuliers-les-reductions-et-credits-dimpot-auxquels-vous-pouvez-pretendre | 24/12/2026 |
| Mes dons aux associations font-ils baisser mon impôt ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/beneficier-daides-et-de-reductions-dimpots/dons-aux-associations-quelle-reduction-dimpot-avez-vous-droit | 25/12/2026 |
| J’ai vendu un bien à l’étranger, la France le taxe-t-elle ? | https://www.impots.gouv.fr/international-particulier/questions/je-vends-un-bien-immobilier-letranger-la-plus-value-est-elle | 25/12/2026 |
| Impatrié, ai-je droit à moins d’impôt ? | https://www.impots.gouv.fr/sites/default/files/media/1_metier/5_international/EV_part/0_transverse/fiche_technique_impatries_fr.pdf | 25/12/2026 |
| Frais réels ou abattement de 10 % : que choisir ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F1989 | 25/12/2026 |
| Se pacser ou se marier, est-ce que ça baisse les impôts ? | https://www.impots.gouv.fr/particulier/je-me-marie-je-me-pacse | 25/12/2026 |
| Combien puis-je emprunter pour acheter ? | https://www.economie.gouv.fr/hcsf/mesures/mesure-relative-loctroi-de-credits-immobiliers | 23/12/2026 |
| Combien prévoir pour les frais de notaire ? | https://www.carnot.notaires.fr/detailarticle.php?article=match-neuf-ou-ancien | 23/12/2026 |
| Vaut-il mieux louer ou acheter ? | https://www.carnot.notaires.fr/detailarticle.php?article=match-neuf-ou-ancien | 23/12/2026 |
| C’est quoi une SCPI ? | https://www.aspim.fr/content/uploads/2026/02/ASPIM_CP-4T-2025_V4.pdf | 23/12/2026 |
| Le crowdfunding immobilier à 10 %, c’est sérieux ? | https://www.forvismazars.com/fr/fr/a-propos/communiques-de-presse/communiques-de-presse-2026/cp-mars-2026-barometre-du-crowdfunding-2025 | 23/12/2026 |
| Louer vide ou meublé, que dit l’impôt ? | https://bofip.impots.gouv.fr/bofip/14765-PGP.html/ACTU-2025-00127 | 23/12/2026 |
| Je vends mon logement, je paie un impôt sur le gain ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F10864 | 23/12/2026 |
| Rembourser mon prêt immobilier en avance, ça coûte combien ? | https://www.economie.gouv.fr/particuliers/emprunter-et-sassurer/rembourser-son-credit-immobilier-avant-le-terme-comment-ca | 23/12/2026 |
| Faut-il un apport pour acheter ? | https://www.banque-france.fr/fr/a-votre-service/particuliers/connaitre-pratiques-bancaires-assurance/credit/credit-immobilier | 24/12/2026 |
| Puis-je changer l’assurance de mon prêt ? | https://www.economie.gouv.fr/particuliers/emprunter-et-sassurer/achat-immobilier-pouvez-vous-changer-dassurance-emprunteur | 24/12/2026 |
| Le viager, comment ça marche ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/investir-dans-limmobilier/le-viager-comment-ca-marche | 25/12/2026 |
| Le PTZ, qui y a droit et quand le demander ? | https://www.economie.gouv.fr/particuliers/emprunter-et-sassurer/pret-taux-zero-ptz-tout-ce-quil-faut-savoir | 25/12/2026 |
| Peut-on emprunter avec un CDI récent ou à l’essai ? | https://www.lesclesdelabanque.com/particulier/lexamen-de-votre-demande-de-credit/ | 25/12/2026 |
| Mon locataire ne paie plus, que faire ? | https://www.justice.fr/fiche/loyers-impayes-expulsion-locataire | 25/12/2026 |
| Peut-on encore louer un logement classé F ou G ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/investir-dans-limmobilier/ce-quil-faut-savoir-sur-le-diagnostic-de-performance-energetique-dpe | 25/12/2026 |
| Location, régime réel ou micro ? | https://www.justice.fr/fiche/impot-revenu-revenus-locatifs-location-non-meublee | 25/12/2026 |
| Que peut-on faire payer au locataire en plus du loyer ? | https://www.justice.fr/fiche/charges-payer-locataire-charges-locatives-charges-recuperables | 25/12/2026 |
| Quelle TVA pour des travaux chez un particulier : 5,5, 10 ou 20 % ? | https://www.impots.gouv.fr/professionnel/questions/quel-taux-de-tva-appliquer-pour-les-travaux-realises-dans-les-logements | 25/12/2026 |
| Renégocier ou faire racheter mon prêt immobilier, ça vaut le coup ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/credit-immobilier-comment-le-renegocier-ou-le-faire-racheter | 25/12/2026 |
| Comment sont taxées mes cryptos ? | https://www.impots.gouv.fr/particulier/questions/comment-declarer-les-plus-ou-moins-values-sur-cessions-dactifs-numeriques | 23/12/2026 |
| Mon compte crypto est à l’étranger, je dois le déclarer ? | https://www.impots.gouv.fr/sites/default/files/formulaires/3916/2026/3916_5454.pdf | 23/12/2026 |
| Comment savoir si une plateforme crypto est autorisée ? | https://www.amf-france.org/fr/espace-epargnants/proteger-son-epargne/listes-blanches | 23/12/2026 |
| C’est quoi le bitcoin ? | https://www.amf-france.org/sites/institutionnel/files/pdf/59191/fr/Investir_dans_le_bitcoin__prudence_!.pdf | 24/12/2026 |
| Est-ce que je peux tout perdre en crypto ? | https://www.amf-france.org/sites/institutionnel/files/pdf/59191/fr/Investir_dans_le_bitcoin__prudence_!.pdf | 24/12/2026 |
| À quel âge pourrai-je partir à la retraite ? | https://www.service-public.gouv.fr/particuliers/actualites/A18825 | 23/12/2026 |
| Comment connaître le montant de ma future retraite ? | https://www.info-retraite.fr/portail-info/services/mon-estimation-retraite | 23/12/2026 |
| Le PER, c’est quoi l’intérêt ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/comment-fonctionne-le-plan-depargne-retraite-individuel | 23/12/2026 |
| Puis-je récupérer mon PER avant la retraite ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F36526/0 | 23/12/2026 |
| PER ou assurance vie pour préparer ma retraite ? | https://www.impots.gouv.fr/particulier/epargne-retraite | 23/12/2026 |
| REER, 401k : que faire d’un plan de retraite étranger ? | https://www.canada.ca/en/revenue-agency/services/tax/individuals/topics/rrsps-related-plans/making-withdrawals/tax-rates-on-withdrawals.html | 25/12/2026 |
| J’ai travaillé dans plusieurs pays d’Europe, et ma retraite ? | https://www.cleiss.fr/particuliers/retraite/reglements.html | 25/12/2026 |
| Ai-je droit à une pension de réversion après un décès ? | https://www.info-retraite.fr/portail-info/fiches/pension-de-reversion | 25/12/2026 |
| Pourquoi le montant de ma retraite a-t-il changé ? | https://www.info-retraite.fr/portail-info/fiches/revalorisation | 25/12/2026 |
| Comment résilier mon abonnement ? | https://support.google.com/googleplay/answer/7018481?hl=fr&co=GENIE.Platform%3DAndroid | 23/12/2026 |
| Pourquoi « répartition type » et pas « conseil » ? | https://www.amf-france.org/sites/institutionnel/files/private/2024-02/doc-2008-23_vf4_3.pdf | 23/12/2026 |
| Peut-on mettre des cryptos dans un PEA ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/quest-ce-que-le-plan-depargne-en-actions-pea | 25/12/2026 |
| Si ma plateforme crypto ferme, je perds tout ? | https://www.amf-france.org/fr/espace-epargnants/actualites-mises-en-garde/entree-en-application-du-reglement-europeen-mica-quelles-consequences-pour-les-detenteurs-de-cryptos | 25/12/2026 |
| En intérim, les 10 % de fin de mission et de congés sont-ils déjà dans ma paye ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F11221 | 25/12/2026 |
| Le repas à 1 € au Crous, c’est pour tout le monde ? | https://www.info.gouv.fr/actualite/repas-a-1-euro-une-mesure-etendue-a-tous-les-etudiants | 25/12/2026 |
| Un euro, ça fait combien de francs CFA ? | https://www.banque-france.fr/fr/banque-de-france/partenariats-afrique-france | 25/12/2026 |
| J’ai retrouvé une assurance vie d’un proche décédé, est-ce trop tard ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F15269 | 25/12/2026 |
| Le livret de mon enfant, l’argent est à qui ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F21035 | 25/12/2026 |
| Mon ancien propriétaire ne me rend pas ma caution, que faire ? | https://www.service-public.gouv.fr/particuliers/vosdroits/F31269 | 25/12/2026 |
| Avec une rupture conventionnelle, ai-je droit au chômage ? | https://code.travail.gouv.fr/actualite/rupture-conventionnelle-et-chomage-les-nouvelles-durees-dindemnisation-a-partir-du-1er-septembre-2026 | 25/12/2026 |
| Combien puis-je donner à mes petits-enfants sans impôt ? | https://www.impots.gouv.fr/particulier/questions/que-puis-je-donner-mes-enfants-petits-enfants-sans-avoir-payer-de-droits | 25/12/2026 |
| Comment étaler le paiement de ma taxe foncière ? | https://www.impots.gouv.fr/particulier/questions/quelles-demarches-effectuer-pour-demander-un-delai-de-paiement | 25/12/2026 |
| Vaut-il mieux tout investir d’un coup ou petit à petit ? | https://www.morningstar.com.au/insights/personal-finance/251126/dollar-cost-averaging-vs-lump-sum-investing | 25/12/2026 |
| Quel livret ouvrir pour mon ado ? | https://www.economie.gouv.fr/particuliers/gerer-mon-argent/gerer-mon-budget-et-mon-epargne/livret-jeune-quelles-sont-ses-caracteristiques | 25/12/2026 |
| Un SMS me demande de payer pour ma carte Vitale, c’est vrai ? | https://www.quechoisir.org/actualite-assurance-maladie-l-arnaque-au-renouvellement-de-la-carte-vitale-fait-des-ravages-n100644/ | 25/12/2026 |

## 6. Ce que je n’ai pas pu confirmer

- **Aide d’urgence Caf ou MSA (violences conjugales)** : les pages officielles ne donnent pas le même montant. L’application n’en donne aucun.
- **Livret A en février 2027** : ni le taux, ni le montant exact du nouveau plafond, ni le décret.
- **Lois de finances et de financement de la Sécurité sociale pour 2027** : adoptées le 18/12/2026, mais le Conseil constitutionnel n’avait pas rendu sa décision. Elles peuvent changer dès janvier le barème de l’impôt (+2,2 % annoncé), les dons d’argent (70 000 € évoqués), l’amortissement en location meublée et le report des pertes en crypto. Rien de tout cela n’est dans l’application.
- **PER** : le plafond de 37 680 € vaut pour les versements de 2026. Une fiche affiche 38 448 €, sans doute pour 2027. L’avis d’impôt fait foi.
- **LEP** : plafonds de revenus relevés pour une et deux parts en métropole seulement.
- **PEL** : durée minimale pour obtenir le prêt, 3 ou 4 ans selon les pages. L’application n’en parle pas.
- **Or, option plus-value** : taux exact des prélèvements sociaux, 17,2 ou 18,6 %. L’application ne donne pas de chiffre.
- **Crowdfunding** : la taxation à 31,4 % est déduite de la règle générale sur les intérêts, sans page dédiée à 2026. La règle des 8 000 € de pertes ne vise que les prêts participatifs, elle n’est pas dans l’application.
- **Crypto en portefeuille personnel** : la loi du 25/06/2026 a élargi les déclarations, mais aucune source claire sur les portefeuilles gardés par soi-même.
- **Frais de notaire** : ordres de grandeur donnés par des études notariales, pas par un barème officiel global.
- **Fonds ETF** : 0,37 % de frais moyens date de 2023 (lettre AMF n° 56), 1,32 % pour les fonds d’actions classiques date de 2025 (lettre AMF n° 65, https://www.amf-france.org/sites/institutionnel/files/private/2026-04/loe-65_1.pdf).
- **Courtiers** : achat programmé dans le PEA chez Saxo et XTB, frais du PER Fortuneo (0,5 ou 0,75 % selon les pages), versement programmé sur ETF chez Linxea, nombre exact d’ETF gratuits chez Bourse Direct (23 à 30 selon les sources).
- **Trade Republic** : une page isolée affirme que son PEA n’est pas autorisé, alors que l’aide officielle décrit son ouverture. Page officielle retenue.
- **SCPI** : l’AMF parle de 10 à 20 ans de détention, les sociétés de gestion de 8 à 10 ans.

## 7. Pour Fred

### Le nom « Mon Cap »

- Choisi par Fred le 23/12/2026. Je n’ai trouvé aucune appli « Mon Cap » en cherchant sur le web. Le Play Store et l’App Store n’ont pas été fouillés directement : à vérifier à la main avant l’envoi.
- La base officielle des marques n’a pas été interrogée. À faire avant de publier : une recherche gratuite sur data.inpi.fr, classes 9, 36 et 42, avec « mon cap » et « moncap ». « Cap » est très courant dans la finance (Cap Retraite, par exemple).
- Noms écartés : « Mon Patrimoine » (déjà une appli sur Google Play, https://play.google.com/store/apps/details?id=com.crossquantum.monpatrimoinebeta, et un service de Société Générale) ; « Trajectoire » (Crédit Agricole a un outil « Trajectoires Patrimoine », https://billetdebanque.panorabanques.com/actualites/trajectoires-patrimoine-nouvel-outil-de-conseil-patrimonial-100-gratuit-credit-agricole/).

### Se connecter aux banques

- Lire les comptes des utilisateurs est une activité réglementée. Trois voies : ton propre enregistrement auprès de l’ACPR (pas de capital minimum, mais assurance professionnelle et sécurité exigées), devenir agent d’un établissement agréé (l’ACPR a deux mois pour s’y opposer, l’établissement répond de toi), ou passer par un partenaire qui porte l’agrément. Sources : https://acpr.banque-france.fr/autoriser/procedures-secteur-banque/agrement-autorisation-ou-enregistrement/etablissement-de-paiement-et-prestataire-de-service-dinformation-sur-les-comptes et https://acpr.banque-france.fr/sites/default/files/20220106_faq_devenir_un_agent_de_psp.pdf
- Pour une personne seule, la troisième voie est la plus réaliste. Bridge (https://www.bridgeapi.io) et Powens : sur devis. Enable Banking : enregistré en Finlande, prix au volume, contrat obligatoire avant d’ouvrir au public (https://enablebanking.com/docs/faq). Salt Edge propose un accès sous sa propre licence. L’offre gratuite de GoCardless est fermée aux nouveaux. Tink : non vérifié.
- Aucun prix public trouvé. À demander à chacun : minimum mensuel, coût par utilisateur, qui porte l’agrément, délai.
- De nouvelles règles européennes (DSP3 et règlement paiements) arrivent, avec une application attendue vers 2028. Dates encore variables selon les sources.

### Les prix des concurrents

| Application | Prix public | Source |
|---|---|---|
| Finary | 54,99 €, 149,99 € ou 349,99 € par an selon la formule | https://finary.com/en/pricing |
| Bankin’ | environ 4,99 € par mois ou 39,99 € par an, formule Pro à 19,99 € ou 99,99 € | App Store et MoneyVox, à revérifier |
| Linxo | environ 5,99 € par mois ou 47,99 € par an | App Store, un autre prix de 29,99 € circule |
| Mon Petit Placement | pas d’abonnement, frais sur les placements et sur la performance | https://www.monpetitplacement.fr/tarifs |

Ces applications se connectent aux banques. Un prix de 4,99 € par mois ou 39,99 € par an te place au niveau de Bankin’, sans cette fonction : il faudra que la simplicité et les données gardées sur le téléphone fassent la différence.

### La commission de Google Play

- En Europe, depuis le 30/06/2026, les abonnements coûtent 10 % de frais de service, plus 5 % si tu utilises le paiement de Google, soit 15 % (https://android-developers.googleblog.com/2026/06/play-expanded-billing.html et https://support.google.com/googleplay/android-developer/answer/16954621).
- Ordre de grandeur, calcul maison avec 20 % de TVA : sur 4,99 €, il reste environ 3,50 €, et sur 39,99 €, environ 28 €, avant tes propres impôts et cotisations.

### Où commence le conseil en investissement

- L’AMF retient cinq critères réunis : une recommandation, sur des instruments financiers, personnalisée ou présentée comme adaptée, pas simplement diffusée au public, et adressée à un client. Un outil automatique compte autant qu’un humain, et écrire « ceci n’est pas un conseil » ne suffit pas (position DOC-2008-23, https://www.amf-france.org/sites/institutionnel/files/private/2024-02/doc-2008-23_vf4_3.pdf).
- Une répartition par grandes familles, sans produit précis, n’est pas du conseil au sens de cette position. C’est ce que fait l’application.
- Ce qui ferait basculer : questionnaire, puis « voici l’ETF ou la plateforme qu’il te faut ». Donc, après le profil de risque, montrer des familles et laisser la personne choisir. Le classement des plateformes doit rester le même pour tout le monde, trié par frais.
- L’idée de départ, proposer automatiquement support et plateforme selon la tolérance au risque, est donc à garder sous cette forme générale. Sinon il faut le statut de conseiller en investissements financiers : inscription à l’Orias, association agréée, compétence et assurance. L’exercer sans statut expose à 5 ans de prison et 375 000 € d’amende (https://www.amf-france.org/sites/institutionnel/files/private/2026-07/DOC-2006-23_VF8_QR%20relatives%20au%20r%C3%A9gime%20applicable%20aux%20CIF_0.pdf).
- Une heure avec un avocat spécialisé avant la mise en vente coûte moins cher qu’une erreur ici. Je ne remplace pas son avis.
