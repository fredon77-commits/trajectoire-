// « Importer avec mon IA » : la personne donne ma question à son IA, qui lit Finary chez elle, puis colle la réponse ici.
// L'appli n'appelle personne. Le texte collé est lu par calculs/relais.js, montré par importer-lignes.js, et rien n'est écrit avant le dernier bouton.
//
// Ce qui se retient d'une fois sur l'autre, dans E.vus.relais, sans jamais le texte collé :
//   { ia, relies: [les IA déjà reliées], faits: [les petits pas cochés], etape: 1 à 4, foyer, copie, maj: le jour du dernier import, ids: les lignes qu'il contenait, qui: { "1": id d'une personne… } }
import { E, maj, auj, parcours, enDemo, auChangement } from "../etat.js";
import { question, lire, exemple } from "../calculs/relais.js";
import { classeDe } from "../calculs/patrimoine.js";
import { copier } from "../services/fichiers.js";
import { h, ico, eur, agir, bouton, aller, retour, rendre, nav, dire, vibrer, secouer, pluie, pluriel, segments, pastille, ouvrir, fermer, feuille } from "../ui.js";
import { parle } from "../pepite.js";
import { poserLignes, apercuLignes, lignesDe, viderLignes } from "./importer-lignes.js";
import { enLettres } from "./periodes.js";

const MCP = "https://public-api.finary.com/mcp";
const LECTURE = ["Autorise la lecture seule", "Choisis « Authorize read-only access ». Ne coche ni les opérations ni les modifications : je n’en ai pas besoin."], COMPTE = ["Connecte-toi à ton compte Finary", "Sur la page de Finary, jamais ici."];
const IA = {
  claude: { nom: "Claude", lien: "https://claude.ai/new", page: "https://claude.ai/directory/finary-mcp", pas: [["Ouvre la page de Finary dans Claude", "Avec le compte Claude que tu utilises d’habitude."], ["Touche « Connect to Claude »", "Le bouton peut aussi s’appeler « Connecter » ou « Ajouter »."], COMPTE, LECTURE] },
  chatgpt: { nom: "ChatGPT", lien: "https://chatgpt.com/", page: "https://chatgpt.com/plugins", pas: [["Ouvre la page des plugins de ChatGPT", "Tu la trouves aussi dans ses réglages, « Plugins »."], ["Cherche Finary, puis touche « Install »", "Le bouton peut aussi s’appeler « Installer »."], COMPTE, LECTURE] },
  autre: { nom: "ton IA", pas: [["Ouvre les réglages de ton IA", "Cherche « Connecteurs », « Applications » ou « MCP »."], ["Ajoute Finary", "S’il n’est pas dans la liste, colle l’adresse qui est juste en dessous."], COMPTE, LECTURE] },
};
const PAS = ["Mon IA", "Relier", "Question", "Réponse"], VRAI = (x) => typeof x === "string" && x.length < 65;

// --- ce qui se retient ---------------------------------------------------------------------------------------------
export function memoire(x = E.vus?.relais) {
  x = x && typeof x === "object" ? x : {}; const L = (l) => (Array.isArray(l) ? l : []), ia = Object.hasOwn(IA, x.ia ?? "") ? x.ia : null, relies = L(x.relies).filter((k) => typeof k === "string" && Object.hasOwn(IA, k)), n = Math.min(4, Math.max(1, Math.round(+x.etape) || 1));
  return { ia, relies, faits: L(x.faits).filter((i) => Number.isInteger(i) && i >= 0 && i < 4), etape: !ia ? 1 : n > 2 && !relies.includes(ia) ? 2 : n, foyer: x.foyer === "moi" ? "moi" : "tous", copie: !!x.copie, maj: /^\d{4}-\d\d-\d\d$/.test(x.maj ?? "") ? x.maj : null, ids: L(x.ids).filter(VRAI), qui: Object.fromEntries(Object.entries(x.qui && typeof x.qui === "object" ? x.qui : {}).filter(([k, v]) => /^(\d+|commun|sans)$/.test(k) && VRAI(v))) };
}
const noter = (x) => maj(() => { E.vus.relais = { ...memoire(), ...x }; });

