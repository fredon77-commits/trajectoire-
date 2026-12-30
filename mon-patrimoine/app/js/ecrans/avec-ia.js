// La baguette, partout : dans une section du site, la personne la remplit avec son IA. Deux voies, toujours les mêmes.
//   tout de suite : l'IA connectée (services/ia.js) range ce qu'elle dit, ou pose ses questions. Rien ne part avant qu'elle touche le bouton.
//   copier        : le même message, à coller dans n'importe quelle IA, et sa réponse à recoller ici.
// La réponse passe ensuite par le même résumé à valider qu'un document. Une simulation, elle, se remplit directement : ce n'est qu'un essai.
import { E, M, auj, maj, parcours, auChangement } from "../etat.js";
import { h, ico, agir, aller, bouton, dire, feuille, fermer, nav, ouvrir, rendre, secouer, vibrer, faire } from "../ui.js";
import { demande, estDemande, lireTable, dcaDedans, PERIODES } from "../calculs/table-ia.js";
import { estMessage, estReponse } from "../calculs/reponse-ia.js";
import { manques, message, messageDirect, nomCompte, nomsNotes } from "../calculs/demande-ia.js";
import { SECTIONS, demanderCases, lireCases, lireQuestions, nomsArrives, ouverteATous, pseudos } from "../calculs/sections-ia.js";
import { planRepris } from "../calculs/budget.js";
import { lieux } from "../calculs/lieux-dca.js";
import { ENVELOPPES } from "../contenu/classes.js";
import { copierVite } from "../services/fichiers.js";
import { autreIA, lien, pucesIA, retenirIA, troisGestes } from "./autres-ia.js";
import { masquer } from "../services/prive.js";
import * as IA from "../services/ia.js";
import * as Dictee from "../services/dictee.js";
import { pepite } from "../pepite.js";
import { importPermis, recevoirTable } from "./importer.js";
import { nomPf } from "../calculs/mouvements.js";
import { collee, moisVise, soldesDits } from "./baguette.js";
import { remplirCases } from "./simuler.js";
import { remplirChaine } from "./simuler-chaine.js";
import { demanderChaine, estDemandeChaine, lireChaine } from "../calculs/chaine.js";
import { cherchables, demander as demanderFrais, estDemandeFrais, lire as lireFrais } from "../calculs/frais.js";
import { tableau as mesFrais, revoir } from "./frais.js";
import { demander as demanderRang, estDemande as estDemandeRang, lire as lireRang, rangeables } from "../calculs/ranger-actif.js";
import { revoirRangement } from "./ranger-actif.js";

export const boutonIA = (quoi, cl = "", cadre = "") => `<button class="${cl}" data-a="ia-prompt" data-v="${quoi}"${cadre ? ` data-c="${h(cadre)}"` : ""}>${ico("wand-sparkles", 20)}<span>Avec mon IA</span></button>`;
/** La petite baguette d'une section : dorée, à côté de son titre. cadre : un seul portefeuille, { cle, nom, enveloppe, plateforme, ids }. */
/** La grande carte d'une section. Dès la deuxième fois, on connaît son IA : un seul geste copie le message et l'ouvre. */
export const carteIA = (quoi, titre, texte) => {
  const x = !directe() && importPermis() && autreIA(), corps = `<span class="bag-or" aria-hidden="true">${ico("wand-sparkles", 26)}</span><span><b>${titre}</b><small>${x ? `En un geste avec ${h(x.nom)} : le message se copie, ${h(x.nom)} s’ouvre, tu colles. Puis tu rapportes sa réponse ici.` : texte}</small></span>${ico(x ? "arrow-up-right" : "chevron-right", 20)}`;
  return x ? `<a class="carte bag-carte" data-k="bag-${quoi}" href="${x.url}" target="_blank" rel="noopener noreferrer" data-a="ia-vite" data-v="${x.id}" data-q="${quoi}">${corps}</a>` : `<button class="carte bag-carte" data-k="bag-${quoi}" data-a="ia-prompt" data-v="${quoi}">${corps}</button>`;
};
const CADRES = new Map(); export const baguetteDe = (quoi, { cadre = null, nom = "Remplir" } = {}) => { if (cadre) CADRES.set(cadre.cle, cadre); return `<button class="bag-ici ${nom ? "" : "seule"}" data-k="bag-ici-${quoi}" data-a="ia-prompt" data-v="${quoi}"${cadre ? ` data-c="${h(cadre.cle)}"` : ""} aria-label="Remplir avec mon IA : ${h(cadre?.nom || SECTIONS[quoi].titre)}">${ico("wand-sparkles", 18)}${nom ? `<span>${nom}</span>` : ""}</button>`; };

