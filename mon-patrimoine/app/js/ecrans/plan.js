import { E, M, B, bilanDe, maj, photo, id, premium, noterPatrimoine, auChangement, moisNom } from "../etat.js";
import { somme, planRepris } from "../calculs/budget.js";
import { QUESTIONS, PROFILS, profil as calculer, repartir, adapter, completer, partager, ajuster, ecart, moinsCheres, fraisLigne, minimums } from "../calculs/repartition.js";
import { classeDe, classeDuNom, classeSupport, pocheDe, existant, destination, cocherLigne, mesurer, pourcents } from "../calculs/patrimoine.js";
import { PLATEFORMES } from "../contenu/plateformes.js";
import { ENVELOPPES } from "../contenu/classes.js";
import { h, ico, eur, pct, agir, bouton, aller, retour, rendre, pluie, vibrer, nav, montant, texte, lire, dire, secouer, ouvrir, fermer, feuille, champ, mention, pluriel, inter, segments, calme, dateCourte, barre } from "../ui.js";
import { pepite, parle } from "../pepite.js";
import { empile } from "./graphes.js";

// --- le profil : une question par écran -------------------------------------------
// Les réponses restent un brouillon jusqu'à la dernière : un questionnaire interrompu ne change ni le profil, ni le plan.
const Q = { n: 0, rep: null };
const depart = () => Object.assign(Q, { n: 0, rep: null });
auChangement(depart);
export const ACC = { 1: "cocon", 2: "balade", 3: "rando", 4: "voile", 5: "fusee" };
export function profil() {
  if (nav.p.resultat && E.profil) return resultat();
  const q = QUESTIONS[Q.n], v = (Q.rep ??= { ...E.reponses })[q.id];
  return `<section class="page-quiz" data-k="q${Q.n}"><div class="quiz-tete">${barre(((Q.n + 1) / QUESTIONS.length) * 100, { nom: `Question ${Q.n + 1} sur ${QUESTIONS.length}` })}<span>${Q.n + 1}/${QUESTIONS.length}</span></div>
  <div class="quiz-pepite">${pepite({ t: 104, humeur: ["pense", "content", "inquiet", "content", "clin", "pense", "content"][Q.n], cl: "flotte" })}</div><h1>${q.q}</h1>${q.aide ? `<p class="doux centre-t">${q.aide}</p>` : ""}
  <div class="reponses">${q.r.map(([t, s]) => `<button class="reponse ${v === s ? "on" : ""}" data-a="quiz" data-v="${s}"><span>${t}</span>${ico("check", 20)}</button>`).join("")}</div></section>`;
}
function resultat() {
  const p = profilActuel(), dit = calculer(E.reponses), freins = dit.niveau === p.niveau ? dit.freins : [], P = PROFILS[p.niveau - 1], L = repartir(100000, p);
  return `<section class="page-resultat" data-k="res${p.niveau}"><div class="res-haut n${p.niveau}">${pepite({ t: 150, humeur: "fete", acc: ACC[p.niveau], cl: "flotte" })}<small>Ton profil</small><h1>${P.nom}</h1><span class="puce on">${P.mot}</span></div>
  <p class="doux centre-t">${P.texte}</p>
  <div class="echelle" role="img" aria-label="Niveau ${p.niveau} sur 5">${PROFILS.map((x) => `<i class="${x.niveau === p.niveau ? "on" : ""}"><b></b><small>${x.mot}</small></i>`).join("")}</div>
  ${freins.map((f) => `<div class="carte frein">${ico("shield-check", 22)}<p>${f}</p></div>`).join("")}
  <h3>Une répartition type pour ce profil</h3><div class="carte">${empile(L.map((l) => ({ nom: l.nom, valeur: l.montant, serie: SERIE[l.id] })), { total: 100000, part: true })}</div>${mention()}
  <div class="collant">${bouton("Voir ce que ça donne pour moi", "plan-proposer", { icone: "arrow-right" })}<button class="lien" data-a="quiz-refaire">Refaire le questionnaire</button></div></section>`;
}
const SERIE = { livret: 1, euros: 2, monde: 3, or: 4, scpi: 6, oblig: 7, crypto: 8, emergents: 5, dette: 0 };
export { SERIE };

