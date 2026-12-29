// La page « Finary » du propriétaire de la page Claude, et de lui seul. Elle s'allume avec une fiche posée dans sa base privée (depart/finary), jamais ailleurs : les conditions de Finary réservent son connecteur à un usage personnel.
// Lecture seule. Rien n'entre dans le patrimoine sans un aperçu et un geste ; ensuite, seules les lignes reliées se remettent à jour toutes seules.
import { E, maj, photo, id, auj, noterPatrimoine, enDemo, parcours } from "../../app/js/etat.js";
import { h, ico, eur, agir, faire, bouton, aller, retour, rendre, nav, dire, inter, pluriel, vibrer, pastille } from "../../app/js/ui.js";
import { parle } from "../../app/js/pepite.js";
import { sources } from "../../app/js/services/cours.js";
import { garder } from "../../app/js/services/versions.js";
import { rapprocher, integrer } from "../../app/js/calculs/rapprocher.js";
import { classeDe, jourDe } from "../../app/js/calculs/mouvements.js";
import { noterFrais } from "../../app/js/calculs/frais.js";
import { ENVELOPPES } from "../../app/js/contenu/classes.js";
import { PAGES_PLUS } from "../../app/js/ecrans/pages-plus.js";
import { poserLignes, apercuLignes, lignesLues, viderLignes } from "../../app/js/ecrans/importer-lignes.js";
import { raison, rafraichir, horsClaude, fiche } from "./pont.js";
import { brancherConnexions } from "./connexions.js";
import { lireFinary, comptes, lignes, enveloppe, deduire, regrouper, accorder, suivis, arreter } from "./finary.js";

