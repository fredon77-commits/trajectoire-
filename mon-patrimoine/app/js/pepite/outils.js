// « Revenu passif », « ouvre la projection », « simule un retrait de 500 € par mois sur 50 000 € » : les outils de l'écran « Simuler », appelés par leur nom ou par celui qu'on leur donne d'habitude.
// outil(phrase) -> { actions } | null. Elle ouvre l'écran avec les chiffres dits, sans rien promettre : l'hypothèse se lit à côté du résultat.
import { nu } from "./mots.js"; import { montants } from "./nombres.js";

const EXPLIQUE = /\b(?:c est quoi|ca veut dire|veut dire|signifie|definition|pourquoi|difference|a quoi|explique\w*|comment|faut il|dois je|doit on|quel\w*|risque\w*|conseill\w*)\b/, ECRIT = /^(?:(?:pepite|stp|tu peux|peux tu|je veux|j aimerais) )*(?:ajout\w*|rajout\w*|not\w*|met\w*|enregistr\w*|supprim\w*|enlev\w*|chang\w*|j ai|recu|touche\w*)\b|\b(?:mon|mes|ce mois)\b.*\brevenus? passifs?\b/;
const SIM = "\\b(?:simul\\w*|calcul\\w*|ouvre\\w*|ouvrir|montre\\w*|affiche\\w*|voir|lance\\w*|outil)\\b", R = (...x) => new RegExp(x.join(""));
const OUTILS = [
  ["chaine", /\b(?:enchain\w*|combin\w*)\b.*\bsimulations?\b|\bscenarios?\b.*\b(?:etapes?|suite)\b/],
  ["retrait", /\bsimul\w*\b.*\bretraits?\b|^(?:ouvre|montre|affiche|voir) (?:l outil |les )?retraits?$/],
  ["revenu", /\brevenus? passifs?\b|\b(?:me|se) verser (?:un (?:revenu|salaire)|une rente)\b|\bsimul\w*\b.*\brente\b/],
  ["equilibre", /^(?:(?:ouvre|montre|affiche|voir|tu peux|aide moi a|je veux) )*(?:repart\w*|partag\w*|ventil\w*) (?:mon |mes |un |le |ce )?(?:prochain )?versements?\b/],
  ["credit", /\bsimulateurs?\b.*\b(?:credits?|prets?|emprunts?|emprunter)\b/],
  ["objectif", /\bsimulateurs?\b.*\bobjectifs?\b/],
  ["bouclier", /\bsimulateurs?\b.*\b(?:bouclier|recupere)\b/],
  ["projection", R("^(?:la |ma |une |une petite )?projections?$|", SIM, ".*\\bprojections?\\b")],
];
export function outil(phrase) {
  const s = nu(phrase); if (s.split(" ").length > 18 || EXPLIQUE.test(s) || ECRIT.test(s)) return null; const o = OUTILS.find(([, r]) => r.test(s))?.[0]; if (!o) return null;
  const M = montants(phrase).filter((x) => x.centimes > 0); if (!M.length) return /\d/.test(s) ? null : { actions: [{ nom: "aller", args: { ecran: `sim-${o}` } }] };
  if (!["revenu", "retrait"].includes(o) || M.length > 2) return null; const mois = M.length === 2 ? (M[0].centimes < M[1].centimes ? M[0] : M[1]) : /\b(?:par|chaque|tous les) mois\b|\bmensuel\w*\b/.test(s) ? M[0] : null, tout = M.find((x) => x !== mois);
  return { actions: [{ nom: "simuler", args: { outil: o, ...(tout && { capital: tout.centimes }), ...(mois && { retrait: mois.centimes }) } }] };
}
