// La page d'accueil du site, pour quelqu'un qui n'a jamais tenu un budget : une promesse, un calcul à essayer tout de suite, une leçon d'une minute.
// Rien n'est enregistré tant que la personne n'a pas touché « Garder mes chiffres » ou « Commencer ». Le prix n'apparaît que là où l'on peut s'abonner (services/achats.js). Dès qu'un parcours est choisi, le site s'ouvre directement sur le mois.
import { E, maj, auj } from "../etat.js";
import { ico, eur, agir, bouton, pastille, montant, lire, aller, rendre, vibrer, pluie, calme, dire } from "../ui.js";
import { selon } from "../sans-ia.js";
import { pepite } from "../pepite.js";
import { CONFIG } from "../config.js";
import { PALIERS, STADES, LECONS } from "../contenu/lecons.js";
import { vente } from "../services/achats.js";
import { ailleurs } from "../services/ailleurs.js";
import { legal } from "./legal.js";

// ex : les montants encore d'exemple. mis : ceux que la personne a tapés, les seuls qu'on garde.
const S = { compte: 32000, rentre: 165000, part: 178000, ex: { compte: 1, rentre: 1, part: 1 }, mis: {}, dit: null };
const LECON = LECONS.find((l) => l.id === "solde");
const CASES = [["compte", "Sur ton compte aujourd’hui"], ["rentre", "Ce qui va rentrer ce mois-ci"], ["part", "Ce qui doit encore partir"]];
const f = (x) => x.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const nuits = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1; };

function calcul() {
  const r = S.compte + S.rentre - S.part, n = nuits(), jour = Math.floor(r / n / 100);
  const mot = r < 0 ? "Tu le vois à temps, et on cherche une solution ensemble." : n > 1 && jour >= 1 ? `Ça fait ${jour} € par jour d’ici la fin du mois.` : selon("C’est juste. Pépite t’aide à tenir jusqu’au bout.", "C’est juste. On regarde comment tenir jusqu’au bout.");
  return `<div class="ac-calc"><h2>Essaie, ça prend dix secondes</h2>${CASES.map(([k, t]) => `<label><span>${t}</span>${montant("ac-montant", S[k], { d: { k }, nom: t })}</label>`).join("")}
  ${S.faux ? `<div class="ac-reste" aria-live="polite"><small>Je ne lis pas ce montant. Écris par exemple 1 500.</small></div><p class="ac-note">Rien n’est enregistré ici.</p></div>` : `<div class="ac-reste ${r < 0 ? "moins" : ""}" aria-live="polite"><span>${r < 0 ? "Il risque de te manquer" : "Il devrait te rester"}</span><b>${eur(Math.abs(r))}</b><small>${mot}</small></div>${Object.keys(S.mis).length ? `${bouton("Garder mes chiffres", "ac-garder", { icone: "arrow-right" })}<p class="ac-note">${Object.keys(S.ex).length ? "Je garde ce que tu as tapé. Les autres montants sont des exemples." : "Je les range dans ton mois. Tu pourras tout changer."}</p>` : `<p class="ac-note">Chiffres d’exemple : mets les tiens.</p>`}</div>`}`;
}
function essai() {
  const [q, R, bon, suite] = LECON.q, d = S.dit;
  return `<div class="ac-lecon"><p class="ac-ex">${LECON.exemple}</p><fieldset class="le-q"><legend>${q}</legend>${R.map((r, i) => `<button type="button" class="le-r ${d === null ? "" : i === bon ? "bon" : i === d ? "non" : "autre"}" data-a="ac-dire" data-v="${i}" ${d === null ? "" : "disabled"}>${d !== null && i === bon ? ico("check", 20) : ""}<span>${r}</span></button>`).join("")}</fieldset>${d === null ? "" : `<p class="ac-suite" role="status"><b>${d === bon ? "C’est ça." : "Pas tout à fait."}</b> ${suite}</p>`}</div>`;
}
const GESTES = [["wallet", "Note ton compte", "Le solde d’aujourd’hui, et ce qui va rentrer : salaire, aides, retraite.", 1], ["receipt", "Ajoute ce qui part", "Loyer, box, courses. Tu donnes la date, et ce qui est déjà passé se coche tout seul.", 5], ["sun", "Vois ce qu’il te reste", "Un seul chiffre. Il bouge quand tu changes quelque chose, et tu sais où tu vas.", 3]];
const SUR = () => [ailleurs.ligne ? ["lock", "Sur tes appareils", "Tes chiffres se retrouvent partout, avec ton compte Claude."] : ["lock", "Dans ton navigateur", "Tes chiffres restent sur ton appareil. Il n’y a pas de compte à créer."], ["eye-off", "Sans pub ni revente", "Nous ne voyons pas tes montants. Personne ne nous paie pour apparaître ici."], ["landmark", "Sans accès à ta banque", "Mon Cap ne te demande jamais tes codes, et ne peut pas toucher à ton argent."]];
const QUESTIONS = () => [
  ["Je n’y connais rien, c’est pour moi ?", selon("Oui, c’est fait pour ça. Pépite part de zéro et te guide avec des choix à toucher. Ses leçons ont des mots simples, et une petite question à la fin.", "Oui, c’est fait pour ça. On part de zéro. Les leçons ont des mots simples, et une petite question à la fin.")],
  ["Et si je ne veux pas d’IA ?", "Un interrupteur la retire du site, d’un seul toucher. Tu notes à la main ou avec tes fichiers, et les calculs sont les mêmes. Tu la remets quand tu veux."],
  ["Il faut y passer du temps ?", "Compte cinq minutes pour commencer. Ensuite, une minute par jour suffit : une dépense notée, ou une leçon."],
  ["Ça marche sur mon téléphone ?", "Sur téléphone, tablette et ordinateur, dans le navigateur. L’affichage s’adapte tout seul, et il n’y a rien à télécharger."],
  ["Mon Cap me dit où placer mon argent ?", `Non. ${selon("Pépite explique", "Le site explique")} comment ça marche et ce que ça coûte. C’est toi qui choisis, et un placement peut perdre de la valeur.`],
];
const go = (cl = "soleil") => bouton("Commencer", "ac-go", { cl, icone: "arrow-right", large: false });

