import { E, M, B, maj, photo, id, auj, moisNom, moisReel, parcours, compteNom } from "../etat.js";
import { etapesDe, moisSuivant, nouvellePhoto, decaler, depense, parJour, joursRestants, meteo, cleMois } from "../calculs/budget.js";
import { h, ico, eur, agir, bouton, aller, rendre, pluie, vibrer, montant, texte, pastille, lire, dire, secouer, ouvrir, fermer, feuille, champ, barre, calme, pluriel, dateCourte } from "../ui.js";
import { pepite, meteoDessin } from "../pepite.js";
import { INFO, estOk, toutVert, resume, ligneNeuve } from "./etapes.js";
import { etat } from "./intro.js";
import { planResume } from "./plan.js";

const cap = (s) => s[0].toUpperCase() + s.slice(1);

export function mois() {
  const m = M();
  return `<section class="page-mois" data-k="mois-${m.cle}">${m.genere && toutVert(m) ? tableau(m) : preparation(m)}</section>`;
}

// Le mois à préparer ensuite : celui d'après, ou le mois en cours si on en a sauté plusieurs.
const dernier = () => Object.keys(E.mois).sort().pop();
const suivant = () => { const a = decaler(dernier(), 1), b = moisReel(); return a > b ? a : b; };
const inviter = () => `<button class="bandeau" data-a="nouveau-mois">${pastille("calendar-plus", 4, 40)}<span><b>Prépare ${moisNom(suivant())}</b><small>Je reprends tes lignes, tu mets tes soldes à jour.</small></span>${ico("chevron-right", 20)}</button>`;

const choixMois = (m) => {
  const j = new Date(), a = cleMois(j), b = decaler(a, 1);
  if (m.genere || Object.keys(E.mois).length > 1 || j.getDate() < 20) return "";
  return `<div class="segments" role="radiogroup" aria-label="Mois à préparer">${[a, b].map((c) => `<button role="radio" aria-checked="${c === m.cle}" data-a="mois-cle" data-v="${c}">${cap(moisNom(c))}</button>`).join("")}</div>`;
};

function preparation(m) {
  const L = etapesDe(parcours()), n = L.filter((e) => estOk(e, m)).length, pret = n === L.length;
  return `<div class="tete-mois"><div><small>${E.prenom ? `Bonjour ${h(E.prenom)}` : "On prépare"}</small><h1>${cap(moisNom(m.cle, { annee: true }))}</h1></div><div class="anneau" style="--p:${(n / L.length) * 100}" role="img" aria-label="${n} étapes sur ${L.length}"><b>${n}/${L.length}</b></div></div>
  ${m.cle < moisReel() && m.cle === dernier() ? inviter() : choixMois(m)}
  <p class="doux">${pret ? "Tout est vert. Il ne reste qu’un geste." : n ? "Continue, tu avances bien." : "Ta paye est arrivée ? C’est le bon moment pour remplir tes étapes."}</p>
  <div class="etapes">${L.map((e) => { const ok = estOk(e, m), i = INFO[e]; return `<button class="etape ${ok ? "ok" : ""}" data-k="${e}" data-a="etape" data-v="${e}">${pastille(i.icone, i.teinte, 48)}<span class="e-nom"><b>${i.nom}</b><small>${ok ? resume(e, m) : i.phrase.split(/[.?]/)[0]}</small></span>${etat(ok)}</button>`; }).join("")}</div>
  <div class="collant"><button class="btn generer ${pret ? "" : "off"}" data-a="generer" ${pret ? "" : 'aria-disabled="true"'}>${ico(pret ? "sparkles" : "lock", 22)}<span>${pret ? "Générer mon mois" : `Encore ${pluriel(L.length - n, "étape")}`}</span></button></div>`;
}

