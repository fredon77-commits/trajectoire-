// « Comme en octobre » : l'argent mis de côté à la main et les virements fixes du mois d'avant, à refaire d'un toucher. Rien n'est noté avant ce toucher, rien n'est proposé quand le mois ne le permet pas, et rien ne pousse à mettre plus.
// Et « J'ai reçu de l'argent » : un remboursement, une vente, un cadeau. Une seule fois, jamais attendu le mois d'après.
import { E, M, maj, photo, id, auj, moisNom, moisReel, compteNom, bilanDe, parcours } from "../etat.js";
import { decaler, leJour, somme, virer, virementsFixes } from "../calculs/budget.js";
import { plat } from "../calculs/classement.js";
import { h, ico, eur, agir, bouton, dire, faire, feuille, fermer, inter, lire, montant, ouvrir, rendre, secouer, vibrer } from "../ui.js";
import { prudenceDe } from "./mois.js";

// --- l'épargne ---
const duPlan = (m) => new Set((m.plan?.lignes || []).map((l) => l.id)), cle = (x) => `${x.sorte || ""}|${plat(x.nom)}`;
// Le plan d'épargne de la personne : ce qu'elle veut mettre chaque mois, livret par livret, décidé d'avance. Il passe devant le mois d'avant, et ne note rien tout seul. E.planCote : [{ id, nom, montant, compte }].
const lePlan = () => (parcours() === "epargne" && Array.isArray(E.planCote) ? E.planCote.filter((x) => x.montant > 0) : []);
/** Ce qui a été mis de côté à la main le mois d'avant, rangé par nom : [{ id, nom, sorte, montant, compte, fait }], ou []. fait : déjà noté ce mois-ci, sous le même nom ou pour la même somme. */
export function aRefaire(m) {
  const A = m.cle === moisReel() && m.genere ? lePlan() : [], p = m.cle === moisReel() && m.genere ? E.mois[decaler(m.cle, -1)] : null; if (!p?.genere && !A.length) return [];
  const P = A.length ? new Set() : duPlan(p), non = new Set(m.misNon || []), G = new Map(); for (const v of A.length ? A : p.versements || []) { if (!(v.montant > 0) || v.sig || v.ligne || P.has(v.id)) continue; const k = cle(v), g = G.get(k); if (g) g.montant += v.montant; else G.set(k, { id: v.id, nom: v.nom || "", sorte: v.sorte, montant: v.montant, compte: v.compte }); }
  const Q = duPlan(m), libres = m.versements.filter((v) => !Q.has(v.id)), L = [...G].map(([k, g]) => { const T = libres.filter((v) => cle(v) === k); for (const v of T) libres.splice(libres.indexOf(v), 1); return { ...g, fait: somme(T, (v) => v.montant) }; });
  for (const g of L) if (!g.fait) { const i = libres.findIndex((v) => v.montant === g.montant); if (i >= 0) { g.fait = g.montant; libres.splice(i, 1); } }
  return L.filter((g) => g.fait || !non.has(g.id));
}
/** La carte, dans l'épargne du mois. "" quand il n'y a rien à refaire, ou quand ce mois-ci ne le permet pas. */
export function commeAvant(m, b) {
  const A = lePlan().length > 0, porte = `<button class="lien" data-a="pc-ouvrir">${A ? "Modifier mon plan" : "Répartir d’avance entre plusieurs livrets"}</button>`, L = aRefaire(m), R = L.filter((x) => !x.fait), t = somme(R, (x) => x.montant), ouvert = parcours() === "epargne" && m.genere && m.cle === moisReel(); if (!R.length) return ouvert ? (A && L.length && L.every((x) => x.fait) ? `<p class="note-ok" data-k="pc-fait">${ico("circle-check", 18)} Ton plan du mois est fait</p>` : "") + porte : "";
  const Q = prudenceDe(m, b), sur = Q ? Q.v : b.gelReste || b.aMettre; if (t > sur) return A && ouvert ? `<div class="refaire" data-k="comme-avant"><b>Mon plan : ${eur(t)} ce mois-ci</b><small>${sur > 0 ? `C’est plus que ce que tu peux mettre de côté, ${eur(sur)}. Fais-en une partie, ou attends le mois prochain.` : "Ce mois-ci, garde plutôt cet argent : ton plan attend le mois prochain."}</small>${porte}</div>` : ouvert ? porte : "";
  const fait = somme(L, (x) => x.fait);
  return `<div class="refaire" data-k="comme-avant"><b>${A ? "Mon plan d’épargne" : `Comme en ${moisNom(decaler(m.cle, -1))} ?`}</b><small>${fait ? `${eur(fait)} déjà mis de côté sur ${eur(fait + t)}.` : `${eur(t)} en tout.`} Touche seulement ce que tu as viré.</small><div class="liste">${R.map((x) => `<div class="ligne-info" data-k="rf-${h(x.id)}"><button class="l-op" data-a="refaire-voir" data-v="${h(x.id)}" aria-label="Changer le montant : ${h(x.nom || "mis de côté")}"><b>${eur(x.montant)}</b><small>${h(x.nom || x.sorte || "mis de côté")}${m.comptes.length > 1 && m.comptes.some((c) => c.id === x.compte) ? `, depuis ${h(compteNom(x.compte, m))}` : ""}</small></button><button class="btn creux" data-a="refaire" data-v="${h(x.id)}">C’est viré</button><button class="rond sobre" data-a="refaire-non" data-v="${h(x.id)}" aria-label="Pas ce mois-ci : ${h(x.nom || eur(x.montant))}">${ico("x", 18)}</button></div>`).join("")}</div>${ouvert ? porte : ""}</div>`;
}
/** Le montant d'une ligne à refaire, pour l'ouvrir et le changer avant de la noter. */
export const ligneARefaire = (v) => lePlan().find((x) => x.id === v) || E.mois[decaler(M().cle, -1)]?.versements.find((x) => x.id === v) || null;
// --- le plan : des livrets et des montants, au choix. Aucun nom n'est conseillé, l'ordre est celui de la personne. ---
const PC = { L: [] }, IDEES_PLAN = ["Livret A", "LDDS", "LEP", "Assurance vie", "PEL", "Vacances", "Travaux"], MAX_PLAN = 8;
function fichePlan() {
  const m = M(), b = bilanDe(m), Q = prudenceDe(m, b), sur = Q ? Q.v : b.gelReste || b.aMettre, t = somme(PC.L, (x) => x.montant), pris = new Set(PC.L.map((x) => plat(x.nom))), reste = IDEES_PLAN.filter((n) => !pris.has(plat(n)));
  return feuille("Mon plan d’épargne", `<p class="doux">Écris ce que tu veux mettre de côté chaque mois, et où. Je te le rappelle, tu touches « C’est viré » quand c’est fait.</p>
  ${PC.L.map((x) => `<div class="plc-l" data-k="pc-${x.id}"><input class="saisie" type="text" maxlength="40" value="${h(x.nom)}" placeholder="Livret, projet…" aria-label="Où va cet argent" data-i="pc-nom" data-v="${x.id}">${montant("pc-montant", x.montant, { d: { v: x.id }, nom: `Montant par mois : ${x.nom || "sans nom"}` })}<button class="rond sobre" data-a="pc-suppr" data-v="${x.id}" aria-label="Retirer ${h(x.nom || "cette ligne")}">${ico("x", 18)}</button></div>`).join("")}
  ${PC.L.length < MAX_PLAN ? `<div class="champ"><span class="et">Ajouter</span><div class="puces">${reste.map((n) => `<button class="puce" data-a="pc-ajouter" data-v="${h(n)}">${h(n)}</button>`).join("")}<button class="puce" data-a="pc-ajouter" data-v="">${ico("plus", 16)}Autre</button></div></div>` : ""}
  ${t ? `<p class="plc-total" data-k="pc-total"><span>En tout, par mois</span><b>${eur(t)}</b></p>${sur > 0 ? `<p class="aide ${t > sur ? "alerte" : ""}">${ico(t > sur ? "triangle-alert" : "info", 16)} <span>Ce mois-ci, tu peux mettre jusqu’à ${eur(sur)} de côté${t > sur ? " : ton plan demande plus" : ""}.</span></p>` : ""}` : ""}`, { pied: bouton("Garder ce plan", "pc-ok", { icone: "check", off: !PC.L.some((x) => x.montant > 0) }) + (lePlan().length ? bouton("Supprimer mon plan", "pc-effacer", { cl: "creux rouge", icone: "trash-2" }) : "") });
}
const neuf = (g, m) => ({ id: id(), montant: g.montant, inclus: false, date: auj(), ...(g.nom ? { nom: g.nom } : {}), ...(g.sorte ? { sorte: g.sorte } : {}), ...(m.comptes.length > 1 && m.comptes.some((c) => c.id === g.compte) ? { compte: g.compte } : {}) });