const DEBUT = (S) => (S.table === "dca" ? "MON CAP DCA…" : S.table === "releve" ? "MON CAP RELEVÉ…" : S.outil === "chaine" ? "MON CAP SCENARIO…" : S.outil ? "MON CAP SIMULATION…" : S.frais ? "MON CAP FRAIS…" : S.rang ? "MON CAP RANGEMENT…" : "MON CAP…");
let I = {}; const remettre = (quoi = "releve", cadre = null) => { I.stop?.abort(); I = { quoi, cadre, periode: "mois", copie: false, coller: false, colle: "", ouverte: "", mots: "", phase: "", vus: [], Q: [], R: {}, dits: [], stop: null, noms: null }; }; remettre(); auChangement(() => remettre());
const S = () => SECTIONS[I.quoi], directe = () => IA.accordee() && IA.remplit(), page = () => nav.page === "baguette" && !nav.feuilles.some((f) => !f.sort && f.cle === "avec-ia");
const comptes = () => (M()?.comptes || []).map((c) => ({ id: c.id, nom: c.nom, dit: nomCompte(E, c) }));
const nommee = (dit, ou) => (dit ? `${dit} (${ou})` : ou), portefeuilles = () => lieux(M()?.plan || planRepris(E.mois, M()?.cle), E.actifs, E.personnes[0]?.id || "").filter((g) => g.cle !== "dette").map((g) => ({ cle: g.cle, nom: nommee(nomPf(E, g.cle), [g.nom, E.personnes.length > 1 && E.personnes.find((p) => p.id === g.qui)?.nom].filter(Boolean).join(", ")), supports: [...g.lignes, ...g.garde, ...g.miens].map((l) => l.nom) }));
// Une section du mois vise le mois affiché ; la grande baguette, celui qui y est choisi.
const mois = () => (page() ? moisVise() : M());
function texte() {
  const x = S(), cadre = I.cadre; if (x.outil === "chaine") return demanderChaine({ jour: auj() }); if (x.outil) return demanderCases(I.quoi, { jour: auj() }); if (x.frais) return demanderFrais(mesFrais(), { jour: auj() }); if (x.rang) return demanderRang(E, { jour: auj() });
  if (x.table) { const G = x.table === "dca" ? portefeuilles().filter((g) => !cadre?.cle || g.cle === cadre.cle) : []; return demande(x.table, { jour: auj(), periode: I.periode, noms: x.table === "dca" ? [] : comptes().map((c) => c.dit), groupes: G, seul: cadre?.nom }); }
  return message(E, mois(), parcours(), auj(), { zones: x.zones, cadre, dca: x.dca && parcours() === "patrimoine" ? portefeuilles() : null });
}
// Le même, pour l'IA connectée : ce que la personne vient de dire et, si sa case est cochée, les noms de la section. Un prénom du foyer n'y est jamais, un numéro de carte non plus.
function texteDirect() {
  const x = S(), cadre = I.cadre, { cacher } = pseudos(E.personnes), net = (t) => masquer(cacher(t)), noms = IA.montreNoms(), direct = { mots: net(I.mots), dits: I.dits.map((d) => ({ q: net(d.q), r: net(d.r) })) }, groupes = () => (noms ? portefeuilles().filter((g) => !cadre?.cle || g.cle === cadre.cle).map((g) => ({ nom: net(g.nom), supports: g.supports.map(net) })) : []);
  if (x.outil === "chaine") return demanderChaine({ jour: auj(), direct }); if (x.outil) return demanderCases(I.quoi, { jour: auj(), direct }); if (x.frais) return demanderFrais(mesFrais(), { jour: auj(), direct, noms, net }); if (x.table) return demande(x.table, { jour: auj(), periode: I.periode, noms: x.table === "releve" && noms ? comptes().map((c) => net(c.dit)) : [], groupes: x.table === "dca" ? groupes() : [], seul: noms && cadre ? net(cadre.nom) : null, direct });
  const m = mois(); return messageDirect(m, parcours(), auj(), { zones: x.zones, cadre: cadre && { dit: noms ? net(cadre.dit) : "un de mes portefeuilles" }, dca: x.dca && parcours() === "patrimoine" ? groupes() : null, noms: noms ? nomsNotes(E, m, { zones: x.zones, cadre }).map(net) : [], ...direct });
}

// --- les questions que je peux poser tout de suite, sans attendre personne ------------------------------------------------
const PREMIERES = {
  credit: [["Combien veux-tu emprunter ? Ou le prix, et ton apport", []], ["Sur combien d’années ?", ["15 ans", "20 ans", "25 ans"]]],
  objectif: [["Quelle somme vises-tu ?", []], ["Dans combien d’années ?", ["5 ans", "10 ans", "20 ans"]], ["Combien peux-tu verser par mois ?", []]],
  projection: [["Combien as-tu au départ ?", ["Rien encore"]], ["Combien verses-tu par mois ?", []], ["Pendant combien d’années ?", ["10 ans", "20 ans", "30 ans"]]],
  revenu: [["Combien verses-tu par mois en attendant ?", []], ["Quand veux-tu commencer à te verser un revenu ?", ["Dans 10 ans", "Dans 15 ans", "Dans 20 ans"]], ["Combien veux-tu te verser par mois ?", []]],
  retrait: [["Quel capital as-tu ?", []], ["Combien veux-tu retirer par mois ?", []]],
  bouclier: [["Combien as-tu mis au départ ?", []], ["Combien tes ventes t’ont-elles rendu ?", []]],
  chaine: [["Combien as-tu au départ ?", ["Rien encore"]], ["D’abord, quelle somme vises-tu, et combien verses-tu par mois ?", []], ["Et après, combien veux-tu te verser par mois, et pendant combien de temps ?", ["Rien, je continue à verser"]], ["Et ensuite ? Un autre objectif, une somme à sortir…", ["C’est tout"]]],
  dca: [["Quels supports reçoivent un versement, et combien chacun ?", []], ["Dans quel portefeuille, et chez qui ?", []]],
  frais: [["Quels frais connais-tu ? Le contrat ou le support, et combien par an", []]],
  releve: [["Quelles dépenses veux-tu noter, et quel jour ?", []]],
};
const MANQUE = { solde: "combien dessus", montant: "combien", jour: "quel jour du mois", reste: "combien reste à payer", mensualite: "combien par mois", taux: "quel taux", etablissement: "chez qui", quantite: "combien de parts", valeur: "combien ça vaut", prix_achat: "payé combien", compte: "dans quel compte", isin: "quel code ISIN" };
const GENERALES = { comptes: "Quels comptes courants as-tu, et combien sur chacun ?", revenus: "Qu’est-ce qui rentre, combien, et quel jour du mois ?", charges: "Qu’est-ce qui part tout seul chaque mois, combien, et quel jour ?", depenses: "Combien prévois-tu dans le mois pour les courses, l’essence, les sorties… ?", placements: "Quels placements as-tu, combien sur chacun, et chez qui ?", dettes: "Un crédit en cours ? Combien reste-t-il à payer ?" };
// Une question porte le nom d'une ligne seulement si la personne accepte de montrer ses noms : la question part avec sa réponse.
function premieres() {
  if (PREMIERES[I.quoi]) return PREMIERES[I.quoi].map(([q, choix]) => ({ q, choix })); const G = (S().zones || []).filter((z) => GENERALES[z]).map((z) => ({ q: GENERALES[z], choix: [] })).slice(0, 4); if (!IA.montreNoms()) return G; const Z = S().zones || [], L = manques(E, mois(), parcours(), auj()).filter((x) => Z.includes(x.zone) && (!I.cadre?.ids || I.cadre.ids.has(x.id))).slice(0, 3);
  const Q = L.map((x) => ({ q: `« ${x.nom} » : ${x.quoi.slice(0, 3).map((y) => MANQUE[y] || y).join(", et ")} ?`, choix: [] })); return Q.length ? [...Q, { q: "Autre chose à ajouter, ou à changer ?", choix: [] }] : G;
}

