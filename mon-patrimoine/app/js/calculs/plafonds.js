// Plafonds de versement : un livret s'arrête à son plafond, seuls les intérêts le font dépasser. Un PEA plafonne ce qu'on verse, pas ce qu'il vaut.
// Montants en centimes. Les chiffres viennent de contenu/taux.js, jamais d'ici.
import { PLACEMENTS, FISCAL } from "../contenu/taux.js";
import { classeDe } from "./mouvements.js";

const TAUX = Object.fromEntries(PLACEMENTS.map((p) => [p.id, p])), VERSE = { pea: FISCAL.peaPlafond?.valeur, "pea-pme": FISCAL.peaPmePlafondTotal?.valeur };
/** Le plafond d'une famille : { max, sur: "solde" | "versements" }, ou null quand il n'y en a pas. */
export function plafondDeClasse(classe) {
  const t = TAUX[classeDe({ classe }).taux]?.plafond, v = VERSE[classe]; return t ? { max: t * 100, sur: "solde" } : v ? { max: v * 100, sur: "versements" } : null;
}
/** Une ligne et son plafond. Un livret est unique par personne : ce que ses autres lignes du même livret contiennent compte aussi.
 *  { max, sur, nom, dedans, place } ; place = ce qu'on peut encore y mettre. */
export function plafondDe(a, actifs = [], premier = "") {
  const p = plafondDeClasse(a.classe); if (!p) return null; const qui = (x) => x.qui || premier || "", v = (x) => (p.sur === "solde" ? x.valeur : x.cout) || 0;
  const autres = actifs.filter((x) => x.id !== a.id && x.classe === a.classe && qui(x) === qui(a)).reduce((s, x) => s + v(x), 0), max = Math.max(0, p.max - autres), dedans = v(a);
  return { max, sur: p.sur, legal: p.max, autres, nom: classeDe(a).nom.replace(/ \(.*/, ""), dedans, place: Math.max(0, max - dedans) };
}
