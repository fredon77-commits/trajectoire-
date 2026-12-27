// La baguette, au retour : lire la réponse qu'une IA a rendue au format de demande-ia.js, puis dire ce que chaque ligne change. Module pur : rien n'est écrit avant appliquerMois.
//
// estReponse(texte) -> true si le texte contient un bloc MON CAP, ou au moins deux lignes de ce format.
// lireReponse(texte) -> { lignes: [{ type, v: { champ: valeur } }], refus: [{ texte, raison }] }. Montants en centimes. Une valeur vide, « ? » ou « inconnu » n'existe pas.
// proposer(E, m, lecture, { parcours, jour, id }) -> { mois: [rangée], patrimoine: [lignes pour importer-lignes.js], refus, avis, neufs: [{ id, nom }] }
//   rangée : { id, quoi: "personne"|"comptes"|"revenus"|"charges"|"depenses"|"matelas", nom, etat: "neuf"|"complete"|"change"|"pareil", dit: [texte], sur, faire }
//   sur : coché d'avance. Ce qui remplace un chiffre déjà noté ne l'est jamais.
// appliquerMois(E, cle, rangees) : à appeler dans maj().
import { CLASSES, ENVELOPPES } from "../contenu/classes.js";
import { argent, jour as leJourLu } from "./import.js";
import { classeDe, aParts } from "./mouvements.js";
import { classeDuNom } from "./patrimoine.js";
import { rapprocher } from "./rapprocher.js";
import { ajouterSuite, budgetDuMois, changerSuite, comptesDe, dansLaSuite, dejaDedans, depenseVue, estPassee, mettreBudget, mettreComptes, prevuVu, resteDe, virementsVus } from "./budget.js";
import { jumelle, semblable } from "./semblables.js";

