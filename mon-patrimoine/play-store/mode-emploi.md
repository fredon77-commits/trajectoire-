# Publier Mon Patrimoine : la suite des étapes

Pour Fred. Dans l’ordre, du compte développeur aux abonnements. Compte au moins cinq semaines, à cause du test obligatoire de 14 jours et des vérifications de Google.

Les règles citées ont été vérifiées le 23 décembre 2026. Les pages d’aide de Google ont été lues par extraits de recherche, pas ouvertes en entier : avant chaque étape importante, ouvre le lien. Les intitulés des menus peuvent changer un peu.

## Avant de payer : une question à poser à Google

C’est le point le plus incertain de tout le projet, règle-le en premier.

Google demande un compte **organisation** aux applis qui proposent des « produits et services financiers » : banque, prêts, achat d’actions, fonds, portefeuilles crypto. Mon Patrimoine ne vend rien de tout cela, mais il suit des placements. Un compte **personnel** peut suffire, ou pas : la règle ne tranche pas le cas d’une appli de budget. Sources : https://support.google.com/googleplay/android-developer/answer/10788890 et https://support.google.com/googleplay/android-developer/answer/13634885

| | Compte personnel | Compte organisation |
|---|---|---|
| Pour qui | Un particulier ou un indépendant | Une structure enregistrée |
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
- `[À COMPLÉTER : adresse du site]/legal/regles-communaute.html`
- `[À COMPLÉTER : adresse du site]/legal/supprimer-mon-compte.html`

Ouvre chacune en navigation privée pour vérifier. Il ne doit rester aucun « À COMPLÉTER ».

## 3. Installer l’assistant mail

Suis `agent-mail/INSTALLER.md`. Google et les premiers testeurs écriront à cette adresse, autant que la boîte réponde déjà.

## 4. Ouvrir le compte développeur

1. https://play.google.com/console/signup, avec un compte Google que tu garderas longtemps. Active la validation en deux étapes.
2. Choisis le type de compte selon la réponse de Google.
3. Paie les 25 $, une seule fois : https://support.google.com/googleplay/android-developer/answer/6112435
4. Prépare une pièce d’identité et un justificatif. Le nom et l’adresse doivent être les mêmes partout : https://support.google.com/googleplay/android-developer/answer/13628312
5. Installe l’appli Play Console sur ton Galaxy : Google s’en sert pour vérifier que tu as un vrai téléphone Android.
6. Nom de développeur affiché : « Mon Patrimoine ». Ni prix, ni « gratuit », ni emoji.

**Statut de professionnel.** Dès que tu vends, tu es un professionnel au sens du droit européen. Google le demande à la création du compte, et au plus tard le 1er février 2027 pour les comptes existants. Ton adresse et ton téléphone s’affichent alors sur la fiche : https://support.google.com/googleplay/android-developer/answer/17594752

## 5. Créer le profil de paiement

Sans lui, aucun abonnement. Dans Play Console, paramètres de monétisation, « Profil de paiement ». Il te faut un nom légal, une adresse (pas de boîte postale), un site, un mail d’assistance et un compte bancaire : https://support.google.com/googleplay/android-developer/answer/7161426

Fais-le après avoir lu `avant-de-vendre.md` et choisi ton statut.

## 6. Créer l’appli

« Créer une application », puis :

- Nom : `Mon Patrimoine : ton budget`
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
| Classification du contenu | Répondre au questionnaire. Dire oui aux échanges entre utilisateurs, non à la violence, au sexe et aux jeux d’argent |
| Âge cible | 18 ans et plus seulement, et cocher la restriction aux mineurs : https://support.google.com/googleplay/android-developer/answer/9867159 |
| Sécurité des données | Recopier `securite-des-donnees.md` |
| Appli gouvernementale | Non |
| Fonctionnalités financières | Obligatoire pour toutes les applis. Aucune case « budget » n’existe. Suis la réponse de Google. À défaut, « Autre », avec : « budget personnel et suivi de patrimoine saisis à la main, sans transaction ni conseil personnalisé ». Ne coche pas « aucune fonctionnalité financière » : https://support.google.com/googleplay/android-developer/answer/13849271 |
| Santé | Aucune fonctionnalité de santé |
| Identifiant publicitaire | Non utilisé |

