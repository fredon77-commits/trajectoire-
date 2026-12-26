import { E, M, B, maj, photo, id, premium, noterPatrimoine, auChangement, moisNom } from "../etat.js";
import { somme, planRepris, soldesDuJour } from "../calculs/budget.js";
import { ajuster, ecart, placeLigne, chargesEnDouble } from "../calculs/repartition.js";
import { classeDe, classeDuNom, classeSupport, pocheDe, existant, destination, cocherLigne, payeurDe, mesurer, pourcents } from "../calculs/patrimoine.js";
import { ENVELOPPES } from "../contenu/classes.js";
import { enveloppeDe } from "../calculs/mouvements.js";
import { h, ico, eur, agir, bouton, aller, rendre, pluie, vibrer, montant, texte, lire, dire, secouer, ouvrir, fermer, feuille, champ, mention, pluriel, segments, barre } from "../ui.js";
import { pepite, parle } from "../pepite.js";

const SERIE = { livret: 1, euros: 2, monde: 3, or: 4, scpi: 6, oblig: 7, crypto: 8, emergents: 5, dette: 0 };
export { SERIE };

// --- le plan du mois : la personne choisit où va son argent, et combien ---------------------------------------
// Les dépenses d'un mois complet : le dernier mois généré, jamais un mois à moitié rempli.
const contexte = () => existant(E.actifs, { personnes: E.personnes, contrats: E.contrats });
export const envNom = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "Autre";
// Un plan tout neuf est vide : c'est à la personne de le remplir. Il revient chaque mois, à l'identique, sauf si elle dit « une seule fois ».
const planNeuf = (total, o = {}) => ({ montant: total, valide: false, rythme: "mois", ...o, lignes: [] });
// Ce que le mois laisse à répartir : une indication, jamais écrite dans un plan déjà commencé. Un versement fait hors du plan est déjà parti.
function dispo(m, b) {
  if (!m.genere || !b.epargne || b.sansJour) return 0;
  return Math.max(0, b.epargne - somme(m.versements.filter((v) => !m.plan?.lignes.some((l) => l.id === v.id)), (v) => v.montant));
}
// Tant qu'elle n'a rien choisi ni rien écrit, la somme proposée suit le mois. Dès qu'il y a une ligne ou un montant à elle, plus rien ne bouge sans elle.
const duJour = (p, total) => (!p || p.valide || p.ecrit || p.lignes.length || !total ? p : { montant: total, valide: false, rythme: p.rythme === "une" ? "une" : "mois", lignes: [] });

const S = { libre: null };
auChangement(() => { S.libre = null; });
export function plan() {
  const m = M(), b = B();
  if (!m.plan) return `<section class="page-plan">${vide(m, b)}</section>`;
  return `<section class="page-plan" data-k="${m.plan.valide ? "check" : "plan"}">${m.plan.valide ? checklist(m, b) : edition(m, b)}</section>`;
}
const vide = (m, b) => `<div class="etat-vide">${pepite({ t: 110, humeur: "pense" })}<h1>Combien veux-tu placer ?</h1><p class="doux">${!m.genere ? "Ton mois n’est pas encore généré, mais tu peux déjà préparer tes versements." : dispo(m, b) ? `Ton mois te laisse ${eur(dispo(m, b))} à placer.` : b.sansJour ? `Je ne sais pas encore quel jour arrive « ${h(b.sansJour.nom)} » : choisis-le dans « Mon mois », et je te dirai combien tu peux mettre de côté.` : b.epargne ? "Ton épargne du mois est déjà mise de côté." : m.matelas === null ? "Tu n’as pas encore choisi ton matelas." : "Ton reste de fin de mois ne dépasse pas ton matelas."} Écris le montant de ton choix.</p><div class="libre">${montant("plan-libre-montant", S.libre, { gros: true, focus: true, nom: "Somme à répartir" })}</div>${bouton("Choisir où je le mets", "plan-libre", { off: !S.libre, icone: "arrow-right" })}${m.genere ? "" : `<button class="lien" data-a="aller" data-v="mois" data-racine="1">Remplir mon mois d’abord</button>`}</div>`;

