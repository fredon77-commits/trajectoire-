// Le même Mon Cap sur le téléphone, la tablette et l'ordinateur du propriétaire de la page : ses chiffres sont aussi gardés dans la base privée de la page (règle « owner » : lui seul).
// Une fiche posée dans cette base (depart/partage), que lui seul peut lire, allume tout ceci. Chez quelqu'un d'autre, rien ne s'allume et rien ne part.
import * as Etat from "../../app/js/etat.js";
import { h, ico, agir, bouton, rendre, nav, dire, eur, ouvrir, fermer, feuille, aller, pluriel, vibrer } from "../../app/js/ui.js";
import * as Coffre from "../../app/js/services/coffre.js";
import { garder } from "../../app/js/services/versions.js";
import { FAQ } from "../../app/js/contenu/faq.js";
import { ailleurs } from "../../app/js/services/ailleurs.js";
import { sources } from "../../app/js/services/cours.js";
import { aDemander } from "../../app/js/ecrans/accord.js";
import { enEtat, enParts, resume, vide } from "./parts.js";
import { moteur } from "./moteur.js";

const CLE = "mon-patrimoine:partage", SALE = "mon-patrimoine:partage-reste", GOMME = "mon-patrimoine:partage-gomme", LS = () => Coffre.etagere(globalThis.localStorage);
const S = { m: null, etat: "", vus: 0, geste: false, tard: false };
const brut = { lire: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, ecrire: (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* plein */ } } };
const lireBase = () => { try { const x = JSON.parse(LS().getItem(CLE)); return x && typeof x === "object" && !Array.isArray(x) ? x : null; } catch { return null; } };
/** « tablette », « téléphone » ou « ordinateur » : pour dire d'où vient une version. */
export const quel = () => { const doigt = globalThis.matchMedia?.("(pointer: coarse)")?.matches, c = Math.min(globalThis.screen?.width || 0, globalThis.screen?.height || 0); return !doigt ? "ordinateur" : c >= 600 ? "tablette" : "téléphone"; };
const DEPUIS = { ordinateur: "un ordinateur", tablette: "une tablette", téléphone: "un téléphone" };

const ferme = () => Coffre.ferme() || document.documentElement.hasAttribute("data-verrou"), saisie = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
// L'écran ne change pas pendant que la personne écrit, choisit ou importe. neuf : rien n'est encore rempli ici, la page d'accueil peut laisser la place.
const libre = (neuf) => !Etat.enDemo() && !ferme() && !nav.feuilles.some((f) => !f.sort) && !saisie() && (neuf || !["importer", "baguette", "scan", "finary", "intro", "accord"].includes(nav.page));

function poser(P, { neuf = false, avant = null } = {}) {
  const vieux = Etat.E, x = Etat.relire(enEtat(P, neuf ? { ...Etat.neuf(), reglages: vieux.reglages, salon: vieux.salon } : vieux));
  if (!neuf) { Etat.poser(x); if (!vieux.parcours && x.parcours) aller("mois", {}, { racine: true }); if (!S.vus++) dire("Repris de ton autre appareil"); return; }
  // Ce que cet appareil avait reste dans la baguette, pour y revenir.
  if (avant && !vide(vieux)) garder(Object.assign(() => null, { paire: () => [enEtat(avant, vieux), JSON.parse(JSON.stringify(x))] }), { quoi: "Ce qu’il y avait sur cet appareil" });
  Etat.remplacer(x); Etat.poser(x); S.vus++; aller(x.parcours ? "mois" : "accueil", {}, { racine: true }); if (x.parcours) dire("Tes chiffres sont là, comme sur ton autre appareil");
}
function surEtat(e) {
  const avant = S.etat; S.etat = e; if (e === "ok" && brut.lire(SALE) === null && avant === "envoi" && !brut.lire(CLE + "-vu")) { brut.ecrire(CLE + "-vu", "1"); dire("Tes chiffres suivent maintenant sur tous tes appareils"); }
  if (["choix", "efface"].includes(e)) demander(); else if (["choix", "efface"].includes(avant)) fermer("partage-choix"); rendre();
}
/** La question s'ouvre d'elle-même une fois par jour au plus, quand l'écran est libre. Ensuite, elle attend dans « Mes appareils ». */
function demander() { if (S.tard || brut.lire(`${CLE}-tard`) === Etat.auj() || !["choix", "efface"].includes(S.etat)) return; if (!libre(true) || aDemander() || document.visibilityState !== "visible") return void setTimeout(demander, 800); S.tard = true; brut.ecrire(`${CLE}-tard`, Etat.auj()); ouvrir("partage-choix", S.etat === "choix" ? choix : gomme); }

