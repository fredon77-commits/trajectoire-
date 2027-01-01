import { E, M, maj, photo, id, auj, premium, noterPatrimoine, compteNom, moisNom, parcours, auChangement } from "../etat.js";
import * as Lecture from "../calculs/import.js";
import { classer, corriger, retenir, retenable, signer, dejaNotees, dejaImportees, soldePour, soldeSuivi, moisNeuf, suivreReleve, remplir, categorieDe, plat } from "../calculs/classement.js";
import { ditUnis, unirSurs } from "./meme-paiement.js";
import { etapesDe, manquePour, moisSuivant, secours, somme } from "../calculs/budget.js";
import { CATEGORIES } from "../contenu/marchands.js";
import { CONFIG } from "../config.js";
import { h, ico, eur, agir, faire, bouton, aller, rendre, nav, dire, vibrer, secouer, pluie, dateCourte, pluriel, segments, inter, pastille, ouvrir, fermer, feuille, nombre } from "../ui.js";
import { valoriser, classeDe } from "../calculs/mouvements.js";
import { avecNotes } from "../calculs/regles.js";
import { parle, pepite } from "../pepite.js";
import { appareil } from "../grand.js";
import * as Catalogue from "../services/catalogue.js";
import * as Oeil from "../services/oeil.js";
import { garder as garderVersion } from "../services/versions.js";
import { apercuLignes, poserDocs, lignesLues, viderLignes } from "./importer-lignes.js";
import { lireTableau } from "../calculs/dca.js";
import { apercuDca, dcaLu, poserDca, viderDca } from "./importer-dca.js";
import { parCompte } from "../calculs/table-ia.js";
import { boutonIA } from "./avec-ia.js"; import { sansIA } from "../sans-ia.js";

// Importer mes documents : relevés, listes de placements, tableaux, tous mélangés. Chacun est reconnu seul, rangé, et on montre le résumé avant de remplir.
// Le fichier est lu sur le téléphone. Rien n'est écrit avant le dernier bouton.
const S = {}; let jeton = 0, memo = new Map(); // memo : le calcul de chaque mois, refait à chaque réponse
const oublierCalcul = () => { memo = new Map(); };
const vider = (lignes = true) => { jeton++; S.stop?.abort(); (S.images || []).forEach((x) => x.url && URL.revokeObjectURL?.(x.url)); oublierCalcul(); for (const k in S) delete S[k]; Object.assign(S, { etape: "choix", file: [], total: 0, lus: [], portes: [], images: [], programmes: [], sources: [], erreurs: [], corr: [], rythme: {}, soldes: {}, refus: new Set(), sans: new Set(), taux: {}, tauxSur: {}, formats: {}, mois: null, erreur: "", mdp: "" }); if (lignes) { viderLignes(); viderDca(); } };
vider(false); auChangement(() => vider());
// Essais offerts sans abonnement : réglable dans config.js.
export const importPermis = () => premium() || Math.max(0, Math.round(+E.vus.imports) || 0) < CONFIG.importsOfferts;

const plusieurs = () => S.total > 1, rang = () => S.total - S.file.length + 1;
// Où on en est quand il y a plusieurs fichiers, et la sortie : un fichier qui coince n'arrête jamais les autres.
const avancee = () => (plusieurs() ? `<p class="imp-rang">Fichier ${rang()} sur ${S.total} : ${h(S.nom)}</p>` : "");
const passer = () => (plusieurs() ? `<button class="lien" data-a="imp-passer">Passer ce fichier</button>` : `<button class="lien" data-a="imp-autre">Choisir un autre fichier</button>`);
const encore = (t = "Ajouter un autre document") => `<label class="btn creux imp-encore">${ico("plus", 20)}<span>${t}</span><input type="file" multiple data-c="imp-encore" aria-label="${t}"></label>`;
// Ce qui a été lu, fichier par fichier : on voit tout, on retire ce qu'on veut, on en ajoute.
const fichiers = () => (S.lus.length + S.portes.length < 2 && !S.portes.length ? "" : `<details class="carte imp-groupe imp-fichiers" data-k="imp-fichiers"><summary>${pastille("file-up", 1, 40)}<span><b>${pluriel(S.lus.length + S.portes.length, "document lu", "documents lus")}</b><small>${S.portes.length ? `dont ${pluriel(S.portes.length, "liste de placements", "listes de placements")}, juste après` : "touche pour voir la liste"}</small></span>${ico("chevron-down", 18)}</summary>${[...S.lus.map((f) => ({ ...f, dit: pluriel(f.n, "opération") })), ...S.portes.map((f) => ({ ...f, dit: pluriel(f.lu.lignes.length, "placement") }))].map((f) => `<div class="ligne-info"><span><b>${h(f.nom)}</b><small>${f.dit}</small></span><button class="rond" data-a="imp-oter" data-v="${f.id}" aria-label="Retirer ${h(f.nom)}">${ico("x", 18)}</button></div>`).join("")}</details>`);
const cap = (s) => s[0].toUpperCase() + s.slice(1), nomMois = (k) => moisNom(k, { annee: k.slice(0, 4) !== auj().slice(0, 4) });
const note = (icone, t) => `<p class="aide">${ico(icone, 16)} ${t}</p>`, alerte = (ton, icone, titre, t, plus = "") => `<div class="carte constat ${ton}">${ico(icone, 22)}<div><b>${titre}</b>${t ? `<p>${t}</p>` : ""}${plus}</div></div>`;
const devisePropre = (m, d) => { try { return new Intl.NumberFormat("fr-FR", { style: "currency", currency: d, currencyDisplay: "narrowSymbol" }).format(m / 100); } catch { return `${(m / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2 })} ${d}`; } };

// Le gros bouton, le même sur la page du mois et sur le patrimoine : tout déposer d'un coup.
/** Le dernier dépôt de chaque sorte : { releve, portefeuille }, un jour ou rien. Pépite s'en sert pour inviter au bon moment (pepite/idees.js). */
export const depots = () => ({ permis: importPermis(), releve: E.vus.depots?.releve || null, portefeuille: E.vus.depots?.portefeuille || null });
// Tant que rien n'a été déposé, Pépite est posée sur le bouton : c'est elle qui invite.
// À côté, « Avec mon IA » : elle écrit à la place du document.
export const avecIA = (carte, v) => sansIA() ? carte : `<div class="imp-duo" data-k="imp-duo">${carte}${boutonIA(v, "btn creux")}</div>`;
/** La même carte, seule : là où une IA ne ferait rien de plus que le site. */
export const carteDepot = (v, dit) => `<button class="carte imp-gros" data-k="imp-gros" data-a="importer" data-v="${v}"><span class="imp-rond" aria-hidden="true">${ico("file-up", 26)}</span><span><b>Importer mes documents</b><small>${importPermis() ? "" : "Abonnement : "}${importPermis() ? dit : dit[0].toLowerCase() + dit.slice(1)}</small></span>${depots()[v] ? ico("chevron-right", 20) : `<i class="imp-pep" aria-hidden="true">${pepite({ t: 52 })}</i>`}</button>`;
export const carteImport = (v, dit) => avecIA(carteDepot(v, dit), v);

/** La réponse de son IA, lue par avec-ia.js : elle suit le même chemin qu'un document, jusqu'au même résumé à valider. Faux si rien ne s'y lit. */
export async function recevoirTable(T, noms = []) {
  const dca = T.sorte === "dca", P = dca ? lireTableau(T.rangs) : null, C = dca ? [] : parCompte(T); if (dca ? !P : !C.length) return false;
  vider(); aller("importer", { v: dca ? "dca" : "releve" }); S.nom = "La réponse de ton IA"; S.tout = !!T.tout; const j = jeton, coupe = T.coupe ? ["La réponse a l’air coupée avant la fin. Demande à ton IA de continuer, puis ajoute la suite."] : [];
  if (dca) S.programmes.push(P);
  for (const c of C) {
    // Un compte peut n'avoir qu'un solde : rien à lire dans son tableau.
    const r = c.n ? await Lecture.lireReleve(new TextEncoder().encode(c.csv), "ia.csv", {}).catch(() => null) : { ok: true, comptes: [{ ops: [] }], avis: [] }; if (j !== jeton) return true; S.nom = c.compte ? `Ton IA, ${c.compte}` : "La réponse de ton IA";
    if (r?.comptes?.length === 1) Object.assign(r.comptes[0], { nom: c.compte || "Compte", devise: "EUR", ...(c.solde === null ? {} : { soldeFin: c.solde, dateSolde: c.date && c.date <= auj() ? c.date : null }) }); prendre({ ...(r || { ok: false }), avis: [...(r?.avis || []), "Lu dans la réponse de ton IA : compare avec ta banque.", ...coupe] }, false); const s = S.sources.at(-1), P1 = noms.filter((x) => plat(x.dit) === plat(c.compte)), P2 = P1.length ? P1 : noms.filter((x) => plat(x.nom) === plat(c.compte)); if (s && P2.length === 1) s.pour = P2[0].id; // deux comptes du même nom, un par personne : on demande lequel
  }
  finir(); rendre(); return true;
}

export function importer() {
  const lignes = S.etape === "lignes" && lignesLues(), corps = { lecture: attente, mdp: motDePasse, photos, oeil: regarde, question, colonnes, apercu, ...(lignes ? { lignes: apercuLignes } : {}), ...(dcaLu() ? { dca: () => apercuDca(`${S.erreurs.map(rate).join("")}${encore()}`) } : {}) }[S.etape] || (enDca() ? choisirDca : choisir);
  return `<section class="page-importer" data-k="imp-${S.etape}"><h1>${{ lecture: plusieurs() ? "Je lis tes documents" : "Je lis ton document", mdp: "Un mot de passe ?", photos: S.images.length > 1 ? "Tes images" : "Ton image", oeil: S.images.length > 1 ? "Je lis tes images" : "Je lis ton image", question: "Une petite question", colonnes: "Montre-moi les colonnes", apercu: "Ton relevé", lignes: "Tes placements", dca: "Ton DCA" }[S.etape] || (enDca() ? "Importer mon DCA" : "Importer mes documents")}</h1>${corps()}</section>`;
}

// Un fichier raté n'est jamais une impasse : montrer les colonnes, ou écrire au support avec la forme du fichier, sans aucune donnée.
const rate = (e, i) => { if (e.image) return alerte("alerte", "image", h(e.nom), sansIA() ? "Sans IA, je ne lis pas les images. Prends plutôt ce document en PDF, en CSV ou en tableau, sur le site de ta banque." : h(e.texte), S.erreurs.filter((x) => x.image).at(-1) === e ? autrement() : ""); if (e.placements) return alerte("info", "gem", h(e.nom), h(e.texte), `<div class="imp-rate">${bouton("Voir ce parcours", "aller", { d: { v: "abonnement" }, cl: "creux", icone: "gem" })}</div>`); if (e.nous) return alerte("info", "info", h(e.nom), h(e.texte), `<div class="imp-rate">${bouton("Ouvrir « Plus »", "aller", { d: { v: "plus", racine: 1 }, cl: "creux", icone: "upload" })}</div>`); const T = e.tableau?.lignes?.length > 1 ? e.tableau : null, f = T ? Lecture.forme(T.lignes) : ""; return alerte("alerte", "triangle-alert", h(e.nom), h(e.texte), `<div class="imp-rate">${T ? bouton("Montrer les colonnes", "imp-montrer", { d: { v: i }, cl: "creux", icone: "sheet" }) : ""}<a class="btn creux" href="${h(`mailto:${CONFIG.mail}?subject=${encodeURIComponent("Mon Cap : un relevé que le site ne lit pas")}&body=${encodeURIComponent(`Bonjour,\n\nMon relevé n’est pas reconnu.\nMa banque : (à remplir)\nMessage : ${e.texte}${f ? `\n\nVoici sa forme, sans mes chiffres ni mon nom :\n${f}` : ""}`)}`)}" target="_blank" rel="noopener">${ico("mail", 20)}<span>Écrire au support</span></a></div>${f ? "<small>Le mail montre seulement la forme du relevé : chaque lettre devient « a », chaque chiffre « 9 ».</small>" : ""}`); };

// --- choisir ---------------------------------------------------------------------------------------------
// Pas d'attribut accept : le sélecteur d'Android griserait les fichiers dont il ne connaît pas l'extension (OFX, QIF, 940…).
// Ce qu'on peut donner, en images : un coup d'œil suffit.
// On vient de l'onglet DCA : les mêmes documents servent seulement à remplir le DCA.
const enDca = () => nav.p.v === "dca" && parcours() === "patrimoine";
const TYPES_DCA = () => [...(Oeil.possible() ? [["image", 4, "Capture d’écran", "La page de tes versements programmés, chez ton courtier"]] : []), ["file-text", 1, "Relevé de compte", "Je repère les achats qui reviennent"], ["sheet", 2, "Ton tableau", "Deux colonnes : Nom et Montant"]];
const choisirDca = () => `${parle("Montre-moi où sont tes versements réguliers. Je les lis, je compare avec ton DCA, et tu valides.")}
  ${S.erreurs.map(rate).join("")}
  <label class="depot">${ico("file-up", 44)}<b>Choisir mes documents</b><small>Autant que tu veux, mélangés</small><input type="file" multiple data-c="imp-fichier" aria-label="Choisir mes documents"></label>${Oeil.possible() ? `
  <label class="btn creux large imp-encore">${ico("image", 20)}<span>Choisir des photos ou des captures</span><input type="file" accept="image/*" multiple data-c="imp-fichier" aria-label="Choisir des photos ou des captures"></label>` : ""}${boutonIA("dca", "btn creux large imp-encore")}
  <div class="imp-types">${TYPES_DCA().map(([i, t, x, d]) => `<div>${pastille(i, t, 46)}<b>${x}</b><small>${d}</small></div>`).join("")}</div>
  ${note("lock", `Ils sont lus sur ton ${appareil()}${Oeil.possible() ? ", même les images" : ""}. Ils ne sont envoyés nulle part.`)}`;
