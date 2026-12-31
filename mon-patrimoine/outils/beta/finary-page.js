// La page « Finary » du propriétaire de la page Claude, et de lui seul. Elle s'allume avec une fiche posée dans sa base privée (depart/finary), jamais ailleurs : les conditions de Finary réservent son connecteur à un usage personnel.
// Lecture seule. La lecture part toute seule à l'ouverture. Ce que je reconnais sans aucun doute se relie et se met à jour ; le reste attend un aperçu. Une fois cet aperçu validé, une ligne neuve d'un compte suivi s'ajoute aussi toute seule, si rien ne lui ressemble.
import { E, maj, photo, id, auj, noterPatrimoine, enDemo, parcours } from "../../app/js/etat.js";
import { h, ico, eur, agir, faire, bouton, aller, retour, rendre, nav, dire, inter, pluriel, vibrer, pastille, dateCourte } from "../../app/js/ui.js";
import { parle } from "../../app/js/pepite.js";
import { sources } from "../../app/js/services/cours.js"; import { lecteurs } from "../../app/js/calculs/fraicheur.js";
import { garder } from "../../app/js/services/versions.js";
import { ailleurs } from "../../app/js/services/ailleurs.js";
import { rapprocher, integrer } from "../../app/js/calculs/rapprocher.js";
import { classeDe, jourDe, aParts } from "../../app/js/calculs/mouvements.js";
import { doublons } from "../../app/js/ecrans/actif.js";
import { noterFrais } from "../../app/js/calculs/frais.js";
import { ENVELOPPES } from "../../app/js/contenu/classes.js";
import { PAGES_PLUS } from "../../app/js/ecrans/pages-plus.js";
import { poserLignes, apercuLignes, lignesLues, viderLignes } from "../../app/js/ecrans/importer-lignes.js";
import { raison, rafraichir, horsClaude, fiche } from "./pont.js";
import { brancherConnexions } from "./connexions.js";
import { lireFinary, comptes, lignes, enveloppe, deduire, regrouper, accorder, suivis, arreter } from "./finary.js";

