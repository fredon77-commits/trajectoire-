// « Importer Finary avec Claude » (ou ChatGPT, ou une autre IA) : un bouton ouvre l'IA avec ma question, elle lit Finary chez elle, et la personne rapporte la réponse ici d'un geste.
// L'appli n'appelle personne : ma question part dans le lien et dans le presse-papiers, sans aucune donnée de la personne. Le texte rapporté est lu par calculs/relais.js, montré par importer-lignes.js, et rien n'est écrit avant le dernier bouton.
//
// Ce qui se retient d'une fois sur l'autre, dans E.vus.relais, sans jamais le texte rapporté :
//   { ia, relies: [les IA déjà reliées], ouvert: la page pour relier a été ouverte, etape: 1 à 3, foyer, copie: le jour où la question est partie, maj: le jour du dernier import, ids: les lignes qu'il contenait, qui: { "1": id d'une personne… } }
import { E, maj, auj, parcours, enDemo, auChangement } from "../etat.js";
import { question, lire, exemple } from "../calculs/relais.js";
import { classeDe } from "../calculs/patrimoine.js";
import { copier, copierVite } from "../services/fichiers.js";
import { natif } from "../services/natif.js";
import { peutLire, presse, copieLe } from "../services/partage.js";
import { sources } from "../services/cours.js";
import { h, ico, eur, agir, faire, bouton, aller, retour, rendre, nav, dire, vibrer, secouer, pluie, pluriel, segments, pastille, ouvrir, fermer, feuille } from "../ui.js";
import { parle } from "../pepite.js";
import { poserLignes, apercuLignes, lignesDe, viderLignes } from "./importer-lignes.js";
import { enLettres } from "./periodes.js";

const MCP = "https://public-api.finary.com/mcp";
const LECTURE = ["Autorise la lecture seule", "Choisis « Authorize read-only access ». Ne coche ni les opérations ni les modifications : je n’en ai pas besoin."], COMPTE = "Puis connecte-toi à ton compte Finary, sur sa page, jamais ici.";
// lien + ecrit : ma question arrive déjà écrite dans la case du message. Ce n'est promis par aucune des deux : la question est toujours copiée en plus.
const IA = {
  claude: { nom: "Claude", lien: "https://claude.ai/new", ecrit: "q", page: "https://claude.ai/directory/finary-mcp", pas: [["Ouvre la page de Finary dans Claude", "Avec le compte Claude que tu utilises d’habitude."], ["Touche « Connect to Claude »", `Le bouton peut aussi s’appeler « Connecter » ou « Ajouter ». ${COMPTE}`], LECTURE] },
  chatgpt: { nom: "ChatGPT", lien: "https://chatgpt.com/", ecrit: "prompt", page: "https://chatgpt.com/plugins", pas: [["Ouvre la page des plugins de ChatGPT", "Tu la trouves aussi dans ses réglages, « Plugins »."], ["Cherche Finary, puis touche « Install »", `Le bouton peut aussi s’appeler « Installer ». ${COMPTE}`], LECTURE] },
  autre: { nom: "ton IA", pas: [["Ouvre les réglages de ton IA", "Cherche « Connecteurs », « Applications » ou « MCP »."], ["Ajoute Finary", `S’il n’est pas dans la liste, colle l’adresse qui est juste en dessous. ${COMPTE}`], LECTURE] },
};
const PAS = ["Mon IA", "Relier", "Demander", "Vérifier"], VRAI = (x) => typeof x === "string" && x.length < 65, JOUR = /^\d{4}-\d\d-\d\d$/;

// --- ce qui se retient ---------------------------------------------------------------------------------------------
export function memoire(x = E.vus?.relais) {
  x = x && typeof x === "object" ? x : {}; const L = (l) => (Array.isArray(l) ? l : []), ia = Object.hasOwn(IA, x.ia ?? "") ? x.ia : null, relies = L(x.relies).filter((k) => typeof k === "string" && Object.hasOwn(IA, k)), n = Math.min(3, Math.max(1, Math.round(+x.etape) || 1));
  return { ia, relies, ouvert: !!x.ouvert, etape: !ia ? 1 : n > 2 && !relies.includes(ia) ? 2 : n, foyer: x.foyer === "moi" ? "moi" : "tous", copie: JOUR.test(x.copie ?? "") ? x.copie : null, maj: JOUR.test(x.maj ?? "") ? x.maj : null, ids: L(x.ids).filter(VRAI), qui: Object.fromEntries(Object.entries(x.qui && typeof x.qui === "object" ? x.qui : {}).filter(([k, v]) => /^(\d+|commun|sans)$/.test(k) && VRAI(v))) };
}
const noter = (x) => maj(() => { E.vus.relais = { ...memoire(), ...x }; });

