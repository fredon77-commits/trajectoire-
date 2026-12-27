// La baguette magique : elle relit le mois ou le patrimoine, montre ce qui n'a pas l'air à sa place, et ne change rien avant la validation. Puis elle prépare un message à coller dans n'importe quelle IA, et lit sa réponse pour remplir ce qui manque.
import { E, M, maj, photo, id, auj, parcours, noterPatrimoine } from "../etat.js";
import { ausculterMois, ausculterPatrimoine, appliquer } from "../calculs/baguette.js";
import { message, manques, absents } from "../calculs/demande-ia.js";
import { lireReponse, estReponse, proposer, appliquerMois } from "../calculs/reponse-ia.js";
import { reconnaitre } from "../pepite/mots.js";
import * as Catalogue from "../services/catalogue.js";
import { copierVite } from "../services/fichiers.js";
import { poserDocs, apercuLignes, viderLignes, lignesLues } from "./importer-lignes.js";
import { h, ico, eur, agir, bouton, aller, retour, rendre, nav, dire, vibrer, secouer, pluie, pluriel, inter, pastille, calme, dateCourte } from "../ui.js";
import { parle, pepite } from "../pepite.js";

const B = {}, remettre = (ou = "mois") => { for (const k in B) delete B[k]; Object.assign(B, { ou, etape: "scan", non: new Set(), dits: new Map(), voir: new Set(), colle: "", copie: false, faits: 0, P: null, pris: new Set() }); }; remettre();
const epargne = () => parcours() !== "budget", patrimoine = () => parcours() === "patrimoine", OU = { mois: "ton mois", patrimoine: "ton patrimoine" }, note = (i, t) => `<p class="aide">${ico(i, 16)} <span>${t}</span></p>`;
const catalogue = (isin) => (["pret", "partiel"].includes(Catalogue.etat()) ? Catalogue.chercher(isin, { max: 1 }).find((x) => x.ref?.code === isin && x.classe) || null : null);
const relire = (ou) => (ou === "patrimoine" ? ausculterPatrimoine(E, { catalogue }) : ausculterMois(E, M()));
const pretes = (L) => L.filter((t) => (t.choix ? B.dits.has(t.cle) : !B.non.has(t.cle)));

/** Le bouton, en haut, à gauche de la loupe. Il ne bouge pas et ne cache rien : c'est la même taille, avec de l'or et un éclat. */
export const boutonBaguette = (page) => (!M() ? "" : `<button class="rond nu h-bag" data-k="baguette" data-a="baguette" data-v="${patrimoine() && page !== "mois" ? "patrimoine" : "mois"}" aria-label="Baguette magique : tout vérifier, et tout remplir avec mon IA">${ico("wand-sparkles", 22)}</button>`);
/** La carte qui la met en avant : ton IA te connaît, elle met tout le site à jour. */
export const carteIA = () => `<button class="carte bag-carte" data-k="bag-carte" data-a="baguette" data-o="ia"><span class="bag-or" aria-hidden="true">${ico("wand-sparkles", 26)}</span><span><b>Tout mettre à jour avec mon IA</b><small>Elle te connaît déjà ? Un clic prépare le message, et sa réponse met tout le site à jour.</small></span>${ico("chevron-right", 20)}</button>`;

export function baguette() {
  if (!M()) return `<section class="page-baguette"><h1>Baguette magique</h1>${parle("Commence ton mois, et je pourrai tout relire.")}${bouton("Commencer", "aller", { d: { v: "mois", racine: 1 } })}</section>`; const ou = nav.p.v === "patrimoine" && patrimoine() ? "patrimoine" : "mois"; if (B.ou !== ou && B.etape === "rapport") B.ou = ou;
  return `<section class="page-baguette" data-k="bag-${B.etape}">${{ scan, rapport, reponse }[B.etape]()}</section>`;
}
const scan = () => `<h1 class="lecteur">Baguette magique</h1><div class="bag-scan" role="status"><span class="bag-rond">${pepite({ t: 96, humeur: "content" })}<i>${ico("wand-sparkles", 40)}</i></span><b>Je relis ${OU[B.ou]}…</b><small>Rien ne change sans ton accord.</small></div>`;

