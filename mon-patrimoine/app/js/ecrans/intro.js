import { E, maj, entrerDemo, id, M, premium } from "../etat.js";
import { moisVide, cleMois } from "../calculs/budget.js";
import { h, ico, agir, bouton, aller, rendre, pluie, vibrer, nav, texte, pastille, eur } from "../ui.js";
import { selon, sansIA } from "../sans-ia.js"; import { carteBascule } from "./bascule.js";
import { pepite, meteoDessin } from "../pepite.js";
import { DEPENSES_DEPART } from "../contenu/classes.js";
import { CONFIG } from "../config.js";
import { vente } from "../services/achats.js";

// Visite guidée obligatoire : on apprend en touchant, pas en lisant.
const V = { n: 0, essais: {}, dit: {}, mode: null, genere: false };
const RACCOURCIS = [
  { id: "phrase", t: "Une phrase", s: "Sans IA", i: "pencil", dit: "« J’ai 612 €, loyer 495 le 5, courses 200 »", L: [["Mon compte", "wallet", 61200], ["Loyer", "house", 49500], ["Courses", "shopping-cart", 20000]], titre: "Tout ton mois, en une phrase", texte: "Tu écris comme tu parles, et je range chaque montant à sa place. Tu vérifies, puis tu valides." },
  { id: "ia", t: "La baguette", s: "Avec ton IA", i: "wand-sparkles", L: [["Loyer", "house", 60000], ["Internet", "wifi", 2500], ["Téléphone", "smartphone", 1500]], titre: "Et hop, c’est rempli", texte: "Un message à copier dans ChatGPT, Claude ou une autre IA, sa réponse à coller ici. Tu vérifies, puis tu valides." },
  { id: "docs", t: "Tes relevés", s: "Tous formats", i: "file-up", L: [["Courses", "shopping-cart", 6240], ["Loyer", "house", 60000], ["Abonnement oublié", "tv", 999]], titre: "Dépose, je range", texte: "Des chiffres venus de ta banque, et un temps fou de gagné. Toi, tu vérifies." },
];
// Sans IA, la baguette ne se montre pas.
const raccourcis = () => RACCOURCIS.filter((r) => !sansIA() || r.id !== "ia");
const MINI = [["comptes", "Mes comptes", "wallet"], ["charges", "Mes charges", "receipt"], ["depenses", "Mes dépenses", "shopping-cart"]];