// --- tableau du mois ------------------------------------------------------------
function tableau(m) {
  const b = B(), t = meteo(b), p = parcours(), j = joursRestants(m.cle), pj = parJour(b, m.cle), fini = m.cle < moisReel(), jour = new Date();
  const invite = m.cle === dernier() && (fini || (m.cle === moisReel() && jour.getDate() >= 25));
  const mots = { soleil: "Beau temps en vue", nuage: "Ça passe, mais c’est juste", orage: "Attention, ça coince" }[t];
  return `<div class="tete-mois"><div><small>${mots}</small><h1>${cap(moisNom(m.cle, { annee: true }))}</h1></div><button class="rond" data-a="historique" aria-label="Voir les autres mois">${ico("calendar-days", 22)}</button></div>
  ${invite ? inviter() : ""}
  <div class="carte-reste ${t}">${meteoDessin(t, 132)}<span>${b.finApres < 0 ? `Fin ${moisNom(m.cle)}, il te manquera` : `Fin ${moisNom(m.cle)}, il te restera`}</span><b class="tres-gros" data-n="${Math.abs(b.finApres)}" data-de="0"></b>
  ${b.aSortir ? `<em>${eur(b.aSortir)} de versements cochés déjà retirés</em>` : ""}
  ${j ? `<em>${b.resteBudgets ? `Encore ${eur(b.resteBudgets, { rond: true })} de dépenses prévues, soit ${eur(pj, { rond: true })} par jour` : "Tes budgets du mois sont utilisés"}</em>` : `<em>Ce mois est terminé</em>`}</div>
  ${b.finApres < 0 ? `<div class="carte conseil-rouge">${ico("circle-alert", 22)}<div><b>Comment remonter ?</b><p>Baisse un poste de dépense, décale une charge, ou ajoute un revenu oublié. Le chiffre bouge tout de suite.</p></div></div>` : ""}
  <div class="duo">${bouton("Noter une dépense", "op-neuve", { icone: "plus" })}${bouton("Mettre à jour mes soldes", "soldes", { cl: "creux", icone: "refresh-cw" })}</div>
  ${p === "budget" ? "" : epargne(m, b)}
  ${p === "patrimoine" ? planResume(m, b) : ""}
  <div class="titre-bloc"><h2>Mes dépenses</h2><span>${eur(b.depense, { rond: true })} sur ${eur(b.budgets, { rond: true })}</span></div>
  <div class="carte liste">${m.depenses.map((d) => enveloppe(d)).join("") || `<p class="vide-texte">Aucun poste de dépense.</p>`}<button class="ajout" data-a="ligne-neuve" data-l="depenses">${ico("plus", 18)} Ajouter un poste</button></div>
  ${avenir(m)}
  ${m.comptes.length > 1 ? parCompte(m, b) : ""}
  <div class="titre-bloc"><h2>Mes étapes</h2><span>Tout reste modifiable</span></div>
  <div class="etapes petites">${etapesDe(p).map((e) => { const i = INFO[e]; return `<button class="etape ok" data-k="${e}" data-a="etape" data-v="${e}">${pastille(i.icone, i.teinte, 40)}<span class="e-nom"><b>${i.nom}</b><small>${resume(e, m)}</small></span>${ico("pencil", 18)}</button>`; }).join("")}</div>`;
}

const enveloppe = (d) => {
  const x = depense(d), r = (d.budget || 0) - x, part = d.budget ? (x / d.budget) * 100 : x ? 100 : 0;
  return `<button class="env ${r < 0 ? "trop" : ""}" data-k="${d.id}" data-a="env" data-v="${d.id}">${pastille(d.icone || "tag", r < 0 ? 8 : 2, 40)}<span class="env-c"><span><b>${h(d.nom)}</b><em>${r < 0 ? `${eur(-r)} de trop` : `reste ${eur(r)}`}</em></span>${barre(part, { cl: r < 0 ? "rouge" : part > 80 ? "orange" : "", nom: `${Math.round(part)} % utilisé` })}</span></button>`;
};

function epargne(m, b) {
  const p = parcours(), v = b.epargne;
  if (!v) return `<div class="carte epargne-non">${pastille("shield", 4, 44)}<div><b>Pas d’épargne ce mois-ci</b><p>${b.finApres < 0 ? "On remet d’abord le mois à l’équilibre." : `Il te restera ${eur(b.finApres, { rond: true })}, ton matelas est à ${eur(b.matelas)}. On le protège d’abord.`}</p></div></div>`;
  const T = Math.max(b.matelas + v, 1);
  return `<div class="carte epargne"><small>Épargne conseillée ce mois-ci</small><b class="gros" data-n="${v}" data-de="0"></b>
  <div class="partage" role="img" aria-label="${eur(b.matelas)} de matelas, ${eur(v)} d’épargne"><i class="mat" style="flex:${Math.max(6, (b.matelas / T) * 100)}"></i><i class="ep" style="flex:${Math.max(6, (v / T) * 100)}"></i></div>
  <div class="legende"><span><i class="mat"></i>Matelas ${eur(b.matelas, { rond: true })}</span><span><i class="ep"></i>À placer ${eur(v, { rond: true })}</span></div>
  ${b.dejaPlace ? `<p class="note-ok">${ico("circle-check", 18)} Déjà placé : ${eur(b.dejaPlace)}${b.resteAPlacer ? `, encore ${eur(b.resteAPlacer)}` : ""}</p>` : ""}
  ${p === "patrimoine" ? bouton(m.plan?.valide ? "Voir ma check-list" : "Répartir cette épargne", "vers-plan", { icone: "arrow-right", cl: "soleil" }) : bouton("Où placer cet argent ?", "aller", { d: { v: "placer", racine: 1 }, icone: "arrow-right", cl: "soleil" })}</div>`;
}

