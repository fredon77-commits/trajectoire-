// Pendant qu'une question de Pépite attend : ce qui est une réponse, et ce qui n'en est pas une.
// Une autre question, une autre demande avec sa somme : la réponse vient d'abord, la question en attente revient ensuite. Rien n'est écrit ici.
import { montants, reperer } from "./nombres.js";
import { nu, proche, reconnaitre, serrer } from "./mots.js";
import { ACTIONS, aConfirmer, trouverComptes, trouverLignes } from "./actions.js";
import { lireCorrection, surCarte } from "./corriger.js";
import { lisible } from "./sms.js";

const DEVANT = "(?:(?:et|mais|euh|alors|dis|au fait|bon|sinon|pepite|attends|ah|oh|hey|ok) )*";
const QUESTION = new RegExp(`^${DEVANT}(?:(?:dis|dit|redis|rappelle) moi )?(?:combien|cb|cmb|conbien|comment|pourquoi|pourkoi|pk|quand|quel(?:s|le|les)?|qu est ce|c est quoi|c quoi|c koi|est ce qu\\w*|puis je|je peux (?!pas\\b)\\w+|on peut|il me reste|il reste|j ai (?:combien|cb|cmb)|je gagne (?:combien|cb)|ou (?:est|sont|en est)|c est normal|que (?:veut|faire|se)|qui (?:est|a))\\b`), DEDANS = /\b(?:combien|cmb|pourquoi|c est quoi)\b/;
const plat = (s) => nu(s).replace(/\bcest\b/g, "c est");
/** Elle pose une question au lieu de répondre : « combien de charges en tout ? », « et sur le pro ? ». */
export function interroge(phrase, q) {
  const s = plat(phrase), n = s.split(" ").length; if (!s || (q?.choix || []).some((c) => nu(c.texte) === s)) return false; if (/\bje (?:ne )?sais (?:pas|plus)\b/.test(s)) return false;
  return QUESTION.test(s) || (n > 3 && DEDANS.test(s)) || (/\?\s*$/.test(phrase) && /^et\b/.test(s) && !montants(phrase).length);
}
const COMPTE = new Set(["compte", "de", "vers", "argent"]), CREUX = /^(?:x?m?\d+x?|et|puis|aussi|plus|sur|dans|par|pour|avec|depuis|le|la|les|l|un|une|du|de|des|d|mon|ma|mes|compte|comptes|courant|joint|perso|pro|euros?|euro|e|c|est|ca|part|parts|il|elle|en|au|aux|a|oui|non|plutot|fait|mois|tous|tout|toutes|deux|trois|prelevement|carte|banque)$/;
/** « Et l'urssaf 410 sur le compte pro », quand on demande un compte : une somme et un autre nom, donc une autre demande. */
export function nouvelle(phrase, p, E) {
  const q = p.question, M = montants(phrase); if (!COMPTE.has(q.champ) || !M.length) return false; const ici = nu(p.actions[q.i]?.args?.nom || ""), C = E.mois[E.courant]?.comptes || [];
  let reste = phrase; for (const m of M) reste = reste.replace(m.texte, " "); const L = nu(reste).split(" ").filter((w) => w.length > 2 && !CREUX.test(w) && !C.some((c) => nu(c.nom).split(" ").includes(w))); if (!L.length) return false;
  const nom = L.join(" "); return !(ici && (ici.includes(nom) || nom.includes(ici) || nu(reconnaitre(nom)?.nom || "") === ici));
}
/** « Tout sur le perso », « les 3 sur le pro » : le compte vaut pour toutes les lignes du plan. Rend les actions, ou null. */
export function memeCompte(phrase, p, E) {
  const q = p.question, s = nu(phrase); if (q.champ !== "compte" || p.actions.length < 2 || montants(phrase.replace(/\b(?:les|ces)\s+(?:\d|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)\b/gi, " ")).length || !/\b(?:tout|tous|toutes|les (?:\d+|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)|pareil pour (?:tout|le reste|les autres)|le reste|les autres)\b/.test(s)) return null;
  const dit = s.replace(/\b(?:tout|tous|toutes|les (?:\d+|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)|pareil|pour|le reste|les autres)\b/g, " "), C = trouverComptes(dit, E.mois[E.courant], E).filter((c) => q.choix.some((x) => Object.values(x.args || x.suite?.[q.i]?.args || {}).includes(c.id))); if (C.length !== 1) return null;
  return p.actions.map((a) => (/^(?:ligne-mettre|depense-noter)$/.test(a.nom) && !a.args.compte ? { ...a, args: { ...a.args, compte: C[0].id } } : a));
}
/** « Adobe 26 et assurance pro 38, les deux sur le pro » : le compte se dit une fois pour toutes les lignes. Rend la phrase sans « les deux », ou null. */
export function pourTous(phrase) {
  const x = /^(.*\d.*?)[\s,;.]+(?:et\s+)?(?:(?:le\s+)?tout|(?:toute?s\s+|tous\s+)?les\s+(?:\d|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)|tous|toutes)\s+((?:sur|depuis)\s+(?:(?:le|la|mon|ma|notre)\s+)?(?:compte\s+)?[\p{L}\d]+(?:\s+[\p{L}\d]+)?)[\s.!]*$/iu.exec(phrase); return x && montants(x[1]).length > 1 ? `${x[1]}, ${x[2]}` : null;
}
const LETTRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20, trente: 30, dizaine: 10, quinzaine: 15, vingtaine: 20, trentaine: 30 };
/** « 10 ans », « dans dix ans », « 7 % » : la durée ou le rendement qu'on vient de lui demander. Rend les champs, ou null. */
export function duree(phrase, champ) {
  const s = nu(phrase), R = reperer(phrase), seul = /^(?:(?:sur|dans|pendant|pour|disons|environ|je dirais|a peu pres|genre|plutot|euh|oui|a|avec|de|en|vers|une) )*(\d{1,2}|[a-z]+)(?: (?:d|ans?|annees?|pour cent|par an|environ|a peu pres))*$/.exec(s), n = seul && (LETTRES[seul[1]] ?? (/^\d+$/.test(seul[1]) ? +seul[1] : null));
  if (champ === "annees") { const d = R.find((x) => x.type === "duree"), v = d && s.split(" ").length < 7 ? (/^mois$/.test(d.unite) ? d.valeur / 12 : /^an/.test(d.unite) ? d.valeur : null) : n; const t = R.find((x) => x.type === "taux"); return v >= 1 && v <= 50 ? { annees: v, ...(t?.valeur >= 0 && t.valeur <= 30 ? { taux: t.valeur } : {}) } : null; }
  if (champ === "taux") { const t = R.find((x) => x.type === "taux"), v = t && s.split(" ").length < 8 ? t.valeur : /^(?:\D*\s)?\d{1,2}[.,]\d{1,2}\s*$/.test(phrase) ? +phrase.match(/\d+[.,]\d+/)[0].replace(",", ".") : n; return v >= 0 && v !== null && v <= 30 ? { taux: v } : null; }
  return null;
}
/** « Dans enfants », « loisirs », « c'est pour le chien », à « je les range où ? » : le nom d'un poste du mois, même s'il n'a pas de bouton. Rend les champs, ou null. */
export function range(phrase, E) {
  const s = nu(phrase).replace(/^(?:(?:oui|ben|bah|euh|non|plutot|mets?|range|mettre|c est|ca va|note|le|la|les|ca|dans|en|sur|pour|au|aux|a|chez|poste|du|de|mon|ma|mes|l|d) )+(?=.)/, "").replace(/ (?:stp|merci|alors)$/, ""), L = (E.mois[E.courant]?.depenses || []).filter((d) => !d.fin), n = (d) => nu(d.nom), seul = (T) => (T.length === 1 ? { poste: T[0].id, demander: null } : null); if (!s || montants(phrase).length || s.split(" ").length > 4) return null;
  return seul(L.filter((d) => n(d) === s)) || seul(L.filter((d) => serrer(n(d)) === serrer(s) || `${n(d)}s` === s || n(d) === `${s}s`)) || seul(L.filter((d) => s.length > 3 && proche(s, n(d)))) || seul(trouverLignes(s, { charges: [], revenus: [], depenses: L }, ["depenses"]).filter((y) => y.sur).map((y) => y.x));
}
const TENIR = "(?:(?:on|je|j|tu) (?:l |la |le |les )?(?:garde|gardes|laisse|laisses)|garde[sz]?|laisse[sz]?|remet(?:s|tez)?|touche[sz]? pas(?: a)?|(?:ne )?(?:l |la |le |les )?(?:supprime|enleve|efface|annule|retire)[sz]? (?:pas|rien)|pas celle la|pas celui la)";
const GARDE = new RegExp(`^(?:(?:non|nan|nn|si|en fait|finalement|mais|euh|bon|ah|oups|attends) )*${TENIR}(?: (?:le|la|les|l|ca|tout|tel quel|quand meme|finalement|alors|merci|en fait|du coup|stp|comme ca))*$`);
/** « On garde », « non, remettez-la », « ne la supprime pas », quand Pépite propose de supprimer : elle ne supprime rien. */
export const garde = (phrase) => GARDE.test(nu(montants(phrase).reduce((t, m) => t.replace(m.texte, " "), phrase)).replace(/\b(?:s il (?:te|vous) plait|svp)\b/g, " ").replace(/\s+/g, " ").trim());
const REFUS = /^(?:(?:non|nan|nn|nope|finalement|en fait|mais|euh|bon|ah|oups|stop|pardon) )*(?:laisse[zrs]?(?: (?:tomber|ca|faire|moi))*|(?:(?:ce n )?est pas|c est pas|c pas|pas) (?:du tout )?(?:ca|bon|ce que (?:je (?:veux|voulais|voulai|demande|dis|disais)|j ai (?:dit|demande|ecrit)))|(?:je (?:n )?|j )ai (?:pas|jamais) dit ca|je (?:ne )?(?:veux|voulais) pas(?: ca)?|n importe quoi|(?:tu|vous) (?:n )?(?:as|avez|a) (?:rien|pas|mal) compris|(?:tu te trompes?|vous vous trompez))(?: (?:non|du tout|stp|svp|merci|pepite|que je (?:veux|voulais)))*$/;
/** « Nn c pa sa », « laisse », « j'ai pas dit ça » : ce qui attend est refusé, et ne revient pas. */
export const refus = (phrase) => !montants(phrase).length && REFUS.test(nu(lisible(phrase)));
/** Ce qu'elle écrit devant une carte : le texte même d'un bouton vaut le bouton. « supprime » et « on garde », devant une suppression. */
export function carte(phrase, P) {
  const noms = new Set(nu([P?.titre, ...(P?.lignes || []).map((l) => l.nom)].filter(Boolean).join(" ")).split(" ").filter((w) => w.length > 2 && !/^(?:supprimer|enlever|garder?|les|une)$/.test(w))); if (P?.danger && /\bgard\w*/i.test(phrase)) phrase = nu(phrase).split(" ").filter((w) => !noms.has(w)).join(" ").replace(/\b(?:le|la|les|mon|ma|mes)$/, "").trim(); // « on garde Macdo »
  const s = nu(phrase).replace(/ (?:stp|svp|s il (?:te|vous) plait|merci)$/, ""); if (!P || !s) return null; if (s === nu(P.oui)) return "oui"; if (refus(phrase)) return "non"; return !P.danger ? null : /^(?:oui )?(?:supprime|efface|enleve|vire|retire)[rsz]?(?: (?:le|la|les|ca))?$/.test(s) ? "oui" : garde(phrase) ? "non" : null;
}
const TOUT_DE_SUITE = new Set(["ligne-passee", "lignes-passees", "depense-noter", "depense-corriger", "solde", "epargne-noter", "virement-noter"]);
// « Prime de 52 euros le 28 », « j’ai repris 40 euros sur mon livret » : de l’argent qui rentre une fois, noté tout de suite lui aussi.
/** Une demande claire, dite pendant qu'une question attend : elle est notée tout de suite, elle ne se perd pas en route. Tout ce qui se relit d'habitude attend son oui. */
export const claire = (r, mefie = false) => !mefie && !r.reste && r.sur >= 0.75 && r.actions.every((a) => ACTIONS[a.nom]?.risque === "simple" && (TOUT_DE_SUITE.has(a.nom) || (a.nom === "ligne-mettre" && a.args.montant > 0 && (a.args.liste || reconnaitre(a.args.nom || "")?.liste) === "revenus"))) && r.actions.every((a) => ACTIONS[a.nom].preparer(a.args || {}).ok) && !aConfirmer(r.actions);
/** Combien de fois Pépite a redit sa question sans être suivie : la même question ne se pose jamais plus de deux fois (au-delà de 2, chat.js la laisse). */
export const lasse = (avant, r, perdue) => (avant || 0) + (perdue || r.reponse?.contact ? 2 : r.reponse ? 1.5 : 0.25);
/** « Loyer, ça part de quel compte ? », puis « non, 790 », « le loyer c'est 790 », « non, 65 » (l'électricité à 64) : la somme change, la question reste. Rend les actions, ou null. */
export function sommeCorrigee(p, phrase, E) {
  const M = montants(phrase), i = p.question.i, x = lireCorrection(phrase); if (M.length !== 1 && !(x?.ancien ?? null)) return null; if (!x || x.nom || x.ancien) return surCarte(p.actions, x ? phrase : `non ${phrase}`, E); if (!x.montant || x.prix || !(p.actions[i]?.args.montant > 0)) return null;
  const loin = (a) => (a.args.montant > 0 ? Math.abs(Math.log(a.args.montant / x.montant)) : Infinity), L = p.actions.map(loin), k = L.indexOf(Math.min(...L)), vise = L[k] < 0.25 && L[i] > 0.7 ? k : i; return p.actions.map((a, n) => (n === vise ? { ...a, args: { ...a.args, montant: x.montant } } : a));
}
