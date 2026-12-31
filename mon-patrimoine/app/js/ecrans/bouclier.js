// « Bouclier investi » : pour chaque placement qui bouge, ce que les ventes ont déjà rendu, face à tout ce qui y a été mis. Une page pour tout voir, une carte sur chaque ligne.
// Récupéré = net des frais de vente, avant impôt. Ce n'est ni un gain, ni le gain imposable : lui se calcule vente par vente (effets.js, fiscal.js). Les dividendes et les intérêts n'y entrent jamais.
// a.avant (mouvements.js) : ce qui a été vendu avant que la ligne soit suivie ici, noté à la main, avec sa source.
import { E, maj, photo, auj, noterPatrimoine } from "../etat.js";
import { h, ico, eur, pct, agir, bouton, aller, rendre, montant, texte, dire, vibrer, secouer, ouvrir, fermer, feuille, champ, pastille, pluriel, mention, barre, lire } from "../ui.js";
import { cols } from "../grand.js";
import { bouclier, portefeuilles } from "../calculs/performance.js";
import { nomPf } from "../calculs/mouvements.js";
import { plat } from "../calculs/classement.js";
import { lignes, position, enLettres } from "./periodes.js";

const S = { zero: false, qui: "tous" }, F = {};
const compte = (p) => p.nature === "variable" && p.parts && p.investi > 0, taux = (t) => pct(t < 100 ? Math.min(99, Math.round(t)) : Math.round(t)); // 100 % veut dire « tout est revenu », à l'euro près
const tout = () => bouclier(lignes("biens", "tous").filter((p) => compte(p) && (S.qui === "tous" || p.qui === S.qui)));

const dit = (x) => (!x.recupere ? `Rien de vendu, ${eur(x.mise)} mis` : x.recupere >= x.mise ? `Mise récupérée${x.surplus ? `, et ${eur(x.surplus)} de plus` : ""}` : `Reste ${eur(x.reste)} sur ${eur(x.mise)}`);
const rang = (x) => `<button class="actif pf-l" data-k="${h(x.p.id)}" data-a="actif" data-v="${h(x.p.id)}"><span><b>${h(x.p.nom)}</b><small>${dit(x)}</small></span><span class="a-v"><b>${taux(x.taux)}</b><small>${eur(x.recupere)}</small></span>${barre(x.part || 0, { cl: x.recupere >= x.mise ? "verte" : "", nom: `Mise récupérée à ${taux(x.taux)}` })}</button>`;

/** La carte sur la page Patrimoine. haut : en haut de la page dès qu'une vente a rendu de l'argent ; sinon une ligne discrète, plus bas, à partir de quatre placements (avant, la loupe y mène). Rien tant qu'aucun placement n'a de part et de mise. */
export function carteBouclier(P, haut) {
  const b = bouclier(P.filter(compte)); if (!b.mise || haut !== b.recupere > 0 || (!haut && b.lignes.length < 4)) return "";
  if (!haut) return `<button class="carte vers-pf" data-k="cl-bouclier" data-a="bouclier">${pastille("shield-check", 2, 44)}<span><b>Bouclier investi</b><small>Dès ta première vente, la part de ta mise déjà revenue</small></span>${ico("chevron-right", 20)}</button>`;
  const L = b.lignes.filter((x) => x.recupere > 0 && !x.vendue), n = L.length;
  return `<button class="carte bc-carte" data-k="bouclier" data-a="bouclier"><span class="bc-t">${ico("shield-check", 20)}<b>Bouclier investi</b>${ico("chevron-right", 20)}</span><span class="bc-l"><b>${eur(b.recupere, { rond: true })}</b> déjà récupérés${b.vendues.length ? "" : ` sur ${pluriel(n, "ligne")}`}</span>${barre(b.part, { cl: b.recupere >= b.mise ? "verte" : "", nom: `Mise récupérée à ${taux(b.taux)}` })}<small>${taux(b.taux)} de ce que tu as mis dans tes placements qui bougent</small></button>`;
}

