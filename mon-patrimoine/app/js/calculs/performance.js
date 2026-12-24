// La performance : ce que l'argent a vraiment gagné, hors versements. Rien n'est inventé : sans prix assez ancien, on le dit.
// Montants en centimes entiers, prix à l'unité en centimes (décimales permises), t en millisecondes, d = "AAAA-MM-JJ".
//
// positions(E, { qui = "tous", vue = "tout", cours }) -> une position par actif, sans les dettes.
//   vue : "tout" (placements), "sans-crypto", "crypto", "biens" (placements, logements et objets). cours : ce que rend cours.js, facultatif.
//   { id, a (l'actif), c (sa classe), nom, nature, groupe, qui, portefeuille (clé), parts (true : quantité × prix),
//     valeur, quantite, prix, prixJour ("AAAA-MM-JJ" du dernier prix, ou null), pru (prix de revient moyen, ou null),
//     cout (des parts encore détenues, ou null si inconnu), latent, latentPct, encaisse (gain déjà pris par des ventes), revenus, frais, total (gain total), totalPct,
//     mise (tout ce qui a été investi), recupere (tout ce que les ventes ont rendu), depuis (premier achat, ou null), ops, points }
//   null veut dire « inconnu », jamais zéro.
// periode(positions, cle, maintenant = Date.now()) -> { g, p, depuis, complet, serie, raison, part, manquent, base }
//   cle : "1j" "7j" "1m" "1a" "5a" "10a" "achat". positions : une seule, un portefeuille, une famille ou tout.
//   g : gain hors versements, ou null. p : en % de l'argent engagé sur la période, ou null.
//   depuis : "AAAA-MM-JJ", vrai début du calcul (null si la date d'achat manque). complet : toute la période, pour toutes les lignes.
//   serie : [{ t, v, g }], v = valeur des lignes suivies à cet instant, g = gain depuis le début. Vide s'il y a moins de deux points.
//   raison : null, "cours" (pas de prix assez ancien), "date" (date d'achat inconnue), "mise" (prix d'achat inconnu), "partiel" (certaines lignes manquent), "vide".
//   part : 0 à 1, valeur des lignes comptées sur la valeur totale. manquent : [id] des lignes laissées de côté.
// serieCours(position, cle, maintenant) -> { serie: [{ t, v }], pru, ops: [{ t, prix, type, q, montant }], depuis, complet, raison } : le prix d'une part, pour la courbe de la fiche.
// portefeuilles(positions) -> [{ cle, enveloppe, plateforme, qui, nom, valeur, part, positions }], du plus gros au plus petit.
// bouclier(positions) -> { mise, recupere, part } : la part de la mise déjà récupérée par des ventes, 0 à 100, ou null.
