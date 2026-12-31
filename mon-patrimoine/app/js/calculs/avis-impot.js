// L'avis d'impôt. Son vrai montant se note une seule fois, quand il arrive. Ce qui reste à payer devient une dette du patrimoine, tout de suite ; la part des placements sort de la performance.
// Le jour où le paiement passe sur un compte, la dette baisse d'autant : le compte a baissé, la dette aussi, le patrimoine ne bouge pas une deuxième fois.
// E.fiscal.avis = [{ annee, foyer, reste, places, le, ligne, vaut, main, sans, oui: [], non: [] }], montants en centimes. annee : celle des revenus.
//   reste : à payer (positif), rendu (négatif). places : la part de l'impôt qui vient des placements. ligne : l'actif créé. vaut : le dernier montant que le site y a écrit. main : ce que la personne a compté elle-même.
import { estPassee, somme } from "./budget.js";
import { jourDe } from "./mouvements.js"; import { foyers } from "./profil.js";

const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), liste = (x) => (Array.isArray(x) ? x : []);
export const lesAvis = (E) => liste(E?.fiscal?.avis).filter((a) => a && nb(a.annee) && nb(a.reste) !== null).sort((a, b) => a.annee - b.annee);
// Après un mariage ou un changement de personne, l'avis d'un foyer qui n'existe plus reste visible : il se retrouve au premier foyer.
export function avisDe(E, annee, foyer) { const L = lesAvis(E).filter((a) => a.annee === annee), exact = L.find((a) => a.foyer === foyer); if (exact || !L.length) return exact || null; const F = foyers(E, annee).map((f) => f.id); return foyer === F[0] ? L.find((a) => !F.includes(a.foyer)) || null : null; }
/** L'avis des revenus de cette année est-il attendu ? Il arrive fin juillet de l'année d'après. */
export const avisAttendu = (annee, jour = jourDe()) => jour >= `${annee + 1}-07-20`;

// --- reconnaître le paiement ---------------------------------------------------------------------------------------
const IMPOT = /\b(?:dgfip|finances publiques|tresor public|impots?)\b/, AUTRE = /\b(?:foncier\w*|habitation|tf|th|amendes?|antai|timbres?|prelevement a la source|prelevement source|pas|acomptes?|contemporain|societes?|cfe|tva|urssaf|sejour|succession|donation)\b/, REVENU = /\b(?:revenus?|ir|irpp|solde)\b/;
/** Tout ce qui ressemble à un impôt sur le revenu, payé ou rendu : [{ id, cle, d, nom, texte, montant (positif : payé), quoi }]. Chaque ligne une seule fois, avec les mots exacts de la banque quand ils sont connus. */
export function lignesImpot(E, des = "0000-00") {
  const T = []; for (const [cle, m] of Object.entries(E.mois || {})) {
    if (cle < des) continue; const banque = new Map(liste(m.releves).flatMap((r) => liste(r.ops)).map((o) => [o.id, String(o.sig || "").split("|").slice(2).join(" ")])), parLigne = new Map(liste(m.releves).flatMap((r) => liste(r.ops)).filter((o) => o.ligne).map((o) => [o.ligne, banque.get(o.id)]));
    const jour = (n) => `${cle}-${String(Math.min(28, n || 25)).padStart(2, "0")}`, poser = (id, nom, dit, montant, d, quoi) => { const texte = plat(`${nom} ${dit || ""}`); if (montant && IMPOT.test(texte) && !AUTRE.test(texte)) T.push({ id: `${cle}:${id}`, cle, d, nom, texte, montant, quoi }); };
    for (const c of liste(m.charges)) if (estPassee(c) && c.montant > 0) poser(c.id, c.nom, parLigne.get(c.id), c.montant, jour(c.jour), "charge");
    for (const x of liste(m.depenses)) for (const o of liste(x.ops)) if (o.montant > 0) poser(o.id, o.note || x.nom, `${x.nom} ${banque.get(o.id) || String(o.sig || "").split("|").slice(2).join(" ")}`, o.montant, o.date || jour(), "depense");
    for (const r of liste(m.revenus)) if (estPassee(r) && r.montant > 0) poser(r.id, r.nom, parLigne.get(r.id), -r.montant, jour(r.jour), "revenu");
  }
  return T.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}
const pres = (a, b, marge = 200) => Math.abs(a - b) <= marge;
/** Les paiements d'un avis. surs : reconnus. doutes : à demander. pris : les lignes déjà attribuées à un autre avis. */
export function paiementsDe(E, avis, pris = new Set()) {
  const des = `${avis.annee + 1}-07`, sens = avis.reste < 0 ? -1 : 1, du = Math.abs(avis.reste), T = lignesImpot(E), avant = T.filter((x) => x.cle < des), surs = [], doutes = []; let reste = du - (avis.main || 0);
  for (const x of T) {
    if (x.cle < des || x.cle > `${avis.annee + 2}-06` || pris.has(x.id) || Math.sign(x.montant) !== sens || liste(avis.non).includes(x.id)) continue; const m = Math.abs(x.montant);
    // La même somme partait déjà chaque mois avant l'avis : c'est autre chose, un acompte ou une épargne pour les impôts.
    const habitude = avant.filter((y) => plat(y.nom) === plat(x.nom) && pres(Math.abs(y.montant), m, Math.max(100, m * 0.02))).length > 1, dit = liste(avis.oui).includes(x.id);
    const juste = pres(m, du, 100) || pres(m, reste, 100) || (du > 30000 && pres(m, du / 4)); // en une fois, le solde, ou un quart : au-dessus de 300 €, le prélèvement se fait en quatre fois
    if (dit || (!habitude && reste > 0 && (juste || (REVENU.test(x.texte) && m <= reste + 100)))) { surs.push(x); pris.add(x.id); reste -= m; } else if (!habitude && reste > 0) doutes.push(x);
  }
  return { surs, doutes, paye: somme(surs, (x) => Math.abs(x.montant)), reste: Math.max(0, reste) };
}

