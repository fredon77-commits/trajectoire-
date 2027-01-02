// Achats, ventes, revenus et frais d'un actif. Fonctions pures : elles rendent un nouvel actif, l'ancien ne bouge pas.
// Un mouvement : { id, d: "AAAA-MM-JJ" ou null si inconnue, t: "achat" | "vente" | "revenu" | "frais", q, prix, montant } (centimes, prix à l'unité avec décimales).
//   Pour une ligne sans parts (livret, contrat, maison), seul montant compte : achat = versement, vente = retrait.
//   contre (crypto, facultatif) : une vente "echange" (contre une autre crypto), "paiement" (un achat payé en crypto) ou "non" (ni l'un ni l'autre) ; un achat "echange" (reçu contre une autre crypto). Absent : en euros. globale : la valeur de toutes les cryptos juste avant la vente. Voir fiscal-crypto.js.
//   reste (bien vendu en partie) : la valeur de ce qui reste. pro : le coût de la part sortie est calculé à la proportion, pas donné par la personne.
//   Sur une ligne avec des parts, un achat sans q est un montant versé alors qu'aucun prix n'est connu : il compte pour ce montant. Au premier prix, il devient des parts (compterAttente).
//   initial : l'achat de départ, repris des champs quantite, prixAchat ou cout. dv : ce que le mouvement a changé à la valeur du jour.
import { somme } from "./budget.js";
import { CLASSES, ENVELOPPES } from "../contenu/classes.js";

const PAR_ID = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
// a.genre : un type nommé par la personne (« Club deal »). Il garde les règles de sa famille, seul son nom change.
/** Un compte courant ou un compte chez un courtier qui verse des intérêts. Son solde est déjà dans le mois : la ligne ne vaut rien, elle garde seulement ce qu’il verse (champ verse). */
export const REMUNERE = "Compte rémunéré", remunere = (a) => a?.classe === "autre" && a.genre === REMUNERE;
const GENRES = new Map(), nommee = (c, genre) => { const k = `${c.id}|${genre}`; if (!GENRES.has(k)) GENRES.set(k, { ...c, nom: genre, genre: true, ...(genre === REMUNERE ? { icone: "percent" } : {}) }); return GENRES.get(k); };
export const classeDe = (a) => { const c = PAR_ID[a.classe] || PAR_ID.autre; return a.genre ? nommee(c, a.genre) : c; };
const JOUR = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, TYPES = ["achat", "vente", "revenu", "frais"], net = (q) => (Math.abs(q) < 1e-9 ? 0 : +q.toFixed(10));
// L'argent de tous les jours est dans le patrimoine, pas dans les placements.
export const enPlacement = (c) => !!c.financier && c.groupe !== "disponible"; // comme sur la page Patrimoine : un livret est de l’épargne, pas un placement
const TOUS_LES_JOURS = new Set(["compte-courant", "especes", "neobanque"]);
/** Le capital financier : les livrets et tous les placements, crypto comprise. Sans l'argent de tous les jours, sans l'immobilier, sans les crédits. */
export const enCapital = (c) => !!c.financier && !c.dette && !TOUS_LES_JOURS.has(c.id);
export const jourDe = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), eur = (c) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: c % 100 ? 2 : 0 }), qte = (q) => q.toLocaleString("fr-FR", { maximumFractionDigits: 8 });

export const aParts = (a) => a.quantite > 0 || !!a.ops?.some((o) => o.q > 0);
// L'argent versé entre-t-il dans la valeur ? Oui pour un livret ou un contrat, non pour une maison ou un objet : leur valeur s'estime.
const entre = (a) => { const c = classeDe(a); return !aParts(a) && c.financier && !c.dette; };
// Les frais sont-ils à retirer du gain ? Oui pour des parts, un bien ou un objet. Non quand ils sont déjà sortis de la valeur (livret, contrat).
export const fraisAPart = (a) => !entre(a);
// Les intérêts restent-ils dedans ? Ils sont alors déjà dans la valeur, on ne les compte pas une deuxième fois.
export const interetsDedans = (a) => { const c = classeDe(a); return !aParts(a) && (c.contrat || /^garanti/.test(c.nature || "")); };

const montantDe = (o) => nb(o.montant) ?? (nb(o.q) !== null && nb(o.prix) !== null ? Math.round(o.q * o.prix) : null);
const contreValide = (o) => (o.t === "vente" ? ["euros", "echange", "paiement", "non"] : o.t === "achat" ? ["echange"] : []).includes(o.contre);
// Une ligne suivie en euros, sans nombre de parts : ce que la part vendue avait coûté, si on le sait. Sans lui, une vente n'est que de l'argent repris.
export const coutVendu = (o) => (o.t === "vente" && !(o.q > 0) && nb(o.cout) >= 0 ? nb(o.cout) : null);
/** Ce qu'il y a de gain dans un retrait : retrait × gain ÷ valeur. Un seul calcul, le même dans la fiche, dans l'impôt à prévoir et dans les totaux. null : il manque la valeur ou le total versé. */
export function partRetrait(m, valeur, verse) { if (!(m > 0) || !(valeur > 0) || nb(verse) === null) return null; const cout = Math.round((m * verse) / valeur); return { cout, gain: m - cout }; }
// Par date, puis dans l'ordre où la personne les a notés : vendre puis racheter le même jour n'est pas racheter puis vendre. Une vente qui dépasse attend les achats de son jour.
function ranger(ops) {
  const L = ops.map((o, i) => [o, i]).sort(([a, i], [b, j]) => (b.initial ? 1 : 0) - (a.initial ? 1 : 0) || ((a.d || "") < (b.d || "") ? -1 : (a.d || "") > (b.d || "") ? 1 : 0) || i - j).map(([o]) => o), R = []; let q = 0;
  while (L.length) { let k = 0; if (L[0].t === "vente" && L[0].q && net(L[0].q - q) > 0) { k = L.findIndex((o) => o.d === L[0].d && o.t === "achat"); if (k < 0) k = 0; } const [o] = L.splice(k, 1); q = o.t === "achat" ? net(q + (o.q || 0)) : o.t === "vente" ? Math.max(0, net(q - (o.q || 0))) : q; R.push(o); }
  return R;
}

// Les mouvements d'une ligne. Sans aucun mouvement noté, ses champs actuels comptent comme un seul achat.
export function opsDe(a) {
  if (a.ops?.length) return ranger(a.ops);
  if (classeDe(a).dette || !(a.quantite > 0 || a.valeur || a.cout)) return [];
  const q = a.quantite > 0 ? a.quantite : null;
  return [{ id: "depart", d: a.depuis || null, t: "achat", q, prix: q ? nb(a.prixAchat) : null, montant: q ? (nb(a.prixAchat) ? Math.round(q * a.prixAchat) : null) : nb(a.cout) || null, initial: true }];
}