// --- l'écran -----------------------------------------------------------------------------------------------------------------
const micro = () => (Dictee.possible() ? `<button type="button" class="ia-micro ${Dictee.visible() ? "ecoute" : ""}" data-a="ia-dicter" aria-label="${Dictee.visible() ? "J’ai fini de parler" : "Dicter"}">${ico(Dictee.visible() ? "square" : "mic", 20)}</button>` : "");
const voie = (a, icone, titre, dit, or = false) => `<button class="ia-voie ${or ? "or" : ""}" data-k="voie-${a}" data-a="${a}"><span class="${or ? "bag-or" : "ia-rond"}" aria-hidden="true">${ico(icone, or ? 26 : 22)}</span><span><b>${titre}</b><small>${dit}</small></span>${ico("chevron-right", 20)}</button>`;
const recoller = () => `<div class="ia-coller" data-k="ia-coller"><b>${I.ouverte ? `Colle ici la réponse de ${h(I.ouverte)}` : "Colle sa réponse ici"}</b><textarea class="saisie" rows="4" data-i="ia-colle" placeholder="${DEBUT(S())}" aria-label="La réponse de ton IA" autocomplete="off" spellcheck="false">${h(I.colle)}</textarea>${bouton("Lire la réponse", "ia-lire", { icone: "sparkles", cl: I.colle.trim() ? "plein" : "creux" })}${I.rate ? `<div class="ia-rate" role="status"><p>${I.rate === "question" ? "Ton IA te pose une question. Réponds-lui chez elle, puis copie sa réponse finale ici." : "Je ne trouve pas le bloc à lire dans cette réponse. Demande-le-lui avec ce petit message."}</p>${bouton("Copier le message de relance", "ia-relance", { cl: "creux", icone: "copy" })}</div>` : ""}</div>`;
// Une IA qui ne se branche pas ici : un toucher copie le message et l'ouvre. Celle qu'on a choisie une fois revient toute seule.
function lautre(claude) {
  const x = autreIA(), copie = `<button class="lien" data-a="ia-copier">${ico(I.copie && !I.ouverte ? "check" : "copy", 16)} ${I.copie && !I.ouverte ? "Message copié" : "Copier le message"}</button>`;
  if (x) return `${lien(x, "ia-ouvrir", `<span class="ia-rond" aria-hidden="true">${ico(I.ouverte ? "check" : "message-square-share", 22)}</span><span><b>${I.ouverte ? "Message copié" : `Avec ${h(x.nom)}`}</b><small>${I.ouverte ? `Touche encore pour rouvrir ${h(x.nom)}` : `Le message se copie et ${h(x.nom)} s’ouvre. Tu colles`}</small></span>${ico("arrow-up-right", 20)}`, "ia-voie")}
  ${I.ouverte ? troisGestes(x.nom, "Reviens ici, et colle-la juste en dessous.", !S().outil && !S().rang) : ""}<div class="ia-petits"><button class="lien" data-a="ia-changer">Changer d’IA</button>${copie}</div>`;
  return `<div class="ia-lautre" data-k="ia-lautre"><b>${claude ? "Ou dans une conversation avec ton IA" : "Avec quelle IA ?"}</b><small>${claude ? "Elle peut se servir de ce que tu lui as déjà dit. " : ""}Touche la tienne : le message se copie et elle s’ouvre. Tu n’as plus qu’à coller.${!S().outil && !S().rang ? " Joins-lui un relevé ou une capture si tu en as : elle partira de lui." : ""}</small>${pucesIA("ia-ouvrir")}${copie}</div>`;
}
function depart() {
  const oui = directe(), nom = h(IA.nom());
  return `${I.quoi === "releve" ? `<div><p class="et">Quelle période ?</p><div class="puces" role="group" aria-label="La période">${PERIODES.map(([v, t]) => `<button class="puce ${I.periode === v ? "on" : ""}" aria-pressed="${I.periode === v}" data-a="ia-periode" data-v="${v}">${t}</button>`).join("")}</div></div>` : ""}
  ${oui && !S().rang ? `<label class="ia-mots"><span class="et">Dis ce que tu sais, en vrac <small>facultatif</small></span><span class="ia-champ"><textarea class="saisie" rows="2" data-i="ia-mots" maxlength="1500" autocomplete="off" placeholder="${h(S().ex)}" aria-label="Ce que tu sais">${h(I.mots)}</textarea>${micro()}</span></label>` : ""}
  <div class="ia-voies">${oui && S().rang ? voie("ia-direct", "wand-sparkles", "Ranger tout de suite", `${nom} propose une place à chaque ligne, tu valides`, true) : oui ? voie("ia-direct", "wand-sparkles", S().frais && IA.cherche() && !I.mots.trim() ? "Chercher mes frais" : "Remplir tout de suite", S().frais && IA.cherche() && !I.mots.trim() ? `${nom} cherche les documents officiels, tu vérifies` : `${nom} est connecté. Il range, ou te pose ses questions`, true) : IA.remplit() ? voie("ia-direct", "plug", "Connecter mon IA", `Avec ${nom}, la baguette remplit toute seule`, true) : ""}
  ${lautre(oui || IA.remplit())}</div>
  ${I.copie || I.coller ? recoller() : `<button class="lien" data-a="ia-coller">J’ai déjà une réponse à coller</button>`}
  <p class="aide">${ico("lock", 16)} <span>${I.ouverte ? "" : oui && S().rang ? `Partent chez ${nom} : les noms que tu choisis, jamais leurs montants.` : oui ? `Partent chez ${nom} : ce que tu écris ici${S().outil ? "" : IA.montreNoms() ? ", et les noms notés dans cette partie, sans leurs montants" : ". Les noms déjà notés restent ici"}.` : ""}${oui && !I.ouverte ? "" : S().outil ? "Le message ne contient rien de toi." : "Le message contient les noms que tu as notés, jamais tes montants."} ${S().outil ? "Seule ta simulation se remplit." : "Rien n’est rempli avant ta validation."}</span></p>${oui && !S().outil && !S().rang && IA.nomsPermis() && !IA.montreNoms() ? `<button class="lien" data-a="ia-montrer">Lui montrer aussi les noms, pour éviter les doublons</button>` : ""}`;
}
const titreDe = () => (I.cadre?.nom ? h(I.cadre.nom) : S().titre), pense = () => `<div class="ia-pense" role="status"><span class="bag-rond">${pepite({ t: 92, humeur: "pense" })}<i>${ico("wand-sparkles", 38)}</i></span><b>${h(IA.nom())} ${S().rang ? "range ton patrimoine" : I.noms ? "cherche tes frais" : `remplit${S().outil || I.cadre ? "" : ` ${h(S().titre[0].toLowerCase() + S().titre.slice(1))}`}`}…</b><div class="ia-vus" aria-live="polite">${I.vus.slice(-8).map((n, i) => `<span data-k="vu-${i}-${h(n)}">${ico("check", 15)}${h(n)}</span>`).join("")}</div>${bouton("Arrêter", "ia-arret", { cl: "creux", icone: "x", large: false })}</div>`;
const questions = () => `<div class="ia-q">${I.Q.map((x, i) => `<div data-k="q-${I.dits.length}-${i}"><b>${h(x.q)}</b>${x.choix.length ? `<div class="puces">${x.choix.map((c) => `<button class="puce ${I.R[i] === c ? "on" : ""}" aria-pressed="${I.R[i] === c}" data-a="ia-choix" data-v="${i}" data-o="${h(c)}">${h(c)}</button>`).join("")}</div>` : ""}<input class="saisie" data-i="ia-rep" data-v="${i}" maxlength="300" autocomplete="off" enterkeyhint="${i < I.Q.length - 1 ? "next" : "done"}" placeholder="${x.choix.length ? "Ou écris ta réponse" : "Ta réponse"}" aria-label="${h(x.q)}" value="${h(x.choix.includes(I.R[i]) ? "" : I.R[i] || "")}"></div>`).join("")}
  ${bouton("Remplir avec mes réponses", "ia-repondre", { icone: "wand-sparkles", off: !Object.values(I.R).some((r) => r?.trim()) })}<button class="lien" data-a="ia-debut">Revenir</button></div>`;
