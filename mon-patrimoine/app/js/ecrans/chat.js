import { bouge } from "./bouge.js";
import { E, M, maj, parcours, compteNom, auChangement, enDemo, id as neufId } from "../etat.js";
import { leJour, manquePour, estPassee } from "../calculs/budget.js";
import { enLigne, salon } from "../services/api.js";
import * as IA from "../services/ia.js";
import { demanderAMonIA } from "./mon-ia.js";
import * as Cerveau from "../services/cerveau.js";
import { repondre } from "../services/assistant.js";
import * as Dictee from "../services/dictee.js";
import * as Fils from "../services/conversations.js";
import { carte, claire, lasse } from "../pepite/attente.js";
import * as Dialogue from "../pepite/dialogue.js";
import { demandeSiNote, memeChose } from "../pepite/semaine2-9.js";
import { ACTIONS, TITRE, aConfirmer, executer, trouverActifs } from "../pepite/actions.js";
import { classeDe, enPlacement } from "../calculs/mouvements.js";
import { classeDuNom } from "../calculs/patrimoine.js";
import { CLASSES } from "../contenu/classes.js";
import { RISQUE } from "../contenu/risque.js";
import { montants } from "../pepite/nombres.js";
import { nu } from "../pepite/mots.js";
import { reponse, patience } from "../pepite/comprendre.js";
import { importPermis } from "./importer.js";
import { lireChaine } from "../calculs/chaine.js"; import { collee } from "./baguette.js"; import { estReponse } from "../calculs/reponse-ia.js"; import { lireTable } from "../calculs/table-ia.js"; import { recevoirIA } from "./avec-ia.js"; import { lire as lireFrais } from "../calculs/frais.js"; import { lire as lireRang } from "../calculs/ranger-actif.js";
import { ouvertes } from "../pepite/idees.js";
import { ecrit, autrement } from "../pepite/oral.js";
import { portefeuilles, lignes as positions } from "./periodes.js";
import { ouvertSur, relire, premier, h, ico, eur, agir, bouton, aller, rendre, ouvrir, fermer, dire, faire, calme, vibrer, pastille, pluie, feuille, confirmer, pluriel } from "../ui.js";
import { pepite } from "../pepite.js";
import { appareil } from "../grand.js";
import { riche, source, numeros, besoinDeParler, support, signalement } from "./aide.js";
import { estRefus, phraseSujet } from "../services/sujet.js";
import { guide, placer } from "./guide.js";
import "./connecter.js";
import { INFO, toutVert } from "./etapes.js";
import { mesIdees, carteIdee } from "./pepite-accueil.js";

// L'écran de Pépite. Sans IA connectée : le guide (guide.js), des choix à toucher, ni champ ni micro. Avec elle : on lui écrit ou on dicte.
// Ce que l'appli comprend sans hésiter se fait ici, tout de suite ; le reste va à l'IA. Rien ne s'enregistre sans passer par pepite/actions.js.
const C = { fil: [], file: [], attente: false, lent: false, tour: 0, haut: "", dit: "", plan: null, demande: null, garde: null, gare: null, mot: "", oral: false, humeur: "", brouillon: "" };
const IDEES = { budget: ["Combien il me reste ?", "Comment ajouter un compte ?", ["Comment réduire mes courses ?", "reduire-courses"], ["C’est quoi une charge fixe ?", "charge-ou-depense"]], epargne: ["Combien je peux mettre de côté ?", ["Livret A ou LDDS ?", "livret-a-ou-ldds"], "C’est quoi le matelas ?", ["C’est quoi un placement ?", "cest-quoi-placement"]], patrimoine: ["Combien il me reste ?", ["C’est quoi un ETF ?", "cest-quoi-etf"], ["PEA ou compte-titres ?", "pea-ou-compte-titres"], ["Comment sont taxés mes gains ?", "flat-tax"]] };
// Une suggestion touchée mène à sa fiche par son identifiant, jamais par une nouvelle recherche.
const puce = (s) => { const [q, id] = Array.isArray(s) ? s : [s.q ?? s, s.id]; return `<button class="puce" data-a="chat-idee" data-v="${h(q)}"${id ? ` data-id="${h(id)}"` : ""}>${h(q)}</button>`; };

// L'œil fermé cache aussi ce qui a déjà été dit : les montants de la personne, pas les plafonds et les règles des fiches.
const SOMME = /[+\u2212-]?\d[\d\s\u00a0\u202f]*(?:[.,]\d+)?[\s\u00a0\u202f]*(?:€|euros?\b|balles\b)/gi;
const cacher = (t) => (E.reglages.discret ? String(t ?? "").replace(SOMME, "•••\u00a0€") : String(t ?? ""));
// Ce que la personne dit peut venir en lettres : « six cents euros ».
const cacherDit = (t) => { if (!E.reglages.discret) return t; let r = t; for (const x of montants(t).reverse()) r = r.slice(0, x.debut) + "•••" + r.slice(x.fin); return cacher(r); };
const discret = (m) => (m.de === "moi" ? cacherDit(m.texte) : m.perso || m.ia || m.mien ? cacher(m.texte) : m.texte);
const pied = (m) => (m.urgence || m.appui ? `${m.appui && !m.secours ? `<small class="appui">Et si c’est trop lourd, tu peux parler à quelqu’un, jour et nuit, gratuitement.</small>` : ""}${numeros(m)}` : "");
// Une réponse grave met la dictée de côté : la carte s'efface, et un « oui » ne note plus rien tant qu'on n'a pas repris.
const dictee = () => (C.pause ? null : Dialogue.etat());
// Ce qui attend une réponse : la dictée, un récapitulatif, une question, la proposition de continuer. « Attends », « hum » (passe) ne l'éteignent pas.
const utile = () => C.fil.findLastIndex((m) => !m.passe), suiteOuverte = () => { const m = C.fil[utile()]; return m?.suite && !m.defait && !C.plan && !C.demande && !dictee() ? m.suite : null; }, attendu = () => !!(dictee() || C.plan || C.demande || suiteOuverte());
const pretes = (P) => Dialogue.citees(P.lignes.map((l) => l.nom)), rappel = (P, Q) => (Q ? Q.question.texte : P ? (P.danger ? P.titre : `Et pour ${pretes(P)}, je note ?`) : "");
const grave = () => C.fil.slice(-2).some((m) => m.urgence || m.appui);

// Ce qu'on peut lui dire, selon le parcours et ce qui manque : [phrase, icône, teinte].
const REMPLIR = { comptes: ["Remplis mes comptes", "wallet", 1], charges: ["Remplis mes charges fixes", "receipt", 7], depenses: ["Remplis mes dépenses prévues", "shopping-cart", 2], revenus: ["Remplis mes revenus du mois", "banknote", 3], matelas: ["Mets mon matelas à 200 €", "shield", 4] };
function exemples() {
  const m = M(), p = parcours(); if (!m) return [];
  if (!m.genere) { const L = Object.keys(REMPLIR).filter((e) => (e !== "matelas" || p !== "budget") && (!m.etapes[e] || manquePour(e, m))).map((e) => REMPLIR[e]); return [...L.slice(0, 2), ...(L.length ? [["Mets mon loyer à 600 € et ma box à 25 €", "house", 4]] : []), ["Qu’est-ce qu’il me manque ?", "circle-question-mark", 1]]; }
  return [["Fais-moi un bilan", "chart-pie", 4], ["J’ai payé 42 € de courses", "shopping-cart", 2], m.revenus.some((r) => !estPassee(r)) ? ["Mon salaire est arrivé", "banknote", 3] : ["Qu’est-ce qui passe encore cette semaine ?", "calendar-days", 7], p === "patrimoine" ? ["Combien vaut mon patrimoine ?", "gem", 4] : p === "epargne" ? ["J’ai mis 50 € de côté", "piggy-bank", 3] : ["Passe ma box à 25 €", "wifi", 1]].slice(0, 4);
}

