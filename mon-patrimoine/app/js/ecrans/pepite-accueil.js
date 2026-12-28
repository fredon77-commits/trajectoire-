import { E, M, maj, photo, parcours, enregistrer } from "../etat.js";
import { marquer, estPassee } from "../calculs/budget.js";
import { h, ico, agir, faire, bouton, vibrer, dire, pluie, rendre, ouvrir, fermer, feuille, eur } from "../ui.js";
import { pepite } from "../pepite.js";
import { idees, choisir, vue, plusTard, plusJamais, NIVEAUX } from "../pepite/idees.js";
import * as Rappels from "../services/rappels.js";
import { avecIA, depots, carteImport } from "./importer.js";

// La carte de Pépite : une seule idée à la fois, avec le bouton qui fait la chose.
export const niveau = () => (NIVEAUX.includes(E.reglages.pepite) ? E.reglages.pepite : "normale");
export const mesIdees = (jour = new Date()) => (E.parcours ? idees({ ...E, parcours: parcours() }, jour, { notifs: Rappels.possible() && !E.reglages.notifs, depots: depots() }) : []);
export const ideePour = (page, jour = new Date()) => choisir(mesIdees(jour), E.vus.pepite, { niveau: niveau(), page, maintenant: jour });

// L'invitation à déposer ses documents prend la place du bouton d'import, au lieu de dire la même chose deux fois sur la page.
// Sur le mois, elle attend son tour parmi les idées. Sur le patrimoine, où Pépite ne montre rien d'autre, elle ne passe que derrière elle-même.
const invitation = (page, jour = new Date()) => { const x = page === "mois" ? ideePour(page, jour) : choisir(mesIdees(jour).filter((y) => y.sujet === "depots"), E.vus.pepite, { niveau: niveau() === "discrete" ? "discrete" : "presente", page, maintenant: jour }); return x?.sujet === "depots" ? x : null; };
export const carteDepot = (page, v, dit) => { const x = invitation(page); return x ? avecIA(montrer(x), v) : carteImport(v, dit); };
export const cartePepite = (page) => { const x = ideePour(page); return !x || x.sujet === "depots" ? "" : montrer(x); };
function montrer(x, jour = new Date()) {
  // Noter qu'elle a été vue, une fois l'écran affiché, sans le redessiner.
  setTimeout(() => { const v = vue(E.vus.pepite, x, jour); if (JSON.stringify(v) !== JSON.stringify(E.vus.pepite)) { E.vus.pepite = v; enregistrer(); } }, 0);
  return carteIdee(x);
}
// Tant que le mois n'est pas prêt, une ligne suffit : les étapes juste en dessous passent d'abord.
const carteEtape = (x) => `<div class="idee courte" data-k="idee-${h(x.id)}"><button class="i-corps" data-a="idee-faire" data-v="${h(x.id)}">${pepite({ t: 48, humeur: x.humeur })}<span><b>${h(x.titre)}</b><small>${h(x.bouton)}</small></span></button><button class="i-tard" data-a="idee-tard" data-v="${h(x.id)}" aria-label="Plus tard">${ico("x", 18)}</button></div>`;
export const carteIdee = (x) => x.sujet === "etapes" ? carteEtape(x) : `<section class="carte idee ${x.humeur} ${x.sujet === "depots" ? "invite" : ""}" data-k="idee-${h(x.id)}" aria-label="Une idée de Pépite">${pepite({ t: 62, humeur: x.humeur })}<div><b>${h(x.titre)}</b><p>${h(x.texte)}</p></div>
  <div class="idee-pied">${bouton(h(x.bouton), "idee-faire", { d: { v: x.id }, large: false })}${x.action ? `<button class="btn creux" data-a="idee-tard" data-v="${h(x.id)}">Plus tard</button>` : ""}</div><button class="lien idee-non" data-a="idee-non" data-v="${h(x.id)}">Ne plus me le dire</button></section>`;

const trouver = (id) => mesIdees().find((x) => x.id === id);
const calmer = (x) => maj(() => { E.vus.pepite = plusTard(E.vus.pepite, x, new Date()); });
agir({
  "idee-faire": (d, el) => {
    const x = trouver(d.v); if (!x) return rendre();
    vibrer(); if (!x.action) { calmer(x); return pluie(18, el); }
    if (x.sujet !== "etapes") calmer(x);
    faire(x.action[0], x.action[1], el);
  },
  "idee-tard": (d) => { const x = trouver(d.v); if (!x) return rendre(); vibrer(8); const r = photo(); calmer(x); dire(x.silence > 1 ? `D’accord, je t’en reparle dans ${x.silence} jours` : "D’accord, à demain", { annuler: r }); },
  "idee-non": (d) => { const x = trouver(d.v); if (!x) return rendre(); vibrer(8); const r = photo(); maj(() => { E.vus.pepite = plusJamais(E.vus.pepite, x); }); dire("Compris, je ne t’en parle plus", { annuler: r }); },
  "pep-notifs": async () => { let ok = false; try { ok = await Rappels.autoriser(); } catch { /* refusé */ } dire(ok ? "Promis, je te préviens" : "Autorise les notifications dans les réglages du téléphone.", ok ? {} : { ton: "non" }); },
});
// Barre du bas : Pépite au centre, les onglets de part et d'autre. Un point signale une idée pas encore vue ailleurs que sur l'écran du mois.
// Sur tablette couchée et ordinateur, la même barre passe sur le côté (grand.css) : elle porte le nom de l’appli et reste sur toutes les pages.
export function barreDuBas(L, page, nom, bord = false) {
  const n = Math.floor(L.length / 2), m = L[n] === "frais" ? n + 1 : n, x = page === "mois" ? null : ideePour("mois"), dit = x && !E.vus.pepite?.i?.[x.id];
  const cote = (l) => `<div class="cote">${l.map((o) => `<button data-a="aller" data-v="${o}" data-racine="1" ${o === page ? 'aria-current="page"' : ""}>${ico(nom[o][0], 23)}<span>${nom[o][1]}</span></button>`).join("")}</div>`;
  return `<nav class="onglets avec-pepite" data-k="nav" aria-label="Navigation">${bord ? `<span class="n-marque"><img src="img/logo.svg" alt="" width="36" height="36"><b>Mon Cap</b></span>` : ""}${cote(L.slice(0, m))}<button class="piece-or" data-a="pepite" aria-label="Ouvrir Pépite${dit ? ", elle a une idée" : ""}"${dit ? " data-dit" : ""}><i>${pepite({ t: 50 })}</i><span>Pépite</span></button>${cote(L.slice(m))}</nav>`;
}
