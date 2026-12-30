// L'impôt d'une sortie dans une simulation : la même règle que « Ma fiscalité » (impot-contrat.js, impot-vente.js), mais sur un capital qui a grandi. Tout est en centimes, sauf mention.
//
// ENVELOPPES : où est l'argent. « moi » : réparti comme le patrimoine d'aujourd'hui.
// melange(C, L) -> les parts du patrimoine, par règle d'impôt : [{ r, v (part de la valeur), c (part de la mise), age (années déjà faites, null : inconnu) }], et la mise d'aujourd'hui.
// sortir(parts, { retrait, valeur, mise, apports, ans }, { couple, tranche }) -> { impot, gain, manque }. mise : ce qui avait été payé au départ. apports : ce qui a été versé depuis. ans : les années depuis le départ.
import { regimeDe } from "./net.js";
import { anneesPleines, venteMetal, venteImmo } from "./impot-vente.js";
import { retraitPea, rachatsAssurance, abattementAssurance, sortiePer, sortieSalariale, gainDuRetrait, surGain } from "./impot-contrat.js";
import { SEUIL } from "./fiscal-crypto.js";
import { FISCAL } from "../contenu/taux.js";
import { somme } from "./budget.js";

export const ENVELOPPES = [
  { id: "moi", nom: "Comme aujourd’hui" }, { id: "libre", nom: "Livret A, LEP" }, { id: "pea", nom: "PEA" }, { id: "assurance", nom: "Assurance vie" }, { id: "titres", nom: "Compte-titres" }, { id: "crypto", nom: "Crypto" }, { id: "per", nom: "PER" },
];
const REGLE = {
  moi: () => "Chaque part de ton patrimoine garde sa règle d’impôt.", libre: () => "Pas d’impôt sur un livret réglementé.",
  pea: (a) => (a >= 5 ? "PEA de plus de 5 ans : 18,6 % sur les gains." : "PEA de moins de 5 ans : 31,4 % sur les gains, et le plan se ferme."),
  assurance: (a) => (a >= 8 ? "Contrat de plus de 8 ans : 17,2 % sur les gains, puis 7,5 % sur ce qui dépasse l’abattement de l’année." : "Contrat de moins de 8 ans : 30 % sur les gains."),
  titres: () => "31,4 % sur les gains.", crypto: () => "31,4 % sur les gains, rien jusqu’à 305 € de ventes par an.", per: (a, t) => `À la sortie d’un PER, tout est compté : tes versements à ta tranche${t === null ? "" : ` de ${t} %`}, les gains à 31,4 %. En face, tes versements avaient pu baisser ton impôt à l’entrée.`,
};
/** La règle en une phrase. age : l'âge du contrat au moment de sortir. */
export const regleDite = (env, age = 0, tranche = null) => REGLE[env](age, tranche);

const CAP = { pea: () => FISCAL.peaDuree.valeur, assurance: () => 8 };
/** L'âge, aujourd'hui, du plus ancien contrat de ce genre. null : il n'y en a pas, ou sa date manque. */
export function ageDe(C, env) { const L = [...C.contrats.values()].filter((c) => (env === "pea" ? c.cle.startsWith("pea") : env === "assurance" ? c.cle.startsWith("assurance-vie") : false)).map((c) => c.ans ?? (c.mur ? CAP[env]() : null)).filter((x) => x !== null); return L.length ? Math.max(...L) : null; }
/** Le patrimoine placé, rangé par règle d'impôt. L : des positions. Un prix d'achat inconnu compte comme payé au prix d'aujourd'hui, et le nombre de ces lignes est rendu. */
export function melange(C, L) {
  const V = L.filter((p) => p.valeur > 0), valeur = somme(V, (p) => p.valeur), M = new Map(), cout = (p) => p.cout ?? p.valeur, sans = V.filter((p) => p.cout === null && !["libre", "compte", "residence", "usage"].includes(regimeDe(p))).length; if (!valeur) return null;
  for (const p of V) {
    const r = regimeDe(p), c = C.contrats.get(p.portefeuille), age = ["pea", "assurance"].includes(r) ? c?.ans ?? (c?.mur ? CAP[r]() : null) : ["parts", "metaux"].includes(r) ? anneesPleines(p.depuis, C.jour) : 0, k = `${r}|${["pea", "assurance"].includes(r) ? p.portefeuille : r === "parts" ? age : ""}`, x = M.get(k) || { r, v: 0, m: 0, age, cle: c?.cle || null };
    x.v += p.valeur; x.m += cout(p); M.set(k, x);
  }
  const mise = somme([...M.values()], (x) => (x.cle && C.contrats.get(x.cle)?.verse != null ? (x.m = C.contrats.get(x.cle).verse) : x.m)); return { mise, valeur, sans, parts: [...M.values()].map((x) => ({ r: x.r, age: x.age, v: x.v / valeur, c: mise ? x.m / mise : 0 })) };
}
/** Une seule enveloppe. */
export const seule = (env, age = 0) => [{ r: env, v: 1, c: 1, age }];

