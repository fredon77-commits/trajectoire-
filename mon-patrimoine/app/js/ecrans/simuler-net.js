// « Brut, impôt, net » sous chaque simulation : la personne dit où est l'argent, le site applique la règle d'aujourd'hui. Le calcul est dans calculs/net-futur.js. Montants en euros, comme les simulateurs.
import { E, maj, auj } from "../etat.js";
import { ENVELOPPES, melange, seule, ageDe, sortir, regleDite } from "../calculs/net-futur.js";
import { contexte } from "../calculs/net.js";
import { positions } from "../calculs/performance.js";
import { foyers } from "../calculs/profil.js";
import { trancheEstimee } from "../calculs/revenus-impot.js";
import { instantane } from "../services/cours.js";
import { PRUDENCE } from "../contenu/fiches-fiscales.js";
import { ico, euros, agir, bouton, mention, vibrer, data } from "../ui.js";

const DORT = new Set(["compte-courant", "especes", "neobanque", "especes-titres"]), c = (x) => Math.round(x * 100);
/** Le patrimoine placé d'aujourd'hui, rangé par règle d'impôt. */
function ici() {
  const P = positions(E, { qui: "tous", vue: "biens", cours: instantane() }), C = contexte(E, { jour: auj(), positions: P }), q = E.personnes?.[0]?.id; return { C, M: melange(C, P.filter((p) => p.c.financier && !p.c.dette && !DORT.has(p.c.id))), couple: foyers(E)[0]?.couple || false, tranche: trancheEstimee(E, q, +auj().slice(0, 4))?.tranche ?? null };
}
/** De quoi compter l'impôt d'une simulation. mien : le capital de départ est celui du patrimoine. capital : en euros. apports : ce qui est versé avant le départ des retraits, pour garder les bonnes proportions.
 * -> { env, mise, impot({ retrait, valeur, verse, mois }), regle(mois), manque, sans } */
export function taxeur({ mien = false, capital = 0, apports = 0 } = {}) {
  const X = ici(), M = X.M, voulue = E.vus.simEnv, env = voulue === "moi" && !M ? "titres" : ENVELOPPES.some((e) => e.id === voulue) ? voulue : mien && M ? "moi" : "titres", age = env === "moi" ? null : mien ? ageDe(X.C, env) : null;
  const parts = env === "moi" ? (mien ? M.parts : M.parts.map((p) => ({ ...p, c: p.v }))) : seule(env, age ?? 0), mise = mien && M ? Math.min(capital, (capital * M.mise) / M.valeur) : capital, part = mise + apports > 0 ? mise / (mise + apports) : 1, manque = new Set();
  const impot = ({ retrait, valeur, verse, mois = 0 }) => { const r = sortir(parts, { retrait: c(retrait), valeur: c(valeur), mise: c(verse * part), apports: c(verse * (1 - part)), ans: Math.floor(mois / 12) }, X); for (const m of r.manque) manque.add(m); return r.impot / 100; };
  return { env, mise, impot, manque, deja: mise < capital - 1 && env !== "libre", place: !!M, sans: mien ? M?.sans || 0 : 0, regle: (mois) => regleDite(env, (age ?? 0) + Math.floor(mois / 12), X.tranche), neuf: ["pea", "assurance"].includes(env) && age === null };
}
const choix = (env, place) => `<div class="puces" role="radiogroup" aria-label="Où est cet argent ?">${ENVELOPPES.filter((e) => e.id !== "moi" || place).map((e) => `<button type="button" class="puce ${e.id === env ? "on" : ""}" role="radio" aria-checked="${e.id === env}"${data({ a: "sim-env", v: e.id })}>${e.nom}</button>`).join("")}</div>`;
/** La carte. T : le taxeur, après le calcul. titre : quand sort l'argent. par : « par mois »… */
export function carteBrutNet(T, { titre, brut, impot, mois = 0, plus = "" }) {
  const manque = T.manque.has("tranche"), net = brut - impot, vu = Math.round(brut) - Math.round(net); // les trois montants affichés s’additionnent
  return `<div class="carte sim-net" data-k="sim-net"><p class="sim-nom">${titre}</p><div class="fi-res"><span><small>Brut</small><b>${euros(brut)}</b></span><span><small>Impôt estimé</small><b>${manque ? "à compléter" : vu >= 1 ? `−\u00a0${euros(vu)}` : euros(0)}</b></span><span class="fort"><small>Net estimé</small><b>${manque ? "à compléter" : euros(net)}</b></span></div>${plus && !manque ? `<p>${plus}</p>` : ""}
  <p class="sim-ou">Où est cet argent ?</p>${choix(T.env, T.place)}<p class="aide">${ico("info", 16)} <span>${T.regle(mois)}${T.neuf ? " Je compte un contrat ouvert aujourd’hui." : ""}${T.deja ? " L’impôt compte aussi les gains déjà faits avant aujourd’hui." : ""}${T.sans ? ` Le prix payé manque pour ${T.sans > 1 ? `${T.sans} lignes` : "une ligne"} : leur gain d’aujourd’hui n’est pas compté.` : ""}</span></p>${manque ? bouton("Trouver ma tranche", "impots", { cl: "creux", icone: "landmark" }) : ""}${mention(`${PRUDENCE} D’ici là, les règles peuvent changer.`)}</div>`;
}
agir({ "sim-env": (d) => { if (!ENVELOPPES.some((e) => e.id === d.v)) return; maj(() => { E.vus.simEnv = d.v; }); vibrer(6); } });