export function accueil() {
  const A = CONFIG.abonnement;
  return `<section class="page-accueil" data-k="accueil">
  <header class="ac-barre"><span class="marque"><img src="img/logo.svg" alt="" width="36" height="36"><b>Mon Cap</b></span><nav aria-label="Dans cette page"><button data-a="ac-vers" data-v="comment">Comment ça marche</button><button data-a="ac-vers" data-v="questions">Questions</button><button class="ac-aa" data-a="ac-taille" aria-label="Changer la taille des caractères"><span aria-hidden="true">A</span><b aria-hidden="true">A</b></button></nav></header>
  <div class="ac-bande ac-heros"><div class="ac-mots"><h1>Va loin sans ramer.</h1><p><b>Sache ce qu’il te restera à la fin du mois.</b> Jamais tenu un budget ? Tu notes quelques montants, le calcul se fait tout seul, et ${selon("Pépite t’explique le reste", "le reste s’explique")} avec des mots simples.</p>${go()}<button class="lien" data-a="restaurer">J’ai déjà une sauvegarde</button></div>${calcul()}</div>

  <div class="ac-bloc" data-bloc="comment"><h2>Trois gestes, et tu y vois clair</h2><div class="ac-trois">${GESTES.map(([i, t, x, c]) => `<div>${pastille(i, c, 48)}<h3>${t}</h3><p>${x}</p></div>`).join("")}</div>
  <div class="ac-bag"><span class="bag-or" aria-hidden="true">${ico(selon("wand-sparkles", "pencil"), 28)}</span><div><h3>Presque rien à taper</h3><p>Écris ton mois en une phrase, comme tu parles : je range chaque montant à sa place.${selon(" Tu utilises ChatGPT, Claude ou une autre IA ? La baguette magique prépare le message à lui coller, et sa réponse remplit ton mois.", " Tu relis, et c’est noté.")}</p></div></div></div>

  <div class="ac-bande ac-prof"><div class="ac-mots">${pepite({ t: 116, humeur: S.dit === null ? "content" : S.dit === LECON.q[2] ? "fete" : "clin", cl: "flotte" })}<h2>${selon("Pépite, ta prof de budget", "Le budget, leçon par leçon")}</h2><p>Une leçon d’une minute par jour, une question, parfois un geste pour la semaine. Voici la deuxième : « ${LECON.titre} ».</p></div>${essai()}</div>

  <div class="ac-bloc"><h2>Du premier budget au dernier palier</h2><p class="doux">Tu commences par ton mois. Le reste se fait à ton rythme, et ce que tu connais déjà se saute en cinq questions.</p>${STADES.map((s) => `<h3 class="ac-stade">Niveau ${s.nom}</h3><ol class="ac-paliers">${PALIERS.filter((p) => s.paliers.includes(p.id)).map((p) => `<li>${pastille(p.icone, p.teinte, 44)}<span><b>${p.nom}</b><small>${p.but}</small></span></li>`).join("")}</ol>`).join("")}<p class="aide">Des niveaux d’apprentissage, pas un diplôme ni un conseil. Un placement peut toujours perdre de la valeur.</p>
  ${vente() ? `<p class="ac-prix"><b>Budget et épargne sont gratuits.</b> Les leçons aussi. L’onglet Patrimoine est sur abonnement : ${f(A.mensuel.prix)} par mois ou ${f(A.annuel.prix)} par an, avec une démo pour le visiter avant.</p>` : ""}</div>

  <div class="ac-bande ac-sur"><h2>Tes chiffres restent chez toi</h2><div class="ac-trois">${SUR().map(([i, t, x]) => `<div>${ico(i, 28)}<h3>${t}</h3><p>${x}</p></div>`).join("")}</div></div>

  <div class="ac-bloc" data-bloc="questions"><h2>On se pose souvent ces questions</h2><div class="faq">${QUESTIONS().map(([q, r], i) => `<details data-k="q${i}"><summary>${q}${ico("chevron-down", 18)}</summary><div><p>${r}</p></div></details>`).join("")}</div></div>

  <div class="ac-bande ac-fin"><h2>On regarde ton mois ?</h2>${go()}</div>
  <footer class="ac-pied"><p>Mon Cap donne des repères sur le budget et l’argent. Ce n’est ni une banque, ni un conseil en investissement.</p><div class="liens">${legal("conditions")}${legal("confidentialite")}${legal("sources")}<button class="lien" data-a="contact">Nous écrire</button></div></footer></section>`;
}
// Le solde et ce qui rentre se retrouvent dans le premier mois (intro.js). « Ce qui doit encore partir » mélange charges et dépenses : il se rappelle, il ne se compte jamais.
function garder() { const X = Object.fromEntries(Object.keys(S.mis).map((k) => [k, S[k]])); maj(() => { E.vus.essai = { ...X, le: auj() }; }); dire("C’est gardé pour ton mois"); }
agir({
  "ac-go": () => { vibrer(); if (Object.keys(S.mis).length && !S.faux) garder(); aller("intro", {}, { racine: true }); },
  "ac-garder": (d, el) => { vibrer([12, 30]); pluie(12, el); garder(); aller("intro", {}, { racine: true }); },
  "ac-montant": (d, el) => { const v = lire(el.value); S.faux = Number.isNaN(v); el.closest?.(".euro")?.classList.toggle("faux", S.faux); if (!S.faux) { S[d.k] = d.k === "compte" ? v || 0 : Math.abs(v || 0); if (v === null) delete S.mis[d.k]; else S.mis[d.k] = 1; } delete S.ex[d.k]; rendre(); },
  "ac-dire": (d, el) => { if (S.dit !== null) return; S.dit = +d.v; const juste = S.dit === LECON.q[2]; vibrer(juste ? [12, 40, 24] : 10); if (juste) pluie(14, el); rendre(); },
  "ac-taille": () => { const n = { gros: "tres", tres: "" }[E.reglages.taille || ""] ?? "gros"; vibrer(8); maj(() => { if (n) E.reglages.taille = n; else delete E.reglages.taille; }); dire({ gros: "Caractères plus gros", tres: "Caractères très gros" }[n] || "Taille normale"); },
  "ac-vers": (d) => document.querySelector(`.page-accueil [data-bloc="${CSS.escape(d.v)}"]`)?.scrollIntoView({ block: "start", behavior: calme() ? "auto" : "smooth" }),
});
