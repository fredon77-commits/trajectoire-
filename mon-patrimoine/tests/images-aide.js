// Des écrans inventés, posés comme le lecteur d'images les rend : des mots, avec leur place, leur taille et leur couleur. Aucun vrai compte, aucun vrai montant.
/** L : [[y, hauteur, texte à gauche, montant à droite, { x, teinte, sur, signe, bas }]] -> { l, h, mots }. bas : de combien le montant est plus bas que le texte. */
export function ecran(L, { l = 1080, h = 2340, heure = true } = {}) {
  const M = [], poser = (s, x, y, t, o = {}) => { const large = s.length * t * 0.56, chiffres = /\d/.test(s); M.push({ s, x: Math.round(x), x1: Math.round(x + large), y, y1: y + t, h: t, encre: o.encre ?? 245, teinte: o.teinte ?? null, ...(chiffres ? { sur: o.sur ?? true, signe: o.signe ?? (/^[-−]/.test(s) ? -1 : /^\+/.test(s) ? 1 : 0), lectures: [s, s, s] } : {}) }); return x + large; };
  if (heure) { poser("14:32", 68, 43, 29); poser("5G", 880, 43, 29); poser("82%", 940, 43, 29); }
  for (const [y, t, gauche, droite, o = {}] of L) { let x = o.x ?? 52; for (const s of gauche ? gauche.split(" ") : []) x = poser(s, x, y, t, { encre: o.encre }) + t * 0.4; if (droite) poser(droite, 1028 - droite.length * t * 0.56, y + (o.bas || 0), t, o); }
  return { l, h, mots: M };
}
/** Une liste de courtier : le total en haut, puis un titre et sa valeur par ligne, son gain dessous. */
export const courtier = (total, T, o = {}) => ecran([[173, 42, o.titre || "Portefeuille"], ...(total ? [[261, 72, total]] : []), ...(o.achat ? [[357, 40, "Depuis l’achat"]] : []), [612, 35, "Investissements"], ...T.flatMap(([nom, valeur, gain, plus], i) => { const y = 730 + 168 * i; return [[y, 35, nom, valeur, { ...plus, x: 184, bas: -24 }], ...(gain ? [[y + 29, 30, "", gain, { teinte: /^-/.test(gain) ? "rouge" : "vert" }]] : [])]; })], o);
/** Un compte courant : son nom, son solde, puis les opérations sous leur jour. */
export const compte = (nom, solde, J) => { const L = [[180, 46, nom], [264, 72, solde]]; let y = 440; for (const [jour, O] of J) { if (jour) { L.push([y, 40, jour]); y += 110; } for (const [lib, m, o] of O) { L.push([y, 34, lib, m, { ...o, bas: 22 }], [y + 46, 26, "Paiement par carte", "", { encre: 130 }]); y += 170; } } return ecran(L, { h: Math.max(2340, y + 200) }); };
/** L'accueil d'une banque : des comptes, chacun avec son solde. */
export const accueil = (L) => ecran([[170, 56, "Bonjour"], [300, 46, "Comptes"], ...L.flatMap(([nom, solde, fin], i) => [[440 + 170 * i, 38, nom, solde, { x: 90 }], ...(fin ? [[496 + 170 * i, 26, fin, "", { x: 90 }]] : [])])]);