const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
const TYPES = { personne: "personne", personnes: "personne", compte: "compte", comptes: "compte", "compte bancaire": "compte", revenu: "revenu", revenus: "revenu", charge: "charge", charges: "charge", "charge fixe": "charge", abonnement: "charge", depense: "depense", depenses: "depense", "depense prevue": "depense", matelas: "matelas", placement: "placement", placements: "placement", actif: "placement", dette: "dette", dettes: "dette", credit: "dette" };
const CHAMPS = { nom: "nom", prenom: "nom", libelle: "nom", personne: "personne", titulaire: "personne", "a qui": "personne", solde: "solde", montant: "montant", budget: "montant", jour: "jour", compte: "compte", enveloppe: "compte", portefeuille: "compte", date: "date", "date valeur": "date", type: "type", classe: "type", etablissement: "etablissement", plateforme: "etablissement", banque: "etablissement", courtier: "etablissement", organisme: "etablissement", isin: "isin", "code isin": "isin", quantite: "quantite", parts: "quantite", "prix achat": "prixAchat", "prix d achat": "prixAchat", pru: "prixAchat", prix: "prix", "prix actuel": "prix", cours: "prix", valeur: "valeur", "valeur actuelle": "valeur", investi: "cout", "montant investi": "cout", cout: "cout", "total investi": "cout", "date achat": "depuis", "date d achat": "depuis", "dividendes an": "divAn", dividendes: "divAn", "dividende an": "divAn", reste: "reste", "reste a payer": "reste", "capital restant": "reste", mensualite: "mensualite", taux: "taux", emprunte: "emprunte", loyer: "loyer", charges: "frais" };
const EUROS = new Set(["solde", "montant", "valeur", "cout", "divAn", "reste", "mensualite", "emprunte", "loyer", "frais"]), UNITES = new Set(["prixAchat", "prix"]), DATES = new Set(["date", "depuis"]);
const RIEN = /^(?:\?+|-+|\.+|…|x+|n\/?a|nd|null|none|vide|aucune?|inconnue?s?|non (?:connue?|renseignee?|communiquee?|precisee?)|a (?:completer|confirmer|remplir|preciser)|je ne sais pas|pas (?:connue?|d info\w*))$/i, ENVIRON = /^\s*(?:~|≈|env(?:iron|\.)?\b|a peu pres|à peu près|autour de|approx)/i;
const propre = (s, n = 60) => String(s ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").replace(/^[«"“'\s]+|[»"”\s]+$/g, "").trim().slice(0, n);
// « 1 234,56 € par mois », « 120 k€ », « 1,9 % » : le nombre seul. Deux nombres, ou des mots autour : on ne devine pas.
function nombre(t) {
  let s = String(t).replace(ENVIRON, "").replace(/[\u00a0\u202f]/g, " ").replace(/\s*(?:\/|par|p\.?)\s*(?:mois|an|part|unite|unité)\b.*$/i, "").replace(/\((?:[^)]*)\)\s*$/, "").trim(); const k = /^([+-]?[\d\s.,]+)\s*k\s*€?$/i.exec(s); if (k) { const x = argent(k[1]); return x === null ? null : x * 1000; }
  s = s.replace(/\s*(?:euros?|eur|€|%|parts?)\s*$/i, ""); return argent(s);
}
const uneDate = (t) => { const s = String(t).trim(), m = /^(\d{4})-(\d{1,2})$/.exec(s) || /^(\d{1,2})\/(\d{4})$/.exec(s)?.map((x, i, M) => [x, M[2], M[1]][i]); return m ? leJourLu(`${m[1]}-${m[2].padStart(2, "0")}-01`) : /^\d{4}$/.test(s) ? null : leJourLu(s); };
function valeur(k, t) {
  if (EUROS.has(k)) { const x = nombre(t); return x === null || Math.abs(x) > 1e9 ? undefined : Math.round(x * 100); } if (UNITES.has(k)) { const x = nombre(t); return x === null || x < 0 || x > 1e9 ? undefined : Math.round(x * 1e10) / 1e8; }
  if (k === "quantite") { const x = nombre(t); return x === null || x <= 0 || x > 1e12 ? undefined : x; } if (k === "taux") { const x = nombre(t); return x === null || x < 0 || x > 30 ? undefined : x; }
  if (k === "jour") { const d = /^\d{4}-\d\d-(\d\d)$/.exec(t) || /^(?:le\s+)?(\d{1,2})(?:er)?\b/.exec(t), j = d ? +d[1] : 0; return j >= 1 && j <= 31 ? j : undefined; } if (DATES.has(k)) return uneDate(t) || undefined;
  if (k === "isin") { const x = t.toUpperCase().replace(/\s/g, ""); return /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(x) ? x : undefined; } return propre(t, k === "nom" ? 60 : 40) || undefined;
}
// Une ligne, débarrassée de ce qu'une IA met autour : puce, numéro, gras, barres d'un tableau, accent grave.
const nue = (l) => l.replace(/[\u200b-\u200f\ufeff]/g, "").replace(/\*\*|`+/g, "").replace(/^\s*(?:[-*•>]\s+|\d{1,3}[.)]\s+)*/, "").replace(/^\s*\|\s*|\s*\|\s*$/g, "").trim();
const typeDe = (l) => { const t = /^([^|=:]{3,24}?)\s*(?:\||:|$)/.exec(l); return (t && TYPES[plat(t[1])]) || null; };
const lignesDe = (texte) => { const L = String(texte ?? "").slice(0, 200000).split(/\r?\n/).map(nue), a = L.findIndex((l) => /^mon cap\b[\s\d.:]*$/i.test(l)); if (a < 0) return { L, bloc: false }; const f = L.findIndex((l, i) => i > a && /^fin\b[\s.]*(?:mon cap)?[\s.]*$/i.test(l)); return { L: L.slice(a + 1, f < 0 ? undefined : f), bloc: true, coupe: f < 0 }; };
const valable = (l) => !!typeDe(l) && /\|[^|=]*=/.test(l);
export const estReponse = (texte) => { const { L, bloc } = lignesDe(texte), n = L.filter(valable).length; return bloc ? n > 0 : n > 1; };

export function lireReponse(texte) {
  const { L, bloc, coupe = false } = lignesDe(texte), lignes = [], refus = [];
  for (const l of L) {
    if (!l || /^[-|:\s]+$/.test(l)) continue; const type = typeDe(l); if (!type || !/=/.test(l)) { if (bloc && l.length > 2 && !type) refus.push({ texte: l.slice(0, 80), raison: "Je ne reconnais pas cette ligne." }); continue; }
    const v = {}, flou = [], mal = []; for (const p of l.split("|").slice(1)) {
      const i = p.indexOf("="); if (i < 0) continue; const k = CHAMPS[plat(p.slice(0, i))], t = p.slice(i + 1).trim(); if (!k || !t || RIEN.test(propre(t)) || k in v) continue;
      const x = valeur(type === "dette" && k === "valeur" ? "reste" : k, t); if (x === undefined) { mal.push(plat(p.slice(0, i))); continue; } v[type === "dette" && (k === "valeur" || k === "montant") ? "reste" : k] = x; if ((EUROS.has(k) || UNITES.has(k)) && ENVIRON.test(t)) flou.push(k);
    }
    if (!v.nom && type !== "matelas") { refus.push({ texte: l.slice(0, 80), raison: "Il manque le nom." }); continue; } if (Object.keys(v).length < (type === "matelas" || type === "personne" ? 1 : 2)) { refus.push({ texte: v.nom || l.slice(0, 80), raison: mal.length ? `Je n’ai pas su lire : ${mal.join(", ")}.` : "Aucune information avec ce nom." }); continue; }
    lignes.push({ type, v, ...(flou.length ? { flou } : {}), ...(mal.length ? { mal } : {}) });
  }
  return { lignes, refus, coupe };
}

// --- ce que ça change ----------------------------------------------------------------------------------------------
const clair = (c) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: c % 100 ? 2 : 0 }).replace(/\u202f/g, "\u00a0"), vide = (x) => x === null || x === undefined || x === "", le = (j) => `le ${j === 1 ? "1er" : j}`, date = (d) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const COMMUN = /\b(?:commun|joint|couple|nous|tous)\b/, AUTRES_NOMS = { etf: "etf", tracker: "etf", trackers: "etf", actions: "action", titre: "action", crypto: null, cryptomonnaie: null, "assurance vie": "assurance-vie", pea: "pea", "pea pme": "pea-pme", cto: "cto", "compte titres": "cto", "compte titre": "cto", per: "per", "per individuel": "per", "or": "or", livret: "livret-bancaire", "residence principale": "residence", appartement: "locatif", "immobilier locatif": "locatif", parking: "parking", crowdfunding: "crowdfunding-immo", "private equity": "private-equity", "non cote": "private-equity", obligation: "obligations", fonds: "fonds", opcvm: "fonds", "fonds euro": "fonds-euros", liquidites: "especes-titres", especes: "especes", "pret immobilier": "credit-immo", "credit immobilier": "credit-immo", "credit consommation": "credit-conso", "credit a la consommation": "credit-conso", "pret personnel": "credit-conso", "credit auto": "credit-auto", "pret auto": "credit-auto", loa: "credit-auto", lld: "credit-auto", "pret etudiant": "credit-etudiant" };
const PAR_NOM = Object.fromEntries(CLASSES.map((c) => [plat(c.nom), c.id])), COURTS = Object.fromEntries(CLASSES.filter((c) => /\(/.test(c.nom)).map((c) => [plat(c.nom.replace(/\(.*$/, "")), c.id]));
const ENV = { ...Object.fromEntries(ENVELOPPES.map((e) => [plat(e.nom), e.id])), cto: "cto", "compte titre": "cto", "compte titres ordinaire": "cto", assurancevie: "assurance-vie", "assurance vie luxembourgeoise": "assurance-vie", livrets: "livret", crypto: "crypto", wallet: "crypto", scpi: "scpi", "plan epargne en actions": "pea", "plan d epargne en actions": "pea", "plan epargne retraite": "per", "per individuel": "per" };
function classeLue(v, dette) {
  const t = plat(v.type), n = plat(v.nom); if (!t) return dette ? (/immo|maison|appart|logement/.test(n) ? "credit-immo" : /auto|voiture|loa/.test(n) ? "credit-auto" : /etudi/.test(n) ? "credit-etudiant" : "autre-dette") : classeDuNom(v.nom) || null;
  if (/^crypto/.test(t)) return /\b(?:bitcoin|btc)\b/.test(n) ? "bitcoin" : /\b(?:ethereum|eth)\b/.test(n) ? "ethereum" : "altcoin"; const c = PAR_NOM[t] || (Object.hasOwn(AUTRES_NOMS, t) ? AUTRES_NOMS[t] : null) || COURTS[t] || CLASSES.find((x) => x.id === t.replace(/ /g, "-"))?.id || classeDuNom(v.type) || classeDuNom(v.nom);
  const x = c && CLASSES.find((y) => y.id === c); return x ? (!!x.dette === dette ? c : dette ? "autre-dette" : null) : dette ? "autre-dette" : null;
}

/** futur : m est un mois qui n'a pas commencé. Ses soldes se notent le moment venu, tout le reste se prépare. */
export function proposer(E, m, { lignes }, { parcours = "budget", jour, id }) {
  const mois = [], patrimoine = [], refus = [], avis = [], neufs = [], P = E.personnes || [], niveau = { budget: 0, epargne: 1, patrimoine: 2 }[parcours] ?? 0, futur = !!m && !m.genere && m.cle > jour.slice(0, 7), le0 = new Date(`${jour}T12:00`); let k = 0;
  const mettre = (quoi, nom, etat, dit, sur, faire, plus = {}) => mois.push({ id: `r${k++}`, quoi, nom, etat, dit: dit.filter(Boolean), sur: etat !== "pareil" && sur, faire, ...plus }), non = (l, raison) => refus.push({ texte: l.v.nom || l.type, raison });
  // Les personnes d'abord : les comptes et les lignes en dépendent.
  const adultes = P.filter((p) => !p.commun), cites = [...new Map(lignes.filter((l) => l.type === "personne").map((l) => [plat(l.v.nom), l.v.nom.slice(0, 24)])).entries()].filter(([c]) => c && !COMMUN.test(c)), moi = plat(E.prenom || adultes[0]?.nom), seul = adultes.length < 2;
  const qui = new Map(P.map((p) => [plat(p.nom), p.id])), sansNom = seul && adultes[0] && (!moi || !cites.some(([c]) => c === moi)) ? adultes[0].id : null; if (moi && adultes[0] && !qui.has(moi)) qui.set(moi, adultes[0].id);
  cites.forEach(([c, nom], i) => { if (qui.has(c)) return; if (sansNom && i === 0) return void qui.set(c, sansNom); if (!m || m.genere) return void refus.push({ texte: nom, raison: "Ajoute d’abord cette personne avec son compte, dans l’étape « Mes comptes »." }); const p = { id: id(), nom }; neufs.push(p); qui.set(c, p.id); mettre("personne", nom, "neuf", ["Une personne de plus dans le foyer"], true, { p }); });
  const personneDe = (t) => { const c = plat(t); if (!c) return adultes[0]?.id ?? null; if (qui.has(c)) return qui.get(c); const p = [...qui].find(([n]) => n && (n.split(" ").includes(c) || c.split(" ").includes(n))); return p ? p[1] : seul && !neufs.length ? adultes[0]?.id ?? null : null; };
  // Les comptes, avec ceux que cette réponse ajoute.
  const C = (m?.comptes || []).map((c) => ({ id: c.id, nom: c.nom, qui: c.personne, la: true })), nomDe = (c) => { const p = P.find((x) => x.id === c.qui)?.nom || neufs.find((x) => x.id === c.qui)?.nom; return P.length + neufs.length > 1 && p ? `${c.nom}, ${p}` : c.nom; };
  const alias = new Map(), compteDe = (t) => { const c = plat(t); if (!c) return null; if (alias.has(c)) return C.find((x) => x.id === alias.get(c)) || null; const L = C.filter((x) => plat(x.nom) === c), M = L.length ? L : C.filter((x) => { const n = `${plat(x.nom)} ${plat(P.find((p) => p.id === x.qui)?.nom || neufs.find((p) => p.id === x.qui)?.nom)}`; return c.split(" ").every((w) => n.split(" ").includes(w)); }); return M.length === 1 ? M[0] : null; };
  const deja = new Set(), comptes = m ? lignes.filter((x) => x.type === "compte") : [], commun = (v) => COMMUN.test(plat(v.personne)) || (!v.personne && COMMUN.test(plat(v.nom))), aQui = (v) => (commun(v) ? P.find((x) => x.commun)?.id ?? "commun" : personneDe(v.personne));
  // Un compte encore vide, au nom tout simple, attend son solde : le premier que l'IA donne pour cette personne est celui-là, même si elle le nomme autrement.
  const vierge = (p) => { const L = C.filter((x) => x.la && x.qui === p), y = L.length === 1 && !deja.has(L[0].id) && m.comptes.find((x) => x.id === L[0].id); return y && vide(y.solde) && /^compte(?: courant)?$/.test(plat(y.nom)) && !cite(L[0]) ? L[0] : null; }, cite = (c) => comptes.some((l) => plat(l.v.nom) === plat(c.nom) && aQui(l.v) === c.qui);
  for (const l of comptes) {
    const v = l.v, p = aQui(v), c = C.find((x) => plat(x.nom) === plat(v.nom) && (!v.personne || x.qui === p) && !deja.has(x.id)) || compteDe(`${v.nom} ${v.personne || ""}`) || vierge(p), frais = !v.date || (v.date <= jour && Date.parse(jour) - Date.parse(v.date) < 8 * 864e5), dates = v.date ? [`Solde du ${date(v.date)}`] : [], autre = c && plat(c.nom) !== plat(v.nom) && !plat(c.nom).split(" ").some((w) => w.length > 3 && w !== "compte" && plat(v.nom).includes(w)) && `« ${v.nom} » pour ton IA`; if (c && deja.has(c.id)) { non(l, "Ce compte est écrit deux fois."); continue; }
    if (c) {
      deja.add(c.id); alias.set(plat(v.nom), c.id); const x = m.comptes.find((y) => y.id === c.id); if (vide(v.solde) || x?.solde === v.solde) { if (x) mettre("comptes", nomDe(c), "pareil", ["Déjà noté"], false, null); continue; } if (futur) { non(l, "Le solde se notera au début de ce mois-là."); continue; } if (m.genere) { non(l, "Ton mois est déjà lancé : ce solde se change dans « Mettre à jour mes soldes »."); continue; }
      mettre("comptes", nomDe(c), vide(x?.solde) ? "complete" : "change", [vide(x?.solde) ? clair(v.solde) : `${clair(x.solde)} → ${clair(v.solde)}`, autre, ...dates], vide(x?.solde) && frais && !l.flou, { compte: c.id, solde: v.solde });
    } else {
      if (!p) { non(l, "Je ne sais pas à qui est ce compte."); continue; } if (m.genere && vide(v.solde)) { non(l, "Il me faut son solde."); continue; }
      // Cette personne a déjà un compte : deux noms pour le même compte compteraient son argent deux fois. Sauf si l'IA cite aussi l'autre : elle les distingue.
      const dit = C.find((x) => x.la && x.qui === p && !deja.has(x.id) && !cite(x)), solde = futur ? null : v.solde ?? null, n = { id: id(), nom: propre(v.nom, 30), qui: p }; C.push(n); deja.add(n.id); mettre("comptes", nomDe(n), "neuf", [vide(solde) ? "Solde à remplir" : clair(solde), ...(futur ? [] : dates)], !dit && frais && !l.flou, { neuf: { id: n.id, personne: p, nom: n.nom, solde } }, dit ? { doute: `Tu as déjà « ${nomDe(dit)} ». C’est peut-être le même.` } : {});
    }
  }
  // Ce qui rentre, ce qui part, ce qui est prévu. D'abord les lignes qui portent le même nom, puis celles qui disent la même chose autrement : une ligne de l'IA pour une ligne notée, jamais deux.
  const LISTE = { revenu: "revenus", charge: "charges", depense: "depenses" }, L0 = m ? lignes.filter((x) => LISTE[x.type]) : [], ecrites = new Set(), prises = new Map(), pour = new Map(), pareil = (q, n) => (y) => !y.fin && !prises.has(y.id) && plat(y.nom) === n;
  for (const l of L0) { const q = LISTE[l.type], n = plat(l.v.nom), c = compteDe(l.v.compte), T = m[q].filter(pareil(q, n)), x = (T.length > 1 && c && T.find((y) => y.compte === c.id)) || T[0]; if (x) { prises.set(x.id, l); pour.set(l, { x, lien: "nom" }); } }
  for (const l of L0) if (!pour.has(l)) { const q = LISTE[l.type], libres = m[q].filter((y) => !y.fin), J = jumelle(l.v.nom, q === "depenses" ? 0 : Math.abs(l.v.montant ?? 0), libres, { ecart: q === "revenus" ? 0.1 : 0.02, jour: l.v.jour ?? null }), c = compteDe(l.v.compte); if (J?.lien === "meme" && !J.x.unefois && !prises.has(J.x.id) && !(c && J.x.compte && c.id !== J.x.compte && C.find((y) => y.id === J.x.compte)?.qui !== c.qui)) { prises.set(J.x.id, l); pour.set(l, { x: J.x, lien: "meme" }); } else if (J) pour.set(l, { doute: J.x }); }
  const autres = [];
  for (const l of L0) {
    const q = LISTE[l.type], v = l.v, montant = vide(v.montant) ? null : Math.abs(v.montant), n = plat(v.nom), R = pour.get(l), x = R?.x || null, c = compteDe(v.compte), champs = {}, dit = []; let change = false, comble = false;
    const marque = `${q} ${n} ${c && C.length > 1 ? c.id : ""}`; if (ecrites.has(marque)) { non(l, "Cette ligne est écrite deux fois."); continue; } ecrites.add(marque);
    if (!x) {
      if (montant === null) { non(l, "Il manque le montant."); continue; }
      const la = q !== "revenus" && [...(q === "charges" ? m.depenses.filter((y) => !y.fin && y.budget > 0) : m.charges).map((y) => y.nom), ...autres.filter((y) => y.q !== q && y.q !== "revenus").map((y) => y.nom)].find((y) => semblable(y, v.nom) === "meme"); if (la) { non(l, `Déjà noté dans tes ${q === "charges" ? "dépenses prévues" : "charges fixes"}${plat(la) === n ? "" : `, sous le nom « ${la} »`}.`); continue; }
      const cible = c || C[0]; if (!cible) { non(l, "Il faut d’abord un compte."); continue; }
      const double = R?.doute || autres.find((y) => y.q === q && semblable(y.nom, v.nom) === "meme" && !(c && y.compte && y.compte !== c.id)), nom = propre(v.nom, 40); autres.push({ q, nom, compte: c?.id });
      const valeurs = q === "depenses" ? parMois(m, { budget: null, ops: [], compte: cible.id }, montant, le0) : [`${clair(montant)} par mois`, v.jour && le(v.jour)], somme = double && (double.montant ?? (double.budget !== undefined ? prevuVu(double) : null));
      mettre(q, nom, "neuf", [...valeurs, C.length > 1 && nomDe(cible)], !double && !l.flou && montant > 0, { liste: q, neuf: { nom, montant, jour: q === "depenses" ? null : v.jour ?? null, compte: cible.id } }, double ? { doute: `Ressemble à « ${double.nom} »${somme > 0 ? `, ${clair(somme)}` : ""}, ${double.id ? "déjà noté" : "dans la même réponse"}.` } : {}); continue;
    }
    // Un budget lu dans un relevé, ou repris d'une fin de mois (ce qu'il restait à dépenser, pas un mois entier), n'a jamais été dit par la personne : celui-ci le complète.
    const bout = futur && q === "depenses" && E.mois[m.reprise]?.partiel ? E.mois[m.reprise].depenses.find((y) => y.id === x.id) : null, devine = q === "depenses" && ((!!x.leger && x.leger.a === x.budget) || (!!bout && !Number.isFinite(bout.mois) && bout.budget === x.budget)), a = q === "depenses" ? (x.budget === null || devine ? null : prevuVu(x)) : x.montant; if (montant !== null && a !== montant) { champs.montant = montant; const mots = q === "depenses" ? parMois(m, x, montant, le0) : [clair(montant)]; if (vide(a)) { comble = true; dit.push(...mots); } else { change = true; dit.push(`${clair(a)} → ${mots[0]}`, ...mots.slice(1)); } }
    if (q !== "depenses" && v.jour && v.jour !== x.jour) { if (vide(x.jour)) { champs.jour = v.jour; comble = true; dit.push(le(v.jour)); } else { champs.jour = v.jour; change = true; dit.push(`${le(x.jour)} → ${le(v.jour)}`); } }
    const alors = R.lien === "meme" ? [`« ${v.nom} » pour ton IA`] : [];
    // Un seul geste par rangée : ce qui manque d'un côté, ce qui remplace de l'autre.
    if (comble && change) { const manque = {}, autre = {}; for (const y in champs) (vide(y === "montant" ? a : x[y]) ? manque : autre)[y] = champs[y]; mettre(q, x.nom, "complete", [manque.montant !== undefined ? clair(manque.montant) : le(manque.jour), ...alors], !l.flou, { liste: q, ligne: x.id, champs: manque }); mettre(q, x.nom, "change", [...dit.filter((t) => t.includes("→")), ...alors], false, { liste: q, ligne: x.id, champs: autre }); continue; }
    if (!Object.keys(champs).length) mettre(q, x.nom, "pareil", ["Déjà noté"], false, null); else mettre(q, x.nom, change ? "change" : "complete", [...dit, ...alors], !change && !l.flou, { liste: q, ligne: x.id, champs });
  }
  if (m) for (const l of lignes.filter((x) => x.type === "matelas").slice(0, 1)) { const v = l.v.montant; if (niveau < 1 || vide(v) || v < 0) { non({ ...l, v: { nom: "Matelas" } }, niveau < 1 ? "Ton parcours ne s’en sert pas." : "Il manque le montant."); continue; } if (m.matelas === v) mettre("matelas", "Matelas de fin de mois", "pareil", ["Déjà noté"], false, null); else mettre("matelas", "Matelas de fin de mois", vide(m.matelas) ? "complete" : "change", [vide(m.matelas) ? clair(v) : `${clair(m.matelas)} → ${clair(v)}`], vide(m.matelas) && !l.flou, { matelas: v }); }
  // Le patrimoine passe par l'aperçu des imports : mêmes questions, mêmes garde-fous.
  const L = lignes.filter((x) => x.type === "placement" || x.type === "dette"); if (L.length && niveau < 2) refus.push({ texte: `${L.length} ligne${L.length > 1 ? "s" : ""}`, raison: "Ton parcours s’occupe seulement de ton budget." });
  else { const vues = new Set(); for (const l of L) { const x = versLigne(E, l, { jour, personneDe, avis }), k = x && (x.deja || [plat(x.nom), x.isin, x.classe, x.enveloppe || x.fiche.enveloppe, plat(x.plateforme), x.qui].join("|")); if (!x) non(l, "Il manque un montant."); else if (vues.has(k)) non(l, "Cette ligne est écrite deux fois."); else { vues.add(k); delete x.deja; patrimoine.push(x); } } }
  return { mois, patrimoine, refus, avis: [...new Set(avis)], neufs, cle: m?.cle ?? null };
}
// Une IA donne un budget pour le mois entier. Dans un mois déjà entamé, il faut dire ce que ça laisse d'ici la fin : c'est ce chiffre-là qui compte.
function parMois(m, x, montant, jour) {
  const z = budgetDuMois(m, x, montant, jour), deja = depenseVue(z); if (z.mois === undefined) return [`${clair(montant)} par mois`]; if (z.prorata) return [`${clair(montant)} par mois`, `je compte ${clair(z.budget)} d’ici la fin de ce mois-ci`];
  return [`${clair(montant)} pour le mois`, deja > 0 && `${clair(deja)} déjà dépensés`, deja > montant ? "budget dépassé" : deja > 0 && `reste ${clair(resteDe(z))}`];
}
// Une copie où essayer : le mois visé et ceux d'après, les seuls que ces rangées touchent.
const essai = (E, cle) => ({ ...E, personnes: [...(E.personnes || [])], mois: Object.fromEntries(Object.entries(E.mois).filter(([k]) => k >= cle).map(([k, m]) => [k, JSON.parse(JSON.stringify(m))])) });
/** Dans un mois déjà lancé, ce que chaque rangée change à la fin du mois. fin(E) : le montant de fin de mois, tel qu'il s'affiche. prudent : une rangée qui le bouge n'est pas cochée d'avance. */
export function peser(E, cle, rangees, fin, { jour, id, prudent = true }) {
  const avant = fin(E); for (const r of rangees) { if (!r.faire || r.etat === "pareil") continue; r.effet = finAvec(E, cle, [r], fin, { jour, id }) - avant; if (r.effet && prudent) r.sur = false; } return avant;
}
/** La fin du mois une fois ces rangées remplies, ensemble. */
export function finAvec(E, cle, rangees, fin, { jour, id }) { const X = essai(E, cle); appliquerMois(X, cle, JSON.parse(JSON.stringify(rangees)), { jour, id }); return fin(X); }

function versLigne(E, { type, v, flou }, { jour, personneDe, avis }) {
  const dette = type === "dette", classe = classeLue(v, dette), quantite = dette ? null : v.quantite ?? null, valeur = dette ? (vide(v.reste) ? null : Math.abs(v.reste)) : v.valeur ?? null, c = classe && CLASSES.find((x) => x.id === classe), p = personneDe(v.personne), le = v.date && v.date <= jour ? v.date : null, depuis = v.depuis && v.depuis <= jour ? v.depuis : null; let env = dette ? null : ENV[plat(v.compte)] || null; if (c?.contrat && env === null) env = { pea: "pea", "pea-pme": "pea", cto: "cto", "assurance-vie": "assurance-vie", "assurance-vie-lux": "assurance-vie", capitalisation: "assurance-vie", per: "per" }[classe] || null;
  const garder = (o) => Object.fromEntries(Object.entries(o).filter(([, x]) => !vide(x))), l = { nom: v.nom, classe, qui: p, devise: "EUR", date: le, isin: v.isin || null, symbole: null, quantite, prix: quantite ? v.prix ?? (valeur !== null ? valeur / quantite : null) : null, prixAchat: quantite ? v.prixAchat ?? (v.cout ? v.cout / quantite : null) : null, valeur: quantite ? (valeur ?? (v.prix ? Math.round(v.prix * quantite) : null)) : valeur, cout: dette || quantite ? null : v.cout ?? null, taux: v.taux ?? null, enveloppe: env, plateforme: v.etablissement || "", fiche: garder({ depuis, loyer: v.loyer, charges: v.frais, divAn: dette ? null : v.divAn, mensualite: dette ? v.mensualite : null, emprunte: dette ? v.emprunte : null }) };
  // Déjà notée : l'IA complète ce qui manque. Un chiffre plus vieux que le tien, ou sans date, ne remplace rien.
  const N = (E.actifs || []).filter((a) => plat(a.nom) === plat(v.nom) && !!classeDe(a).dette === dette), un = N.length === 1 ? N[0] : null; if (un && !un.enveloppe && l.enveloppe) { l.fiche.enveloppe = l.enveloppe; l.enveloppe = null; }
  const r = rapprocher([l], E.actifs || [], { premier: E.personnes?.[0]?.id })[0], a = r?.actif && E.actifs.find((x) => x.id === r.actif);
  if (a) {
    const parts = aParts(a) && a.quantite > 0, frais = le && (a.maj ? le >= a.maj : Date.parse(jour) - Date.parse(le) < 90 * 864e5); l.classe = a.classe; l.deja = a.id;
    if (parts) { const differe = (l.quantite && Math.abs(l.quantite - a.quantite) > 1e-9) || (l.prix !== null && a.prix !== null && a.prix !== undefined && Math.abs(l.prix - a.prix) > 0.5); if (!l.quantite || !frais) { if (differe && !frais) avis.push(SANS_DATE); const pa = vide(a.prixAchat) ? l.prixAchat ?? (v.prixAchat || (v.cout ? v.cout / a.quantite : null)) : a.prixAchat; Object.assign(l, { quantite: a.quantite, prix: vide(a.prix) ? l.prix ?? v.prix ?? null : a.prix, prixAchat: pa ?? null, date: vide(a.prix) ? le : a.maj || le }); l.valeur = l.prix !== null ? Math.round(l.prix * a.quantite) : null; } }
    else if (!vide(a.valeur) && (l.valeur === null || !frais)) { if (l.valeur !== null && l.valeur !== a.valeur) avis.push(SANS_DATE); l.valeur = a.valeur; l.quantite = null; l.prix = null; l.date = a.maj || le; if (vide(l.cout) && v.cout) l.cout = v.cout; }
  } else if (!le && (l.valeur !== null || l.prix !== null)) avis.push(A_VERIFIER);
  if (flou) avis.push(FLOU); return l.valeur !== null || l.quantite ? l : null;
}
const SANS_DATE = "Certains montants sont différents des tiens, mais ton IA ne dit pas qu’ils sont plus récents : je garde les tiens.", A_VERIFIER = "Ton IA ne donne pas la date de certains montants : compare avec ce que tu vois sur tes comptes.", FLOU = "Ton IA a écrit « environ » pour certains montants : corrige-les si tu connais le chiffre juste.";

// --- écrire ---------------------------------------------------------------------------------------------------------
const uneNeuve = (m, q, n, jour, id, icone) => { const passe = m.cle < jour.slice(0, 7) || (m.cle === jour.slice(0, 7) && n.jour && n.jour <= +jour.slice(8)), ici = m.cle === jour.slice(0, 7) && n.jour, etat = m.apres ? "passe" : m.genere && (passe || (q === "revenus" && !n.jour)) ? "inclus" : q === "charges" || (ici && n.jour > +jour.slice(8)) ? "avenir" : ici && n.jour < +jour.slice(8) ? "inclus" : null; return { id: id(), nom: n.nom, icone, compte: n.compte, montant: n.montant, etat, ...(n.jour ? { jour: n.jour } : {}) }; };
export function appliquerMois(E, cle, rangees, { jour, id, icone = () => null }) {
  const cree = new Map(); let fait = 0; const M = () => E.mois[cle];
  for (const { faire: f } of rangees) {
    if (!f || !M()) continue; const m = M(), sien = (c) => (m.comptes.some((x) => x.id === c) ? c : m.comptes[0]?.id ?? null);
    if (f.p) { E.personnes.push({ id: f.p.id, nom: f.p.nom, couleur: (E.personnes.length % 6) + 1 }); cree.set(f.p.id, true); fait++; continue; }
    if (f.neuf && !f.liste) { let p = f.neuf.personne; if (p === "commun") { p = E.personnes.find((x) => x.commun)?.id; if (!p) { p = id(); E.personnes.push({ id: p, nom: "Commun", couleur: 5, commun: true }); } } else if (!E.personnes.some((x) => x.id === p)) p = E.personnes[0]?.id; m.comptes = [...m.comptes, { id: f.neuf.id, personne: p, nom: f.neuf.nom, solde: f.neuf.solde, ...(f.neuf.solde !== null && !m.apres ? { soldeLe: jour } : {}), ...(m.genere ? { neuf: Date.now() } : {}) }]; fait++; continue; }
    if (f.compte) { if (!m.apres) Object.assign(m, dejaDedans(m, f.compte, jour)); m.virementsFaits = virementsVus(m, f.compte); m.comptes = m.comptes.map((x) => (x.id === f.compte ? { ...x, solde: f.solde, ...(m.apres ? {} : { soldeLe: jour }) } : x)); fait++; continue; }
    if (f.matelas !== undefined) { m.matelas = f.matelas; fait++; continue; }
    if (f.neuf) {
      const n = { ...f.neuf, compte: sien(f.neuf.compte) }; if (f.liste !== "depenses") ajouterSuite(E.mois, cle, f.liste, uneNeuve(m, f.liste, n, jour, id, icone(n.nom, f.liste) || (f.liste === "charges" ? "receipt" : "banknote")));
      else { const vide0 = mettreComptes({ id: id(), nom: n.nom, icone: icone(n.nom, f.liste) || "tag", budget: null, ops: [] }, [n.compte]), x = mettreBudget(vide0, n.montant), poser = (L, y) => { const i = L.findIndex((d) => d.fin); return i < 0 ? [...L, y] : [...L.slice(0, i), y, ...L.slice(i)]; }; dansLaSuite(E.mois, cle, (y) => ({ ...y, depenses: poser(y.depenses, y.cle === cle ? budgetDuMois(m, vide0, n.montant, new Date(`${jour}T12:00`)) : { ...mettreComptes(x, comptesDe(x).filter((c) => y.comptes.some((z) => z.id === c))), ops: [] }) })); }
      fait++; continue;
    }
    const x = m[f.liste].find((y) => y.id === f.ligne); if (!x) continue; const { montant, jour: j } = f.champs;
    if (f.liste === "depenses") m.depenses = m.depenses.map((y) => (y === x ? budgetDuMois(m, (({ leger, ...z }) => z)(y), montant, new Date(`${jour}T12:00`)) : y));
    else { if (montant !== undefined && !x.unefois) changerSuite(E.mois, cle, f.liste, x.id, { montant }, { des: cle }); if (j && !x.unefois) changerSuite(E.mois, cle, f.liste, x.id, { jour: j }, { des: cle }); const n = M(); n[f.liste] = n[f.liste].map((y) => { if (y.id !== x.id) return y; const z = { ...y, ...(montant !== undefined ? { montant } : {}), ...(j ? { jour: j } : {}) }; if (j && f.liste === "charges" && !estPassee(z)) delete z.main; return z; }); }
    fait++;
  }
  return { fait };
}