Texte pour « Accès à l’appli » :

> L’appli s’ouvre sans compte. Les parcours budget et épargne sont libres. Le parcours patrimoine est sur abonnement : le bouton du mode démo, sur l’écran de l’offre, ouvre toutes ses fonctions sans payer. La communauté demande seulement un pseudo et de confirmer avoir 18 ans.

## 8. Envoyer l’appli en test interne

1. « Tests », « Test interne », « Créer une version ».
2. Accepte la signature gérée par Google, puis dépose le fichier `.aab` (voir `fabriquer.md`).
3. Ajoute ton adresse comme testeur et installe l’appli depuis le lien.

Identifiant de l’appli : `fr.monpatrimoine.mp`. Il ne changera plus jamais après cet envoi.

Ce que le fichier doit respecter fin 2026 :

| Exigence | Minimum | Source |
|---|---|---|
| Niveau d’API cible | Android 16, API 36, depuis le 31 août 2026 | https://developer.android.com/google/play/requirements/target-sdk |
| Bibliothèque de facturation | Version 8, acceptée jusqu’au 31 août 2027. La version 9 tient jusqu’au 31 août 2028 | https://developer.android.com/google/play/billing/deprecation-faq |

## 9. Créer l’abonnement

« Monétiser avec Play », « Produits », « Abonnements », « Créer un abonnement » : https://support.google.com/googleplay/android-developer/answer/140504

1. Identifiant du produit : `mp_patrimoine`. Nom : `Parcours patrimoine`.
2. Avantages, 40 caractères au plus chacun : `Tout ton patrimoine au même endroit`, `Simulations et répartitions types`, `Versements à cocher chaque mois`, `Import de tes relevés`.
3. Ajoute deux forfaits de base, à renouvellement automatique :

| Identifiant | Période | Prix en France, taxes comprises |
|---|---|---|
| `mensuel` | 1 mois | 4,99 € |
| `annuel` | 1 an | 39,99 € |

4. N’ajoute **aucune offre** : c’est ainsi qu’il n’y a pas d’essai gratuit.
5. Active les deux forfaits. Un forfait non activé reste invisible.

Recopie les identifiants à la lettre. Ils ne se modifient pas et ne se réutilisent pas après création. L’année coûte 39,99 € au lieu de 12 × 4,99 = 59,88 €, soit 33 % de moins.

**Contenu numérique ou service ?** Google pose la question pour l’Europe, et la réponse change le droit de rétractation : un « service » se rembourse pendant 14 jours, un « contenu numérique » non. En cas de doute, Google conseille « service ». Je te conseille la même chose, et les conditions générales sont écrites dans ce sens : https://support.google.com/googleplay/android-developer/answer/10463498

**Vérification des achats.** Le serveur doit pouvoir demander à Google si un abonnement est valable. Il lui faut un compte de service Google, relié dans Play Console. La marche à suivre est avec le serveur, dans `serveur/`. La clé ne va jamais dans le dépôt GitHub.

**Tester sans payer.** Ajoute ton adresse dans « Tests de licence ». Les achats sont alors fictifs et un mois se renouvelle toutes les 5 minutes : https://developer.android.com/google/play/billing/test. Essaie l’achat au mois, à l’année, la résiliation et la réinstallation.

## 10. Le test fermé : 12 personnes, 14 jours

Obligatoire pour un compte personnel créé après le 13 novembre 2023. Il faut au moins 12 testeurs inscrits pendant 14 jours **d’affilée** : https://support.google.com/googleplay/android-developer/answer/14151465

