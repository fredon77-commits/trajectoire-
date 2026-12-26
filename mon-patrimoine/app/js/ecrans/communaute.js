import { E, maj, photo, parcours } from "../etat.js";
import { texteDe } from "../contenu/faq.js";
import { salon, enLigne } from "../services/api.js";
import { REGLES, detresse } from "../services/moderation.js";
import { chercher, aideViolence } from "../services/assistant.js";
import { appeler3114, numeros, riche, source } from "./aide.js";
import { h, ico, agir, bouton, aller, retour, rendre, nav, dire, vibrer, pluie, ouvrir, fermer, feuille, champ, texte, secouer, confirmer, pluriel, inter } from "../ui.js";
import { pepite, parle } from "../pepite.js";
import { CONFIG } from "../config.js";

const S = { groupes: null, cle: "", sujets: null, suite: null, fil: null, erreur: "", attente: false, dernier: 0 };
const P = { pseudo: "", avatar: 1, majeur: false, regles: false }, W = {};
const AV = ["cat", "dog", "bird", "fish", "rabbit", "squirrel", "turtle", "snail"];
export const avatar = (n, t = 40) => `<span class="avatar a${((n - 1) % 6) + 1}" style="--t:${t}px">${ico(AV[(n - 1) % 8] || "cat", Math.round(t * 0.55))}</span>`;
const visage = (a, t) => (a.id === "equipe-moncap" ? `<img class="equipe" src="img/logo.svg" alt="" width="${t}" height="${t}">` : avatar(a.avatar, t));
const vu = (x) => !(E.salon.bloques || []).some((b) => b.id === x.auteur.id);
const quand = (d) => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? "à l’instant" : s < 3600 ? `il y a ${Math.floor(s / 60)} min` : s < 86400 ? `il y a ${Math.floor(s / 3600)} h` : new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); };
const essai = () => (enLigne() ? "" : `<div class="carte essai">${ico("flask-conical", 22)}<div><b>Mode essai</b><p>Le salon n’est pas encore relié aux autres téléphones. Ce que tu écris reste sur le tien, mais les règles et le modérateur fonctionnent déjà.</p></div></div>`);
// Le parcours budget ne parle pas de placements : ces groupes officiels apparaissent dans les deux autres.
const montre = (g) => !(parcours() === "budget" && g.officiel && /bourse|livret|scpi|crypto/i.test(g.nom));
const EN_ATTENTE = "Le modérateur n’a pas encore pu le relire. Il apparaîtra dès que ce sera fait, sans rien faire de ton côté.";
// Le message est passé, mais la personne a l'air d'aller mal : on tend la main, sans rien bloquer.
const soutien = (t) => { const v = aideViolence(t); if (v) return ouvrir("soutien", () => feuille("Tu n’es pas sans aide", `<div class="etat-vide petit">${pepite({ t: 72, humeur: "inquiet" })}<p>Ton message est bien envoyé.</p><p class="doux">${h(v.texte)}</p></div>`, { pied: numeros(v) + bouton("Fermer", "fermer", { cl: "creux" }) })); if (detresse(t) === 1) ouvrir("soutien", () => feuille("Et toi, ça va ?", `<div class="etat-vide petit">${pepite({ t: 96, humeur: "clin" })}<p>Ton message est bien envoyé. Ce que tu décris a l’air lourd à porter.</p><p class="doux">Si un jour c’est trop, le 3114 répond jour et nuit, gratuitement et en toute confidentialité.</p></div>`, { pied: appeler3114() + bouton("Ça va aller, merci", "fermer", { cl: "creux" }) })); };
const enAttente = (quoi) => ouvrir("attente", () => feuille(quoi, `<div class="etat-vide petit">${pepite({ t: 96, humeur: "clin" })}<p>${EN_ATTENTE}</p></div>`, { pied: bouton("Compris", "fermer") }));
// Toujours visible : aucun filtre ne reconnaît toutes les façons d'aller mal.
const EPAULE = `<p class="mention">${ico("heart", 16)}<span>Un moment trop dur ? Le <a href="tel:3114">3114</a> répond jour et nuit, gratuitement.</span></p>`;
const squelette = `<div class="squelette"></div>`.repeat(4);
const erreur = () => `<div class="etat-vide petit">${pepite({ t: 90, humeur: "inquiet" })}<p>${h(S.erreur)}</p>${bouton("Réessayer", "com-relancer", { cl: "creux", icone: "refresh-cw" })}</div>`;

