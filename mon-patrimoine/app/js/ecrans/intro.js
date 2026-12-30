import { E, maj, entrerDemo, id, M, premium } from "../etat.js";
import { moisVide, cleMois } from "../calculs/budget.js";
import { h, ico, agir, bouton, aller, rendre, pluie, vibrer, nav, texte, pastille, eur } from "../ui.js";
import { pepite, meteoDessin } from "../pepite.js";
import { DEPENSES_DEPART } from "../contenu/classes.js";
import { CONFIG } from "../config.js";
import { vente } from "../services/achats.js";

// Visite guidée obligatoire : on apprend en touchant, pas en lisant.
const V = { n: 0, essais: {}, poses: {}, dit: 0, genere: false }, DIT = [["Loyer", "house", 60000], ["Internet", "wifi", 2500], ["Téléphone", "smartphone", 1500]];
const MINI = [["comptes", "Mes comptes", "wallet"], ["charges", "Mes charges", "receipt"], ["depenses", "Mes dépenses", "shopping-cart"]];

const PILE = [["releve", "Ton relevé", "PDF", "file-text"], ["tableau", "Ton tableau", "Excel", "chart-column"], ["export", "Ton export", "CSV", "sheet"]], TROUVE = [["Courses", "shopping-cart", 6240], ["Loyer", "house", 60000], ["Abonnement oublié", "tv", 999]];
const pages = [
  () => {
    const n = MINI.filter(([k]) => V.essais[k]).length, vert = n === MINI.length;
    return {
      haut: V.genere ? `<div class="carte-reste mini entre">${meteoDessin("soleil", 120)}<span>Fin du mois, il te restera</span><b class="tres-gros" data-n="34200" data-de="0">342 €</b><em>Exemple</em></div>` : `${vert ? "" : `<div class="intro-pep">${pepite({ t: 76, humeur: n ? "clin" : "content" })}</div>`}<div class="mini-etapes">${MINI.map(([k, t, i]) => `<button class="etape ${V.essais[k] ? "ok" : ""}" data-a="intro-essai" data-v="${k}">${pastille(i, V.essais[k] ? 3 : 8, 40)}<span class="e-nom"><b>${t}</b></span>${etat(V.essais[k])}</button>`).join("")}${vert ? `<button class="btn generer" data-a="intro-generer">${ico("sparkles", 22)}<span>Générer</span></button>` : ""}</div>`,
      titre: V.genere ? "Ton reste de fin de mois" : vert ? "Tout est vert" : "Du rouge au vert", texte: V.genere ? "Un seul chiffre, clair. Si tu changes quelque chose, il se met à jour tout seul." : vert ? "Touche Générer, et regarde ce qu’il te restera." : "Moi, c’est Pépite. Chaque mois, trois étapes à remplir. Essaie : touche-les une par une.", bouton: "Suivant", attend: !V.genere && (vert ? "Touche Générer" : `Encore ${MINI.length - n} à toucher`),
    };
  },
  () => {
    const fini = V.dit > DIT.length;
    return {
      haut: `<div class="scene-dire"><div class="aura ${V.dit && !fini ? "vif" : ""}">${pepite({ t: 104, humeur: fini ? "fete" : "content" })}</div><p class="dite">${fini ? "La réponse de ton IA est rangée" : "Ton IA te connaît déjà ?"}</p><div class="carnet mini">${V.dit ? DIT.slice(0, V.dit).map(([n, i, v]) => `<div class="pc-l neuf" data-k="${n}">${pastille(i, 1, 34)}<span class="pc-n"><b>${n}</b></span><em>${eur(v, { clair: true })}</em></div>`).join("") : `<button class="bag-or i-bag" data-a="intro-dire" aria-label="Toucher la baguette magique">${ico("wand-sparkles", 34)}</button>`}</div></div>`,
      titre: fini ? "Et hop, c’est rempli" : "La baguette magique", texte: fini ? "Tu vérifies chaque ligne, puis tu valides. Pas d’IA ? Touche-moi, en bas de l’écran : je te guide, une question à la fois." : "Un message à copier dans ChatGPT, Claude ou une autre IA, sa réponse à coller ici, et ton mois se remplit. Touche-la pour voir.", bouton: "Suivant", attend: !fini && (V.dit ? "Je range" : "Touche la baguette"),
    };
  },
  () => {
    const n = PILE.filter(([k]) => V.poses[k]).length, fini = n === PILE.length;
    return {
      haut: `<div class="scene-depot"><div class="depot-pile">${PILE.map(([k, t, s, i]) => `<button class="depot-doc ${V.poses[k] ? "pris" : ""}" data-a="intro-poser" data-v="${k}" aria-pressed="${!!V.poses[k]}">${ico(V.poses[k] ? "check" : i, 26)}<b>${t}</b><small>${s}</small></button>`).join("")}</div><div class="depot-pep">${pepite({ t: fini ? 84 : 72, humeur: fini ? "fete" : "content" })}</div><div class="carnet mini">${n ? TROUVE.slice(0, n).map(([t, i, v]) => `<div class="pc-l neuf" data-k="d-${i}">${pastille(i, 1, 34)}<span class="pc-n"><b>${t}</b></span><em>${eur(v, { clair: true })}</em></div>`).join("") : `<p class="doux">Rien à taper. Donne-moi tes documents.</p>`}</div></div>`,
      titre: fini ? "Rangé, sans rien taper" : "Dépose, je range", texte: fini ? `Des chiffres venus de ton relevé, et un temps fou de gagné. Toi, tu vérifies.${CONFIG.importsOfferts ? "" : "<small>C’est dans l’abonnement. Sans lui, tu remplis avec la baguette, ou à la main.</small>"}` : "Relevés, tableaux, exports : tu peux tout mélanger. Touche une des cases, j’attrape tout d’un coup.", bouton: "Choisir mon parcours", attend: !fini && "Touche tes documents",
    };
  },
];
export const etat = (ok, non = "À renseigner", oui = "OK") => `<span class="etat ${ok ? "ok" : ""}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1"/></svg><em>${ok ? oui : non}</em></span>`;