const rythmeDe = (p) => (p.rythme === "une" ? "une" : "mois");
const choixSomme = (m, p, total) => `${segments("plan-rythme", [["mois", "Chaque mois"], ["une", "Une seule fois"]], rythmeDe(p), { nom: "Rythme" })}<p class="aide">${ico("info", 16)} ${rythmeDe(p) === "une" ? "Ce plan ne reviendra pas le mois prochain." : "Le mois prochain, tu retrouveras le même plan : mêmes lignes, mêmes montants."}${!m.genere ? " Ton mois n’est pas encore généré : vérifie que tu peux te passer de cette somme." : total ? ` Ce mois-ci te laisse ${eur(total)}.` : ""}</p>`;
// Le même versement noté dans les charges et dans le plan partirait deux fois du compte. La personne dit lequel elle garde.
function doubles(m) {
  return chargesEnDouble(m.plan, m).map(({ charge, lignes }) => { const c = m.charges.find((x) => x.id === charge), d = { v: charge, l: lignes.join(",") }; return `<div class="carte constat conseil-rouge" data-k="db-${h(charge)}">${ico("copy", 22)}<div><b>« ${h(c.nom)} » de ${eur(c.montant)} est déjà dans tes charges</b><p>Il est aussi dans ton plan. Le même argent serait retiré deux fois de ton compte. Je le garde où ?</p><div class="duo">${bouton("Dans mon plan", "double-plan", { large: false, cl: "creux", d })}${bouton("Dans mes charges", "double-charge", { large: false, cl: "creux", d })}</div><button class="lien" data-a="double-deux" data-l="${h(d.l)}">Ce sont deux versements différents</button></div></div>`; }).join("");
}

