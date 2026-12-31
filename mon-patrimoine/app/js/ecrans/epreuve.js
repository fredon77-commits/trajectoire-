// L'épreuve d'un palier Expert : trois questions, l'explication après chacune, et d'autres chiffres au prochain essai. Rien n'est compté contre la personne.
import { E, maj, auj, parcours, enDemo } from "../etat.js";
import { PALIERS } from "../contenu/lecons.js";
import { EPREUVES, questionsDe, reussir } from "../calculs/epreuve.js";
import { aFeter } from "../calculs/chemin.js";
import { ico, eur, pct, agir, barre, bouton, calme, faire, fermer, feuille, ouvrir, pluie, rendre, vibrer } from "../ui.js";
import { pepite } from "../pepite.js";
import { moi } from "./plus.js";

const S = { id: null, L: [], i: 0, dit: null, bons: 0, essai: 0 }, mot = (x, signe = false) => (x.u === "eur" ? eur(x.v * 100, { signe }) : pct(x.v, { signe }));
const DIT = {
  gain: (d) => [`Tu as ${d.n} parts, payées ${mot(d.p)} chacune. Elles valent ${mot(d.v)} aujourd’hui. Quel est ton gain, ou ta perte, si tu vendais tout ?`, `Une part a bougé de ${mot({ v: d.v.v - d.p.v, u: "eur" }, true)}. Tu en as ${d.n} : ${mot({ v: d.n * (d.v.v - d.p.v), u: "eur" }, true)}. Tant que tu ne vends pas, il est « latent ».`],
  part: (d) => [`Une ligne payée ${mot(d.a)} vaut ${mot(d.v)}. Qu’est-ce que ça fait, en pourcentage ?`, `${mot({ v: d.v.v - d.a.v, u: "eur" }, true)}, à comparer à ce que tu as payé, ${mot(d.a)}. Pas à ce que ça vaut aujourd’hui.`],
  verse: (d) => [`Tu verses ${mot(d.m)} par mois pendant ${d.n} ans. Le simulateur affiche ${mot(d.f)} à la fin. Combien vient de ta poche ?`, `${mot(d.m)} × 12 mois × ${d.n} ans = ${mot({ v: d.m.v * 12 * d.n, u: "eur" })}. Le reste, ${mot({ v: d.f.v - d.m.v * 12 * d.n, u: "eur" })}, est un gain estimé. Il n’est pas promis.`],
  cto: (d) => [`Tu vends ${mot(d.v)} d’actions, dans un compte-titres. Tu les avais payées ${mot(d.a)}. L’impôt prend ${mot(d.t)} du gain. Que te reste-t-il ?`, d.perte ? "Tu as vendu à perte : pas de gain, donc pas d’impôt. Cette perte peut même servir contre un gain, plus tard." : `L’impôt ne touche que le gain, ${mot({ v: d.v.v - d.a.v, u: "eur" })}. Il en prend ${mot({ v: Math.round(((d.v.v - d.a.v) * d.t.v) / 100), u: "eur" })}. Ce que tu avais mis te revient en entier.`],
  pea: (d) => [`Des actions payées ${mot(d.a)}, vendues ${mot(d.v)}, dans un PEA de plus de 5 ans. Tu retires tout. Combien part en impôt ?`, `Après 5 ans, il reste les prélèvements sociaux : ${mot(d.t)} du gain de ${mot({ v: d.v.v - d.a.v, u: "eur" })}. Le même gain, dans un compte-titres, serait plus taxé.`],
  frais: (d) => [`Un placement de ${mot(d.x)} prend ${mot(d.r)} dans l’année, avant ses frais de ${mot(d.f)}. Combien gardes-tu, à peu près ?`, `${mot(d.r)} moins ${mot(d.f)}, il reste ${mot({ v: d.r.v - d.f.v, u: "pct" })} de ${mot(d.x)}. Les frais partent aussi les années où ça baisse.`],
};
const TITRE = { suivre: "Trouve le gain", net: "Trouve le net" }, VOIR = { suivre: ["simuler", "Simuler"], net: ["fiscalite", "Ma fiscalité"] };
const palierDe = (id) => PALIERS.find((p) => p.id === id);
function epreuveFeuille() {
  const x = S.L[S.i], n = S.L.length, p = palierDe(S.id); if (!p) return feuille("Épreuve", "");
  if (!x) { const ok = S.bons === n; return feuille(ok ? "Épreuve réussie !" : `${S.bons} sur ${n}`, `<div class="ap-fete">${pepite({ t: 110, humeur: ok ? "fete" : "content" })}<h3>${TITRE[S.id]}</h3><p>${ok ? "Trois bonnes réponses. Tu sais lire ces chiffres-là." : "Presque. Je te repose les mêmes questions avec d’autres chiffres, quand tu veux."}</p></div>`, { pied: ok ? bouton("Terminé", "epreuve-fin") : bouton("Réessayer, avec d’autres chiffres", "epreuve", { d: { v: S.id }, icone: "refresh-cw" }) + bouton("Plus tard", "epreuve-fin", { cl: "creux" }) }); }
  const [q, suite] = DIT[x.q](x.d), signe = x.q === "gain" || x.q === "part", juste = S.dit === x.bon;
  return feuille(TITRE[S.id], `<div class="lecon">${barre((S.i / n) * 100, { nom: `Question ${S.i + 1} sur ${n}`, cl: "vert" })}<fieldset class="le-q"><legend>${q}</legend>${x.R.map((r, i) => `<button type="button" class="le-r ${S.dit === null ? "" : i === x.bon ? "bon" : i === S.dit ? "non" : "autre"}" data-a="epreuve-dire" data-v="${i}" ${S.dit === null ? "" : "disabled"}>${S.dit !== null && i === x.bon ? ico("check", 20) : ""}<span>${mot(r, signe)}</span></button>`).join("")}</fieldset>
  ${S.dit === null ? `<p class="aide">${ico("info", 16)} <span>Chiffres inventés, pour s’entraîner.</span></p>${S.i ? "" : `<button class="lien" data-a="epreuve-voir">${parcours() === "patrimoine" ? `D’abord, ouvrir « ${VOIR[S.id][1]} »` : `D’abord, voir « ${VOIR[S.id][1]} » dans la démo`}</button>`}` : `<div class="le-suite" role="status"><p><b>${juste ? "C’est ça." : "Pas tout à fait."}</b> ${suite}</p></div>`}</div>`,
  { sous: `${p.nom}, question ${S.i + 1} sur ${n}`, pied: S.dit === null ? "" : bouton(S.i + 1 < n ? "Question suivante" : "Voir le résultat", "epreuve-suite") });
}
const haut = () => document.querySelector(".f-corps")?.scrollTo?.({ top: 0 });