// --- le brouillon : le texte collé et ce que j'en lis, en mémoire seulement ---------------------------------------------
const R = {};
const vider = () => { if (R.pret && lignesDe() === R.pret) viderLignes(); const { pile = [], sansColler = false } = R; for (const k in R) delete R[k]; Object.assign(R, { pile, sansColler, texte: "", debut: "", lu: null, pret: null, souci: null, qui: {}, exemple: false }); };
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
  const v = memoire(), ids = [...x.crees, ...T.map((r) => r.a).filter((a) => a && a !== "non" && a !== "neuf")]; E.vus.relais = { ...v, etape: 3, copie: false, maj: auj(), ids: [...new Set(entiere() ? ids : [...v.ids, ...ids])].slice(0, 2000), qui: { ...v.qui, ...R.qui } };
  R.pile = []; R.pret = null; vider();
}

// --- les écrans --------------------------------------------------------------------------------------------------------------
const mention = (icone, t) => `<p class="mention">${ico(icone, 16)}<span>${t}</span></p>`, dehors = (href, texte, cl = "plein", v = "") => `<a class="btn ${cl} large" href="${href}" target="_blank" rel="noopener noreferrer" data-a="relais-dehors" data-v="${v}">${ico("external-link", 20)}<span>${texte}</span></a>`;
const constat = (ton, icone, titre, t, plus = "") => `<div class="carte constat ${ton}">${ico(icone, 22)}<div><b>${titre}</b>${t ? `<p>${t}</p>` : ""}${plus}</div></div>`;
const MARQUES = "Appli indépendante. Finary, Claude et ChatGPT sont des marques de leurs propriétaires.";

function pas(v, n) {
  const fait = [!!v.ia, v.relies.includes(v.ia), v.copie || !!R.lu, false], libre = [true, !!v.ia, fait[1], fait[1]];
  return `<ol class="re-pas" aria-label="Les étapes">${PAS.map((t, i) => { const ici = i + 1 === n, ok = fait[i] && !ici, dedans = `<i>${ok ? ico("check", 18) : i + 1}</i><span>${t}</span>`; return `<li class="${ici ? "ici" : ""} ${ok ? "ok" : ""}"${ici ? ' aria-current="step"' : ""}>${libre[i] && !ici ? `<button data-a="relais-etape" data-v="${i + 1}" aria-label="Étape ${i + 1}, ${t}${ok ? ", faite" : ""}">${dedans}</button>` : `<span>${dedans}</span>`}</li>`; }).join("")}</ol>`;
}
export function relais() {
  const v = memoire(), n = R.lu ? 4 : v.etape; if (R.lu && R.pret && lignesDe() !== R.pret) poser(); // un fichier importé entre-temps avait pris la place
  return `<section class="page-relais" data-k="re-${R.lu ? "voir" : n}">${pas(v, n)}${R.lu ? voir() : [choisir, relier, demander, coller][n - 1](v)}</section>`;
}
export const avant = () => (R.lu || R.pile.length) && "relais-avant";