const TYPES = () => [["file-text", 1, "Relevés de compte", "PDF, CSV, OFX"], ...(Oeil.possible() ? [["image", 4, "Photos et captures", "Une capture d’écran de ton appli suffit"]] : []), ...(parcours() !== "patrimoine" ? [] : [["trending-up", 3, "Placements", "PEA, compte-titres, assurance vie, crypto"]]), ["sheet", 2, "Tableaux", "Excel ou ton fichier à toi"]];
function choisir() {
  const n = Object.keys(E.appris?.marchands || {}).length, f = Object.keys(E.appris?.formats || {}).length, tout = parcours() === "patrimoine";
  return `${parle(`Donne-moi ${tout ? "tes relevés et tes listes de placements" : "tes relevés"}, tous d’un coup si tu veux. Je range chaque chose à sa place, et je te demande quand j’ai un doute.`)}
  ${S.erreurs.map(rate).join("")}
  <label class="depot">${ico("file-up", 44)}<b>Choisir mes documents</b><small>Autant que tu veux, mélangés</small><input type="file" multiple data-c="imp-fichier" aria-label="Choisir mes documents"></label>${Oeil.possible() ? `
  <label class="btn creux large imp-encore">${ico("image", 20)}<span>Choisir des photos ou des captures</span><input type="file" accept="image/*" multiple data-c="imp-fichier" aria-label="Choisir des photos ou des captures"></label>` : ""}${boutonIA(nav.p.v === "portefeuille" ? "portefeuille" : "releve", "btn creux large imp-encore")}
  <div class="imp-types">${TYPES().map(([i, t, x, d]) => `<div>${pastille(i, t, 46)}<b>${x}</b><small>${d}</small></div>`).join("")}</div>
  <button class="lien" data-a="imp-aide">Où trouver mes documents ?</button>${note("lock", `Ils sont lus sur ton ${appareil()}${Oeil.possible() ? ", même les images" : ""}. Ils ne sont envoyés nulle part.`)}
  ${n || f ? `<div class="carte imp-appris">${ico("lightbulb", 20)}<span>${n ? `Je connais ${pluriel(n, "commerçant")} grâce à toi.` : "Je me souviens des colonnes de ta banque."}</span>${n ? `<button class="lien" data-a="regles">Voir</button>` : `<button class="lien" data-a="imp-oublier">Oublier</button>`}</div>` : ""}`;
}
const attente = () => `${avancee()}${parle(`Je lis ${h(S.nom || "ton fichier")}…`, { humeur: "pense" })}<div class="imp-attente" role="status">${ico("loader-circle", 40)}<p class="doux">Quelques secondes, tout se passe sur ton ${appareil()}.</p></div><button class="lien" data-a="imp-autre">Arrêter</button>`;
// --- les images : lues par Pépite, sur l'appareil, sans rien envoyer ------------------------------------------
const rates = () => S.erreurs.map(rate).join("");
// Une image ratée n'est jamais une impasse : une autre image, un autre fichier, ou la main.
const autrement = () => `<div class="imp-rate">${encore(sansIA() ? "Choisir un autre document" : "Choisir une autre image")}${bouton("Noter à la main", "imp-main", { cl: "creux", icone: "pencil" })}</div>`;
const vignettes = () => `<div class="imp-vues">${S.images.map((x) => `<figure data-k="im-${x.id}">${x.url ? `<img src="${x.url}" alt="${h(x.nom)}">` : `<span class="imp-vue-pdf">${ico(x.genre === "pdf" ? "file-text" : "image", 30)}</span>`}${x.url ? "" : `<figcaption>${h(x.nom)}</figcaption>`}${S.etape === "photos" ? `<button class="rond" data-a="imp-im-oter" data-v="${x.id}" aria-label="Retirer ${h(x.nom)}">${ico("x", 18)}</button>` : ""}</figure>`).join("")}</div>`;
// La lecture s'est arrêtée, à la demande de la personne ou parce que le lecteur n'a pas pu s'ouvrir : les images sont encore là.
function photos() {
  const n = S.images.length;
  return `${rates()}${S.refusImages ? alerte("alerte", "triangle-alert", "Rien n’a été lu", h(S.refusImages)) : ""}${parle(`${n > 1 ? `J’ai ${n} images` : "J’ai une image"}. Je ${n > 1 ? "les" : "la"} lis quand tu veux, sans rien envoyer.`, { humeur: "clin" })}
  ${vignettes()}
  <div class="imp-choix">${bouton(S.refusImages ? "Réessayer" : `Lire ${n > 1 ? `mes ${n} images` : "mon image"}`, "imp-im-lire", { icone: S.refusImages ? "refresh-cw" : "eye" })}${bouton("Choisir autre chose", "imp-im-non", { cl: "creux" })}</div>`;
}
function regarde() {
  const n = S.images.length, v = S.vues || { fait: 0, part: 0 }, p = Math.round(100 * Math.min(1, v.part || 0));
  return `${parle(`${n > 1 ? `Je lis tes ${n} images` : "Je lis ton image"}, ici, sur ton ${appareil()}. Rien n’est envoyé.`, { humeur: "pense" })}
  <div class="imp-lit" role="status"><progress max="100" value="${p}" aria-label="Lecture des images">${p} %</progress><p class="doux">${n > 1 ? `Image ${Math.min(n, v.fait + 1)} sur ${n}` : "Quelques secondes"}</p></div>${vignettes()}<button class="lien" data-a="imp-im-stop">Arrêter</button>`;
}
async function lireImages() {
  const j = jeton, L = S.images; S.stop = new AbortController(); S.vues = null; S.refusImages = ""; S.etape = "oeil"; rendre(); let dit = 0;
  const suivre = (v) => { if (j !== jeton || S.etape !== "oeil") return; const t = Date.now(); if (S.vues?.fait === v.fait && t - dit < 250) return; dit = t; S.vues = v; rendre(); };
  let r; try { r = await Oeil.lire(L, { signal: S.stop.signal, suivre, dca: enDca() }); } catch { r = { documents: [], rates: [], arret: "Je n’ai pas réussi à lire ces images. Réessaie, avec moins d’images à la fois si besoin." }; }
  if (j !== jeton || S.etape !== "oeil") return; if (r.arret) { S.refusImages = r.arret === "stop" ? "" : r.arret; S.etape = "photos"; return rendre(); }
  // Rien n'est jamais perdu en silence : chaque image sans résultat est dite.
  for (const x of r.rates) S.erreurs.push({ nom: x.nom, texte: x.texte, image: true });
  oublierImages(); let hors = [];
  for (const d of r.documents) {
    if (d.genre === "operations") { S.nom = d.nom; prendre(d.releve, false); continue; }
    if (d.genre === "programme") { S.programmes.push(d.lu); continue; }
    if (parcours() !== "patrimoine") { hors.push(d.nom); continue; } S.portes.push({ id: id(), nom: d.nom, lu: { ...d.lu, texte: d.noms.join(" ") } });
  }
  if (hors.length) refuserPlacements(hors.join(", ")); finir(); rendre();
}
const oublierImages = () => { S.images.forEach((x) => x.url && URL.revokeObjectURL?.(x.url)); S.images = []; S.stop = null; };
const motDePasse = () => `${avancee()}${parle("Ce fichier est protégé. Ta banque te donne souvent le mot de passe dans son message, ou c’est ta date de naissance.", { humeur: "pense" })}
  <label class="champ"><span class="et">Mot de passe du fichier</span><input class="saisie" type="password" autocomplete="off" maxlength="80" value="${h(S.mdp)}" data-i="imp-mdp" data-focus="1">${S.cours?.motDePasse === "faux" ? "<small>Ce n’est pas le bon, essaie encore.</small>" : ""}</label>${note("lock", "Il sert à ouvrir le fichier, je ne le garde pas.")}<div class="collant">${bouton("Ouvrir le fichier", "imp-mdp-ok", { icone: "lock-open" })}${passer()}</div>`;