agir({
  epreuve: (d) => { if (!EPREUVES.includes(d.v)) return; const suite = S.id === d.v && S.L.length > 0; S.essai = suite ? S.essai + 1 : +auj().slice(8) % 4; Object.assign(S, { id: d.v, L: questionsDe(d.v, S.essai), i: 0, dit: null, bons: 0 }); vibrer(8); ouvrir("epreuve", epreuveFeuille); haut(); },
  "epreuve-dire": (d, el) => {
    const x = S.L[S.i]; if (!x || S.dit !== null) return; S.dit = +d.v; const juste = S.dit === x.bon; if (juste) { S.bons++; pluie(12, el); } vibrer(juste ? [12, 40, 24] : 10);
    if (S.i + 1 === S.L.length && S.bons === S.L.length) maj(() => { E.chemin = reussir(E.chemin, S.id, auj()); }); else rendre();
    setTimeout(() => document.querySelector(".le-suite")?.scrollIntoView?.({ block: "nearest", behavior: calme() ? "instant" : "smooth" }), 60);
  },
  "epreuve-suite": () => { S.i++; S.dit = null; if (S.i >= S.L.length && S.bons === S.L.length) setTimeout(() => pluie(28), 120); rendre(); haut(); },
  "epreuve-fin": () => { fermer("epreuve"); if (aFeter(moi(), S.id)) faire("palier-fete", { v: S.id }); },
  "epreuve-voir": () => { fermer("epreuve"); if (parcours() === "patrimoine") return faire("aller", { v: VOIR[S.id][0], ...(S.id === "suivre" ? { racine: 1 } : {}) }); if (!enDemo()) faire("lancer-demo", { v: VOIR[S.id][0] }); },
});
/** Ce que l'épreuve demande, pour la ligne du palier. */
export const titreEpreuve = (id) => TITRE[id];
