import { ailleurs } from "./services/ailleurs.js";
import { E, abonner, auChangement, enDemo, parcours, premium, moisNom } from "./etat.js";
import * as IA from "./services/ia.js";
import { h, ico, bouton, poser, premier, nombres, nav, brancher, rendre, faire, connue, bulleVue, nonVue, fermer, lire, saisie, dire, taire, entrer, saisir, bloquee, MAL_LU, traverse, apres, arriere, echapper, saisieEnCours, secouer, tardif } from "./ui.js";
import { rebond, recentrer } from "./gestes.js"; import { fHaut } from "./ecrans/fraicheur.js";
import { brancherTirer } from "./tirer.js";
import { pepite } from "./pepite.js";
import { accueil } from "./ecrans/accueil.js";
import { intro, choix } from "./ecrans/intro.js";
import { mois } from "./ecrans/mois.js";
import { etape } from "./ecrans/etapes.js";
import { placer } from "./ecrans/placer.js";
import { apprendre } from "./ecrans/apprendre.js";
import { plan } from "./ecrans/plan.js"; import "./ecrans/dca-pf.js"; import "./ecrans/dca-gel.js";
import { pageTardive, boutonScan } from "./ecrans/tard.js";
import { patrimoine, ajouter, actualiser } from "./ecrans/patrimoine.js";
import { actif } from "./ecrans/actif.js";
import { portefeuille } from "./ecrans/portefeuille.js";
import { fiscal, compteurCrypto } from "./ecrans/fiscal.js";
import { pageBouclier } from "./ecrans/bouclier.js";
import { abonnement, joursRestants } from "./ecrans/abonnement.js";
import { passage } from "./ecrans/niveaux.js";
import { paraitre } from "./ecrans/lecture.js";
import { CONFIG } from "./config.js";
import { importer, importPermis } from "./ecrans/importer.js";
import { aide } from "./ecrans/aide.js";
import { plus } from "./ecrans/plus.js";
import { proteger } from "./ecrans/connexion.js";
import { charger, chargerTard } from "./services/moteur.js";
import { barreDuBas } from "./ecrans/pepite-accueil.js"; import { sansIA } from "./sans-ia.js"; import "./ecrans/bascule.js";
import { baguette, boutonBaguette } from "./ecrans/baguette.js";
import { frais } from "./ecrans/frais.js";
import { bilanPage } from "./ecrans/bilan.js";
import { programmer } from "./services/rappels.js";
import * as Dictee from "./services/dictee.js";
import * as Oeil from "./services/oeil.js";
import { accord, aDemander } from "./ecrans/accord.js";
import { ouvert } from "./ecrans/verrou.js";
import { grand, lateral, surveiller } from "./grand.js";
import { quandOuvert } from "./services/coffre.js"; import { reprendre, suivre } from "./services/reprise.js";
import { greffon } from "./services/natif.js";
import { PAGES_PLUS } from "./ecrans/pages-plus.js";
import { menage } from "./services/fichiers.js";
import { surPartage } from "./services/partage.js";
let outilVu = null, barresPosees = "DEFAULT", themePose = false; // sur « Auto », on ne touche jamais au thème choisi par le téléphone ou la page hôte