// Un montant versé sur une ligne avec des parts, sans quantité connue : il attend, à part.
export const enAttente = (o, parts) => parts && o.t === "achat" && !o.initial && !(o.q > 0) && nb(o.montant) > 0;
// Déroule les mouvements au prix de revient moyen pondéré. Tout est en centimes entiers : latent + encaissé tombe juste.
export function derouler(ops, parts) {
  let q = 0, attente = 0, cout = 0, encaisse = 0, revenus = 0, frais = 0, mise = 0, recupere = 0, echVendu = 0, echRecu = 0, flou = false, flouPris = false, pris = 0, erreur = null, depuis = null;
  for (const o of ranger(ops)) {
    const m = montantDe(o);
    if (o.t === "revenu") { revenus += m || 0; continue; } if (o.t === "frais") { frais += m || 0; continue; }
    if (enAttente(o, parts)) { if (o.d && (!depuis || o.d < depuis)) depuis = o.d; attente += m; mise += m; continue; }
    if (o.t === "achat") {
      if (o.d && (!depuis || o.d < depuis)) depuis = o.d; if (m === null) { flou = true; flouPris ||= true; } else { cout += m; mise += m; if (o.contre === "echange") echRecu += m; } if (parts) q = net(q + (o.q || 0)); continue;
    }
    recupere += m || 0; if (o.contre === "echange") echVendu += m || 0; // échangé contre une autre crypto : rien n'est revenu en euros
    if (!parts) { const c = coutVendu(o); if (c === null) cout -= m || 0; else { pris += (m || 0) - c; cout -= c; } continue; } // coût de la part vendue connu : le gain est pris tout de suite
    if (net(o.q - q) > 0) { erreur ??= { q, o }; }
    const part = net(q - o.q) <= 0 ? cout : Math.round((cout * o.q) / q);
    if (flou) flouPris = "vendu"; else encaisse += (m || 0) - part;
    cout -= part; q = Math.max(0, net(q - o.q)); if (!q) { cout = 0; flou = false; }
  }
  return { q, attente, pris, cout: flou ? null : cout, encaisse: flouPris === "vendu" ? null : encaisse, revenus, frais, mise: flouPris ? null : mise, recupere, echVendu, echRecu, depuis: opsSansDate(ops) ? null : depuis, erreur };
}
/** Le prix qui sert à compter une ligne en parts : le dernier vu, sinon le prix d'achat moyen. null : aucun. */
export const prixCompte = (a) => { if (nb(a.prix) !== null) return a.prix > 0 ? a.prix : null; const { pru } = etatDe(a); return pru > 0 ? pru : null; };
// Les versements qui attendaient un prix deviennent des parts, à ce prix : la valeur de la ligne ne change pas.
function compterAttente(a) {
  if (!a.ops?.some((o) => enAttente(o, aParts(a)))) return a; const prix = prixCompte(a); if (!prix) return a;
  return aligner(a, a.ops.map((o) => (enAttente(o, true) ? { ...o, q: net(o.montant / prix), prix, seul: true } : o)));
}
const opsSansDate = (ops) => ops.some((o) => o.t === "achat" && !o.d);

// Depuis le tout début, ventes d'avant le suivi comprises. investi et rendu : sans les échanges entre cryptos. realise : null dès qu'un prix d'achat manque.
const depuisLeDebut = (a, r, encaisse) => { const v = avantDe(a); return { avant: v, investi: r.mise === null ? null : r.mise - r.echRecu + (v?.mise || 0), rendu: r.recupere - r.echVendu + (v?.recupere || 0), realise: encaisse === null || v?.flou ? null : encaisse + (v?.gain || 0) }; };
/** Ce qui a été vendu avant que la ligne soit suivie ici. a.avant = { recupere (centimes, net de frais), mise? (prix d'achat des parts vendues alors, si on le connaît), partiel? (true : cette mise est un total recopié, on ne sait pas la part exacte des ventes), le, note (la source) }.
 * -> { recupere, mise, gain, flou, le, note } ou null. flou : le prix d'achat manque, donc aucun gain n'est calculé. Jamais compté dans le gain de la ligne ni dans l'impôt : le bouclier seul le montre. */
export const avantDe = (a) => { const v = a.avant; if (!v || !(nb(v.recupere) > 0)) return null; const mise = nb(v.mise) > 0 ? v.mise : null; const flou = mise === null || v.partiel === true; return { recupere: v.recupere, mise, gain: flou ? null : v.recupere - mise, flou, le: v.le || null, note: v.note || "" }; };

// Tout ce qu'on sait d'une ligne. null : inconnu. latent = gain des parts gardées, encaisse = gain déjà pris, total = tout compris.
export function etatDe(a) {
  const parts = aParts(a), ops = opsDe(a), r = derouler(ops, parts), c = classeDe(a), seul = !a.ops?.length;
  const q = parts ? (seul ? a.quantite : r.q) : null, pru = parts ? (seul ? nb(a.prixAchat) || null : r.cout !== null && r.q ? r.cout / r.q : null) : null, prix = parts ? nb(a.prix) : null, sansPrix = parts && q > 0 && prix === null;
  const valeur = r.attente + (!parts ? a.valeur || 0 : prix !== null || pru ? Math.round(q * (prix ?? pru)) : a.valeur || 0);
  let { cout, encaisse } = r; if (cout !== null) cout += r.attente;
  if (!parts && cout !== null) { if (!a.valeur && r.recupere) { encaisse = r.recupere - r.mise; cout = 0; } else { encaisse = r.pris + Math.max(0, -cout); cout = Math.max(0, cout); } }
  if (!parts && cout === null && r.recupere) encaisse = null; // sans coût connu, un retrait ou une vente ne dit pas « 0 € de gain »
  if (c.dette) cout = encaisse = null; const inconnue = parts ? q > 0 && prix === null && !pru && !a.valeur : nb(a.valeur) === null; // valeur 0 pour les sommes, mais à dire « à compléter »
  const latent = cout === null || sansPrix || (!cout && !valeur && !r.mise) ? null : valeur - cout, autres = (interetsDedans(a) ? 0 : r.revenus) - (fraisAPart(a) ? r.frais : 0);
  const total = latent === null || encaisse === null ? null : latent + encaisse + autres;
  return { parts, q, attente: r.attente, pru, prix, sansPrix, valeur, cout, latent, latentPct: latent !== null && cout ? (latent / cout) * 100 : null, encaisse, revenus: r.revenus, frais: r.frais, total, totalPct: total !== null && r.mise ? (total / r.mise) * 100 : null, mise: r.mise, recupere: r.recupere, echVendu: r.echVendu, echRecu: r.echRecu, depuis: r.depuis, inconnue, ops, ...depuisLeDebut(a, r, encaisse) };
}