export function sortir(parts, { retrait, valeur, mise, apports = 0, ans = 0 }, { couple = false, tranche = null } = {}) {
  let impot = 0, gains = 0; const manque = new Set(), av = [], X = Math.min(retrait, valeur); if (!(X > 0) || !(valeur > 0)) return { impot: 0, gain: 0, manque: [] };
  for (const p of parts) {
    const V = valeur * p.v, R = X * p.v, verse = Math.max(0, mise * p.c + apports * p.v), g = gainDuRetrait(R, V, Math.min(verse, V)), age = (p.age ?? 0) + ans; gains += g; if (!(R > 0)) continue;
    if (["libre", "compte", "residence", "usage"].includes(p.r)) continue;
    if (p.r === "pea") { const x = retraitPea({ retrait: R, valeur: V, verse: Math.min(verse, V), mur: age >= CAP.pea() }); impot += x.ferme && R < V ? ((x.impot + x.sociaux) * R) / V : x.impot + x.sociaux; }
    else if (p.r === "assurance") av.push({ gain: g, euros: 0, mur: age >= CAP.assurance(), part75: Math.min(1, (FISCAL.assuranceVieApres8Ans.valeur.jusqua * 100) / Math.max(1, verse)) });
    else if (p.r === "per") { if (tranche === null) manque.add("tranche"); else { const x = sortiePer({ retrait: R, valeur: V, verse: Math.min(verse, V), tranche }); impot += x.impot + x.sociaux; } }
    else if (p.r === "salariale") impot += sortieSalariale({ retrait: R, valeur: V, verse: Math.min(verse, V) }).sociaux;
    else if (p.r === "crypto") impot += R <= SEUIL ? 0 : surGain(g);
    else if (p.r === "metaux") impot += venteMetal({ prix: R }).forfait;
    else if (p.r === "parts") impot += venteImmo({ prix: Math.round(R), achat: Math.round(R - g), ans: age, societe: true }).total;
    else if (p.r === "logement") impot += (g * FISCAL.assuranceVieAvant8Ans.valeur) / 100; else { impot += surGain(g); if (["inconnu", "sans-contrat"].includes(p.r)) manque.add("regle"); }
  }
  if (av.length) impot += somme(rachatsAssurance(av, abattementAssurance(couple)), (x) => x.impot + x.sociaux); return { impot: Math.round(impot), gain: Math.round(gains), manque: [...manque] };
}
/** Combien viser, avant impôt, pour garder cette somme après. sortie(brut) -> l'impôt. En euros. null : introuvable. */
export function viserNet(net, sortie) { let bas = net, haut = net * 4; if (haut - sortie(haut) < net) return null; for (let i = 0; i < 50; i++) { const x = (bas + haut) / 2; if (x - sortie(x) < net) bas = x; else haut = x; } return haut; }