const TOUTES = 10 * 6e4, PATIENCE = 10 * 6e4, UN_JOUR = 864e5, F = { ouvert: false, etape: "", erreur: "", code: "", texte: "", faits: 0, sur: 0, essai: 0, comptes: [], lus: null, choix: new Set(), plus: {} };
const ENV = ["pea", "cto", "assurance-vie", "per", "crypto", "crowdfunding", "private-equity", "scpi", "autre"], TYPES = { investment: "Placements", saving: "Épargne", checking: "Compte courant", crypto: "Crypto", "real-estate": "Immobilier", loan: "Crédit", credit: "Crédit", startup: "Entreprise", other: "Autre" };
const reglages = () => (E.vus.finary && Array.isArray(E.vus.finary.comptes) ? E.vus.finary : null), plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), envNom = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "", plusieurs = () => E.personnes.length > 1, prenom = (p) => E.personnes.find((x) => x.id === p)?.nom || "Sans nom";
/** Un compte relié chez Finary depuis la dernière fois qu'elle a choisi : à lui montrer, jamais à ajouter tout seul. */
const inconnu = (m, c) => !!m.connus?.length && !m.connus.includes(c.id);
const quand = (t) => { const d = new Date(t), j = jourDe(t); return `${j === auj() ? "aujourd’hui" : `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`; };
const heure = (t) => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const info = (t, i = "info") => `<p class="aide">${ico(i, 16)} <span>${t}</span></p>`, alerte = (titre, t) => `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>${titre}</b><p>${t}</p></div></div>`;

// --- ce que je ne peux pas deviner -----------------------------------------------------------------------------------------
const manqueA = (c, x) => ({ env: c.type === "investment" && !x.env, qui: plusieurs() && !x.qui }), manque = (c) => manqueA(c, F.plus[c.id]), aDire = (c) => { const m = manque(c); return m.env || m.qui; };
/** À qui est ce compte : le nom que Finary donne, s'il désigne une seule personne du foyer. */
const quiDit = (c) => { const Q = E.personnes.filter((p) => plat(p.nom).length > 1 && (c.gens || []).some((g) => ` ${plat(g)} `.includes(` ${plat(p.nom)} `))); return Q.length === 1 && (c.gens || []).length === 1 ? Q[0].id : ""; };
/** Ce que je sais d'un compte sans rien demander : son type, à qui il est, le nom de sa maison ici. Tant que la personne n'a rien validé, je le relis dans ses propres lignes, qui passent avant le titulaire donné par Finary : un seul compte Finary suit souvent tout un foyer. */
const devine = (c, L, m = reglages()) => { if (m && !m.sur) m = null; const d = deduire(L.filter((l) => l.lien.compte === c.id), E.actifs, { premier: E.personnes[0]?.id || "", compte: c }), env = m?.env?.[c.id] || enveloppe(c) || d.enveloppe || ""; return { env, qui: m?.qui?.[c.id] || d.qui || quiDit(c) || "", pf: m?.pf?.[c.id] ?? d.plateforme ?? c.banque ?? "", seul: !!(enveloppe(c) || d.enveloppe) }; };
function preparer(C, L) {
  const m = reglages();
  F.plus = Object.fromEntries(C.map((c) => [c.id, devine(c, L, m)]));
  F.choix = new Set(C.filter((c) => (m ? m.comptes.includes(c.id) || (inconnu(m, c) && c.type !== "checking") : c.type !== "checking")).map((c) => c.id));
}
/** Les lignes des comptes choisis, chacune avec son compte, sa maison et sa personne, face à ce qui est déjà noté. */
function preparees(C, L, M) {
  const premier = E.personnes[0]?.id || "", X = L.filter((l) => M.comptes.includes(l.lien.compte)).map((l) => { const e = M.env?.[l.lien.compte], q = plusieurs() ? M.qui?.[l.lien.compte] : null, pf = M.pf?.[l.lien.compte], dette = l.classe && classeDe(l).dette; return { ...l, ...(e && !dette ? { enveloppe: e } : {}), ...(q ? { qui: q } : {}), ...(pf !== undefined ? { plateforme: pf } : {}) }; });
  return accorder(regrouper(X, C.filter((c) => M.comptes.includes(c.id)), E.actifs, { premier }), E.actifs, { premier });
}
const bilan = (K) => { const T = K.filter((x) => x.juste !== null); return { justes: T.filter((x) => x.juste).length, sur: T.length, ecarts: T.filter((x) => !x.juste).map(({ nom, dit, lu, rate }) => ({ nom, dit, lu, rate: !!rate })) }; };

// --- lire ------------------------------------------------------------------------------------------------------------------
const la = () => nav.page === "finary", montrer = () => { if (la()) rendre(); }, attendre = (texte, faits = 0, sur = 0) => { Object.assign(F, { etape: "attente", texte, faits, sur, erreur: "", code: "" }); montrer(); };
let tour = 0; // une lecture abandonnée ne revient pas s'afficher
const echec = (e, etape = "") => { console.warn("Finary", e?.code || e?.message); Object.assign(F, { etape, erreur: raison(e, "Finary"), code: e?.code || "" }); rendre(); };
/** Tout lire d'abord : ce que je lis m'évite de poser des questions. */
async function lireComptes({ changer = false } = {}) {
  const moi = ++tour, demo = enDemo(); attendre("Je demande la liste de tes comptes…"); await rafraichir("Finary");
  try {
    const r = await comptes(lireFinary); if (moi !== tour || demo !== enDemo()) return; if (!r.comptes.length) { F.etape = ""; F.erreur = "Finary ne me montre aucun compte."; return montrer(); }
    const l = await lignes(lireFinary, r.comptes, { avance: (n, sur) => { if (moi === tour) attendre(`Je lis tes comptes : ${n} sur ${sur}`, n, sur); } }); if (moi !== tour || demo !== enDemo()) return;
    Object.assign(F, { etape: "comptes", comptes: r.comptes, lus: { ...l, avisComptes: r.avis }, changer }); preparer(r.comptes, l.lignes); montrer(); globalThis.scrollTo?.(0, 0);
  } catch (e) { if (moi === tour) echec(e); }
}
const choisis = () => { const L = F.comptes.filter((c) => F.choix.has(c.id)), de = (k) => Object.fromEntries(L.filter((c) => F.plus[c.id][k]).map((c) => [c.id, F.plus[c.id][k]])); return { ...(reglages() || {}), connus: F.comptes.map((c) => c.id).slice(0, 300), neufs: [], comptes: L.map((c) => c.id), env: de("env"), qui: de("qui"), pf: de("pf") }; };

// --- ce qui se fait tout seul -------------------------------------------------------------------------------------------------
/** Reconnue sans aucun doute : le même titre au même endroit, la même quantité, presque la même valeur. Le reste se demande. */
const vautLigne = (l) => (l.quantite > 0 && l.prix !== null ? l.quantite * l.prix : l.valeur), vautActif = (a) => (aParts(a) ? (a.prix ? a.quantite * a.prix : null) : a.valeur);
const certaine = (x) => { const a = E.actifs.find((y) => y.id === x.actif), v = a && vautActif(a), w = vautLigne(x.ligne); return x.etat === "connu" && (!x.demander || bouge(a, w)) && !x.garde && !x.mouvement && (v === null || !(v > 0) || (w > 0 && Math.abs(w / v - 1) <= 0.25)); };
/** Un contrat noté en un seul montant, à sa première lecture : un petit écart est la vie du placement, pas un versement à deviner. */
const bouge = (a, w) => !!a && !a.lien && Math.abs(w - a.valeur) <= Math.max(500, a.valeur * 0.03);
/** Des parts en plus ou en moins depuis qu'elle a noté sa ligne : sûr quand le code est le même et que presque tout le reste du compte vient d'être reconnu. */
const suivante = (x, R, S) => { if (x.etat !== "connu" || x.demander || x.garde || !x.mouvement || !x.ligne.isin) return false; const a = E.actifs.find((y) => y.id === x.actif), L = R.filter((y) => y.ligne.lien.compte === x.ligne.lien.compte); return !!a && String(a.ref?.code || a.isin || "").toUpperCase() === x.ligne.isin && L.length > 3 && L.filter((y) => S.has(y)).length >= (L.length - 1) * 0.7; };
/** Vraiment neuve : rien de ce qui est noté ne lui ressemble, ni par le nom, ni par le nombre de parts, ni par un montant global. */
const inedite = (x) => x.etat === "nouveau" && !!x.classe && !x.choix.length && !doublons({ id: "", classe: x.classe, nom: x.ligne.nom, enveloppe: x.ligne.enveloppe, plateforme: x.ligne.plateforme, qui: x.ligne.qui, quantite: x.ligne.quantite, prix: x.ligne.prix, valeur: x.ligne.valeur, ...(x.ligne.isin ? { ref: { type: "isin", code: x.ligne.isin } } : {}) }, E.actifs.filter((a) => a.lien?.source !== "finary")).length; // une ligne déjà reliée à une autre ligne de Finary n'est pas celle-ci
/** L'annuler d'un ajout tout seul : la ligne s'en va, et la prochaine lecture ne la remet pas. */
const refuser = (ids) => maj(() => { E.actifs = E.actifs.filter((a) => !(a.lien?.source === "finary" && ids.includes(a.lien.id))); const m = E.vus.finary; if (m) { m.non = [...new Set([...(m.non || []), ...ids])].slice(-400); m.ajouts = (m.ajouts || []).filter((x) => !ids.includes(x.id)); } noterPatrimoine(); });

/** Range ce qui vient d'être lu. fond : ce qui est sûr se fait tout seul, le reste attend la personne. */
function ranger(M, C, l, { fond = false, avis = [] } = {}) {
  const premier = E.personnes[0]?.id, refus = new Set(M.non || []), T = preparees(C, l.lignes, M), garde = T.filter((x) => !refus.has(x.lien.id)), R = rapprocher(garde, E.actifs, { premier }), S = new Set(R.filter(certaine)), relie = (x) => E.actifs.find((a) => a.id === x.actif)?.lien?.id === x.ligne.lien.id, connues = R.filter((x) => (relie(x) && !x.demander && x.etat === "connu") || (fond && (S.has(x) || suivante(x, R, S)))), neuves = fond && M.sur ? R.filter(inedite) : [], reste = R.filter((x) => !connues.includes(x) && !neuves.includes(x));
  const vus = new Set(T.map((x) => x.lien.id)), suivies = C.filter((c) => M.comptes.includes(c.id)), absentes = () => suivis(E).filter((a) => M.comptes.includes(a.lien.compte) && l.lus.includes(a.lien.compte) && !vus.has(a.lien.id) && !(classeDe(a).dette && !a.valeur) && (a.quantite || a.valeur));
  const noter = (plus = {}) => { E.vus.finary = { comptes: M.comptes, env: M.env || {}, qui: M.qui || {}, pf: M.pf || {}, connus: M.connus || [], neufs: M.neufs || [], non: (M.non || []).slice(-400), lu: Date.now(), soucis: suivies.filter((c) => c.souci).map((c) => ({ nom: c.nom, lu: c.lu })), dates: Object.fromEntries(suivies.map((c) => [c.id, c.souci ? c.lu || c.vu : c.vu]).filter((x) => x[1])), pannes: suivies.filter((c) => c.souci).map((c) => c.id), absentes: absentes().slice(0, 12).map((a) => a.nom), sur: !!M.sur, ajouts: (M.ajouts || []).slice(-8), nouvelles: 0, controle: bilan(l.controle.filter((x) => M.comptes.includes(x.id))), ...plus }; };
  const poser = () => { integrer(E, [...connues, ...neuves].map((x) => ({ ligne: x.ligne, actif: x.actif, classe: x.classe })), { jour: auj(), id }); for (const a of suivis(E)) if (a.lien.id.startsWith("d:") && l.lus.includes(a.lien.compte) && !vus.has(a.lien.id)) Object.assign(a, { valeur: 0, maj: auj() }); }; // le compte n'est plus dans le rouge
  const frais = () => { const J = auj(), P = new Map(T.filter((x) => x.frais).map((x) => [x.lien.id, x.frais])); for (const a of suivis(E)) if (P.has(a.lien.id) && !a.fraisAn) noterFrais(E, { actif: a.id }, { t: P.get(a.lien.id), src: "Finary" }, { jour: J, id }); };
  Object.assign(F, { etape: "", erreur: "", code: "" }); if (fond || !reste.length) {
    const annuler = photo(), premiere = fond && !reglages(), reliees = connues.filter((x) => !relie(x)).length; maj(() => { poser(); noter({ nouvelles: reste.length, ...(!fond || !reste.length ? { sur: true } : {}), ...(neuves.length ? { ajouts: [...(M.ajouts || []), ...neuves.map((x) => ({ id: x.ligne.lien.id, nom: x.ligne.nom, d: auj() }))].slice(-8) } : {}) }); frais(); noterPatrimoine(); });
    if (fond) { F.dernier = reste.length ? { C, l, avis, t: Date.now() } : null; if (reliees || neuves.length) garder(annuler, { quoi: premiere ? "Première lecture de Finary" : "Lecture de Finary" }); if (premiere) { vibrer(); dire(reliees ? `Finary est branché : ${pluriel(reliees, "ligne reconnue", "lignes reconnues")}, à jour toutes seules` : "Finary est branché"); } else if (neuves.length) { const ids = neuves.map((x) => x.ligne.lien.id); dire(neuves.length > 1 ? `Finary : ${neuves.length} nouvelles lignes ajoutées` : `Finary : « ${neuves[0].ligne.nom} » ajoutée`, { annuler: () => refuser(ids) }); } return; } F.lus = null; vibrer(); dire(connues.length ? `${pluriel(connues.length, "ligne")} à jour` : "Rien de nouveau", { annuler }); return montrer();
  }
  if (connues.length) maj(() => { poser(); if (reglages()) noter({ nouvelles: reste.length }); frais(); noterPatrimoine(); });
  const mots = [...avis, ...l.avis, ...bilan(l.controle.filter((x) => M.comptes.includes(x.id))).ecarts.filter((x) => !x.rate && x.lu !== null).map((x) => `${x.nom} : mes lignes font ${eur(x.lu)}, Finary affiche ${eur(x.dit)}. Compare avant d’ajouter.`)];
  poserLignes({ ok: true, format: "finary", lignes: reste.map((x) => x.ligne), liquidites: null, total: null, verifie: null, sur: 1, avis: mots, banque: null, devise: "EUR", date: auj(), monCap: true }, "Finary", { sortie: "fy-retour", quoi: "Lecture de Finary",
    // Ce qu'elle écarte ne revient pas ; ce qui reste sans réponse l'attend.
    aussi: (R, tout = R) => { const pris = new Set(R.map((r) => r.ligne.lien.id)), non = tout.filter((r) => r.a === "non" && !r.vide && !r.lu).map((r) => r.ligne.lien.id); noter({ sur: true, non: [...new Set([...(M.non || []), ...non])].filter((x) => !pris.has(x)).slice(-400), nouvelles: tout.filter((r) => r.a === null).length }); },
    fini: () => { maj(frais); Object.assign(F, { etape: "", lus: null }); } });
  F.etape = "lignes"; montrer(); globalThis.scrollTo?.(0, 0);
}
// Lire prend quelques secondes : si la personne écrit ou choisit quelque chose à l'arrivée, on attend qu'elle ait fini.
const tranquille = async (moi) => { for (let i = 0; i < 200 && moi === tour && !libre(); i++) await new Promise((ok) => setTimeout(ok, 1500)); };
/** La première lecture part toute seule. Claude demande son accord une fois ; un refus attend un geste, ou le lendemain. */
async function premiereFois() {
  const moi = ++tour, demo = enDemo(); F.seule = true; F.faits = F.sur = 0; F.attend = ""; const encore = () => moi === tour && demo === enDemo() && !reglages(); rendre();
  try {
    const r = await comptes(lireFinary); if (!encore()) return; if (!r.comptes.length) { F.attend = "Finary ne me montre aucun compte."; return; }
    const l = await lignes(lireFinary, r.comptes, { avance: (n, sur) => { if (moi === tour) { F.faits = n; F.sur = sur; if (nav.page === "patrimoine") rendre(); } } }); if (!encore()) return; await tranquille(moi); if (!encore() || !libre()) return;
    F.comptes = r.comptes; F.lus = { ...l, avisComptes: r.avis }; preparer(r.comptes, l.lignes); const flous = r.comptes.filter((c) => F.choix.has(c.id) && aDire(c)); for (const c of flous) F.choix.delete(c.id);
    // Un compte dont je ne sais pas le type, ou à qui il est, se montre comme un compte à ajouter : la question est posée quand elle le touche.
    const M = { ...choisis(), connus: r.comptes.filter((c) => !flous.includes(c)).map((c) => c.id).slice(0, 300), neufs: flous.map((c) => c.nom).slice(0, 12) }; F.lus = null; ranger(M, r.comptes.filter((c) => M.comptes.includes(c.id)), l, { fond: true, avis: r.avis });
  } catch (e) { if (moi !== tour) return; console.warn("Finary", e?.code || e?.message); F.code = e?.code || ""; F.attend = raison(e, "Finary"); if (COUPEE.includes(e?.code) || e?.code === "cancelled") maj(() => { E.vus.finaryAttend = Date.now(); }); } finally { if (moi === tour) { F.seule = false; rendre(); } }
}
/** Un compte neuf dont les lignes disent sans aucun doute ce qu'il est et à qui se suit tout seul. Les autres attendent sa réponse ; un compte vide n'est pas une question. */
function accueillir(M, C, N, l) {
  const oui = [], flous = [], X = {}; for (const c of N) { const x = devine(c, l.lignes, M), m = manqueA(c, x), vide = !c.valeur && !l.lignes.some((y) => y.lien.compte === c.id); if (vide || !l.lus.includes(c.id)) continue; X[c.id] = x; (m.env || m.qui ? flous : oui).push(c); }
  if (!M.sur) for (const c of C) { const x = devine(c, l.lignes, M); M = { ...M, ...Object.fromEntries(["env", "qui", "pf"].filter((k) => x[k]).map((k) => [k, { ...(M[k] || {}), [c.id]: x[k] }])) }; } // rien n'est encore validé : ce que j'avais deviné d'une lecture incomplète se corrige
  const de = (k) => ({ ...(M[k] || {}), ...Object.fromEntries(oui.filter((c) => X[c.id][k]).map((c) => [c.id, X[c.id][k]])) });
  return { ...M, comptes: [...M.comptes, ...oui.map((c) => c.id)], connus: [...(M.connus || []), ...oui.map((c) => c.id)].slice(-300), env: de("env"), qui: de("qui"), pf: de("pf"), neufs: flous.map((c) => c.nom).slice(0, 12) };
}
/** Relire les comptes suivis. En fond, les achats et les ventes ne se relisent que si une quantité a bougé. */
async function relire(M, { fond = false } = {}) {
  const moi = ++tour, demo = enDemo(); F.lit = fond; if (fond) temoinVif(); if (!fond) { F.coupee = false; attendre("Je relis tes comptes…"); await rafraichir("Finary"); }
  try {
    const r = await comptes(lireFinary), N = r.comptes.filter((c) => inconnu(M, c) && !M.comptes.includes(c.id) && c.type !== "checking"); let C = r.comptes.filter((c) => M.comptes.includes(c.id)); const Q = new Map(suivis(E).map((a) => [a.lien.id, a.lien.vu?.quantite ?? null])), change = (c, H) => H.some((x) => { const i = String(x.attributes?.holding_id || x.id), q = Number(x.attributes?.quantity); return Q.has(i) && Q.get(i) !== null && Number.isFinite(q) && q !== Q.get(i); });
    const l = await lignes(lireFinary, [...C, ...N], { mouvements: fond ? change : true, ...(fond ? {} : { avance: (n, sur) => { if (moi === tour) attendre(`Je relis tes comptes : ${n} sur ${sur}`, n, sur); } }) }); if (fond) await tranquille(moi); if (moi !== tour || demo !== enDemo() || (fond && !libre())) return;
    F.coupee = false; M = accueillir(M, C, N, l); C = r.comptes.filter((c) => M.comptes.includes(c.id)); ranger(M, C, l, { fond, avis: r.avis }); if (fond) rendre();
  } catch (e) { if (moi === tour) { if (!fond) return echec(e); F.essai = Date.now(); F.motif = raison(e, "Finary"); if (COUPEE.includes(e?.code)) { F.coupee = true; rendre(); } } } // un simple raté se retente tout seul ; une connexion coupée se dit
  finally { if (moi === tour && F.lit) { F.lit = false; temoinVif(); } }
}

// --- le témoin, tout en haut du site ----------------------------------------------------------------------------------------
const VIEUX = 30 * 6e4, ilYA = (t) => { const n = Math.floor(Math.max(0, Date.now() - t) / 6e4); return n < 1 ? "à l’instant" : n < 60 ? `il y a ${n} min` : ""; };
/** Ce que dit le témoin : { etat: "ok" | "lit" | "vieux" | "stop", mot, dit }, ou null s'il n'a rien à faire là. */
export function etatTemoin() {
  const m = reglages(); if (!F.ouvert || enDemo() || E.vus.finaryStop || parcours() !== "patrimoine") return null;
  if (!m) return nav.page === "patrimoine" ? null : F.seule ? { etat: "lit", mot: "Finary se branche", dit: F.sur ? `${F.faits} comptes lus sur ${F.sur}` : "si Claude demande ton accord, touche « Autoriser »" } : { etat: "stop", mot: "Finary n’est pas branché", dit: "touche ici" }; // sur Patrimoine, la grande carte le dit déjà
  if (F.lit || F.etape === "attente") return { etat: "lit", mot: "Finary actif", dit: "lecture en cours…" };
  if (F.coupee) return { etat: "stop", mot: "Finary arrêté", dit: m.lu ? `lu ${quand(m.lu)}, touche ici` : "touche ici" };
  if (!m.lu) return { etat: "vieux", mot: "Finary", dit: "pas encore lu" };
  if (Date.now() - m.lu > VIEUX) return { etat: "vieux", mot: "Finary", dit: `lu ${quand(m.lu)}` };
  return { etat: "ok", mot: "Finary actif", dit: `à jour à ${heure(m.lu)}, ${ilYA(m.lu)}` };
}
export const temoin = () => { const t = etatTemoin(); return t ? `<div class="temoin" data-k="fy-temoin" data-etat="${t.etat}"><button class="te-mot" data-a="finary"><i aria-hidden="true"></i><span><b>${t.mot}</b> <small>${t.dit}</small></span></button><button class="te-relire" data-a="tout-relire" aria-label="Relire Finary maintenant">${ico("refresh-cw", 18)}</button></div>` : ""; };
/** Les minutes passent sans redessiner la page : seuls les mots du témoin changent. */
function temoinVif() {
  const el = globalThis.document?.querySelector?.(".temoin"), t = etatTemoin(); if (!el || !t) return; if (el.dataset.etat !== t.etat) el.dataset.etat = t.etat;
  for (const [q, v] of [["b", t.mot], ["small", t.dit]]) { const x = el.querySelector(q); if (x && x.textContent !== v) x.textContent = v; }
}
/** Relire tout de suite, parce que la personne le demande. Rend la phrase à dire, { texte, ton }, ou "" s'il n'y a rien à lire. */
export async function relireFinary() {
  if (!F.ouvert || horsClaude() || enDemo() || E.vus.finaryStop || parcours() !== "patrimoine" || F.etape || F.lit || F.seule) return ""; const m = reglages(), avant = m?.lu || 0; F.essai = Date.now();
  if (!m) { F.attend = ""; if (E.vus.finaryAttend) maj(() => { delete E.vus.finaryAttend; }); await premiereFois(); return F.attend ? { texte: F.attend, ton: "non" } : reglages() ? `Finary est branché, lu à ${heure(reglages().lu)}` : ""; }
  F.coupee = false; F.motif = ""; await rafraichir("Finary"); await relire(m, { fond: true }); const lu = reglages()?.lu || 0; return lu > avant ? `Tout est à jour, Finary lu à ${heure(lu)}` : F.motif ? { texte: F.motif, ton: "non" } : "";
}

// --- la page ----------------------------------------------------------------------------------------------------------------
const dehors = (href, t) => `<a class="btn creux large" href="${href}" target="_blank" rel="noopener noreferrer">${ico("external-link", 20)}<span>${t}</span></a>`;
const relierClaude = () => `<ol class="carte re-suivre"><li><b>Ouvre la page de Finary dans Claude</b><small>Avec ce compte Claude.</small></li><li><b>Touche « Connect to Claude »</b><small>Puis connecte-toi à Finary, et choisis la lecture seule.</small></li><li><b>Reviens ici</b><small>Touche le bouton du bas, je lis tes comptes.</small></li></ol>${dehors("https://claude.ai/directory/finary-mcp", "Relier Finary à Claude")}`;
const ABSENTS = ["server_not_connected", "server_not_found"], COUPEE = [...ABSENTS, "needs_reauth", "not_granted", "approval_required"], reessayable = () => !["hors-claude", "indisponible", "blocked_by_policy"].includes(F.code);
const panne = () => (F.erreur ? `${alerte(ABSENTS.includes(F.code) ? "Finary n’est pas relié à Claude" : F.code === "needs_reauth" ? "Ta connexion a expiré" : "Lecture impossible", h(F.erreur))}${ABSENTS.includes(F.code) ? relierClaude() : F.code === "needs_reauth" ? dehors("https://claude.ai/customize/connectors", "Ouvrir mes connecteurs Claude") : ""}` : "");
const pied = (b, l = "") => `<div class="collant">${b}${l}</div>`;

const select = (quoi, c, L, v) => `<select class="saisie" data-c="fy-${quoi}" data-v="${h(c.id)}">${L.map(([x, t]) => `<option value="${h(x)}" ${v === x ? "selected" : ""}>${h(t)}</option>`).join("")}</select>`;
function carteCompte(c) {
  const on = F.choix.has(c.id), x = F.plus[c.id], m = manque(c), K = F.lus.controle.find((y) => y.id === c.id), n = F.lus.lignes.filter((l) => l.lien.compte === c.id && !l.lien.id.startsWith("c:")).length, dit = [c.type === "investment" ? envNom(x.env) || TYPES.investment : TYPES[c.type] || "", c.banque, plusieurs() && x.qui && prenom(x.qui)].filter(Boolean).join(", ");
  const env = c.type === "investment" ? `<label class="champ"><span class="et">Quel type de compte ?</span>${select("env", c, [...(x.env ? [] : [["", "Choisis"]]), ...ENV.map((e) => [e, envNom(e)])], x.env)}</label>` : "", qui = plusieurs() ? `<label class="champ"><span class="et">À qui ?</span>${select("qui", c, [...(x.qui ? [] : [["", "Choisis"]]), ...E.personnes.map((p) => [p.id, p.nom || "Sans nom"])], x.qui)}</label>` : "";
  return `<div class="carte" data-k="fy-${h(c.id)}">${inter("fy-compte", on, h(c.nom), { d: { v: c.id }, aide: [h(dit), `${c.valeur === null ? "montant inconnu" : eur(c.valeur)}${n > 1 ? `, ${pluriel(n, "ligne")}` : ""}`].filter(Boolean).join("<br>") })}
  ${on && c.souci ? info(`Ce compte ne se met plus à jour chez Finary${c.lu ? ` depuis le ${c.lu.split("-").reverse().join("/")}` : ""}. Son montant peut être ancien.`, "triangle-alert") : ""}${on && K?.rate ? info("Je n’ai pas pu lire ce compte. Réessaie plus tard.", "triangle-alert") : ""}
  ${!on ? "" : `${m.env ? env : ""}${m.qui ? qui : ""}${(!m.env && env) || (!m.qui && qui) ? `<details class="det" data-k="fy-d${h(c.id)}"><summary><span>Changer</span></summary>${m.env ? "" : env}${m.qui ? "" : qui}</details>` : ""}`}</div>`;
}
function vueComptes() {
  const C = F.comptes, on = C.filter((c) => F.choix.has(c.id)), A = C.filter((c) => c.type !== "checking" && F.aVoir?.has(c.id)), B = C.filter((c) => c.type !== "checking" && !A.includes(c)), K = C.filter((c) => c.type === "checking"), q = on.filter(aDire).length, sansQui = on.filter((c) => manque(c).qui), bloc = (t, L) => (L.length ? `<div class="titre-bloc"><h2>${t}</h2></div>${L.map(carteCompte).join("")}` : "");
  return `<section class="page-fy">${parle(`J’ai lu ${pluriel(C.length, "compte")} chez Finary. ${q ? `Il me manque ${q > 1 ? `une réponse pour ${q} d’entre eux` : "une réponse"}, puis je te montre tout avant d’ajouter.` : "Garde ceux que tu veux suivre ici. Je te montre tout avant d’ajouter."}`)}
  ${bloc("À compléter", A)}${sansQui.length > 2 ? `<div class="carte"><p class="et">Les ${sansQui.length} comptes sans nom sont tous à :</p><div class="puces">${E.personnes.map((p) => `<button class="puce" data-a="fy-tous" data-v="${h(p.id)}">${h(p.nom || "Sans nom")}</button>`).join("")}</div></div>` : ""}${bloc(A.length ? "Je les ai reconnus" : "Tes comptes", B)}${K.length ? `${bloc("Tes comptes courants", K)}${info("Ils sont déjà dans ton mois : laisse-les éteints.")}` : ""}
  ${pied(bouton(!on.length ? "Allume au moins un compte" : q ? `Encore ${pluriel(q, "réponse")}` : "Voir les lignes", "fy-lignes", { icone: "arrow-right", off: !on.length || q > 0 }), `<button class="lien" data-a="fy-annuler">${F.changer ? "Ne rien changer" : "Plus tard"}</button>`)}</section>`;
}
function vueEtat(m) {
  const L = suivis(E), c = m.controle, S = m.soucis || [], X = m.neufs || [], N = m.nouvelles || 0, V = m.absentes || [], ecarts = c?.ecarts || [];
  return `<section class="page-fy">${panne()}${F.coupee && !F.erreur ? alerte("La lecture s’est arrêtée", "Claude ne me laisse plus lire Finary. Touche « Actualiser », je te dis quoi faire.") : ""}${F.erreur || F.coupee ? "" : parle(N ? `${pluriel(N, "ligne")} de Finary ${N > 1 ? "attendent" : "attend"} ta réponse. Touche le bouton, on regarde ensemble.` : S.length ? "Tes lignes suivent Finary, mais une banque est à reconnecter chez eux." : "Tes lignes suivent Finary. Je relis tes comptes dès que tu ouvres le site, puis toutes les 10 minutes.")}
  <div class="carte liste"><div class="ligne-info"><span><b>Dernière lecture</b><small>${pluriel(m.comptes.length, "compte")}, ${pluriel(L.length, "ligne suivie", "lignes suivies")}</small></span><b>${m.lu ? quand(m.lu) : "jamais"}</b></div>${c?.sur ? `<div class="ligne-info"><span><b>Contrôle</b><small>Le total de chaque compte chez Finary, face à mes lignes</small></span><b>${ecarts.length ? pluriel(ecarts.length, "écart") : `${c.justes} sur ${c.sur} justes`}</b></div>` : ""}</div>
  ${X.length ? `<div class="carte constat">${ico("plus", 22)}<div><b>${X.length > 1 ? `${X.length} nouveaux comptes` : "Un nouveau compte"} chez Finary</b><p>${X.map(h).join(", ")}</p>${bouton(X.length > 1 ? "Les ajouter ici" : "L’ajouter ici", "fy-comptes", { cl: "creux", icone: "plus" })}</div></div>` : ""}
  ${ecarts.length ? alerte("À comparer avec Finary", ecarts.slice(0, 5).map((x) => `<b>${h(x.nom)}</b> : ${x.lu === null || x.rate ? "pas lu en entier" : `${eur(x.lu)} ici, ${eur(x.dit)} chez Finary`}`).join("<br>")) : ""}
  ${S.length ? alerte("À reconnecter chez Finary", `${S.map((x) => `<b>${h(x.nom)}</b>${x.lu ? `, plus à jour depuis le ${x.lu.split("-").reverse().join("/")}` : ""}`).join("<br>")}<br>Ces montants peuvent être anciens.`) : ""}
  ${V.length ? info(`Plus chez Finary : ${V.map(h).join(", ")}. Je n’y touche pas. Si tu as vendu, note la vente dans la fiche.`) : ""}
  ${(m.ajouts || []).length ? `<div class="titre-bloc"><h2>Ajoutées toutes seules</h2></div><div class="carte liste">${[...m.ajouts].reverse().map((x) => `<div class="ligne-info"><span><b>${h(x.nom)}</b><small>${dateCourte(x.d)}</small></span><button class="lien" data-a="fy-oter" data-v="${h(x.id)}">Enlever</button></div>`).join("")}</div>` : ""}
  ${info("Ce que tu corriges à la main reste comme tu l’as mis. Je ne change jamais rien chez Finary.")}
  <div class="carte liste fy-gestes"><button class="actif" data-a="fy-comptes">${ico("list-checks", 20)}<span><b>Ajouter ou changer des comptes</b><small>Une nouvelle banque ? Relie-la chez Finary, puis touche ici</small></span>${ico("chevron-right", 18)}</button>${(m.non || []).length ? `<button class="actif" data-a="fy-ecartees">${ico("undo-2", 20)}<span><b>Revoir les lignes écartées</b><small>${pluriel(m.non.length, "ligne")}</small></span>${ico("chevron-right", 18)}</button>` : ""}<button class="actif" data-a="fy-quitter">${ico("x", 20)}<span><b>Ne plus suivre Finary</b></span>${ico("chevron-right", 18)}</button></div>
  ${F.erreur && !reessayable() ? "" : pied(bouton(N ? `Voir ${N > 1 ? `les ${N} lignes` : "la ligne"}` : "Actualiser", "fy-actualiser", { icone: "refresh-cw" }))}</section>`;
}
export function vue() {
  const m = reglages(), L = suivis(E);
  if (enDemo()) return `<section class="page-fy">${parle("Ici, les chiffres sont inventés. Quitte la démo pour lire ton compte Finary.")}</section>`;
  if (F.etape === "attente") return `<section class="page-fy"><h1>Je lis Finary</h1><div class="imp-attente" role="status">${ico("loader-circle", 40)}<p class="doux">${h(F.texte)}</p></div>${F.sur ? `<div class="barre" role="progressbar" aria-label="Comptes lus" aria-valuemin="0" aria-valuemax="${F.sur}" aria-valuenow="${F.faits}"><i style="width:${Math.round((F.faits / F.sur) * 100)}%"></i></div>` : `<p class="aide centre">Claude te demandera peut-être ton accord : touche « Autoriser ».</p>`}<button class="lien" data-a="fy-annuler">Arrêter la lecture</button></section>`;
  if (F.etape === "lignes" && lignesLues("fy-retour")) return `<section class="page-fy"><h1>Avant d’ajouter</h1>${apercuLignes()}</section>`;
  if (F.etape === "comptes" && F.lus) return vueComptes();
  if (F.etape === "quitter") return `<section class="page-fy">${parle(`Je ne lirai plus Finary. Que faire ${L.length > 1 ? `des ${L.length} lignes suivies` : "de la ligne suivie"} ?`)}${bouton("Les garder dans Mon Cap", "fy-arreter", { d: { v: "garder" } })}${bouton("Les enlever aussi", "fy-arreter", { cl: "creux", d: { v: "enlever" } })}<button class="lien" data-a="fy-annuler">Continuer à suivre Finary</button></section>`;
  if (m) return vueEtat(m);
  return `<section class="page-fy"><h1>Tes comptes Finary, ici</h1>${panne() || `${parle("Je lis ton compte Finary avec ton Claude, et je range tout : comptes, titres, quantités, prix d’achat, crédits.")}
  <div class="carte liste">${[["eye", "Tu vois tout avant", "La première fois, je te montre les lignes neuves avant de les ajouter."], ["check-check", "Rien en double", "Ce que tu as déjà noté est reconnu et mis à jour."], ["refresh-cw", "Toujours à jour", "Je relis tes comptes dès que tu ouvres le site, puis toutes les 10 minutes, sur tous tes appareils."], ["lock", "Lecture seule", "Je ne change jamais rien chez Finary."]].map(([i, t, s]) => `<div class="ligne-info fy-pt">${ico(i, 22)}<span><b>${t}</b><small>${s}</small></span></div>`).join("")}</div>
  <details class="carte det" data-k="fy-relier"><summary><span>Finary n’est pas encore relié à Claude ?</span></summary>${relierClaude()}</details>`}
  ${F.erreur && !reessayable() ? "" : pied(bouton(F.erreur ? "Réessayer" : "Lire mes comptes Finary", "fy-connecter", { icone: F.erreur ? "refresh-cw" : "landmark" }))}</section>`;
}

const poserVoir = () => { F.aVoir = new Set(F.comptes.filter((c) => F.choix.has(c.id) && aDire(c)).map((c) => c.id)); };
const lancer = async (o) => { F.aVoir = null; F.attend = ""; F.seule = false; if (E.vus.finaryStop || E.vus.finaryAttend) maj(() => { delete E.vus.finaryStop; delete E.vus.finaryAttend; }); await lireComptes(o); if (F.etape === "comptes") { poserVoir(); montrer(); } };
const laisser = () => { tour++; F.seule = false; viderLignes(); Object.assign(F, { etape: "", lus: null, erreur: "", code: "" }); };
const libre = () => document.visibilityState === "visible" && !nav.feuilles.length && !["finary", "actualiser", "importer", "baguette", "scan"].includes(nav.page) && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
/** Tant que rien n'est branché : une carte entière, en haut de Patrimoine et de « Mes connexions ». Elle montre la lecture qui se fait toute seule, ou dit ce qui la bloque. */
const carte = () => {
  if (enDemo() || reglages() || F.etape === "attente") return ""; const dit = F.seule ? (F.sur ? `Je lis tes comptes : ${F.faits} sur ${F.sur}` : "Je me branche. Si Claude te demande ton accord, touche « Autoriser ».") : F.attend ? h(F.attend) : "Tes comptes, tes titres et leurs prix arrivent ici, puis se mettent à jour tout seuls.";
  return `<div class="carte fy-carte" data-k="fy-carte"><div class="fy-tete">${pastille("landmark", 3, 48)}<span role="status"><b>Finary</b><small>${dit}</small></span></div>${F.seule ? `<div class="barre" role="progressbar" aria-label="Comptes lus" aria-valuemin="0" aria-valuemax="${F.sur || 1}" aria-valuenow="${F.faits}"><i style="width:${F.sur ? Math.round((F.faits / F.sur) * 100) : 6}%"></i></div>` : bouton(F.attend ? "Réessayer" : "Lire mes comptes Finary", "fy-lire", { icone: F.attend ? "refresh-cw" : "landmark" })}</div>`;
};
/** Montre les lignes qui attendent : tout de suite si la lecture vient d'avoir lieu, sinon après une nouvelle lecture. */
const verifier = () => { const m = reglages(), x = F.dernier; F.dernier = null; if (m?.nouvelles && x && Date.now() - x.t < TOUTES) return ranger(m, x.C, x.l, { avis: x.avis }); return relire(m); };
export function brancher() {
  if (F.ouvert) return; F.ouvert = true; brancherConnexions(); PAGES_PLUS.finary = { vue, niveau: 2, titre: () => "Finary" };
  agir({
    finary: () => { if (F.etape !== "attente" && !(F.etape === "lignes" && lignesLues("fy-retour"))) { F.etape = ""; F.erreur = ""; if (horsClaude()) Object.assign(F, { erreur: raison({ code: "hors-claude" }, "Finary"), code: "hors-claude" }); } aller("finary"); },
    "fy-lire": (d, el) => { if (F.etape === "attente") return aller("finary"); faire("finary", {}, el); if (F.code !== "hors-claude" && F.etape !== "lignes") lancer(); },
    "fy-connecter": () => lancer(), "fy-comptes": () => lancer({ changer: true }), "fy-actualiser": () => verifier(),
    "fy-voir": (d, el) => { faire("finary", {}, el); if (reglages() && !F.etape && !F.erreur) verifier(); },
    "fy-annuler": () => { const dedans = !!reglages() || F.etape === "attente"; laisser(); if (dedans) rendre(); else retour(); }, "fy-retour": () => { const la = F.lus; viderLignes(); F.etape = la ? "comptes" : ""; rendre(); globalThis.scrollTo?.(0, 0); }, "fy-quitter": () => { F.etape = "quitter"; rendre(); },
    "fy-compte": (d) => { F.choix.has(d.v) ? F.choix.delete(d.v) : F.choix.add(d.v); vibrer(6); rendre(); }, "fy-env": (d, el) => { F.plus[d.v].env = el.value; rendre(); }, "fy-qui": (d, el) => { F.plus[d.v].qui = el.value; rendre(); },
    "fy-tous": (d) => { for (const c of F.comptes) if (F.choix.has(c.id) && manque(c).qui) F.plus[c.id].qui = d.v; vibrer(6); rendre(); },
    "fy-lignes": () => { if (!F.lus) return; const M = choisis(); if (!M.comptes.length || F.comptes.some((c) => F.choix.has(c.id) && aDire(c))) return dire("Réponds d’abord aux questions en haut.", { ton: "non" }); ranger(M, F.comptes, F.lus, { avis: F.lus.avisComptes }); },
    "fy-oter": (d) => { const annuler = photo(); refuser([d.v]); rendre(); dire("Enlevée. Je ne la remettrai pas", { annuler }); },
    "fy-ecartees": () => { const M = { ...reglages(), non: [] }; relire(M); },
    "fy-arreter": (d) => { const annuler = photo(), n = suivis(E).length; tour++; maj(() => { arreter(E, d.v === "garder"); delete E.vus.finary; E.vus.finaryStop = true; noterPatrimoine(); }); laisser(); aller("patrimoine", {}, { racine: true }); dire(d.v === "garder" ? "Finary n’est plus suivi. Tes lignes restent." : `${pluriel(n, "ligne")} enlevée${n > 1 ? "s" : ""}`, { annuler: garder(annuler, { quoi: "Fin du suivi de Finary" }) }); },
  });
  // La pastille de fraîcheur suit la vraie date : un cours lu en direct date de la dernière lecture, un montant du jour où Finary l’a reçu. Une banque en panne garde sa dernière bonne lecture.
  lecteurs.push((a) => { const m = a.lien?.source === "finary" ? reglages() : null; if (!m?.dates) return null; const c = a.lien.compte, d = m.dates[c] || null; return aParts(a) && a.ref && m.lu && !m.pannes?.includes(c) ? jourDe(m.lu) : d; });
  sources.push({ id: "finary", icone: "landmark", nom: "Finary", get action() { return !enDemo() && reglages()?.nouvelles ? "fy-voir" : "finary"; }, haut: true, carte, titre: () => (reglages() ? (F.coupee ? "Finary" : "Finary en direct") : "Finary"), relie: () => !!reglages(), detail: () => { if (enDemo()) return null; const m = reglages(); return F.etape === "attente" ? "Lecture en cours…" : !m ? "Lis tous tes comptes d’un geste" : F.coupee ? "Lecture arrêtée, touche ici pour la relancer" : [m.nouvelles ? `${pluriel(m.nouvelles, "ligne")} à vérifier, touche ici` : `Lu ${quand(m.lu)}`, m.neufs?.length && pluriel(m.neufs.length, "nouveau compte", "nouveaux comptes"), m.soucis?.length && `${pluriel(m.soucis.length, "compte")} à reconnecter`].filter(Boolean).join(", "); } });
}
/** Une lecture toutes les dix minutes tant que le site est ouvert, tous appareils confondus, et jamais pendant qu'on écrit. À l'ouverture, elle part tout de suite. Sans rien de branché, c'est la toute première lecture qui part, sans attendre un geste. */
export async function veiller() {
  const m = reglages(); if (!m) { if (F.ouvert && !F.seule && !F.etape && !E.vus.finaryStop && !horsClaude() && !enDemo() && parcours() === "patrimoine" && libre() && Date.now() - (E.vus.finaryAttend || 0) > UN_JOUR && Date.now() - F.essai > PATIENCE) { F.essai = Date.now(); await premiereFois(); } return; }
  if (!F.ouvert || F.etape || horsClaude() || enDemo() || parcours() !== "patrimoine" || !libre() || Date.now() - (m.lu || 0) < TOUTES || Date.now() - F.essai < PATIENCE) return; F.essai = Date.now(); await relire(m, { fond: true });
}
export async function brancherFinary() {
  if ((await fiche("depart/finary"))?.oui !== true) return false; brancher(); ailleurs.temoin = temoin;
  if (!globalThis.sansVeille) { setInterval(temoinVif, 10e3); setInterval(() => { veiller().catch(() => {}); }, 6e4); } return true; // la veille regarde chaque minute, et lit toutes les dix
}
