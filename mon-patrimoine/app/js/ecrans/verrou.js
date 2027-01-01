import { E, neuf, relire } from "../etat.js";
import * as Code from "../services/verrou.js";
import * as Empreinte from "../services/empreinte.js";
import * as Dictee from "../services/dictee.js";
import { enLigne } from "../services/api.js";
import { CONFIG } from "../config.js";
import { lireFichier } from "../services/fichiers.js";
import { juger } from "../services/motdepasse.js";
import { h, ico, agir, bouton, rendre, dire, vibrer, poser, secouer } from "../ui.js";
import { remettre, repartir } from "./plus.js";
import { selon } from "../sans-ia.js";
const MOTS = () => [...S.mots, E.prenom, ...E.personnes.map((p) => p.nom)].filter((x) => typeof x === "string" && x.length > 2);
// L'écran posé par-dessus l'appli quand elle est verrouillée. Première étape : code, mot de passe ou empreinte. Deuxième, si elle est activée : le code à 6 chiffres.
// Les réglages sont dans connexion.js, qui reprend les briques ci-dessous.

/* --- briques partagées --- */
export const duree = (ms) => { const s = Math.ceil(ms / 1000); return s < 60 ? `${s} s` : `${Math.ceil(s / 60)} min`; };
const mot = (t) => `<p class="v-mot" aria-live="assertive">${h(t)}</p>`;
export const pave = (code, message, a = "verrou") => `<div class="v-points" role="img" aria-label="${code.length} chiffre${code.length > 1 ? "s" : ""} sur 4">${[0, 1, 2, 3].map((i) => `<i class="${i < code.length ? "on" : ""}"></i>`).join("")}</div>${mot(message)}
  <div class="v-pave">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0].map((n) => (n === "" ? "<span></span>" : `<button data-a="${a}-chiffre" data-v="${n}">${n}</button>`)).join("")}<button data-a="${a}-gomme" aria-label="Effacer le dernier chiffre">${ico("arrow-left", 24)}</button></div>`;
/** Un champ de mot de passe : on peut l'afficher, le coller, ou laisser le gestionnaire du téléphone le remplir. */
export const champSecret = (i, valeur, { nom = "Ton mot de passe", auto = "current-password", voir = false, a = "verrou", focus = false } = {}) => `<span class="c-secret"><input class="saisie" type="${voir ? "text" : "password"}" name="${i}" value="${h(valeur)}" aria-label="${nom}" placeholder="${nom}" maxlength="300" autocomplete="${auto}" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" data-i="${i}"${focus ? " data-focus" : ""}><button type="button" class="rond nu" data-a="${a}-voir" aria-label="${voir ? "Masquer" : "Afficher"} ce que je tape" aria-pressed="${voir}">${ico(voir ? "eye-off" : "eye", 22)}</button></span>`;
// Les gestionnaires de mots de passe rangent mieux avec un nom de compte. Il n'y en a pas : ce champ caché dit juste « Mon Cap ».
export const nomCache = `<input class="c-nom" type="text" name="username" autocomplete="username" value="Mon Cap" readonly tabindex="-1" aria-hidden="true">`;
export const champSix = (i, valeur, { focus = false } = {}) => `<input class="saisie c-six" name="${i}" value="${h(valeur)}" inputmode="numeric" autocomplete="one-time-code" maxlength="7" aria-label="Code à 6 chiffres" placeholder="000 000" enterkeyhint="go" data-i="${i}"${focus ? " data-focus" : ""}>`;
export const champCode = (i, valeur, { focus = false } = {}) => `<input class="saisie c-code" name="${i}" value="${h(valeur)}" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="24" aria-label="Code de secours" placeholder="ABCD-EFGH-JKMN" enterkeyhint="go" data-i="${i}"${focus ? " data-focus" : ""}>`;
export const forceVue = (mdp, mots) => { const j = juger(mdp, mots); return `<div class="c-force n${mdp ? j.niveau : ""}"><span aria-hidden="true"><i></i><i></i><i></i></span><small aria-live="polite">${mdp ? j.mot : "8 caractères au moins. Une petite phrase, c’est solide et facile à retenir."}</small></div>`; };
/** Ce qui s'affiche après un essai raté. */
export const rate = (r, quoi) => (r.attente ? `Trop d’essais. Réessaie dans ${duree(r.attente)}.` : r.deja ? "Ce code a déjà servi. Attends le suivant, il arrive dans moins de 30 secondes." : `${quoi} Encore ${r.reste} essai${r.reste > 1 ? "s" : ""}.`);

