import { E, enregistrer, auj } from "../etat.js";
import * as Code from "../services/verrou.js";
import * as Empreinte from "../services/empreinte.js";
import * as Totp from "../services/totp.js";
import { qr } from "../services/qr.js";
import { juger } from "../services/motdepasse.js";
import { natif } from "../services/natif.js";
import { enregistrer as fichier, copier } from "../services/fichiers.js";
import { h, ico, agir, bouton, ouvrir, fermer, feuille, rendre, dire, vibrer, secouer, inter, segments, pastille, nav } from "../ui.js";
import { pave, champSecret, champSix, nomCache, forceVue, rate, duree, verrouiller } from "./verrou.js";
// « Protéger mon appli » : mot de passe ou code, empreinte, double authentification, codes de secours. Tout est facultatif et reste sur le téléphone.
// La page (proteger), la ligne de Plus (ligneProteger) et l'étape à proposer dans la visite d'accueil (accueilProteger).

const JOURS = [[0, "Chaque fois"], [1, "1 jour"], [7, "7 jours"], [30, "30 jours"]], DELAIS = [[0, "Tout de suite"], [60, "1 min"], [300, "5 min"]];
const estMdp = () => Code.genre() === "mdp", leSien = () => (estMdp() ? "ton mot de passe" : "ton code");
const MOTS = () => [E.prenom, ...E.personnes.map((p) => p.nom)].filter((x) => typeof x === "string" && x.length > 2);

/* --- la ligne de Plus --- */
export const ligneProteger = (rang) => rang(Code.actif() ? "shield-check" : "shield", 3, "Protéger mon appli", Code.actif() ? [estMdp() ? "Mot de passe" : "Code à 4 chiffres", Code.empreintePosee() && "empreinte", Code.double() && "double code"].filter(Boolean).join(", ") : "Mot de passe, empreinte, double code", "aller", 'data-v="proteger"');

