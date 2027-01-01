// La lecture : le livre de Pépite, « Loin sans ramer ». Il apparaît pour qui a activé ses deux mois offerts dans le parcours Patrimoine, et il reste ensuite.
// Les textes (contenu/livre.js) et la fabrique du fichier (calculs/epub.js) ne se chargent qu'au moment de s'en servir.
import { E, M, maj, auj, parcours, enDemo, moisNom } from "../etat.js";
import { CONFIG } from "../config.js";
import { CHAPITRES, doitParaitre, lire as lu, avance, minutes, mettreEnPage, typo, vraieHeure, enMinutes, annees, reserves } from "../calculs/livre.js";
import { depense, prevuVu } from "../calculs/budget.js"; import { quitte } from "../calculs/rythme.js";
import { enregistrer as donner } from "../services/fichiers.js";
import { h, ico, eur, pct, agir, aller, rendre, nav, vibrer, dire, ouvrir, fermer, feuille, bouton, champ, montant, segments, pastille, pluriel, lire, calme, pluie } from "../ui.js";
import { pepite } from "../pepite.js";
import { couverture } from "./couvertures.js";
import { sansIA } from "../sans-ia.js";

let L = null, enRoute = null, rate = false;
/** Les textes du livre. Une seule fois ; un échec se retente au passage suivant. */
export const charger = () => L ? Promise.resolve(L) : (enRoute ??= import("../contenu/livre.js").then((m) => { L = m; rate = false; return m; }).catch((e) => { rate = true; throw e; }).finally(() => { enRoute = null; }));
const demander = () => { if (!L && !enRoute && !rate) charger().then(rendre, rendre); };
export const livreLa = () => !!E.chemin.livre;
const NOM = { frugal: "Côté frugal", fire: "Côté FIRE" }, TITRE = "Loin sans ramer";
const mesure = (c) => { const A = avance(E.chemin.livre, c); return A.n ? (A.suite ? `${A.n} sur ${A.sur} chapitres` : "Lu en entier") : `${A.sur} chapitres`; };

// --- l'apparition ---
let prevue = false;
/** Appelée par main.js après chaque dessin. Le livre apparaît une fois, quand rien d'autre n'est ouvert. */
export function paraitre() {
  if (prevue || sansIA() || enDemo() || !doitParaitre(E.chemin, parcours()) || nav.feuilles.some((f) => !f.sort)) return false; prevue = true;
  setTimeout(() => { prevue = false; if (sansIA() || enDemo() || !doitParaitre(E.chemin, parcours()) || nav.feuilles.some((f) => !f.sort) || document.querySelector(".scene")) return; montrer(); }, 1100); return true;
}
const grains = () => Array.from({ length: 16 }, (_, i) => `<i style="--a:${i * 22.5}deg;--d:${(i % 5) * 0.09}s;--loin:${108 + (i % 4) * 16}px"></i>`).join("");
const vueMagie = () => feuille("Oh, regarde !", `<div class="lv-magie"><div class="lv-scene" aria-hidden="true"><span class="lv-halo"></span>${grains()}<span class="lv-livre">${couverture("deux")}</span></div><h3>${TITRE}</h3><p>Un livre vient d’apparaître : le frugalisme d’un côté, FIRE de l’autre. Il est écrit avec une intelligence artificielle.</p><small>Signé Pépite</small></div>`, { pied: `${bouton("L’ouvrir", "livre-ouvrir", { icone: "book-open" })}<button class="lien" data-a="fermer">Plus tard, il reste dans « Apprendre »</button>` });
export function montrer() {
  maj(() => { E.chemin = { ...E.chemin, livre: { le: auj(), lus: {} } }; }); vibrer([12, 40, 12, 40, 30]); ouvrir("livre-magie", vueMagie); if (!calme()) setTimeout(() => pluie(40), 1500);
}

// --- les portes d'entrée ---
/** La carte du livre, dans « Apprendre » et au bas du patrimoine. Rien tant qu'il n'est pas apparu. */
export function carteLivre() {
  if (!livreLa() || sansIA()) return ""; const n = CHAPITRES.frugal.length + CHAPITRES.fire.length, lus = Object.keys(E.chemin.livre.lus).length;
  return `<button class="carte vers-pf lv-carte" data-k="lv-carte" data-a="lecture"><span class="lv-mini">${couverture("deux")}</span><span><b>${TITRE}</b><small>${lus ? (lus === n ? "Tu l’as lu en entier" : `${lus} sur ${n} chapitres lus`) : "Le livre de Pépite, frugalisme et FIRE"}</small></span>${ico("chevron-right", 20)}</button>`;
}