function edition(m, b) {
  const p = m.plan, e = ecart(p), d = dispo(m, b), enTout = b.finApres + b.dejaPlace + (b.gelReste || 0), rien = p.montant <= 0 || !p.lignes.some((l) => l.montant > 0), N = pourcents(p.lignes.map((l) => l.montant), p.montant), x = contexte();
  return `<h1>Mon plan de versements</h1>${parle("Tu choisis où va ton argent, et combien. Moi, je compte et je surveille les plafonds.")}
  <div class="carte somme-plan"><div><small>Total à verser</small>${montant("plan-montant", p.montant, { nom: "Montant à répartir" })}</div>${p.montant - e > 0 ? `<div class="${e ? "faux" : "juste"}"><small>Déjà réparti</small><b>${eur(p.montant - e)}</b></div>` : ""}</div>${choixSomme(m, p, d)}${doubles(m)}
  ${m.genere && p.montant > Math.max(0, enTout) ? `<div class="carte constat conseil-rouge">${ico("triangle-alert", 22)}<div><b>Tu n’as pas cette somme sur tes comptes</b><p>À la fin du mois, il te restera ${eur(Math.max(0, enTout), { rond: true })} en tout. Garde ce montant seulement si l’argent vient d’ailleurs.</p></div></div>` : m.genere && b.epargne && p.montant > d ? `<p class="aide alerte">${ico("triangle-alert", 16)} C’est ${eur(p.montant - d)} de plus que ce que ce mois te laisse : ton matelas sera entamé.</p>` : ""}
  ${p.lignes.length ? `<div class="liste-cartes">${p.lignes.map((l, i) => carteLigne(l, p, N[i], x)).join("")}</div>` : `<div class="etat-vide petit" data-k="pl-vide"><p class="doux">Rien de choisi pour l’instant. Dis-moi où tu veux mettre cet argent.</p></div>`}
  ${p.lignes.length ? `<button class="ajout carte" data-a="plan-ligne-neuve">${ico("plus", 18)} Ajouter un versement</button>` : ""}${dejaChezMoi(p)}
  ${mention()}
  <div class="collant pl-pied">${e ? `<div class="bandeau pl-reste ${e < 0 ? "rouge" : ""}" role="status"><span><b>${e > 0 ? `Il manque ${eur(e)}` : `${eur(-e)} de trop`}</b><small>${eur(p.montant - e)} répartis sur ${eur(p.montant)}</small></span>${p.lignes.some((l) => !l.fait) ? bouton("Ajuster", "plan-ajuster", { large: false }) : ""}</div>` : ""}${!p.lignes.length ? bouton("Ajouter un versement", "plan-ligne-neuve", { icone: "plus" }) : bouton(rien ? "Choisis un montant" : e ? "Le total doit tomber juste" : "Valider mon plan", "plan-valider", { off: rien || !!e, icone: rien || e ? "circle-alert" : "check" })}</div>`;
}
// Ses propres lignes, déjà dans son patrimoine : un geste suffit pour y verser encore. Toutes, dans l’ordre où elle les a notées : aucune n’est mise en avant.
const reprises = (p) => E.actifs.filter((a) => { const c = classeDe(a); return c.financier && !c.dette && a.classe !== "compte-courant" && !p.lignes.some((l) => (l.vers ? l.vers === a.id : l.nom === a.nom && l.enveloppe === (enveloppeDe(a) || "autre") && (!l.qui || l.qui === a.qui))); });
// Deux livrets du même nom dans le foyer : le prénom dit lequel.
const prenom = (qui) => (E.personnes.length > 1 && E.personnes.find((p) => p.id === qui)?.nom) || "";
const nomDe = (a) => { const q = prenom(a.qui); return q && E.actifs.some((x) => x.id !== a.id && x.nom === a.nom) ? `${a.nom}, ${q}` : a.nom; };
const nomLigne = (l) => { const a = E.actifs.find((x) => x.id === (l.actif || l.vers)), q = prenom(l.qui); return a && a.nom === l.nom ? nomDe(a) : q && E.actifs.some((x) => x.nom === l.nom && x.qui !== l.qui) ? `${l.nom}, ${q}` : l.nom; };
const dejaChezMoi = (p) => { const R = reprises(p); return R.length ? `<div class="pl-miens" data-k="miens"><small>Déjà dans ton patrimoine</small><div class="puces">${R.map((a) => `<button class="puce" data-a="plan-ligne-mienne" data-v="${a.id}">${ico("plus", 16)} ${h(nomDe(a))}</button>`).join("")}</div></div>` : ""; };
// Au-delà d’un plafond (livret, PEA), elle le dit tout de suite, dans le plan comme dans la check-list. Les lignes d’un même PEA, ou d’un même livret, partagent le même plafond.
const memePlafond = (a, b) => a.enveloppe === b.enveloppe && (a.enveloppe === "pea" || (a.enveloppe === "livret" && classeSupport(a) === classeSupport(b) && (a.qui || "") === (b.qui || "")));
function trop(l, x, p) {
  if (l.fait || !l.montant) return ""; const place = placeLigne(l, x), T = p.lignes.filter((y) => !y.fait && (y === l || memePlafond(y, l))), i = T.indexOf(l), avant = somme(T.slice(0, i), (y) => y.montant); if (avant + l.montant <= place) return "";
  return place <= 0 ? "Le plafond de versements est déjà atteint." : avant ? `Avec ${T.length > 2 ? "tes autres lignes" : `« ${T[0].nom} »`}, tu dépasses le plafond : il ne reste que ${eur(place)} en tout ${l.enveloppe === "pea" ? "sur ton PEA" : "sur ce livret"}.` : `Il ne reste que ${eur(place)} avant le plafond de versements.`;
}
const alertePlafond = (l, x, p) => { const t = trop(l, x, p); return t ? `<p class="aide alerte">${ico("triangle-alert", 16)} <span>${h(t)} Baisse ce montant, ou change ton plan.</span></p>` : ""; };
function carteLigne(l, p, part, x) {
  if (l.fait) return `<div class="carte pl-ligne versee" data-k="${l.id}"><button class="pl-tete" data-a="plan-ligne" data-v="${l.id}"><i class="point s${SERIE[l.poche] || 0}"></i><span><b>${h(nomLigne(l))}</b><small>Déjà versé, donc verrouillé</small></span><b>${eur(l.montant)}</b>${ico("lock", 18)}</button></div>`;
  return `<div class="carte pl-ligne" data-k="${l.id}"><button class="pl-tete" data-a="plan-ligne" data-v="${l.id}"><i class="point s${SERIE[l.poche] || 0}"></i><span><b>${h(nomLigne(l) || "Versement à nommer")}</b><small>${h(ou(l))}</small></span>${ico("pencil", 18)}</button>
  <div class="pas"><button class="rond" data-a="plan-pas" data-v="${l.id}" data-n="-1000" aria-label="Retirer 10 €">${ico("minus", 18)}</button>${montant("plan-ligne-montant", l.montant, { d: { v: l.id }, nom: `Montant pour ${l.nom}` })}<button class="rond" data-a="plan-pas" data-v="${l.id}" data-n="1000" aria-label="Ajouter 10 €">${ico("plus", 18)}</button><em>${l.montant && !part ? "< 1".replace("<", "&lt;") : part} %</em></div>
  ${l.montant ? "" : `<p class="aide">${ico("info", 16)} À 0 €, cette ligne ne sera pas gardée.</p>`}${alertePlafond(l, x, p)}</div>`;
}
const ou = (l) => (l.poche === "dette" ? l.plateforme || "Auprès de ton organisme de crédit" : `${envNom(l.enveloppe)}${l.plateforme ? `, ${l.plateforme}` : ""}`);