function avenir(m) {
  const L = [...m.revenus.filter((r) => r.etat !== "inclus").map((x) => ({ ...x, l: "revenus" })), ...m.charges.filter((c) => c.etat !== "inclus").map((x) => ({ ...x, l: "charges" }))];
  if (!L.length) return "";
  const reste = L.filter((x) => x.etat !== "passe").length;
  return `<div class="titre-bloc"><h2>Ce qui doit passer</h2><span>${reste ? `encore ${reste}` : "tout est passé"}</span></div><div class="carte liste">${L.map((x) => `<button class="coche-ligne ${x.etat === "passe" ? "ok" : ""}" data-k="${x.id}" data-a="passer" data-l="${x.l}" data-v="${x.id}" role="checkbox" aria-checked="${x.etat === "passe"}"><span class="case">${ico("check", 16)}</span><b>${h(x.nom)}</b><em class="${x.l === "revenus" ? "plus" : ""}">${eur(x.l === "revenus" ? x.montant : -x.montant, { signe: true })}</em></button>`).join("")}</div><p class="aide">${ico("info", 16)} Coche au fur et à mesure pour suivre. Ton reste de fin de mois ne change pas, il en tient déjà compte.</p>`;
}

function parCompte(m, b) {
  return `<div class="titre-bloc"><h2>Compte par compte</h2><span>fin de mois</span></div><div class="carte liste">${b.parCompte.map((c) => `<div class="ligne-info"><span>${h(compteNom(c.id, m))}</span><b class="${c.fin < 0 ? "moins" : ""}">${eur(c.fin)}</b></div>`).join("")}${b.aSortir ? `<div class="ligne-info"><span>Versements cochés, à retirer</span><b>${eur(-b.aSortir)}</b></div>` : ""}</div>
  ${b.virements.length ? `<div class="carte virements"><b>${ico("arrow-left-right", 20)} ${b.virements.length > 1 ? "Virements à faire" : "Un virement à faire"}</b>${b.virements.map((v) => `<p>${eur(v.montant)} de <b>${h(compteNom(v.de, m))}</b> vers <b>${h(compteNom(v.vers, m))}</b></p>`).join("")}<small>Pour qu’aucun compte ne finisse à découvert.</small></div>` : ""}`;
}

// --- générer : la scène -----------------------------------------------------------
function scene(m, fini) {
  if (calme()) return fini();
  const el = document.createElement("div"); el.className = "scene"; el.setAttribute("role", "status"); el.setAttribute("aria-label", "Calcul de ton mois");
  const L = etapesDe(parcours());
  el.innerHTML = `<div class="sc-centre"><div class="sc-pot"></div>${L.map((e, i) => `<span class="sc-carte" style="--i:${i};--a:${(i / L.length) * 360 - 90}deg">${pastille(INFO[e].icone, INFO[e].teinte, 58)}</span>`).join("")}<div class="sc-pepite">${pepite({ t: 132, humeur: "fete" })}</div></div><p class="sc-mots"><span>On rassemble tes comptes</span><span>On retire tes charges</span><span>On prévoit tes dépenses</span><span>Et voilà</span></p><small>Touche pour passer</small>`;
  document.body.append(el);
  let ok = false; const fin = () => { if (ok) return; ok = true; clearTimeout(t); fini(); el.classList.add("sort"); setTimeout(() => el.remove(), 420); };
  const t = setTimeout(fin, 2700); el.addEventListener("pointerdown", fin);
}