1. « Tests », « Test fermé », crée une liste d’adresses.
2. Invite 15 à 18 personnes, pas 12. Si une seule se désinscrit, tu passerais sous la barre.
3. Demande-leur d’accepter l’invitation, d’installer l’appli et de l’ouvrir plusieurs fois.
4. Note leurs remarques et ce que tu as corrigé. Google te le demandera.

Prends des proches et des collègues. N’achète pas de testeurs.

## 11. Demander l’accès à la production

Après 14 jours, le bouton apparaît sur le tableau de bord. Google demande comment tu as recruté les testeurs, ce qu’ils ont dit et ce que tu as changé. Réponds avec tes notes. La réponse arrive le plus souvent en 7 jours ou moins.

## 12. Publier

1. Pays : **France seulement** pour commencer. Les taux, les impôts et les conditions sont écrits pour la France.
2. « Production », « Créer une version », reprends la version testée et colle les notes de version.
3. Choisis un déploiement progressif, par exemple 20 %, puis 100 % après quelques jours sans plantage.
4. Vérifie sur ton téléphone : la fiche, le prix, un achat réel, puis sa résiliation.

## Ce que l’appli doit avoir avant l’envoi

Google vérifie ces points. Coche-les un par un sur la version finale.

- [ ] Conditions et règles de la communauté acceptées avant le premier message, sans pouvoir passer l’étape. https://support.google.com/googleplay/android-developer/answer/9876937
- [ ] Bouton **signaler** sur chaque message, et bouton **bloquer** sur chaque membre. Même source.
- [ ] Bouton de signalement sur les réponses de Pépite, sans quitter l’appli. https://support.google.com/googleplay/android-developer/answer/14094294
- [ ] Suppression du compte dans l’appli (onglet Salon, avatar, « Supprimer mon profil et mes messages », comme écrit sur la page web), et par la page web. https://support.google.com/googleplay/android-developer/answer/13327111
- [ ] Écran de l’abonnement : prix, période, renouvellement et résiliation visibles sans rien toucher. Pour l’année, 39,99 € doit être écrit plus gros que tout équivalent par mois. https://support.google.com/googleplay/android-developer/answer/9900533
- [ ] Dans les réglages, un lien « Gérer ou résilier mon abonnement ». Même source.
- [ ] La synchronisation bancaire marquée « Bientôt », jamais citée comme avantage de l’abonnement.
- [ ] La confidentialité et les conditions ouvertes depuis les réglages.

## Ce que Google garde

Dans l’Espace économique européen, depuis le 30 juin 2026 : 10 % de frais de service sur les abonnements, plus 5 % quand on passe par la facturation de Google, soit 15 %. Source : https://developer.android.com/blog/posts/expanded-billing-choice-and-lower-fees-on-google-play. Google prélève et reverse la TVA pour les clients de l’Union : https://support.google.com/googleplay/android-developer/answer/138000

| | Payé par la personne | Hors TVA à 20 % | Il te reste, avant tes impôts et cotisations |
|---|---|---|---|
| Au mois | 4,99 € | 4,16 € | environ 3,53 € |
| À l’année | 39,99 € | 33,33 € | environ 28,33 € |

Calcul : prix ÷ 1,20, puis × 0,85. C’est une estimation : vérifie sur ton premier relevé que les frais portent bien sur le prix hors taxe. Taux de TVA : https://www.economie.gouv.fr/entreprises/gerer-sa-fiscalite-et-ses-impots/autres-impots-et-taxes/entreprises-ce-que-vous-devez-savoir-sur-la-tva

## Après la publication

- Réponds aux avis sur Google Play, surtout aux mécontents.
- Pour augmenter un prix, préviens les abonnés à l’avance dans les règles de Google : https://support.google.com/googleplay/android-developer/answer/9900533
- Chaque année avant le 31 août, il faut publier une version à jour du niveau d’API demandé.
- Dès qu’une donnée collectée change, mets à jour la page de confidentialité et le formulaire « Sécurité des données » le même jour.
- Une fois par semaine : étiquette « MP/À traiter par Fred », signalements de la communauté, avis.
