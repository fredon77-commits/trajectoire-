// « Frais pour vendre » dans Ma fiscalité : ce que la vente coûte, portefeuille par portefeuille, et ce qui reste à noter. Le calcul vient de calculs/frais-vente.js.
import { E, maj, photo, auj, id } from "../etat.js";
import { noterFrais, fraisSupport, fraisContrat } from "../calculs/frais.js";
import { h, ico, eur, agir, ouvrir, fermer, feuille, rendre, vibrer, dire, secouer, bouton, pastille, champ, pluriel, nombre } from "../ui.js";
import { portefeuilles, lignes, prenom } from "./periodes.js";

const TITRE = { ordre: "Combien coûte un ordre ?", plateforme: "Combien prend la plateforme ?", bien: "Combien coûterait la vente ?", parts: "Combien à la sortie ?" };
const DIT = { ordre: "prix d’un ordre", plateforme: "prix d’une vente", bien: "agence, diagnostics, banque", parts: "retenue à la sortie" };
const AIDE = {
  ordre: "Le prix d’une vente chez ton courtier. Il est dans sa brochure de tarifs, à « ordre » ou « courtage ». Je le compte une fois par ligne.",
  plateforme: "La part prise sur une vente, dans la page des tarifs de ta plateforme.",
  bien: "L’agence si c’est toi qui la paies, les diagnostics, et ce que ta banque demande pour rembourser le crédit plus tôt. Tout compris, en part du prix.",
  parts: "L’écart entre la valeur que tu as notée et le prix de retrait affiché par la société.",
};
const VUS = 3, F = { tout: false, quoi: null, cle: null, actif: null, nom: "", valeur: 0, t: "" };
const env = (n) => `≈\u00a0${eur(n, { rond: true })}`, enTexte = (x) => (x === null || x === undefined ? "" : String(x).replace(".", ","));
const lu = () => { const x = nombre(F.t); return x === null || Number.isNaN(x) ? x : F.quoi === "ordre" ? Math.round(x * 100) : x; }, mauvais = () => { const x = lu(); return x !== null && !(x >= 0 && x <= (F.quoi === "ordre" ? 1e6 : 20)); };
/** v : ce que rend vendre(). entete : le nom de chaque portefeuille vient d'ici. */
export function carteFraisVente(v) {
  const P = v.fraisParts, S = v.fraisSans; if (!P.length && !S.length) return ""; const noms = new Map(portefeuilles(lignes("biens", "tous")).map((y) => [y.cle, y])), nomDe = (c) => noms.get(c)?.nom || "", ouDe = (c) => { const y = noms.get(c); return [y?.ou, prenom(y?.positions?.[0]?.qui)].filter(Boolean).join(", "); };
  const connu = (r) => `<button class="actif" data-k="fv-${h(r.actif || r.cle)}" ${r.quoi === "contrat" ? `data-a="frais-voir" data-v="${h(r.cle)}"` : `data-a="fv-noter" data-v="${h(r.cle)}" data-o="${r.quoi}" data-l="${h(r.actif || "")}"`}>${pastille(r.quoi === "bien" ? "house" : "scissors", 8, 40)}<span><b>${h(r.nom || nomDe(r.cle))}</b><small>${h([r.ordres ? `${pluriel(r.ordres, "ordre")} à ${eur(Math.round(r.ordre / r.ordres))}` : "", r.sortie ? (r.actif ? DIT[r.quoi] : "frais de sortie") : "", r.actif ? "" : ouDe(r.cle)].filter(Boolean).join(", "))}</small></span><span class="a-v"><b>${env(r.montant)}</b></span></button>`;
  const manque = (x) => `<button class="actif" data-k="fv-${x.quoi}-${h(x.actif || x.cle)}" data-a="fv-noter" data-v="${h(x.cle)}" data-o="${x.quoi}"${x.actif ? ` data-l="${h(x.actif)}"` : ""}>${pastille(x.quoi === "bien" ? "house" : "scissors", 8, 40)}<span><b>${h(x.nom || nomDe(x.cle))}</b><small>${h([DIT[x.quoi], x.actif ? "" : ouDe(x.cle)].filter(Boolean).join(", "))}</small></span><span class="a-v"><small class="fc-verif">à noter</small></span></button>`;
  return `<div class="p-bloc" data-bloc="fv"><div class="titre-bloc"><h2>Frais pour vendre</h2><span>${v.frais ? env(v.frais) : "à noter"}</span></div><div class="carte liste">${P.map(connu).join("")}${(F.tout ? S : S.slice(0, VUS)).map(manque).join("")}${S.length > VUS && !F.tout ? `<button class="lien" data-a="fv-tout">Voir ${pluriel(S.length - VUS, "autre", "autres")} à noter</button>` : ""}<button class="actif" data-k="fv-an" data-a="aller" data-v="frais">${pastille("check", 3, 40)}<span><b>Frais de chaque année</b><small>déjà retirés de la valeur affichée</small></span>${ico("chevron-right", 18)}</button></div></div>`;
}
function fiche() {
  const euros = F.quoi === "ordre", x = lu(), dit = x > 0 && !mauvais() && F.valeur ? (euros ? `Soit ${eur(Math.round(x))} par ligne vendue.` : `Soit ${env((F.valeur * x) / 100)} sur ${eur(F.valeur, { rond: true })}.`) : "";
  return feuille(TITRE[F.quoi], `<p class="doux">${h(F.nom)}. ${AIDE[F.quoi]}</p>${champ(euros ? "Par ordre" : "Sur le prix de vente", `<span class="euro ${mauvais() ? "faux" : ""}"><input inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="7" placeholder="Je ne sais pas" aria-label="${euros ? "Par ordre, en euros" : "Sur le prix de vente, en pour cent"}" value="${h(F.t)}" data-i="fv-v" data-focus><b>${euros ? "€" : "%"}</b></span>`, dit)}<div class="puces"><button class="puce" data-a="fv-zero">Aucun frais</button></div>`, { pied: bouton("Enregistrer", "fv-ok") });
}
agir({
  "fv-noter": (d) => {
    const P = lignes("biens", "tous"), quoi = d.o, seul = quoi === "bien" || quoi === "parts", L = seul ? P.filter((p) => p.id === d.l) : P.filter((p) => p.portefeuille === d.v); if (!L.length) return dire("Cette ligne n’est plus là.", { ton: "non" });
    const f = seul ? fraisSupport(L[0].a) : fraisContrat(E, d.v), x = f ? f[quoi === "ordre" ? "o" : "s"] : null; Object.assign(F, { quoi, cle: d.v, actif: seul ? d.l : null, nom: seul ? L[0].nom : portefeuilles(L)[0]?.nom || "", valeur: L.reduce((t, p) => t + (p.valeur || 0), 0), t: enTexte(x === null || x === undefined ? null : quoi === "ordre" ? x / 100 : x) }); vibrer(8); ouvrir("fv-fiche", fiche, { petite: true });
  },
  "fv-tout": () => { F.tout = true; vibrer(6); rendre(); }, "fv-v": (d, el) => { F.t = el.value; rendre(); }, "fv-zero": () => { F.t = "0"; vibrer(6); rendre(); },
  "fv-ok": (d, el) => {
    const x = lu(); if (mauvais()) { secouer(el); return dire(F.quoi === "ordre" ? "Ce montant est à revoir." : "Écris une part entre 0 et 20 %.", { ton: "non" }); }
    const r = photo(); let ok = false; maj(() => { ok = noterFrais(E, F.actif ? { actif: F.actif } : { portefeuille: F.cle }, { [F.quoi === "ordre" ? "o" : "s"]: x }, { jour: auj(), id }); }); if (!ok) return dire("Je n’ai pas pu le noter.", { ton: "non" }); vibrer(); fermer("fv-fiche"); dire("C’est noté", { annuler: r });
  },
});
