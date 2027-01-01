// « Recaler sur mon courtier » : la personne recopie les montants que montre son courtier, sur un seul écran. Le compte relié ne les écrase pas tant que la bourse est fermée (calculs/courtier.js).
import { E, maj, photo, auj, noterPatrimoine } from "../etat.js";
import { caler, fermee, relacher, reouverture, suivie } from "../calculs/courtier.js";
import { classeDe } from "../calculs/patrimoine.js";
import { clePortefeuille } from "../calculs/mouvements.js";
import { h, ico, eur, agir, bouton, montant, lire, feuille, ouvrir, fermer, rendre, dire, secouer, vibrer, pastille, pluriel, jourLocal } from "../ui.js";
import { G, combien, enLettres, enParts } from "./periodes.js";
import { selon } from "../sans-ia.js";

const jourDit = (d) => jourLocal(d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }), jusqua = (a) => (fermee(a, auj()) ? `jusqu’à la réouverture de la bourse, ${jourDit(reouverture(auj()))}` : "jusqu’au prochain cours de ton compte relié"), vaut = (a, prix = a.prix) => Math.round(a.quantite * prix);
/** Ce que devient un montant recopié : combien de temps il reste. */
export const ditGarde = (a) => (suivie(a) ? `Je garde ce montant ${jusqua(a)}.` : "");
/** Sous le montant d'une ligne suivie : d'où il vient, et le geste pour le changer. */
export function noteCourtier(a) {
  if (!suivie(a) || (!a.cale && !fermee(a, auj()))) return ""; const carte = (i, t, b) => `<div class="ac-courtier" data-k="ac-courtier">${ico(i, 18)}<p>${t}</p>${b}</div>`, lien = (t, action) => `<button class="lien" data-a="${action}" data-v="${h(a.id)}">${t}</button>`;
  return a.cale ? carte("lock", `C’est le montant de ton courtier, noté le ${enLettres(a.cale.d)}. Je le garde ${jusqua(a)}.`, lien(`Revenir au compte relié, ${eur(vaut(a, a.cale.vu))}`, "recaler-rendre")) : carte("info", "La bourse est fermée aujourd’hui. Ton courtier peut afficher un autre montant que ton compte relié.", lien("Mettre le montant de mon courtier", "actif-prix"));
}

const K = { v: null, x: {}, faux: {} }, dedans = (v) => E.actifs.filter((a) => suivie(a) && a.prix > 0 && clePortefeuille(a, E.personnes[0]?.id) === v).sort((a, b) => vaut(b) - vaut(a)), ecrit = (a) => K.x[a.id] ?? vaut(a);
/** Le bouton du portefeuille, s'il est tenu par un compte relié. */
export const porteRecaler = (v) => (dedans(v).length ? bouton("Recaler", "recaler", { cl: "creux", icone: "refresh-cw", d: { v } }) : "");
function vue() {
  const L = dedans(K.v), n = L.filter((a) => ecrit(a) !== vaut(a)).length; if (!L.length) return feuille("Recaler sur mon courtier", `<p class="doux">Il n’y a plus de ligne à recaler ici.</p>`);
  return feuille("Recaler sur mon courtier", `<p class="doux">Ouvre l’appli de ton courtier et change seulement les montants différents. Je les garde ${jusqua(L.find((a) => fermee(a, auj())) || L[0])}.</p>
  ${selon(`<button class="lien" data-a="importer" data-v="portefeuille">${ico("file-up", 18)} Plutôt envoyer une capture d’écran</button>`)}
  <div class="liste">${L.map((a) => { const c = classeDe(a); return `<div class="ligne act" data-k="rc-${h(a.id)}">${pastille(c.icone, G[c.groupe].serie, 40)}<span class="l-nom"><b>${h(a.nom)}</b><small>${combien(a.quantite)}${enParts(c) ? ` part${a.quantite >= 2 ? "s" : ""}` : ""}${a.cale ? ", déjà recalé" : ""}</small></span>${montant("recaler-x", ecrit(a), { d: { v: a.id }, nom: `Ce que vaut ${a.nom} chez ton courtier` })}</div>`; }).join("")}</div>
  <div class="total"><span>Total de ${L.length > 1 ? `ces ${L.length} lignes` : "cette ligne"}</span><b data-n="${L.reduce((t, a) => t + ecrit(a), 0)}"></b></div>`, { pied: bouton(n ? `Recaler ${pluriel(n, "montant")}` : "Recaler", "recaler-ok", { icone: "check", off: !n }) });
}
agir({
  recaler: (d) => { Object.assign(K, { v: d.v, x: {}, faux: {} }); vibrer(6); ouvrir("recaler", vue, { sur: () => ({ portefeuille: K.v }) }); },
  "recaler-x": (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v === null || v <= 0; el.closest(".euro")?.classList.toggle("faux", faux); K.faux[d.v] = faux; if (faux) delete K.x[d.v]; else K.x[d.v] = v; rendre(); },
  "recaler-ok": (d, el) => {
    if (Object.values(K.faux).some(Boolean)) { secouer(el); return dire("Un montant est illisible ou vide.", { ton: "non" }); } const L = dedans(K.v).filter((a) => ecrit(a) !== vaut(a)); if (!L.length) { secouer(el); return dire("Aucun montant n’a changé.", { ton: "non" }); }
    // Le même titre chez une autre personne vaut le même prix.
    const r = photo(), P = new Map(L.map((a) => [a.id, ecrit(a) / a.quantite])), C = new Map(L.filter((a) => a.ref?.code).map((a) => [a.ref.code, P.get(a.id)]));
    maj(() => { E.actifs = E.actifs.map((a) => { const p = P.get(a.id) ?? (suivie(a) && !K.x[a.id] ? C.get(a.ref?.code) : undefined); return p ? caler(a, p, auj()) : a; }); noterPatrimoine(); });
    vibrer(); fermer("recaler"); dire(`${pluriel(L.length, "montant recalé", "montants recalés")} sur ton courtier`, { annuler: r });
  },
  "recaler-rendre": (d) => { const a = E.actifs.find((x) => x.id === d.v); if (!a?.cale) return; const r = photo(); maj(() => { E.actifs = E.actifs.map((x) => (x.id === d.v ? relacher(x, auj()) : x)); noterPatrimoine(); }); vibrer(); dire(`${a.nom} : retour au compte relié`, { annuler: r }); },
});
