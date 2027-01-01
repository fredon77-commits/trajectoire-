// « Mes récompenses » : un seul chemin, sur une seule page. Trois clés ouvrent le coffre : apprendre (les paliers), découvrir (les quêtes), revenir (les jours). Les badges restent. Tout est facultatif.
import { E, auj, enDemo, parcours, premium } from "../etat.js";
import { CLES, GRADES } from "../contenu/niveaux.js";
import { rang, aFaire, cadeau } from "../calculs/niveaux.js"; import { suivante } from "../calculs/chemin.js";
import { ico, bouton, inter, pastille, pluriel, dateCourte, dateLongue } from "../ui.js";
import { cols } from "../grand.js";
import { vente } from "../services/achats.js";
import { niveauxVus, propose, offre, badgeOr, coffre, rangCle, boutonCadeau, carteGrade, aChoisir, carteQuetes, ESSAI_DIT, PLI } from "./niveaux.js";
import { medailles, moi } from "./plus.js";
import { ailleurs } from "../services/ailleurs.js";
import { selon } from "../sans-ia.js";

const long = (t) => dateLongue(auj(new Date(t))), gagnees = (C) => C.cles.filter((k) => k.fait).length, eus = (L) => L.filter((x) => x[3]).length;
const sur3 = (n) => `${pluriel(n, "clé")} sur ${CLES.length}`, badges = (L) => `${pluriel(eus(L), "badge")} sur ${L.length}`;

// --- le haut de la page : où en est la personne, en un coup d'œil ---
function hautOr(R) {
  const sorte = E.chemin.cadeau.sorte, le = long(E.chemin.cadeau.le), fin = long(R.fin);
  const dit = R.etat === "fini" ? `Ils se sont terminés le ${fin}. Tes chiffres sont gardés, et le badge reste à toi.` : R.etat === "avant" ? `Ils commencent le ${long(R.debut)}, ${sorte === "annee" ? "à la suite de ton année" : "à la suite de ton mois payé"}.` : `Encore ${pluriel(R.jours, "jour")}. ${sorte === "mois" ? `Prix normal à partir du ${fin}.` : `Ils s’arrêtent tout seuls le ${fin}. Rien n’est prélevé.`}`;
  return `<div class="rc-or">${badgeOr(R)}<div><small>Badge gagné le ${le}</small><h2>2 mois offerts</h2><p>${dit}</p></div></div>${R.etat !== "fini" && parcours() !== "patrimoine" && premium() ? bouton("Ouvrir le parcours Patrimoine", "cadeau-ouvrir", { icone: "gem", cl: "clair" }) : ""}`;
}
const pastilles = (C) => `<div class="rc-cles" role="img" aria-label="${sur3(gagnees(C))}">${C.cles.map((k) => `<i class="${k.fait ? "ok" : ""}">${ico("key-round", 20)}</i>`).join("")}<b>${sur3(gagnees(C))}</b></div>`;
const hautCoffre = (C) => `<div class="rc-coffre">${coffre(C.libre)}<div><h2>${C.libre ? "Ton coffre s’ouvre" : selon("Le coffre de Pépite", "Le coffre du bord")}</h2><p>${C.libre ? `Tes trois clés sont là. Dedans : ${premium() ? "2 mois de plus, ajoutés à ton abonnement" : "2 mois du parcours Patrimoine offerts"}.` : `${CLES.length === 3 ? "Trois" : CLES.length} clés l’ouvrent. Dedans : ${premium() ? "2 mois de plus, ajoutés à ton abonnement" : "2 mois du parcours Patrimoine offerts, sans carte bancaire et sans rien acheter"}.`}</p></div></div>${pastilles(C)}`;
const hautBadges = (L) => `<div class="rc-coffre"><span class="rc-coupe">${ico("trophy", 40)}</span><div><h2>${badges(L)}</h2><p>Tu les gagnes en utilisant le site, à ton rythme.</p></div></div>${parcours() === "budget" ? `<button class="lien rc-ensuite" data-a="rc-chemin">Ensuite : des grades${vente() ? ", trois clés et 2 mois offerts" : ""}. Voir le chemin</button>` : ""}`;

