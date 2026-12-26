# Le serveur de Mon Cap

Il fait trois choses au lancement : les réponses de Pépite en ligne, la vérification des abonnements Google Play et les rétractations (remboursement et accusé de réception). Le salon et sa modération sont prêts mais **fermés** (`COMMUNAUTE = "non"` dans `wrangler.toml`, voir `play-store/ouvrir-le-salon.md`).

Il ne garde aucun chiffre de budget. Un nom et un mail ne sont gardés que si la personne renonce à son contrat, parce que la règle le demande : cinq ans, puis effacés.

Il tourne chez Cloudflare. Le palier gratuit suffit pour démarrer. Compte une petite heure la première fois.

Tant que le serveur n'est pas en ligne, l'application marche quand même : le budget et le patrimoine restent sur le téléphone.

## Ce qu'il te faut

- Un ordinateur avec [Node.js](https://nodejs.org) (bouton « LTS »).
- Un compte [Cloudflare](https://dash.cloudflare.com/sign-up), gratuit, sans carte bancaire.
- Une clé [Claude Console](https://platform.claude.com), payante à l'usage (voir « Ce que ça coûte »). Sans elle, Pépite répond seulement avec ce qu’elle sait dans l’appli.
- Plus tard, pour les abonnements : ton compte Google Play Console.

## Mise en ligne, pas à pas

Ouvre un terminal dans ce dossier `serveur`. Sous Windows : clic droit dans le dossier, « Ouvrir dans le terminal ».

**1. Installer l'outil de Cloudflare et se connecter**

```
npm install
npx wrangler login
```

Une page s'ouvre : accepte. L'outil affiche parfois une annonce pour un autre programme, `cf` : ignore-la.

**2. Créer la base de données, en Europe**

```
npx wrangler d1 create mon-cap --jurisdiction eu
```

Si on te propose de modifier le fichier de réglages à ta place, réponds non. Copie le `database_id` affiché (une longue suite de lettres et de chiffres), ouvre `wrangler.toml` et colle-le à la place de `COLLE-ICI-L-IDENTIFIANT-DE-TA-BASE`. Ce n'est pas un secret.

**3. Créer les tables et les six groupes officiels**

```
npm run base
```

Réponds oui. Tu dois voir trois lignes avec une coche.

**4. Poser les secrets**

Un secret se tape dans le terminal quand il te le demande. Ne l'écris jamais dans un fichier du projet.

```
npx wrangler secret put SEL_IP
npx wrangler secret put ANTHROPIC_API_KEY
```

- `SEL_IP` : une longue phrase au hasard, 30 caractères ou plus. Elle rend les adresses IP illisibles. Tu n'auras pas à t'en souvenir.
- `ANTHROPIC_API_KEY` : dans Claude Console, « API keys », crée une clé et colle-la. Fixe aussi une limite de dépense mensuelle dans la même console, par exemple 20 $.

Au premier secret, on te demande si tu veux créer le serveur « mon-cap » : réponds oui.

**5. Mettre en ligne**

```
npm run deploy
```

L'adresse s'affiche à la fin, du type `https://mon-cap.TON-NOM.workers.dev`. Ouvre-la dans ton navigateur en ajoutant `/sante` au bout. Tu dois lire `"ok":true`. `assistant` vaut `true` si la clé Claude est posée. `salon` vaut `false`, c’est voulu.

**6. Brancher l'application**

Ouvre `app/js/config.js` et colle l'adresse, sans `/sante`, dans le champ `serveur` :

```js
serveur: "https://mon-cap.TON-NOM.workers.dev",
```

Reconstruis l'application : Pépite en ligne et les abonnements sont branchés.

**7. Brancher les abonnements** (quand l'application est dans Google Play Console)

1. Sur [console.cloud.google.com](https://console.cloud.google.com), crée un projet et active « Google Play Android Developer API ».
2. Dans « IAM et administration », « Comptes de service », crée un compte, puis une clé au format JSON. Un fichier se télécharge.
3. Dans Google Play Console, « Utilisateurs et autorisations », invite l'adresse mail de ce compte de service. Donne-lui l'accès aux données financières et la gestion des commandes et des abonnements. Google peut mettre un jour à l'activer.
4. Dans Cloudflare, ouvre « Workers », `mon-cap`, « Settings », « Variables and Secrets ». Ajoute un secret nommé `GOOGLE_COMPTE_SERVICE` et colle tout le contenu du fichier. Puis supprime le fichier de ton ordinateur.

`/sante` affiche alors `"achats":true`. Sans ce secret, le serveur répond « indisponible » et n'ouvre aucun droit.

**8. Brancher les accusés de réception**

Quand une personne renonce à son contrat dans les 14 jours, elle doit recevoir un mail daté. Suis `agent-mail/INSTALLER.md`, point 6 : il te donne une adresse et une clé. L’adresse va dans `wrangler.toml`, ligne `RELAIS_MAIL`. La clé se pose comme un secret :

```
npx wrangler secret put CLE_RELAIS
```

`/sante` affiche alors `"accuses":true`. Le remboursement marche sans ce réglage, mais l’accusé reste à envoyer à la main, étiquette « à vérifier ».

## Régler

Tout est dans `wrangler.toml`, puis `npm run deploy` : nombre de questions par jour, plafonds de dépense, modèle Claude, adresse d'une version web.

Relance aussi `npm run deploy` quand la foire aux questions ou les taux de l'application changent : Pépite les lit au moment de la mise en ligne.

## Comment la modération décide

1. Un filtre lit le message tout de suite, sans IA. C'est le même que dans l'application.
2. Claude donne un second avis, en 4 secondes au plus. S'il ne répond pas, le message reste caché et la personne le sait. Il est relu dans les minutes qui suivent, puis il paraît ou il est refusé. **Sans clé Claude, aucun message ne paraît** tant que tu ne l'as pas validé toi-même.
3. Un message refusé n'est pas publié. Sanctions : avertissement, pause de 24 h, pause de 7 jours, suppression. Menace, haine, exploitation de mineur, incitation au suicide : suppression, mais jamais sur la seule parole du filtre. Claude relit d'abord ; s'il ne répond pas, la personne est en pause 7 jours ; s'il n'est pas d'accord, le message est refusé sans sanction. La détresse n'est jamais punie. Après une suppression, la même connexion ne peut pas recréer de profil pendant 23 heures, et le pseudo reste bloqué 6 mois.
4. Trois signalements de comptes différents cachent un message jusqu'à sa relecture.
5. Une personne en détresse n'est jamais punie ni notée : elle reçoit le 3114.

## Répondre à une contestation

La personne t'écrit avec une référence, par exemple `MC-7KQ2-M9XD`. Dans Cloudflare, ouvre « D1 », `mon-cap`, « Console », et colle ces lignes en changeant la référence.

Voir la décision :

```sql
SELECT * FROM journal WHERE reference = 'MC-7KQ2-M9XD';
```

Si c'était une erreur, retirer l'avertissement et la pause :

```sql
UPDATE comptes SET avertissements = MAX(avertissements - 1, 0), pause_jusqua = NULL WHERE id = (SELECT compte FROM journal WHERE reference = 'MC-7KQ2-M9XD');
UPDATE journal SET issue = 'Erreur, sanction annulée' WHERE reference = 'MC-7KQ2-M9XD';
```

Si le profil a été supprimé, ses messages ne reviennent pas, mais la personne peut recréer un profil avec le même pseudo dès que tu lances cette ligne (et 23 heures au plus après la suppression) :

```sql
DELETE FROM bannis WHERE reference = 'MC-7KQ2-M9XD';
```

Lire les signalements récents, dont ceux sur Pépite :

```sql
SELECT type, raison, extrait, datetime(date / 1000, 'unixepoch') AS quand FROM signalements ORDER BY date DESC LIMIT 50;
```

Les messages en attente ou signalés sont cachés. Sans clé Claude, c'est à toi de les relire. Les voir, puis en remettre un en ligne :

```sql
SELECT id, titre, texte FROM sujets WHERE masque = 1;
SELECT id, texte FROM reponses WHERE masque = 1;
UPDATE reponses SET masque = 0, a_revoir = 0 WHERE id = 'ID-DU-MESSAGE';
```

## Ce qui est gardé, et combien de temps

| Quoi | Durée |
|---|---|
| Pseudo, avatar, messages, mercis | Jusqu'à la suppression du profil |
| Empreinte du jeton de connexion (jamais le jeton) | Pareil |
| Journal des sanctions : référence, règle, motif, extrait de 200 caractères au plus sans donnée personnelle | 6 mois ; effacé si la personne supprime elle-même son profil |
| Signalements, empreintes des profils bannis | 6 mois |
| Adresse IP | Jamais en clair ; empreinte salée, effacée en moins de 24 h |
| Questions à Pépite, réponses, chiffres partagés | Jamais enregistrés ici |
| Achat | Empreinte du jeton Google et date de fin |

Les messages à modérer et les questions à Pépite sont envoyés à l'API de Claude (Anthropic). À écrire dans la politique de confidentialité et dans le formulaire « Sécurité des données » de Google Play.

## Ce que ça coûte

Pour 1 000 utilisateurs actifs par mois, tarifs de décembre 2026, hors TVA :

| Poste | Hypothèse | Calcul | Par mois |
|---|---|---|---|
| Cloudflare | moins de 100 000 demandes par jour | palier gratuit | 0 $ |
| Pépite | 8 000 questions ; 14 000 jetons de référence en cache, 700 neufs, 800 de réponse | cache écrit 2,04 $ + cache lu 1,12 $ + neufs 0,56 $ + réponses 3,20 $ | 6,92 $ |
| Modération | 3 000 messages ; 2 500 jetons de consignes en cache, 250 neufs, 300 de réponse | 0,37 $ + 0,08 $ + 0,08 $ + 0,45 $ | 0,97 $ |
| **Total** | | | **environ 8 $** |

Tarifs de `claude-haiku-5-5` par million de jetons : 0,10 $ en entrée, 0,50 $ en sortie, 0,01 $ en lecture de cache, 0,20 $ en écriture de cache d'une heure. Les volumes sont des hypothèses : regarde ta vraie consommation après un mois.

Même si quelqu'un abuse, les plafonds de `wrangler.toml` bloquent la dépense autour de 100 $ par mois. C'est un calcul au pire : 1 000 questions et 1 875 modérations par jour, toutes avec la réponse la plus longue possible. Baisse-les si tu veux moins, monte-les si l'application grandit. Mets aussi une limite de dépense dans ton compte Anthropic : c'est la vraie sécurité.

Un modèle plus fin existe. Avec `claude-sonnet-5-6` partout, compte environ 145 $ pour le même usage. Tu peux aussi ne changer que `MODELE_MODERATION` ou que `MODELE_ASSISTANT`.

Au-delà du palier gratuit de Cloudflare (100 000 demandes par jour, 100 000 lignes écrites par jour), les demandes échouent jusqu'au lendemain. L'offre payante commence à 5 $ par mois.

## En cas de souci

| Ce que tu vois | Quoi faire |
|---|---|
| `/sante` répond « La base de données n'est pas prête » | Refais les étapes 2 et 3 |
| L'application dit « Pas de connexion » | Vérifie l'adresse dans `config.js` ; pour une version web, ajoute son adresse dans `ORIGINES_WEB` |
| Pépite est « indisponible » | Clé Claude absente, crédit épuisé ou plafond atteint |
| Tu veux voir les erreurs en direct | `npx wrangler tail` ; aucun message de membre n'y apparaît |

## Vérifier le code

```
npm test
```

Les tests n'utilisent pas le réseau : la base est en mémoire, les API Claude et Google sont imitées.