// --- écrire ------------------------------------------------------------------------------------------
const poser = (a, x) => { const r = { ...a }; for (const k in x) if (x[k] !== null || k in a) r[k] = x[k]; return r; };
const refus = (champ, erreur) => ({ ok: false, champ, erreur });
const fraisCompris = (o) => fraisOp(o) > 0; // la ligne simple n'a pas de place pour les frais : ils passent dans le prix d'achat
// Réaligne quantité, prix de revient et coût sur les mouvements. Il ne reste que l'achat de départ : on revient aux champs simples.
function aligner(a, ops) {
  const parts = aParts({ ...a, ops });
  if (ops.length === 1 && ops[0].initial) { const o = ops[0], { ops: _, ...r } = a; return poser(r, parts ? { quantite: o.q, prixAchat: fraisCompris(o) ? o.montant / o.q : o.prix, depuis: o.d } : { cout: o.montant, depuis: o.d }); }
  const r = derouler(ops, parts); return poser({ ...a, ops: ranger(ops) }, parts ? { quantite: r.q, prixAchat: r.cout !== null && r.q ? r.cout / r.q : null } : { cout: r.cout === null ? null : Math.max(0, r.cout) });
}
const valide = (a, ops) => { const { erreur } = derouler(ops, aParts({ ...a, ops })); return erreur ? refus("q", erreur.q ? `Tu avais ${qte(erreur.q)} ${erreur.q > 1 ? "parts" : "part"} à cette date : impossible d’en vendre ${qte(erreur.o.q)}.` : "Tu n’avais aucune part à cette date : note d’abord l’achat.") : null; };

