import { ailleurs } from "../services/ailleurs.js";
import { E, maj, neuf, relire, remplacer, enDemo, vraies, quitterDemo, premium, parcours, auj, memoire, stockagePlein, compteNom, bilanDe, moisReel } from "../etat.js";
import { h, ico, agir, bouton, aller, rendre, dire, vibrer, ouvrir, fermer, feuille, champ, inter, segments, confirmer, pastille, texte, dateCourte, pluriel, nav } from "../ui.js";
import { selon, sansIA } from "../sans-ia.js"; import { carteBascule } from "./bascule.js";
import { pepite } from "../pepite.js";
import { CONFIG } from "../config.js";
import { PARCOURS } from "./intro.js";
import { ligneAccord } from "./accord.js";
import * as Rappels from "../services/rappels.js";
import { niveau } from "./pepite-accueil.js";
import { greffon } from "../services/natif.js";
import { enregistrer as fichier, lireFichier } from "../services/fichiers.js";
import { decaler } from "../calculs/budget.js";
import { avancer } from "../calculs/chemin.js";
import { resteCadeau } from "../calculs/niveaux.js";
import { vente } from "../services/achats.js";
import { motRecompenses } from "./recompenses.js";
import { lignesExport, texteCsv } from "../calculs/tableau-export.js";
import { legal } from "./legal.js";
import { enLigne, salon } from "../services/api.js";
import * as IA from "../services/ia.js";
import * as Verrou from "../services/verrou.js";
import { ligneProteger } from "./connexion.js";
import * as Fils from "../services/conversations.js";

const rang = (icone, teinte, titre, sous, a, d = "") => `<button class="rang" data-a="${a}" ${d}>${pastille(icone, teinte, 40)}<span><b>${titre}</b>${sous ? `<small>${sous}</small>` : ""}</span>${ico("chevron-right", 18)}</button>`;

