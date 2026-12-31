// Mes abonnements : ce que l'appli a repéré, et trois réponses possibles pour chacun. Rien n'est supprimé sans un geste.
import { E, maj, photo, id, auj, moisNom, deMois, auChangement } from "../etat.js";
import { decaler } from "../calculs/budget.js";
import { rythmeDit } from "../calculs/rythme.js"; import { reperer, hausses, decider, rythmer, oublier, resilier } from "../calculs/abonnements.js";
import { importPermis } from "./importer.js"; 
import { h, ico, eur, agir, bouton, pastille, segments, feuille, ouvrir, fermer, dire, vibrer, pluie, pluriel, dateCourte, barre, faire, rendre, nav } from "../ui.js";

const V = { ouvert: undefined };
const depuis = (ref) => deMois(decaler(ref, 1)), cap = (s) => s[0].toUpperCase() + s.slice(1);
const trouver = (cle) => { const r = reperer(E); return { r, x: [...r.surs, ...r.doutes, ...r.arretes].find((y) => y.cle === cle) }; };

/** Une seule page, deux onglets : ce qui se compare, et ce qu'on garde ou qu'on arrête. */
export const ongletsCharges = (ici) => segments("charges-onglet", [["revoir", "Comparer les prix"], ["mes-abos", "Garder ou arrêter"]], ici, { nom: "Revoir mes charges" });
/** La carte de la page du mois, quand rien ne se compare. */
export function carteAbos() {
  const r = reperer(E), n = r.surs.length, d = r.doutes.length, plus = hausses(r)[0]; if (!r.ref || (n < 2 && !d && !plus)) return "";
  return `<button class="carte vers-pf" data-k="abos" data-a="mes-abos">${pastille("refresh-cw", 7, 44)}<span><b>Mes abonnements</b>${plus ? `<small class="hausse">${ico("trending-up", 16)} « ${h(plus.nom)} » a augmenté de ${eur(plus.ecart)}</small>` : ""}<small>${n ? `${pluriel(n, "repéré")}, ${eur(r.parMois)} par mois` : d ? `${pluriel(d, "paiement")} à vérifier` : "Je cherche ce qui part tous les mois."}</small></span>${ico("chevron-right", 20)}</button>`;
}

const choix = (x) => `<div class="sv-choix" role="group" aria-label="${h(x.nom)} : ta réponse">${[["garde", "check", "Je le garde"], ["stop", "scissors", "Je veux l’arrêter"], ["non", "x", "Ce n’en est pas un"]].map(([v, i, t]) => `<button class="puce ${x.choix === v ? "on" : ""}" data-a="abo-choix" data-v="${h(x.cle)}" data-o="${v}" aria-pressed="${x.choix === v}">${ico(i, 18)}${t}</button>`).join("")}</div>`;
function rang(x, ouvert) {
  const an = x.rythme === "an", sous = [an ? "une fois par an" : x.tous ? rythmeDit(x) : x.jour ? `vers le ${x.jour} du mois` : "", x.ecart >= 50 && !an ? `${eur(x.ecart)} de plus qu’avant` : "", x.choix === "garde" ? "tu le gardes" : ""].filter(Boolean).join(" · ") || x.raison;
  return `<div class="sv-rang ${ouvert ? "on" : ""}" data-k="${h(x.cle)}"><button class="sv-tete" data-a="abo-voir" data-v="${h(x.cle)}" aria-expanded="${ouvert}">${pastille(x.icone, x.choix === "garde" ? 3 : 7, 40)}<span class="sv-nom"><b>${h(x.nom)}</b><small>${sous}</small></span><span class="sv-m"><b>${eur(x.parMois)}</b><small>par mois</small></span></button>
  ${ouvert ? `<div class="sv-corps">${x.ecart && !an ? `<p class="aide ${x.ecart > 0 ? "alerte" : ""}">${ico(x.ecart > 0 ? "trending-up" : "trending-down", 16)} ${x.ecart > 0 ? "Il a augmenté" : "Il a baissé"} de ${eur(Math.abs(x.ecart))} par rapport au mois d’avant.</p>` : ""}<p class="aide">${ico("info", 16)} ${x.raison || "Repéré"}. Sur un an : <b>${eur(x.parAn)}</b>.</p>${choix(x)}<div class="champ"><span class="et">Payé</span>${segments("abo-rythme", [["mois", "Chaque mois"], x.tous && !an ? [x.rythme, rythmeDit(x)[0].toUpperCase() + rythmeDit(x).slice(1)] : ["an", "Une fois par an"]], x.rythme, { d: { v: x.cle }, nom: "Payé chaque mois ou une fois par an" })}</div>${x.source === "memoire" ? "" : `<button class="lien" data-a="abo-modifier" data-v="${h(x.cle)}">${x.source === "depense" ? "Voir la dépense" : "Modifier le nom ou le montant"}</button>`}</div>` : ""}</div>`;
}
const arrete = (x) => `<div class="sv-rang" data-k="s-${h(x.cle)}"><div class="sv-tete">${pastille("scissors", 0, 40)}<span class="sv-nom"><b>${h(x.nom)}</b><small>${x.encore ? `Encore payé le ${dateCourte(x.encore)}` : x.resilie ? "C’est résilié" : "À résilier chez le fournisseur"}</small></span><span class="sv-m"><b>${eur(x.parMois)}</b><small>par mois</small></span></div>
  <div class="sv-corps">${x.encore ? `<p class="aide alerte">${ico("circle-alert", 16)} Un paiement est passé après ta décision. Vérifie auprès du fournisseur.</p>` : ""}<button class="coche-ligne simple ${x.resilie ? "ok" : ""}" data-a="abo-resilie" data-v="${h(x.cle)}" role="checkbox" aria-checked="${x.resilie}"><span class="case">${ico("check", 16)}</span><b>J’ai résilié chez le fournisseur</b></button><button class="lien" data-a="abo-choix" data-v="${h(x.cle)}" data-o="">Le remettre</button></div></div>`;