/* --- ce qui se remplit : la même carte pendant la dictée et pour un récapitulatif --- */
// Pendant la dictée, l'identifiant change à chaque mot : la place de la ligne sert de clé, sinon la liste clignote.
const ligne = (l, i, vif) => {
  const detail = [leJour(l.jour), l.detail && l.detail !== l.nom ? h(cacher(l.detail)) : M()?.comptes.length > 1 && M().comptes.some((c) => c.id === l.compte) ? h(compteNom(l.compte)) : ""].filter(Boolean).join(", "), nom = `<b>${h(l.nom)}</b>${detail ? `<small>${detail}</small>` : ""}`;
  const avant = typeof l.avant === "number" ? eur(l.avant) : l.avant ? h(cacher(l.avant)) : "", montant = l.apres !== undefined ? (l.apres === null ? "" : h(cacher(l.apres))) : l.montant === null ? "?" : l.montant === undefined ? "" : eur(l.montant);
  return `<div class="pc-l ${l.change || ""}" data-k="l${h(vif ? i : l.id ?? i)}">${pastille(l.icone || "tag", 1, 38)}${vif ? `<button class="pc-n" data-a="pep-ligne" data-v="${h(l.nom)}" aria-label="Corriger ${h(l.nom)}">${nom}</button>` : `<span class="pc-n">${nom}</span>`}<em>${avant ? `<s><span class="lu">avant </span>${avant}</s>` : ""}<span>${montant}</span></em>${vif ? `<button class="pc-x" data-a="pep-oter" data-v="${h(l.nom)}" aria-label="Retirer ${h(l.nom)}">${ico("x", 18)}</button>` : ""}</div>`;
};
const choix = (L, a) => (L?.length ? `<div class="suites">${L.map((c, i) => `<button class="puce" data-a="${a}" data-n="${i}">${h(cacher(c.texte ?? c))}</button>`).join("")}</div>` : "");
// Rien de noté encore : la ligne qu’elle attend, ou un exemple. Jamais de barres vides, qui font croire à un chargement.
const attendue = (D) => { const nom = /« ([^»]+) »/.exec(D.question?.champ === "montant" ? D.question.texte : "")?.[1]; return nom ? `<p class="pc-attend" data-k="attendue"><b>${h(nom)}</b><span>combien ?</span></p>` : D.question ? "" : `<p class="pc-exemple" data-k="exemple">Par exemple : « ${h(Dialogue.EXEMPLE[D.sujet] || Dialogue.EXEMPLE.charges)} »</p>`; };
function carnet(D) {
  const i = INFO[D.sujet] || INFO.charges, n = D.lignes.length;
  return `<section class="carnet ${D.pret ? "pret" : ""}" data-k="carnet" aria-label="${h(i.nom)}, ce que j’ai compris"><div class="pc-tete">${pastille(i.icone, i.teinte, 40)}<b>${i.nom}</b>${D.lignes.some((l) => l.liste === D.sujet) && D.sujet !== "matelas" ? `<em>${eur(D.total)}</em>` : ""}</div>
  <div class="pc-liste">${n ? D.lignes.map((l, k) => ligne(l, k, true)).join("") : attendue(D)}</div>${choix(D.question?.choix, "pep-choix-d")}
  ${n ? `<div class="pc-pied">${bouton("Je note", "pep-noter", { icone: "check" })}${bouton("Corriger", "pep-corriger", { cl: "creux" })}</div>` : ""}<button class="lien" data-a="pep-lacher">Laisser tomber</button></section>`;
}
// Acter un achat ou un versement sur un placement qui peut baisser : la mention suit toujours, dans le récapitulatif comme après.
const risque_ = `<p class="pep-risque">${ico("shield", 16)}<span>${RISQUE}</span></p>`;
const engage = (A) => (A || []).some(({ nom, args: a = {} }) => { if (!["actif-mouvement", "actif-mettre"].includes(nom) || ["vente", "revenu", "frais"].includes(a.sens)) return false; const x = trouverActifs(a, E)[0], c = x ? classeDe(x) : CLASSES.find((k) => k.id === (a.classe || classeDuNom(a.nom || ""))); return !!c && !c.dette && enPlacement(c) && !/^garanti/.test(c.nature || ""); });
// Ce qui se relit avant de noter est aussi écrit dans le détail (actions.js) : ici il a sa propre ligne, sous la ligne concernée. Le reste informe.
const aRelire = (l, a) => !!l.detail?.includes(a.texte), sansAlertes = (l) => (l.alertes?.length ? { ...l, detail: l.alertes.reduce((d, a) => d.replace(a.texte, ""), l.detail || "").replace(/[\s.]+$/, "") } : l);
const alertes = (l) => (l.alertes || []).map((a) => `<p class="aide ${aRelire(l, a) ? "alerte" : ""} pc-al">${ico(aRelire(l, a) ? "triangle-alert" : "info", 16)}<span>${h(cacher(a.texte))}</span></p>`).join("");
const titreDe = (P) => (P.lignes.length === 1 && P.titre === P.lignes[0].nom ? "C’est bien ça ?" : P.titre); // une seule ligne : son nom est déjà juste dessous
const completer = (reste) => `<div class="suites"><button class="puce" data-a="pep-completer" data-v="${h(reste)}">${ico("pencil", 16)} Compléter</button></div>`; // la phrase revient dans le champ, le reste du récapitulatif ne bouge pas
const recap = (P) => `<section class="carnet recap ${P.danger ? "danger" : ""}" data-k="recap"><div class="pc-tete"><b>${h(titreDe(P))}</b></div><div class="pc-liste">${P.lignes.map((l, i) => ligne(sansAlertes(l), i) + alertes(l)).join("")}</div>${P.reste ? `<p class="pc-reste">${ico("info", 16)} Pas compris : « ${h(cacherDit(P.reste))} »</p>${completer(P.reste)}` : ""}${P.engage ? risque_ : ""}<div class="pc-pied">${bouton(h(P.oui || "Je note"), "pep-oui", { cl: P.danger ? "danger" : "plein", icone: P.danger ? "trash-2" : "check" })}${bouton(P.danger ? "On garde" : "Corriger", "pep-non", { cl: "creux" })}</div>${P.danger ? "" : `<button class="lien" data-a="pep-lacher">Laisser tomber</button>`}</section>`;
const blocSuite = (m, i) => (m.suite && !m.defait && i === utile() && suiteOuverte() ? `<div class="bot" data-k="s${i}"><p>${h(cacher(m.suite.texte))}</p>${bouton(h(m.suite.bouton), "pep-suite", { d: { n: i }, large: false, icone: "arrow-right" })}</div>` : "");
const note = (m, i) => `<div class="fait-carte ${m.defait ? "defait" : ""}" data-k="m${i}"><b class="f-c-titre">${m.defait ? "Annulé, tout est comme avant" : m.faits.length > 1 ? `C’est noté, ${m.faits.length} lignes` : "C’est noté"}</b>${m.faits.map((f, k) => `<div class="f-c-l" data-k="${k}">${ico(m.defait ? "x" : "check", 18)}<span>${h(cacher(f.phrase))}${f.avant && !m.lignes?.length && !f.phrase.includes(f.avant) ? `<small>avant : ${h(cacher(f.avant))}</small>` : ""}</span></div>`).join("")}${!m.defait && m.lignes?.length ? bouge(m.lignes, `p${i}`) : ""}${m.defait ? "" : (m.infos || []).map((t) => `<p class="aide pc-al">${ico("info", 16)}<span>${h(cacher(t))}</span></p>`).join("")}${m.risque && !m.defait ? risque_ : ""}${!m.defait && m.annuler ? `<button class="lien" data-a="pep-defaire" data-n="${i}">${ico("undo-2", 17)} Annuler</button>` : m.defait && m.refaire ? `<button class="lien tout" data-a="pep-refaire" data-n="${i}">${ico("redo-2", 17)} Remettre</button>` : ""}</div>${blocSuite(m, i)}`;
const venueDeLIA = (m) => `<p class="aide pep-ia" data-ia="genere">${ico("sparkles", 16)}<span>Réponse de ${h(m.nomIA || "une IA en ligne")}, une IA, à vérifier.</span></p>${m.sources?.length ? `<ul class="pep-sources">${m.sources.map((s) => `<li><a href="${h(s.url)}" target="_blank" rel="noopener">${h(s.titre)}</a></li>`).join("")}</ul>` : ""}`;
// Signaler une réponse, sans quitter l'appli : le serveur la transmet à l'équipe. Sans serveur, on dit que l'équipe ne la voit que si la personne l'écrit.
const RAISONS = ["Elle est fausse", "Elle répond à côté", "Elle est choquante ou blessante", "Elle pourrait faire du mal"];
function signaler() {
  const x = C.plainte; if (!x) return feuille("Signaler", ""); const q = C.fil[x.n - 1]?.de === "moi" ? C.fil[x.n - 1].texte : "", mail = `<a class="btn creux large" href="${h(signalement(x.m.texte, q, x.raison))}" target="_blank" rel="noopener">${ico("mail", 20)}<span>L’envoyer à l’équipe par mail</span></a>`;
  if (x.fait) return feuille("Merci, c’est signalé", `<p>${enLigne() ? "Une personne de l’équipe va lire cette réponse." : "Cette réponse est marquée sur ton appareil. L’équipe ne la voit que si tu l’envoies par mail : elle est déjà recopiée dedans."}</p>${enLigne() ? "" : mail}${bouton("Fermer", "fermer", { cl: enLigne() ? "" : "creux" })}`);
  return feuille("Signaler cette réponse", `<p class="doux">Qu’est-ce qui ne va pas ?</p><div class="choix-raison" role="radiogroup" aria-label="Ce qui ne va pas">${RAISONS.map((r) => `<button class="puce ${x.raison === r ? "on" : ""}" role="radio" aria-checked="${x.raison === r}" data-a="plainte-raison" data-v="${r}">${r}</button>`).join("")}</div><p class="aide">${enLigne() ? "Le texte de cette réponse part à l’équipe, avec ta raison. Rien d’autre." : "Rien ne part de ton appareil sans toi."}</p>${bouton(x.cours ? "Un instant…" : "Signaler", "plainte-envoyer", { off: !x.raison || x.cours, icone: "flag" })}`);
}
function bulle(m, i) {
  if (m.de === "moi") return `<div class="toi" data-k="m${i}"><p>${h(discret(m))}</p></div>`; if (m.faits) return note(m, i);
  const seule = m.urgence || m.appui, dernier = i === utile(); // à côté d'une urgence, ni relance, ni idée
  return `<div class="bot" data-k="m${i}">${riche(discret(m))}${m.source ? source(m) : ""}${m.faire && !m.urgence ? `<p class="aide">${ico("pencil", 16)}<span>« ${h(cacher(m.faire))} »</span></p>${dernier ? bouton("Oui, fais-le", "pep-faire", { d: { n: i }, large: false, icone: "check" }) : ""}` : ""}${m.bloc ? bouton("Voir les lignes, et valider", "pep-bloc", { d: { n: i }, large: false, icone: "wand-sparkles" }) : ""}${m.ia ? venueDeLIA(m) : ""}${m.risque ? risque_ : ""}${pied(m)}${m.action && !m.urgence ? bouton(m.action[2], "chat-action", { d: { n: i }, large: false, icone: "arrow-right" }) : ""}${dernier ? choix(m.choix, "pep-choix") : ""}${dernier && m.reste ? completer(m.reste) : ""}${m.suites?.length && !m.urgence ? `<div class="suites">${m.suites.map(puce).join("")}</div>` : ""}${m.essais?.length && !seule ? `<small>Tu peux me dire :</small><div class="suites">${m.essais.map((x) => `<button class="puce" data-a="pep-essai" data-v="${h(x)}">${h(x)}</button>`).join("")}</div>` : ""}${m.contact ? ((m.score === 0 || m.portes) && !seule && C.fil[i - 1]?.de === "moi" ? `<a class="btn creux" href="${h(support(C.fil[i - 1].texte))}" target="_blank" rel="noopener">${ico("mail", 20)}<span>Envoyer ma question au support</span></a><button class="btn creux" data-a="pep-mon-ia" data-n="${i}">${ico("sparkles", 20)}<span>Demander à mon IA</span></button>` : bouton("Écrire au support", "contact", { cl: "creux", large: false, icone: "mail" })) : ""}${!seule && (m.texte.length > 60 || m.ia || C.fil[i - 1]?.de === "moi") ? `<span class="bot-pied">${m.signale ? `<span class="signale">${ico("check", 16)} Signalée</span>` : `<button data-a="chat-signaler" data-n="${i}" aria-label="Signaler cette réponse">${ico("flag", 16)}${dernier ? " Signaler" : ""}</button>`}</span>` : ""}${!seule && (m.lien || estRefus(m.texte)) ? besoinDeParler() : ""}</div>${blocSuite(m, i)}`;
}

