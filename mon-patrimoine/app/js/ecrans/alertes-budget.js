// Les alertes de budget sur la page du mois : la carte « À surveiller », le réglage du seuil et la phrase après une dépense.
import { E, M, maj, photo, moisReel } from "../etat.js";
import { SEUIL, seuilDe, etatPoste, franchi, phrase, aSurveiller, vues, poserSeuil, joursDe } from "../calculs/alertes.js";
import { dansLaSuite, prevuVu } from "../calculs/budget.js";
import { h, ico, eur, agir, bouton, feuille, ouvrir, fermer, dire, vibrer, rendre, inter, barre } from "../ui.js";
import * as Rappels from "../services/rappels.js";

export const couleurPoste = (d) => etatPoste(d).cl;
const jours = (m) => (m.cle === moisReel() ? joursDe(m) : 0);

export function carteAlertes(m) {
  const L = m.cle === moisReel() ? aSurveiller(m) : []; if (!L.length) return "";
  return `<div class="carte sv-alertes" data-k="alertes"><div class="sv-a-tete">${ico("bell", 20)}<b>À surveiller</b><button class="lien" data-a="alertes-vues">J’ai vu</button></div>${L.slice(0, 3).map((x) => `<button class="sv-a" data-k="${h(x.d.id)}" data-a="env" data-v="${h(x.d.id)}"><i class="${x.cl}"></i><span><b>${h(x.d.nom)}</b><small>${phrase(x.d, eur, jours(m))}</small></span>${ico("chevron-right", 18)}</button>`).join("")}${L.length > 3 ? `<small class="sv-a-suite">Et ${L.length - 3} autre${L.length > 4 ? "s" : ""}, en orange ou en rouge dans la liste.</small>` : ""}</div>`;
}
/** Après une dépense notée : la phrase si elle fait franchir le seuil, sinon rien. */
export function phraseSeuil(d, op) { const n = franchi(d, op); return !n ? "" : n === "trop" ? `« ${d.nom} » dépasse de ${eur(-etatPoste(d).reste)}` : `« ${d.nom} » : ${phrase(d, eur)}`; }
/** La ligne de réglage dans la feuille d'un poste. */
export const ligneSeuil = (d) => (prevuVu(d) ? `<button class="ligne-info sv-seuil" data-a="seuil" data-v="${h(d.id)}">${ico("bell", 20)}<span>${seuilDe(d) ? `Alerte à ${seuilDe(d)} % du budget` : "Pas d’alerte avant la limite"}</span>${ico("pencil", 18)}</button>` : "");

const S = { id: null, v: SEUIL, on: true, tous: false }, poste = () => M().depenses.find((d) => d.id === S.id);
function seuilFeuille() {
  const d = poste(); if (!d) return feuille("Catégorie supprimée", ""); const cap = Math.round((prevuVu(d) * S.v) / 100), app = Rappels.possible();
  return feuille("Être prévenu à temps", `${inter("seuil-on", S.on, `M’alerter pour « ${h(d.nom)} »`)}
  ${S.on ? `<div class="curseur sv-cran"><div><span>Quand j’ai utilisé</span><b class="sv-val">${S.v} %</b></div><input type="range" min="50" max="100" step="5" value="${S.v}" style="--p:${(S.v - 50) * 2}%" aria-label="Seuil d’alerte" aria-valuetext="${S.v} %" data-i="seuil-cran"></div>${barre(S.v, { cl: "orange", nom: `Alerte à ${S.v} %` })}<p class="aide">${ico("bell", 16)} La barre passe à l’orange dès ${eur(cap)}, puis au rouge au-dessus de ${eur(prevuVu(d))}.</p>` : `<p class="aide">${ico("info", 16)} La barre passera seulement au rouge, au-dessus de ${eur(prevuVu(d))}.</p>`}
  ${M().depenses.length > 1 ? inter("seuil-tous", S.tous, "Pareil pour toutes mes catégories") : ""}
  ${app ? inter("seuil-notif", E.reglages.notifBudget && E.reglages.notifs, "Une notification le lendemain", { aide: "Sans montant ni nom de catégorie" }) : ""}`, { pied: bouton("Enregistrer", "seuil-ok", { icone: "check" }) });
}

agir({
  "alertes-vues": () => { const r = photo(); vibrer(8); maj(() => { E.mois[E.courant] = vues(M()); }); dire("C’est noté", { annuler: r }); },
  seuil: (d) => { const x = M().depenses.find((y) => y.id === d.v); if (!x) return; Object.assign(S, { id: x.id, v: Math.max(50, seuilDe(x) || SEUIL), on: seuilDe(x) > 0, tous: false }); ouvrir("seuil", seuilFeuille); },
  "seuil-on": () => { S.on = !S.on; vibrer(8); rendre(); }, "seuil-tous": () => { S.tous = !S.tous; vibrer(8); rendre(); }, "seuil-cran": (d, el) => { S.v = +el.value; rendre(); },
  "seuil-notif": async () => {
    if (E.reglages.notifBudget && E.reglages.notifs) return maj(() => { E.reglages.notifBudget = false; });
    let ok = !!E.reglages.notifs; if (!ok) try { ok = await Rappels.autoriser(); } catch { /* refusé */ }
    if (ok) maj(() => { E.reglages.notifBudget = true; }); dire(ok ? "Promis, je te préviens" : "Autorise les notifications dans les réglages du téléphone.", ok ? {} : { ton: "non" });
  },
  "seuil-ok": () => { const r = photo(), v = S.on ? S.v : 0; vibrer(); maj(() => dansLaSuite(E.mois, E.courant, (m) => poserSeuil(m, S.id, v, S.tous))); fermer("seuil"); dire(v ? `Alerte réglée à ${v} %` : "Alerte coupée", { annuler: r }); },
});
