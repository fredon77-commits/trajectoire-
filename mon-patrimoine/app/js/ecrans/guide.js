// Pépite sans IA connectée : un guide. Une question, des réponses à toucher (pepite/guide.js). Aucun champ, aucun micro : rien à mal comprendre, et rien ne part.
import { E, M, B, parcours, moisNom, moisReel } from "../etat.js";
import { finDite, finSure, reservePasNotee, somme, prevuVu } from "../calculs/budget.js";
import { h, ico, eur, agir, bouton, rendre, fermer, faire, calme, vibrer, pastille } from "../ui.js";
import { pepite } from "../pepite.js";

import { FAQ, visible } from "../contenu/faq.js";
import { notion, ficheAide } from "../services/assistant.js";
import * as Cerveau from "../services/cerveau.js";
import * as IA from "../services/ia.js";
import { ACTIONS, executer } from "../pepite/actions.js";
import { noeud, sansInvite } from "../pepite/guide.js";
import { ouvertes } from "../pepite/idees.js";
import { importPermis } from "./importer.js"; import { lienSansIA } from "./bascule.js";
import { riche, source, besoinDeParler } from "./aide.js";
import { mesIdees, carteIdee } from "./pepite-accueil.js"; import { prudenceDe } from "./mois.js";

const G = { fil: [], ici: "accueil", tour: 0, attente: false, annonce: "", choix: null };
const X = () => { const p = parcours() || "budget"; const m = M(), ici = m?.genere && m.cle === moisReel() && p !== "budget" ? B() : null, gele = ici?.gelReste || 0, mettre = gele ? 0 : ici?.aMettre || 0; return { E, m, p, permis: importPermis(), faqs: FAQ.filter((f) => visible(f, p)), mettre, mettre_: eur(mettre), gele, gele_: eur(gele), gelDca: !!ici?.gelDca, prudent: mettre > 0 ? prudentDit(m) : null }; };
// Le même avertissement que la carte de l'épargne : le début du mois d'après commence parfois avant la paye.
const prudentDit = (m) => { const Q = prudenceDe(m, B()); return Q && parcours() !== "patrimoine" ? { v: Q.v ? Q.v + B().dejaPlace : 0, v_: eur(Q.v), n: Q.n, paye: Q.A.paye.nom } : null; };
/** Repart de zéro, à l'accueil ou sur une question précise (une étape du mois, un placement). */
export function placer(id = "accueil") { Object.assign(G, { fil: [], ici: id, tour: G.tour + 1, attente: false, annonce: "", choix: null }); if (id !== "accueil") G.fil.push({ de: "pepite", texte: noeud(id, X()).texte }); }

// Une réponse écrite pour tout le monde, puis la même avec ses chiffres à elle, quand le mois est rempli.
const chezMoi = (id) => { const m = M(), b = id === "epargne-de-secours" && m?.genere && m.cle === moisReel() ? B() : null, x = b ? b.charges + Math.max(b.budgets, somme(m.depenses, (d) => prevuVu(d))) : 0; return x >= 10000 ? `\n\nChez toi : tes charges et tes dépenses prévues font ${eur(x, { rond: true })} pour un mois entier. Trois mois, c’est environ ${eur(Math.round((3 * x) / 10000) * 10000, { rond: true })}.` : ""; };
const masquer = (t) => (E.reglages.discret ? String(t).replace(/[+\u2212-]?\d[\d\s\u00a0\u202f]*(?:[.,]\d+)?[\s\u00a0\u202f]*€/g, "•••\u00a0€") : String(t));
const ligne = (c, i) => `<button class="ex g-ex" data-a="guide" data-n="${i}" data-k="g${G.fil.length}-${i}">${c.i ? pastille(c.i, c.c || 1, 38) : `<span class="g-rond" aria-hidden="true">${ico("chevron-right", 18)}</span>`}<span>${h(masquer(c.t))}${c.s ? `<small>${h(c.s)}</small>` : ""}</span></button>`;
const tuile = (c, i) => `<button class="g-tuile" data-a="guide" data-n="${i}">${pastille(c.i, c.c || 1, 40)}<b>${h(c.t)}</b></button>`;
const actuels = () => G.choix || noeud(G.ici, X()).choix;