// --- le plan du mois ----------------------------------------------------------------
const profilActuel = () => (E.profil ? { ...E.profil, court: E.profil.court ?? E.reponses.but === 0 } : { niveau: 1, secours: true });
// Les dépenses d'un mois complet : le dernier mois généré, jamais un mois à moitié rempli.
export const depensesMois = () => { const m = M()?.genere ? M() : Object.values(E.mois).filter((x) => x.genere).sort((x, y) => (x.cle < y.cle ? -1 : 1)).pop(), b = m && bilanDe(m); return b ? b.charges + b.budgets : 0; };
const contexte = () => existant(E.actifs, { depensesMois: depensesMois(), personnes: E.personnes, contrats: E.contrats });
export const envNom = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "Autre";
const unefois = (p) => p?.rythme === "une";
const plateformesDe = (l, p) => moinsCheres(PLATEFORMES, { enveloppe: l.enveloppe, classe: classeSupport(l), montant: l.montant, unefois: unefois(p) });
const ligne = (l, o) => { const x = { id: id(), nom: l.support, poche: l.id, poids: l.poids, montant: l.montant, enveloppe: l.enveloppe, pourquoi: l.pourquoi, risque: l.risque, classe: l.classe, ...(l.qui ? { qui: l.qui } : {}), fixe: false, fait: false, actif: null }; return { ...x, plateforme: l.enveloppe === "livret" ? "Ma banque" : plateformesDe(x, o)[0]?.nom || "" }; };
// o : { rythme : "mois", "une" ou "deux", mensuel : la part qui revient chaque mois }
export function proposer(total, o = {}, faits = []) {
  const p = profilActuel(), x = contexte(), L = faits.length ? completer(total, p, faits, x) : repartir(total, p, x);
  return { montant: total, niveau: p.niveau, profil: E.profil?.date ?? null, valide: false, note: adapter(p, x).notes, ...o, lignes: [...faits, ...L.map((l) => ligne(l, o))] };
}
// Refait la répartition type, sans toucher aux versements déjà faits.
export function refaire(m, total, o = { rythme: m.plan?.rythme, mensuel: m.plan?.mensuel }) {
  const faits = m.plan?.lignes.filter((l) => l.fait) || []; return proposer(Math.max(total, somme(faits, (l) => l.montant)), o, faits);
}
// Ce que le mois laisse à répartir : la part qu'il dégage, et celle qui dormait déjà sur les comptes. Un versement fait hors du plan est déjà parti.
function dispo(m, b) {
  if (!m.genere || !b.epargne) return { total: 0, mois: 0, la: 0 };
  const ailleurs = somme(m.versements.filter((v) => !m.plan?.lignes.some((l) => l.id === v.id)), (v) => v.montant), total = Math.max(0, b.epargne - ailleurs);
  if (b.parMois === undefined) return { total, mois: null, la: 0 };
  const la = Math.min(total, Math.max(0, b.dejaLa - ailleurs)); return { total, mois: total - la, la };
}
const rythmeDe = (d) => (d.mois === null ? {} : { rythme: d.mois && d.la ? "deux" : d.mois ? "mois" : "une", mensuel: d.mois });
const mensuelDe = (p) => (!p.rythme ? null : p.rythme === "mois" ? p.montant : p.rythme === "une" ? 0 : Math.min(p.mensuel || 0, p.montant));
// Pour chaque ligne, la part à programmer chaque mois. Rien à dire si tout revient, ou si rien ne revient.
const programmes = (p) => { const x = mensuelDe(p); return x && x < p.montant ? Object.fromEntries(partager(x, p.lignes.map((l) => ({ id: l.id, poids: l.montant }))).map((l) => [l.id, l.montant])) : {}; };

const S = { libre: null };
auChangement(() => { S.libre = null; });
export function plan() {
  const m = M(), b = B();
  if (!m.plan) return `<section class="page-plan">${vide(m, b)}</section>`;
  return `<section class="page-plan" data-k="${m.plan.valide ? "check" : "plan"}">${m.plan.valide ? checklist(m, b) : edition(m, b)}</section>`;
}
const vide = (m, b) => `<div class="etat-vide">${pepite({ t: 110, humeur: "pense" })}<h1>Combien veux-tu répartir ?</h1><p class="doux">${!m.genere ? "Ton mois n’est pas encore généré, mais tu peux déjà préparer une répartition." : dispo(m, b).total ? `Ton mois te permet de répartir ${eur(dispo(m, b).total)}.` : b.epargne ? "Ton épargne du mois est déjà mise de côté." : "Ton reste de fin de mois ne dépasse pas ton matelas."} Écris le montant de ton choix.</p><div class="libre">${montant("plan-libre-montant", S.libre, { gros: true, focus: true, nom: "Somme à répartir" })}</div>${bouton("Voir la répartition", "plan-libre", { off: !S.libre, icone: "arrow-right" })}${m.genere ? "" : `<button class="lien" data-a="aller" data-v="mois" data-racine="1">Remplir mon mois d’abord</button>`}</div>`;

// Un plan validé sous un autre profil ne change jamais tout seul : on prévient, la personne choisit.
const ancien = (p) => { const n = E.profil?.niveau; return !n || p.niveau === n || p.garde === n ? "" : `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>Ton profil a changé depuis ce plan</b><p>Il suit le profil « ${PROFILS[(p.niveau || 1) - 1].mot} », le tien est maintenant « ${PROFILS[n - 1].mot} ». Si tu le refais, tes versements déjà faits sont gardés.</p><div class="duo">${bouton("Refaire le plan", "plan-refaire", { large: false })}${bouton("Le garder", "plan-garder", { cl: "creux", large: false })}</div></div></div>`; };

