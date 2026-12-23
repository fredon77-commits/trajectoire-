import { E, M, B, maj, photo, id, premium, noterPatrimoine } from "../etat.js";
import { QUESTIONS, PROFILS, profil as calculer, repartir, ajuster, ecart, moinsCheres } from "../calculs/repartition.js";
import { classeDe } from "../calculs/patrimoine.js";
import { PLATEFORMES } from "../contenu/plateformes.js";
import { ENVELOPPES } from "../contenu/classes.js";
import { h, ico, eur, agir, bouton, aller, retour, rendre, pluie, vibrer, nav, montant, texte, lire, dire, secouer, ouvrir, fermer, feuille, champ, mention, pluriel, inter, calme, dateCourte, barre } from "../ui.js";
import { pepite, parle } from "../pepite.js";
import { risque } from "./placer.js";
import { empile } from "./graphes.js";

// --- le profil : une question par écran -------------------------------------------
const Q = { n: 0 };
export const ACC = { 1: "cocon", 2: "balade", 3: "rando", 4: "voile", 5: "fusee" };
export function profil() {
  if (nav.p.resultat && E.profil) return resultat();
  const q = QUESTIONS[Q.n], v = E.reponses[q.id];
  return `<section class="page-quiz" data-k="q${Q.n}"><div class="quiz-tete">${barre(((Q.n + 1) / QUESTIONS.length) * 100, { nom: `Question ${Q.n + 1} sur ${QUESTIONS.length}` })}<span>${Q.n + 1}/${QUESTIONS.length}</span></div>
  <div class="quiz-pepite">${pepite({ t: 104, humeur: ["pense", "content", "inquiet", "content", "clin", "pense", "content"][Q.n], cl: "flotte" })}</div><h1>${q.q}</h1>${q.aide ? `<p class="doux centre-t">${q.aide}</p>` : ""}
  <div class="reponses">${q.r.map(([t, s]) => `<button class="reponse ${v === s ? "on" : ""}" data-a="quiz" data-v="${s}"><span>${t}</span>${ico("check", 20)}</button>`).join("")}</div></section>`;
}
function resultat() {
  const p = calculer(E.reponses), P = PROFILS[p.niveau - 1], L = repartir(100000, p);
  return `<section class="page-resultat" data-k="res${p.niveau}"><div class="res-haut n${p.niveau}">${pepite({ t: 150, humeur: "fete", acc: ACC[p.niveau], cl: "flotte" })}<small>Ton profil</small><h1>${P.nom}</h1><span class="puce on">${P.mot}</span></div>
  <p class="doux centre-t">${P.texte}</p>
  <div class="echelle" role="img" aria-label="Niveau ${p.niveau} sur 5">${PROFILS.map((x) => `<i class="${x.niveau === p.niveau ? "on" : ""}"><b></b><small>${x.mot}</small></i>`).join("")}</div>
  ${p.freins.map((f) => `<div class="carte frein">${ico("shield-check", 22)}<p>${f}</p></div>`).join("")}
  <h3>Une répartition type pour ce profil</h3><div class="carte">${empile(L.map((l) => ({ nom: l.nom, valeur: l.montant, serie: SERIE[l.id] })), { total: 100000, part: true })}</div>${mention()}
  <div class="collant">${bouton("Voir ce que ça donne pour moi", "plan-proposer", { icone: "arrow-right" })}<button class="lien" data-a="quiz-refaire">Refaire le questionnaire</button></div></section>`;
}
const SERIE = { livret: 1, euros: 2, monde: 3, or: 4, scpi: 6, oblig: 7, crypto: 8, emergents: 5 };
export { SERIE };