// --- check-list : rouge à faire, vert fait -------------------------------------------
const parPlateforme = (L) => { const G = new Map(); for (const l of L) { const k = l.plateforme?.trim() || (l.poche === "dette" ? "Mes crédits" : "Autres versements"); G.set(k, [...(G.get(k) || []), l]); } return [...G].map(([nom, lignes]) => ({ nom, lignes, total: somme(lignes, (l) => l.montant), faits: lignes.filter((l) => l.fait).length })); };
function checklist(m, b) {
  const p = m.plan, faits = p.lignes.filter((l) => l.fait), place = faits.reduce((t, l) => t + l.montant, 0), fini = faits.length === p.lignes.length, reste = Math.max(0, p.montant - place), nom = (i) => { const a = E.actifs.find((x) => x.id === i); return a && nomDe(a); }, blocs = parPlateforme(p.lignes), x = contexte(), D = p.dernier, R = p.restait, d = dispo(m, b), haut = m.genere && !faits.length && p.montant > d;
  const suite = (l) => { const c = l.fait ? l.actif : destination(l, E.actifs, E.cibles).cible, n = nom(c), dette = l.poche === "dette"; return n && n !== nomLigne(l) ? `<small>${l.fait ? (dette ? "Retiré de" : "Ajouté à") : dette ? "Fera baisser" : "Ira sur"} « ${h(n)} »</small>` : ""; };
  const de = (l) => { const c = l.fait && m.comptes.length > 1 && m.versements.find((v) => v.id === l.id)?.compte, x = c && m.comptes.find((y) => y.id === c); return x ? `<small>Parti de « ${h([x.nom, prenom(x.personne)].filter(Boolean).join(", "))} »</small>` : ""; };
  const verse = (l) => `<button class="verse ${l.fait ? "ok" : ""}" data-k="${l.id}" data-a="plan-cocher" data-v="${l.id}" role="checkbox" aria-checked="${l.fait}"><span class="case">${ico("check", 20)}</span><span class="v-t"><b>${h(nomLigne(l))}</b>${l.poche === "dette" ? "" : `<small>${h(envNom(l.enveloppe))}</small>`}${suite(l)}${de(l)}${l.fait && l.voulu > l.montant ? `<small>${eur(l.voulu)} prévus</small>` : ""}${!l.fait && R?.lignes?.[l.id] ? `<small>${eur(R.lignes[l.id])} pas placés en ${moisNom(R.cle)}</small>` : ""}${trop(l, x, p) ? `<small class="limite">${h(trop(l, x, p))} Touche « Modifier » pour changer.</small>` : ""}</span><span class="v-m"><b>${eur(l.montant)}</b><small>${l.fait ? "Fait" : "À faire"}</small></span></button>`;
  return `<h1>Ma check-list</h1><div class="carte avance ${fini ? "ok" : ""}">${pepite({ t: 74, humeur: fini ? "fete" : "content" })}<div><b>${fini ? (reste ? `Tout est fait, il reste ${eur(reste)} à placer ailleurs` : "Tout est placé, bravo") : `${eur(place)} placés sur ${eur(p.montant)}`}</b>${barre(p.montant ? (place / p.montant) * 100 : 0, { cl: fini ? "vert" : "" })}<small>${fini ? "Rendez-vous le mois prochain." : `Encore ${pluriel(p.lignes.length - faits.length, "versement")} à faire, il manque ${eur(reste)}`}</small></div></div>
  ${D ? `<p class="aide pl-avant">${ico("calendar-days", 16)}<span>En ${moisNom(D.cle)} : ${eur(D.place)} placés, ${D.faits} sur ${pluriel(D.sur, "versement")}.${faits.length ? "" : " J’ai repris le même plan, change-le si tu veux."}</span></p>` : ""}
  ${haut ? `<p class="aide alerte">${ico("triangle-alert", 16)} ${d ? `Ce mois-ci te laisse ${eur(d)}, ton plan en demande ${eur(p.montant)}.` : "Ce mois-ci ne dégage pas de quoi suivre ce plan sans entamer ton matelas."} Touche « Modifier » pour l’adapter.</p>` : ""}
  ${doubles(m)}
  ${blocs.map((g) => `<section class="pl-bloc" data-k="g-${h(g.nom)}"><div class="titre-bloc"><h2>${h(g.nom)}</h2><span>${eur(g.total)}, ${g.faits} sur ${pluriel(g.lignes.length, "fait")}</span></div><div class="check">${g.lignes.map(verse).join("")}</div></section>`).join("")}
  <p class="aide">${ico("info", 16)} Je n’ai accès à aucun compte : fais le versement chez ta banque ou ton courtier, puis coche ici. Le montant s’ajoute à ton patrimoine, et sort de ton compte.</p>
  <div class="duo">${bouton("Modifier", "plan-modifier", { cl: "creux", icone: "pencil" })}${bouton("Voir mon patrimoine", "aller", { cl: "creux", icone: "gem", d: { v: "patrimoine", racine: 1 } })}</div>`;
}
// Plusieurs lignes du même type : la personne choisit celle qui reçoit le versement.
function ficheCible() {
  const l = L(F.v); if (!l) return "";
  const d = destination(l, E.actifs, E.cibles), dette = l.poche === "dette", c = (a) => [classeDe(a).nom !== a.nom && classeDe(a).nom, a.enveloppe && a.enveloppe !== "livret" && envNom(a.enveloppe), a.plateforme].filter(Boolean).join(", ");
  return feuille(dette ? "Quel crédit as-tu remboursé ?" : "Où ranger ce versement ?", `<p class="doux">${dette ? `Je retire ${eur(l.montant)} de ce qu’il te reste à payer.` : `Tu as déjà ${d.choix.length > 1 ? "des lignes" : "une ligne"} du même type. Laquelle reçoit ces ${eur(l.montant)} ?`} Je m’en souviendrai la prochaine fois.</p>
  <div class="reponses">${d.choix.map((a) => `<button class="reponse cible ${d.conseil === a.id ? "on" : ""}" data-k="${a.id}" data-a="cible" data-v="${a.id}"><span>${h(nomDe(a))}<small>${h(c(a))}</small></span><b>${eur(mesurer(a).valeur, { rond: true })}</b></button>`).join("")}
  ${dette ? "" : `<button class="reponse cible ${d.conseil ? "" : "on"}" data-k="neuve" data-a="cible" data-v=""><span>Une nouvelle ligne<small>« ${h(l.nom)} »</small></span>${ico("plus", 20)}</button>`}</div>`);
}