function choixSomme(m, b, p) {
  const d = dispo(m, b), puce = (r, t, v) => `<button class="puce ${p.rythme === r && p.montant === v ? "on" : ""}" data-a="plan-choix" data-r="${r}" data-v="${v}">${t} · ${eur(v)}</button>`;
  if (d.mois === null) return "";
  if (!d.total) return `${segments("plan-rythme", [["mois", "Chaque mois"], ["une", "Une seule fois"]], p.rythme || "une", { nom: "Rythme" })}${m.genere ? "" : `<p class="aide">${ico("info", 16)} Ton mois n’est pas encore généré : vérifie que tu peux te passer de cette somme.</p>`}`;
  const x = mensuelDe(p), une = p.montant - x;
  const dire = p.rythme === "mois" || (p.rythme === "deux" && une <= 0) ? (p.montant > d.mois ? `Ton mois dégage ${eur(d.mois)} : au-delà, tu ne pourras sans doute pas le refaire chaque mois.` : `Ton mois dégage ${eur(d.mois)} : tu peux programmer cette somme chaque mois.`) : p.rythme === "une" ? "Cet argent est déjà sur tes comptes : il ne reviendra pas le mois prochain, donc une seule fois." : `${eur(x)} à programmer chaque mois, c’est ce que ton mois dégage. ${eur(une)} une seule fois : cet argent est déjà sur tes comptes.`;
  return `${d.mois && d.la ? `<div class="puces">${puce("deux", "Tout", d.total)}${puce("mois", "Chaque mois", d.mois)}${puce("une", "Une fois", d.la)}</div>` : ""}${p.montant && p.rythme ? `<p class="aide">${ico("info", 16)} ${dire}</p>` : ""}`;
}