// --- noter une dépense --------------------------------------------------------------
const O = { env: null, montant: null, note: "" };
function opFeuille() {
  const m = M(), d = m.depenses.find((x) => x.id === O.env);
  return feuille("Noter une dépense", `${montant("op-montant", O.montant, { gros: true, focus: true })}<div class="champ"><span class="et">Dans quel poste ?</span><div class="puces">${m.depenses.map((x) => `<button class="puce ${x.id === O.env ? "on" : ""}" data-a="op-env" data-v="${x.id}">${ico(x.icone || "tag", 18)}${h(x.nom)}</button>`).join("")}</div></div>${champ("Note", texte("op-note", O.note, { ph: "Facultatif", max: 40 }))}${d ? `<p class="aide">Il restera ${eur((d.budget || 0) - depense(d) - (O.montant || 0))} dans « ${h(d.nom)} ».</p>` : ""}${m.cle === moisReel() ? "" : `<p class="aide">${ico("info", 16)} Comptée dans ton mois de ${moisNom(m.cle)}, celui qui est affiché.</p>`}`, { pied: bouton("Enregistrer", "op-ok", { icone: "check" }) });
}
function envFeuille(v) {
  const d = M().depenses.find((x) => x.id === v); if (!d) return feuille("Poste supprimé", "");
  const x = depense(d), r = (d.budget || 0) - x;
  return feuille(h(d.nom), `<div class="env-grand"><b class="gros ${r < 0 ? "moins" : ""}">${eur(r)}</b><span>${r < 0 ? "au-dessus du budget" : "encore disponibles"}</span>${barre(d.budget ? (x / d.budget) * 100 : 100, { cl: r < 0 ? "rouge" : "" })}<small>${eur(x)} dépensés sur ${eur(d.budget)}</small></div>
  ${(d.ops || []).length ? `<div class="liste">${[...d.ops].reverse().map((o) => `<div class="ligne-info" data-k="${o.id}"><span>${h(o.note || d.nom)}<small>${dateCourte(o.date)}</small></span><b>${eur(o.montant)}</b><button class="rond sobre" data-a="op-suppr" data-v="${o.id}" data-e="${d.id}" aria-label="Supprimer cette dépense">${ico("x", 18)}</button></div>`).join("")}</div>` : `<p class="vide-texte">Aucune dépense notée ici.</p>`}`,
  { pied: bouton("Noter une dépense", "op-neuve", { icone: "plus", d: { v: d.id } }) + bouton("Changer le budget", "ligne-ouvrir", { cl: "creux", d: { l: "depenses", v: d.id }, icone: "pencil" }) });
}

// --- mettre les soldes à jour -----------------------------------------------------
let soldes = {};
function soldesFeuille() {
  const m = M();
  return feuille("Mettre à jour mes soldes", `<p class="doux">Recopie le solde que tu vois dans ta banque. Tout ce que tu as coché ou noté est considéré comme déjà passé.</p>${m.comptes.map((c) => `<div class="champ" data-k="${c.id}"><span class="et">${h(compteNom(c.id, m))}</span><div class="avec-signe"><button class="signe ${soldes[c.id] < 0 ? "on" : ""}" data-a="solde-signe" data-v="${c.id}" aria-label="Compte à découvert" aria-pressed="${soldes[c.id] < 0}">${ico("diff", 18)}</button>${montant("solde-neuf", soldes[c.id], { d: { v: c.id }, nom: `Solde de ${c.nom}` })}</div></div>`).join("")}<p class="aide">${ico("diff", 16)} Compte à découvert ? Touche ce bouton à côté du montant.</p>`, { pied: bouton("Mettre à jour", "soldes-ok", { icone: "check" }) });
}

function historiqueFeuille() {
  const L = Object.values(E.mois).sort((a, b) => (a.cle < b.cle ? 1 : -1));
  return feuille("Mes mois", `<div class="liste">${L.map((m) => { const c = courbeMois(m); return `<button class="coche-ligne mois-l" data-a="voir-mois" data-v="${m.cle}">${meteoDessin(c.t, 52)}<b>${cap(moisNom(m.cle, { annee: true }))}<small>${m.genere ? "généré" : "à terminer"}${m.cle === E.courant ? " · affiché" : ""}</small></b><em class="${c.fin < 0 ? "moins" : ""}">${m.genere ? eur(c.fin, { rond: true }) : ""}</em></button>`; }).join("")}</div>`, { pied: E.mois[suivant()] ? "" : bouton(`Préparer ${moisNom(suivant())}`, "nouveau-mois", { icone: "calendar-plus" }) });
}
import { bilan } from "../calculs/budget.js";
const courbeMois = (m) => { const b = bilan(m); return { fin: b.finApres, t: meteo(b) }; };
// Pépite peut proposer ces gestes avant même le choix du parcours : on y ramène d'abord.
const sansMois = () => { if (M()) return false; dire("Choisis d’abord ton parcours."); aller(E.intro ? "choix" : "intro", {}, { racine: true }); return true; };