/* --- l'écran --- */
const vide = () => ({ panneau: "cle", code: "", premier: "", texte: "", voir: false, mot: "", info: "", calcul: false, refaire: false, deux: false, passe: 0, pour: "cle", doigtVu: 0, doigt: false, activer: false, sauvegarde: null, mots: [] });
const S = vide(); let libre = !Code.actif(), parti = null, montre = 0, releve = null;
const zone = () => document.getElementById("verrou"), mdp = () => Code.genre() === "mdp", aller = (panneau, x = {}) => { Object.assign(S, { panneau, code: "", premier: "", texte: "", voir: false, mot: "", calcul: false }, x); peindre(); compter(); foyer(); };
const logo = `<img src="img/logo.svg" alt="" width="64" height="64">`, revenir = (v, t = "Revenir") => `<button class="lien" data-a="verrou-panneau" data-v="${v}">${t}</button>`;
const valider = (t) => `<button type="submit" class="btn plein large"${S.calcul ? ' aria-disabled="true"' : ""}><span>${S.calcul ? "Un instant…" : t}</span></button>`;
// Pas encore activée, mais le téléphone sait faire : on la propose ici aussi. Il faut d'abord le code ou le mot de passe.
const aActiver = () => !Code.empreintePosee() && Empreinte.etat() === "pret";
const doigt = () => (Code.empreinte() && Empreinte.etat() !== "absent" ? bouton("Ouvrir avec mon empreinte", "verrou-doigt", { cl: "creux", icone: "fingerprint" }) : !aActiver() ? "" : S.activer ? `<p class="doux v-doigt" role="status">${ico("fingerprint", 30)}<span>Entre ${mdp() ? "ton mot de passe" : "ton code"} une fois, puis pose ton doigt.</span></p>` : bouton("Activer mon empreinte", "verrou-activer", { cl: "creux", icone: "fingerprint" }));
const PANNEAUX = {
  cle: () => (mdp()
    ? `${logo}<h1>Entre ton mot de passe</h1><form class="v-form" data-s="verrou-valider" novalidate>${nomCache}${champSecret("verrou-texte", S.texte, { voir: S.voir, focus: !Code.empreinte() })}${mot(S.mot)}${valider("Ouvrir")}</form>${doigt()}${S.info ? `<p class="doux">${S.info}</p>` : ""}${revenir("oubli", "Mot de passe oublié ?")}`
    : `${logo}<h1>Entre ton code</h1>${pave(S.code, S.mot)}${doigt()}${revenir("oubli", "Code oublié ?")}`),
  double: () => `${logo}<h1>Ton code à 6 chiffres</h1><p class="doux">Ouvre ton appli d’authentification et recopie le code de Mon Cap.</p><form class="v-form" data-s="verrou-valider" novalidate>${champSix("verrou-texte", S.texte, { focus: true })}${mot(S.mot)}${valider("Continuer")}</form>${revenir("oubli-double", "Je n’ai plus ce code")}`,
  oubli: () => { const n = Code.codesRestants(), d = S.pour === "double", c = mdp(); return `${logo}<h1>${d ? "Plus de code à 6 chiffres ?" : c ? "Mot de passe oublié ?" : "Code oublié ?"}</h1><p class="doux">${d ? "Il est dans ton appli d’authentification, sous le nom Mon Cap. Vérifie aussi que l’heure de ton appareil est réglée toute seule." : c ? "Ça arrive. Personne ne le connaît, même pas nous, et sans lui tes chiffres restent chiffrés." : "Ça arrive. Personne ne connaît ton code, même pas nous."} Voici ce qui est possible.</p>${S.mot ? mot(S.mot) : ""}${n ? bouton("Utiliser un code de secours", "verrou-panneau", { icone: "key-round", d: { v: "secours" } }) : ""}${bouton("Restaurer une sauvegarde", "verrou-fichier", { cl: n ? "creux" : "plein", icone: "upload" })}${bouton("Effacer et repartir de zéro", "verrou-panneau", { cl: "creux", icone: "trash-2", d: { v: "effacer" } })}${n ? "" : `<p class="doux">Tu n’as pas de code de secours.</p>`}${revenir(S.pour)}`; },
  secours: () => `${logo}<h1>Un code de secours</h1><p class="doux">Un des codes que tu as gardés en réglant Mon Cap. Il ne servira qu’une fois.</p><form class="v-form" data-s="verrou-valider" novalidate>${champCode("verrou-texte", S.texte, { focus: true })}${mot(S.mot)}${valider("Continuer")}</form>${revenir("oubli")}`,
  refaire: () => (mdp()
    ? `${logo}<h1>Choisis un nouveau mot de passe</h1><form class="v-form" data-s="verrou-valider" novalidate>${nomCache}${champSecret("verrou-texte", S.texte, { nom: "Nouveau mot de passe", auto: "new-password", voir: S.voir, focus: true })}${forceVue(S.texte, MOTS())}${champSecret("verrou-encore", S.premier, { nom: "Encore une fois", auto: "new-password", voir: S.voir })}${mot(S.mot)}${valider("Enregistrer et ouvrir")}</form>`
    : `${logo}<h1>${S.premier ? "Encore une fois" : "Choisis un nouveau code"}</h1>${pave(S.code, S.mot)}`),
  effacer: () => `${logo}<h1>Tout effacer ?</h1><p class="doux">Tes mois, ton budget, tes ${selon("conversations avec Pépite", "anciennes conversations")} et tes réglages seront supprimés de cet appareil. C’est définitif.${enLigne() ? " Un profil en ligne reste chez nous : écris-nous si tu veux le supprimer." : ""}</p>${bouton("Oui, tout effacer", "verrou-effacer", { cl: "danger", icone: "trash-2" })}${bouton("Non, revenir", "verrou-panneau", { cl: "creux", d: { v: "oubli" } })}`,
  restaurer: () => `${logo}<h1>Restaurer cette sauvegarde ?</h1><p class="doux">Elle contient ${Object.keys(S.sauvegarde.mois).length} mois. Elle remplace tout ce qui est sur le site, efface tes ${selon("conversations avec Pépite", "anciennes conversations")}${enLigne() ? ", détache ton profil en ligne" : ""} et retire ${mdp() ? "le mot de passe" : "le code"}.</p>${bouton("Restaurer", "verrou-restaurer", { icone: "upload" })}${bouton("Non, revenir", "verrou-panneau", { cl: "creux", d: { v: "oubli" } })}`,
  abime: () => `${logo}<h1>Tes chiffres ne se relisent pas</h1><p class="doux">Ton mot de passe est bon, mais ce qui est écrit sur cet appareil est abîmé. Rien n’a été effacé. Restaure une sauvegarde, ou écris-nous.</p>${S.mot ? mot(S.mot) : ""}${bouton("Restaurer une sauvegarde", "verrou-fichier", { icone: "upload" })}<a class="btn creux large" href="mailto:${CONFIG.mail}">${ico("mail", 20)}<span>Nous écrire</span></a>${bouton("Effacer et repartir de zéro", "verrou-panneau", { cl: "creux", icone: "trash-2", d: { v: "effacer" } })}`,
};
// « data-verrou » rend l'appli dessous invisible (app.css) : ni lue, ni touchée, ni atteinte au clavier.
const dessous = (oui) => document.documentElement.toggleAttribute("data-verrou", oui);
const peindre = () => { if (zone()) poser(zone(), PANNEAUX[S.panneau]()); };
const foyer = () => (zone()?.querySelector("[data-focus]") || zone())?.focus({ preventScroll: true });
function montrer() {
  if (zone()) return; document.activeElement?.blur?.(); Object.assign(S, vide(), { info: Code.empreintePosee() && !Code.empreinte() ? "On te le redemande toutes les deux semaines, pour que tu ne l’oublies pas." : "" });
  const z = Object.assign(document.createElement("div"), { id: "verrou" }); z.setAttribute("role", "dialog"); z.setAttribute("aria-modal", "true"); z.setAttribute("aria-label", "Mon Cap est verrouillé"); z.tabIndex = -1;
  document.body.append(z); dessous(true); peindre(); foyer(); releve = Code.relever().then(compter); Empreinte.regarder().then(() => { peindre(); presenter(true); });
}
function liberer() { libre = true; clearInterval(montre); zone()?.remove(); dessous(false); Object.assign(S, vide()); rendre(); }
// Le compte à rebours, tant qu'il faut attendre. Chaque étape a le sien.
const file = () => ({ cle: "", double: "2", secours: "3" })[S.panneau];
function compter() {
  clearInterval(montre); const q = file(); if (q === undefined || !Code.attente(Date.now(), q)) return;
  const dit = () => { const a = Code.attente(Date.now(), q); if (file() !== q) return clearInterval(montre); S.mot = a ? `Trop d’essais. Réessaie dans ${duree(a)}.` : ""; if (!a) clearInterval(montre); peindre(); }; dit(); montre = setInterval(dit, 1000);
}

