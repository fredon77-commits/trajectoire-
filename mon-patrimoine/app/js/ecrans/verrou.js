import { E, relire } from "../etat.js";
import * as Code from "../services/verrou.js";
import * as Voix from "../services/voix.js";
import { enLigne } from "../services/api.js";
import { lireFichier } from "../services/fichiers.js";
import { h, ico, agir, bouton, feuille, ouvrir, fermer, rendre, dire, vibrer, poser, nav } from "../ui.js";
import { remettre, repartir } from "./plus.js";

const ABSENCE = 120000; // au-delà de 2 minutes hors de l'appli, le code est redemandé
const S = { but: "ouvrir", code: "", premier: "", mot: "", panneau: "", sauvegarde: null, calcul: false };
let libre = false, parti = 0, montre = 0;
const zone = () => document.getElementById("verrou");
const vider = (but, mot = "") => Object.assign(S, { but, mot, code: "", premier: "", panneau: "", sauvegarde: null, calcul: false });
const duree = (ms) => { const s = Math.ceil(ms / 1000); return s < 60 ? `${s} s` : `${Math.ceil(s / 60)} min`; };

const pave = () => `<div class="v-points" role="img" aria-label="${S.code.length} chiffre${S.code.length > 1 ? "s" : ""} sur 4">${[0, 1, 2, 3].map((i) => `<i class="${i < S.code.length ? "on" : ""}"></i>`).join("")}</div><p class="v-mot" aria-live="assertive">${h(S.mot)}</p>
  <div class="v-pave">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0].map((n) => (n === "" ? "<span></span>" : `<button data-a="verrou-chiffre" data-v="${n}">${n}</button>`)).join("")}<button data-a="verrou-gomme" aria-label="Effacer le dernier chiffre">${ico("arrow-left", 24)}</button></div>`;

/* --- l'écran posé par-dessus l'appli --- */
const PANNEAUX = {
  "": () => `<img src="img/logo.svg" alt="" width="64" height="64"><h1>Entre ton code</h1>${pave()}<button class="lien" data-a="verrou-panneau" data-v="oubli">Code oublié ?</button>`,
  oubli: () => `<img src="img/logo.svg" alt="" width="64" height="64"><h1>Code oublié ?</h1><p class="doux">Ça arrive. Personne ne connaît ton code, même pas nous, alors il y a deux solutions.</p>${S.mot ? `<p class="v-mot" aria-live="assertive">${h(S.mot)}</p>` : ""}${bouton("Restaurer une sauvegarde", "verrou-fichier", { icone: "upload" })}${bouton("Effacer et repartir de zéro", "verrou-panneau", { cl: "creux", icone: "trash-2", d: { v: "effacer" } })}<button class="lien" data-a="verrou-panneau" data-v="">Revenir au code</button>`,
  effacer: () => `<img src="img/logo.svg" alt="" width="64" height="64"><h1>Tout effacer ?</h1><p class="doux">Tes mois, ton budget et tes réglages seront supprimés de ce téléphone. C’est définitif.${E.abo.source === "play" ? " Ton abonnement Google Play continue." : ""}${enLigne() && E.salon.compte ? " Ton profil du salon reste en ligne : écris-nous si tu veux le supprimer." : ""}</p>${bouton("Oui, tout effacer", "verrou-effacer", { cl: "danger", icone: "trash-2" })}${bouton("Non, revenir", "verrou-panneau", { cl: "creux", d: { v: "oubli" } })}`,
  restaurer: () => `<img src="img/logo.svg" alt="" width="64" height="64"><h1>Restaurer cette sauvegarde ?</h1><p class="doux">Elle contient ${Object.keys(S.sauvegarde.mois).length} mois. Elle remplace tout ce qui est dans l’appli, et le code est retiré.</p>${bouton("Restaurer", "verrou-restaurer", { icone: "upload" })}${bouton("Non, revenir", "verrou-panneau", { cl: "creux", d: { v: "oubli" } })}`,
};
// « data-verrou » rend l'appli dessous invisible (app.css) : ni lue, ni touchée, ni atteinte au clavier.
const dessous = (oui) => document.documentElement.toggleAttribute("data-verrou", oui);
const peindre = () => { if (zone()) poser(zone(), PANNEAUX[S.panneau]()); else if (nav.feuilles.some((f) => f.cle === "verrou" && !f.sort)) rendre(); };
function montrer() {
  if (zone()) return; document.activeElement?.blur?.(); Voix.taire(); vider("ouvrir");
  const z = Object.assign(document.createElement("div"), { id: "verrou" }); z.setAttribute("role", "dialog"); z.setAttribute("aria-modal", "true"); z.setAttribute("aria-label", "Mon Cap est verrouillé"); z.tabIndex = -1;
  document.body.append(z); dessous(true); peindre(); z.focus({ preventScroll: true }); compter();
}
function liberer() { libre = true; clearInterval(montre); zone()?.remove(); dessous(false); vider("ouvrir"); rendre(); }
// Le compte à rebours, tant qu'il faut attendre.
function compter() {
  clearInterval(montre); const dit = () => { const a = Code.attente(); S.mot = a ? `Trop d’essais. Réessaie dans ${duree(a)}.` : ""; if (!a) clearInterval(montre); peindre(); };
  if (Code.attente()) { dit(); montre = setInterval(dit, 1000); }
}