// --- les virements fixes entre ses comptes ---
export function carteFixes(m) {
  const L = virementsFixes(E.mois, m), T = bilanDe(m).fixes || [], court = (v) => { const x = T.find((y) => y.id === v.id); return x && x.montant < v.montant ? `<small>Ce mois-ci, ce compte ${x.montant >= 100 ? `ne peut donner que ${eur(x.montant)}` : "n’a pas de quoi le faire"} sans finir à découvert.</small>` : ""; }; return L.length ? `<div class="carte virements" data-k="fixes"><b>${ico("repeat", 20)} ${L.length > 1 ? "Mes virements de chaque mois" : "Mon virement de chaque mois"}</b>${L.map((v) => `<div class="vir" data-k="fx-${h(v.id)}"><p><b class="v-m">${eur(v.montant)}</b> de <b>${h(compteNom(v.de, m))}</b> vers <b>${h(compteNom(v.vers, m))}</b>${v.jour ? `, ${leJour(v.jour)}` : ""}${court(v)}<button class="lien" data-a="fixe-non" data-v="${h(v.id)}" data-o="${v.cle}">Ne plus le proposer</button></p><button class="btn creux" data-a="fixe-ok" data-v="${h(v.id)}">C’est fait</button></div>`).join("")}</div>` : "";
}

