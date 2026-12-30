// « Connecter mon IA » : ce qui part, ce qui ne part pas, puis un oui. La seule porte pour écrire à Pépite.
// Le texte et ce qui part vraiment vont ensemble (services/ia.js) : changer l'un, c'est augmenter IA.OUI, et la question est reposée.
import { maj, parcours } from "../etat.js";
import { h, ico, agir, bouton, dire, inter, ouvrir, fermer, feuille, rendre, vibrer, faire, nav } from "../ui.js";
import * as IA from "../services/ia.js";
import { enLigne } from "../services/api.js";
import { legal } from "./legal.js";
import { autreIA, pucesIA } from "./autres-ia.js";

const REGLES = "https://www.anthropic.com/legal/privacy", S = { budget: false, noms: false, voir: false, autre: false };
const point = (i, titre, t) => `<li>${ico(i, 20)}<div><b>${titre}</b><p>${t}</p></div></li>`;
const part = () => (IA.budgetDuMois() ? `<p class="mia-texte">${h(IA.budgetDuMois())}</p>` : `<p class="aide">${ico("info", 16)} <span>Ton mois n’est pas encore prêt : rien ne partirait.</span></p>`);
const caseBudget = () => (IA.budgetPermis() ? `${inter("ia-budget", IA.accordee() ? IA.montreBudget() : S.budget, "Lui montrer mon budget du mois", { aide: `Le reste prévu et le total de mes revenus, de mes charges, de mes dépenses${parcours() === "budget" ? "" : " et de ce que je peux mettre de côté"}. Aucun nom, aucun placement.` })}
  <button class="lien" data-a="ia-voir" aria-expanded="${S.voir}">${ico(S.voir ? "eye-off" : "eye", 18)} Voir ce qui part</button>${S.voir ? part() : ""}` : "");
const caseNoms = () => (IA.nomsPermis() ? inter("ia-noms", IA.accordee() ? IA.montreNoms() : S.noms, "Montrer à Claude les noms d’une section quand je touche la baguette", { aide: `Tes lignes, tes comptes${parcours() === "patrimoine" ? ", tes placements et leurs plateformes" : ""} : elle retrouve la bonne ligne, sans doublon. Sans montant, et les prénoms du foyer sont remplacés par « Personne 1 ».` }) : "");
// Les autres IA ne se branchent pas ici : la baguette fait passer un message et sa réponse, à la main.
const autres = (seule) => `<div class="carte ia-autre">${ico("wand-sparkles", 24)}<div><b>${seule ? "Avec l’IA que tu utilises" : "Tu utilises une autre IA ?"}</b><p>${autreIA() ? `C’est noté. La baguette a maintenant son bouton « Avec ${h(autreIA().nom)} » : un toucher copie le message et l’ouvre, tu colles.` : "Choisis-la. Elle ne se branche pas directement ici, alors un toucher copie le message et l’ouvre : tu n’as plus qu’à coller."}</p>
  ${pucesIA("ia-mienne", { ouvre: false, sauf: IA.branchee() ? "claude" : "" })}<small>Mon Cap n’a aucun lien avec ces sociétés. Chacune applique ses règles à ce que tu lui envoies.</small><div class="duo">${bouton("Remplir le site", "ia-baguette", { cl: "creux", icone: "wand-sparkles" })}${bouton("Poser une question", "ia-question", { cl: "creux", icone: "copy" })}</div></div></div>`;
