import { CONFIG } from "../config.js";
import { E, M, maj, parcours } from "../etat.js";
import { texteDe } from "../contenu/faq.js";
import { chercher, presque, plat as nu, isinValide, etat as etatListe, ouvrir as charger } from "../services/catalogue.js";
import { chercher as chercherAide } from "../services/assistant.js";
import { classeDe, mesurer } from "../calculs/patrimoine.js";
import { CLASSES } from "../contenu/classes.js";
import { h, ico, agir, bouton, aller, rendre, nav, pastille, ouvrir, fermer, feuille, pluriel, eur, faire, dateCourte } from "../ui.js";
import { G, position, ligneActif, ligneDette, lignes, portefeuilles } from "./periodes.js";
import { envNom } from "./plan.js";
import { ouvrirNeuf } from "./actif.js";
import { riche, source } from "./aide.js";

const S = { q: "", pf: null, ref: undefined, plus: false };
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").toLowerCase().trim();
// Ce que les gens tapent autour du mot utile, et leurs raccourcis.
const VIDES = new Set("mes mon ma le la les l de du des d un une et est c ce cest ou voir montre moi j ai je combien chez a au aux en sur dans pour quel quelle mien miens actif actifs ligne lignes".split(" ")), ALIAS = { btc: "bitcoin", xbt: "bitcoin", eth: "ethereum", ether: "ethereum", av: "assurance", immo: "immobilier", appart: "appartement", compte: "compte", cb: "compte" };
export const motsDe = (texte) => { const M = nu(texte).split(" ").filter(Boolean), U = M.filter((x) => !VIDES.has(x)); return (U.length ? U : M).map((x) => ALIAS[x] || x); };
const GR = Object.fromEntries(CLASSES.map((c) => [c.id, c])), tete = (x) => (x.length > 3 ? x.replace(/s$/, "") : x);
const dedans = (M, cle) => M.every((x) => (x.length < 3 ? cle.includes(` ${x} `) : cle.includes(` ${tete(x)}`))), proche = (M, cle) => { const L = cle.split(" "); return M.every((x) => cle.includes(` ${tete(x)}`) || L.some((y) => presque(tete(x), y))); };
const LIVRETS = ["livret-a", "ldds", "lep", "livret-jeune", "livret-bancaire", "cel", "pel"], deja = (r) => E.actifs.some((a) => (r.ref && a.ref?.code === r.ref.code) || (["bitcoin", "ethereum"].includes(r.classe) && a.classe === r.classe));
const cleDe = (a) => ` ${nu([a.nom, GR[a.classe]?.nom, G[GR[a.classe]?.groupe]?.nom, a.plateforme, a.enveloppe && a.enveloppe !== "livret" ? envNom(a.enveloppe) : "", a.enveloppe, a.ref?.code, a.ref?.symbole, LIVRETS.includes(a.classe) && "livret epargne"].filter(Boolean).join(" "))} `;
/** Les lignes de la personne : nom, type, famille, courtier, enveloppe, symbole ou code. Une petite faute passe si rien ne colle exactement. */
export function chezMoi(texte, actifs = E.actifs) { const M = motsDe(texte); if (!M.length) return []; const C = actifs.map((a) => [a, cleDe(a)]), R = C.filter(([, k]) => dedans(M, k)); return (R.length ? R : C.filter(([, k]) => proche(M, k))).map(([a]) => a); }
const exact = (texte, actifs) => { const M = motsDe(texte); return actifs.every((a) => dedans(M, cleDe(a))); };
// Dans le mois en cours : une charge, un poste, un revenu.
const duMois = (texte) => { const m = M(), T = motsDe(texte); if (!m || !T.length) return []; return [["revenus", "Revenu"], ["charges", "Charge"], ["depenses", "Budget"]].flatMap(([l, t]) => m[l].filter((x) => x.nom && dedans(T, ` ${nu(`${x.nom} ${t}`)} `)).map((x) => ({ l, t, x }))); };
// Une dépense notée, dans tous les mois, la plus récente d'abord.
const achats = (texte) => { const T = motsDe(texte); return T.length ? Object.values(E.mois).flatMap((m) => m.depenses.flatMap((d) => (d.ops || []).filter((o) => o.note && dedans(T, ` ${nu(o.note)} `)).map((o) => ({ m: m.cle, d, o })))).sort((a, b) => ((a.o.date || a.m) < (b.o.date || b.m) ? 1 : -1)) : []; };
// Les écrans qu'on peut trouver par leur nom, avec les mots que les gens emploient. n : le parcours minimum.
const ECRANS = [
  ["Mon mois", "mois budget reste comptes charges revenus depenses", "calendar-days", "aller", { v: "mois", racine: 1 }, 0], ["Placer mon épargne", "placer livret ou mettre epargne", "sprout", "aller", { v: "placer" }, 1, 1],
  ["Mon patrimoine", "patrimoine total net portefeuille actifs courbe argent repartition familles", "gem", "aller", { v: "patrimoine", racine: 1 }, 2], ["Actualiser mes montants", "actualiser prix cours mettre a jour valeurs", "refresh-cw", "actualiser", {}, 2], ["Ajouter une ligne", "ajouter ligne actif placement credit", "plus", "actif-ajouter", {}, 2], ["Ce que mon argent me rapporte", "rapporte rapportent rendement loyer loyers location dividende dividendes interet interets revenus passifs", "hand-coins", "rapporte", {}, 2], ["Mes ventes et mon impôt de l’année", "ventes actions titres compte-titres dividendes crypto impot impots fiscal seuil 305 declarer 2086 bitcoin", "landmark", "fiscal", {}, 2],
  ["Mon plan de versements", "repartir repartition plan versements dca check-list", "chart-pie", "vers-plan", {}, 2],
  ["Simuler", "simuler simulateur projection interets composes", "chart-line", "aller", { v: "simuler", racine: 1 }, 2], ["Me verser un revenu", "simuler revenu passif rente retirer vivre de mon capital retraite", "chart-line", "aller", { v: "simuler", o: "revenu" }, 2], ["Atteindre un objectif", "simuler objectif combien verser", "target", "aller", { v: "simuler", o: "objectif" }, 2], ["Combien de temps mon capital tiendrait", "simuler retraits retirer duree capital", "hourglass", "aller", { v: "simuler", o: "retrait" }, 2], ["Répartir mon versement", "simuler reequilibrer equilibre parts repartition", "layers", "aller", { v: "simuler", o: "equilibre" }, 2], ["Argent déjà récupéré", "simuler bouclier mise ventes recupere", "shield-check", "aller", { v: "simuler", o: "bouclier" }, 2], ["Emprunter pour un logement", "simuler credit immobilier pret mensualite taux effort", "house", "aller", { v: "simuler", o: "credit" }, 2],
  ["Apprendre", "apprendre lecons lecon palier paliers debutant debuter medailles geste frugal formation", "graduation-cap", "aller", { v: "apprendre" }, 0],
  ["Mes abonnements", "abonnements abonnement resilier resiliation streaming telephone internet salle combien", "refresh-cw", "mes-abos", {}, 0],
  ["Importer un fichier", "importer import releve banque csv pdf excel", "file-up", "importer", {}, 0], ["Le salon", "salon communaute discussion groupe", "messages-square", "aller", { v: "communaute", racine: 1 }, 0], ["Questions fréquentes", "aide faq questions", "circle-question-mark", "aller", { v: "aide" }, 0],
  ["Demander à Pépite", "pepite assistante aide discussion", "message-circle", "pepite", {}, 0], ["Nous écrire", "contact mail ecrire support humain", "mail", "contact", {}, 0], ["Réglages et sauvegarde", "reglages theme sombre sauvegarde rappel parcours plus", "wrench", "aller", { v: "plus", racine: 1 }, 0], ["Protéger mon appli", "proteger mot de passe code empreinte visage double authentification codes de secours verrouiller verrou securite", "shield", "aller", { v: "proteger" }, 0], ["Cacher mes montants", "cacher masquer discret oeil montants", "eye-off", "discret", {}, 0], ["Mon abonnement", "abonnement prix resilier renoncer retractation rembourser", "badge-check", "aller", { v: "abonnement" }, 0],
].filter((x) => CONFIG.communaute || x[4].v !== "communaute");
const niveau = () => ({ budget: 0, epargne: 1, patrimoine: 2 })[parcours()] ?? 0;
const ecrans = (q) => { const M = motsDe(q).map(tete); return ECRANS.filter(([nom, mots, , , , n, seul]) => n <= niveau() && (seul === undefined || seul === niveau()) && M.every((x) => plat(`${nom} ${mots}`).split(/[\s']+/).some((y) => y.startsWith(x)))); };
const rang = ([nom, , icone, a, d]) => `<button class="rang-r" data-a="${a}"${Object.entries(d).map(([k, v]) => ` data-${k}="${h(v)}"`).join("")}>${ico(icone, 20)}<span>${h(nom)}</span>${ico("chevron-right", 18)}</button>`;
const nomTape = () => { const x = S.q.trim(); return x.charAt(0).toUpperCase() + x.slice(1); };
// Ce qu'on a tapé, tel quel : toujours proposé, et en tête quand rien ne ressemble vraiment.
const autreBien = () => `<button class="actif" data-k="ca-autre-bien" data-a="rech-autre">${pastille("package", G.objets.serie, 40)}<span><b>Autre bien : « ${h(S.q.trim())} »</b><small>Un objet, un animal, une collection…</small></span>${ico("plus", 20)}</button>`;
const connu = (r, i) => { const c = CLASSES.find((x) => x.id === r.classe); return `<button class="actif" data-k="ca-${h(r.id)}" data-a="rech-ajouter" data-v="${i}">${pastille(c?.icone || "search", c ? G[c.groupe].serie : 0, 40)}<span><b>${h(r.nom || "Un titre que je ne connais pas")}</b><small>${h(r.detail || c?.nom || "")}${!r.saisir && deja(r) ? ", déjà chez toi" : ""}</small></span>${ico("plus", 20)}</button>`; };
let trouves = [];

export function recherche() {
  const q = plat(S.q.trim()), ajout = nav.p.v === "ajout", riches = niveau() === 2; trouves = q && riches ? chercher(S.q, { max: 20 }).filter((r) => r.classe !== "autre" && (ajout || !deja(r))) : [];
  const moi = riches ? (q ? chezMoi(S.q) : ajout ? [] : [...E.actifs].sort((a, b) => mesurer(b).valeur - mesurer(a).valeur).slice(0, 4)) : [], pf = q && riches && !ajout ? portefeuilles(lignes("biens", "tous")).filter((x) => dedans(motsDe(S.q), ` ${nu(`${x.nom} ${x.plateforme} ${x.enveloppe}`)} `)).slice(0, 4) : [], mois = q.length > 1 && !ajout ? duMois(S.q).slice(0, 4) : [], notes = q.length > 1 && !ajout ? achats(S.q).slice(0, 6) : [], pres = q && moi.length && !exact(S.q, moi), code = nu(S.q).replace(/ /g, "").toUpperCase(), isin = /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(code), autre = q.length > 2 && riches && !isin && (ajout || !moi.length), clair = trouves.some((r) => r.clair || !r.classe);
  const ec = ajout ? [] : q ? ecrans(q).slice(0, 4) : ECRANS.filter((e) => e[5] <= niveau() && (e[6] === undefined || e[6] === niveau())).slice(0, 5), aides = q.length > 2 && !ajout ? chercherAide(S.q, 2, undefined, true) : [];
  const ligne = (a) => { const p = position(a.id); return p ? ligneActif(p, "achat") : ligneDette({ a, c: classeDe(a), valeur: mesurer(a).valeur }); }, bloc = (t, corps, sous = "") => `<div class="titre-bloc"><h2>${t}</h2>${sous ? `<span>${sous}</span>` : ""}</div>${corps}`;
  return `<section class="page-recherche"><label class="recherche grande">${ico("search", 22)}<input type="search" placeholder="${ajout ? "ETF Monde, Bitcoin, FR00…" : riches ? "Un actif, un écran, une question" : "Un écran, une question"}" aria-label="Chercher" value="${h(S.q)}" data-i="rech-q" data-focus autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" maxlength="60"></label>
  ${S.pf ? `<p class="aide">${ico("folder", 16)} La ligne ira dans ${h(S.pf.nom)}.</p>` : ""}
  ${!q && ajout ? `<div class="puces">${["Livret A", "Bitcoin", "Or", "Fonds euros", "SCPI", "Action", "ETF"].map((t) => `<button class="puce" data-a="rech-mot" data-v="${t}">${t}</button>`).join("")}</div><p class="doux">Tape un nom, un symbole ou un code ISIN (12 caractères, il commence par deux lettres).</p>` : ""}
  ${isin && !moi.length && (!trouves.length || !trouves[0].classe) ? `<p class="op-dit">${ico("info", 18)}<span>${isinValide(code) ? "Ce code ISIN est bien écrit, mais je ne connais pas ce titre. Tu peux l’ajouter en lui donnant un nom." : "Ce code ISIN a une erreur : un caractère ne colle pas. Vérifie-le sur l’appli de ton courtier."}</span></p>` : ""}
  ${pf.length ? bloc("Portefeuilles", `<div class="carte liste">${pf.map((x) => `<button class="actif" data-k="rp-${h(x.cle)}" data-a="portefeuille" data-v="${h(x.cle)}">${pastille("folder", G[x.positions[0].groupe].serie, 40)}<span><b>${h(x.nom)}</b><small>${h([x.plateforme, pluriel(x.positions.length, "ligne")].filter(Boolean).join(", "))}</small></span><span class="a-v"><b>${eur(x.valeur)}</b></span></button>`).join("")}</div>`) : ""}
  ${moi.length ? bloc(!q ? "Mes plus grosses lignes" : pres ? "Résultats proches" : "Dans ton patrimoine", `<div class="carte liste">${(S.moi ? moi : moi.slice(0, 6)).map(ligne).join("")}</div>${q && moi.length > 6 && !S.moi ? bouton(`Voir mes ${moi.length} lignes`, "rech-moi", { cl: "creux" }) : ""}`, q && moi.length > 1 ? pluriel(moi.length, "ligne") : "") : ""}
  ${mois.length ? bloc("Mon mois", `<div class="carte liste rangs-r">${mois.map(({ l, t, x }) => `<button class="rang-r" data-k="rm-${h(x.id)}" data-a="ligne-ouvrir" data-l="${l}" data-v="${h(x.id)}">${ico({ revenus: "banknote", charges: "receipt", depenses: "wallet" }[l], 20)}<span>${h(x.nom)}<small> ${t}</small></span><b>${eur(l === "depenses" ? x.budget || 0 : x.montant || 0)}</b>${ico("chevron-right", 18)}</button>`).join("")}</div>`) : ""}
  ${notes.length ? bloc("Mes dépenses", `<div class="carte liste rangs-r">${notes.map(({ m, d, o }) => `<button class="rang-r" data-k="ro-${h(o.id)}" data-a="rech-op" data-v="${h(o.id)}" data-e="${h(d.id)}" data-m="${m}">${ico(d.icone || "wallet", 20)}<span>${h(o.note)}<small> ${h(d.nom)}${o.date ? `, ${dateCourte(o.date)}` : ""}</small></span><b>${eur(o.montant)}</b>${ico("chevron-right", 18)}</button>`).join("")}</div>`) : ""}
  ${ec.length ? bloc(q ? "Dans l’appli" : "Raccourcis", `<div class="carte liste rangs-r">${ec.map(rang).join("")}</div>`) : ""}
  ${trouves.length || autre ? bloc("Ajouter à mon patrimoine", `<div class="carte liste">${autre && !clair ? autreBien() : ""}${(S.plus ? trouves : trouves.slice(0, clair ? 6 : 3)).map(connu).join("")}${autre && clair ? autreBien() : ""}</div>${trouves.length > (clair ? 6 : 3) && !S.plus ? bouton("Voir plus de résultats", "rech-plus", { cl: "creux" }) : ""}`) : ""}
  ${aides.length ? bloc("Réponses", `<div class="faq">${aides.map((f) => `<details data-k="fa-${h(f.id)}"><summary>${h(f.q)}${ico("chevron-down", 18)}</summary><div>${riche(texteDe(f, parcours()))}${source(f)}</div></details>`).join("")}</div>`) : ""}
  ${q && riches && etatListe() === "charge" ? `<p class="aide attente">${ico("loader-circle", 18)} J’ouvre la grande liste des actions et ETF…</p>` : ""}${etatListe() === "partiel" && q && riches ? `<p class="aide">${ico("info", 16)} La grande liste n’a pas pu s’ouvrir en entier. Tu peux quand même créer ta ligne à la main.</p>` : ""}
  ${q && !moi.length && !mois.length && !notes.length && !pf.length && !ec.length && !aides.length && !trouves.length && !autre && etatListe() !== "charge" ? `<div class="etat-vide petit"><p class="doux">Rien trouvé pour « ${h(S.q)} ». ${riches ? "Essaie le code ISIN, ou crée la ligne à la main." : "Essaie un seul mot, ou demande à Pépite."}</p>${riches ? "" : bouton("Demander à Pépite", "pepite", { cl: "creux", icone: "message-circle" })}</div>` : ""}
  ${q && riches ? bouton("Je ne le trouve pas, je le crée", "rech-main", { cl: "creux", icone: "pen-line" }) : ""}</section>`;
}
const MAIN = ["etf", "action", "fonds", "obligations", "altcoin", "fonds-euros", "scpi", "or", "crowdfunding-immo", "livret-bancaire", "per", "autre"];
const feuilleMain = () => feuille("C’est quoi ?", `<p class="doux">Choisis ce qui ressemble le plus à « ${h(S.q.trim())} ».</p><div class="grille-classes">${MAIN.map((x) => CLASSES.find((c) => c.id === x)).filter(Boolean).map((c) => `<button class="classe creuse" data-a="rech-creer" data-v="${c.id}">${pastille(c.icone, G[c.groupe].serie, 40)}<b>${c.nom}</b></button>`).join("")}</div>`, { pied: bouton("Voir toutes les familles", "actif-ajouter", { cl: "creux" }) });
const suite = () => { const { nom, ...x } = S.pf || {}; return x; };
function partir(v, q = "") {
  S.q = q; S.pf = null; S.plus = S.moi = false; if (niveau() === 2 && etatListe() !== "pret") { const vu = () => { if (nav.page === "recherche" && S.q) rendre(); }; charger(vu).then(vu); }
  aller("recherche", { v });
}
agir({
  chercher: (d) => partir(d.v || "", d.q || ""),
  "rech-op": (d) => { if (E.courant !== d.m) maj(() => { E.courant = d.m; }); faire("op-ouvrir", { e: d.e, v: d.v }); },
  "rech-pf": (d) => { const x = portefeuilles(lignes("biens", "tous")).find((y) => y.cle === d.v), p = x?.positions[0]; partir("ajout"); S.pf = x ? { nom: `${x.nom}${x.plateforme && x.plateforme !== x.nom ? `, ${x.plateforme}` : ""}`, enveloppe: p.a.enveloppe || null, plateforme: x.plateforme || "", qui: p.a.qui } : null; rendre(); },
  "rech-q": (d, el) => { S.q = el.value; S.plus = S.moi = false; rendre(); }, "rech-moi": () => { S.moi = true; rendre(); }, "rech-mot": (d) => { S.q = d.v; rendre(); }, "rech-plus": () => { S.plus = true; rendre(); },
  "rech-ajouter": (d) => { const r = trouves[+d.v]; if (!r) return; S.ref = r.ref || undefined; if (!r.classe) return ouvrir("main", feuilleMain); ouvrirNeuf({ classe: r.classe, nom: r.dit ? nomTape() : r.saisir ? "" : r.nom, ref: S.ref, enveloppes: r.enveloppes, ...suite() }); },
  "rech-autre": () => { S.ref = undefined; ouvrirNeuf({ classe: "autre", nom: nomTape(), ...suite() }); },
  "rech-main": () => { S.ref = undefined; ouvrir("main", feuilleMain); }, "rech-creer": (d) => { fermer("main"); ouvrirNeuf({ classe: d.v, nom: S.ref ? "" : S.q.trim(), ref: S.ref, ...suite() }); },
});
