// Un portefeuille du DCA, en entier : tous ses supports, le mois dernier à côté de ce mois-ci. On y ajoute, on y change, on y retire, à la main ou avec son IA. Le site les retient d'un mois à l'autre.
import { E, M, maj, photo, id, noterPatrimoine } from "../etat.js";
import { classeSupport, pocheDe } from "../calculs/patrimoine.js";
import { dernierDca } from "../calculs/dca.js";
import { cleLieu, lieux, nomLieu, ranger, renommer } from "../calculs/lieux-dca.js";
import { ENVELOPPES } from "../contenu/classes.js";
import { nommerPf, nomPf } from "../calculs/mouvements.js";
import { h, ico, eur, agir, bouton, champ, dire, faire, feuille, fermer, lire, montant, ouvrir, pluriel, rendre, secouer, texte, vibrer } from "../ui.js";
import { ajustable, aQui, case_, colonnes, compteur, contexte, enCours, etatDe, large, lieuDit, nomLigne, payeDepuis, premier, prenom, trop, vieux } from "./plan.js";
import { boutonIA } from "./avec-ia.js";

const G = { cle: null, neuf: null, ordre: [], nom: "", montant: null, l: null };
const tous = (p) => lieux(p, E.actifs, premier());
/** Celui qui est ouvert. Un portefeuille tout neuf n'a encore aucune ligne : il existe le temps d'y ajouter son premier support. */
const trouver = (p) => tous(p).find((g) => g.cle === G.cle) || (G.neuf && cleLieu(G.neuf, premier()) === G.cle ? { cle: G.cle, ...G.neuf, nom: nomLieu(G.neuf), lignes: [], garde: [], miens: [], total: 0, faits: 0 } : null);
const verses = (g) => g.lignes.filter((l) => l.montant > 0 || l.fait || !l.veille), sansNom = (g) => !g.plateforme && ["pea", "cto", "assurance-vie", "per", "crypto"].includes(g.enveloppe);
const parNom = (a, b) => nomLigne(a).localeCompare(nomLigne(b), "fr");
/** L'ordre se prend à l'ouverture et ne bouge plus : une ligne ne saute pas pendant qu'on écrit son montant. */
const poserOrdre = (g) => { const V = verses(g); G.ordre = [...V, ...[...g.lignes.filter((l) => !V.includes(l)), ...g.garde, ...g.miens].sort(parNom)].map((l) => l.id); G.tete = V.length; };

