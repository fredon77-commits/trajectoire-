# Publier Mon Cap : la suite des étapes

Pour Fred. **Rien ici ne presse : d’abord, tu essaies l’appli.** Pour choisir le chemin (Google Play ou un site), lis `publier-sans-testeurs.md`. Cette page décrit le chemin Google Play.

Dans l’ordre, du compte développeur aux abonnements. Compte au moins cinq semaines, à cause du test obligatoire de 14 jours et des vérifications de Google.

Les règles citées ont été vérifiées le 23 décembre 2026. Les pages d’aide de Google ont été lues par extraits de recherche, pas ouvertes en entier : avant chaque étape importante, ouvre le lien. Les intitulés des menus peuvent changer un peu.

## Avant de payer : une question à poser à Google

C’est le point le plus incertain de tout le projet, règle-le en premier.

Google demande un compte **organisation** aux applis qui proposent des « produits et services financiers » : banque, prêts, achat d’actions, fonds, portefeuilles crypto. Mon Cap ne vend rien de tout cela, mais il suit des placements. Un compte **personnel** peut suffire, ou pas : la règle ne tranche pas le cas d’une appli de budget. Sources : https://support.google.com/googleplay/android-developer/answer/10788890 et https://support.google.com/googleplay/android-developer/answer/13634885

| | Compte personnel | Compte organisation |
|---|---|---|
| Pour qui | Un particulier ou un indépendant | Une structure enregistrée. Micro-entreprise : probablement refusée, à demander |
| Numéro D-U-N-S | Non | Oui, gratuit, jusqu’à 30 jours d’attente |
| Test fermé de 14 jours | Oui | Non, d’après la règle |
| Retour en arrière | Le passage vers organisation existe, mais il est lourd | Impossible vers personnel |

