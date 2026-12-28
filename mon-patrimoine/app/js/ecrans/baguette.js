// La baguette magique : elle relit le mois ou le patrimoine, montre ce qui n'a pas l'air à sa place, et ne change rien avant la validation. Puis elle prépare un message à coller dans n'importe quelle IA, et lit sa réponse pour remplir ce qui manque.
import { E, M, maj, photo, id, auj, parcours, noterPatrimoine, bilanDe, moisNom, deMois, moisReel } from "../etat.js";
import { ausculterMois, ausculterPatrimoine, appliquer } from "../calculs/baguette.js";
import { message, manques, absents } from "../calculs/demande-ia.js";
import { lireReponse, estMessage, estReponse, proposer, appliquerMois, peser, finAvec, retenir } from "../calculs/reponse-ia.js";
import { rythmeDit, tour } from "../calculs/rythme.js";
import { decaler, moisModele, moisSuivant, prevuVu } from "../calculs/budget.js";
import { nu, reconnaitre } from "../pepite/mots.js";
import * as Catalogue from "../services/catalogue.js";
import { copierVite } from "../services/fichiers.js";
import { garder, versions, revenirA, apresRetour } from "../services/versions.js";
import { poserDocs, apercuLignes, viderLignes, lignesLues } from "./importer-lignes.js";
import { h, ico, eur, agir, bouton, aller, retour, rendre, nav, dire, faire, fermer, vibrer, secouer, pluie, pluriel, inter, segments, calme, dateCourte, confirmer } from "../ui.js";
import { parle, pepite } from "../pepite.js";
import { validerRemplies, sorties, toutVert } from "./etapes.js";
import { lireTable } from "../calculs/table-ia.js";

const B = {}, remettre = (ou = "mois") => { for (const k in B) delete B[k]; Object.assign(B, { ou, etape: "scan", non: new Set(), dits: new Map(), voir: new Set(), colle: "", copie: false, faits: 0, P: null, pris: new Set(), choix: new Map() }); }; remettre();
const epargne = () => parcours() !== "budget", patrimoine = () => parcours() === "patrimoine", OU = { mois: "ton mois", patrimoine: "ton patrimoine" }, note = (i, t) => `<p class="aide">${ico(i, 16)} <span>${t}</span></p>`;
export const catalogue = (isin) => (["pret", "partiel"].includes(Catalogue.etat()) ? Catalogue.chercher(isin, { max: 1 }).find((x) => x.ref?.code === isin && x.classe) || null : null);
const relire = (ou) => (ou === "patrimoine" ? ausculterPatrimoine(E, { catalogue }) : ausculterMois(E, M()));
const grand = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// --- quel mois remplir ? ------------------------------------------------------------------------------------------------
// Un mois qui se prépare se remplit tel quel. Un mois lancé est déjà juste : en fin de mois, la baguette prépare le suivant et ne touche à rien. Le premier est celui qu'elle choisit, l'autre reste au choix.
function cibles() {
  const m = M(), reel = moisReel(); if (!m) return []; if (!m.genere) return m.cle > reel && E.mois[reel]?.genere ? [m.cle, reel] : [m.cle]; const ici = m.cle < reel ? reel : m.cle; if (!E.mois[ici]?.genere) return [ici];
  const apres = decaler(ici, 1); return ici === reel && +auj().slice(8) > 20 ? [apres, ici] : [ici, apres];
}
const cible = () => { const L = cibles(); return L.includes(B.cible) ? B.cible : L[0]; };
// Le mois visé, ou celui qu'il serait une fois ouvert : il n'est créé qu'à la validation.
function moisVise() {
  const k = cible(); if (!k || E.mois[k]) return E.mois[k]; const de = moisModele(Object.keys(E.mois), k), marque = `${k} ${de} ${E.mois[de].charges.length} ${E.mois[de].revenus.length} ${E.mois[de].depenses.length} ${E.mois[de].comptes.length}`;
  if (B.neuf?.marque !== marque) B.neuf = { marque, m: { ...moisSuivant(E.mois[de], k), reprise: de } }; return B.neuf.m;
}
const lance = () => !!E.mois[cible()]?.genere, fin = (X) => bilanDe(X.mois[cible()]).finApres, debut = (k) => k > moisReel() || (+auj().slice(8) <= 8 && !E.mois[k]?.partiel);
const choixMois = () => { const L = cibles(), k = cible(); return L.length < 2 ? "" : `<div class="bag-mois"><b>Quel mois remplir ?</b>${segments("bag-mois", [...L].sort().map((x) => [x, grand(moisNom(x))]), k, { nom: "Quel mois remplir" })}<small>${lance() ? `${grand(moisNom(k))} est déjà lancé : je te montre ce que chaque ligne change avant de valider.` : `${grand(moisNom(L.find((x) => x !== k)))} est déjà lancé, je n’y touche pas. Tout entre dans ${moisNom(k)}.`}</small></div>`; };

const pretes = (L) => L.filter((t) => (t.choix ? B.dits.has(t.cle) : !B.non.has(t.cle)));