/* --- le champ : écrire, ou toucher le micro et dicter --- */
function saisie(D) {
  return `<form class="chat-saisie" data-k="saisie" data-s="chat-envoi"><textarea class="saisie" rows="1" placeholder="${Dictee.visible() ? "Je t’écoute…" : D?.lignes.length ? "Dis-moi ce qui change" : C.exemple || "Écris-moi"}" maxlength="${COLLE}" autocomplete="off" enterkeyhint="send" aria-label="Ton message pour Pépite" name="q" data-i="chat-frappe"${Dictee.visible() ? ' data-a="pep-taire"' : ""}${C.haut ? ` style="${h(C.haut)}"` : ""}>${h(C.brouillon)}</textarea>${Dictee.possible() ? `<button type="button" class="micro${Dictee.visible() ? " ecoute" : ""}" data-a="pep-dicter" aria-label="${Dictee.visible() ? "J’ai fini de parler" : "Parler à Pépite"}">${ico(Dictee.visible() ? "check" : "mic", 26)}</button>` : ""}<button class="rond plein envoyer" aria-label="Envoyer">${ico("arrow-up", 24)}</button></form>`;
}

// Sous le champ, toujours : à qui on parle, ce qu'elle voit, et comment l'arrêter.
const pied_ = () => `<p class="ia-pied" data-k="ia-pied">Tu parles à ${h(IA.nom())}, une IA, pas à une personne. Elle peut se tromper : vérifie avant de décider.<span>${IA.budgetPermis() ? `Mon budget du mois : ${IA.montreBudget() ? "visible" : "caché"} <button data-a="ia-budget">${IA.montreBudget() ? "Cacher" : "Montrer"}</button>` : ""} <button data-a="ia-non">Débrancher</button></span></p>`;
function vue() {
  const D = dictee(), vide = !C.fil.length && !D && !C.plan && !C.attente;
  const x = vide && ouvertes(mesIdees(), E.vus.pepite).find((y) => y.sujet !== "etapes");
  const depot = x?.sujet === "depots" || !parcours() ? "" : `<button class="ex" data-a="importer" data-v="${parcours() === "patrimoine" ? "portefeuille" : "releve"}">${pastille("file-up", 3, 38)}<span>Importer mes documents<small>${importPermis() ? "Je lis, je range, tu vérifies" : "Dans l’abonnement : je lis, je range, tu vérifies"}</small></span></button>`;
  const racont = !M() || !IA.branchee() ? "" : `<button class="ex" data-a="pep-raconter">${pastille("message-circle", 2, 38)}<span>Raconte-moi ton mois d’un coup<small>Salaire, loyer, courses… Je range, tu vérifies</small></span></button>`, parIA = x || !M() ? "" : `<button class="ex" data-a="baguette" data-o="ia">${pastille("wand-sparkles", 4, 38)}<span>La baguette, avec une autre IA<small>Un message à copier, sa réponse à coller</small></span></button>`;
  const ex = exemples().map((y) => `<button class="ex" data-a="pep-essai" data-v="${h(y[0])}">${pastille(y[1], y[2], 38)}<span>${h(y[0])}</span></button>`).join("");
  return `<div class="chat pep ${vide ? "vide" : ""}"><div class="chat-tete"><button class="rond nu" data-a="fermer" aria-label="Fermer">${ico("chevron-down", 24)}</button><div><h2>Pépite</h2><button class="ia-etat" data-a="ia-connecter">${ico("plug", 14)} ${h(IA.nom())}, connecté${IA.branchee() ? "" : "e"}</button></div><button class="rond nu" data-a="conv-voir" aria-label="Nos conversations">${ico("messages-square", 22)}</button></div>
  <div class="pep-scene" data-k="scene"><div class="aura">${pepite({ t: 168, humeur: C.lent ? "pense" : grave() ? "inquiet" : C.humeur || "content", cl: "bavarde" })}</div></div>
  <div class="chat-fil">${vide ? `<div class="accueil"><h3>${E.prenom ? `Salut ${h(E.prenom)}, on` : "On"} fait quoi ?</h3><p>${Dictee.possible() ? "Écris-moi ou dicte-moi" : "Écris-moi"} : je te réponds, et je remplis le site avec toi.</p></div>
    ${x ? carteIdee(x) : ""}${ex || depot || parIA || racont ? `<div class="exemples">${racont}${depot}${parIA}${ex ? `<small>Tu peux me dire</small>${ex}` : ""}</div>` : ""}<div class="exemples"><small>Ou me demander</small><div class="puces">${IDEES[parcours() || "budget"].map(puce).join("")}</div></div>` : ""}
  ${C.fil.map(bulle).join("")}
  ${D && C.dit ? `<div class="bot" data-k="dit"><p>${h(cacher(C.dit))}</p></div>` : ""}${D ? carnet(D) : C.plan ? recap(C.plan) : ""}${((C.pause && Dialogue.etat()?.lignes.length) || C.gare) && !C.plan && !C.demande && !C.attente ? `<button class="lien pep-reprise" data-k="reprise" data-a="pep-reprendre">Reprendre ma saisie, quand tu veux</button>` : ""}
  ${C.direct ? `<div class="bot" data-k="direct">${riche(cacher(C.direct))}</div>` : C.lent ? `<div class="bot ecrit" data-k="attente"><i></i><i></i><i></i></div>` : ""}</div><p class="lu" role="status" data-k="lu">${h(C.annonce || "")}</p>
  ${cible()}${saisie(D)}${pied_()}</div>`;
}
// Ce que la personne regardait en appelant Pépite : « j'en ai vendu 30 € », « passe-la à 25 » parlent de ça. Écrit au-dessus du champ, et ça s'enlève.
function vise() {
  const s = C.sur, m = M(); if (!s) return "";
  if (s.actif) return E.actifs.find((a) => a.id === s.actif)?.nom || "";
  if (s.portefeuille) return portefeuilles(positions("biens", "tous")).find((p) => p.cle === s.portefeuille)?.nom || "";
  const poste = s.enveloppe && m?.depenses.find((x) => x.id === s.enveloppe); if (s.ligne && s.liste === "ops") return poste?.ops?.find((o) => o.id === s.ligne)?.note || poste?.nom || "";
  return (s.ligne && (s.liste === "plan" ? m?.plan?.lignes : m?.[s.liste])?.find?.((x) => x.id === s.ligne)?.nom) || poste?.nom || "";
}
const cible = () => { const n = vise(); return n ? `<div class="pep-vise" data-k="vise">${ico("eye", 16)}<span>À propos de <b>${h(n)}</b></span><button data-a="pep-oublier" aria-label="Ne plus parler de ${h(n)}">${ico("x", 16)}</button></div>` : ""; };
const ouverte = () => !!document.querySelector('.voile[data-k="pepite"]:not(.sort)');
const bas = () => requestAnimationFrame(() => { const f = document.querySelector(".pep:not(.vide) .chat-fil"); f?.scrollTo({ top: f.scrollHeight, behavior: calme() ? "instant" : "smooth" }); });
const haut = () => requestAnimationFrame(() => { const f = document.querySelector(".pep .chat-fil"), b = f && [...f.querySelectorAll(".bot")].at(-1); if (b) f.scrollTo({ top: f.scrollTop + b.getBoundingClientRect().top - f.getBoundingClientRect().top - 12, behavior: calme() ? "instant" : "smooth" }); }); // une réponse grave se lit depuis son début
// L'écran tourne ou le clavier s'ouvre : ce qu'on lisait en bas y reste.
let colle = true, large = globalThis.innerWidth;
document.addEventListener("scroll", (ev) => { const f = ev.target; if (f.classList?.contains("chat-fil") && globalThis.innerWidth === large) colle = f.scrollHeight - f.scrollTop - f.clientHeight < 60; }, true);
globalThis.addEventListener?.("resize", () => { const tourne = globalThis.innerWidth !== large; requestAnimationFrame(() => { large = globalThis.innerWidth; const f = document.querySelector(".pep:not(.vide) .chat-fil"), b = f && [...f.querySelectorAll(".bot")].at(-1); if (!f) return; if (colle) f.scrollTo({ top: f.scrollHeight, behavior: "instant" }); else if (tourne && b) f.scrollTo({ top: f.scrollTop + b.getBoundingClientRect().top - f.getBoundingClientRect().top - 12, behavior: "instant" }); }); });
// Le champ grandit avec ce qu'on écrit, jusqu'à six lignes ; ensuite il défile.
const LONG = 1500, COLLE = 60000, zone = () => document.querySelector(".chat-saisie .saisie"), grandir = (i = zone()) => { if (!i?.style || !i.scrollHeight) return; i.style.height = "auto"; const S = getComputedStyle(i), ligne = parseFloat(S.lineHeight) || 24, bords = i.offsetHeight - i.clientHeight, marge = (parseFloat(S.paddingTop) || 0) + (parseFloat(S.paddingBottom) || 0), max = Math.round(ligne * 6 + marge + bords); i.style.height = `${Math.min(max, i.scrollHeight + bords)}px`; i.style.overflowY = i.scrollHeight + bords > max ? "auto" : "hidden"; C.haut = i.value ? i.style.cssText : ""; }; // C.haut : la page se redessine sans que le champ rapetisse
// La touche « envoyer » du clavier envoie : dans une zone de plusieurs lignes, elle ferait un retour à la ligne.
document.addEventListener("beforeinput", (ev) => { if (!/^insert(?:LineBreak|Paragraph)$/.test(ev.inputType) || !ev.target.matches?.(".chat-saisie .saisie")) return; ev.preventDefault(); ev.target.form.requestSubmit(); });
const champ = (t = "", vise) => setTimeout(() => { C.brouillon = t; const i = zone(); if (!i) return; i.value = t; grandir(i); i.focus({ preventScroll: true }); const c = vise && t.match(vise); i.setSelectionRange(c ? c.index : t.length, c ? c.index + c[0].length : t.length); }, 60);

