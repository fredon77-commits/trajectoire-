# Défi « cinq agents, sept jours, un produit »

Prototype fonctionnel : une boutique mono-produit **« Portrait de mon animal »** (affiche A4 non encadrée, personnalisée) pilotée par cinq rôles — Direction, Acquisition, Boutique, Analyse, Alternant contenu — qui se réunissent deux fois par jour pendant sept jours, sous le contrôle du propriétaire.

**Mode démo par défaut. Budget réel : 0 €.** Aucune connexion Shopify, Meta ou paiement. Rien n’est publié, rien n’est acheté. Les chiffres de tunnel et de ventes sont fictifs, marqués **DÉMO** partout, et jamais additionnés au réel.

## Démarrer (une commande)

Il faut Node.js 20 ou plus récent. Aucune dépendance à installer.

```bash
npm start
```

Le terminal affiche deux liens :

- **Boutique test (mobile)** : `http://127.0.0.1:3000/boutique` (ajoutez `?variante=prerempli` pour la fiche avec le modèle prérempli)
- **Bureau privé** : `http://127.0.0.1:3000/bureau?cle=…`. La clé change à chaque démarrage. Vous pouvez la fixer avec `BUREAU_CLE=…`.

Pour ouvrir la boutique sur votre téléphone, sur le même Wi-Fi : `HOST=0.0.0.0 npm start`, puis ouvrez `http://IP-DE-VOTRE-PC:3000/boutique`. Le bureau reste protégé par sa clé.

## Version sans serveur (téléphone, GitHub Pages)

`node bin/construire-page.js` produit `dist/` : `index.html` (bureau, avec un onglet « Boutique test » affichée dans un cadre de téléphone), `boutique.html` et `app.js`. Les mêmes modules tournent entièrement dans le navigateur, sans serveur ni réseau. Vous pouvez héberger ce dossier tel quel, par exemple sur GitHub Pages comme votre appli Trajectoire. Attention : cette version n’a pas de clé d’accès. Ne la rendez pas publique si le bureau doit rester privé.

## Voir les cinq agents travailler ensemble

Dans le bureau :

- **Lancer la démo ▸▸** enchaîne J1 → J7 avec un propriétaire **simulé**, signalé comme tel dans le journal. Vous voyez chaque agent prendre la parole à tour de rôle (Direction → Analyse → Boutique → Acquisition → Alternant → Direction), se corriger, proposer et décider.
- **Mode interactif** (le mode par défaut) : **Demi-journée suivante ▸** avance d’une réunion. Les propositions arrivent dans la **file d’approbation**. Pour approuver, vous tapez le **montant exact**. Si vous refusez ou ne répondez pas, rien ne tourne.
- **Joker** : une seule consigne stratégique, par exemple « misez sur le cadeau ». Direction la lit à la réunion suivante et l’applique. Elle ne lève jamais un plafond.
- **STOP** : arrête immédiatement campagnes, tâches et demandes. Ce bouton fonctionne hors des agents, en code ordinaire.
- **Les 4 indicateurs** (dépenses pub, budget restant, commandes payées vérifiées, frais IA) affichent le **réel** en grand et la DÉMO à part.
- À la fin (ou après STOP), **Voir le rapport de fin**.

En ligne de commande :

```bash
npm run demo                                   # J1→J7 automatique, écrit rapports/rapport-demo.md
npm run demo -- --joker="Misez sur l'émotion"  # même chose avec un joker à J3
npm run rapport                                # régénère le rapport depuis var/etat-demo.json
```

## Tests

```bash
npm test             # 27 tests unitaires et d’intégration (node:test, aucune dépendance)
npm run test:mobile  # parcours réel dans Chromium émulant un Galaxy S24 (nécessite Playwright)
```

Ce qui est couvert : plafonds global et journalier, budget réel à 0 €, aucune action réelle ni appel réseau, séparation des rôles et des validations, accord sur le montant précis, brouillons vérifiés par Acquisition, joker à usage unique qui ne lève aucun plafond, stop et gel J7 15 h (heure de Paris), fin de campagne programmée avant le gel, commandes test exclues des ventes, rapprochement registre = tunnel = rapport, démo reproductible, aucun secret transmis aux agents, ordre des prises de parole, bureau protégé par clé, parcours mobile complet, aucune requête vers un tiers.

## Comment c’est construit

| Fichier | Rôle |
| --- | --- |
| `src/config.js` | Plafonds, produit, modèles. `BUDGET_REEL_EUR = 0`, `MODE = 'demo'` |
| `src/budget.js` | Registres DÉMO / RÉEL séparés, réservations, plafonds non modifiables |
| `src/bureau.js` | Droits des rôles, propositions et statuts (proposé → en file → approuvé → exécuté → vérifié / refusé / arrêté), joker, stop, gel, journal horodaté, passerelle réelle **non branchée** |
| `src/agents.js` | Les cinq « cerveaux » déterministes (scénario reproductible) |
| `src/reunion.js` | Ordre explicite des prises de parole, filtrage des données sensibles, estimation des frais IA (modèle léger pour les brouillons, modèle plus capable pour Direction et Analyse) |
| `src/simulation.js` | Horloge virtuelle J1 → J7, diffusion simulée, gel automatique |
| `src/donnees-demo.js` | Tunnel fictif à graine fixe (petits volumes, bruit réel) |
| `src/rapport.js` | Rapport de fin calculé uniquement à partir de l’état exporté |
| `src/boutique.js`, `public/boutique.html` | Boutique test mobile : aperçus SVG synthétiques, panier, commande TEST |
| `src/server.js`, `public/bureau.html` | Serveur HTTP local sans dépendance, bureau privé |
| `src/llm.js` | **Optionnel** : vrais appels à Claude (voir ci-dessous) |

**Transparence :** par défaut, les cinq rôles sont simulés dans une seule session Node par des règles écrites à l’avance. Ce ne sont pas cinq instances de Claude indépendantes. C’est affiché dans le bureau et dans le rapport.

### Mode Claude (optionnel, non activé, non testé ici)

`src/llm.js` remplace les cerveaux déterministes par de vrais appels à Claude, avec le SDK officiel. Chaque rôle reçoit ses consignes, les données du jour et les contributions précédentes. Ses actions passent par les mêmes garde-fous. Il faut :

1. `npm install @anthropic-ai/sdk`
2. Des identifiants : `ant auth login`, ou la variable `ANTHROPIC_API_KEY`
3. Un budget IA **approuvé par vous** : `BUDGET_IA_EUR=2`. Chaque appel réserve un coût maximal avant de partir et s’arrête au plafond.

Ce mode n’est pas encore branché sur `npm start`. Je n’ai pas pu l’exécuter dans l’environnement de construction (pas d’accès à l’API), donc il reste à tester.
