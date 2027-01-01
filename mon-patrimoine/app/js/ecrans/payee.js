// « C'est payé », dans l'étape des charges fixes : pour ce mois-ci, pour ce mois-ci et les suivants, ou pour toute l'année. Se change à tout moment.
import { E, M, maj, photo, moisNom } from "../etat.js";
import { decaler, estPassee, somme } from "../calculs/budget.js"; import { payer, proposer, quandPaye, retours } from "../calculs/avance.js"; import { parMois, quitte } from "../calculs/rythme.js";
import { h, ico, eur, agir, montant, lire, bouton, dire, fermer, rendre, secouer, vibrer } from "../ui.js";

// Ce qui se paie souvent une fois par an : la question est là, même si c’est la date qui a coché la charge.
const RARE = /provision|assuranc|garantie|annue|par an\b|taxe|fonci[eè]re|licence|cotisation|adh[eé]sion|entretien|r[eé]vision|chaudi[eè]re|chauffe/i;
const P = { v: null, cle: null, an: false, total: null, retour: null }, laCharge = (v) => M()?.charges.find((c) => c.id === v), ouverte = (c, m) => P.v === c.id && P.cle === m.cle, loin = (k) => moisNom(k, { annee: true });
const enMot = (c, m) => ({ ici: "ce mois-ci", tous: "tous les mois" })[quandPaye(c)] || `jusqu’en ${loin(decaler(c.plein ? decaler(m.cle, 12) : c.retour, -1))}`;
const fermerBloc = () => Object.assign(P, { v: null, an: false });
/** À côté de « c'est payé » : pour combien de temps. Une charge cochée par sa date sort vraiment du compte, on ne demande rien. */
export function pilulePaye(c, m) {
  if (c.unefois) return ""; const ok = estPassee(c); if (!ok) return c.plein ? `<small>pour l’année, ${eur(parMois(c))} par mois</small>` : ""; if (!c.avance && !c.main && !(RARE.test(c.nom) && !c.tous) && !ouverte(c, m)) return "";
  const q = quandPaye(c), mot = enMot(c, m);
  return `<button class="bascule paye-q ${q === "ici" ? "" : "on"}" data-a="paye-voir" data-v="${c.id}" aria-expanded="${ouverte(c, m)}" aria-label="${h(c.nom)}, payé pour : ${mot}. Changer"><span>${q === "ici" ? "" : ico("calendar-clock", 15)}${mot}${ico("chevron-down", 15)}</span></button>`;
}
/** Dans la fiche d’une charge payée : le même choix, à un toucher. */
export const lienPaye = (x) => { const m = M(), c = m.charges.find((y) => y.id === x.id); return c && !c.unefois && estPassee(c) && estPassee(x) ? `<button class="lien" data-a="paye-voir" data-v="${c.id}">${ico("calendar-clock", 18)} Payée pour : ${enMot(c, m)}. Changer</button>` : ""; };
export function blocPaye(c, m) {
  if (!ouverte(c, m) || !estPassee(c)) return ""; const q = P.an ? "an" : quandPaye(c), apres = moisNom(decaler(m.cle, 1)), puce = (v, t) => `<button class="puce ${q === v ? "on" : ""}" aria-pressed="${q === v}" data-a="paye-pour" data-v="${c.id}" data-o="${v}">${t}</button>`, part = P.total > 0 ? Math.round(P.total / 12) : 0;
  return `<div class="revient paye-bloc" data-k="paye-pour"><small>C’est payé pour combien de temps ?</small><div class="puces">${puce("ici", "Ce mois-ci")}${puce("tous", "Ce mois-ci et les suivants")}${puce("an", "Toute l’année, en une fois")}</div>
  ${P.an ? `<div class="champ"><span class="et">Payée combien, en une fois ?</span>${montant("paye-total", P.total, { nom: "Prix payé pour l’année" })}</div><label class="f-du"><span>Tu la repaies en</span><select class="saisie" data-c="paye-retour" aria-label="Le mois où tu la repaies">${retours(m.cle).map((k) => `<option value="${k}" ${k === P.retour ? "selected" : ""}>${loin(k)}</option>`).join("")}</select></label>
  ${part ? `<p class="aide">${ico("calendar-clock", 16)} <span>Ça fait ${eur(part)} par mois, déjà payés : rien ne sort de ton compte d’ici là. En ${loin(P.retour)}, je compte ${eur(P.total)}.</span></p>` : ""}${bouton("Enregistrer", "paye-an", { icone: "check", d: { v: c.id } })}`
    : `<p class="aide">${q === "ici" ? `En ${apres}, je la compterai de nouveau.` : q === "tous" ? "Payée d’avance : je la coche chaque mois et je ne la retire plus de ton compte." : `${eur(parMois(c))} par mois, déjà payés. En ${loin(c.plein ? decaler(m.cle, 12) : c.retour)}, je compterai ${eur(c.plein ? c.montant : proposer(c, m.cle).total)}, à changer si le prix bouge.`}</p>`}
  ${c.avance ? `<button class="lien" data-a="paye-pour" data-v="${c.id}" data-o="non">En fait, elle reste à payer</button>` : ""}</div>`;
}
/** Sous le total, qui ne compte que ce qui sort vraiment : ce qui part en une fois pour l'année, et le coût moyen de ce qui est déjà payé, jamais ajouté. */
export const ditAvance = (m) => {
  const un = m.charges.filter((c) => c.plein), t = somme(m.charges.filter((c) => c.avance && !quitte(c)), (c) => c.montant), dit = (k, T) => `<p class="aide" data-k="${k}">${ico("calendar-clock", 16)} <span>${T}</span></p>`;
  return (un.length ? dit("en-une-fois", `Dont ${eur(somme(un, (c) => c.montant))} en une fois pour l’année : ça revient à ${eur(somme(un, parMois))} par mois.`) : "") + (t ? dit("avance", `Et ${eur(t)} par mois déjà payés d’avance : ils ne sortent pas de ton compte ce mois-ci, je ne les ajoute pas.`) : "");
};
const faire1 = (v, quoi, o, mot) => { const c = laCharge(v); if (!c) return; const r = photo(); maj(() => payer(E.mois, M().cle, v, quoi, o)); vibrer(10); dire(mot, { annuler: r }); };

