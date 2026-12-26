// Ce que la personne possède vraiment : ses biens, plus ses comptes courants du mois en cours, moins ses crédits et ses dettes. Un seul chiffre, le même partout.
// Un compte courant peut être noté deux fois, dans le patrimoine et dans le mois : c'est le même argent, il ne compte qu'une fois, au solde du mois.
import { classeDe, jourDe } from "./mouvements.js";
import { synthese } from "./patrimoine.js";
import { soldesDuJour, somme } from "./budget.js";

const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const soldes = (E, m) => soldesDuJour(m, { personnes: E.personnes || [], partage: E.reglages?.partage }), connu = (c) => nb(c.solde) !== null;

/** Les comptes de la personne, à leur solde d'aujourd'hui : ceux du mois en cours. Un nouveau mois dont le solde n'est pas encore recopié garde celui du mois d'avant, et le dit (cle).
 * -> [{ id, nom, personne, solde, cle }] */
export function comptesDuJour(E, jour = jourDe()) {
  const cle = jour.slice(0, 7), K = Object.keys(E.mois || {}).filter((k) => k <= cle && E.mois[k]?.comptes?.length).sort().reverse(), lus = new Map(); if (!K.length) return [];
  const ici = E.mois[K[0]].comptes, vouloir = new Set(ici.map((c) => c.id));
  for (const k of K) { // du plus récent au plus ancien, jusqu'à ce que chaque compte ait son dernier solde connu
    const m = E.mois[k], C = m.comptes.filter((c) => vouloir.has(c.id) && !lus.has(c.id) && connu(c)); if (C.length) { const S = soldes(E, m); for (const c of C) lus.set(c.id, { solde: Math.round(S[c.id]), cle: k }); } if (lus.size === vouloir.size) break;
  }
  return ici.filter((c) => lus.has(c.id)).map((c) => ({ id: c.id, nom: c.nom || "Compte courant", personne: c.personne || null, ...lus.get(c.id) }));
}

/** Quel compte du mois est quelle ligne du patrimoine ? a.compteMois, dit par la personne, passe devant : l'id du compte, ou "autre" si c'en est un de plus.
 * -> { paires: Map(ligne -> compte), doubles: Set(comptes déjà notés comme livret), doutes: [{ actif, comptes }] } : un doute se demande, et ne compte pas deux fois en attendant. */
export function apparier(E, C) {
  const un = E.personnes?.[0]?.id || "", qui = (a) => a.qui || un, P = E.actifs.filter((a) => a.classe === "compte-courant"), paires = new Map(), pris = new Set(), lier = (a, c) => { if (c && !pris.has(c.id)) { paires.set(a.id, c.id); pris.add(c.id); } }, libres = (a) => C.filter((c) => !pris.has(c.id) && (!a || !c.personne || c.personne === qui(a)));
  for (const a of P) if (a.compteMois) lier(a, C.find((c) => c.id === a.compteMois));
  const reste = () => P.filter((a) => !paires.has(a.id) && a.compteMois !== "autre");
  for (const a of reste()) lier(a, libres(a).find((c) => plat(c.nom) === plat(a.nom)));
  for (const a of reste()) lier(a, C.find((c) => !pris.has(c.id) && plat(c.nom) === plat(a.nom)));
  for (const a of reste()) { const L = libres(a); if (L.length === 1 && P.filter((x) => x.compteMois !== "autre" && qui(x) === qui(a)).length === 1) lier(a, L[0]); }
  for (const a of reste()) lier(a, libres(a).find((c) => nb(a.valeur) !== null && c.solde === a.valeur));
  // Un livret suivi comme un compte dans le mois : la ligne du patrimoine suffit.
  const doubles = new Set(libres().filter((c) => E.actifs.some((a) => a.classe !== "compte-courant" && classeDe(a).groupe === "disponible" && plat(a.nom) === plat(c.nom) && (!c.personne || c.personne === qui(a)))).map((c) => c.id));
  const doutes = reste().flatMap((a) => { const L = libres(a).filter((c) => !doubles.has(c.id)); return L.length ? [{ actif: a.id, comptes: L.map((c) => c.id) }] : []; });
  return { paires, doubles, doutes };
}

