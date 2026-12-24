// Les conseils du patrimoine : des constats et des explications, jamais un ordre d'achat ou de vente.
//
// constats(E, { depensesMois = 0, jour = "AAAA-MM-JJ", tous = false, periodes }) -> au plus trois, les plus utiles d'abord (tous : la liste entière, sans les « C'est noté »).
//   { id, regle, ton: "ok" | "info" | "alerte", titre, texte, pourquoi, action: { texte, a, d } | null, sur: [id des actifs concernés] }
//   titre, texte et pourquoi sont du texte simple : à passer par h(). action s'affiche avec bouton(action.texte, action.a, { d: action.d }).
//   Actions possibles : "actif" {v}, "actualiser", "actif-prix" {v}, "actif-date" {v}, "vers-plan", "portefeuille" {v: clé}, "aller" {v: page, o}, "actif-classe" {v: classe}.
// noterConstat(E, id, jour) : « C'est noté », le conseil se repose trois mois. À appeler dans maj().