// --- le plan du mois ----------------------------------------------------------------
const plateformesDe = (env) => moinsCheres(PLATEFORMES, env, 20);
export const envNom = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "Autre";
const ligne = (l) => ({ id: id(), nom: l.support, poche: l.id, poids: l.poids, montant: l.montant, enveloppe: l.enveloppe, plateforme: l.enveloppe === "livret" ? "Ma banque" : plateformesDe(l.enveloppe)[0]?.nom || "", pourquoi: l.pourquoi, risque: l.risque, classe: l.classe, fixe: false, fait: false, actif: null });
export function proposer(total) { const p = E.profil || { niveau: 1, secours: true }; return { montant: total, niveau: p.niveau, valide: false, lignes: repartir(total, p).map(ligne) }; }

// Refait la répartition type, sans toucher aux versements déjà faits.
export function refaire(m, total) {
  const faits = m.plan?.lignes.filter((l) => l.fait) || [], pris = faits.reduce((t, l) => t + l.montant, 0), reste = Math.max(0, total - pris), neuf = proposer(reste);
  return { ...neuf, montant: Math.max(total, pris), lignes: [...faits, ...(reste ? neuf.lignes : [])] };
}
const attends = () => { dire("Génère d’abord ton mois, je répartirai ce qui reste."); aller("mois", {}, { racine: true }); };

export function plan() {
  const m = M(), b = B();
  if (!m.plan) return `<section class="page-plan">${vide(b)}</section>`;
  return `<section class="page-plan" data-k="${m.plan.valide ? "check" : "plan"}">${m.plan.valide ? checklist(m, b) : edition(m, b)}</section>`;
}
const vide = (b) => `<div class="etat-vide">${pepite({ t: 120, humeur: "pense" })}<h1>Rien à répartir ce mois-ci</h1><p class="doux">${b.epargne ? "" : "Ton reste de fin de mois ne dépasse pas ton matelas. "}Tu peux quand même préparer un plan avec le montant de ton choix.</p>${bouton("Choisir un montant", "plan-libre", { icone: "pencil" })}</div>`;

function edition(m, b) {
  const p = m.plan, e = ecart(p), P = PROFILS[(p.niveau || 1) - 1];
  return `<h1>Ma répartition</h1>${parle(`Voilà une idée pour un profil <b>${P.mot.toLowerCase()}</b>. Tout se change : le support, la plateforme, le montant. C’est toi qui décides.`, { acc: ACC[p.niveau] })}
  <div class="carte somme-plan"><div><small>À répartir ce mois-ci</small>${montant("plan-montant", p.montant, { nom: "Montant à répartir" })}</div><div class="${e ? "faux" : "juste"}"><small>Total réparti</small><b>${eur(p.montant - e)}</b></div></div>
  ${m.genere && b.epargne && p.montant > b.epargne ? `<p class="aide alerte">${ico("triangle-alert", 16)} C’est ${eur(p.montant - b.epargne)} de plus que ton épargne conseillée : ton matelas sera entamé.</p>` : ""}
  ${e ? `<div class="bandeau ${e < 0 ? "rouge" : ""}"><span><b>${e > 0 ? `Il reste ${eur(e)} à répartir` : `${eur(-e)} de trop`}</b><small>Je peux ajuster les autres lignes.</small></span>${bouton("Ajuster", "plan-ajuster", { large: false })}</div>` : ""}
  <div class="liste-cartes">${p.lignes.map((l) => carteLigne(l, p)).join("")}</div>
  <button class="ajout carte" data-a="plan-ligne-neuve">${ico("plus", 18)} Ajouter un support</button>
  <details class="pourquoi"><summary>${ico("circle-question-mark", 18)} Pourquoi ces plateformes ?</summary><p>Classées par frais, puis par largeur de l’offre, à partir des grilles tarifaires publiques. Aucune ne me paie pour être là. Vérifie toujours les frais avant d’ouvrir un compte.</p></details>${mention()}
  <div class="collant">${bouton(e ? "Le total doit tomber juste" : "Valider mon plan", "plan-valider", { off: !!e, icone: e ? "circle-alert" : "check" })}<button class="lien" data-a="plan-refaire">Repartir de la répartition type</button></div>`;
}
function carteLigne(l, p) {
  if (l.fait) return `<div class="carte pl-ligne versee" data-k="${l.id}"><button class="pl-tete" data-a="plan-ligne" data-v="${l.id}"><i class="point s${SERIE[l.poche] || 0}"></i><span><b>${h(l.nom)}</b><small>Déjà versé, donc verrouillé</small></span><b>${eur(l.montant)}</b>${ico("lock", 18)}</button></div>`;
  const part = p.montant ? Math.round((l.montant / p.montant) * 100) : 0, pf = plateformesDe(l.enveloppe).find((x) => x.nom === l.plateforme);
  return `<div class="carte pl-ligne" data-k="${l.id}"><button class="pl-tete" data-a="plan-ligne" data-v="${l.id}"><i class="point s${SERIE[l.poche] || 0}"></i><span><b>${h(l.nom || "Support à nommer")}</b><small>${h(envNom(l.enveloppe))}${l.plateforme ? ` · ${h(l.plateforme)}` : ""}</small></span>${ico("pencil", 18)}</button>
  <div class="pas"><button class="rond" data-a="plan-pas" data-v="${l.id}" data-n="-1000" aria-label="Retirer 10 €">${ico("minus", 18)}</button>${montant("plan-ligne-montant", l.montant, { d: { v: l.id }, nom: `Montant pour ${l.nom}` })}<button class="rond" data-a="plan-pas" data-v="${l.id}" data-n="1000" aria-label="Ajouter 10 €">${ico("plus", 18)}</button><em>${part} %</em></div>
  ${l.pourquoi ? `<p class="aide">${h(l.pourquoi)} ${pf?.frais?.ordre && ["pea", "cto"].includes(l.enveloppe) ? `<br><b>${h(pf.nom)}</b> : ${h(pf.frais.ordre)}.` : ""}</p>` : ""}</div>`;
}

