// « Mes charges fixes : loyer 600, box 25, tenue de compte 2 », dite d'un trait ou collée ligne par ligne : une liste nette, où chaque élément a son nom et sa somme.
// Chaque élément se lit seul : « garantie décès » ou « accidents de la vie » y sont des charges, pas des sujets de conversation. Un seul élément pas net, et la phrase entière suit le chemin habituel.
import { nu } from "./mots.js";
import { montants } from "./nombres.js";
import { comprendre } from "./comprendre.js";

const TETE = /^(?:(?:alors|donc|bon|ok|voici|voila|ajoute|ajoutes|mets|mettre|note|notes|rentre|remplis|enregistre|inscris|c est|moi|toutes|tous|la liste de|liste de|liste des|les?|la|mes|nos|toi|tu peux|peux tu) )*(?:(charges?(?: fixes?)?(?: mensuelles?)?|abonnements?|factures?|prelevements?)|(depenses? (?:prevues?|attendues?|a venir))|(revenus?|rentrees?(?: d argent)?))(?: (?:du mois|de ce mois|du mois prochain|par mois|mensuels?|mensuelles?|fixes?|de \w+))?$/;
const ELEMENT = /^\s*(?:[-–—•*·]\s*|\d{1,2}[.)]\s+)?(\p{L}[^\d,;:=€?!]*?)\s*(?:[:=]\s*)?(\d[\d\s\u00a0\u202f]*(?:[.,]\d{1,2})?)\s*(?:€|eur|euros?)?\s*(\d{2}(?!\d))?\s*(?:(?:\/|par)\s*mois)?\s*(le\s+\d{1,2}(?:er)?(?:\s+du\s+mois)?)?\s*((?:sur|depuis)\s+(?:le|mon|la|notre)?\s*[^\d,;]{2,40})?\s*[.,;]?\s*$/iu;
const ENTETE = { charges: "Mes charges fixes", depenses: "Mes dépenses prévues", revenus: "Mes revenus" }, bouts = (t) => t.split(/\n+|;|,(?!\d)|(?<=\d),(?=\d{3,})/).map((x) => x.trim()).filter(Boolean);
/** Des lignes collées, chacune avec sa somme : un retour à la ligne sépare toujours. « Crèche 140⏎Assurance chat 18 » ne se lit jamais « 140 Assurance chat ». */
export function aPlat(phrase) {
  const L = String(phrase ?? "").split(/\r?\n+/).map((x) => x.trim()).filter(Boolean); if (L.length < 2 || L.filter((x) => montants(x).length).length < 2) return phrase;
  const tete = !montants(L[0]).length && L.length > 2 ? `${L.shift().replace(/\s*[:.]\s*$/, "")} : ` : ""; return tete + L.map((x) => x.replace(/^[-–—•*·]\s*/, "").replace(/[,;.]\s*$/, "")).join(", ");
}
/** Rend les lignes à noter, ou null si ce n'est pas une liste nette d'au moins trois éléments annoncée par « mes charges », « mes dépenses prévues » ou « mes revenus ». */
export function enListe(phrase, E) {
  const [, tete, suite] = /^([^:\d\n]{4,70}?)\s*:\s*([^]+)$/.exec(String(phrase ?? "").trim()) || []; if (!tete) return null; const m = TETE.exec(nu(tete)); if (!m) return null;
  const liste = m[1] ? "charges" : m[2] ? "depenses" : "revenus", L = bouts(suite.replace(/\s+et\s+(?=\p{L}[^,;]*\d[^,;]*$)/iu, ", ")).map((x) => ELEMENT.exec(x)); if (L.length < 3 || L.some((x) => !x || x[1].trim().split(/\s+/).length > 7)) return null;
  const actions = L.map(([tout, nom, , , le, sur]) => {
    const M = montants(tout.replace(/\sle\s+\d{1,2}.*$/i, "")); if (M.length !== 1) return null; const r = comprendre(`${ENTETE[liste]} : ${nom.trim()} ${(M[0].centimes / 100).toFixed(2).replace(".", ",")} euros${le ? ` ${le}` : ""}${sur ? ` ${sur}` : ""}`, { E }), a = r.actions.length === 1 && r.actions[0].nom === "ligne-mettre" && !r.reste ? r.actions[0].args : null;
    const lue = a?.liste === liste && a.montant === M[0].centimes ? a : null, { compte, icone } = lue || {}, j = +(/\d+/.exec(le || "")?.[0] || 0), jour = lue?.jour || (j > 0 && j < 32 ? j : 0); return { nom: "ligne-mettre", args: { liste, nom: lue?.nom || nom.trim().replace(/^\p{L}/u, (x) => x.toUpperCase()), ...(lue?.id && { id: lue.id }), montant: M[0].centimes, ...(jour && { jour }), ...(compte && { compte }), ...(icone && { icone }) } };
  });
  return actions.every(Boolean) ? actions : null;
}
