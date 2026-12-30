// Une mensualité cochée dans « Mon mois » fait baisser le crédit du patrimoine, une fois par mois. Décochée, elle le remonte. Même principe que les loyers (loyers.js).
// suivreCredits(E, avant, jour) passe après chaque changement (etat.js, maj). a.paye garde ce qui a été fait : { id, cle, ligne, montant, capital, av, flou, main, plus }.
//   ligne : la charge cochée. capital : ce que le crédit a baissé. av : l'ancienne date du montant. flou : taux inconnu, toute la mensualité est comptée. main : noté à la main, le mois est déjà compté. plus : une somme en plus de la mensualité.
import { estPassee } from "./budget.js";
import { classeDe } from "./mouvements.js";
import { partCapital, tauxDe } from "./fiche.js";

const nu = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), mots = (s) => nu(s).split(" ").filter(Boolean);
const CREDIT = /\b(?:credits?|prets?|emprunts?|mensualites?|echeances?|remboursements?|traites?)\b/, AUTRES = /\b(?:assurances?|frais|taxes?|impots?|garanties?|cartes?)\b/;
const VIDES = new Set("credit credits pret prets emprunt emprunts mensualite mensualites echeance echeances remboursement remboursements traite traites banque mois mon mes ma les des aux par pour chez reste payer".split(" "));
// Ce que chaque sorte de crédit paie : « Crédit immobilier » dans les charges, « Crédit Résidence principale » dans le patrimoine.
const SORTES = { "credit-immo": "immo immobilier immobiliere maison appartement appart logement habitation residence", "credit-auto": "auto voiture vehicule moto camion", "credit-conso": "conso consommation personnel travaux", "credit-etudiant": "etudiant etudes", revolving: "renouvelable revolving", "pret-familial": "famille familial parents" };
const parle = (s) => mots(s).filter((w) => w.length > 2 && !VIDES.has(w)), siens = (a) => new Set([...parle(a.nom), ...parle(a.plateforme), ...(SORTES[a.classe] || "").split(" ").filter(Boolean)]);
const proche = (a, b) => Math.abs(a - b) <= Math.max(100, b * 0.02), nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);

/** Les crédits qui se remboursent chaque mois. Un découvert ou un impôt à payer n'a pas de mensualité. */
export const creditsDe = (E) => (E.actifs || []).filter((a) => classeDe(a).dette && !["decouvert", "impots-dus"].includes(a.classe));
const loge = (a) => { const c = classeDe(a); return c.groupe === "immobilier" && !c.financier && c.id !== "sci"; };
/** Les crédits d'un logement ou d'une voiture. Un crédit n'est qu'à un seul bien : celui dont il porte le nom le plus complet, sinon le seul logement de la liste.
 * -> { L : ses crédits, le plus gros d'abord, ailleurs : les crédits immobiliers qu'on ne sait relier à aucun logement } */
export function creditsDuBien(E, a) {
  const biens = (E.actifs || []).filter((x) => { const c = classeDe(x); return !c.dette && !c.financier && nu(x.nom); }), loges = biens.filter(loge);
  const de = (y) => { const n = ` ${nu(y.nom)} `, M = biens.filter((b) => n.includes(` ${nu(b.nom)} `)).sort((p, q) => nu(q.nom).length - nu(p.nom).length); return M[0] || (y.classe === "credit-immo" && loges.length === 1 ? loges[0] : null); };
  const D = (E.actifs || []).filter((y) => classeDe(y).dette && y.valeur > 0).map((y) => ({ y, b: de(y) }));
  return { L: D.filter((x) => x.b?.id === a.id).map((x) => x.y).sort((p, q) => q.valeur - p.valeur), ailleurs: loge(a) ? D.filter((x) => !x.b && x.y.classe === "credit-immo").map((x) => x.y) : [] };
}
/** Le crédit que paie cette charge, ou null. La mensualité d'abord, puis le nom. Deux crédits possibles, ou un doute : aucun. */
export function creditPaye(x, C) {
  if (!(x?.montant > 0)) return null; const W = parle(x.nom), dit = CREDIT.test(nu(x.nom)), communs = (a) => { const S = siens(a); return W.filter((w) => S.has(w)).length; };
  const choisir = (L) => { if (L.length < 2) return L[0] || null; const N = L.map(communs), haut = Math.max(...N), T = L.filter((_, i) => N[i] === haut); return haut > 0 && T.length === 1 ? T[0] : null; };
  const L = C.filter((a) => a.mensualite > 0 && proche(x.montant, a.mensualite) && (communs(a) > 0 || (dit && (!W.length || !AUTRES.test(nu(x.nom)))))); if (L.length) return choisir(L);
  return dit && !AUTRES.test(nu(x.nom)) ? choisir(C.filter((a) => !(a.mensualite > 0) && communs(a) > 0)) : null; // sa mensualité n'est pas notée : le nom suffit s'il ne désigne que lui
}