/** La personne elle-même, avec son vrai parcours : dans la démo, les paliers restent les siens. */
export const moi = () => (enDemo() ? { ...vraies(), chemin: E.chemin } : { ...E, parcours: parcours() });
// Les pages qui comptent pour « Explorateur », dites par leur nom : on sait laquelle ouvrir.
const PAGES_VUES = [["bilan", "Bilan"], ["mes-chiffres", "Mes chiffres"], ["mes-abos", "Mes abonnements"], ["recherche", "la loupe"], ["scan", "Vérifier"], ["baguette", "la baguette"], ["aide", "l’aide"]], PAGES_PAT = [["simuler", "Simuler"], ["fiscalite", "Fiscalité"], ["frais", "Frais"], ["impots", "Mes impôts"]];
const encorePages = (vues) => [...PAGES_VUES, ...(parcours() === "patrimoine" ? PAGES_PAT : [])].filter(([k]) => !vues[k] && !(sansIA() && k === "baguette")).slice(0, 2).map(([, t]) => t).join(", ");
export function medailles() {
  const e = moi(), S = [...e.serie.mois].sort(); let suite = 0; for (let k = S[S.length - 1]; k && S.includes(k); k = decaler(k, -1)) suite++;
  const gen = Object.values(e.mois).filter((m) => m.genere), c = E.chemin, lecons = Object.keys(c.lues).length, gestes = Object.keys(c.faits).length, pages = Object.keys(c.escales).length, quiz = Object.keys(e.vus.quizFiscal || {}).length, ops = Object.values(e.mois).flatMap((m) => m.depenses.flatMap((d) => d.ops || [])), jours = new Set(ops.map((o) => o.date)).size, verts = gen.filter((m) => m.cle < moisReel() && bilanDe(m).fin >= 0).length;
  const L = [["flag", "Premier mois", "Générer ton premier mois", gen.length >= 1], ["flame", "Trois d’affilée", `Trois mois de suite${suite && suite < 3 ? ` · ${suite}/3` : ""}`, suite >= 3], ["notebook-pen", "Carnet tenu", `Noter tes dépenses 10 jours en tout${jours < 10 ? ` · ${jours}/10` : ""}`, jours >= 10], ["sun", "Dans le vert", `Trois mois qui finissent bien${verts < 3 ? ` · ${verts}/3` : ""}`, verts >= 3], ["trophy", "Une année entière", `Douze mois préparés sur le site${gen.length < 12 ? ` · ${gen.length}/12` : ""}`, gen.length >= 12], ["book-open", "Dix leçons", `Valider dix leçons${lecons < 10 ? ` · ${lecons}/10` : ""}`, lecons >= 10], ["leaf", "Trois gestes", `Faire trois petits gestes${gestes < 3 ? ` · ${gestes}/3` : ""}`, gestes >= 3], ["compass", "Explorateur", `Ouvrir sept pages du site${pages < 7 ? ` · ${pages}/7${encorePages(c.escales) ? `. Essaie : ${encorePages(c.escales)}` : ""}` : ""}`, pages >= 7]]; // la même liste dans les trois parcours : un badge en vue ne disparaît pas quand on monte
  for (const x of L) if (c.badges?.[x[0]]) x[3] = true; // un badge gagné reste gagné, même après un mois sauté
  if (parcours() === "patrimoine" || quiz) L.push(["landmark", "Curieux des impôts", `Répondre à trois questions d’impôt${quiz < 3 ? ` · ${quiz}/3` : ""}`, quiz >= 3]);
  // Le badge des 2 mois offerts : devant une fois gagné, avec les jours qui restent.
  const R = resteCadeau(c.cadeau, Date.now()); if (R) L.unshift(["gift", "2 mois offerts", R.etat === "fini" ? "Gagnés et utilisés" : R.etat === "avant" ? "Gagnés, ils arrivent" : `Encore ${pluriel(R.jours, "jour")}`, true, R]); else if (vente()) L.push(["gift", "2 mois offerts", parcours() === "budget" ? "Ouvrir le coffre, au parcours suivant" : selon("Ouvrir le coffre de Pépite", "Ouvrir le coffre du bord"), false]);
  return { suite: S.at(-1) >= decaler(moisReel(), -1) ? suite : 0, L }; // une série arrêtée ne se dit plus au présent
}
const PRESENCE = { discrete: "Elle attend que tu l’appelles.", normale: "Une idée par jour, quand elle sert vraiment.", presente: "Elle te propose tout ce qui peut t’aider, sujet par sujet." };
function reglagesPepite() {
  const n = niveau(), app = Rappels.possible(), coupees = Object.keys(E.vus.pepite?.non || {}).length;
  // Sans IA, il reste les rappels : ils viennent d'un calcul, et ils se règlent ou se taisent pareil.
  if (sansIA()) return `<h2 class="h3">Rappels</h2><div class="carte reglages"><div class="champ"><span class="et">Les idées du jour</span>${segments("pep-niveau", [["discrete", "Aucune"], ["normale", "Une par jour"], ["presente", "Toutes"]], n, { nom: "Les idées du jour" })}<small>Un calcul sur tes chiffres, fait ici : une charge qui tombe, un solde qui date.</small></div>${!app ? "" : inter("pep-prevenir", E.reglages.notifs && n !== "discrete", "Me prévenir au bon moment", { aide: "Une notification, jamais de montant dedans" }) + inter("rappel", E.reglages.rappel, "Me rappeler chaque mois", { aide: E.reglages.rappel ? `Le ${E.reglages.rappel} à 18 h 30` : "Le jour où ta paye arrive" })}${coupees ? bouton(`Revoir les idées coupées (${coupees})`, "pep-reentendre", { cl: "creux", icone: "lightbulb" }) : ""}</div>`;
  return `<h2 class="h3">Pépite</h2><div class="carte reglages"><div class="champ"><span class="et">Sa présence</span>${segments("pep-niveau", [["discrete", "Discrète"], ["normale", "Normale"], ["presente", "Très présente"]], n, { nom: "Présence de Pépite" })}<small>${PRESENCE[n]}</small></div>
  ${!app ? "" : inter("pep-prevenir", E.reglages.notifs && n !== "discrete", "Me prévenir au bon moment", { aide: n === "discrete" ? "Seulement si elle n’est pas « Discrète »" : "Une notification, jamais de montant dedans" }) + inter("rappel", E.reglages.rappel, "Me rappeler chaque mois", { aide: E.reglages.rappel ? `Le ${E.reglages.rappel} à 18 h 30` : "Le jour où ta paye arrive" })}
  ${greffon("CerveauLocal") ? inter("pep-ia", E.reglages.iaTelephone, "M’aider avec l’IA de ton téléphone", { aide: "Quand je ne comprends pas une phrase. Ta phrase reste sur ton appareil, mais Google reçoit des mesures techniques d’usage." }) : ""}
  ${IA.accordee() || IA.possible() ? inter("ia-connecter", IA.accordee(), IA.accordee() ? `Mon IA : ${h(IA.nom())}` : "Connecter mon IA", { aide: IA.accordee() ? "Connectée. Tu peux écrire à Pépite. Touche pour régler ou débrancher." : "Pour écrire à Pépite et lui poser toutes tes questions. Sans IA, elle te guide avec des choix à toucher." }) : bouton("Utiliser mon IA", "ia-connecter", { cl: "creux", icone: "plug" })}${coupees ? bouton(`Réentendre les idées coupées (${coupees})`, "pep-reentendre", { cl: "creux", icone: "lightbulb" }) : ""}</div>`;
}
export function plus() {
  const p = PARCOURS.find((x) => x.id === parcours()), { suite } = medailles(), A = avancer(moi());
  return `<section class="page-plus"><div class="p-haut">${pepite({ t: 70, humeur: "content" })}<div><h1>${E.prenom ? h(E.prenom) : "Plus"}</h1><small>Parcours « ${p?.nom || ""} »${suite > 1 ? ` · ${suite} mois d’affilée` : ""}</small></div></div>
  ${enDemo() ? `<div class="carte constat alerte">${ico("play", 22)}<div><b>Tu es dans la démo</b><p>Rien de ce que tu changes ici n’est gardé.</p></div></div>` : ""}
  ${!memoire() ? `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>Rien ne sera gardé</b><p>Ce navigateur bloque l’enregistrement. Sauvegarde tes données avant de fermer.</p></div></div>` : stockagePlein() ? `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>Mémoire pleine</b><p>Le dernier changement n’a pas pu être enregistré. Fais une sauvegarde.</p></div></div>` : ""}
  ${carteBascule()}
  <div class="carte rangs">${parcours() === "patrimoine" && E.actifs.length ? rang("clock", 5, "Historique", "Mon patrimoine hier, il y a un mois, un an…", "hi-ouvrir", 'data-v="tout"') : ""}${rang("landmark", 8, "Mes impôts", "Ta tranche, tes cases, les dates", "impots")}${rang("signpost", 3, "La boussole des prix", "Tu avances ou tu recules, face aux prix ?", "aller", 'data-v="boussole"')}${rang("scale", 3, "Revoir mes charges", "Mes abonnements, mes contrats, les prix", "aller", 'data-v="revoir"')}${rang("trophy", 4, "Mes récompenses", motRecompenses(), "aller", 'data-v="recompenses"')}${parcours() !== "patrimoine" ? "" : rang("graduation-cap", 3, selon("Apprendre avec Pépite", "Apprendre"), `Niveau ${A.stade.nom}, palier ${A.ici.rang} sur ${A.paliers.length}`, "aller", 'data-v="apprendre"')}${rang("circle-question-mark", 1, "Questions fréquentes", parcours() === "budget" ? "Budget et site" : "Budget, impôts, bourse, site", "aller", 'data-v="aide"')}${rang("mail", 5, "Nous écrire", CONFIG.mail, "contact")}</div>
  <div class="carte rangs">${ailleurs.connexions?.(rang) || ""}${ailleurs.essais?.(rang) || ""}${rang("signpost", 4, "Changer de parcours", p?.nom || "", "aller", 'data-v="choix"')}${parcours() !== "budget" || premium() ? rang("crown", 7, "Mon abonnement", E.abo.actif && premium() ? (E.abo.base === "offert" ? `2 mois offerts, jusqu’au ${dateCourte(auj(new Date(E.abo.expire)))}` : E.abo.source === "simulation" ? "Simulation en cours" : "Actif") : "Voir ce qu’il ouvre", "aller", 'data-v="abonnement"') : ""}${premium() ? rang("file-up", 2, "Importer mes documents", selon("Relevés, captures, placements", "Relevés, tableaux, placements"), "importer", 'data-v="releve"') : ""}${premium() && Object.keys(E.appris?.marchands || {}).length ? rang("lightbulb", 5, "Mes règles", selon("Ce que Pépite range toute seule", "Ce qui se range tout seul"), "regles") : ""}</div>
  <h2 class="h3" data-k="reglages">Réglages</h2><div class="carte reglages">${champ("Mon prénom", texte("prenom", E.prenom, { ph: "Ton prénom", max: 24, auto: "given-name" }))}<div class="champ"><span class="et">Apparence</span>${segments("theme", [["auto", "Auto"], ["clair", "Clair"], ["sombre", "Sombre"]], E.reglages.theme, { nom: "Apparence" })}</div><div class="champ" data-k="taille"><span class="et">Taille des caractères</span>${segments("taille", [["", "Normale"], ["gros", "Grande"], ["tres", "Très grande"]], E.reglages.taille || "", { nom: "Taille des caractères" })}</div>
  ${inter("vibre", E.reglages.vibre, "Petites vibrations")}${inter("jeux", E.reglages.jeux !== false, "Petits jeux", { aide: "La devinette du jour, ton mois raconté, le petit chiffre du lundi. Tes calculs ne changent pas." })}${parcours() === "budget" ? "" : inter("niveaux-montrer", E.reglages.niveaux !== false, "Grades, quêtes et coffre", { aide: "C’est facultatif. Coupé, il reste les paliers et les badges." })}</div>
  ${reglagesPepite()}
  <h2 class="h3">Protéger</h2><div class="carte rangs">${ligneProteger(rang)}</div>
  <h2 class="h3" data-k="donnees">Mes données</h2>${enDemo() ? `<p class="aide">${ico("info", 16)} Quitte la démo pour sauvegarder, restaurer ou effacer tes vraies données.</p>` : `<div class="carte rangs">${ailleurs.ligne?.(rang) || ""}${rang("download", 3, "Sauvegarder mes données", E.sauvegarde ? `Dernière sauvegarde le ${dateCourte(E.sauvegarde)}` : "Un fichier à garder en lieu sûr", "sauver")}${rang("upload", 1, "Restaurer une sauvegarde", "", "restaurer")}${premium() ? rang("sheet", 2, "Exporter en tableau", parcours() === "budget" ? "Tes mois, au format CSV" : "Mois et patrimoine, au format CSV", "exporter") : ""}${!CONFIG.communaute && enLigne() && E.salon.compte ? rang("users", 6, "Supprimer mon profil en ligne", selon("L’identifiant de Pépite en ligne", "L’identifiant de ce site"), "profil-partir") : ""}${rang("trash-2", 8, "Tout effacer", "", "effacer")}</div>`}
  <div class="liens" data-k="legal">${legal("confidentialite")}${legal("conditions")}${legal("sources")}</div><p class="signature"><img src="img/logo.svg" alt="" width="40" height="40"><span>Va loin sans ramer.</span></p><p class="petites-lignes">${ligneAccord()} Mon Cap ${CONFIG.version}. Icônes Lucide, polices Inter et Source Serif 4.</p></section>`;
}
// Le fichier peut être envoyé n'importe où : il ne contient ni la clé du salon ni l'abonnement. En démo, on sauvegarde les vraies données.
const aSauver = () => { const v = vraies(), { abo, ...x } = v; return { ...x, salon: { ...v.salon, jeton: null, ...(enLigne() ? { compte: null } : {}) } }; };
const sauvegarder = async () => { try { await fichier(`mon-cap-${auj()}.json`, JSON.stringify(aSauver(), null, 1)); maj(() => { vraies().sauvegarde = Date.now(); }); dire("Sauvegarde prête"); } catch (x) { if (!/cancel|annul|abort/i.test(String(x?.message))) dire("La sauvegarde n’a pas pu être créée ici.", { ton: "non" }); } };
// Mettre une sauvegarde à la place de tout, ou repartir de zéro. L'abonnement ne part pas avec une sauvegarde, et l'accord pour l'IA se redemande.
export function remettre(x) { x.abo = E.abo; x.accord = E.accord; x.reglages.rappel = E.reglages.rappel; x.reglages.notifs = E.reglages.notifs; if (sansIA()) x.reglages.sansIA = true; Object.assign(x.reglages, { enligne: null, iaOui: null, iaLe: null }); if (enLigne() || E.salon.compte) x.salon = E.salon; remplacer(x); maj(); aller(x.parcours ? "mois" : "choix", {}, { racine: true }); dire("Données restaurées"); }
export function repartir() { const x = neuf(); Rappels.retirer().catch(() => {}); Rappels.couper().catch(() => {}); Verrou.effacer(); Fils.oublier(); remplacer(x); maj(); aller("accueil", {}, { racine: true }); }
let jour = 1;
agir({
  medailles: () => aller("recompenses"),
  taille: (d) => { vibrer(8); maj(() => { if (d.o) E.reglages.taille = d.o; else delete E.reglages.taille; }); },
  theme: (d) => maj(() => { E.reglages.theme = d.o; }), discret: () => { vibrer(8); maj(() => { E.reglages.discret = !E.reglages.discret; }); }, vibre: () => { maj(() => { E.reglages.vibre = !E.reglages.vibre; }); vibrer(); },
  rappel: () => { if (!Rappels.possible()) return dire("Mets un rappel dans l’agenda de ton téléphone, le jour de ta paye."); if (E.reglages.rappel) return Rappels.retirer().then(() => dire("Rappel retiré")); jour = 1; ouvrir("rappel", () => feuille("Me rappeler chaque mois", `<p class="doux">Ta paye arrive quel jour, en général ?</p><div class="jours">${Array.from({ length: 28 }, (_, i) => `<button class="${jour === i + 1 ? "on" : ""}" data-a="rappel-jour" data-v="${i + 1}">${i + 1}</button>`).join("")}</div>`, { pied: bouton("Activer le rappel", "rappel-ok", { icone: "bell" }) })); },
  "rappel-jour": (d) => { jour = +d.v; rendre(); }, "rappel-ok": async () => { let ok = false; try { ok = await Rappels.poser(jour); } catch { /* refusé */ } fermer("rappel"); dire(ok ? `Rappel le ${jour} de chaque mois` : "Autorise les notifications dans les réglages du téléphone.", ok ? {} : { ton: "non" }); },
  "pep-niveau": (d) => { vibrer(8); maj(() => { E.reglages.pepite = d.o; }); },
  "pep-prevenir": async () => { if (niveau() === "discrete") return dire(selon("Passe d’abord Pépite sur « Normale ».", "Choisis d’abord « Une par jour ».")); if (E.reglages.notifs) return Rappels.couper(); const ok = await Rappels.autoriser().catch(() => false); dire(ok ? "Promis, je te préviens" : "Autorise les notifications dans les réglages du téléphone.", ok ? {} : { ton: "non" }); },
  "pep-ia": async () => {
    if (E.reglages.iaTelephone) return maj(() => { E.reglages.iaTelephone = false; }); const G = greffon("CerveauLocal"), e = await G.etat({ accord: true }).catch(() => null);
    if (e?.etat === "telechargeable") G.telecharger({ accord: true }).catch(() => {}); else if (e?.etat !== "pret") return dire("Ton téléphone n’a pas cette IA.", { ton: "non" });
    maj(() => { E.reglages.iaTelephone = true; }); dire(e.etat === "pret" ? "C’est activé" : "Elle se télécharge, ça peut prendre un moment");
  },
  "pep-reentendre": () => { maj(() => { E.vus.pepite = { ...E.vus.pepite, non: {} }; }); dire(selon("Elle reparlera de tout", "Toutes les idées reviennent")); },
  sauver: sauvegarder,
  restaurer: () => { if (enDemo()) return dire("Quitte d’abord la démo.", { ton: "non" }); const i = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json" }); i.onchange = async () => { const f = i.files?.[0]; if (!f) return; let x; try { x = relire(await lireFichier(f)); } catch { return dire("Ce fichier n’est pas une sauvegarde Mon Cap.", { ton: "non" }); } confirmer({ titre: "Restaurer cette sauvegarde ?", texte: `Elle contient ${Object.keys(x.mois).length} mois${x.actifs.length ? ` et ${pluriel(x.actifs.length, "ligne")} de patrimoine` : ""}. Elle remplace tout ce qui est sur le site, sauf tes ${selon("conversations avec Pépite", "anciennes conversations")}.`, oui: "Restaurer", ton: "plein" }, () => remettre(x)); }; i.click(); },
  exporter: async () => {
    try { await fichier(`mon-cap-${auj()}.csv`, texteCsv(lignesExport({ ...E, parcours: parcours() }, { jour: auj(), compteNom, bilanDe })), "text/csv;charset=utf-8"); dire("Tableau prêt"); } catch { dire("L’export n’a pas pu être créé ici.", { ton: "non" }); }
  },
  effacer: () => {
    if (enDemo()) return dire("Quitte d’abord la démo.", { ton: "non" });
    const inscrit = enLigne() && E.salon.compte;
    const vider = repartir;
    confirmer({ titre: "Tout effacer ?", texte: `${parcours() === "patrimoine" ? "Tes mois, ton patrimoine" : "Tout ce que tu as noté"}, tes réglages et tes ${selon("conversations avec Pépite", "anciennes conversations")} seront supprimés de cet appareil${ailleurs.effacer}${inscrit ? `${CONFIG.communaute ? ", et ton profil du salon avec ses messages" : ", et ton profil en ligne"}` : ""}. C’est définitif.`, oui: "Tout effacer", coche: "Je comprends que je perds tout" }, async () => {
      if (inscrit) try { await salon.partir(); } catch (x) { if (!["supprime", "non-connecte"].includes(x.code)) return setTimeout(() => confirmer({ titre: "Le serveur ne répond pas", texte: `Ton profil en ligne n’a pas pu être supprimé. Réessaie avec du réseau. Si tu effaces quand même, écris à ${CONFIG.mail} pour qu’on le supprime.`, oui: "Effacer quand même" }, vider), 260); }
      vider();
    });
  },
  "profil-partir": () => confirmer({ titre: "Supprimer ton profil en ligne ?", texte: selon("L’identifiant qui sert à Pépite en ligne est effacé de notre serveur. Pépite continue de te répondre.", "L’identifiant est effacé de notre serveur."), oui: "Supprimer" }, async () => { try { await salon.partir(); maj(() => { E.reglages.enligne = "non"; }); dire("Profil supprimé"); } catch (e) { dire(e.message, { ton: "non" }); } }),
  "demo-quitter": () => { quitterDemo(); maj(); if (E.parcours) aller("mois", {}, { racine: true }); else aller("choix", {}, { racine: true }); nav.avant = []; dire("Tu retrouves tes chiffres"); },
});