// Les autres placements ont aussi une mise : on dit lesquels, et combien, pour que les totaux du site se retrouvent.
function horsBouclier() {
  const L = lignes("biens", "tous").filter((p) => (S.qui === "tous" || p.qui === S.qui) && !compte(p) && p.groupe !== "disponible" && p.groupe !== "immobilier" && p.groupe !== "objets" && !p.c.dette && p.valeur > 0 && p.investi > 0), t = L.reduce((n, p) => n + p.investi, 0); if (!t) return "";
  const N = [...new Set(L.map((p) => p.nom))]; return `<p class="aide" data-k="bc-hors">${ico("info", 16)} <span>Pas comptés ici : ${N.slice(0, 3).map((n) => `« ${h(n)} »`).join(", ")}${N.length > 3 ? ` et ${pluriel(N.length - 3, "autre", "autres")}` : ""}, ${eur(t)} mis. Le bouclier suit ce qui se vend par parts : actions, fonds, cryptos.</span></p>`;
}
export function pageBouclier() {
  const b = tout(), actives = b.lignes.filter((x) => x.recupere > 0 && !x.vendue), sans = b.lignes.filter((x) => !x.recupere && !x.vendue), cle = new Map();
  for (const x of actives) { const k = x.p.portefeuille; if (!cle.has(k)) cle.set(k, []); cle.get(k).push(x); }
  const noms = new Map(portefeuilles(b.lignes.map((x) => x.p)).map((y) => [y.cle, nomPf(E, y.cle) || [y.nom, y.plateforme !== y.nom ? y.plateforme : ""].filter(Boolean).join(" ")])), prenom = (k) => (E.personnes.length > 1 && S.qui === "tous" ? E.personnes.find((p) => p.id === (cle.get(k)[0].p.qui))?.nom || "" : ""), titre = (k) => { const n = noms.get(k) || "", p = prenom(k); return p && !` ${plat(n)} `.includes(` ${plat(p)} `) ? `${n}, ${p}` : n; };
  const G = [...cle].map(([k, L]) => ({ k, L, r: L.reduce((n, x) => n + x.recupere, 0), m: L.reduce((n, x) => n + x.mise, 0) })).sort((x, y) => y.r - x.r), flous = b.lignes.filter((x) => x.p.avant?.flou && x.p.avant.mise === null);
  return `<section class="page-actif page-fiscal page-bouclier"><h1>Bouclier investi</h1><p class="doux">Ce que tes ventes t’ont déjà rendu, face à ce que tu as mis dans tes placements qui bougent. À 100 %, tu as récupéré ta mise.</p>
  ${E.personnes.length > 1 ? `<div class="puces glisse">${[["tous", "Tout le foyer"], ...E.personnes.map((p) => [p.id, p.nom || "Sans nom"])].map(([v, t]) => `<button class="puce ${S.qui === v ? "on" : ""}" data-a="bc-qui" data-v="${h(v)}" aria-pressed="${S.qui === v}">${h(t)}</button>`).join("")}</div>` : ""}
  ${b.mise ? `<div class="carte fc-carte"><small>Déjà récupéré, avant impôt</small><b class="tres-gros" data-n="${b.recupere}"></b><p>sur ${eur(b.mise)} investis, soit <b>${taux(b.taux)}</b></p>${barre(b.part, { cl: b.recupere >= b.mise ? "verte" : "", nom: `Mise récupérée à ${taux(b.taux)}` })}</div>
  <div class="fc-quatre"><div><small>Investi en tout</small><b>${eur(b.mise)}</b></div><div><small>Récupéré, net de frais</small><b>${eur(b.recupere)}</b></div><div><small>Reste à récupérer</small><b>${eur(b.aRevenir)}</b></div><div><small>Récupéré au-delà de la mise</small><b>${eur(b.auDela)}</b></div></div>${horsBouclier()}` : `<div class="carte"><p>Ajoute un placement avec son nombre de parts et son prix d’achat : son bouclier apparaît ici.</p></div>`}
  ${flous.length ? `<p class="op-dit">${ico("info", 18)}<span>${flous.length > 1 ? `Pour ${flous.length} lignes` : `Pour « ${h(flous[0].p.nom)} »`}, le prix d’achat des parts vendues avant le suivi n’est pas connu : la mise ne les compte pas, la vraie part récupérée est donc un peu plus basse.</span></p>` : ""}
  ${cols(G.map(({ k, L, r, m }) => `<div class="titre-bloc"><h2>${h(titre(k))}</h2><span>${taux(m ? (r / m) * 100 : 0)}</span></div><div class="carte liste">${L.map(rang).join("")}</div>`).join("") || (b.mise ? `<div class="carte"><p class="doux">Aucune vente notée sur les lignes que tu détiens.</p></div>` : ""),
    `${sans.length ? `${bouton(S.zero ? "Cacher les lignes sans vente" : `Voir ${sans.length > 1 ? `les ${sans.length} lignes` : "la ligne"} sans vente`, "bc-zero", { cl: "creux" })}${S.zero ? `<div class="carte liste">${sans.map(rang).join("")}</div>` : ""}` : ""}
  ${b.vendues.length ? `<div class="titre-bloc"><h2>Vendues en entier</h2><span>${pluriel(b.vendues.length, "ligne")}</span></div><div class="carte liste">${b.vendues.map((x) => `<button class="actif" data-k="${h(x.p.id)}" data-a="actif" data-v="${h(x.p.id)}"><span><b>${h(x.p.nom)}</b><small>${eur(x.recupere)} récupérés sur ${eur(x.mise)}</small></span><span class="a-v"><b class="${x.p.realise > 0 ? "plus" : x.p.realise < 0 ? "moins" : ""}">${x.p.realise === null ? "à compléter" : eur(x.p.realise, { signe: true })}</b><small>${x.p.realise === null ? "gain" : x.p.realise < 0 ? "perte" : "gain"}</small></span></button>`).join("")}</div>` : ""}
  <button class="carte vers-pf" data-a="fiscal">${pastille("landmark", 4, 44)}<span><b>Mes ventes et mon impôt de l’année</b><small>Le gain de chaque vente, avec son prix d’achat</small></span>${ico("chevron-right", 20)}</button><button class="carte vers-pf" data-a="rapporte" data-v="dividendes">${pastille("hand-coins", 2, 44)}<span><b>Mes dividendes</b><small>Comptés à part : ce ne sont pas des ventes</small></span>${ico("chevron-right", 20)}</button>`)}
  ${mention("L’argent récupéré n’est pas un gain : il rend d’abord ce que tu avais mis. Un repère pour comprendre, pas une invitation à vendre ni à garder.")}</section>`;
}

