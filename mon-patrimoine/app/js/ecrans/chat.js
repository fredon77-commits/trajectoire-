import { bouge } from "./bouge.js";
import { E, M, maj, parcours, compteNom, auChangement, enDemo, id as neufId } from "../etat.js";
import { leJour, manquePour, estPassee } from "../calculs/budget.js";
import { enLigne, salon } from "../services/api.js";
import * as IA from "../services/ia.js";
import { demanderAMonIA } from "./mon-ia.js";
import * as Cerveau from "../services/cerveau.js";
import { repondre } from "../services/assistant.js";
import * as Oreille from "../services/oreille.js";
import * as Voix from "../services/voix.js";
import * as Fils from "../services/conversations.js";
import * as Dialogue from "../pepite/dialogue.js";
import { ACTIONS, aConfirmer, executer, trouverActifs } from "../pepite/actions.js";
import { classeDe, enPlacement } from "../calculs/mouvements.js";
import { classeDuNom } from "../calculs/patrimoine.js";
import { CLASSES } from "../contenu/classes.js";
import { RISQUE } from "../contenu/risque.js";
import { montants } from "../pepite/nombres.js";
import { nu } from "../pepite/mots.js";
import { reponse } from "../pepite/comprendre.js";
import { ouvertes } from "../pepite/idees.js";
import { portefeuilles, lignes as positions } from "./periodes.js";
import { ouvertSur, relire, h, ico, eur, agir, bouton, aller, rendre, ouvrir, fermer, dire, faire, calme, vibrer, segments, pastille, pluie, feuille, confirmer, pluriel } from "../ui.js";
import { pepite } from "../pepite.js";
import { riche, source, numeros, besoinDeParler, support } from "./aide.js";
import { estRefus } from "../services/sujet.js";
import { besoin } from "./communaute.js";
import { INFO, toutVert } from "./etapes.js";
import { mesIdees, carteIdee } from "./pepite-accueil.js";