async function charger(cle, f, forcer) {
  if (S.attente === cle || (!forcer && S.cle === cle && Date.now() - S.dernier < 20000)) return;
  S.attente = cle; if (S.cle !== cle) S.erreur = "";
  try { await f(); S.erreur = ""; } catch (e) { S.erreur = e.message; } S.cle = cle; S.dernier = Date.now(); S.attente = false; rendre();
}
export function communaute(forcer) {
  const { g, s } = nav.p; if (s) return fil(s, forcer); if (g) return groupe(g, forcer);
  charger("groupes", async () => { S.groupes = (await salon.groupes()).groupes; }, forcer === true);
  const c = E.salon.compte;
  return `<section class="page-com" data-k="com"><div class="tete-mois"><h1>Le salon</h1>${c ? `<button class="moi" data-a="com-profil" aria-label="Mon profil">${avatar(c.avatar, 44)}</button>` : ""}</div>${essai()}
  ${c ? "" : `<div class="carte accueil-com">${pepite({ t: 74, humeur: "clin" })}<div><b>Rejoins la discussion</b><p>Un pseudo, un avatar, et c’est tout. Jamais ton vrai nom.</p></div>${bouton("Créer mon profil", "com-inscrire", { icone: "user-plus" })}</div>`}
  <div class="titre-bloc"><h2>Les groupes</h2><button class="lien" data-a="com-regles">Les règles</button></div>
  ${S.erreur && !S.groupes ? erreur() : !S.groupes ? squelette : `<div class="groupes">${S.groupes.filter(montre).map((x) => `<button class="grp" data-k="${x.id}" data-a="aller" data-v="communaute" data-g="${x.id}"><span class="pastille t${x.couleur || 1}" style="--t:46px">${ico(x.officiel ? "messages-square" : "users", 22)}</span><span><b>${h(x.nom)}</b><small>${h(x.sujet)}</small><em>${x.sujets ? pluriel(x.sujets, "sujet") : "Aucun sujet, lance-toi"}${x.membres ? ` · ${pluriel(x.membres, "membre")}` : ""}</em></span></button>`).join("")}</div>`}
  ${bouton("Créer un groupe", "com-groupe-neuf", { cl: "creux", icone: "plus" })}<p class="mention">${ico("shield-check", 16)}<span>Chaque message passe par un modérateur automatique avant d’apparaître. Personne ici ne doit te demander d’argent ni te promettre un gain.</span></p>${EPAULE}</section>`;
}
function groupe(g, forcer) {
  charger(`g${g}`, async () => { S.groupes ??= (await salon.groupes()).groupes; const r = await salon.sujets(g); S.sujets = r.sujets; S.suite = r.suite; }, forcer === true);
  const x = S.groupes?.find((y) => y.id === g), L = S.cle === `g${g}` ? S.sujets?.filter(vu) : null;
  return `<section class="page-com" data-k="g${g}"><h1>${h(x?.nom || "Groupe")}</h1><p class="doux">${h(x?.sujet || "")}</p>${bouton("Lancer un sujet", "com-sujet-neuf", { icone: "pen-line", d: { g } })}
  ${S.erreur && !L ? erreur() : !L ? squelette : L.length ? L.map((s) => `<button class="carte sujet" data-k="${s.id}" data-a="aller" data-v="communaute" data-s="${s.id}"><span class="s-aut">${visage(s.auteur, 32)}<b>${h(s.auteur.pseudo)}</b><small>${quand(s.date)}</small></span><b class="s-t">${h(s.titre)}</b><p>${h(s.texte.slice(0, 140))}${s.texte.length > 140 ? "…" : ""}</p><span class="s-pied">${ico("message-circle", 16)} ${s.reponses} ${ico("heart", 16)} ${s.mercis}</span></button>`).join("") + (S.suite ? bouton("Voir plus", "com-suite", { cl: "creux", d: { g } }) : "") : `<div class="etat-vide petit">${pepite({ t: 100, humeur: "content" })}<p class="doux">Personne n’a encore écrit ici. Pose la première question.</p></div>`}${L && x && !x.officiel ? (x.aMoi ? `<button class="lien" data-a="com-effacer" data-t="groupe" data-v="${x.id}">Supprimer mon groupe</button>` : `<button class="lien" data-a="com-plus" data-t="groupe" data-v="${x.id}">Signaler ce groupe</button>`) : ""}</section>`;
}
function fil(i, forcer) {
  charger(`s${i}`, async () => { S.fil = await salon.sujet(i); }, forcer === true);
  const F = S.cle === `s${i}` ? S.fil : null, moi = E.salon.compte?.id;
  if (!F) return `<section class="page-com" data-k="s${i}">${S.erreur ? erreur() : squelette}</section>`;
  const R = F.reponses.filter(vu), cachees = F.reponses.length - R.length;
  const msg = (x, type) => `<div class="carte msg" data-k="${x.id}"><span class="s-aut">${visage(x.auteur, 36)}<b>${h(x.auteur.pseudo)}</b><small>${quand(x.date)}</small><button class="rond sobre" data-a="com-plus" data-t="${type}" data-v="${x.id}" data-u="${x.auteur.id}" data-p="${h(x.auteur.pseudo)}" aria-label="Options">${ico("ellipsis", 18)}</button></span>${type === "sujet" ? `<h1>${h(x.titre)}</h1>` : ""}<p class="m-t">${h(x.texte)}</p>${x.auteur.id === moi ? (x.mercis ? `<span class="merci">${ico("heart", 18)} ${pluriel(x.mercis, "merci")}</span>` : "") : `<button class="merci ${x.merci ? "on" : ""}" data-a="com-merci" data-t="${type}" data-v="${x.id}" aria-pressed="${!!x.merci}">${ico("heart", 18)} Merci${x.mercis ? ` · ${x.mercis}` : ""}</button>`}</div>`;
  return `<section class="page-com fil" data-k="s${i}">${msg(F.sujet, "sujet")}<div class="titre-bloc"><h2>${R.length ? pluriel(R.length, "réponse") : "Pas encore de réponse"}</h2></div>${R.map((r) => msg(r, "reponse")).join("")}${cachees ? `<p class="mention">${ico("eye-off", 16)}<span>${pluriel(cachees, "réponse")} de membres que tu ne veux plus voir.</span></p>` : ""}<div class="repere">${EPAULE}</div>
  <div class="repondre"><textarea rows="1" maxlength="2000" placeholder="${moi ? "Écrire une réponse" : "Crée ton profil pour répondre"}" data-i="com-rep" aria-label="Ta réponse">${h(W.rep || "")}</textarea><button class="rond plein" data-a="com-rep-ok" data-v="${i}" aria-label="Envoyer">${ico(W.envoi ? "loader-circle" : "send", 20, W.envoi ? "tourne" : "")}</button></div></section>`;
}
export const besoin = (suite) => { if (E.salon.compte) return true;
  // Salon fermé : Pépite en ligne se contente d'un identifiant tiré au hasard, sans rien demander.
  if (!CONFIG.communaute) { if (!W.technique) { W.technique = true; salon.technique().then(() => suite?.(), (e) => dire(e.message, { ton: "non" })).finally(() => { W.technique = false; }); } return false; }
  W.suite = suite; inscrire(); return false; };