agir({
  // Une assurance, une provision qu’on vient de cocher : la question s’ouvre toute seule.
  "paye-apres": (d) => { const c = laCharge(d.v); if (!c || c.unefois || c.avance || !estPassee(c) || !RARE.test(c.nom)) return; Object.assign(P, { v: d.v, cle: M().cle, an: false }); rendre(); },
  "paye-voir": (d) => { const ferme = !fermer("ligne") && P.v === d.v && P.cle === M().cle; fermerBloc(); if (!ferme) Object.assign(P, { v: d.v, cle: M().cle }); vibrer(6); rendre(); },
  "paye-pour": (d) => {
    const c = laCharge(d.v); if (!c) return; if (d.o === "an") { Object.assign(P, { an: true, ...proposer(c, M().cle) }); vibrer(6); return rendre(); } P.an = false; if (d.o === quandPaye(c) && c.main) return rendre();
    if (d.o === "non") fermerBloc(); faire1(d.v, d.o, {}, { ici: `Payé en ${moisNom(M().cle)} seulement`, tous: "Payé, tous les mois", non: "Elle reste à payer" }[d.o]);
  },
  "paye-total": (d, el) => { const v = lire(el.value, 0); if (Number.isNaN(v)) return; P.total = v > 0 ? v : null; rendre(); }, "paye-retour": (d, el) => { if (/^\d{4}-\d\d$/.test(el.value)) P.retour = el.value; vibrer(6); rendre(); },
  "paye-an": (d, el) => { if (!(P.total > 0)) { secouer(el); return dire("Écris d’abord le prix payé pour l’année.", { ton: "non" }); } const { total, retour } = P; P.an = false; faire1(d.v, "an", { total, retour }, `Payé jusqu’en ${loin(decaler(retour, -1))}`); },
});