/** Le bouton, en haut, à gauche de la loupe. Il ne bouge pas et ne cache rien : c'est la même taille, avec de l'or et un éclat. */
export const boutonBaguette = (page) => (!M() ? "" : `<button class="rond nu h-bag" data-k="baguette" data-a="baguette" data-v="${patrimoine() && page !== "mois" ? "patrimoine" : "mois"}" aria-label="Baguette magique : tout vérifier, et tout remplir avec mon IA">${ico("wand-sparkles", 22)}</button>`);
/** La carte qui la met en avant. Elle dit le mois qu'elle va remplir : celui qui se prépare, le suivant en fin de mois, ou celui en cours à compléter. */
export function carteIA(ou = "mois") {
  const k = cibles()[0]; if (!k) return ""; const nom = moisNom(k), [t, s] = ou === "patrimoine" ? ["Mettre à jour avec mon IA", "Elle te connaît déjà ? Un clic prépare le message, et sa réponse met tout ton patrimoine à jour."]
    : E.mois[k]?.genere ? [`Compléter ${nom} avec mon IA`, "Un oubli, un abonnement en plus ? Sa réponse l’ajoute, et tu vois l’effet avant de valider."]
      : [`${k === M().cle ? "Remplir" : "Préparer"} ${nom} avec mon IA`, "Elle te connaît déjà ? Un clic prépare le message, et sa réponse remplit tout le mois."];
  return `<button class="carte bag-carte" data-k="bag-carte" data-a="baguette" data-o="ia" data-v="${ou}"><span class="bag-or" aria-hidden="true">${ico("wand-sparkles", 26)}</span><span><b>${t}</b><small>${s}</small></span>${ico("chevron-right", 20)}</button>`;
}
/** Le mois que l'on s'apprête à créer peut être rempli par elle, d'un coup. */
export const viseIA = (cle) => cibles().includes(cle);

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
  if (B.ia) return `<h1>Tout mettre à jour avec mon IA</h1>${parle("Ton IA te connaît déjà ? Je prépare le message, elle répond, et je remplis tout le site avec ce qu’elle sait. Toi, tu vérifies.")}${frais() ? avant() + remplir() : remplir() + avant()}
  ${L.length ? `<button class="carte bag-autre" data-k="bag-ranger" data-a="baguette" data-v="${B.ou}">${ico("wand-sparkles", 22)}<span><b>Vérifier ce que j’ai déjà noté</b><small>${pluriel(L.length, "chose")} à regarder dans ${OU[B.ou]}</small></span>${ico("chevron-right", 18)}</button>` : ""}`;
  return `<h1>Baguette magique</h1>${parle(dit)}${frais() ? avant() : ""}${L.length ? carteIA(B.ou) : ""}
  ${surs.length ? `<div class="titre-bloc"><h2>À remettre à ${surs.length > 1 ? "leur" : "sa"} place</h2></div><div class="carte">${surs.map(sure).join("")}</div>` : ""}
  ${douteux.length ? `<div class="titre-bloc"><h2>À vérifier avec toi</h2></div><div class="carte">${douteux.map(doute).join("")}</div>` : ""}
  ${L.length ? bouton(n ? `Corriger (${n})` : "Rien à corriger", "bag-ok", { icone: "check", off: !n }) : ""}
  ${la ? `<button class="carte bag-autre" data-k="bag-autre" data-a="baguette" data-v="${autre}">${ico("wand-sparkles", 22)}<span><b>Et dans ${OU[autre]}</b><small>${pluriel(la, "chose")} à regarder</small></span>${ico("chevron-right", 18)}</button>` : ""}
  ${remplir()}${frais() ? "" : avant()}`;
}