function rang(l, D, x, p, n, g) {
  const t = n === 1 ? trop(l, x, p) : "", ed = n === 1 && !l.fait, mien = g.miens.includes(l), la = l.montant > 0 || l.fait;
  return `<div class="dca-r ${ed ? "ed" : ""} ${la || ed ? "" : "parti"}" data-k="l-${h(l.id)}">${n === 2 ? (la ? case_(l.fait, "plan-cocher", l.id, nomLigne(l)) : `<span class="dca-case" aria-hidden="true"></span>`) : ""}<button class="dca-b" data-a="${mien ? "actif" : g.garde.includes(l) ? "dca-garde" : "dca-ligne"}" data-v="${h(mien ? l.vers : l.id)}"><span class="dca-n"><b>${h(nomLigne(l) || "Support à nommer")}</b><small class="${n === 2 && la ? (l.fait ? "vert" : "rouge") : ""}">${h(mien ? "Déjà dans ton patrimoine" : la ? etatDe(l, D, n) || "Voir le détail" : "Aucun versement ce mois-ci")}</small></span>${vieux(D, D?.de.get(l.id) || 0)}${ed ? "" : `<b class="dca-m">${eur(l.montant)}</b>`}</button>${ed ? montant("plan-ligne-montant", l.montant || null, { d: { v: l.id }, nom: `Montant pour ${l.nom}` }) : ""}${t ? `<p class="aide alerte">${ico("triangle-alert", 16)} <span>${h(t)}</span></p>` : ""}</div>`;
}
const chezQui = (g, p) => { const T = tous(p).filter((x) => x.cle !== g.cle && x.enveloppe === g.enveloppe && x.plateforme); return `<div class="carte dca-chez" data-k="dca-chez"><b>C’est chez qui ?</b><small>Donne son nom à ce portefeuille, ou range tous ses supports dans un autre. Pour un seul, touche son nom puis « Modifier ».</small><div class="puces">${T.map((x) => `<button class="puce" data-a="dca-pf-dans" data-v="${h(x.cle)}">${h(lieuDit(x))}</button>`).join("")}<button class="puce" data-a="dca-pf-modifier">${ico("pencil", 16)} Écrire le nom</button></div></div>`; };
function fiche() {
  const { m, p, n } = enCours(), g = p && trouver(p); if (!g) return "";
  const D = dernierDca(E.mois, m.cle, p.lignes, E.actifs), x = contexte(), dette = g.cle === "dette", rangDe = (l) => { const i = G.ordre.indexOf(l.id); return i < 0 ? 1e6 : i; }, T = [...g.lignes, ...g.garde, ...g.miens].sort((a, b) => rangDe(a) - rangDe(b)), pose = g.lignes.some((l) => l.fixe && !l.fait), neufs = T.filter((l) => rangDe(l) >= 1e6), deja = T.filter((l) => rangDe(l) < 1e6), haut = deja.slice(0, G.tete), bas = deja.slice(G.tete), R = (L) => L.map((l) => rang(l, D, x, p, n, g)).join("");
  return feuille(h(nomPf(E, g.cle) || g.nom), `<p class="dca-gros">${eur(g.total)}</p><p class="doux">${!T.length ? "Ce portefeuille est vide. Ajoute ses supports, un par un." : n === 2 ? "Fais chaque versement chez ta banque ou ton courtier, puis coche-le ici." : n ? "Écris ce que tu verses sur chaque support. Touche un nom pour le modifier ou le retirer." : "Valide d’abord ton montant pour changer ces chiffres."}</p>${sansNom(g) && T.length ? chezQui(g, p) : ""}${n === 1 ? compteur(p) : ""}
  ${n === 1 && g.faits ? `<div class="carte dca-fige" data-k="dca-fige">${ico("lock", 20)}<div><b>${g.faits > 1 ? `${g.faits} versements déjà cochés` : "1 versement déjà coché"}</b><small>Leur montant est verrouillé.</small></div><button class="btn creux" data-a="dca-rouvrir" data-v="${h(g.cle)}"><span>Décocher pour changer</span></button></div>` : ""}
  ${T.length ? `<div class="dca-tab${large(p, D)}" data-k="dca-pf-tab">${colonnes(D, m, n === 1 ? "ecrit" : "")}${R(haut)}${R(neufs)}${bas.length ? `${haut.length || neufs.length ? `<p class="dca-aussi" data-k="aussi">Aussi dans ce portefeuille</p>` : ""}${R(bas)}` : ""}</div>` : ""}
  ${n === 1 && !dette ? `<div class="dca-ajout" data-k="dca-ajout" data-entree><b>Ajouter un support</b><div class="dca-champs">${texte("dca-neuf-nom", G.nom, { ph: "Son nom", max: 50, nom: "Le nom du support" })}${montant("dca-neuf-montant", G.montant, { nom: "Combien ce mois-ci" })}</div>${bouton("Ajouter", "dca-neuf", { icone: "plus", cl: "creux" })}<small>Le montant peut attendre : un support à 0 € reste noté ici, les mois d’après aussi.</small></div>` : ""}
  ${n === 1 ? `<div class="duo">${dette ? "" : bouton("Ce portefeuille", "dca-pf-modifier", { cl: "creux", icone: "pencil" })}${boutonIA("dca", "btn creux", g.cle)}</div>` : ""}
  ${n === 1 && pose && D ? `<button class="lien" data-a="dca-proportions" data-v="${h(g.cle)}">Remettre les montants d’après mes proportions</button>` : ""}`, { sous: h([nomPf(E, g.cle) && plate(g.nom, nomPf(E, g.cle)), E.personnes.length > 1 && prenom(g.qui), T.length ? pluriel(T.length, "support") : ""].filter(Boolean).join(", ")), pied: n === 1 ? (ajustable(p) ? bouton("Ajuster les autres lignes", "plan-ajuster", { cl: "creux" }) : "") + bouton("C’est bon", "dca-pf-ok", { icone: "check" }) : n === 2 ? bouton("Changer ces supports", "dca-pf-changer", { cl: "creux", icone: "pencil" }) : "" });
}
// « Assurance vie, Contrat Exemple » sous « Contrat Exemple » : le type suffit.
const plate = (ou, dit) => (ou.endsWith(`, ${dit}`) ? ou.slice(0, -dit.length - 2) : ou);
// Son nom, son type, à qui il est. Tout ce qu'il contient suit.
const ficheNom = () => { const l = G.l; return feuille(G.creer ? "Un nouveau portefeuille" : "Ce portefeuille", `${champ("Son nom, comme tu veux", texte("dpf-nom", l.dit, { ph: "Mon PEA, le nom du contrat…", max: 40 }))}<div class="champ"><span class="et">Quel type de compte</span><div class="puces">${ENVELOPPES.map((e) => `<button class="puce ${l.enveloppe === e.id ? "on" : ""}" aria-pressed="${l.enveloppe === e.id}" data-a="dpf-env" data-v="${e.id}">${e.nom}</button>`).join("")}</div></div>
  ${champ("Chez qui, ou le nom du contrat", texte("dpf-pf", l.plateforme, { ph: "Ta banque, ton courtier, ton contrat", max: 40 }))}${aQui(l, "dpf")}${G.creer ? "" : payeDepuis(trouver(enCours().p)?.lignes || [], `pf:${G.cle}`)}
  <p class="aide">${ico("info", 16)} ${G.creer ? "Juste après, tu y ajoutes ses supports." : "Ses supports suivent, ici et dans ton patrimoine."}</p>`, { pied: bouton(G.creer ? "Créer ce portefeuille" : "Enregistrer", "dpf-ok", { icone: "check" }) + (G.creer ? "" : bouton("Le retirer de mon DCA", "dpf-suppr", { cl: "creux rouge", icone: "trash-2" })) }); };