// Plusieurs comptes au quotidien : la personne dit d'où part l'argent, une fois. Le même compte baisse alors dans « Mon mois » et dans le patrimoine.
function fichePayeur() {
  const l = L(F.v), m = M(); if (!l) return ""; const S = soldesDuJour(m, { personnes: E.personnes, partage: E.reglages.partage });
  return feuille("De quel compte part l’argent ?", `<p class="doux">${eur(l.montant)} pour « ${h(nomLigne(l))} ». Je m’en souviendrai la prochaine fois. Pour changer, décoche le versement et recoche-le.</p>
  <div class="reponses">${m.comptes.map((c) => `<button class="reponse cible" data-k="${h(c.id)}" data-a="payeur" data-v="${h(c.id)}"><span>${h(c.nom)}${prenom(c.personne) ? `<small>${h(prenom(c.personne))}</small>` : ""}</span>${Number.isFinite(S[c.id]) ? `<b>${eur(S[c.id])}</b>` : ""}</button>`).join("")}</div>`);
}

// Le même plan, en résumé sur la page du mois.
export function planResume(m, b) {
  const p = m.plan; if (!p?.valide) return "";
  const faits = p.lignes.filter((l) => l.fait).length, D = chargesEnDouble(p, m)[0], c = D && m.charges.find((x) => x.id === D.charge);
  return `<button class="carte plan-resume ${faits === p.lignes.length ? "ok" : ""}" data-a="aller" data-v="plan"><span class="jetons">${p.lignes.map((l) => `<i class="${l.fait ? "ok" : ""}"></i>`).join("")}</span><span><b>Mes versements du mois</b><small>${faits} sur ${pluriel(p.lignes.length, "fait")}${faits < p.lignes.length ? `, il manque ${eur(Math.max(0, p.montant - somme(p.lignes.filter((l) => l.fait), (l) => l.montant)))}` : ""}</small>${c ? `<small class="limite">« ${h(c.nom)} » est aussi dans tes charges : à vérifier</small>` : ""}</span>${ico("chevron-right", 20)}</button>`;
}