// --- de l'argent reçu ---
const R = { nom: null, montant: null, compte: null, inclus: false }, SORTES = [["Remboursement", "undo-2"], ["Vente d’occasion", "tag"], ["Cadeau", "gift"], ["Prime", "banknote"], ["Autre rentrée", "plus"]];
const ficheRecu = () => feuille("J’ai reçu de l’argent", `${montant("rentre-montant", R.montant, { gros: true, focus: true, d: { pos: 1 }, nom: "Montant reçu" })}<div class="champ"><span class="et">C’est quoi ?</span><div class="puces">${SORTES.map(([t, i]) => `<button class="puce ${R.nom === t ? "on" : ""}" data-a="rentre-nom" data-v="${h(t)}" aria-pressed="${R.nom === t}">${ico(i, 16)}${t}</button>`).join("")}</div></div>
  ${M().comptes.length > 1 ? `<div class="champ"><span class="et">Sur quel compte ?</span><div class="puces">${M().comptes.map((c) => `<button class="puce ${c.id === R.compte ? "on" : ""}" data-a="rentre-compte" data-v="${h(c.id)}" aria-pressed="${c.id === R.compte}">${h(compteNom(c.id))}</button>`).join("")}</div></div>` : ""}${inter("rentre-inclus", R.inclus, "Mon solde en tient déjà compte", { aide: "Active si tu as recopié ton solde après l’avoir reçu." })}<p class="aide">${ico("info", 16)} <span>Compté une seule fois, ce mois-ci. Ton salaire et tes aides se notent dans tes revenus.</span></p>`, { pied: bouton("Enregistrer", "rentre-ok", { icone: "check" }) });

