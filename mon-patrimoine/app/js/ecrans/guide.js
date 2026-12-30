// Pépite sans IA connectée : un guide. Une question, des réponses à toucher (pepite/guide.js). Aucun champ, aucun micro : rien à mal comprendre, et rien ne part.
import { E, M, B, parcours, moisNom, moisReel } from "../etat.js";
import { finDite, finSure, reservePasNotee } from "../calculs/budget.js";
import { h, ico, eur, agir, bouton, rendre, fermer, faire, calme, vibrer, pastille } from "../ui.js";
import { pepite } from "../pepite.js";
import { appareil } from "../grand.js";
import { FAQ, visible } from "../contenu/faq.js";
import { notion, ficheAide } from "../services/assistant.js";
import * as Cerveau from "../services/cerveau.js";
import * as IA from "../services/ia.js";
import { ACTIONS, executer } from "../pepite/actions.js";
import { noeud, sansInvite } from "../pepite/guide.js";
import { ouvertes } from "../pepite/idees.js";
import { importPermis } from "./importer.js";
import { riche, source, besoinDeParler } from "./aide.js";
import { mesIdees, carteIdee } from "./pepite-accueil.js";

const G = { fil: [], ici: "accueil", tour: 0, attente: false, annonce: "", choix: null };
const X = () => { const p = parcours() || "budget"; return { E, m: M(), p, permis: importPermis(), faqs: FAQ.filter((f) => visible(f, p)) }; };
/** Repart de zéro, à l'accueil ou sur une question précise (une étape du mois, un placement). */
export function placer(id = "accueil") { Object.assign(G, { fil: [], ici: id, tour: G.tour + 1, attente: false, annonce: "", choix: null }); if (id !== "accueil") G.fil.push({ de: "pepite", texte: noeud(id, X()).texte }); }

const masquer = (t) => (E.reglages.discret ? String(t).replace(/[+\u2212-]?\d[\d\s\u00a0\u202f]*(?:[.,]\d+)?[\s\u00a0\u202f]*€/g, "•••\u00a0€") : String(t));
const ligne = (c, i) => `<button class="ex g-ex" data-a="guide" data-n="${i}" data-k="g${G.fil.length}-${i}">${c.i ? pastille(c.i, c.c || 1, 38) : `<span class="g-rond" aria-hidden="true">${ico("chevron-right", 18)}</span>`}<span>${h(masquer(c.t))}${c.s ? `<small>${h(c.s)}</small>` : ""}</span></button>`;
const tuile = (c, i) => `<button class="g-tuile" data-a="guide" data-n="${i}">${pastille(c.i, c.c || 1, 40)}<b>${h(c.t)}</b></button>`;
const actuels = () => G.choix || noeud(G.ici, X()).choix;