// --- check-list : rouge à faire, vert fait -------------------------------------------
function checklist(m, b) {
  const p = m.plan, faits = p.lignes.filter((l) => l.fait), place = faits.reduce((t, l) => t + l.montant, 0), fini = faits.length === p.lignes.length;
  return `<h1>Ma check-list</h1><div class="carte avance ${fini ? "ok" : ""}">${pepite({ t: 74, humeur: fini ? "fete" : "content", acc: ACC[p.niveau] })}<div><b>${fini ? "Tout est placé, bravo" : `${eur(place)} placés sur ${eur(p.montant)}`}</b>${barre(p.montant ? (place / p.montant) * 100 : 0, { cl: fini ? "vert" : "" })}<small>${fini ? "Rendez-vous le mois prochain." : `Encore ${pluriel(p.lignes.length - faits.length, "versement")} à faire`}</small></div></div>
  <div class="check">${p.lignes.map((l) => `<button class="verse ${l.fait ? "ok" : ""}" data-k="${l.id}" data-a="plan-cocher" data-v="${l.id}" role="checkbox" aria-checked="${l.fait}"><span class="case">${ico("check", 20)}</span><span class="v-t"><b>${h(l.nom)}</b><small>${h(envNom(l.enveloppe))}${l.plateforme ? ` · ${h(l.plateforme)}` : ""}</small></span><span class="v-m"><b>${eur(l.montant)}</b><small>${l.fait ? "Fait" : "À faire"}</small></span></button>`).join("")}</div>
  ${inter("maj-auto", E.majAuto, "Mettre à jour mon patrimoine", { aide: "Quand je coche, le montant s’ajoute à la bonne ligne." })}
  <p class="aide">${ico("info", 16)} Je n’ai accès à aucun compte : fais le versement chez ta banque ou ton courtier, puis coche ici.</p>
  <div class="duo">${bouton("Modifier", "plan-modifier", { cl: "creux", icone: "pencil" })}${bouton("Voir mon patrimoine", "aller", { cl: "creux", icone: "gem", d: { v: "patrimoine", racine: 1 } })}</div>`;
}

