// Les comptes mis à part : leur solde se voit, il n'entre dans aucun calcul.
import { E, M, maj, photo, id, auj, moisReel } from "../etat.js";
import { aPart, mettreAPart, remettreAuMois } from "../calculs/a-part.js"; import { lienGarder } from "./tard.js";
import { h, ico, eur, agir, bouton, dire, fermer, feuille, lireSolde, montant, ouvrir, rendre, secouer, vibrer } from "../ui.js";

const S = { v: "", x: {}, moins: {} }, lui = () => aPart(E).find((x) => x.id === S.v), jourDit = (d) => (d ? `noté le ${+d.slice(8)}/${d.slice(5, 7)}` : "solde à noter");
/** Sous les comptes de la maison, et seulement s'il y en a. */
export function carteAPart() {
  const L = aPart(E); if (!L.length || M().cle < moisReel()) return "";
  return `<div class="titre-bloc" data-k="apart-t"><h2>À part</h2><span>pas compté</span></div><div class="carte liste comptes-mois" data-k="apart">${L.map((c) => `<button class="ligne-info cpt-l" data-k="apart-${h(c.id)}" data-a="apart-ouvrir" data-v="${h(c.id)}"><span>${h(c.nom)}<small>${jourDit(c.soldeLe)}</small></span><b class="${c.solde < 0 ? "moins" : ""}">${Number.isFinite(c.solde) ? eur(c.solde) : "À noter"}</b>${ico("pencil", 18)}</button>`).join("")}</div>${lienGarder()}`;
}
function fiche() {
  const c = lui(); if (!c) return ""; const v = S.x.s, rouge = S.moins.s ?? v < 0;
  return feuille(h(c.nom), `<p class="doux">Ce compte est à part : ni ta fin de mois ni ton total ne le comptent. Ce que tu te verses se note dans tes rentrées d’argent.</p>
  <div class="champ"><span class="et">Solde</span><div class="avec-signe"><button class="signe ${rouge ? "on" : ""}" data-a="apart-signe" aria-label="Solde en moins" aria-pressed="${!!rouge}">${ico("diff", 18)}</button>${montant("apart-solde", Number.isFinite(v) ? Math.abs(v) : null, { ph: "Solde", nom: `Solde de ${c.nom}`, moins: rouge, d: { pos: 1 } })}</div></div>
  <div class="liste-liens">${bouton("Le remettre avec les autres", "apart-retour", { cl: "creux", icone: "undo-2" })}${bouton("Supprimer ce compte", "apart-suppr", { cl: "creux", icone: "trash-2" })}</div>`, { pied: bouton("Enregistrer", "apart-ok", { icone: "check" }) });
}
const choix = () => feuille("Quel compte mettre à part ?", `<p class="doux">Celui d’une activité ou d’une association, par exemple. Son solde reste visible, sans être compté.</p><div class="liste-liens">${M().comptes.map((c) => bouton(`${h(c.nom || "Compte")}${c.solde ? `, ${eur(c.solde)}` : ""}`, "apart-mettre", { cl: "creux", icone: "wallet", d: { v: c.id } })).join("")}</div>`);
const debut = (v) => { const r = moisReel(); return Object.keys(E.mois).some((k) => k >= r && E.mois[k].comptes.some((c) => c.id === v)) ? r : M().cle; };
agir({
  "apart-choisir": () => { if (!M()?.comptes.length) return dire("Ajoute d’abord un compte.", { ton: "non" }); ouvrir("apart-choix", choix); },
  "apart-mettre": (d) => { const c = M().comptes.find((x) => x.id === d.v); if (!c) return; const r = photo(); fermer("apart-choix"); fermer("compte-corriger"); vibrer(); maj(() => { mettreAPart(E, c.id, { depuis: debut(c.id), jour: auj(), neuf: id() }); }); dire(`« ${c.nom || "Ce compte"} » est à part`, { annuler: r }); },
  "apart-ouvrir": (d) => { const c = aPart(E).find((x) => x.id === d.v); if (!c) return; Object.assign(S, { v: c.id, x: { s: c.solde }, moins: {} }); ouvrir("apart", fiche, { petite: true }); },
  "apart-solde": (d, el) => { S.moins.s ??= S.x.s < 0; const v = lireSolde(el, S.moins, "s"); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v)); S.x.s = v; },
  "apart-signe": () => { const on = !(S.moins.s ?? S.x.s < 0); S.moins.s = on; if (S.x.s) S.x.s = on ? -Math.abs(S.x.s) : Math.abs(S.x.s); vibrer(8); rendre(); },
  "apart-ok": (d, el) => { const c = lui(); if (!c) return fermer("apart"); if (!Number.isFinite(S.x.s)) { secouer(el); return dire("Écris le solde de ce compte.", { ton: "non" }); } const r = photo(); fermer("apart"); vibrer(); maj((e) => { e.aPart = aPart(e).map((x) => (x.id === c.id ? { ...x, solde: S.x.s, soldeLe: auj(), bouge: true } : x)); }); dire(`« ${c.nom} » : ${eur(S.x.s)}`, { annuler: r }); },
  "apart-retour": () => { const c = lui(); if (!c) return fermer("apart"); const r = photo(); fermer("apart"); vibrer(); maj((e) => { remettreAuMois(e, c.id, e.mois[moisReel()] ? moisReel() : M().cle); }); dire(`« ${c.nom} » est de nouveau compté`, { annuler: r }); },
  "apart-suppr": () => { const c = lui(); if (!c) return fermer("apart"); const r = photo(); fermer("apart"); maj((e) => { e.aPart = aPart(e).filter((x) => x.id !== c.id); if (!e.aPart.length) delete e.aPart; }); dire(`Supprimé : ${c.nom}`, { annuler: r }); },
});