// Un prix très loin du dernier prix connu (vendu à un ami, frais compris, autre monnaie) reste celui du mouvement : il ne devient pas le prix de toute la ligne.
export const prixLoin = (a, prix, d) => a.prix > 0 && prix > 0 && !!a.maj && Math.abs(prix / a.prix - 1) > (Math.abs(Date.parse(d) - Date.parse(a.maj)) <= 7 * 864e5 ? 0.25 : 0.6);
// attente : true pour un versement dont la quantité n'est pas connue (une ligne avec des parts). reste : ce que vaut encore un bien vendu en partie.
// prix : false quand le prix du mouvement n'apprend rien (versement coché au prix déjà connu). Le mouvement garde alors seul : true, et sa date ne donne pas de cours.
// Ce qu'on sait d'un dividende, en plus de son montant : son nom (ce qui l'a versé), le nombre de parts, l'impôt déjà retenu (compris dans le montant, qui est avant impôt).
const precis = (o) => { const nom = typeof o.nom === "string" ? o.nom.trim().slice(0, 60) : ""; return { ...(nom ? { nom } : {}), ...(nb(o.parts) > 0 ? { parts: o.parts } : {}), ...(nb(o.impot) > 0 && o.impot < nb(o.montant) ? { impot: Math.round(o.impot) } : {}) }; };
// Sorti d'un contrat, l'argent arrive souvent sans l'impôt, déjà gardé par l'assureur ou la banque. arrive : ce qui est vraiment arrivé sur le compte, quand ce n'est pas tout le montant.
const arriveDe = (o) => (o.t === "vente" && nb(o.arrive) !== null && o.arrive >= 0 && o.arrive < nb(o.montant) ? { arrive: Math.round(o.arrive) } : {});
export function ajouterOp(a, op, { jour = jourDe(), prix: noterPrix = true, base } = {}) {
  const depart = base || opsDe(a), parts = aParts(a) || (!depart.length && op.q > 0), attend = parts && op.t === "achat" && op.attente === true && !(op.q > 0), reste = op.t === "vente" && !parts && !classeDe(a).financier && nb(op.reste) >= 0 ? nb(op.reste) : null, o = { id: String(op.id), d: op.d || null, t: op.t, q: parts && ["achat", "vente"].includes(op.t) ? nb(op.q) : null, prix: null, montant: nb(op.montant), ...(op.initial ? { initial: true } : {}), ...(op.estime === true && op.t === "achat" && op.q > 0 ? { estime: true } : {}), ...(op.t === "revenu" && op.src ? { src: String(op.src) } : {}), ...(op.t === "revenu" ? precis(op) : {}), ...(contreValide(op) ? { contre: op.contre } : {}), ...(op.t === "vente" && nb(op.globale) > 0 ? { globale: Math.round(op.globale) } : {}), ...(!parts && coutVendu(op) !== null ? { cout: Math.round(op.cout), ...(op.pro ? { pro: true } : {}) } : {}), ...arriveDe(op), ...(reste !== null ? { reste: Math.round(reste) } : {}) };
  if (!TYPES.includes(o.t)) return refus("t", "Choisis un achat, une vente, un revenu ou des frais.");
  if (o.d ? !JOUR.test(o.d) || o.d > jour : !o.initial) return refus("d", o.d ? "Cette date n’est pas encore passée, ou elle n’existe pas." : "Il manque la date.");
  if (attend) o.q = null; else if (o.q !== null || (parts && !["revenu", "frais"].includes(o.t))) {
    if (!(o.q > 0)) return refus("q", "Il manque la quantité."); o.prix = nb(op.prix);
    if (o.prix === null && o.montant !== null) o.prix = o.montant / o.q; if (o.montant === null && o.prix !== null) o.montant = Math.round(o.q * o.prix);
    if (o.montant === null && !o.initial) return refus("prix", "Il manque le prix ou le montant.");
    if (o.prix < 0) return refus("prix", "Un prix négatif ne se note pas ici.");
  }
  if (o.montant !== null) o.montant = Math.round(o.montant);
  if (o.montant < 0 || ((!parts || attend) && !(o.montant > 0) && !o.initial) || o.montant > 1e11) return refus("montant", o.montant < 0 ? "Un montant négatif ne se note pas ici." : o.montant ? "Ce montant est trop grand." : "Il manque le montant.");
  // Un mouvement plus récent que la dernière mise à jour change aussi la valeur du jour. Un vieux mouvement complète seulement l'histoire.
  let r = { ...a }; const recent = o.d && ((!parts && a.compte) || o.d >= ((!parts && a.vu) || a.maj || (depart.length ? jour : o.d)));
  // Ce qu'avait coûté la part sortie, à la proportion : d'un contrat dont la valeur bouge, ou d'un bien vendu en partie. Un livret ne rend que ce qu'on y a mis.
  if (o.t === "vente" && !parts && o.cout === undefined) { const x = reste !== null ? partRetrait(o.montant, o.montant + reste, etatDe({ ...a, ops: depart }).cout) : recent && entre(a) && classeDe(a).nature !== "garanti" && o.montant <= a.valeur ? partRetrait(o.montant, a.valeur, etatDe({ ...a, ops: depart }).cout) : null; if (x) Object.assign(o, { cout: x.cout, pro: true }); }
  const ops = [...depart, o], non = valide(a, ops); if (non) return non;
  if (parts && o.prix && ["achat", "vente"].includes(o.t) && (!noterPrix || (recent && prixLoin(a, o.prix, o.d)))) o.seul = true;
  if (parts) { if (!o.seul && recent && o.prix && ["achat", "vente"].includes(o.t) && (o.prix !== a.prix || o.d !== a.maj)) { o.av = { prix: a.prix ?? null, maj: a.maj ?? null }; r.prix = o.prix; r.maj = o.d; } }
  else if (recent && !o.initial) {
    const v = a.valeur || 0, dv = !v && o.t === "achat" ? o.montant : o.t === "vente" ? (entre(a) ? -o.montant : (reste ?? 0) - v) : entre(a) && o.t === "achat" ? o.montant : o.t === "revenu" && interetsDedans(a) ? o.montant - (o.impot || 0) : o.t === "frais" && entre(a) ? -Math.min(v, o.montant) : 0;
    if (v + dv < 0) return refus("montant", `Il n’y a que ${eur(v)} sur cette ligne.`);
    if (dv) { o.dv = dv; r.valeur = v + dv; }
  }
  r = aligner(r, ops); return { ok: true, a: o.av ? suivre(r, o.d) : r };
}
export function retirerOp(a, idOp, { suite = false } = {}) {
  const ops = opsDe(a), o = ops.find((x) => x.id === idOp); if (!o) return refus("id", "Ce mouvement n’existe plus.");
  const reste = ops.filter((x) => x !== o), non = suite ? null : valide({ ...a, quantite: aParts(a) ? 1 : null }, reste); if (non) return refus("q", "Des ventes viennent après ce mouvement : modifie-les ou retire-les d’abord.");
  const r = { ...a }; if (o.dv) r.valeur = Math.max(0, (a.valeur || 0) - o.dv);
  if (o.av && a.prix === o.prix && a.maj === o.d) { r.prix = o.av.prix; if (o.av.maj) r.maj = o.av.maj; else delete r.maj; if (r.suivi) r.suivi = r.suivi.filter(([d, v]) => d !== o.d || v !== o.prix); if (r.suivi && !r.suivi.length) delete r.suivi; }
  if (!reste.length) return { ok: true, a: poser({ ...r, ops: [] }, aParts(a) ? { quantite: 0, prixAchat: null } : { cout: null }) };
  return { ok: true, a: aligner(r, reste) };
}
export function modifierOp(a, idOp, op, o = {}) {
  const avant = opsDe(a).find((x) => x.id === idOp); if (!avant) return refus("id", "Ce mouvement n’existe plus.");
  const { dv, av, ...garde } = avant, neuf = { ...garde, ...op, id: idOp }; if (avant.initial) neuf.initial = true; if (op.estime !== true && (nb(op.q) !== null || nb(op.prix) !== null)) delete neuf.estime; // écrit à la main : ce n’est plus une estimation
  if (enAttente(avant, aParts(a)) && !(nb(neuf.q) > 0)) neuf.attente = true; // le montant se corrige sans connaître la quantité
  if (avant.pro && nb(op.cout) === null) { if (nb(neuf.reste) !== null) { delete neuf.cout; delete neuf.pro; } else neuf.cout = avant.montant ? Math.round((avant.cout * (nb(neuf.montant) || 0)) / avant.montant) : avant.cout; } // la proportion reste la même
  if (aParts(a) && nb(op.montant) === null && (nb(op.q) !== null || nb(op.prix) !== null) && nb(neuf.q) !== null && nb(neuf.prix) !== null) neuf.montant = avecFrais(neuf, Math.max(0, fraisOp(avant) || 0)); // le total suit, les frais restent
  if (neuf.initial) { // l'achat de départ se corrige sur place : la valeur du jour ne bouge pas
    const parts = aParts(a), q = nb(neuf.q), prix = nb(neuf.prix), montant = parts && prix !== null && !(fraisOp({ ...neuf, t: "achat" }) >= 0) ? Math.round(q * prix) : nb(neuf.montant);
    if (parts && !(q > 0)) return refus("q", "Il manque la quantité."); if (prix < 0 || montant < 0) return refus("montant", "Un montant négatif ne se note pas ici.");
    if (neuf.d && (!JOUR.test(neuf.d) || neuf.d > (o.jour || jourDe()))) return refus("d", "Cette date n’est pas encore passée, ou elle n’existe pas.");
    const ops = opsDe(a).map((x) => (x.id === idOp ? { ...x, d: neuf.d || null, q: parts ? q : null, prix: parts ? prix ?? (montant !== null ? montant / q : null) : null, montant } : x)), non = valide(a, ops); return non || { ok: true, a: aligner(a, ops) };
  }
  const sans = retirerOp(a, idOp, { suite: true }).a, base = opsDe(a).filter((x) => x.id !== idOp); return ajouterOp(base.length || !aParts(a) ? { ...sans, ops: base } : sans, neuf, { ...o, base });
}
// Quantité, prix, montant : deux suffisent, le troisième se calcule. dernier : les deux champs que la personne vient de toucher.
export function completerOp({ q = null, prix = null, montant = null }, dernier = []) {
  const a = (k) => dernier.includes(k), libre = ["montant", "prix", "q"].find((k) => !a(k)) || "montant", x = { q: nb(q), prix: nb(prix), montant: nb(montant) };
  if (libre === "montant" && x.q !== null && x.prix !== null) x.montant = Math.round(x.q * x.prix);
  if (libre === "prix" && x.q > 0 && x.montant !== null) x.prix = +(x.montant / x.q).toFixed(8);
  if (libre === "q" && x.prix > 0 && x.montant !== null) x.q = net(x.montant / x.prix);
  return x;
}

// Ce qui sépare le total de quantité × prix : les frais. Un achat coûte plus, une vente rapporte moins. null : il manque un chiffre. Négatif : les trois se contredisent. Un centime d'arrondi ne compte pas.
export function fraisOp({ t, q, prix, montant }) {
  if (!(nb(q) > 0) || nb(prix) === null || nb(montant) === null) return null; const f = (t === "vente" ? -1 : 1) * (Math.round(montant) - Math.round(q * prix)); return Math.abs(f) <= 1 ? 0 : f;
}
const avecFrais = (o, frais) => Math.round(o.q * o.prix) + (o.t === "vente" ? -frais : frais);
// Ce que la personne a donné, avec ce qui se déduit. La quantité donnée ne change jamais : l'écart est des frais, et si les trois se contredisent, c'est le prix ou le total (le moins récent dans ordre) qui cède.
export function chiffrerOp({ q = null, prix = null, montant = null }, ordre = [], vente = false) {
  const x = { q: nb(q), prix: nb(prix), montant: nb(montant) }, la = ["q", "prix", "montant"].filter((k) => x[k] !== null), t = vente ? "vente" : "achat";
  if (la.length < 2) return { ...x, frais: 0 }; if (la.length === 2) return { ...completerOp(x, la), frais: 0 };
  const frais = fraisOp({ ...x, t }); if (frais >= 0 && frais !== null) return { ...x, frais };
  return { ...completerOp(x, ["q", ordre.lastIndexOf("montant") < ordre.lastIndexOf("prix") ? "prix" : "montant"]), frais: 0 };
}