const ligne = (n, v, cl = "") => `<div class="bc-r"><span>${n}</span><b class="${cl}">${v}</b></div>`, ton = (g) => (g > 0 ? "plus" : g < 0 ? "moins" : "");
/** Le bouclier d'une ligne, sur sa fiche. */
export function bouclierDe(id) {
  const p = position(id); if (!p || !compte(p)) return ""; const x = bouclier([p]).lignes[0]; if (!x) return ""; const v = p.avant, seule = !x.recupere;
  return `<div class="titre-bloc"><h2>Bouclier investi</h2><button class="lien" data-a="bouclier">Tout voir</button></div><div class="carte bc-fiche" data-k="bc-fiche"><p class="bc-g">${ico("shield-check", 22)}<span><b>${eur(x.recupere)}</b> récupérés sur ${eur(x.mise)}</span><em>${taux(x.taux)}</em></p>${barre(x.part || 0, { cl: x.recupere >= x.mise ? "verte" : "", nom: `Mise récupérée à ${taux(x.taux)}` })}
  ${ligne("Investi depuis le début", eur(x.mise))}${ligne("Récupéré, net de frais, avant impôt", eur(x.recupere))}${x.surplus ? ligne("Récupéré au-delà de la mise", eur(x.surplus), "plus") : ligne("Mise encore à récupérer", eur(x.reste))}
  ${x.vendue ? "" : `${ligne("Valeur aujourd’hui", p.inconnue ? "à compléter" : eur(p.valeur))}${ligne("Prix d’achat des parts gardées", p.cout === null ? "à compléter" : eur(p.cout))}${ligne("Gain si tu vendais tout", p.latent === null ? "à compléter" : eur(p.latent, { signe: true }), ton(p.latent))}`}
  ${seule ? "" : ligne("Gain déjà pris par tes ventes", p.realise === null ? "à compléter" : eur(p.realise, { signe: true }), ton(p.realise))}${p.revenus ? ligne("Dividendes reçus, à part", eur(p.revenus)) : ""}
  ${v ? `<button class="bc-av" data-a="bc-avant" data-v="${h(id)}"><span><b>Dont ${eur(v.recupere)} ${v.le ? `avant le ${enLettres(v.le)}` : "avant le suivi"}</b><small>${h(v.note || "Noté à la main")}${v.flou ? (v.mise === null ? ". Le prix d’achat des parts vendues alors n’est pas connu : la mise ne les compte pas, et leur gain n’est pas calculé." : ". Le gain de ces ventes n’est pas calculé : il manque leur prix d’achat exact.") : ""}</small></span>${ico("pencil", 18)}</button>` : `<button class="lien" data-a="bc-avant" data-v="${h(id)}">J’avais déjà vendu avant de suivre cette ligne ici</button>`}</div>`;
}