function edition(m, b) {
  const p = m.plan, e = ecart(p), P = PROFILS[(p.niveau || 1) - 1], d = dispo(m, b), enTout = b.finApres + b.dejaPlace + (b.gelReste || 0), rien = p.montant <= 0 || !p.lignes.some((l) => l.montant > 0), N = pourcents(p.lignes.map((l) => l.montant), p.montant), prog = programmes(p);
  return `<h1>Ma répartition</h1>${ancien(p)}${parle(`Voilà une idée pour un profil <b>${P.mot.toLowerCase()}</b>. Tout se change : le support, la plateforme, le montant. C’est toi qui décides.`, { acc: ACC[p.niveau] })}
  <div class="carte somme-plan"><div><small>À répartir</small>${montant("plan-montant", p.montant, { nom: "Montant à répartir" })}</div><div class="${e ? "faux" : "juste"}"><small>Total réparti</small><b>${eur(p.montant - e)}</b></div></div>${choixSomme(m, b, p)}
  ${m.genere && p.montant > Math.max(0, enTout) ? `<div class="carte constat conseil-rouge">${ico("triangle-alert", 22)}<div><b>Tu n’as pas cette somme sur tes comptes</b><p>À la fin du mois, il te restera ${eur(Math.max(0, enTout), { rond: true })} en tout. Garde ce montant seulement si l’argent vient d’ailleurs.</p>${d.total ? bouton(`Revenir à ${eur(d.total)}`, "plan-choix", { large: false, cl: "creux", d: { r: rythmeDe(d).rythme, v: d.total } }) : ""}</div></div>` : m.genere && b.epargne && p.montant > d.total ? `<p class="aide alerte">${ico("triangle-alert", 16)} C’est ${eur(p.montant - d.total)} de plus que ton épargne conseillée : ton matelas sera entamé.</p>` : ""}
  ${p.note?.length ? `<div class="carte frein">${ico("shield-check", 22)}<div><b>Adapté à ta situation</b>${p.note.map((n) => `<p>${h(n)}</p>`).join("")}</div></div>` : ""}
  <div class="liste-cartes">${p.lignes.map((l, i) => carteLigne(l, p, N[i], prog[l.id])).join("")}</div>
  <button class="ajout carte" data-a="plan-ligne-neuve">${ico("plus", 18)} Ajouter un support</button>
  ${miniInconnus(p)}<details class="pourquoi"><summary>${ico("circle-question-mark", 18)} Pourquoi ces plateformes ?</summary><p>Classées par frais pour le montant de ta ligne, à partir des grilles tarifaires publiques. La règle est la même pour tout le monde, et aucune ne me paie pour être là. Vérifie toujours les frais et le minimum demandé avant d’ouvrir un compte.</p></details>${mention()}
  <div class="collant pl-pied">${e ? `<div class="bandeau pl-reste ${e < 0 ? "rouge" : ""}" role="status"><span><b>${e > 0 ? `Il manque ${eur(e)}` : `${eur(-e)} de trop`}</b><small>${eur(p.montant - e)} répartis sur ${eur(p.montant)}</small></span>${bouton("Ajuster", "plan-ajuster", { large: false })}</div>` : ""}${bouton(rien ? "Choisis un montant" : e ? "Le total doit tomber juste" : "Valider mon plan", "plan-valider", { off: rien || !!e, icone: rien || e ? "circle-alert" : "check" })}<button class="lien" data-a="plan-refaire">Repartir de la répartition type</button></div>`;
}
// Les frais en une phrase, au montant de la ligne. Jamais de tarif inventé : inconnu se dit « à vérifier ».
const centimes = (x) => eur(Math.ceil(x * 100 - 1e-9));
function fraisTexte(f) {
  if (!f) return "Frais à vérifier pour ce support.";
  const achat = f.achat === null ? "Frais d’achat à vérifier" : f.achat === 0 ? `0 € à l’achat${f.programme ? " programmé" : ""}${f.mot ? ` ${f.mot}` : ""}` : `${centimes(f.achat)} à l’achat${f.part ? `, soit ${pct(f.part, { d: 2 })}` : ""}`;
  return `${achat}${f.sinon ? `, sinon ${centimes(f.sinon)}` : ""}.${f.an ? ` Puis ${pct(f.an, { d: 2 })} par an de tout ce que tu gardes.` : ""}`;
}
function alerteFrais(l, p, f) {
  if (!f?.cher || !l.montant) return "";
  const gratuit = plateformesDe(l, p).some((x) => fraisLigne(x, { enveloppe: l.enveloppe, classe: classeSupport(l), montant: l.montant })?.achat === 0);
  return `<p class="aide alerte">${ico("triangle-alert", 16)} ${centimes(f.achat)} sur ${eur(l.montant)}, c’est ${pct(f.part)} : tu peux ${[f.regrouper && "regrouper tes versements", gratuit ? "choisir une plateforme sans frais d’achat" : "comparer avec les autres plateformes"].filter(Boolean).join(" ou ")}.</p>`;
}
const fraisDe = (l, p) => { const x = PLATEFORMES.find((y) => y.nom === l.plateforme && y.enveloppes.includes(l.enveloppe)); return x && { x, f: fraisLigne(x, { enveloppe: l.enveloppe, classe: classeSupport(l), montant: l.montant, unefois: unefois(p) }) }; };
// Les minimums : ceux que je connais, et l'aveu quand je ne les connais pas. Un compte déjà ouvert n'est plus concerné.
const nomPlat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*\)/, "").trim(), ouvertChez = (l, x) => E.actifs.some((a) => a.enveloppe === l.enveloppe && nomPlat(a.plateforme) === nomPlat(x.nom));
const miniDe = (l, x, p) => minimums(x, { enveloppe: l.enveloppe, classe: classeSupport(l), montant: l.montant, unefois: unefois(p), ouvert: ouvertChez(l, x) });
const miniDit = (y) => `${eur(y.euros * 100)}${{ ouverture: " pour commencer", programme: " par mois", versement: "" }[y.quand]}${y.mot ? (y.quand === "ouverture" ? `, ${y.mot}` : ` ${y.mot}`) : ""}`;
const miniTexte = (m) => (m.sur.length ? `Au moins ${m.sur.map(miniDit).join(", puis ")}.` : m.inconnu ? `Minimum pas connu ici${m.ailleurs.length ? ` pour ce placement (${m.ailleurs.map(miniDit).join(", ")})` : ""} : vérifie-le avant d’ouvrir.` : "");
function alerteMini(l, x, p) { const b = miniDe(l, x, p).sur.find((y) => y.dessous); return !b || !l.montant ? "" : `<p class="aide alerte">${ico("triangle-alert", 16)} <span>${h(x.nom)} demande au moins ${miniDit(b)}. Avec ${eur(l.montant)}, tu peux ${b.quand === "ouverture" ? "attendre d’avoir cette somme" : unefois(p) ? "mettre plus sur cette ligne" : "regrouper plusieurs mois"} ou choisir une autre plateforme.</span></p>`; }
// Une seule phrase pour tout le plan, plutôt qu'une par ligne.
function miniInconnus(p) {
  const N = [...new Set(p.lignes.filter((l) => l.montant && !l.fait).flatMap((l) => { const y = fraisDe(l, p); return y && miniDe(l, y.x, p).inconnu ? [y.x.nom] : []; }))]; return !N.length ? "" : `<p class="aide">${ico("info", 16)} <span>Certains contrats demandent un minimum pour ouvrir ou pour verser. Je ne le connais pas pour ce plan chez ${N.length > 1 ? `${N.slice(0, -1).map(h).join(", ")} et ${h(N.at(-1))}` : h(N[0])} : vérifie-le avant d’ouvrir, surtout pour une petite somme.</span></p>`;
}
function carteLigne(l, p, part, mois) {
  if (l.fait) return `<div class="carte pl-ligne versee" data-k="${l.id}"><button class="pl-tete" data-a="plan-ligne" data-v="${l.id}"><i class="point s${SERIE[l.poche] || 0}"></i><span><b>${h(l.nom)}</b><small>Déjà versé, donc verrouillé</small></span><b>${eur(l.montant)}</b>${ico("lock", 18)}</button></div>`;
  const y = l.montant ? fraisDe(l, p) : null;
  return `<div class="carte pl-ligne" data-k="${l.id}"><button class="pl-tete" data-a="plan-ligne" data-v="${l.id}"><i class="point s${SERIE[l.poche] || 0}"></i><span><b>${h(l.nom || "Support à nommer")}</b><small>${h(ou(l))}</small></span>${ico("pencil", 18)}</button>
  <div class="pas"><button class="rond" data-a="plan-pas" data-v="${l.id}" data-n="-1000" aria-label="Retirer 10 €">${ico("minus", 18)}</button>${montant("plan-ligne-montant", l.montant, { d: { v: l.id }, nom: `Montant pour ${l.nom}` })}<button class="rond" data-a="plan-pas" data-v="${l.id}" data-n="1000" aria-label="Ajouter 10 €">${ico("plus", 18)}</button><em>${l.montant && !part ? "< 1".replace("<", "&lt;") : part} %</em></div>
  ${l.montant ? "" : `<p class="aide">${ico("info", 16)} À 0 €, cette ligne ne sera pas gardée. Sous 10 €, les frais et le suivi n’ont plus de sens.</p>`}${mois ? `<p class="aide">${ico("calendar-days", 16)} Dont <b>${eur(mois)}</b> à programmer chaque mois.</p>` : ""}
  ${l.pourquoi || y ? `<p class="aide">${h(l.pourquoi || "")}${y ? `${l.pourquoi ? "<br>" : ""}<b>${h(y.x.nom)}</b> : ${fraisTexte(y.f)}` : ""}</p>` : ""}${y ? alerteFrais(l, p, y.f) + alerteMini(l, y.x, p) : ""}</div>`;
}
const ou = (l) => (l.poche === "dette" ? l.plateforme || "Auprès de ton organisme de crédit" : `${envNom(l.enveloppe)}${l.plateforme ? ` · ${l.plateforme}` : ""}`);