// --- le brouillon : le texte collé et ce que j'en lis, en mémoire seulement ---------------------------------------------
const R = {};
const vider = () => { if (R.pret && lignesDe() === R.pret) viderLignes(); const { pile = [], sansColler = false, partie = 0 } = R; for (const k in R) delete R[k]; Object.assign(R, { pile, sansColler, partie, texte: "", debut: "", lu: null, pret: null, souci: null, qui: {}, exemple: false }); };
vider(); auChangement(() => { R.pile = []; vider(); });
const vraies = () => E.personnes.filter((p) => !p.commun), nomIA = () => IA[memoire().ia || "autre"].nom, reponseDe = () => (R.exemple ? "la réponse d’exemple" : `la réponse de ${nomIA()}`);

// --- qui est « membre 1 » ? ---------------------------------------------------------------------------------------------
export const cleMembre = (m) => (m === null || m === undefined ? "sans" : String(m)), NON = "non";
export const membresDe = (L) => [...new Set(L.map((l) => cleMembre(l.membre)))].sort((a, b) => (+a || (a === "commun" ? 98 : 99)) - (+b || (b === "commun" ? 98 : 99)));
// Deux membres sont deux personnes : en choisir une déjà prise échange les deux, et le dernier se remplit tout seul.
export function attribuer(qui, m, p, membres, personnes) {
  const N = { ...qui, [m]: p }, num = membres.filter((x) => +x), P = personnes.filter((x) => !x.commun).map((x) => x.id); if (!+m || num.length > P.length || p === NON) return N;
  for (const x of num) if (x !== m && N[x] === p) { if (qui[m] && qui[m] !== p) N[x] = qui[m]; else delete N[x]; }
  const vides = num.filter((x) => !N[x]), libres = P.filter((x) => !num.some((y) => N[y] === x)); if (vides.length === 1 && libres.length === 1) N[vides[0]] = libres[0]; return N;
}
// Ce que je sais déjà : les réponses de la dernière fois, et le compte commun du foyer.
export function devinerQui(membres, retenu, personnes) {
  const N = {}; for (const m of membres) { const c = m === "commun" && personnes.find((p) => p.commun); if (retenu[m] === NON || personnes.some((p) => p.id === retenu[m])) N[m] = retenu[m]; else if (c) N[m] = c.id; } return N;
}

// --- lire ---------------------------------------------------------------------------------------------------------------
function lireTexte(t, { fictif = false } = {}) {
  const debut = R.debut, tout = debut ? `${debut}\n${t}` : t; if (R.pret && lignesDe() === R.pret) viderLignes(); Object.assign(R, { texte: t, lu: null, pret: null, souci: null, exemple: fictif });
  const lu = lire(tout, { jour: auj(), noms: E.personnes.map((p) => p.nom).filter(Boolean) });
  if (!lu.ok || !lu.lignes.length) { R.souci = { cas: lu.cas, texte: lu.erreur || "Je n’ai trouvé aucune ligne à lire dans cette réponse." }; vibrer([20, 40, 20]); rendre(); hautDePage(); return false; }
  Object.assign(R, { lu, texte: tout, debut: "", qui: E.personnes.length > 1 ? devinerQui(membresDe(lu.lignes), memoire().qui, E.personnes) : {} }); document.activeElement?.blur?.(); poser(); vibrer(); if (lu.controle.juste) pluie(14); rendre(); hautDePage(); return true;
}
const manque = () => (E.personnes.length > 1 ? membresDe(R.lu.lignes).filter((m) => !R.qui[m]) : []);
function poser() {
  if (manque().length) { if (R.pret && lignesDe() === R.pret) viderLignes(); R.pret = null; return; }
  const seul = E.personnes.length < 2, L = R.lu.lignes.filter((l) => seul || R.qui[cleMembre(l.membre)] !== NON), tout = L.length === R.lu.lignes.length;
  R.pret = { ...R.lu, verifie: tout ? R.lu.verifie : null, avis: R.lu.avis.filter((t) => !/^La réponse s’arrête au milieu/.test(t)), lignes: seul ? L : L.map((l) => ({ ...l, qui: R.qui[cleMembre(l.membre)] })) };
  poserLignes(R.pret, reponseDe(), { fixe: true, ailleurs: true, ou: "dans la réponse", sortie: "relais-rien", absentes, apres });
}
// Les lignes de la dernière fois qui n'y sont plus : je le dis une fois, seulement si la réponse est entière.
const entiere = () => R.lu?.cas === "lue" && memoire().foyer === "tous" && !Object.values(R.qui).includes(NON);
const absentes = (T) => { const ids = new Set(memoire().ids), vus = new Set(T.flatMap((r) => [r.a, r.actif, ...r.choix])); return entiere() ? E.actifs.filter((a) => ids.has(a.id) && !vus.has(a.id) && (a.quantite || a.valeur)) : []; };
// Dans le même geste que l'ajout, donc dans le même « Annuler ».
function apres(x, T) {
  const v = memoire(), ids = [...x.crees, ...T.map((r) => r.a).filter((a) => a && a !== "non" && a !== "neuf")]; E.vus.relais = { ...v, etape: 3, copie: null, maj: auj(), ids: [...new Set(entiere() ? ids : [...v.ids, ...ids])].slice(0, 2000), qui: { ...v.qui, ...R.qui } };
  R.pile = []; R.pret = null; vider();
}