const inscrire = () => { P.pseudo ||= ""; ouvrir("inscrire", profilFeuille); };
const profilFeuille = () => feuille("Mon profil", `${champ("Pseudo", texte("com-pseudo", P.pseudo, { ph: "Pas ton vrai nom", max: 20 }), P.souci ? `<span class="rouge-t">${h(P.souci)}</span>` : "3 à 20 caractères.")}<div class="champ"><span class="et">Avatar</span><div class="avatars">${AV.map((_, i) => `<button class="${P.avatar === i + 1 ? "on" : ""}" data-a="com-avatar" data-v="${i + 1}" aria-label="Avatar ${i + 1}">${avatar(i + 1, 52)}</button>`).join("")}</div></div>${inter("com-majeur", P.majeur, "J’ai 18 ans ou plus")}${inter("com-accord", P.regles, "Je respecte les règles du salon")}<button class="lien" data-a="com-regles">Lire les règles</button>`, { pied: bouton(P.envoi ? "Un instant…" : "Entrer dans le salon", "com-inscrire-ok", { off: !(P.majeur && P.regles && P.pseudo.trim().length >= 3) }) });
const reglesFeuille = () => feuille("Les règles du salon", `${parle("Je relis chaque message avant qu’il apparaisse. Si une règle est cassée, je t’explique laquelle.")}${REGLES.map((r) => `<div class="regle"><b>${h(r.titre)}</b><p>${h(r.texte)}</p></div>`).join("")}<div class="carte bleu-clair"><b>Et si ça dérape ?</b><p>Un avertissement, puis une pause de 24 heures, puis de 7 jours, puis la suppression du profil. Menaces, haine, exploitation ou incitation au suicide : pause immédiate de 7 jours, et suppression dès que la faute est confirmée.</p><p>Un mot mal compris ne suffit jamais à supprimer un profil. Un message de détresse n’est jamais puni.</p><p>Tu penses que c’est une erreur ? Écris à ${CONFIG.mail}, une personne relira.</p></div>`);
// La question a peut-être déjà sa réponse dans l'appli.
const proche = () => { const [a] = (W.titre || "").trim().length > 7 ? chercher(W.titre, 1) : []; return a && a.sur ? a : null; };
const redaction = () => { const s = W.type === "sujet", f = s && proche(); return feuille(s ? "Nouveau sujet" : "Nouveau groupe", `${champ(s ? "Titre" : "Nom du groupe", texte("com-t", W.titre, { ph: s ? "Ta question en une phrase" : "De quoi on parle ici ?", max: s ? 90 : 40, focus: true }))}${f ? `<button class="bandeau" data-a="com-fiche" data-v="${f.id}">${ico("lightbulb", 20)}<span>Déjà une réponse ici : <b>${h(f.q)}</b></span>${ico("chevron-right", 18)}</button>` : ""}${champ(s ? "Ton message" : "En une phrase", `<textarea class="saisie" rows="${s ? 6 : 2}" maxlength="${s ? 2000 : 120}" data-i="com-x">${h(W.corps || "")}</textarea>`)}${s ? EPAULE : `<div class="champ"><span class="et">Couleur</span><div class="couleurs">${[1, 2, 3, 4, 5, 6, 7, 8].map((c) => `<button class="point s${c} ${W.couleur === c ? "on" : ""}" data-a="com-couleur" data-v="${c}" aria-label="Couleur ${c}"></button>`).join("")}</div></div>`}${W.refus ? refus(W.refus) : ""}<p class="aide">${ico("lock", 16)} Ne donne jamais de numéro de compte, de code ni d’adresse.</p>`, { pied: bouton(W.envoi ? "Vérification…" : "Publier", "com-publier", { off: W.envoi, icone: "send" }) }); };
// Une personne qui va mal voit le 3114 en premier, sans rien à faire défiler.
const aider = (e) => ouvrir("refus", () => feuille("Tu comptes", `<div class="etat-vide petit">${pepite({ t: 84, humeur: "inquiet" })}<p>${h(e.message)}</p></div>`, { pied: appeler3114() + bouton("Revenir à mon message", "fermer", { cl: "creux" }) }));
const refus = (e) => `<div class="carte constat alerte">${ico("shield-alert", 22)}<div><b>Message non publié</b><p>${h(e.message)}</p>${e.sanction ? `<p>${{ avertissement: "C’est un avertissement. Corrige et republie.", pause: `Ton profil est en pause ${e.sanction.heures === 24 ? "24 heures" : "7 jours"}.`, suppression: "Ton profil et tes messages ont été supprimés." }[e.sanction.type] || ""}</p>` : ""}</div></div>`;
function souci(e) { if (e.sanction?.type === "suppression" || e.code === "supprime") { ["ecrire", "inscrire"].forEach((c) => fermer(c)); W.brouillons = {}; W.rep = ""; Object.assign(S, { groupes: null, sujets: null, fil: null }); aller("communaute", {}, { racine: true });
  const pourquoi = !e.sanction ? "" : e.gravite >= 3 ? "Ce message a enfreint une règle grave du salon. " : "Plusieurs messages ont enfreint les règles, malgré l’avertissement et les pauses. ";
  ouvrir("sorti", () => feuille("Profil supprimé", `<div class="etat-vide petit">${pepite({ t: 96, humeur: "inquiet" })}<p>${h(e.message)}</p><p class="doux">${pourquoi}Ton budget et ton patrimoine ne sont pas touchés.</p><p class="doux">Une erreur ? Écris à ${CONFIG.mail}.</p></div>`, { pied: bouton("Compris", "fermer") })); S.dernier = 0; rendre(); return true; } return false; }