// --- check-list : rouge à faire, vert fait -------------------------------------------
const parPlateforme = (L) => { const G = new Map(); for (const l of L) { const k = l.plateforme?.trim() || (l.poche === "dette" ? "Mes crédits" : "Plateforme à choisir"); G.set(k, [...(G.get(k) || []), l]); } return [...G].map(([nom, lignes]) => ({ nom, lignes, total: somme(lignes, (l) => l.montant), faits: lignes.filter((l) => l.fait).length })); };
function checklist(m, b) {
  const p = m.plan, faits = p.lignes.filter((l) => l.fait), place = faits.reduce((t, l) => t + l.montant, 0), fini = faits.length === p.lignes.length, reste = Math.max(0, p.montant - place), prog = programmes(p), nom = (i) => E.actifs.find((a) => a.id === i)?.nom, blocs = parPlateforme(p.lignes), D = p.dernier, R = p.restait, d = dispo(m, b), haut = m.genere && !faits.length && d.mois !== null && p.montant > d.total;
  const suite = (l) => { if (!E.majAuto) return ""; const c = l.fait ? l.actif : destination(l, E.actifs, E.cibles).cible, n = nom(c), dette = l.poche === "dette"; return n && n !== l.nom ? `<small>${l.fait ? (dette ? "Retiré de" : "Ajouté à") : dette ? "Fera baisser" : "Ira sur"} « ${h(n)} »</small>` : ""; };
  const verse = (l) => `<button class="verse ${l.fait ? "ok" : ""}" data-k="${l.id}" data-a="plan-cocher" data-v="${l.id}" role="checkbox" aria-checked="${l.fait}"><span class="case">${ico("check", 20)}</span><span class="v-t"><b>${h(l.nom)}</b>${l.poche === "dette" ? "" : `<small>${h(envNom(l.enveloppe))}</small>`}${prog[l.id] ? `<small>Dont ${eur(prog[l.id])} chaque mois</small>` : ""}${suite(l)}${l.fait && l.voulu > l.montant ? `<small>${eur(l.voulu)} prévus</small>` : ""}${!l.fait && R?.lignes?.[l.id] ? `<small>${eur(R.lignes[l.id])} pas placés en ${moisNom(R.cle)}</small>` : ""}</span><span class="v-m"><b>${eur(l.montant)}</b><small>${l.fait ? "Fait" : "À faire"}</small></span></button>`;
  return `<h1>Ma check-list</h1>${ancien(p)}<div class="carte avance ${fini ? "ok" : ""}">${pepite({ t: 74, humeur: fini ? "fete" : "content", acc: ACC[p.niveau] })}<div><b>${fini ? (reste ? `Tout est fait, il reste ${eur(reste)} à placer ailleurs` : "Tout est placé, bravo") : `${eur(place)} placés sur ${eur(p.montant)}`}</b>${barre(p.montant ? (place / p.montant) * 100 : 0, { cl: fini ? "vert" : "" })}<small>${fini ? "Rendez-vous le mois prochain." : `Encore ${pluriel(p.lignes.length - faits.length, "versement")} à faire`}</small></div></div>
  ${D ? `<p class="aide pl-avant">${ico("calendar-days", 16)}<span>En ${moisNom(D.cle)} : ${eur(D.place)} placés, ${D.faits} sur ${pluriel(D.sur, "versement")}.${faits.length ? "" : " J’ai repris le même plan, change-le si tu veux."}</span></p>` : ""}
  ${haut ? `<p class="aide alerte">${ico("triangle-alert", 16)} ${d.total ? `Ce mois-ci te permet de répartir ${eur(d.total)}, ton plan en demande ${eur(p.montant)}.` : "Ce mois-ci ne dégage pas de quoi suivre ce plan sans entamer ton matelas."} Touche « Modifier » pour l’adapter.</p>` : ""}
  ${blocs.map((g) => `<section class="pl-bloc" data-k="g-${h(g.nom)}"><div class="titre-bloc"><h2>${h(g.nom)}</h2><span>${eur(g.total)} · ${g.faits} sur ${pluriel(g.lignes.length, "fait")}</span></div><div class="check">${g.lignes.map(verse).join("")}</div></section>`).join("")}
  ${inter("maj-auto", E.majAuto, "Mettre à jour mon patrimoine", { aide: "Quand je coche, le montant s’ajoute à la bonne ligne. Décoche puis recoche pour en choisir une autre." })}
  ${E.majAuto && E.actifs.some((a) => a.classe === "compte-courant") ? inter("plan-puiser", E.puiser !== false, "Le retirer de mon compte courant", { aide: "Ton compte courant est dans ton patrimoine : sans ça, le même argent compterait deux fois." }) : ""}
  <p class="aide">${ico("info", 16)} Je n’ai accès à aucun compte : fais le versement chez ta banque ou ton courtier, puis coche ici.</p>
  <div class="duo">${bouton("Modifier", "plan-modifier", { cl: "creux", icone: "pencil" })}${bouton("Voir mon patrimoine", "aller", { cl: "creux", icone: "gem", d: { v: "patrimoine", racine: 1 } })}</div>
  ${fini ? "" : `<div class="collant pl-pied"><div class="bandeau pl-reste" role="status"><span><b>Il manque ${eur(reste)}</b><small>${faits.length} sur ${pluriel(p.lignes.length, "versement")}, ${eur(place)} placés</small></span></div></div>`}`;
}
// Plusieurs lignes du même type : la personne choisit celle qui reçoit le versement.
function ficheCible() {
  const l = L(F.v); if (!l) return "";
  const d = destination(l, E.actifs, E.cibles), dette = l.poche === "dette", c = (a) => [classeDe(a).nom !== a.nom && classeDe(a).nom, a.enveloppe && a.enveloppe !== "livret" && envNom(a.enveloppe), a.plateforme].filter(Boolean).join(" · ");
  return feuille(dette ? "Quel crédit as-tu remboursé ?" : "Où ranger ce versement ?", `<p class="doux">${dette ? `Je retire ${eur(l.montant)} de ce qu’il te reste à payer.` : `Tu as déjà ${d.choix.length > 1 ? "des lignes" : "une ligne"} du même type. Laquelle reçoit ces ${eur(l.montant)} ?`} Je m’en souviendrai la prochaine fois.</p>
  <div class="reponses">${d.choix.map((a) => `<button class="reponse cible ${d.conseil === a.id ? "on" : ""}" data-k="${a.id}" data-a="cible" data-v="${a.id}"><span>${h(a.nom)}<small>${h(c(a))}</small></span><b>${eur(mesurer(a).valeur, { rond: true })}</b></button>`).join("")}
  ${dette ? "" : `<button class="reponse cible ${d.conseil ? "" : "on"}" data-k="neuve" data-a="cible" data-v=""><span>Une nouvelle ligne<small>« ${h(l.nom)} »</small></span>${ico("plus", 20)}</button>`}</div>`);
}