// --- le rapport --------------------------------------------------------------------------------------------------------
const detailDe = (t) => { if (t.lignes.length < 2 && !(t.lignes[0]?.date && t.lignes[0].nom !== t.nom)) return ""; return B.voir.has(t.cle) ? `<div class="liste">${t.lignes.map((o) => `<div class="ligne-info"><span>${h(o.nom)}${o.date ? `<small>${dateCourte(o.date)}</small>` : ""}</span><b>${eur(o.montant)}</b></div>`).join("")}</div>` : `<button class="lien" data-a="bag-voir" data-v="${h(t.cle)}">Voir ${t.lignes.length > 1 ? `les ${t.lignes.length} lignes` : "la ligne"}</button>`; };
const chemin = (t) => `<span class="bag-va"><s>${h(t.de)}</s>${ico("arrow-right", 15)}<b>${h(t.vers)}</b></span>`;
const sure = (t) => `<div class="mr bag-t" data-k="t-${h(t.cle)}">${inter("bag-oui", !B.non.has(t.cle), h(t.nom), { aide: `${chemin(t)}${eur(t.montant)}${t.dit ? `<br>${h(t.dit)}` : ""}`, d: { v: t.cle } })}${detailDe(t)}</div>`;
const doute = (t) => `<div class="mr bag-t" data-k="t-${h(t.cle)}"><div class="ligne-info"><span><b>${h(t.nom)}</b><small>${t.vers ? chemin(t) : t.de ? `${h(t.de)}<br>` : ""}${h(t.dit)}</small></span><b>${eur(t.montant)}</b></div>${detailDe(t)}<div class="puces">${t.choix.map((c) => `<button class="puce ${B.dits.get(t.cle) === c.v ? "on" : ""}" aria-pressed="${B.dits.get(t.cle) === c.v}" data-a="bag-dit" data-v="${h(t.cle)}" data-o="${h(c.v)}">${h(c.texte)}</button>`).join("")}</div></div>`;
function rapport() {
  const { vus, L } = relire(B.ou), surs = L.filter((t) => !t.choix), douteux = L.filter((t) => t.choix), n = pretes(L).length, autre = B.ou === "mois" ? patrimoine() && E.actifs.length && "patrimoine" : "mois", la = autre ? relire(autre).L.length : 0;
  const dit = !L.length ? `J’ai relu ${pluriel(vus, "ligne")} de ${OU[B.ou]}. ${vus ? "Tout est à sa place." : "Il n’y a encore rien à ranger."}` : `J’ai relu ${pluriel(vus, "ligne")} de ${OU[B.ou]}. ${[surs.length && (surs.length > 1 ? `${surs.length} choses à remettre à leur place` : "1 chose à remettre à sa place"), douteux.length && `${pluriel(douteux.length, "question")} pour toi`].filter(Boolean).join(", et ")}. Rien ne change avant que tu valides.`;
  if (B.ia) return `<h1>Tout mettre à jour avec mon IA</h1>${parle("Ton IA te connaît déjà ? Je prépare le message, elle répond, et je remplis tout le site avec ce qu’elle sait. Toi, tu vérifies.")}${remplir()}
  ${L.length ? `<button class="carte bag-autre" data-k="bag-ranger" data-a="baguette" data-v="${B.ou}">${ico("wand-sparkles", 22)}<span><b>Vérifier ce que j’ai déjà noté</b><small>${pluriel(L.length, "chose")} à regarder dans ${OU[B.ou]}</small></span>${ico("chevron-right", 18)}</button>` : ""}`;
  return `<h1>Baguette magique</h1>${parle(dit)}${L.length ? carteIA() : ""}
  ${surs.length ? `<div class="titre-bloc"><h2>À remettre à ${surs.length > 1 ? "leur" : "sa"} place</h2></div><div class="carte">${surs.map(sure).join("")}</div>` : ""}
  ${douteux.length ? `<div class="titre-bloc"><h2>À vérifier avec toi</h2></div><div class="carte">${douteux.map(doute).join("")}</div>` : ""}
  ${L.length ? bouton(n ? `Corriger (${n})` : "Rien à corriger", "bag-ok", { icone: "check", off: !n }) : vus ? `<div class="etat-vide bag-bien">${pastille("check", 3, 56)}<b>Tout est à sa place</b></div>` : ""}
  ${la ? `<button class="carte bag-autre" data-k="bag-autre" data-a="baguette" data-v="${autre}">${ico("wand-sparkles", 22)}<span><b>Et dans ${OU[autre]}</b><small>${pluriel(la, "chose")} à regarder</small></span>${ico("chevron-right", 18)}</button>` : ""}
  ${remplir()}`;
}

