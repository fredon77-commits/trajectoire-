// Mieux ranger le mois : les transferts et les placements sortent des dépenses, chaque ligne importée va dans son poste.
import { E, M, maj, photo, id, parcours, auj, compteNom, moisReel } from "../etat.js"; import { decaler } from "../calculs/budget.js";
import { aRevoir, deplacerVers, manques, pareilles, retenirPour } from "../calculs/ranger.js";
import { SORTES } from "../calculs/classement.js";
import { accorderLies } from "../calculs/rembourser.js";
import { h, ico, eur, agir, bouton, feuille, ouvrir, fermer, dire, vibrer, pluie, rendre, inter, pastille, pluriel, dateCourte } from "../ui.js";
const note = (i, t) => `<p class="aide">${ico(i, 16)} ${t}</p>`;

const R = { non: new Set(), dits: new Map(), voir: null }, D = { op: null, genre: null, toutes: true };
const PROCHES = { genre: "depense", nom: "Envoyé à des proches", icone: "send" }, horsBudget = () => parcours() !== "budget";
const DIT = { "virement-interne": ["Transferts entre tes comptes", "arrow-left-right", "pas des dépenses"], epargne: ["Placements et épargne", "trending-up", "de l’argent mis de côté"], "a-ignorer": ["À ne pas compter", "eye-off", "tu les as écartées"] };

// Relire tout le mois coûte quelques millièmes de seconde : on ne le refait que si quelque chose a bougé.
let vu = { k: null, x: null };
const trouver = (m) => { const k = [E.courant, m.cle, m.depenses.map((d) => `${d.id}${d.nom}${(d.ops || []).length}`).join(), m.revenus.map((x) => x.montant).join(), (m.releves || []).length, m.comptes.map((c) => c.nom).join(), E.prenom, JSON.stringify(E.appris?.marchands || {}).length].join("|"); if (vu.k !== k) vu = { k, x: (m.releves || []).length || m.depenses.some((d) => d.ops?.some((o) => o.sig)) ? aRevoir(E, m) : { groupes: [], personnes: [] } }; return vu.x; };
const nombre = (x) => [...x.groupes, ...x.personnes].reduce((t, g) => t + g.L.length, 0);
export const aRanger = (m) => (m ? nombre(trouver(m)) : 0);

