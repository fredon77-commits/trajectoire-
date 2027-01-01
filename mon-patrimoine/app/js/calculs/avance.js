// « C'est payé », pour combien de temps ? Ce mois-ci seulement, ce mois-ci et les suivants, ou toute l'année en une fois. Module pur.
// Une charge payée d'avance reste affichée, cochée, et ne sort plus du compte (voir rythme.js, enAvance).
import { estPassee } from "./budget.js";
import { changerDort, dansLAn, dormeurs, enAvance, prochainMois, tour } from "./rythme.js";

const nue = ({ avance, retour, total, plein, ...x }) => (plein || retour ? { ...x, montant: Math.round(dansLAn({ ...x, plein, total }) / 12) } : x);
export const quandPaye = (x) => (!x.avance ? "ici" : x.retour ? "an" : "tous");
/** Ce qu'on propose pour l'année : le prix payé en une fois et le mois où elle se repaie. Une charge déjà « une fois par an » est notée à son vrai prix, les autres à celui d'un mois. */
export const proposer = (x, cle) => ({ total: x.tous === 12 || x.plein ? x.montant : dansLAn(x), retour: x.retour && x.retour > cle ? x.retour : x.tous === 12 ? prochainMois(x, cle) : tour(13, cle).at(-1) });
/** Les mois où elle peut se repayer. */
export const retours = (cle) => tour(13, cle).slice(1);
/** quoi : "ici", "tous", "an" (avec total et retour) ou "non" (finalement, elle reste à payer). Change tous, à partir du mois « cle ». Un mois déjà commencé où la personne l'a cochée elle-même reste comme il est. */
export function payer(tous, cle, id, quoi, { total = 0, retour = null } = {}) {
  const x = tous[cle]?.charges.find((c) => c.id === id); if (!x) return; const an = quoi === "an", oui = an || quoi === "tous", plus = an ? { avance: 1, retour, total, montant: Math.round(total / 12) } : { avance: 1 };
  const sansRythme = ({ tous: t, du, mensuel, ...y }) => (an ? y : { tous: t, du, mensuel, ...y }), propre = (y) => Object.fromEntries(Object.entries(y).filter(([, v]) => v !== undefined));
  for (const k of Object.keys(tous)) if (k >= cle) {
    let m = tous[k]; const d = dormeurs(m, "charges").find((c) => c.id === id);
    if (d) { m = an ? { ...changerDort(m, "charges", id, () => null), charges: [...m.charges, d] } : changerDort(m, "charges", id, (c) => (oui ? { ...c, ...plus } : nue(c))); }
    tous[k] = { ...m, charges: m.charges.map((c) => {
      if (c.id !== id || c.unefois || (k !== cle && !c.avance && (c.reporte || (estPassee(c) && c.main && m.genere)))) return c; const ici = k === cle, { main, auto, dedans, ...y } = propre(sansRythme(nue(c)));
      if (!oui) return ici && quoi === "ici" ? { ...c, ...propre(nue(c)), avance: undefined, retour: undefined, total: undefined, plein: undefined, ...(c.plein ? { montant: c.montant } : {}), main: true } : c.avance || ici ? { ...y, etat: "avenir" } : c;
      // Notée au prix de l'année : ce mois-ci, c'est bien cette somme qui est partie. Elle s'étale à partir du mois d'après.
      if (ici && an && c.montant === total) return { ...y, ...plus, montant: total, plein: 1, etat: c.etat, main: true, ...(dedans ? { dedans } : {}) };
      return ici ? { ...y, ...plus, etat: "inclus", main: true } : enAvance({ ...y, ...plus }, k);
    }).map(propre) };
  }
}