const pages = [
  () => {
    const n = MINI.filter(([k]) => V.essais[k]).length, vert = n === MINI.length;
    return {
      haut: V.genere ? `<div class="carte-reste mini entre">${meteoDessin("soleil", 120)}<span>Fin du mois, il te restera</span><b class="tres-gros" data-n="34200" data-de="0">342 €</b><em>Exemple</em></div>` : `${vert ? "" : `<div class="intro-pep">${pepite({ t: 76, humeur: n ? "clin" : "content" })}</div>`}<div class="mini-etapes">${MINI.map(([k, t, i]) => `<button class="etape ${V.essais[k] ? "ok" : ""}" data-a="intro-essai" data-v="${k}">${pastille(i, V.essais[k] ? 3 : 8, 40)}<span class="e-nom"><b>${t}</b></span>${etat(V.essais[k])}</button>`).join("")}${vert ? `<button class="btn generer" data-a="intro-generer">${ico("sparkles", 22)}<span>Générer</span></button>` : ""}</div>`,
      titre: V.genere ? "Ton reste de fin de mois" : vert ? "Tout est vert" : "Du rouge au vert", texte: V.genere ? "Un seul chiffre, clair. Si tu changes quelque chose, il se met à jour tout seul." : vert ? "Touche Générer, et regarde ce qu’il te restera." : n ? "C’est un exemple : les deux autres se remplissent toutes seules, juste pour te montrer." : selon("Moi, c’est Pépite. ") + "Voici un exemple : chaque mois, trois étapes à remplir. Touche « Mes comptes », ou le bouton du bas.", bouton: "Suivant", attend: !V.genere && (vert ? "Voir ce qu’il reste" : n ? "Je continue" : "Montre-moi"),
    };
  },
  // Les trois raccourcis sur une seule page : son IA, une phrase, ou ses documents. Un toucher suffit, et on peut essayer les autres ensuite.
  () => {
    const Q = RACCOURCIS.find((r) => r.id === V.mode), L = Q ? Q.L.slice(0, V.dit[Q.id] || 0) : [], fini = !!Q && L.length === Q.L.length;
    return {
      haut: `<div class="scene-depot"><div class="depot-pile">${raccourcis().map((r) => `<button class="depot-doc ${V.mode === r.id ? "pris" : ""}" data-a="intro-raccourci" data-v="${r.id}" aria-pressed="${V.mode === r.id}">${r.id === "ia" ? `<span class="bag-or" aria-hidden="true">${ico(r.i, 22)}</span>` : `<span class="depot-i" aria-hidden="true">${ico(r.i, 24)}</span>`}<b>${r.t}</b><small>${sansIA() && r.id === "phrase" ? "Comme tu parles" : r.s}</small></button>`).join("")}</div><div class="depot-pep">${pepite({ t: fini ? 84 : 72, humeur: fini ? "fete" : "content" })}</div>${Q?.dit ? `<p class="dite intro-dite">${Q.dit}</p>` : ""}<div class="carnet mini">${L.length ? L.map(([n, ic, v]) => `<div class="pc-l neuf" data-k="${Q.id}-${n}">${pastille(ic, 1, 34)}<span class="pc-n"><b>${n}</b></span><em>${eur(v, { clair: true })}</em></div>`).join("") : `<p class="doux">Presque rien à taper.</p>`}</div></div>`,
      titre: fini ? Q.titre : selon("Trois raccourcis", "Deux raccourcis"), texte: fini ? `${Q.texte}${Q.id === "docs" && !CONFIG.importsOfferts ? selon("<small>C’est dans l’abonnement. Les deux autres sont dans « Mon budget ».</small>", "<small>C’est dans l’abonnement. La phrase est dans « Mon budget ».</small>") : ""}` : Q ? "Je range, ligne par ligne." : selon("Pas besoin d’IA : une phrase suffit. ") + "Touche un raccourci pour voir.", bouton: "Choisir mon parcours", attend: !fini && (Q ? "Je range" : selon("Touche un des trois", "Touche un des deux")),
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
  { id: "budget", niveau: "Pour débuter", nom: "Mon budget", icone: "wallet", phrase: "Je veux juste savoir ce qu’il me reste à la fin du mois.", points: ["Un reste de fin de mois clair", "Une leçon d’une minute par jour, avec Pépite"], prix: "Gratuit", teinte: 1 },
  { id: "epargne", niveau: "Pour aller plus loin", nom: "Budget et épargne", icone: "piggy-bank", phrase: "Je veux aussi savoir combien je peux mettre de côté.", points: ["Tout « Mon budget »", "Un matelas de fin de mois à toi", "L’épargne possible, et un guide des placements"], prix: "Gratuit", teinte: 3 },
  { id: "patrimoine", niveau: "Pour tout suivre", nom: "Tout mon patrimoine", icone: "gem", phrase: "Je veux suivre tout ce que je possède.", points: ["Tout « Budget et épargne »", "Onglets Patrimoine et Simuler", "Ton plan de versements et ta check-list du mois", "Import de tes relevés"], prix: "Abonnement", abo: true, teinte: 4 },
];

// Ce qu'on gagne en jouant se voit sur chaque carte, même repliée : des badges dans le premier parcours, les grades et le coffre dès le deuxième.
const jeu = (id) => { const t = { budget: "Des badges à collectionner", epargne: vente() ? "Des grades, et un coffre avec 2 mois du parcours complet" : "Des grades à gagner, si tu veux" }[id]; return t ? `<small class="cc-jeu">${ico(id === "budget" ? "trophy" : "gift", 16)}${t}</small>` : ""; };

export function choix() {
  const c = nav.p.choisi ?? E.parcours, neuf = !E.parcours;
  return `<section class="choix"><div class="i-points">${[...pages, 0].map(() => `<i class="on"></i>`).join("")}</div><h1>${E.prenom && !neuf ? `${h(E.prenom)}, tu` : "Tu"} veux faire quoi ?</h1>${neuf ? `<div class="ch-nom">${pepite({ t: 48, humeur: E.prenom ? "clin" : "content" })}<span class="champ-nom">${texte("prenom", E.prenom, { ph: "Ton prénom", nom: "Ton prénom, si tu veux", max: 24, auto: "given-name" })}</span></div>` : ""}<p class="doux">Tu pourras changer quand tu veux, sans rien perdre.</p>
  <div class="cartes-choix">${PARCOURS.map((p) => `<button class="carte-choix t${p.teinte} ${c === p.id ? "on" : ""}" data-a="choisir" data-v="${p.id}" aria-pressed="${c === p.id}">${pastille(p.icone, p.teinte, 52)}<span class="cc-t"><small class="cc-niv">${p.niveau}</small><b>${p.nom}</b><span>${p.phrase}</span>${c !== p.id ? "" : `<ul>${p.points.map((x) => `<li>${ico("check", 16)}${sansIA() ? x.replace(", avec Pépite", "") : x}</li>`).join("")}</ul>`}${jeu(p.id)}</span><em class="prix ${p.abo ? "abo" : ""}">${p.abo ? `${prixMensuel()} par mois` : p.prix}</em></button>`).join("")}</div>${carteBascule()}<p class="mention">Un placement peut toujours perdre de la valeur. Ici, rien n’est un conseil.</p>${neuf ? `<p class="aide">${ico("lock", 16)} Tes chiffres restent dans ce navigateur. Pas de compte à créer, pas de pub, pas de revente.</p>` : ""}
  <div class="collant">${bouton(c ? (c === "patrimoine" ? "Découvrir le parcours complet" : "Commencer") : "Choisis un parcours", "valider-choix", { off: !c })}</div></section>`;
}

// Prépare le premier mois, celui d'aujourd'hui, même s'il finit bientôt : c'est le solde d'aujourd'hui que la personne a sous les yeux. Au départ : une personne, un compte et les cinq dépenses de départ.
export function premierMois() {
  if (E.courant && M()) return;
  const cle = cleMois(), p = id(), c = id(), X = E.vus.essai?.le?.slice(0, 7) === cle ? E.vus.essai : {}; // les chiffres tapés sur la page d'accueil, s'ils sont de ce mois-ci
  E.personnes = [{ id: p, nom: E.prenom || "Moi", couleur: 1 }];
  E.mois[cle] = { ...moisVide(cle), comptes: [{ id: c, personne: p, nom: "Compte courant", ...(Number.isFinite(X.compte) ? { solde: X.compte, soldeLe: X.le } : { solde: null }) }], revenus: X.rentre > 0 ? [{ id: id(), nom: "Revenu", icone: "banknote", compte: c, montant: X.rentre, etat: "avenir", essai: true }] : [], depenses: DEPENSES_DEPART.map(([nom, icone]) => ({ id: id(), nom, icone, budget: null, compte: c, ops: [], fin: nom === "Autres dépenses" })) };
  E.courant = cle;
}
export function demarrer(parcours) {
  maj(() => { E.parcours = parcours; E.intro = true; premierMois(); });
  aller("mois", {}, { racine: true });
}

// Le bouton du bas, tant que l'essai n'est pas fait : il fait le geste à la place, un à la fois. Personne ne reste bloqué.
const montrer = (el) => { const X = ["intro-essai", "intro-generer", "intro-raccourci"].flatMap((a) => [...document.querySelectorAll(`.i-haut [data-a="${a}"]`)]).find((b) => !b.matches(".ok, .pris")); if (X) return X.click(); el.animate([{ transform: "scale(1)" }, { transform: "scale(.97)" }, { transform: "scale(1)" }], 180); };
agir({
  "intro-suite": (d, el) => {
    const p = pages[V.n](); if (p.attend) return montrer(el);
    if (V.n === pages.length - 1) { maj(() => { E.intro = true; }); return aller("choix"); }
    V.n++; maj(() => { E.vus.visite = V.n; });
  },
  // Le principe du mois se montre toujours ; la baguette et les documents peuvent attendre.
  "intro-passer": () => { maj(() => { E.intro = true; }); aller("choix"); },
  "intro-avant": () => { V.n = Math.max(0, V.n - 1); rendre(); },
"intro-raccourci": (d, el) => {
    const Q = RACCOURCIS.find((r) => r.id === d.v); if (!Q || (V.mode && V.mode !== d.v && (V.dit[V.mode] || 0) < RACCOURCIS.find((r) => r.id === V.mode).L.length)) return;
    V.mode = Q.id; vibrer(12); if (V.dit[Q.id]) return rendre(); const suite = () => { V.dit[Q.id] = (V.dit[Q.id] || 0) + 1; vibrer(8); const fini = V.dit[Q.id] >= Q.L.length; if (fini) pluie(18, el); if (nav.page === "intro") rendre(); if (!fini) setTimeout(suite, 460); }; suite();
  },
  // Un toucher suffit : la ligne touchée passe au vert, et les autres suivent toutes seules.
  "intro-essai": (d, el) => {
    if (V.essais[d.v]) return; V.essais[d.v] = 1; vibrer(); pluie(7, el?.querySelector(".etat")); rendre();
    const suite = () => { const x = V.n === 0 && MINI.find(([k]) => !V.essais[k]); if (!x) return; V.essais[x[0]] = 1; vibrer(8); if (nav.page === "intro") rendre(); setTimeout(suite, 520); }; if (!V.lance) { V.lance = true; setTimeout(suite, 520); }
  },
  "intro-generer": (d, el) => { V.genere = true; vibrer([15, 30, 40]); pluie(24, el); rendre(); },
  prenom: (d, el) => maj(() => { E.prenom = el.value.trim().slice(0, 24); }),
  choisir: (d) => { nav.p = { ...nav.p, choisi: d.v }; vibrer(); rendre(); },
  "valider-choix": () => {
    const c = nav.p.choisi ?? E.parcours; if (!c) return;
    if (c === "patrimoine" && !premium()) return aller("abonnement", { depuis: "choix" });
    demarrer(c);
  },
  "lancer-demo": (d) => { maj(() => { E.vus.demo = true; }); entrerDemo(); maj(); aller("patrimoine", {}, { racine: true }); nav.avant = []; if (d?.v) aller(d.v, {}, { racine: d.v === "simuler" }); pluie(20); },
});
export const prixMensuel = () => eur(Math.round(CONFIG.abonnement.mensuel.prix * 100), { clair: true });
