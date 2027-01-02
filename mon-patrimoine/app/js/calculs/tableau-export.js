// « Exporter en tableau » : tout ce que la personne a noté, dans un CSV qu'un tableur ouvre et que l'appli sait relire. Fonctions pures.
//
// lignesExport(E, { jour, compteNom, bilanDe }) -> [[cellules]], des textes. Le patrimoine d'abord (une ligne par placement, puis les crédits, puis chaque achat, vente, revenu et frais), ensuite les dépenses une par une, et les totaux de chaque mois.
//   compteNom(id, mois) : le nom d'un compte. bilanDe(mois) : pour le reste de fin de mois. Sans eux, ces cases restent vides. Dans « Mon budget », rien sur le patrimoine.
// texteCsv(lignes) -> le texte du fichier. Une cellule qu'un tableur prendrait pour une formule reçoit une apostrophe devant, même si elle contient « ; » ou un guillemet. Un nombre reste un nombre.
// relireExport(octets) -> null si ce n'est pas ce tableau, sinon la même forme que lirePortefeuille (import.js), avec monCap: true et, sur chaque ligne, classe, enveloppe, plateforme, personne (son nom), date, ops (ses mouvements) et fiche (ce que rapprocher.js recopie tel quel sur une ligne nouvelle : depuis, loyer, charges, mensualite, emprunte).
import { classeDe, coutVendu, etatDe, fraisOp, opsDe } from "./mouvements.js";
import { mesurer } from "./patrimoine.js";
import { depenseVue, partsDe, reservePasNotee, somme } from "./budget.js";
import { aLoyer, parAn } from "./rapporte.js"; import { quitte } from "./rythme.js";
import { possede } from "./possede.js"; import { finsDeMois, histoVrai } from "./total.js";
import { CLASSES, ENVELOPPES } from "../contenu/classes.js";
import { decoder } from "./lecture/texte.js";
import { decouper } from "./lecture/csv.js";

