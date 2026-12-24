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

## Effets en chaîne (`app/js/calculs/effets.js`)

Une vente, un achat ou un versement change plusieurs choses à la fois. Une seule fonction les fait toutes, à la voix comme au doigt. Pure : ni écran, ni `localStorage`, `E` n'est jamais modifié par `simuler`.

`simuler(E, geste, { jour, id, cours }) -> { ok, manque, refus, alertes, lignes, operation, suppose, facultatif, argent, argents, dernierPrix, possede, appliquer(E) }`

- `geste` : `{ type, actif, montant, quantite, part, prix, date, contre, argent }`. Montants en centimes, `prix` en centimes par part, `part` de 0 à 1, `date` "AAAA-MM-JJ" (aujourd'hui si absente). Donner seulement ce que la personne a dit : quantité et prix se calculent ici.
- `type` : `vente`, `achat`, `echange`, `revenu`, `frais`, `versement`, `retrait`, `prix`, `credit`, et pour revenir sur un mouvement noté : `supprimer` et `corriger` (`{ actif, op, …champs changés }`) : l'argent et le mois suivent aussi.
- `actif` : l'id d'une ligne, ou une ligne à créer `{ classe, nom, enveloppe, plateforme, qui, ref }` (achat, versement). À la place, `portefeuille` (la clé de `clePortefeuille`) pour verser ou retirer sur les espèces d'un PEA ou d'un compte-titres.
- `contre` : pour un `echange`, la ligne reçue (id ou ligne à créer), avec `recu` (quantité reçue) si elle est connue. Pour une vente de crypto : `"paiement"` si elle a servi à payer un achat.
- `argent` : `"courtier"` (il reste sur le compte de la plateforme), l'id d'un compte (patrimoine ou mois), ou `"rien"` (la personne ne sait pas : l'opération est notée, aucun compte ne bouge).
- Champs en plus, selon la question posée : `solde` (le vrai solde du compte, juste avant), `quoi` (`"versement"` ou `"gain"`), `ouverture`, `verse`, `foyer` (1 ou 2), `tranche` (0, 11, 30, 41, 45), `taux`, `assurance`, `reste` (nouveau reste dû), `anticipe`, `note`.

Réponse :
- `ok` : vrai si le geste peut être enregistré. Sinon `manque` (ce qu'il faut demander, dans l'ordre) ou `refus` (une phrase toute prête). `manque` peut contenir : `actif`, `montant`, `quantite`, `prix`, `depasse`, `argent`, `solde`, `recu`, `contre`, `quoi`, `taux`.
- `dernierPrix` : `{ prix, jour }` quand un prix existe mais est trop vieux pour servir seul (plus de 7 jours, 2 pour une crypto). `possede` : ce qu'il y a sur la ligne, avec `depasse`. `argents` : `[{ id, nom, solde }]`, les réponses possibles à `argent`. `argent` : celle qui est retenue (`"courtier"`, un id, `"rien"`), ou null si aucun argent ne bouge.
- `suppose` : ce qui a été choisi sans demander (`"argent"`). À montrer, et à laisser changer.
- `operation` : `{ type, q, prix, montant, gain, prixDu, date }`. `prixDu` : date du dernier prix noté s'il a servi, sinon null.
- `alertes` : `[{ cle, texte, place }]`, phrases prêtes. `place` (centimes) : ce qui rentre encore, seulement pour `plafond`. Clés : `doublon`, `prix-loin`, `plafond`, `pea-jeune`, `deja-compte`, `ancien`, `sans-compte`, `credit-fini`, `global-et-detail`.
- `facultatif` : questions qui ne servent qu'à calculer l'impôt (`ouverture`, `verse`, `foyer`, `tranche`). Jamais bloquantes.
- `lignes` : `[{ cle, nom, avant, apres, ecart, unite, note, estime }]`, de la plus utile à la moins utile. `unite` : `"eur"` (centimes), `"parts"`, `"pct"`. `avant` null : la ligne n'existait pas. `avant` et `apres` null : je ne peux pas le calculer, `note` dit ce qu'il manque. `estime` : écrire « estimation ». Clés : `quantite`, `encaisse`, `bouclier`, `argent`, `impot`, `seuil`, `net`, `valeur`, `gain`, `finMois`, `epargne`, `revenus`, `du`, `place`, `abattement`, `economie`.
- `appliquer(E)` : refait le geste sur le vrai état, d'un bloc. À appeler dans `maj()`, avec `photo()` juste avant et `noterPatrimoine()` juste après. Rend `{ actif, op }`.

`comparer(E, f, { jour }) -> { lignes, appliquer }` : la même carte avant, après, pour n'importe quel geste du mois. `f(E)` fait le changement (ajouter une charge, changer un salaire, noter une dépense).

Mémoire facultative : `E.contrats = [{ id, enveloppe, plateforme, qui, vente, achat, ouverture, verse, foyer, retraits }]`. `vente` et `achat` : où va et d'où vient l'argent de ce portefeuille, pour ne le demander qu'une fois. Une clé `pea|banque|p1` ne survivrait pas à une sauvegarde : d'où une liste.

Budget (`calculs/budget.js`) : `ajouterSuite`, `changerSuite`, `arreterSuite` font suivre une charge, un budget ou un revenu dans les mois déjà préparés. `planRepris(E.mois, cle)` rend le plan d'épargne à reprendre pour un mois qui n'en a pas.

Plafonds (`calculs/plafonds.js`, `calculs/patrimoine.js`, `calculs/repartition.js`) : `repartir`, `completer` et `ajuster(plan, existant(…))` ne dépassent jamais la place d'un livret ni les versements restants d'un PEA. `cocherLigne(E, m, l, { cible, id, montant, sur, eur })` rend `{ ok: true }`, ou `{ ok: false, place, max, nom, texte }` sans rien changer : montrer `texte`, puis rappeler avec `montant: place` ou `sur: true` (la personne l'a vraiment versé). `refusPlafond` pose la même question sans rien écrire. `versePea` : le total versé s'il est noté (`E.contrats`), sinon le coût des lignes, donc une estimation.

**Un mois du budget** (`calculs/budget.js`)
- `bilan(m)` rend aussi `rentre` (ce qui rentre, sans l'argent repris d'un livret), `coute` (ce qui revient tous les mois), `creux` (rien ne rentre, ou moins de la moitié de ce que le mois coûte) et `garde` (ce qu'il manquerait à un autre mois pareil, retiré du conseil d'épargne). `gelPossible` garde d'abord le matelas ; `sansMatelas` est vrai quand ce n'est plus possible.
- `estRepris(revenu)` : de l'argent revenu d'un livret (`repris: true`, ou le nom le dit). Il compte dans le compte, jamais dans l'épargne conseillée.
- `jusquau(m)` : le creux le plus profond avant la rentrée qui remet vraiment le compte au-dessus de zéro. `premier` est la première date où il passe dessous (pour dire si ça presse).
- `aVirer(m, { jour, options, b })` rend `{ charge, compte, trou, maintenant, liste }`. Seule source des montants de virement : Pépite et « Compte par compte » lisent la même.
- `gelDAvant(E.mois, m)` : la somme gelée le mois d'avant, ou `null` si ce mois a déjà répondu (`gelVu`).

**Lire un relevé** (`calculs/lecture`, `calculs/classement.js`) : une opération peut porter `detail` (le texte des autres colonnes), un compte `titulaire`. `classer(ops, { personnes, titulaires })` : un crédit gros, régulier ou qui parle de paye n'est jamais un remboursement sûr, et un virement au nom du titulaire propose « Entre mes comptes ». `E.vus.taux = { CHF: { v, d } }` : dernier taux de change utilisé et sa date.

## Ce qui manque, l'impôt de l'année, un bien loué, le tableau

**Compléter.** Une ligne d'effet peut porter `completer: { actif, op, quoi, annee?, qui? }`. `quoi` : `ouverture`, `verse`, `foyer`, `tranche` (une enveloppe), `cout` (prix d'achat), `charges` (loyers d'une année), `ventes` (page de l'impôt). `bouge.js` en fait un bouton « à compléter », `ecrans/completer.js` ouvre la feuille. Sans `completer`, un montant vide se dit « pas calculé » : la règle n'est pas dans `contenu/taux.js`, rien ne la remplace. `simuler` rend aussi `geste`, pour rejouer l'opération avec l'information en plus.

Fonctions de `effets.js` (elles modifient `E` : les appeler dans `maj`) :
- `contratPour(E, { actif | portefeuille })` rend `{ cle, enveloppe, ouverture, verse, foyer, tranche }`, ou `null` si ce n'est ni un PEA, ni une assurance vie, ni un PER.
- `noterContrat(E, { actif | portefeuille, ouverture, verse, foyer, tranche }, { jour, id })` rend `{ ok, erreur, contrat }`. Une clé absente ne change pas, `null` efface. `verse` en centimes : les versements qui restent, sans les gains.
- `noterAchat(E, idActif, { cout, date })`, `noterCharges(E, annee, qui, montant)` (gardées dans `E.fiscal.charges = [{ annee, qui, montant }]`), `impotLoyers(E, annee, qui)`.
- `impotAnnee(E, annee, { qui, jour, cours })` rend `{ annee, titres, crypto, impot, loyers, annees }`. `impot` additionne titres et crypto, et vaut `null` s'il manque une information. Les loyers restent à part. Les retraits de PEA, d'assurance vie et de PER, l'or et les logements n'y sont pas.

Les informations d'une enveloppe suivent son portefeuille quand il change de nom, de banque ou de personne (`suivreContrat`, `mouvements.js`), et partent avec lui.

**Un bien loué.** Champs facultatifs de l'actif : `loyer` et `charges` (centimes par mois), `sansLoyer` (les mois passés, `["2026-12"]`). `calculs/rapporte.js` : `rendementLoyer(a, jour)` rend `{ base, loyers, charges, brut, net, loyersDe, chargesDe, manque }` ; brut = un an de loyers ÷ (achat + travaux), net = la même chose, charges retirées, avant crédit et impôts. `loyersAttendus(actifs, jour)` dit les loyers à confirmer : rien ne s'ajoute sans un geste.

**Frais.** `fraisAPart(a)` : les frais se retirent du gain, sauf quand la valeur les contient déjà (livret, contrat). `fraisOp(o)` : la part de frais d'un achat ou d'une vente. `chiffrerOp` : quantité, prix et total donnés tous les trois, la quantité ne change jamais, l'écart devient des frais.

**Réimport** (`rapprocher.js`). Plus de parts dans le fichier : `mouvement: { t, q, d }` ajoute un achat à la date du fichier, l'histoire d'avant ne bouge pas. **Import par IA** (`relais.js`) : `controle.contredites` liste les lignes où quantité × prix ne donne pas la valeur ; `juste` ne peut alors pas valoir `true`.

**Tableau** (`calculs/tableau-export.js`) : `lignesExport(E, …)`, `texteCsv(lignes)`, `cellule(x)` (une formule reçoit toujours une apostrophe), et `relireExport(octets)` pour relire son propre tableau.

**Minimums** (`contenu/plateformes.js`, champ `mini`) : `minimums(pf, { enveloppe, classe, montant, unefois, ouvert })` rend `{ sur, ailleurs, inconnu }`. Un minimum inconnu se dit, il ne s'invente pas.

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