const lu = (el, f) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v) || v < 0); if (!Number.isNaN(v) && !(v < 0)) f(v); };
const feuilleAvant = () => {
  const a = E.actifs.find((x) => x.id === F.id); if (!a) return "";
  return feuille("Mes ventes d’avant", `<p class="doux">« ${h(a.nom)} » : ce que tu avais déjà vendu avant de suivre cette ligne ici. Rien ne change dans tes parts, ta valeur ou ton gain imposable.</p>
  ${champ("Combien ces ventes t’ont rendu ?", montant("bc-rendu", F.recupere, { gros: true, focus: !a.avant, nom: "Argent récupéré" }), "Le total reçu sur ton compte, frais retirés.")}
  ${champ("Combien avais-tu payé ces parts ?", montant("bc-mise", F.mise, { nom: "Prix d’achat des parts vendues", ph: "Je ne sais pas" }), "Facultatif. Sans lui, je ne calcule pas leur gain, je ne l’invente pas.")}
  ${champ("D’où vient ce chiffre ?", texte("bc-note", F.note, { ph: "Mon relevé, mon tableau…", max: 120, nom: "Source" }))}`, { pied: `${bouton("Enregistrer", "bc-ok", { icone: "check" })}${a.avant ? bouton("Retirer ces ventes", "bc-suppr", { cl: "creux rouge", icone: "trash-2" }) : ""}` });
};
const poser = (avant, mot) => { const annuler = photo(); maj(() => { E.actifs = E.actifs.map((a) => { if (a.id !== F.id) return a; const { avant: _, ...r } = a; return avant ? { ...r, avant } : r; }); noterPatrimoine(); }); fermer(); vibrer(); dire(mot, { annuler }); };
agir({
  bouclier: () => aller("bouclier"),
  "bc-qui": (d) => { S.qui = d.v; vibrer(6); rendre(); }, "bc-zero": () => { S.zero = !S.zero; rendre(); },
  "bc-avant": (d) => { const a = E.actifs.find((x) => x.id === d.v); if (!a) return; Object.assign(F, { id: a.id, recupere: a.avant?.recupere ?? null, mise: a.avant?.mise ?? null, note: a.avant?.note || "" }); ouvrir("bc-avant", feuilleAvant); },
  "bc-rendu": (d, el) => lu(el, (v) => { F.recupere = v; }), "bc-mise": (d, el) => lu(el, (v) => { F.mise = v; }), "bc-note": (d, el) => { F.note = el.value; },
  "bc-ok": (d, el) => { if (!(F.recupere > 0)) { secouer(el); return dire("Il manque ce que ces ventes t’ont rendu", { ton: "non" }); } const a = E.actifs.find((x) => x.id === F.id); poser({ recupere: F.recupere, ...(F.mise > 0 ? { mise: F.mise, ...(a.avant?.partiel && a.avant.mise === F.mise ? { partiel: true } : {}) } : {}), le: a.avant?.le || auj(), ...(F.note.trim() ? { note: F.note.trim().slice(0, 120) } : {}) }, "C’est noté dans ton bouclier"); },
  "bc-suppr": () => poser(null, "Retiré de ton bouclier"),
});