// --- les pages ---
const TAILLES = [17, 19, 21, 24], taille = () => (Number.isInteger(E.reglages.lecture) && TAILLES[E.reglages.lecture] ? E.reglages.lecture : 1);
const attente = () => { demander(); return `<section class="page-lecture"><h1>${TITRE}</h1><p class="doux" role="status">${rate ? "Le livre n’a pas voulu s’ouvrir. Vérifie ta connexion." : "J’ouvre le livre…"}</p>${rate ? bouton("Réessayer", "livre-encore", { cl: "creux", icone: "refresh-cw" }) : ""}</section>`; };
export function lecture() {
  if (!livreLa()) return `<section class="page-lecture"><div class="etat-vide">${pepite({ t: 96, humeur: "clin" })}<h1>La lecture</h1><p>Un livre t’attend ici. Il apparaîtra quand tu auras activé tes 2 mois offerts dans le parcours Patrimoine.</p>${bouton("Voir mes récompenses", "aller", { d: { v: "recompenses" }, icone: "gift" })}</div></section>`;
  if (!L) return attente(); const { o, v } = nav.p;
  if (v === "avant") return annexe(L.AVANT.titre, mettreEnPage(L.AVANT.corps));
  if (v === "livres") return annexe(L.LIVRES.titre, mettreEnPage(L.LIVRES.corps));
  if (v === "sources") return annexe("D’où viennent les chiffres", `<p>${typo(`Relevés le ${L.RELEVE}. Ils bougent : vérifie avant de décider.`)}</p><ul>${L.SOURCES.map(([quoi, qui, url]) => `<li>${typo(quoi)}\u00a0: ${url ? `<a href="${h(url)}" target="_blank" rel="noopener">${typo(qui)}</a>` : typo(qui)}</li>`).join("")}</ul>`);
  const k = L.CHAPITRE[v]; if (k) return chapitre(k); if (CHAPITRES[o]) return sommaire(L.COTES.find((c) => c.id === o)); return etagere();
}
function etagere() {
  return `<section class="page-lecture"><div class="lv-tete"><small>Le livre de Pépite</small><h1>${TITRE}</h1><p>${typo(L.SOUS_TITRE)}</p></div>
  <p class="lv-note">${typo(L.AVANT.corps[2].info.replace("Guide écrit", "Écrit"))}</p>
  <div class="lv-deux">${L.COTES.map((c) => `<button class="lv-cote" data-k="lv-${c.id}" data-a="lecture" data-o="${c.id}">${couverture(c.id)}<b>${c.nom}</b><small>${mesure(c.id)}</small></button>`).join("")}</div>
  <div class="carte rangs"><button class="rang" data-a="lecture" data-v="avant">${pastille("anchor", 1, 40)}<span><b>Avant de commencer</b><small>Ce que le livre ne promet pas</small></span>${ico("chevron-right", 20)}</button><button class="rang" data-a="lecture" data-v="livres">${pastille("book-open", 3, 40)}<span><b>${L.LIVRES.titre}</b><small>Pour aller plus loin</small></span>${ico("chevron-right", 20)}</button><button class="rang" data-a="lecture" data-v="sources">${pastille("search", 4, 40)}<span><b>D’où viennent les chiffres</b><small>Relevés le ${L.RELEVE}</small></span>${ico("chevron-right", 20)}</button>${CONFIG.livreEnFichier ? `<button class="rang" data-a="liseuse">${pastille("tablet", 5, 40)}<span><b>Sur ma liseuse</b><small>Kindle, Kobo, Vivlio, téléphone</small></span>${ico("chevron-right", 20)}</button>` : ""}</div></section>`;
}
function sommaire(c) {
  const lus = E.chemin.livre.lus, A = avance(E.chemin.livre, c.id);
  return `<section class="page-lecture"><div class="lv-tete avec">${couverture(c.id, "petite")}<div><small>${TITRE}</small><h1>${c.nom}</h1><p>${typo(c.dit)}</p></div></div>
  ${A.suite ? bouton(A.n ? "Reprendre" : "Commencer", "lecture", { icone: "book-open", d: { v: A.suite } }) : `<p class="lv-bravo">${ico("check", 18)} <span>Tu as lu ce côté en entier. ${c.id === "frugal" ? "L’autre côté t’attend." : "Belle traversée."}</span></p>`}
  ${c.id === "fire" ? `<p class="lv-note">${typo(PRUDENCE)}</p>` : ""}<div class="carte liste lv-liste">${c.chapitres.map((k, i) => `<button class="lv-l ${lus[k.id] ? "ok" : ""}" data-k="lvc-${k.id}" data-a="lecture" data-v="${k.id}"><i>${lus[k.id] ? ico("check", 18) : i + 1}</i><span><b>${typo(k.titre)}</b><small>${pluriel(minutes(k.corps), "minute")}${lus[k.id] ? ", lu" : ""}</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div></section>`;
}
const lettres = () => `<div class="lv-lettres" role="group" aria-label="Taille du texte"><button class="rond" data-a="livre-taille" data-n="-1" aria-label="Texte plus petit"${taille() === 0 ? ' aria-disabled="true"' : ""}><span class="lv-a1">A</span></button><button class="rond" data-a="livre-taille" data-n="1" aria-label="Texte plus grand"${taille() === TAILLES.length - 1 ? ' aria-disabled="true"' : ""}><span class="lv-a2">A</span></button></div>`;
const papier = (haut, corps, bas = "") => `<section class="page-lecture lv-page" style="--lv:${TAILLES[taille()]}px"><article class="lv-papier"><header>${haut}${lettres()}</header>${corps}</article>${bas}</section>`;
const annexe = (titre, corps) => papier(`<small>${TITRE}</small>`, `<h1>${typo(titre)}</h1>${corps}`, bouton("Retour au livre", "retour", { cl: "creux" }));
function chapitre(k) {
  const L2 = CHAPITRES[k.cote], suite = L.CHAPITRE[L2[k.rang]], n = E.chemin.livre.lus[k.id];
  return papier(`<small>${NOM[k.cote]} · ${k.rang} sur ${L2.length}</small>`, `<h1>${typo(k.titre)}</h1>${mettreEnPage(k.corps, outil)}`,
    `<div class="lv-pied">${suite ? bouton(typo(`Suite : ${suite.titre}`), "livre-suite", { d: { v: k.id } }) : bouton(n ? "Retour au sommaire" : "J’ai fini ce côté", "livre-fini", { icone: "check", d: { v: k.id } })}<button class="lien" data-a="livre-sommaire" data-o="${k.cote}">Sommaire</button></div>`);
}

// --- les petits outils du livre. Les cases se remplissent avec les chiffres du mois quand il y en a, et rien n'est retenu ---
const V = { net: null, heures: 152, frais: null, plus: null, prix: 6000, part: null, mois: null };
const PRUDENCE = "Ce guide raconte des idées. Il ne promet ni une retraite à 40 ans, ni un revenu. La règle des 4 % vient d’études sur le passé des marchés américains : elle peut échouer. Un placement peut perdre de la valeur, parfois tout.";
const somme = (T, f) => T.reduce((t, x) => t + (f(x) || 0), 0);
function duMois() { const m = M(); if (!m?.genere) return null; const recu = somme(m.revenus, (r) => r.montant), sort = somme(m.charges, quitte) + somme(m.depenses, (d) => Math.max(prevuVu(d), depense(d))); return recu > 0 && sort > 0 ? { nom: moisNom(m.cle), recu, sort, part: Math.min(0.75, Math.max(0.05, (recu - sort) / recu)) } : null; }
const heureDite = (n) => (n < 60 ? pluriel(n, "minute") : `${Math.floor(n / 60)} h${n % 60 ? ` ${String(n % 60).padStart(2, "0")}` : ""}`);
const chez = (m, t) => (m ? `<p class="aide">${ico("info", 16)} <span>${t}</span></p>` : "");
const curseur = (i, min, max, pas, v, dit, nom) => `<div class="curseur"><div><span>${nom}</span><b class="sv-val">${dit}</b></div><input type="range" min="${min}" max="${max}" step="${pas}" value="${v}" data-i="${i}" aria-label="${nom}" aria-valuetext="${dit}" style="--p:${((v - min) / (max - min)) * 100}%"></div>`;
const OUTILS = {
  heure() {
    const r = vraieHeure(V), t = r && enMinutes(V.prix, r.vrai);
    return `<h4>Ton vrai salaire de l’heure</h4><div class="lv-cases">${champ("Salaire net par mois", montant("lv-net", V.net, { nom: "Salaire net par mois" }))}${champ("Heures payées par mois", `<input class="saisie" type="number" inputmode="numeric" min="1" max="400" value="${V.heures ?? ""}" data-i="lv-heures" aria-label="Heures payées par mois">`)}${champ("Ce que travailler te coûte", montant("lv-frais", V.frais, { nom: "Ce que travailler te coûte, par mois" }), "Essence, repas, garde, par mois")}${champ("Heures en plus par mois", `<input class="saisie" type="number" inputmode="numeric" min="0" max="400" placeholder="0" value="${V.plus ?? ""}" data-i="lv-plus" aria-label="Heures en plus par mois">`, "Trajets et préparation")}</div>
    ${["net", "frais"].includes(V.faux) ? illisible : r ? `<div class="lv-res"><small>Une heure de ta vie vaut</small><b>${eur(Math.round(r.vrai))}</b>${Math.round(r.papier) !== Math.round(r.vrai) ? `<small>au lieu de ${eur(Math.round(r.papier))} sur le papier</small>` : ""}</div>${champ("Un achat qui te fait hésiter", montant("lv-prix", V.prix, { nom: "Prix de l’achat" }))}${V.faux === "prix" ? illisible : t ? `<p class="lv-dit">Il te coûte <b>${heureDite(t)}</b> de ta vie.</p>` : ""}` : `<p class="doux">Note ton salaire et tes heures, je fais le calcul.</p>`}`;
  },
  duree() {
    const m = duMois(), p = V.part ?? m?.part ?? 0.15, pp = Math.round(p * 100), a = Math.round(annees(pp / 100));
    return `<h4>Et avec ta part à toi ?</h4><p class="lv-prudence">${typo(PRUDENCE)}</p>${curseur("lv-part", 5, 75, 1, pp, pct(pp, { d: 0 }), "Part épargnée du revenu net")}<div class="lv-res"><small>Durée théorique</small><b>${a} ans</b><small>${typo("5 % par an après inflation, sans impôt ni frais, en partant de zéro")}</small></div>${chez(m && V.part === null, `Je suis partie de ton mois ${m ? de(m.nom) : ""} : ce qui rentre, moins tes charges et tes dépenses.`)}`;
  },
  nombre() {
    const m = duMois(), d = V.mois ?? (m ? Math.round(m.sort / 1000) * 1000 : 150000), R = reserves(d);
    return `<h4>Ta zone à toi</h4><p class="lv-prudence">${typo(PRUDENCE)}</p>${champ("Tes dépenses par mois", montant("lv-mois", d, { nom: "Dépenses par mois" }))}${V.faux === "mois" ? illisible : d > 0 ? `<div class="lv-t"><table><thead><tr><th>Retrait par an</th><th>Réserve</th></tr></thead><tbody>${R.map((x) => `<tr><td>${pct(x.part, { d: x.part % 1 ? (x.part * 10) % 1 ? 2 : 1 : 0 })}</td><td>${eur(x.somme, { rond: true })}</td></tr>`).join("")}</tbody></table></div><p class="lv-info">${typo("Un calcul scolaire, avant impôts. Une zone pour se repérer, jamais une promesse.")}</p>` : ""}${chez(m && V.mois === null, `J’ai repris tes charges et tes dépenses ${m ? de(m.nom) : ""}.`)}`;
  },
};
const de = (nom) => (/^[aeiouyâéèê]/i.test(nom) ? `d’${nom}` : `de ${nom}`);
const outil = (nom) => (OUTILS[nom] ? `<div class="lv-outil" data-k="lvo-${nom}">${OUTILS[nom]()}</div>` : "");

// --- la liseuse ---
const S = { sorte: "kindle", etat: "" };
const GUIDES = {
  kindle: ["Kindle", ["Ouvre la page « Send to Kindle » d’Amazon et connecte-toi à ton compte.", "Dépose le fichier. Amazon le convertit tout seul.", "Sur ta Kindle, ouvre ta bibliothèque : le livre arrive en quelques minutes."], ["Ouvrir Send to Kindle", "https://www.amazon.fr/sendtokindle"]],
  kobo: ["Kobo", ["Enregistre le fichier sur un ordinateur.", "Branche ta Kobo avec son câble, et touche « Connecter » sur son écran.", "Copie le fichier dans la liseuse, éjecte-la, débranche. Le livre s’ajoute à ta bibliothèque."], null],
  autre: ["Autre", ["Vivlio, PocketBook, Tolino, Bookeen : branche la liseuse à un ordinateur et copie le fichier dedans, avec les autres livres.", "Téléphone ou tablette : ouvre le fichier avec une appli de lecture, comme Google Play Livres ou Apple Livres."], null],
};
function vueLiseuse() {
  const [, pas, lien] = GUIDES[S.sorte];
  return feuille("Sur ma liseuse", `<div class="lv-pas"><i>1</i><div><b>Enregistre le livre</b><p>Un fichier EPUB, le format des liseuses. Il se fabrique ici, sans rien envoyer.</p>${bouton(S.etat === "encours" ? "Je le fabrique…" : S.etat === "fait" ? "Enregistrer encore" : "Enregistrer le livre", "livre-fichier", { icone: S.etat === "fait" ? "check" : "download", off: S.etat === "encours" })}</div></div><div class="lv-pas"><i>2</i><div><b>Envoie-le sur ta liseuse</b>${segments("livre-sorte", Object.entries(GUIDES).map(([k, g]) => [k, g[0]]), S.sorte, { nom: "Ta liseuse" })}<ol>${pas.map((x) => `<li>${typo(x)}</li>`).join("")}</ol>${lien ? `<a class="btn creux large" href="${lien[1]}" target="_blank" rel="noopener">${ico("external-link", 20)}<span>${lien[0]}</span></a>` : ""}</div></div><p class="aide">${ico("info", 16)} <span>Ce fichier est pour toi. Les petits calculs du livre restent dans Mon Cap.</span></p>`);
}
async function fabriquer() {
  if (S.etat === "encours") return; S.etat = "encours"; rendre();
  try {
    const [{ fabriquer: faireLivre }, image] = await Promise.all([import("../calculs/epub.js"), fetch(new URL("../../img/livre.jpg", import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)]);
    await donner("Loin-sans-ramer-Pepite.epub", faireLivre({ couverture: image && new Uint8Array(image) }), "application/epub+zip"); S.etat = "fait"; dire("Le livre est enregistré");
  } catch { S.etat = ""; dire("Le fichier n’a pas été enregistré.", { ton: "non" }); } rendre();
}

// Un montant illisible efface le résultat d'avant : sinon il a l'air d'être la réponse à ce qu'on vient d'écrire.
const lisible = (k) => (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); V.faux = faux ? k : null; if (!faux) V[k] = v; rendre(); };
const illisible = `<p class="lv-info" role="status">Je ne lis pas ce montant. Écris par exemple 1 500.</p>`;
const entier = (poser, max) => (d, el) => { const n = Math.round(+el.value); poser(el.value.trim() && Number.isFinite(n) && n >= 0 && n <= max ? n : null); rendre(); };
const noter = (id) => { if (L.CHAPITRE[id] && !E.chemin.livre.lus[id]) maj(() => { E.chemin = { ...E.chemin, livre: lu(E.chemin.livre, id, auj()) }; }); };
const page = (p) => { nav.p = p; rendre(); globalThis.scrollTo?.({ top: 0, behavior: "instant" }); };
agir({
  lecture: (d) => { fermer("livre-magie"); aller("lecture", { ...(d?.o ? { o: d.o } : {}), ...(d?.v ? { v: d.v } : {}) }); },
  "livre-ouvrir": () => { fermer("livre-magie"); aller("lecture"); },
  "livre-encore": () => { rate = false; rendre(); },
  "livre-taille": (d) => { const t = Math.min(TAILLES.length - 1, Math.max(0, taille() + +d.n)); if (t === taille()) return; maj(() => { E.reglages.lecture = t; }); vibrer(6); },
  // La suite remplace la page : le bouton Retour ramène au sommaire, pas à chaque chapitre.
  "livre-suite": (d) => { const k = L?.CHAPITRE[d.v]; if (!k) return; noter(k.id); vibrer(8); page({ v: CHAPITRES[k.cote][k.rang] }); },
  "livre-fini": (d, el) => { const k = L?.CHAPITRE[d.v]; if (!k) return; const neuf = !E.chemin.livre.lus[k.id]; noter(k.id); if (neuf && !avance(E.chemin.livre, k.cote).suite) { vibrer([15, 30, 40]); pluie(36, el); } page({ o: k.cote }); },
  "livre-sommaire": (d) => page({ o: d.o }),
  liseuse: () => { S.etat = ""; ouvrir("liseuse", vueLiseuse); }, "livre-sorte": (d) => { S.sorte = d.o; rendre(); }, "livre-fichier": fabriquer,
  "lv-net": lisible("net"), "lv-frais": lisible("frais"), "lv-prix": lisible("prix"), "lv-mois": lisible("mois"),
  "lv-heures": entier((n) => { V.heures = n; }, 744), "lv-plus": entier((n) => { V.plus = n; }, 744), "lv-part": (d, el) => { V.part = +el.value / 100; rendre(); },
});