export function mesAbos() {
  const r = reperer(E), tous = [...r.surs, ...r.doutes], restent = tous.filter((x) => !x.choix), vus = tous.length - restent.length;
  if (V.ouvert === undefined) V.ouvert = restent[0]?.cle ?? null;
  const rangs = (L) => `<div class="carte sv-liste">${L.map((x) => rang(x, V.ouvert === x.cle)).join("")}</div>`, gain = r.arretes.reduce((t, x) => t + x.parMois, 0);
  return `<section class="page-abos" data-k="mes-abos">${ongletsCharges("mes-abos")}<h1>Mes abonnements</h1>
  ${tous.length ? `<div class="carte-net"><small>${pluriel(r.surs.length, "abonnement")}, chaque mois</small><b class="tres-gros" data-n="${r.parMois}" data-de="0"></b><p>Sur un an, ça fait ${eur(r.parAn)}.</p></div>
  ${restent.length ? `<div class="carte sv-revue"><b>Passe-les en revue</b>${barre((vus / tous.length) * 100, { nom: `${vus} sur ${tous.length}`, cl: "vert" })}<small>${vus} sur ${tous.length}${r.doutes.length ? `, dont ${r.doutes.length} à confirmer` : ""}. Touche une ligne et dis-moi ce que tu en fais.</small></div>` : `<p class="note-ok">${ico("circle-check", 18)} Tout est passé en revue.</p>`}` : `<div class="etat-vide">${pastille("refresh-cw", 7, 72)}<h2>Aucun abonnement repéré</h2><p class="doux">Note une charge, comme ta salle de sport ou ton forfait, ou importe un relevé. Je la rangerai ici.</p></div>`}
  ${r.surs.length ? `<div class="titre-bloc"><h2>Du plus cher au moins cher</h2></div>${rangs(r.surs)}` : ""}
  ${r.doutes.length ? `<div class="titre-bloc"><h2>C’en est un ?</h2><span>pas encore dans le total</span></div>${rangs(r.doutes)}` : ""}
  ${r.arretes.length ? `<div class="titre-bloc"><h2>Arrêtés</h2><span>${eur(gain)} de moins par mois</span></div><div class="carte sv-liste">${r.arretes.map(arrete).join("")}</div>` : ""}
  ${r.non.length ? `<details class="carte sv-non"><summary>${ico("eye-off", 18)}<b>${pluriel(r.non.length, "ligne")} hors de la liste</b>${ico("chevron-down", 18)}</summary>${r.non.map((x) => `<div class="ligne-info" data-k="${h(x.cle)}"><span>${h(x.nom)}</span><button class="lien" data-a="abo-oublier" data-v="${h(x.cle)}">Remettre</button></div>`).join("")}</details>` : ""}
  <div class="duo">${bouton("En ajouter un", "ligne-neuve", { icone: "plus", cl: "creux", d: { l: "charges" } })}${importPermis() ? bouton("Importer mes relevés", "importer", { icone: "file-up", cl: "creux" }) : ""}</div>
  <p class="aide">${ico("info", 16)} Je me fie aux noms et aux montants qui reviennent. Tu as toujours le dernier mot.</p></section>`;
}