Message à envoyer à l’assistance de Google Play (https://support.google.com/googleplay/android-developer/), avant de payer les 25 $ :

> Bonjour, je suis un particulier en France et je prépare une appli de budget et de suivi de patrimoine. La personne saisit elle-même ses comptes et ses placements. L’appli ne donne accès à aucun produit financier : pas de paiement, pas de prêt, pas d’achat de titres ni de crypto, pas de connexion bancaire, pas de conseil personnalisé. Puis-je la publier avec un compte développeur personnel, ou faut-il un compte organisation ? Et que dois-je cocher dans la déclaration des fonctionnalités financières ? Merci.

Garde la réponse écrite. Tu pourras avancer sur les étapes 1 et 2 en attendant.

## 1. Compléter les pages légales

Quatre pages sont prêtes dans `app/legal/`. Ces champs, toi seul les connais :

| Champ | Où | Ce qu’il faut mettre |
|---|---|---|
| `[À COMPLÉTER : nom et prénom]` | confidentialité, conditions, suppression | Ton nom, suivi de « EI » si tu es entrepreneur individuel |
| `[À COMPLÉTER : adresse postale]` | confidentialité, conditions | Elle sera publique. Une domiciliation est possible |
| `[À COMPLÉTER : téléphone]` | conditions | Public aussi. Prends une ligne dédiée |
| `[À COMPLÉTER : SIRET]` | conditions | Après la création de ton activité |
| `[À COMPLÉTER : numéro de TVA]` | conditions | Voir `avant-de-vendre.md`. Retire la ligne si tu n’en as pas |
| `[À COMPLÉTER : hébergeur, son adresse et son téléphone]` | conditions | L’hébergeur des pages web et celui du serveur |
| `[À COMPLÉTER : médiateur, son adresse et son site]` | conditions | Après signature avec un médiateur |
| `[À COMPLÉTER : date de mise en ligne]` | les quatre pages | Le jour de la publication |
| `[À COMPLÉTER : adresse du site]` | `fiche.md` et cette page | L’adresse obtenue à l’étape 2 |

Les mentions obligatoires viennent d’ici : https://entreprendre.service-public.gouv.fr/vosdroits/F37351

## 2. Mettre ces pages en ligne

Google veut des adresses publiques, ouvertes sans mot de passe. GitHub Pages, que tu connais déjà, convient. Tu dois obtenir :

- `[À COMPLÉTER : adresse du site]/legal/confidentialite.html`
- `[À COMPLÉTER : adresse du site]/legal/conditions.html`
- `[À COMPLÉTER : adresse du site]/legal/supprimer-mon-compte.html`

Ouvre chacune en navigation privée pour vérifier. Il ne doit rester aucun « À COMPLÉTER ».

## 3. Installer l’assistant mail

Suis `agent-mail/INSTALLER.md`. Google et les premiers testeurs écriront à cette adresse, autant que la boîte réponde déjà.

## 3 bis. Mettre le serveur en ligne

Le serveur vérifie les abonnements, enregistre les rétractations et fait répondre Pépite en ligne. Sans lui, aucun abonnement ne peut être vendu. À faire avant le premier envoi :

1. Suis `serveur/README.md` : compte Cloudflare, base de données, clé Anthropic. Les clés se collent chez Cloudflare, jamais dans le dépôt GitHub.
2. Écris l’adresse obtenue dans `app/js/config.js`, à la ligne `serveur`.
3. Branche les accusés de réception : `agent-mail/INSTALLER.md`, point 6.
4. Lance `npm run publier:controle` : il refuse tant qu’il reste un « À COMPLÉTER ».
5. Refais le fichier `.aab` (voir `fabriquer.md`).

Le Salon reste fermé au lancement. Pour l’ouvrir un jour : `ouvrir-le-salon.md`.

## 4. Ouvrir le compte développeur

1. https://play.google.com/console/signup, avec un compte Google que tu garderas longtemps. Active la validation en deux étapes.
2. Choisis le type de compte selon la réponse de Google.
3. Paie les 25 $, une seule fois : https://support.google.com/googleplay/android-developer/answer/6112435
4. Prépare une pièce d’identité et un justificatif. Le nom et l’adresse doivent être les mêmes partout : https://support.google.com/googleplay/android-developer/answer/13628312
5. Installe l’appli Play Console sur ton Galaxy : Google s’en sert pour vérifier que tu as un vrai téléphone Android.
6. Nom de développeur affiché : « Mon Cap ». Ni prix, ni « gratuit », ni emoji.

**Statut de professionnel.** Dès que tu vends, tu es un professionnel au sens du droit européen. Google le demande à la création du compte, et au plus tard le 1er février 2027 pour les comptes existants. Ton adresse et ton téléphone s’affichent alors sur la fiche : https://support.google.com/googleplay/android-developer/answer/17594752

## 5. Créer le profil de paiement

Sans lui, aucun abonnement. Dans Play Console, paramètres de monétisation, « Profil de paiement ». Il te faut un nom légal, une adresse (pas de boîte postale), un site, un mail d’assistance et un compte bancaire : https://support.google.com/googleplay/android-developer/answer/7161426

Fais-le après avoir lu `avant-de-vendre.md` et choisi ton statut.

## 6. Créer l’appli

« Créer une application », puis :

- Nom : `Mon Cap : budget et épargne`
- Langue : français (France)
- Application, pas jeu
- Gratuite. L’abonnement se vend à l’intérieur

Recopie ensuite `fiche.md` dans la fiche principale et ajoute les images.

## 7. Remplir « Contenu de l’application »

Google bloque la publication tant que tout n’est pas rempli : https://support.google.com/googleplay/android-developer/answer/9859455

| Déclaration | Réponse |
|---|---|
| Règles de confidentialité | L’adresse de `confidentialite.html` |
| Annonces | Non, aucune publicité |
| Accès à l’appli | Certaines parties sont restreintes. Voir le texte plus bas |
| Classification du contenu | Répondre au questionnaire. Dire non aux échanges entre utilisateurs (le Salon est fermé), à la violence, au sexe et aux jeux d’argent. À refaire si tu ouvres le Salon |
| Âge cible | 18 ans et plus seulement, et cocher la restriction aux mineurs : https://support.google.com/googleplay/android-developer/answer/9867159 |
| Sécurité des données | Recopier `securite-des-donnees.md` |
| Appli gouvernementale | Non. Question lue dans la Console, pas de page citée : à vérifier |
| Fonctionnalités financières | Obligatoire pour toutes les applis. Aucune case « budget » n’existe. Suis la réponse de Google. À défaut, « Autre », avec : « Suivi de budget et de patrimoine saisi à la main, simulateurs. Aucune transaction, aucun prêt, aucun conseil personnalisé. ». Ne coche pas « aucune fonctionnalité financière » : https://support.google.com/googleplay/android-developer/answer/13849271 |
| Santé | Aucune fonctionnalité de santé. À vérifier de la même façon |
| Identifiant publicitaire | Non utilisé. À vérifier de la même façon |

Texte pour « Accès à l’appli » :

> Aucun identifiant n’est nécessaire. À l’ouverture : passez la visite (6 pages, bouton du bas), cochez les conditions, puis touchez « Plus tard » quand l’appli propose une protection. Les parcours « Mon budget » et « Mon budget et mon épargne » sont libres. Le parcours « Tout mon patrimoine » est sur abonnement : choisissez-le, touchez « Découvrir le parcours complet », puis « Essayer la démo ». Tous ses écrans s’ouvrent sans payer, avec des chiffres d’exemple. L’export et la sauvegarde ne sont pas dans la démo, on les trouve dans les parcours libres, onglet Plus.

Aucune page de Google lue ne dit que la démo suffit à l’examinateur. S’il demande plus, propose-lui un code promotionnel créé dans Play Console.

## 8. Envoyer l’appli en test interne

1. « Tests », « Test interne », « Créer une version ».
2. Accepte la signature gérée par Google, puis dépose le fichier `.aab` (voir `fabriquer.md`).
3. Ajoute ton adresse comme testeur et installe l’appli depuis le lien.

Identifiant de l’appli : `fr.moncap.app`. Il ne changera plus jamais après cet envoi.

Ce que le fichier doit respecter fin 2026 :

| Exigence | Minimum | Source |
|---|---|---|
| Niveau d’API cible | Android 16, API 36, depuis le 31 août 2026 | https://developer.android.com/google/play/requirements/target-sdk |
| Bibliothèque de facturation | Version 8, acceptée jusqu’au 31 août 2027. La version 9 tient jusqu’au 31 août 2028 | https://developer.android.com/google/play/billing/deprecation-faq |

## 9. Créer l’abonnement

« Monétiser avec Play », « Produits », « Abonnements », « Créer un abonnement » : https://support.google.com/googleplay/android-developer/answer/140504

1. Identifiant du produit : `moncap_patrimoine`. Nom : `Parcours patrimoine`.
2. Avantages, 40 caractères au plus chacun : `Tout ton patrimoine au même endroit`, `Trois simulateurs`, `Versements à cocher chaque mois`, `Import de tes relevés`.
3. Ajoute deux forfaits de base :

| Identifiant | Type | Période | Prix en France, taxes comprises |
|---|---|---|---|
| `mensuel` | À renouvellement automatique | 1 mois | 2,99 € |
| `annuel` | **Prépayé** | 1 an | 24,99 € |

**Prépayé** veut dire : payé une fois, sans renouvellement automatique. L’appli et les conditions le promettent, ne choisis pas l’autre type. Avantage pour toi : aucun courrier de rappel à envoyer avant l’échéance.

4. N’ajoute **aucune offre** : c’est ainsi qu’il n’y a pas d’essai gratuit.
5. Active les deux forfaits. Un forfait non activé reste invisible.

Recopie les identifiants à la lettre. Ils ne se modifient pas et ne se réutilisent pas après création. L’année coûte 24,99 € au lieu de 12 × 2,99 = 35,88 €, soit 30 % de moins.

**Contenu numérique ou service ?** Google pose la question pour l’Europe, et la réponse change le droit de rétractation : un « service » se rembourse pendant 14 jours, un « contenu numérique » non. En cas de doute, Google conseille « service ». Je te conseille la même chose, et les conditions générales sont écrites dans ce sens : https://support.google.com/googleplay/android-developer/answer/10463498

**Vérification des achats.** Le serveur doit pouvoir demander à Google si un abonnement est valable. Il lui faut un compte de service Google, relié dans Play Console. La marche à suivre est avec le serveur, dans `serveur/`. La clé ne va jamais dans le dépôt GitHub.

**Tester sans payer.** Ajoute ton adresse dans « Tests de licence ». Les achats sont alors fictifs et un mois se renouvelle toutes les 5 minutes : https://developer.android.com/google/play/billing/test. Essaie l’achat au mois, à l’année, la résiliation, la rétractation (remboursement et mail reçus) et la réinstallation.

## 10. Le test fermé : 12 personnes, 14 jours

Obligatoire pour un compte personnel créé après le 13 novembre 2023. Il faut au moins 12 testeurs inscrits pendant 14 jours **d’affilée** : https://support.google.com/googleplay/android-developer/answer/14151465

1. « Tests », « Test fermé », crée une liste d’adresses.
2. Invite 15 à 18 personnes, pas 12. Si une seule se désinscrit, tu passerais sous la barre.
3. Demande-leur d’accepter l’invitation, d’installer l’appli et de l’ouvrir plusieurs fois.
4. Note leurs remarques et ce que tu as corrigé. Google te le demandera.

Prends des proches et des collègues. N’achète pas de testeurs.

## 11. Demander l’accès à la production

Après 14 jours, le bouton apparaît sur le tableau de bord. Google demande comment tu as recruté les testeurs, ce qu’ils ont dit et ce que tu as changé. Réponds avec tes notes. La réponse arriverait le plus souvent en 7 jours ou moins (à vérifier, je n’ai pas de page de Google à citer).

Page à remplir pendant le vrai test, pas avant :

| Question | Ta réponse |
|---|---|
| Comment as-tu trouvé tes testeurs ? | |
| Combien se sont inscrits, combien ont ouvert l’appli plusieurs fois ? | |
| Leurs trois remarques les plus fréquentes | |
| Ce que tu as changé, et dans quelle version | |
| Pourquoi l’appli est prête | |

N’y mets que de vraies personnes et de vraies remarques. Les essais faits par des agents IA (dossier de tests) servent à trouver des bugs : ne les présente jamais à Google comme un test fermé.

## 12. Publier

1. Pays : **France seulement** pour commencer. Les taux, les impôts et les conditions sont écrits pour la France.
2. « Production », « Créer une version », reprends la version testée et colle les notes de version.
3. Choisis un déploiement progressif, par exemple 20 %, puis 100 % après quelques jours sans plantage.
4. Vérifie sur ton téléphone : la fiche, le prix, un achat réel, puis sa résiliation.

## Ce que l’appli doit avoir avant l’envoi

Google vérifie ces points. Coche-les un par un sur la version finale.

- [ ] Bouton de signalement sur les réponses de Pépite, sans quitter l’appli. Il est sur chaque réponse, mais l’équipe ne reçoit rien tant que le serveur n’est pas en ligne (étape 3 bis). https://support.google.com/googleplay/android-developer/answer/14094294
- [ ] Suppression du profil en ligne dans l’appli (onglet Plus, « Supprimer mon profil en ligne »), et par la page web. https://support.google.com/googleplay/android-developer/answer/13327111
- [ ] « Renoncer au contrat ici » visible dans « Mon abonnement » pendant 14 jours, et l’accusé de réception arrive par mail.
- [ ] Écran de l’abonnement : prix, période, renouvellement et résiliation visibles sans rien toucher. Pour l’année, 24,99 € doit être écrit plus gros que tout équivalent par mois. https://support.google.com/googleplay/android-developer/answer/9900533
- [ ] Dans l’onglet Plus, « Mon abonnement », puis « Gérer ou résilier ». Même source.
- [ ] La connexion automatique à la banque n’est promise nulle part, et l’écran de l’abonnement le dit avant l’achat.
- [ ] La confidentialité et les conditions ouvertes depuis les réglages.

## Ce que Google garde

Dans l’Espace économique européen, depuis le 30 juin 2026 : 10 % de frais de service sur les abonnements, plus 5 % quand on passe par la facturation de Google, soit 15 %. Source : https://developer.android.com/blog/posts/expanded-billing-choice-and-lower-fees-on-google-play. Google prélève et reverse la TVA pour les clients de l’Union : https://support.google.com/googleplay/android-developer/answer/138000

| | Payé par la personne | Hors TVA à 20 % | Il te reste, avant tes impôts et cotisations |
|---|---|---|---|
| Au mois | 2,99 € | 2,49 € | environ 2,12 € |
| À l’année | 24,99 € | 20,83 € | environ 17,70 € |

Calcul : prix ÷ 1,20, puis × 0,85. C’est une estimation : vérifie sur ton premier relevé que les frais portent bien sur le prix hors taxe. Taux de TVA : https://www.economie.gouv.fr/entreprises/gerer-sa-fiscalite-et-ses-impots/autres-impots-et-taxes/entreprises-ce-que-vous-devez-savoir-sur-la-tva

## Après la publication

- Réponds aux avis sur Google Play, surtout aux mécontents.
- Garde une copie des conditions à chaque changement : c’est ta preuve.
- Pour augmenter un prix, préviens les abonnés à l’avance dans les règles de Google : https://support.google.com/googleplay/android-developer/answer/9900533
- Chaque année avant le 31 août, il faut publier une version à jour du niveau d’API demandé.
- Dès qu’une donnée collectée change, mets à jour la page de confidentialité et le formulaire « Sécurité des données » le même jour.
- Une fois par semaine : étiquette « Mon Cap/À traiter par Fred », demandes de rétractation « à vérifier », avis.