// --- les écrans --------------------------------------------------------------------------------------------------------------
const mention = (icone, t) => `<p class="mention">${ico(icone, 16)}<span>${t}</span></p>`, dehors = (href, texte, cl = "plein", v = "") => `<a class="btn ${cl} large" href="${href}" target="_blank" rel="noopener noreferrer" data-a="relais-dehors" data-v="${v}">${ico("external-link", 20)}<span>${texte}</span></a>`;
const constat = (ton, icone, titre, t, plus = "") => `<div class="carte constat ${ton}">${ico(icone, 22)}<div><b>${titre}</b>${t ? `<p>${t}</p>` : ""}${plus}</div></div>`;
const MARQUES = "Appli indépendante. Finary, Claude et ChatGPT sont des marques de leurs propriétaires.";

function pas(v, n) {
  const fait = [!!v.ia, v.relies.includes(v.ia), !!R.lu, false], libre = [true, !!v.ia, fait[1], false];
  return `<ol class="re-pas" aria-label="Les étapes">${PAS.map((t, i) => { const ici = i + 1 === n, ok = fait[i] && !ici, dedans = `<i>${ok ? ico("check", 18) : i + 1}</i><span>${t}</span>`; return `<li class="${ici ? "ici" : ""} ${ok ? "ok" : ""}"${ici ? ' aria-current="step"' : ""}>${libre[i] && !ici ? `<button data-a="relais-etape" data-v="${i + 1}" aria-label="Étape ${i + 1}, ${t}${ok ? ", faite" : ""}">${dedans}</button>` : `<span>${dedans}</span>`}</li>`; }).join("")}</ol>`;
}
export function relais() {
  const v = memoire(), n = R.lu ? 4 : v.etape; if (R.lu && R.pret && lignesDe() !== R.pret) poser(); // un fichier importé entre-temps avait pris la place
  return `<section class="page-relais" data-k="re-${R.lu ? "voir" : n === 3 && attend(v) ? "coller" : n}">${pas(v, n)}${R.lu ? voir() : [choisir, relier, attend(v) ? coller : demander][n - 1](v)}</section>`;
}
// La question est partie aujourd'hui, ou un texte est déjà là : on attend la réponse.
const attend = (v) => v.copie === auj() || !!R.debut || !!R.souci || !!R.texte.trim();
const attendIci = (v = memoire()) => !R.lu && v.etape === 3 && attend(v) && !!R.partie;
export const avant = () => (R.lu || R.pile.length || attendIci()) && "relais-avant";

const CHOIX = [["claude", "message-circle", 2, "Claude", "À relier une seule fois"], ["chatgpt", "messages-square", 3, "ChatGPT", "À relier une seule fois"], ["autre", "sparkles", 7, "Une autre IA", "Si elle accepte les connecteurs"], ["sans", "file-up", 4, "Je n’en ai pas", "Un fichier ou la saisie"]];
const choisir = (v) => `<h1>Importe ton compte Finary</h1>${parle("Tu suis déjà ton patrimoine dans Finary ? Ton IA le lit pour toi, tu rapportes sa réponse ici, et je range tout.")}
  <h2>Quelle IA utilises-tu ?</h2><div class="re-choix">${CHOIX.map(([k, i, t, nom, sous]) => `<button class="carte vers-pf ${v.ia === k ? "on" : ""}" data-a="relais-ia" data-v="${k}"${k === "sans" ? "" : ` aria-pressed="${v.ia === k}"`}>${pastille(i, t, 44)}<span><b>${nom}</b><small>${v.relies.includes(k) ? "Déjà reliée" : sous}</small></span>${ico("chevron-right", 20)}</button>`).join("")}</div>
  ${constat("info", "lock", "Ton mot de passe reste chez toi", "Je ne me connecte pas à Finary et je ne te demanderai jamais ton mot de passe. C’est toi qui copies et qui colles.")}${mention("info", MARQUES)}`;

