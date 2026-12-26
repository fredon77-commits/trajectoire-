# Installer l’assistant qui répond aux mails

Compte 10 minutes. L’assistant vit dans la boîte contactmonpatrimoine1@gmail.com, sans serveur à louer. Il passe toutes les 5 minutes, répond aux questions simples et te passe le reste.

Au début il n’envoie rien : il prépare des brouillons. Tu lis les 5 à 10 premiers, puis tu lui donnes le feu vert.

**Sur téléphone ou ordinateur ?** Le plus confortable est un ordinateur. Sur ton Galaxy, passe par Chrome, menu ⋮, « Version pour ordinateur ». Je n’ai pas pu essayer sur un vrai téléphone : si l’éditeur de Google coince, dix minutes sur un ordinateur emprunté suffisent, et tu n’en auras plus besoin ensuite.

## 1. Préparer la clé (3 minutes)

1. Va sur https://platform.claude.com et crée un compte. Ce n’est pas le même que ton abonnement Claude.
2. Dans la facturation, ajoute un petit crédit, par exemple 5 $, et laisse la recharge automatique éteinte. Ainsi, la dépense ne peut pas dépasser ce crédit.
3. Ouvre https://platform.claude.com/keys/api-keys, crée une clé nommée « mails », et copie-la. Elle ne s’affiche qu’une fois.

Cette clé, c’est comme une carte prépayée : ne l’envoie à personne et ne la mets jamais dans le code.

## 2. Coller le script (3 minutes)

1. Ouvre un onglet de navigation privée et connecte-toi **seulement** à contactmonpatrimoine1@gmail.com. Avec plusieurs comptes ouverts, Google se trompe souvent de boîte.
2. Va sur https://script.google.com et clique sur « Nouveau projet ». Nomme-le « Assistant mail ».
3. Efface ce qui est écrit dans la page, puis colle tout le contenu du fichier `agent-mail/a-coller/Code.gs`. Sur GitHub, ouvre ce fichier et touche le bouton qui copie le fichier entier.
4. Enregistre avec l’icône de disquette.

Prends bien le fichier du dossier `a-coller`. L’autre `Code.gs` est la version de travail, incomplète.

## 3. Donner la clé et ton adresse (1 minute)

À gauche, roue dentée « Paramètres du projet », tout en bas « Propriétés du script », « Ajouter une propriété » :

| Propriété | Valeur |
|---|---|
| `CLE_CLAUDE` | la clé copiée à l’étape 1 |
| `MAIL_FRED` | ton adresse personnelle, celle que tu lis tous les jours |

Enregistre.

## 4. Mettre en route (2 minutes)

1. Reviens dans l’éditeur, icône « < > » à gauche.
2. En haut, choisis `installer` dans la liste des fonctions, puis « Exécuter ».
3. Google demande ton accord. Il affiche « Google n’a pas validé cette application » : c’est normal, l’application, c’est toi. Touche « Paramètres avancés », puis « Accéder à Assistant mail », et autorise.
4. En bas, tu dois lire « Installé. Mode : brouillon ».
5. Choisis `faireUnEssai` et exécute. L’assistant écrit une réponse d’exemple dans le journal, sans rien envoyer. Si un message d’erreur apparaît, il dit quoi vérifier.

Seuls les messages reçus après cette étape sont traités. Les anciens ne bougent pas.

## 5. Le feu vert, quelques jours plus tard

Dans Gmail, les réponses préparées portent l’étiquette « Mon Cap/Brouillon à relire ». Lis-les, corrige si besoin, envoie. Après 5 à 10 bonnes réponses, reviens dans l’éditeur et exécute `passerEnAutomatique`.

Pour revenir en arrière à tout moment : `passerEnBrouillon`.

## 6. Le jour où tu vends : les accusés de réception

La loi donne 14 jours au client pour changer d’avis, avec un accusé de réception écrit. L’appli s’en occupe, le serveur rembourse, et c’est cette boîte qui envoie l’accusé. À faire une seule fois, une fois le serveur en ligne :