export function intro() {
  if (V.repris === undefined) { V.repris = true; V.n = Math.min(E.vus.visite || 0, pages.length - 1); } // appli fermée au milieu : on reprend à la même page
  const p = pages[V.n]();
  return `<section class="intro" data-k="intro${V.n}"><div class="i-points" role="img" aria-label="Étape ${V.n + 1} sur ${pages.length + 1}">${[...pages, 0].map((_, i) => `<i class="${i <= V.n ? "on" : ""}"></i>`).join("")}</div>
  <div class="i-haut">${p.haut}</div><div class="i-bas"><h1>${p.titre}</h1><div class="i-texte">${p.texte}</div>
  ${bouton(p.attend || p.bouton, "intro-suite", { cl: p.attend ? "creux" : "plein" })}<div class="i-liens"><button class="lien" data-a="${V.n ? "intro-avant" : "restaurer"}">${V.n ? "Revenir" : "J’ai déjà une sauvegarde"}</button>${V.n ? `<button class="lien" data-a="intro-passer">Passer la visite</button>` : ""}</div></div></section>`;
}

export const PARCOURS = [
  { id: "budget", niveau: "Facile", nom: "Mon budget", icone: "wallet", phrase: "Je veux juste savoir ce qu’il me reste à la fin du mois.", points: ["Un reste de fin de mois clair", "Une leçon d’une minute par jour, avec Pépite"], prix: "Gratuit", teinte: 1 },
  { id: "epargne", niveau: "Moyen", nom: "Budget et épargne", icone: "piggy-bank", phrase: "Je veux aussi savoir combien je peux mettre de côté.", points: ["Tout « Mon budget »", "Un matelas de fin de mois à toi", "L’épargne possible, et un guide des placements"], prix: "Gratuit", teinte: 3 },
  { id: "patrimoine", niveau: "Avancé", nom: "Tout mon patrimoine", icone: "gem", phrase: "Je veux suivre tout ce que je possède.", points: ["Tout « Budget et épargne »", "Onglets Patrimoine et Simuler", "Ton plan de versements et ta check-list du mois", "Import de tes relevés"], prix: "Abonnement", abo: true, teinte: 4 },
];

// Ce qu'on gagne en jouant se voit sur chaque carte, même repliée : des badges dans le premier parcours, les niveaux et le coffre dès le deuxième.
const jeu = (id) => { const t = { budget: "Des badges à collectionner", epargne: vente() ? "Des niveaux, et un coffre avec 2 mois du parcours complet" : "Des niveaux à franchir, si tu veux" }[id]; return t ? `<small class="cc-jeu">${ico(id === "budget" ? "trophy" : "gift", 16)}${t}</small>` : ""; };

