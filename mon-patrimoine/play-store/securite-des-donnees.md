# Formulaire « Sécurité des données »

Réponses à recopier dans Play Console, « Contenu de l’application », « Sécurité des données ». Règles : https://support.google.com/googleplay/android-developer/answer/10787469

Elles décrivent la version 6.3 : assistante en ligne et abonnement ouverts, communauté fermée, chiffres jamais joints aux questions. Si l’une de ces fonctions n’est pas dans la version envoyée, ne déclare pas ses données. Si l’appli change, change le formulaire.

Trois définitions de Google expliquent les réponses :

- Une donnée traitée seulement sur le téléphone n’est pas « collectée ». C’est le cas des comptes, dépenses, revenus et placements.
- Une donnée confiée à un prestataire qui travaille pour toi n’est pas « partagée ». C’est le cas de Cloudflare et d’Anthropic.

## Questions générales

| Question | Réponse |
|---|---|
| L’appli collecte-t-elle ou partage-t-elle des données des types demandés ? | Oui |
| Toutes les données collectées sont-elles chiffrées pendant le transfert ? | Oui |
| Comment créer un compte dans l’appli ? | Autre : un profil technique au hasard, sans nom, sans mail et sans mot de passe, créé seulement si la personne ouvre Pépite en ligne |
| La personne peut-elle demander la suppression de ses données ? | Oui |
| Adresse pour supprimer le compte | [À COMPLÉTER : adresse du site]/legal/supprimer-mon-compte.html |
| Peut-on supprimer une partie des données sans supprimer le compte ? | Non : le profil en ligne s’efface en une fois, dans l’onglet Plus |
| Examen de sécurité indépendant | Non |

## Données à cocher

| Type de donnée | Ce que c’est chez nous | Collectée | Partagée | Éphémère | Obligatoire ? | Finalités |
|---|---|---|---|---|---|---|
| Informations personnelles : **identifiants utilisateur** | Numéro du profil technique et empreinte du jeton de connexion | Oui | Non | Non | Facultatif | Fonctionnement de l’appli, gestion du compte. |
| Messages : **autres messages dans l’appli** | Questions posées à Pépite en ligne | Oui | Non | Non | Facultatif | Fonctionnement de l’appli |
| Informations personnelles : **nom** et **adresse mail** | Seulement si la personne renonce au contrat : la règle demande de l’identifier et de lui envoyer un accusé | Oui | Non | Non | Facultatif | Gestion du compte |
| Informations financières : **historique des achats** | Preuve d’achat Google, état de l’abonnement, version des conditions acceptées, demande de rétractation | Oui | Non | Non | Facultatif | Fonctionnement de l’appli |
| **Appareil ou autres identifiants** | Empreinte de l’adresse IP, effacée sous 24 heures | Oui | Non | Non | Facultatif | Sécurité et prévention des abus |
| Informations et performances de l’appli : **diagnostics** | Mesures techniques envoyées par ML Kit de Google, seulement si la personne active l’aide de l’IA du téléphone | Oui | À vérifier | Non | Facultatif | Analyses |

La même bibliothèque envoie un identifiant d’installation : ajoute la finalité « Analyses » à la ligne « Appareil ou autres identifiants ». « Partagée » est à vérifier : ces mesures vont chez Google, pas chez nous. Lis cette page avant l’envoi et coche « Oui » au moindre doute : https://developers.google.com/ml-kit/android-data-disclosure. Si tu préfères ne rien déclarer de tout cela, retire `genai-prompt` de `android/app/build.gradle` et `CerveauLocal.java` : Pépite marche sans.

Pourquoi « facultatif » partout : les parcours budget et épargne marchent sans assistante en ligne et sans abonnement.

## Une réponse prudente

**Questions à Pépite.** Notre serveur ne garde pas les conversations, mais Anthropic peut conserver les échanges jusqu’à 30 jours, et plus longtemps en cas d’abus : https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data. On ne coche donc pas « éphémère ».

**Chiffres joints à une question.** L’envoi est coupé (`chiffresEnLigne: false` dans `app/js/config.js`). Ne coche donc pas « autres informations financières ». Si tu le rouvres un jour, coche cette ligne d’abord, et fais l’analyse d’impact (voir `avant-de-vendre.md`, point 5).

**La voix.** L’appli n’a pas l’autorisation du micro. Quand la personne touche le micro de Pépite, la fenêtre d’écoute de son téléphone s’ouvre : c’est une autre appli, souvent celle de Google, qui écoute et rend du texte. Mon Cap ne reçoit aucun son. On ne coche donc pas « Enregistrements vocaux ou sonores ».

La fiche affichera « informations financières » à cause de l’historique des achats. C’est exact.

## À laisser décoché

Position, adresse postale, téléphone, informations de paiement (Google encaisse, nous ne voyons pas la carte), santé, contacts, agenda, photos et vidéos, fichiers et documents (un relevé importé est lu sur le téléphone), sons (voir « La voix » plus haut), historique web, liste des applis installées, journaux de plantage (aucun outil de mesure ajouté par nous).

Un mail envoyé au support part de la messagerie de la personne, pas de l’appli : il ne se déclare pas ici, mais il figure dans la page de confidentialité.

## Les autorisations, et quoi répondre si Google demande

| Autorisation | Pourquoi | Quand elle est demandée |
|---|---|---|
| `INTERNET`, `ACCESS_NETWORK_STATE` | Pépite en ligne, abonnement. La deuxième vient des bibliothèques de Google | Jamais, Android les donne d’office |
| `USE_BIOMETRIC`, `USE_FINGERPRINT` | Ouvrir l’appli avec son empreinte ou son visage, si la personne l’active. Android vérifie, l’appli ne reçoit aucune donnée biométrique | Jamais, Android les donne d’office |
| `POST_NOTIFICATIONS` | Les rappels et les alertes que la personne choisit | Quand elle active « Me prévenir au bon moment » ou « Me rappeler chaque mois », jamais avant |
| `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK` | Remettre les rappels en place après un redémarrage, et les afficher à l’heure | Jamais, Android les donne d’office |
| `com.android.vending.BILLING` | L’abonnement par Google Play | Jamais, Android la donne d’office |
| `BIND_SERVICE` d’AICore | Parler à l’IA du téléphone, si la personne l’active | Jamais |

Pas de micro, pas de service en arrière-plan, pas de position, pas de contacts.

## À vérifier sur la version finale

- [ ] Aucun outil de statistiques, de publicité ou de rapport de plantage n’a été ajouté.
- [ ] `RECORD_AUDIO` n’est pas dans la liste des autorisations du fichier envoyé.
- [ ] L’aide de l’IA du téléphone est bien éteinte au départ, et ML Kit ne démarre pas avant l’accord.
- [ ] L’adresse IP est bien transformée en empreinte et effacée sous 24 heures.
- [ ] « Supprimer mon profil en ligne » efface bien le profil sur le serveur.
- [ ] Les demandes de rétractation et les preuves d’accord partent bien au bout de cinq ans.
- [ ] Google relit aussi les bibliothèques incluses : la facturation et Capacitor ne doivent rien ajouter à cette liste.