const CHOIX = [["claude", "message-circle", 2, "Claude", "Un petit guide, une seule fois"], ["chatgpt", "messages-square", 3, "ChatGPT", "Un petit guide, une seule fois"], ["autre", "sparkles", 7, "Une autre IA", "Si elle accepte les connecteurs"], ["sans", "file-up", 4, "Je n’en ai pas", "Un fichier ou la saisie"]];
const choisir = (v) => `<h1>${RELAIS}</h1>${parle("Tu suis déjà ton patrimoine dans Finary ? Ton IA prépare un tableau, tu le colles ici, tu vérifies, tu enregistres.")}
  <h2>Quelle IA utilises-tu ?</h2><div class="re-choix">${CHOIX.map(([k, i, t, nom, sous]) => `<button class="carte vers-pf ${v.ia === k ? "on" : ""}" data-a="relais-ia" data-v="${k}"${k === "sans" ? "" : ` aria-pressed="${v.ia === k}"`}>${pastille(i, t, 44)}<span><b>${nom}</b><small>${v.relies.includes(k) ? "Déjà reliée" : sous}</small></span>${ico("chevron-right", 20)}</button>`).join("")}</div>
  ${constat("info", "lock", "Ton mot de passe reste chez toi", "Je ne me connecte pas à Finary et je ne te demanderai jamais ton mot de passe. C’est toi qui copies et qui colles.")}${mention("info", MARQUES)}`;

function relier(v) {
  const ia = IA[v.ia], n = v.faits.length, fini = n >= ia.pas.length;
  return `<h1>Relie Finary à ${ia.nom}</h1>${parle(fini ? "Bravo, tout est coché. On passe à la question." : `${n ? "Continue, je coche avec toi." : `Ça se passe chez ${ia.nom}, pas ici, et une seule fois.`} Coche chaque pas quand il est fait.`, { humeur: fini ? "fete" : "clin" })}
  <div class="carte re-liste">${ia.pas.map(([t, sous], i) => { const ok = v.faits.includes(i); return `<div class="re-coche ${ok ? "ok" : ""}"><button role="checkbox" aria-checked="${ok}" data-a="relais-coche" data-v="${i}"><i>${ok ? ico("check", 18) : i + 1}</i><span><b>${t}</b><small>${sous}</small></span></button>${!i && ia.page ? dehors(ia.page, "Ouvrir la page", ok ? "creux" : "plein", "relier") : ""}</div>`; }).join("")}</div>
  ${v.ia === "autre" ? `<div class="carte re-adresse">${adresse()}</div>` : ""}
  <div class="faq"><details><summary>Ça ne marche pas ?${ico("chevron-down", 20)}</summary><div>${v.ia === "claude" ? `<p>La page ne s’ouvre pas ? Ouvre les connecteurs de Claude, touche « Ajouter », puis « Ajouter un connecteur personnalisé ». Écris Finary comme nom et colle cette adresse :</p>${adresse()}${dehors("https://claude.ai/customize/connectors", "Ouvrir les connecteurs", "creux")}<p>Un compte Claude gratuit peut n’accepter qu’un seul connecteur personnalisé.</p>` : ""}<ul><li>Dans Finary, menu Sécurité, « Allow AI assistants (MCP) » doit être allumé.</li><li>Passe par un navigateur, sur ordinateur si tu peux. Ensuite, ça marche aussi dans l’appli avec le même compte.</li><li>Un VPN ou un compte d’entreprise peut bloquer.</li><li>Selon ta formule ou ton pays, Finary peut ne pas être proposé.</li></ul><button class="lien" data-a="relais-ia" data-v="sans">Faire autrement, sans IA</button></div></details>
  <details><summary>Couper l’accès plus tard${ico("chevron-down", 20)}</summary><div><p>Retire Finary des connecteurs de ton IA. Dans Finary, menu Sécurité, éteins aussi « Allow AI assistants (MCP) ».</p></div></details></div>
  ${mention("info", `Les menus de ${ia.nom} et de Finary peuvent changer. Cherche alors un mot proche.`)}
  <div class="collant">${bouton(n ? "C’est relié, je continue" : "C’est déjà relié", "relais-relie", { cl: n ? "plein" : "creux", icone: "check" })}</div>`;
}
const adresse = () => `<button class="adresse" data-a="relais-adresse">${ico("copy", 18)}<span>${MCP}</span></button>`;