/** Vrai quand l'appli peut s'afficher. Sinon l'écran du verrou est posé. */
export const ouvert = () => { if (!Code.actif() || libre) return true; montrer(); return false; };
/** Redemande le code ou le mot de passe tout de suite, s'il y en a un. */
export const verrouiller = () => { if (!Code.actif()) return; libre = false; montrer(); };

/* --- passer les étapes --- */
const non = (r, phrase) => { vibrer([30, 40, 30]); Object.assign(S, { code: "", mot: rate(r, phrase), calcul: false }); if (S.panneau !== "cle") { S.texte = ""; const c = zone()?.querySelector("input"); if (c) c.value = ""; } peindre(); secouer(zone()?.querySelector(".v-points, .saisie")); compter(); };
async function suite() {
  if (Code.doubleDu() && !S.deux) return aller("double", { passe: Date.now(), pour: "double" });
  if (S.refaire) return aller("refaire", { passe: Date.now(), mots: await Code.prenoms() });
  const r = S.activer && aActiver() ? await Code.poserEmpreinte() : null; if ((await Code.entrer()) === "abime") return aller("abime"); liberer();
  if (r) dire(r.ok ? "Empreinte activée. La prochaine fois, pose juste ton doigt." : r.raison === "bloquee" ? "Trop d’essais avec l’empreinte. Tu pourras l’activer plus tard, dans Plus." : "L’empreinte n’est pas activée. Tu peux réessayer quand tu veux.", r.ok ? {} : { ton: "non" });
}
/** Un seul calcul à la fois : le bouton attend, et l'essai suivant aussi. */
async function calculer(f) { if (S.calcul) return; S.calcul = true; S.mot = ""; peindre(); await new Promise((ok) => setTimeout(ok, 30)); await releve; try { await f(); } finally { if (S.calcul) { S.calcul = false; peindre(); } } }
async function essayer() {
  const { panneau: p, texte: t, code } = S;
  if (p === "cle") { const r = await Code.verifier(mdp() ? t : code, Date.now(), { outils: S.activer }); return r.ok ? suite() : non(r, mdp() ? "Ce n’est pas ce mot de passe." : "Ce n’est pas ce code."); }
  if (p === "double") { const r = await Code.verifierDouble(t); if (!r.ok) return non(r, "Ce n’est pas ce code."); S.deux = true; return suite(); }
  if (p === "secours") { const r = await Code.utiliserCode(t, S.pour); if (!r.ok) return non(r, "Ce code n’est pas dans ta liste."); if (S.pour === "cle") S.refaire = true; else S.deux = true; return suite(); }
}
async function refaire() {
  if (!mdp()) {
    if (!S.premier) return Object.assign(S, { premier: S.code, code: "" }); if (S.code !== S.premier) { vibrer([30, 40, 30]); return Object.assign(S, { premier: "", code: "", mot: "Les deux codes sont différents. On recommence." }); }
    if (!(await Code.poser(S.code))) return Object.assign(S, { premier: "", code: "", mot: "Le code n’a pas pu être enregistré ici." });
  } else {
    const j = juger(S.texte, MOTS()); if (!j.ok) return Object.assign(S, { mot: j.mot + "." }); if (S.texte !== S.premier) return Object.assign(S, { mot: "Les deux mots de passe sont différents." });
    if ((await Code.poserMotDePasse(S.texte, MOTS())) !== "ok") return Object.assign(S, { mot: "Il n’a pas pu être enregistré : la mémoire du téléphone est peut-être pleine." });
  }
  const n = Code.codesRestants(), quoi = mdp() ? "Nouveau mot de passe enregistré" : "Nouveau code enregistré"; S.refaire = false; await suite(); if (libre) dire(`${quoi}. Il te reste ${n} code${n > 1 ? "s" : ""} de secours.`);
}
async function taper(n) {
  if (S.calcul || !["cle", "refaire"].includes(S.panneau) || mdp() || S.code.length > 3 || (S.panneau === "cle" && Code.attente())) return;
  vibrer(6); S.code += n; S.mot = ""; peindre(); if (S.code.length === 4) await calculer(S.panneau === "cle" ? essayer : refaire);
}
const gommer = () => { if (!S.calcul) { S.code = S.code.slice(0, -1); peindre(); } };
/** L'empreinte : proposée toute seule à l'arrivée, puis par son bouton. */
async function presenter(seule) {
  if (seule && Date.now() - S.doigtVu < 1500) return; // la fenêtre d'Android vient de se fermer : on ne la rouvre pas en boucle
  if (S.doigt || S.calcul || S.panneau !== "cle" || !zone() || document.hidden || !Code.empreinte() || Empreinte.etat() !== "pret") return;
  S.doigt = true; const r = await Code.verifierEmpreinte(); S.doigt = false; S.doigtVu = Date.now(); if (!zone() || S.calcul || S.panneau !== "cle") return; // entre-temps, la personne a tapé : jamais bloquée par l'empreinte
  if (r.ok) return suite();
  if (r.raison !== "annule") S.mot = r.raison === "changee" ? "Les empreintes de cet appareil ont changé. Par sécurité, l’ouverture par empreinte est coupée." : r.raison === "bloquee" ? "Trop d’essais avec l’empreinte." : ""; peindre(); foyer();
}

