# Mon Cap : cahier des charges technique

Document de référence pour tous ceux (humains ou agents) qui touchent au projet.

## Promesse

« Tu sais ce qu'il te restera à la fin du mois, et quoi faire du reste. » Pour les particuliers en France, sans vocabulaire de banquier.

## Trois parcours, choisis à l'entrée et modifiables ensuite

| Parcours | Contenu | Prix |
|---|---|---|
| 1. `budget` | Comptes, charges, dépenses, revenus, puis un reste de fin de mois clair. Jamais un mot sur l'épargne. | Gratuit |
| 2. `epargne` | Parcours 1 + matelas de fin de mois choisi, épargne conseillée, petit guide « où la mettre » | Gratuit |
| 3. `patrimoine` | Parcours 2 + onglets Patrimoine et Simuler, profil de risque, répartition type, check-list DCA rouge/vert, import de relevés | Abonnement, sans essai, avec mode démo |

## Règles qui ne bougent pas

1. **Les données financières restent sur le téléphone.** Rien ne part sans un geste explicite de la personne. La communauté, l'assistant en ligne et la vérification d'achat sont les seuls appels réseau.
2. **Aucun conseil en investissement personnalisé.** On montre des *répartitions types par profil* et des critères (frais, plafond, fiscalité), jamais « achète tel titre ». Chaque écran concerné affiche la mention courte. La personne remplace tout librement.
3. **Aucun chiffre inventé.** Tout taux, plafond, frais ou règle fiscale vit dans `app/js/contenu/`, avec `source` (URL officielle de préférence) et `verifie` (date AAAA-MM-JJ). Inconnu = `null`, et l'écran dit « à vérifier ».
4. **Jamais de faux utilisateurs, avis ou témoignages.** Sans serveur branché, la communauté fonctionne en « mode essai » sur le téléphone, et c'est écrit.
5. **Une fonction pas encore ouverte s'appelle « Bientôt »** et n'est jamais un argument de vente de l'abonnement.
6. Français, tutoiement, phrases courtes. Pas d'emoji dans l'interface (icônes SVG). Pas de majuscules partout.
7. Aucun secret dans le dépôt.

## Arborescence

```
mon-patrimoine/
  app/                    l'application (modules ES, sans étape de build)
    index.html  sw.js  manifest.webmanifest
    css/app.css  fonts/  img/
    js/
      config.js           réglages publics (adresse du serveur, prix affichés, mail)
      main.js  etat.js  ui.js  icones.js  pepite.js
      calculs/  budget.js  patrimoine.js  simulations.js  repartition.js  import.js
      contenu/  taux.js  plateformes.js  faq.js  classes.js
      ecrans/   …
      services/ api.js  moderation.js  assistant.js  voix.js  achats.js  rappels.js
  serveur/                Cloudflare Worker + D1 : communauté, modération, assistant, achats
  agent-mail/             Google Apps Script : réponses automatiques du support
  android/ + capacitor…   paquet Play Store
  play-store/             fiche, textes légaux, images, mode d'emploi
  tests/                  node --test
```

Node 22, `"type": "module"`, tests avec `node --test`. Aucune dépendance dans `app/`.

## Contenu (`app/js/contenu/`)

`taux.js`
```js
export const VERIFIE = "2026-12-23";
// un objet par produit, dans l'ordre du plus simple au plus exigeant
export const PLACEMENTS = [{
  id: "livret-a",              // livret-a, ldds, lep, livret-jeune, cel, pel, fonds-euros, pea-monde, scpi, crowdfunding, …
  nom: "Livret A",
  phrase: "…",                 // une phrase simple, tutoiement
  taux: 1.5,                   // % annuel net de frais, null si non garanti ou inconnu
  estime: false,               // true = hypothèse de long terme, jamais une promesse
  fourchette: null,            // [bas, haut] en % si estime
  plafond: 22950,              // € ou null
  dispo: "immediate",          // immediate | jours | annees
  risque: 1,                   // 1 à 5
  impot: "…",                  // une phrase
  conditions: "…",
  ou: "…",                     // où l'ouvrir, sans pousser une marque
  source: "https://…", verifie: "2026-12-23" }];
export const FISCAL = { pfu: {valeur, source, verifie}, prelevementsSociaux: {…}, … };
```

`plateformes.js`
```js
// critères de classement publics : frais d'abord, puis largeur de l'offre. Aucun lien rémunéré.
export const PLATEFORMES = [{ id, nom, enveloppes: ["pea","cto","assurance-vie","per","crypto","crowdfunding","scpi","metaux"],
  frais: { ordre: "…", garde: "…", gestion: "…", versement: "…" },   // texte court, null si inconnu
  coutAn: 0,            // € par an pour 100 €/mois en versement programmé, si calculable, sinon null
  bon: "…", attention: "…", source: "https://…", verifie: "…" }];
```