// L'espace d'échange est fermé : son écran ne se charge que s'il rouvre.
let salon = () => ""; if (CONFIG.communaute) import("./ecrans/communaute.js").then((m) => { salon = m.communaute; rendre(); });
const PAGES = {
  accueil: { vue: accueil, nu: true }, intro: { vue: intro, nu: true }, accord: { vue: accord, nu: true }, choix: { vue: choix, nu: true }, mois: { vue: mois, onglet: 1 }, bilan: { vue: bilanPage, onglet: 1 }, baguette: { vue: baguette, titre: () => "Baguette" }, scan: { vue: pageTardive("scan"), titre: () => "Scan" }, etape: { vue: etape, titre: () => { const x = moisNom(E.courant); return x[0].toUpperCase() + x.slice(1); } }, placer: { vue: placer, onglet: 1, niveau: 1 }, apprendre: { vue: apprendre, onglet: 1, titre: () => (nav.pile.length ? "Apprendre" : "") },
  plan: { vue: plan, niveau: 2, titre: () => "Mon DCA" }, dca: { vue: plan, onglet: 1, niveau: 2, titre: () => (nav.pile.length ? "Mon DCA" : "") }, frais: { vue: frais, onglet: 1, niveau: 2, titre: () => (nav.pile.length ? "Mes frais" : "") }, patrimoine: { vue: patrimoine, onglet: 1, niveau: 2 }, ajouter: { vue: ajouter, niveau: 2, titre: () => "Patrimoine" }, actualiser: { vue: actualiser, niveau: 2, titre: () => "Patrimoine" },
  actif: { vue: actif, niveau: 2, titre: () => "Ma ligne" }, portefeuille: { vue: portefeuille, niveau: 2, titre: () => "Portefeuille" }, fiscal: { vue: fiscal, niveau: 2, titre: () => "Patrimoine" }, "compteur-crypto": { vue: compteurCrypto, niveau: 2, titre: () => "Patrimoine" }, bouclier: { vue: pageBouclier, niveau: 2, titre: () => "Patrimoine" }, recherche: { vue: pageTardive("recherche"), titre: () => (nav.p.v === "ajout" ? "Ajouter" : "Rechercher") },
  simuler: { vue: pageTardive("simuler"), onglet: 1, niveau: 2, titre: () => (nav.pile.length ? "Simuler" : "") }, abonnement: { vue: abonnement, titre: () => "Abonnement" }, importer: { vue: importer, payant: () => !importPermis(), titre: () => "Import" }, communaute: { vue: () => salon(), onglet: 1, titre: () => (nav.p.g || nav.p.s ? "Le salon" : "") }, aide: { vue: aide, titre: () => "Aide" }, plus: { vue: plus, onglet: 1 }, proteger: { vue: proteger, titre: () => "Protéger" }, ...PAGES_PLUS,
};
const ONGLETS = { mois: ["calendar-days", "Mois"], bilan: ["scale", "Bilan"], apprendre: ["graduation-cap", "Apprendre"], placer: ["sprout", "Placer"], patrimoine: ["gem", "Patrimoine"], dca: ["repeat", "DCA"], frais: ["badge-percent", "Frais"], simuler: ["chart-line", "Simuler"], communaute: ["messages-square", "Salon"], plus: ["menu", "Plus"] };
const PAR_PARCOURS = { budget: ["mois", "apprendre", "bilan", "communaute", "plus"], epargne: ["mois", "apprendre", "bilan", "placer", "communaute", "plus"], patrimoine: ["mois", "patrimoine", "dca", "bilan", "simuler", "communaute", "plus"] };
if (!CONFIG.communaute) for (const k in PAR_PARCOURS) PAR_PARCOURS[k] = PAR_PARCOURS[k].filter((x) => x !== "communaute");
const NIVEAU = { budget: 0, epargne: 1, patrimoine: 2 };
// Le nom de la page dans le bandeau, avec sa petite ligne dessous.
const leDate = () => premier(new Date().toLocaleDateString("fr-FR", { weekday: innerWidth < 430 ? "short" : "long", day: "numeric", month: innerWidth < 430 ? "short" : "long" }));
const TITRES = { mois: ["Mon mois", leDate], bilan: ["Mon bilan", leDate], apprendre: ["Apprendre", () => (innerWidth < 430 ? "1 min par jour" : "Une minute par jour")], patrimoine: ["Mon patrimoine", leDate], dca: ["Mon DCA", leDate], frais: ["Mes frais", leDate], simuler: ["Simuler", () => "C’est pour essayer"] };