// Le même plan, en résumé sur la page du mois.
export function planResume(m, b) {
  const p = m.plan; if (!p?.valide) return "";
  const faits = p.lignes.filter((l) => l.fait).length;
  return `<button class="carte plan-resume ${faits === p.lignes.length ? "ok" : ""}" data-a="aller" data-v="plan"><span class="jetons">${p.lignes.map((l) => `<i class="${l.fait ? "ok" : ""}"></i>`).join("")}</span><span><b>Mes versements du mois</b><small>${faits} sur ${pluriel(p.lignes.length, "fait")}${faits < p.lignes.length ? ` · il manque ${eur(Math.max(0, p.montant - somme(p.lignes.filter((l) => l.fait), (l) => l.montant)))}` : ""}</small></span>${ico("chevron-right", 20)}</button>`;
}

// --- fiche d'une ligne du plan ---------------------------------------------------------
const F = {};
function ficheLigne() {
  const l = F.l, p = M().plan, P = plateformesDe(l, p), base = { enveloppe: l.enveloppe, classe: classeSupport(l), montant: l.montant || 10000, unefois: unefois(p) }, y = fraisDe(l, p);
  const an = (f) => (!f || f.premiere === null || f.garde ? "" : `<em>${f.premiere ? `≈ ${E.reglages.discret ? "•••" : f.premiere.toLocaleString("fr-FR", { maximumFractionDigits: f.premiere < 100 ? 1 : 0 })} €` : "0 €"} la 1re année</em>`);
  return feuille(F.neuve ? "Nouveau support" : "Ce support", `${champ("Support", texte("pl-nom", l.nom, { ph: "ETF Monde, Livret A…", max: 50, focus: F.neuve }))}
  <div class="champ"><span class="et">Portefeuille</span><div class="puces">${ENVELOPPES.map((e) => `<button class="puce ${l.enveloppe === e.id ? "on" : ""}" data-a="pl-env" data-v="${e.id}">${e.nom}</button>`).join("")}</div></div>
  ${champ("Montant", montant("pl-montant", l.montant, {}))}${y ? alerteFrais(l, p, y.f) + alerteMini(l, y.x, p) : ""}
  ${champ("Plateforme", texte("pl-pf", l.plateforme, { ph: "Où tu fais le versement", max: 40 }))}
  ${P.length ? `<div class="pf-liste"><small>Les moins chères d’abord, pour ${eur(base.montant)} ${base.unefois ? "en une fois" : "chaque mois"}, d’après leurs tarifs publics. Je ne compte que la première année : des frais en % par an grandissent avec la somme gardée.</small>${P.map((x) => { const f = fraisLigne(x, base); return `<button class="pf ${l.plateforme === x.nom ? "on" : ""}" data-k="${x.id}" data-a="pl-pf-mettre" data-v="${h(x.nom)}"><span><b>${h(x.nom)}</b>${an(f)}</span><small>${fraisTexte(f)}${f?.garde ? ` Garde : ${h(x.frais.garde)}.` : ""}</small>${miniTexte(miniDe(l, x, p)) ? `<small>${miniTexte(miniDe(l, x, p))}</small>` : ""}<small class="att">${h(x.selon?.[l.enveloppe] ?? x.attention)}</small></button>`; }).join("")}<small>Tarifs relevés le ${dateCourte(P[0].verifie)}, ils peuvent changer.</small></div>` : ""}`, { pied: bouton(F.neuve ? "Ajouter" : "Enregistrer", "pl-ok") + (F.neuve ? "" : bouton("Retirer", "pl-suppr", { cl: "creux rouge", icone: "trash-2" })) });
}
const L = (v) => M().plan.lignes.find((x) => x.id === v);
// Au-dessus d'un plafond, rien n'est noté : on propose ce qui rentre.
const fichePlein = () => { const l = L(F.v), r = F.plein; return !l || !r ? "" : feuille("Ça ne rentre pas en entier", `<p>${h(r.texte)}</p><p class="doux">Je n’ai rien noté. ${r.place ? "Le reste du plan pourra aller ailleurs." : "Choisis un autre support pour cette somme."}</p>`, { pied: (r.place ? bouton(`Noter ${eur(r.place)}`, "plein-noter", { d: { v: "place" } }) : "") + bouton(`J’ai vraiment versé ${eur(l.montant)}`, "plein-noter", { cl: "creux", d: { v: "tout" } }) }); };
function cocher(l, cible, o = {}) {
  let r; maj(() => { r = cocherLigne(E, M(), l, { cible, id, eur, ...o }); if (r.ok) noterPatrimoine(); }); if (!r.ok) { Object.assign(F, { v: l.id, plein: r, cible }); vibrer(); return ouvrir("plein", fichePlein); } vibrer(l.fait ? [12, 30, 20] : 8);
  if (l.fait) pluie(M().plan.lignes.every((x) => x.fait) ? 40 : 9, document.querySelector(`.verse[data-v="${l.id}"] .case`));
}
// Tant que rien n'a été changé à la main, une autre somme refait toute la répartition. Sinon on ajuste les lignes de la personne.
const changer = (v, o = {}) => maj(() => { const m = M(), p = { ...m.plan, ...o, montant: v }; m.plan = p.perso ? ajuster(p, contexte()) : { ...refaire(m, v, { rythme: p.rythme, mensuel: p.mensuel }), montant: v, garde: p.garde }; });
const lu = (el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro").classList.toggle("faux", faux); return faux ? NaN : v; }; // un montant négatif n'a pas de sens ici

agir({
  "vers-plan": () => { if (!premium()) return aller("abonnement"); if (!E.profil) { depart(); return aller("profil"); } maj(() => { const m = M(); if (m.plan) return; m.plan = planRepris(E.mois, m.cle); const d = dispo(m, B()); if (!m.plan && d.total) m.plan = proposer(d.total, rythmeDe(d)); }); aller("plan"); },
  "vers-profil": () => { depart(); aller("profil", E.profil ? { resultat: 1 } : {}); },
  quiz: (d) => {
    vibrer(); Q.rep = { ...(Q.rep || E.reponses), [QUESTIONS[Q.n].id]: +d.v }; rendre(); const ici = Q.n;
    setTimeout(() => { if (nav.page !== "profil" || Q.n !== ici || !Q.rep) return; if (Q.n < QUESTIONS.length - 1) { Q.n++; nav.sens = "avant"; rendre(); } else { maj(() => { E.reponses = Q.rep; E.profil = { ...calculer(Q.rep), date: Date.now() }; }); depart(); nav.p = { resultat: 1 }; rendre(); scrollTo({ top: 0, behavior: "instant" }); pluie(28); vibrer([20, 40, 30]); } }, calme() ? 0 : 280);
  },
  "quiz-avant": () => { if (Q.n) { Q.n--; rendre(); } else retour() || aller("mois", {}, { racine: true }); },
  "quiz-refaire": () => { depart(); nav.p = {}; rendre(); },
  "plan-proposer": () => {
    maj(() => { const m = M(), p = m.plan, d = dispo(m, B()); if (p?.valide || (p && p.niveau === E.profil?.niveau && (p.perso || p.profil === E.profil?.date))) return; if (p || d.total) m.plan = refaire(m, p?.montant || d.total, p?.rythme ? undefined : rythmeDe(d)); });
    nav.page = "plan"; nav.p = {}; rendre(); scrollTo({ top: 0, behavior: "instant" });
  },
  "plan-libre-montant": (d, el) => { const v = lu(el); if (!Number.isNaN(v)) { S.libre = v; rendre(); } },
  "plan-libre": (d, el) => { if (!S.libre) return secouer(el); maj(() => { M().plan = proposer(S.libre, { rythme: "une", mensuel: 0 }); }); S.libre = null; scrollTo({ top: 0, behavior: "instant" }); },
  "plan-montant": (d, el) => { const v = lu(el); if (v !== null && !Number.isNaN(v)) changer(v); },
  "plan-choix": (d) => { vibrer(8); changer(+d.v, { rythme: d.r, mensuel: dispo(M(), B()).mois ?? undefined }); }, "plan-rythme": (d) => { vibrer(8); maj(() => { M().plan.rythme = d.o; }); },
  "plan-ajuster": (d, el) => maj(() => { const p = M().plan, x = contexte(); let q = ajuster(p, x); if (ecart(q)) q = ajuster({ ...p, lignes: p.lignes.map((l) => ({ ...l, fixe: false })) }, x); if (ecart(q) > 0) { M().plan = q; secouer(el); return dire(`Il reste ${eur(ecart(q))} : tes livrets ou ton PEA n’ont plus la place. Ajoute un autre support.`, { ton: "non" }); } if (ecart(q)) { secouer(el); return dire("Des versements déjà faits dépassent ce montant.", { ton: "non" }); } M().plan = q; vibrer(); }),
  "plan-pas": (d) => maj(() => { const l = L(d.v); if (!l || l.fait) return; l.montant = Math.max(0, l.montant + +d.n); l.fixe = true; M().plan.perso = true; vibrer(6); }),
  "plan-ligne-montant": (d, el) => { const v = lu(el); if (!Number.isNaN(v)) maj(() => { const l = L(d.v); if (!l || l.fait) return; l.montant = v || 0; l.fixe = true; M().plan.perso = true; }); },
  "plan-ligne": (d) => { if (L(d.v).fait) return dire("Ce versement est fait. Décoche-le dans ta check-list pour le changer."); F.neuve = false; F.l = { ...L(d.v) }; ouvrir("pl", ficheLigne, { sur: () => ({ ligne: F.neuve ? null : F.l.id, liste: "plan" }) }); },
  "plan-ligne-neuve": () => { const p = M().plan, l = { id: id(), nom: "", enveloppe: "pea", montant: Math.max(0, ecart(p)), poids: 10, fixe: true, fait: false, actif: null }; F.neuve = true; F.l = { ...l, plateforme: plateformesDe(l, p)[0]?.nom || "" }; ouvrir("pl", ficheLigne, { sur: () => ({ ligne: F.neuve ? null : F.l.id, liste: "plan" }) }); },
  "pl-nom": (d, el) => { F.l.nom = el.value; }, "pl-pf": (d, el) => { F.l.plateforme = el.value; rendre(); }, "pl-pf-mettre": (d) => { F.l.plateforme = d.v; vibrer(6); rendre(); },
  "pl-env": (d) => { const auto = !F.l.plateforme || F.l.plateforme === "Ma banque" || PLATEFORMES.some((x) => x.nom === F.l.plateforme); F.l.enveloppe = d.v; F.l.classe = null; if (auto) F.l.plateforme = d.v === "livret" ? "Ma banque" : plateformesDe(F.l, M().plan)[0]?.nom || ""; rendre(); },
  "pl-montant": (d, el) => { const v = lu(el); if (!Number.isNaN(v)) { F.l.montant = v || 0; rendre(); } },
  "pl-ok": (d, el) => { if (!F.l.nom.trim()) { secouer(el); return dire("Donne un nom au support.", { ton: "non" }); } maj(() => { const p = M().plan, i = p.lignes.findIndex((x) => x.id === F.l.id), avant = p.lignes[i], x = { ...F.l, nom: F.l.nom.trim() }; if (!avant || avant.nom !== x.nom || avant.enveloppe !== x.enveloppe) { x.pourquoi = ""; if (x.poche !== "dette" || classeDuNom(x.nom)) x.poche = pocheDe(classeSupport(x), x.nom) || x.poche || null; } if (!avant || avant.montant !== x.montant) x.fixe = true; p.perso = true; if (i < 0) p.lignes.push(x); else p.lignes[i] = x; }); fermer("pl"); vibrer(); },
  "pl-suppr": () => { const r = photo(); maj(() => { const p = M().plan; p.perso = true; p.lignes = p.lignes.filter((x) => x.id !== F.l.id); }); fermer("pl"); dire("Support retiré", { annuler: r }); },
  "plan-refaire": () => { const r = photo(), faits = M().plan.lignes.some((l) => l.fait); maj(() => { const m = M(); m.plan = refaire(m, m.plan.montant); }); scrollTo({ top: 0, behavior: "instant" }); dire(faits ? "Répartition refaite, tes versements faits sont gardés" : "Répartition type remise en place", { annuler: r }); },
  "plan-garder": () => maj(() => { M().plan.garde = E.profil.niveau; vibrer(8); }),
  "plan-valider": (d, el) => { const p = M().plan; if (ecart(p) || !p.lignes.some((l) => l.montant > 0)) { secouer(el); return; } maj(() => { p.lignes = p.lignes.filter((l) => l.montant > 0); p.valide = true; }); vibrer([15, 40, 25]); pluie(20, el); scrollTo({ top: 0, behavior: "instant" }); },
  "plan-modifier": () => maj(() => { M().plan.valide = false; M().plan.perso = true; }),
  "plan-cocher": (d) => { const l = L(d.v), x = !l.fait && E.majAuto ? destination(l, E.actifs, E.cibles) : null; if (x?.demander) { F.v = l.id; return ouvrir("cible", ficheCible); } cocher(l, x?.cible ?? null); },
  "plein-noter": (d) => { const l = L(F.v), place = F.plein?.place; fermer("plein"); if (l && !l.fait) cocher(l, F.cible, d.v === "place" ? { montant: place } : { sur: true }); },
  cible: (d) => { const l = L(F.v); if (!l || l.fait) return; fermer("cible"); cocher(l, d.v || null); },
  "maj-auto": () => maj(() => { E.majAuto = !E.majAuto; }), "plan-puiser": () => maj(() => { E.puiser = E.puiser === false; }),
});