// --- questions et colonnes ----------------------------------------------------------------------------------
const poser = () => S.cours.tableau.questions.find((q) => q.quoi !== "colonnes" && q.choix?.length);
function question() {
  const q = poser(); return `${avancee()}${parle(h(q.texte), { humeur: "pense" })}<div class="liste-liens">${q.choix.map((c, i) => bouton(h(c.texte), "imp-repondre", { cl: "creux", d: { v: i } })).join("")}</div><button class="lien" data-a="imp-colonnes">Je ne sais pas, montre-moi le fichier</button>${plusieurs() ? passer() : note("info", `Fichier : ${h(S.nom)}`)}`;
}
const ROLES = { date: "Date", libelle: "Nom", montant: "Montant", debit: "Sorties", credit: "Rentrées" };
const rolesVoulus = () => (S.cols.deux ? ["date", "libelle", "debit", "credit"] : ["date", "libelle", "montant"]);
const rolesDe = (i) => rolesVoulus().filter((r) => (r === "libelle" ? S.cols.libelle?.includes(i) : S.cols[r] === i));
const choixColonnes = () => { const { deux, role, ...c } = S.cols; return { ...S.cours.tableau.proposition, ...c, ...(deux ? { montant: null, sens: null } : { debit: null, credit: null }) }; };
const manqueCol = () => rolesVoulus().filter((r) => (r === "libelle" ? !S.cols.libelle?.length : S.cols[r] === null || S.cols[r] === undefined));
const lireColonnes = () => { if (manqueCol().length) return null; try { return Lecture.lireAvecColonnes(S.cours.tableau, choixColonnes()); } catch { return null; } };
function colonnes() {
  const T = S.cours.tableau, d = (T.proposition?.tete ?? -1) + 1, L = T.lignes.slice(d, d + 5), tete = d ? T.lignes[d - 1] : null, n = Math.min(24, Math.max(0, ...L.map((l) => l.length))), I = Array.from({ length: n }, (_, i) => i).filter((i) => rolesDe(i).length || L.some((l) => String(l[i] ?? "").trim())), r = S.cols.role, x = lireColonnes(), O = x?.comptes?.flatMap((c) => c.ops) || [];
  const ex = String(L.find((l) => l[S.cols.date])?.[S.cols.date] ?? ""), ambigu = /^\s*\d{1,2}\D\d{1,2}(\D|$)/.test(ex);
  return `${avancee()}${parle(r ? `Touche la colonne ${{ date: "des <b>dates</b>", libelle: "du <b>nom</b> des opérations", montant: "du <b>montant</b>", debit: "de l’argent qui <b>sort</b>", credit: "de l’argent qui <b>rentre</b>" }[r]}.` : "Regarde en bas si je lis bien les premières lignes.", { humeur: r ? "content" : "clin" })}
  <div class="puces" role="group" aria-label="Colonne à montrer">${rolesVoulus().map((k) => `<button class="puce ${r === k ? "on" : ""}" aria-pressed="${r === k}" data-a="imp-role" data-v="${k}">${manqueCol().includes(k) ? "" : ico("check", 16)}${ROLES[k]}</button>`).join("")}</div>
  <div class="imp-cols" tabindex="0" role="region" aria-label="Premières lignes du fichier"><table><thead><tr>${I.map((i) => { const R = rolesDe(i); return `<th class="${R.length ? "pris" : ""}"><button data-a="imp-col" data-v="${i}">${R.length ? R.map((k) => ROLES[k]).join(", ") : h(String(tete?.[i] ?? "").slice(0, 24)) || "Colonne"}</button></th>`; }).join("")}</tr></thead><tbody>${L.map((l) => `<tr>${I.map((i) => `<td class="${rolesDe(i).length ? "pris" : ""}" data-a="imp-col" data-v="${i}">${h(String(l[i] ?? "").slice(0, 60))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
  ${inter("imp-deux", S.cols.deux, "Deux colonnes de montants", { aide: "Une pour les sorties, une pour les rentrées" })}
  ${ambigu ? segments("imp-ordre", [["jma", "Jour puis mois"], ["mja", "Mois puis jour"]], S.cols.ordre === "mja" ? "mja" : "jma", { nom: "Ordre de la date" }) : ""}
  ${O.length ? `<h3>Voilà ce que je lis</h3><div class="carte liste">${O.slice(0, 3).map((o) => `<div class="ligne-info"><span>${h(o.libelle || "Sans nom")}<small>${dateCourte(o.date)}</small></span><b class="${o.montant > 0 ? "vert" : ""}">${eur(o.montant, { signe: true })}</b></div>`).join("")}</div>${S.cols.deux ? "" : inter("imp-inverse", S.cols.inverse, "Inverser les plus et les moins", { aide: "Une dépense doit avoir un moins" })}` : r ? "" : note("circle-alert", h(x?.erreur || "Je ne lis aucune opération avec ces colonnes. Essaie une autre."))}
  <div class="collant">${bouton("C’est bon", "imp-col-ok", { icone: "check", off: !O.length })}${passer()}</div>`;
}
const ouvrirColonnes = () => { const p = S.cours.tableau.proposition || {}, deux = (p.montant ?? null) === null && ((p.debit ?? null) !== null || (p.credit ?? null) !== null); S.cols = { date: p.date ?? null, libelle: p.libelle || [], montant: p.montant ?? null, debit: p.debit ?? null, credit: p.credit ?? null, ordre: p.ordre || "jma", inverse: !!p.inverse, deux }; S.cols.role = manqueCol()[0] || null; S.etape = "colonnes"; };

// --- lire les fichiers, l'un après l'autre --------------------------------------------------------------------
async function lireSuite() {
  const j = jeton;
  while (S.file.length) {
    const f = S.file[0]; S.nom = f.name; S.etape = "lecture"; rendre(); await new Promise((ok) => setTimeout(ok, 60)); if (j !== jeton) return;
    let r, b; const o = () => ({ formats: { ...E.appris?.formats, ...S.formats }, ...(S.mdp || S.cle ? { motDePasse: S.mdp || S.cle } : {}) });
    try { b = new Uint8Array(await f.arrayBuffer()); r = await Lecture.lireReleve(b, f.name, o()); if (r.motDePasse && !S.mdp) r = { ...r, motDePasse: "requis" }; if (!r.motDePasse && S.mdp) S.cle = S.mdp; } catch { r = { ok: false, erreur: "Je n’arrive pas à lire ce fichier. Télécharge-le à nouveau, ou essaie un autre format." }; }
    if (j !== jeton) return;
    if (b && r.image && Oeil.possible()) { mettreImages(r.images || [{ nom: f.name, octets: b, genre: r.format === "pdf" ? "pdf" : "image" }]); continue; }
    // Le DCA écrit dans un tableau à soi : « Nom, Montant », sans date.
    if (b && enDca() && !r.motDePasse && r.tableau?.lignes) { const T = lireTableau(r.tableau.lignes); if (T) { S.programmes.push(T); S.mdp = ""; S.file.shift(); S.cours = null; continue; } }
    // Ni opération sûre, ni mot de passe demandé : c'est peut-être une liste de placements. Elle est rangée après les relevés.
    if (b && !r.motDePasse && (!r.ok || r.tableau?.questions?.length)) { const t = await Lecture.lirePortefeuille(b, f.name, o()).catch(() => null); if (j !== jeton) return; if (t?.ok && (t.lignes.length || t.liquidites > 0)) { deCote(t, f.name); continue; } if (t && !t.motDePasse && !r.ok && nav.p.v === "portefeuille" && parcours() === "patrimoine") r = { ok: false, erreur: t.erreur || "Je ne trouve aucun placement dans ce fichier." }; }
    // Un PDF que je ne comprends ni comme relevé, ni comme liste : ses pages peuvent se regarder.
    if (b && r.format === "pdf" && !r.ok && !r.motDePasse && !r.nous && Oeil.possible()) { mettreImages([{ nom: f.name, octets: b, genre: "pdf" }]); continue; }
    if (traiter(r)) return rendre();
  }
  if (S.images.length) return lireImages(); finir(); rendre();
}
function mettreImages(L) { for (const { nom, octets, genre = "image" } of L) { let url = null; if (genre === "image" && [0xff, 0x89, 0x47, 0x52].includes(octets[0])) try { url = URL.createObjectURL(new Blob([octets])); } catch { url = null; } S.images.push({ id: id(), nom, octets, genre, url, motDePasse: S.mdp || S.cle || undefined }); } S.mdp = ""; S.file.shift(); S.cours = null; }
function deCote(lu, nom) {
  S.mdp = ""; S.file.shift(); S.cours = null;
  if (parcours() !== "patrimoine") return refuserPlacements(nom);
  // Un classeur avec une feuille par compte : autant de documents.
  for (const x of [lu, ...(lu.autres || [])]) S.portes.push({ id: id(), nom: x.titre ? `${nom}, ${x.titre}` : nom, lu: { ...x, produit: x.produit || x.titre || "" } });
}
function refuserPlacements(nom) { const e = S.erreurs.find((x) => x.placements); if (e) { e.nom += `, ${nom}`; e.texte = "Ce sont des listes de placements, pas des relevés de compte. Elles se rangent dans le parcours « Tout mon patrimoine »."; } else S.erreurs.push({ nom, texte: "C’est une liste de placements, pas un relevé de compte. Elle se range dans le parcours « Tout mon patrimoine ».", placements: true }); }
// Les listes de placements mises de côté : toutes sur un seul écran, chacune dans son compte. Vrai s'il y en avait.
function suivante() {
  if (enDca() || !S.portes.length) return false; poserDocs(S.portes, { avant: () => S.erreurs.map(rate).join(""), encore: () => encore(), fini: () => vider() }); S.etape = "lignes";
  if (nav.page === "importer") rendre(); else aller("importer", { v: "portefeuille" }); return true;
}
function lancer(L) { S.file = [...L]; S.total = S.file.length; return lireSuite(); }
// Vrai quand il faut attendre une réponse de la personne.
function traiter(r) {
  S.cours = r;
  if (r.motDePasse) { S.etape = "mdp"; return true; }
  if (r.tableau?.questions?.length) { if (poser()) S.etape = "question"; else ouvrirColonnes(); return true; }
  prendre(r); return false;
}
function prendre(r, dansLaFile = true) {
  const C = (r.comptes || []).filter((c) => c.ops.length || Number.isFinite(c.soldeFin)); S.mdp = "";
  if (!r.ok || !C.length) S.erreurs.push({ nom: S.nom, texte: r.erreur || "Je n’ai trouvé aucune opération dans ce fichier.", tableau: r.tableau || null, banque: r.banque, nous: !!r.nous });
  // Une monnaie devinée d’après la banque, ou un signe « $ » sans pays : on demande avant de compter.
  const avis = r.avis || [], flou = avis.some((a) => /signe de monnaie/.test(a)), sens = avis.some((a) => SANS_SENS.test(a)), O = C.flatMap((c) => c.ops), retenu = !sens && r.verifie !== true && O.length > 1 && Object.values({ ...E.appris?.formats, ...S.formats }).some((f) => f.sansSens) && O.every((o) => o.montant < 0 === O[0].montant < 0);
  const fid = id(); for (const [rg, c] of C.entries()) S.sources.push({ id: id(), fid, aDire: !!r.deviseSupposee || (flou && !(c.devise || r.devise)), sansSens: sens || retenu, fichier: S.nom, banque: r.banque, nom: c.nom, fin4: c.fin4, devise: c.devise || r.devise || null, soldeDebut: c.soldeDebut ?? null, soldeFin: c.soldeFin ?? null, dateSolde: c.dateSolde || null, titulaire: c.titulaire || null, noms: c.noms || [], verifie: r.verifie, avis: [...(rg && r.format === "photo" ? [] : avis).filter((a) => !/ne dit pas [ls]a monnaie|signe de monnaie/.test(a)), ...(retenu ? [`Comme la dernière fois, j’ai compté toutes les lignes comme des ${O[0].montant < 0 ? "sorties : vérifie les rentrées" : "rentrées : vérifie les sorties"}.`] : [])], tableau: r.tableau || null, ops: signer(c.ops.map((o) => ({ ...o, id: id() }))) });
  if (C.length) S.lus.push({ id: fid, nom: S.nom, n: C.reduce((t, c) => t + c.ops.length, 0) });
  if (dansLaFile) S.file.shift(); S.cours = null;
}
// Ce qui vaut pour la banque est retenu. Le sens de la première ligne et l’année ne valent que pour ce fichier.
const SANS_SENS = /ne dit si l'argent entre ou sort/;
const reprendre = (choix) => { const T = S.cours.tableau, r = Lecture.lireAvecColonnes(T, choix), { premier, annee, ...garde } = choix; if (r.ok && T.empreinte) S.formats[T.empreinte] = { ...garde, ...(r.avis.some((a) => SANS_SENS.test(a)) ? { sansSens: true } : {}) }; return r; };

// --- comptes et mois ----------------------------------------------------------------------------------------------
const dates = (g) => g.sources.flatMap((s) => s.ops.map((o) => o.date)).sort(), ici = () => M()?.comptes || [];
const vierge = (m) => !m.genere && !m.charges.length && !m.revenus.length && m.comptes.every((c) => c.solde === null) && m.depenses.every((d) => !d.budget && !d.ops.length);
// Tout ce qui a été lu devient un seul DCA. Un portefeuille avec ses quantités n'en est pas un : on le dit.
function finirDca() {
  const T = S.portes.filter((x) => !x.lu.lignes.some((l) => l.quantite > 0 || l.cout > 0) && x.lu.lignes.some((l) => l.valeur > 0)); for (const x of S.portes) if (!T.includes(x)) S.erreurs.push({ nom: x.nom, texte: "C’est la liste de tes placements, pas tes versements réguliers. Elle s’importe depuis l’onglet « Patrimoine »." }); S.portes = T;
  const m = M(), ops = S.sources.flatMap((s) => s.ops), ctx = m ? { postes: m.depenses, charges: m.charges, revenus: m.revenus, comptes: m.comptes, personnes: [...E.personnes, { nom: E.prenom }], appris: E.appris } : {}, n = S.programmes.length || ops.length || T.length ? poserDca({ programmes: S.programmes, ops, tableaux: T.map((x) => x.lu) }, ctx, { tout: S.tout }) : 0;
  if (!n && (S.programmes.length || ops.length || T.length)) { S.erreurs.push({ nom: S.nom || "Ton document", texte: "Je n’y vois aucun achat ni versement régulier. Essaie avec la page « versements programmés » de ton courtier, ou un relevé qui montre tes achats." }); S.sources = []; S.programmes = []; S.portes = []; }
  S.etape = n ? "dca" : "choix";
}
// Deux fichiers sont le même compte si le numéro le dit, ou si le solde de l'un est la suite de l'autre. Sinon, on demande.
function finir() {
  if (enDca()) return finirDca();
  const G = []; for (const s of S.sources) { const g = G.find((x) => x.sources.some((y) => (s.fin4 && y.fin4 === s.fin4 && y.banque === s.banque) || (y.fid !== s.fid && y.banque === s.banque && [[y, s], [s, y]].some(([a, b]) => a.soldeFin !== null && a.soldeFin === b.soldeDebut)))); if (g) g.sources.push(s); else G.push({ id: id(), compte: null, sources: [s] }); }
  // Un compte déjà choisi le reste quand on ajoute un fichier.
  const dits = new Map((S.groupes || []).filter((g) => g.dit).flatMap((g) => g.sources.map((s) => [s.id, g]))); S.groupes = G; if (!G.length) { S.etape = "choix"; suivante(); return; }
  const C = ici(), autre = (c, s) => (c.fin4 && s.fin4 && c.fin4 !== s.fin4) || (c.banque && s.banque && c.banque !== s.banque), suivi = (c) => Object.values(E.mois).some((m) => (m.releves || []).some((r) => (r.compte ?? m.comptes[0]?.id) === c.id));
  // Le compte a déjà un relevé sur les mêmes jours et aucune opération en commun, ou un seul des deux porte un numéro : c'est sans doute une autre banque. Rien n'est choisi d'avance.
  const etranger = (g, c) => { const s = g.sources[0], R = Object.values(E.mois).flatMap((m) => (m.releves || []).filter((r) => (r.compte ?? m.comptes[0]?.id) === c.id).flatMap((r) => r.ops || [])).map((o) => String(o.sig).split("|").slice(0, 2).join("|")); if (!R.length) return false; const V = new Set(R), J = R.map((x) => x.split("|")[0]).sort(), D = dates(g); if (g.sources.some((y) => y.ops.some((o) => V.has(String(o.sig).split("|").slice(0, 2).join("|"))))) return false; return (D.length > 0 && D[0] <= J.at(-1) && D.at(-1) >= J[0]) || (!!s.fin4 !== !!c.fin4 && !(s.banque && c.banque === s.banque)); };
  for (const g of G) { g.livret = livretDe(g.sources[0].nom); g.connu = dejaVu(g); } const seul = G.filter((g) => !g.livret).length === 1;
  for (const g of G) { const s = g.sources[0], num = C.filter((c) => (c.fin4 && c.fin4 === s.fin4) || (s.pour && c.id === s.pour)); if ((num.length !== 1 || s.pour) && g.connu) { g.compte = g.connu.compte; continue; } if (g.livret && !num.length) { g.compte = rangeable(g) ? "livret" : "non"; continue; } const bq = C.filter((c) => c.banque && s.banque && c.banque === s.banque); g.compte = num.length === 1 ? num[0].id : seul ? (C.length === 1 ? (autre(C[0], s) || etranger(g, C[0]) ? null : C[0].id) : !C.length ? "neuf" : bq.length === 1 && !s.fin4 ? bq[0].id : null) : null; g.flou = !num.length && C.length === 1 && !bq.length && (suivi(C[0]) || (!!s.devise && s.devise !== "EUR" && Number.isFinite(C[0].solde))); }
  for (const g of G) { const d = g.sources.map((s) => dits.get(s.id)).find(Boolean); if (d) Object.assign(g, { compte: d.compte, personne: d.personne, dit: true }); }
  const K = moisLus(), k = E.courant, prepare = M() && vierge(M()) && G.some((g) => g.sources.some((s) => soldePour(s, k, { verifie: s.verifie, aujourdhui: auj() })));
  if (!S.mois || !K.includes(S.mois)) S.mois = K.includes(k) || prepare ? k : K[0] || k; S.etape = "apercu";
  for (const x of K) if (x !== S.mois && x !== auj().slice(0, 7) && !E.mois[x] && joursLus(x) < 8 && K.some((y) => joursLus(y) >= 8)) S.sans.add(x);
}
// Combien de jours du mois le relevé raconte. Quelques jours d'un mois passé qui n'existe pas ici n'en font pas un mois : on ne le crée pas sans le demander. Le mois en cours, lui, commence toujours par quelques jours.
const joursLus = (k) => { const D = lues().flatMap((s) => s.ops.map((o) => o.date)).sort(), a = D[0] > `${k}-01` ? D[0] : `${k}-01`, b = D.at(-1).startsWith(k) ? D.at(-1) : `${k}-31`; return D.length ? +b.slice(8) - +a.slice(8) + 1 : 0; };
// Les opérations déjà importées se reconnaissent sur tous les comptes et tous les mois : par leur signature, ou par la date et le montant quand la banque a changé leur nom.
// Rend le compte qui en connaît le plus : { compte, nom, n } si c'est au moins trois opérations, ou la moitié du fichier ; sinon null.
function dejaVu(g) {
  const O = g.sources.flatMap((s) => s.ops), P = new Map(), court = (s) => String(s).split("|").slice(0, 2).join("|");
  for (const m of Object.values(E.mois)) for (const r of m.releves || []) { const c = r.compte ?? m.comptes[0]?.id, x = P.get(c) ?? P.set(c, { sig: new Set(), jours: new Map(), nom: compteNom(c, m) }).get(c); for (const t of r.ops || []) { x.sig.add(t.sig); x.jours.set(court(t.sig), (x.jours.get(court(t.sig)) || 0) + 1); } }
  const L = [...P].map(([compte, x]) => { const n = O.filter((o) => x.sig.has(o.sig)).length, J = new Map(x.jours), a = O.filter((o) => { const k = court(o.sig), r = J.get(k) || 0; J.set(k, r - 1); return r > 0; }).length; return { compte, nom: x.nom, n: a >= 3 && a * 2 >= O.length ? Math.max(a, n) : n }; }).sort((a, b) => b.n - a.n), b = L[0];
  return b && b.n && (b.n >= 3 || b.n * 2 >= O.length) ? b : null;
}
// Un livret n'est pas un compte du quotidien : son solde gonflerait la fin du mois. Il va dans le patrimoine, ou reste de côté.
const LIVRETS = [["livret-a", /\blivret ?a\b/], ["ldds", /\bldds?\b|developpement durable/], ["lep", /\blep\b|epargne populaire/], ["livret-jeune", /livret jeune/], ["pel", /\bpel\b|epargne logement/], ["cel", /\bcel\b|compte epargne logement/], ["livret-bancaire", /\blivret|\bcsl\b|compte sur livret|\bepargne\b/]];
const livretDe = (nom) => { const n = plat(nom || ""); return n.includes("compte epargne logement") ? "cel" : LIVRETS.find(([, r]) => r.test(n))?.[0] ?? null; };
const soldeLivret = (g) => { const s = g.sources.filter((x) => x.soldeFin !== null && (!x.devise || x.devise === "EUR")).sort((a, b) => dernierJour(a).localeCompare(dernierJour(b))).pop(); return s ? { v: s.soldeFin, d: dernierJour(s) || auj() } : null; };
const dernierJour = (s) => s.dateSolde || s.ops.map((o) => o.date).sort().pop() || "", rangeable = (g) => parcours() === "patrimoine" && !!soldeLivret(g), livrets = () => S.groupes.filter((g) => g.compte === "livret");
const dejaLigne = (g) => E.actifs.find((a) => a.classe === g.livret && (!a.plateforme || !g.sources[0].banque || plat(a.plateforme) === plat(g.sources[0].banque)));
const lues = () => { const de = S.sources.filter((s) => !(S.groupes || []).some((g) => ["livret", "non"].includes(g.compte) && g.sources.includes(s))); return de.length ? de : S.sources; }; // un compte écarté ne propose pas ses mois
const moisLus = () => [...new Set(lues().flatMap((s) => s.ops.map((o) => o.date.slice(0, 7))))].sort().reverse();
// Deux comptes d'une même personne ne portent jamais le même nom : le numéro les distingue, sinon un rang.
function nomNeuf(g) {
  const s = g.sources[0], moi = E.personnes[0]?.id, mien = (c) => (c.personne ?? moi) === (g.personne ?? moi), pris = new Set([...Object.values(E.mois).flatMap((m) => m.comptes).filter(mien).map((c) => c.nom), ...S.groupes.slice(0, S.groupes.indexOf(g)).filter((x) => x.compte === "neuf" && mien(x)).map(nomNeuf)].map(plat));
  const base = (s.nom && s.nom !== "Compte" ? s.nom : s.banque || (s.devise && s.devise !== "EUR" ? `Compte en ${s.devise}` : "Compte courant")).slice(0, 24).trim(), noms = [base, ...(s.fin4 ? [`${base} ${s.fin4}`] : [])];
  let i = 2, n; while (pris.has(plat(n = noms.shift() ?? `${base} ${i++}`))); return n;
}
const monnaies = () => [...new Set(S.groupes.filter((g) => g.compte !== "non").flatMap((g) => g.sources.filter((s) => !s.aDire).map((s) => s.devise)).filter((d) => d && d !== "EUR"))];
const monnaieADire = () => S.groupes.some((g) => g.compte !== "non" && g.sources.some((s) => s.aDire)), sansSens = (o) => S.sources.some((s) => s.sansSens && s.ops.some((x) => x.id === o.id));
// La réponse vaut pour tout le fichier, même s’il contient plusieurs comptes.
const fixerMonnaie = (g, d) => { const F = new Map(g.sources.map((s) => [s.fichier, s.devise])); for (const s of S.sources) if (F.has(s.fichier) && (g.sources.includes(s) || (s.aDire && s.devise === F.get(s.fichier)))) { if (d) s.devise = d; s.aDire = false; } };
// Le dernier taux noté est proposé, avec sa date. Aucun cours n'est inventé ni cherché : c'est la personne qui l'écrit.
const dernierTaux = (d) => { const x = E.vus.taux?.[d]; return x && x.v > 0 && x.v < 1e4 && /^\d{4}-\d\d-\d\d$/.test(x.d) ? x : null; }, enTexte = (v) => String(+v.toPrecision(6)).replace(".", ",");
const tauxEcrit = (d) => S.taux[d] ?? (dernierTaux(d) ? enTexte(dernierTaux(d).v) : "");
const taux = (d) => { if (!d || d === "EUR") return 1; const t = nombre(tauxEcrit(d)); return t > 0 && t < 1e4 ? t : null; };
// Une virgule oubliée multiplie tout par cent : un taux étonnant se confirme avant de compter. On le compare au dernier taux noté, à 10 % près.
// Au premier import, seulement des ordres de grandeur très larges :
// - une unité de monnaie vaut moins de 2 €, sauf les dinars de Koweït et de Bahreïn et le rial d'Oman, entre 2 € et 4 €. Au-dessus, le taux est souvent écrit à l'envers (1 € = 10,80 dirhams) ;
// - depuis la création de l'euro, les monnaies de FORTES sont toujours restées entre 0,35 € et 1,80 € : on demande sous 0,20 € ;
// - les francs CFA (1 € = 655,957) et Pacifique (1 000 F = 8,38 €) ont un cours fixé par la loi : on demande à plus de 5 % d'écart.
const FORTES = ["CHF", "GBP", "USD", "CAD", "AUD", "NZD", "SGD"], FIXES = { XOF: 1 / 655.957, XAF: 1 / 655.957, XPF: 0.00838 }, proche = (a, b, marge) => Math.abs(a / b - 1) <= marge;
const plausible = (d, t) => { const x = dernierTaux(d); return x ? proche(t, x.v, 0.1) : FIXES[d] ? proche(t, FIXES[d], 0.05) : t <= (["KWD", "BHD", "OMR"].includes(d) ? 5 : 2) && (!FORTES.includes(d) || t >= 0.2); };
const etonnant = (d) => { const t = taux(d); return !!t && d !== "EUR" && S.tauxSur[d] !== t && !plausible(d, t); };
// Ce que la personne voulait sans doute écrire : la virgule déplacée, ou le taux dans l'autre sens. null si on ne sait pas.
const plutot = (d) => { const t = taux(d), sur = dernierTaux(d) || FIXES[d] || FORTES.includes(d), v = [t / 100, t / 10, t / 1000, t * 10, t * 100, 1 / t].find((x) => (sur ? plausible(d, x) && (dernierTaux(d) || FIXES[d] || x >= 0.35) : x === 1 / t && t > 2)); return v ? { v, dit: v === 1 / t ? `1 € = ${enTexte(t)} ${d}` : `1 ${d} = ${enTexte(v)} €` } : null; };
const enSuspens = () => S.groupes.some((g) => !g.compte) || monnaieADire() || monnaies().some((d) => !taux(d) || etonnant(d)), actifs = () => S.groupes.filter((g) => g.compte && g.compte !== "non" && g.compte !== "livret");
function baseDe(k) {
  // Un mois à créer part de celui d'avant, même s'il vient lui aussi du relevé : ses lignes se suivent. Ses budgets, eux, se lisent dans ce mois-ci.
  const av = E.mois[k] ? null : choisis().filter((x) => x < k && !E.mois[x]).pop(), chaine = av && !Object.keys(E.mois).some((x) => x < k && x > av) ? calculer(av).mois : null;
  let m = E.mois[k] || moisNeuf(chaine ? { ...E.mois, [av]: chaine } : E.mois, k);
  if (chaine) { const { dort, ...x } = m; m = { ...(k < auj().slice(0, 7) ? m : { ...x, charges: [], revenus: [] }), depenses: m.depenses.map(({ id: i, nom, icone, compte, comptes, fin }) => ({ id: i, nom, icone, compte, ...(comptes ? { comptes } : {}), ...(fin ? { fin } : {}), budget: null, ops: [] })) }; }
  for (const g of actifs()) { const c = m.comptes.find((x) => x.id === (g.compte === "neuf" ? g.id : g.compte)); if (!c) { const vrai = Object.values(E.mois).flatMap((x) => x.comptes).find((x) => x.id === g.compte); m = { ...m, comptes: [...m.comptes, { id: g.compte === "neuf" ? g.id : g.compte, nom: vrai?.nom || nomNeuf(g), solde: null, personne: vrai?.personne ?? g.personne ?? E.personnes[0]?.id }] }; } }
  return m;
}
const PAYES = ["salaire", "retraite", "chomage", "pension", "independant", "bourse", "aides"];
// À partir de ces montants, une charge vue une seule fois mérite la question « tous les mois ? ». En centimes.
const SEUILS_RARES = { assurance: 15000, "assurance-auto": 15000, "assurance-logement": 10000, impots: 15000, copro: 15000, abonnements: 6000, eau: 8000 };
const compteDe = (g) => (g.compte === "neuf" ? g.id : g.compte);

// --- le calcul : tout est refait à chaque réponse, rien n'est écrit -----------------------------------------------------
function calculer(k) {
  if (memo.has(k)) return memo.get(k);
  const m = baseDe(k), vus = new Map(), lus = actifs().flatMap((g) => { const c = compteDe(g), V = vus.get(c) ?? vus.set(c, new Set()).get(c); return g.sources.flatMap((s) => { const t = taux(s.devise), L = s.ops.filter((o) => !V.has(o.sig)).map((o) => (t === 1 ? { ...o, compte: c } : { ...o, compte: c, montant: Math.round(o.montant * t), origine: devisePropre(Math.abs(o.montant), s.devise) })); s.ops.forEach((o) => V.add(o.sig)); return L; }); });
  lus.sort((a, b) => a.date.localeCompare(b.date)); let R = classer(lus, { postes: m.depenses, charges: m.charges, revenus: m.revenus, comptes: m.comptes, personnes: [...E.personnes, { nom: E.prenom }], titulaires: [...new Set(S.sources.flatMap((s) => [s.titulaire, ...(s.noms || [])]).filter(Boolean))], appris: E.appris });
  for (const c of S.corr) R = corriger(R, c.op, { ...c.choix, poste: c.choix.nom ?? null }, c);
  const trouver = (L, nom) => L.find((x) => plat(x.nom) === plat(nom))?.id ?? nom;
  R = R.map((o) => ({ ...o, ...(o.main && o.poste ? { poste: trouver(o.genre === "charge" ? m.charges : o.genre === "revenu" ? m.revenus : m.depenses, o.poste) } : {}), ...(o.origine ? { note: `${o.nom.slice(0, 26)} (${o.origine})` } : {}) }));
  R = avecNotes(E, R);
  const releves = [...new Set(actifs().map(compteDe))].map((c) => {
    const ops = R.filter((o) => o.compte === c), duMois = ops.filter((o) => o.date.startsWith(k)), deja = dejaImportees(m, duMois, c), neuves = duMois.filter((o) => !deja.has(o.id) && (!o.sur || ["depense", "charge", "retrait"].includes(o.genre)));
    const s = actifs().filter((g) => compteDe(g) === c).flatMap((g) => g.sources).filter((x) => x.soldeFin !== null).map((x) => ({ x, t: taux(x.devise), d: x.dateSolde || x.ops.map((o) => o.date).sort().pop() || "" })).sort((a, b) => a.d.localeCompare(b.d)).pop();
    const p = s && soldePour({ ops: s.x.ops.map((o) => ({ ...o, montant: o.montant * s.t })), soldeFin: s.x.soldeFin * s.t, dateSolde: s.x.dateSolde }, k, { verifie: s.x.verifie, aujourdhui: auj() });
    return { compte: c, ops: ops.map((o) => ({ ...o, deja: deja.has(o.id) })), paires: dejaNotees(neuves, m.depenses), solde: p ? Math.round(p.solde) : null, date: p?.date ?? null, choix: S.soldes[c] ?? null };
  });
  const r = remplir(m, { releves, epargne: parcours() !== "budget", aujourdhui: auj(), refus: S.refus }), notees = new Set(releves.flatMap((x) => [...x.paires.keys()])), O = releves.flatMap((x) => x.ops).filter((o) => o.date.startsWith(k)), deja = O.filter((o) => o.deja || notees.has(o.id)).length;
  // Une assurance ou une taxe vue une seule fois ne part pas forcément chaque mois : on pose la question, et le mois suivant ne la reprend pas à tort.
  const rares = r.mois.charges.flatMap((c) => { if (c.unefois || c.tous || m.charges.some((y) => y.id === c.id)) return []; const o = R.find((y) => `c-${y.id}` === c.id), cat = categorieDe(c.nom, "charge"), seuil = SEUILS_RARES[cat]; if (!o || !seuil || c.montant < seuil || R.some((y) => y.id !== o.id && y.cle === o.cle && y.montant < 0 && y.date.slice(0, 7) !== k)) return []; return [{ id: c.id, cle: o.cle, nom: c.nom, montant: c.montant, tous: S.rythme[o.cle] ?? (/^assurance/.test(cat) ? 12 : 1) }]; });
  if (rares.some((x) => x.tous > 1)) r.mois = { ...r.mois, charges: r.mois.charges.map((c) => { const x = rares.find((y) => y.id === c.id && y.tous > 1); return x ? { ...c, tous: x.tous, du: k } : c; }) };
  // Un relevé qui couvre presque tout le mois, ou les mois d'avant, suffit à valider les étapes qu'il remplit. Sans paye vue, les revenus restent à compléter.
  const J = R.map((o) => o.date).sort(), assez = J.length > 5 && (Date.parse(J[J.length - 1]) - Date.parse(J[0])) / 864e5 >= 20, etapes = { ...r.mois.etapes }; for (const e of ["comptes", "charges", "depenses", "revenus"]) if (!manquePour(e, r.mois) && (e === "comptes" || assez) && (e !== "revenus" || r.mois.revenus.some((x) => PAYES.includes(categorieDe(x.nom, "revenu")))) && r.mois.comptes.every((c) => c.solde !== null)) etapes[e] = etapes[e] || 1;
  const x = { ...r, mois: { ...r.mois, etapes }, base: m, releves, rares, deja, ops: O.filter((o) => !o.deja && !notees.has(o.id)) }; memo.set(k, x); return x;
}
// Tous les mois du relevé se remplissent d'un coup, sauf ceux que la personne retire (demande de Fred, 27/12).
const choisis = () => [...new Set([...moisLus(), S.mois])].filter((k) => !S.sans.has(k)).sort();
// Les doutes, regroupés par commerçant.
function doutes() { const G = new Map(); for (const k of choisis()) for (const o of calculer(k).ops) if (!o.sur) { const c = `${o.cle}|${o.genre}`; (G.get(c) ?? G.set(c, []).get(c)).push(o); } return [...G.values()].sort((a, b) => Math.abs(somme(b, (o) => o.montant)) - Math.abs(somme(a, (o) => o.montant))); }

// --- l'aperçu -------------------------------------------------------------------------------------------------------------
const nomPoste = (o, m) => ({ charge: m.charges, revenu: m.revenus }[o.genre] || m.depenses).find((x) => x.id === o.poste)?.nom ?? o.poste;
const icone = (o, m) => m.depenses.find((x) => x.id === o.poste)?.icone || Object.values(CATEGORIES).find((c) => c.nom === o.poste)?.icone || "tag";
function apercu() {
  const attend = enSuspens();
  return `${S.erreurs.map(rate).join("")}${fichiers()}${encore()}${attend ? `${parle(S.groupes.length > 1 ? `J’ai trouvé ${pluriel(S.groupes.length, "compte")}. Dis-moi où les ranger.` : "Encore une petite question.", { humeur: "pense" })}${demandes()}<div class="collant">${bouton("Continuer", "imp-attend", { off: true })}<button class="lien" data-a="imp-autre">Tout recommencer</button></div>` : !actifs().length ? `${parle(livrets().length ? "C’est de l’épargne : je mets son solde à jour dans ton patrimoine, pas dans ton mois." : "Tu as tout écarté. Choisis au moins un compte à importer.", { humeur: livrets().length ? "content" : "pense" })}${demandes()}${livrets().length ? `<div class="collant">${bouton("Mettre à jour mon patrimoine", "imp-livrets", { icone: "check" })}</div>` : ""}<button class="lien" data-a="imp-autre">Tout recommencer</button>` : resultat()}`;
}
// « du 5 janv. 2024 au 16 déc. 2026 » : l'année se dit dès que la période sort de l'année en cours.
const periodeDite = (a, b) => { const an = String(new Date().getFullYear()), f = (d) => (a.slice(0, 4) === an && b.slice(0, 4) === an ? dateCourte(d) : `${dateCourte(d)} ${d.slice(0, 4)}`); return `du ${f(a)} au ${f(b)}`; };
// Tous les mois du relevé d'un coup d'œil : on touche un mois pour le regarder, on en retire un si on veut.
const opsDu = (k) => lues().reduce((t, s) => t + s.ops.filter((o) => o.date.startsWith(k)).length, 0), aVenir = () => { const K = choisis(), fin = K.at(-1); return Object.keys(E.mois).filter((k) => k > fin && !E.mois[k].genere).sort(); };
function blocMois(K) {
  const L = [...new Set([...K, S.mois])].sort(), n = choisis().length, ans = new Set(L.map((k) => k.slice(0, 4))).size > 1, court = (k) => `${cap(new Date(`${k}-15T12:00`).toLocaleDateString("fr-FR", { month: "short" }))}${ans ? ` ${k.slice(2, 4)}` : ""}`, V = aVenir();
  return `<div class="titre-bloc" data-k="mois-t"><h2>${n > 1 ? `${n} mois à jour d’un coup` : "Un mois à jour"}</h2><span>touche un mois pour le voir</span></div>
  <div class="mois-lus" role="group" aria-label="Les mois du relevé">${L.map((k) => `<button data-k="ml-${k}" class="${k === S.mois ? "on" : ""} ${S.sans.has(k) ? "sans" : ""}" data-a="imp-voir" data-v="${k}" aria-pressed="${k === S.mois}" aria-label="${h(cap(nomMois(k)))}, ${pluriel(opsDu(k), "opération")}${S.sans.has(k) ? ", laissé de côté" : ""}">${ico(S.sans.has(k) ? "circle" : "circle-check", 16)}<b>${court(k)}</b><small>${opsDu(k)}</small></button>`).join("")}</div>
  ${V.length ? note("calendar-days", `${V.map((k) => cap(nomMois(k))).join(", ")} ${V.length > 1 ? "suivront" : "suivra"} : j’y reprends tes charges et tes revenus.`) : ""}
  <details class="carte det" data-k="mois-choix"><summary><span>Laisser un mois de côté</span></summary>${L.slice().reverse().map((k) => inter("imp-plus", !S.sans.has(k), `Remplir ${h(nomMois(k))}`, { aide: `${pluriel(opsDu(k), "opération")}${E.mois[k] ? "" : ", mois à créer"}`, d: { v: k } })).join("")}</details>`;
}
// « Assurance auto, 540 € : tous les mois ? » Une question par charge, déjà répondue au plus probable.
function demandeRythme() {
  const vus = new Set(), L = choisis().flatMap((k) => calculer(k).rares).filter((x) => !vus.has(x.cle) && vus.add(x.cle)); if (!L.length) return "";
  return `<div class="titre-bloc"><h2>${L.length > 1 ? "Elles reviennent" : "Elle revient"} quand ?</h2><span>pour ne pas fausser les mois suivants</span></div>${L.map((x) => `<div class="carte imp-source" data-k="ry-${h(x.cle)}"><div class="ligne-info"><span><b>${h(x.nom)}</b><small>vue une seule fois</small></span><b>${eur(x.montant)}</b></div><div class="puces" role="group" aria-label="${h(x.nom)}, quand">${[[1, "Tous les mois"], [3, "Tous les 3 mois"], [12, "Une fois par an"]].map(([n, t]) => `<button class="puce ${x.tous === n ? "on" : ""}" aria-pressed="${x.tous === n}" data-a="imp-rythme" data-v="${h(x.cle)}" data-o="${n}">${t}</button>`).join("")}</div></div>`).join("")}`;
}
// Un compte qui a déjà reçu un relevé garde sa monnaie : la question ne se repose pas à chaque fichier.
const dejaLu = (id) => !!id && Object.values(E.mois).some((m) => (m.releves || []).some((r) => (r.compte ?? m.comptes[0]?.id) === id));
// Ce que le fichier ne dit pas : à quel compte il correspond, et le taux d'une autre monnaie.
function demandes() {
  const C = ici(), monde = S.groupes.length > 1 || C.length > 1 || S.groupes.some((g) => g.livret);
  return S.groupes.map((g) => {
    const plusieurs = monde || g.flou || !g.compte || (g.connu && !C.some((c) => c.id === g.connu.compte)), K = g.connu && !C.some((c) => c.id === g.connu.compte) ? [...C, { id: g.connu.compte, nom: g.connu.nom }] : C, nomDe = (c) => (C.includes(c) ? compteNom(c.id) : c.nom), total = g.sources.reduce((t, x) => t + x.ops.length, 0);
    const s = g.sources[0], D = dates(g), qui = [s.banque, s.nom !== "Compte" && s.nom, s.fin4 && `se termine par ${s.fin4}`].filter(Boolean).join(" · ") || s.fichier, puce = (v, t, p) => `<button class="puce ${g.compte === v && (p === undefined || g.personne === p) ? "on" : ""}" aria-pressed="${g.compte === v && (p === undefined || g.personne === p)}" data-a="imp-compte" data-g="${g.id}" data-v="${v}" ${p === undefined ? "" : `data-p="${h(p)}"`}>${t}</button>`;
    const ko = g.sources.find((x) => x.verifie === false), okk = g.sources.every((x) => x.verifie === true), avis = [...new Set(g.sources.flatMap((x) => x.avis))];
    return `<div class="carte imp-source" data-k="s-${g.id}"><div class="ligne-info"><span><b>${h(qui)}</b><small>${total ? pluriel(total, "opération") : Number.isFinite(s.soldeFin) ? `Solde lu : ${eur(s.soldeFin)}` : "Aucune opération"}${D.length ? `, ${periodeDite(D[0], D[D.length - 1])}` : ""}</small></span></div>
    ${okk ? `<p class="note-ok">${ico("circle-check", 18)} Vérifié : le compte tombe juste</p>` : ko ? `<p class="aide alerte">${ico("triangle-alert", 16)} Il manque peut-être une ligne : les montants ne tombent pas juste avec le solde.</p>` : ""}${avis.map((a) => note("info", h(a))).join("")}
    ${plusieurs ? `<div><p class="et">${g.compte ? "Compte" : "C’est quel compte ?"}</p><div class="puces">${K.map((c) => puce(c.id, h(nomDe(c)))).join("")}${E.personnes.length > 1 ? E.personnes.map((p) => puce("neuf", `${ico("plus", 16)}Créer un compte, ${h(p.nom || "sans nom")}`, p.id)).join("") : puce("neuf", `${ico("plus", 16)}${g.livret ? "Créer un compte courant" : "Créer un compte"}`)}${g.livret && rangeable(g) ? puce("livret", dejaLigne(g) ? `Mon ${h(dejaLigne(g).nom)}, dans mon patrimoine` : "Dans mon patrimoine") : ""}${puce("non", "Ne pas importer")}</div>${g.livret ? note("info", g.compte === "livret" ? dejaLigne(g)?.maj > soldeLivret(g).d ? "C’est de l’épargne. Ton patrimoine a déjà un solde plus récent : je n’y touche pas." : `C’est de l’épargne : ${eur(soldeLivret(g).v)} dans ton patrimoine, rien dans ton mois.` : g.compte === "non" ? "C’est de l’épargne : je ne le compte pas dans ton mois." : "Attention, compté comme un compte courant, cet argent gonfle ta fin de mois.") : g.compte === "neuf" && !g.connu ? note("info", `Il s’appellera « ${h(nomNeuf(g))} ». Tu pourras changer son nom.`) : ""}</div>` : ""}
    ${g.connu && g.compte && !["non", g.connu.compte].includes(g.compte) ? `<div><p class="aide alerte">${ico("triangle-alert", 16)} Je connais déjà ${g.connu.n >= total ? (total > 1 ? `ces ${total} opérations` : "cette opération") : `${g.connu.n} de ces ${total} opérations`}, sur « ${h(g.connu.nom)} ». Ici, ${g.connu.n > 1 ? "elles compteraient" : "elle compterait"} une deuxième fois.</p><div class="puces"><button class="puce" data-a="imp-compte" data-g="${g.id}" data-v="${h(g.connu.compte)}">${ico("check", 16)}C’est « ${h(g.connu.nom)} »</button></div></div>` : ""}
    ${(() => { const x = g.compte !== "non" && g.sources.find((y) => y.aDire); return x ? `<div><p class="et">${x.devise ? `Le fichier ne dit pas sa monnaie. Je pense à : ${h(nomDevise(x.devise))} (${h(x.devise)}). C’est bien ça ?` : "Le signe de monnaie du fichier sert à plusieurs pays. C’est laquelle ?"}</p><div class="puces">${x.devise ? `<button class="puce" data-a="imp-devise-oui" data-g="${g.id}">${ico("check", 16)}Oui, ${h(nomDevise(x.devise))}</button>` : ""}<button class="puce" data-a="imp-devise" data-g="${g.id}">${x.devise ? "Non, une autre" : "Choisir la monnaie"}</button></div></div>` : ""; })()}
    ${s.devise || s.aDire || dejaLu(g.compte) ? "" : `<button class="imp-monnaie" data-a="imp-devise" data-g="${g.id}">${ico("coins", 18)}<span>Le fichier ne dit pas sa monnaie. Je compte en <b>euros</b>.</span><u>Changer</u></button>`}${ko && s.tableau ? `<button class="lien" data-a="imp-relire" data-g="${s.id}">Revoir les colonnes</button>` : ""}</div>`;
  }).join("") + monnaies().map((d) => `<div class="carte imp-source" data-k="t-${h(d)}"><label class="champ"><span class="et">Ce relevé n’est pas en euros (${h(nomDevise(d))}). Combien vaut 1 ${h(d)} en euros ?</span><input class="saisie" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="Exemple : 1,15" value="${h(tauxEcrit(d))}" data-i="imp-taux" data-v="${h(d)}"><small>${dernierTaux(d) ? `Ton dernier taux : ${enTexte(dernierTaux(d).v)}, noté le ${dateCourte(dernierTaux(d).d).replace(/\.$/, "")}. Change-le s’il a bougé.` : "Regarde le taux du jour chez ta banque. Je garde le montant d’origine en note."}</small></label>
    ${etonnant(d) ? `<div><p class="aide alerte">${ico("triangle-alert", 16)} <span><b>1 ${h(d)} = ${enTexte(taux(d))} €, c’est bien ça ?</b> 100 ${h(d)} feraient ${eur(Math.round(taux(d) * 10000))}.</span></p><div class="puces">${plutot(d) ? `<button class="puce" data-a="imp-taux-mettre" data-v="${h(d)}">Plutôt ${h(plutot(d).dit)}</button>` : ""}<button class="puce" data-a="imp-taux-sur" data-v="${h(d)}">${ico("check", 16)}Oui, c’est ça</button></div></div>` : ""}</div>`).join("");
}
const nomDevise = (d) => { try { return new Intl.DisplayNames("fr", { type: "currency" }).of(d); } catch { return d; } };

function resultat() {
  const x = calculer(S.mois), m = x.mois, K = moisLus(), Q = doutes(), U = choisis().flatMap((k) => calculer(k).ops), rangees = U.filter((o) => o.sur).length, cree = !E.mois[S.mois];
  const deG = (...g) => x.ops.filter((o) => o.sur && g.includes(o.genre)), fixes = deG("charge"), rentrees = deG("revenu"), rendus = deG("remboursement"), aVoir = (o) => !o.sur && o.montant < 0, dep = x.ops.filter((o) => (o.sur && ["depense", "retrait"].includes(o.genre)) || (aVoir(o) && o.genre !== "virement-interne")), entre = deG("virement-interne", ...(parcours() === "budget" ? ["epargne"] : [])), places = parcours() === "budget" ? [] : deG("epargne"), hors = deG("a-ignorer"), T = (L) => Math.abs(somme(L, (o) => o.montant));
  const G = new Map(), avoirs = [], avant = E.mois[S.mois];
  // Un remboursement diminue son poste s’il a dépensé au moins autant, sinon c’est une rentrée : même règle que appliquerReleve.
  for (const o of [...dep.filter((y) => y.sur), ...rendus]) { const nom = o.poste && nomPoste(o, m), g = G.get(nom), sorti = o.montant > 0 && nom ? somme(avant?.depenses.find((d) => d.nom === nom)?.ops || [], (y) => y.montant) - somme(g?.ops || [], (y) => y.montant) : 0; if (o.montant > 0 && !(nom && sorti >= o.montant)) avoirs.push(o); else (g ?? G.set(nom, { nom, icone: icone(o, m), ops: [] }).get(nom)).ops.push(o); }
  const flou = x.ops.filter(aVoir), internes = Q.some((L) => L[0].genre === "virement-interne"), reste = Q.filter((L) => L[0].genre !== "virement-interne"), B = new Map(x.budgets.map((b) => [b.id, b]));
  const ligne = (o) => `<button class="imp-op" data-k="${o.id}" data-a="imp-ranger" data-v="${o.id}"><span>${h(o.nom)}<small>${dateCourte(o.date)}${o.origine ? ` · ${h(o.origine)}` : ""}${m.comptes.length > 1 ? ` · ${h(compteNom(o.compte, m))}` : ""}</small></span><b>${eur(o.montant)}</b>${ico("chevron-right", 18)}</button>`;
  const groupe = (k, ic, teinte, nom, sous, total, L) => (L.length ? `<details class="carte imp-groupe" data-k="g-${h(k)}"><summary>${pastille(ic, teinte, 40)}<span><b>${h(nom)}</b><small>${sous}</small></span><em>${total}</em>${ico("chevron-down", 18)}</summary>${L.map(ligne).join("")}</details>` : "");
  const prevu = (nom) => { const d = m.depenses.find((y) => y.nom === nom), b = d && B.get(d.id); return b && b.budget && b.estime ? ` · prévu ${eur(b.budget, { rond: true })}` : ""; };
  // Le solde du relevé l'emporte. S'il ne dit pas la même chose qu'un solde noté après sa dernière ligne, on le montre et la personne choisit.
  const suivis = x.releves.filter((r) => r.solde !== null).map((r) => ({ r, c: avant?.comptes.find((c) => c.id === r.compte), s: soldeSuivi(avant?.comptes.find((c) => c.id === r.compte), r) })), dits = suivis.filter(({ s }) => s.conflit), soldes = suivis.filter(({ r, c, s }) => (s.conflit ? s.prend : s.prend && !(c && c.solde === r.solde && c.soldeLe >= r.date))), sans = x.releves.filter((r) => r.solde === null);
  return `${parle(!U.length && soldes.length && !lues().some((s) => s.ops.length) ? (soldes.length > 1 ? "Je mets tes soldes à jour." : "Je mets ton solde à jour.") : !U.length ? "Je connais déjà toutes ces opérations. Rien n’est compté deux fois." + (soldes.length ? ` ${soldes.length > 1 ? "Tes soldes, eux, changent" : "Ton solde, lui, change"}.` : "") : Q.length ? `J’ai rangé <b>${pluriel(rangees, "opération")}</b>. Il en reste <b>${U.length - rangees} à vérifier</b>.` : `Tout est rangé : <b>${pluriel(rangees, "opération")}</b>, rien à vérifier.`, { humeur: Q.length ? "content" : "fete" })}${demandes()}
  ${!U.length && !S.sans.size ? "" : K.length > 1 ? blocMois(K) : cree || S.mois !== E.courant ? `<label class="champ"><span class="et">Mois à remplir</span><select class="saisie" data-c="imp-mois">${[...new Set([...K, S.mois, ...(M() ? [E.courant] : [])])].sort().reverse().map((k) => `<option value="${k}" ${k === S.mois ? "selected" : ""}>${cap(nomMois(k))} (${pluriel(lues().reduce((t, s) => t + s.ops.filter((o) => o.date.startsWith(k)).length, 0), "opération")})</option>`).join("")}</select>${cree ? `<small>${cap(nomMois(S.mois))} n’est pas encore sur le site : je le crée.</small>` : ""}</label>` : ""}
  ${Q.length ? `<div class="titre-bloc"><h2>${Q.length} à vérifier</h2></div><div class="imp-doutes">${Q.slice(0, S.toutVoir ? 999 : 6).map(doute).join("")}</div>${Q.length > 6 && !S.toutVoir ? `<button class="lien" data-a="imp-tout-voir">Voir les ${Q.length - 6} autres</button>` : ""}${note("info", `Sans réponse, ${reste.length ? `elles vont dans ${[reste.some((L) => L[0].montant < 0) && `« ${h(secours(m)?.nom || "Autres dépenses")} »`, reste.some((L) => L[0].montant > 0) && "« Autre rentrée »"].filter(Boolean).join(" ou ")}.${internes ? " Un virement entre tes comptes ne compte pas." : ""}` : "je les prends pour des virements entre tes comptes : ni une dépense, ni un revenu."} Tu pourras changer après.`)}` : ""}
  ${demandeRythme()}${U.length ? `<div class="titre-bloc"><h2>${cap(nomMois(S.mois))}</h2><span>touche une ligne pour la changer</span></div>
  <div class="carte trio"><div><small>Rentrées</small><b>${eur(T(rentrees) + T(avoirs), { rond: true })}</b></div><div><small>Charges</small><b>${eur(T(fixes), { rond: true })}</b></div><div><small>Dépenses</small><b>${eur(T(dep) - (T(rendus) - T(avoirs)), { rond: true })}</b></div></div>
  ${groupe("r", "banknote", 3, "Rentrées", pluriel(rentrees.length, "rentrée"), eur(T(rentrees)), rentrees)}${groupe("c", "receipt", 1, "Charges fixes", `${pluriel(fixes.length, "charge")}, cochée${fixes.length > 1 ? "s" : ""}`, eur(T(fixes)), fixes)}
  ${[...G.values()].sort((a, b) => T(b.ops) - T(a.ops)).map((g) => groupe(`p-${g.nom}`, g.icone, 2, g.nom, `${pluriel(g.ops.length, "ligne")}${prevu(g.nom)}`, eur(-somme(g.ops, (o) => o.montant)), g.ops)).join("")}
  ${groupe("f", "circle-alert", 4, "À vérifier", "rangées à part en attendant", eur(T(flou)), flou)}${groupe("n", "arrow-left-right", 5, parcours() === "budget" ? "Virements vers tes autres comptes" : "Entre tes comptes", "pas comptés comme des dépenses", eur(T(entre.filter((o) => o.montant < 0)) || T(entre)), entre)}${[["Investissement", "Investissements", "trending-up"], ["DCA", "DCA", "refresh-cw"], [null, places.some((o) => o.sorte) ? "Mis de côté" : "Placements et épargne", "piggy-bank"]].map(([k, t, ic]) => { const L = places.filter((o) => (o.sorte || null) === k); return groupe(`e${k || ""}`, ic, 3, t, "de l’argent placé, pas des dépenses", eur(T(L.filter((o) => o.montant < 0)) || T(L)), L); }).join("")}${groupe("b", "refresh-cw", 5, "Remboursements", "comptés en rentrées", eur(T(avoirs)), avoirs)}${groupe("h", "x", 6, "Non comptées", "tu les as écartées", eur(T(hors)), hors)}` : ""}
  ${x.deja ? note("check-check", `${pluriel(x.deja, "opération")} déjà dans ton mois : je ne ${x.deja > 1 ? "les" : "la"} compte pas deux fois.`) : ""}
  ${x.prevues.length ? `<div class="titre-bloc"><h2>Encore à venir ?</h2><span>vu le mois d’avant</span></div><div class="carte liste">${x.prevues.map((p) => inter("imp-prevue", !p.refusee, h(p.ligne.nom), { aide: `${eur(p.ligne.montant)}, vers le ${p.ligne.jour}`, d: { v: p.ligne.id } })).join("")}</div>` : ""}
  ${dits.length ? `<div class="titre-bloc"><h2>${dits.length > 1 ? "Mes soldes" : "Mon solde"}</h2><span>d’après le relevé</span></div><div class="carte liste">${dits.map(({ r, c, s }) => inter("imp-solde", s.prend, `${m.comptes.length > 1 ? `${h(compteNom(r.compte, m))} : ` : "Mon compte : "}${eur(r.solde)}`, { aide: `Tu avais noté ${eur(c.solde)} le ${dateCourte(c.soldeLe).replace(/\.$/, "")}. ${s.prend ? "Je le remplace." : "Je garde ton chiffre."}`, d: { v: r.compte } })).join("")}</div>` : ""}${soldes.filter(({ s }) => !s.conflit).map(({ r }) => `<div class="total"><span>${m.comptes.length > 1 ? h(compteNom(r.compte, m)) : "Solde"} au ${dateCourte(r.date)}</span><b>${eur(r.solde)}</b></div>`).join("")}${sans.length && U.length ? note("info", "Ce relevé ne donne pas ton solde. Je te le demande juste après.") : ""}
  <div class="collant">${!U.length && !soldes.length ? bouton("Revenir à mon mois", "aller", { d: { v: "mois", racine: 1 } }) : bouton(!U.length ? "Mettre mon solde à jour" : `Remplir ${choisis().length > 1 ? `mes ${choisis().length} mois` : h(nomMois(choisis()[0] ?? S.mois))}`, "imp-ok", { icone: "check" })}<button class="lien" data-a="imp-autre">Tout recommencer</button></div>`;
}

// --- un doute : quelques réponses en un geste, le reste dans « Autre… » ----------------------------------------------------------
// Un même virement tous les mois à la même personne ressemble à un loyer ou à une pension.
const plusDe = (o, m) => (moisLus().length > 1 || o.montant <= -30000 ? { t: "Charge fixe", c: { genre: "charge", nom: nomPoste(o, m) === CATEGORIES.proches.nom ? o.nom : nomPoste(o, m) || o.nom } } : null);
const choixPoste = (d) => ({ genre: "depense", nom: d.nom, icone: d.icone }), tous = () => choisis().flatMap((k) => calculer(k).ops);
const place_ = (o) => o.montant < 0 && parcours() !== "budget" && /\b(?:invest\w*|placements?|private (?:equity|markets?)|trading|bourse|broker\w*|courtier|compte titres|etf|scpi|crypto\w*|crowd\w*|dca|ordre d achat)\b/.test(plat(o.libelle));
function propositions(o, m) {
  const entre = { t: /personne/.test(o.raison) ? "C’est moi, un autre compte" : "Entre mes comptes", c: { genre: "virement-interne" } }, chezMoi = o.genre === "virement-interne", poste = o.poste && o.poste !== "Autre rentrée" ? nomPoste(o, m) : null;
  if (o.montant > 0) { const L = [{ t: "Un revenu", c: { genre: "revenu", nom: (o.genre === "revenu" && poste) || "Autre rentrée" } }, { t: "On me rembourse", c: { genre: "remboursement", ...(o.genre === "remboursement" && poste ? { nom: poste } : {}) } }]; return chezMoi ? [entre, ...L] : [...L, entre]; }
  if (place_(o)) return [{ t: "Investissement", c: { genre: "epargne", nom: "Investissement" } }, { t: "DCA", c: { genre: "epargne", nom: "DCA" } }, ...(chezMoi || o.nature === "virement" ? [entre] : [])];
  if (o.cat === "proches") return [{ t: "Un proche", c: { genre: "depense", nom: CATEGORIES.proches.nom, icone: "send" } }, { t: "C’est moi, un autre compte", c: { genre: "virement-interne" } }, ...(plusDe(o, m) ? [plusDe(o, m)] : [])];
  const usage = (d) => tous().filter((x) => x.sur && x.poste === d.id).length, P = m.depenses.filter((d) => !d.fin).sort((a, b) => usage(b) - usage(a)), L = [];
  if (o.genre === "charge") L.push({ t: "Charge fixe", c: { genre: "charge", nom: nomPoste(o, m) || o.nom } }); else if (o.poste) L.push({ t: nomPoste(o, m), c: { genre: "depense", nom: nomPoste(o, m), icone: icone(o, m) } });
  if (chezMoi) L.unshift(entre); else if (o.nature === "virement") L.push(entre);
  for (const d of P) if (L.length < 3 && !L.some((x) => x.c.nom === d.nom)) L.push({ t: d.nom, c: choixPoste(d) }); return L;
}
let offre = new Map();
const puceSens = (L) => `<button class="puce" data-a="imp-sens" data-v="${L.map((o) => o.id).join(",")}">${ico("arrow-left-right", 16)}${L[0].montant < 0 ? "Argent reçu" : "Argent sorti"}</button>`;
function doute(L) {
  const o = L[0], m = calculer(choisis().find((k) => o.date.startsWith(k))).mois, P = propositions(o, m); offre.set(o.id, P);
  return `<div class="carte imp-doute" data-k="q-${o.id}"><div class="ligne-info"><span><b>${h(o.nom)}</b><small>${L.length > 1 ? pluriel(L.length, "ligne") : dateCourte(o.date)} · ${h(o.raison)}</small></span><b>${eur(somme(L, (x) => x.montant), { signe: true })}</b></div><div class="puces">${sansSens(o) ? puceSens(L) : ""}${P.map((p, i) => `<button class="puce" data-a="imp-dire" data-v="${o.id}" data-i2="${i}">${h(p.t)}</button>`).join("")}<button class="puce" data-a="imp-ranger" data-v="${o.id}">Autre…</button></div></div>`;
}
function feuilleRanger() {
  const o = tous().find((x) => x.id === S.op); if (!o) return feuille("Ranger", "");
  const m = calculer(choisis().find((k) => o.date.startsWith(k))).mois, n = tous().filter((x) => x.cle === o.cle && x.nature === o.nature).length, plus = o.montant > 0, actuel = o.sur ? nomPoste(o, m) : null, P = []; offre.set("f", P);
  const puce = (t, c, on, ic) => { P.push({ t, c }); return `<button class="puce ${on ? "on" : ""}" data-a="imp-dire" data-v="f" data-i2="${P.length - 1}">${ic ? ico(ic, 16) : ""}${h(t)}</button>`; }, bloc = (titre, L) => `<div><p class="et">${titre}</p><div class="puces">${L.join("")}</div></div>`, estDep = ["depense", "retrait", "remboursement"].includes(o.genre);
  const connus = new Set(m.depenses.map((d) => plat(d.nom))), extra = plus ? [] : Object.values(CATEGORIES).filter((c) => c.genre === "depense" && !c.parent && !connus.has(plat(c.nom)) && c.nom !== "Autres dépenses");
  // Placer son argent n'est pas une dépense : en premier quand la ligne y ressemble, juste après les dépenses sinon.
  const mis = (t, nom, ic) => puce(t, { genre: "epargne", ...(nom ? { nom } : {}) }, o.genre === "epargne" && o.sur && (o.sorte || null) === nom, ic), place = () => (plus || parcours() === "budget" ? "" : `<div><p class="et">De l’argent placé</p><div class="puces">${mis("Investissement", "Investissement", "trending-up")}${mis("DCA", "DCA", "refresh-cw")}${mis("Mis de côté", null, "piggy-bank")}</div><p class="aide">${ico("info", 16)} <span>Pas compté dans tes dépenses. Un DCA, c’est le même achat, refait régulièrement.</span></p></div>`), placeHaut = o.genre === "epargne" || place_(o);
  const lignes = (l, genre) => m[l].map((x) => puce(x.nom, { genre, nom: x.nom }, o.genre === genre && actuel === x.nom));
  return feuille(h(o.nom), `<p class="doux imp-brut">${h(o.libelle)}</p>${n > 1 ? inter("imp-toutes", S.toutes, `Les ${n} lignes « ${h(o.nom)} »`, { aide: "Sinon, seulement celle-ci" }) : ""}
    ${sansSens(o) ? `<div><p class="et">Le fichier ne dit pas le sens : compté en ${plus ? "rentrée" : "sortie"}</p><div class="puces">${puceSens([o])}</div></div>` : ""}
    ${plus ? bloc("Un revenu", [...lignes("revenus", "revenu"), ...["Salaire", "Aides et allocations", "Autre rentrée"].filter((x) => !m.revenus.some((r) => plat(r.nom) === plat(x))).map((x) => puce(x, { genre: "revenu", nom: x }))]) : ""}
    ${placeHaut ? place() : ""}${bloc(plus ? "Un remboursement de" : "Une dépense", [...m.depenses.map((d) => puce(d.nom, plus ? { genre: "remboursement", nom: d.nom } : choixPoste(d), estDep && actuel === d.nom, d.icone)), ...(S.plusDe ? extra.map((c) => puce(c.nom, { genre: "depense", nom: c.nom, icone: c.icone }, false, c.icone)) : extra.length ? [`<button class="puce" data-a="imp-plus-de">${ico("plus", 16)}Nouvelle catégorie</button>`] : [])])}${placeHaut ? "" : place()}
    ${plus ? "" : bloc("Une charge fixe", [...lignes("charges", "charge"), ...(m.charges.some((c) => plat(c.nom) === plat(o.nom)) ? [] : [puce(`Nouvelle : ${o.nom}`, { genre: "charge", nom: o.nom })])])}
    ${bloc("Autre chose", [puce("Entre mes comptes", { genre: "virement-interne" }, o.genre === "virement-interne" && o.sur), puce("Ne pas compter", { genre: "a-ignorer" }, o.genre === "a-ignorer")])}${retenable(o) ? inter("imp-regle", S.regle, "Ranger toujours comme ça", { aide: o.apprenable ? "Aux prochains imports aussi" : "Je retiens ta réponse, jamais le nom" }) : ""}`, { sous: `${dateCourte(o.date)} · ${eur(o.montant, { signe: true })}${o.sur ? ` · ${h(o.raison)}` : ""}` });
}

// Le solde d'un livret : sur la ligne qui existe déjà, sinon une nouvelle ligne.
function rangerLivrets() {
  for (const g of livrets()) { const { v, d } = soldeLivret(g), a = dejaLigne(g); if (a) { if (!(a.maj > d)) Object.assign(a, valoriser(a, v, d)); } else { const c = classeDe({ classe: g.livret }); E.actifs.push({ id: id(), classe: g.livret, nom: c.nom, valeur: v, plateforme: g.sources[0].banque || "", maj: d, ...(E.personnes.length > 1 && g.personne ? { qui: g.personne } : {}) }); } }
  if (livrets().length) noterPatrimoine();
}

// --- aide --------------------------------------------------------------------------------------------------------------------------
const AIDES = [
  ["Sur le site de ta banque", "C’est souvent plus simple que dans son appli. Connecte-toi, ouvre ton compte, puis cherche « Télécharger », « Exporter » ou « Mes opérations ». Choisis la période, puis CSV, Excel ou OFX."],
  ["Dans l’appli de ta banque", "Ouvre ton compte, puis cherche les documents, les relevés ou le bouton de partage. Beaucoup d’applis donnent un PDF : c’est le plus sûr.", " Sinon, fais une capture d’écran de tes opérations."],
  ["Banque en ligne ou néobanque", "Cherche « Relevé » ou « Exporter » dans le compte ou dans les réglages. Demande de préférence le format CSV ou Excel."],
  ["Tes placements", "Chez ton courtier ou ton assureur, ouvre ton portefeuille et cherche « Exporter » ou « Mes positions ». Un tableau CSV ou Excel marche le mieux, un PDF peut aller aussi."],
  ["Ton propre tableau", "Une ligne par placement, avec ces titres de colonnes : Nom, ISIN, Quantité, Prix d’achat, Prix actuel."],
  ["Rien de tout ça ?", "Écris à ta banque : « Je voudrais mes opérations en CSV ou en OFX ». Presque toutes savent le faire."],
];
const feuilleAide = () => feuille("Où trouver mes documents ?", `<div class="liste-aide">${AIDES.map(([t, x, image = ""]) => `<details class="carte imp-groupe" data-k="${h(t)}"><summary><span><b>${t}</b></span>${ico("chevron-down", 18)}</summary><p class="doux">${x}${Oeil.possible() ? image : ""}</p></details>`).join("")}</div>${note("info", "Les mots changent d’une banque à l’autre. Un mois entier suffit ; deux ou trois mois m’aident à deviner ce qui revient.")}${note("info", "Le fichier arrive en général dans « Téléchargements ».")}`);
const DEVISES = "EUR GBP USD CHF CAD MAD DZD TND XOF XAF PLN RON TRY AUD JPY SEK NOK DKK CZK HUF UAH EGP ZAR INR CNY HKD SGD THB VND IDR NZD BRL MXN CLP COP ARS PEN AED SAR ILS XPF HTG MGA MUR CDF".split(" ");
const feuilleDevise = () => feuille("Dans quelle monnaie ?", `<div class="puces">${DEVISES.map((d) => `<button class="puce" data-a="imp-devise-ok" data-v="${d}">${h(cap(nomDevise(d)))}</button>`).join("")}</div>`);

const garderPortes = () => { const P = S.portes; vider(false); S.portes = P; };
const redire = () => { oublierCalcul(); rendre(); };
agir({
  // Sans abonnement, la page d'abonnement garde l'import demandé : il s'ouvre dès que l'achat est fait.
  importer: (d) => { if (E.parcours && !importPermis()) return aller("abonnement", { suite: "importer", quoi: d.v || "releve" }); vider(); Oeil.preparer(); if (parcours() === "patrimoine") Catalogue.ouvrir(() => {}).catch(() => {}); aller("importer", { v: d.v || "releve" }); },
  "imp-autre": () => { vider(); rendre(); }, "imp-aide": () => ouvrir("imp-aide", feuilleAide),
  "imp-oublier": () => { const r = photo(); maj(() => { delete E.appris; }); dire("J’ai tout oublié", { annuler: r }); },
  // Un relevé envoyé par « Partager » depuis l'appli de la banque : comme s'il avait été choisi ici.
  "imp-recu": (x) => { if (!E.parcours) return dire("Choisis d’abord ton parcours, puis partage ton relevé.", { ton: "non" }); if (!importPermis()) return aller("abonnement", { suite: "importer", quoi: "releve" }); fermer(); vider(); oublierCalcul(); aller("importer", { v: "releve" }); return lancer([x.fichier]); },
  "imp-fichier": async (d, el) => {
    const L = [...(el.files || [])]; el.value = ""; if (!L.length) return; vider(); oublierCalcul();
    return lancer(L);
  },
  "imp-im-lire": () => { if (!S.images.length || S.etape !== "photos") return; vibrer(8); return lireImages(); },
  "imp-im-non": () => { oublierImages(); S.refusImages = ""; finir(); rendre(); },
  "imp-main": () => { vider(); aller(parcours() === "patrimoine" && nav.p.v === "portefeuille" ? "ajouter" : "mois", {}, { racine: true }); if (nav.page === "mois") faire("op-neuve"); },
  "imp-im-oter": (d) => { const x = S.images.find((y) => y.id === d.v); if (x?.url) URL.revokeObjectURL?.(x.url); S.images = S.images.filter((y) => y !== x); vibrer(); if (!S.images.length) finir(); rendre(); },
  "imp-im-stop": () => { S.stop?.abort(); },
  "imp-encore": (d, el) => { const L = [...(el.files || [])]; el.value = ""; if (!L.length) return; S.erreurs = []; oublierCalcul(); return lancer(L); },
  "imp-passer": () => { jeton++; S.file.shift(); S.cours = null; S.mdp = ""; vibrer(); return lireSuite(); },
  "imp-oter": (d) => { S.lus = S.lus.filter((f) => f.id !== d.v); S.portes = S.portes.filter((f) => f.id !== d.v); S.sources = S.sources.filter((s) => s.fid !== d.v); S.corr = S.corr.filter((c) => S.sources.some((s) => s.ops.some((o) => o.id === c.op.id))); vibrer(); oublierCalcul(); finir(); rendre(); },
  "imp-mdp": (d, el) => { S.mdp = el.value; }, "imp-mdp-ok": (d, el) => (!S.mdp ? secouer(el) : lireSuite()),
  "imp-repondre": (d) => { const T = S.cours.tableau, r = reprendre({ ...T.proposition, ...poser().choix[+d.v].valeur }); if (r.ok && r.tableau?.questions?.length && r.tableau.questions[0].texte === poser()?.texte) r.tableau = { ...r.tableau, questions: [] }; if (traiter(r)) rendre(); else lireSuite(); },
  "imp-colonnes": () => { ouvrirColonnes(); rendre(); },
  "imp-role": (d) => { S.cols.role = d.v; rendre(); }, "imp-deux": () => { S.cols.deux = !S.cols.deux; S.cols.role = manqueCol()[0] || null; rendre(); }, "imp-ordre": (d) => { S.cols.ordre = d.o; rendre(); }, "imp-inverse": () => { S.cols.inverse = !S.cols.inverse; rendre(); },
  "imp-col": (d) => { const i = +d.v, r = S.cols.role || rolesDe(i)[0]; if (!r) return dire("Choisis d’abord en haut ce que tu montres."); vibrer(); for (const k of Object.keys(ROLES)) if (k === "libelle") S.cols.libelle = S.cols.libelle.filter((x) => x !== i); else if (S.cols[k] === i) S.cols[k] = null; if (r === "libelle") S.cols.libelle = [i]; else S.cols[r] = i; S.cols.role = manqueCol()[0] || null; rendre(); },
  "imp-col-ok": (d, el) => { const c = choixColonnes(), r = manqueCol().length ? null : reprendre(c); if (!r?.ok) return secouer(el); prendre({ ...r, banque: r.banque ?? S.cours.banque, tableau: r.tableau || S.cours.tableau }); lireSuite(); },
  "imp-relire": (d) => { const s = S.sources.find((x) => x.id === d.g); S.nom = s.fichier; S.cours = { tableau: s.tableau, banque: s.banque }; S.sources = S.sources.filter((x) => x.fid !== s.fid); S.lus = S.lus.filter((f) => f.id !== s.fid); S.file = [{ name: s.fichier }]; S.total = 1; ouvrirColonnes(); rendre(); },
  "imp-montrer": (d) => { const e = S.erreurs[+d.v]; if (!e?.tableau) return; S.nom = e.nom; S.cours = { tableau: e.tableau, banque: e.banque }; S.erreurs.splice(+d.v, 1); S.file = [{ name: e.nom }]; S.total = 1; ouvrirColonnes(); rendre(); },
  "imp-compte": (d) => { const g = S.groupes.find((x) => x.id === d.g); if (!g) return; g.compte = d.v; g.personne = d.p; g.dit = true; vibrer(); redire(); },
  "imp-taux": (d, el) => { S.taux[d.v] = el.value; redire(); }, "imp-taux-sur": (d) => { S.tauxSur[d.v] = taux(d.v); vibrer(); redire(); }, "imp-taux-mettre": (d) => { const p = plutot(d.v); if (!p) return; S.taux[d.v] = enTexte(p.v); S.tauxSur[d.v] = taux(d.v); vibrer(); redire(); }, "imp-devise": (d) => { S.gd = d.g; ouvrir("imp-devise", feuilleDevise, { petite: true }); },
  "imp-devise-ok": (d) => { fixerMonnaie(S.groupes.find((g) => g.id === S.gd), d.v); fermer("imp-devise"); redire(); }, "imp-devise-oui": (d) => { fixerMonnaie(S.groupes.find((g) => g.id === d.g)); vibrer(); redire(); },
  // Fichier sans signe : la personne dit qu’une ligne va dans l’autre sens. La signature ne change pas, un réimport la reconnaît.
  "imp-sens": (d) => { const I = new Set(d.v.split(",")); for (const s of S.sources) s.ops = s.ops.map((o) => (I.has(o.id) ? { ...o, montant: -o.montant } : o)); S.corr = S.corr.filter((c) => !I.has(c.op.id)); vibrer(); redire(); },
  "imp-rythme": (d) => { S.rythme[d.v] = +d.o; vibrer(6); redire(); },
  "imp-attend": (d, el) => { secouer(el); dire(S.groupes.some((g) => !g.compte) ? "Dis-moi d’abord quel compte c’est." : monnaieADire() ? "Dis-moi d’abord la monnaie." : monnaies().some((x) => !taux(x)) ? "Il me manque le taux." : "Confirme d’abord le taux.", { ton: "non" }); },
  "imp-mois": (d, el) => { S.mois = el.value; S.sans.delete(el.value); redire(); }, "imp-voir": (d) => { S.mois = d.v; vibrer(6); rendre(); },
  "imp-plus": (d, el) => { if (!S.sans.delete(d.v)) { if (choisis().length < 2) { secouer(el); return dire("Garde au moins un mois.", { ton: "non" }); } S.sans.add(d.v); if (S.mois === d.v) S.mois = choisis().pop(); } redire(); }, "imp-solde": (d) => { const r = calculer(S.mois).releves.find((x) => x.compte === d.v); if (!r) return; vibrer(8); S.soldes[d.v] = soldeSuivi(E.mois[S.mois]?.comptes.find((c) => c.id === d.v), r).prend ? "mien" : "releve"; redire(); }, "imp-prevue": (d) => { if (!S.refus.delete(d.v)) S.refus.add(d.v); redire(); }, "imp-tout-voir": () => { S.toutVoir = true; rendre(); },
  "imp-ranger": (d) => { S.op = d.v; S.toutes = S.regle = true; S.plusDe = false; ouvrir("imp-ranger", feuilleRanger); }, "imp-toutes": () => { S.toutes = S.regle = !S.toutes; rendre(); }, "imp-regle": () => { S.regle = !S.regle; rendre(); }, "imp-plus-de": () => { S.plusDe = true; rendre(); },
  "imp-dire": (d) => {
    const f = d.v === "f", op = tous().find((o) => o.id === (f ? S.op : d.v)), p = offre.get(d.v)?.[+d.i2]; if (!op || !p) return; if (f) fermer("imp-ranger");
    S.corr.push({ op, choix: p.c, toutes: f ? S.toutes : true, flous: !f, regle: f ? S.regle : true }); vibrer(); oublierCalcul(); if (!doutes().length) pluie(18); rendre();
  },
  "imp-livrets": () => { const r = photo(), n = livrets().length; maj(rangerLivrets); garderPortes(); vibrer(); aller("patrimoine", {}, { racine: true }); dire(n > 1 ? "Tes livrets sont à jour" : "Ton livret est à jour", { annuler: r }); suivante(); },
  "imp-ok": (d, el) => {
    if (S.etape !== "apercu") return; if (enSuspens() || el?.getAttribute("aria-disabled") === "true") return secouer(el); const K = choisis(), R = K.map((k) => calculer(k)), n = R.reduce((t, x) => t + x.ops.length, 0), reel = auj().slice(0, 7), but = [E.courant >= reel && E.courant, reel].find((k) => K.includes(k)) || S.mois, r = photo(), seul = Object.keys(E.mois).length === 1 && M() && vierge(M()) && !K.includes(E.courant) ? E.courant : null; let suivis = [], unis = [];
    const der = K.at(-1), connu = E.mois[der] ?? E.mois[Object.keys(E.mois).filter((k) => k < der).sort().pop()] ?? { comptes: [], charges: [], revenus: [] }; // ce que la personne avait avant ce relevé
    let appris = E.appris || { marchands: {}, formats: {} }; const T = monnaies().map((x) => [x, { v: taux(x), d: auj() }]); for (const c of S.corr) if (c.regle) appris = retenir(appris, c.op, c.choix); if (Object.keys(S.formats).length) appris = { ...appris, formats: { ...appris.formats, ...S.formats } };
    maj(() => {
      for (const x of R) { const m = structuredClone(x.mois); for (const g of actifs()) { const c = m.comptes.find((y) => y.id === compteDe(g)), s = g.sources[0]; if (c && s.fin4) c.fin4 = s.fin4; if (c && s.banque) c.banque = s.banque; } if (!m.genere && m.cle < auj().slice(0, 7) && etapesDe(parcours()).every((e) => e === "matelas" || (m.etapes[e] && !manquePour(e, m)))) m.genere = Date.now(); /* un mois fini n'a plus de matelas à choisir */ E.mois[m.cle] = m; }
      // Les mois d'après suivent : un mois encore vide repart du dernier mois lu, un mois déjà préparé reçoit les charges et les revenus qui reviennent.
      const dernier = E.mois[der]; if (seul) { delete E.mois[seul]; if (seul > der) { E.mois[seul] = { ...moisSuivant(dernier, seul), reprise: der }; suivis = [seul]; } } else suivis = suivreReleve(E.mois, der, connu, dernier);
      unis = unirSurs(K); rangerLivrets(); E.courant = but; if (Object.keys(appris.marchands).length || Object.keys(appris.formats).length) E.appris = appris; if (T.length) E.vus.taux = { ...E.vus.taux, ...Object.fromEntries(T) }; E.vus.depots = { ...E.vus.depots, releve: auj() }; if (!premium()) E.vus.imports = Math.max(0, Math.round(+E.vus.imports) || 0) + 1;
    }); const revient = garderVersion(r, { quoi: "Tes documents importés", cle: but });
    const m = E.mois[but], manque = m.comptes.some((c) => c.solde === null), demander = m.genere && R.find((x) => x.mois.cle === but).releves.some((x) => x.solde === null);
    garderPortes(); vibrer(); pluie(26); aller("mois", {}, { racine: true }); dire(`${K.length > 1 ? `${K.length} mois remplis${suivis.length ? `, et ${suivis.map((k) => nomMois(k)).join(", ")} ${suivis.length > 1 ? "suivent" : "suit"}` : ""}` : n ? `${cap(moisNom(but))} : ${pluriel(n, "opération")} rangée${n > 1 ? "s" : ""}` : "Solde mis à jour"}${unis.length ? `. ${ditUnis(unis)}` : ""}`, { annuler: revient });
    if (suivante()) return; if (n) faire("arbre", { v: "import" }); if (demander) setTimeout(() => faire("soldes"), 350); else if (!m.genere && manque) setTimeout(() => faire("etape", { v: "comptes" }), 350); // sans solde dans le fichier, on le recopie
  },
});
