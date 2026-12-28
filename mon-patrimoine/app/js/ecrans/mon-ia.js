// « Demander à mon IA » : la question est prête, la personne l'envoie elle-même à l'IA qu'elle a déjà. Rien ne part sans elle.
import { E, parcours, M } from "../etat.js";
import { h, ico, agir, bouton, dire, inter, ouvrir, feuille, rendre } from "../ui.js";
import { preparer } from "../services/ia.js";
import { copier, copierVite } from "../services/fichiers.js";
import { autreIA, lien, pucesIA, retenirIA } from "./autres-ia.js";
import { greffon, natif } from "../services/natif.js";

let S = { question: "", chiffres: false, envoyee: false, voir: false };
const texte = () => preparer(S.question, S.chiffres), peutPartager = () => (natif() ? !!greffon("Share") : typeof navigator.share === "function" && !globalThis.claude);
const vue = () => feuille("Demander à mon IA", `<p class="doux">Ta question est prête : elle se copie et ton IA s’ouvre. Tu n’as plus qu’à coller.</p>
  <label class="champ"><span class="et">Ta question</span><textarea class="saisie" rows="3" maxlength="400" data-i="mia-question" placeholder="Que veux-tu savoir ?">${h(S.question)}</textarea></label>
  ${M() || E.actifs.length ? inter("mia-chiffres", S.chiffres, "Ajouter mes totaux", { aide: parcours() === "patrimoine" ? "Reste du mois, revenus, dépenses et répartition. Aucun nom." : "Reste du mois, revenus et dépenses. Aucun nom." }) : ""}
  <div class="carte mia"><button class="lien" data-a="mia-voir" aria-expanded="${S.voir}">${ico(S.voir ? "eye-off" : "eye", 18)} Voir ce qui sera envoyé</button>${S.voir ? `<p class="mia-texte">${h(texte())}</p>` : ""}</div>
  ${S.question.trim() && !peutPartager() ? `<div class="ia-lautre"><b>${autreIA() ? "Ou avec une autre" : "Avec quelle IA ?"}</b>${pucesIA("mia-ouvrir", { sauf: autreIA()?.id })}</div>` : ""}
  <p class="aide">${ico("info", 16)} <span>Une IA peut se tromper. Vérifie toujours un taux ou une règle sur un site officiel.</span></p>`, { pied: `${peutPartager() ? bouton("Envoyer à mon IA", "mia-partager", { icone: "arrow-up", off: !S.question.trim() }) : autreIA() && S.question.trim() ? lien(autreIA(), "mia-ouvrir", `${ico("message-square-share", 20)}<span>Ouvrir ${h(autreIA().nom)}</span>`, "btn plein large") : ""}${bouton(S.envoyee ? "Copié, colle-le dans ton IA" : "Copier ma question", "mia-copier", { cl: peutPartager() || autreIA() ? "creux" : "plein", icone: S.envoyee ? "check" : "copy", off: !S.question.trim() })}` });
export const demanderAMonIA = (question = "") => { S = { question: String(question).slice(0, 400), chiffres: false, envoyee: false, voir: false }; ouvrir("mon-ia", vue); };
agir({
  "mon-ia": (d) => demanderAMonIA(d.v || ""), "mia-question": (d, el) => { S.question = el.value; S.envoyee = false; rendre(); }, "mia-chiffres": () => { S.chiffres = !S.chiffres; S.envoyee = false; rendre(); },
  "mia-voir": () => { S.voir = !S.voir; rendre(); },
  "mia-copier": async () => { if (await copier(texte())) { S.envoyee = true; rendre(); dire("Question copiée"); } else dire("La copie n’a pas marché. Ouvre « Voir ce qui sera envoyé » et copie à la main.", { ton: "non" }); },
  "mia-ouvrir": (d) => { const x = autreIA(d.v), moi = S; if (!x) return; const suite = copierVite(texte()); setTimeout(async () => { const ok = await suite; if (S !== moi) return; S.envoyee = ok; retenirIA(x.id); rendre(); dire(ok ? `Question copiée : colle-la dans ${x.nom}` : "La copie n’a pas marché. Touche « Copier ma question ».", ok ? {} : { ton: "non" }); }, 80); },
  "mia-partager": async () => { try { if (natif()) await greffon("Share").share({ title: "Ma question", text: texte(), dialogTitle: "Envoyer à quelle IA ?" }); else await navigator.share({ text: texte() }); } catch { /* la personne a refermé */ } },
});