// Le même plan, en résumé sur la page du mois.
export function planResume(m, b) {
  const p = m.plan; if (!p?.valide) return "";
  const faits = p.lignes.filter((l) => l.fait).length;
  return `<button class="carte plan-resume ${faits === p.lignes.length ? "ok" : ""}" data-a="aller" data-v="plan"><span class="jetons">${p.lignes.map((l) => `<i class="${l.fait ? "ok" : ""}"></i>`).join("")}</span><span><b>Mes versements du mois</b><small>${faits} sur ${p.lignes.length} faits</small></span>${ico("chevron-right", 20)}</button>`;
}

// --- fiche d'une ligne du plan ---------------------------------------------------------
const F = {};
function ficheLigne() {
  const l = F.l, P = plateformesDe(l.enveloppe);
  return feuille(F.neuve ? "Nouveau support" : "Ce support", `${champ("Support", texte("pl-nom", l.nom, { ph: "ETF Monde, Livret A…", max: 50, focus: F.neuve }))}
  <div class="champ"><span class="et">Portefeuille</span><div class="puces">${ENVELOPPES.map((e) => `<button class="puce ${l.enveloppe === e.id ? "on" : ""}" data-a="pl-env" data-v="${e.id}">${e.nom}</button>`).join("")}</div></div>
  ${champ("Plateforme", texte("pl-pf", l.plateforme, { ph: "Où tu fais le versement", max: 40 }))}
  ${P.length ? `<div class="pf-liste"><small>Les moins chères d’abord, d’après leurs tarifs publics</small>${P.map((x, i) => `<button class="pf ${l.plateforme === x.nom ? "on" : ""}" data-k="${x.id}" data-a="pl-pf-mettre" data-v="${h(x.nom)}"><span><b>${h(x.nom)}</b>${x.coutAn !== null ? `<em>${x.coutAn === 0 ? "0 €" : `≈ ${x.coutAn.toLocaleString("fr-FR")} €`} par an pour 100 €/mois</em>` : ""}</span><small>${h([x.frais.ordre, x.frais.gestion, x.frais.versement && `Versement : ${x.frais.versement}`].filter(Boolean)[0] || "Frais à vérifier")}</small>${x.attention ? `<small class="att">${h(x.attention)}</small>` : ""}</button>`).join("")}<small>Tarifs relevés le ${dateCourte(P[0].verifie)}, ils peuvent changer.</small></div>` : ""}
  ${champ("Montant", montant("pl-montant", l.montant, {}))}`, { pied: bouton(F.neuve ? "Ajouter" : "Enregistrer", "pl-ok") + (F.neuve ? "" : bouton("Retirer", "pl-suppr", { cl: "creux rouge", icone: "trash-2" })) });
}
const L = (v) => M().plan.lignes.find((x) => x.id === v);
const CLASSE_ENV = { livret: "livret-a", pea: "etf", cto: "etf", "assurance-vie": "unites-de-compte", per: "per", crypto: "altcoin", crowdfunding: "crowdfunding-immo", scpi: "scpi", metaux: "or", autre: "autre" };