// --- remplir avec son IA ------------------------------------------------------------------------------------------------
const NOMS = { solde: "le solde", montant: "le montant", jour: "le jour", reste: "ce qu’il reste à payer", mensualite: "la mensualité", taux: "le taux", etablissement: "la banque ou la plateforme", quantite: "la quantité", valeur: "ce qu’il vaut", prix_achat: "ce que tu as payé", compte: "le compte", isin: "le code ISIN" };
function remplir() {
  const Q = manques(E, M(), parcours()), n = Q.reduce((t, x) => t + x.quoi.length, 0), v = absents(E, M(), parcours()).reduce((t, x) => t + x.noms.length, 0);
  return `${B.ia ? "" : `<div class="titre-bloc"><h2>Tout mettre à jour avec mon IA</h2></div>`}<div class="carte bag-ia"><p>${n ? `Il manque <b>${pluriel(n, "information")}</b> dans ce que tu as noté, et tu peux encore ajouter bien d’autres choses.` : "Ce que tu as noté est complet. Tu peux encore ajouter bien d’autres choses."} ${v ? "Si une IA te connaît déjà, comme ChatGPT, Claude ou Gemini, elle peut remplir le site à ta place." : ""}</p>
  ${n ? `<details class="det" data-k="bag-manque"><summary><span>Voir ce qui manque</span></summary><div class="liste">${Q.slice(0, 30).map((x) => `<button class="ligne-info" data-a="${x.action[0]}" data-v="${h(x.action[1].v)}"><span><b>${h(x.nom)}</b><small>Il manque ${x.quoi.map((y) => NOMS[y] || y).join(", ")}</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div></details>` : ""}
  <ol class="bag-pas"><li><b>Copie mon message</b>${bouton(B.copie ? "Message copié" : "Copier le message", "bag-copier", { icone: B.copie ? "check" : "copy", cl: B.copie ? "creux" : "plein" })}<small>Il contient les noms que tu as notés, jamais tes montants.</small></li>
  <li><b>Colle-le dans ton IA</b><small>Elle retrouve ce qu’elle sait de toi, te pose ses questions, puis te donne un bloc à copier.</small></li>
  <li><b>Colle sa réponse ici</b><textarea class="saisie" rows="4" data-i="bag-colle" placeholder="MON CAP…" aria-label="La réponse de ton IA" autocomplete="off" spellcheck="false">${h(B.colle)}</textarea>${bouton("Lire la réponse", "bag-lire", { icone: "wand-sparkles", cl: "creux" })}<small>Tu peux aussi la coller dans ta conversation avec Pépite.</small></li></ol>
  ${note("lock", "Je ne parle pas à ton IA : c’est toi qui copies et qui colles. Rien n’est rempli avant ta validation.")}</div>`;
}

// --- sa réponse ------------------------------------------------------------------------------------------------------------
const TITRES = { personne: "Personnes", comptes: "Comptes", revenus: "Revenus", charges: "Charges fixes", depenses: "Dépenses prévues", matelas: "Fin de mois" };
const cochees = () => (B.P?.mois || []).filter((x) => B.pris.has(x.id));
const rangee = (x) => inter("bag-prend", B.pris.has(x.id), h(x.nom), { aide: `${x.etat === "change" ? "Déjà noté autrement : " : ""}${x.dit.map(h).join(", ")}`, d: { v: x.id } });
function duMois() {
  const { mois, refus, avis } = B.P, utiles = mois.filter((x) => x.etat !== "pareil"), pareils = mois.length - utiles.length, groupes = Object.keys(TITRES).map((q) => [q, utiles.filter((x) => x.quoi === q)]).filter(([, L]) => L.length), autres = utiles.some((x) => x.etat === "change");
  return `${avis.map((t) => note("info", h(t))).join("")}${groupes.length ? `<div class="titre-bloc"><h2>Dans ton mois</h2></div>${groupes.map(([q, L]) => `<div class="carte bag-g" data-k="bag-g-${q}"><b class="bag-q">${TITRES[q]}</b>${L.map(rangee).join("")}</div>`).join("")}${autres ? note("info", "Ce que tu avais déjà noté reste tel quel, sauf si tu allumes la ligne.") : ""}` : ""}
  ${pareils ? note("check", `${pluriel(pareils, "ligne")} déjà à jour.`) : ""}
  ${refus.length ? `<details class="carte det bag-non" data-k="bag-refus"><summary><span>${pluriel(refus.length, "ligne")} que je ne peux pas prendre</span></summary>${refus.slice(0, 40).map((x) => `<div class="ligne-info"><span><b>${h(x.texte)}</b><small>${h(x.raison)}</small></span></div>`).join("")}</details>` : ""}`;
}
function reponse() {
  const { mois, patrimoine: L } = B.P, n = mois.filter((x) => x.etat !== "pareil").length + L.length;
  if (lignesLues()) return `<h1>La réponse de ton IA</h1>${apercuLignes()}`; const k = cochees().length;
  return `<h1>La réponse de ton IA</h1>${parle(n ? `J’ai lu ${pluriel(n, "information")} utile${n > 1 ? "s" : ""}. Regarde, puis valide.` : "Je n’ai rien trouvé de nouveau dans cette réponse.")}${duMois()}
  <div class="collant">${bouton(k ? `Tout remplir (${k})` : "Rien à remplir", "bag-remplir", { icone: "check", off: !k })}<button class="lien" data-a="bag-retour">Revenir à la baguette</button></div>`;
}
const icone = (nom, liste) => reconnaitre(nom, liste)?.icone || null, faireMois = (R) => { const P = cochees(), { fait } = appliquerMois(E, M().cle, P, { jour: auj(), id, icone }); for (const r of R || []) if (r.ligne.qui && !E.personnes.some((p) => p.id === r.ligne.qui)) r.ligne.qui = E.personnes[0]?.id; return fait; };
const bravo = (n) => (n ? `${pluriel(n, "ligne")} remplie${n > 1 ? "s" : ""}` : "");
/** Lire une réponse collée, ici ou chez Pépite. false : ce n'en est pas une. */
export function recevoir(texte) {
  if (!estReponse(texte) || !M()) return false; const lu = lireReponse(texte), P = proposer(E, M(), lu, { parcours: parcours(), jour: auj(), id }); if (lu.coupe) P.avis.unshift("La réponse a l’air coupée avant la fin. Tu peux demander à ton IA de continuer, puis recoller le tout.");
  P.refus.unshift(...lu.refus); const ou = B.ou, copie = B.copie; remettre(ou); Object.assign(B, { etape: "reponse", P, copie, pris: new Set(P.mois.filter((x) => x.sur).map((x) => x.id)) }); viderLignes();
  if (P.patrimoine.length) poserDocs([{ id: "ia", nom: "la réponse de ton IA", lu: { ok: true, format: "ia", lignes: P.patrimoine, avis: [], sur: 1, devise: "EUR", date: auj(), monCap: true } }], { avant: duMois, sortie: "bag-retour", arrivee: ou, plus: () => cochees().length, aussi: (R) => bravo(faireMois(R)), fini: () => remettre(ou) });
  return true;
}
const ouvrirReponse = () => { vibrer(); if (nav.page === "baguette") { rendre(); globalThis.scrollTo?.(0, 0); } else aller("baguette", { v: B.ou }); };
const lire = (texte, el) => { if (recevoir(texte)) return ouvrirReponse(); secouer(el || document.querySelector(".bag-ia textarea")); dire(texte.trim() ? "Je ne reconnais pas la réponse. Copie tout le bloc, de MON CAP jusqu’à FIN." : "Colle d’abord la réponse de ton IA.", { ton: "non" }); };
/** Chez Pépite : la réponse de l'IA collée dans la conversation part ici, tout entière. */
export const collee = (texte) => { if (!recevoir(texte)) return false; ouvrirReponse(); return true; };

let minuteur = null;
agir({
  baguette: (d, el) => {
    const ou = (d.v || nav.pile[0]?.page) === "patrimoine" && patrimoine() ? "patrimoine" : "mois", ici = nav.page === "baguette"; remettre(ou); viderLignes(); vibrer(12); if (d.o === "ia") { B.ia = true; B.etape = "rapport"; } if (ou === "patrimoine") Catalogue.ouvrir(() => {}).then(() => { if (nav.page === "baguette" && B.etape === "rapport") rendre(); }).catch(() => {});
    if (ici) { nav.p.v = ou; nav.p.o = d.o; rendre(); globalThis.scrollTo?.(0, 0); } else aller("baguette", { v: ou, o: d.o }); clearTimeout(minuteur); const fin = () => { if (B.etape !== "scan") return; B.etape = "rapport"; if (nav.page === "baguette") rendre(); }; if (calme()) fin(); else minuteur = setTimeout(fin, 1100); void el;
  },
  "bag-voir": (d) => { B.voir.add(d.v); rendre(); }, "bag-oui": (d) => { if (!B.non.delete(d.v)) B.non.add(d.v); vibrer(8); rendre(); }, "bag-dit": (d) => { if (B.dits.get(d.v) === d.o) B.dits.delete(d.v); else B.dits.set(d.v, d.o); vibrer(8); rendre(); },
  "bag-ok": (d, el) => {
    const L = pretes(relire(B.ou).L); if (!L.length) return; const r = photo(); let n = 0; maj(() => { n = appliquer(E, M().cle, L.map((t) => ({ t, v: t.choix ? B.dits.get(t.cle) : null })), { id, jour: auj(), epargne: epargne() }); if (B.ou === "patrimoine") noterPatrimoine(); });
    B.dits.clear(); B.voir.clear(); vibrer(); if (n) pluie(18, el); rendre(); dire(n ? `${pluriel(n, "chose")} remise${n > 1 ? "s" : ""} à ${n > 1 ? "leur" : "sa"} place` : "C’est retenu, je n’en parle plus", { annuler: r });
  },
  "bag-copier": async (d, el) => { const suite = copierVite(message(E, M(), parcours(), auj())); vibrer(); const ok = await suite; if (!ok) { secouer(el); return dire("Ton navigateur refuse la copie. Touche encore, ou essaie depuis un autre navigateur.", { ton: "non" }); } B.copie = true; rendre(); dire("Copié. Colle-le maintenant dans ton IA"); },
  "bag-colle": (d, el) => { B.colle = el.value; if (el.value.length > 40 && /^\s*FIN\s*[`\s]*$/im.test(el.value) && recevoir(el.value)) ouvrirReponse(); }, "bag-lire": (d, el) => lire(document.querySelector(".bag-ia textarea")?.value ?? B.colle, el),
  "bag-prend": (d) => { if (!B.pris.delete(d.v)) B.pris.add(d.v); vibrer(8); rendre(); }, "bag-retour": () => { const ia = B.ia; viderLignes(); remettre(B.ou); B.ia = ia; B.etape = "rapport"; if (nav.page === "baguette") rendre(); else retour(); globalThis.scrollTo?.(0, 0); },
  "bag-remplir": (d, el) => { const ou = B.ou, r = photo(); let n = 0; if (!cochees().length) return; maj(() => { n = faireMois(); }); remettre(ou); vibrer(); if (n) pluie(20, el); aller(ou, {}, { racine: true }); dire(bravo(n) || "Rien n’a changé", { annuler: r }); },
});
