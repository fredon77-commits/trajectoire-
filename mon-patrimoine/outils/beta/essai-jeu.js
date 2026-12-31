// Refaire le parcours des récompenses, dans la version privée seulement. Le vrai parcours est mis de côté dans E.vus.essaiJeu, puis remis tel quel.
// Seuls bougent les récompenses, l'abonnement simulé et le parcours affiché : ni les mois, ni les comptes, ni le patrimoine.
import { E, maj, auj, enDemo } from "../../app/js/etat.js";
import { agir, aller, bouton, dire, feuille, fermer, h, ico, nav, ouvrir } from "../../app/js/ui.js";
import { cheminVide, relireChemin } from "../../app/js/calculs/chemin.js";
import { CLES, ESCALES, QUETES } from "../../app/js/contenu/niveaux.js";
import { LECONS, STADES } from "../../app/js/contenu/lecons.js";
import { activerCadeau } from "../../app/js/services/achats.js";
import { ailleurs } from "../../app/js/services/ailleurs.js";

const JOUR = 864e5, copie = (x) => JSON.parse(JSON.stringify(x)), sansAbo = () => ({ actif: false, source: null, base: null, expire: null, vu: Date.now() });
export const enEssai = () => !!E.vus.essaiJeu;
/** Met le vrai parcours de côté, une seule fois : un deuxième essai repart du même vrai parcours. */
function deCote() { if (!enEssai()) E.vus.essaiJeu = copie({ le: Date.now(), parcours: E.parcours, chemin: E.chemin, abo: E.abo, coffre: !!E.vus.coffre, finAnnee: E.vus.finAnnee ?? null }); }
const neuf = () => { E.chemin = cheminVide(); E.abo = sansAbo(); delete E.vus.coffre; delete E.vus.franchis; delete E.vus.finAnnee; if (E.parcours === "patrimoine") E.parcours = "epargne"; };
const troisCles = () => { const j = auj(), t = Date.parse(`${j}T12:00:00`); const P = STADES[0].paliers, faits = Object.fromEntries(LECONS.filter((l) => P.includes(l.palier)).map((l) => [l.id, j])); E.chemin = { ...E.chemin, lues: faits, justes: faits, vus: [...P], escales: Object.fromEntries(QUETES.filter((q) => ESCALES.includes(q.id)).slice(0, CLES[1].sur).map((q) => [q.id, j])), jours: Object.fromEntries(Array.from({ length: CLES[2].sur }, (_, i) => [auj(new Date(t - i * JOUR)), 1])) }; };
/** Les mois offerts s'arrêtent dans n jours. Zéro ou moins : ils sont finis. */
const finDans = (n) => { const fin = new Date(Date.now() + n * JOUR - 6e4).toISOString(), le = new Date(Date.parse(fin) - 61 * JOUR).toISOString(); E.chemin = { ...E.chemin, cadeau: { le, sorte: "seul", fin } }; E.abo = { ...E.abo, expire: fin }; };

/** Les quatre moments à essayer. */
export const MOMENTS = {
  zero: ["life-buoy", "Repartir de zéro", "Aucune clé, plus de mois offerts.", () => neuf()],
  cles: ["key-round", "Avoir les trois clés", "Le coffre est prêt à s’ouvrir.", () => { neuf(); troisCles(); }],
  fin: ["clock", "Arriver à 3 jours de la fin", "Pour voir le compte à rebours.", () => { neuf(); troisCles(); activerCadeau(); finDans(3); }],
  fini: ["check", "Voir la fin des 2 mois", "Le badge reste, l’accès s’arrête.", () => { neuf(); troisCles(); activerCadeau(); finDans(0); }],
};
/** Lance un moment. */
export function essayer(v) { const m = MOMENTS[v]; if (!m || enDemo()) return false; maj(() => { deCote(); m[3](); }); return true; }
/** Remet le vrai parcours, comme il était avant le premier essai. */
export function remettre() {
  const x = E.vus.essaiJeu; if (!x || enDemo()) return false;
  maj(() => { E.chemin = relireChemin(x.chemin); E.abo = x.abo; E.parcours = x.parcours; for (const k of ["coffre", "finAnnee"]) if (x[k]) E.vus[k] = x[k]; else delete E.vus[k]; delete E.vus.essaiJeu; }); return true;
}
const vue = () => feuille("Retester les récompenses", `<p class="doux">Rien que dans ta version. Tes comptes, tes mois et ton patrimoine ne bougent pas. Pendant l’essai, l’onglet Patrimoine se cache, comme chez un nouvel arrivant.</p>
  <div class="carte rangs">${Object.entries(MOMENTS).map(([v, [i, t, s]]) => `<button class="rang" data-a="jeu-essai" data-v="${v}">${ico(i, 22)}<span><b>${t}</b><small>${s}</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div><p class="aide">${ico("info", 16)} <span>Tes mois déjà remplis comptent aussi : certains pas peuvent être déjà faits.</span></p>`, { pied: enEssai() ? bouton("Remettre mon vrai parcours", "jeu-remettre", { icone: "undo-2" }) : "" });
agir({
  "jeu-ouvrir": () => { if (enDemo()) return dire("Quitte d’abord la démo.", { ton: "non" }); ouvrir("jeu-essai", vue); },
  "jeu-essai": (d) => { if (!essayer(d.v)) return; fermer("jeu-essai"); if (nav.page !== "recompenses") aller("recompenses"); dire(`Essai : ${h(MOMENTS[d.v][1]).toLowerCase()}`); },
  "jeu-remettre": () => { fermer("jeu-essai"); if (remettre()) { aller("mois", {}, { racine: true }); dire("Ton vrai parcours est de retour"); } },
});
export function brancherEssaiJeu() {
  const avant = ailleurs.essais, rangee = (rang) => (enDemo() ? "" : rang("flask-conical", 6, "Retester les récompenses", enEssai() ? "Essai en cours" : "Rien que dans ta version", "jeu-ouvrir"));
  ailleurs.essais = (rang) => `${avant?.(rang) || ""}${rangee(rang)}`;
  ailleurs.recompenses = () => (enDemo() ? "" : `<div class="carte ap-pas-seul" data-k="jeu-essai" style="display:grid;gap:12px;padding-block:16px"><b>Rien que dans ta version</b><p class="doux">Rejoue ce parcours comme un nouvel arrivant, puis remets le tien.</p>${bouton("Retester les récompenses", "jeu-ouvrir", { cl: "creux", icone: "flask-conical" })}${enEssai() ? bouton("Remettre mon vrai parcours", "jeu-remettre", { icone: "undo-2" }) : ""}</div>`);
  ailleurs.bande = () => (enEssai() ? `<div class="demo-bande" data-k="jeu-bande"><span>${ico("flask-conical", 16)} Essai des récompenses</span><button data-a="jeu-remettre">Remettre</button></div>` : "");
}
