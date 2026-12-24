import { E, M, maj, photo, parcours, enregistrer } from "../etat.js";
import { marquer, mettreBudget, estPassee } from "../calculs/budget.js";
import { h, ico, agir, faire, bouton, vibrer, dire, pluie, rendre, ouvrir, fermer, feuille, eur } from "../ui.js";
import { pepite } from "../pepite.js";
import { idees, choisir, vue, plusTard, plusJamais, NIVEAUX } from "../pepite/idees.js";
import * as Rappels from "../services/rappels.js";

// La carte de Pépite : une seule idée à la fois, avec le bouton qui fait la chose.
export const niveau = () => (NIVEAUX.includes(E.reglages.pepite) ? E.reglages.pepite : "normale");
export const mesIdees = (jour = new Date()) => (E.parcours ? idees({ ...E, parcours: parcours() }, jour, { notifs: Rappels.possible() && !E.reglages.notifs }) : []);
export const ideePour = (page, jour = new Date()) => choisir(mesIdees(jour), E.vus.pepite, { niveau: niveau(), page, maintenant: jour });

export function cartePepite(page) {
  const jour = new Date(), x = ideePour(page, jour); if (!x) return "";
  // Noter qu'elle a été vue, une fois l'écran affiché, sans le redessiner.
  setTimeout(() => { const v = vue(E.vus.pepite, x, jour); if (JSON.stringify(v) !== JSON.stringify(E.vus.pepite)) { E.vus.pepite = v; enregistrer(); } }, 0);
  return carteIdee(x);
}
// Tant que le mois n'est pas prêt, une ligne suffit : les étapes juste en dessous passent d'abord.
const carteEtape = (x) => `<div class="idee courte" data-k="idee-${h(x.id)}"><button class="i-corps" data-a="idee-faire" data-v="${h(x.id)}">${pepite({ t: 48, humeur: x.humeur })}<span><b>${h(x.titre)}</b><small>${h(x.bouton)}</small></span></button><button class="i-tard" data-a="idee-tard" data-v="${h(x.id)}" aria-label="Plus tard">${ico("x", 18)}</button></div>`;
export const carteIdee = (x) => x.sujet === "etapes" ? carteEtape(x) : `<section class="carte idee ${x.humeur}" data-k="idee-${h(x.id)}" aria-label="Une idée de Pépite">${pepite({ t: 62, humeur: x.humeur })}<div><b>${h(x.titre)}</b><p>${h(x.texte)}</p></div>
  <div class="idee-pied">${bouton(h(x.bouton), "idee-faire", { d: { v: x.id }, large: false })}${x.action ? `<button class="btn creux" data-a="idee-tard" data-v="${h(x.id)}">Plus tard</button>` : ""}</div><button class="lien idee-non" data-a="idee-non" data-v="${h(x.id)}">Ne plus me le dire</button></section>`;

const trouver = (id) => mesIdees().find((x) => x.id === id);
const calmer = (x) => maj(() => { E.vus.pepite = plusTard(E.vus.pepite, x, new Date()); });
agir({
  "idee-faire": (d, el) => {
    const x = trouver(d.v); if (!x) return rendre();
    vibrer(); if (!x.action) { calmer(x); return pluie(18, el); }
    if (x.sujet !== "etapes") calmer(x);
    faire(x.action[0], { ...x.action[1], ...(x.action[0] === "pepite" && x.action[1]?.sujet ? { micro: 1 } : {}) }, el); // « Je te dicte » : le micro s'ouvre dans ce toucher
  },
  "idee-tard": (d) => { const x = trouver(d.v); if (!x) return rendre(); vibrer(8); const r = photo(); calmer(x); dire(x.silence > 1 ? `D’accord, je t’en reparle dans ${x.silence} jours` : "D’accord, à demain", { annuler: r }); },
  "idee-non": (d) => { const x = trouver(d.v); if (!x) return rendre(); vibrer(8); const r = photo(); maj(() => { E.vus.pepite = plusJamais(E.vus.pepite, x); }); dire("Compris, je ne t’en parle plus", { annuler: r }); },
  "pep-passees": (d) => { const V = new Set(d.v.split(" ")), r = photo(); maj(() => { const m = M(); m.charges = m.charges.map((x) => (V.has(x.id) && !estPassee(x) ? marquer(m, x, true) : x)); }); dire(V.size > 1 ? "C’est coché, ton solde suit" : "C’est coché", { annuler: r }); },
  "pep-alleger": (d) => { const x = M().depenses.find((y) => y.id === d.v); if (!x) return; const r = photo(); maj(() => { const m = M(); m.depenses = m.depenses.map((y) => (y.id === d.v ? mettreBudget(y, Math.max(0, (y.budget || 0) - +d.n)) : y)); }); dire(`${eur(+d.n)} retirés de « ${x.nom} »`, { annuler: r }); },
  "pep-notifs": async () => { let ok = false; try { ok = await Rappels.autoriser(); } catch { /* refusé */ } dire(ok ? "Promis, je te préviens" : "Autorise les notifications dans les réglages du téléphone.", ok ? {} : { ton: "non" }); },
});
// Barre du bas : Pépite au centre, les onglets de part et d'autre. Un point signale une idée pas encore vue ailleurs que sur l'écran du mois.
export function barreDuBas(L, page, nom) {
  const m = Math.floor(L.length / 2), x = page === "mois" ? null : ideePour("mois"), dit = x && !E.vus.pepite?.i?.[x.id];
  const cote = (l) => `<div class="cote">${l.map((o) => `<button data-a="aller" data-v="${o}" data-racine="1" ${o === page ? 'aria-current="page"' : ""}>${ico(nom[o][0], 23)}<span>${nom[o][1]}</span></button>`).join("")}</div>`;
  return `<nav class="onglets avec-pepite" data-k="nav" aria-label="Navigation">${cote(L.slice(0, m))}<button class="piece-or" data-a="pepite" aria-label="Parler à Pépite${dit ? ", elle a une idée" : ""}"${dit ? " data-dit" : ""}><i>${pepite({ t: 50 })}</i><span>Pépite</span></button>${cote(L.slice(m))}</nav>`;
}
