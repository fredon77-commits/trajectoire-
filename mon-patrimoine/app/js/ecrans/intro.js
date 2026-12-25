import { E, maj, entrerDemo, id, M, moisAPreparer, premium } from "../etat.js";
import { moisVide } from "../calculs/budget.js";
import { h, ico, agir, bouton, aller, rendre, pluie, vibrer, nav, texte, pastille, eur } from "../ui.js";
import { offres } from "../services/achats.js";
import { pepite, meteoDessin } from "../pepite.js";
import { DEPENSES_DEPART } from "../contenu/classes.js";
import { CONFIG } from "../config.js";
import { possible as micro } from "../services/oreille.js";

// Visite guidée obligatoire : on apprend en touchant, pas en lisant.
const V = { n: 0, essais: {}, dit: 0, genere: false }, DIT = [["Loyer", "house", 60000], ["Internet", "wifi", 2500], ["Téléphone", "smartphone", 1500]];
const MINI = [["comptes", "Mes comptes", "wallet"], ["charges", "Mes charges", "receipt"], ["depenses", "Mes dépenses", "shopping-cart"], ["revenus", "Mes revenus", "banknote"]];

const pages = [
  () => ({
    haut: `<div class="scene-accueil"><img class="a-logo" src="img/logo.svg" alt="" width="40" height="40">${pepite({ t: 176, humeur: "clin", cl: "flotte" })}<i class="p1"></i><i class="p2"></i><i class="p3"></i></div>`,
    titre: "Bienvenue dans Mon Cap", texte: "Moi, c’est Pépite. Je t’aide à savoir ce qu’il te restera à la fin du mois. Une minute de visite et on y va.", bouton: "C’est parti",
  }),
  () => {
    const n = MINI.filter(([k]) => V.essais[k]).length;
    return {
      haut: `<div class="mini-etapes">${MINI.map(([k, t, i]) => `<button class="etape ${V.essais[k] ? "ok" : ""}" data-a="intro-essai" data-v="${k}">${pastille(i, V.essais[k] ? 3 : 8, 40)}<span class="e-nom"><b>${t}</b></span>${etat(V.essais[k])}</button>`).join("")}</div>`,
      titre: n < 4 ? "Du rouge au vert" : "Voilà, tout est vert", texte: n < 4 ? `Chaque début de mois, après ta paye ou ta pension, tu remplis quatre étapes. Essaie : touche-les une par une.` : "C’est exactement ce que tu feras avec tes vrais chiffres.", bouton: "Suivant", attend: n < 4 && `Encore ${4 - n} à toucher`,
    };
  },
  () => {
    const fini = V.dit > DIT.length, m = micro();
    return {
      haut: `<div class="scene-dire"><div class="aura ${V.dit && !fini ? "vif" : ""}">${pepite({ t: 104, humeur: fini ? "fete" : "content" })}</div><p class="dite">« Loyer 600, box 25, téléphone 15 »</p><div class="carnet mini">${V.dit ? DIT.slice(0, V.dit).map(([n, i, v]) => `<div class="pc-l neuf" data-k="${n}">${pastille(i, 1, 34)}<span class="pc-n"><b>${n}</b></span><em>${eur(v, { clair: true })}</em></div>`).join("") : `<button class="micro" data-a="intro-dire" aria-label="${m ? "Le dire à Pépite" : "L’envoyer à Pépite"}">${ico(m ? "mic" : "arrow-up", 26)}</button>`}</div></div>`,
      titre: fini ? "Et hop, c’est rempli" : m ? "Dis-le, je le note" : "Écris-le, je le note", texte: fini ? `Je suis toujours en bas de ton écran. Demande-moi ce que tu veux, ${m ? "à la voix ou au clavier" : "avec tes mots"}.` : `Pas envie de taper dans des cases ? Tu ${m ? "parles" : "écris"}, je remplis. Touche ${m ? "le micro" : "la flèche"} pour voir.`, bouton: "Suivant", attend: !fini && (V.dit ? "Je note" : m ? "Touche le micro" : "Touche la flèche"),
    };
  },
  () => ({
    haut: V.genere ? `<div class="carte-reste mini entre">${meteoDessin("soleil", 120)}<span>Fin du mois, il te restera</span><b class="tres-gros" data-n="34200" data-de="0">342 €</b><em>Exemple</em></div>` : `<div class="scene-generer">${pepite({ t: 120, humeur: "content", cl: "flotte" })}<button class="btn generer" data-a="intro-generer">${ico("sparkles", 22)}<span>Générer</span></button></div>`,
    titre: V.genere ? "Ton reste de fin de mois" : "Un bouton, un résultat", texte: V.genere ? "Un seul chiffre, clair. Si tu changes quelque chose, il se met à jour tout seul." : "Quand tout est vert, touche Générer. Essaie pour voir.", bouton: "Suivant", attend: !V.genere && "Touche Générer",
  }),
  () => ({
    haut: `<div class="scene-coffre"><span class="tel">${ico("smartphone", 120)}</span><span class="verrou">${ico("lock", 44)}</span></div>`,
    titre: "Tes chiffres restent chez toi", texte: "Tes montants sont enregistrés sur ce téléphone et nulle part ailleurs. Pas de compte à créer, pas de pub, pas de revente.", bouton: "J’ai compris",
  }),
  () => ({
    haut: `<div class="scene-nom">${pepite({ t: 130, humeur: "content" })}</div>`,
    titre: "Et toi, c’est quoi ton prénom ?", texte: `<span class="champ-nom">${texte("prenom", E.prenom, { ph: "Ton prénom", max: 24, auto: "given-name" })}</span><small>Il sert juste à te dire bonjour. Tu peux laisser vide.</small>`, bouton: "Choisir mon parcours",
  }),
];
export const etat = (ok, non = "À renseigner", oui = "OK") => `<span class="etat ${ok ? "ok" : ""}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg><em>${ok ? oui : non}</em></span>`;