const TOUTES = 30 * 6e4, PATIENCE = 10 * 6e4, F = { ouvert: false, etape: "", erreur: "", code: "", texte: "", faits: 0, sur: 0, essai: 0, comptes: [], lus: null, choix: new Set(), plus: {} };
const ENV = ["pea", "cto", "assurance-vie", "per", "crypto", "crowdfunding", "private-equity", "scpi", "autre"], TYPES = { investment: "Placements", saving: "Épargne", checking: "Compte courant", crypto: "Crypto", "real-estate": "Immobilier", loan: "Crédit", credit: "Crédit", startup: "Entreprise", other: "Autre" };
const reglages = () => (E.vus.finary && Array.isArray(E.vus.finary.comptes) ? E.vus.finary : null), plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), envNom = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "", plusieurs = () => E.personnes.length > 1, prenom = (p) => E.personnes.find((x) => x.id === p)?.nom || "Sans nom";
/** Un compte relié chez Finary depuis la dernière fois qu'elle a choisi : à lui montrer, jamais à ajouter tout seul. */
const inconnu = (m, c) => !!m.connus?.length && !m.connus.includes(c.id);
const quand = (t) => { const d = new Date(t), j = jourDe(t); return `${j === auj() ? "aujourd’hui" : `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`; };
const info = (t, i = "info") => `<p class="aide">${ico(i, 16)} <span>${t}</span></p>`, alerte = (titre, t) => `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>${titre}</b><p>${t}</p></div></div>`;

// --- ce que je ne peux pas deviner -----------------------------------------------------------------------------------------
const manque = (c) => { const x = F.plus[c.id]; return { env: c.type === "investment" && !x.env, qui: plusieurs() && !x.qui }; }, aDire = (c) => { const m = manque(c); return m.env || m.qui; };
/** À qui est ce compte : le nom que Finary donne, s'il désigne une seule personne du foyer. */
const quiDit = (c) => { const Q = E.personnes.filter((p) => plat(p.nom).length > 1 && (c.gens || []).some((g) => ` ${plat(g)} `.includes(` ${plat(p.nom)} `))); return Q.length === 1 && (c.gens || []).length === 1 ? Q[0].id : ""; };
function preparer(C, L) {
  const m = reglages(), premier = E.personnes[0]?.id || "";
  F.plus = Object.fromEntries(C.map((c) => { const d = deduire(L.filter((l) => l.lien.compte === c.id), E.actifs, { premier }), env = m?.env?.[c.id] || enveloppe(c) || d.enveloppe || ""; return [c.id, { env, qui: m?.qui?.[c.id] || quiDit(c) || d.qui || "", pf: m?.pf?.[c.id] ?? d.plateforme ?? c.banque ?? "", seul: !!(enveloppe(c) || d.enveloppe) }]; }));
  F.choix = new Set(C.filter((c) => (m ? m.comptes.includes(c.id) || (inconnu(m, c) && c.type !== "checking") : c.type !== "checking")).map((c) => c.id));
}
/** Les lignes des comptes choisis, chacune avec son compte, sa maison et sa personne, face à ce qui est déjà noté. */
function preparees(C, L, M) {
  const premier = E.personnes[0]?.id || "", X = L.filter((l) => M.comptes.includes(l.lien.compte)).map((l) => { const e = M.env?.[l.lien.compte], q = plusieurs() ? M.qui?.[l.lien.compte] : null, pf = M.pf?.[l.lien.compte], dette = l.classe && classeDe(l).dette; return { ...l, ...(e && !dette ? { enveloppe: e } : {}), ...(q ? { qui: q } : {}), ...(pf !== undefined ? { plateforme: pf } : {}) }; });
  return accorder(regrouper(X, C.filter((c) => M.comptes.includes(c.id)), E.actifs), E.actifs, { premier });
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

/** Range ce qui vient d'être lu. fond : seules les lignes déjà reliées, sans question, bougent ; le reste attend la personne. */
function ranger(M, C, l, { fond = false, avis = [] } = {}) {
  const premier = E.personnes[0]?.id, refus = new Set(M.non || []), T = preparees(C, l.lignes, M), garde = T.filter((x) => !refus.has(x.lien.id)), R = rapprocher(garde, E.actifs, { premier }), relie = (x) => E.actifs.find((a) => a.id === x.actif)?.lien?.id === x.ligne.lien.id, connues = R.filter((x) => relie(x) && !x.demander && x.etat === "connu"), reste = R.filter((x) => !connues.includes(x));
  const vus = new Set(T.map((x) => x.lien.id)), suivies = C.filter((c) => M.comptes.includes(c.id)), absentes = () => suivis(E).filter((a) => M.comptes.includes(a.lien.compte) && l.lus.includes(a.lien.compte) && !vus.has(a.lien.id) && !(classeDe(a).dette && !a.valeur) && (a.quantite || a.valeur));
  const noter = (plus = {}) => { E.vus.finary = { comptes: M.comptes, env: M.env || {}, qui: M.qui || {}, pf: M.pf || {}, connus: M.connus || [], neufs: M.neufs || [], non: (M.non || []).slice(-400), lu: Date.now(), soucis: suivies.filter((c) => c.souci).map((c) => ({ nom: c.nom, lu: c.lu })), absentes: absentes().slice(0, 12).map((a) => a.nom), nouvelles: 0, controle: bilan(l.controle.filter((x) => M.comptes.includes(x.id))), ...plus }; };
  const poser = () => { integrer(E, connues.map((x) => ({ ligne: x.ligne, actif: x.actif, classe: x.classe })), { jour: auj(), id }); for (const a of suivis(E)) if (a.lien.id.startsWith("d:") && l.lus.includes(a.lien.compte) && !vus.has(a.lien.id)) Object.assign(a, { valeur: 0, maj: auj() }); }; // le compte n'est plus dans le rouge
  const frais = () => { const J = auj(), P = new Map(T.filter((x) => x.frais).map((x) => [x.lien.id, x.frais])); for (const a of suivis(E)) if (P.has(a.lien.id) && !a.fraisAn) noterFrais(E, { actif: a.id }, { t: P.get(a.lien.id), src: "Finary" }, { jour: J, id }); };
  Object.assign(F, { etape: "", erreur: "", code: "" }); if (fond || !reste.length) {
    const annuler = photo(); maj(() => { poser(); noter({ nouvelles: reste.length }); frais(); noterPatrimoine(); }); if (fond) return; F.lus = null; vibrer(); dire(connues.length ? `${pluriel(connues.length, "ligne")} à jour` : "Rien de nouveau", { annuler }); return montrer();
  }
  if (connues.length) maj(() => { poser(); if (reglages()) noter({ nouvelles: reste.length }); frais(); noterPatrimoine(); });
  const mots = [...avis, ...l.avis, ...bilan(l.controle.filter((x) => M.comptes.includes(x.id))).ecarts.filter((x) => !x.rate && x.lu !== null).map((x) => `${x.nom} : mes lignes font ${eur(x.lu)}, Finary affiche ${eur(x.dit)}. Compare avant d’ajouter.`)];
  poserLignes({ ok: true, format: "finary", lignes: reste.map((x) => x.ligne), liquidites: null, total: null, verifie: null, sur: 1, avis: mots, banque: null, devise: "EUR", date: auj(), monCap: true }, "Finary", { sortie: "fy-retour", quoi: "Lecture de Finary",
    // Ce qu'elle écarte ne revient pas ; ce qui reste sans réponse l'attend.
    aussi: (R, tout = R) => { const pris = new Set(R.map((r) => r.ligne.lien.id)), non = tout.filter((r) => r.a === "non" && !r.vide && !r.lu).map((r) => r.ligne.lien.id); noter({ non: [...new Set([...(M.non || []), ...non])].filter((x) => !pris.has(x)).slice(-400), nouvelles: tout.filter((r) => r.a === null).length }); },
    fini: () => { maj(frais); Object.assign(F, { etape: "", lus: null }); } });
  F.etape = "lignes"; montrer(); globalThis.scrollTo?.(0, 0);
}
/** Relire les comptes suivis. En fond, les achats et les ventes ne se relisent que si une quantité a bougé. */
async function relire(M, { fond = false } = {}) {
  const moi = ++tour, demo = enDemo(); if (!fond) { F.coupee = false; attendre("Je relis tes comptes…"); await rafraichir("Finary"); }
  try {
    const r = await comptes(lireFinary), C = r.comptes.filter((c) => M.comptes.includes(c.id)); M = { ...M, neufs: r.comptes.filter((c) => inconnu(M, c)).map((c) => c.nom).slice(0, 12) }; const Q = new Map(suivis(E).map((a) => [a.lien.id, a.lien.vu?.quantite ?? null])), change = (c, H) => H.some((x) => { const i = String(x.attributes?.holding_id || x.id), q = Number(x.attributes?.quantity); return Q.has(i) && Number.isFinite(q) && q !== Q.get(i); });
    const l = await lignes(lireFinary, C, { mouvements: fond ? change : true, ...(fond ? {} : { avance: (n, sur) => { if (moi === tour) attendre(`Je relis tes comptes : ${n} sur ${sur}`, n, sur); } }) }); if (moi !== tour || demo !== enDemo() || (fond && !libre())) return;
    F.coupee = false; ranger(M, C, l, { fond, avis: r.avis }); if (fond) rendre();
  } catch (e) { if (moi === tour) { if (!fond) return echec(e); F.essai = Date.now(); if (COUPEE.includes(e?.code)) { F.coupee = true; rendre(); } } } // un simple raté se retente tout seul ; une connexion coupée se dit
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
  return `<section class="page-fy">${panne()}${F.coupee && !F.erreur ? alerte("La lecture s’est arrêtée", "Claude ne me laisse plus lire Finary. Touche « Actualiser », je te dis quoi faire.") : ""}${F.erreur || F.coupee ? "" : parle(N ? `${pluriel(N, "ligne")} de Finary ${N > 1 ? "attendent" : "attend"} ta réponse. Touche le bouton, on regarde ensemble.` : S.length ? "Tes lignes suivent Finary, mais une banque est à reconnecter chez eux." : "Tes lignes suivent Finary. Je relis tes comptes dès que tu ouvres le site, puis toutes les 30 minutes.")}
  <div class="carte liste"><div class="ligne-info"><span><b>Dernière lecture</b><small>${pluriel(m.comptes.length, "compte")}, ${pluriel(L.length, "ligne suivie", "lignes suivies")}</small></span><b>${m.lu ? quand(m.lu) : "jamais"}</b></div>${c?.sur ? `<div class="ligne-info"><span><b>Contrôle</b><small>Le total de chaque compte chez Finary, face à mes lignes</small></span><b>${ecarts.length ? pluriel(ecarts.length, "écart") : `${c.justes} sur ${c.sur} justes`}</b></div>` : ""}</div>
  ${X.length ? `<div class="carte constat">${ico("plus", 22)}<div><b>${X.length > 1 ? `${X.length} nouveaux comptes` : "Un nouveau compte"} chez Finary</b><p>${X.map(h).join(", ")}</p>${bouton(X.length > 1 ? "Les ajouter ici" : "L’ajouter ici", "fy-comptes", { cl: "creux", icone: "plus" })}</div></div>` : ""}
  ${ecarts.length ? alerte("À comparer avec Finary", ecarts.slice(0, 5).map((x) => `<b>${h(x.nom)}</b> : ${x.lu === null || x.rate ? "pas lu en entier" : `${eur(x.lu)} ici, ${eur(x.dit)} chez Finary`}`).join("<br>")) : ""}
  ${S.length ? alerte("À reconnecter chez Finary", `${S.map((x) => `<b>${h(x.nom)}</b>${x.lu ? `, plus à jour depuis le ${x.lu.split("-").reverse().join("/")}` : ""}`).join("<br>")}<br>Ces montants peuvent être anciens.`) : ""}
  ${V.length ? info(`Plus chez Finary : ${V.map(h).join(", ")}. Je n’y touche pas. Si tu as vendu, note la vente dans la fiche.`) : ""}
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
  <div class="carte liste">${[["eye", "Tu vois tout avant", "Aucune ligne ne s’ajoute sans ton accord."], ["check-check", "Rien en double", "Ce que tu as déjà noté est reconnu et mis à jour."], ["refresh-cw", "Toujours à jour", "Je relis tes comptes dès que tu ouvres le site, puis toutes les 30 minutes, sur tous tes appareils."], ["lock", "Lecture seule", "Je ne change jamais rien chez Finary."]].map(([i, t, s]) => `<div class="ligne-info fy-pt">${ico(i, 22)}<span><b>${t}</b><small>${s}</small></span></div>`).join("")}</div>
  <details class="carte det" data-k="fy-relier"><summary><span>Finary n’est pas encore relié à Claude ?</span></summary>${relierClaude()}</details>`}
  ${F.erreur && !reessayable() ? "" : pied(bouton(F.erreur ? "Réessayer" : "Lire mes comptes Finary", "fy-connecter", { icone: F.erreur ? "refresh-cw" : "landmark" }))}</section>`;
}

