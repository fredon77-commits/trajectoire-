# Ouvrir le salon, un jour

Le salon (la communauté) est prêt dans le code, et fermé au lancement. Pourquoi : c’est la partie qui demande le plus de travail et de responsabilités, et rien ne t’oblige à l’ouvrir le premier jour. Pépite, le budget et le patrimoine marchent sans lui.

## Ce que l’ouvrir t’engage à faire

- **Lire les signalements chaque semaine**, et retirer vite un contenu illégal qu’on te signale.
- **Expliquer chaque sanction** : la raison, le fait qu’elle a été décidée automatiquement, une référence, et comment la contester. Un humain relit. Règlement européen sur les services numériques, article 17 : https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32022R2065
- **Garder un an** le pseudo et la date de création de chaque profil, dans une table à part, seulement pour la justice (décret 2021-1362). Ce n’est **pas encore fait** dans le serveur.
- **Être déclaré comme éditeur** avec une adresse et un contact, ce que les conditions prévoient déjà.

## Avant d’ouvrir, dans l’ordre

1. Ajouter au serveur la table du point « garder un an », et le motif « contenu illégal » dans les signalements.
2. Remettre dans `app/legal/confidentialite.html` le bloc gardé plus bas, et compléter `supprimer-mon-compte.html`.
3. Relire `app/legal/regles-communaute.html`, et remettre l’article sur le salon dans les conditions, avec un nouveau numéro de version : tout le monde devra accepter à nouveau.
4. Mettre à jour `securite-des-donnees.md` dans la Play Console (contenus créés par les utilisateurs), et la classification du contenu.
5. Dans `app/js/config.js`, passer `communaute` à `true`. Dans `serveur/wrangler.toml`, passer `COMMUNAUTE` à `"oui"`. Reconstruire l’appli, redéployer le serveur.
6. Mettre à jour `agent-mail/base-de-connaissances.js`, puis recoller le script.

Demande-le à Claude : c’est une demi-journée de travail, tests compris.

## Le bloc à remettre dans la page Confidentialité

```html
<h3>La communauté, si tu crées un profil</h3>
<p>Le même profil sert à la communauté et à l’assistante en ligne.</p>
<dl>
  <dt>Ce que nous gardons</dt>
  <dd>Ton pseudo, ton avatar, tes groupes, tes messages, tes mercis, tes signalements, tes avertissements et tes pauses. Pour te reconnaître sans mot de passe, l’appli garde un jeton secret ; le serveur n’en garde qu’une empreinte, qui ne permet pas de retrouver le jeton. Nous ne demandons ni ton nom ni ton mail.</dd>
  <dt>Qui le voit</dt>
  <dd>Les autres membres voient ton pseudo, ton avatar et tes messages. N’y écris rien qui permette de t’identifier.</dd>
  <dt>L’adresse IP</dt>
  <dd>Pour bloquer les abus, le serveur transforme ton adresse IP en empreinte. Cette empreinte est effacée en moins de 24 heures. Après une sanction, elle empêche aussi de recréer aussitôt un profil depuis la même connexion.</dd>
  <dt>La modération</dt>
  <dd>Chaque message est vérifié automatiquement avant de paraître, d’abord par un filtre, puis par une intelligence artificielle fournie par Anthropic, qui reçoit seulement le texte à vérifier. Une sanction peut donc être décidée automatiquement. Tu en reçois la raison, et tu peux toujours demander qu’un humain la réexamine.</dd>
  <dt>Combien de temps</dt>
  <dd>Jusqu’à ce que tu effaces un message ou ton compte. Le journal de modération est gardé 6 mois. Si tu supprimes ton compte toi-même, il est effacé aussi. Si la modération supprime un profil, l’empreinte de son jeton et son pseudo sont gardés 6 mois pour empêcher son retour. Un message que l’intelligence artificielle n’a pas pu relire reste caché jusqu’à sa vérification.</dd>
  <dt>Pourquoi nous en avons le droit</dt>
  <dd>Pour te fournir le service que tu demandes, et pour protéger les membres (intérêt légitime).</dd>
</dl>
```