export function intro() {
  if (V.repris === undefined) { V.repris = true; V.n = Math.min(E.vus.visite || 0, pages.length - 1); } // appli fermée au milieu : on reprend à la même page
  const p = pages[V.n]();
  return `<section class="intro" data-k="intro${V.n}"><div class="i-points" role="img" aria-label="Étape ${V.n + 1} sur ${pages.length + 1}">${[...pages, 0].map((_, i) => `<i class="${i <= V.n ? "on" : ""}"></i>`).join("")}</div>
  <div class="i-haut">${p.haut}</div><div class="i-bas"><h1>${p.titre}</h1><div class="i-texte">${p.texte}</div>
  ${bouton(p.attend || p.bouton, "intro-suite", { cl: p.attend ? "creux" : "plein", off: !!p.attend })}<button class="lien" data-a="${V.n ? "intro-avant" : "restaurer"}">${V.n ? "Revenir" : "J’ai déjà une sauvegarde"}</button></div></section>`;
}

export const PARCOURS = [
  { id: "budget", nom: "Mon budget", icone: "wallet", phrase: "Je veux juste savoir ce qu’il me reste à la fin du mois.", points: ["Comptes, charges, dépenses, revenus", "Un reste de fin de mois clair"], prix: "Gratuit", teinte: 1 },
  { id: "epargne", nom: "Budget et épargne", icone: "piggy-bank", phrase: "Je veux aussi savoir combien je peux mettre de côté.", points: ["Tout « Mon budget »", "Un matelas de fin de mois à toi", "L’épargne possible, et un guide des placements"], prix: "Gratuit", teinte: 3 },
  { id: "patrimoine", nom: "Tout mon patrimoine", icone: "gem", phrase: "Je veux suivre tout ce que je possède.", points: ["Tout « Budget et épargne »", "Onglets Patrimoine et Simuler", "Ton plan de versements et ta check-list du mois", "Import de tes relevés"], prix: "Abonnement", abo: true, teinte: 4 },
];