/* --- la page --- */
let vuEmpreinte = false;
const OUBLI = () => `<details class="carte cx-plus"><summary>Et si j’oublie ${estMdp() || !Code.actif() ? "mon mot de passe" : "mon code"} ?${ico("chevron-down", 18)}</summary><p>Personne ne le connaît, même pas nous : nous ne pourrons pas te le redonner. Il te restera trois solutions.</p><ul><li>Un <b>code de secours</b>, si tu les as gardés : tu retrouves tout.</li><li>Une <b>sauvegarde</b> : tu retrouves ce qu’elle contient.</li><li>Sinon, <b>tout effacer</b> et repartir de zéro.</li></ul></details>`;
const choixVue = () => `<div class="cartes-choix"><button class="carte-choix t3" data-a="cx-mdp">${pastille("key-round", 3, 52)}<span class="cc-t"><b>Un mot de passe</b><span>Tes chiffres sont aussi chiffrés sur ce téléphone.</span></span><em class="prix">Conseillé</em></button><button class="carte-choix t1" data-a="cx-code">${pastille("lock", 1, 52)}<span class="cc-t"><b>Un code à 4 chiffres</b><span>Rapide. Il protège des regards, pas d’un voleur équipé.</span></span></button></div>`;
const rang = (icone, teinte, titre, sous, a) => `<button class="rang" data-a="${a}">${pastille(icone, teinte, 40)}<span><b>${titre}</b><small>${sous}</small></span>${ico("chevron-right", 18)}</button>`;
function empreinteVue() {
  const e = Empreinte.etat(); if (!natif()) return `<p class="aide">${ico("fingerprint", 16)} Empreinte ou visage : disponible dans l’appli Android.</p>`;
  return e === "pret" ? inter("cx-empreinte", Code.empreintePosee(), "Ouvrir avec mon empreinte", { aide: `Ou ton visage, si ton téléphone le permet. ${estMdp() ? "Ton mot de passe" : "Ton code"} marche toujours.` }) : e === "aucune" ? `<p class="aide">${ico("fingerprint", 16)} Pour ouvrir avec ton empreinte, ajoute-la d’abord dans les réglages de ton téléphone.</p>` : "";
}
export function proteger() {
  if (!vuEmpreinte) { vuEmpreinte = true; Empreinte.regarder().then(rendre); }
  const tete = (p) => `<section class="page-cx"><h1>Protéger mon appli</h1><p class="doux">${p}</p>`;
  if (!Code.possible()) return `${tete("Ce navigateur ne permet pas de poser un mot de passe. C’est possible dans l’appli Android.")}</section>`;
  if (!Code.actif()) return `${tete("Choisis ce qu’il faudra taper pour ouvrir Mon Cap. C’est facultatif, et tu peux changer d’avis.")}${choixVue()}<p class="aide">${ico("info", 16)} Tu pourras ensuite ajouter ton empreinte et une double authentification.</p>${OUBLI()}</section>`;
  const d = Code.double(), n = Code.codesRestants(), m = estMdp();
  return `${tete("Tout se passe sur ce téléphone. Mon Cap n’a pas de compte en ligne.")}
  <div class="carte constat ok">${ico("shield-check", 22)}<div><b>${m ? "Protégé par ton mot de passe" : "Protégé par ton code"}</b><p>${m ? "Tes chiffres et tes conversations avec Pépite sont chiffrés ici. Tes sauvegardes, elles, ne le sont pas : range-les en lieu sûr." : "Il protège des regards. Pour que tes chiffres soient aussi chiffrés, passe à un mot de passe."}</p></div></div>
  ${d && !n ? `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>Tu n’as pas de code de secours</b><p>Si tu perds ton appli d’authentification, tu ne pourras plus entrer.</p></div></div>` : ""}
  <div class="carte rangs">${m ? "" : rang("key-round", 3, "Passer à un mot de passe", "Conseillé : tes chiffres seront chiffrés", "cx-vers-mdp")}${rang(m ? "key-round" : "lock", 1, m ? "Changer mon mot de passe" : "Changer mon code", "On te demande d’abord l’actuel", "cx-changer")}${rang("scroll-text", 4, "Mes codes de secours", n ? `Il t’en reste ${n}. Tu peux en faire de nouveaux` : `Aucun. Ils ouvrent l’appli si tu oublies ${leSien()}`, "cx-codes")}</div>
  <div class="carte reglages">${empreinteVue()}${inter("cx-double", !!d, "Double authentification", { aide: d ? "Un code à 6 chiffres est demandé en plus" : `Un code à 6 chiffres, en plus de ${leSien()}` })}${d ? `<div class="champ"><span class="et">Demander le code à 6 chiffres</span>${segments("cx-tous", JOURS, d.tous, { nom: "Demander le code à 6 chiffres" })}</div>` : ""}</div>
  <div class="carte reglages"><div class="champ"><span class="et">Quand je quitte l’appli, la verrouiller</span>${segments("cx-delai", DELAIS, Code.delai(), { nom: "Verrouiller après" })}<small>À chaque ouverture, ${leSien()} est toujours demandé${Code.empreintePosee() ? ", ou ton empreinte" : ""}.</small></div></div>
  ${bouton("Verrouiller maintenant", "cx-verrouiller", { icone: "lock" })}${bouton("Retirer la protection", "cx-retirer", { cl: "creux", icone: "lock-open" })}${OUBLI()}</section>`;
}

/* --- l'étape proposée à la fin de la visite. « suite » est appelée quand c'est réglé, ou remis à plus tard. --- */
let finVisite = null;
/** Faut-il proposer l'étape ? Non si le navigateur ne le permet pas, ou si c'est déjà fait. */
export const accueilUtile = () => Code.possible() && !Code.actif();
export function accueilProteger(suite) {
  finVisite = suite; return `<section class="intro cx-accueil" data-k="intro-proteger"><div class="i-haut"><div class="scene-coffre"><span class="tel">${ico("smartphone", 120)}</span><span class="verrou">${ico("key-round", 40)}</span></div></div><div class="i-bas"><h1>Tu veux protéger l’entrée ?</h1><div class="i-texte">Si quelqu’un prend ton téléphone, il ne verra pas tes chiffres. C’est facultatif, et tu pourras le faire plus tard dans Plus.</div>${bouton("Choisir un mot de passe", "cx-mdp", { icone: "key-round" })}${bouton("Un code à 4 chiffres", "cx-code", { cl: "creux", icone: "lock" })}<button class="lien" data-a="cx-plus-tard">Plus tard</button></div></section>`;
}