function relier(v) {
  const ia = IA[v.ia], page = (cl) => (ia.page ? dehors(ia.page, `Relier Finary à ${ia.nom}`, cl, "relier") : "");
  return `<h1>Relie Finary à ${ia.nom}</h1>${parle(v.ouvert ? `C’est relié ? On continue. Sinon, reprends la page là où tu en étais.` : `Ça se passe chez ${ia.nom}, pas ici, et une seule fois.`, { humeur: v.ouvert ? "content" : "clin" })}
  <ol class="carte re-suivre">${ia.pas.map(([t, sous]) => `<li><b>${t}</b><small>${sous}</small></li>`).join("")}</ol>
  ${v.ia === "autre" ? `<div class="carte re-adresse">${adresse()}</div>` : ""}
  <div class="re-duo">${v.ouvert || !ia.page ? bouton("C’est relié, je continue", "relais-relie", { icone: "check" }) + page("creux") : page("plein") + bouton("C’est déjà relié", "relais-relie", { cl: "creux", icone: "check" })}</div>
  <div class="faq"><details><summary>Ça ne marche pas ?${ico("chevron-down", 20)}</summary><div>${v.ia === "claude" ? `<p>La page ne s’ouvre pas ? Ouvre les connecteurs de Claude, touche « Ajouter », puis « Ajouter un connecteur personnalisé ». Écris Finary comme nom et colle cette adresse :</p>${adresse()}${dehors("https://claude.ai/customize/connectors", "Ouvrir les connecteurs", "creux")}<p>Un compte Claude gratuit peut n’accepter qu’un seul connecteur personnalisé.</p>` : ""}<ul><li>Dans Finary, menu Sécurité, « Allow AI assistants (MCP) » doit être allumé.</li><li>Passe par un navigateur, sur ordinateur si tu peux. Ensuite, ça marche aussi dans l’appli avec le même compte.</li><li>Un VPN ou un compte d’entreprise peut bloquer.</li><li>Selon ta formule ou ton pays, Finary peut ne pas être proposé.</li></ul><button class="lien" data-a="relais-ia" data-v="sans">Faire autrement, sans IA</button></div></details>
  <details><summary>Couper l’accès plus tard${ico("chevron-down", 20)}</summary><div><p>Retire Finary des connecteurs de ton IA. Dans Finary, menu Sécurité, éteins aussi « Allow AI assistants (MCP) ».</p></div></details></div>
  ${mention("info", `Les menus de ${ia.nom} et de Finary peuvent changer. Cherche alors un mot proche.`)}`;
}
const adresse = () => `<button class="adresse" data-a="relais-adresse">${ico("copy", 18)}<span>${MCP}</span></button>`;

const questionDe = (v = memoire()) => question({ ia: v.ia, personnes: E.personnes, foyer: v.foyer !== "moi", jour: auj() });
const lienDe = (ia, t) => (ia.ecrit ? `${ia.lien}?${ia.ecrit}=${encodeURIComponent(t)}` : ia.lien);
const laQuestion = (t) => `<details${R.voir ? " open" : ""}><summary>Voir la question${ico("chevron-down", 20)}</summary><div><pre class="re-question" tabindex="0">${h(t)}</pre><button class="lien" data-a="relais-copier">Copier la question</button></div></details>`;
function demander(v) {
  const ia = IA[v.ia], n = vraies().length, t = questionDe(v);
  return `<h1>${v.maj ? "On met à jour ?" : `Demande à ${ia.nom}`}</h1>${parle(`${v.maj ? `Dernière mise à jour le <b>${enLettres(v.maj)}</b>. ` : R.reprise ? "On reprend où tu en étais. " : ""}${ia.lien ? `Un bouton, et ${ia.nom} s’ouvre avec ma question.` : "Je copie ma question, tu la colles dans ton IA."}`)}
  ${n > 1 ? `<div class="champ"><span class="et">Je demande les comptes de qui ?</span>${segments("relais-foyer", [["tous", "Tout le foyer"], ["moi", "Un seul profil"]], v.foyer, { nom: "Les comptes de qui" })}</div>` : ""}
  ${ia.lien ? `<a class="btn plein large" href="${h(lienDe(ia, t))}" target="_blank" rel="noopener noreferrer" data-a="relais-demander">${ico("external-link", 20)}<span>Demander à ${ia.nom}</span></a>` : bouton("Copier la question", "relais-demander", { icone: "copy" })}
  <ol class="carte re-suivre">${[["Envoie ma question", ia.lien ? "La case est vide ? Appuie longtemps dedans, puis « Coller » : je l’ai copiée." : "Dans une nouvelle conversation, appuie longtemps, puis « Coller »."], ["Accepte la lecture de Finary", v.ia === "chatgpt" ? "Avant d’envoyer, vérifie que Finary est allumé dans les outils de la conversation." : v.ia === "claude" ? "Claude te demande s’il peut utiliser Finary : c’est oui." : "Avant d’envoyer, vérifie que Finary est allumé dans la conversation."], ["Copie sa réponse, puis reviens ici", "Le bouton « Copier » est en haut du tableau."]].map(([a, b]) => `<li><b>${a}</b><small>${b}</small></li>`).join("")}</ol>
  <div class="faq">${laQuestion(t)}
  <details><summary>Ce que ton IA va voir${ico("chevron-down", 20)}</summary><div><ul><li>Dans Finary : tes comptes, tes placements, tes dettes et leurs montants.</li><li>D’ici : rien. Ma question ne contient ni tes chiffres, ni ton nom.</li></ul></div></details></div>
  ${mention("shield-check", "Tes chiffres passent par l’IA que tu as choisie, selon ses propres règles. Ici, ils restent sur ton téléphone.")}
  <button class="lien" data-a="relais-attendre">J’ai déjà la réponse</button>`;
}