/** La carte qui propose de mieux ranger, vide s'il n'y a rien à faire. */
export function carteRanger(m) {
  const x = trouver(m), n = nombre(x); if (!n) return ""; const T = [...x.groupes, ...x.personnes].reduce((t, g) => t + g.total, 0);
  return `<button class="carte piste-carte" data-k="mieux-ranger" data-a="mieux-ranger">${ico("layers", 22)}<span><b>${n > 1 ? `${n} lignes à mieux ranger` : "1 ligne à mieux ranger"}</b><small>${eur(T)} ${x.groupes.some((g) => g.vers !== "depense") ? "qui ne sont peut-être pas des dépenses" : "à mettre dans la bonne catégorie"}</small></span>${ico("chevron-right", 18)}</button>`;
}
/** Des jours que ses relevés ne montrent pas : le détail des dépenses n'est pas complet, on le dit plutôt que de le laisser croire. */
export function carteManques(m) {
  const L = m.cle < decaler(moisReel(), -1) ? [] : manques(m, auj()); if (!L.length) return ""; const le = (j) => (j === 1 ? "1er" : j), hier = m.cle === moisReel() ? +auj().slice(8) - 1 : null;
  return `<button class="carte piste-carte" data-k="manques" data-a="importer" data-v="releve">${ico("calendar-days", 22)}<span><b>Il manque des jours dans tes relevés</b>${L.map((x) => `<small>${m.comptes.length > 1 ? `${h(compteNom(x.compte, m))} : ` : ""}${x.trous.map(([a, b]) => (b === hier ? `depuis le ${le(a)}` : `du ${le(a)} au ${b}`)).join(", ")}</small>`).join("")}</span>${ico("chevron-right", 18)}</button>`;
}
function vue() {
  const x = trouver(M()); if (!nombre(x)) return feuille("Mieux ranger", `<div class="etat-vide">${pastille("check", 3, 64)}<h2>Tout est à sa place</h2></div>`, { pied: bouton("Fermer", "fermer") });
  const lignes = (g) => (R.voir === g.cle ? `<div class="liste">${g.L.map((o) => `<div class="ligne-info"><span>${h(o.nom)}<small>${dateCourte(o.date)}</small></span><b>${eur(Math.abs(o.montant))}</b></div>`).join("")}</div>` : `<button class="lien" data-a="mr-voir" data-v="${h(g.cle)}">Voir ${g.L.length > 1 ? `les ${g.L.length} lignes` : "la ligne"}</button>`);
  const titre = (g) => (g.vers === "depense" ? `Vers « ${g.poste} »` : DIT[g.vers][0]), choix = (g) => R.dits.get(g.cle), puce = (g, v, t, i) => `<button class="puce ${choix(g) === v ? "on" : ""}" aria-pressed="${choix(g) === v}" data-a="mr-qui" data-v="${h(g.cle)}" data-q="${v}">${ico(i, 16)}${t}</button>`;
  return feuille("Mieux ranger", `<p class="doux">J’ai relu tes lignes importées. Voici ce que je changerais.</p>
  ${x.groupes.map((g) => `<div class="mr" data-k="mr-${h(g.cle)}">${inter("mr-oui", !R.non.has(g.cle), h(titre(g)), { aide: `${pluriel(g.L.length, "ligne")}, ${eur(g.total)}${g.vers === "depense" ? "" : ` · ${DIT[g.vers][2]}`}`, d: { v: g.cle } })}${lignes(g)}</div>`).join("")}
  ${x.personnes.map((g) => `<div class="mr" data-k="mr-${h(g.cle)}"><div class="ligne-info"><span><b>${h(g.nom)}</b><small>${pluriel(g.L.length, "virement")}, ${eur(g.total)} · c’est qui ?</small></span></div><div class="puces">${puce(g, "moi", "C’est moi, un autre compte", "arrow-left-right")}${puce(g, "proche", "Un proche", "send")}${puce(g, "non", "Laisser là", "x")}</div></div>`).join("")}
  ${x.personnes.length ? note("info", "Je retiens ta réponse, jamais le nom.") : ""}`, { pied: bouton("Ranger", "mr-ok", { icone: "check" }) });
}

/** « Ce n'est pas une dépense », sur une ligne importée ou notée à la main. */
export const pasDepense = (o) => (o && o.montant > 0 && !o.rembourse ? `<button class="lien" data-a="pas-dep" data-v="${o.id}">Ce n’est pas une dépense</button>` : "");
function feuillePas() {
  const m = M(), d = m.depenses.find((x) => x.ops?.some((o) => o.id === D.op)), o = d?.ops.find((x) => x.id === D.op); if (!o) return feuille("Dépense supprimée", "");
  const n = pareilles(E, m, D.op)?.L.length || 1, c = (g, i, t, s, q = "") => `<button class="piste" data-a="pas-dep-ok" data-v="${g}" data-q="${q}">${ico(i, 20)}<span><b>${t}</b><small>${s}</small></span>${ico("chevron-right", 18)}</button>`;
  return feuille("C’est quoi, alors ?", `<p class="doux">${h(o.note || d.nom)}, ${eur(o.montant)}</p>${n > 1 ? inter("pas-dep-toutes", D.toutes, `Les ${n} lignes « ${h(o.note)} »`, { aide: "Sinon, seulement celle-ci" }) : ""}<div class="pistes">${c("virement-interne", "arrow-left-right", "Un transfert entre mes comptes", "L’argent est toujours à toi")}${horsBudget() ? c("epargne", "trending-up", "Un investissement", "Actions, fonds, crypto… Compté dans ce que tu mets de côté", "Investissement") + c("epargne", "refresh-cw", "Un DCA", "Le même achat, refait régulièrement", "DCA") + c("epargne", "piggy-bank", "De l’argent mis de côté", "Sur un livret, par exemple") : ""}${c("a-ignorer", "eye-off", "Autre chose, à ne pas compter", "La ligne sort de ton mois")}</div>${o.sig ? note("info", "Je ferai pareil au prochain import.") : ""}`);
}

