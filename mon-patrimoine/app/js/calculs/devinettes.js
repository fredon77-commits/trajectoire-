// « Devine tes chiffres » : de petites questions dont la réponse est dans ses propres mois. Rien d'inventé : une question qui ne se pose pas vraiment ne sort pas.
// Chaque question : { id, q, choix: [textes], bon: numéro de la bonne, dit: ce que ça veut dire }. Le même jour, les mêmes questions dans le même ordre.
import { endroits, enUnAn, habitudes, plusGros, postesDuMois, surCent } from "./tendances.js";
import { somme } from "./budget.js";

const graine = (s) => [...s].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 100003, 7);
/** Un mélange toujours pareil pour un même mot : la page peut se redessiner sans que les réponses bougent. */
function melanger(L, mot) { const R = [...L]; let g = graine(mot); for (let i = R.length - 1; i > 0; i--) { g = (g * 7919 + 13) % 100003; const j = g % (i + 1); [R[i], R[j]] = [R[j], R[i]]; } return R; }
// Un faux nombre se distingue au premier coup d'œil : il s'écarte d'au moins un tiers, et s'arrondit comme le vrai.
const pasPour = (v) => (v >= 200000 ? 10000 : v >= 50000 ? 5000 : v >= 10000 ? 1000 : v >= 2000 ? 500 : 100), arrondi = (v, pas) => Math.max(pas, Math.round(v / pas) * pas);
const sommes = (v, mot) => { const pas = pasPour(v), F = [[0.45, 1.6], [0.6, 1.9], [0.35, 0.65], [1.4, 1.9]][graine(mot) % 4]; return [arrondi(v, pas), ...F.map((f) => arrondi(v * f, pas))]; };
const nombres = (n, mot, max = Infinity) => { const F = [[0.5, 1.6], [1.5, 2], [0.4, 0.7]][graine(mot) % 3]; const L = F.map((f) => Math.round(n * f)); return [n, ...L.map((x, i) => (x === n || x > max ? Math.max(0, n - 3 * (i + 1)) : x))]; };

/** o : { eur, pluriel, nomMois(cle), jours: ["lundi", …] } pour écrire les phrases. Les noms des postes passent par o.h. */
export function devinettes(L, jour, o) {
  const x = [...L].reverse().find((y) => y.entier && !y.encours) || L.at(-1); if (!x || !x.entier || x.achats.length < 5) return [];
  const { eur, pluriel, nomMois, jours, h } = o, mois = nomMois(x.cle), Q = [], P = postesDuMois(L, x), total = somme(P, (p) => p.v);
  const poser = (id, q, L0, texte, dit) => { const C = [...new Set(L0.map(texte))]; if (C.length < 2) return; const R = melanger(C, jour + id); Q.push({ id, q, choix: R, bon: R.indexOf(C[0]), dit }); };
  // La première catégorie doit dépasser nettement le deuxième, sinon la question n'a pas une seule réponse.
  if (P.length >= 3 && P[0].v >= P[1].v * 1.15) poser("premier", `Quelle catégorie t’a coûté le plus en ${mois} ?`, P.slice(0, 3), (p) => h(p.nom), `${h(P[0].nom)} : ${eur(P[0].v)}, soit ${Math.round((P[0].v / total) * 100)} € sur 100 € dépensés.`);
  const H = habitudes([x]);
  if (H) {
    poser("achats", `Combien d’achats as-tu notés en ${mois} ?`, nombres(H.n, `${jour}achats`), (n) => String(n), `${H.n} achats, pour ${eur(H.moyen)} en moyenne chacun.`);
    if (H.sans !== null && !H.lu && H.suivis >= 14) poser("sans", `Entre le ${H.du === 1 ? "1er" : H.du} et le ${H.au} ${mois}, combien de jours sans dépense notée ?`, nombres(H.sans, `${jour}sans`, H.suivis), (n) => String(n), H.sans ? `${pluriel(H.sans, "jour")} sur ${H.suivis}. Ces jours-là, rien n’est noté.` : "Aucun : tu as noté au moins une dépense chaque jour.");
  }
  const S = habitudes(L.slice(-3));
  if (S?.semaine && !S.lu) { const R = S.semaine.map((s, i) => ({ v: s.v, i })).sort((a, b) => b.v - a.v); if (R[0].v >= R[1].v * 1.15) poser("semaine", "Quel jour de la semaine te coûte le plus ?", [R[0].i, R[2].i, R[5].i], (i) => `Le ${jours[i]}`, `Le ${jours[R[0].i]}. Le savoir aide à prévoir ce jour-là.`); }
  const c = surCent(x);
  if (c && c.charges >= 10 && c.charges <= 90) poser("charges", `En ${mois}, sur 100 € entrés, combien pour tes charges fixes ?`, [c.charges, ...[-18, 17].map((d) => Math.max(3, c.charges + d))], (n) => `${n} €`, `${c.charges} €. Une charge baissée une fois, c’est de l’argent en plus tous les mois.`);
  const U = enUnAn(L), u = U.length ? U[graine(jour) % Math.min(3, U.length)] : null;
  if (u && u.an >= 12000) poser("an", `« ${h(u.nom)} » : combien en un an${u.vrai ? "" : ", à ce rythme"} ?`, sommes(u.an, `${jour}an`), (v) => eur(v, { rond: true }), `${u.vrai ? "Ce que tu as vraiment dépensé sur 12 mois." : `Environ ${eur(u.mois, { rond: true })} par mois, 12 fois.`} Petite ou grosse, une dépense se juge mieux sur un an.`);
  const G = plusGros(x, 1)[0];
  if (G && G.v >= 2000) poser("gros", `Ton plus gros achat de ${mois}, c’était combien ?`, sommes(G.v, `${jour}gros`), (v) => eur(v, { rond: true }), `${eur(G.v)}${G.nom !== G.poste ? `, « ${h(G.nom)} »` : `, dans « ${h(G.poste)} »`}.`);
  const d = P.filter((p) => p.d !== null && p.sur >= 2 && Math.abs(p.d) >= Math.max(1500, p.moyenne * 0.2))[0];
  if (d) poser("tendance", `En ${mois}, « ${h(d.nom)} » a coûté plus ou moins que d’habitude ?`, d.d > 0 ? ["Plus", "Moins"] : ["Moins", "Plus"], (t) => t, `${eur(Math.abs(d.d), { rond: true })} de ${d.d > 0 ? "plus" : "moins"} : ${eur(d.v, { rond: true })}, contre ${eur(d.moyenne, { rond: true })} d’habitude.`);
  const T = endroits(L), t = T.L[0];
  if (t && t.n >= 4) poser("endroit", `Combien de fois es-tu passé chez « ${h(t.nom)} » en ${T.mois > 1 ? `${T.mois} mois` : mois} ?`, nombres(t.n, `${jour}endroit`), (n) => String(n), `${t.n} fois, pour ${eur(t.v, { rond: true })} en tout. Souvent, ce qui compte, c’est ce qui revient.`);
  return melanger(Q, jour).slice(0, 3);
}