// L'écran de Pépite : on lui parle ou on lui écrit, elle répond et remplit l'appli. Rien ne s'enregistre sans passer par pepite/actions.js.
const C = { fil: [], file: [], attente: false, tour: 0, ecoute: false, partiel: "", dit: "", provisoire: null, plan: null, demande: null, accord: false, erreur: "", humeur: "", direct: null, frappe: null, brouillon: "" };
const IDEES = { budget: ["Combien il me reste ?", "Comment ajouter un compte ?", ["Comment réduire mes courses ?", "reduire-courses"], ["C’est quoi une charge fixe ?", "charge-ou-depense"]], epargne: ["Combien je peux mettre de côté ?", "Livret A ou LDDS ?", "C’est quoi le matelas ?", ["Où placer 100 € par mois ?", "par-quoi-commencer"]], patrimoine: ["Combien vaut mon patrimoine ?", ["C’est quoi un ETF ?", "cest-quoi-etf"], ["PEA ou compte-titres ?", "pea-ou-compte-titres"], ["Comment sont taxés mes gains ?", "flat-tax"]] };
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
function carnet(D) {
  const i = INFO[D.sujet] || INFO.charges, n = D.lignes.length;
  return `<section class="carnet ${D.pret ? "pret" : ""}" data-k="carnet" aria-label="${h(i.nom)}, ce que j’ai compris"><div class="pc-tete">${pastille(i.icone, i.teinte, 40)}<b>${i.nom}</b>${n && D.sujet !== "matelas" ? `<em>${eur(D.total)}</em>` : ""}</div>
  <div class="pc-liste">${n ? D.lignes.map((l, k) => ligne(l, k, true)).join("") : `<div class="pc-vide" data-k="vide" aria-hidden="true"><i></i><i></i><i></i></div>`}</div>${choix(D.question?.choix, "pep-choix-d")}${n && C.mefie ? RELIS : ""}
  ${n ? `<div class="pc-pied">${bouton("Je note", "pep-noter", { icone: "check" })}${bouton("Corriger", "pep-corriger", { cl: "creux" })}</div>` : ""}<button class="lien" data-a="pep-lacher">Laisser tomber</button></section>`;
}
// Acter un achat ou un versement sur un placement qui peut baisser : la mention suit toujours, dans le récapitulatif comme après.
const risque_ = `<p class="pep-risque">${ico("shield", 16)}<span>${RISQUE}</span></p>`;
const engage = (A) => (A || []).some(({ nom, args: a = {} }) => { if (!["actif-mouvement", "actif-mettre"].includes(nom) || ["vente", "revenu", "frais"].includes(a.sens)) return false; const x = trouverActifs(a, E)[0], c = x ? classeDe(x) : CLASSES.find((k) => k.id === (a.classe || classeDuNom(a.nom || ""))); return !!c && !c.dette && enPlacement(c) && !/^garanti/.test(c.nature || ""); });
const RELIS = `<p class="pc-reste">${ico("info", 16)} Vérifie bien les montants, je t’entends moins bien sans Internet.</p>`;
// Ce qui se relit avant de noter est aussi écrit dans le détail (actions.js) : ici il a sa propre ligne, sous la ligne concernée. Le reste informe.
const aRelire = (l, a) => !!l.detail?.includes(a.texte), sansAlertes = (l) => (l.alertes?.length ? { ...l, detail: l.alertes.reduce((d, a) => d.replace(a.texte, ""), l.detail || "").replace(/[\s.]+$/, "") } : l);
const alertes = (l) => (l.alertes || []).map((a) => `<p class="aide ${aRelire(l, a) ? "alerte" : ""} pc-al">${ico(aRelire(l, a) ? "triangle-alert" : "info", 16)}<span>${h(cacher(a.texte))}</span></p>`).join("");
const titreDe = (P) => (P.lignes.length === 1 && P.titre === P.lignes[0].nom ? "C’est bien ça ?" : P.titre); // une seule ligne : son nom est déjà juste dessous
const completer = (reste) => `<div class="suites"><button class="puce" data-a="pep-completer" data-v="${h(reste)}">${ico("pencil", 16)} Compléter</button></div>`; // la phrase revient dans le champ, le reste du récapitulatif ne bouge pas
const recap = (P) => `<section class="carnet recap ${P.danger ? "danger" : ""}" data-k="recap"><div class="pc-tete"><b>${h(titreDe(P))}</b></div><div class="pc-liste">${P.lignes.map((l, i) => ligne(sansAlertes(l), i) + alertes(l)).join("")}</div>${P.reste ? `<p class="pc-reste">${ico("info", 16)} Pas compris : « ${h(cacherDit(P.reste))} »</p>${completer(P.reste)}` : ""}${P.mefie ? RELIS : ""}${P.engage ? risque_ : ""}<div class="pc-pied">${bouton(h(P.oui || "Je note"), "pep-oui", { cl: P.danger ? "danger" : "plein", icone: P.danger ? "trash-2" : "check" })}${bouton(P.danger ? "On garde" : "Corriger", "pep-non", { cl: "creux" })}</div></section>`;
const note = (m, i) => `<div class="fait-carte ${m.defait ? "defait" : ""}" data-k="m${i}"><b class="f-c-titre">${m.defait ? "Annulé, tout est comme avant" : m.faits.length > 1 ? `C’est noté, ${m.faits.length} lignes` : "C’est noté"}</b>${m.faits.map((f, k) => `<div class="f-c-l" data-k="${k}">${ico(m.defait ? "x" : "check", 18)}<span>${h(cacher(f.phrase))}${f.avant && !m.lignes?.length && !f.phrase.includes(f.avant) ? `<small>avant : ${h(cacher(f.avant))}</small>` : ""}</span></div>`).join("")}${!m.defait && m.lignes?.length ? bouge(m.lignes, `p${i}`) : ""}${m.defait ? "" : (m.infos || []).map((t) => `<p class="aide pc-al">${ico("info", 16)}<span>${h(cacher(t))}</span></p>`).join("")}${m.risque && !m.defait ? risque_ : ""}${!m.defait && m.annuler ? `<button class="lien" data-a="pep-defaire" data-n="${i}">${ico("undo-2", 17)} Annuler</button>` : ""}</div>${m.suite && !m.defait && i === C.fil.length - 1 && !dictee() ? `<div class="bot" data-k="s${i}"><p>${h(m.suite.texte)}</p>${bouton(h(m.suite.bouton), "pep-suite", { d: { n: i }, large: false, icone: "arrow-right" })}</div>` : ""}`;
const venueDeLIA = (m) => `<p class="aide pep-ia">${ico("sparkles", 16)}<span>Réponse d’une IA en ligne, à vérifier.</span></p>${m.sources?.length ? `<ul class="pep-sources">${m.sources.map((s) => `<li><a href="${h(s.url)}" target="_blank" rel="noopener">${h(s.titre)}</a></li>`).join("")}</ul>` : ""}`;
function bulle(m, i) {
  if (m.de === "moi") return `<div class="toi" data-k="m${i}"><p>${h(discret(m))}</p></div>`; if (m.faits) return note(m, i);
  const seule = m.urgence || m.appui, dernier = i === C.fil.length - 1; // à côté d'une urgence, ni relance, ni idée
  return `<div class="bot" data-k="m${i}">${riche(discret(m))}${m.source ? source(m) : ""}${m.ia ? venueDeLIA(m) : ""}${m.risque ? risque_ : ""}${pied(m)}${m.action && !m.urgence ? bouton(m.action[2], "chat-action", { d: { n: i }, large: false, icone: "arrow-right" }) : ""}${dernier ? choix(m.choix, "pep-choix") : ""}${dernier && m.reste ? completer(m.reste) : ""}${m.suites?.length && !m.urgence ? `<div class="suites">${m.suites.map(puce).join("")}</div>` : ""}${m.essais?.length && !seule ? `<small>Tu peux me dire :</small><div class="suites">${m.essais.map((x) => `<button class="puce" data-a="pep-essai" data-v="${h(x)}">${h(x)}</button>`).join("")}</div>` : ""}${m.contact ? (m.score === 0 && !seule && C.fil[i - 1]?.de === "moi" ? `<a class="btn creux" href="${h(support(C.fil[i - 1].texte))}" target="_blank" rel="noopener">${ico("mail", 20)}<span>Envoyer ma question au support</span></a><button class="btn creux" data-a="pep-mon-ia" data-n="${i}">${ico("sparkles", 20)}<span>Demander à mon IA</span></button>` : bouton("Écrire au support", "contact", { cl: "creux", large: false, icone: "mail" })) : ""}${m.texte.length > 60 || m.ia ? `<span class="bot-pied">${Voix.parlePossible() && !m.muet ? `<button data-a="chat-lire" data-n="${i}" aria-label="Écouter">${ico("volume-2", 16)} Écouter</button>` : ""}${m.ia && enLigne() ? `<button data-a="chat-signaler" data-n="${i}">${ico("flag", 16)} Signaler</button>` : ""}</span>` : ""}${!seule && (m.lien || estRefus(m.texte)) ? besoinDeParler() : ""}</div>`;
}

/* --- le champ : écrire, dicter un message, ou lui parler --- */
function saisie(D) {
  const micro = Oreille.possible(), f = C.frappe;
  return `${C.erreur ? `<p class="aide pep-erreur" data-k="erreur" role="status">${ico("info", 16)}<span>${h(C.erreur)}</span></p>` : ""}<form class="chat-saisie" data-k="saisie" data-s="chat-envoi"><span class="champ-pep ${f ? "vif" : ""}"><input class="saisie" placeholder="${f ? "Je t’écoute, parle" : D?.lignes.length ? "Dis-moi ce qui change" : "Écris-moi"}" maxlength="400" autocomplete="off" enterkeyhint="send" aria-label="Ton message pour Pépite" name="q" data-i="chat-frappe" value="${h(C.brouillon)}">${micro ? `<button type="button" class="dicter" data-a="pep-dicter" aria-pressed="${!!f}" aria-label="${f ? "Arrêter la dictée" : "Dicter mon message"}">${ico(f ? "square" : "mic", f ? 18 : 22)}</button>` : ""}</span>${!C.direct && (micro || Voix.parlePossible()) ? `<button type="button" class="micro" data-a="pep-parler" aria-label="Parler avec Pépite">${ico("audio-lines", 27)}</button>` : ""}<button class="rond plein envoyer" aria-label="Envoyer">${ico("arrow-up", 24)}</button></form>`;
}
const accordMicro = () => (C.accord ? `<div class="bot" data-k="accord"><p>${h(Oreille.etat().avertir || "")}</p>${bouton("D’accord, écoute-moi", "pep-accord", { d: { v: 1 }, icone: "mic" })}${bouton("Non, je préfère écrire", "pep-accord", { d: { v: "" }, cl: "creux" })}</div>` : "");