const peutColler = () => !R.sansColler && peutLire();
const AIDES = {
  question: ["C’est ma question", ["Refaire la demande", 3]], connecteur: ["Ton IA ne voit pas Finary", ["Relier Finary", 2]], refus: ["Ton IA n’a pas voulu", ["Refaire la demande", 3]], coupee: ["Il manque la suite", null], rien: ["Aucune ligne", ["Refaire la demande", 3]],
  "hors-sujet": ["Je ne reconnais pas la réponse", ["Refaire la demande", 3]], "trop-long": ["C’est trop long", null], vide: ["Rien à lire", null],
};
const suite = (t) => `<div class="re-suite">${bouton("Copier « continue »", "relais-continue", { cl: "creux", icone: "copy" })}${t}</div>`;
function souci() {
  const { cas, texte } = R.souci, [titre, sortie] = AIDES[cas] || ["Je n’y arrive pas", null];
  return constat("alerte", "triangle-alert", titre, `${h(texte)}${cas === "hors-sujet" ? " Si ton IA te pose une question, réponds-lui d’abord." : ""}`, cas === "coupee" ? suite("") : sortie ? bouton(sortie[0], "relais-etape", { cl: "creux", d: { v: sortie[1] } }) : "");
}
function coller(v) {
  const ia = IA[v.ia], t = R.texte.trim(), dit = R.debut ? `Dis « continue » à ${ia.nom}, copie ce qui arrive, et colle-le ici. Je garde le début.` : R.arrive ? "Tu as copié quelque chose. C’est sa réponse ? Touche le bouton, je la lis." : `Dans ${ia.nom} : envoie ma question, accepte la lecture de Finary, puis touche « Copier » en haut du tableau.`;
  return `<h1>${R.debut ? "Colle la suite" : `J’attends la réponse de ${ia.nom}`}</h1>${parle(dit, { humeur: R.souci ? "pense" : R.arrive ? "fete" : "content" })}
  ${R.rate ? constat("alerte", "copy", "Ma question n’est pas copiée", "Si la case est vide chez ton IA, copie-la d’ici.", bouton("Copier la question", "relais-copier", { cl: "creux", icone: "copy" })) : ""}
  ${R.souci ? souci() : ""}
  ${peutColler() && !t ? bouton(R.debut ? "Coller la suite" : "Coller la réponse", "relais-coller", { icone: "download" }) : ""}
  <label class="champ"><span class="et">${peutColler() && !t ? "Ou colle à la main" : "La réponse"}</span><textarea class="saisie re-texte" rows="${t ? 7 : peutColler() ? 2 : 4}" data-i="relais-texte" data-k="re-texte" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="Appuie longtemps ici, puis « Coller »">${h(R.texte)}</textarea></label>
  ${t ? `<div class="re-duo">${bouton("Lire la réponse", "relais-lire", { icone: "eye" })}${bouton("Effacer et recoller", "relais-refaire", { cl: "creux", icone: "trash-2" })}</div>` : ia.lien ? dehors(ia.lien, `Revenir dans ${ia.nom}`, "creux", "question") : ""}
  ${enDemo() && !t && !R.debut ? `<div class="carte re-essai">${ico("play", 20)}<span><b>Pas d’IA sous la main ?</b><small>Essaie avec une réponse d’exemple, aux chiffres inventés.</small></span>${bouton("Voir un exemple", "relais-exemple", { cl: "creux" })}</div>` : ""}
  ${natif() ? mention("lightbulb", "Tu peux aussi sélectionner sa réponse, toucher « Partager », puis Mon Cap.") : ""}${mention("lock", "Je lis ce texte sur ton téléphone. Rien n’est enregistré avant ton accord.")}
  ${AIDES[R.souci?.cas]?.[1]?.[1] === 3 ? "" : `<button class="lien" data-a="relais-etape" data-v="3">Refaire la demande</button>`}`;
}