agir({
  "mieux-ranger": () => { R.non = new Set(); R.dits = new Map(); R.voir = null; ouvrir("mieux-ranger", vue); },
  "mr-voir": (d) => { R.voir = d.v; rendre(); }, "mr-oui": (d) => { if (!R.non.delete(d.v)) R.non.add(d.v); vibrer(8); rendre(); }, "mr-qui": (d) => { R.dits.set(d.v, d.q); vibrer(8); rendre(); },
  "mr-ok": (d, el) => {
    const m0 = M(), x = trouver(m0), G = x.groupes.filter((g) => !R.non.has(g.cle)), P = x.personnes.filter((g) => R.dits.has(g.cle)), r = photo(); let n = 0;
    if (!G.length && !P.length) { fermer("mieux-ranger"); return dire("Rien n’a changé"); }
    maj(() => {
      const m = M(), o = { epargne: horsBudget(), id }; for (const g of G) { deplacerVers(m, g.L, g, o); n += g.L.length; }
      for (const g of P) {
        const q = R.dits.get(g.cle), qui = g.L[0], ou = qui.ou.d; if (q === "non") { retenirPour(E, qui, { genre: "depense", nom: ou?.nom, icone: ou?.icone }); continue; }
        const vers = q === "moi" ? { vers: "virement-interne" } : { vers: "depense", poste: PROCHES.nom, icone: PROCHES.icone }; deplacerVers(m, g.L, vers, o); n += g.L.length; retenirPour(E, qui, q === "moi" ? { genre: "virement-interne" } : PROCHES);
      }
      for (const g of [...G, ...P]) for (const l of g.L) accorderLies(E, E.courant, l.ou.id);
    });
    vibrer(); if (n) pluie(16, el); fermer("mieux-ranger"); dire(n ? `${pluriel(n, "ligne")} bien rangée${n > 1 ? "s" : ""}` : "C’est retenu", { annuler: r });
  },
  "pas-dep": (d) => { Object.assign(D, { op: d.v, toutes: true }); fermer("op"); setTimeout(() => ouvrir("pas-dep", feuillePas, { petite: true }), 320); },
  "pas-dep-toutes": () => { D.toutes = !D.toutes; vibrer(8); rendre(); },
  "pas-dep-ok": (d) => {
    const m0 = M(), x = pareilles(E, m0, D.op), seule = () => { const dep = m0.depenses.find((y) => y.ops?.some((o) => o.id === D.op)), o = dep?.ops.find((y) => y.id === D.op); return o ? [{ montant: -o.montant, ou: { id: o.id, quoi: "depense", d: dep, o } }] : []; }, L = x ? (D.toutes ? x.L : x.L.filter((y) => y.ou.id === D.op)) : seule(), r = photo(); if (!L.length) return fermer("pas-dep");
    maj(() => { deplacerVers(M(), L, { vers: d.v, sorte: SORTES.includes(d.q) ? d.q : null }, { epargne: horsBudget(), id }); if (x && (D.toutes || x.L.length < 2)) retenirPour(E, x.o, { genre: d.v, ...(SORTES.includes(d.q) ? { nom: d.q } : {}) }); for (const l of L) accorderLies(E, E.courant, l.ou.id); });
    vibrer(); fermer("pas-dep"); dire(L.length > 1 ? `${L.length} lignes retirées de tes dépenses` : "Retirée de tes dépenses", { annuler: r });
  },
});