export function choix() {
  const c = nav.p.choisi ?? E.parcours;
  return `<section class="choix"><div class="i-points">${[...pages, 0].map(() => `<i class="on"></i>`).join("")}</div><h1>${E.prenom ? `${h(E.prenom)}, tu` : "Tu"} veux faire quoi ?</h1><p class="doux">Tu pourras changer quand tu veux, sans rien perdre.</p>
  <div class="cartes-choix">${PARCOURS.map((p) => `<button class="carte-choix t${p.teinte} ${c === p.id ? "on" : ""}" data-a="choisir" data-v="${p.id}" aria-pressed="${c === p.id}">${pastille(p.icone, p.teinte, 52)}<span class="cc-t"><b>${p.nom}</b><span>${p.phrase}</span><ul>${p.points.map((x) => `<li>${ico("check", 16)}${x}</li>`).join("")}</ul></span><em class="prix ${p.abo ? "abo" : ""}">${p.abo ? `${prixMensuel()} par mois` : p.prix}</em></button>`).join("")}</div>
  <div class="collant">${bouton(c ? (c === "patrimoine" ? "Découvrir le parcours complet" : "Commencer") : "Choisis un parcours", "valider-choix", { off: !c })}</div></section>`;
}

// Prépare le premier mois : une personne, un compte et les cinq dépenses de départ.
export function premierMois() {
  if (E.courant && M()) return;
  const cle = moisAPreparer(), p = id(), c = id();
  E.personnes = [{ id: p, nom: E.prenom || "Moi", couleur: 1 }];
  E.mois[cle] = { ...moisVide(cle), comptes: [{ id: c, personne: p, nom: "Compte courant", solde: null }], depenses: DEPENSES_DEPART.map(([nom, icone]) => ({ id: id(), nom, icone, budget: null, compte: c, ops: [], fin: nom === "Autres dépenses" })) };
  E.courant = cle;
}
export function demarrer(parcours) {
  maj(() => { E.parcours = parcours; E.intro = true; premierMois(); });
  aller("mois", {}, { racine: true });
}

agir({
  "intro-suite": (d, el) => {
    const p = pages[V.n](); if (p.attend) { el.animate([{ transform: "scale(1)" }, { transform: "scale(.97)" }, { transform: "scale(1)" }], 180); return; }
    if (V.n === pages.length - 1) { maj(() => { E.intro = true; }); return aller("choix"); }
    V.n++; maj(() => { E.vus.visite = V.n; });
  },
  "intro-avant": () => { V.n = Math.max(0, V.n - 1); rendre(); },
  "intro-essai": (d, el) => { if (V.essais[d.v]) return; V.essais[d.v] = 1; vibrer(); pluie(7, el.querySelector(".etat")); rendre(); },
  "intro-dire": () => { if (V.dit) return; vibrer(15); const suite = () => { V.dit++; vibrer(8); rendre(); if (V.dit <= DIT.length) setTimeout(suite, 620); }; suite(); },
  "intro-generer": (d, el) => { V.genere = true; vibrer([15, 30, 40]); pluie(24, el); rendre(); },
  prenom: (d, el) => maj(() => { E.prenom = el.value.trim().slice(0, 24); }),
  choisir: (d) => { nav.p = { ...nav.p, choisi: d.v }; vibrer(); rendre(); },
  "valider-choix": () => {
    const c = nav.p.choisi ?? E.parcours; if (!c) return;
    if (c === "patrimoine" && !premium()) return aller("abonnement", { depuis: "choix" });
    demarrer(c);
  },
  "lancer-demo": () => { entrerDemo(); maj(); aller("mois", {}, { racine: true }); pluie(20); },
});
// Le prix de Google Play dès qu'il est connu, sinon celui des réglages.
export const prixMensuel = () => offres.mensuel?.texte || eur(Math.round(CONFIG.abonnement.mensuel.prix * 100), { clair: true });