// --- remplir avec son IA ------------------------------------------------------------------------------------------------
const NOMS = { solde: "le solde", montant: "le montant", jour: "le jour", reste: "ce qu’il reste à payer", mensualite: "la mensualité", taux: "le taux", etablissement: "la banque ou la plateforme", quantite: "la quantité", valeur: "ce qu’il vaut", prix_achat: "ce que tu as payé", compte: "le compte", isin: "le code ISIN" };
function remplir() {
  const m = moisVise(), Q = manques(E, m, parcours(), auj()), n = Q.reduce((t, x) => t + x.quoi.length, 0), v = absents(E, m, parcours()).reduce((t, x) => t + x.noms.length, 0);
  return `${B.ia ? "" : `<div class="titre-bloc"><h2>Tout mettre à jour avec mon IA</h2></div>`}<div class="carte bag-ia"><p>${n ? `Il manque <b>${pluriel(n, "information")}</b> dans ce que tu as noté, et tu peux encore ajouter bien d’autres choses.` : "Ce que tu as noté est complet. Tu peux encore ajouter bien d’autres choses."} ${v ? "Si une IA te connaît déjà, comme ChatGPT, Claude ou Gemini, elle peut remplir le site à ta place." : ""}</p>
  ${choixMois()}
  ${n ? `<details class="det" data-k="bag-manque"><summary><span>Voir ce qui manque</span></summary><div class="liste">${Q.slice(0, 30).map((x) => `<button class="ligne-info" data-a="${x.action[0]}" data-v="${h(x.action[1].v)}"><span><b>${h(x.nom)}</b><small>Il manque ${x.quoi.map((y) => NOMS[y] || y).join(", ")}</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div></details>` : ""}
  <ol class="bag-pas"><li><b>Copie mon message</b>${bouton(B.copie ? "Message copié" : "Copier le message", "bag-copier", { icone: B.copie ? "check" : "copy", cl: B.copie ? "creux" : "plein" })}<small>Il contient les noms que tu as notés, jamais tes montants.</small></li>
  <li><b>Colle-le dans ton IA</b><small>Elle retrouve ce qu’elle sait de toi, te pose ses questions, puis te donne un bloc à copier.</small></li>
  <li><b>Colle sa réponse ici</b><textarea class="saisie" rows="4" data-i="bag-colle" placeholder="MON CAP…" aria-label="La réponse de ton IA" autocomplete="off" spellcheck="false">${h(B.colle)}</textarea>${bouton("Lire la réponse", "bag-lire", { icone: "wand-sparkles", cl: "creux" })}</li></ol>
  ${note("lock", "Je ne parle pas à ton IA : c’est toi qui copies et qui colles. Rien n’est rempli avant ta validation.")}</div>`;
}

// --- sa réponse ------------------------------------------------------------------------------------------------------------
const TITRES = { personne: "Personnes", comptes: "Comptes", revenus: "Revenus", charges: "Charges fixes", depenses: "Dépenses prévues", matelas: "Fin de mois" };
// Ce qui sera écrit : les lignes allumées, et celles où la personne a dit « c'est la même » ou « c'est en plus ». Une question sans réponse ne change rien.
const cochees = () => (B.P?.mois || []).map((x) => (x.options ? retenir(x, B.choix.get(x.id)) : B.pris.has(x.id) && !x.rythme?.flou ? retenir(x) : null)).filter(Boolean);
const enPuces = (x, L, on, a) => `<div class="puces">${L.map(([v, t]) => `<button class="puce ${on === v ? "on" : ""}" aria-pressed="${on === v}" data-a="${a}" data-v="${x.id}" data-o="${h(v)}">${h(t)}</button>`).join("")}</div>`;
const bouge = (n) => (n ? `<em class="${n < 0 ? "moins" : "plus"}">${eur(n, { signe: true })} sur ta fin de mois</em>` : "");
// Une ligne neuve qui rentre ou qui part : elle dit quand elle revient. Un toucher pour le changer.
const RYTHMES = [["mois", "Chaque mois"], ["fois", "Une seule fois"], ["3", "Tous les 3 mois"], ["12", "Une fois par an"]], tousDe = (x) => (+x.rythme.v > 1 ? +x.rythme.v : 0);
function rythmeBloc(x) {
  const r = x.rythme; if (!r || (x.options && B.choix.get(x.id) !== "autre")) return ""; const n = tousDe(x), dit = r.v === "mois" ? "Chaque mois" : r.v === "fois" ? "Une seule fois" : grand(rythmeDit({ tous: n }));
  if (!r.flou && !B.voir.has(x.id)) return `<button class="puce bag-ry" data-a="bag-voir" data-v="${x.id}" aria-label="${h(x.nom)} : ${dit.toLowerCase()}. Changer">${ico("repeat", 16)}${dit}${n && r.du !== cible() ? `, à partir de ${moisNom(r.du)}` : ""}</button>`;
  return `<div class="bag-ry-o"><small>${h(x.nom)} revient quand ?</small>${enPuces(x, RYTHMES.some(([v]) => v === r.v) ? RYTHMES : [...RYTHMES, [r.v, dit]], r.v, "bag-rythme")}${n ? `<label><span>La prochaine fois</span><select class="saisie" data-c="bag-du" data-v="${x.id}" aria-label="La prochaine fois pour ${h(x.nom)}">${r.flou ? `<option value="" selected>Choisis le mois</option>` : ""}${tour(n, cible()).map((k) => `<option value="${k}" ${!r.flou && r.du === k ? "selected" : ""}>${grand(moisNom(k))}</option>`).join("")}</select></label>` : ""}</div>`;
}
// Ce qui est déjà noté autrement : garder ou changer, les deux chiffres sous les yeux.
const deuxDits = (x) => { const F = x.dit.filter((t) => t.includes(" → ")).map((t) => t.split(" → ")), reste = x.dit.filter((t) => !t.includes(" → ")); return { avant: F.map((f) => f[0]).join(", "), apres: F.map((f) => f[1]).join(", "), reste }; };
function rangee(x) {
  if (x.options) { const on = B.choix.get(x.id), o = x.options.find((y) => y.v === on); return `<div class="bag-q2" data-k="r-${x.id}"><div><b>${h(x.nom)}</b><small>${x.dit.map(h).join(", ")}<em class="bag-doute">${h(x.doute)}</em>${bouge(o?.effet)}</small></div>${enPuces(x, x.options.map((y) => [y.v, y.texte]), on, "bag-choix")}${rythmeBloc(x)}</div>`; }
  if (x.etat === "change") { const { avant: a, apres: b, reste } = deuxDits(x), on = B.pris.has(x.id); return `<div class="bag-q2" data-k="r-${x.id}"><div><b>${h(x.nom)}</b><small>Ton IA dit autre chose que toi.${reste.length ? ` ${reste.map((t) => grand(h(t))).join(". ")}.` : ""}${on ? bouge(x.effet) : ""}</small></div>${enPuces(x, [["non", `Garder ${a}`], ["oui", `Mettre ${b}`]], on ? "oui" : "non", "bag-change")}</div>`; }
  return `<div data-k="r-${x.id}">${inter("bag-prend", B.pris.has(x.id) && !x.rythme?.flou, h(x.nom), { aide: `${x.dit.map(h).join(", ")}${x.doute ? `<em class="bag-doute">${h(x.doute)}</em>` : ""}${x.rythme?.flou ? "" : bouge(x.effet)}`, d: { v: x.id } })}${rythmeBloc(x)}</div>`;
}
// Avant de valider : ce que la fin du mois devient. Un mois qui n'est pas lancé n'en a pas encore.
function effet() {
  if (!lance() || !B.P.mois.some((x) => x.etat !== "pareil")) return ""; const k = cible(), L = cochees(), avant = fin(E), apres = L.length ? finAvec(E, k, L, fin, { jour: auj(), id }) : avant;
  return `<div class="carte bag-fin" data-k="bag-fin" role="status"><span>Fin ${moisNom(k)}</span><b class="${apres < 0 ? "moins" : ""}">${avant === apres ? eur(avant) : `<s>${eur(avant)}</s>${ico("arrow-right", 16)}${eur(apres)}`}</b><small>${avant === apres ? "Rien ne bouge avec ce que tu as choisi." : "Avec ce que tu as choisi ci-dessous."}</small></div>`;
}
function duMois() {
  const { mois, refus, avis } = B.P, utiles = mois.filter((x) => x.etat !== "pareil"), pareils = mois.length - utiles.length, groupes = Object.keys(TITRES).map((q) => [q, utiles.filter((x) => x.quoi === q)]).filter(([, L]) => L.length), changes = utiles.filter((x) => x.etat === "change" && !B.pris.has(x.id)), toutes = utiles.filter((x) => x.etat !== "change" && !x.doute && !x.options && !x.rythme?.flou && !B.pris.has(x.id)), sans = utiles.filter((x) => x.options && !B.choix.has(x.id)).length, flous = utiles.filter((x) => x.rythme?.flou && (!x.options || B.choix.get(x.id) === "autre")), k = cible();
  return `${avis.map((t) => note("info", h(t))).join("")}${mois.length ? choixMois() : ""}${effet()}${groupes.length ? `<div class="titre-bloc"><h2>Dans ton mois ${deMois(k)}</h2>${toutes.length > 1 ? `<button class="lien" data-a="bag-tout">Tout allumer</button>` : ""}</div>${changes.length > 1 ? `<button class="lien bag-neufs" data-a="bag-neufs">Prendre les ${changes.length} nouveaux chiffres de mon IA</button>` : ""}${groupes.map(([q, L]) => `<div class="carte bag-g" data-k="bag-g-${q}"><b class="bag-q">${TITRES[q]}</b>${L.map(rangee).join("")}</div>`).join("")}${sans ? note("info", `${pluriel(sans, "question")} sans réponse : je n’y touche pas tant que tu n’as pas choisi.`) : toutes.length ? note("info", lance() ? "Une ligne éteinte ne change rien. Allume seulement ce qui manque vraiment." : "Une ligne éteinte ne sera pas remplie.") : ""}` : ""}
  ${flous.length ? note("calendar-days", `${flous.slice(0, 4).map((x) => `« ${h(x.nom)} »`).join(", ")}${flous.length > 4 ? ` et ${pluriel(flous.length - 4, "autre")}` : ""} : choisis le mois où ça revient, sinon je ne l’ajoute pas.`) : ""}
  ${pareils ? note("check", `${pluriel(pareils, "ligne")} déjà à jour.`) : ""}
  ${refus.length && refus.length < 4 ? `<div class="carte bag-non" data-k="bag-refus"><b class="bag-q">${pluriel(refus.length, "ligne")} que je ne peux pas prendre</b>${refus.map((x) => `<div class="ligne-info"><span><b>${h(x.texte)}</b><small>${h(x.raison)}</small></span></div>`).join("")}</div>` : refus.length ? `<details class="carte det bag-non" data-k="bag-refus"><summary><span>${pluriel(refus.length, "ligne")} que je ne peux pas prendre</span></summary>${refus.slice(0, 40).map((x) => `<div class="ligne-info"><span><b>${h(x.texte)}</b><small>${h(x.raison)}</small></span></div>`).join("")}</details>` : ""}`;
}
function reponse() {
  const { mois, patrimoine: L } = B.P, n = mois.filter((x) => x.etat !== "pareil").length + L.length, soldes = cochees().length > 0 && cochees().every((x) => x.faire.soldes);
  if (lignesLues()) return `<h1>La réponse de ton IA</h1>${apercuLignes()}`; const k = cochees().length;
  return `<h1>La réponse de ton IA</h1>${parle(n ? `J’ai lu ${pluriel(n, "information")} utile${n > 1 ? "s" : ""}. ${k ? "Regarde, puis valide." : lance() ? "Rien n’est encore ajouté : plus bas, allume seulement ce qui manque." : "Allume plus bas ce que tu veux garder."}` : "Je n’ai rien trouvé de nouveau dans cette réponse.")}${duMois()}
  <div class="collant">${bouton(k ? (soldes ? "Mettre à jour mes soldes" : `Remplir ${pluriel(k, "ligne")}`) : n ? "Choisis au moins une ligne" : "Rien à remplir", "bag-remplir", { icone: "check", off: !k })}<button class="lien" data-a="bag-retour">Revenir à la baguette</button></div>`;
}
const icone = (nom, liste) => reconnaitre(nom, liste)?.icone || null, faireMois = (R) => { const P = cochees(), k = cible(), m = moisVise(); B.base = null; if (P.length && !E.mois[k]) { B.base = JSON.parse(JSON.stringify(m)); E.mois[k] = m; } if (P.length) E.courant = k; B.soldes = Object.assign({}, ...P.map((x) => x.faire.soldes || {})); const { fait } = appliquerMois(E, k, P, { jour: auj(), id, icone }); for (const r of R || []) if (r.ligne.qui && !E.personnes.some((p) => p.id === r.ligne.qui)) r.ligne.qui = E.personnes[0]?.id; return fait; };
// Chaque ligne vient d’être relue : les étapes complètes passent au vert, sans les rouvrir une par une.
const auVert = () => { const m = M(); if (m && !m.genere && !sorties(m).length) validerRemplies(); };
// Un mois lancé : les soldes donnés par l'IA passent par la feuille des soldes, qui demande où est parti l'écart.
const porterSoldes = (S, k) => { if (S && Object.keys(S).length) setTimeout(() => faire("soldes-dits", { mois: k, ...S }), 60); };
const bravo = (n, k = cible()) => (n ? `${grand(moisNom(k))} : ${pluriel(n, "ligne")} remplie${n > 1 ? "s" : ""}` : "");
/** Lire une réponse collée, ici ou chez Pépite. false : ce n'en est pas une. */
export function recevoir(texte) {
  if (!estReponse(texte) || !M()) return false; const lu = lireReponse(texte), k = cible(), P = proposer(E, moisVise(), lu, { parcours: parcours(), jour: auj(), id }); if (lance()) peser(E, k, P.mois, fin, { jour: auj(), id, prudent: !debut(k) }); if (lu.coupe) P.avis.unshift("La réponse a l’air coupée avant la fin. Tu peux demander à ton IA de continuer, puis recoller le tout.");
  P.refus.unshift(...lu.refus); const { ou, copie, ia, neuf } = B; remettre(ou); Object.assign(B, { etape: "reponse", P, copie, ia, neuf, cible: k, texte, pris: new Set(P.mois.filter((x) => x.sur).map((x) => x.id)), choix: new Map(P.mois.filter((x) => x.choix).map((x) => [x.id, x.choix])) }); viderLignes();
  if (P.patrimoine.length) poserDocs([{ id: "ia", nom: "la réponse de ton IA", lu: { ok: true, format: "ia", lignes: P.patrimoine, avis: [], sur: 1, devise: "EUR", date: auj(), monCap: true } }], { avant: duMois, aussiMois: () => B.P.mois.length > 0, sortie: "bag-retour", arrivee: ou, quoi: "La réponse de ton IA", plus: () => cochees().length, ouvrir: () => cochees().length && ouvrirMois(k), aussi: (R) => bravo(faireMois(R)), base: () => B.base, fini: () => { const S = B.soldes; auVert(); remettre(ou); porterSoldes(S, k); } });
  return true;
}
const ouvrirReponse = () => { vibrer(); if (nav.page === "baguette") { rendre(); globalThis.scrollTo?.(0, 0); } else aller("baguette", { v: B.ou }); };
const lire = async (texte, el) => { if (recevoir(texte)) return ouvrirReponse(); if (lireTable(texte) && await (await import("./avec-ia.js")).recevoirIA(texte)) return remettre(B.ou); secouer(el || document.querySelector(".bag-ia textarea")); dire(estMessage(texte) ? "Ça, c’est le message pour ton IA. Colle-le chez elle, puis rapporte ici sa réponse." : texte.trim() ? "Je ne reconnais pas la réponse. Copie tout le bloc, de MON CAP jusqu’à FIN." : "Colle d’abord la réponse de ton IA.", { ton: "non" }); };
/** Chez Pépite : la réponse de l'IA collée dans la conversation part ici, tout entière. */
export const collee = (texte, phrase = "", ou = "") => { if (ou) remettre(ou); const k = moisCite(phrase); if (k) B.cible = k; if (!recevoir(texte)) return false; ouvrirReponse(); return true; };
/** Le mois que la personne nomme (« pour janvier », « ce mois-ci », « le mois prochain »), s'il peut être rempli. Sinon, le choix habituel. */
function moisCite(phrase) {
  const s = nu(phrase), L = cibles(), k = L.find((x) => new RegExp(`\\b${nu(moisNom(x))}\\b`).test(s)); if (k) return k;
  return /\bmois (?:prochain|suivant|d apres)\b/.test(s) ? [...L].sort().at(-1) : /\b(?:ce mois|mois en cours|aujourd hui)\b/.test(s) ? L.find((x) => x === moisReel()) : null;
}

// --- revenir en arrière ---------------------------------------------------------------------------------------------------
// Ce que la baguette ou un import a rempli reste corrigeable ligne par ligne, et le tout s'annule d'un toucher, même des jours après.
const LISTES = { comptes: "Compte", revenus: "Revenu", charges: "Charge fixe", depenses: "Dépense prévue", actifs: "Patrimoine", mois: "Mois préparé", matelas: "Fin de mois" };
const dansListe = (X, { l, cle, id: v }) => (l === "actifs" ? X.actifs : X.mois[cle]?.[l] || []).find((x) => x.id === v);
const vraie = ({ l, cle, id: v }) => (l === "actifs" ? E.actifs : l === "mois" ? (E.mois[cle] ? [{ id: v, nom: `${grand(moisNom(cle))}, créé avec ce remplissage` }] : []) : l === "matelas" ? (E.mois[cle]?.matelas != null ? [{ id: v, nom: `Matelas, ${eur(E.mois[cle].matelas)}` }] : []) : E.mois[cle]?.[l] || []).find((x) => x.id === v), combien = (l, x) => (l === "comptes" ? x.solde : l === "depenses" ? prevuVu(x) : l === "actifs" ? x.valeur : x.montant);
const quand = (t) => { const d = new Date(t), j = new Date(), meme = d.toDateString() === j.toDateString(), heure = `${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`; return meme ? `aujourd’hui à ${heure}` : `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} à ${heure}`; };
function ligneDe(v, x, i) {
  const y = vraie(x), nom = h(y.nom || LISTES[x.l]), n = combien(x.l, y), sous = `${LISTES[x.l]}${x.cle && x.l !== "mois" ? `, ${moisNom(x.cle)}` : ""}${x.neuf ? "" : ", modifié"}`; if (x.l === "mois" || x.l === "matelas") return `<div class="ligne-info" data-k="v-${v.n}-${i}"><span><b>${nom}</b><small>${sous}</small></span></div>`;
  return `<div class="ligne-info bag-l" data-k="v-${v.n}-${i}"><button data-a="bag-l" data-v="${v.n}" data-o="${i}"><span><b>${nom}</b><small>${sous}</small></span>${Number.isFinite(n) ? `<b>${eur(n)}</b>` : ""}${ico("pencil", 16)}</button><button class="rond sobre" data-a="bag-l-suppr" data-v="${v.n}" data-o="${i}" aria-label="Supprimer ${nom}">${ico("trash-2", 18)}</button></div>`;
}
const lignesDe = (v) => v.L.filter((x) => x.l !== "mois").length || v.L.length;
// Avant de défaire : ce qui part, dit en clair. Un mois créé par ce remplissage part avec tout ce qu'on y a noté depuis.
// Le mois d'abord, la réponse ensuite : revenir en arrière garde le mois, et ce qu'on y a noté depuis.
function ouvrirMois(k) { if (E.mois[k]) return; const m = moisVise(); maj(() => { E.mois[k] = m; E.courant = k; }); }
function defaire(v) {
  const M0 = v.L.filter((x) => x.l === "mois" && E.mois[x.cle]), L = v.L.filter((x) => x.l !== "mois" && vraie(x) && !M0.some((m) => m.cle === x.cle)), neuves = L.filter((x) => x.neuf), X = apresRetour(v.n) || E, dit = (x, y) => y && JSON.stringify([combien(x.l, y), y.jour, y.tous, y.nom, x.l === "actifs" ? [y.quantite, y.prix, y.prixAchat, y.cout] : 0]), bouge = L.filter((x) => !x.neuf && (x.l === "matelas" ? X.mois[x.cle]?.matelas !== E.mois[x.cle]?.matelas : dit(x, dansListe(X, x)) !== dit(x, vraie(x)))), vides = bouge.filter((x) => x.vide), changees = bouge.filter((x) => !x.vide), noms = (T) => { const N = [...new Set(T.map((x) => `« ${x.l === "matelas" ? LISTES.matelas : vraie(x).nom || LISTES[x.l]} »`))]; return N.slice(0, 5).join(", ") + (N.length > 5 ? ` et ${N.length - 5} de plus` : ""); };
  const depuis = M0.reduce((t, x) => t + E.mois[x.cle].depenses.reduce((n, d) => n + (d.ops?.length || 0), 0), 0);
  return [M0.length && `${M0.map((x) => grand(moisNom(x.cle))).join(" et ")} disparaît en entier${depuis ? `, avec ${pluriel(depuis, "dépense")} que tu y as notée${depuis > 1 ? "s" : ""}` : ""}.`, neuves.length && `Je retire ${noms(neuves)}.`, changees.length && `Je remets comme avant ${noms(changees)}.`, vides.length && `${vides.length > 1 ? "Les soldes" : "Le solde"} de ${noms(vides)} ${vides.length > 1 ? "redeviennent vides" : "redevient vide"} : il faudra le noter toi-même.`, M0.length ? "Tu pourras le remettre juste après." : "Ce que tu as noté ou retapé toi-même depuis ne bouge pas. Tu pourras tout remettre juste après."].filter(Boolean).join(" ");
}
const defait = { quoi: "", f: null }, frais = () => !!defait.f || Date.now() - (versions()[0]?.quand || 0) < 18 * 36e5; // le jour même, on peut vouloir l'annuler ; ensuite, on revient surtout pour remplir
export function avant() {
  const L = versions(), remettreCarte = defait.f ? `<div class="bag-v" data-k="v-defait"><span><b>${h(defait.quoi)}</b><small>Tu viens de l’annuler.</small></span>${bouton("Remettre", "bag-redo", { icone: "redo-2", cl: "creux" })}</div>` : ""; if (!L.length) return remettreCarte ? `<div class="carte bag-avant" data-k="bag-avant">${remettreCarte}</div>` : ""; const une = (v, i) => { const X = v.L.map((x, j) => [x, j]).filter(([x]) => vraie(x)); return `<div class="bag-v" data-k="v-${v.n}"><span><b>${h(v.quoi)}</b><small>${grand(quand(v.quand))}${v.L.length ? `, ${pluriel(lignesDe(v), "ligne")}` : ""}</small></span>${bouton(i ? "Revenir avant celui-ci" : "Revenir à la version précédente", "bag-revenir", { icone: "undo-2", cl: "creux", d: { v: v.n } })}
  ${X.length ? `<details class="det" data-k="v-d-${v.n}"><summary><span>Corriger ou supprimer une ligne</span></summary><div class="liste">${X.map(([x, j]) => ligneDe(v, x, j)).join("")}</div></details>` : ""}</div>`; };
  return `<div class="carte bag-avant" data-k="bag-avant">${remettreCarte}<b class="bag-q">Mon dernier remplissage</b>${une(L[0], 0)}${L.length > 1 ? `<details class="det" data-k="v-autres"><summary><span>Les remplissages d’avant (${L.length - 1})</span></summary>${L.slice(1).map((v, i) => une(v, i + 1)).join("")}</details>` : ""}</div>`;
}
const version = (d) => { const x = versions().find((v) => v.n === +d.v)?.L[+d.o], y = x && vraie(x); if (y && x.cle && x.cle !== E.courant) maj(() => { E.courant = x.cle; }); return y ? x : null; };

// Un autre rythme change ce que la ligne fait à la fin du mois.
const rythmer = (x) => { if (lance()) peser(E, cible(), [x], fin, { jour: auj(), id, prudent: false }); vibrer(8); rendre(); };
let minuteur = null;
agir({
  baguette: (d, el) => {
    const ou = (d.v || nav.pile[0]?.page) === "patrimoine" && patrimoine() ? "patrimoine" : "mois", ici = nav.page === "baguette"; remettre(ou); viderLignes(); vibrer(12); if (d.o === "ia") { B.ia = true; B.etape = "rapport"; } if (d.m) { fermer("preparer"); fermer("historique"); B.cible = d.m; } if (ou === "patrimoine") Catalogue.ouvrir(() => {}).then(() => { if (nav.page === "baguette" && B.etape === "rapport") rendre(); }).catch(() => {});
    if (ici) { nav.p.v = ou; nav.p.o = d.o; rendre(); globalThis.scrollTo?.(0, 0); } else aller("baguette", { v: ou, o: d.o }); clearTimeout(minuteur); const fin = () => { if (B.etape !== "scan") return; B.etape = "rapport"; if (nav.page === "baguette") rendre(); }; if (calme()) fin(); else minuteur = setTimeout(fin, 1100); void el;
  },
  "bag-voir": (d) => { B.voir.add(d.v); rendre(); }, "bag-oui": (d) => { if (!B.non.delete(d.v)) B.non.add(d.v); vibrer(8); rendre(); }, "bag-dit": (d) => { if (B.dits.get(d.v) === d.o) B.dits.delete(d.v); else B.dits.set(d.v, d.o); vibrer(8); rendre(); },
  "bag-ok": (d, el) => {
    const L = pretes(relire(B.ou).L); if (!L.length) return; const r = photo(); let n = 0; maj(() => { n = appliquer(E, M().cle, L.map((t) => ({ t, v: t.choix ? B.dits.get(t.cle) : null })), { id, jour: auj(), epargne: epargne() }); if (B.ou === "patrimoine") noterPatrimoine(); }); const revient = n ? garder(r, { quoi: "La baguette a rangé", cle: M().cle }) : r;
    B.dits.clear(); B.voir.clear(); vibrer(); if (n) pluie(18, el); rendre(); dire(n ? `${pluriel(n, "chose")} remise${n > 1 ? "s" : ""} à ${n > 1 ? "leur" : "sa"} place` : "C’est retenu, je n’en parle plus", { annuler: revient });
  },
  "bag-copier": async (d, el) => { const suite = copierVite(message(E, moisVise(), parcours(), auj())); vibrer(); const ok = await suite; if (!ok) { secouer(el); return dire("Ton navigateur refuse la copie. Touche encore, ou essaie depuis un autre navigateur.", { ton: "non" }); } B.copie = true; rendre(); dire("Copié. Colle-le maintenant dans ton IA"); },
  "bag-colle": (d, el) => { B.colle = el.value; if (el.value.length <= 40 || !/^\s*FIN\s*[`\s]*$/im.test(el.value)) return; if (recevoir(el.value)) ouvrirReponse(); else if (lireTable(el.value)?.quoi) lire(el.value, el); }, "bag-lire": (d, el) => lire(document.querySelector(".bag-ia textarea")?.value ?? B.colle, el),
  "bag-mois": (d) => { if (B.cible === d.o || !cibles().includes(d.o)) return; B.cible = d.o; B.copie = false; vibrer(8); if (B.etape === "reponse" && B.texte) recevoir(B.texte); rendre(); }, "bag-tout": () => { for (const x of B.P?.mois || []) if (!["pareil", "change"].includes(x.etat) && !x.doute && !x.options && !x.rythme?.flou) B.pris.add(x.id); vibrer(8); rendre(); },
  "bag-neufs": () => { for (const x of B.P?.mois || []) if (x.etat === "change") B.pris.add(x.id); vibrer(8); rendre(); }, "bag-change": (d) => { if (d.o === "oui") B.pris.add(d.v); else B.pris.delete(d.v); vibrer(8); rendre(); },
  "bag-choix": (d) => { if (B.choix.get(d.v) === d.o) B.choix.delete(d.v); else B.choix.set(d.v, d.o); vibrer(8); rendre(); },
  "bag-rythme": (d) => { const x = B.P?.mois.find((y) => y.id === d.v); if (!x) return; x.rythme = +d.o > 1 ? { v: d.o, du: x.rythme.du || cible(), ...(x.rythme.flou && x.rythme.v === d.o ? { flou: true } : {}) } : { v: d.o }; if (+d.o > 1) B.voir.add(x.id); else B.voir.delete(x.id); rythmer(x); },
  "bag-du": (d, el) => { const x = B.P?.mois.find((y) => y.id === d.v); if (!x || !el.value) return; const flou = x.rythme.flou; x.rythme = { v: x.rythme.v, du: el.value }; B.voir.delete(x.id); if (flou && !x.options) B.pris.add(x.id); rythmer(x); },
  "bag-revenir": (d) => {
    const v = versions().find((x) => x.n === +d.v); if (!v) { rendre(); return dire("Cette version n’est plus gardée.", { ton: "non" }); }
    confirmer({ titre: "Revenir à la version précédente ?", texte: defaire(v), oui: "Oui, revenir", non: "Non, garder" }, () => { const f = revenirA(v.n); if (!f) return dire("Cette version n’est plus gardée.", { ton: "non" }); Object.assign(defait, { quoi: v.quoi, f }); vibrer(); rendre(); dire("C’est revenu comme avant", { annuler: () => { defait.f = null; return f(); }, mot: "Remettre" }); });
  },
  "bag-redo": () => { const f = defait.f; defait.f = null; if (f) { f(); vibrer(); dire("C’est remis"); } rendre(); },
  "bag-l": (d) => { const x = version(d); if (!x) return rendre(); if (x.l === "actifs") faire("actif", { v: x.id }); else if (x.l === "comptes") faire("etape", { v: "comptes" }); else faire("ligne-ouvrir", { l: x.l, v: x.id }); },
  "bag-l-suppr": (d) => { const x = version(d); if (!x) return rendre(); if (x.l === "actifs") { const r = photo(), nom = vraie(x).nom; maj(() => { E.actifs = E.actifs.filter((a) => a.id !== x.id); noterPatrimoine(); }); dire(`Supprimé : ${nom}`, { annuler: r }); } else if (x.l === "comptes") faire("compte-suppr", { v: x.id }); else faire("ligne-suppr", { l: x.l, v: x.id }); rendre(); },
  "bag-prend": (d) => { if (!B.pris.delete(d.v)) B.pris.add(d.v); vibrer(8); rendre(); }, "bag-retour": () => { const { ia, cible: vise } = B; viderLignes(); remettre(B.ou); Object.assign(B, { ia, cible: vise, etape: "rapport" }); if (nav.page === "baguette") rendre(); else retour(); globalThis.scrollTo?.(0, 0); },
  "bag-remplir": (d, el) => { const { ou } = B, k = cible(), C = cochees(); let n = 0; if (!C.length) return; defait.f = null; ouvrirMois(k); const r = photo();
    const S = Object.assign({}, ...C.map((x) => x.faire.soldes || {})); if (C.every((x) => x.faire.soldes && !x.faire.alias)) { remettre(ou); aller("mois", {}, { racine: true }); return porterSoldes(S, k); }
    maj(() => { n = faireMois(); }); auVert(); const pret = !M().genere && toutVert(M()), revient = garder(r, { quoi: "La réponse de ton IA", cle: k, base: B.base }); remettre(ou); vibrer(); if (n) pluie(20, el); aller("mois", {}, { racine: true }); porterSoldes(S, k); dire(pret ? "Tout est vert : touche Générer" : bravo(n, k) || "Rien n’a changé", { annuler: revient }); },
});
