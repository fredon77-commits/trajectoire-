// De quel mois parle « ce mois-ci » ? Celui du calendrier s'il est dans l'appli. Sinon celui qui est ouvert :
// installée fin décembre, l'appli prépare janvier, et les dépenses de fin décembre y sont rangées.
import { E, moisReel, moisNom } from "../etat.js";
import { decaler, leJour } from "../calculs/budget.js";
import { nu } from "./mots.js";
import { periodeDe as lirePeriode, leDate } from "./periodes.js";

/** Le mois dont on parle : 2027-01, dit le 29 décembre quand seul janvier existe. */
export const moisParle = () => { const reel = moisReel(); return E.mois[reel] || !E.mois[E.courant] ? reel : E.courant; };
/** Le dernier mois à compter : celui du calendrier, ou celui qui est ouvert s'il est déjà commencé dans l'appli. */
export const moisLimite = () => { const reel = moisReel(), dit = moisParle(); return dit > reel ? dit : reel; };
const bout = (cle) => `${cle}-${String(new Date(+cle.slice(0, 4), +cle.slice(5), 0).getDate()).padStart(2, "0")}`;
const entier = (cle) => ({ du: `${cle}-01`, au: bout(cle), dit: `en ${moisNom(cle)}`, mois: cle });
// « combien j'ai dépensé le 28 ? » : le dernier 28 passé.
export function leJourSeul(phrase, jour) {
  const s = nu(phrase), n = +(/\ble (\d{1,2})(?:er)?(?: dernier)?$/.exec(s)?.[1] || 0); if (!(n > 0 && n < 32) || !/\b(?:combien|cb|cmb|quoi)\b/.test(s) || !/\b(?:depens\w*|claque\w*|sorti\w*|flambe\w*)\b/.test(s)) return null;
  const cle = n > +jour.slice(8) ? decaler(jour.slice(0, 7), -1) : jour.slice(0, 7), d = `${cle}-${String(n).padStart(2, "0")}`; return d > bout(cle) ? null : { du: d, au: d, dit: leDate(d) };
}
/** Une date d'avant le premier mois, dans le premier mois : elle reste cherchée par sa date. */
export function periodeDe(phrase, jour) {
  const P = lirePeriode(phrase, jour) || leJourSeul(phrase, jour); if (!P?.mois) return P;
  const reel = moisReel(), ici = moisParle(), an = decaler(P.mois, 12);
  // « en janvier », dit fin décembre : celui qui arrive, pas celui d'il y a un an
  if (!E.mois[P.mois] && E.mois[an] && an > reel) return entier(an);
  if (P.mois !== reel || ici === reel) return P;
  // « en décembre » reste décembre ; « ce mois-ci » est le mois ouvert
  return new RegExp(`\\b${nu(moisNom(reel)).split(" ")[0]}\\b`).test(nu(phrase)) ? { ...P, dit: `en ${moisNom(reel)}` } : entier(ici);
}
/** « le 12 », et « le 12 janvier » quand le mois dont on parle n'a pas commencé. */
/** Jusqu'où l'argent doit tenir : « le 5 octobre », ou « fin octobre » quand le revenu change de jour (calculs/epargne.js). */
export const leRelais = (q) => (q.flou ? `fin ${moisNom(q.cle)}` : `${leJour(q.jour)} ${moisNom(q.cle)}`);
export const leJourDe = (j, m) => (j && m.cle > moisReel() ? `${leJour(j)} ${moisNom(m.cle)}` : leJour(j));