agir({
  generer: (d, el) => {
    const m = M(); if (!toutVert(m)) { secouer(el); const e = etapesDe(parcours()).find((x) => !estOk(x, m)); return dire(`Il reste « ${INFO[e].nom} »`, { ton: "non" }); }
    vibrer([20, 60, 20, 60, 40]);
    scene(m, () => { maj(() => { m.genere = Date.now(); if (!E.serie.mois.includes(m.cle)) E.serie.mois.push(m.cle); }); scrollTo({ top: 0, behavior: "instant" }); const b = B(); if (b.fin >= 0) setTimeout(() => pluie(30), 260); vibrer(30); });
  },
  "mois-cle": (d) => maj(() => { const m = M(); if (d.v === m.cle) return; delete E.mois[m.cle]; m.cle = d.v; E.mois[d.v] = m; E.courant = d.v; }),
  "nouveau-mois": () => {
    const cle = suivant(), avant = dernier(); fermer("historique");
    maj(() => { const p = E.mois[avant]; E.mois[cle] = { ...moisSuivant(p, cle), reprise: p.cle }; E.courant = cle; }); aller("mois", {}, { racine: true });
  },
  historique: () => sansMois() || ouvrir("historique", historiqueFeuille),
  "voir-mois": (d) => { fermer("historique"); maj(() => { E.courant = d.v; }); aller("mois", {}, { racine: true }); },
  passer: (d) => { vibrer(); maj(() => { const x = M()[d.l].find((y) => y.id === d.v); x.etat = x.etat === "passe" ? "avenir" : "passe"; }); },
  env: (d) => ouvrir("env", () => envFeuille(d.v)),
  "op-neuve": (d) => { if (sansMois()) return; const m = M(); if (!m.depenses.length) return ligneNeuve("depenses"); Object.assign(O, { env: d.v || (m.depenses.length === 1 ? m.depenses[0].id : null), montant: null, note: "" }); fermer("env"); ouvrir("op", opFeuille); },
  "op-montant": (d, el) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v)); O.montant = Number.isNaN(v) ? null : v === null ? null : Math.abs(v); rendre(); },
  "op-env": (d) => { O.env = d.v; vibrer(8); rendre(); }, "op-note": (d, el) => { O.note = el.value; },
  "op-ok": (d, el) => {
    if (!O.montant) { secouer(el); return dire("Mets un montant.", { ton: "non" }); } if (!O.env) { secouer(el); return dire("Choisis un poste.", { ton: "non" }); }
    maj(() => { const x = M().depenses.find((y) => y.id === O.env); (x.ops ??= []).push({ id: id(), montant: O.montant, note: O.note.trim(), date: auj() }); }); vibrer(); pluie(8, el); fermer("op"); dire("Dépense notée");
  },
  "op-suppr": (d) => { const r = photo(); maj(() => { const x = M().depenses.find((y) => y.id === d.e), o = x.ops.find((y) => y.id === d.v); x.ops = x.ops.filter((y) => y !== o); }); dire("Dépense supprimée", { annuler: r }); },
  soldes: () => { if (sansMois()) return; soldes = Object.fromEntries(M().comptes.map((c) => [c.id, c.solde])); ouvrir("soldes", soldesFeuille); },
  "solde-neuf": (d, el) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v)); soldes[d.v] = v; },
  "solde-signe": (d) => { if (soldes[d.v]) { soldes[d.v] = -soldes[d.v]; vibrer(8); rendre(); } else dire("Écris d’abord le montant du découvert."); },
  "soldes-ok": (d, el) => { if (Object.values(soldes).some((v) => v === null || Number.isNaN(v))) { secouer(el); return dire("Il manque un solde.", { ton: "non" }); } const r = photo(); maj(() => { E.mois[E.courant] = nouvellePhoto(M(), soldes); }); fermer("soldes"); vibrer(); dire("Soldes à jour", { annuler: r }); },
});