/* --- « Parler avec Pépite » : plein écran, elle écoute, elle répond à voix haute, elle écoute encore --- */
const temps = () => (C.attente ? "pense" : Voix.enTrainDeParler() ? "parle" : C.ecoute ? "ecoute" : !Oreille.possible() ? "ecrit" : C.direct?.muet ? "muet" : "touche");
const TEMPS = { pense: "Je réfléchis", parle: "Je te réponds", ecoute: "Je t’écoute", ecrit: "Écris-moi, je te réponds à voix haute", muet: "Micro coupé", touche: "Touche-moi pour me parler" };
function direct() {
  const t = temps(), D = dictee() && (C.provisoire || dictee()), n = C.fil.length, q = Math.max(C.fil.findLastIndex((m) => m.de === "moi"), n - 4, 0), micro = Oreille.possible();
  return `<div class="chat pep direct d-${t} ${t === "ecoute" ? "a-lecoute" : ""}"><div class="chat-tete"><button class="rond nu" data-a="pep-raccrocher" aria-label="Revenir aux messages">${ico("chevron-down", 24)}</button><div><h2>Pépite</h2><small>IA, sur ton téléphone</small></div><button class="rond nu" data-a="conv-voir" aria-label="Nos conversations">${ico("messages-square", 22)}</button></div>
  <button class="dir-scene" data-k="scene" data-a="pep-toucher" aria-label="${t === "parle" ? "Interrompre Pépite" : t === "ecoute" ? "Pépite t’écoute" : "Parler à Pépite"}"><span class="aura" style="--n:${C.volume || 0.1}">${onde("g")}${pepite({ t: 190, humeur: t === "pense" ? "pense" : C.humeur || "content", cl: "bavarde" })}${onde("d")}</span></button>
  <p class="dir-temps" role="status" data-k="temps">${TEMPS[t]}${t === "parle" ? "<small>Touche-moi pour m’interrompre</small>" : ""}</p>
  <div class="chat-fil" data-k="fil">${n ? C.fil.slice(q).map((m, i) => bulle(m, q + i)).join("") : C.partiel || C.accord ? "" : `<div class="accueil" data-k="accueil"><h3>${E.prenom ? `${h(E.prenom)}, dis-moi tout` : "Dis-moi tout"}</h3><p>« J’ai payé 42 euros de courses », « Combien il me reste ? », « Contredis-moi »</p></div>`}${C.partiel ? `<div class="toi" data-k="partiel"><p>${h(cacherDit(C.partiel))}</p></div>` : ""}${accordMicro()}${D && C.dit ? `<div class="bot" data-k="dit"><p>${h(cacher(C.dit))}</p></div>` : ""}${D ? carnet(D) : C.plan ? recap(C.plan) : ""}</div>
  ${C.direct.clavier || !micro ? saisie(D) : C.erreur ? `<p class="aide pep-erreur" data-k="erreur" role="status">${ico("info", 16)}<span>${h(C.erreur)}</span></p>` : ""}
  <div class="dir-gestes">${micro ? `<button class="rond" data-a="pep-micro" aria-pressed="${!C.ecoute}" aria-label="${C.ecoute ? "Couper le micro" : "Rouvrir le micro"}">${ico(C.ecoute ? "mic" : "mic-off", 24)}</button>` : "<span></span>"}<button class="stop" data-a="pep-raccrocher" aria-label="Finir la conversation">${ico("x", 28)}</button>${micro ? `<button class="rond" data-a="pep-ecrire" aria-pressed="${!!C.direct.clavier}" aria-label="Écrire au clavier">${ico("keyboard", 24)}</button>` : "<span></span>"}</div></div>`;
}