/* --- les gestes, en une feuille à plusieurs étapes --- */
const vide = () => ({ vue: "", code: "", premier: "", mdp: "", mdp2: "", voir: false, texte: "", mot: "", calcul: false, codes: null, gardes: false, secret: null, compteur: null, outils: false, suite: null, titre: "", neuf: false, adieu: "" });
const F = vide(); let derniere = "", montre = 0;
const la = () => nav.feuilles.some((f) => f.cle === "cx" && !f.sort);
const valider = (t) => `<button type="submit" class="btn plein large"${F.calcul ? ' aria-disabled="true"' : ""}><span>${F.calcul ? "Un instant…" : t}</span></button>`;
const mot = () => `<p class="v-mot" aria-live="assertive">${h(F.mot)}</p>`, forme = (corps, t) => `<form class="v-form" data-s="cx-valider" novalidate>${corps}${mot()}${valider(t)}</form>`;
const VUES = {
  prouver: () => feuille(F.titre, estMdp() ? `<p class="doux">D’abord, ton mot de passe actuel.</p>${forme(nomCache + champSecret("cx-texte", F.texte, { voir: F.voir, a: "cx", focus: true }), "Continuer")}` : `<div class="v-code"><p class="doux">D’abord, ton code actuel.</p>${pave(F.code, F.mot, "cx")}</div>`),
  prouver2: () => feuille(F.titre, `<p class="doux">Le code à 6 chiffres de ton appli d’authentification, ou un code de secours.</p>${forme(`<input class="saisie c-code" name="cx-texte" value="${h(F.texte)}" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="24" aria-label="Code à 6 chiffres ou code de secours" enterkeyhint="go" data-i="cx-texte" data-focus>`, "Continuer")}`),
  mdp: () => feuille(estMdp() ? "Ton nouveau mot de passe" : "Choisis un mot de passe", `<p class="doux">Il te sera demandé pour ouvrir Mon Cap. Range-le dans ton gestionnaire de mots de passe si tu en as un.</p>${forme(`${nomCache}${champSecret("cx-mdp1", F.mdp, { nom: "Mot de passe", auto: "new-password", voir: F.voir, a: "cx", focus: true })}${forceVue(F.mdp, MOTS())}${champSecret("cx-mdp2", F.mdp2, { nom: "Encore une fois", auto: "new-password", voir: F.voir, a: "cx" })}`, "Enregistrer")}<p class="aide">${ico("info", 16)} Si tu l’oublies, nous ne pourrons pas te le redonner. Juste après, on te donne des codes de secours.</p>`),
  code: () => feuille(F.premier ? "Encore une fois" : "Choisis un code", `<div class="v-code"><p class="doux">${F.premier ? "Retape le même code." : "4 chiffres, demandés à l’ouverture. C’est une protection contre les regards, pas un coffre-fort."}</p>${pave(F.code, F.mot, "cx")}</div>`),
  codes: () => feuille("Tes codes de secours", `<p class="doux">Chaque code sert une seule fois, si tu oublies ${leSien()}${Code.double() || F.secret ? " ou si tu perds ton appli d’authentification" : ""}. <b>Ils ne s’afficheront plus.</b> Garde-les ailleurs que sur ce téléphone.</p><ol class="cx-codes">${F.codes.map((c) => `<li>${c}</li>`).join("")}</ol><div class="duo">${bouton("Enregistrer", "cx-codes-fichier", { cl: "creux", icone: "download" })}${bouton("Copier", "cx-codes-copier", { cl: "creux", icone: "copy" })}</div>${mot()}`, { pied: bouton(F.calcul ? "Un instant…" : "C’est fait, je les ai gardés", "cx-codes-ok", { off: F.calcul }) }),
  empreinte: () => feuille("Ouvrir avec ton empreinte ?", `<div class="cx-doigt">${ico("fingerprint", 72)}</div><p class="doux">Plus rapide que ${leSien()}, qui marchera toujours. Si quelqu’un ajoute une empreinte à ce téléphone, celle-ci est coupée.</p>${mot()}`, { pied: bouton("Oui, l’activer", "cx-empreinte-oui", { icone: "fingerprint", off: F.calcul }) + bouton("Plus tard", "fermer", { cl: "creux" }) }),
  double: () => feuille("Double authentification", `<p class="doux">En plus de ${leSien()}, un code qui change toutes les 30 secondes. Mon Cap n’a pas de compte en ligne : ce code protège l’ouverture de l’appli sur ce téléphone. C’est plus sûr si ton appli d’authentification est sur un autre appareil.</p>
    <h3>1. Ajoute Mon Cap</h3><p class="doux">Dans une appli d’authentification, par exemple Google Authenticator.</p><a class="btn creux large" href="${h(Totp.adresse(F.secret))}">${ico("external-link", 20)}<span>Ouvrir mon appli d’authentification</span></a><p class="aide">${ico("info", 16)} Rien ne s’ouvre ? Installe d’abord une de ces applis sur ce téléphone.</p><p class="doux">Si elle est sur un autre appareil, scanne ce dessin avec elle :</p>${qr(Totp.adresse(F.secret), "QR code à scanner avec ton appli d’authentification")}
    <button class="adresse cx-cle" data-a="cx-cle" aria-label="Copier la clé">${ico("copy", 20)}<span><small>Ou recopie cette clé</small><b>${Totp.parQuatre(F.secret)}</b></span></button>
    <h3>2. Tape le code qu’elle affiche</h3>${forme(champSix("cx-texte", F.texte), "Activer")}`),
  retirer: () => feuille("Retirer la protection ?", `<p class="doux">Mon Cap s’ouvrira sans rien demander.${estMdp() ? " Tes chiffres seront de nouveau lisibles sur ce téléphone." : ""}${(() => { const L = [Code.empreintePosee() && "l’ouverture par empreinte", Code.double() && "la double authentification", Code.codesRestants() && "tes codes de secours"].filter(Boolean); return L.length ? ` Tu perds aussi ${L.join(", ").replace(/, ([^,]*)$/, " et $1")}.` : ""; })()}</p>${mot()}`, { pied: bouton("Oui, retirer", "cx-retirer-oui", { cl: "danger" }) + bouton("Non, garder", "fermer", { cl: "creux" }) }),
};
const corps = () => (VUES[F.vue] ? (derniere = VUES[F.vue]()) : derniere); // pendant qu'elle se ferme, la feuille garde son dernier dessin
function partir(vue, x = {}) { Object.assign(F, vide(), { vue }, x); Code.tenir(); ouvrir("cx", corps, { auRevoir: quitter }); if (vue === "prouver") compter(); }
function quitter() {
  clearInterval(montre); const sansCodes = F.vue === "codes" && !F.gardes, adieu = F.adieu || (F.neuf && F.vue === "empreinte" ? "Mon Cap est protégé" : "");
  if (sansCodes) dire(F.secret ? "Sans codes de secours, la double authentification n’est pas activée." : Code.codesRestants() ? "Rien n’a changé : tes anciens codes de secours marchent toujours." : "Mon Cap est protégé, mais sans code de secours. Tu peux en faire dans Plus.", { ton: "non" }); else if (adieu) dire(adieu);
  Code.lacher(); Object.assign(F, vide()); setTimeout(() => { if (!la()) derniere = ""; }, 400); if (Code.actif() && finVisite) setTimeout(finir, 220);
}
/** Ferme la feuille sur un mot de fin. */
const clore = (adieu) => { F.adieu = adieu; F.gardes = true; fermer("cx"); };
const finir = () => { const f = finVisite; finVisite = null; f?.(); };
/** Passe à l'étape suivante de la même feuille. */
const etape = (vue, x = {}) => { Object.assign(F, { vue, code: "", premier: "", texte: "", mdp: "", mdp2: "", mot: "", calcul: false, voir: false }, x); for (const i of document.querySelectorAll("#feuilles input:not(.c-nom)")) i.value = ""; rendre(); };
const faute = (t) => { vibrer([30, 40, 30]); Object.assign(F, { mot: t, calcul: false }); rendre(); secouer(document.querySelector("#feuilles :is(.v-points, .saisie)")); };
async function calculer(f) { if (F.calcul) return; F.calcul = true; F.mot = ""; rendre(); await new Promise((ok) => setTimeout(ok, 30)); try { await f(); } finally { if (F.calcul) { F.calcul = false; rendre(); } } }
/** Avant tout réglage sensible : le code ou le mot de passe actuel, puis la double authentification si elle est activée. Une appli laissée ouverte ne suffit pas. */
const prouver = (titre, suite, outils = false) => partir("prouver", { titre, suite, outils });
const file = () => (F.vue === "prouver" ? "" : F.vue === "prouver2" ? (Code.attente(Date.now(), "2") ? "2" : "3") : undefined);
function compter() { clearInterval(montre); const dit = () => { const q = file(), a = q === undefined ? 0 : Code.attente(Date.now(), q); if (!a) { clearInterval(montre); if (/^Trop d’essais/.test(F.mot)) { F.mot = ""; rendre(); } return; } F.mot = `Trop d’essais. Réessaie dans ${duree(a)}.`; rendre(); }; if (file() !== undefined && Code.attente(Date.now(), file())) { dit(); montre = setInterval(dit, 1000); } }
const rater = (r, quoi) => { F.code = ""; if (F.vue === "prouver2") { F.texte = ""; for (const i of document.querySelectorAll("#feuilles .c-code")) i.value = ""; } faute(rate(r, quoi)); compter(); };
async function preuve() {
  const r = await Code.verifier(estMdp() ? F.texte : F.code, Date.now(), { outils: F.outils }); if (!r.ok) return rater(r, estMdp() ? "Ce n’est pas ce mot de passe." : "Ce n’est pas ce code.");
  if (Code.double()) return etape("prouver2"); return F.suite();
}
async function preuve2() {
  const six = /^\s*\d{3}\s?\d{3}\s*$/.test(F.texte), r = six ? await Code.verifierDouble(F.texte) : await Code.utiliserCode(F.texte, "double"); return r.ok ? F.suite() : rater(r, "Ce n’est pas ce code.");
}
async function nouveauMdp() {
  const j = juger(F.mdp, MOTS()); if (!j.ok) return faute(j.mot + "."); if (F.mdp !== F.mdp2) return faute("Les deux mots de passe sont différents.");
  const avant = Code.actif(), change = estMdp(); enregistrer(true); if ((await Code.poserMotDePasse(F.mdp, MOTS())) !== "ok") return faute("Il n’a pas pu être enregistré : la mémoire est peut-être pleine. Rien n’a changé.");
  if (!Code.codesRestants()) return etape("codes", { codes: Code.codesNeufs(), neuf: !change }); clore(avant ? "Mot de passe changé" : "Mon Cap est protégé");
}
async function nouveauCode() {
  if (!F.premier) return Object.assign(F, { premier: F.code, code: "" }); if (F.code !== F.premier) { F.premier = F.code = ""; return faute("Les deux codes sont différents. On recommence."); }
  const code = F.code; if (!(await Code.poser(code))) { F.premier = F.code = ""; return faute("Le code n’a pas pu être enregistré ici."); }
  // Le bon moment pour l'empreinte, c'est maintenant : « outils » prépare la clé dont elle a besoin.
  if (!Code.empreintePosee() && (await Empreinte.regarder()) === "pret" && (await Code.verifier(code, Date.now(), { outils: true })).ok) return etape("empreinte", { neuf: true }); clore("Code enregistré");
}
// Des codes copiés ou enregistrés doivent marcher tout de suite : si l'appli se ferme avant le dernier bouton, la personne croit les avoir.
async function activerCodes() {
  if (F.gardes) return true; if (!(await Code.garderCodes(F.codes)) || (F.secret && !(await Code.poserDouble(F.secret, F.compteur)))) { faute("Ils n’ont pas pu être enregistrés. Rien n’a changé."); return false; } return (F.gardes = true);
}
async function servir() { let ok = F.gardes; if (!ok) await calculer(async () => { ok = await activerCodes(); }); return ok; }
// Après un nouveau mot de passe, l'empreinte se propose, si le téléphone sait faire.
async function apresCodes() { if (F.neuf && !Code.empreintePosee() && (await Empreinte.regarder()) === "pret") return etape("empreinte"); clore(F.secret ? "Double authentification activée" : F.neuf ? "Mon Cap est protégé" : "Codes de secours gardés"); }
async function activerDouble() {
  const r = await Totp.verifier(F.secret, F.texte); if (!r.ok) return faute("Ce n’est pas ce code. Vérifie que l’heure de ton téléphone est réglée toute seule.");
  F.compteur = r.compteur; if (!Code.codesRestants()) return etape("codes", { codes: Code.codesNeufs() }); await Code.poserDouble(F.secret, F.compteur); clore(`Double authentification activée. Tes codes de secours (${Code.codesRestants()}) marchent aussi pour elle.`);
}
async function activerEmpreinte() { const r = await Code.poserEmpreinte(); if (!r.ok) return faute(r.raison === "annule" ? "Rien n’a été activé." : r.raison === "bloquee" ? "Trop d’essais. Attends un peu, puis réessaie." : "Ton téléphone n’a pas pu l’activer."); clore("Ouverture par empreinte activée"); }
const ficheCodes = () => `Mon Cap, codes de secours du ${auj().split("-").reverse().join("/")}\n\n${F.codes.map((c, i) => `${i + 1}. ${c}`).join("\n")}\n\nChaque code sert une seule fois. Garde ce fichier ailleurs que sur ton téléphone.\n`;