// --- écrire --------------------------------------------------------------------------------------------------------
const poser = (E, L) => { E.fiscal = { ...(E.fiscal && typeof E.fiscal === "object" ? E.fiscal : {}), avis: L }; if (!L.length) { const { avis: _, ...r } = E.fiscal; if (Object.keys(r).length) E.fiscal = r; else delete E.fiscal; } };
const enlever = (E, id) => { if (id) E.actifs = E.actifs.filter((a) => a.id !== id); };
/** paye : true, tout est déjà payé ou reçu ; false, pas encore ; sans réponse, le site cherche sur les relevés. */
export function noterAvis(E, { annee, foyer, qui, reste, places = 0, paye = null }, { jour = jourDe(), id }) {
  const vieux = avisDe(E, annee, foyer), garde = vieux && Math.sign(vieux.reste) === Math.sign(reste); if (vieux && !garde) enlever(E, vieux.ligne);
  poser(E, [...lesAvis(E).filter((a) => a !== vieux), { annee, foyer, ...(qui ? { qui } : {}), reste: Math.round(reste), places: Math.max(0, Math.round(places || 0)), le: jour, ligne: garde ? vieux.ligne : id(), vaut: garde ? vieux.vaut ?? null : null, oui: garde ? liste(vieux.oui) : [], non: garde ? liste(vieux.non) : [], ...(paye ? { main: Math.abs(Math.round(reste)) } : garde && vieux.main && !(paye === false && vieux.main >= Math.abs(vieux.reste)) ? { main: vieux.main } : {}) }]); accorderAvis(E, jour);
}
export function retirerAvis(E, annee, foyer) { const a = avisDe(E, annee, foyer); if (!a) return; enlever(E, a.ligne); poser(E, lesAvis(E).filter((x) => x !== a)); }
/** « C'est bien le paiement de cet impôt ? » : la réponse est gardée. */
export function repondreAvis(E, annee, foyer, idLigne, oui, jour = jourDe()) { const a = avisDe(E, annee, foyer); if (!a) return; const sans = (L) => liste(L).filter((x) => x !== idLigne); poser(E, lesAvis(E).map((x) => (x === a ? { ...a, oui: oui ? [...sans(a.oui), idLigne] : sans(a.oui), non: oui ? sans(a.non) : [...sans(a.non), idLigne] } : x))); accorderAvis(E, jour); }

const nomDe = (a) => (a.reste > 0 ? `Impôt sur les revenus de ${a.annee}` : `Impôt ${a.annee} à me rendre`);
/** Passe après chaque changement (etat.js, maj) : la ligne du patrimoine vaut toujours ce qui n'est pas encore passé sur un compte. */
export function accorderAvis(E, jour = jourDe()) {
  const L = lesAvis(E); if (!L.length) return; const pris = new Set(), N = [];
  for (const a of L) {
    let x = { ...a }; const la = x.ligne && E.actifs.find((y) => y.id === x.ligne);
    if (nb(x.vaut) > 0 && !x.sans) { if (!la) x.sans = true; else if (nb(la.valeur) !== null && la.valeur !== x.vaut) x.main = Math.max(0, (x.main || 0) + x.vaut - la.valeur); } // supprimée ou corrigée à la main : le site suit, il ne la remet pas
    const v = x.reste === 0 || x.sans ? 0 : paiementsDe(E, x, pris).reste;
    if (!x.sans) { if (!v) enlever(E, x.ligne); else if (la) { if (la.valeur !== v) E.actifs = E.actifs.map((y) => (y.id === la.id ? { ...y, valeur: v, maj: jour, bon: jour } : y)); } else E.actifs = [...E.actifs, { id: x.ligne, classe: x.reste > 0 ? "impots-dus" : "creance", nom: nomDe(x), valeur: v, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...(x.qui ? { qui: x.qui } : {}), maj: jour, bon: jour, avis: x.annee }]; }
    x.vaut = v; N.push(x);
  }
  if (JSON.stringify(N) !== JSON.stringify(L)) poser(E, N);
}

// --- la performance --------------------------------------------------------------------------------------------------
/** Ce que les impôts ont vraiment pris sur les placements, d'après les avis notés : { montant, annees }. À part du gain affiché, qui est brut. */
export function impotPlaces(E, qui = "tous") { const L = lesAvis(E).filter((a) => a.places > 0 && (qui === "tous" || a.qui === qui)); return { montant: somme(L, (a) => a.places), annees: L.map((a) => a.annee) }; }