// --- la valeur du jour ------------------------------------------------------------------------------------
const valeurSuivie = (a) => (aParts(a) ? nb(a.prix) : nb(a.valeur));
/** Une ligne notée en montant qui passe en parts, ou l'inverse : son historique change d'unité avec elle. Sinon un total passé se lirait comme le prix d'une part. */
export const enUnites = (a, avant) => { const p = aParts(a), q = (p ? a : avant)?.quantite; return !a.suivi?.length || p === aParts(avant) || !(q > 0) ? a : { ...a, suivi: a.suivi.map(([d, v]) => [d, p ? v / q : Math.round(v * q)]) }; };
// Un crédit dont la personne écrit le reste à payer : les mensualités déjà comptées sont dedans (credits.js). S'il a baissé d'une mensualité ou un peu plus, celle du mois l'est aussi.
function resteEcrit(a, v, jour) {
  const dif = (a.valeur || 0) - Math.round(v), cle = jour.slice(0, 7); if (!dif || nb(a.valeur) === null) return {}; const P = (a.paye || []).filter((p) => dif > 0 || p.cle !== cle).map((p) => ({ ...p, capital: 0 })), mois = a.maj ? (+cle.slice(0, 4) - +a.maj.slice(0, 4)) * 12 + +cle.slice(5) - +a.maj.slice(5, 7) : 0;
  if (dif > 0 && a.mensualite > 0 && dif <= a.mensualite * 1.02 * (mois + 1) && !P.some((p) => p.cle === cle && !p.plus)) P.push({ id: `${cle}-main`, cle, capital: 0, main: true }); return P.length || a.paye ? { paye: P.slice(-36) } : {};
}
// Un prix (ou une valeur) vu aujourd'hui. Les mouvements d'avant sont désormais compris dedans.
export function valoriser(a, v, jour = jourDe()) {
  const { compte, ...b } = a, r = { ...b, ...(classeDe(a).dette ? resteEcrit(a, v, jour) : {}), maj: jour }; /* compte : la personne vient d’écrire ce montant elle-même */ if (aParts(a)) r.prix = v; else { r.valeur = Math.round(v); if (r.vu) r.vu = jour; }
  if (r.ops) r.ops = r.ops.map(({ dv, av, ...o }) => o);
  return suivre(compterAttente(r), jour);
}
// Le montant noté était faux : on le remplace, et avec lui les points de l'histoire qui en viennent. Ni gain ni perte. -> { a, des : le jour depuis lequel il était faux (null : inconnu), dif : de combien la valeur change }
export function corrigerValeur(a, v, jour = jourDe()) {
  const parts = aParts(a), avant = valeurSuivie(a) ?? 0, dif = v - avant, L = a.suivi || [], bouge = (de, jusqua) => (parts ? 0 : somme(opsDe(a).filter((o) => o.d && o.d > de && o.d <= jusqua), (o) => (o.t === "achat" && entre(a) ? o.montant || 0 : o.t === "vente" ? -(entre(a) ? o.montant || 0 : 0) : o.t === "revenu" && interetsDedans(a) ? o.montant || 0 : 0)));
  let i = L.length, d1 = jour, v1 = avant; while (i > 0 && Math.abs(L[i - 1][1] + bouge(L[i - 1][0], d1) - v1) <= 1) { [d1, v1] = L[i - 1]; i--; } // on remonte tant que seuls des versements expliquent l'écart
  const suivi = L.map(([d, x], k) => (k >= i ? [d, Math.max(0, x + dif)] : [d, x])), des = L[i]?.[0] ?? a.maj ?? null, q = parts ? etatDe(a).q || 0 : 1;
  return { a: valoriser({ ...a, ...(suivi.length ? { suivi } : {}) }, v, jour), des, dif: Math.round(dif * q) };
}
// Une photo par jour au plus. Chaque jour pendant six semaines, puis la dernière de chaque semaine et de chaque mois pendant un an, puis la dernière de chaque mois.
// La dernière, pas la première : c'est elle qui donne le prix du jour où le total a été pris en photo (totalDepuis choisit ses jours avec la même règle).
export const seauDe = (d, jour) => { const t = Date.parse(d), j = (Date.parse(jour) - t) / 864e5; return j <= 45 ? d : j <= 400 ? `${Math.floor(t / (7 * 864e5))}:${d.slice(0, 7)}` : d.slice(0, 7); };
export function suivre(a, jour = jourDe()) {
  const v = valeurSuivie(a), L = a.suivi || [], der = L[L.length - 1], dette = classeDe(a).dette; if (v === null || (!dette && aParts(a) && !(etatDe(a).q > 0))) return a;
  if (der && der[1] === v && !(a.maj > der[0])) return a;
  jour = der ? (a.maj > der[0] ? a.maj : jour) : a.maj || jour; // le jour où ce prix a été vu, pas celui où on ouvre l'appli
  const P = [...L.filter(([d]) => d < jour), [jour, v]], suivi = P.filter(([d], i) => !i || i === P.length - 1 || seauDe(d, jour) !== seauDe(P[i + 1][0], jour));
  if (dette) return { ...a, suivi }; // ce qu'il restait à rembourser, jour après jour
  // vu : le jour où la personne a écrit ce montant. maj avance à chaque mouvement ; sans vu, un versement d'hier noté après un autre d'aujourd'hui serait oublié.
  return { ...a, ...(!aParts(a) && !a.vu && a.maj && a.maj < jour ? { vu: a.maj } : {}), maj: jour, suivi };
}
// Quelqu'un a écrit la quantité ou le prix d'achat sans passer par un mouvement (import, ancienne fiche) : on ajoute la correction qui manque.
export function accorder(a, jour = jourDe()) {
  if (!a.ops?.length) return a;
  const parts = aParts(a), r = derouler(a.ops, parts); if (!parts) return a;
  if ((a.quantite === null || a.quantite === undefined) && a.valeur) { const { ops, ...x } = a; return x; } // la ligne est repassée en montant global
  const ecart = net((a.quantite || 0) - r.q); if (!ecart) return a;
  // Des versements attendaient leur quantité : la nouvelle quantité est la leur, ce n'est pas un achat de plus.
  const L = a.ops.filter((o) => enAttente(o, parts)); if (ecart > 0 && L.length) { const T = somme(L, (o) => o.montant); let donne = 0; const Q = new Map(L.map((o, i) => { const q = i === L.length - 1 ? net(ecart - donne) : +((ecart * o.montant) / T).toFixed(8); donne = net(donne + q); return [o, q]; })); return aligner(a, a.ops.map((o) => (Q.has(o) ? { ...o, q: Q.get(o), prix: o.montant / Q.get(o) } : o))); }
  const pru = r.q && r.cout !== null ? r.cout / r.q : null, prix = nb(a.prix) ?? pru, id = `cor${jour}${a.ops.length}`;
  if (ecart < 0) return aligner(a, [...a.ops, { id, d: jour, t: "vente", q: -ecart, prix: pru ?? prix, montant: Math.round(-ecart * (pru ?? prix ?? 0)), auto: true }]);
  const du = nb(a.prixAchat) && r.cout !== null ? Math.round(a.quantite * a.prixAchat) - r.cout : 0, m = du > 0 ? du : prix === null ? null : Math.round(ecart * prix); // un total plus bas qu'avant ne dit rien des nouvelles parts
  return aligner(a, [...a.ops, { id, d: jour, t: "achat", q: ecart, prix: m === null ? null : m / ecart, montant: m, auto: true }]);
}
export function dater(a, d) { if (a.ops?.length) { const i = a.ops.find((o) => o.initial); return i ? aligner(a, a.ops.map((o) => (o === i ? { ...o, d: d || null } : o))) : a; } return { ...a, depuis: d || null }; }