const stopFeuille = (cle) => { const { r, x } = trouver(cle); if (!x) return feuille("Abonnement", ""); const prevu = x.source === "charge" || x.source === "poste"; return feuille(`Arrêter ${h(x.nom)}`, `<div class="env-grand"><b class="gros">${eur(x.parMois)}</b><span>de moins chaque mois, ${eur(x.parAn)} sur un an</span></div><p class="doux">${prevu ? `Je l’enlève de tes mois à partir ${depuis(r.ref)}. ${cap(moisNom(r.ref))} ne change pas : un paiement peut encore passer.` : "Il n’est pas dans tes charges prévues : je le range dans les arrêtés, et je te préviens s’il est encore payé."}</p>
  <div class="carte bleu-clair sv-rappel">${ico("mail", 22)}<div><b>Tu arrêtes, ou tu changes ?</b><p>Si tu arrêtes, cherche « Résilier votre contrat » dans ton espace client. Si tu changes, prends d’abord le nouveau contrat : en énergie, en assurance auto, et en mobile si tu gardes ton numéro, c’est le nouveau fournisseur qui résilie l’ancien.</p></div></div>`, { pied: bouton(prevu ? "L’enlever des mois à venir" : "Ranger dans les arrêtés", "abo-stop", { d: { v: cle }, icone: "scissors" }) + bouton("Finalement, je le garde", "abo-choix", { cl: "creux", d: { v: cle, o: "garde" } }) }); };

// Après une réponse, le prochain à voir s'ouvre tout seul.
const suivant = (cle) => { const r = reperer(E), L = [...r.surs, ...r.doutes].filter((x) => !x.choix && x.cle !== cle); V.ouvert = L[0]?.cle ?? null; };
const faireChoix = (x, o, mot) => { const r = photo(); vibrer(); maj(() => { decider(E, x, o || null, { le: auj(), id: id() }); suivant(x.cle); }); dire(mot, { annuler: r }); };
agir({
  "charges-onglet": (d) => { if (nav.page === d.o) return; V.ouvert = undefined; nav.page = d.o; nav.p = {}; vibrer(8); rendre(); globalThis.scrollTo?.(0, 0); },
  "mes-abos": () => { V.ouvert = undefined; faire("aller", { v: "mes-abos" }); },
  "abo-voir": (d) => { V.ouvert = V.ouvert === d.v ? null : d.v; vibrer(8); rendre(); },
  "abo-choix": (d) => {
    const { x } = trouver(d.v); if (!x) return; if (d.o === "stop") return ouvrir("abo-stop", () => stopFeuille(d.v), { petite: true }); fermer("abo-stop"); const o = d.o === x.choix ? "" : d.o;
    faireChoix(x, o, o === "garde" ? `Noté : tu gardes ${x.nom}` : o === "non" ? `${x.nom} sort de la liste` : x.choix === "stop" ? `${x.nom} est remis` : "Réponse effacée");
  },
  "abo-stop": (d, el) => { const { r, x } = trouver(d.v); if (!x) return fermer("abo-stop"); fermer("abo-stop"); pluie(12, el); faireChoix(x, "stop", x.source === "charge" || x.source === "poste" ? `${x.nom} enlevé à partir ${depuis(r.ref)}` : `${x.nom} rangé dans les arrêtés`); },
  "abo-rythme": (d) => { const { x } = trouver(d.v); if (!x || x.rythme === d.o) return; const r = photo(); vibrer(8); maj(() => rythmer(E, x, d.o, { le: auj(), id: id() })); dire(d.o === "an" ? "Compté une fois par an, et plus repris chaque mois" : "Compté chaque mois", { annuler: r }); },
  "abo-resilie": (d) => { const { x } = trouver(d.v); if (!x) return; const r = photo(); vibrer(); maj(() => resilier(E, d.v, !x.resilie)); dire(x.resilie ? "Résiliation à faire" : "Résiliation notée", { annuler: r }); },
  "abo-oublier": (d) => { const r = photo(); maj(() => oublier(E, d.v)); dire("De retour dans la liste", { annuler: r }); },
  "abo-modifier": (d) => { const { r, x } = trouver(d.v); if (!x) return; const cle = x.op?.mois ?? r.ref; if (E.courant !== cle) maj(() => { E.courant = cle; }); if (x.op) faire("op-ouvrir", { e: x.op.poste, v: x.op.id }); else faire("ligne-ouvrir", { l: x.source === "poste" ? "depenses" : "charges", v: x.id }); },
});
auChangement(() => { V.ouvert = undefined; });
