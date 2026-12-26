import { E, maj, vraies, enDemo, auj } from "../etat.js";
import { h, ico, agir, bouton, rendre, aller, vibrer, secouer, dateLongue as long, feuille, ouvrir, fermer } from "../ui.js";
import { pepite } from "../pepite.js";
import { CONDITIONS, RISQUE } from "../contenu/risque.js";
import { legal } from "./legal.js";
import { accueilUtile, accueilProteger } from "./connexion.js";

// L'accord sur les conditions : demandé avant la première utilisation, jamais coché d'avance, redemandé quand le texte change.
const V = { oui: false, proteger: false, relire: false };
// Refuser un nouveau texte est un droit : l'ancien continue alors de s'appliquer, 30 jours au moins, et jusqu'au bout de la période déjà payée (conditions, article 9).
const refus = () => { const r = vraies().accord?.refus; return r && r.version === CONDITIONS.version ? r : null; };
const enSursis = () => { const r = refus(); return !!r && auj() <= r.fin; };
export const accorde = () => vraies().accord?.version === CONDITIONS.version || enSursis();
/** La page d'accord passe avant tout le reste, juste après la visite d'accueil. */
export const aDemander = () => (E.intro && !accorde()) || V.proteger || V.relire;
/** Une ligne pour la page Plus : quelle version a été acceptée, et quand. */
export const ligneAccord = () => { const a = vraies().accord; return !a ? "" : `Conditions version ${h(a.version)} acceptées le ${long(a.date)}.${enSursis() ? ` Tu as refusé la version ${h(CONDITIONS.version)} : l’ancienne s’applique jusqu’au ${long(refus().fin)}. <button class="lien" data-a="accord-relire">Relire la nouvelle</button>` : ""}`; };
/** L'empreinte du texte accepté : elle prouve lequel, sans rien dire de la personne. */
export async function empreinteTexte() { try { const r = await fetch("legal/conditions.html"); if (!r.ok) return null; return [...new Uint8Array(await crypto.subtle.digest("SHA-256", await r.arrayBuffer()))].map((o) => o.toString(16).padStart(2, "0")).join(""); } catch { return null; } }
const POINTS = [
  ["info", "Des repères, pas un conseil personnalisé", "Mon Cap n’est ni une banque, ni un conseiller en investissements financiers, ni un conseiller fiscal."],
  ["sparkles", "Pépite est une intelligence artificielle", "Elle peut se tromper. Vérifie avant une décision importante."],
  ["target", "C’est toi qui décides", RISQUE],
];
export function accord() {
  if (V.proteger) return accueilProteger(finir);
  const neuf = !vraies().accord, fini = !!refus() && !enSursis();
  return `<section class="intro cgu" data-k="accord"><div class="cg-haut">${pepite({ t: 84, humeur: "content" })}<h1>${neuf ? "On se met d’accord ?" : "Nos conditions ont changé"}</h1>${!neuf && CONDITIONS.change ? `<p class="doux">${h(CONDITIONS.change)}</p>` : ""}${fini ? `<p class="doux">Le délai pendant lequel l’ancien texte s’appliquait est terminé. Pour continuer, il faut accepter celui-ci. Sinon, tu peux partir avec tes données.</p>` : ""}</div>
  <div class="carte cg-points">${POINTS.map(([i, t, x]) => `<div>${ico(i, 22)}<p><b>${t}</b>${x}</p></div>`).join("")}</div>
  <div class="cg-textes">${legal("conditions", "Lire les conditions générales")}${legal("confidentialite", "Lire la page Confidentialité")}</div>
  <button type="button" class="carte cg-case ${V.oui ? "ok" : ""}" role="checkbox" aria-checked="${V.oui}" data-a="accord-case"><span class="case">${ico("check", 20)}</span><span>J’ai lu les conditions générales d’utilisation et de vente, et je les accepte.</span></button>
  ${bouton("Accepter et continuer", "accord-ok", { off: !V.oui, cl: V.oui ? "plein" : "creux" })}
  ${neuf ? "" : `<div class="cg-non">${fini ? "" : bouton("Je refuse", "accord-non", { cl: "creux" })}${bouton("Sauvegarder mes données", "sauver", { cl: "creux", icone: "download" })}${fini && E.abo.source === "play" && E.abo.base !== "annuel" ? bouton("Résilier mon abonnement", "abo-gerer", { cl: "creux", icone: "external-link" }) : ""}</div>`}</section>`;
}
const finRefus = () => { const d = new Date(); d.setDate(d.getDate() + 30); const t = auj(d), paye = E.abo.actif && E.abo.expire ? auj(new Date(E.abo.expire)) : ""; return paye > t ? paye : t; };
const vueRefus = () => feuille("Tu refuses la nouvelle version", `<p>C’est ton droit. L’ancien texte continue de s’appliquer jusqu’au <b>${long(finRefus())}</b>, et l’appli marche comme avant.</p><p class="doux">Après cette date, il faudra accepter la nouvelle version pour continuer. Tu peux sauvegarder tes données et partir quand tu veux.${E.abo.actif ? " Si le nouveau texte est moins bon pour toi, tu peux aussi résilier : nous te remboursons la période qui reste." : ""}</p>`, { pied: bouton("Garder l’ancienne version", "accord-non-ok") + bouton("Revenir au texte", "fermer", { cl: "creux" }) });
function finir() { V.proteger = V.oui = V.relire = false; if (E.parcours) return rendre(); aller("choix", {}, { racine: true }); }
agir({
  "accord-case": () => { V.oui = !V.oui; vibrer(); rendre(); },
  "accord-ok": () => {
    if (!V.oui) return secouer(document.querySelector(".cg-case"));
    const premier = !vraies().accord; V.relire = false; maj(() => { vraies().accord = { version: CONDITIONS.version, date: auj(), quand: new Date().toISOString() }; });
    empreinteTexte().then((x) => x && maj(() => { const a = vraies().accord; if (a?.version === CONDITIONS.version) a.empreinte = x; }));
    if (premier && !E.parcours && !enDemo() && accueilUtile()) { V.proteger = true; return rendre(); }
    finir();
  },
  "accord-relire": () => { V.relire = true; V.oui = false; rendre(); },
  "accord-non": () => ouvrir("refus", vueRefus),
  "accord-non-ok": () => { maj(() => { vraies().accord.refus = { version: CONDITIONS.version, date: auj(), fin: refus()?.fin || finRefus() }; }); fermer("refus"); finir(); },
});