agir({
  "verrou-chiffre": (d) => taper(d.v), "verrou-gomme": gommer, "verrou-doigt": () => presenter(), "verrou-activer": () => { if (S.calcul) return; vibrer(6); S.activer = true; S.mot = ""; peindre(); foyer(); },
  "verrou-texte": (d, el) => { S.texte = el.value; if (S.panneau === "refaire") { S.mot = ""; peindre(); } else if (S.panneau === "double" && !S.calcul && S.texte.replace(/\D/g, "").length === 6 && !Code.attente(Date.now(), "2")) calculer(essayer); },
  "verrou-encore": (d, el) => { S.premier = el.value; }, "verrou-voir": () => { S.voir = !S.voir; peindre(); },
  "verrou-valider": () => { if (S.panneau === "refaire") return calculer(refaire); if (!S.texte || Code.attente(Date.now(), file())) return; calculer(essayer); },
  "verrou-panneau": (d) => { if (S.calcul) return; const v = d.v === "oubli-double" ? "oubli" : d.v; aller(v); },
  "verrou-fichier": () => { const i = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json" }); i.onchange = async () => { const f = i.files?.[0]; if (!f) return; try { S.sauvegarde = relire(await lireFichier(f)); S.panneau = "restaurer"; S.mot = ""; } catch { S.mot = "Ce fichier n’est pas une sauvegarde Mon Cap."; } peindre(); }; i.click(); },
  // Qui passe par ici n'a pas prouvé qui il est : rien de l'ancien propriétaire ne doit rester lisible, ni ses conversations, ni son profil du salon.
  "verrou-restaurer": () => { const x = S.sauvegarde; if (!x) return; Code.effacer(); E.salon = neuf().salon; liberer(); remettre(x); },
  "verrou-effacer": () => { Code.effacer(); liberer(); repartir(); },
});

if (globalThis.document?.body) {
  if (Code.actif()) { montrer(); Empreinte.voiler(true); }
  // En partant : verrou immédiat si c'est le choix de la personne. Au retour : selon le temps passé, mesuré par deux horloges, car celle du téléphone se règle à la main.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { parti = { t: Date.now(), p: performance.now(), dicte: Dictee.enCours() }; if (Code.delai() === 0 && !parti.dicte) verrouiller(); return; }
    const d = parti ? Math.max(Date.now() - parti.t, performance.now() - parti.p) : 0, recule = parti && Date.now() < parti.t, delai = Math.max(Code.delai(), parti?.dicte ? 60 : 0) * 1000; parti = null; // la fenêtre d'écoute passe devant l'appli : une minute pour dicter
    if (zone()) { if (S.passe && Date.now() - S.passe > 3e5) aller("cle", { pour: "cle", passe: 0, refaire: false, deux: false }); presenter(true); } else if (recule || d > delai) verrouiller();
  });
  // Clavier physique : les chiffres et la touche d'effacement. L'appli dessous ne reçoit rien.
  addEventListener("keydown", (ev) => {
    if (!zone()) return; ev.stopPropagation(); if (ev.target.tagName === "INPUT") return;
    if (/^\d$/.test(ev.key) && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); taper(ev.key); } else if (ev.key === "Backspace") { ev.preventDefault(); gommer(); }
  }, true);
}