// Chercher ses frais : les noms partent sur internet. La personne voit la liste exacte, l'allège, et c'est ce toucher-là qui la fait partir, à chaque fois.
const LOT = 6, MAXI = 24, neufs = () => { const { cacher } = pseudos(E.personnes); return cherchables(mesFrais()).map((x) => ({ ...x, dit: masquer(cacher(x.nom)) })); };
function liste() {
  const C = neufs(), n = C.filter((x) => I.noms.has(x.n)).length, gens = IA.nom();
  return `<div class="ia-q"><b>Quels noms chercher ?</b><div class="puces fr-noms">${C.map((x) => `<button class="puce ${I.noms.has(x.n) ? "on" : ""}" aria-pressed="${I.noms.has(x.n)}" data-k="fn-${x.n}" data-a="ia-nom" data-v="${x.n}">${h(x.dit)}</button>`).join("")}</div>
  <p class="aide">${ico("globe", 16)} <span>Les noms activés (placements, codes, contrats, établissements) partent chez ${h(gens)} par ton compte, puis sur internet ; ni tes montants, ni tes quantités. Éteins ceux que tu veux garder pour toi, et vérifie chaque taux après : une IA peut se tromper.</span></p>
  ${n > MAXI ? `<p class="aide">${ico("info", 16)} <span>${MAXI} noms au plus à la fois. Éteins-en ${n - MAXI}, tu les chercheras ensuite.</span></p>` : ""}${bouton(n ? `Chercher ${n > 1 ? `ces ${n} frais` : "ce frais"}` : "Active au moins un nom", "ia-chercher-frais", { icone: "search", off: !n || n > MAXI })}<button class="lien" data-a="ia-debut">Revenir</button></div>`;
}
// Ranger avec l'IA connectée : les noms partent, donc la personne les choisit. Ceux qui attendent une place sont déjà allumés.
const NOMS_MAX = 80, aPlacer = () => { const { cacher } = pseudos(E.personnes); return rangeables(E).map((x) => ({ ...x, dit: masquer(cacher(x.nom)) })); };
function listeRang() {
  const C = aPlacer(), n = C.filter((x) => I.noms.has(x.n)).length, W = C.filter((x) => x.attend), autres = C.filter((x) => !x.attend), rang = (L) => `<div class="puces fr-noms">${L.map((x) => `<button class="puce ${I.noms.has(x.n) ? "on" : ""}" aria-pressed="${I.noms.has(x.n)}" data-k="fn-${x.n}" data-a="ia-nom" data-v="${x.n}">${h(x.dit)}</button>`).join("")}</div>`;
  return `<div class="ia-q">${W.length ? `<b>À ranger</b>${rang(W)}` : ""}${autres.length ? `<details class="det" data-k="ia-autres"${W.length ? "" : " open"}><summary><span>${W.length ? "Vérifier aussi les autres" : "Quelles lignes vérifier ?"}</span></summary>${rang(autres)}</details>` : ""}
  ${n < Math.min(C.length, NOMS_MAX) ? `<button class="lien" data-a="ia-tous-noms">Tout ajouter</button>` : ""}<p class="aide">${ico("lock", 16)} <span>Les noms activés partent chez ${h(IA.nom())} par ton compte, avec leur type et leur établissement. Jamais tes montants.</span></p>
  ${n > NOMS_MAX ? `<p class="aide">${ico("info", 16)} <span>${NOMS_MAX} noms au plus à la fois. Éteins-en ${n - NOMS_MAX}.</span></p>` : ""}${bouton(n ? `Ranger ${n > 1 ? `ces ${n} lignes` : "cette ligne"}` : "Active au moins un nom", "ia-ranger", { icone: "wand-sparkles", off: !n || n > NOMS_MAX })}<button class="lien" data-a="ia-debut">Revenir</button></div>`;
}
/** Ce que la baguette montre pour cette section : les deux voies, l'attente, ou les questions. */
export const voies = () => ({ pense, questions, liste: S().rang ? listeRang : liste }[I.phase] || depart)();
/** La grande baguette change de section : ce qui est écrit reste, ce qui est copié repart. */
/** Un autre mois est choisi : le message copié n'est plus le bon, on le recopie. */
export const oublierCopie = () => { I.copie = false; I.ouverte = ""; };
export function viser(quoi) { if (I.quoi === quoi && !I.cadre) return; const { mots, colle, coller } = I; remettre(quoi); Object.assign(I, { mots, colle, coller }); }
const vue = () => feuille(I.phase === "questions" ? "Quelques questions" : I.phase === "liste" ? (S().rang ? "Ranger mon patrimoine" : "Chercher mes frais") : `${titreDe()}, avec mon IA`, `${I.phase ? "" : `<p class="doux">${S().outil ? `Dis ton projet, ou laisse-toi guider : les cases se remplissent toutes seules.` : `Une IA te connaît, ou tu lui dis ? Elle retrouve ${S().quoi}. Tu peux aussi lui joindre un relevé ou une capture. Je compare, je range, et tu valides.`}</p>`}${voies()}`);