const montrer = () => { const { p } = enCours(), g = p && trouver(p); if (!g) return; poserOrdre(g); ouvrir("dca-pf", fiche, { sur: () => ({ ligne: null, liste: "plan" }) }); };
const nu = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

agir({
  "dca-pf": (d) => { Object.assign(G, { cle: d.v, neuf: null, nom: "", montant: null }); montrer(); },
  "dca-pf-changer": () => { faire("plan-modifier"); const g = trouver(M().plan); if (g) poserOrdre(g); rendre(); }, // la feuille reste ouverte : les montants s'y changent aussitôt
  "dca-garde": (d) => { const l = M().plan?.garde?.find((x) => x.id === d.v); if (l) dire(`« ${nomLigne(l)} » ne reçoit rien ce mois-ci. Touche « Changer ces supports » pour y verser.`); },
  "dca-lieu-neuf": () => { G.creer = true; G.l = { dit: "", enveloppe: "", plateforme: "", qui: premier() }; ouvrir("dca-pf-nom", ficheNom); },
  "dca-pf-modifier": () => { const g = trouver(enCours().p); if (!g) return; G.creer = false; G.l = { dit: nomPf(E, g.cle), enveloppe: g.enveloppe, plateforme: g.plateforme, qui: g.qui }; ouvrir("dca-pf-nom", ficheNom); },
  "dpf-env": (d) => { G.l.enveloppe = d.v; vibrer(6); rendre(); }, "dpf-nom": (d, el) => { G.l.dit = el.value; }, "dpf-pf": (d, el) => { G.l.plateforme = el.value; }, "dpf-qui": (d) => { G.l.qui = d.v; rendre(); },
  "dpf-ok": (d, el) => {
    const { dit, ...lu } = G.l, l = { ...lu, plateforme: lu.plateforme.trim(), ...(E.personnes.length > 1 ? {} : { qui: "" }) }, cle = cleLieu(l, premier()); if (!l.enveloppe) { secouer(el); return dire("Choisis le type de compte.", { ton: "non" }); }
    if (G.creer) { if (dit.trim()) maj(() => nommerPf(E, cle, dit)); fermer("dca-pf-nom"); Object.assign(G, { cle, neuf: l, nom: "", montant: null }); return montrer(); }
    const r = photo(); maj(() => { renommer(E, M().plan, G.cle, l); nommerPf(E, cle, dit); noterPatrimoine(); }); G.cle = cle; G.neuf = l; fermer("dca-pf-nom"); vibrer(8); dire("C’est enregistré", { annuler: r });
  },
  // Tous les supports de ce portefeuille sans nom vont dans un autre, déjà connu. Un seul à déplacer : on ouvre sa ligne.
  "dca-pf-dans": (d) => { const p = M().plan, g = trouver(p), but = tous(p).find((x) => x.cle === d.v), r = photo(); if (!g || !but) return; const n = [...g.lignes, ...g.garde].length; maj(() => { ranger(E, p, [...g.lignes, ...g.garde].map((l) => l.id), { enveloppe: but.enveloppe, plateforme: but.plateforme, qui: E.personnes.length > 1 ? but.qui : "" }); noterPatrimoine(); }); G.cle = d.v; const neuf = trouver(M().plan); if (neuf) poserOrdre(neuf); vibrer(8); dire(`${pluriel(n, "support rangé", "supports rangés")} dans « ${lieuDit(but)} »`, { annuler: r }); },
  "dpf-suppr": (d, el) => { const p = M().plan, g = trouver(p), T = g ? [...g.lignes.filter((l) => !l.fait), ...g.garde] : [], r = photo(); if (!T.length) { secouer(el); return dire(g?.faits ? "Ses versements sont déjà cochés : décoche-les d’abord." : "Il n’a aucun support dans ton DCA.", { ton: "non" }); } maj(() => { p.perso = true; p.lignes = p.lignes.filter((l) => !T.includes(l)); if (p.garde) p.garde = p.garde.filter((l) => !T.includes(l)); }); fermer("dca-pf-nom"); if (!trouver(M().plan)) fermer("dca-pf"); vibrer(); dire(`« ${lieuDit(g)} » n’est plus dans ton DCA`, { annuler: r }); },
  "dca-pf-ok": (d, el) => { if (G.nom.trim()) { faire("dca-neuf", {}, el); if (G.nom.trim()) return; } fermer("dca-pf"); }, // un support écrit mais pas encore ajouté ne se perd pas
  "dca-neuf-nom": (d, el) => { G.nom = el.value; },
  "dca-neuf-montant": (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); if (!faux) G.montant = v; },
  "dca-neuf": (d, el) => {
    const nom = G.nom.trim(), p = M().plan, g = trouver(p); if (!g) return; if (!nom) { secouer(el); return dire("Écris d’abord le nom du support.", { ton: "non" }); }
    const la = [...g.lignes, ...g.garde, ...g.miens].find((l) => nu(l.nom) === nu(nom)); if (la) { secouer(el); return dire(`« ${la.nom} » est déjà dans ce portefeuille : change son montant.`, { ton: "non" }); }
    const v = G.montant || 0; maj(() => { const l = { id: id(), nom, enveloppe: g.enveloppe, plateforme: g.plateforme, ...(E.personnes.length > 1 && g.qui ? { qui: g.qui } : {}), montant: v, fait: false, actif: null, ...(v ? { fixe: true } : { veille: true }) }; l.poche = pocheDe(classeSupport(l), nom) || null; p.perso = true; p.lignes.push(l); });
    G.nom = ""; G.montant = null; vibrer(8); rendre(); dire(v ? `« ${nom} » ajouté, ${eur(v)}` : `« ${nom} » ajouté, sans versement pour l’instant`); setTimeout(() => document.querySelector?.('.feuille [data-i="dca-neuf-nom"]')?.focus?.({ preventScroll: true }), 60);
  },
});