`faq.js`
```js
export const THEMES = [{ id: "budget", nom: "Budget" }, …];  // budget, epargne, patrimoine, bourse, fiscalite, immobilier, crypto, retraite, appli
export const FAQ = [{ id, theme, q, r, mots: ["synonymes", "sans accents"], source?: "https://…", verifie?: "…" }];
// r : 2 à 6 phrases, texte simple ; paragraphes séparés par \n\n ; listes par "\n- "
```

## Modération (`app/js/services/moderation.js`)

Module pur, partagé entre l'appli et le serveur, sans dépendance ni accès au DOM.
```js
export function examiner(texte, { type = "message" } = {})
// → { ok: true } ou { ok: false, regle, gravite: 1|2|3, motif, extrait }
export const REGLES = [{ id, titre, texte }];   // affichées telles quelles aux membres
export function sanction(avertissements, gravite) // → { type: "avertissement"|"pause"|"suppression", heures? }
```
Gravité 3 (menaces, haine, exploitation, incitation au suicide, contenu illégal) : pause de 7 jours, puis profil supprimé une fois la faute confirmée par la relecture de Claude. Une personne en détresse n'est jamais sanctionnée.
Gravité 1 et 2 : avertissement, puis pause de 24 h, puis 7 jours, puis suppression du profil.
Les refus sont expliqués, et contestables par mail auprès d'un humain.

## API (`serveur/`)

JSON, préfixe `/v1`, jeton `Authorization: Bearer`. Erreurs : `{ erreur: { code, message, …détails } }`, message en français prêt à afficher.

| Méthode et chemin | Corps | Réponse |
|---|---|---|
| `GET /sante` | | `{ ok, services: { assistant, moderation, achats } }` |
| `POST /v1/compte` | `{ pseudo, avatar, majeur: true, regles: true }` | `{ compte: {id, pseudo, avatar}, jeton }` |
| `GET /v1/compte` | | `{ compte: {id,pseudo,avatar,avertissements,pauseJusqua} }` |
| `DELETE /v1/compte` | | `{ ok }` efface profil et messages |
| `GET /v1/groupes` | | `{ groupes: [{id,nom,sujet,couleur,officiel,membres,sujets,dernier,aMoi}] }` |
| `DELETE /v1/groupes/:id` | | supprime son propre groupe |
| `POST /v1/groupes` | `{ nom, sujet, couleur }` | `{ groupe, attente }` |
| `GET /v1/groupes/:id/sujets?avant=` | | `{ sujets: [{id,groupe,titre,texte,auteur:{id,pseudo,avatar},date,reponses,mercis,merci}], suite }` |
| `POST /v1/groupes/:id/sujets` | `{ titre, texte }` | `{ sujet, attente }` |
| `GET /v1/sujets/:id` | | `{ sujet, reponses: [{id,texte,auteur,date,mercis,merci}] }` |
| `POST /v1/sujets/:id/reponses` | `{ texte }` | `{ reponse, attente }` |
| `POST /v1/merci` | `{ type: "sujet"\|"reponse", id }` | `{ merci, mercis }` bascule |
| `DELETE /v1/sujets/:id`, `DELETE /v1/reponses/:id` | | `{ ok }` auteur seulement |
| `POST /v1/signalements` | `{ type: "sujet"\|"reponse"\|"compte"\|"groupe"\|"assistant", id, raison, extrait? }` | `{ ok }` |
| `POST /v1/assistant` | `{ question, historique: [{de:"moi"\|"pepite",texte}], contexte?: string }` | `{ reponse }` |
| `POST /v1/achats/verifier` | `{ produit, jetonAchat }` | `{ actif, expire, renouvelle }` |

`attente: true` : l'IA de modération n'a pas pu donner son avis. Le contenu reste caché, il paraît après relecture. L'appli ne l'affiche pas et prévient son auteur.

Codes d'erreur : `modere` (422, avec `regle, motif, gravite, sanction`), `pause` (403, `jusqua`), `supprime` (403), `limite` (429, `attendre` en secondes), `non-connecte` (401), `invalide` (400), `introuvable` (404), `indisponible` (503).

L'assistante s'appelle **Pépite** : une pépite d'or à facettes, chaleureuse, simple, honnête, au féminin. Le logo, lui, ne porte aucun visage. Elle répond quand on l'appelle, et propose une idée à la fois, que la personne peut repousser ou couper. Elle répond seulement à la finance et à l'usage de l'appli : tout autre sujet reçoit la phrase type. La sécurité (détresse, violences, arnaques) passe toujours avant.

## Contact

contactmonpatrimoine1@gmail.com