// Coche ou décoche : le versement est noté dans le mois et, si voulu, dans le patrimoine.
export function cocher(l) {
  const m = M(); l.fait = !l.fait;
  if (l.fait) {
    m.versements.push({ id: l.id, montant: l.montant });
    if (E.majAuto) {
      const sans = (s) => (s || "").trim().toLowerCase();
      let a = E.actifs.find((x) => x.id === l.actif) || E.actifs.find((x) => sans(x.nom) === sans(l.nom) && !classeDe(x).dette) || E.actifs.find((x) => ["livret-a", "fonds-euros"].includes(l.classe) && x.classe === l.classe);
      if (!a) { a = { id: id(), classe: l.classe || CLASSE_ENV[l.enveloppe], nom: l.nom, enveloppe: l.enveloppe, plateforme: l.plateforme, valeur: 0, cout: l.enveloppe === "livret" ? null : 0 }; E.actifs.push(a); l.cree = true; }
      l.actif = a.id;
      if (a.quantite > 0 && a.prix) { l.parts = l.montant / a.prix; const c = a.prixAchat ? a.quantite * a.prixAchat + l.montant : null; l.avant = { quantite: a.quantite, prixAchat: a.prixAchat ?? null }; a.quantite = +(a.quantite + l.parts).toFixed(10); if (c) a.prixAchat = c / a.quantite; l.apres = { quantite: a.quantite, prixAchat: a.prixAchat ?? null }; }
      else { a.valeur = (a.valeur || 0) + l.montant; if (a.cout !== null && a.cout !== undefined) a.cout += l.montant; }
    }
  } else {
    m.versements = m.versements.filter((v) => v.id !== l.id);
    const a = E.actifs.find((x) => x.id === l.actif);
    if (a) {
      if (l.parts && l.apres && a.quantite === l.apres.quantite && (a.prixAchat ?? null) === l.apres.prixAchat) Object.assign(a, l.avant); // rien n'a bougé depuis : retour exact
      else if (l.parts) { const q = +(a.quantite - l.parts).toFixed(10); if (a.prixAchat && l.avant?.prixAchat) a.prixAchat = q > 0 ? Math.max(0, (a.quantite * a.prixAchat - l.montant) / q) : l.avant.prixAchat; a.quantite = Math.max(0, q); }
      else { a.valeur = Math.max(0, (a.valeur || 0) - l.montant); if (a.cout) a.cout = Math.max(0, a.cout - l.montant); }
      if (l.cree && !a.valeur && !a.quantite) E.actifs = E.actifs.filter((x) => x !== a);
    }
    delete l.parts; delete l.avant; delete l.apres; l.actif = null; l.cree = false;
  }
  noterPatrimoine();
}