/* --- l'historique : chaque conversation se garde sur cet appareil (services/conversations.js), jamais pendant la démo --- */
let aGarder = 0; // tant que la réponse n'est pas là, rien ne se garde : la phrase est peut-être un appel à l'aide
const garder = () => { clearTimeout(aGarder); aGarder = setTimeout(() => { if (enDemo() || C.attente || !C.fil.length) return; Fils.garder((C.conv ??= neufId()), [...(C.tete || []), ...C.fil]); }, 60); };
function ajoute(...L) { C.fil.push(...L); garder(); tenir(); }
// Une carte sans oui, une question sans réponse, une étape à moitié dite : tout se retrouve, même si l'appli a été fermée.
let aTenir = 0; const tenir = () => { clearTimeout(aTenir); aTenir = setTimeout(deCote, 60); };
function deCote() {
  clearTimeout(aTenir); if (enDemo() || C.attente || C.gare) return; const { plan: p, demande: q, garde } = C, dictee = Dialogue.sauver(), plan = p && { actions: p.actions, reste: p.reste, engage: p.engage }, demande = q?.question && !q.question.attend && { actions: q.actions, question: q.question, reste: q.reste, sur: q.sur, relance: q.relance };
  Fils.mettreDeCote(plan || demande || dictee || garde ? { courant: E.courant, parcours: E.parcours, conv: C.conv, plan, demande, dictee, garde } : null);
}
function reprendreReste() {
  const x = Fils.deCote(); if (!x) return; const ici = x.courant === E.courant && x.parcours === E.parcours && !!M(), D = ici && x.dictee && Dialogue.reprendre(x.dictee), c = ici && x.plan?.actions && aConfirmer(x.plan.actions, E, { doute: true }), q = ici && x.demande?.question?.texte ? x.demande : null, avant = C.fil.at(-1);
  if (ici && x.garde) C.garde = x.garde; if (D) { C.dit = `Rien n’est encore noté. On reprend : ${D.dit}`; if (!c) return; }
  if (c) { C.plan = { ...c, ...x.plan }; if (!D) ajoute({ de: "pepite", texte: "On en était là. Rien n’est encore noté.", mien: true }); return; }
  if (q) { C.demande = q; if (avant?.de === "pepite" && avant.texte?.includes(q.question.texte)) C.fil.pop(); ajoute({ de: "pepite", texte: q.question.texte, choix: q.question.choix, mien: true }); return; }
  Fils.mettreDeCote(null); if (!C.garde) ajoute({ de: "pepite", texte: "La dernière fois, je n’ai rien noté : il manquait ton oui. Redis-le-moi, et je m’en occupe.", mien: true });
}
// Une question restée sans réponse a perdu ses boutons : on repropose la phrase qui l'avait amenée.
const relu = (c) => { const F = c.fil.map((m) => ({ ...m })), d = F.at(-1), q = F.at(-2); return d?.de === "pepite" && q?.de === "moi" && /\?\s*$/.test(d.texte || "") && d.mien ? [...F.slice(0, -1), { ...d, essais: [q.texte] }] : F; };
const poserFil = (c) => (Cerveau.oublier(), Object.assign(C, { conv: c?.id ?? null, tete: [], fil: c ? relu(c) : [], file: [], attente: false, lent: false, tour: C.tour + 1, plan: null, demande: null, garde: null, gare: null, mot: "", annonce: "" }));
// À l'ouverture : la conversation du jour est encore là, même si la page a été rechargée.
const reprendreFil = () => { if (C.fil.length || C.attente || enDemo() || Dialogue.etat() || C.plan) return; const x = Fils.deCote(), c = (x?.conv && Fils.une(x.conv)) || Fils.enCours(); if (c && !c.close) poserFil(c); reprendreReste(); };
const jourDit = (t) => { const j = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toDateString(); }, d = new Date(t); return d.toDateString() === j(0) ? "Aujourd’hui" : d.toDateString() === j(1) ? "Hier" : premier(d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", ...(d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) })); };
function historique() {
  const L = Fils.toutes(), J = [...new Set(L.map((c) => jourDit(c.maj)))];
  return feuille("Nos conversations", L.length ? `${J.map((j) => `<div class="titre-bloc"><h2 class="conv-j">${h(j)}</h2></div><div class="carte liste">${L.filter((c) => jourDit(c.maj) === j).map((c) => { const n = c.fil.filter((m) => m.de === "moi").length, t = cacherDit(Fils.titre(c)); return `<div class="ligne conv" data-k="${h(c.id)}"><button class="l-nom" data-a="conv-ouvrir" data-v="${h(c.id)}"><b>${h(t.length > 70 ? `${t.slice(0, 68)}…` : t)}</b><span class="mini-etat">${new Date(c.maj).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}, ${pluriel(n, "message")}${c.id === C.conv ? ", en cours" : ""}</span></button><button class="rond sobre" data-a="conv-retirer" data-v="${h(c.id)}" aria-label="Supprimer « ${h(t.slice(0, 40))} »">${ico("trash-2", 18)}</button></div>`; }).join("")}</div>`).join("")}<p class="mention">${ico("lock", 16)}<span>Elles restent sur cet appareil. Je garde les ${Fils.MAX} dernières. Un échange où quelqu’un se confie sur un moment difficile n’est jamais gardé.</span></p>`
    : `<div class="vide-doux"><p class="doux">${enDemo() ? "Pendant la démo, je ne garde rien. Quitte-la pour retrouver nos conversations." : "Rien pour l’instant. Ce qu’on se dit se retrouvera ici."}</p></div>`,
  { pied: bouton("Nouvelle conversation", "conv-neuve", { icone: "plus" }) + (L.length ? bouton("Tout effacer", "conv-vider", { cl: "creux rouge", icone: "trash-2" }) : "") });
}

/* --- répondre --- */
// Ce que lit un lecteur d'écran : la réponse, puis la question qui attend (fin). C.mot : ce qu'elle vient d'écrire juste avant.
const lire = (t, fin = "") => { const mot = C.mot; C.mot = ""; C.annonce = [mot, t, fin].map((y) => String(y ?? "").trim()).filter(Boolean).map((y, i, L) => (i < L.length - 1 && /[\p{L}\d€%»)]$/u.test(y) ? `${y}.` : y)).join(" "); };
const glisser = (texte, o = {}) => { ajoute({ de: "pepite", texte, mien: true, ...o }); C.mot = [C.mot, cacher(texte)].filter(Boolean).join(" "); };
function repond({ fin = "", ...m }) {
  ajoute({ de: "pepite", ...m }); if (C.fil.length > 60) (C.tete ??= []).push(...C.fil.splice(0, 20));
  if (m.humeur) { C.humeur = m.humeur; clearTimeout(C.calmer); C.calmer = setTimeout(() => { C.humeur = ""; rendre(); }, 2600); }
  lire(m.faits ? cacher(m.dit || `C’est noté : ${m.faits.map((f) => f.phrase).join(". ")}`) : discret({ de: "pepite", ...m }), cacher(fin || m.suite?.texte || "")); rendre(); (m.urgence || m.appui || m.bilan ? haut : bas)();
}
// Le micro écrit dans le champ pendant qu'on parle, à la suite de ce qui y est déjà. On se tait, ou on touche le bouton : ça part tout seul.
// Toucher au texte, quitter la page ou la conversation : rien ne part, le texte reste là, à corriger puis à envoyer.
const SUSPENS = /[,;:]$|(?:^|\s)(?:et|puis|de|du|des|pour|à|au|aux|le|la|les|un|une|mon|ma|mes|c['’]est)$/i;
async function dicter() {
  vibrer(8); if (Dictee.visible()) return Dictee.arreter(); const deja = zone()?.value.trim() || "", moi = C.ecoute = {}, poser = (t) => { const i = zone(); if (!t || !i || C.ecoute !== moi) return false; i.value = C.brouillon = deja ? `${deja}${SUSPENS.test(deja) ? "" : ","} ${t}` : t; grandir(i); i.scrollTop = i.scrollHeight; return true; };
  const parole = Dictee.dicter((t) => poser(ecrit(t))); rendre(); const { texte, fini } = await parole, ok = poser(ecrit(texte)); if (C.ecoute === moi) C.ecoute = null; rendre(); if (!ok) return; C.oral = true;
  if (fini && ouverte()) { vibrer(8); partir(zone()); }
}
/** La personne reprend la main : ce qui est encore écouté n'écrit plus rien, et rien ne part. */
const taire = () => { if (!C.ecoute) return; C.ecoute = null; if (C.brouillon) C.oral = true; Dictee.arreter(); };
/** La réponse d’une autre IA, collée ici : elle se remplit dans la page de la baguette, pas dans la conversation. */
const recu = (i) => { const table = i.value.length >= 20 && (lireTable(i.value)?.quoi || (lireFrais(i.value)?.L.length ? "frais" : lireChaine(i.value) ? "chaine" : lireRang(i.value)?.L.length ? "rangement" : null)); if (i.value.length < 20 || (!table && !estReponse(i.value))) return false; const t = i.value; i.value = C.brouillon = ""; grandir(i); fermer("pepite"); if (table) { recevoirIA(t).then((ok) => ok || dire(table !== "releve" ? `${table === "dca" ? "Ce DCA se range dans l’onglet DCA" : table === "chaine" ? "Ce scénario se range dans Simuler" : table === "rangement" ? "Ce rangement va dans Patrimoine" : "Ces frais se rangent dans l’onglet Frais"}. Choisis d’abord le parcours patrimoine.` : "Je n’ai trouvé aucune opération dans cette réponse.", { ton: "non" })); return true; } return collee(t) || (dire("Commence d’abord ton mois, puis recolle la réponse.", { ton: "non" }), true); };
/** Le message quitte le champ. */
const partir = (i) => { if (recu(i)) return; const q = i.value.slice(0, LONG); i.value = C.brouillon = ""; grandir(i); const oral = C.oral; C.oral = false; traiter(q, null, oral ? autrement(q) : q); };

/* --- comprendre, montrer, faire --- */
// Une étape remplie, Pépite propose la suivante ; quand tout est vert, elle propose de générer.
function suite() {
  const m = M(); if (!m || m.genere) return null; if (toutVert(m)) return { texte: "Tout est vert. On regarde ce qu’il te restera ?", bouton: "Générer mon mois", action: ["generer", {}] };
  const x = mesIdees().find((y) => y.sujet === "etapes"); if (!x) return null; const [nom, p] = x.action, e = p.sujet || p.v;
  return nom === "pepite" ? { texte: `On continue avec ${TITRE[e]} ?`, bouton: INFO[e].nom, action: x.action } : { texte: `On vérifie ${TITRE[e]} ?`, bouton: x.bouton, action: x.action };
}
// « Oui », « on continue », « vas-y » : la proposition se fait ici. Relire une étape déjà remplie se fait sur sa page, jamais dans la conversation.
function poursuivre({ action: [nom, p] }) {
  if (nom === "pepite") return lire(guider(p.sujet)); if (nom === "generer") return noter(executer([{ nom: "mois-generer", args: {} }]));
  ailleurs(nom, p);
}
const ailleurs = (nom, p) => { fermer("pepite"); setTimeout(() => faire(nom, { ...p }, document.body), 60); };
const versEcran = ([a, p]) => [a, p, p?.v === "choix" ? "Voir les parcours" : "Y aller"];
const LIRE = new Set(["lire", "ouvrir"]), risque = (f) => (f.ouvre ? "ouvrir" : ACTIONS[f.nom]?.risque);
// P : le récapitulatif qu'on vient de valider. Une simple réponse, elle, ne touche pas à ce qui attend. fin : la question à redire ensuite.
// « Je garde aussi « Apple » » : ce qui était promis revient dès que plus rien n'attend.
const gardee = (L) => Dialogue.citees(L.map(nom_).filter(Boolean)) || "ta première demande", promettre = (Q) => { const L = Q.actions.filter((_, i) => i !== Q.question.i); if (L.length) C.garde = [...(C.garde || []), ...L]; };
function ramener() {
  if (!C.garde?.length || C.plan || C.demande || C.gare || dictee()) return; const actions = C.garde; C.garde = null; const r = Cerveau.relire({ actions, sur: 0.7 }); if (r.question || r.actions?.length) suivre({ ...r, mot: "Je reviens à ce que je gardais." });
}
function noter(r, dit, { P = null, fin = "" } = {}) {
  if (P && C.plan === P) C.plan = null; Object.assign(C, { dit: "", demande: null }); const F = r?.faits || [], notes = F.filter((f) => !LIRE.has(risque(f)) && f.nom !== "annuler"), dites = F.filter((f) => !notes.includes(f)), rates = r?.rates || [];
  const Q = rates.some((x) => x.question) ? Cerveau.relire({ actions: rates.filter((x) => x.question).map((x) => ({ nom: x.nom, args: x.args || {} })) }) : null, demande = Q?.question ? Q : null, apres = demande ? rappel(null, demande) : fin || rappel(C.plan); // ce qui manque encore se demande tout de suite, avec ses choix
  if (F.some((f) => f.nom === "annuler")) { const m = C.fil.findLast((x) => x.annuler && !x.defait); if (m) { m.defait = true; m.refaire = r.refaire || null; garder(); } }
  const mots = dites.map((f) => f.phrase).join(" "), ratee = rates.filter((x) => !demande || !x.question), encore = !!(mots || ratee.length);
  if (notes.length) { vibrer([15, 40, 25]); repond({ faits: notes, annuler: r.annuler, lignes: r.lignes || null, risque: C.engage, infos: P ? [] : [...new Set(notes.flatMap((f) => (f.alertes || []).map((a) => a.texte)))], dit, suite: apres || encore ? null : suite(), humeur: "fete", fin: encore ? "" : apres }); if (encore) C.mot = C.annonce; if (notes.length > 2) pluie(16, document.querySelector(".aura")); }
  if (ratee.length) repond({ texte: ratee.map((x) => x.phrase).join(" "), mien: true, humeur: "inquiet", action: r.ecran ? versEcran(r.ecran) : null, fin: mots ? "" : apres }); if (ratee.length && mots) C.mot = C.annonce;
  if (r?.ecran && F.some((f) => risque(f) === "ouvrir")) { if (mots) dire(cacher(mots)); return ailleurs(...r.ecran); } // elle ouvre l'écran, la personne fait le geste
  if (mots) repond({ texte: mots, mien: true, fin: apres });
  if (demande) { C.demande = demande; ajoute({ de: "pepite", texte: demande.question.texte, choix: demande.question.choix, mien: true }); rendre(); bas(); }
}
const valider = () => { const P = C.plan; if (!P) return; C.engage = P.engage; noter(executer(P.actions), undefined, { P }); ramener(); tenir(); };
function guider(sujet, ajout = false) {
  C.pause = false; const D = Dialogue.ouvrir(sujet, { ajout }); if (D?.fini) { repond({ texte: D.dit, action: D.ecran ? versEcran(D.ecran) : null, suite: D.passe && !C.plan ? suite() : null, fin: rappel(C.plan) }); return ""; }
  C.dit = D?.dit || ""; C.demande = null; rendre(); bas(); return cacher(D?.oral || C.dit);
}
const lacher = () => { Cerveau.laisser(); if (dictee()) { Dialogue.annuler(); C.dit = ""; } else Object.assign(C, { plan: null, demande: null }); C.pause = false; repond({ texte: "D’accord, je ne touche à rien.", fin: rappel(C.plan) }); ramener(); tenir(); };
// Elle passe avant tout : phrases en attente oubliées, rien d'autre à l'écran.
function repondGrave(x) {
  if (!x.urgence && !x.appui) return false; C.file = []; C.pause = !!Dialogue.etat(); if (C.plan || C.demande) C.gare = { plan: C.plan, demande: C.demande }; C.plan = C.demande = null;
  repond({ ...x, humeur: "inquiet" }); return true;
}
// Ce que rend le dialogue : la suite de la dictée, la fin, ou une réponse qui passe avant tout.
function avancer(r) {
  if (r?.reponse) return repondGrave(r.reponse) || repond({ ...r.reponse, fin: r.question?.texte || (r.pret ? r.dit : "") });
  if (r?.puis) { const { puis, ...x } = r; avancer(x); return lire(guider(puis, true)); } // « on passe aux comptes », dit au milieu des charges
  if (r?.fini) { C.dit = ""; if (r.fait?.faits.length || r.fait?.rates.length) return noter(r.fait, r.dit.replace(/ Il reste à faire : \d+ revenus? à confirmer\.$/, "")); return repond({ texte: r.dit, suite: (r.passe || r.fait?.etape) && !C.plan ? suite() : null, fin: rappel(C.plan) }); }
  C.dit = r?.dit || ""; tenir(); vibrer(8); rendre(); bas(); lire(cacher(r?.oral || C.dit));
}

// dit : la même phrase, quand elle a été dite et que l'oral a sa tournure à lui (pepite/oral.js). Sert à comprendre, jamais à l'écran.
async function traiter(q, id, dit = q) {
  q = q.trim(); if (!q) return; if (C.attente) return void C.file.push([q, id, dit]); const valide = !C.plan && !C.demande && !dictee() && /^(?:(?:ok|oui|allez|vas y|bon) )*(?:tu peux )?valid\w* (?:moi )?tou(?:t|s|tes)\b/.test(nu(q)), court = id || valide ? null : reponse(q) || carte(q, C.plan), bouton = [...(C.demande?.question.choix || []), ...(dictee()?.question?.choix || [])].some((c) => nu(c.texte) === nu(q)), souffle = id || court || bouton || grave() ? null : patience(q), moi = { de: "moi", texte: q, face: C.demande?.question.texte };
  C.humeur = "";
  if (souffle) { // « attends », « deux secondes » : rien ne bouge, et le « oui » d'après marche encore
    const texte = souffle === "la" ? "Oui, je suis là." : souffle === "hesite" ? "Je t’écoute." : attendu() ? "Prends ton temps, je garde tout." : "Prends ton temps."; if (dictee()) { C.dit = `${texte} ${dictee().dit}`; rendre(); bas(); return lire(texte); }
    ajoute({ ...moi, passe: true }); return repond({ texte, passe: true });
  }
  if ((C.gare || C.pause) && !C.plan && !C.demande && /^(?:(?:ok|oui|bon|allez) )*(?:on |je )?repren\w*(?: (?:ma|la|notre|cette) \w+)?$/.test(nu(q))) { ajoute(moi); return reprendre(); }
  if ((C.plan || dictee()) && demandeSiNote(q)) { const D = dictee(); if (D) { C.dit = `Pas encore. ${D.dit}`; rendre(); bas(); return lire(C.dit); } ajoute(moi); return repond({ texte: `Pas encore. Écris « oui », ou touche « ${C.plan.oui} ».`, mien: true }); } // « c’est noté ? » n’est pas un oui
  if (dictee()) { const r = Dialogue.entendre(dit); if (r?.reponse) ajoute(moi); return avancer(r); }
  if (C.plan && court) { ajoute(moi); return court === "oui" || court === "tout" ? valider() : lacher(); }
  const s = suiteOuverte(); if (s && court && court !== "annuler") {
    ajoute(moi); if (court === "oui") return poursuivre(s);
    return repond({ texte: "D’accord. Je suis là si tu as besoin." });
  }
  if (court && court !== "annuler" && !C.demande && !grave()) { // un « oui » ou un « non » tout seul a toujours un effet
    const m = C.fil[utile()]; ajoute(moi); if (court === "oui" && m?.action && /\?\s*$/.test(m.texte || "")) { rendre(); return agirSur(m.action); }
    return repond({ texte: court === "oui" ? "Je t’écoute. Dis-moi ce que je note, ou pose-moi ta question." : m?.annuler && !m.defait ? "D’accord. Dis « annule » si tu veux revenir en arrière." : "D’accord. Je suis là si tu as besoin." });
  }
  const X9 = C.demande && !id && !court && C.fil.findLast((m) => m.de === "moi"), dite = X9 && (!X9.face || X9.face === C.demande.question.texte) && X9.texte; ajoute(moi); if (dite && nu(dite) === nu(q) && nu(q).length > 5 && !montants(q).length) return repond({ texte: `J’ai bien compris. ${C.demande.question.texte}`, choix: C.demande.question.choix, mien: true }); // la même phrase redite : la question reste, elle n’a pas été mal comprise
  const avant = C.plan, question = C.demande; C.attente = true; C.lent = false; const tour = C.tour; rendre(); bas();
  const capable = /\b(?:tu (?:sais|peux)|sais tu|peux tu) (?:me )?faire\b|\btu sers a quoi\b/.test(nu(q)) && { reponse: { texte: `Je remplis le site pour toi : tes comptes, tes charges, tes dépenses, tes revenus. Je corrige, je retire, je réponds à tes questions, et je te fais signe quand quelque chose coince.`, essais: exemples().map((x) => x[0]) } };
  const { page = "mois", actif = null, ligne = null, liste = null, enveloppe = null, portefeuille = null } = vise() ? C.sur : { page: C.sur?.page }, etape = C.sur?.etape || null;
  const contexte = { page, actif, ligne, liste, enveloppe, portefeuille, etape, depense: !!C.plan?.actions?.some((a) => a.nom === "depense-noter"), maintenant: new Date(), historique: C.fil.slice(0, -1).filter((m) => m.texte) };
  const change = !id && avant && Dialogue.rectifier(avant.actions, q), ote = !id && avant && !change && Dialogue.retirer(avant.actions, q); // « en fait c'était 18 », « enlève la box », sur ce qui attend encore son oui : le reste ne bouge pas
  const penser = async () => (change ? Cerveau.relire({ actions: change, reste: avant.reste, sur: 0 }) : ote ? (ote.actions.length ? Cerveau.relire({ actions: ote.actions, reste: avant.reste, sur: 0, mot: `J’enlève ${Dialogue.citees(ote.otees.map(nom_))}.` }) : { actions: [], reponse: { texte: "D’accord, je ne note rien." } }) : capable || (id ? { reponse: repondre(q, id) } : question ? Cerveau.suivre(question, dit, contexte) : Cerveau.demanderPlan(dit, contexte)));
  // Tac au tac : la réponse s’affiche dès qu’elle est prête. Les trois points n’arrivent que si ça dure.
  const long = setTimeout(() => { if (C.attente && tour === C.tour) { C.lent = true; rendre(); bas(); } }, 200); await new Promise((ok) => setTimeout(ok, 0)); // d’abord la phrase de la personne à l’écran
  let r = await penser().catch((e) => { console.error(e); return { reponse: { texte: "Je n’ai pas réussi à répondre. Réessaie dans un instant." } }; });
  if (tour === C.tour && IA.branchee() && IA.accordee() && !id && !capable && !change && !ote && !avant && !question && !Cerveau.resteIci(q, r)) r = await parIA(q, r, moi, tour);
  clearTimeout(long); if (tour !== C.tour) return; C.attente = C.lent = false; const P = C.plan === avant ? avant : null, Q = question && C.demande === question && r.ailleurs ? question : null; C.demande = null; if (question && !Q) r.relance = r.question && r.question.texte === question.question.texte ? lasse(question.relance, r, !r.mot?.startsWith("Je corrige")) : 0; if (change || ote) C.plan = null; // un bouton a pu être touché entre-temps
  if (change || ote) suivre(r); else concilier(P, Q, r, q); ramener(); tenir();
  const f = C.file.shift(); if (f) traiter(...f);
}
// L'IA connectée répond à ce que l'appli ne sait pas faire elle-même. Un changement qu'elle propose n'est qu'une phrase : l'appli la relit, demande ce qui manque et montre toujours sa carte.
const PANNES = { rate_limited: "Ton forfait Claude a atteint sa limite pour l’instant. Réessaie plus tard, ou touche la baguette.", session_expired: "Claude t’a déconnecté. Reconnecte-toi à claude.ai, puis réessaie." };
// Une réponse d'IA qui parle de placements porte toujours la mention de risque.
const PLACE = /\b(?:bourse|actions?|etf|cryptos?|bitcoin|scpi|pea|cto|compte titres|assurance vie|unites de compte|fonds|obligations?|crowdfunding|placements?|invest\w*|private equity|rendements?|plus values?|dividendes?)\b/;
async function parIA(q, ici, moi, tour) {
  moi.ia = true; let x = null, panne = ""; const direct = (t) => { if (tour !== C.tour) return; C.direct = t; if (!C.peint) C.peint = requestAnimationFrame(() => { C.peint = 0; if (tour === C.tour && C.direct) { rendre(); bas(); } }); };
  try { x = await IA.demander(q, C.fil.slice(0, -1), { direct }); } catch (e) { panne = e?.code || "inconnue"; } finally { C.direct = ""; }
  if (tour !== C.tour) return ici; if (x?.hors) return { reponse: { texte: phraseSujet(parcours()) } };
  if (x) { const { faire, ...dite } = x, nomIA = IA.nom(); if (faire) { const p = await Cerveau.demanderPlan(faire, { page: "mois", maintenant: new Date(), historique: [] }); if (!p.reponse && (p.actions?.length || p.question)) return { ...p, sur: 0, apres: dite.texte, niveau: 3, nomIA }; } return { reponse: { ...dite, ia: true, nomIA, ...(PLACE.test(nu(dite.texte)) ? { risque: true } : {}) } }; }
  if (panne === "not_granted" || panne === "sampling_disabled") { maj(() => IA.choisir("non")); return { reponse: { texte: "Claude n’a pas reçu ton accord, alors rien n’est parti. Touche « Connecter mon IA » pour recommencer." } }; }
  moi.ia = false; const sait = ici.reponse && !ici.reponse.contact && ici.reponse.score !== 0 && !ici.exemples?.length; if ((sait && !PANNES[panne]) || (!ici.reponse && (ici.actions?.length || ici.question))) return ici; // Claude se tait : ce que le site avait compris seule reste proposé, avec sa carte
  return { reponse: { texte: PANNES[panne] || "Claude n’a pas répondu. Réessaie dans un instant.", essais: [q] } };
}
const nom_ = (a) => (a?.nom === "solde" && M()?.comptes.some((c) => c.id === a.args?.compte) ? compteNom(a.args.compte) : Cerveau.nomDe(a)), court_ = (q) => (q.length > 60 ? `${q.slice(0, 58)}…` : q), simples = (L) => L.every((a) => risque(a) === "simple");
// Ce qui décrit un état (un loyer, un solde) se remplace ; ce qui s'est passé (une dépense, un achat) s'ajoute, sauf si la personne se reprend.
const ETATS = new Set(["ligne-mettre", "ligne-passee", "solde", "matelas", "compte-ajouter", "etape-valider", "actif-mettre"]), cle = (a) => `${a.nom} ${nu(nom_(a))}`;
function fondre(A, B, reprise) {
  const L = [...A]; for (const b of B) { const j = L.findIndex((a) => memeChose(a, b, E)); if (j >= 0) { L[j] = b; continue; } const i = L.findIndex((a) => cle(a) === cle(b) && !a.args?.nouveau && (ETATS.has(b.nom) || reprise)); if (i < 0) L.push(b); else L[i] = { ...L[i], args: { ...L[i].args, ...b.args } }; } return L;
}
/** Une phrase arrive alors qu'un récapitulatif (P) ou une question (Q) attend. Rien ne se perd : la réponse est donnée et la question revient, la demande s'ajoute, ou Pépite dit ce qu'elle laisse. */
function concilier(P, Q, r, q) {
  if (P && r.actions?.[0]?.nom === "annuler") return lacher(); // une carte est ouverte : c'est elle qu'on laisse, jamais une dépense d'avant
  const X = P || Q; if (!X || r.reponse?.urgence || r.reponse?.appui) { if (Q) C.demande = Q; return suivre(r); }
  if (r.rien) { if (/\b(?:note|notes|enregistre|ajoute|mets?|garde|touche|fais) (?:pas|rien|plus rien)\b|\b(?:rien|pas) noter\b/.test(nu(q))) { C.plan = null; return suivre(r); } r = { ...r, reponse: { texte: "D’accord, ça, je ne le note pas." } }; }
  const nette = !!Q && !P && r.actions?.length > 0 && !r.question && claire(r), lues = r.actions?.length > 0 && !r.question && (nette || r.actions.every((a) => LIRE.has(risque(a)) || a.nom === "annuler")), rien = !r.reponse && !r.actions?.length && !r.question, perdue = rien || (!!r.reponse && !!(r.reste || r.exemples?.length)); X.relance = nette || r.patiente ? X.relance || 0 : lasse(X.relance, r, perdue);
  if (r.reponse || lues || rien) {
    if (P && perdue) { C.plan = P = null; Cerveau.laisser(); return repond({ texte: `Je n’ai pas compris « ${court_(q)} ». Je n’ai rien noté : redis-moi ce que tu veux.`, mien: true, humeur: "inquiet" }); } // une carte ne survit pas à une phrase incomprise : elle ne revient jamais se mêler à la suite
    const laisse = Q && X.relance > 2 && (promettre(Q), true), fin = laisse ? "" : X.relance < 4 ? rappel(P, Q) : ""; if (r.apres) glisser(r.apres);
    if (perdue) repond({ texte: `Je n’ai pas compris « ${court_(q)} ».`, mien: true, humeur: "inquiet", fin: Q ? fin : "" }); else if (lues) noter(executer(r.actions), undefined, { fin }); else repond({ ...r.reponse, fin });
    if (laisse) { C.demande = null; glisser("Je laisse ma question de côté. Redis-le-moi quand tu veux."); } else if (Q) { C.demande = Q; ajoute({ de: "pepite", texte: Q.question.texte, choix: Q.question.choix, mien: true }); } rendre(); return bas();
  }
  // Une demande nouvelle : elle rejoint ce qui attendait. Une question déjà laissée une fois sans réponse part, et c'est dit.
  const lassee = Q && X.relance > 1, mes = P ? P.actions : lassee ? Q.actions.filter((_, i) => i !== Q.question.i) : Dialogue.porter(Q), quoi = Q && nom_(Q.actions[Q.question.i]), seul = Q && !mes.length ? `Je laisse ${quoi ? `« ${quoi} »` : "ma question"} de côté.` : lassee ? `Je laisse ${quoi ? `« ${quoi} »` : "ma question"} de côté.` : "";
  if (!r.question?.attend && simples(mes) && simples(r.actions || [])) {
    const reprise = /^(?:non|nan|pardon|en fait|oups|plutot|je me (?:suis )?trompe|erreur|enfin)\b/.test(nu(q)), libre = r.question && r.question.i === undefined, reste = [P?.reste && !nu(P.reste).split(" ").some((w) => w.length > 3 && ` ${nu(q)} `.includes(` ${w} `)) ? P.reste : "", r.reste].filter(Boolean).join(", "), sur = P ? 0 : r.sur;
    C.plan = null; if (seul) glisser(seul); else if (Q && !lassee && !r.actions.length && r.question) glisser(`Je garde ${gardee(mes)} pour après.`); else if (Q && r.actions.length && r.actions.every((b) => mes.some((a) => memeChose(a, b, E)))) glisser(`Je corrige : ${gardee(r.actions)}.`); else if (Q && r.actions.length) glisser(`Je garde aussi ${Dialogue.citees(r.actions.map((a) => nom_(a) || (a.nom === "solde" ? "ton solde" : "")).filter(Boolean)) || "ce que tu viens de me dire"}.`); return suivre({ ...(libre ? Cerveau.joindre({ actions: mes }, r) : Cerveau.relire({ ...r, actions: fondre(mes, r.actions, reprise) })), apres: r.apres, reste, sur, relance: Q ? X.relance : 0 });
  }
  if (Q && !P) promettre(Q); if (P && r.question?.attend) glisser(`Je garde ${pretes(P)} pour après.`); else { glisser(P ? `Pour ${pretes(P)}, je n’ai rien changé.` : `Je laisse ${quoi ? `« ${quoi} »` : "ma question"} de côté.`); C.plan = null; } return suivre(r);
}
// Un récapitulatif à voix haute : chaque ligne, jusqu'à cinq, puis la question.
function relireRecap(c, reste) {
  const al = c.lignes.flatMap((l) => (l.alertes || []).filter((a) => aRelire(l, a)).map((a) => a.texte)).join(" "), perdu = reste ? `Je n’ai pas compris « ${reste} ».` : "", seule = c.lignes.length === 1;
  if (seule && !al && !perdu) return titreDe(c) === c.titre ? c.titre : `${c.titre}, ${c.lignes[0].apres ?? ""}. C’est bien ça ?`; const L = c.lignes.map((l) => (l.change === "retire" ? `J’enlève ${l.nom}` : [l.nom, `${l.apres || ""}${/€/.test(l.avant || "") && l.change === "modifie" ? ` au lieu de ${l.avant}` : ""}`, /(?:^|, )(le \d+(?:er)?)(?=,|$)/.exec(l.detail || "")?.[1]].filter(Boolean).join(", ")));
  return [`${Dialogue.aVoix(L)}.`, al, perdu, c.danger ? c.titre : seule ? "C’est bien ça ?" : "Je note ?"].filter(Boolean).join(" ");
}
function suivre(r) {
  if (r.mot) glisser(r.mot); if (r.reponse) { if (repondGrave(r.reponse)) return; const perdue = r.exemples?.length > 0; return repond({ ...r.reponse, ...(perdue ? { essais: r.exemples, humeur: "inquiet" } : {}) }); }
  if (r.apres) { ajoute({ de: "pepite", texte: r.apres, mien: true, ...(r.niveau === 3 ? { ia: true, nomIA: r.nomIA } : {}) }); C.mot = [C.mot, r.niveau === 3 ? "" : r.apres].filter(Boolean).join(" "); r = { ...r, apres: null }; } // un mélange : l'argent est noté, l'autre sujet reçoit la phrase de sujet.js
  if (r.question?.attend) return lire(guider(r.question.attend, r.question.ajout));
  C.engage = engage(r.actions);
  if (r.question) { C.demande = { ...r, ailleurs: false, mot: "" }; return repond({ texte: r.question.texte, choix: r.question.choix, mien: true }); }
  if (!r.actions?.length) return repond({ texte: "Je n’ai pas bien compris, et je préfère ne rien faire au hasard.", essais: r.exemples || [], humeur: "inquiet" });
  const c = aConfirmer(r.actions, E, { doute: r.sur < Cerveau.SUR }); if (c) { C.plan = { ...c, actions: r.actions, reste: r.reste, engage: C.engage }; rendre(); bas(); return lire(cacher(relireRecap(c, r.reste))); }
  const f = executer(r.actions), perdu = r.reste && !f.rates.length && f.faits.some((x) => !LIRE.has(risque(x))) ? `Je n’ai pas compris « ${r.reste} ». Tu peux me le redire autrement ?` : ""; noter(f, undefined, { fin: perdu }); if (perdu && ouverte()) { ajoute({ de: "pepite", texte: perdu, reste: r.reste, mien: true }); rendre(); bas(); }
}
// Ce qu'une réponse grave avait mis de côté : la dictée, le récapitulatif ou la question reviennent tels quels.
function reprendre() {
  C.pause = false; const G = C.gare; C.gare = null; if (G) { C.plan = G.plan; C.demande = G.demande; if (G.demande) ajoute({ de: "pepite", texte: G.demande.question.texte, choix: G.demande.question.choix, mien: true }); }
  const D = dictee(); if (D) C.dit = D.dit; rendre(); bas(); lire(cacher(D ? D.dit : rappel(C.plan, C.demande)));
}
// Sans IA connectée, la même porte ouvre le guide, posé sur ce que la personne regardait.
const page_ = () => (IA.accordee() ? vue() : guide());
function ouvrirGuide(d = {}) {
  const s = ouvertSur(); if (d.amorce === "depense" && M()?.genere) return faire("op-neuve", {}, document.body);
  placer(d.sujet ? `etape:${d.sujet}` : s.actif ? `actif:${s.actif}` : s.etape && M() && !M().genere ? `etape:${s.etape}` : "accueil"); if (!ouverte()) ouvrir("pepite", page_, { chat: true }); rendre();
}
const agirSur = ([nom, p]) => { fermer("pepite"); setTimeout(() => { if (E.parcours) return faire(nom, p, document.body); dire("Choisis d’abord ton parcours."); aller("choix", {}, { racine: true }); }, 60); };

agir({
  // sujet : une étape à remplir ensemble ; amorce : le début d'une phrase.
  pepite: (d = {}) => {
    vibrer(8); if (!IA.accordee()) return ouvrirGuide(d); reprendreFil(); if (d.sujet && Dialogue.etat()?.sujet === d.sujet) C.pause = false; else if (d.sujet) guider(d.sujet);
    if (!ouverte()) { C.sur = ouvertSur(); ouvrir("pepite", page_, { chat: true, auRevoir: () => { taire(); C.exemple = ""; relire(); deCote(); if (dictee() && !dictee().lignes.length) { Dialogue.annuler(); C.dit = ""; } if (C.plan || dictee()?.lignes.length || C.demande?.actions?.some((a) => !LIRE.has(risque(a)))) dire("Pas encore noté. Je garde tout, reviens me voir."); } }); }
    if (d.sujet) lire(cacher(C.dit)); rendre(); bas(); if (d.amorce === "depense") { C.exemple = "Par exemple : courses 42 €"; rendre(); champ(""); }
  },
  "loupe-guide": (d) => { if (IA.accordee()) return faire("pepite"); placer(d.v); ouvrir("pepite", page_, { chat: true }); rendre(); }, // une question précise du guide, ouverte depuis la loupe
  "conv-voir": () => { ouvrir("pepite-fils", historique); },
  "conv-ouvrir": (d) => { const c = Fils.rouvrir(d.v); if (!c) return; if (C.conv !== c.id) { Dialogue.annuler(); C.pause = false; C.dit = ""; poserFil(c); deCote(); } fermer("pepite-fils"); vibrer(8); rendre(); bas(); },
  "conv-neuve": () => { if (C.conv) Fils.clore(C.conv); Dialogue.annuler(); C.pause = false; C.dit = ""; poserFil(null); deCote(); fermer("pepite-fils"); vibrer(8); rendre(); },
  "conv-retirer": (d) => { Fils.retirer(d.v); if (C.conv === d.v) { poserFil(null); deCote(); } vibrer(8); rendre(); },
  "conv-vider": () => confirmer({ titre: "Effacer nos conversations ?", texte: "Elles disparaissent de cet appareil, c’est définitif. Tes chiffres, eux, ne bougent pas.", oui: "Tout effacer" }, () => { Fils.oublier(); poserFil(null); fermer("pepite-fils"); dire("Conversations effacées"); }),
  "pep-oublier": () => { C.sur = { page: C.sur?.page }; rendre(); },
  "pep-dicter": dicter, "pep-taire": taire, "chat-frappe": (d, el) => { taire(); if (el.value.length > 40 && /(?:^|\n)[\s>*`]*FIN[\s`]*$/i.test(el.value) && recu(el)) return; C.brouillon = el.value; grandir(el); },
  "chat-envoi": (d, el) => { taire(); partir(el.elements.q); }, "chat-idee": (d) => (IA.accordee() ? traiter(d.v, d.id) : ouvrirGuide()),
  "pep-faire": (d) => { const t = C.fil[+d.n]?.faire; if (t) traiter(t); }, // la phrase repart comme si la personne l'avait dite : mêmes questions, même accord
  "pep-essai": (d) => { if (!/\d/.test(d.v)) return traiter(d.v); champ(d.v, /\d[\d ]*/); }, // un montant d'exemple se complète, il ne part jamais tout seul
  "pep-completer": (d) => champ(d.v), "pep-bloc": (d) => { const t = C.fil[+d.n]?.bloc; if (!t) return; fermer("pepite"); if (!collee(t, C.fil[+d.n - 1]?.texte)) dire("Commence d’abord ton mois, puis reviens ici.", { ton: "non" }); },
  "pep-raconter": () => { vibrer(8); C.exemple = "Je gagne 1 800 €, loyer 600 €, courses 350 €…"; rendre(); champ(""); },
  "pep-choix": (d) => { const p = C.demande, c = p?.question.choix[+d.n]; if (!c) return; C.demande = null; ajoute({ de: "moi", texte: c.texte }); suivre(Cerveau.choisir(p, c.valeur)); ramener(); tenir(); }, "pep-choix-d": (d) => avancer(Dialogue.choisir(+d.n)),
  "pep-reprendre": reprendre, "pep-noter": () => { if (dictee()?.lignes.length) avancer(Dialogue.valider()); }, "pep-lacher": lacher,
  "pep-corriger": () => { C.dit = "Touche une ligne pour la changer, ou dis-moi : « non, le loyer c’est 620 »."; rendre(); bas(); },
  "pep-ligne": (d) => champ(`${d.v}, c’est `), "pep-oter": (d) => traiter(`enlève ${d.v}`),
  "pep-oui": valider, "pep-non": () => { if (!C.plan || C.plan.danger) return lacher(); const texte = C.plan.lignes.length > 1 ? "Dis-moi ce que je corrige, je garde le reste." : "Dis-moi ce que je corrige."; if (C.fil.at(-1)?.texte !== texte) repond({ texte }); champ(); },
  "pep-defaire": (d) => { const m = C.fil[+d.n]; if (!m?.annuler || m.defait) return; m.refaire = m.annuler() || null; m.defait = true; garder(); vibrer(8); rendre(); lire("Annulé, tout est comme avant."); },
  "pep-refaire": (d) => { const m = C.fil[+d.n]; if (!m?.defait || !m.refaire) return; const annuler = m.refaire(); m.refaire = null; if (annuler) Object.assign(m, { defait: false, annuler }); garder(); vibrer(8); rendre(); if (annuler) lire("C’est remis."); }, // toute la carte annulée se touche
  "pep-suite": (d) => { const s = C.fil[+d.n].suite, [nom, p] = s.action; if (nom === "pepite") return poursuivre(s); ailleurs(nom, p); },
  "chat-action": (d) => agirSur(C.fil[+d.n].action),
  // Connectée, débranchée, ou ses chiffres montrés puis cachés : la conversation repart de zéro. Ce qui s'est dit avant ne part pas avec la suite.
  "ia-neuve": (d) => { if (C.conv) Fils.clore(C.conv); Dialogue.annuler(); C.pause = false; C.dit = ""; poserFil(null); deCote(); placer(); if (d.dit) { if (!ouverte()) faire("pepite", {}, document.body); dire(`${IA.nom()} est connecté. Écris-moi`); } rendre(); requestAnimationFrame(() => { const f = document.querySelector(".pep .chat-fil"); if (f) f.scrollTop = 0; }); }, "pep-mon-ia": (d) => demanderAMonIA(C.fil[+d.n - 1]?.texte || ""),
  "chat-signaler": (d) => { C.plainte = { n: +d.n, m: C.fil[+d.n], raison: null, fait: false }; ouvrir("signaler", signaler); },
  "plainte-raison": (d) => { C.plainte.raison = d.v; rendre(); },
  "plainte-envoyer": async () => {
    const x = C.plainte; if (!x?.raison || x.cours) return; x.cours = true; rendre();
    try { if (enLigne()) await salon.signaler({ type: "assistant", id: "reponse", raison: x.raison, extrait: x.m.texte.slice(0, 500) }); x.m.signale = x.raison; x.fait = true; } catch (e) { dire(e.message, { ton: "non" }); } x.cours = false; rendre();
  },
});

// Une réponse citait peut-être les chiffres de la démo, ou les vrais : la conversation repart de zéro.
auChangement(() => { Dialogue.annuler(); Cerveau.oublier(); clearTimeout(aGarder); clearTimeout(aTenir); Object.assign(C, { conv: null, tete: [], pause: false, fil: [], file: [], attente: false, lent: false, tour: C.tour + 1, plan: null, demande: null, garde: null, gare: null, mot: "", dit: "", annonce: "" }); });