export function choix() {
  const c = nav.p.choisi ?? E.parcours, neuf = !E.parcours;
  return `<section class="choix"><div class="i-points">${[...pages, 0].map(() => `<i class="on"></i>`).join("")}</div><h1>${E.prenom && !neuf ? `${h(E.prenom)}, tu` : "Tu"} veux faire quoi ?</h1>${neuf ? `<div class="ch-nom">${pepite({ t: 48, humeur: E.prenom ? "clin" : "content" })}<span class="champ-nom">${texte("prenom", E.prenom, { ph: "Ton prénom, si tu veux", nom: "Ton prénom, si tu veux", max: 24, auto: "given-name" })}</span></div>` : ""}<p class="doux">Tu pourras changer quand tu veux, sans rien perdre.</p>
  <div class="cartes-choix">${PARCOURS.map((p) => `<button class="carte-choix t${p.teinte} ${c === p.id ? "on" : ""}" data-a="choisir" data-v="${p.id}" aria-pressed="${c === p.id}">${pastille(p.icone, p.teinte, 52)}<span class="cc-t"><small class="cc-niv">${p.niveau}</small><b>${p.nom}</b><span>${p.phrase}</span>${c !== p.id ? "" : `<ul>${p.points.map((x) => `<li>${ico("check", 16)}${x}</li>`).join("")}</ul>`}${jeu(p.id)}</span><em class="prix ${p.abo ? "abo" : ""}">${p.abo ? `${prixMensuel()} par mois` : p.prix}</em></button>`).join("")}</div>${neuf ? `<p class="aide">${ico("lock", 16)} Tes chiffres restent dans ce navigateur. Pas de compte à créer, pas de pub, pas de revente.</p>` : ""}
  <div class="collant">${bouton(c ? (c === "patrimoine" ? "Découvrir le parcours complet" : "Commencer") : "Choisis un parcours", "valider-choix", { off: !c })}</div></section>`;
}

// Prépare le premier mois, celui d'aujourd'hui, même s'il finit bientôt : c'est le solde d'aujourd'hui que la personne a sous les yeux. Au départ : une personne, un compte et les cinq dépenses de départ.
export function premierMois() {
  if (E.courant && M()) return;
  const cle = cleMois(), p = id(), c = id(), X = E.vus.essai?.le?.slice(0, 7) === cle ? E.vus.essai : {}; // les chiffres tapés sur la page d'accueil, s'ils sont de ce mois-ci
  E.personnes = [{ id: p, nom: E.prenom || "Moi", couleur: 1 }];
  E.mois[cle] = { ...moisVide(cle), comptes: [{ id: c, personne: p, nom: "Compte courant", ...(Number.isFinite(X.compte) ? { solde: X.compte, soldeLe: X.le } : { solde: null }) }], revenus: X.rentre > 0 ? [{ id: id(), nom: "Revenu", icone: "banknote", compte: c, montant: X.rentre, etat: "avenir" }] : [], depenses: DEPENSES_DEPART.map(([nom, icone]) => ({ id: id(), nom, icone, budget: null, compte: c, ops: [], fin: nom === "Autres dépenses" })) };
  E.courant = cle;
}
export function demarrer(parcours) {
  maj(() => { E.parcours = parcours; E.intro = true; premierMois(); });
  aller("mois", {}, { racine: true });
}

// Le bouton du bas, tant que l'essai n'est pas fait : il fait le geste à la place, un à la fois. Personne ne reste bloqué.
const montrer = (el) => { const X = ["intro-essai", "intro-generer", "intro-dire", "intro-poser"].flatMap((a) => [...document.querySelectorAll(`.i-haut [data-a="${a}"]`)]).find((b) => !b.matches(".ok, .pris")); if (X) return X.click(); el.animate([{ transform: "scale(1)" }, { transform: "scale(.97)" }, { transform: "scale(1)" }], 180); };
agir({
  "intro-suite": (d, el) => {
    const p = pages[V.n](); if (p.attend) return montrer(el);
    if (V.n === pages.length - 1) { maj(() => { E.intro = true; }); return aller("choix"); }
    V.n++; maj(() => { E.vus.visite = V.n; });
  },
  // Le principe du mois se montre toujours ; la baguette et les documents peuvent attendre.
  "intro-passer": () => { maj(() => { E.intro = true; }); aller("choix"); },
  "intro-avant": () => { V.n = Math.max(0, V.n - 1); rendre(); },
  "intro-poser": (d, el) => { if (V.poses[d.v]) return; for (const [k] of PILE) V.poses[k] = 1; vibrer([12, 30, 20]); pluie(18, el); rendre(); },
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
  "lancer-demo": () => { maj(() => { E.vus.demo = true; }); entrerDemo(); maj(); aller("patrimoine", {}, { racine: true }); nav.avant = []; pluie(20); },
});
export const prixMensuel = () => eur(Math.round(CONFIG.abonnement.mensuel.prix * 100), { clair: true });