agir({
  "vers-plan": () => { if (!premium()) return aller("abonnement"); if (!M()?.genere) return attends(); if (!E.profil) { Q.n = 0; return aller("profil"); } maj(() => { const m = M(), b = B(); if (!m.plan && b.epargne) m.plan = proposer(b.epargne); }); aller("plan"); },
  "vers-profil": () => { Q.n = 0; aller("profil", E.profil ? { resultat: 1 } : {}); },
  quiz: (d, el) => {
    vibrer(); maj(() => { E.reponses[QUESTIONS[Q.n].id] = +d.v; }); const ici = Q.n;
    setTimeout(() => { if (nav.page !== "profil" || Q.n !== ici) return; if (Q.n < QUESTIONS.length - 1) { Q.n++; nav.sens = "avant"; rendre(); } else { maj(() => { E.profil = { ...calculer(E.reponses), date: Date.now() }; }); nav.p = { resultat: 1 }; rendre(); scrollTo({ top: 0, behavior: "instant" }); pluie(28); vibrer([20, 40, 30]); } }, calme() ? 0 : 280);
  },
  "quiz-avant": () => { if (Q.n) { Q.n--; rendre(); } else retour() || aller("mois", {}, { racine: true }); },
  "quiz-refaire": () => { Q.n = 0; nav.p = {}; rendre(); },
  "plan-proposer": () => { if (!M()?.genere) return attends(); maj(() => { const m = M(), b = B(), faits = m.plan?.lignes.some((l) => l.fait); if (!m.plan?.valide) m.plan = b.epargne || faits ? refaire(m, b.epargne || m.plan.montant) : null; }); nav.page = "plan"; nav.p = {}; rendre(); scrollTo({ top: 0, behavior: "instant" }); },
  "plan-libre": () => maj(() => { M().plan = proposer(10000); }),
  "plan-montant": (d, el) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v)); if (v !== null && !Number.isNaN(v)) maj(() => { const p = M().plan; p.montant = Math.abs(v); M().plan = p.lignes.some((l) => l.fait) ? p : ajuster(p); }); },
  "plan-ajuster": (d, el) => maj(() => { const p = M().plan; let q = ajuster(p); if (ecart(q)) q = ajuster({ ...p, lignes: p.lignes.map((l) => ({ ...l, fixe: false })) }); if (ecart(q)) { secouer(el); return dire("Des versements déjà faits dépassent ce montant.", { ton: "non" }); } M().plan = q; vibrer(); }),
  "plan-pas": (d) => maj(() => { const l = L(d.v); if (!l || l.fait) return; l.montant = Math.max(0, l.montant + +d.n); l.fixe = true; vibrer(6); }),
  "plan-ligne-montant": (d, el) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v)); if (!Number.isNaN(v)) maj(() => { const l = L(d.v); if (!l || l.fait) return; l.montant = Math.abs(v || 0); l.fixe = true; }); },
  "plan-ligne": (d) => { if (L(d.v).fait) return dire("Ce versement est fait. Décoche-le dans ta check-list pour le changer."); F.neuve = false; F.l = { ...L(d.v) }; ouvrir("pl", ficheLigne); },
  "plan-ligne-neuve": () => { F.neuve = true; F.l = { id: id(), nom: "", enveloppe: "pea", plateforme: plateformesDe("pea")[0]?.nom || "", montant: Math.max(0, ecart(M().plan)), poids: 10, fixe: true, fait: false, actif: null }; ouvrir("pl", ficheLigne); },
  "pl-nom": (d, el) => { F.l.nom = el.value; }, "pl-pf": (d, el) => { F.l.plateforme = el.value; rendre(); }, "pl-pf-mettre": (d) => { F.l.plateforme = d.v; vibrer(6); rendre(); },
  "pl-env": (d) => { const auto = !F.l.plateforme || F.l.plateforme === "Ma banque" || PLATEFORMES.some((x) => x.nom === F.l.plateforme); F.l.enveloppe = d.v; if (auto) F.l.plateforme = d.v === "livret" ? "Ma banque" : plateformesDe(d.v)[0]?.nom || ""; F.l.classe = null; rendre(); },
  "pl-montant": (d, el) => { const v = lire(el.value); if (!Number.isNaN(v)) F.l.montant = Math.abs(v || 0); },
  "pl-ok": (d, el) => { if (!F.l.nom.trim()) { secouer(el); return dire("Donne un nom au support.", { ton: "non" }); } maj(() => { const p = M().plan, i = p.lignes.findIndex((x) => x.id === F.l.id), avant = p.lignes[i], x = { ...F.l, nom: F.l.nom.trim() }; if (avant && avant.nom !== x.nom) x.pourquoi = ""; if (!avant || avant.montant !== x.montant) x.fixe = true; if (i < 0) p.lignes.push(x); else p.lignes[i] = x; }); fermer("pl"); vibrer(); },
  "pl-suppr": () => { const r = photo(); maj(() => { const p = M().plan; p.lignes = p.lignes.filter((x) => x.id !== F.l.id); }); fermer("pl"); dire("Support retiré", { annuler: r }); },
  "plan-refaire": () => { const r = photo(), faits = M().plan.lignes.some((l) => l.fait); maj(() => { const m = M(); m.plan = refaire(m, m.plan.montant); }); dire(faits ? "Répartition refaite, tes versements faits sont gardés" : "Répartition type remise en place", { annuler: r }); },
  "plan-valider": (d, el) => { const p = M().plan; if (ecart(p) || !p.lignes.length) { secouer(el); return; } maj(() => { p.lignes = p.lignes.filter((l) => l.montant > 0); p.valide = true; }); vibrer([15, 40, 25]); pluie(20, el); scrollTo({ top: 0, behavior: "instant" }); },
  "plan-modifier": () => maj(() => { M().plan.valide = false; }),
  "plan-cocher": (d, el) => { const l = L(d.v); maj(() => cocher(l)); vibrer(l.fait ? [12, 30, 20] : 8); if (l.fait) pluie(M().plan.lignes.every((x) => x.fait) ? 40 : 9, el.querySelector(".case")); },
  "maj-auto": () => maj(() => { E.majAuto = !E.majAuto; }),
});