// Ces pages ont leur propre baguette et leur propre scan, même quand on y arrive par une autre.
const A_ELLES = ["dca", "frais"];
// Le cadran du bandeau résume la fraîcheur de tout le site ; il se touche avec le titre.
function marque() {
  const t = TITRES[nav.page], f = E.parcours && t ? fHaut() : null, dedans = `<img src="img/logo.svg" alt="" width="36" height="36"><span><b>${t?.[0] || "Mon Cap"}</b>${t ? `<small>${f ? f.cadran : ""}${t[1]()}</small>` : ""}</span>`;
  return f ? `<button class="marque" data-a="fraicheur" aria-label="${h(t[0])}. ${f.dit}. Voir le détail">${dedans}</button>` : `<span class="marque">${dedans}</span>`;
}
function tete(p, onglets) {
  const sous = nav.pile.length > 0 || (p.titre && p.titre());
  return `<header class="haut">${sous ? `<button class="rond nu" data-a="${p.retour?.() || "retour"}" aria-label="Retour">${ico("arrow-left", 22)}</button><b class="h-titre">${h(p.titre?.() || "")}</b>` : marque()}<span class="h-droite">${E.parcours && (onglets || lateral() || A_ELLES.includes(nav.page)) && !["baguette", "scan"].includes(nav.page) ? [boutonScan, boutonBaguette].map((f) => f(A_ELLES.includes(nav.page) ? nav.page : nav.pile[0]?.page || nav.page)).join("") : ""}${E.parcours && nav.page !== "recherche" ? `<button class="rond nu" data-a="chercher" aria-label="Rechercher">${ico("search", 21)}<i class="h-mot" aria-hidden="true">Loupe</i></button>` : ""}<button class="rond nu" data-a="discret" aria-label="${E.reglages.discret ? "Afficher mes montants" : "Cacher mes montants"}" aria-pressed="${E.reglages.discret}">${ico(E.reglages.discret ? "eye-off" : "eye", 21)}<i class="h-mot" aria-hidden="true">${E.reglages.discret ? "Montrer" : "Cacher"}</i></button>${onglets || sansIA() || !IA.accordee() ? "" : `<button class="appel" data-a="pepite" aria-label="Demander à Pépite">${pepite({ t: 42 })}</button>`}</span></header>`;
}
// Un onglet sans grand titre visible en a un pour le lecteur d'écran.
const titrer = (vue, onglets) => (onglets && !vue.includes("<h1") ? `<h1 class="lecteur" data-k="titre-lu">${h(ONGLETS[nav.page]?.[1] || "Mon Cap")}</h1>${vue}` : vue);
// L'année payée d'avance ne se renouvelle pas : on le dit un mois avant, une fois vu on n'insiste plus.
const finAnnee = () => { const n = joursRestants(); return n === null || n > (E.abo.base === "offert" ? 7 : 31) || E.vus.finAnnee === E.abo.expire ? "" : `<div class="demo-bande fin-annee"><span>${ico("calendar-days", 16)} ${E.abo.base === "offert" ? `Tes 2 mois offerts s’arrêtent ${n > 1 ? `dans ${n} jours` : "bientôt"}` : n > 1 ? `Ton abonnement s’arrête dans ${n} jours` : "Ton abonnement s’arrête bientôt"}</span><button data-a="abo-fin-vue">Voir</button></div>`; };
let avant = null;
// Si un écran casse, on le dit et on laisse une sortie : jamais de page blanche.
function rendu() {
  if (!ouvert()) return; // verrouillée, l'appli ne dessine rien et Pépite se tait
  try { peindre(); passage(nav.page); paraitre(); suivre(); } catch (e) {
    console.error(e); nav.feuilles.length = 0; document.getElementById("feuilles").replaceChildren(); document.body.classList.remove("bloque", "avec-onglets", "avec-cote"); avant = "";
    document.getElementById("app").innerHTML = `<main class="page-panne"><img src="img/logo.svg" alt="" width="72" height="72"><h1>Cet écran n’a pas voulu s’ouvrir</h1><p class="doux">Tes chiffres sont toujours là. Reviens à l’accueil ; si ça recommence, fais une sauvegarde et écris-nous.</p>${bouton("Revenir à l’accueil", "aller", { d: { v: "mois", racine: 1 } })}${bouton("Sauvegarder mes données", "sauver", { cl: "creux" })}${bouton("Nous écrire", "contact", { cl: "creux" })}</main>`;
  }
}
// Sans parcours choisi : la page d'accueil du site, ou la visite là où elle s'était arrêtée.
const debut = () => (E.intro ? "choix" : E.vus.visite ? "intro" : "accueil");
function peindre() {
  const titre = document.activeElement?.matches?.("#app h1"); // le salon se redessine quand ses sujets arrivent : le curseur ne doit pas tomber de son titre
  let p = PAGES[nav.page] || PAGES_PLUS[nav.page] || PAGES.mois; const pc = parcours();
  if (aDemander()) p = PAGES.accord;
  else if (!E.parcours && !["accueil", "intro", "choix", "abonnement"].includes(nav.page)) { nav.page = debut(); nav.pile = []; p = PAGES[nav.page]; }
  else if (E.parcours && (p.niveau || 0) > NIVEAU[pc]) { nav.page = p.niveau === 2 && pc === "epargne" && !premium() ? "abonnement" : "mois"; nav.p = {}; p = PAGES[nav.page]; }
  else if (E.parcours && p.payant?.()) { nav.page = "abonnement"; nav.p = {}; p = PAGES.abonnement; }
  if (p === PAGES.communaute && !CONFIG.communaute) { nav.page = "mois"; nav.p = {}; nav.pile = []; p = PAGES.mois; }
  const r = document.documentElement; const t = { clair: "light", sombre: "dark" }[E.reglages.theme]; if (t) { r.dataset.theme = t; themePose = true; } else if (themePose) { delete r.dataset.theme; themePose = false; }
  if (E.reglages.taille) r.dataset.taille = E.reglages.taille; else if (r.dataset?.taille) delete r.dataset.taille;
  const cle = p === PAGES.accord ? "accord" : `${nav.page}:${JSON.stringify(nav.p.v ?? "")}${nav.p.g ?? ""}${nav.p.s ?? ""}${nav.p.o ?? ""}`, onglets = !p.nu && E.parcours && nav.pile.length === 0 && p.onglet && !p.titre?.(), L = PAR_PARCOURS[pc] || [];
  const ouvertes = nav.feuilles.filter((f) => !f.sort).length, bord = !p.nu && !!E.parcours && lateral(); // sur le côté, la barre reste aussi sur les pages de détail
  poser(document.getElementById("app"), `${enDemo() ? `<div class="demo-bande"><span>${ico("play", 16)} ${E.vus.chasse ? "Chasse au trésor" : "Démo, chiffres inventés"}</span>${E.vus.chasse ? '<button data-a="chasse-suite">Répondre</button>' : ""}<button data-a="demo-quitter">Quitter</button></div>` : onglets ? ailleurs.bande?.() || finAnnee() : ""}${p.nu ? "" : tete(p, onglets)}${onglets && !enDemo() ? ailleurs.temoin?.() || "" : ""}<main class="${nav.sens}" data-k="${h(cle)}">${titrer(p.vue(), onglets)}</main>${onglets || bord ? barreDuBas(bord ? L.flatMap((x) => (x === "dca" ? [x, "frais"] : [x])) : L, (nav.pile[0]?.page || nav.page) === "frais" && !bord ? "dca" : nav.pile[0]?.page || nav.page, ONGLETS, bord) : ""}`);
  // Ce que montrait une feuille n'existe plus (ligne retirée, retour en arrière) : elle se ferme, sans passer par une feuille blanche.
  const dit = (f) => { const v = f.vue(); if (v) return (f.vu = v); if (!f.sort) setTimeout(() => f.sort || fermer(f.cle)); return f.vu || ""; };
  const non = nonVue(); let dansPied = false; const enPied = (f, t) => (non && !f.sort && f === nav.feuilles.filter((x) => !x.sort).at(-1) && t.includes('<div class="f-pied">') ? ((dansPied = true), t.replace('<div class="f-pied">', `<div class="f-pied">${non}`)) : t);
  poser(document.getElementById("feuilles"), nav.feuilles.map((f, i) => `<div class="voile ${f.sort ? "sort" : ""}" data-k="${f.cle}" ${i < nav.feuilles.length - 1 && !f.sort && nav.feuilles.slice(i + 1).some((x) => !x.sort) ? "inert" : ""}><button class="rideau" data-a="fermer" tabindex="-1" aria-label="Fermer"></button><section class="feuille ${f.petite ? "petite" : ""} ${f.chat ? "grande" : ""}" role="dialog" aria-modal="true" aria-labelledby="t-${f.cle}"><i class="poignee"></i>${enPied(f, dit(f).replace("<h2", `<h2 id="t-${f.cle}" tabindex="-1"`))}</section></div>`).join(""));
  // Le bandeau est toujours sombre : l'heure et la batterie s'écrivent en clair dessus. Sans bandeau, elles suivent le thème.
  const nuit = t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches, plein = nav.feuilles.some((f) => f.chat && !f.sort), barres = `${nuit || (!p.nu && !plein) ? "DARK" : "LIGHT"} ${nuit ? "DARK" : "LIGHT"}`;
  if (barres !== barresPosees) { barresPosees = barres; const S = greffon("SystemBars"), [haut, bas] = barres.split(" "); for (const x of [{ style: bas, bar: "NavigationBar" }, { style: haut, bar: "StatusBar" }]) S?.setStyle?.(x)?.catch?.(() => {}); }
  poser(document.getElementById("bulles"), bulleVue(dansPied));
  document.body.classList.toggle("bloque", ouvertes > 0); document.body.classList.toggle("avec-onglets", !!onglets); document.body.classList.toggle("avec-cote", bord);
  nombres(document.body); apres();
  if (nav.page === "simuler" && outilVu !== nav.p.o) { const x = document.querySelector(".page-outil .puces .on"), L = x?.parentElement; if (L) L.scrollLeft = x.offsetLeft - (L.clientWidth - x.offsetWidth) / 2; if (x) outilVu = nav.p.o; } else if (nav.page !== "simuler") outilVu = false;
  const foc = document.querySelector("[data-focus]"); if (foc) { foc.removeAttribute("data-focus"); if (!foc._vu) { foc._vu = true; setTimeout(() => { const la = document.activeElement; if (!(la?.matches("input,textarea,select") && foc.closest(".feuille")?.contains(la))) foc.focus({ preventScroll: false }); }, 220); } }
  // Nouvel écran : le titre de la page le dit, et le curseur du lecteur d'écran s'y pose. La visite change de page sans changer d'adresse.
  const h1 = document.querySelector("#app h1"), ecran = cle + (p.nu || nav.page === "etape" ? h1?.textContent : "");
  if (ecran !== avant) { const premier = avant === null; avant = ecran; document.title = `${h1?.textContent || p.titre?.() || ONGLETS[nav.page]?.[1] || "Bienvenue"} · Mon Cap`; if (!premier && !ouvertes && !foc) recentrer({ force: true }); } else if (titre && !ouvertes) recentrer();
}
brancher(rendu); brancherTirer(); abonner(rendre); nav.fonds = new Set(Object.keys(PAGES).filter((k) => PAGES[k].onglet)); auChangement(() => { nav.avant = []; taire(); }); surveiller(rendre);

