# Ouvrir la vente sur le site

La liste de ce qui doit être fait avant le premier euro encaissé. Les points de droit viennent de l'agent avocat (une IA, avec ses recherches du 26 décembre 2026). Il n'a lu que des extraits pour plusieurs textes : ils sont marqués « à relire ».

Tant que la vente est fermée, le site ne montre ni prix ni bouton pour payer, et rien d'ici n'est obligatoire.

## Les trois états du site

| État | Réglage | Ce que voit la personne |
|---|---|---|
| Essai (maintenant, dans Claude) | `app/js/essai.js` : `ESSAI = true` | L'abonnement est simulé, et l'écran le dit |
| Site public, vente fermée | `ESSAI = false` | Budget et épargne gratuits, démo du patrimoine, aucun prix |
| Vente ouverte | `ESSAI = false` et paiement branché dans `services/achats.js` | Les prix, le paiement, la résiliation et la rétractation |

Les passages des pages légales entre `<!-- vente -->` et `<!-- /vente -->` ne servent que si la vente est ouverte ou simulée.

## 1. Avant de brancher le paiement

- [ ] Activité créée, SIRET reçu. À demander entre un mois avant le début et quinze jours après.
- [ ] Nom vérifié sur data.inpi.fr et TMview, classes 9, 36 et 42 : « mon cap », « moncap », « mon cap financier », « pépite ». Une appli de finance nommée « Moncap » existe déjà sur iPhone, et `moncap.fr` et `moncap.app` sont pris.
- [ ] Contrat signé avec un médiateur de la consommation.
- [ ] Passages `[À COMPLÉTER]` remplis dans `app/legal/conditions.html` et `app/legal/confidentialite.html`.
- [ ] Question écrite à Stripe : un indépendant français peut-il utiliser leur offre qui gère la TVA à sa place, et à quel prix ?

## 2. Ce que le paiement doit faire

- [ ] Bouton d'achat libellé « S'abonner et payer » ou une formule aussi claire, avec le prix total et la durée juste au-dessus.
- [ ] Juste après l'achat, un mail de confirmation avec le contrat complet et le formulaire de rétractation (article L221-13 du code de la consommation, à relire).
- [ ] Le paiement est vérifié sur le serveur, jamais dans la page. Le code du serveur (`serveur/src/achats.js`, `retractation.js`) est écrit pour Google Play : il est à refaire pour Stripe.
- [ ] Retrouver son abonnement sur un autre appareil ou après avoir vidé son navigateur, avec le mail de l'achat. Sans cela, une personne qui a payé perd son accès.
- [ ] Offre à l'année : payée une fois, sans renouvellement automatique. Un rappel dans l'appli un mois avant la fin existe déjà.

## 3. Ce qui doit rester à portée de main

- [ ] « Résilier votre contrat » puis « Notification de la résiliation » : les deux libellés sont imposés, ils sont dans l'écran Abonnement (articles L215-1-1 et D215-1, à relire). Le bouton doit aussi être accessible sans ouvrir l'appli, donc en bas de la page d'accueil.
- [ ] « Renoncer au contrat ici » pendant quatorze jours, avec un accusé de réception daté envoyé par mail. À mettre aussi en bas de la page d'accueil.
- [ ] L'encadré officiel sur la garantie légale des services numériques, recopié mot pour mot depuis Légifrance (annexe de l'article D211-4, non lue par l'agent : à recopier sur la page officielle).
- [ ] Le lien vers le médiateur, déjà prévu dans les conditions.

## 4. Les mails

- [ ] L'agent qui répond aux mails (`agent-mail/`) parle encore d'une appli Android et de Google Play : sa base de connaissances est à réécrire pour le site avant de l'installer.
- [ ] Une boîte professionnelle, à la place de l'adresse Gmail, dès que la vente est ouverte.

## 5. Les phrases à ne jamais écrire, ni sur le site ni dans les vidéos

« Gratuit » tout seul, « garanti », « sans risque », « fais fructifier ton argent », « conseiller », « expert », « agréé », « certifié », « validé par l'AMF, la CNIL ou un avocat », « 100 % sécurisé », « n° 1 », de faux avis, de faux chiffres ou une fausse urgence.

La formule juste : « Budget et épargne gratuits. Patrimoine : 2,99 € par mois ou 24,99 € par an. »
