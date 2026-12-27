// Un écran de versements programmés (« plan d'investissement », « épargne programmée ») : le nom de chaque support, le montant de chaque achat, et son rythme.
// programme({ l, h, mots }, { jour }) -> { lignes: [{ nom, isin, montant (centimes, par achat), chaque, sur }], dit, etablissement, enveloppe } ou null.
//   pause : l'écran dit que ce versement est arrêté pour l'instant. passe : des achats déjà faits, pas un plan.
//   chaque : "semaine", "quinzaine", "mois", "jour", "rare" (tous les trois mois, tous les ans), ou null quand l'écran ne le dit pas. dit : l'écran parle bien de versements programmés.
// Rien n'est deviné : un montant douteux est rendu avec sur: false, une ligne sans montant n'est pas rendue.
import { sansAccents } from "./texte.js";
import { lignesVues, codeDans } from "./ecran.js";
import { contratDe } from "./contrat.js";

const plat = (s) => sansAccents(String(s ?? "")).toLowerCase().replace(/[’']/g, " ").replace(/\s+/g, " ").trim(), milieu = (t) => (t.y + t.y1) / 2;
const RYTHMES = [["quinzaine", /bi-?mensuel|2 ?(?:x|fois) (?:par|\/) ?mois|deux fois par mois|(?:tous les|toutes les) (?:15 jours|deux semaines|2 semaines)|quinzaine|every two weeks|bi-?weekly/], ["semaine", /hebdo|chaque semaine|toutes les semaines|par semaine|\/ ?sem|weekly|wochentlich/], ["rare", /trimest|semestr|annuel|chaque annee|par an\b|\/ ?an\b|tous les (?:[2-9]|1[0-2]|deux|trois|quatre|six) mois|quarterly|yearly/], ["mois", /mensuel|chaque mois|tous les mois|par mois|\/ ?mois|monthly|monatlich|\ble \d{1,2}(?:er)? du mois/], ["jour", /quotidien|chaque jour|tous les jours|par jour|\/ ?jour|daily|taglich/]];
/** Le rythme écrit dans un texte, ou null. */
export const rythmeDans = (s) => { const t = plat(s); return RYTHMES.find(([, r]) => r.test(t))?.[0] || null; };
/** Combien de fois par mois. Une semaine compte quatre fois : c'est ce que font les courtiers aux dates fixes, et la personne peut corriger. */
export const FOIS = { semaine: 4, quinzaine: 2, mois: 1 };
const PROGRAMME = /programm|\bplans?\b|\bdca\b|sparpl|savings? plan|automatique|recurren|prochaine? (?:execution|versement|achat|investissement|prelevement)|execution/, HORS = /^(?:total|sous-total|montant total|solde|disponible|especes|liquidites|valeur|par mois|chaque mois|frais|ajouter|creer|modifier|en pause)\b/;
const PAUSE = /en pause|suspendu|\bpaused?\b|desactive|inactif/, FAIT = /execute|effectue|realise|\bachete|completed/, VENIR = /prochaine?|a venir|\bnext\b/;
const EUROS = /(?:€|eur)\s*(\d[\d\s.,\u202f\u00a0]*)|(\d[\d\s.,\u202f\u00a0]*)\s*(?:€|eur\b)/i;
const centimes = (s) => { const n = String(s).replace(/[\s\u202f\u00a0]/g, "").replace(/[.,]$/, ""), d = /[.,](\d{1,2})$/.exec(n), e = (d ? n.slice(0, d.index) : n).replace(/[.,]/g, ""); return /^\d{1,7}$/.test(e) ? +e * 100 + (d ? +d[1].padEnd(2, "0") : 0) : null; };
const propre = (s) => s.replace(/^[^\p{L}\d(]+/u, "").replace(/[^\p{L}\d).%&+!]+$/u, "").replace(/\s+/g, " ").trim();

// La fiche d'un seul versement : son nom, un gros montant, sa fréquence plus bas.
function fiche(V) {
  const M = V.map((t) => ({ t, m: /^\W*(?:€|eur)?\s*[\d\s.,\u202f\u00a0]+(?:€|eur)?(?:\s*\/.*)?$/i.test(t.s) && EUROS.exec(t.s) })).filter((x) => x.m).sort((a, b) => b.t.h - a.t.h)[0], c = M && centimes(M.m[1] ?? M.m[2]); if (!(c > 0)) return [];
  const N = V.filter((t) => t !== M.t && /\p{L}{3}/u.test(t.s) && !HORS.test(plat(t.s)) && !PROGRAMME.test(plat(t.s)) && !rythmeDans(t.s) && !EUROS.test(t.s) && !/^(?:frequence|compte|date|montant|statut|details?|mes|mon)\b/.test(plat(t.s))), haut = N.filter((t) => t.y1 <= M.t.y).at(-1), x = haut || N.find((t) => t.y >= M.t.y1);
  return x ? [{ nom: propre(x.s), y: Math.min(x.y, M.t.y), y1: Math.max(x.y1, M.t.y1), h: x.h, montant: c, sur: M.t.sur !== false, mh: 0 }] : [];
}

export function programme(page, { nom = "" } = {}) {
  const R = lignesVues(page); if (!R) return null; const { V, G, X, tout } = R, { l } = page;
  // Un nom à gauche et son montant à droite. Sinon, le montant est écrit sous le nom, dans le même bloc.
  const deX = X.map((x) => { const m = x.montants.find((t) => t.u === "€" || t.u === "") || null; return m && m.v > 0 && { nom: x.nom, y: x.y, y1: x.y1, h: x.fort.h, montant: Math.round(m.v * 100), sur: m.sur !== false, sans: m.u !== "€", mh: m.h }; }).filter(Boolean);
  const deG = () => G.map((g) => { const t = g.T.slice(1).find((x) => EUROS.test(x.s)), m = t && EUROS.exec(t.s), c = m && centimes(m[1] ?? m[2]); return c > 0 && { nom: propre(g.T[0].s), y: g.y, y1: g.y1, h: g.T[0].h, montant: c, sur: t.sur !== false, mh: 0 }; }).filter(Boolean);
  const bon = (x) => /\p{L}{2}/u.test(x.nom) && !HORS.test(plat(x.nom)), hx = deX.map((x) => x.mh).sort((a, b) => a - b), typique = hx[Math.floor(hx.length / 2)] || 0; let L = deX.filter((x) => bon(x) && (x.mh < 1.35 * typique || deX.length === 1)); if (!L.length) L = deG().filter(bon); const seule = !L.length; if (seule) L = fiche(V); if (!L.length) return null; L.sort((a, b) => a.y - b.y);
  const general = rythmeDans(V.filter((t) => t.y1 <= L[0].y).map((t) => t.s).join(" | ")), titres = V.filter((t) => t.x < 0.6 * l && rythmeDans(t.s));
  const ecrit = rythmeDans(tout), lignes = L.map((x, i) => {
    const bas = L[i + 1]?.y ?? x.y1 + 3.5 * x.h, zone = V.filter((t) => milieu(t) > x.y - 0.4 * x.h && milieu(t) < Math.min(bas - 0.2 * x.h, x.y1 + 3.5 * x.h)), dit = zone.map((t) => t.s).join(" | "), titre = titres.filter((t) => t.y1 <= x.y).at(-1);
    return { nom: x.nom.slice(0, 60), isin: zone.map((t) => codeDans(t.s)).find(Boolean) || null, montant: x.montant, chaque: rythmeDans(dit) || (titre ? rythmeDans(titre.s) : null) || general || (seule ? ecrit : null), sur: x.sur && !x.sans, ...(PAUSE.test(plat(dit)) ? { pause: true } : {}) };
  });
  const c = contratDe({ nom, texte: tout }), e = contratDe({ texte: tout }); return { lignes, dit: PROGRAMME.test(tout) || lignes.some((x) => x.chaque), passe: FAIT.test(tout) && !VENIR.test(tout) && !lignes.some((x) => x.chaque), etablissement: c.plateforme || null, enveloppe: e.sur === "ecrit" ? e.enveloppe : null };
}