// Pépite et sa conversation arrivent juste après l'écran : un geste fait avant les attend, puis se rejoue une fois.
tardif.geste = (nom, d, el, ev) => {
  const T = setTimeout(() => dire("J’arrive…"), 500), rejouer = () => { clearTimeout(T); if (connue(nom)) faire(nom, d, el, ev); else console.warn("action inconnue", nom); };
  Promise.all([charger(), chargerTard()]).then(rejouer, () => { clearTimeout(T); dire("Je n’arrive pas à me charger. Vérifie ta connexion, puis touche encore.", { ton: "non" }); });
};

// --- un seul point d'écoute pour toute l'appli --------------------------------------------
document.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-a]"); if (!el || el.disabled) return;
  if (el.tagName !== "A") ev.preventDefault();
  if (ev.isTrusted && (traverse(el) || rebond(el, ev))) return ev.preventDefault();
  if (el.classList.contains("rideau") && saisieEnCours()) return garder(el.closest(".voile"));
  if (bloquee(el)) return;
  faire(el.dataset.a, { ...el.dataset }, el, ev);
});
document.addEventListener("input", (ev) => { const el = ev.target.closest("[data-i]"); if (el && connue(el.dataset.i)) { if (el.type === "range") el.style.setProperty("--p", `${((el.value - el.min) / (el.max - el.min || 1)) * 100}%`); if (saisir(el, ev)) faire(el.dataset.i, { ...el.dataset }, el, ev); } });
document.addEventListener("change", (ev) => { const el = ev.target.closest("[data-c]"); if (el) faire(el.dataset.c, { ...el.dataset }, el, ev); });
document.addEventListener("submit", (ev) => { ev.preventDefault(); const el = ev.target.closest("[data-s]"); if (el) faire(el.dataset.s, { ...el.dataset }, el, ev); });
// En quittant un montant, on le remet au propre ; Entrée passe au champ vide suivant.
document.addEventListener("focusout", (ev) => { const el = ev.target; if (el.dataset?.euro === undefined) return; const fin = +el.dataset.euro || 0, v = lire(el.value, fin); if (Number.isNaN(v)) { if (/[^•]/.test(el.value)) dire(/^[\d\s.,€-]{10,}$/.test(el.value) && !/[.,]\D*[.,]/.test(el.value) ? "Ce montant est trop grand, je n’ai rien noté." : MAL_LU, { ton: "non" }); setTimeout(rendre, 0); } else if (v !== null) el.value = saisie(el.dataset.pos === undefined ? v : Math.abs(v), fin); });
document.addEventListener("focusin", (ev) => { entrer(ev.target); if (ev.target.dataset?.euro === undefined) return; const el = ev.target, v = el.value; el.select?.(); setTimeout(() => { if (el === document.activeElement && el.value === v) el.select?.(); }, 0); }); // tout de suite, puis après le toucher, sauf si l’on écrit déjà
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") return void echapper();
  if (ev.key !== "Enter" || ev.target.tagName !== "INPUT" || ev.target.form) return;
  const pose = ev.target.closest("[data-entree]"); if (pose) { ev.preventDefault(); const T = [...pose.querySelectorAll("input")], x = T[T.indexOf(ev.target) + 1]; return void (x ? x.focus() : pose.querySelector(".btn")?.click()); } // un petit formulaire dans une feuille : Entrée ajoute, sans fermer
  const zone = ev.target.closest(".feuille") || document.getElementById("app"), L = [...zone.querySelectorAll("input[data-euro]")], table = ev.target.closest(".dca-tab"), s = L.slice(L.indexOf(ev.target) + 1).find((x) => (table ? table.contains(x) : !x.value)); ev.preventDefault(); // dans le DCA, Entrée passe au support suivant
  if (s) s.focus(); else { ev.target.blur(); if (ev.target.closest(".feuille")) zone.querySelector(".f-pied .btn")?.click(); }
});
const garder = (f) => { secouer(f.querySelector(".feuille") || f); dire("Je garde ce que tu as écrit. Pour fermer sans enregistrer, touche la croix."); };
// Glisser une feuille vers le bas pour la fermer.
let prise = null;
document.addEventListener("pointerdown", (ev) => { const t = ev.target.closest(".poignee, .f-tete, .chat-tete"); if (!t || grand() || ev.target.closest("button")) return; prise = { y: ev.clientY, f: t.closest(".feuille"), d: 0 }; });
document.addEventListener("pointermove", (ev) => { if (!prise) return; prise.d = Math.max(0, ev.clientY - prise.y); prise.f.style.transform = `translateY(${prise.d}px)`; prise.f.style.transition = "none"; });
for (const n of ["pointerup", "pointercancel"]) document.addEventListener(n, () => { if (!prise) return; const { f, d } = prise; prise = null; f.style.transition = ""; f.style.transform = ""; if (d > 90) { if (saisieEnCours()) garder(f); else fermer(); } });
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", rendre);