1. Dans « Propriétés du script », ajoute `CLE_RELAIS` : une longue suite au hasard, 40 caractères ou plus. Le serveur reçoit la même, avec `npx wrangler secret put CLE_RELAIS`.
2. En haut à droite, « Déployer », « Nouveau déploiement », type « Application Web ». Exécuter en tant que : **Moi**. Qui a accès : **Tout le monde**. Sans la clé, le relais ne fait rien.
3. Copie l’adresse qui finit par `/exec` dans `RELAIS_MAIL`, dans `serveur/wrangler.toml`, puis redéploie le serveur.
4. Vérifie avec un achat de test : renonce dans l’appli, et regarde si le mail arrive.

Quand tu recolles un nouveau script, refais « Déployer », « Gérer les déploiements », crayon, « Nouvelle version » : sinon le relais garde l’ancien code.

Si le remboursement ne passe pas tout seul, tu reçois « rétractation à traiter » : fais-le dans la Play Console, page Commandes, sous 14 jours.

## Ce qui arrive chez toi

Tu reçois un mail d’alerte et le fil porte l’étiquette « Mon Cap/À traiter par Fred » avec une étoile dans ces cas :

- la personne demande un humain, un remboursement, ses données, ou renonce à son contrat ;
- un journaliste ou un partenaire écrit ;
- quelqu’un va mal, avec [URGENT] dans l’objet : lis celui-là tout de suite ;
- l’assistant doute, tombe en panne, ou sa réponse n’a pas passé le contrôle.

Tu réponds depuis Gmail, dans le fil. L’assistant se tait dès que tu prends la main.

Deux délais comptent. Une demande sur les données personnelles demande une réponse sous un mois : https://www.cnil.fr/fr/repondre-une-demande-de-droit-dacces. Une rétractation se rembourse sous 14 jours : traite-la le jour même.

## Combien ça coûte

Gmail et le script sont gratuits. Seuls les appels à l’IA se paient. Estimation par mail : environ 4 500 jetons lus et 1 200 jetons écrits.

| Modèle (propriété `MODELE`) | Prix par million de jetons, lus / écrits | Un mail | 100 mails |
|---|---|---|---|
| `claude-opus-5-6`, réglage de départ | 4 $ / 20 $ | 0,042 $ | 4,20 $ |
| `claude-sonnet-5-6` | 2 $ / 10 $ | 0,021 $ | 2,10 $ |
| `claude-haiku-5-5` | 0,10 $ / 0,50 $ | 0,001 $ | 0,11 $ |

Le calcul de la première ligne : 4 500 × 4 ÷ 1 000 000 + 1 200 × 20 ÷ 1 000 000 = 0,018 + 0,024 = 0,042 $. Prix hors taxes relevés en décembre 2026 : https://platform.claude.com/docs/en/about-claude/pricing

C’est une estimation, pas une mesure. La fonction `etat` donne le nombre réel de jetons du jour. Pour changer de modèle, modifie la propriété `MODELE`, puis repasse quelques jours en brouillon.

Plafonds déjà en place : 100 réponses et 200 traitements par jour, 5 réponses par personne et par jour, 3 par fil. Au pire, avec le réglage de départ, une journée pleine coûte autour de 8 $, dans la limite de ton crédit.

## L’arrêter

- **Une pause** : exécute `arreter`. Pour reprendre : `installer`.
- **Depuis le téléphone, sans l’éditeur** : https://myaccount.google.com/connections, « Assistant mail », puis supprime l’accès.
- **Pour de bon** : `arreter`, puis supprime le projet sur script.google.com et la clé sur platform.claude.com.

## Bon à savoir

- Active la validation en deux étapes sur cette boîte. Qui entre dans le compte voit les mails et la clé.
- Ne partage pas le projet Apps Script : la clé est visible dans les propriétés.
- L’assistant n’ouvre aucune pièce jointe et n’en envoie pas.
- Le texte des mails est transmis à Anthropic pour rédiger la réponse, sans l’adresse de la personne. La page de confidentialité de l’appli le dit.
- Si l’appli change (prix, fonctions), il faut mettre à jour `base-de-connaissances.js`, relancer `node agent-mail/assembler.mjs`, puis recoller le script. Demande-le à Claude.
- Le fichier `appsscript.json` est facultatif. Il fixe le fuseau horaire et la liste des autorisations : Paramètres du projet, coche « Afficher le fichier manifeste appsscript.json », puis colle son contenu.
- L’assistant a été testé avec une boîte et une API simulées, pas encore avec les vraies. D’où le démarrage en brouillon.
