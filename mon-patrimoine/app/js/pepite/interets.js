// Trois calculs qui se posent sans verbe : « 2+2 », « 1000 euros à 3 % pendant 10 ans », « mensualité pour 150000 sur 20 ans ».
// interets(phrase, simulateur) -> { texte }, { id }, { actions } ou null. Rien n'est jamais noté.
import { sans } from "./nombres.js";
import { calcul, chiffrer } from "./calculs.js";
import { credit } from "../calculs/simulations.js";
import { eur as ecrire, pluriel } from "../ui.js";

const eur = (x) => ecrire(Math.round(x * 100), { clair: true }), lit = (x) => parseFloat(x.replace(/ /g, "").replace(",", ".")), pct = (x) => `${x.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;
const N = "(\\d{1,3}(?: \\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?)", TAUX = new RegExp(`${N} ?%`), DUREE = /(\d{1,3}) ?(ans?|annees?|mois)\b/;
const NUE = /^\s*(?:pepite\s*)?\(*\d+(?:[.,]\d+)?\)*(?:\s*(?:[+×x*÷]|\s[-−:/]\s|\s(?:plus|moins)\s)\s*\(*\d+(?:[.,]\d+)?\)*)+\s*=?\s*$/i;

const LETTRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20, "vingt cinq": 25, trente: 30, quarante: 40 }, EN_LETTRES = new RegExp(`\\b(${Object.keys(LETTRES).sort((a, b) => b.length - a.length).join("|")}) (?=ans?\\b|annees?\\b|mois\\b)`, "g");
/** Les trois nombres de la phrase : une somme, un taux, une durée. S'il en reste un autre, elle ne calcule pas. */
function lire(phrase) {
  let s = ` ${sans(phrase).replace(/pour ?cents?\b/g, "%").replace(/[\u00a0\u202f\s]+/g, " ")} `.replace(/(\d+(?:[.,]\d+)?) ?k(?:€|euros?|\b)/g, (_, n) => String(lit(n) * 1000)).replace(EN_LETTRES, (_, m) => `${LETTRES[m]} `); const t = TAUX.exec(s); if (t) s = s.replace(t[0], " "); const d = DUREE.exec(s); if (d) s = s.replace(d[0], " ");
  const M = [...s.matchAll(new RegExp(N, "g"))].map((x) => lit(x[1])); return { s, taux: t ? lit(t[1]) : null, mois: d ? +d[1] * (/mois/.test(d[2]) ? 1 : 12) : null, dit: d && pluriel(+d[1], /mois/.test(d[2]) ? "mois" : "an", /mois/.test(d[2]) ? "mois" : "ans"), somme: M.length === 1 ? M[0] : null };
}
const PRET = /\b(?:mensualites?|credits?|prets?|emprunt\w*|taeg)\b/, ORDRE = /^\s*(?:ajoute\w*|note\w*|mets?|rajoute\w*|j ?ai|je pa[iy]e|on pa[iy]e|ma mensualite|mes mensualites|supprim\w*|chang\w*|modifi\w*)\b|\bmensualites? (?:de|est|a) \d/;

// « 100-35 », « 50/2 » : collés, ce peut être une date ou un numéro. Deux nombres, et le premier trop grand pour un jour.
const COLLEE = /^\s*(\d{2,7})\s*[-−/:]\s*\d{1,7}\s*=?\s*$/, nue = (p) => NUE.test(p) || (+COLLEE.exec(p)?.[1] > 31 && !/^\s*(?:19|20)\d\d/.test(p));

// « 1 000 € de mensualité sur 25 ans, ça fait quel prêt ? » : la somme est la mensualité, pas le prêt.
const ENVERS = /\bquel(?:le)?s? (?:credit|pret|emprunt|montant|somme|capital)\b|\bcombien\b.{0,25}\bemprunter\b|\bemprunter (?:combien|quoi)\b/;

export function interets(phrase, simulateur = false) {
  if (nue(String(phrase))) return calcul(`combien font ${String(phrase).replace(/=\s*$/, "")}`);
  const x = lire(chiffrer(phrase)); if (!(x.somme > 0) || !(x.mois > 0) || x.mois > 600 || x.taux > 100) return null;
  if (/\bmensualites?\b/.test(x.s) && ENVERS.test(x.s)) return { id: "combien-emprunter" };
  if (ORDRE.test(x.s.trim().replace(/[’']/g, " "))) return null; const t = x.s.replace(/[’']/g, " ");
  if (PRET.test(t)) {
    if (/\bmensualites?\b/.test(t) && /\bmensualites? (?:maxi\w* )?\d|\d (?:€|euros?|e|balles)? ?(?:de|en) mensualites?\b/.test(t) && x.somme < 5000) return { id: "combien-emprunter" };
    if (!/\bmensualites?\b|\bcombien\b.*\b(?:par mois|rembours\w*)|\b(?:par mois|rembours\w*)\b.*\bcombien\b/.test(t) || x.somme < 500) return null;
    if (x.taux === null) return simulateur ? { actions: [{ nom: "simuler", args: { outil: "credit", montant: Math.round(x.somme * 100), annees: Math.max(1, Math.round(x.mois / 12)) } }] } : { texte: `Il me manque le taux : il est sur la proposition de ta banque. Écris-moi la phrase avec, par exemple « mensualité pour ${eur(x.somme)} sur ${x.dit} à 3 % », et je te donne le montant.` };
    const r = credit({ montant: x.somme, annees: x.mois / 12, taux: x.taux }); return { texte: `Pour ${eur(x.somme)} sur ${x.dit} à ${pct(x.taux)}, compte ${eur(r.mensualite)} par mois, hors assurance. En tout, les intérêts coûtent ${eur(r.interets)}.\n\nC’est un calcul, pas une offre : la banque ajoute l’assurance et ses frais.` };
  }
  // « si je place 1000 € à 3 %… » ouvre déjà le simulateur (comprendre.js) : ici, seulement la phrase sans verbe.
  if (x.taux === null || /\b(?:simul\w*|si (?:je|j|on)|je (?:place|mets|verse)|par mois|chaque mois|mensuel\w*|loyers?|tva|remise|reduction|solde|inflation|frais|km|kg|kw\w*|perd\w*|baisse\w*)\b/.test(t) || /[a-z]{3,}/.test(t.replace(/\b(?:euros?|balles|combien|rapport\w*|ca|fait|donne\w*|font|place\w*|investi\w*|mis|taux|interets?|pendant|sur|dans|durant|avec|par|calcul\w*|annuels?|annee|bout|composes?|deviennent|devient|quoi|pour|une|somme|compte|livret|apres|gagn\w*|je|les|des|cela|moi|capital|remuneres?)\b/g, " "))) return null;
  const f = x.somme * (1 + x.taux / 100) ** (x.mois / 12); return { texte: `À ${pct(x.taux)} par an, ${eur(x.somme)} deviennent ${eur(f)} en ${x.dit}, soit ${eur(f - x.somme)} d’intérêts.\n\nC’est un calcul, pas une promesse : les intérêts s’ajoutent chaque année, sans impôt ni frais. C’est pour un crédit ? Écris « mensualité pour ${eur(x.somme)} sur ${x.dit} à ${pct(x.taux)} ».` };
}