const cochees = (E, cle) => (E.mois?.[cle]?.charges || []).filter((x) => estPassee(x) && x.montant > 0 && !x.le);
/** À prendre avant un changement : ce qui est déjà coché, et ce que chaque crédit porte déjà. */
export function mensualitesCochees(E) { const s = new Set(), C = creditsDe(E); if (C.length) for (const cle of Object.keys(E.mois || {})) for (const x of cochees(E, cle)) s.add(`${cle} ${x.id}`); s.faits = new Set(C.flatMap((a) => (a.paye || []).map((p) => p.id))); return s; }
const part = (a, montant) => { const taux = tauxDe(a.taux, a), p = partCapital(a.valeur, montant, taux, a.assurance || 0); return { capital: p ? p.capital : Math.min(a.valeur, montant), flou: !p }; };
/** La mensualité de ce mois est-elle déjà comptée dans le reste à payer ? */
export const moisCompte = (a, cle) => (a.paye || []).some((p) => p.cle === cle && !p.plus);
const changer = (E, a) => { E.actifs = E.actifs.map((y) => (y.id === a.id ? a : y)); };
const finDe = (cle) => `${cle}-${String(new Date(Date.UTC(+cle.slice(0, 4), +cle.slice(5), 0)).getUTCDate()).padStart(2, "0")}`;

export function suivreCredits(E, avant, jour) {
  if (!creditsDe(E).length) return; const ici = jour.slice(0, 7), vif = Object.keys(E.mois || {}).filter((k) => k <= ici && E.mois[k]?.comptes?.some((c) => nb(c.solde) !== null)).sort().at(-1) || ici;
  // Décochée, corrigée ou supprimée dans le mois : le crédit suit. Si son montant a été réécrit depuis (capital 0), il ne bouge plus.
  for (const { id } of creditsDe(E)) for (const p of (E.actifs.find((y) => y.id === id).paye || []).filter((y) => y.ligne && avant.faits.has(y.id))) {
    const m = E.mois?.[p.cle], x = m?.charges.find((y) => y.id === p.ligne), a = E.actifs.find((y) => y.id === id); if (!m) continue; const paye = x && estPassee(x) ? x.montant || 0 : 0; if (paye === p.montant) continue;
    const plein = { ...a, valeur: (a.valeur || 0) + p.capital }, reste = a.paye.filter((y) => y !== p); if (!p.capital) { changer(E, { ...a, paye: a.paye.map((y) => (y === p ? { id: p.id, cle: p.cle, capital: 0, main: true } : y)) }); continue; }
    if (paye > 0) { const q = part(plein, paye); changer(E, { ...plein, valeur: plein.valeur - q.capital, paye: a.paye.map((y) => (y === p ? { ...p, montant: paye, capital: q.capital } : y)) }); } else changer(E, { ...plein, ...(p.av && a.maj === p.le ? { maj: p.av } : {}), paye: reste });
  }
  for (const cle of Object.keys(E.mois || {}).filter((k) => k <= ici)) for (const x of cochees(E, cle)) {
    if (avant.has(`${cle} ${x.id}`)) continue; const a = creditPaye(x, creditsDe(E).filter((y) => y.valeur > 0 || moisCompte(y, cle))); if (!a) continue;
    if (moisCompte(a, cle)) { // « J'ai remboursé » vient de cocher cette charge : la décocher remontera le crédit
      const p = a.paye.find((y) => y.cle === cle && y.main && !y.ligne && y.capital > 0 && !avant.faits.has(y.id)); if (p) changer(E, { ...a, paye: a.paye.map((y) => (y === p ? { ...y, ligne: x.id, montant: x.montant } : y)) }); continue;
    }
    // Déjà dans le solde, ou dans un mois dont les comptes ont été recopiés depuis : le reste à payer lu après ce jour-là la contient aussi.
    const jourPaye = [`${cle}-${String(Math.min(x.jour || (cle === ici ? 1 : 31), +finDe(cle).slice(8))).padStart(2, "0")}`, jour].sort()[0], lu = (a.paye || []).filter((p) => p.ligne && p.capital > 0 && p.av).map((p) => p.av).sort()[0] || a.maj;
    if (!(x.etat === "passe" && !x.auto && cle >= vif) && (!lu || lu >= jourPaye)) continue; // auto : c’est la date qui l’a cochée, un reste à payer recopié depuis la contient déjà
    const q = part(a, x.montant), le = cle === ici ? jour : [finDe(cle), a.maj || ""].sort().at(-1); changer(E, { ...a, valeur: a.valeur - q.capital, maj: le, paye: [...(a.paye || []), { id: `${cle}-${x.id}`, cle, ligne: x.id, montant: x.montant, capital: q.capital, le, ...(a.maj ? { av: a.maj } : {}), ...(q.flou ? { flou: true } : {}) }].slice(-36) });
  }
}
/** Le reste à payer est-il « à peu près » ? Oui quand une mensualité a été comptée en entier, faute de taux. */
export const aPeuPres = (a) => tauxDe(a.taux, a) === null && !a.compris && (a.paye || []).some((p) => p.flou && p.capital > 0);