// --- le prochain pas : une seule chose à faire, celle qui avance le plus aujourd'hui ---
function prochain(C) {
  const e = moi(), [savoir, curiosite] = C.cles, p = rang(e).palier, lu = Object.values(E.chemin.lues).includes(auj()), l = savoir.fait ? null : suivante(e), q = curiosite.fait ? null : aFaire(e, 1)[0], pas = !savoir.fait && p.n === p.lecons.length && !p.pas.fait;
  const [t, dit, b] = l && (!lu || !(q || pas)) ? [l.titre, "Une leçon d’une minute. Réponds juste, et elle compte pour ton palier.", bouton("Faire la leçon", "lecon", { d: { v: l.id }, icone: "book-open" })]
    : pas ? [`Ton pas de « ${p.nom} »`, "Tes cinq leçons sont réussies. Il reste une chose à faire dans la vraie vie.", bouton("Voir ce pas", "aller", { d: { v: "apprendre", racine: parcours() !== "patrimoine" ? 1 : null }, icone: "target" })]
      : q ? [q.nom, `${q.dit} Cette quête compte pour la clé de la curiosité.`, bouton("C’est parti", "quete", { d: { v: q.id }, icone: q.icone })]
        : ["C’est tout pour aujourd’hui", "Reviens demain, la suite t’attend. Rien ne presse.", ""];
  return `<section class="carte ap-jour" data-k="rc-pas"><small>Pour ta prochaine clé</small><h2>${t}</h2><p>${dit}</p>${b}</section>`;
}
const lesCles = (C) => `<div class="titre-bloc"><h2>Les trois clés</h2></div><section class="carte nv-cadeau rc-liste" data-k="cadeau"><div class="nv-cles">${C.cles.map(rangCle).join("")}</div>${ESSAI_DIT}</section>`;
const ouvrirCoffre = () => `<section class="carte nv-cadeau pret" data-k="cadeau"><div>${boutonCadeau()}${ESSAI_DIT}</div></section>`;

// --- dans « Mon budget » : tout le chemin, dit clairement, sans le faire commencer ici ---
const JOUR = /^\d{4}-/;
function leChemin(L) {
  const P = [["trophy", "Des badges", `Tu es ici : ${eus(L)} sur ${L.length}.`], ["ship-wheel", "Un grade à chaque palier", `De ${GRADES[0].nom} à ${GRADES.at(-1).nom}. Tu montes en apprenant.`], ...(vente() ? [["key-round", "Trois clés", `${CLES[0].dit}, réussis ${CLES[1].sur} quêtes, viens ${CLES[2].sur} jours.`], ["gift", "Un coffre à ouvrir", "Dedans : 2 mois du parcours Patrimoine offerts, sans carte bancaire et sans rien acheter."]] : [])];
  return `<section class="rc-chemin" data-k="rc-suite"><h2>${vente() ? "Le chemin vers 2 mois offerts" : "Le chemin, étape par étape"}</h2>
  <ol class="rc-suite">${P.map(([i, t, d], n) => `<li class="${n ? "" : "ici"}"><i>${ico(i, 20)}</i><span><b>${t}</b><small>${d}</small></span></li>`).join("")}</ol><p class="doux">À partir des grades, il faut le deuxième parcours. Il est gratuit lui aussi.${E.reglages.niveaux === false ? "" : " Tes paliers et tes jours de visite comptent déjà."}</p>${bouton("Voir les parcours", "aller", { d: { v: "choix" }, cl: "creux", icone: "signpost" })}${vente() ? ESSAI_DIT : ""}</section>`;
}
const mesBadges = (L) => `<section data-k="rc-badges"><div class="titre-bloc"><h2>Mes badges</h2><span>${eus(L)} sur ${L.length}</span></div>${grille(L)}</section>`;
const grille = (L) => `<div class="m-grille">${L.map(([i, t, s, ok, R]) => `<div class="${ok ? "on" : ""}">${R ? badgeOr(R, true) : `<i>${ico(i, 30)}</i>`}<b>${t}</b><small>${ok && !R && JOUR.test(E.chemin.badges?.[i]) && !enDemo() ? `Gagné le ${dateCourte(E.chemin.badges[i])}` : s}</small></div>`).join("")}</div>`;
// Tant que le coffre est le but, une seule chose compte : les trois clés. Le grade, les quêtes et les badges restent là, repliés, à un toucher.
const pli = (k, ic, t, dit, corps) => `<details class="rc-pli" data-k="rc-${k}"${PLI[k] ? " open" : ""}><summary>${pastille(ic, 5, 44)}<span><b>${t}</b><small>${dit}</small></span>${ico("chevron-down", 20)}</summary><div>${corps}</div></details>`;
function replies(L) {
  const N = rang(moi()), vue = `<section class="carte rc-plis" data-k="rc-plis">${pli("niveau", N.grade.icone, "Mon grade et mes quêtes", N.grade.nom, carteGrade() + carteQuetes())}${pli("badges", "trophy", "Mes badges", `${eus(L)} sur ${L.length}`, grille(L))}</section>`;
  PLI.niveau = PLI.badges = false; return vue; // déplié une fois sur demande, ensuite c'est la personne qui décide
}