const onde = (c) => `<span class="onde ${c}" aria-hidden="true">${[8, 14, 22, 30, 20, 26].map((x, i) => `<i style="--h:${x};--i:${i}"></i>`).join("")}</span>`;
function vue() {
  if (C.direct) return direct();
  const D = dictee() && (C.provisoire || dictee()), vide = !C.fil.length && !D && !C.plan && !C.accord && !C.attente, micro = Oreille.possible();
  const x = vide && !C.ecoute && ouvertes(mesIdees(), E.vus.pepite).find((y) => y.sujet !== "etapes"), attend = C.partiel ? "" : D?.lignes.length ? "Je t’écoute, continue" : "Je t’écoute";
  const ex = exemples().map((y) => `<button class="ex" data-a="pep-essai" data-v="${h(y[0])}">${pastille(y[1], y[2], 38)}<span>${h(y[0])}</span></button>`).join("");
  return `<div class="chat pep ${C.ecoute ? "a-lecoute" : ""} ${vide ? "vide" : ""}"><div class="chat-tete"><button class="rond nu" data-a="fermer" aria-label="Fermer">${ico("chevron-down", 24)}</button><div><h2>Pépite</h2><span class="micro-ouvert" role="img" aria-label="Micro ouvert, dis Hey Pépite">${ico("mic", 13)}</span><small>${enLigne() && !["non", null].includes(E.reglages.enligne) ? "IA, sur ton téléphone et en ligne" : "IA, sur ton téléphone"}</small></div><button class="rond nu" data-a="conv-voir" aria-label="Nos conversations">${ico("messages-square", 22)}</button>${Voix.parlePossible() ? `<button class="rond nu" data-a="voix" aria-pressed="${E.reglages.voix}" aria-label="${E.reglages.voix ? "Couper la voix" : "Lire les réponses à voix haute"}">${ico(E.reglages.voix ? "volume-2" : "volume-x", 22)}</button>` : ""}</div>
  <div class="pep-scene" data-k="scene"><div class="aura" style="--n:${C.volume || 0.1}">${onde("g")}${pepite({ t: 168, humeur: C.attente ? "pense" : grave() ? "inquiet" : C.humeur || "content", cl: "bavarde" })}${onde("d")}</div></div>
  <div class="chat-fil">${vide ? `<div class="accueil"><h3>${E.prenom ? `Salut ${h(E.prenom)}, on` : "On"} fait quoi ?</h3><p>${micro ? "Parle-moi ou écris-moi" : "Écris-moi ce que tu veux"} : je remplis l’appli pour toi.</p>${!C.ecoute && (micro || Voix.parlePossible()) ? bouton("Parler avec Pépite", "pep-parler", { icone: "audio-lines", cl: "soleil" }) : ""}</div>
    ${x ? carteIdee(x) : ""}${ex ? `<div class="exemples"><small>Tu peux me dire</small>${ex}</div>` : ""}${C.ecoute ? "" : `<div class="exemples"><small>Ou me demander</small><div class="puces">${IDEES[parcours() || "budget"].map(puce).join("")}</div></div>`}` : ""}
  ${C.fil.map(bulle).join("")}${accordMicro()}
  ${D && C.dit ? `<div class="bot" data-k="dit"><p>${h(cacher(C.dit))}</p></div>` : ""}${D ? carnet(D) : C.plan ? recap(C.plan) : ""}${C.pause && Dialogue.etat()?.lignes.length && !C.attente ? `<button class="lien pep-reprise" data-k="reprise" data-a="pep-reprendre">Reprendre ma saisie, quand tu veux</button>` : ""}
  ${C.attente ? `<div class="bot ecrit" data-k="attente"><i></i><i></i><i></i></div>` : ""}</div><p class="lu" role="status" data-k="lu">${h(C.annonce || "")}</p>
  ${IA.possible() && E.reglages.enligne === null && !vide && !D && !C.plan && !C.accord && !C.ecoute && !grave() ? `<div class="carte accord"><b>Me laisser chercher en ligne ?</b><p>Quand je ne sais pas, je peux demander à ${h(IA.nom())}. Ta question part alors sur internet, tes totaux seulement si tu le veux.${enLigne() ? " Il faut un profil du salon : il sert à limiter les abus." : ""}</p>${segments("chat-accord", [["non", "Non"], ["question", "Ma question"], ["chiffres", "Avec mes chiffres"]], null, { nom: "Autorisation" })}</div>` : ""}
  ${cible()}${C.ecoute ? `<div class="pep-bas" data-k="ecoute"><p class="entendu ${C.partiel ? "vif" : ""}">${h(cacherDit(C.partiel)) || attend}</p><div class="pep-gestes"><button class="rond" data-a="pep-clavier" aria-label="Écrire au clavier">${ico("keyboard", 22)}</button><button class="stop" data-a="pep-stop" aria-label="Arrêter l’écoute">${ico("square", 22)}</button><span class="micro-dit"><i></i>Micro ouvert</span></div></div>`
    : saisie(D)}</div>`;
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
const champ = (t = "", vise) => setTimeout(() => { C.brouillon = t; const i = document.querySelector(".chat-saisie input"); if (!i) return; i.value = t; i.focus({ preventScroll: true }); const c = vise && t.match(vise); i.setSelectionRange(c ? c.index : t.length, c ? c.index + c[0].length : t.length); }, 60);

/* --- l'historique : chaque conversation se garde sur ce téléphone (services/conversations.js), jamais pendant la démo --- */
let aGarder = 0; // tant que la réponse n'est pas là, rien ne se garde : la phrase est peut-être un appel à l'aide
const garder = () => { clearTimeout(aGarder); aGarder = setTimeout(() => { if (enDemo() || C.attente || !C.fil.length) return; Fils.garder((C.conv ??= neufId()), [...(C.tete || []), ...C.fil]); }, 60); };
function ajoute(...L) { C.fil.push(...L); garder(); }
// Une question restée sans réponse a perdu ses boutons : on repropose la phrase qui l'avait amenée.
const relu = (c) => { const F = c.fil.map((m) => ({ ...m })), d = F.at(-1), q = F.at(-2); return d?.de === "pepite" && q?.de === "moi" && /\?\s*$/.test(d.texte || "") && d.mien ? [...F.slice(0, -1), { ...d, essais: [q.texte] }] : F; };
const poserFil = (c) => (Cerveau.oublier(), Object.assign(C, { conv: c?.id ?? null, tete: [], fil: c ? relu(c) : [], file: [], attente: false, tour: C.tour + 1, plan: null, demande: null, annonce: "", erreur: "" }));
// À l'ouverture : la conversation du jour est encore là, même si la page a été rechargée.
const reprendreFil = () => { if (C.fil.length || C.attente || enDemo() || Dialogue.etat() || C.plan) return; const c = Fils.enCours(); if (c) poserFil(c); };
const jourDit = (t) => { const j = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toDateString(); }, d = new Date(t); return d.toDateString() === j(0) ? "Aujourd’hui" : d.toDateString() === j(1) ? "Hier" : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", ...(d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) }); };
function historique() {
  const L = Fils.toutes(), J = [...new Set(L.map((c) => jourDit(c.maj)))];
  return feuille("Nos conversations", L.length ? `${J.map((j) => `<div class="titre-bloc"><h2 class="conv-j">${h(j)}</h2></div><div class="carte liste">${L.filter((c) => jourDit(c.maj) === j).map((c) => { const n = c.fil.filter((m) => m.de === "moi").length, t = cacherDit(Fils.titre(c)); return `<div class="ligne conv" data-k="${h(c.id)}"><button class="l-nom" data-a="conv-ouvrir" data-v="${h(c.id)}"><b>${h(t.length > 70 ? `${t.slice(0, 68)}…` : t)}</b><span class="mini-etat">${new Date(c.maj).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}, ${pluriel(n, "message")}${c.id === C.conv ? ", en cours" : ""}</span></button><button class="rond sobre" data-a="conv-retirer" data-v="${h(c.id)}" aria-label="Supprimer « ${h(t.slice(0, 40))} »">${ico("trash-2", 18)}</button></div>`; }).join("")}</div>`).join("")}<p class="mention">${ico("lock", 16)}<span>Elles restent sur ce téléphone. Je garde les ${Fils.MAX} dernières. Un échange où quelqu’un se confie sur un moment difficile n’est jamais gardé.</span></p>`
    : `<div class="vide-doux"><p class="doux">${enDemo() ? "Pendant la démo, je ne garde rien. Quitte-la pour retrouver nos conversations." : "Rien pour l’instant. Ce qu’on se dit se retrouvera ici."}</p></div>`,
  { pied: bouton("Nouvelle conversation", "conv-neuve", { icone: "plus" }) + (L.length ? bouton("Tout effacer", "conv-vider", { cl: "creux rouge", icone: "trash-2" }) : "") });
}

/* --- parler et écouter --- */
// En conversation, une longue réponse s'écoute mal : elle en dit l'essentiel, le reste est écrit.
const enBref = (t) => { if (t.length <= 380) return t; let r = ""; for (const p of t.split(/(?<=[.!?…])\s+|\n+/)) { const x = p.replace(/^- /, ""); if (r && (r + x).length > 320) break; r += (r ? " " : "") + x; } return `${r} Le reste est écrit, juste là.`; };
const tonDe = (m) => m.ton || (m.urgence || m.appui || m.humeur === "inquiet" ? "douce" : m.humeur === "fete" ? "fete" : "vive");
const lire = (t, muet, ton) => { C.annonce = t; if ((E.reglages.voix || C.direct) && t && !muet && ouverte()) Voix.dire(C.direct ? enBref(t) : t, { ton }); }; // muet : la personne n'est peut-être pas seule
function repond(m) {
  ajoute({ de: "pepite", ...m }); if (C.fil.length > 60) (C.tete ??= []).push(...C.fil.splice(0, 20));
  if (m.humeur) { C.humeur = m.humeur; clearTimeout(C.calmer); C.calmer = setTimeout(() => { C.humeur = ""; rendre(); }, 2600); }
  const oral = m.faits ? cacher(m.dit || `C’est noté : ${m.faits.map((f) => f.phrase).join(". ")}`) : discret({ de: "pepite", ...m }), rappel = m.risque && C.direct && !C.direct.rappel; if (rappel) C.direct.rappel = true;
  lire(`${oral}${C.direct && m.choix?.length ? ` ${m.choix.map((c) => c.texte ?? c).join(", ou ")} ?` : ""}${rappel ? " Et souviens-toi : un placement peut baisser, et c’est toi qui décides." : ""}`, m.muet, tonDe(m)); rendre(); (m.urgence || m.appui || m.bilan ? haut : bas)();
}
const silence = () => { C.ecoute = false; C.volume = 0; C.partiel = ""; C.provisoire = null; };
// À appeler dans le toucher : le téléphone demande alors l'autorisation, une seule fois.
function ecouter({ appel = false, suite = false, encore = false } = {}) {
  if (!Oreille.possible()) return champ(); const e = Oreille.etat();
  if (e.avertir) { C.accord = "parler"; rendre(); return bas(); }
  if (e.permis === "non" && !encore) return Oreille.autoriser({ encore: true }).then(() => ecouter({ encore: true })); // la personne redemande le micro : on repose la question
  finDictee(); if (!suite) vibrer(15); if (C.direct) Object.assign(C.direct, { muet: false }); Object.assign(C, { ecoute: true, partiel: "", erreur: "", accord: false }); const tour = (C.oreille = (C.oreille || 0) + 1), moi = (f) => (...a) => { if (tour === C.oreille) f(...a); };
  Oreille.ecouter({
    continu: true, ...(C.direct ? { silence: appel ? 7000 : 15000 } : appel ? { silence: 6000 } : suite ? { silence: 8000 } : {}), niveau: moi((n) => { C.volume = Math.max(0.1, Math.min(1, n)).toFixed(2); document.querySelector(".aura")?.style.setProperty("--n", C.volume); }),
    partiel: moi((t) => { C.partiel = t; C.provisoire = t && dictee() ? Dialogue.entendre(t, { provisoire: true }) : null; rendre(); if (t) bas(); }),
    phrase: moi((t) => { if (C.direct) C.direct.vide = 0; C.partiel = ""; C.provisoire = null; C.entendu = true; traiter(t, null, Oreille.etat().secours); }),
    // Appelée par erreur, sans un mot derrière : elle se referme sans bruit.
    fin: moi((r) => { silence(); if (appel && r === "silence" && !C.entendu && !C.fil.length) return fermer("pepite"); rendre(); if (C.direct) return silenceDirect(r);
      if (r === "cest-tout" && (dictee() || C.plan) && Oreille.etat().permis === "oui") setTimeout(() => { if (ouverte() && !C.ecoute) ecouter({ suite: true }); }, 0); }), // « Je note ? » attend encore un oui
    erreur: moi((code, t) => { silence(); if (C.direct) C.erreur = ["refus", "absent", "occupe"].includes(code) ? t : ""; else if (!suite) C.erreur = t || "Je ne t’entends pas. Tu peux m’écrire."; rendre(); }),
  }); C.entendu = false; rendre(); bas();
}
// Personne ne parle : elle demande une fois, puis elle laisse la main, micro fermé.
function silenceDirect(raison) {
  if (raison === "cest-tout") return void Voix.dire("À tout de suite !", { ton: "fete" });
  if (raison !== "silence" || C.attente || C.direct.muet) return;
  const encore = C.direct.vide === 0; C.direct.vide = 1; if (!encore) return void Voix.dire("Je te laisse. Touche-moi quand tu veux.", { ton: "douce" });
  Voix.dire("Tu es toujours là ?").then((fini) => { if (fini && C.direct && !C.ecoute && !C.direct.muet && ouverte()) ecouter({ suite: true }); });
}
function converser({ appel = false } = {}) {
  finDictee(); C.direct = { vide: 0, muet: false, clavier: false, rappel: false }; C.erreur = ""; rendre(); bas();
  if (Oreille.possible()) return ecouter({ appel }); lire(`${E.prenom ? `${E.prenom}, je` : "Je"} t’écoute. Écris-moi, je te réponds à voix haute.`);
}
const raccrocher = () => { if (!C.direct) return; C.direct = null; stop(true); C.erreur = ""; rendre(); bas(); };

/* --- dicter : la voix devient du texte dans le champ, et rien ne part tout seul --- */
const poser = (t) => { C.brouillon = t.slice(0, 400); const i = document.querySelector(".chat-saisie input"); if (i) i.value = C.brouillon; };
function finDictee() { if (!C.frappe) return; C.frappe = null; Oreille.arreter({ jeter: true }); }
function dicter() {
  if (C.frappe) { Oreille.arreter(); return; } if (!Oreille.possible()) return champ(); const e = Oreille.etat(); if (e.avertir) { C.accord = "dicter"; rendre(); return bas(); }
  if (e.permis === "non") return Oreille.autoriser({ encore: true }).then((ok) => ok && dicter());
  Voix.taire(); if (C.ecoute) { silence(); C.oreille++; } vibrer(15); const moi = C.frappe = { debut: C.brouillon.trim() }, tout = (x) => [moi.debut, x].filter(Boolean).join(" "); C.erreur = "";
  const fini = () => { if (C.frappe !== moi) return; C.frappe = null; poser(moi.debut); rendre(); champ(moi.debut); };
  Oreille.ecouter({ continu: true, silence: 6000, partiel: (t) => { if (C.frappe === moi) poser(tout(t)); }, phrase: (t) => { if (C.frappe !== moi) return; const x = t.replace(/[\s,.]*(?:et )?c.est tout[\s.!]*$/i, ""); moi.debut = tout(x); poser(moi.debut); }, fin: fini, erreur: (c, t) => { if (C.frappe === moi) C.erreur = t || ""; } }); rendre();
}
Voix.surVoix(() => { if (C.direct) rendre(); });
const stop = (jeter) => { Voix.taire(); if (!C.ecoute) return; silence(); if (jeter) C.oreille++; Oreille.arreter({ jeter: !!jeter }); rendre(); };

/* --- comprendre, montrer, faire --- */
// Une étape remplie, Pépite propose la suivante ; quand tout est vert, elle propose de générer.
function suite() {
  const m = M(); if (!m || m.genere) return null; if (toutVert(m)) return { texte: "Tout est vert. On regarde ce qu’il te restera ?", bouton: "Générer mon mois", action: ["generer", {}] };
  const x = mesIdees().find((y) => y.sujet === "etapes"); if (!x) return null;
  return x.action[0] === "pepite" ? { texte: "On continue ?", bouton: INFO[x.action[1].sujet].nom, action: x.action } : { texte: x.titre, bouton: x.bouton, action: x.action };
}
const ailleurs = (nom, p) => { fermer("pepite"); setTimeout(() => faire(nom, { ...p }, document.body), 60); };
const versEcran = ([a, p]) => [a, p, p?.v === "choix" ? "Voir les parcours" : "Y aller"];
const LIRE = new Set(["lire", "ouvrir"]), risque = (f) => ACTIONS[f.nom]?.risque;
function noter(r, dit) {
  const relues = !!C.plan;
  Object.assign(C, { dit: "", plan: null, demande: null, provisoire: null }); const F = r?.faits || [], notes = F.filter((f) => !LIRE.has(risque(f)) && f.nom !== "annuler"), dites = F.filter((f) => !notes.includes(f));
  if (F.some((f) => f.nom === "annuler")) { const m = C.fil.findLast((x) => x.annuler && !x.defait); if (m) { m.defait = true; garder(); } }
  if (notes.length) { vibrer([15, 40, 25]); repond({ faits: notes, annuler: r.annuler, lignes: r.lignes || null, risque: C.engage, infos: relues ? [] : [...new Set(notes.flatMap((f) => (f.alertes || []).map((a) => a.texte)))], dit, suite: suite(), humeur: "fete" }); if (notes.length > 2) pluie(16, document.querySelector(".aura")); }
  const mots = dites.map((f) => f.phrase).join(" "), ratee = r?.rates?.length; if (ratee) repond({ texte: r.rates.map((x) => x.phrase).join(" "), mien: true, humeur: "inquiet", action: r.ecran ? versEcran(r.ecran) : null });
  if (r?.ecran && F.some((f) => risque(f) === "ouvrir")) { if (mots) dire(cacher(mots)); return ailleurs(...r.ecran); } // elle ouvre l'écran, la personne fait le geste
  if (mots) repond({ texte: mots, mien: true });
}
function guider(sujet) {
  C.pause = false;
  const D = Dialogue.ouvrir(sujet); if (D?.fini) { repond({ texte: D.dit, action: D.ecran ? versEcran(D.ecran) : null }); return ""; }
  C.dit = D?.dit || ""; C.plan = null; C.demande = null; rendre(); bas(); return C.dit; }
const lacher = () => { Dialogue.annuler(); Object.assign(C, { pause: false, plan: null, demande: null, dit: "", provisoire: null }); repond({ texte: "D’accord, je ne touche à rien." }); };
// Elle passe avant tout : micro coupé, phrases en attente oubliées, rien d'autre à l'écran.
function repondGrave(x) {
  if (!x.urgence && !x.appui) return false; if (x.urgence || x.muet || C.direct) stop(true); C.direct = null; Voix.taire(); C.file = []; C.pause = !!Dialogue.etat(); C.provisoire = null;
  repond({ ...x, humeur: "inquiet" }); return true;
}
// Ce que rend le dialogue : la suite de la dictée, la fin, ou une réponse qui passe avant tout.
function avancer(r) {
  if (r?.reponse) return repondGrave(r.reponse) || repond(r.reponse);
  if (r?.fini) { C.dit = ""; if (r.fait) return noter(r.fait, r.dit); return repond({ texte: r.dit }); }
  C.dit = r?.dit || ""; vibrer(8); rendre(); bas(); lire(cacher(C.dit));
}

// mefie : entendue par l'oreille de secours, qui se trompe parfois sur les sommes. Rien n'est alors noté sans être relu.
async function traiter(q, id, mefie = false) {
  q = q.trim(); if (!q) return; if (C.attente) return void C.file.push([q, id, mefie]); C.mefie = mefie || (C.mefie && !!(C.demande || C.plan || dictee()));
  Voix.taire(); C.erreur = C.humeur = ""; C.accord = false; const court = reponse(q);
  if (court === "tout" && !C.plan && !dictee()) return stop();
  if (C.plan && court) { ajoute({ de: "moi", texte: q }); return court === "oui" || court === "tout" ? noter(executer(C.plan.actions)) : lacher(); }
  if (dictee()) { const r = Dialogue.entendre(q); if (r?.reponse) ajoute({ de: "moi", texte: q }); return avancer(r); }
  const dure = C.fil.findLast((m) => m.de !== "moi")?.urgence ? C.fil.findLast((m) => m.de !== "moi") : null; // on sort à peine d'un appel à l'aide
  ajoute({ de: "moi", texte: q }); const avant = C.plan; C.plan = null; C.attente = true; const tour = C.tour; rendre(); bas();
  const capable = /\b(?:tu (?:sais|peux)|sais tu|peux tu) (?:me )?faire\b|\btu sers a quoi\b/.test(nu(q)) && { reponse: { texte: `Je remplis l’appli pour toi : tes comptes, tes charges, tes dépenses, tes revenus. Je corrige, je retire, je réponds à tes questions, et je te fais signe quand quelque chose coince.`, essais: exemples().map((x) => x[0]) } };
  const { page = "mois", actif = null, ligne = null, liste = null, enveloppe = null, portefeuille = null } = vise() ? C.sur : { page: C.sur?.page };
  const contexte = { page, actif, ligne, liste, enveloppe, portefeuille, maintenant: new Date(), historique: C.fil.slice(0, -1).filter((m) => m.texte) };
  const change = !id && avant && Dialogue.rectifier(avant.actions, q); // « en fait c'était 18 », sur une ligne qui attend encore son oui
  const penser = async () => (change ? { actions: change, reste: avant.reste, sur: 0 } : capable || (id ? { reponse: repondre(q, id) } : C.demande ? Cerveau.suivre(C.demande, q, contexte) : Cerveau.demanderPlan(q, contexte)));
  const [r] = await Promise.all([penser().catch((e) => { console.error(e); return { reponse: { texte: "Je n’ai pas réussi à répondre. Réessaie dans un instant." } }; }), new Promise((ok) => setTimeout(ok, calme() ? 0 : 320))]);
  if (tour !== C.tour) return; C.attente = false; C.demande = null;
  if (dure && (r.exemples?.length || (!r.reponse && !r.question && !r.actions?.length))) { repond({ texte: `Je suis un programme, et là, une vraie personne t’aidera mieux que moi. ${dure.secours === "violence" ? "Tu peux appeler, ou écrire au 114 si tu ne peux pas parler." : "Tu peux appeler maintenant, même juste pour parler."}`, urgence: true, secours: dure.secours, muet: dure.muet, humeur: "inquiet" }); return; }
  suivre(reprendre(avant, r));
  const f = C.file.shift(); if (f) traiter(...f);
}
// « Non, la box c'est 35 » pendant un récapitulatif : on corrige la ligne et on garde les autres. Si elle parle d'autre chose, on dit que rien n'a été noté.
function reprendre(P, r) {
  if (!P || r.reponse?.urgence || r.reponse?.appui) return r; const cle = (a) => `${a.nom} ${nu(ACTIONS[a.nom]?.preparer(a.args || {}, E).nom)}`, simple = (L) => L?.length && L.every((a) => risque(a) === "simple");
  if (!r.question && !r.reponse && simple(P.actions) && simple(r.actions)) { const N = new Set(r.actions.map(cle)); return { ...r, actions: [...P.actions.filter((a) => !N.has(cle(a))), ...r.actions] }; }
  ajoute({ de: "pepite", texte: `Pour « ${P.lignes.map((l) => l.nom).join(", ")} », je n’ai rien changé.` }); return r;
}
function suivre(r) {
  if (r.reponse) { if (repondGrave(r.reponse)) return; const perdue = r.exemples?.length > 0; return repond({ ...r.reponse, ...(perdue ? { essais: r.exemples, humeur: "inquiet" } : {}) }); }
  if (r.apres) { ajoute({ de: "pepite", texte: r.apres, mien: true, ...(r.niveau === 3 ? { ia: true } : {}) }); r = { ...r, apres: null }; } // un mélange : l'argent est noté, l'autre sujet reçoit la phrase de sujet.js
  if (r.question?.attend) return lire(guider(r.question.attend));
  C.engage = engage(r.actions);
  if (r.question) { C.demande = r; return repond({ texte: r.question.texte, choix: r.question.choix, mien: true }); }
  if (!r.actions?.length) return repond({ texte: "Je n’ai pas bien compris, et je préfère ne rien faire au hasard.", essais: r.exemples || [], humeur: "inquiet" });
  const c = aConfirmer(r.actions, E, { doute: C.mefie || r.sur < Cerveau.SUR }); if (c) { C.plan = { ...c, actions: r.actions, reste: r.reste, mefie: C.mefie, engage: C.engage }; rendre(); bas(); return lire(cacher(titreDe(c) === c.titre && !c.lignes.some((l) => l.alertes?.length) ? c.titre : `${c.titre}, ${c.lignes[0].apres ?? ""}. ${c.lignes.flatMap((l) => (l.alertes || []).filter((a) => aRelire(l, a)).map((a) => `${a.texte} `)).join("")}C’est bien ça ?`)); }
  const f = executer(r.actions); noter(f); if (r.reste && ouverte() && !f.rates.length && f.faits.some((x) => !LIRE.has(risque(x)))) repond({ texte: `Je n’ai pas compris « ${r.reste} ». Tu peux me le redire autrement ?`, reste: r.reste, mien: true });
}

agir({
  // sujet : une étape à remplir ensemble ; amorce : le début d'une phrase ; ecoute : raccourci du téléphone ou « Hey Pépite ».
  pepite: (d = {}) => {
    vibrer(8); C.erreur = ""; reprendreFil(); if (d.sujet && Dialogue.etat()?.sujet === d.sujet) C.pause = false; else if (d.sujet) guider(d.sujet);
    if (!ouverte()) { C.sur = ouvertSur(); ouvrir("pepite", vue, { chat: true, auRevoir: () => { C.direct = null; finDictee(); stop(true); relire(); C.accord = false; if (C.plan || dictee()?.lignes.length) dire("Pas encore noté. Je garde tout, reviens me voir."); } }); }
    if (d.ecoute) return converser({ appel: true });
    const e = Oreille.etat(); if (Oreille.possible() && !e.avertir && e.permis === "oui" && !d.amorce) return ecouter();
    if (d.sujet) lire(cacher(C.dit)); rendre(); bas(); if (d.amorce === "depense") champ("J’ai payé 42 € de courses", /42/);
  },
  "conv-voir": () => { stop(true); ouvrir("pepite-fils", historique); },
  "conv-ouvrir": (d) => { const c = Fils.rouvrir(d.v); if (!c) return; if (C.conv !== c.id) { Dialogue.annuler(); C.pause = false; C.dit = ""; poserFil(c); } fermer("pepite-fils"); vibrer(8); rendre(); bas(); },
  "conv-neuve": () => { if (C.conv) Fils.clore(C.conv); Dialogue.annuler(); C.pause = false; C.dit = ""; poserFil(null); fermer("pepite-fils"); vibrer(8); rendre(); },
  "conv-retirer": (d) => { Fils.retirer(d.v); if (C.conv === d.v) poserFil(null); vibrer(8); rendre(); },
  "conv-vider": () => confirmer({ titre: "Effacer nos conversations ?", texte: "Elles disparaissent de ce téléphone, c’est définitif. Tes chiffres, eux, ne bougent pas.", oui: "Tout effacer" }, () => { Fils.oublier(); poserFil(null); fermer("pepite-fils"); dire("Conversations effacées"); }),
  voix: () => { Voix.basculer(); if (E.reglages.voix) Voix.dire("D’accord, je te parle."); },
  "pep-oublier": () => { C.sur = { page: C.sur?.page }; rendre(); },
  "pep-parler": () => converser(), "pep-raccrocher": raccrocher, "pep-dicter": dicter, "chat-frappe": (d, el) => { C.brouillon = el.value; },
  "pep-toucher": () => { if (C.attente) return; if (Voix.enTrainDeParler()) { Voix.taire(); if (C.ecoute && !Voix.exclusive()) return rendre(); } else if (C.ecoute) return; if (!Oreille.possible()) return champ(); ecouter({ suite: true }); },
  "pep-micro": () => { if (!C.ecoute) return ecouter({ suite: true }); C.direct.muet = true; silence(); C.oreille++; Oreille.arreter({ jeter: true }); rendre(); },
  "pep-ecrire": () => { C.direct.clavier = !C.direct.clavier; rendre(); if (C.direct.clavier) champ(C.brouillon); },
  "pep-ecouter": () => ecouter(), "pep-stop": () => stop(), "pep-clavier": () => { C.accord = false; stop(); rendre(); champ(); },
  "pep-accord": (d) => { const quoi = C.accord; Oreille.accepter(!!d.v); C.accord = false; if (d.v || (Oreille.possible() && !Oreille.etat().avertir)) return quoi === "dicter" ? dicter() : ecouter(); if (C.direct) C.direct.clavier = true; rendre(); champ(); },
  "chat-envoi": (d, el) => { finDictee(); const i = el.elements.q, q = i.value; i.value = C.brouillon = ""; traiter(q); }, "chat-idee": (d) => { stop(true); traiter(d.v, d.id); },
  "pep-essai": (d) => { stop(true); if (!/\d/.test(d.v)) return traiter(d.v); champ(d.v, /\d[\d ]*/); }, // un montant d'exemple se complète, il ne part jamais tout seul
  "pep-completer": (d) => { stop(true); champ(d.v); },
  "pep-choix": (d) => { const p = C.demande, c = p?.question.choix[+d.n]; if (!c) return; C.demande = null; ajoute({ de: "moi", texte: c.texte }); suivre(Cerveau.choisir(p, c.valeur)); }, "pep-choix-d": (d) => avancer(Dialogue.choisir(+d.n)),
  "pep-reprendre": () => { C.pause = false; rendre(); bas(); }, "pep-noter": () => { if (dictee()?.lignes.length) avancer(Dialogue.valider()); }, "pep-lacher": lacher,
  "pep-corriger": () => { C.dit = "Touche une ligne pour la changer, ou dis-moi : « non, le loyer c’est 620 »."; rendre(); bas(); },
  "pep-ligne": (d) => { stop(true); champ(`${d.v}, c’est `); }, "pep-oter": (d) => traiter(`enlève ${d.v}`),
  "pep-oui": () => { if (C.plan) noter(executer(C.plan.actions)); }, "pep-non": () => { if (C.plan?.danger) return lacher(); C.plan = null; repond({ texte: "Dis-moi ce que je corrige." }); if (!C.ecoute) champ(); },
  "pep-defaire": (d) => { const m = C.fil[+d.n]; if (!m?.annuler || m.defait) return; m.annuler(); m.defait = true; garder(); vibrer(8); rendre(); lire("Annulé, tout est comme avant."); },
  "pep-suite": (d) => { const [nom, p] = C.fil[+d.n].suite.action; if (nom === "pepite") return lire(guider(p.sujet)); ailleurs(nom, p); },
  "chat-lire": (d) => Voix.dire(discret(C.fil[+d.n])),
  "chat-action": (d) => { const [nom, p] = C.fil[+d.n].action; fermer("pepite"); setTimeout(() => { if (E.parcours) return faire(nom, p, document.body); dire("Choisis d’abord ton parcours."); aller("choix", {}, { racine: true }); }, 60); },
  "chat-accord": (d) => { const f = () => maj(() => { E.reglages.enligne = d.o; }); if (d.o === "non" || !enLigne() || besoin(f)) f(); }, "pep-mon-ia": (d) => demanderAMonIA(C.fil[+d.n - 1]?.texte || ""),
  "chat-signaler": async (d) => { try { await salon.signaler({ type: "assistant", id: "reponse", raison: "Réponse signalée", extrait: C.fil[+d.n].texte.slice(0, 500) }); dire("Merci, c’est signalé"); } catch (e) { dire(e.message, { ton: "non" }); } },
});

// Une réponse citait peut-être les chiffres de la démo, ou les vrais : la conversation repart de zéro.
auChangement(() => { Dialogue.annuler(); Cerveau.oublier(); clearTimeout(aGarder); Object.assign(C, { conv: null, tete: [], pause: false, fil: [], file: [], attente: false, tour: C.tour + 1, plan: null, demande: null, dit: "", partiel: "", provisoire: null, annonce: "" }); });
