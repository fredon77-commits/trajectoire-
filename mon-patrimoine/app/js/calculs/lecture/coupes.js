// À quelle taille lire une image, et où couper une capture très longue. Aucun accès à l'écran ni au réseau.
export const HAUT = 2600, TROP = 24;
/** La taille de lecture : { l, h }. Une capture de téléphone se lit à 1080 points de large, une photo ou une page à 2400 points au plus. Une image minuscule est agrandie, deux fois au plus. */
export function taille(l, h) {
  const telephone = h > l * 1.45, e = telephone ? (l > 1200 ? 1080 / l : l < 800 ? Math.min(2, 1080 / l) : 1) : Math.max(l, h) > 2400 ? 2400 / Math.max(l, h) : Math.max(l, h) < 1000 ? Math.min(2, 1600 / Math.max(l, h)) : 1;
  return { l: Math.max(1, Math.round(l * e)), h: Math.max(1, Math.round(h * e)) };
}
/** Dans ces points ({ data, width, height }), la rangée la plus vide entre de et a : le milieu du plus grand blanc. Couper là ne tranche aucune ligne. */
export function rangeeVide({ data: D, width: l }, de, a) {
  let meilleur = { y: a, n: 0 }, calme = null, debut = -1, bas = Infinity; const actif = [];
  for (let y = de; y < a; y++) { let t = 0; for (let x = 2, p = (y * l + 2) * 4; x < l; x += 2, p += 8) t += Math.abs(D[p + 1] - D[p - 7]) > 24 ? 1 : 0; actif.push(t); if (t < bas) bas = t; }
  calme = bas + Math.max(1, l * 0.004);
  for (let i = 0; i <= actif.length; i++) { if (i < actif.length && actif[i] <= calme) { if (debut < 0) debut = i; } else if (debut >= 0) { if (i - debut > meilleur.n) meilleur = { y: de + ((debut + i) >> 1), n: i - debut }; debut = -1; } }
  return meilleur.y;
}