// --- fiche d'une ligne du plan ---------------------------------------------------------
const F = {};
// Des noms de supports pour aller plus vite, par ordre alphabétique : la même liste pour tout le monde, aucun n'est conseillé.
const NOMS = [["Actions", "action"], ["Crypto", "altcoin", "crypto"], ["ETF", "etf"], ["Fonds en euros", "fonds-euros", "assurance-vie"], ["LDDS", "ldds", "livret"], ["LEP", "lep", "livret"], ["Livret A", "livret-a", "livret"], ["Obligations", "obligations"], ["Or", "or"], ["PER", "per", "per"], ["SCPI", "scpi"]];
const portefeuilleDe = (nom) => { const c = classeDuNom(nom); return (NOMS.find((x) => x[0] === nom) || NOMS.find((x) => x[1] === c))?.[2] || ""; };
function ficheLigne() {
  const l = F.l;
  return feuille(F.neuve ? "Nouveau versement" : "Ce versement", `${champ("Où", texte("pl-nom", l.nom, { ph: "Livret A, PEA, or…", max: 50, focus: F.neuve && !l.nom }))}
  ${F.neuve && !l.nom ? `<div class="puces pl-noms" data-k="noms">${NOMS.map(([n]) => `<button class="puce" data-a="pl-nom-mettre" data-v="${n}">${n}</button>`).join("")}</div>` : ""}
  <div class="champ"><span class="et">Quel type de compte</span><div class="puces">${ENVELOPPES.map((e) => `<button class="puce ${l.enveloppe === e.id ? "on" : ""}" data-a="pl-env" data-v="${e.id}">${e.nom}</button>`).join("")}</div></div>
  ${champ("Combien", montant("pl-montant", l.montant, {}))}
  ${champ("Chez qui", texte("pl-pf", l.plateforme, { ph: "Ta banque ou ton courtier", max: 40 }))}`, { pied: bouton(F.neuve ? "Ajouter" : "Enregistrer", "pl-ok") + (F.neuve ? "" : bouton("Retirer", "pl-suppr", { cl: "creux rouge", icone: "trash-2" })) });
}
// Le nom suffit parfois à savoir où ça se range (« Livret A ») : le portefeuille se coche, sauf si la personne en a déjà choisi un.
const nommer = (nom) => { if (nom.trim() !== F.l.nom) { delete F.l.vers; delete F.l.qui; } F.l.nom = nom; if (F.neuve && !F.env) { F.l.enveloppe = portefeuilleDe(nom); if (!F.l.plateforme || F.l.plateforme === "Ma banque") F.l.plateforme = F.l.enveloppe === "livret" ? "Ma banque" : ""; } };
const L = (v) => M().plan.lignes.find((x) => x.id === v);
// Un montant écrit à la main : les proportions repartent des montants affichés.
const aLaMain = () => { const p = M().plan; p.perso = true; for (const l of p.lignes) delete l.base; };
// Au-dessus d'un plafond, rien n'est noté : on propose ce qui rentre.
const fichePlein = () => { const l = L(F.v), r = F.plein; return !l || !r ? "" : feuille("Ça ne rentre pas en entier", `<p>${h(r.texte)}</p><p class="doux">Je n’ai rien noté. ${r.place ? "Le reste du plan pourra aller ailleurs." : "Choisis un autre endroit pour cette somme."}</p>`, { pied: (r.place ? bouton(`Noter ${eur(r.place)}`, "plein-noter", { d: { v: "place" } }) : "") + bouton(`J’ai vraiment versé ${eur(l.montant)}`, "plein-noter", { cl: "creux", d: { v: "tout" } }) }); };
function cocher(l, cible, o = {}) {
  F.compte = o.compte ?? null; let r; maj(() => { r = cocherLigne(E, M(), l, { cible, id, eur, ...o }); if (r.ok) noterPatrimoine(); }); if (!r.ok) { Object.assign(F, { v: l.id, plein: r, cible }); vibrer(); return ouvrir("plein", fichePlein); } vibrer(l.fait ? [12, 30, 20] : 8);
  if (l.fait) pluie(M().plan.lignes.every((x) => x.fait) ? 40 : 9, document.querySelector(`.verse[data-v="${l.id}"] .case`));
}
const payer = (l, cible) => { if (payeurDe(E, M(), l, cible).demander) { Object.assign(F, { v: l.id, cible }); return ouvrir("payeur", fichePayeur); } cocher(l, cible); };
// Une autre somme ne touche à aucune ligne : la personne ajuste elle-même, ou demande « Ajuster ».
const changer = (v, o = {}) => maj(() => { const m = M(); m.plan = { ...m.plan, ...o, montant: v }; });
const lu = (el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro").classList.toggle("faux", faux); return faux ? NaN : v; }; // un montant négatif n'a pas de sens ici

agir({
  "vers-plan": () => { if (!premium()) return aller("abonnement"); maj(() => { const m = M(), total = dispo(m, B()); m.plan = m.plan ? duJour(m.plan, total) : planRepris(E.mois, m.cle) || (total ? planNeuf(total) : null); }); aller("plan"); },
  "plan-libre-montant": (d, el) => { const v = lu(el); if (!Number.isNaN(v)) { S.libre = v; rendre(); } },
  "plan-libre": (d, el) => { if (!S.libre) return secouer(el); maj(() => { M().plan = planNeuf(S.libre, { ecrit: true }); }); S.libre = null; scrollTo({ top: 0, behavior: "instant" }); },
  "plan-montant": (d, el) => { const v = lu(el); if (v !== null && !Number.isNaN(v)) changer(v, { ecrit: true }); },
  "plan-rythme": (d) => { vibrer(8); maj(() => { M().plan.rythme = d.o; }); },
  "double-plan": (d) => { const m = M(), c = m.charges.find((x) => x.id === d.v), r = photo(); if (!c) return; maj(() => { m.charges = m.charges.filter((x) => x !== c); if (c.etat === "inclus") for (const i of d.l.split(",")) { const l = L(i); if (l) l.inclus = true; } }); vibrer(); dire(`« ${c.nom} » est retiré de tes charges`, { annuler: r }); }, // déjà parti du compte : la case cochée ne le retirera pas une deuxième fois
  "double-charge": (d) => { const r = photo(), I = d.l.split(","); maj(() => { const p = M().plan, x = p.lignes.filter((l) => I.includes(l.id)); p.lignes = p.lignes.filter((l) => !x.includes(l)); p.montant = Math.max(0, p.montant - somme(x, (l) => l.montant)); p.perso = p.ecrit = true; if (!p.lignes.length) p.valide = false; }); vibrer(); dire("C’est retiré de ton plan", { annuler: r }); },
  "double-deux": (d) => maj(() => { for (const i of d.l.split(",")) { const l = L(i); if (l) l.deux = true; } }),
  "plan-ajuster": (d, el) => maj(() => { const p = M().plan, x = contexte(); let q = ajuster(p, x); if (ecart(q)) q = ajuster({ ...p, lignes: p.lignes.map((l) => ({ ...l, fixe: false })) }, x); if (ecart(q) > 0) { M().plan = q; secouer(el); return dire(`Il reste ${eur(ecart(q))} : tes livrets ou ton PEA n’ont plus la place. Ajoute un autre versement.`, { ton: "non" }); } if (ecart(q)) { secouer(el); return dire("Des versements déjà faits dépassent ce montant.", { ton: "non" }); } M().plan = q; vibrer(); }),
  "plan-pas": (d) => maj(() => { const l = L(d.v); if (!l || l.fait) return; l.montant = Math.max(0, l.montant + +d.n); l.fixe = true; aLaMain(); vibrer(6); }),
  "plan-ligne-montant": (d, el) => { const v = lu(el); if (!Number.isNaN(v)) maj(() => { const l = L(d.v); if (!l || l.fait) return; l.montant = v || 0; l.fixe = true; aLaMain(); }); },
  "plan-ligne": (d) => { if (L(d.v).fait) return dire("Ce versement est fait. Décoche-le dans ta check-list pour le changer."); F.neuve = false; F.l = { ...L(d.v) }; ouvrir("pl", ficheLigne, { sur: () => ({ ligne: F.neuve ? null : F.l.id, liste: "plan" }) }); },
  "plan-ligne-neuve": () => { const p = M().plan, l = { id: id(), nom: "", enveloppe: "", montant: Math.max(0, ecart(p)),  fixe: true, fait: false, actif: null }; F.neuve = true; F.env = false; F.l = { ...l, plateforme: "" }; ouvrir("pl", ficheLigne, { sur: () => ({ ligne: F.neuve ? null : F.l.id, liste: "plan" }) }); },
  "plan-ligne-mienne": (d) => { const p = M().plan, a = E.actifs.find((x) => x.id === d.v); if (!a) return; const env = enveloppeDe(a) || "autre"; F.neuve = true; F.env = true; F.l = { id: id(), nom: a.nom, vers: a.id, ...(a.qui ? { qui: a.qui } : {}), classe: a.classe, poche: pocheDe(a.classe, a.nom) || null, enveloppe: env, plateforme: a.plateforme || (env === "livret" ? "Ma banque" : ""), montant: Math.max(0, ecart(p)),  fixe: true, fait: false, actif: null }; ouvrir("pl", ficheLigne, { sur: () => ({ ligne: null, liste: "plan" }) }); },
  "pl-nom": (d, el) => { nommer(el.value); rendre(); }, "pl-nom-mettre": (d) => { nommer(d.v); vibrer(6); rendre(); }, "pl-pf": (d, el) => { F.l.plateforme = el.value; },
  "pl-env": (d) => { const pf = F.l.plateforme; F.env = true; if (F.l.enveloppe !== d.v) delete F.l.vers; F.l.enveloppe = d.v; F.l.classe = null; if (!pf || pf === "Ma banque") F.l.plateforme = d.v === "livret" ? "Ma banque" : ""; rendre(); },
  "pl-montant": (d, el) => { const v = lu(el); if (!Number.isNaN(v)) { F.l.montant = v || 0; rendre(); } },
  "pl-ok": (d, el) => { if (!F.l.nom.trim()) { secouer(el); return dire("Dis-moi où va cet argent.", { ton: "non" }); } if (!F.l.enveloppe) { secouer(el); return dire("Choisis le type de compte.", { ton: "non" }); } maj(() => { const p = M().plan, i = p.lignes.findIndex((x) => x.id === F.l.id), avant = p.lignes[i], x = { ...F.l, nom: F.l.nom.trim() }; if (!avant || avant.nom !== x.nom || avant.enveloppe !== x.enveloppe) { if (x.poche !== "dette" || classeDuNom(x.nom)) x.poche = pocheDe(classeSupport(x), x.nom) || x.poche || null; } if (!avant || avant.montant !== x.montant) { x.fixe = true; delete x.base; aLaMain(); } p.perso = true; if (i < 0) p.lignes.push(x); else p.lignes[i] = x; }); fermer("pl"); vibrer(); },
  "pl-suppr": () => { const r = photo(); maj(() => { const p = M().plan; p.perso = true; p.lignes = p.lignes.filter((x) => x.id !== F.l.id); }); fermer("pl"); dire("Versement retiré", { annuler: r }); },
  "plan-valider": (d, el) => { const p = M().plan; if (ecart(p) || !p.lignes.some((l) => l.montant > 0)) { secouer(el); return; } maj(() => { p.lignes = p.lignes.filter((l) => l.montant > 0); p.valide = true; }); vibrer([15, 40, 25]); pluie(20, el); scrollTo({ top: 0, behavior: "instant" }); },
  "plan-modifier": () => maj(() => { M().plan.valide = false; M().plan.perso = true; }),
  "plan-cocher": (d) => { const l = L(d.v), x = !l.fait ? destination(l, E.actifs, E.cibles) : null; if (x?.demander) { F.v = l.id; return ouvrir("cible", ficheCible); } if (!x) return cocher(l, null); payer(l, x.cible ?? null); },
  payeur: (d) => { const l = L(F.v); fermer("payeur"); if (l && !l.fait) cocher(l, F.cible, { compte: d.v }); },
  "plein-noter": (d) => { const l = L(F.v), place = F.plein?.place; fermer("plein"); if (l && !l.fait) cocher(l, F.cible, { ...(d.v === "place" ? { montant: place } : { sur: true }), ...(F.compte ? { compte: F.compte } : {}) }); },
  cible: (d) => { const l = L(F.v); if (!l || l.fait) return; fermer("cible"); payer(l, d.v || null); },
});