/** Vrai quand l'appli peut s'afficher. Sinon l'écran du code est posé. */
export const ouvert = () => { if (!Code.actif() || libre) return true; montrer(); return false; };
/** Redemande le code tout de suite, si un code existe. */
export const verrouiller = () => { if (!Code.actif()) return; libre = false; if (S.but !== "ouvrir") fermer("verrou"); montrer(); };

/* --- la saisie, partagée par l'écran et par la feuille de réglage --- */
async function finir() {
  const code = S.code;
  if (S.but === "creer") return Object.assign(S, { but: "confirmer", premier: code, code: "", mot: "" }), peindre();
  if (S.but === "confirmer") {
    if (code !== S.premier) { vibrer([30, 40, 30]); vider("creer", "Les deux codes sont différents. On recommence."); return peindre(); }
    const ok = await Code.poser(code); libre = true; vider("ouvrir"); fermer("verrou"); rendre(); return dire(ok ? "Code enregistré" : "Le code n’a pas pu être enregistré ici.", ok ? {} : { ton: "non" });
  }
  const r = await Code.verifier(code);
  if (!r.ok) { vibrer([30, 40, 30]); S.code = ""; S.calcul = false; S.mot = `Ce n’est pas ce code. Encore ${r.reste} essai${r.reste > 1 ? "s" : ""}.`; if (r.attente) return compter(); return peindre(); }
  if (S.but === "ouvrir") return liberer();
  if (S.but === "changer") { vider("creer"); return peindre(); }
  Code.retirer(); vider("ouvrir"); fermer("verrou"); rendre(); dire("Code retiré");
}
async function taper(n) {
  if (S.calcul || S.panneau || S.code.length > 3 || (["ouvrir", "changer", "retirer"].includes(S.but) && Code.attente())) return;
  vibrer(6); S.code += n; S.mot = ""; peindre(); if (S.code.length < 4) return;
  S.calcul = true; await new Promise((ok) => setTimeout(ok, 120)); try { await finir(); } finally { S.calcul = false; }
}
const gommer = () => { if (!S.calcul) { S.code = S.code.slice(0, -1); peindre(); } };

/* --- la feuille de réglage --- */
const TITRES = { creer: "Choisis un code", confirmer: "Encore une fois", changer: "Ton code actuel", retirer: "Ton code actuel" };
const reglage = () => (S.but === "menu"
  ? feuille("Ton code est actif", `<p class="doux">Le code est demandé à l’ouverture, et après 2 minutes hors de l’appli.</p>${bouton("Verrouiller maintenant", "verrou-maintenant", { icone: "lock" })}${bouton("Changer mon code", "verrou-but", { cl: "creux", icone: "key-round", d: { v: "changer" } })}${bouton("Retirer le code", "verrou-but", { cl: "creux", icone: "lock-open", d: { v: "retirer" } })}`)
  : feuille(TITRES[S.but] || "Choisis un code", `<div class="v-corps">${S.but === "creer" ? `<p class="doux">4 chiffres, demandés à l’ouverture. C’est une protection contre les regards, pas un coffre-fort : garde aussi le verrouillage de ton téléphone.</p>` : S.but === "confirmer" ? `<p class="doux">Retape le même code. Retiens-le bien : si tu l’oublies, il faudra une sauvegarde ou repartir de zéro.</p>` : ""}${pave()}</div>`));

agir({
  "verrou-regler": () => { if (!Code.possible()) return dire("Ce navigateur ne permet pas de poser un code.", { ton: "non" }); vider(Code.actif() ? "menu" : "creer"); ouvrir("verrou", reglage, { auRevoir: () => { clearInterval(montre); if (S.but !== "ouvrir") vider("ouvrir"); } }); },
  "verrou-but": (d) => { vider(d.v); peindre(); compter(); }, "verrou-maintenant": () => verrouiller(),
  "verrou-chiffre": (d) => taper(d.v), "verrou-gomme": gommer,
  "verrou-panneau": (d) => { S.panneau = d.v; S.code = ""; S.mot = ""; peindre(); if (!d.v) compter(); },
  "verrou-fichier": () => { const i = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json" }); i.onchange = async () => { const f = i.files?.[0]; if (!f) return; try { S.sauvegarde = relire(await lireFichier(f)); S.panneau = "restaurer"; S.mot = ""; } catch { S.mot = "Ce fichier n’est pas une sauvegarde Mon Cap."; } peindre(); }; i.click(); },
  "verrou-restaurer": () => { const x = S.sauvegarde; if (!x) return; Code.retirer(); liberer(); remettre(x); },
  "verrou-effacer": () => { Code.retirer(); liberer(); repartir(); },
});

if (globalThis.document?.body) {
  if (Code.actif()) montrer();
  document.addEventListener("visibilitychange", () => { if (document.hidden) { parti = Date.now(); return; } const d = Date.now() - parti; if (parti && (d > ABSENCE || d < 0)) verrouiller(); parti = 0; });
  // Clavier physique : les chiffres et la touche d'effacement. L'appli dessous ne reçoit rien.
  addEventListener("keydown", (ev) => {
    const seul = !!zone(); if (!seul && !nav.feuilles.some((f) => f.cle === "verrou" && !f.sort && S.but !== "menu")) return;
    if (/^\d$/.test(ev.key) && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); taper(ev.key); } else if (ev.key === "Backspace") { ev.preventDefault(); gommer(); }
    if (seul) ev.stopPropagation();
  }, true);
}