const poserVoir = () => { F.aVoir = new Set(F.comptes.filter((c) => F.choix.has(c.id) && aDire(c)).map((c) => c.id)); };
const lancer = async (o) => { F.aVoir = null; await lireComptes(o); if (F.etape === "comptes") { poserVoir(); montrer(); } };
const laisser = () => { tour++; viderLignes(); Object.assign(F, { etape: "", lus: null, erreur: "", code: "" }); };
const libre = () => document.visibilityState === "visible" && !nav.feuilles.length && !["finary", "actualiser", "importer", "baguette", "scan"].includes(nav.page) && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
/** Tant qu'aucun compte n'est lu : une carte entière, en haut de Patrimoine et de « Mes connexions ». */
const carte = () => (enDemo() || reglages() || F.etape === "attente" ? "" : `<div class="carte fy-carte" data-k="fy-carte"><div class="fy-tete">${pastille("landmark", 3, 48)}<span><b>Finary</b><small>Tes comptes, tes titres et leurs prix arrivent ici, puis se mettent à jour tout seuls.</small></span></div>${bouton("Lire mes comptes Finary", "fy-lire", { icone: "landmark" })}</div>`);
export function brancher() {
  if (F.ouvert) return; F.ouvert = true; brancherConnexions(); PAGES_PLUS.finary = { vue, niveau: 2, titre: () => "Finary" };
  agir({
    finary: () => { if (F.etape !== "attente" && !(F.etape === "lignes" && lignesLues("fy-retour"))) { F.etape = ""; F.erreur = ""; if (horsClaude()) Object.assign(F, { erreur: raison({ code: "hors-claude" }, "Finary"), code: "hors-claude" }); } aller("finary"); },
    "fy-lire": (d, el) => { if (F.etape === "attente") return aller("finary"); faire("finary", {}, el); if (F.code !== "hors-claude" && F.etape !== "lignes") lancer(); },
    "fy-connecter": () => lancer(), "fy-comptes": () => lancer({ changer: true }), "fy-actualiser": () => relire(reglages()),
    "fy-annuler": () => { const dedans = !!reglages() || F.etape === "attente"; laisser(); if (dedans) rendre(); else retour(); }, "fy-retour": () => { const la = F.lus; viderLignes(); F.etape = la ? "comptes" : ""; rendre(); globalThis.scrollTo?.(0, 0); }, "fy-quitter": () => { F.etape = "quitter"; rendre(); },
    "fy-compte": (d) => { F.choix.has(d.v) ? F.choix.delete(d.v) : F.choix.add(d.v); vibrer(6); rendre(); }, "fy-env": (d, el) => { F.plus[d.v].env = el.value; rendre(); }, "fy-qui": (d, el) => { F.plus[d.v].qui = el.value; rendre(); },
    "fy-tous": (d) => { for (const c of F.comptes) if (F.choix.has(c.id) && manque(c).qui) F.plus[c.id].qui = d.v; vibrer(6); rendre(); },
    "fy-lignes": () => { if (!F.lus) return; const M = choisis(); if (!M.comptes.length || F.comptes.some((c) => F.choix.has(c.id) && aDire(c))) return dire("Réponds d’abord aux questions en haut.", { ton: "non" }); ranger(M, F.comptes, F.lus, { avis: F.lus.avisComptes }); },
    "fy-ecartees": () => { const M = { ...reglages(), non: [] }; relire(M); },
    "fy-arreter": (d) => { const annuler = photo(), n = suivis(E).length; tour++; maj(() => { arreter(E, d.v === "garder"); delete E.vus.finary; noterPatrimoine(); }); laisser(); aller("patrimoine", {}, { racine: true }); dire(d.v === "garder" ? "Finary n’est plus suivi. Tes lignes restent." : `${pluriel(n, "ligne")} enlevée${n > 1 ? "s" : ""}`, { annuler: garder(annuler, { quoi: "Fin du suivi de Finary" }) }); },
  });
  sources.push({ id: "finary", icone: "landmark", nom: "Finary", action: "finary", haut: true, carte, titre: () => (reglages() ? "Finary connecté" : "Finary"), relie: () => !!reglages(), detail: () => { if (enDemo()) return null; const m = reglages(); return F.etape === "attente" ? "Lecture en cours…" : !m ? "Lis tous tes comptes d’un geste" : F.coupee ? "Lecture arrêtée, touche ici pour la relancer" : [m.nouvelles ? `${m.nouvelles} à vérifier` : `Lu ${quand(m.lu)}`, m.neufs?.length && pluriel(m.neufs.length, "nouveau compte", "nouveaux comptes"), m.soucis?.length && `${pluriel(m.soucis.length, "compte")} à reconnecter`].filter(Boolean).join(", "); } });
}
/** Une lecture toutes les trente minutes tant que le site est ouvert, tous appareils confondus, et jamais pendant qu'on écrit. À l'ouverture, la première part tout de suite si la dernière a plus de trente minutes. */
export async function veiller() {
  const m = reglages(); if (!F.ouvert || !m || F.etape || horsClaude() || enDemo() || parcours() !== "patrimoine" || !libre() || Date.now() - (m.lu || 0) < TOUTES || Date.now() - F.essai < PATIENCE) return; F.essai = Date.now(); await relire(m, { fond: true });
}
export async function brancherFinary() {
  if ((await fiche("depart/finary"))?.oui !== true) return false; brancher(); return true;
}