const auDebut = () => Object.assign(nav, { page: E.parcours ? "mois" : debut(), p: {}, pile: [], sens: "fond" });
quandOuvert(() => { if (!reprendre((p) => PAGES[p] || PAGES_PLUS[p])) return auDebut(); setTimeout(() => { if (document.querySelector(".page-panne")) { auDebut(); rendu(); } }, 30); }); // données chiffrées : on attend le mot de passe pour savoir où aller
rendu();
document.documentElement.setAttribute("data-pret", "");
const App = globalThis.Capacitor?.Plugins?.App;
// Le lecteur d’images arrive au calme : ensuite, il marche même sans internet.
quandOuvert(() => setTimeout(() => { if (E.parcours && !enDemo() && !navigator.connection?.saveData) Oeil.preparer(); }, 8000));
// En économie de données, elle attend qu'on la demande.
if (!navigator.connection?.saveData) quandOuvert(() => setTimeout(() => charger().then(chargerTard).then(() => sansIA() ? null : import("./services/reveil.js").then((m) => m.reveil())).catch(() => {}), 1200)); Dictee.preparer().then((oui) => oui && rendre()); quandOuvert(() => programmer().catch(() => {})); menage().catch(() => {});
surPartage((x) => quandOuvert(() => { if (x.souci) dire(x.souci === "gros" ? "C’est trop gros pour moi (8 Mo au plus)." : "Je n’ai pas pu ouvrir ce que tu m’envoies.", { ton: "non" }); else if (x.fichier) faire("imp-recu", x); else dire("Envoie-moi plutôt un fichier : un relevé en CSV, PDF ou OFX.", { ton: "non" }); })); // partagé depuis une autre appli
App?.addListener?.("backButton", () => { if (!arriere()) App.minimizeApp?.(); });
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !globalThis.Capacitor?.isNativePlatform?.() && !/claude/.test(location.hostname)) navigator.serviceWorker.register("sw.js").catch(() => {});
navigator.storage?.persist?.().catch?.(() => {});
