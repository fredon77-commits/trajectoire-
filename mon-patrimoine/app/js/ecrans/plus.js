import { E, maj, neuf, relire, remplacer, enDemo, vraies, quitterDemo, premium, parcours, auj, memoire, stockagePlein, compteNom, bilanDe } from "../etat.js";
import { h, ico, agir, bouton, aller, rendre, dire, vibrer, ouvrir, fermer, feuille, champ, inter, segments, confirmer, pastille, texte, dateCourte } from "../ui.js";
import { pepite } from "../pepite.js";
import { CONFIG } from "../config.js";
import { PARCOURS } from "./intro.js";
import { ligneAccord } from "./accord.js";
import * as Rappels from "../services/rappels.js";
import * as Voix from "../services/voix.js";
import * as Oreille from "../services/oreille.js";
import { niveau } from "./pepite-accueil.js";
import { greffon } from "../services/natif.js";
import { enregistrer as fichier, lireFichier } from "../services/fichiers.js";
import { decaler, partsDe } from "../calculs/budget.js";
import { mesurer, classeDe } from "../calculs/patrimoine.js";
import { legal } from "./legal.js";
import { enLigne, salon } from "../services/api.js";
import * as IA from "../services/ia.js";
import * as Verrou from "../services/verrou.js";
import { ligneProteger } from "./connexion.js";
import * as Fils from "../services/conversations.js";
import { RELAIS, sousRelais } from "./relais.js";

const rang = (icone, teinte, titre, sous, a, d = "") => `<button class="rang" data-a="${a}" ${d}>${pastille(icone, teinte, 40)}<span><b>${titre}</b>${sous ? `<small>${sous}</small>` : ""}</span>${ico("chevron-right", 18)}</button>`;