// --- vérifier -----------------------------------------------------------------------------------------------------------------
const deux = (a, b, f = eur) => (a === null || a === undefined ? "Ton IA n’a pas donné ce total" : `Annoncé : ${f(a)}`), juste = (a, b) => (a === null || a === undefined ? "" : Math.abs(a - b) <= 100 ? "ok" : "non");
function controle() {
  const c = R.lu.controle, faux = c.contredites || [], L = [["Lignes", deux(c.annoncees, c.lues, String), `${c.lues}`, c.annoncees === null || c.annoncees === undefined ? "" : c.annoncees === c.lues ? "ok" : "non"], ["Ce que tu as", deux(c.avoirsDits), eur(c.avoirsLus), juste(c.avoirsDits, c.avoirsLus)], ...(c.dettesDites || c.dettesLues ? [["Ce que tu dois", deux(c.dettesDites), eur(c.dettesLues), juste(c.dettesDites, c.dettesLues)]] : [])];
  const [ton, icone, titre] = R.lu.cas === "coupee" ? ["alerte", "triangle-alert", "Ce que j’ai pu lire"] : c.juste === true ? ["ok", "circle-check", "Tout tombe juste"] : c.juste === false ? ["alerte", "triangle-alert", "Ça ne tombe pas juste"] : faux.length ? ["alerte", "triangle-alert", faux.length > 1 ? `${faux.length} lignes se contredisent` : "Une ligne se contredit"] : ["info", "info", "À comparer toi-même"];
  return `<div class="carte re-controle ${ton}"><p class="re-verdict">${ico(icone, 22)}<b>${titre}</b></p>${L.map(([t, dit, lu, ok]) => `<div class="re-ligne ${ok}"><span><b>${t}</b><small>${dit}</small></span><b>${lu}</b>${ok ? ico(ok === "ok" ? "check" : "circle-alert", 18) : "<i></i>"}</div>`).join("")}${faux.length ? `<p class="aide alerte">${ico("triangle-alert", 16)} <span>${h(faux.slice(0, 3).join(", "))}${faux.length > 3 ? "…" : ""} : quantité × prix ne donne pas la valeur écrite. Le total peut avoir suivi l’erreur. Vérifie dans Finary.</span></p>` : ""}<p class="aide">Une IA peut se tromper. Compare avec Finary avant d’enregistrer.</p><button class="lien" data-a="relais-refaire">Coller une autre réponse</button></div>`;
}
function membres() {
  const M = membresDe(R.lu.lignes); if (E.personnes.length < 2) return M.length > 1 ? `<p class="aide">${ico("users", 16)} <span>La réponse parle de plusieurs personnes. Ici, il n’y a que toi : je mets tout chez toi. Pour séparer, ajoute d’abord une personne dans tes comptes.</span></p>` : "";
  const nom = (m) => (+m ? `Qui est « membre ${m} » ?` : m === "commun" ? "À qui est ce qui est commun ?" : "À qui sont ces lignes ?");
  return `<div class="carte re-membres"><b>${M.length > 1 ? "Qui est qui ?" : "C’est à qui ?"}</b>${M.map((m) => { const L = R.lu.lignes.filter((l) => cleMembre(l.membre) === m), v = L.reduce((t, l) => t + (l.devise && l.devise !== "EUR" ? 0 : (classeDe(l).dette ? -1 : 1) * (l.valeur || 0)), 0); return `<div class="champ" data-k="re-m${m}"><span class="et">${nom(m)}</span><small>${pluriel(L.length, "ligne")}, ${eur(v)} : ${h(L.slice(0, 3).map((l) => l.nom).join(", "))}${L.length > 3 ? "…" : ""}</small><div class="puces">${[...E.personnes.map((p) => [p.id, h(p.nom || "Sans nom")]), [NON, "Ne pas importer"]].map(([id, t]) => `<button class="puce ${R.qui[m] === id ? "on" : ""}" aria-pressed="${R.qui[m] === id}" data-a="relais-qui" data-v="${m}" data-o="${h(id)}">${t}</button>`).join("")}</div></div>`; }).join("")}</div>`;
}
function voir() {
  const m = manque(), coupee = R.lu.cas === "coupee";
  return `<h1>Vérifie, puis enregistre</h1>${R.exemple ? constat("info", "play", "Ceci est un exemple", "Les chiffres sont inventés. Rien ne vient de toi.") : ""}
  ${coupee ? constat("alerte", "triangle-alert", "Il manque la fin", `La réponse s’arrête au milieu. Envoie « continue » à ${nomIA()}, puis colle la suite avant d’enregistrer.`, suite(bouton("Coller la suite", "relais-suite", { icone: "plus" }))) : ""}${controle()}${membres()}
  ${m.length ? `${parle(m.length > 1 ? "Ton IA numérote les personnes. Dis-moi qui est qui, et je te montre les lignes." : "Dis-moi à qui c’est, et je te montre les lignes.", { humeur: "pense" })}` : apercuLignes()}`;
}