function vue() {
  if (!IA.possible()) return feuille("Mon IA", `<p>Pour écrire librement à Pépite, il faut une IA qui répond vraiment. Elle n’est pas reliée sur cette page pour l’instant.</p>${autres(true)}`);
  const claude = IA.branchee(), qui = h(IA.nom());
  if (IA.accordee()) return feuille("Mon IA", `<div class="carte constat ia-on">${ico("circle-check", 24)}<div><b>${claude ? `${qui} est connecté` : "Connectée"}</b><p>Tu peux écrire à Pépite, et remplir le site avec la baguette. ${claude ? "Tes messages passent par ton compte Claude." : ""}</p></div></div>${caseBudget()}${caseNoms()}
  <p class="aide">${ico("info", 16)} <span>Si tu débranches, plus rien ne part. Ce qui est déjà parti ne revient pas.</span></p>${autres()}`, { pied: `${bouton("Écrire à Pépite", "ia-ecrire", { icone: "message-circle" })}${bouton("Débrancher", "ia-non", { cl: "creux", icone: "unplug" })}` });
  return feuille("Connecter mon IA", `<p>Pour écrire librement à Pépite, et remplir le site d’un toucher avec la baguette, tu peux connecter ${claude ? "<b>Claude</b>, une intelligence artificielle de la société Anthropic" : qui}.</p>
  <ul class="ia-points">${point("send", "Ce qui part", claude ? `Tes phrases et tes derniers messages avec Claude. Avec la baguette : ta phrase et tes réponses, et les noms notés dans la section (${parcours() === "budget" ? "« Loyer », « Courses »" : "« Loyer », « Livret A », un fonds"}) si tu actives la ligne plus bas. Le tout passe par ton compte Claude, compte dans ton forfait et peut être traité hors d’Europe. Pour une question ou un taux, Claude peut chercher sur internet : les mots cherchés partent alors ailleurs.` : "Tes phrases et tes derniers messages avec elle.")}
  ${point("lock", "Ce que Mon Cap n’ajoute pas", `Tes montants, tes soldes, le prénom de tes proches. Ce que tu écris dans une phrase ou un nom de ligne part aussi, comme les noms que tu coches pour chercher tes frais.${IA.budgetPermis() ? " Les totaux du mois partent si tu coches leur case." : ""}`)}
  ${claude ? point("clock", "Ensuite", `Anthropic applique <a href="${REGLES}" target="_blank" rel="noopener">ses règles</a>. Tes échanges peuvent servir à améliorer ses modèles, sauf si tu le refuses dans ton compte. Exceptions : messages signalés et contrôles de sécurité.`) : ""}
  ${point("shield", "À savoir", "Une IA peut se tromper. N’écris jamais un code, un mot de passe, un numéro de carte ou un IBAN. Évite ta santé, ta religion, tes opinions et le nom de tes proches.")}</ul>
  ${caseNoms()}${caseBudget()}<p class="aide">${ico("info", 16)} <span>C’est toi qui choisis : sans IA, le reste de Mon Cap marche pareil. Tu débranches quand tu veux, mais ce qui est déjà parti ne revient pas.</span></p>
  <div class="liens">${legal("confidentialite")}</div>${autres()}`, { pied: `${bouton(claude ? `Oui, connecter ${qui}` : "Oui, connecter", "ia-oui", { icone: "plug" })}${bouton("Non merci", "fermer", { cl: "creux" })}` });
}
/** @param v "question", "chiffres" ou "non" */
const poser = (v) => maj(() => IA.choisir(v));
export const connecter = () => { Object.assign(S, { budget: false, noms: false, voir: false }); ouvrir("connecter", vue); };
agir({
  "ia-connecter": () => { vibrer(8); connecter(); }, "ia-voir": () => { S.voir = !S.voir; rendre(); },
  "ia-budget": () => { vibrer(8); if (IA.accordee()) { const v = IA.montreBudget() ? "question" : "chiffres"; faire("ia-neuve", {}, document.body); poser(v); } else { S.budget = !S.budget; rendre(); } },
  "ia-noms": () => { vibrer(8); if (IA.accordee()) maj(() => IA.montrerNoms(!IA.montreNoms())); else { S.noms = !S.noms; rendre(); } },
  "ia-oui": () => {
    const suite = nav.feuilles.some((x) => !x.sort && x.cle === "avec-ia") || nav.page === "baguette", f = () => { poser(S.budget && IA.budgetPermis() ? "chiffres" : "question"); if (S.noms && IA.nomsPermis()) maj(() => IA.montrerNoms(true)); fermer("connecter"); vibrer([15, 40, 25]); faire("ia-neuve", suite ? {} : { dit: 1 }, document.body); if (suite) dire("Connecté. Touche « Remplir tout de suite »"); };
    if (!enLigne() || IA.branchee()) f(); else import("./communaute.js").then((m) => { if (m.besoin(f)) f(); });
  },
  "ia-non": () => { poser("non"); fermer("connecter"); faire("ia-neuve", {}, document.body); dire("Débranché. Plus rien ne part"); },
  "ia-ecrire": () => { fermer("connecter"); faire("pepite", {}, document.body); },
  "ia-baguette": () => { fermer("connecter"); fermer("pepite"); setTimeout(() => faire("baguette", { o: "ia" }, document.body), 60); }, "ia-question": () => { fermer("connecter"); faire("mon-ia", { v: "" }, document.body); },
});