/** Un contrat noté en un seul montant : ce qu'il y reste de versé, dit après coup. Les retraits notés sans coût prennent la même proportion. sans : le mouvement qui va être refait. */
export function verser(a, verse, { sans = null } = {}) {
  if (!a.ops?.length) return { ...a, cout: verse }; const O = opsDe(a), i = O.find((o) => o.initial), { valeur } = etatDe(a); if (!i || aParts(a)) return a;
  const L = O.map((o) => { const x = o.t === "vente" && o.id !== sans && coutVendu(o) === null ? partRetrait(o.montant, valeur, verse) : null; return x ? { ...o, cout: x.cout, pro: true } : o; });
  const depart = verse - somme(L.filter((o) => o.t === "achat" && !o.initial), (o) => o.montant || 0) + somme(L.filter((o) => o.t === "vente" && o.id !== sans), (o) => o.cout ?? o.montant ?? 0); return depart < 0 ? a : aligner(a, L.map((o) => (o.id === i.id ? { ...o, montant: Math.round(depart) } : o)));
}
// Relit les champs facultatifs d'une sauvegarde. Ce qui est abîmé disparaît, le reste de la ligne ne bouge pas.
const lisible = (d) => typeof d === "string" && JOUR.test(d);
export function relireActif(a) {
  const r = { ...a }, vus = new Set();
  if ("ops" in r) {
    r.ops = (Array.isArray(r.ops) ? r.ops : []).filter((o) => o && TYPES.includes(o.t) && (lisible(o.d) || o.initial)).map((o, i) => {
      let id = String(o.id ?? `op${i}`); while (vus.has(id)) id += "b"; vus.add(id);
      const { contre, globale, cout, nom, parts, impot, arrive, ...o1 } = o, c = coutVendu(o); o = { ...o1, ...(o.t === "revenu" ? precis(o) : {}), ...(contreValide(o) ? { contre } : {}), ...(o.t === "vente" && nb(globale) > 0 ? { globale: Math.round(globale) } : {}), ...(c === null ? {} : { cout: Math.round(c) }), ...arriveDe(o) };
      if ("note" in o) { o.note = typeof o.note === "string" ? o.note.trim().slice(0, 90) : ""; if (!o.note) delete o.note; } return { ...o, id, d: lisible(o.d) ? o.d : null, q: nb(o.q) > 0 ? o.q : null, prix: nb(o.prix) >= 0 ? nb(o.prix) : null, montant: nb(o.montant) >= 0 && nb(o.montant) !== null ? Math.round(o.montant) : null };
    });
    if (!r.ops.length && !(Array.isArray(a.ops) && !a.ops.length)) delete r.ops;
  }
  if ("suivi" in r) { r.suivi = (Array.isArray(r.suivi) ? r.suivi : []).filter((x) => Array.isArray(x) && lisible(x[0]) && nb(x[1]) !== null).map(([d, v]) => [d, v]).sort((x, y) => (x[0] < y[0] ? -1 : 1)); if (!r.suivi.length) delete r.suivi; }
  if ("ref" in r && !(r.ref && ["isin", "crypto", "metal"].includes(r.ref.type) && typeof r.ref.code === "string" && r.ref.code)) delete r.ref;
  if ("genre" in r) { r.genre = typeof r.genre === "string" ? r.genre.replace(/\s+/g, " ").trim().slice(0, 40) : ""; if (!r.genre) delete r.genre; } if ("range" in r && r.range !== true) delete r.range;
  if ("avant" in r) { const v = r.avant && typeof r.avant === "object" ? r.avant : {}; if (nb(v.recupere) > 0) r.avant = { recupere: Math.round(v.recupere), ...(nb(v.mise) > 0 ? { mise: Math.round(v.mise) } : {}), ...(v.partiel === true ? { partiel: true } : {}), ...(lisible(v.le) ? { le: v.le } : {}), ...(typeof v.note === "string" && v.note.trim() ? { note: v.note.trim().slice(0, 120) } : {}) }; else delete r.avant; } // les ventes d'avant le suivi (avantDe)
  if ("cale" in r) { const k = r.cale; if (k && lisible(k.d) && nb(k.vu) > 0) r.cale = { d: k.d, vu: k.vu }; else delete r.cale; } // le montant du courtier, gardé face au compte relié (courtier.js)
  if ("lien" in r && !(r.lien && typeof r.lien.source === "string" && typeof r.lien.id === "string")) delete r.lien;
  for (const k of ["maj", "depuis", "vu"]) if (k in r && !lisible(r[k])) delete r[k];
  if ("compris" in r && !(r.compris === true && classeDe(r).dette)) delete r.compris; // un crédit compté avec ses intérêts, faute du reste exact
  for (const k of ["loyer", "charges"]) if (k in r) { if (nb(r[k]) >= 0 && nb(r[k]) !== null) r[k] = Math.round(r[k]); else delete r[k]; } // un bien loué, par mois
  for (const k of ["divPart", "divAn"]) if (k in r && !(nb(r[k]) >= 0 && nb(r[k]) !== null)) delete r[k]; // ses dividendes, sur un an : par part, ou pour toute la ligne
  if ("verse" in r) { r.verse = (Array.isArray(r.verse) ? r.verse : []).filter((s) => s && typeof s === "object" && nb(s.montant) > 0 && s.montant <= 1e11).slice(0, 60).map((s, i) => ({ id: String(s.id ?? `v${i}`), nom: String(s.nom || "SCPI").slice(0, 40), montant: Math.round(s.montant), mois: [1, 3, 4, 6, 12].includes(s.mois) ? s.mois : 12 })); if (!r.verse.length) delete r.verse; } // les SCPI d'un contrat, et ce qu'elles versent (rapporte.js)
  if ("paye" in r) { r.paye = (Array.isArray(r.paye) ? r.paye : []).filter((p) => p && typeof p === "object" && /^\d{4}-\d\d$/.test(p.cle) && nb(p.capital) >= 0).slice(-36).map((p, i) => ({ ...p, id: String(p.id ?? `${p.cle}-${i}`), capital: Math.round(p.capital || 0) })); if (!r.paye.length) delete r.paye; } // les mensualités déjà comptées (credits.js)
  if ("loue" in r && !["vide", "meuble", "tourisme"].includes(r.loue)) delete r.loue; // loué vide, meublé, ou à la nuit : le calcul de l'impôt change
  if ("fin" in r && !(Number.isInteger(r.fin) && r.fin > 1900 && r.fin < 2200)) delete r.fin; // la dernière année d'un crédit
  if ("sansLoyer" in r) { r.sansLoyer = (Array.isArray(r.sansLoyer) ? r.sansLoyer : []).filter((m) => /^\d{4}-\d\d$/.test(m)).slice(-24); if (!r.sansLoyer.length) delete r.sansLoyer; }
  if ("prevus" in r) { r.prevus = (Array.isArray(r.prevus) ? r.prevus : []).filter((p) => p && typeof p === "object" && TYPES.includes(p.t) && lisible(p.d) && nb(p.montant) > 0).slice(0, 120).map((p, i) => ({ id: String(p.id ?? `p${i}`), t: p.t, d: p.d, montant: Math.round(p.montant), ...(typeof p.src === "string" ? { src: p.src } : {}), ...(typeof p.nom === "string" && p.nom.trim() ? { nom: p.nom.trim().slice(0, 60) } : {}), ...(p.div === true ? { div: true } : {}) })); if (!r.prevus.length) delete r.prevus; } // les paiements à venir : jamais comptés tant qu'ils ne sont pas confirmés
  return compterAttente(r);
}

