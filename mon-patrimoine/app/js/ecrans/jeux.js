// Les petits jeux : la devinette du jour, le mois raconté, le petit chiffre du lundi. Un seul interrupteur les range, dans « Plus », Réglages.
import { E, maj, auj, enDemo } from "../etat.js";
import { moisLus, semaines } from "../calculs/tendances.js";
import { agir, aller, eur, ico, pastille, vibrer } from "../ui.js";
import { pepite } from "../pepite.js";

export const jeuxVus = () => E.reglages.jeux !== false;

/** À la cinquième dépense notée à la main, pendant le premier mois : une seule fois, la porte de « Mes chiffres ». */
export function carteCinq() {
  if (enDemo() || E.vus.cinq || E.chemin.escales?.["mes-chiffres"]) return ""; const M = Object.values(E.mois).filter((m) => m.depenses.some((d) => (d.ops || []).length)); if (M.length !== 1) return "";
  const O = M[0].depenses.flatMap((d) => (d.ops || []).filter((o) => o.montant > 0 && !o.sig && !(o.avant && o.inclus))); if (O.length < 5) return "";
  return `<button class="carte ap-carte" data-k="cinq" data-a="cinq-voir">${pepite({ t: 50, humeur: "fete" })}<span><b>${O.length === 5 ? "Tu as noté 5 dépenses" : `Déjà ${O.length} dépenses notées`}</b><small>J’ai quelque chose à te montrer.</small></span>${ico("chevron-right", 20)}</button>`;
}
/** Le lundi : ce qu'a coûté la semaine finie, à côté de celle d'avant. Jamais quand le mois est serré (l'écran s'en charge), jamais d'après les dates d'une banque. */
export function carteLundi() {
  if (!jeuxVus() || new Date(`${auj()}T12:00:00`).getDay() !== 1) return ""; const W = semaines(moisLus(E, auj()), auj()), P = W && !W.lu ? W.S.filter((x) => x.pleine) : [], x = P.at(-1), y = P.at(-2); if (!x?.v || !y?.v) return "";
  const d = x.v - y.v, r = (v) => eur(v, { rond: true });
  return `<button class="bandeau" data-k="lundi" data-a="aller" data-v="mes-chiffres">${pastille("calendar-days", 3, 40)}<span><b>La semaine dernière : ${r(x.v)}</b><small>${Math.abs(d) < 100 ? "Comme la semaine d’avant" : `${r(Math.abs(d))} de ${d > 0 ? "plus" : "moins"} que la semaine d’avant`}</small></span>${ico("chevron-right", 20)}</button>`;
}

agir({
  jeux: () => { vibrer(8); maj(() => { E.reglages.jeux = !jeuxVus(); }); },
  "cinq-voir": () => { const m = Object.values(E.mois).filter((x) => x.depenses.some((d) => (d.ops || []).length)).at(-1); maj(() => { E.vus.cinq = true; }); aller("mes-chiffres", { cle: m?.cle }); }, // le mois de ces dépenses, pas un mois neuf et vide
});