agir({
  "cx-mdp": () => { if (Code.actif()) return; partir("mdp"); }, "cx-code": () => { if (Code.actif()) return; partir("code"); }, "cx-plus-tard": finir,
  "cx-vers-mdp": () => prouver("Passer à un mot de passe", () => etape("mdp")), "cx-changer": () => (estMdp() ? prouver("Changer mon mot de passe", () => etape("mdp")) : prouver("Changer mon code", () => etape("code"))),
  "cx-codes": () => prouver("Mes codes de secours", () => etape("codes", { codes: Code.codesNeufs() }), true),
  "cx-empreinte": async () => { if (Code.empreintePosee()) { await Code.retirerEmpreinte(); rendre(); return dire("Ouverture par empreinte coupée"); } prouver("Ouvrir avec mon empreinte", () => etape("empreinte"), true); },
  "cx-double": () => (Code.double() ? prouver("Couper la double authentification", () => { Code.retirerDouble(); clore("Double authentification coupée"); }) : prouver("Double authentification", () => etape("double", { secret: Totp.secretNeuf() }), true)),
  "cx-tous": (d) => { const n = +d.o, avant = Code.double()?.tous ?? 0; if (n === avant) return; const poser = () => { Code.reglerDouble(n); rendre(); }; if (n < avant) return poser(); prouver("Demander moins souvent", () => { poser(); clore("C’est réglé"); }); },
  "cx-delai": (d) => { vibrer(8); Code.reglerDelai(+d.o); rendre(); }, "cx-verrouiller": () => verrouiller(),
  "cx-retirer": () => prouver("Retirer la protection", () => etape("retirer")),
  "cx-retirer-oui": () => { if (!Code.retirer()) return faute("La mémoire du téléphone est pleine : tes chiffres ne peuvent pas être réécrits. Rien n’a changé."); clore("Protection retirée"); },
  "cx-chiffre": async (d) => { if (F.calcul || F.code.length > 3 || (F.vue === "prouver" && Code.attente())) return; vibrer(6); F.code += d.v; F.mot = ""; rendre(); if (F.code.length === 4) await calculer(F.vue === "prouver" ? preuve : nouveauCode); },
  "cx-gomme": () => { if (!F.calcul) { F.code = F.code.slice(0, -1); rendre(); } }, "cx-voir": () => { F.voir = !F.voir; rendre(); },
  "cx-texte": (d, el) => { F.texte = el.value; }, "cx-mdp1": (d, el) => { F.mdp = el.value; F.mot = ""; rendre(); }, "cx-mdp2": (d, el) => { F.mdp2 = el.value; },
  "cx-valider": () => { const f = { prouver: preuve, prouver2: preuve2, mdp: nouveauMdp, double: activerDouble }[F.vue]; if (!f || (F.vue !== "mdp" && !F.texte.trim())) return; const q = file(); if (F.vue === "prouver" && Code.attente(Date.now(), q)) return; calculer(f); },
  "cx-codes-fichier": async () => { try { await fichier("mon-cap-codes-de-secours.txt", ficheCodes(), "text/plain"); if (await servir()) dire("Fichier prêt, et ces codes marchent déjà. Range-le ailleurs que sur ce téléphone."); } catch (x) { if (!/cancel|annul|abort/i.test(String(x?.message))) dire("Le fichier n’a pas pu être créé ici. Recopie tes codes.", { ton: "non" }); } },
  "cx-codes-copier": async () => { if (!(await copier(ficheCodes()))) return dire("La copie n’a pas marché. Recopie tes codes.", {}); if (await servir()) dire("Codes copiés, et ils marchent déjà. Colle-les en lieu sûr."); },
  "cx-codes-ok": () => calculer(async () => { if (await activerCodes()) await apresCodes(); }),
  "cx-empreinte-oui": () => calculer(activerEmpreinte), "cx-cle": async () => dire((await copier(F.secret)) ? "Clé copiée" : "Recopie la clé à la main.", {}),
});
// Clavier physique, pour le code à 4 chiffres.
globalThis.addEventListener?.("keydown", (ev) => {
  if (!la() || !["prouver", "code"].includes(F.vue) || (F.vue === "prouver" && estMdp()) || document.getElementById("verrou") || ev.target.tagName === "INPUT") return; const c = /^\d$/.test(ev.key) && !ev.ctrlKey && !ev.metaKey ? "cx-chiffre" : ev.key === "Backspace" ? "cx-gomme" : ""; if (!c) return;
  ev.preventDefault(); ev.stopPropagation(); document.querySelector(c === "cx-gomme" ? `[data-a="cx-gomme"]` : `[data-a="cx-chiffre"][data-v="${ev.key}"]`)?.click();
}, true);