// Les ventes et paiements en crypto notés à la main (fiscal-crypto.js). Ce qui est abîmé disparaît.
export function relireCessions(L) {
  return (Array.isArray(L) ? L : []).filter((c) => c && typeof c === "object" && c.id !== undefined).map((c) => {
    const d = lisible(c.d) ? c.d : null, statut = ["prevu", "verif"].includes(c.statut) ? c.statut : d ? "fait" : "verif", t = (x, n) => (typeof x === "string" ? x.trim().slice(0, n) : "");
    return { id: String(c.id), d, annee: d ? +d.slice(0, 4) : Number.isInteger(c.annee) ? c.annee : null, contre: ["euros", "paiement", "echange", "inconnu"].includes(c.contre) ? c.contre : "euros", montant: nb(c.montant) > 0 ? Math.round(c.montant) : null, statut: c.contre === "inconnu" ? "verif" : statut, nom: t(c.nom, 60), plateforme: t(c.plateforme, 40), ...(typeof c.qui === "string" && c.qui ? { qui: c.qui } : {}) };
  });
}

// Les intérêts d'un livret tombent le 31 décembre, en une fois. De ce jour à fin février, une hausse avec des centimes, pas plus grosse qu'un an d'intérêts, ce sont eux, même si le solde a été relu la veille. -> leur année, ou null.
// tape : la personne est en train d'écrire, les centimes arrivent après.
const SANS_AN = ["compte-courant", "especes", "especes-titres", "neobanque", "compte-a-terme"];
export const finDAn = (jour) => (jour.slice(5) === "12-31" ? +jour.slice(0, 4) : +jour.slice(0, 4) - 1);
export const interetsNotes = (a, an) => opsDe(a).some((o) => o.t === "revenu" && o.d >= `${an}-12-15`);
export function interetsDeLAn(a, v, jour = jourDe(), { taux = null, tape = false } = {}) {
  const c = classeDe(a), avant = a.valeur || 0, dif = Math.round(v) - avant, an = finDAn(jour); if (c.nature !== "garanti" || SANS_AN.includes(c.id) || !avant || !(dif > 0) || (!tape && dif % 100 === 0)) return null;
  return jour < `${an + 1}-03` && !(a.maj > `${an + 1}-01-31`) && dif <= avant * ((taux ?? 3) / 100) * 1.3 && !interetsNotes(a, an) ? an : null;
}
// La valeur d'une ligne sans parts change : de l'argent ajouté, ou un vrai gain ? "demander" quand on ne peut pas le savoir.
export function verserOuGagner(a, v, jour = jourDe(), taux = null) {
  const c = classeDe(a), avant = a.valeur || 0, dif = v - avant; if (!dif || aParts(a) || !entre(a)) return "gain";
  if (!avant) return "versement"; if (interetsDeLAn(a, v, jour, { taux })) return "gain";
  const ans = a.maj ? Math.max(0, (Date.parse(jour) - Date.parse(a.maj)) / 31557e6) : null;
  if (c.nature === "garanti") return dif > 0 && !["compte-courant", "especes", "especes-titres"].includes(c.id) && ans !== null && dif <= avant * ((taux ?? 3) / 100) * Math.max(ans, 1 / 12) * 1.3 ? "gain" : "versement"; // un livret ne monte que de ses intérêts
  if (c.nature === "garanti-assureur") return dif > 0 && ans !== null && dif <= avant * 0.045 * Math.max(ans, 1 / 12) ? "gain" : "demander";
  return "demander";
}
// quoi : "versement" ou "gain". idOp : l'identifiant du mouvement à créer.
export function changerValeur(a, v, quoi, idOp, jour = jourDe()) {
  const dif = Math.round(v) - (a.valeur || 0); if (!dif) return { ok: true, a: valoriser(a, v, jour) };
  const op = quoi === "versement" ? { t: dif > 0 ? "achat" : "vente", montant: Math.abs(dif) } : classeDe(a).nature === "garanti" && dif > 0 ? { t: "revenu", montant: dif } : null;
  if (!op || aParts(a)) return { ok: true, a: valoriser(a, v, jour) };
  const an = op.t === "revenu" && interetsDeLAn(a, v, jour), d = an ? `${an}-12-31` : jour; // ceux du 31 décembre restent à leur année, même notés en janvier
  const { vu, compte, ...b } = a, r = ajouterOp({ ...b, maj: a.maj && a.maj <= d ? a.maj : d }, { ...op, id: idOp, d }, { jour }); return r.ok ? { ok: true, a: suivre({ ...r.a, maj: jour, ...(vu ? { vu: jour } : {}) }, jour) } : r;
}