// Son IA répond à tout. La baguette, elle, est déjà en haut de l'écran.
const porteIA = () => `<button class="g-porte" data-a="${IA.possible() ? "ia-connecter" : "mon-ia"}"><span class="g-prise" aria-hidden="true">${ico("plug", 24)}</span><span><b>${IA.possible() ? "Connecter mon IA" : "Poser une question à mon IA"}</b><small>${IA.possible() ? "Pour m’écrire et me poser toutes tes questions" : "ChatGPT, Gemini ou une autre : je prépare ton message"}</small></span>${ico("chevron-right", 20)}</button>`;
// Où on en est, en une phrase, avant de choisir.
function point() {
  const m = M(); if (!m || !E.parcours) return "Je te guide pas à pas. Tu touches, je m’occupe du reste."; if (!m.genere) return "Ton mois se prépare. Tu touches, je te guide.";
  const fini = m.cle < moisReel(), r = B().finApres - reservePasNotee(m, fini); if (fini) return `Fin ${moisNom(m.cle)}, il t${finDite(r, true, finSure(m))} ${eur(Math.abs(r))}.`; return r < 0 ? `Fin ${moisNom(m.cle)}, il te manquerait ${eur(-r)}. On regarde ça ensemble ?` : `Fin ${moisNom(m.cle)}, il te restera ${eur(r)}.`;
}
const bulle = (m, i) => (m.de === "moi" ? `<div class="toi" data-k="gm${i}"><p>${h(masquer(m.texte))}</p></div>` : `<div class="bot" data-k="gm${i}">${riche(m.fiche ? m.texte : masquer(m.texte))}${m.source ? source(m) : ""}${m.va ? bouton(h(m.va[2]), "guide-va", { d: { n: i }, large: false, icone: "arrow-right" }) : ""}</div>`);
export function guide() {
  const vide = !G.fil.length, L = actuels(), x = vide && E.parcours && M() ? ouvertes(mesIdees(), E.vus.pepite).find((y) => y.action?.[0] !== "generer" && !["depots", "etapes"].includes(y.sujet)) : null;
  return `<div class="chat pep guide ${vide ? "vide" : ""}"><div class="chat-tete"><button class="rond nu" data-a="fermer" aria-label="Fermer">${ico("chevron-down", 24)}</button><div><h2>Pépite</h2><small>Ton guide</small></div>${vide ? `<span class="rond vide" aria-hidden="true"></span>` : `<button class="rond nu" data-a="guide-debut" aria-label="Revenir au début">${ico("house", 22)}</button>`}</div>
  <div class="pep-scene" data-k="scene"><div class="aura">${pepite({ t: 168, humeur: G.attente ? "pense" : "content", cl: "bavarde" })}</div></div>
  <div class="chat-fil">${vide ? `<div class="accueil"><h3>${E.prenom ? `Salut ${h(E.prenom)}, on` : "On"} fait quoi ?</h3><p>${h(point())}</p></div><div class="g-portes">${porteIA()}</div>
    <div class="exemples"><small>Choisis, je t’accompagne</small></div><div class="g-tuiles">${L.map(tuile).join("")}</div>${x ? `<div class="exemples"><small>Mon conseil du moment</small></div>${carteIdee(x)}` : ""}`
    : `${G.fil.map(bulle).join("")}${G.attente ? `<div class="bot ecrit" data-k="attente"><i></i><i></i><i></i></div>` : `<div class="exemples g-choix" data-k="choix${G.fil.length}">${L.map(ligne).join("")}<div class="g-pied"><button class="puce" data-a="guide-debut">${ico("house", 16)} Au début</button></div></div>`}`}
  ${vide ? `${besoinDeParler()}${lienSansIA()}` : ""}</div><p class="lu" role="status" data-k="lu">${h(G.annonce)}</p></div>`;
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
  if (c.fiche) { const f = notion(c.fiche); dire_(f ? { texte: sansInvite(f.texte) + chezMoi(c.fiche), source: f.source, verifie: f.verifie, fiche: true } : { texte: "Cette réponse n’est plus là." }); G.choix = suites(freres(f)); rendre(); return montrer(); }
  const tour = ++G.tour; G.attente = true; G.choix = []; rendre(); montrer(); await new Promise((ok) => setTimeout(ok, 0));
  const r = await calculer(c.dit).catch((e) => { console.error(e); return null; }); if (tour !== G.tour) return; G.attente = false;
  dire_({ texte: r?.texte || "Je n’ai pas encore de quoi répondre. Remplis ton mois, et je te le dis." }); G.choix = [...(APRES[c.dit] || []), ...suites()]; rendre(); montrer();
}
// Après un calcul, l'écran où ça se règle.
const APRES = {
  "Où part mon argent ?": [{ t: "Dépenser moins", vers: "moins", i: "scissors", c: 2 }], "Quels sont mes abonnements ?": [{ t: "Voir mes abonnements", va: ["mes-abos", {}], i: "repeat", c: 6 }],
};
agir({
  guide: (d) => { if (G.attente) return; const c = actuels()[+d.n]; if (c) toucher(c); }, "guide-va": (d) => { const v = G.fil[+d.n]?.va; if (v) partir(v); },
  "guide-debut": () => { vibrer(8); placer(); rendre(); document.querySelector(".pep.guide .chat-fil")?.scrollTo({ top: 0, behavior: "instant" }); },
});