// Les deux grandes portes : la baguette remplit tout, l'IA connectée répond à tout.
const porteBaguette = () => (!M() ? "" : `<button class="g-porte or" data-a="baguette" data-o="ia"><span class="bag-or" aria-hidden="true">${ico("wand-sparkles", 26)}</span><span><b>Tout remplir avec mon IA</b><small>La baguette magique : un message à copier, sa réponse à coller</small></span>${ico("chevron-right", 20)}</button>`);
const porteIA = () => `<button class="g-porte" data-a="ia-connecter"><span class="g-prise" aria-hidden="true">${ico("plug", 24)}</span><span><b>Connecter mon IA</b><small>${IA.possible() ? "Pour m’écrire et me poser toutes tes questions" : "Pour poser une question à l’IA que tu utilises"}</small></span>${ico("chevron-right", 20)}</button>`;
// Où on en est, en une phrase, avant de choisir.
function point() {
  const m = M(); if (!m || !E.parcours) return "Je te guide pas à pas. Tu touches, je m’occupe du reste."; if (!m.genere) return "Ton mois se prépare. Tu touches, je te guide.";
  const fini = m.cle < moisReel(), r = B().finApres - reservePasNotee(m, fini); if (fini) return `Fin ${moisNom(m.cle)}, il t${finDite(r, true, finSure(m))} ${eur(Math.abs(r))}.`; return r < 0 ? `Fin ${moisNom(m.cle)}, il te manquerait ${eur(-r)}. On regarde ça ensemble ?` : `Fin ${moisNom(m.cle)}, il te restera ${eur(r)}.`;
}
const bulle = (m, i) => (m.de === "moi" ? `<div class="toi" data-k="gm${i}"><p>${h(masquer(m.texte))}</p></div>` : `<div class="bot" data-k="gm${i}">${riche(m.fiche ? m.texte : masquer(m.texte))}${m.source ? source(m) : ""}${m.va ? bouton(h(m.va[2]), "guide-va", { d: { n: i }, large: false, icone: "arrow-right" }) : ""}</div>`);
export function guide() {
  const vide = !G.fil.length, L = actuels(), x = vide && E.parcours && M() ? ouvertes(mesIdees(), E.vus.pepite).find((y) => y.action?.[0] !== "generer") : null;
  return `<div class="chat pep guide ${vide ? "vide" : ""}"><div class="chat-tete"><button class="rond nu" data-a="fermer" aria-label="Fermer">${ico("chevron-down", 24)}</button><div><h2>Pépite</h2><small>Ton guide, sur ton ${appareil()}</small></div>${vide ? `<span class="rond vide" aria-hidden="true"></span>` : `<button class="rond nu" data-a="guide-debut" aria-label="Revenir au début">${ico("house", 22)}</button>`}</div>
  <div class="pep-scene" data-k="scene"><div class="aura">${pepite({ t: 168, humeur: G.attente ? "pense" : "content", cl: "bavarde" })}</div></div>
  <div class="chat-fil">${vide ? `<div class="accueil"><h3>${E.prenom ? `Salut ${h(E.prenom)}, on` : "On"} fait quoi ?</h3><p>${h(point())}</p></div><div class="g-portes">${porteBaguette()}${porteIA()}</div>
    <div class="exemples"><small>Choisis, je t’accompagne</small></div><div class="g-tuiles">${L.map(tuile).join("")}</div>${x ? `<div class="exemples"><small>Mon conseil du moment</small></div>${carteIdee(x)}` : ""}`
    : `${G.fil.map(bulle).join("")}${G.attente ? `<div class="bot ecrit" data-k="attente"><i></i><i></i><i></i></div>` : `<div class="exemples g-choix" data-k="choix${G.fil.length}">${L.map(ligne).join("")}<div class="g-pied"><button class="puce" data-a="guide-debut">${ico("house", 16)} Au début</button><button class="puce" data-a="ia-connecter">${ico("plug", 16)} Connecter mon IA</button></div></div>`}`}
  ${vide ? besoinDeParler() : ""}</div><p class="lu" role="status" data-k="lu">${h(G.annonce)}</p></div>`;
}
// La réponse se lit depuis la question touchée : elle remonte en haut, les choix suivent dessous.
const montrer = () => requestAnimationFrame(() => { const f = document.querySelector(".pep.guide .chat-fil"), t = f && [...f.querySelectorAll(".toi")].at(-1); if (!f) return; const y = t ? f.scrollTop + t.getBoundingClientRect().top - f.getBoundingClientRect().top - 10 : 0; f.scrollTo({ top: y, behavior: calme() ? "instant" : "smooth" }); });
const dire_ = (m) => { G.fil.push({ de: "pepite", ...m }); if (G.fil.length > 40) G.fil.splice(0, 2); G.annonce = masquer(m.texte); };
/** Une question dont l'appli calcule la réponse : la même phrase et le même moteur que partout ailleurs, sans rien écrire. */
export async function calculer(q) {
  const r = await Cerveau.demanderPlan(q, { page: "mois", maintenant: new Date(), historique: [], essai: true });
  if (r.reponse) return { texte: sansInvite(r.reponse.texte) };
  if (r.question || !r.actions?.length || r.actions.some((a) => ACTIONS[a.nom]?.risque !== "lire")) return null;
  const f = executer(r.actions); return { texte: sansInvite([...f.faits, ...f.rates].map((x) => x.phrase).join(" ")) };
}
const partir = ([nom, p]) => { fermer("pepite"); setTimeout(() => faire(nom, { ...p }, document.body), 60); };
async function toucher(c) {
  vibrer(8); if (c.va) return partir(c.va); G.fil.push({ de: "moi", texte: c.t });
  if (c.vers) { G.ici = c.vers; G.choix = null; const n = noeud(c.vers, X()); dire_({ texte: n.texte }); rendre(); return montrer(); }
  // Après une réponse, les questions voisines sont celles du même menu, pas celles qui partagent un mot. En cas d’urgence, les aides d’abord.
  const freres = (f) => { const L = noeud(G.ici, X()).choix.filter((y) => y.fiche && y.fiche !== c.fiche && !G.fil.some((m) => m.de === "moi" && m.texte === y.t)).map((y) => ({ id: y.fiche, q: y.t })); return ficheAide(c.fiche) || L.length < 2 || G.ici.startsWith("theme:") ? f?.suites : L; };
  const suites = (L = []) => [...L.slice(0, 3).map((f) => ({ t: f.q, fiche: f.id })), { t: "Une autre question", vers: G.ici, i: "undo-2", c: 6 }];
  if (c.fiche) { const f = notion(c.fiche); dire_(f ? { texte: sansInvite(f.texte), source: f.source, verifie: f.verifie, fiche: true } : { texte: "Cette réponse n’est plus là." }); G.choix = suites(freres(f)); rendre(); return montrer(); }
  const tour = ++G.tour; G.attente = true; G.choix = []; rendre(); montrer(); await new Promise((ok) => setTimeout(ok, 0));
  const r = await calculer(c.dit).catch((e) => { console.error(e); return null; }); if (tour !== G.tour) return; G.attente = false;
  dire_({ texte: r?.texte || "Je n’ai pas encore de quoi répondre. Remplis ton mois, et je te le dis." }); G.choix = [...(APRES[c.dit] || []), ...suites()]; rendre(); montrer();
}
// Après un calcul, l'écran où ça se règle.
const APRES = {
  "Où part mon argent ?": [{ t: "Dépenser moins", vers: "moins", i: "scissors", c: 2 }], "Quels sont mes abonnements ?": [{ t: "Voir mes abonnements", va: ["mes-abos", {}], i: "repeat", c: 6 }],
  "Combien je peux mettre de côté ?": [{ t: "Mettre de côté", vers: "cote", i: "piggy-bank", c: 3 }], "Combien de dividendes cette année ?": [{ t: "Noter un dividende reçu", va: ["div-pepite", {}], i: "hand-coins", c: 5 }],
  "Combien vaut mon patrimoine ?": [{ t: "Voir mon patrimoine", va: ["aller", { v: "patrimoine", racine: 1 }], i: "gem", c: 4 }],
};
agir({
  guide: (d) => { if (G.attente) return; const c = actuels()[+d.n]; if (c) toucher(c); }, "guide-va": (d) => { const v = G.fil[+d.n]?.va; if (v) partir(v); },
  "guide-debut": () => { vibrer(8); placer(); rendre(); document.querySelector(".pep.guide .chat-fil")?.scrollTo({ top: 0, behavior: "instant" }); },
});
export { G as GUIDE };