// Fermer la feuille ne perd rien : chaque groupe garde son brouillon jusqu'à la publication.
const brouillon = (cle) => { W.cle = cle; const b = (W.brouillons ??= {})[cle]; W.titre = b?.titre || ""; W.corps = b?.corps || ""; };
const garder = () => { (W.brouillons ??= {})[W.cle] = { titre: W.titre, corps: W.corps }; };
agir({
  "com-relancer": () => { S.dernier = 0; S.erreur = ""; rendre(); }, "com-inscrire": inscrire, "com-regles": () => ouvrir("regles", reglesFeuille),
  "com-pseudo": (d, el) => { P.pseudo = el.value; P.souci = ""; rendre(); }, "com-avatar": (d) => { P.avatar = +d.v; vibrer(8); rendre(); }, "com-majeur": () => { P.majeur = !P.majeur; rendre(); }, "com-accord": () => { P.regles = !P.regles; rendre(); },
  "com-inscrire-ok": async (d, el) => {
    if (!(P.majeur && P.regles && P.pseudo.trim().length >= 3)) { secouer(el); return; } P.envoi = true; rendre();
    try { await salon.compte({ pseudo: P.pseudo.trim(), avatar: P.avatar }); fermer("inscrire"); pluie(18); dire(`Bienvenue ${P.pseudo.trim()}`); const f = W.suite; W.suite = null; f?.(); } catch (e) { if (!souci(e)) P.souci = e.message; } P.envoi = false; rendre();
  },
  "com-profil": () => ouvrir("profil-com", () => { const c = E.salon.compte; return feuille("Mon profil", c ? `<div class="centre-t">${avatar(c.avatar, 88)}<h2>${h(c.pseudo)}</h2></div><p class="doux centre-t">${enLigne() ? "Visible par les autres membres." : "Profil d’essai, visible seulement sur ce téléphone."}</p>${E.salon.bloques?.length ? `<h3>Membres masqués</h3><div class="liste">${E.salon.bloques.map((b) => `<div class="ligne-info" data-k="${b.id}"><span>${h(b.pseudo)}</span><button class="puce" data-a="com-debloquer" data-v="${b.id}">Revoir</button></div>`).join("")}</div>` : ""}` : "", { pied: bouton("Supprimer mon profil et mes messages", "com-partir", { cl: "creux rouge", icone: "trash-2" }) }); }),
  "com-partir": () => { fermer("profil-com"); confirmer({ titre: "Quitter le salon ?", texte: "Ton profil, tes sujets et tes réponses seront effacés. Tes groupes aussi, sauf ceux où d’autres membres ont écrit : ils restent, sans ton nom. Ton budget ne bouge pas." }, async () => { try { await salon.partir(); S.dernier = 0; dire("Profil supprimé"); aller("communaute", {}, { racine: true }); } catch (e) { dire(e.message, { ton: "non" }); } }); },
  "com-groupe-neuf": () => { const f = () => { Object.assign(W, { type: "groupe", couleur: 1, refus: null, envoi: false }); brouillon("groupe"); ouvrir("ecrire", redaction); }; if (besoin(f)) f(); },
  "com-sujet-neuf": (d) => { const f = () => { Object.assign(W, { type: "sujet", g: d.g, refus: null, envoi: false }); brouillon(d.g); ouvrir("ecrire", redaction); }; if (besoin(f)) f(); },
  "com-t": (d, el) => { const avant = W.type === "sujet" && proche()?.id; W.titre = el.value; garder(); if (W.type === "sujet" && proche()?.id !== avant) rendre(); }, "com-x": (d, el) => { W.corps = el.value; garder(); },
  "com-fiche": (d) => ouvrir("fiche", () => { const f = chercher(W.titre || "", 3).find((x) => x.id === d.v); return feuille(h(f?.q || ""), f ? `${riche(texteDe(f, parcours()))}${source(f)}` : "", { pied: bouton("Revenir à mon sujet", "fermer") }); }), "com-couleur": (d) => { W.couleur = +d.v; rendre(); },
  "com-publier": async (d, el) => {
    if (W.envoi) return; if ((W.titre || "").trim().length < 3 || (W.corps || "").trim().length < 3) { secouer(el); return dire("Écris un titre et un message.", { ton: "non" }); }
    W.envoi = true; W.refus = null; rendre();
    try {
      const sujet = W.type === "sujet", r = sujet ? await salon.creerSujet(W.g, { titre: W.titre.trim(), texte: W.corps.trim() }) : await salon.creerGroupe({ nom: W.titre.trim(), sujet: W.corps.trim(), couleur: W.couleur });
      S.dernier = 0; if (!sujet) S.groupes = null; delete W.brouillons[W.cle]; fermer("ecrire");
      if (r.attente) enAttente(sujet ? "Sujet en relecture" : "Groupe en relecture"); else { aller("communaute", sujet ? { s: r.sujet.id } : { g: r.groupe.id }); if (!sujet || !detresse(`${W.titre}\n${W.corps}`)) { pluie(14); dire("C’est publié"); } } if (sujet) soutien(`${W.titre}\n${W.corps}`);
    }
    catch (e) { if (e.regle === "detresse") aider(e); else if (!souci(e)) { W.refus = e; vibrer([20, 40, 20]); } } W.envoi = false; rendre();
  },
  "com-rep": (d, el) => { W.rep = el.value; el.style.height = "auto"; el.style.height = `${Math.min(140, el.scrollHeight)}px`; },
  "com-rep-ok": async (d, el) => {
    if (W.envoi) return; if (!besoin()) return; if (!(W.rep || "").trim()) { secouer(el); return; } W.envoi = true; rendre();
    try { const t = W.rep.trim(), { reponse, attente } = await salon.repondre(d.v, { texte: t }); W.rep = ""; soutien(t); const z = document.querySelector(".repondre textarea"); if (z) { z.value = ""; z.style.height = ""; } if (attente) enAttente("Réponse en relecture"); else S.fil.reponses = [...S.fil.reponses.filter((r) => r.id !== reponse.id), reponse]; vibrer(); }
    catch (e) { if (e.regle === "detresse") aider(e); else if (!souci(e)) ouvrir("refus", () => feuille("Ta réponse", refus(e), { pied: bouton("Modifier mon message", "fermer") })); } W.envoi = false; rendre();
  },
  "com-merci": async (d) => { if (!besoin()) return; const x = d.t === "sujet" ? S.fil.sujet : S.fil.reponses.find((r) => r.id === d.v); try { const r = await salon.merci(d.t, d.v); Object.assign(x, r); vibrer(8); } catch (e) { dire(e.message, { ton: "non" }); } rendre(); },
  "com-plus": (d) => ouvrir("options", () => {
    const moi = d.u && d.u === E.salon.compte?.id, q = { sujet: "ce message", reponse: "ce message", groupe: "ce groupe", compte: "ce profil" }[d.t];
    if (moi) return feuille("Options", bouton("Supprimer mon message", "com-effacer", { cl: "creux rouge", icone: "trash-2", d: { t: d.t, v: d.v } }));
    return feuille("Options", `<h3>Signaler ${q} au modérateur</h3><div class="liste-liens">${["Insulte ou haine", "Arnaque ou publicité", "Donnée personnelle", "Autre problème"].map((r) => bouton(r, "com-signaler", { cl: "creux", icone: "flag", d: { t: d.t, v: d.v, r } })).join("")}</div>${["sujet", "reponse"].includes(d.t) && d.u !== "equipe-moncap" ? `<h3>À propos de ${h(d.p)}</h3><div class="liste-liens">${bouton("Bloquer ce membre", "com-bloquer", { cl: "creux", icone: "eye-off", d: { v: d.u, p: d.p } })}${bouton("Signaler son profil", "com-signaler", { cl: "creux", icone: "flag", d: { t: "compte", v: d.u, r: "Profil signalé" } })}</div>` : ""}`);
  }),
  "com-bloquer": (d) => { fermer("options"); const r = photo(); maj(() => { E.salon.bloques = [...(E.salon.bloques || []).filter((b) => b.id !== d.v), { id: d.v, pseudo: d.p }]; }); if (nav.p.s && S.fil?.sujet.auteur.id === d.v) retour(); dire(`${d.p} est bloqué : tu ne verras plus ses messages`, { annuler: r }); },
  "com-debloquer": (d) => maj(() => { E.salon.bloques = E.salon.bloques.filter((b) => b.id !== d.v); }),
  "com-effacer": (d) => { fermer("options"); const n = d.t === "sujet" ? S.fil?.reponses.length : 0;
    confirmer(d.t === "groupe" ? { titre: "Supprimer ton groupe ?", texte: "Le groupe et les sujets que tu y as ouverts seront effacés, sans retour possible." } : { titre: d.t === "sujet" ? "Supprimer ce sujet ?" : "Supprimer cette réponse ?", texte: n ? `${n > 1 ? `Les ${n} réponses` : "La réponse"} en dessous ${n > 1 ? "partiront" : "partira"} aussi, sans retour possible.` : "Elle disparaîtra pour tout le monde, sans retour possible.".replace(/^Elle/, d.t === "sujet" ? "Il" : "Elle") }, async () => {
      try { await salon.effacer(d.t, d.v); S.dernier = 0; if (d.t === "groupe") S.groupes = null; if (d.t === "reponse") S.fil.reponses = S.fil.reponses.filter((r) => r.id !== d.v); else retour(); dire(d.t === "groupe" ? "Groupe supprimé" : d.t === "sujet" ? "Sujet supprimé" : "Réponse supprimée"); } catch (e) { dire(e.message, { ton: "non" }); } rendre();
    }); },
  "com-signaler": async (d) => { fermer("options"); if (!besoin()) return; try { await salon.signaler({ type: d.t, id: d.v, raison: d.r }); dire("Merci, c’est signalé"); } catch (e) { dire(e.message, { ton: "non" }); } },
  "com-suite": async (d) => { try { const r = await salon.sujets(d.g, S.suite); S.sujets.push(...r.sujets); S.suite = r.suite; } catch (e) { dire(e.message, { ton: "non" }); } rendre(); },
});

