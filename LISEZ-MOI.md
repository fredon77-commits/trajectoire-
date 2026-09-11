# Installer Trajectoire sur ton Galaxy S24

Tout se fait depuis le téléphone, sans ordinateur et sans compilation.
Compte environ 10 minutes la première fois. Ensuite, plus jamais.

## Étape 1 — Compte GitHub

Va sur **github.com**, crée un compte gratuit (adresse mail + mot de passe).

## Étape 2 — Créer le dépôt

Bouton **+** en haut à droite → **New repository**.

- Repository name : `trajectoire`
- Coche **Public** (obligatoire pour l'hébergement gratuit)
- **Create repository**

## Étape 3 — Envoyer les fichiers

Sur la page du dépôt : **uploading an existing file**.

Envoie ces 6 fichiers, tous ensemble, **sans dossier** :

- `index.html`
- `manifest.webmanifest`
- `sw.js`
- `icon-192.png`
- `icon-512.png`
- `icon-maskable-512.png`

Puis **Commit changes**.

## Étape 4 — Activer l'hébergement

Onglet **Settings** → menu de gauche **Pages**.

Sous *Branch*, choisis **main** puis **Save**.

Attends 1 à 2 minutes. Une adresse apparaît en haut de la page :

```
https://TON-PSEUDO.github.io/trajectoire/
```

## Étape 5 — Installer l'application

Ouvre cette adresse dans **Chrome** sur ton S24.

Chrome propose **« Installer l'application »** (bannière en bas, ou menu ⋮
→ *Installer l'application*).

Appuie dessus. C'est fini.

---

## Ce que tu obtiens

- L'icône dorée dans ton tiroir d'applications, comme n'importe quelle app
- Ouverture en plein écran, **sans barre d'adresse Chrome**
- Fonctionnement **hors connexion** (le service worker met tout en cache)
- Apparition dans le sélecteur d'applications récentes

C'est la différence avec un simple raccourci : ici, Android la traite comme
une vraie application.

## Récupérer tes données

Au premier lancement, un bandeau doré propose de restaurer une sauvegarde.
Depuis ton ancienne version : ⚙ → **Copier ma sauvegarde**, puis colle le
texte dans le bandeau.

## Mettre à jour plus tard

Remplace `index.html` dans le dépôt GitHub (bouton *Add file → Upload files*),
et change `trajectoire-v1` en `trajectoire-v2` dans `sw.js` pour forcer le
rafraîchissement du cache.

## Pourquoi pas un APK ?

Un APK doit être compilé et signé avec le SDK Android, sur un ordinateur ou
un serveur. Je n'ai pas pu le faire à ta place : l'environnement où je
travaille n'a pas ces outils et n'a pas accès au réseau pour les installer.

Cette méthode donne le même résultat visuel et fonctionnel, sans compilation
ni installation depuis une source inconnue.