// --- l'entrée, depuis les autres écrans -----------------------------------------------------------------------------------------
// La bêta privée lit Finary directement par Claude : sa lecture prend alors la place de cet écran partout, sans que l'appli publiée la connaisse.
const directe = () => sources.find((x) => x.remplace === "relais");
export const RELAIS = "Importer Finary avec Claude", nomRelais = () => directe()?.nom || RELAIS, sousRelais = () => { const x = directe(), { maj: d } = memoire(); return x ? x.detail() : attend(memoire()) && !R.lu ? "J’attends la réponse de ton IA" : d ? `Dernière mise à jour le ${enLettres(d)}` : "Ou avec ChatGPT, ou une autre IA"; };
export const entreeRelais = () => (parcours() === "patrimoine" ? `<button class="carte vers-pf" data-k="entree-relais" data-a="relais">${pastille(directe()?.icone || "sparkles", 7, 44)}<span><b>${nomRelais()}</b><small>${h(sousRelais())}</small></span>${ico("chevron-right", 20)}</button>` : "");

// --- les gestes ---------------------------------------------------------------------------------------------------------------------
const hautDePage = () => globalThis.document?.scrollingElement?.scrollTo({ top: 0, behavior: "instant" });
// Quitter l'aperçu garde le texte collé : on le relit d'un geste. Un texte refusé, lui, s'en va.
const refermer = () => { const t = R.lu && !R.exemple ? R.texte : R.souci ? "" : null; if (t !== null || R.lu) { vider(); R.texte = t || ""; } };
function passer(n, x = {}) { const v = memoire(); refermer(); R.reprise = R.voir = false; if (n !== v.etape) R.pile.push(v.etape); noter({ ...x, etape: n }); hautDePage(); }
const ecrire = async (t, ok, rate) => { const r = await copier(t); if (r) { vibrer(); if (ok) dire(ok); } else dire(rate, { ton: "non" }); return r; };
agir({
  relais: (d) => { if (directe() && d?.v !== "page") return faire(directe().action); const v = memoire(); if (nav.page === "relais") { fermer(); return rendre(); } R.pile = []; R.reprise = v.etape > 1 && !v.maj; aller("relais"); },
  "relais-avant": () => { if (R.lu) { refermer(); rendre(); return hautDePage(); } if (attendIci()) { vider(); noter({ copie: null }); return hautDePage(); } const n = R.pile.pop(); if (!n) return retour(); refermer(); noter({ etape: n }); hautDePage(); },
  "relais-etape": (d) => { R.arrive = R.rate = false; passer(+d.v, +d.v === 3 ? { copie: null } : {}); },
  "relais-ia": (d) => {
    if (d.v === "sans") return ouvrir("relais-sans", () => feuille("Pas de souci", `${parle("Tu n’as pas besoin d’une IA. Il y a deux autres chemins, choisis celui qui t’arrange.")}${bouton("Importer un fichier", "importer", { icone: "file-up", d: { v: "portefeuille" } })}<p class="aide">Le tableau CSV ou Excel de ton courtier ou de ta plateforme.</p>${bouton("Ajouter à la main", "actif-ajouter", { cl: "creux", icone: "plus" })}<p class="aide">Une ligne à la fois : un livret, une action, un logement…</p>`));
    if (!Object.hasOwn(IA, d.v)) return; const v = memoire(); vibrer(8); passer(v.relies.includes(d.v) ? 3 : 2, { ia: d.v, copie: null, ...(v.ia === d.v ? {} : { ouvert: false }) });
  },
  "relais-relie": () => { const v = memoire(); vibrer(); pluie(18); passer(3, { relies: [...new Set([...v.relies, v.ia])], ouvert: true }); },
  "relais-adresse": () => ecrire(MCP, "Adresse copiée", "Je n’ai pas pu copier. Appuie longtemps sur l’adresse."),
  "relais-foyer": (d) => { noter({ foyer: d.o === "moi" ? "moi" : "tous", copie: null }); },
  "relais-copier": async () => { if (await ecrire(questionDe(), "Question copiée", "Je n’ai pas pu copier. Appuie longtemps sur la question.")) R.rate = false; else R.voir = true; rendre(); },
  // Le même appui copie la question et ouvre l'IA. Au retour, la page attend la réponse.
  "relais-demander": async (d, el) => {
    const copie = copierVite(questionDe()), sort = el?.tagName === "A"; R.partie = Date.now(); vibrer(); if (sort) await new Promise((ok) => setTimeout(ok, 700)); const ok = await copie; if (nav.page !== "relais" || R.lu) return;
    refermer(); R.texte = ""; R.reprise = false; R.rate = !ok; if (!sort && !ok) { R.rate = false; R.voir = true; rendre(); return dire("Je n’ai pas pu copier. Appuie longtemps sur la question.", { ton: "non" }); } noter({ copie: auj() }); hautDePage(); if (!sort) dire("Question copiée. Colle-la dans ton IA.");
  },
  "relais-attendre": () => { R.partie ||= 1; noter({ copie: auj() }); hautDePage(); },
  // La page pour relier s'ouvre à côté : au retour, le bouton pour continuer est devant.
  "relais-dehors": (d) => { if (d.v === "relier") setTimeout(() => { if (nav.page === "relais" && !memoire().ouvert) noter({ ouvert: true }); }, 700); },
  "relais-coller": async (d, el) => {
    let t = null; try { t = await presse(); } catch { /* refusé */ } if (nav.page !== "relais" || R.lu) return;
    if (t === null) { R.sansColler = true; rendre(); dire("Ton téléphone ne me laisse pas coller. Appuie longtemps dans la case, puis « Coller ».", { ton: "non" }); return void setTimeout(() => document.querySelector(".re-texte")?.focus(), 60); }
    if (!t.trim()) { secouer(el); return dire("Rien à coller. Copie d’abord la réponse de ton IA.", { ton: "non" }); } lireTexte(t);
  },
  "relais-texte": (d, el, ev) => { const n = el.value.length - R.texte.length; if (/paste|drop/i.test(ev?.inputType || "") || n > 40) return void lireTexte(el.value); R.texte = el.value; R.souci = null; rendre(); },
  "relais-lire": () => lireTexte(R.texte), "relais-refaire": () => { vider(); noter({ copie: auj() }); hautDePage(); }, "relais-exemple": () => lireTexte(exemple({ jour: auj() }), { fictif: true }),
  "relais-continue": () => ecrire("continue", `Copié. Envoie « continue » à ${nomIA()}.`, "Je n’ai pas pu copier. Écris « continue » à ton IA."),
  // Un texte envoyé par « Partager » depuis une autre appli.
  "relais-recu": (x) => {
    if (parcours() !== "patrimoine") return dire("Ce texte se range dans le parcours patrimoine.", { ton: "non" });
    if (nav.page !== "relais") { fermer(); R.pile = []; vider(); aller("relais"); } else if (R.lu) { R.pile = []; vider(); } if (!lireTexte(x.texte) && !memoire().ia) { const { texte } = R.souci; vider(); rendre(); dire(texte, { ton: "non" }); }
  },
  "relais-suite": () => { const t = R.texte; vider(); R.debut = t; rendre(); hautDePage(); },
  "relais-qui": (d) => { if (!R.lu) return; R.qui = attribuer(R.qui, d.v, d.o, membresDe(R.lu.lignes), E.personnes); vibrer(6); poser(); rendre(); },
  "relais-rien": () => { R.pile = []; vider(); retour() || aller("patrimoine", {}, { racine: true }); dire("Rien n’a été ajouté"); },
});
// De retour dans l'appli : si quelque chose a été copié depuis ma question, je propose de le lire. Je ne le lis pas toute seule.
globalThis.document?.addEventListener?.("visibilitychange", async () => { if (document.visibilityState !== "visible" || nav.page !== "relais" || R.lu || !attend(memoire()) || !R.partie) return; const t = await copieLe(); if (t > R.partie + 3000 && !R.arrive) { R.arrive = true; rendre(); } });
