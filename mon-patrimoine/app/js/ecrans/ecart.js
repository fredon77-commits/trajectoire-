// « Annoncé le 2 décembre : 412 € » : sur Mon mois, le premier chiffre donné et ce qui l'a fait bouger, ligne par ligne. Rien à remplir, rien n'est jugé.
import { M, bilanDe, moisFini, moisNom, parcours } from "../etat.js";
import { depenseVue, prevuVu } from "../calculs/budget.js";
import { ecart } from "../calculs/annonce.js"; import { reservePasNotee, somme } from "../calculs/budget.js";
import { h, ico, eur, agir, barre, bouton, feuille, ouvrir, pastille, pluriel, vibrer } from "../ui.js";
import { enLettres } from "./periodes.js";

const PEU = 1000, VUS = 7, signe = (v) => eur(v, { signe: true }), de = (m, b = bilanDe(m)) => { const fini = moisFini(m); return ecart(m, b, { fini, garde: reservePasNotee(m, fini) }); };
/** Sous le grand chiffre. "" quand rien n'a été annoncé, ou quand l'écart ne vaut pas la peine d'être lu. */
export function ligneEcart(m, b) {
  const x = m.genere ? de(m, b) : null; if (!x || Math.abs(x.ecart) < PEU) return "";
  return `<button class="m-solde" data-k="m-ecart" data-a="ecart-fin"><span>Annoncé le ${enLettres(x.le)}<small>${eur(Math.abs(x.ecart))} de ${x.ecart > 0 ? "plus" : "moins"} ${moisFini(m) ? "à l’arrivée" : "aujourd’hui"} : pourquoi ?</small></span><b class="${x.avant < 0 ? "bl-moins" : ""}">${eur(x.avant)}</b>${ico("chevron-right", 18)}</button>`;
}
/** Dans « Mon bilan » : ce qui était annoncé et ce qui est arrivé, catégorie par catégorie. */
export function porteEcart(m) {
  const x = de(m, bilanDe(m)); if (!x?.L.length) return ""; const d = Math.abs(x.ecart) < PEU ? "comme annoncé" : `${eur(Math.abs(x.ecart))} de ${x.ecart > 0 ? "plus" : "moins"} qu’annoncé le ${enLettres(x.le)}`;
  return `<button class="carte vers-pf" data-k="bl-ecart" data-a="bl-ecart">${pastille("diff", 3, 44)}<span><b>Prévu et réel, ligne par ligne</b><small>${d[0].toUpperCase()}${d.slice(1)}</small></span>${ico("chevron-right", 20)}</button>`;
}
// Une ligne se lit en trois mots : ce qui a changé, et de combien à combien. Un montant de charge se montre sans son signe.
const n = (v) => eur(Math.abs(v));
const DITS = {
  revenus: (x) => ["banknote", x.avant ? (x.apres ? `${n(x.apres)} au lieu de ${n(x.avant)}` : "Retiré ou pas arrivé") : "Pas prévu au départ"],
  charges: (x) => ["house", x.avant ? (x.apres ? `${n(x.apres)} au lieu de ${n(x.avant)}` : "Retirée ou pas passée") : "Pas prévue au départ"],
  depenses: (x) => ["shopping-cart", x.avant ? (x.apres ? `${n(x.apres)} au lieu de ${n(x.avant)} prévus` : `Rien dépensé sur ${n(x.avant)} prévus`) : "Pas prévu au départ"],
  cote: (x) => ["piggy-bank", x.apres ? `${n(x.apres)} au lieu de ${n(x.avant)}` : `${n(x.avant)} au départ`],
  garde: () => ["circle-alert", "Gardées dans le calcul, par prudence"], base: (x) => ["wallet", x.v < 0 ? "Parti de tes comptes sans être noté, ou un solde corrigé" : "Arrivé sur tes comptes sans être noté, ou un solde corrigé"],
};
const nom = (x) => ({ cote: parcours() === "budget" ? "Mis à part" : "Mis de côté", garde: "Dépenses prévues, pas notées", base: "Tes soldes" })[x.sorte] || h(x.nom) || "Sans nom";
function feuilleEcart() {
  const m = M(), x = de(m); if (!x) return feuille("De l’annonce à aujourd’hui", `<p class="doux">Rien à comparer pour ${moisNom(m.cle)}. Dès qu’un mois est généré, je garde le chiffre annoncé ce jour-là, et je te dis ensuite ce qui l’a fait bouger.</p>`); const fini = moisFini(m), V = x.L.length > VUS + 1 ? x.L.slice(0, VUS) : x.L, R = x.L.slice(V.length), max = Math.max(...V.map((y) => Math.abs(y.v)), 1), reste = somme(R, (y) => y.v);
  const l = (k, i, titre, dit, v) => `<div class="tt-l" data-k="ec-${k}">${ico(i, 20)}<span><b>${titre}</b><small>${dit}</small></span><strong>${signe(v)}</strong><i class="tt-b ${v > 0 ? "" : "bas"}" aria-hidden="true"><u style="width:${Math.min(50, (Math.abs(v) / max) * 50).toFixed(1)}%"></u></i></div>`;
  return feuille("De l’annonce à aujourd’hui", `<p class="tt-total">Annoncé le ${enLettres(x.le)} pour fin ${moisNom(m.cle)} : <b>${eur(x.avant)}</b></p>
  ${x.L.length ? `<div class="tt-lignes">${V.map((y, i) => { const [ic, dit] = DITS[y.sorte](y); return l(i, ic, nom(y), dit, y.v); }).join("")}${R.length ? l("reste", "layers", pluriel(R.length, "autre petite différence", "autres petites différences"), "Mises ensemble", reste) : ""}</div>` : `<p class="doux">Rien n’a changé depuis.</p>`}
  <p class="tt-somme"><span>${fini ? "Le mois finit à" : "Aujourd’hui, je compte"}</span><b>${eur(x.fin)}</b></p>
  <p class="aide">${ico("info", 16)} <span>${fini ? "Un écart, c’est normal : il t’aide à mieux prévoir le mois d’après." : "Une dépense prévue puis faite ne change rien : elle était déjà comptée. Seul l’imprévu fait bouger ce chiffre."}</span></p>`);
}
// Prévu et réel, une catégorie après l'autre : le tableau que tient celui qui avait un tableur. Les mêmes montants que « Dépensé ce mois ».
function feuillePrevu() {
  const m = M(), L = m.depenses.map((d) => ({ d, x: depenseVue(d), p: prevuVu(d) })).filter((y) => y.x || y.p).sort((a, b) => Math.max(b.p, b.x) - Math.max(a.p, a.x)), X = somme(L, (y) => y.x), P = somme(L, (y) => y.p), fini = moisFini(m);
  const reste = (x, p) => (x > p ? `${eur(x - p)} de plus` : (fini ? `${eur(p - x)} de moins` : `reste ${eur(p - x)}`));
  return feuille(`Prévu et dépensé en ${moisNom(m.cle)}`, L.length ? `<p class="tt-total"><b>${eur(X)}</b> dépensés sur ${eur(P)} prévus</p><div class="tt-lignes">${L.map(({ d, x, p }) => `<div class="tt-l pr-l" data-k="pr-${h(d.id)}">${ico(d.icone || "shopping-cart", 20)}<span><b>${h(d.nom)}</b><small>${eur(x)} sur ${eur(p)}</small></span><strong class="${x > p ? "pr-plus" : ""}">${reste(x, p)}</strong>${barre(p ? Math.min(100, (x / p) * 100) : 100, { cl: x > p ? "orange" : "vert", nom: `${eur(x)} sur ${eur(p)}` })}</div>`).join("")}</div>
  <p class="aide">${ico("info", 16)} <span>${X > P ? "Un mois qui déborde, ça arrive : ça aide à mieux prévoir le suivant." : "Une catégorie qui déborde peut se rattraper sur une autre."}</span></p>` : `<p class="doux">Rien de prévu ni de dépensé pour ce mois.</p>`, { pied: bouton("Changer mes budgets", "bl-etape", { d: { v: "depenses" }, cl: "creux", icone: "pencil" }) });
}
agir({ "ecart-fin": () => { vibrer(6); ouvrir("ecart-fin", feuilleEcart); }, "prevu-reel": () => { vibrer(6); ouvrir("prevu-reel", feuillePrevu); } });