const quand = (t) => { if (!t) return ""; const d = new Date(t), j = Etat.auj(d); return `${j === Etat.auj() ? "aujourd’hui" : `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`; };
const dedans = (r) => [r.mois && pluriel(r.mois, "mois", "mois"), r.charges && pluriel(r.charges, "charge fixe", "charges fixes"), r.depenses && pluriel(r.depenses, "dépense notée", "dépenses notées"), r.placements && pluriel(r.placements, "placement")].filter(Boolean).join(", ") || "Presque rien";
const poids = (r) => r.mois * 5 + r.charges + r.depenses + r.placements * 2;
function choix() {
  const P = S.m?.distant(), la = P && resume(enEtat(P, Etat.vraies())), ici = resume(Etat.vraies()); if (S.etat !== "choix" || !la) return "";
  const carte = (a, titre, sous, r, plus) => `<button class="carte pg-choix" data-a="${a}"><span><b>${titre}</b>${plus ? `<em>La plus remplie</em>` : ""}</span><small>${sous}</small><span class="pg-dedans">${dedans(r)}</span></button>`;
  return feuille("Quelle version garder ?", `<p>Tes appareils n’ont pas la même chose. Touche la version qui est juste : elle ira partout.</p>
  ${carte("partage-ici", `Celle de cet ${quel() === "ordinateur" ? "ordinateur" : "appareil"}`, "Ce que tu vois en ce moment", ici, poids(ici) > poids(la))}${carte("partage-la", "Celle de ton compte Claude", `Enregistrée ${quand(S.m.quand())}${DEPUIS[S.m.par()] ? `, depuis ${DEPUIS[S.m.par()]}` : ""}`, la, poids(la) > poids(ici))}
  <p class="aide">${ico("info", 16)} <span>L’autre version n’est pas perdue : tu peux y revenir avec la baguette, « Revenir à la version précédente ».</span></p>`, { pied: bouton("Choisir plus tard", "fermer", { cl: "creux" }) });
}
const gomme = () => (S.etat !== "efface" ? "" : feuille("Effacer ici aussi ?", `<p>Tu as tout effacé sur un autre appareil. Ici, tes chiffres sont encore là.</p><p>Si tu les gardes, ils reviendront sur tous tes appareils.</p>`, { pied: bouton("Garder mes chiffres", "partage-ici", { icone: "check" }) + bouton("Effacer ici aussi", "partage-la", { cl: "creux rouge", icone: "trash-2" }) }));

const LIGNE = { "": "Je cherche ton compte Claude…", debut: "Je cherche ton compte Claude…", ok: "Pareils partout", envoi: "Enregistrement…", attente: "En attente du réseau", choix: "À toi de choisir la version à garder", efface: "À toi de répondre", refus: "Arrêté : l’enregistrement est refusé", plein: "Arrêté : l’espace est plein", coupe: "Arrêté : recharge la page", pause: "En pause pendant la démo" };
const AIDE = { attente: "Je n’arrive pas à joindre ton compte Claude. Ce que tu notes est gardé ici, et partira dès que le réseau revient.", refus: "Cette page n’a pas le droit d’enregistrer dans ton compte. Vérifie que tu es connecté à ton compte Claude.", plein: "L’espace de cette page est plein. Tes chiffres restent sur cet appareil.", coupe: "Le lien avec ton compte Claude s’est coupé. Tes chiffres sont gardés ici : recharge la page pour continuer." };
function vue() {
  const q = ["choix", "efface"].includes(S.etat);
  return feuille("Mes appareils", `<div class="carte constat ${AIDE[S.etat] || q ? "alerte" : ""}">${ico(S.etat === "ok" ? "check" : q || AIDE[S.etat] ? "triangle-alert" : "refresh-cw", 22)}<div><b>${LIGNE[S.etat] || ""}</b>${S.m?.quand() ? `<p>Dernier enregistrement ${quand(S.m.quand())}.</p>` : ""}</div></div>${AIDE[S.etat] ? `<p>${AIDE[S.etat]}</p>` : ""}
  <p>Ce que tu changes ici se retrouve sur ton téléphone, ta tablette et ton ordinateur. Ouvre le même lien, avec le même compte Claude.</p>
  <p class="aide">${ico("info", 16)} <span>Pour ça, tes chiffres sont aussi gardés dans ton compte Claude, avec cette page.${Coffre.chiffre() ? " Ton mot de passe protège cet appareil, pas cette copie." : ""}</span></p>
  <p class="aide">${ico("smartphone", 16)} <span>Chaque appareil garde pour lui l’apparence, les montants cachés, le mot de passe et tes conversations avec Pépite.</span></p>`, { pied: q ? bouton("Répondre", "partage-choisir") : ["refus", "plein", "coupe"].includes(S.etat) ? "" : bouton("Vérifier maintenant", "partage-voir", { cl: "creux", icone: "refresh-cw" }) });
}
const repondre = (ici) => {
  const P = S.m.distant(), e = S.etat; fermer("partage-choix"); fermer("partage"); vibrer();
  if (e === "choix" && ici && P) garder(Object.assign(() => null, { paire: () => [enEtat(P, Etat.vraies()), JSON.parse(JSON.stringify(Etat.vraies()))] }), { quoi: "Ce qu’il y avait dans ton compte Claude" });
  S.m.choisir(ici); if (ici) dire("Cette version va partir sur tous tes appareils"); else if (e === "efface") dire("C’est effacé ici aussi");
};
agir({ partage: () => ouvrir("partage", vue), "partage-choisir": () => { fermer("partage"); ouvrir("partage-choix", S.etat === "choix" ? choix : gomme); }, "partage-ici": () => repondre(true), "partage-la": () => repondre(false), "partage-voir": () => { S.m?.ecouter(); dire("Je regarde…"); } });

// Ce que le site dit d'habitude (« tout reste sur ton appareil ») n'est plus vrai une fois le partage allumé.
const DITS = [["Oui, elles restent chez toi. Tes comptes et tes dépenses sont gardés dans ton navigateur, sur ton appareil. Ils ne partent sur aucun serveur, nous ne pouvons pas les voir, et rien n’est jamais vendu.", "Tes comptes et tes dépenses sont gardés sur tes appareils, et dans ton compte Claude avec cette page, pour te suivre partout. Rien n’est jamais vendu."], ["Tes comptes et tes dépenses restent sur ton appareil : nous ne pouvons même pas les voir.", "Tes comptes et tes dépenses sont sur tes appareils et dans ton compte Claude."], ["tes chiffres sont rangés sur ton appareil et Pépite", "tes chiffres sont aussi sur ton appareil et Pépite"], ["Comme tout est sur ton appareil, pense à faire une sauvegarde chaque mois.", "Ce que tu notes sans réseau rejoint tes autres appareils dès qu’il revient."]];
export const accorderFaq = (L = FAQ) => { let n = 0; for (const f of L) for (const [a, b] of DITS) if (f.r.includes(a)) { f.r = f.r.replace(a, b); n++; } return n; };

/** Allume le partage si la personne est la propriétaire de la page. Rend vrai s'il est allumé. */
export async function brancherPartage() {
  let db; try { db = await globalThis.claude?.use?.("db"); if (!db) return false; const s = await db.doc("depart/partage").get(); if (!s.exists || s.data()?.oui !== true) return false; } catch { return false; }
  Coffre.quandOuvert(() => {
    S.m = moteur({
      col: db.collection("sync"), qui: quel(), base: lireBase(), libre, vide: (P) => vide(enEtat(P, Etat.vraies())), dire: surEtat, poser,
      lire: () => (Etat.enDemo() || ferme() ? null : enParts(Etat.vraies())), garder: (B) => { try { LS().setItem(CLE, JSON.stringify(B)); } catch { /* mémoire pleine : on redemandera à la base */ } },
      sale: (v) => (v === undefined ? brut.lire(SALE) !== null : brut.ecrire(SALE, v ? "1" : null)), efface: () => brut.ecrire(GOMME, null),
      choc: (la, sortie) => garder(Object.assign(() => null, { paire: () => [enEtat(la, Etat.vraies()), enEtat(sortie, Etat.vraies())] }), { quoi: "Le mois rempli sur ton autre appareil" }),
    });
    const g = +brut.lire(GOMME); if (g) S.m.vider(g); S.m.ecouter();
  });
  // Un changement que la personne a fait elle-même l'emporte sur ce qui vient d'ailleurs. Ce que le site recalcule tout seul en s'ouvrant, non.
  for (const e of ["pointerdown", "keydown"]) addEventListener(e, () => { S.geste = true; }, { capture: true, passive: true });
  Etat.abonner(() => { if (Etat.enDemo() || !S.m) return; if (S.geste) brut.ecrire(SALE, "1"); S.m.bouge(); });
  document.addEventListener("visibilitychange", () => S.m?.tour()); // en partant, ce qui reste s'envoie ; en revenant, on rattrape
  setInterval(() => { if (document.visibilityState === "visible") S.m?.tour(); }, 2e4); // ce que Pépite note sans rien afficher
  Coffre.suivre((quoi) => { if (quoi === "efface" && S.m) { const t = Date.now(); for (const k of [CLE, SALE]) brut.ecrire(k, null); brut.ecrire(GOMME, String(t)); S.m.vider(t); } });
  accorderFaq(); ailleurs.effacer = " et de ton compte Claude"; ailleurs.ligne = (rang) => rang("smartphone", 3, "Mes appareils", LIGNE[S.etat] || "", "partage");
  sources.push({ id: "partage", icone: "smartphone", nom: "Mes appareils", action: "partage", detail: () => (Etat.enDemo() ? null : LIGNE[S.etat] || "") }); return true;
}
export const etatPartage = S;