const questionDe = (v = memoire()) => question({ ia: v.ia, personnes: E.personnes, foyer: v.foyer !== "moi", jour: auj() });
function demander(v) {
  const ia = IA[v.ia], n = vraies().length;
  return `<h1>${v.maj ? "On met à jour ?" : `Pose ma question à ${ia.nom}`}</h1>${parle(`${v.maj ? `Dernière mise à jour le <b>${enLettres(v.maj)}</b>. ` : R.reprise ? "On reprend où tu en étais. " : ""}${v.copie ? `C’est copié. Ouvre ${ia.nom}, colle ma question dans une nouvelle conversation, puis envoie.` : `Copie ma question, puis colle-la dans ${ia.nom}. Je l’ai écrite pour toi.`}`, { humeur: v.copie ? "clin" : "content" })}
  ${n > 1 ? `<div class="champ"><span class="et">Je demande les comptes de qui ?</span>${segments("relais-foyer", [["tous", "Tout le foyer"], ["moi", "Un seul profil"]], v.foyer, { nom: "Les comptes de qui" })}</div>` : ""}
  <div class="re-duo">${v.copie ? `<button class="btn re-fait large" data-a="relais-copier">${ico("circle-check", 20)}<span>Question copiée</span></button>` : bouton("Copier la question", "relais-copier", { icone: "copy" })}${ia.lien ? dehors(ia.lien, `Ouvrir ${ia.nom}`, v.copie ? "plein" : "creux", "question") : ""}</div>
  <p class="aide">${ico("lightbulb", 16)} <span>${v.ia === "chatgpt" ? "Avant d’envoyer, vérifie que Finary est allumé dans les outils de la conversation." : v.ia === "claude" ? "Claude te demande s’il peut utiliser Finary ? Accepte la lecture." : "Avant d’envoyer, vérifie que Finary est allumé dans la conversation."}</span></p>
  <div class="faq"><details${R.voir ? " open" : ""}><summary>Voir la question${ico("chevron-down", 20)}</summary><div><pre class="re-question" tabindex="0">${h(questionDe(v))}</pre></div></details>
  <details><summary>Ce que ton IA va voir${ico("chevron-down", 20)}</summary><div><ul><li>Dans Finary : tes comptes, tes placements, tes dettes et leurs montants.</li><li>D’ici : rien. Ma question ne contient ni tes chiffres, ni ton nom.</li></ul></div></details></div>
  ${mention("shield-check", "Tes chiffres passent par l’IA que tu as choisie, selon ses propres règles. Ici, ils restent sur ton téléphone.")}
  <div class="collant">${bouton("J’ai la réponse", "relais-etape", { cl: v.copie && !ia.lien ? "plein" : "creux", icone: "arrow-right", d: { v: 4 } })}</div>`;
}