const NOMBRE = /^-?\d+(,\d+)?$/, FORMULE = /^\s*[=+\-@\uff1d\uff0b\uff0d\uff20]|^[\t\r\n]/;
export function cellule(x) {
  let s = String(x ?? ""); if (FORMULE.test(s) && !NOMBRE.test(s)) s = `'${s}`;
  return /[;"\n\r\t]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const texteCsv = (L) => `\ufeff${L.map((l) => l.map(cellule).join(";")).join("\r\n")}\r\n`;

const eur = (c) => (c === null || c === undefined || !Number.isFinite(c) ? "" : (c / 100).toFixed(2).replace(".", ",")), nb = (x, d = 10) => (x === null || x === undefined || !Number.isFinite(x) ? "" : x.toFixed(d).replace(/\.?0+$/, "").replace(".", ",")), unite = (c) => (c === null || c === undefined ? "" : nb(c / 100, 8)), leJour = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "");
const TITRE = ["Mon Cap", "Export en tableau"], BIENS = "Mon patrimoine", DETTES = "Mes crédits et dettes", GESTES = "Mes achats, ventes, revenus et frais", MOUV = { achat: "Achat", vente: "Vente", revenu: "Revenu", frais: "Frais" }, CONTRE = { echange: "Une autre crypto", paiement: "Un paiement", non: "Un simple transfert" };
const envNom = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "";

export function lignesExport(E, { jour, compteNom = () => "", bilanDe = null }) {
  const un = E.personnes?.[0]?.id, qui = (a) => E.personnes?.find((p) => p.id === (a.qui || un))?.nom || "", L = [[...TITRE, leJour(jour)]], bloc = (titre, tete, R) => { if (R.length) L.push([], [titre], tete, ...R); };
  if (E.parcours !== "budget" && E.actifs?.length) {
    const A = E.actifs.map((a, i) => ({ a, n: String(i + 1), c: classeDe(a) })), biens = A.filter((x) => !x.c.dette), cree = (a) => (a.ref && a.ref.type !== "isin" ? a.ref.code : "");
    bloc(BIENS, ["N°", "Nom", "Type", "Portefeuille", "Plateforme", "À qui", "ISIN", "Symbole", "Quantité", "Prix d’achat moyen", "Prix actuel", "Valeur", "Coût total", "Vu le", "Acheté le", "Loyer par mois", "Charges par mois", "Dividende d’une part, sur un an", "Dividendes de la ligne, sur un an", "Type à son nom"], biens.map(({ a, n, c }) => {
      const e = etatDe(a), x = mesurer(a);
      return [n, a.nom, a.genre ? classeDe({ classe: a.classe }).nom : c.nom, envNom(a.enveloppe), a.plateforme || "", qui(a), a.ref?.type === "isin" ? a.ref.code : "", cree(a), e.parts ? nb(e.q) : "", e.parts ? unite(e.pru) : "", e.parts ? unite(e.prix) : "", eur(x.valeur), eur(e.cout), leJour(a.maj), leJour(e.depuis), eur(a.loyer), eur(a.charges), e.parts ? unite(a.divPart) : "", e.parts || aLoyer(a) ? "" : eur(a.verse?.length ? (a.divAn || 0) + a.verse.reduce((t, s) => t + parAn(s), 0) : a.divAn), a.genre || ""];
    }));
    bloc(DETTES, ["N°", "Nom", "Type", "Reste à payer", "Mensualité", "Taux par an", "Emprunté", "Organisme", "À qui"], A.filter((x) => x.c.dette).map(({ a, n, c }) => [n, a.nom, c.nom, eur(a.valeur), eur(a.mensualite), nb(a.taux), eur(a.emprunte), a.plateforme || "", qui(a)]));
    bloc(GESTES, ["N°", "Date", "Nom", "Portefeuille", "Mouvement", "Quantité", "Prix", "Montant", "Dont frais", "Contre", "Toutes mes cryptos ce jour-là", "Coût de la part vendue", "Versé par", "Nombre de parts payées", "Impôt déjà retenu"], biens.flatMap(({ a, n }) => opsDe(a).filter((o) => o.d || o.q || nb(o.montant) !== null).map((o) => [n, leJour(o.d), a.nom, envNom(a.enveloppe), MOUV[o.t], nb(o.q), unite(o.prix), eur(o.montant), fraisOp(o) > 0 ? eur(fraisOp(o)) : "", CONTRE[o.contre] || "", eur(o.globale), eur(coutVendu(o)), a.verse?.find((s) => s.id === o.src)?.nom || o.nom || "", o.t === "revenu" ? nb(o.parts) ?? "" : "", o.impot > 0 ? eur(o.impot) : ""])));
  }
  if (E.parcours !== "budget" && E.histo?.length) { const s = possede(E, { jour }), F = finsDeMois(histoVrai(E, s, { maintenant: Date.parse(`${jour}T12:00:00`) }), s, jour); if (F.length > 1) bloc("Mon total, mois par mois", ["Mois", "Photo du", "Total", "Écart avec la photo d’avant", "Dettes"], F.map((x) => [x.cle, leJour(x.d), eur(x.v), eur(x.ecart), x.dette ? eur(x.dette) : ""])); }
  const M = Object.values(E.mois || {}).sort((a, b) => (a.cle < b.cle ? -1 : 1)), nom = (c, m) => (c ? compteNom(c, m) : "");
  bloc("Mes dépenses, une par une", ["Mois", "Date", "Catégorie", "Note", "Montant", "Compte"], M.flatMap((m) => m.depenses.flatMap((d) => (d.ops || []).map((o) => [m.cle, leJour(o.date), d.nom, o.note || "", eur(o.montant), nom(o.compte ?? d.compte, m)]))));
  bloc("Mes mois", ["Mois", "Type", "Nom", "Prévu", "Réel", "Compte"], M.flatMap((m) => [
    ...m.comptes.map((c) => [m.cle, "Solde", nom(c.id, m), eur(c.solde), "", ""]), ...m.revenus.map((r) => [m.cle, "Revenu", r.nom, eur(r.montant), "", nom(r.compte, m)]), ...m.charges.map((r) => [m.cle, r.avance && !quitte(r) ? "Charge déjà payée d’avance" : "Charge", r.nom, eur(r.montant), "", nom(r.compte, m)]),
    ...m.depenses.flatMap((d) => { const P = partsDe(d), R = {}; for (const o of d.ops || []) { const c = o.compte ?? d.compte; R[c] = (R[c] || 0) + (o.montant || 0); } return [...new Set([...Object.keys(P), ...Object.keys(R)])].map((c) => [m.cle, "Dépense", d.nom, eur(P[c] || 0), eur(R[c] || 0), nom(c, m)]); }),
    ...(m.genere && bilanDe ? (() => { const passe = m.cle < jour.slice(0, 7), oubli = reservePasNotee(m, passe); return [["Total rentré", somme((m.revenus || []).filter((r) => !r.reporte), (r) => r.montant)], ["Total des charges", somme((m.charges || []).filter((c) => !c.reporte), quitte)], ["Total des dépenses notées", somme(m.depenses, depenseVue)], ...(oubli ? [["Prévu, pas noté", oubli]] : []), ["Reste de fin de mois", bilanDe(m).finApres - oubli]].map(([t, v]) => [m.cle, t, "", eur(v), "", ""]); })() : []),
  ])); return L;
}

// --- relire ------------------------------------------------------------------------------------------------------
const nu = (s) => String(s ?? "").trim().replace(/^'(?=\s*[=+\-@\uff1d\uff0b\uff0d\uff20])/, ""), cle = (s) => nu(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9°]+/g, " ").trim();
const lu = (s) => { const t = nu(s).replace(/[\s\u00a0\u202f€]/g, "").replace(",", "."); return /^-?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(t) ? +t : null; }, cts = (s) => { const x = lu(s); return x === null ? null : Math.round(x * 100); }, parUnite = (s) => { const x = lu(s); return x === null ? null : Math.round(x * 1e10) / 1e8; };
const date = (s) => { const m = nu(s).match(/^(\d{2})\/(\d{2})\/(\d{4})$/) || nu(s).match(/^(\d{4})-(\d{2})-(\d{2})$/)?.map((x, i, M) => [x, M[3], M[2], M[1]][i]); return m && !Number.isNaN(Date.parse(`${m[3]}-${m[2]}-${m[1]}`)) ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const inverse = (O) => Object.fromEntries(Object.entries(O).map(([k, v]) => [cle(v), k])), PAR_TYPE = Object.fromEntries([...CLASSES.map((c) => [cle(c.nom.replace(/ \(.*$/, "")), c.id]), ...CLASSES.map((c) => [cle(c.nom), c.id])]), PAR_ENV = Object.fromEntries(ENVELOPPES.map((e) => [cle(e.nom), e.id])), PAR_MOUV = inverse(MOUV), PAR_CONTRE = inverse(CONTRE);

export function relireExport(octets) {
  if (!/^\ufeff?"?Mon Cap"?[;,\t]"?Export en tableau/.test(new TextDecoder().decode(octets.subarray(0, 80)))) return null;
  const t = decoder(octets), T = decouper(t.replace(/^\ufeff/, ""), t.match(/Mon Cap"?([;,\t])/)[1]), jour = date(T[0][2]);
  // Un bloc : son titre, ses colonnes, ses lignes jusqu'à la prochaine ligne vide. Les colonnes se retrouvent par leur nom, même déplacées.
  const bloc = (titre) => { const i = T.findIndex((l) => cle(l[0]) === cle(titre) && !nu(l[1])); if (i < 0) return []; const C = (T[i + 1] || []).map(cle), R = []; for (const l of T.slice(i + 2)) { if (!l.some((x) => nu(x))) break; R.push((k) => { const c = C.indexOf(cle(k)); return c < 0 ? "" : nu(l[c]); }); } return R; };
  const OPS = new Map(); bloc(GESTES).forEach((v, i) => { const t = PAR_MOUV[cle(v("Mouvement"))], d = date(v("Date")), contre = PAR_CONTRE[cle(v("Contre"))], n = v("N°"), O = OPS.get(n) || OPS.set(n, []).get(n), globale = cts(v("Toutes mes cryptos ce jour-là")), cout = cts(v("Coût de la part vendue")), nom = t === "revenu" ? String(v("Versé par") ?? "").trim() : "", parts = lu(v("Nombre de parts payées")), impot = cts(v("Impôt déjà retenu")); if (t) O.push({ id: `x${i}`, d, t, q: lu(v("Quantité")), prix: parUnite(v("Prix")), montant: cts(v("Montant")), ...(d ? {} : { initial: true }), ...(contre ? { contre } : {}), ...(globale ? { globale } : {}), ...(cout === null ? {} : { cout }), ...(nom ? { nom } : {}), ...(t === "revenu" && parts > 0 ? { parts } : {}), ...(t === "revenu" && impot > 0 ? { impot } : {}) }); });
  const garder = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null)), histoire = (n) => { const O = OPS.get(n) || []; return O.length > 1 && O.filter((o) => !o.d).length < 2 ? O : null; }; // un seul achat : la fiche suffit à le dire
  const commun = (v) => ({ nom: v("Nom").slice(0, 60), classe: PAR_TYPE[cle(v("Type"))] || null, personne: v("À qui") || null, devise: "EUR", date: jour, isin: null, symbole: null, quantite: null, prix: null, prixAchat: null, cout: null, taux: null });
  const lignes = [...bloc(BIENS).map((v) => {
    const q = lu(v("Quantité")), parts = q > 0, isin = /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(v("ISIN")) ? v("ISIN") : null, sym = v("Symbole") || null, classe = PAR_TYPE[cle(v("Type"))], ops = histoire(v("N°"));
    return { ...commun(v), isin, symbole: sym, ...(sym ? { ref: { type: CLASSES.find((c) => c.id === classe)?.groupe === "metaux" ? "metal" : "crypto", code: sym } } : {}), quantite: parts ? q : null, prix: parts ? parUnite(v("Prix actuel")) : null, prixAchat: parts ? parUnite(v("Prix d’achat moyen")) : null, valeur: cts(v("Valeur")), cout: cts(v("Coût total")), enveloppe: PAR_ENV[cle(v("Portefeuille"))] || null, plateforme: v("Plateforme"), date: date(v("Vu le")) || jour, ...(ops && parts ? { ops } : {}),
      fiche: garder({ genre: v("Type à son nom") || null, depuis: ops ? null : date(v("Acheté le")), loyer: cts(v("Loyer par mois")), charges: cts(v("Charges par mois")), divPart: parts ? parUnite(v("Dividende d’une part, sur un an")) : null, divAn: parts ? null : cts(v("Dividendes de la ligne, sur un an")), ops: parts ? null : ops }) };
  }), ...bloc(DETTES).map((v) => ({ ...commun(v), valeur: cts(v("Reste à payer")), taux: lu(v("Taux par an")), enveloppe: null, plateforme: v("Organisme"), fiche: garder({ mensualite: cts(v("Mensualité")), emprunte: cts(v("Emprunté")) }) }))].filter((l) => l.nom);
  return { ok: lignes.length > 0, format: "csv", banque: null, devise: "EUR", date: jour, lignes, liquidites: null, total: null, verifie: null, sur: 1, avis: [], erreur: lignes.length ? null : "Ce tableau ne contient aucun placement.", monCap: true };
}
