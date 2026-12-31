import { E, maj, photo, id, auj, noterPatrimoine } from "../etat.js";
import { simuler } from "../calculs/effets.js";
import { instantane } from "../services/cours.js";
import { h, ico, eur, pct, agir, faire, barre, bouton, champ, montant, rendre, ouvrir, fermer, feuille, confirmer, vibrer, secouer, dire, nav } from "../ui.js";

// « Ce qui a bougé » : la même carte à la voix et au doigt. Les chiffres viennent de calculs/effets.js, jamais d'ici.
const VUES = 3, S = { tout: {}, f: null };
const parts = (q) => (E.reglages.discret ? "•••" : q.toLocaleString("fr-FR", { maximumFractionDigits: Math.abs(q) >= 1 ? 4 : 8 }).replace("-", "\u2212"));
const lu = (v, unite, o) => (v === null || v === undefined ? "" : unite === "parts" ? parts(v) : unite === "pct" ? (E.reglages.discret ? "•••" : pct(v, { d: 2 })) : unite === "eur" || !unite ? eur(v, o) : String(v));
const SIGNES = ["encaisse", "gain"], meme = (l) => l.avant !== null && l.avant !== undefined && l.avant === l.apres;
const ton = (l) => (SIGNES.includes(l.cle) && l.apres ? (l.apres > 0 ? "plus" : "moins") : "");
// Ce qui manque se donne en touchant « à compléter » (completer.js). Sans rien à demander, c'est une règle que l'appli ne connaît pas : elle dit qu'elle ne calcule pas.
const manque = (l, cle, t) => { const x = l.completer; return `<button class="lien" data-a="completer" data-c="${h(cle)}" data-q="${h(x.quoi.join(","))}"${Object.entries({ v: x.actif, op: x.op, an: x.annee, qui: x.qui }).filter(([, v]) => v).map(([k, v]) => ` data-${k}="${h(v)}"`).join("")}>${t}</button>`; };
function ligne(l, cle) {
  const o = SIGNES.includes(l.cle) ? { signe: true } : {}, vide = l.apres === null || l.apres === undefined, nom = `<span><b>${h(l.nom)}</b>${l.estime ? `<em>estimation</em>` : ""}${l.note ? `<small>${h(l.note)}</small>` : ""}${l.lien ? `<a class="lien" href="${h(l.lien)}" target="_blank" rel="noopener">Voir la fiche officielle</a>` : ""}${l.completer && !vide ? manque(l, cle, "Préciser") : ""}</span>`;
  if (vide) return `<li data-k="b-${h(l.cle)}">${nom}<span class="bo-v doux">${l.completer ? manque(l, cle, "à compléter") : "pas calculé"}</span></li>`;
  return `<li data-k="b-${h(l.cle)}">${nom}<span class="bo-v">${meme(l) ? `<b>${lu(l.apres, l.unite, o)}</b><small>ne change pas</small>` : `${l.avant === null || l.avant === undefined ? "" : `<s>${lu(l.avant, l.unite, o)}</s><i>${ico("arrow-right", 15)}<span class="lu">devient</span></i>`}<b class="${ton(l)}">${lu(l.apres, l.unite, o)}</b>`}</span></li>`;
}
// Première saisie : rien n'a monté ni baissé, on vient de le dire. Ces charges donnent leur total sur un an.
function dites(lignes) {
  const C = lignes.find((l) => l.cle === "charges"); return C && !C.avant ? lignes.map((l) => (l.cle === "an" ? { ...l, nom: "Tes charges sur un an" } : l)) : lignes;
}
// Trois lignes d'abord : ce qui vient de changer, puis un impôt s'il y en a un (ou s'il n'est pas calculé), puis le compte qui a bougé, et toujours le grand chiffre. Le reste attend derrière « Voir tout ».
function essentiel(L) {
  const N = VUES + (L.some((l) => l.garde) ? 1 : 0); if (L.length <= N) return L; const net = L.find((l) => l.cle === "net"), rang = (l) => (l === L[0] ? 0 : l.cle === "impot" && l.apres !== 0 ? 1 : l.cle === "argent" ? 2 : 3), R = L.filter((l) => l !== net).map((l, i) => [rang(l), i, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, N - (net ? 1 : 0)).map((x) => x[2]);
  return L.filter((l) => l === net || R.includes(l));
}
/** Les lignes avant, après. cle sépare deux cartes ouvertes en même temps (une par message de Pépite). */
export function bouge(brutes, cle = "f") {
  const lignes = dites(brutes), tout = S.tout[cle], L = tout ? lignes : essentiel(lignes); if (!lignes.length) return "";
  return `<div class="bouge"><ul>${L.map((l) => ligne(l, cle)).join("")}</ul>${lignes.length > essentiel(lignes).length ? `<button class="lien" data-a="bouge-tout" data-v="${h(cle)}" aria-expanded="${!!tout}">${tout ? "Voir moins" : `Voir tout (${lignes.length})`}</button>` : ""}</div>`;
}
/** Une seule phrase, pour la voix : ce qui compte le plus, dans l'ordre de la carte. */
export function phrase(titre, lignes) {
  const D = dites(lignes).filter((l) => l.apres !== null && l.apres !== undefined && !meme(l)).slice(0, 3).map((l) => (l.cle === "encaisse" ? `${lu(Math.abs(l.apres - (l.avant || 0)), "eur")} de ${l.apres >= (l.avant || 0) ? "gain" : "perte"}` : l.cle === "impot" ? `impôt estimé à ${lu(l.apres, l.unite)}` : `${l.cle === "net" ? "ce que tu possèdes vraiment" : l.nom.toLowerCase()} ${l.avant === null || l.avant === undefined ? "à" : `passe à`} ${lu(l.apres, l.unite)}`));
  return `${titre.replace(/[.!]?$/, "")}${D.length ? ` : ${D.length > 1 ? `${D.slice(0, -1).join(", ")} et ${D.at(-1)}` : D[0]}` : ""}.`;
}
const env = (v) => (v === null ? "à compléter" : v ? `≈\u00a0${eur(v, { rond: true })}` : "0\u00a0€"), DEDANS = { pea: "Tant que l’argent reste dans le PEA, il n’y a pas d’impôt.", "assurance-vie": "Tant que l’argent reste dans l’assurance vie, il n’y a pas d’impôt.", per: "Tant que l’argent reste dans le PER, il n’y a pas d’impôt." };
/** Une vente en brut, impôt et net, avec le bouclier : la part de la mise déjà revenue. v : ce que rend simuler().vente. court : dans la feuille, avant de valider. */
export function carteVente(v, { court = false } = {}) {
  if (!v) return ""; const p = v.mise ? Math.min(999, v.recupere < v.mise ? 99 : 999, Math.round((v.recupere / v.mise) * 100)) : null;
  return `<div class="bo-vente" data-k="vente"><p class="fi-res"><span><small>Brut</small><b>${eur(v.brut)}</b></span><span><small>Impôt estimé</small><b>${env(v.impot)}</b></span><span class="fort"><small>Net estimé</small><b>${v.net === null ? "à compléter" : v.impot ? `≈\u00a0${eur(v.net, { rond: true })}` : eur(v.net)}</b></span></p>${v.dedans ? `<p class="aide">${ico("info", 16)} <span>${DEDANS[v.dedans]}</span></p>` : ""}
  ${court || p === null ? "" : `<div class="bo-bouclier"><p><span>${ico("shield-check", 18)} Bouclier</span><b>${pct(p)}</b></p>${barre(p, { cl: p >= 100 ? "verte" : "", nom: `Mise récupérée à ${pct(p)}` })}<small>${v.recupere >= v.mise ? `Tu as récupéré toute ta mise${v.recupere > v.mise ? `, et ${eur(v.recupere - v.mise)} de plus` : ""}.` : `${eur(v.recupere)} récupérés sur ${eur(v.mise)} investis.`}</small></div>`}
  ${court ? "" : `${v.gain === null ? "" : `<p class="bo-l"><span>${v.gain < 0 ? "Perte" : v.retrait ? "Gain" : "Profit"} ${v.retrait ? "compris dans ce retrait" : "sur cette vente"}</span><b class="${v.gain < 0 ? "moins" : v.gain > 0 ? "plus" : ""}">${eur(v.gain, { signe: true })}</b></p>${v.crypto ? `<p class="aide">${ico("info", 16)} <span>C’est ton gain sur cette ligne. Pour l’impôt, la règle compte toutes tes cryptos ensemble : le gain du compteur crypto peut donc être différent.</span></p>` : ""}`}${v.an ? `<p class="bo-l"><span>Impôt de ${v.annee}, avec tes autres ventes</span><b>${env(v.an)}</b></p>` : ""}<button class="lien" data-a="bo-regle" data-v="${h(v.pf)}">Comprendre cet impôt</button>`}</div>`;
}
const vue = () => {
  const { titre, lignes, notes = [], vente = null } = S.f, dite = phrase(titre, lignes);
  return feuille("Ce qui a bougé", `<p class="bo-dit">${ico("check", 18)}<span>${h(titre)}</span></p>${notes.map((t) => `<p class="op-dit">${ico("info", 18)}<span>${h(t)}</span></p>`).join("")}${carteVente(vente)}${bouge(lignes)}<p class="lu" role="status">${h(dite)}</p>`,
    { pied: `<div class="duo">${bouton("Annuler", "bouge-annuler", { cl: "creux", icone: "undo-2" })}${bouton("C’est bon", "fermer")}</div>` });
};
/** Montre la carte après un geste au doigt. annuler : le retour en arrière donné par photo(). */
export function montrer(f) { S.f = { ...f }; S.tout.f = false; ouvrir("bouge", vue, { petite: true }); }
/** Refait le geste de la carte ouverte avec une information en plus : on revient en arrière, on écrit l'information, on rejoue. Faux s'il n'y a rien à refaire. */
export function refaire(ecrire) {
  const f = S.f; if (!f?.annuler || !f.geste || !nav.feuilles.some((x) => x.cle === "bouge" && !x.sort)) return false;
  f.annuler(); const annuler = photo(); let s; maj(() => { ecrire(E); s = essai(f.geste); if (s.ok) { s.appliquer(E); f.aussi?.(); } noterPatrimoine(); }); S.f = { ...f, lignes: s.ok ? s.lignes : f.lignes, vente: s.ok ? s.vente : f.vente, annuler }; rendre(); return true;
}
agir({
  "bouge-tout": (d) => { S.tout[d.v] = !S.tout[d.v]; rendre(); },
  "bo-regle": (d) => { fermer("bouge"); setTimeout(() => faire("fiscalite-pf", { v: d.v }), 200); },
  "bouge-annuler": () => { const f = S.f?.annuler; S.f.annuler = null; f?.(); fermer("bouge"); },
});

// --- un geste au doigt ------------------------------------------------------------------------------------------
// Tout passe par simuler() : ce qui manque se demande, ce qui surprend se vérifie, puis la carte dit ce qui a bougé.
export const essai = (geste) => simuler(E, geste, { jour: auj(), id, cours: instantane() });
const DOUTES = ["doublon", "prix-loin", "plafond", "pea-jeune", "global-et-detail", "frais"];
const MANQUE = { actif: () => "Je ne trouve plus cette ligne.", montant: () => "Il manque le montant.", quantite: () => "Il manque la quantité.", prix: () => "Il manque le prix.", argent: () => "Dis-moi quel compte bouge, ou « Je ne sais pas ».", solde: (s) => `Il manque le vrai solde de « ${s.compte?.nom || "ce compte"} ».`, recu: () => "Combien en as-tu reçu ?", contre: () => "Contre quelle crypto ?", quoi: () => "Dis-moi d’où vient la différence.", depasse: (s) => `C’est plus que ce que tu as${typeof s.possede === "number" ? ` : ${s.enEuros ? eur(s.possede) : parts(s.possede)}` : ""}.` };
export const pourquoi = (s) => s.refus || MANQUE[s.manque[0]]?.(s) || "Il manque une information.";
export const avecDoute = (D, suite, mots = {}) => (D.length ? confirmer({ titre: "Je vérifie avec toi", texte: D.join(" "), oui: "Oui, c’est bien ça", ton: "plein", ...mots }, suite) : suite());
export const refuser = (el, texte) => { if (el) secouer(el); dire(texte, { ton: "non" }); };
/** Enregistre un geste déjà simulé. titre : ce qui vient d'être fait. fin(s) : fermer la feuille, fêter. carte : false pour un simple message. */
export function passer(el, s, { titre, fin, aussi, carte = true, doutes = [] }) {
  if (!s.ok) return refuser(el, pourquoi(s)); const vu = s.alertes.filter((a) => DOUTES.includes(a.cle)), notes = s.alertes.filter((a) => !DOUTES.includes(a.cle)).map((a) => a.texte);
  avecDoute([...vu.map((a) => a.texte), ...doutes], () => {
    const annuler = photo(); maj(() => { s.appliquer(E); aussi?.(); noterPatrimoine(); }); vibrer([12, 30, 20]); fin?.(s);
    if (carte && s.lignes.length) montrer({ titre, lignes: s.lignes, vente: s.vente, notes, annuler, geste: s.geste, aussi }); else dire(titre, { annuler });
  });
}
// D'où vient l'argent, où il va : le choix probable est coché, un doigt suffit pour en changer.
export function champArgent(s, sens, { solde = null, choisi = null } = {}) {
  if (!s.argents.length) return ""; const on = choisi ?? s.argent ?? null, L = [...s.argents, { id: "rien", nom: "Je ne sais pas", solde: null }], court = s.manque[0] === "solde";
  return `<div class="champ argent" data-k="argent"><span class="et">${sens > 0 ? "Où est allé l’argent ?" : "D’où vient l’argent ?"}</span><div class="puces" role="radiogroup" aria-label="${sens > 0 ? "Où est allé l’argent" : "D’où vient l’argent"}">${L.map((x) => `<button type="button" class="puce ${on === x.id ? "on" : ""}" role="radio" aria-checked="${on === x.id}" data-a="arg-choix" data-v="${h(x.id)}">${h(x.nom)}</button>`).join("")}</div>${on === "rien" ? "<small>Je note l’opération, sans toucher à tes comptes.</small>" : ""}</div>
  ${court ? champ(`Le vrai solde de « ${h(s.compte?.nom || "ce compte")} » avant cette opération`, montant("arg-solde", solde, { nom: "Solde du compte" }), `Je n’y vois que ${eur(s.possede || 0)}.`) : ""}`;
}