// Une seule échelle partout, le niveau et le palier en cours. Le grade, lui, est déjà gagné : il se lit dans sa carte.
const motNiveau = (N) => (N.tout ? `Les ${N.sur} paliers franchis` : `Niveau ${N.niveau.nom}, palier ${N.n} sur ${N.sur}`);
/** La page. */
export function recompenses() {
  const R = offre(), jeu = niveauxVus(), jeuCoffre = jeu && propose() && !R, C = cadeau(moi()), { L } = medailles(), budget = parcours() === "budget";
  const gauche = `${jeuCoffre ? (C.libre ? ouvrirCoffre() : prochain(C) + lesCles(C)) : ""}${budget && !R ? leChemin(L) : ""}`, droite = jeuCoffre ? replies(L) : `${jeu ? `<div class="titre-bloc"><h2>Mon grade</h2></div>${carteGrade()}${carteQuetes()}` : ""}${mesBadges(L)}`;
  return `<section class="page-recompenses"><div class="bande rc-haut"><h1>Mes récompenses</h1>${jeu ? `<button class="lien rc-ensuite rc-niv" data-a="aller" data-v="apprendre"${parcours() === "patrimoine" ? "" : ' data-racine="1"'}>${ico("graduation-cap", 18)} ${aChoisir() ? "Choisis ton niveau de départ" : motNiveau(rang(moi()))}</button>` : ""}${R ? hautOr(R) : jeuCoffre ? hautCoffre(C) : hautBadges(L)}</div>${gauche ? (budget ? cols(droite, gauche) : cols(gauche, droite)) : droite}
  ${budget ? "" : `<div class="carte reglages">${inter("niveaux-montrer", jeu, propose() ? "Grades, quêtes et coffre" : "Grades et quêtes", { aide: "C’est facultatif. Coupé, il reste les paliers et les badges." })}</div>`}${ailleurs.recompenses?.() || ""}</section>`;
}

/** En quelques mots, pour « Plus ». */
export function motRecompenses() {
  const R = offre(), L = medailles().L; if (R && R.etat !== "fini") return R.etat === "avant" ? "2 mois offerts, bientôt" : `2 mois offerts, encore ${pluriel(R.jours, "jour")}`;
  if (niveauxVus()) { const N = aChoisir() ? "Ton niveau de départ est à choisir" : motNiveau(rang(moi())); return propose() && !R ? `${N}, ${sur3(gagnees(cadeau(moi())))}` : N; }
  return badges(L);
}
/** La porte de la page, sur « Mon mois » et dans « Apprendre ». Sur « Mon mois », rien dans la démo ni quand la personne a rangé ses niveaux, sauf pendant ses 2 mois. */
function porte(mois) {
  const R = offre(), vif = R && R.etat !== "fini", jeu = niveauxVus(), C = jeu && propose() && !R ? cadeau(moi()) : null; if (mois && (enDemo() || (E.reglages.niveaux === false && !vif))) return null;
  return vif ? [badgeOr(R, true), "2 mois offerts", R.etat === "avant" ? `Ils commencent le ${long(R.debut)}` : `Encore ${pluriel(R.jours, "jour")}, jusqu’au ${long(R.fin)}`] : C?.libre ? [coffre(true), "Ton coffre s’ouvre !", "Tu as les trois clés", E.vus.coffre ? "aller" : "coffre-voir", "nv-carte"]
    : C ? [coffre(), "Mes récompenses", `${sur3(gagnees(C))}${premium() ? " avant tes 2 mois en plus" : " avant tes 2 mois offerts"}`] : [`<span class="rc-coupe petit">${ico("trophy", 22)}</span>`, "Mes récompenses", parcours() === "budget" && vente() && !R ? `${badges(medailles().L)}, et 2 mois d’abonnement à gagner ensuite` : motRecompenses()];
}
export function porteRecompenses({ mois = false } = {}) {
  const X = porte(mois); if (!X) return ""; const [signe, t, s, a = "aller", cl = ""] = X;
  return `<button class="carte ap-carte rc-porte ${cl}" data-k="rc-porte" data-a="${a}" data-v="recompenses">${signe}<span><b>${t}</b><small>${s}</small></span>${ico("chevron-right", 20)}</button>`;
}
/** La même porte, en dernière ligne de « Pour franchir ce palier » : ce que ça ouvre. */
export function rangRecompenses() {
  const [signe, t, s, a = "aller"] = porte(false);
  return `<button class="ap-pas ap-ouvre" data-k="rc-porte" data-a="${a}" data-v="recompenses">${t === "Mes récompenses" ? ico("trophy", 24) : signe}<span><b>${t}</b><small>${s}</small></span>${ico("chevron-right", 20)}</button>`;
}
