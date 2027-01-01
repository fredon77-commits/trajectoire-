// La case 2OP : les dividendes, les intérêts et les gains du foyer comptés avec sa tranche, au lieu du taux fixe. Le site retient ce que la personne dit avoir demandé, il ne conseille ni l'un ni l'autre.
// E.fiscal.op2 = { "2025": true } : sa réponse, à partir des revenus de cette année-là. Elle vaut pour les années suivantes tant qu'une autre ne la remplace pas : en ligne, la case revient déjà cochée.
import { foyerFiscal, profilDe } from "./profil.js";
import { impotRevenu } from "./impot-revenu.js";
import { gensPour, revenusDe } from "./revenus-impot.js";
import { FISCAL } from "../contenu/taux.js";

const T = (k) => FISCAL[k].valeur, dites = (E) => (E.fiscal?.op2 && typeof E.fiscal.op2 === "object" ? E.fiscal.op2 : {});
/** true : avec sa tranche. false : au taux fixe. null : elle ne l'a pas dit. */
export function opDite(E, annee) { const O = dites(E), k = Object.keys(O).filter((a) => +a <= annee).sort().at(-1); return k === undefined ? null : O[k] === true; }
/** Pour cette année et les suivantes. */
export function noterOp(E, annee, oui) { E.fiscal = { ...(E.fiscal && typeof E.fiscal === "object" ? E.fiscal : {}), op2: { ...Object.fromEntries(Object.entries(dites(E)).filter(([a]) => +a < annee)), [annee]: !!oui } }; }
/** Les mêmes dividendes, intérêts et gains, au taux fixe puis au barème, avec le calcul complet du foyer. En euros. Le site montre les deux, sans choisir. */
export function deuxFacons(b, autres, { dividendes = 0, interets = 0, gains = 0 }, taux = T("pfu")) {
  const sociaux = ((dividendes + interets) * (taux - T("impotForfaitaire")) + gains * T("prelevementsSociaux")) / 100, base = Math.max(0, dividendes * (1 - T("abattementDividendes") / 100) + interets + gains - (dividendes + interets) * 0.068);
  const sans = impotRevenu({ ...b, autres }).impot, avec = impotRevenu({ ...b, autres: autres + base }).impot; return { fixe: Math.round(((dividendes + interets + gains) * T("impotForfaitaire")) / 100 + sociaux), bareme: Math.round(avec - sans + sociaux) };
}
/** L'impôt d'un gain sur des titres, en centimes, quand ce foyer a demandé sa tranche et que ses revenus sont connus. Sinon null : c'est le taux fixe. */
export function auBareme(E, f, annee) {
  if (!f || !opDite(E, annee)) return null; const R = revenusDe(E, f, annee); if (!R.connu) return null;
  const b = { annee, foyer: foyerFiscal(E, f, annee), gens: gensPour(profilDe(E, annee), R.gens) }; return (gain) => deuxFacons(b, 0, { gains: Math.max(0, gain) / 100 }).bareme * 100;
}
