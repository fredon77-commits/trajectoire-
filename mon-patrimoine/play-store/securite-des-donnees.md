# Formulaire « Sécurité des données »

Réponses à recopier dans Play Console, « Contenu de l’application », « Sécurité des données ». Règles : https://support.google.com/googleplay/android-developer/answer/10787469

Elles décrivent l’appli avec la communauté, l’assistante en ligne et l’abonnement ouverts. Si l’une de ces fonctions n’est pas dans la version envoyée, ne déclare pas ses données. Si l’appli change, change le formulaire.

Trois définitions de Google expliquent les réponses :

- Une donnée traitée seulement sur le téléphone n’est pas « collectée ». C’est le cas des comptes, dépenses, revenus et placements.
- Une donnée confiée à un prestataire qui travaille pour toi n’est pas « partagée ». C’est le cas de Cloudflare et d’Anthropic.
- Ce que la personne publie elle-même dans la communauté, en connaissance de cause, n’est pas un « partage » non plus.

## Questions générales

| Question | Réponse |
|---|---|
| L’appli collecte-t-elle ou partage-t-elle des données des types demandés ? | Oui |
| Toutes les données collectées sont-elles chiffrées pendant le transfert ? | Oui |
| Comment créer un compte dans l’appli ? | Autre : un pseudo, sans mail ni mot de passe, seulement pour la communauté |
| La personne peut-elle demander la suppression de ses données ? | Oui |
| Adresse pour supprimer le compte | [À COMPLÉTER : adresse du site]/legal/supprimer-mon-compte.html |
| Peut-on supprimer une partie des données sans supprimer le compte ? | Oui : chacun efface ses propres messages dans l’appli |
| Examen de sécurité indépendant | Non |

## Données à cocher

| Type de donnée | Ce que c’est chez nous | Collectée | Partagée | Éphémère | Obligatoire ? | Finalités |
|---|---|---|---|---|---|---|
| Informations personnelles : **identifiants utilisateur** | Pseudo, avatar, numéro du compte de communauté, empreinte du jeton de connexion | Oui | Non | Non | Facultatif | Fonctionnement de l’appli, gestion du compte |
| Activité dans l’appli : **autres contenus générés par l’utilisateur** | Groupes, sujets, réponses, signalements | Oui | Non | Non | Facultatif | Fonctionnement de l’appli, sécurité et prévention des abus |
| Messages : **autres messages dans l’appli** | Questions posées à Pépite en ligne, et chiffres joints si la personne accepte | Oui | Non | Non | Facultatif | Fonctionnement de l’appli |
| Informations financières : **historique des achats** | Preuve d’achat Google et état de l’abonnement | Oui | Non | Non | Facultatif | Fonctionnement de l’appli |
| **Appareil ou autres identifiants** | Empreinte de l’adresse IP, effacée sous 24 heures | Oui | Non | Non | Facultatif | Sécurité et prévention des abus |

| Informations et performances de l’appli : **diagnostics** | Mesures techniques envoyées par ML Kit de Google, seulement si la personne active l’aide de l’IA du téléphone | Oui | Non | Non | Facultatif | Analyses |

La même bibliothèque envoie un identifiant d’installation : ajoute la finalité « Analyses » à la ligne « Appareil ou autres identifiants ». Source à relire avant l’envoi : https://developers.google.com/ml-kit/android-data-disclosure. Si tu préfères ne rien déclarer de tout cela, retire `genai-prompt` de `android/app/build.gradle` et `CerveauLocal.java` : Pépite marche sans.

Pourquoi « facultatif » partout : les parcours budget et épargne marchent sans communauté, sans assistante en ligne et sans abonnement.

## Deux réponses prudentes

**Questions à Pépite.** Notre serveur ne garde pas les conversations, mais Anthropic peut conserver les échanges jusqu’à 30 jours, et plus longtemps en cas d’abus : https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data. On ne coche donc pas « éphémère ».

**Chiffres joints à une question.** Quand la personne accepte, un résumé de ses chiffres part avec sa question. Coche aussi, par honnêteté :

| Type de donnée | Collectée | Partagée | Éphémère | Obligatoire ? | Finalité |
|---|---|---|---|---|---|
| Informations financières : **autres informations financières** | Oui | Non | Non | Facultatif | Fonctionnement de l’appli |

**La voix.** Le son va du micro à la reconnaissance vocale du téléphone, qui est une autre appli que la nôtre. Mon Cap ne le reçoit pas, ne le garde pas et ne l’envoie nulle part. On ne coche donc pas « Enregistrements vocaux ou sonores ». La page d’aide de Google ne traite pas ce cas mot pour mot : si l’examen le demande, coche-le en « collecté, éphémère, facultatif, fonctionnement de l’appli », ce qui reste vrai pour les téléphones où la reconnaissance passe par internet.

La fiche affichera donc « informations financières » parmi les données collectées. C’est moins flatteur, mais exact. La description explique que rien ne part sans accord.

## À laisser décoché

Position, nom, adresse postale, téléphone, adresse mail, informations de paiement (Google encaisse, nous ne voyons pas la carte), santé, contacts, agenda, photos et vidéos, fichiers et documents (un relevé importé est lu sur le téléphone), sons (voir « La voix » plus haut), historique web, liste des applis installées, journaux de plantage (aucun outil de mesure ajouté par nous).

Un mail envoyé au support part de la messagerie de la personne, pas de l’appli : il ne se déclare pas ici, mais il figure dans la page de confidentialité.

## Les autorisations, et quoi répondre si Google demande

| Autorisation | Pourquoi | Quand elle est demandée |
|---|---|---|
| `RECORD_AUDIO` (micro) | Remplir son budget en parlant à Pépite | Au premier appui sur le micro. Refus possible, le clavier fait tout |
| `INTERNET`, `ACCESS_NETWORK_STATE` | Salon, Pépite en ligne, abonnement. La deuxième vient des bibliothèques de Google | Jamais, Android les donne d’office |
| `USE_BIOMETRIC`, `USE_FINGERPRINT` | Ouvrir l’appli avec son empreinte ou son visage, si la personne l’active. Android vérifie, l’appli ne reçoit aucune donnée biométrique | Jamais, Android les donne d’office |
| `BIND_SERVICE` d’AICore | Parler à l’IA du téléphone, si la personne l’active | Jamais |

Pas de service en arrière-plan : le micro ne sert que lorsque l’appli est à l’écran. Il n’y a donc aucune déclaration « service de premier plan » à remplir pour lui.

Phrase pour l’examen : « Le micro sert uniquement à dicter des lignes de budget, à la demande de la personne, avec l’appli à l’écran. Aucun son n’est enregistré ni envoyé à nos serveurs. »

## À vérifier sur la version finale

- [ ] Aucun outil de statistiques, de publicité ou de rapport de plantage n’a été ajouté.
- [ ] La dictée et la voix de Pépite utilisent seulement les fonctions du téléphone, sans envoyer de son à notre serveur. Sinon, ajoute « Enregistrements vocaux ou sonores ».
- [ ] L’aide de l’IA du téléphone est bien éteinte au départ, et ML Kit ne démarre pas avant l’accord.
- [ ] L’adresse IP est bien transformée en empreinte et effacée sous 24 heures.
- [ ] Le journal de modération est bien effacé après 6 mois.
- [ ] La suppression du compte efface bien le profil et les messages sur le serveur.
- [ ] Google relit aussi les bibliothèques incluses : la facturation et Capacitor ne doivent rien ajouter à cette liste.