// --- la réponse --------------------------------------------------------------------------------------------------------------
/** Des frais lus par une IA : à vérifier un par un sur la page des frais. Vrai si c'en était. */
export function recevoirFrais(t) { const f = lireFrais(t); if (!f?.L.length || parcours() !== "patrimoine") return false; if (!importPermis()) { fermer("avec-ia"); aller("abonnement", { suite: "importer", quoi: "frais" }); return true; } fermer("avec-ia"); if (revoir(f.L)) remettre("frais"); return true; }
/** Des lignes rangées par une IA : à regarder une par une avant de valider. Vrai si c'en était. */
export function recevoirRangement(t) { const f = lireRang(t); if (!f?.L.length || parcours() !== "patrimoine") return false; fermer("avec-ia"); if (!importPermis()) { aller("abonnement", { suite: "importer", quoi: "rangement" }); return true; } if (revoirRangement(f.L)) remettre("rangement"); return true; }
/** Un scénario écrit par une IA : ses étapes se posent dans « Enchaîner », d'où qu'il soit collé. */
export function recevoirChaine(t) { const x = lireChaine(t); if (!x || (!x.etapes.length && !Object.keys(x.depart).length) || parcours() !== "patrimoine") return false; fermer("avec-ia"); if (remplirChaine(x)) remettre("chaine"); return true; }
/** Une réponse collée, ici ou dans la baguette. Faux si ce n'est pas un tableau que je sais lire. */
export async function recevoirIA(t, quoi = null, cadre = null) {
  if (recevoirFrais(t) || recevoirChaine(t) || recevoirRangement(t)) return true;
  const T = lireTable(t); if (!T || T.rangs.length < 2 || (!T.quoi && (!quoi || estReponse(t)))) return false; const sorte = T.quoi || (quoi === "dca" ? "dca" : T.sorte); if (sorte === "dca" && cadre) situer(T.rangs, cadre);
  return recevoirRangs({ ...T, sorte, tout: !cadre });
}
export async function recevoirRangs(T) {
  if (T.sorte === "dca" && parcours() !== "patrimoine") return false; if (!importPermis()) { fermer("avec-ia"); aller("abonnement", { suite: "importer", quoi: T.sorte }); return true; }
  const lu = await recevoirTable({ tout: T.sorte === "dca", ...T }, comptes()); if (lu) { fermer("avec-ia"); vibrer(12); } return lu;
}
const patri = () => ["patrimoine", "portefeuille"].includes(I.quoi), envNom = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "";
// Une ligne lue pour un portefeuille ouvert, sans dire où elle est : elle est dans celui-là. Le site le sait, l'IA n'a pas à l'apprendre.
function situer(R, c) { const T = R[0].map((x) => String(x).toLowerCase()), a = T.findIndex((x) => /^compte/.test(x)), b = T.findIndex((x) => /^(?:courtier|etablissement)/.test(x)); for (const r of R.slice(1)) { if (r[a] || r[b]) continue; if (a >= 0) r[a] = envNom(c.enveloppe); if (b >= 0) r[b] = c.plateforme || ""; } }
const situerLignes = (t, c) => t.split("\n").map((l) => (/^[\s>*`]*PLACEMENT\s*\|/i.test(l) && !/\|\s*(?:compte|etablissement)\s*=\s*[^|\s]/i.test(l) ? `${l.trimEnd()} | compte=${envNom(c.enveloppe)} | etablissement=${c.plateforme || ""}` : l)).join("\n");
/** Vrai si la réponse a trouvé sa place. */
async function ranger(t, dit = false) {
  const { quoi, cadre } = I, ici = page(); if (cadre && patri()) t = situerLignes(t, cadre);
  if (lireFrais(t)) return recevoirFrais(t); if (lireChaine(t)) return recevoirChaine(t); if (lireRang(t)) return recevoirRangement(t);
  if (S().outil) { const L = lireCases(quoi, t); if (!L?.cases.length) return false; const n = remplirCases(quoi, L.cases); if (!n) return false; remettre(quoi); fermer("avec-ia"); return true; }
  if (await recevoirIA(t, S().table ? quoi : null, cadre)) { remettre(quoi); return true; }
  // La réponse au message de la baguette se range aussi, peu importe où elle est collée. Une section du mois remplit le mois affiché.
  if (quoi === "soldes" && !ici) { const n = soldesDits(t); if (n) { remettre(quoi); fermer("avec-ia"); vibrer(12); dire(n > 1 ? `${n} soldes remplis. Vérifie, puis touche « Mettre à jour ».` : "Solde rempli. Vérifie, puis touche « Mettre à jour »."); return true; } }
  if (estReponse(t) || dcaDedans(t)) { fermer("avec-ia"); if (collee(t, "", patri() ? "patrimoine" : "", ici ? null : M()?.cle, dit)) { remettre(quoi); return true; } dire("Commence d’abord ton mois, puis recolle la réponse.", { ton: "non" }); return true; }
  return false;
}
async function lire(t, el) {
  if (!(estDemande(t) && !lireTable(t)) && await ranger(t)) return;
  const sienne = estDemande(t) || estMessage(t) || estDemandeFrais(t) || estDemandeChaine(t) || estDemandeRang(t);
  if (!sienne && t.trim()) { I.rate = /\?/.test(t) && !/(?:^|\n)[\s>*`]*MON CAP\b/i.test(t) ? "question" : "bloc"; I.colle = t; secouer(el); vibrer([10, 40, 10]); return rendre(); }
  secouer(el); dire(sienne ? "Ça, c’est le message pour ton IA. Colle-le chez elle, puis rapporte ici sa réponse." : "Colle d’abord la réponse de ton IA.", { ton: "non" });
}