/** Le montant qui compte pour une ligne « compte courant » et son compte du mois. Le mois n'est pas encore ouvert, et la personne a écrit un montant plus récent dans son patrimoine : c'est lui. */
export const soldeCompte = (a, c, jour = jourDe()) => (c.cle < jour.slice(0, 7) && nb(a.valeur) !== null && (a.maj || "").slice(0, 7) > c.cle ? a.valeur : c.solde);

/** Le seul grand chiffre. Même forme que synthese(E.actifs), avec les comptes courants dedans : { brut, dette, net, lignes, dettes, parGroupe… }.
 * comptes : les comptes du mois qui ne sont pas dans le patrimoine. duMois : { ligne du patrimoine : son compte du mois }. doutes : [{ actif, comptes }] les lignes à préciser, pas encore comptées. deja : les découverts déjà comptés avec leur compte. */
export function possede(E, { jour = jourDe() } = {}) {
  const C = comptesDuJour(E, jour), { paires, doubles, doutes } = apparier(E, C), de = new Map(C.map((c) => [c.id, c])), D = new Set(doutes.map((x) => x.actif)), pris = new Set(paires.values());
  // Un découvert noté à la main est le même que celui du compte, s'il est déjà dans le rouge.
  const un = E.personnes?.[0]?.id || "", rouge = (a) => a.classe === "decouvert" && C.some((c) => c.solde < 0 && (!c.personne || c.personne === (a.qui || un)));
  const s = synthese(E.actifs.filter((a) => !D.has(a.id) && !rouge(a)).map((a) => (paires.has(a.id) ? { ...a, valeur: soldeCompte(a, de.get(paires.get(a.id)), jour) } : a))), comptes = C.filter((c) => !pris.has(c.id) && !doubles.has(c.id)), la = somme(comptes, (c) => c.solde);
  return { ...s, brut: s.brut + la, net: s.net + la, comptes, duMois: Object.fromEntries([...paires].map(([a, c]) => [a, de.get(c)])), doutes: doutes.map((x) => ({ ...x, comptes: x.comptes.map((c) => de.get(c)) })), deja: E.actifs.filter(rouge).map((a) => a.id) };
}

// --- la même ligne des deux côtés -----------------------------------------------------------------------------
// Une ligne « compte courant » et son compte du mois portent toujours le même montant. Le mois est la référence ; un montant écrit dans le patrimoine y est reporté.
const vivantes = (E, jour) => { const cle = jour.slice(0, 7), C = comptesDuJour(E, jour).filter((c) => c.cle === cle), { paires } = apparier(E, C); return [...paires].map(([a, c]) => ({ a: E.actifs.find((x) => x.id === a), c: C.find((x) => x.id === c) })); };
/** À prendre avant un changement, pour savoir de quel côté il est venu. connues : les lignes qui existaient déjà ; une ligne neuve porte un montant que la personne vient d'écrire. */
export const photoComptes = (E, jour = jourDe()) => ({ connues: new Set(E.actifs.map((a) => a.id)), paires: new Map(vivantes(E, jour).map(({ a, c }) => [a.id, { v: nb(a.valeur), s: c.solde, c: c.id }])) });
/** Le solde d'aujourd'hui d'un compte du mois devient v. Ce qui est déjà coché et noté reste compté. cle : le mois où vit ce compte, celui de comptesDuJour. */
export function poserSolde(E, idCompte, v, jour = jourDe(), cle = jour.slice(0, 7)) { const m = E.mois?.[cle], c = m?.comptes.find((x) => x.id === idCompte); if (!c || !connu(c)) return false; c.solde += Math.round(v) - Math.round(soldes(E, m)[idCompte]); return true; }
/** Remet les deux côtés d'accord. avant : ce que photoComptes a rendu ; sans lui, le mois a raison. */
export function accorderComptes(E, avant = null, jour = jourDe()) {
  for (const { a, c } of vivantes(E, jour)) {
    const v = nb(a.valeur); if (v === c.solde) continue; const x = avant?.paires.get(a.id), ecrite = v !== null && !!avant && (!avant.connues.has(a.id) || (!!x && x.c === c.id && x.s === c.solde && x.v !== v));
    if (ecrite) { poserSolde(E, c.id, v, jour); continue; }
    a.valeur = c.solde; a.maj = jour; const le = E.mois[c.cle].comptes.find((y) => y.id === c.id)?.soldeLe; if (le) a.vu = le; else delete a.vu;
  }
}
