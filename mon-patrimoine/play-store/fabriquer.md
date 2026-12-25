# Fabriquer le fichier à envoyer à Google

Tu n’as pas à faire cette partie seul : dis « fabrique la version Google » dans une session Claude Code ouverte sur ce dépôt, et cette page servira de guide.

## Les deux fichiers

| Fichier | Sert à | Achat |
|---|---|---|
| APK d’essai (`fr.moncap.app.essai`) | Essayer sur ton téléphone, à côté de la vraie appli | Simulé, aucun paiement |
| AAB (`fr.moncap.app`) | Envoyer à Google Play | Réel, par Google Play |

## La clé de signature

Google n’accepte que des fichiers signés par **ta** clé d’envoi. Elle prouve que les mises à jour viennent de toi.

- La créer une seule fois, juste avant le premier envoi (étape 8 de `mode-emploi.md`).
- La garder à deux endroits sûrs, avec son mot de passe, par exemple dans un gestionnaire de mots de passe.
- Ne jamais la mettre sur GitHub. Le dépôt l’ignore déjà (`*.keystore`, `*.jks`, `keystore.properties`).
- Perdue ? Google permet de la remplacer depuis Play Console, tant que tu as accepté la signature gérée par Google.

```
keytool -genkeypair -v -keystore moncap-envoi.jks -alias moncap -keyalg RSA -keysize 4096 -validity 10000
```

Puis un fichier `keystore.properties`, à côté de `package.json` :

```
fichier=moncap-envoi.jks
motDePasse=…
alias=moncap
```

## Le vocal, mis de côté

La version 1 est à l’écrit : pas de micro, pas de voix, pas de modèle vocal. L’appli est plus légère et demande une autorisation de moins. Le code du vocal est gardé. Pour le remettre un jour :

1. Dans `app/js/config.js`, `vocal: true`.
2. Télécharger `vosk-model-small-fr-0.22.zip` sur https://alphacephei.com/vosk/models (licence Apache 2.0), puis `node outils/modele-voix.mjs vosk-model-small-fr-0.22.zip`. Sans lui, tout marche sauf « Hey Pépite ».
3. Fabriquer avec `-Pvocal=oui` : c’est ce qui ajoute l’autorisation du micro.
4. Remettre les textes sur la voix dans `app/legal/confidentialite.html`, `app/legal/sources.html` et `play-store/securite-des-donnees.md` (ils sont dans l’historique du dépôt, version 6.1).

## Les commandes

Il faut Node 24, Java 21 et les outils Android (plateforme 37, build-tools 37).

```
npm install
npx cap sync android
cd android
./gradlew assembleDebug     # APK d’essai : app/build/outputs/apk/debug/
./gradlew bundleRelease     # AAB : app/build/outputs/bundle/release/
```

## À chaque nouvelle version

1. Monter `versionCode` (1, 2, 3…) et `versionName` dans `android/app/build.gradle`, et `version` dans `app/js/config.js`.
2. Changer `VERSION` dans `app/sw.js`.
3. Lancer `npm test`, puis les commandes ci-dessus.

## Le contrôle avant d’envoyer à Google

1. Lancer `npm run publier:controle` : il donne la liste de ce qui manque (textes à compléter, abonnement simulé, serveur vide, salon en mode essai, version pas montée).
2. Tant qu’il affiche une croix, ne rien envoyer à Google.
3. Une fois la version en ligne, lancer `npm run publier:controle -- publiee` : il retient son numéro pour la fois suivante.
