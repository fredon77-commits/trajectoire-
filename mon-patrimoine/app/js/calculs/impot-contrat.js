// L'impôt quand l'argent sort d'une enveloppe : PEA, assurance vie, PER, épargne salariale. Des fonctions pures, en centimes, partagées par l'estimation du patrimoine et par les opérations notées.
import { FISCAL } from "../contenu/taux.js";
import { partRetrait } from "./mouvements.js";

const pc = (x, t) => (x * t) / 100, T = (k) => FISCAL[k].valeur, somme = (L, f) => L.reduce((s, x) => s + f(x), 0);
/** La part de gain d'un retrait. verse : les versements qui restent dans l'enveloppe. Jamais négative. */
export const gainDuRetrait = (retrait, valeur, verse) => Math.max(0, partRetrait(retrait, valeur, verse)?.gain ?? 0);

/** PEA. Avant 5 ans, un retrait ferme le plan : tout le gain du plan est taxé, même pour un petit retrait. */
export function retraitPea({ retrait, valeur, verse, mur }) {
  const gain = gainDuRetrait(retrait, valeur, verse); if (mur) return { gain, taxe: gain, impot: 0, sociaux: Math.round(pc(gain, T("prelevementsSociaux"))), ferme: false };
  const tout = Math.max(0, valeur - verse); return { gain, taxe: tout, impot: Math.round(pc(tout, T("impotForfaitaire"))), sociaux: Math.round(pc(tout, T("prelevementsSociaux"))), ferme: true };
}
/** Des rachats d'assurance vie de la même année et du même foyer.
 * R : [{ gain, euros (la part de gain venue du fonds euros : ses prélèvements sociaux sont déjà pris), mur (8 ans ou plus), part75 (0 à 1, la part de gain sous le seuil de 150 000 € de versements) }]. libre : l'abattement qui reste cette année.
 * -> [{ impot, sociaux, base, abattu }], dans le même ordre. base : le gain sur lequel se comptent les prélèvements sociaux. L'abattement sert d'abord aux gains à 7,5 %. */
export function rachatsAssurance(R, libre) {
  const A = T("assuranceVieApres8Ans"), avant = T("assuranceVieAvant8Ans"), sociauxT = T("prelevementsSociauxReduits"), M = R.map((r) => (r.mur ? { a: r.gain * (r.part75 ?? 1), b: r.gain * (1 - (r.part75 ?? 1)) } : { a: 0, b: 0 })), Ga = somme(M, (x) => x.a), Gb = somme(M, (x) => x.b), pa = Math.min(Ga, libre), pb = Math.min(Gb, libre - pa);
  return R.map((r, i) => {
    const base = Math.max(0, Math.round(r.gain - (r.euros || 0))), sociaux = Math.round(pc(Math.max(0, r.gain - (r.euros || 0)), sociauxT)); if (!r.mur) return { impot: Math.round(pc(r.gain, avant - sociauxT)), sociaux, base, abattu: 0 };
    const x = M[i], da = Ga ? (pa * x.a) / Ga : 0, db = Gb ? (pb * x.b) / Gb : 0; return { impot: Math.round(pc(x.a - da, A.taux) + pc(x.b - db, A.audela)), sociaux, base, abattu: Math.round(da + db) };
  });
}
/** L'abattement d'un foyer pour une année, en centimes. */
export const abattementAssurance = (couple) => T("assuranceVieAbattement")[couple ? "couple" : "seul"] * 100;
/** PER sorti en capital. deduit : la personne a retiré ses versements de son revenu en entrant. accident : déblocage pour un accident de la vie. */
export function sortiePer({ retrait, valeur, verse, tranche, deduit = true, accident = false }) {
  const gain = gainDuRetrait(retrait, valeur, verse), capital = retrait - gain;
  return { gain, impot: Math.round((accident || !deduit ? 0 : pc(capital, tranche)) + (accident ? 0 : pc(gain, T("impotForfaitaire")))), sociaux: Math.round(pc(gain, T("prelevementsSociaux"))) };
}
/** Épargne salariale (PEE, PERCO) : pas d'impôt, les prélèvements sociaux sur le gain. */
export function sortieSalariale({ retrait, valeur, verse }) { const gain = gainDuRetrait(retrait, valeur, verse); return { gain, impot: 0, sociaux: Math.round(pc(gain, T("prelevementsSociaux"))) }; }
/** Titres et cryptos : le taux unique sur le gain net. */
export const surGain = (gain) => Math.round(pc(Math.max(0, gain), T("pfu")));