export function medailles() {
  const S = [...E.serie.mois].sort(); let suite = 0; for (let k = S[S.length - 1]; k && S.includes(k); k = decaler(k, -1)) suite++;
  const gen = Object.values(E.mois).filter((m) => m.genere), ops = Object.values(E.mois).flatMap((m) => m.depenses.flatMap((d) => d.ops || [])), jours = new Set(ops.map((o) => o.date)).size, verts = gen.filter((m) => bilanDe(m).fin >= 0).length;
  const L = [["flag", "Premier mois", "Générer ton premier mois", gen.length >= 1], ["flame", "Trois d’affilée", `Trois mois de suite${suite && suite < 3 ? ` · ${suite}/3` : ""}`, suite >= 3], ["notebook-pen", "Carnet tenu", `Noter tes dépenses 10 jours${jours < 10 ? ` · ${jours}/10` : ""}`, jours >= 10], ["sun", "Dans le vert", `Trois mois qui finissent bien${verts < 3 ? ` · ${verts}/3` : ""}`, verts >= 3], ["trophy", "Une année entière", `Douze mois suivis${gen.length < 12 ? ` · ${gen.length}/12` : ""}`, gen.length >= 12]];
  if (parcours() === "patrimoine") L.push(["circle-check-big", "Check-list bouclée", "Tous tes versements d’un mois", Object.values(E.mois).some((m) => m.plan?.lignes.length && m.plan.lignes.every((l) => l.fait))]);
  return { suite, L };
}
const PRESENCE = { discrete: "Elle attend que tu l’appelles.", normale: "Une idée par jour, quand elle sert vraiment.", presente: "Elle te propose tout ce qui peut t’aider, sujet par sujet." };
function reglagesPepite() {
  const n = niveau(), O = Oreille.etat(), app = Rappels.possible(), coupees = Object.keys(E.vus.pepite?.non || {}).length, ligne = E.reglages.voixEnLigne;
  return `<h3>Pépite</h3><div class="carte reglages"><div class="champ"><span class="et">Sa présence</span>${segments("pep-niveau", [["discrete", "Discrète"], ["normale", "Normale"], ["presente", "Très présente"]], n, { nom: "Présence de Pépite" })}<small>${PRESENCE[n]}</small></div>
  ${Voix.parlePossible() ? inter("voix", E.reglages.voix, "Elle me répond à voix haute") : ""}${O.hey ? inter("pep-hey", E.reglages.hey, "L’appeler avec « Hey Pépite »", { aide: "Le micro reste ouvert tant que Mon Cap est à l’écran, jamais en arrière-plan." }) : ""}${ligne ? inter("pep-ligne-voix", ligne !== "non", "M’écouter avec un service en ligne", { aide: "Celui de ton téléphone ou de ton navigateur. Sans lui, écris-moi ou garde ta voix sur ton téléphone." }) : ""}
  ${inter("pep-prevenir", app && E.reglages.notifs && n !== "discrete", "Me prévenir au bon moment", { aide: !app ? "Disponible dans l’appli Android" : n === "discrete" ? "Seulement si elle n’est pas « Discrète »" : "Une notification, jamais de montant dedans" })}${inter("rappel", E.reglages.rappel, "Me rappeler chaque mois", { aide: app ? (E.reglages.rappel ? `Le ${E.reglages.rappel} à 18 h 30` : "Le jour où ta paye arrive") : "Disponible dans l’appli Android" })}
  ${greffon("CerveauLocal") ? inter("pep-ia", E.reglages.iaTelephone, "M’aider avec l’IA de ton téléphone", { aide: "Quand je ne comprends pas une phrase. Ta phrase reste sur ton téléphone, mais Google reçoit des mesures techniques d’usage." }) : ""}
  ${IA.possible() ? `<div class="champ"><span class="et">Une IA connectée, si tu veux</span>${segments("chat-accord", [["non", "Non"], ["question", "Ma question"], ["chiffres", "Avec mes chiffres"]], E.reglages.enligne || "non", { nom: "IA connectée" })}<small>Pépite réfléchit d’abord dans ton téléphone. Quand elle ne sait pas, elle peut demander à ${h(IA.nom())}.</small></div>` : ""}${bouton("Demander à mon IA", "mon-ia", { cl: "creux", icone: "sparkles" })}
  ${O.francais === "telechargeable" ? bouton("Garder ma voix sur mon téléphone", "pep-francais", { cl: "creux", icone: "download" }) : ""}${coupees ? bouton(`Réentendre les idées coupées (${coupees})`, "pep-reentendre", { cl: "creux", icone: "lightbulb" }) : ""}</div>`;
}
export function plus() {
  const p = PARCOURS.find((x) => x.id === parcours()), { suite, L } = medailles(), eu = L.filter((x) => x[3]).length;
  return `<section class="page-plus"><div class="p-haut">${pepite({ t: 70, humeur: "content" })}<div><h1>${E.prenom ? h(E.prenom) : "Plus"}</h1><small>Parcours « ${p?.nom || ""} »${suite > 1 ? ` · ${suite} mois d’affilée` : ""}</small></div></div>
  ${enDemo() ? `<div class="carte constat alerte">${ico("play", 22)}<div><b>Tu es dans la démo</b><p>Rien de ce que tu changes ici n’est gardé.</p></div></div>` : ""}
  ${!memoire() ? `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>Rien ne sera gardé</b><p>Ce navigateur bloque l’enregistrement. Sauvegarde tes données avant de fermer.</p></div></div>` : stockagePlein() ? `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>Mémoire pleine</b><p>Le dernier changement n’a pas pu être enregistré. Fais une sauvegarde.</p></div></div>` : ""}
  <button class="carte medailles" data-a="medailles"><span class="m-l">${L.slice(0, 5).map(([i, , , ok]) => `<i class="${ok ? "on" : ""}">${ico(i, 22)}</i>`).join("")}</span><small>${eu ? `${eu} médaille${eu > 1 ? "s" : ""} sur ${L.length}` : "Tes médailles t’attendent"}</small></button>
  <div class="carte rangs">${rang("circle-question-mark", 1, "Questions fréquentes", parcours() === "budget" ? "Budget et appli" : "Budget, impôts, bourse, appli", "aller", 'data-v="aide"')}${rang("mail", 5, "Nous écrire", CONFIG.mail, "contact")}</div>
  <div class="carte rangs">${rang("signpost", 4, "Changer de parcours", p?.nom || "", "aller", 'data-v="choix"')}${parcours() !== "budget" || premium() ? rang("crown", 7, "Mon abonnement", E.abo.actif && premium() ? (E.abo.source === "simulation" ? "Simulation en cours" : "Actif") : "Parcours complet", "aller", 'data-v="abonnement"') : ""}${premium() ? rang("file-up", 2, "Importer un relevé", "CSV, OFX ou QIF", "importer", 'data-v="releve"') : ""}${parcours() === "patrimoine" ? rang("sparkles", 7, RELAIS, sousRelais(), "relais") : ""}${premium() && Object.keys(E.appris?.marchands || {}).length ? rang("lightbulb", 5, "Mes règles", "Ce que Pépite range toute seule", "regles") : ""}${rang("calendar-days", 3, "Mes mois", "Revoir ou préparer un mois", "historique")}</div>
  <h3>Réglages</h3><div class="carte reglages">${champ("Mon prénom", texte("prenom", E.prenom, { ph: "Ton prénom", max: 24, auto: "given-name" }))}<div class="champ"><span class="et">Apparence</span>${segments("theme", [["auto", "Auto"], ["clair", "Clair"], ["sombre", "Sombre"]], E.reglages.theme, { nom: "Apparence" })}</div>
  ${inter("discret", E.reglages.discret, "Cacher mes montants", { aide: "Pratique dans le bus. L’œil en haut fait pareil." })}${inter("vibre", E.reglages.vibre, "Petites vibrations")}</div>
  ${reglagesPepite()}
  <h3>Protéger</h3><div class="carte rangs">${ligneProteger(rang)}</div>
  <h3>Mes données</h3>${enDemo() ? `<p class="aide">${ico("info", 16)} Quitte la démo pour sauvegarder, restaurer ou effacer tes vraies données.</p>` : `<div class="carte rangs">${rang("download", 3, "Sauvegarder mes données", E.sauvegarde ? `Dernière sauvegarde le ${dateCourte(E.sauvegarde)}` : "Un fichier à garder en lieu sûr", "sauver")}${rang("upload", 1, "Restaurer une sauvegarde", "", "restaurer")}${premium() ? rang("sheet", 2, "Exporter en tableau", "Mois et patrimoine, au format CSV", "exporter") : ""}${rang("trash-2", 8, "Tout effacer", "", "effacer")}</div>`}
  <div class="liens">${legal("confidentialite")}${legal("conditions")}${legal("regles-communaute")}${legal("sources")}</div><p class="petites-lignes">${ligneAccord()} Mon Cap ${CONFIG.version}. Icônes Lucide, polices Gabarito et Figtree.</p></section>`;
}
const csv = (L) => "\ufeff" + L.map((l) => l.map((x) => { const s = String(x ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : /^[=+@]/.test(s) ? `'${s}` : s; }).join(";")).join("\r\n");
const e = (c) => (c === null || c === undefined ? "" : (c / 100).toFixed(2).replace(".", ","));
// Le fichier peut être envoyé n'importe où : il ne contient ni la clé du salon ni l'abonnement. En démo, on sauvegarde les vraies données.
const aSauver = () => { const v = vraies(), { abo, ...x } = v; return { ...x, salon: { ...v.salon, jeton: null, ...(enLigne() ? { compte: null } : {}) } }; };
const sauvegarder = async () => { try { await fichier(`mon-cap-${auj()}.json`, JSON.stringify(aSauver(), null, 1)); maj(() => { vraies().sauvegarde = Date.now(); }); dire("Sauvegarde prête"); } catch (x) { if (!/cancel|annul|abort/i.test(String(x?.message))) dire("La sauvegarde n’a pas pu être créée ici.", { ton: "non" }); } };
// Mettre une sauvegarde à la place de tout, ou repartir de zéro. L'abonnement Google Play, lui, reste au téléphone.
export function remettre(x) { x.abo = E.abo; x.accord = E.accord; x.reglages.rappel = E.reglages.rappel; x.reglages.notifs = E.reglages.notifs; if (enLigne() || E.salon.compte) x.salon = E.salon; remplacer(x); maj(); aller(x.parcours ? "mois" : "choix", {}, { racine: true }); dire("Données restaurées"); }
export function repartir() { const abo = E.abo.source === "play" ? E.abo : null, x = neuf(); if (abo) x.abo = abo; Rappels.retirer().catch(() => {}); Rappels.couper().catch(() => {}); Verrou.effacer(); Fils.oublier(); remplacer(x); maj(); aller("intro", {}, { racine: true }); }
let jour = 1;
agir({
  medailles: () => ouvrir("medailles", () => feuille("Mes médailles", `<div class="m-grille">${medailles().L.map(([i, t, s, ok]) => `<div class="${ok ? "on" : ""}"><i>${ico(i, 30)}</i><b>${t}</b><small>${s}</small></div>`).join("")}</div>`)),
  theme: (d) => maj(() => { E.reglages.theme = d.o; }), discret: () => { vibrer(8); maj(() => { E.reglages.discret = !E.reglages.discret; }); }, vibre: () => { maj(() => { E.reglages.vibre = !E.reglages.vibre; }); vibrer(); },
  rappel: () => { if (!Rappels.possible()) return dire("Les rappels arrivent avec l’appli Android.", { ton: "non" }); if (E.reglages.rappel) return Rappels.retirer().then(() => dire("Rappel retiré")); jour = 1; ouvrir("rappel", () => feuille("Me rappeler chaque mois", `<p class="doux">Ta paye arrive quel jour, en général ?</p><div class="jours">${Array.from({ length: 28 }, (_, i) => `<button class="${jour === i + 1 ? "on" : ""}" data-a="rappel-jour" data-v="${i + 1}">${i + 1}</button>`).join("")}</div>`, { pied: bouton("Activer le rappel", "rappel-ok", { icone: "bell" }) })); },
  "rappel-jour": (d) => { jour = +d.v; rendre(); }, "rappel-ok": async () => { let ok = false; try { ok = await Rappels.poser(jour); } catch { /* refusé */ } fermer("rappel"); dire(ok ? `Rappel le ${jour} de chaque mois` : "Autorise les notifications dans les réglages du téléphone.", ok ? {} : { ton: "non" }); },
  "pep-niveau": (d) => { vibrer(8); maj(() => { E.reglages.pepite = d.o; }); },
  "pep-prevenir": async () => { if (!Rappels.possible()) return dire("Les notifications arrivent avec l’appli Android.", { ton: "non" }); if (niveau() === "discrete") return dire("Passe d’abord Pépite sur « Normale »."); if (E.reglages.notifs) return Rappels.couper(); const ok = await Rappels.autoriser().catch(() => false); dire(ok ? "Promis, je te préviens" : "Autorise les notifications dans les réglages du téléphone.", ok ? {} : { ton: "non" }); },
  "pep-hey": async () => { if (E.reglages.hey) return maj(() => { E.reglages.hey = false; }); if ((await Oreille.autoriser({ encore: true })) !== true) return dire("Autorise le micro dans les réglages du téléphone.", { ton: "non" }); maj(() => { E.reglages.hey = true; }); dire("Dis « Hey Pépite » pour essayer"); },
  "pep-ligne-voix": () => { Oreille.accepter(E.reglages.voixEnLigne === "non"); rendre(); }, "pep-francais": async () => dire((await Oreille.telecharger()) ? "Le français se télécharge" : "Le téléchargement n’a pas démarré.", {}),
  "pep-ia": async () => {
    if (E.reglages.iaTelephone) return maj(() => { E.reglages.iaTelephone = false; }); const G = greffon("CerveauLocal"), e = await G.etat({ accord: true }).catch(() => null);
    if (e?.etat === "telechargeable") G.telecharger({ accord: true }).catch(() => {}); else if (e?.etat !== "pret") return dire("Ton téléphone n’a pas cette IA.", { ton: "non" });
    maj(() => { E.reglages.iaTelephone = true; }); dire(e.etat === "pret" ? "C’est activé" : "Elle se télécharge, ça peut prendre un moment");
  },
  "pep-reentendre": () => { maj(() => { E.vus.pepite = { ...E.vus.pepite, non: {} }; }); dire("Elle reparlera de tout"); },
  sauver: sauvegarder,
  restaurer: () => { if (enDemo()) return dire("Quitte d’abord la démo.", { ton: "non" }); const i = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json" }); i.onchange = async () => { const f = i.files?.[0]; if (!f) return; let x; try { x = relire(await lireFichier(f)); } catch { return dire("Ce fichier n’est pas une sauvegarde Mon Cap.", { ton: "non" }); } confirmer({ titre: "Restaurer cette sauvegarde ?", texte: `Elle contient ${Object.keys(x.mois).length} mois et ${x.actifs.length} lignes de patrimoine. Elle remplace tout ce qui est dans l’appli, sauf tes conversations avec Pépite.`, oui: "Restaurer", ton: "plein" }, () => remettre(x)); }; i.click(); },
  exporter: async () => {
    const L = [["Mois", "Type", "Nom", "Prévu", "Réel", "Compte"]]; for (const m of Object.values(E.mois).sort((a, b) => (a.cle < b.cle ? -1 : 1))) { const n = (c) => compteNom(c, m); m.comptes.forEach((c) => L.push([m.cle, "Solde", n(c.id), e(c.solde), "", ""])); m.revenus.forEach((r) => L.push([m.cle, "Revenu", r.nom, e(r.montant), "", n(r.compte)])); m.charges.forEach((r) => L.push([m.cle, "Charge", r.nom, e(r.montant), "", n(r.compte)])); m.depenses.forEach((d) => { const P = partsDe(d), R = {}; (d.ops || []).forEach((o) => { const c = o.compte ?? d.compte; R[c] = (R[c] || 0) + (o.montant || 0); }); new Set([...Object.keys(P), ...Object.keys(R)]).forEach((c) => L.push([m.cle, "Dépense", d.nom, e(P[c] || 0), e(R[c] || 0), n(c)])); }); if (m.genere) L.push([m.cle, "Reste de fin de mois", "", e(bilanDe(m).finApres), "", ""]); }
    L.push([], ["Patrimoine", "Classe", "Nom", "Valeur", "Coût", "Plateforme"]); E.actifs.forEach((a) => { const x = mesurer(a); L.push(["", classeDe(a).nom, a.nom, e(classeDe(a).dette ? -x.valeur : x.valeur), e(x.cout), a.plateforme]); });
    try { await fichier(`mon-cap-${auj()}.csv`, csv(L), "text/csv;charset=utf-8"); dire("Tableau prêt"); } catch { dire("L’export n’a pas pu être créé ici.", { ton: "non" }); }
  },
  effacer: () => {
    if (enDemo()) return dire("Quitte d’abord la démo.", { ton: "non" });
    const inscrit = enLigne() && E.salon.compte;
    const vider = repartir;
    confirmer({ titre: "Tout effacer ?", texte: `${parcours() === "patrimoine" ? "Tes mois, ton patrimoine" : "Tout ce que tu as noté"}, tes réglages et tes conversations avec Pépite seront supprimés de ce téléphone${inscrit ? ", et ton profil du salon avec ses messages" : ""}. C’est définitif.${E.abo.source === "play" ? " Ton abonnement Google Play continue : annule-le dans Google Play si tu n’en veux plus." : ""}`, oui: "Tout effacer" }, async () => {
      if (inscrit) try { await salon.partir(); } catch (x) { if (!["supprime", "non-connecte"].includes(x.code)) return setTimeout(() => confirmer({ titre: "Le salon ne répond pas", texte: `Ton profil du salon n’a pas pu être supprimé. Réessaie avec du réseau. Si tu effaces quand même, écris à ${CONFIG.mail} pour qu’on le supprime.`, oui: "Effacer quand même" }, vider), 260); }
      vider();
    });
  },
  "demo-quitter": () => { quitterDemo(); maj(); if (E.parcours) aller("mois", {}, { racine: true }); else aller("choix", {}, { racine: true }); dire("Tu retrouves tes chiffres"); },
});