// --- tout de suite, avec l'IA connectée ----------------------------------------------------------------------------------------
const RATE = { not_granted: "Claude n’a pas eu ton accord cette fois. Touche encore, et accepte.", rate_limited: "Ton forfait Claude est au bout pour le moment. Réessaie plus tard, ou copie le message." };
async function lancer() {
  const moi = I, { devoiler } = pseudos(E.personnes); Object.assign(I, { phase: "pense", vus: [], stop: new AbortController() }); vibrer(12); rendre(); const taux = I.quoi === "credit" && IA.cherche() ? IA.tauxCredit().catch(() => null) : null;
  let t = ""; try { t = devoiler(await IA.remplir(texteDirect(), { stop: moi.stop.signal, direct: (x) => { const L = nomsArrives(devoiler(x)); if (I !== moi || L.length === moi.vus.length) return; moi.vus = L; rendre(); } })); } catch (e) { if (I !== moi) return; I.phase = I.Q.length ? "questions" : ""; rendre(); if (!moi.stop.signal.aborted) dire(RATE[e?.code] || `${IA.nom()} n’a pas répondu. Touche encore, ou copie le message.`, { ton: "non" }); return; }
  if (I !== moi) return; const Q = /(?:^|\n)[\s>*`]*MON CAP\b/i.test(t) ? [] : lireQuestions(t); if (Q.length && I.dits.length < 8) { Object.assign(I, { phase: "questions", Q, R: {} }); vibrer(8); return rendre(); }
  if (taux && /(?:^|\n)[\s>*`]*CASE\s*\|\s*(?:montant|annees)/i.test(t) && !/(?:^|\n)[\s>*`]*CASE\s*\|\s*taux\s*\|/i.test(t)) { const x = await Promise.race([taux, new Promise((f) => setTimeout(f, 12000, null))]); if (I !== moi) return; if (x) t = t.replace(/\n[\s`]*FIN\b/i, `\nCASE | taux | ${String(x.taux).replace(".", ",")} | taux moyen, ${x.date} | ${x.url}\nFIN`); }
  I.phase = ""; if (await ranger(t, true)) return; if (I === moi || !I.phase) rendre(); dire(`${IA.nom()} n’a rien trouvé à remplir. Dis-lui en plus, ou réponds à une question.`, { ton: "non" }); if (!moi.Q.length) { Object.assign(I, { phase: "questions", Q: premieres(), R: {} }); rendre(); }
}
async function chercherFrais() {
  const moi = I, C = neufs().filter((x) => I.noms.has(x.n)).slice(0, MAXI), T = mesFrais(), { cacher, devoiler } = pseudos(E.personnes), net = (t) => masquer(cacher(t)), lots = []; if (!C.length) return; for (let i = 0; i < C.length; i += LOT) lots.push(new Set(C.slice(i, i + LOT).map((x) => x.n)));
  Object.assign(I, { phase: "pense", vus: [], Q: [], stop: new AbortController() }); vibrer(12); rendre(); const L = []; let rate = null, vues = 0;
  const suivre = async () => { for (let lot; (lot = lots.shift()) && !moi.stop.signal.aborted && !rate; ) { try { const r = await IA.chercher(demanderFrais(T, { jour: auj(), seuls: lot, web: true, net }), { stop: moi.stop.signal }), x = r && lireFrais(devoiler(r.texte)); vues++; for (const y of x?.L || []) if (lot.has(y.n)) { L.push(y); moi.vus.push(y.nom); } if (I === moi) rendre(); } catch (e) { rate = e || {}; } } };
  await Promise.all([suivre(), suivre(), suivre()]); if (I !== moi || (moi.stop.signal.aborted && !L.length)) return; I.phase = "liste";
  if (L.length) { fermer("avec-ia"); if (revoir(L)) remettre("frais"); else rendre(); if (rate) dire("La recherche s’est arrêtée en route. Voici ce qui est trouvé.", { ton: "non" }); return; }
  rendre(); dire(rate ? RATE[rate.code] || "La recherche n’a pas abouti. Touche encore, ou copie le message." : vues ? `${IA.nom()} n’a trouvé aucun document sûr. Regarde dans ton contrat, ou essaie avec une autre IA.` : "La recherche sur internet n’est pas possible ici. Copie le message.", { ton: "non" });
}
// Sans internet d'abord : quelques secondes. Ce que l'IA n'a pas reconnu peut ensuite être cherché, seulement si la personne le demande.
async function rangerNoms(web = false) {
  const moi = I, C = aPlacer().filter((x) => I.noms.has(x.n)).slice(0, web ? MAXI : NOMS_MAX), { cacher, devoiler } = pseudos(E.personnes), net = (t) => masquer(cacher(t)), L = [], lots = []; if (!C.length) return; for (let i = 0; i < C.length; i += web ? LOT : NOMS_MAX) lots.push(new Set(C.slice(i, i + (web ? LOT : NOMS_MAX)).map((x) => x.id)));
  Object.assign(I, { phase: "pense", vus: [], Q: [], stop: new AbortController() }); vibrer(12); rendre(); let rate = null;
  const suivre = async () => { for (let lot; (lot = lots.shift()) && !moi.stop.signal.aborted && !rate; ) { try {
    const m = demanderRang(E, { jour: auj(), seuls: lot, direct: true, web, net }), t = web ? (await IA.chercher(m, { stop: moi.stop.signal }))?.texte : await IA.remplir(m, { stop: moi.stop.signal, direct: (x) => { const V = nomsArrives(devoiler(x)); if (I !== moi || V.length === moi.vus.length) return; moi.vus = V; rendre(); } });
    const lu = lireRang(devoiler(t || ""))?.L || []; L.push(...lu); if (web && I === moi) { moi.vus.push(...lu.map((x) => x.nom)); rendre(); } } catch (e) { rate = e || {}; } } };
  await Promise.all(web ? [suivre(), suivre(), suivre()] : [suivre()]); if (I !== moi || (moi.stop.signal.aborted && !L.length)) return; I.phase = "liste"; if (rate && !L.length) { rendre(); return dire(RATE[rate.code] || `${IA.nom()} n’a pas répondu. Touche encore, ou copie le message.`, { ton: "non" }); }
  fermer("avec-ia"); const vu = revoirRangement(L, { net, demandees: new Set(C.map((x) => x.id)), chercher: !web && IA.cherche() ? (ids) => { remettre("rangement"); I.noms = new Set(aPlacer().filter((x) => ids.has(x.id)).map((x) => x.n)); ouvrir("avec-ia", vue); rangerNoms(true); } : null }); if (vu) remettre("rangement"); else rendre();
}
async function dicter() {
  vibrer(8); if (Dictee.visible()) return Dictee.arreter(); const moi = I, deja = I.mots.trim(), poser = (t) => { if (!t || I !== moi) return; I.mots = deja ? `${deja}, ${t}` : t; const z = document.querySelector('[data-i="ia-mots"]'); if (z) z.value = I.mots; }; const parole = Dictee.dicter(poser); rendre(); const { texte: t } = await parole; poser(t); rendre();
}
agir({
  "ia-prompt": (d) => {
    const v = SECTIONS[d.v] ? d.v : "releve", x = SECTIONS[v]; if (!ouverteATous(x) && E.parcours && !importPermis()) return aller("abonnement", { suite: "importer", quoi: v }); const cle = d.c || null, y = cle && (CADRES.get(cle) || lieux(M()?.plan || planRepris(E.mois, M()?.cle), E.actifs, E.personnes[0]?.id || "").find((z) => z.cle === cle)), v0 = y && (nomPf(E, cle) || y.nom), g = y && { cle, nom: v0, dit: `mon portefeuille « ${v0} »`, enveloppe: y.enveloppe, plateforme: y.plateforme, ids: new Set(y.ids || []) };
    if (I.quoi !== v || (I.cadre?.cle || null) !== cle || I.phase === "pense") remettre(v, g || null); vibrer(8); ouvrir("avec-ia", vue);
  },
  "ia-vite": (d) => { faire("ia-prompt", { v: d.q }); faire("ia-ouvrir", { v: d.v }); },
  "ia-periode": (d) => { if (I.periode === d.v) return; I.periode = d.v; I.copie = false; vibrer(8); rendre(); },
  "ia-copier": async (d, el) => { const suite = copierVite(texte()); vibrer(); if (!(await suite)) { secouer(el); return dire("Ton navigateur refuse la copie. Touche encore, ou essaie depuis un autre navigateur.", { ton: "non" }); } I.copie = true; I.ouverte = ""; rendre(); dire("Message copié. Colle-le dans ton IA."); },
  // Le lien s'ouvre tout seul : la copie part dans le même geste, l'écran ne bouge qu'après.
  "ia-ouvrir": (d) => { const x = autreIA(d.v), moi = I; if (!x) return; const suite = copierVite(texte()); vibrer(); setTimeout(async () => { const ok = await suite; if (I !== moi) return; Object.assign(I, { copie: ok, coller: true, ouverte: ok ? x.nom : "" }); retenirIA(x.id); rendre(); dire(ok ? `Message copié : colle-le dans ${x.nom}` : "La copie n’a pas marché. Touche « Copier le message ».", ok ? {} : { ton: "non" }); }, 80); },
  "ia-coller": () => { I.coller = true; vibrer(8); rendre(); setTimeout(() => document.querySelector('[data-i="ia-colle"]')?.focus(), 60); },
  "ia-colle": (d, el) => { const avant = !!I.colle.trim(); I.colle = el.value; if (el.value.length > 40 && /^\s*FIN\s*[`\s]*$/im.test(el.value) && !estDemande(el.value)) return lire(el.value, el); if (avant !== !!I.colle.trim()) rendre(); },
  // Une réponse sans le bloc attendu : un mot à renvoyer à son IA, sans rien d'elle dedans.
  "ia-relance": async (d, el) => { const debut = DEBUT(S()).replace("…", ""), suite = copierVite(`Merci. Redonne-moi maintenant ta réponse finale dans le format demandé dans mon premier message : un seul bloc de texte, sans tableau ni gras. La première ligne est « ${debut} », la dernière est « FIN ». N’invente rien : si une information te manque, laisse-la de côté.`); vibrer(); if (!(await suite)) { secouer(el); return dire("Ton navigateur refuse la copie. Touche encore, ou essaie depuis un autre navigateur.", { ton: "non" }); } I.rate = ""; I.colle = ""; rendre(); dire("Copié. Colle-le dans ton IA, puis rapporte sa réponse ici."); },
  "ia-lire": (d, el) => { I.rate = ""; return lire(document.querySelector('[data-i="ia-colle"]')?.value ?? I.colle, el); },
  "ia-montrer": () => { maj(() => IA.montrerNoms(true)); vibrer(8); },
  "ia-mots": (d, el) => { if (Dictee.visible()) Dictee.arreter(); I.mots = el.value; }, "ia-dicter": dicter,
  "ia-direct": () => { if (!directe()) return faire("ia-connecter"); if (Dictee.visible()) Dictee.arreter(); if (S().rang) { const C = aPlacer(), X = C.filter((x) => x.attend); if (!C.length) return dire("Ajoute d’abord une ligne à ton patrimoine.", { ton: "non" }); Object.assign(I, { phase: "liste", noms: new Set((X.length ? X : C).slice(0, NOMS_MAX).map((x) => x.n)) }); vibrer(12); return rendre(); } if (I.mots.trim()) return lancer(); if (S().frais && IA.cherche()) { const C = neufs(), X = C.filter((x) => !x.sait); Object.assign(I, { phase: "liste", noms: new Set((X.length ? X : C).slice(0, MAXI).map((x) => x.n)) }); vibrer(12); return rendre(); } Object.assign(I, { phase: "questions", Q: premieres(), R: {}, dits: [] }); vibrer(12); rendre(); },
  "ia-choix": (d) => { I.R[+d.v] = I.R[+d.v] === d.o ? "" : d.o; vibrer(8); rendre(); }, "ia-rep": (d, el) => { const avant = Object.values(I.R).some((r) => r?.trim()); I.R[+d.v] = el.value; if (avant !== Object.values(I.R).some((r) => r?.trim()) || I.Q[+d.v]?.choix.length) rendre(); },
  "ia-repondre": () => { if (!Object.values(I.R).some((r) => r?.trim())) return; I.dits = [...I.dits, ...I.Q.map((x, i) => ({ q: x.q, r: (I.R[i] || "").trim() }))].slice(-12); lancer(); },
  "ia-nom": (d) => { const n = +d.v; if (!I.noms.delete(n)) I.noms.add(n); vibrer(8); rendre(); }, "ia-chercher-frais": chercherFrais, "ia-ranger": () => rangerNoms(), "ia-tous-noms": () => { I.noms = new Set(aPlacer().slice(0, NOMS_MAX).map((x) => x.n)); vibrer(8); rendre(); },
  "ia-arret": () => { I.stop?.abort(); I.phase = I.Q.length ? "questions" : (S().frais || S().rang) && I.noms ? "liste" : ""; vibrer(8); rendre(); }, "ia-debut": () => { Object.assign(I, { phase: "", Q: [], R: {}, dits: [], noms: null }); rendre(); },
});
