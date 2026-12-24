// « On m'a remboursé » : depuis une dépense notée. Le poste et la fin du mois se corrigent tout de suite.
import { E, M, maj, photo, id, auj, moisNom, moisReel, compteNom, bilanDe } from "../etat.js";
import { trouver, rendus, dejaRendu, resteARendre, moisPossibles, refus, rembourser } from "../calculs/rembourser.js";
import { depense } from "../calculs/budget.js";
import { h, ico, eur, agir, bouton, feuille, ouvrir, fermer, dire, vibrer, rendre, montant, lire, champ, texte, secouer, dateCourte, pluie } from "../ui.js";

/** Le petit mot sous une dépense de la liste. */
export function motRembourse(o) { if (o.montant < 0) return o.rembourse ? "" : "remboursé"; const v = dejaRendu(E, o.id); return !v ? "" : v >= o.montant ? "tout remboursé" : `${eur(v)} remboursés`; }
/** Le bouton de la feuille « Modifier la dépense ». */
export const boutonRembourse = (o) => (o?.montant > 0 ? bouton(dejaRendu(E, o.id) ? "Mes remboursements" : "On m’a remboursé", "rendu", { cl: "creux", icone: "undo-2", d: { v: o.id } }) : "");

const R = { op: null, cle: null, montant: null, dans: null, compte: null, date: "" };
const dateDans = (cle) => (cle === moisReel() ? auj() : "");
function rembFeuille() {
  const t = trouver(E, R.cle, R.op); if (!t) return feuille("Dépense supprimée", "");
  const { m, d, o } = t, L = rendus(E, o.id), reste = resteARendre(E, o), v = Number.isNaN(R.montant) ? 0 : R.montant || 0, X = moisPossibles(E, R.cle, d, moisReel()), cible = E.mois[R.dans] || m, poste = cible.depenses.find((x) => x.id === d.id) || d, r = (poste.budget || 0) - depense(poste) + v, C = cible.comptes;
  const liste = L.length ? `<div class="liste">${L.map((x) => `<div class="ligne-info" data-k="${h(x.o.id)}"><span>Remboursé<small>${[x.o.date && dateCourte(x.o.date), x.mois !== R.cle ? moisNom(x.mois) : ""].filter(Boolean).join(" · ")}</small></span><b class="plus">${eur(-x.o.montant, { signe: true })}</b><button class="rond sobre" data-a="rendu-suppr" data-v="${h(x.o.id)}" data-o="${h(x.mois)}" aria-label="Supprimer ce remboursement">${ico("x", 18)}</button></div>`).join("")}</div>` : "";
  return feuille("On m’a remboursé", `<div class="sv-origine">${ico(d.icone || "tag", 20)}<span><b>${h(o.note || d.nom)}</b><small>${[h(d.nom), o.date && dateCourte(o.date)].filter(Boolean).join(" · ")}</small></span><b>${eur(o.montant)}</b></div>${liste}
  ${reste ? `<div class="champ"><span class="et">Combien as-tu reçu ?</span>${montant("rendu-montant", Number.isNaN(R.montant) ? null : R.montant, { gros: true, nom: "Montant reçu", focus: true })}</div><div class="puces">${[["Tout", reste], ["La moitié", Math.round(o.montant / 2)]].filter(([, x], i, A) => x > 0 && x <= reste && A.findIndex((y) => y[1] === x) === i).map(([n, x]) => `<button class="puce ${R.montant === x ? "on" : ""}" data-a="rendu-part" data-v="${x}" aria-pressed="${R.montant === x}">${n} · ${eur(x)}</button>`).join("")}</div>
  ${X.length > 1 ? `<div class="champ"><span class="et">Dans quel mois ?</span><div class="puces">${X.map((k) => `<button class="puce ${k === R.dans ? "on" : ""}" data-a="rendu-mois" data-v="${k}" aria-pressed="${k === R.dans}">${moisNom(k)}</button>`).join("")}</div></div>` : ""}
  ${C.length > 1 ? `<div class="champ"><span class="et">Sur quel compte ?</span><div class="puces">${C.map((c) => `<button class="puce ${c.id === R.compte ? "on" : ""}" data-a="rendu-compte" data-v="${h(c.id)}" aria-pressed="${c.id === R.compte}">${h(compteNom(c.id, cible))}</button>`).join("")}</div></div>` : ""}
  ${champ("Date", texte("rendu-date", R.date, { type: "date" }))}
  ${v > 0 && !refus(E, o, v) ? `<p class="aide">${ico("check", 16)} ${r < 0 ? `« ${h(d.nom)} » dépassera encore de ${eur(-r)}.` : `Il restera ${eur(r)} dans « ${h(d.nom)} ».`}</p>` : v > reste ? `<p class="aide alerte">${ico("circle-alert", 16)} C’est plus que ${L.length ? "ce qu’il reste à te rendre" : "ce que tu as payé"} : ${eur(reste)}.</p>` : ""}` : `<p class="note-ok">${ico("circle-check", 18)} Tout t’a été remboursé.</p>`}`, { pied: reste ? bouton("C’est noté", "rendu-ok", { icone: "check" }) : bouton("Fermer", "fermer", { cl: "creux" }) });
}
const apres = (cle, avant) => { const x = bilanDe(E.mois[cle]).finApres - avant; return x > 0 && cle === E.courant ? ` Fin de mois : ${eur(x, { signe: true })}` : ""; };
agir({
  rendu: (d) => { const cle = E.courant, t = trouver(E, cle, d.v); if (!t) return; const [dans] = moisPossibles(E, cle, t.d, moisReel()), C = E.mois[dans].comptes, qui = t.o.compte ?? t.d.compte; Object.assign(R, { op: d.v, cle, montant: resteARendre(E, t.o) || null, dans, compte: C.some((c) => c.id === qui) ? qui : C[0]?.id ?? null, date: dateDans(dans) || t.o.date || "" }); fermer("op"); ouvrir("rendu", rembFeuille); },
  "rendu-montant": (d, el) => { R.montant = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(R.montant)); rendre(); },
  "rendu-part": (d) => { R.montant = +d.v; vibrer(8); rendre(); }, "rendu-compte": (d) => { R.compte = d.v; vibrer(8); rendre(); }, "rendu-date": (d, el) => { R.date = el.value; },
  "rendu-mois": (d) => { R.dans = d.v; const t = trouver(E, R.cle, R.op), C = E.mois[d.v].comptes; R.date = dateDans(d.v) || t?.o.date || ""; if (!C.some((c) => c.id === R.compte)) R.compte = C[0]?.id ?? null; vibrer(8); rendre(); },
  "rendu-ok": (d, el) => {
    const t = trouver(E, R.cle, R.op), non = t ? (Number.isNaN(R.montant) ? "Ce montant n’est pas lisible." : refus(E, t.o, R.montant)) : "Cette dépense n’existe plus."; if (non) { secouer(el); return dire(non, { ton: "non" }); }
    const r = photo(), avant = bilanDe(E.mois[R.dans]).finApres; vibrer(); pluie(8, el); maj(() => rembourser(E, R.cle, R.op, { montant: R.montant, date: /^\d{4}-\d\d-\d\d$/.test(R.date) ? R.date : auj(), compte: R.compte, id: id(), dans: R.dans })); fermer("rendu"); dire(`Remboursement noté.${apres(R.dans, avant)}`, { annuler: r });
  },
  "rendu-suppr": (d) => { const r = photo(); vibrer(8); maj(() => { for (const x of E.mois[d.o].depenses) x.ops = (x.ops || []).filter((o) => o.id !== d.v); }); const t = trouver(E, R.cle, R.op); if (t) R.montant = resteARendre(E, t.o); dire("Remboursement supprimé", { annuler: r }); },
});
