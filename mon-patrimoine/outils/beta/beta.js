// La version d'essai privée, dans claude.ai : elle seule sait lire Finary et CoinGecko, avec les accès de la personne. Ajoutée par outils/apercu.mjs ; l'appli publiée ne contient aucun fichier de ce dossier.
import { E, maj, photo, id, auj, noterPatrimoine, enDemo, parcours } from "../../app/js/etat.js";
import { h, ico, eur, agir, bouton, aller, rendre, nav, dire, inter, ouvrir, fermer, feuille, pluriel } from "../../app/js/ui.js";
import { sources } from "../../app/js/services/cours.js";
import { rapprocher, integrer } from "../../app/js/calculs/rapprocher.js";
import { classeDe, jourDe } from "../../app/js/calculs/mouvements.js";
import { ENVELOPPES } from "../../app/js/contenu/classes.js";
import { poserLignes } from "../../app/js/ecrans/importer-lignes.js";
import { appel, raison, rafraichir, horsClaude } from "./pont.js";
import { comptes, lignes, enveloppe, suivis, arreter } from "./finary.js";
import { brancherCryptos, actualiser } from "./crypto.js";
import { brancherVoix } from "./voix.js";
import { brancherIA } from "./ia.js";

const QUOTIDIEN = 6 * 36e5, CINQ = 5 * 6e4, F = { etape: "", erreur: "" }, K = { erreur: "", lu: null, enCours: false, inconnus: [], faits: 0 };
const quand = (t) => { const d = new Date(t), j = jourDe(t); return `${j === auj() ? "aujourd’hui" : `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`; };
const lireFinary = (outil, entree) => appel("Finary", outil, entree), ENV = ["pea", "cto", "assurance-vie", "per", "crypto", "crowdfunding", "scpi", "autre"], TYPES = { investment: "Placements", saving: "Épargne", checking: "Compte courant", crypto: "Crypto", "real-estate": "Immobilier", loan: "Crédit", credit: "Crédit", startup: "Entreprise", other: "Autre" };
const reglages = () => E.vus.finary || null, info = (t, i = "info") => `<p class="aide">${ico(i, 16)} <span>${t}</span></p>`, alerte = (titre, t) => `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>${titre}</b><p>${t}</p></div></div>`;

// --- Finary ---------------------------------------------------------------------------------------------
const souci = (c) => `<b>${h(c.nom)}</b> ne se met plus à jour${c.lu ? ` depuis le ${new Date(`${c.lu}T12:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : ""}`;
function feuilleFinary() {
  const m = reglages(), L = suivis(E), T = (corps, pied = "") => feuille("Finary", corps, { sous: "Lecture seule : je ne change jamais rien chez Finary.", pied }), erreur = F.erreur ? alerte("Lecture impossible", h(F.erreur)) : "";
  if (enDemo()) return T(`<p>Quitte la démo pour relier ton compte : ici, les chiffres sont inventés.</p>`);
  if (F.etape === "attente") return T(`<div class="imp-attente" role="status">${ico("loader-circle", 40)}<p class="doux">${h(F.texte)}</p></div><p class="aide centre">Claude te demandera peut-être ton accord.</p>`);
  if (F.etape === "quitter") return T(`<p>Je ne lirai plus Finary. Que faire des ${pluriel(L.length, "ligne")} déjà ${L.length > 1 ? "ajoutées" : "ajoutée"} ?</p>${bouton("Les garder dans Mon Cap", "fy-arreter", { d: { v: "garder" } })}${bouton("Les enlever aussi", "fy-arreter", { cl: "creux", d: { v: "enlever" } })}<button class="lien" data-a="fy-annuler">Continuer à suivre Finary</button>`);
  if (F.etape === "comptes") {
    const C = F.comptes, n = C.filter((c) => F.choix.has(c.id)).length, tous = n === C.length;
    return T(`${erreur}<p class="doux">Choisis les comptes à suivre. Tu verras tout avant que j’ajoute quoi que ce soit.</p><button class="lien" data-a="fy-tous">${tous ? "Tout décocher" : "Tout cocher"}</button>
    ${C.map((c) => { const on = F.choix.has(c.id), a = F.plus[c.id]; return `<div class="carte" data-k="fy-${h(c.id)}">${inter("fy-compte", on, h(c.nom), { d: { v: c.id }, aide: [h(c.banque), TYPES[c.type] || "", c.valeur === null ? "montant inconnu" : eur(c.valeur)].filter(Boolean).join(" · ") })}${on && c.souci ? info(`Ce compte ne se met plus à jour chez Finary${c.lu ? ` depuis le ${c.lu.split("-").reverse().join("/")}` : ""}. Reconnecte-le dans Finary.`, "triangle-alert") : ""}
      ${on && c.type === "investment" && !enveloppe(c) ? `<label class="champ"><span class="et">Quel type de compte ?</span><select class="saisie" data-c="fy-env" data-v="${h(c.id)}">${[["", "Je ne sais pas"], ...ENV.map((e) => [e, ENVELOPPES.find((x) => x.id === e).nom])].map(([v, t]) => `<option value="${v}" ${(a.env || "") === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
      ${on && E.personnes.length > 1 ? `<label class="champ"><span class="et">À qui ?</span><select class="saisie" data-c="fy-qui" data-v="${h(c.id)}">${E.personnes.map((p) => `<option value="${h(p.id)}" ${a.qui === p.id ? "selected" : ""}>${h(p.nom || "Sans nom")}</option>`).join("")}</select></label>` : ""}</div>`; }).join("")}`, bouton(n ? `Lire ${pluriel(n, "compte")}` : "Choisis au moins un compte", "fy-lire", { off: !n }));
  }
  if (!m) return T(`${erreur}<p>Tes comptes Finary arrivent ici d’eux-mêmes : soldes, titres, quantités et prix d’achat.</p>${info("Tu choisis les comptes, tu vérifies chaque ligne, puis tu ajoutes. Une ligne déjà notée n’est pas doublée.")}${info("Ce que tu corriges à la main reste comme tu l’as mis.")}`, bouton("Voir mes comptes", "fy-comptes", { icone: "landmark" }));
  return T(`${erreur}<div class="carte liste"><div class="ligne-info"><span><b>Dernière lecture</b><small>${pluriel(m.comptes.length, "compte")}, ${pluriel(L.length, "ligne")}</small></span><b>${m.lu ? quand(m.lu) : "jamais"}</b></div></div>
  ${m.nouvelles ? info(`${pluriel(m.nouvelles, "ligne")} à vérifier : touche Actualiser.`, "lightbulb") : ""}${(m.soucis || []).length ? alerte("À reconnecter chez Finary", `${m.soucis.map(souci).join(", ")}. Ces montants peuvent être anciens.`) : ""}
  ${(m.absentes || []).length ? info(`Plus chez Finary : ${m.absentes.map((x) => h(x.nom)).join(", ")}. Je n’y touche pas. Si tu as vendu, note la vente dans la fiche.`) : ""}
  <button class="lien" data-a="fy-comptes">Changer de comptes</button><button class="lien" data-a="fy-quitter">Ne plus suivre Finary</button>`, bouton("Actualiser", "fy-actualiser", { icone: "refresh-cw" }));
}
const montrer = () => { if (nav.feuilles.some((f) => f.cle === "finary" && !f.sort)) rendre(); }, attendre = (texte) => { Object.assign(F, { etape: "attente", texte, erreur: "" }); montrer(); };
let tour = 0; // une lecture abandonnée ne revient pas s'afficher
const echec = (e, etape = "") => { console.warn("Finary", e?.code || e?.message); Object.assign(F, { etape, erreur: raison(e, "Finary") }); montrer(); rendre(); };

async function voirComptes() {
  const moi = ++tour, m = reglages(); attendre("Je demande la liste de tes comptes…"); await rafraichir("Finary");
  try {
    const r = await comptes(lireFinary); if (moi !== tour) return; if (!r.comptes.length) { F.etape = ""; F.erreur = "Finary ne me montre aucun compte."; return montrer(); }
    Object.assign(F, { etape: "comptes", comptes: r.comptes, choix: new Set(m ? m.comptes.filter((x) => r.comptes.some((c) => c.id === x)) : r.comptes.map((c) => c.id)), plus: Object.fromEntries(r.comptes.map((c) => [c.id, { env: m?.env?.[c.id] || "", qui: m?.qui?.[c.id] || E.personnes[0]?.id || "" }])) }); montrer();
  } catch (e) { if (moi === tour) echec(e); }
}
// fond : lecture au lancement. Elle met à jour les lignes déjà reliées, et rien d'autre.
async function lireTout(M, { fond = false } = {}) {
  const moi = ++tour, demo = enDemo(); if (!fond) { attendre("Je lis tes comptes, compte par compte…"); await rafraichir("Finary"); }
  try {
    const r = await comptes(lireFinary), C = r.comptes.filter((c) => M.comptes.includes(c.id)).map((c) => ({ ...c, enveloppe: M.env?.[c.id] || enveloppe(c), qui: E.personnes.length > 1 ? M.qui?.[c.id] : null })), l = await lignes(lireFinary, C); if (moi !== tour || demo !== enDemo()) return;
    const refus = new Set(M.non || []), garde = l.lignes.filter((x) => !refus.has(x.lien.id)), R = rapprocher(garde, E.actifs, { premier: E.personnes[0]?.id }), relie = (x) => E.actifs.find((a) => a.id === x.actif)?.lien?.id === x.ligne.lien.id, connues = R.filter((x) => relie(x) && !x.demander), reste = R.filter((x) => !connues.includes(x)), vus = new Set(l.lignes.map((x) => x.lien.id));
    const absentes = () => suivis(E).filter((a) => l.lus.includes(a.lien.compte) && !vus.has(a.lien.id) && !(classeDe(a).dette && !a.valeur) && (a.quantite || a.valeur)), noter = (plus = {}) => { E.vus.finary = { comptes: M.comptes, env: M.env || {}, qui: M.qui || {}, non: M.non || [], lu: Date.now(), soucis: C.filter((c) => c.souci).map((c) => ({ nom: c.nom, lu: c.lu })), absentes: absentes().map((a) => ({ id: a.id, nom: a.nom })), nouvelles: 0, ...plus }; };
    const poser = () => { integrer(E, connues.map((x) => ({ ligne: x.ligne, actif: x.actif, classe: x.classe })), { jour: auj(), id }); for (const a of suivis(E)) if (a.lien.id.startsWith("d:") && l.lus.includes(a.lien.compte) && !vus.has(a.lien.id)) Object.assign(a, { valeur: 0, maj: auj() }); }; // le compte n'est plus dans le rouge
    F.etape = ""; F.erreur = "";
    if (fond || !reste.length) { const annuler = photo(); maj(() => { poser(); noter({ nouvelles: reste.length }); noterPatrimoine(); }); if (!fond) { fermer("finary"); dire(connues.length ? `${pluriel(connues.length, "ligne")} à jour` : "Rien de nouveau", { annuler }); } if (!fond && l.avis.length) dire(l.avis[0], { ton: "non" }); return lireCryptos(); }
    if (connues.length) maj(() => { poser(); if (E.vus.finary) noter({ nouvelles: reste.length }); noterPatrimoine(); });
    poserLignes({ lignes: reste.map((x) => x.ligne), liquidites: null, total: null, verifie: null, sur: 1, avis: [...r.avis, ...l.avis], banque: null, devise: "EUR", date: auj() }, "Finary", { fixe: true, absentes, apres: (x, T) => noter({ non: [...new Set([...(M.non || []), ...T.filter((t) => t.a === "non").map((t) => t.ligne.lien.id)])], nouvelles: T.filter((t) => t.a === null).length }) || setTimeout(lireCryptos, 900) });
    aller("importer", { v: "portefeuille" });
  } catch (e) { if (moi === tour) echec(e, F.etape === "attente" && F.comptes && !reglages() ? "comptes" : ""); }
}
const ouvrirFinary = () => ouvrir("finary", feuilleFinary, { auRevoir: () => { if (F.etape !== "attente") F.etape = ""; } });
agir({
  finary: () => { if (F.etape === "attente") return ouvrirFinary(); F.etape = ""; if (horsClaude()) F.erreur = raison({ code: "hors-claude" }, "Finary"); ouvrirFinary(); }, "fy-comptes": voirComptes, "fy-annuler": () => { F.etape = ""; montrer(); }, "fy-quitter": () => { F.etape = "quitter"; montrer(); },
  "fy-compte": (d) => { F.choix.has(d.v) ? F.choix.delete(d.v) : F.choix.add(d.v); montrer(); }, "fy-tous": () => { F.choix = new Set(F.choix.size === F.comptes.length ? [] : F.comptes.map((c) => c.id)); montrer(); }, "fy-env": (d, el) => { F.plus[d.v].env = el.value; }, "fy-qui": (d, el) => { F.plus[d.v].qui = el.value; },
  "fy-lire": () => { if (!F.choix.size) return; const L = [...F.choix], de = (k) => Object.fromEntries(L.filter((x) => F.plus[x][k]).map((x) => [x, F.plus[x][k]])); lireTout({ ...(reglages() || {}), comptes: L, env: de("env"), qui: de("qui") }); }, "fy-actualiser": () => lireTout(reglages()),
  "fy-arreter": (d) => { const annuler = photo(), n = suivis(E).length; tour++; maj(() => { arreter(E, d.v === "garder"); delete E.vus.finary; noterPatrimoine(); }); F.etape = ""; fermer("finary"); dire(d.v === "garder" ? "Finary n’est plus suivi. Tes lignes restent." : `${pluriel(n, "ligne")} enlevée${n > 1 ? "s" : ""}`, { annuler }); },
});

// --- les cours des cryptos --------------------------------------------------------------------------------
const cryptos = () => E.actifs.filter((a) => classeDe(a).groupe === "crypto" && a.quantite > 0);
async function lireCryptos(force = false) {
  if (K.enCours || enDemo() || !E.parcours || !cryptos().length) return; K.enCours = true; if (force) { rendre(); await rafraichir("CoinGecko"); }
  const r = await actualiser(() => E, (f) => { if (!enDemo()) maj(() => { f(); noterPatrimoine(); }); }, { force, redessiner: rendre }).catch((e) => ({ erreur: e, faits: 0, inconnus: [] }));
  Object.assign(K, { enCours: false, erreur: r.erreur ? raison(r.erreur, "CoinGecko") : "", inconnus: r.inconnus, faits: r.faits }); if (r.faits) K.lu = Date.now(); rendre();
  if (force) dire(K.erreur || `${pluriel(r.faits, "cours", "cours")} à jour`, K.erreur ? { ton: "non" } : {});
}
const feuilleCours = () => feuille("Cours des cryptos", `${K.erreur ? alerte("Lecture impossible", h(K.erreur)) : ""}<p>${K.lu ? `Prix lus ${quand(K.lu)} chez CoinGecko.` : "Pas encore de prix lu aujourd’hui."}</p>
  ${K.inconnus.length ? info(`Sans cours : ${K.inconnus.map(h).join(", ")}. Je garde le prix que tu as noté.`) : ""}${info("CoinGecko donne des dollars. Je convertis avec l’EURC, un jeton qui suit l’euro : il peut y avoir un petit écart.")}${info("Tes quantités et tes prix d’achat ne bougent jamais.")}`, { pied: bouton(K.enCours ? "Lecture…" : "Actualiser", "ck-lire", { icone: "refresh-cw", off: K.enCours }) });
agir({ cours: () => ouvrir("cours", feuilleCours), "ck-lire": () => { K.erreur = ""; lireCryptos(true); } });

// --- brancher -------------------------------------------------------------------------------------------
brancherCryptos(); Promise.all([brancherVoix(), brancherIA()]).then((L) => { if (L.some(Boolean)) rendre(); });
sources.push(
  { id: "finary", icone: "landmark", nom: "Finary", action: "finary", detail: () => { const m = reglages(); return F.erreur && m ? F.erreur : F.etape === "attente" ? "Lecture en cours…" : !m ? "Relier mes comptes, en lecture seule" : [`Lu ${quand(m.lu)}`, m.nouvelles && `${m.nouvelles} à vérifier`, m.soucis?.length && `${pluriel(m.soucis.length, "compte")} à reconnecter`].filter(Boolean).join(" · "); } },
  { id: "cours", icone: "refresh-cw", nom: "Cours des cryptos", action: "cours", detail: () => (!cryptos().length ? null : K.enCours ? "Lecture en cours…" : K.erreur || (K.lu ? `Lus ${quand(K.lu)}` : enDemo() ? "Pas dans la démo" : "Pas encore lus")) },
);
// On ne lit rien pendant que la personne écrit ou vérifie quelque chose.
const libre = () => document.visibilityState === "visible" && !nav.feuilles.length && !["actualiser", "importer"].includes(nav.page) && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
async function veiller() { if (!libre() || horsClaude() || enDemo() || parcours() !== "patrimoine") return; await lireCryptos(); const m = reglages(); if (m && F.etape !== "attente" && Date.now() - (m.lu || 0) > QUOTIDIEN && !(F.essai && Date.now() - F.essai < CINQ * 6)) { F.essai = Date.now(); await lireTout(m, { fond: true }); } }
export { lireTout, lireCryptos, veiller };
if (!globalThis.sansVeille) { setTimeout(veiller, 1200); setInterval(veiller, CINQ); document.addEventListener("visibilitychange", veiller); }
rendre();