agir({
  "pc-ouvrir": () => { const L = lePlan(), D = L.length ? L : aRefaire(M()).filter((x) => x.nom); PC.L = D.map((x) => ({ id: L.length ? x.id : id(), nom: x.nom, montant: x.montant, ...(x.compte ? { compte: x.compte } : {}) })); ouvrir("plan-cote", fichePlan); },
  "pc-ajouter": (d) => { if (PC.L.length >= MAX_PLAN) return; PC.L.push({ id: id(), nom: d.v, montant: null }); vibrer(6); rendre(); },
  "pc-suppr": (d) => { PC.L = PC.L.filter((x) => x.id !== d.v); vibrer(6); rendre(); },
  "pc-nom": (d, el) => { const x = PC.L.find((y) => y.id === d.v); if (x) x.nom = el.value.trim().slice(0, 40); },
  "pc-montant": (d, el) => { const x = PC.L.find((y) => y.id === d.v), v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); if (x) x.montant = faux ? null : v; rendre(); },
  "pc-ok": (d, el) => { const L = PC.L.filter((x) => x.montant > 0); if (!L.length) { secouer(el); return dire("Mets au moins un montant.", { ton: "non" }); } if (L.some((x) => !x.nom)) { secouer(el); return dire("Donne un nom à chaque ligne.", { ton: "non" }); } const r = photo(); maj(() => { E.planCote = L; }); vibrer(); fermer("plan-cote"); dire(`Plan gardé : ${eur(somme(L, (x) => x.montant))} par mois`, { annuler: r }); },
  "pc-effacer": () => { const r = photo(); maj(() => { delete E.planCote; }); fermer("plan-cote"); vibrer(8); dire("Plan supprimé", { annuler: r }); },
  refaire: (d) => { const m = M(), g = aRefaire(m).find((x) => x.id === d.v && !x.fait); if (!g) return; if (m.comptes.length > 1 && !m.comptes.some((c) => c.id === g.compte)) { faire("refaire-voir", d); return dire("Dis-moi de quel compte il est parti : je m’en souviendrai."); } const r = photo(); maj(() => { M().versements = [...M().versements, neuf(g, M())]; }); vibrer(); dire(`${eur(g.montant)}${g.nom ? ` sur « ${g.nom} »` : ""} : c’est noté`, { annuler: r }); },
  "refaire-non": (d) => { const r = photo(); maj(() => { const m = M(); m.misNon = [...(m.misNon || []), d.v]; }); dire("Pas ce mois-ci", { annuler: r }); },
  "fixe-ok": (d) => { const v = virementsFixes(E.mois, M()).find((x) => x.id === d.v); if (!v) return; const r = photo(); vibrer(); maj(() => { E.mois[E.courant] = virer(M(), { de: v.de, vers: v.vers, montant: v.montant, tous: true, jour: v.jour }, id()); }); dire("Virement noté, tes soldes suivent", { annuler: r }); },
  "fixe-non": (d) => { const v = [...(E.mois[d.o]?.fixesNeufs || []), ...(E.mois[d.o]?.virementsFaits || [])].find((x) => x.id === d.v), lui = (y) => y.de === v.de && y.vers === v.vers; if (!v) return; const r = photo(); maj(() => { for (const m of Object.values(E.mois)) { for (const y of m.virementsFaits || []) if (lui(y)) delete y.tous; if (m.fixesNeufs) { m.fixesNeufs = m.fixesNeufs.filter((y) => !lui(y)); if (!m.fixesNeufs.length) delete m.fixesNeufs; } } }); dire("Je ne le propose plus", { annuler: r }); },
  "rentre-neuf": () => { const m = M(); if (!m?.genere || m.cle !== moisReel()) return dire("Lance d’abord ton mois en cours.", { ton: "non" }); Object.assign(R, { nom: null, montant: null, inclus: false, compte: m.comptes[0]?.id }); ouvrir("rentre", ficheRecu); },
  "rentre-montant": (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); R.montant = faux ? null : v; },
  "rentre-nom": (d) => { R.nom = d.v; vibrer(6); rendre(); }, "rentre-compte": (d) => { R.compte = d.v; vibrer(6); rendre(); }, "rentre-inclus": () => { R.inclus = !R.inclus; rendre(); },
  "rentre-ok": (d, el) => {
    if (!(R.montant > 0)) { secouer(el); return dire("Écris le montant reçu.", { ton: "non" }); } if (!R.nom) { secouer(el); return dire("Dis-moi ce que c’est.", { ton: "non" }); }
    const r = photo(); maj(() => { M().revenus.push({ id: id(), nom: R.nom, icone: "banknote", montant: R.montant, compte: R.compte, jour: +auj().slice(8), etat: R.inclus ? "inclus" : "passe", unefois: true }); }); vibrer(); fermer("rentre"); const b = bilanDe(M()); dire(`C’est noté. Fin de mois : ${eur(b.finApres)}`, { annuler: r });
  },
});