// « Modifier » une ligne sans parts : si son montant change, même question que « Mettre à jour », jamais une perte inventée. apres : la fiche corrigée.
// -> { ok: true, a }, ou { ok: false, demander: true, dif } tant que quoi ("versement" ou "gain") n'est pas dit. Le total versé corrigé à la main répond déjà à la question.
export function modifierLigne(avant, apres, { quoi = null, idOp, jour = jourDe() } = {}) {
  const v = nb(apres.valeur), w = nb(avant.valeur), suivre1 = (a) => ({ ok: true, a: v === null ? a : valoriser(a, v, jour) });
  if (aParts(apres) || aParts(avant) || v === w || w === null || v === null || classeDe(apres).dette || (apres.cout ?? null) !== (avant.cout ?? null) || apres.classe !== avant.classe) return v === w ? { ok: true, a: apres } : suivre1(apres);
  const juge = quoi || verserOuGagner(avant, v, jour); if (juge === "demander") return { ok: false, demander: true, dif: v - w };
  return changerValeur({ ...apres, valeur: w }, v, juge, idOp, jour);
}

// --- les portefeuilles : une enveloppe, chez quelqu'un, pour une personne ----------------------------------------
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const ENV = { pea: "pea", "pea-pme": "pea", cto: "cto", "assurance-vie": "assurance-vie", capitalisation: "assurance-vie", "assurance-vie-lux": "assurance-vie", per: "per", "private-equity": "private-equity" }, ENV_GROUPE = { disponible: "livret", crypto: "crypto", metaux: "metaux", projets: "crowdfunding", immobilier: "immobilier", objets: "objets", retraite: "retraite" };
export const enveloppeDe = (a) => (classeDe(a).groupe === "disponible" ? "livret" : a.enveloppe || ENV[a.classe] || ENV_GROUPE[classeDe(a).groupe] || "autre");
/** La famille où l'on cherche cet argent. Un fonds logé dans une assurance vie est dans l'assurance vie ; l'argent d'une vente pas encore replacé est disponible. */
export const familleDe = (a) => { const c = classeDe(a), e = enveloppeDe(a); return c.id === "especes-titres" ? "disponible" : !c.financier ? c.groupe : e === "assurance-vie" ? "assurance" : e === "per" ? "retraite" : c.groupe; };
export const clePortefeuille = (a, premier = "") => `${enveloppeDe(a)}|${plat(a.plateforme)}|${a.qui || premier || ""}`;
const dedans = (E, cle) => (a) => !classeDe(a).dette && clePortefeuille(a, E.personnes?.[0]?.id) === cle;
// Ce que la personne a dit de l'enveloppe (date d'ouverture, total versé) suit ses lignes. Si la nouvelle place a déjà ses propres informations, elles restent.
export const contratsA = (E, cle) => (Array.isArray(E.contrats) ? E.contrats : []).filter((c) => c && typeof c === "object" && clePortefeuille({ classe: "autre", ...c }, E.personnes?.[0]?.id) === cle);
export function suivreContrat(E, cle, a) {
  const c = contratsA(E, cle)[0], neuve = clePortefeuille(a, E.personnes?.[0]?.id); if (!c || neuve === cle || E.actifs.some(dedans(E, cle)) || contratsA(E, neuve).length) return; Object.assign(c, { enveloppe: enveloppeDe(a), plateforme: a.plateforme || "", qui: a.qui || E.personnes?.[0]?.id || "" });
}
/** Le vrai nom d'un portefeuille, celui que la personne lui donne : « Mon PEA », « Contrat Exemple ». "" s'il n'en a pas. E.nomsPf = [{ enveloppe, chez, qui, nom }] : les trois morceaux de sa clé, parce qu'une clé avec des barres ne survivrait pas à la relecture d'une sauvegarde. */
const nomme = (cle) => { const [enveloppe, chez, qui] = String(cle).split("|"); return (x) => x?.enveloppe === enveloppe && (x.chez || "") === (chez || "") && (x.qui || "") === (qui || ""); }, nomsDe = (E) => (Array.isArray(E?.nomsPf) ? E.nomsPf : []);
export const nomPf = (E, cle) => { const x = nomsDe(E).find(nomme(cle)); return typeof x?.nom === "string" ? x.nom : ""; };
export function nommerPf(E, cle, nom) { const n = String(nom ?? "").replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40), ici = nomme(cle), L = nomsDe(E), [enveloppe, chez, qui] = String(cle).split("|"); if (n || L.some(ici)) E.nomsPf = [...L.filter((x) => !ici(x)), ...(n ? [{ enveloppe, chez: chez || "", qui: qui || "", nom: n }] : [])]; }
/** Le portefeuille change de place : son nom le suit, sauf si l'autre en a déjà un. */
export const suivreNom = (E, cle, neuve) => { const n = nomPf(E, cle); if (!n || cle === neuve) return; if (!nomPf(E, neuve)) nommerPf(E, neuve, n); nommerPf(E, cle, ""); };
export function renommerPortefeuille(E, cle, { enveloppe, plateforme, qui }) { const L = E.actifs.filter(dedans(E, cle)); L.forEach((a) => { if (enveloppe && classeDe(a).groupe !== "disponible") a.enveloppe = enveloppe; if (plateforme !== undefined) a.plateforme = String(plateforme).trim(); if (qui) a.qui = qui; }); if (L.length) { suivreContrat(E, cle, L[0]); suivreNom(E, cle, clePortefeuille(L[0], E.personnes?.[0]?.id)); } }
/** Les portefeuilles annoncés avant leur première ligne : { enveloppe, plateforme, qui }. */
export const relirePortefeuilles = (L) => (Array.isArray(L) ? L : []).filter((x) => x && typeof x === "object" && x.enveloppe !== "livret" && ENVELOPPES.some((e) => e.id === x.enveloppe)).map((x) => ({ enveloppe: x.enveloppe, plateforme: String(x.plateforme || "").replace(/\s+/g, " ").trim().slice(0, 40), qui: String(x.qui || "") })).slice(0, 40);
export function supprimerPortefeuille(E, cle) { const ici = dedans(E, cle), n = E.actifs.length, C = contratsA(E, cle); E.actifs = E.actifs.filter((a) => !ici(a)); if (C.length) E.contrats = E.contrats.filter((c) => !C.includes(c)); return n - E.actifs.length; }
