// Le montant que montre le courtier, quand le compte relié donne un autre cours. Les jours où les bourses sont fermées, un compte relié peut changer de source : son cours bouge alors que personne n'achète ni ne vend.
// a.cale = { d : le jour où la personne a donné ce montant, vu : le cours que donnait le compte relié }. Tant qu'il est là, la lecture du compte relié n'écrase pas le prix.
import { classeDe, aParts, valoriser } from "./mouvements.js";
import { paques } from "./retractation.js";

// Les jours sans bourse à Paris : les fins de semaine, le 1er janvier, le Vendredi saint, le lundi de Pâques, le 1er mai, Noël et le 26 décembre.
const FERMES = ["01-01", "05-01", "12-25", "12-26"], deux = (n) => String(n).padStart(2, "0"), le = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`, jourDe = (s, n = 0) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) + n);
export function bourseOuverte(d) { const x = jourDe(d), p = paques(x.getFullYear()), a = (n) => le(new Date(p.getFullYear(), p.getMonth(), p.getDate() + n)); return x.getDay() % 6 !== 0 && !FERMES.includes(d.slice(5)) && d !== a(-2) && d !== a(1); }
/** Le prochain jour de bourse après celui-ci. */
export function reouverture(d) { for (let n = 1; n < 12; n++) { const j = le(jourDe(d, n)); if (bourseOuverte(j)) return j; } return d; }

const pareil = (a, b) => Math.abs(a - b) <= Math.abs(b) * 1e-5, cotee = (a) => classeDe(a).groupe !== "crypto"; // une crypto s'échange tous les jours
/** Une ligne en parts, suivie par un compte relié : son cours vient de lui. */
export const suivie = (a) => !!a?.lien && aParts(a) && a.quantite > 0 && !classeDe(a).dette;
/** La bourse de cette ligne est fermée ce jour-là. */
export const fermee = (a, jour) => cotee(a) && !bourseOuverte(jour);
/** y : la ligne a, avec le prix que la personne vient de donner. Si un compte relié en donne un autre, on le retient. */
export function retenir(a, y, jour) { const vu = a.cale?.vu ?? a.prix, { cale, ...b } = y; return suivie(a) && vu > 0 && y.prix > 0 && !pareil(y.prix, vu) ? { ...b, cale: { d: jour, vu } } : b; }
/** La personne donne le prix que montre son courtier. */
export const caler = (a, prix, jour) => retenir(a, { ...valoriser(a, prix, jour), bon: jour }, jour);
/** Le compte relié vient de donner ce cours : ce qui reste du montant du courtier. null : le compte relié reprend la main. */
export function tient(a, lu, jour) { const c = a.cale; return !c || !(c.vu > 0) ? null : lu === null || fermee(a, jour) || pareil(lu, c.vu) ? { ...c, vu: lu ?? c.vu } : null; }
/** Revenir au cours du compte relié. */
export const relacher = (a, jour) => { const { cale, ...b } = a; return cale?.vu > 0 ? valoriser(b, cale.vu, jour) : b; };
