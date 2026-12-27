import { h, ico, eur, bouton, mention, pastille } from "../ui.js";
import { parle } from "../pepite.js";

// Le tuto du DCA : la méthode, un exemple inventé, et ses limites. Jamais un placement à choisir, jamais une part à y mettre.
// L'exemple : la même somme trois mois de suite, à trois prix différents. Tout est calculé ici, rien n'est écrit à la main.
const SOMME = 10000, PRIX = [["Mois 1", 2000], ["Mois 2", 1600], ["Mois 3", 2500]];
export function exemple() { const L = PRIX.map(([nom, prix]) => ({ nom, prix, parts: SOMME / prix })), parts = L.reduce((t, l) => t + l.parts, 0), total = SOMME * L.length; return { L, parts, total, paye: Math.round(total / parts), moyen: Math.round(L.reduce((t, l) => t + l.prix, 0) / L.length) }; }
const [BAS, HAUT] = [Math.min(...PRIX.map((x) => x[1])), PRIX.at(-1)[1]], vaut = (x, prix) => Math.round(x.parts * prix);
const nb = (n) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const bloc = (icone, teinte, titre, corps) => `<section class="carte dca-bloc" data-k="t-${icone}"><div class="dca-t">${pastille(icone, teinte, 42)}<h2>${titre}</h2></div>${corps}</section>`;
/** La mention de risque de tous les écrans du DCA. */
export const RISQUE = mention("Un placement peut perdre de la valeur, parfois en totalité. Verser chaque mois n’empêche pas de perdre. Tu choisis tout : Mon Cap ne te conseille aucun placement.");
const POINTS = [
  ["Ton matelas d’abord", "Garde de côté de quoi payer un imprévu. Un placement peut baisser juste quand tu as besoin de l’argent."],
  ["Une somme que tu choisis", "La même somme revient chaque mois : choisis-la selon ton budget. Tu peux la changer, ou arrêter."],
  ["Une date fixe", "Juste après ta paye, par exemple. La date est fixée d’avance, pas selon les prix. Le prix peut baisser juste après."],
  ["Tes règles, écrites avant", "Note ce que tu feras si ça baisse : continuer, faire une pause ou arrêter. Aucune réponse n’est bonne pour tout le monde."],
  ["Un œil sur les frais", "Certains courtiers prennent des frais à chaque achat. Sur de petites sommes, ils pèsent vite lourd."],
];
export function tuto() {
  const x = exemple(), max = Math.max(...x.L.map((l) => l.parts));
  return `<h1>Le DCA, comment ça marche</h1>${parle("Le DCA, c’est placer la même somme à date fixe. Je t’explique la méthode et ses limites. Toi, tu décides si elle te convient.")}
  ${bloc("calendar-days", 1, "Ça veut dire quoi ?", `<p>DCA vient de l’anglais « dollar cost averaging ». En français, on parle de versements programmés, ou d’investissement régulier.</p><p>Quand le prix est haut, ta somme achète moins de parts. Quand il est bas, elle en achète plus. Ton prix d’achat devient une moyenne. Ça ne dit rien de ce que tu gagneras.</p>`)}
  ${bloc("chart-line", 3, "Un exemple", `<p class="doux">Des prix inventés, pour comprendre : ${eur(SOMME)} par mois pendant trois mois.</p><div class="dca-ex">${x.L.map((l) => `<div><small>${l.nom}</small><span class="dca-col"><i style="height:${Math.round((l.parts / max) * 100)}%"></i></span><b>${nb(l.parts)} parts</b><small>à ${eur(l.prix)}</small></div>`).join("")}</div>
  <p>Pour ${eur(x.total)}, tu as ${nb(x.parts)} parts, payées <b>${eur(x.paye)}</b> en moyenne, sans compter les frais. C’est moins que la moyenne des trois prix, ${eur(x.moyen)}. C’est toujours le cas quand les prix bougent : ça vient du calcul, ce n’est pas un gain.</p><p>Tout dépend de la suite. Si la part reste à ${eur(HAUT)}, tes ${eur(x.total)} valent ${eur(vaut(x, HAUT))}. Si elle retombe à ${eur(BAS)}, ils valent ${eur(vaut(x, BAS))} : tu as perdu ${eur(x.total - vaut(x, BAS))}.</p>`)}
  ${bloc("triangle-alert", 2, "Ce que ça ne fait pas", `<ul class="dca-ul"><li>Ça ne protège pas des pertes. Tu peux perdre une partie de ton argent, parfois tout.</li><li>Si les prix montent, étaler rapporte moins que tout placer dès le début, quand on a déjà la somme.</li><li>Ça ne rend pas un placement moins risqué, et ça ne dit pas s’il est bon.</li></ul>`)}
  ${bloc("check-check", 4, "5 points à regarder avant de décider", `<ol class="dca-ol">${POINTS.map(([t, d]) => `<li><b>${h(t)}</b><span>${h(d)}</span></li>`).join("")}</ol>`)}
  <button class="carte dca-reprendre" data-a="aller" data-v="simuler" data-o="projection">${ico("chart-line", 22)}<span><b>Essayer avec mes chiffres</b><small>Un calcul, pas une promesse. Tu peux changer le rendement.</small></span>${ico("chevron-right", 20)}</button>
  ${RISQUE}
  <div class="collant pl-pied">${bouton("Passer aux étapes", "dca-commencer", { icone: "arrow-right" })}</div>`;
}