const peutColler = () => !R.sansColler && typeof globalThis.navigator?.clipboard?.readText === "function";
const AIDES = {
  question: ["C’est ma question", ["Revoir la question", 3]], connecteur: ["Ton IA ne voit pas Finary", ["Relier Finary", 2]], refus: ["Ton IA n’a pas voulu", ["Recopier la question", 3]], coupee: ["Il manque la suite", null], rien: ["Aucune ligne", ["Revoir la question", 3]],
  "hors-sujet": ["Je ne reconnais pas la réponse", ["Revoir la question", 3]], "trop-long": ["C’est trop long", null], vide: ["Rien à lire", null],
};
const suite = (t) => `<div class="re-suite">${bouton("Copier « continue »", "relais-continue", { cl: "creux", icone: "copy" })}${t}</div>`;
function souci() {
  const { cas, texte } = R.souci, [titre, sortie] = AIDES[cas] || ["Je n’y arrive pas", null];
  return constat("alerte", "triangle-alert", titre, `${h(texte)}${cas === "hors-sujet" ? " Si ton IA te pose une question, réponds-lui d’abord." : ""}`, cas === "coupee" ? suite("") : sortie ? bouton(sortie[0], "relais-etape", { cl: "creux", d: { v: sortie[1] } }) : "");
}
function coller(v) {
  const ia = IA[v.ia], t = R.texte.trim();
  return `<h1>${R.debut ? "Colle la suite" : "Colle sa réponse"}</h1>${parle(R.debut ? `Dis « continue » à ${ia.nom}, copie ce qui arrive, et colle-le ici. Je garde le début.` : `Dans ${ia.nom}, touche « Copier » en haut du tableau, puis reviens ici.`, { humeur: R.souci ? "pense" : "content" })}
  ${R.souci ? souci() : ""}
  ${peutColler() && !t ? bouton("Coller", "relais-coller", { icone: "download" }) : ""}
  <label class="champ"><span class="et">${peutColler() && !t ? "Ou colle à la main" : "La réponse"}</span><textarea class="saisie re-texte" rows="${t ? 7 : 4}" data-i="relais-texte" data-k="re-texte" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="Appuie longtemps ici, puis « Coller »">${h(R.texte)}</textarea></label>
  ${t ? `<div class="re-duo">${bouton("Lire la réponse", "relais-lire", { icone: "eye" })}${bouton("Effacer et recoller", "relais-refaire", { cl: "creux", icone: "trash-2" })}</div>` : ""}
  ${enDemo() && !t && !R.debut ? `<div class="carte re-essai">${ico("play", 20)}<span><b>Pas d’IA sous la main ?</b><small>Essaie avec une réponse d’exemple, aux chiffres inventés.</small></span>${bouton("Voir un exemple", "relais-exemple", { cl: "creux" })}</div>` : ""}
  ${mention("lock", "Je lis ce texte sur ton téléphone. Rien n’est enregistré avant ton accord.")}
  ${AIDES[R.souci?.cas]?.[1]?.[1] === 3 ? "" : `<button class="lien" data-a="relais-etape" data-v="3">Revoir la question</button>`}`;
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
export const RELAIS = "Importer avec mon IA", sousRelais = () => { const { maj: d } = memoire(); return d ? `Dernière mise à jour le ${enLettres(d)}` : "Finary, avec Claude ou ChatGPT"; };
export const entreeRelais = () => (parcours() === "patrimoine" ? `<button class="carte vers-pf" data-k="entree-relais" data-a="relais">${pastille("sparkles", 7, 44)}<span><b>${RELAIS}</b><small>${sousRelais()}</small></span>${ico("chevron-right", 20)}</button>` : "");

// --- les gestes ---------------------------------------------------------------------------------------------------------------------
const hautDePage = () => globalThis.document?.scrollingElement?.scrollTo({ top: 0, behavior: "instant" });
// Quitter l'aperçu garde le texte collé : on le relit d'un geste. Un texte refusé, lui, s'en va.
const refermer = () => { const t = R.lu && !R.exemple ? R.texte : R.souci ? "" : null; if (t !== null || R.lu) { vider(); R.texte = t || ""; } };
function passer(n, x = {}) { const v = memoire(); refermer(); R.reprise = R.voir = false; if (n !== v.etape) R.pile.push(v.etape); noter({ ...x, etape: n }); hautDePage(); }
const ecrire = async (t, ok, rate) => { const r = await copier(t); if (r) { vibrer(); if (ok) dire(ok); } else dire(rate, { ton: "non" }); return r; };
agir({
  relais: () => { const v = memoire(); if (nav.page === "relais") { fermer(); return rendre(); } R.pile = []; R.reprise = v.etape > 1 && !v.maj; aller("relais"); },
  "relais-avant": () => { if (R.lu) { refermer(); rendre(); return hautDePage(); } const n = R.pile.pop(); if (!n) return retour(); refermer(); noter({ etape: n }); hautDePage(); },
  "relais-etape": (d) => passer(+d.v),
  "relais-ia": (d) => {
    if (d.v === "sans") return ouvrir("relais-sans", () => feuille("Pas de souci", `${parle("Tu n’as pas besoin d’une IA. Il y a deux autres chemins, choisis celui qui t’arrange.")}${bouton("Importer un fichier", "importer", { icone: "file-up", d: { v: "portefeuille" } })}<p class="aide">Le tableau CSV ou Excel de ton courtier ou de ta plateforme.</p>${bouton("Ajouter à la main", "actif-ajouter", { cl: "creux", icone: "plus" })}<p class="aide">Une ligne à la fois : un livret, une action, un logement…</p>`));
    if (!Object.hasOwn(IA, d.v)) return; const v = memoire(); vibrer(8); passer(v.relies.includes(d.v) ? 3 : 2, { ia: d.v, ...(v.ia === d.v ? {} : { faits: [], copie: false }) });
  },
  "relais-coche": (d, el) => { const v = memoire(), i = +d.v, on = !v.faits.includes(i); noter({ faits: on ? [...v.faits, i] : v.faits.filter((x) => x !== i) }); vibrer(8); if (on && v.faits.length + 1 >= IA[v.ia].pas.length) pluie(18, el); },
  "relais-relie": () => { const v = memoire(); vibrer(); passer(3, { relies: [...new Set([...v.relies, v.ia])], faits: IA[v.ia].pas.map((_, i) => i) }); },
  "relais-adresse": () => ecrire(MCP, "Adresse copiée", "Je n’ai pas pu copier. Appuie longtemps sur l’adresse."),
  "relais-foyer": (d) => { noter({ foyer: d.o === "moi" ? "moi" : "tous", copie: false }); },
  "relais-copier": async () => { if (await ecrire(questionDe(), "", "Je n’ai pas pu copier. Appuie longtemps sur la question.")) { vider(); noter({ copie: true }); } else { R.voir = true; rendre(); } },
  // La page de l'IA s'ouvre à côté. Au retour, la personne tombe sur l'étape suivante.
  "relais-dehors": (d) => { setTimeout(() => { const v = memoire(); if (nav.page !== "relais") return; if (d.v === "relier") { if (!v.faits.includes(0)) noter({ faits: [...v.faits, 0] }); } else if (v.copie && v.etape === 3) passer(4); }, 700); },
  "relais-coller": async (d, el) => {
    let t = null; try { t = await navigator.clipboard.readText(); } catch { /* refusé */ } if (nav.page !== "relais" || R.lu) return;
    if (t === null) { R.sansColler = true; rendre(); dire("Ton téléphone ne me laisse pas coller. Appuie longtemps dans la case, puis « Coller ».", { ton: "non" }); return void setTimeout(() => document.querySelector(".re-texte")?.focus(), 60); }
    if (!t.trim()) { secouer(el); return dire("Rien à coller. Copie d’abord la réponse de ton IA.", { ton: "non" }); } lireTexte(t);
  },
  "relais-texte": (d, el, ev) => { const n = el.value.length - R.texte.length; if (/paste|drop/i.test(ev?.inputType || "") || n > 40) return void lireTexte(el.value); R.texte = el.value; R.souci = null; rendre(); },
  "relais-lire": () => lireTexte(R.texte), "relais-refaire": () => { vider(); rendre(); hautDePage(); }, "relais-exemple": () => lireTexte(exemple({ jour: auj() }), { fictif: true }),
  "relais-continue": () => ecrire("continue", `Copié. Envoie « continue » à ${nomIA()}.`, "Je n’ai pas pu copier. Écris « continue » à ton IA."),
  "relais-suite": () => { const t = R.texte; vider(); R.debut = t; rendre(); hautDePage(); },
  "relais-qui": (d) => { if (!R.lu) return; R.qui = attribuer(R.qui, d.v, d.o, membresDe(R.lu.lignes), E.personnes); vibrer(6); poser(); rendre(); },
  "relais-rien": () => { R.pile = []; vider(); retour() || aller("patrimoine", {}, { racine: true }); dire("Rien n’a été ajouté"); },
});
