// « Comme en octobre » : l'argent mis de côté à la main et les virements fixes du mois d'avant, à refaire d'un toucher. Rien n'est noté avant ce toucher, rien n'est proposé quand le mois ne le permet pas, et rien ne pousse à mettre plus.
// Et « J'ai reçu de l'argent » : un remboursement, une vente, un cadeau, ou un nom à soi. Une seule fois, jamais attendu le mois d'après.
// Et l'argent repris sur son épargne, pour renflouer un compte : il baisse le livret choisi, et ne compte jamais comme un revenu.
import { E, M, maj, photo, id, auj, moisNom, moisReel, compteNom, bilanDe, noterPatrimoine, parcours } from "../etat.js";
import { decaler, leJour, somme, virer, virementsFixes } from "../calculs/budget.js";
import { plat } from "../calculs/classement.js"; import { mouvementDe, relierMis } from "../calculs/mis-de-cote.js"; import { aParts, classeDe } from "../calculs/mouvements.js";
import { h, ico, eur, agir, bouton, champ, dire, faire, feuille, fermer, inter, lire, montant, ouvrir, rendre, secouer, texte, vibrer } from "../ui.js";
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
const AUTRE = "Autre rentrée", PRIS = "Argent repris", MAX_NOM = 40;
const R = { nom: null, libre: "", montant: null, compte: null, inclus: false }, SORTES = [["Remboursement", "undo-2"], ["Vente d’occasion", "tag"], ["Cadeau", "gift"], ["Prime", "banknote"], [AUTRE, "plus"]];
const puces = (titre, L) => `<div class="champ"><span class="et">${titre}</span><div class="puces">${L.join("")}</div></div>`, puce = (a, v, t, on) => `<button class="puce ${on ? "on" : ""}" data-a="${a}" data-v="${h(v)}" aria-pressed="${!!on}">${t}</button>`;
const quelCompte = (a, v) => (M().comptes.length > 1 ? puces("Sur quel compte ?", M().comptes.map((c) => puce(a, c.id, h(compteNom(c.id)), c.id === v))) : ""), nomLibre = (x) => String(x || "").trim().slice(0, MAX_NOM);
// Les noms qu'elle a déjà donnés, les plus récents d'abord : un toucher suffit la fois d'après.
const dejaDits = (repris) => { const connus = new Set([...SORTES.map(([n]) => n), PRIS].map(plat)), L = Object.values(E.mois).sort((a, b) => (a.cle < b.cle ? 1 : -1)).flatMap((m) => [...(m.revenus || [])].reverse()).filter((r) => r.unefois && !!r.repris === repris && r.nom && !r.sig && !String(r.id).startsWith("p-") && !connus.has(plat(r.nom))); return [...new Map(L.map((r) => [plat(r.nom), r.nom])).values()].slice(0, 4); };
const deja = (a, L) => (L.length ? `<div class="puces">${L.map((n) => puce(a, n, h(n))).join("")}</div>` : "");
const reconnait = (n) => /\b(?:livrets?|ldds?|lep|pel|cel|epargne)\b/.test(plat(n));
function ficheRecu() {
  const p = parcours() !== "budget", dits = dejaDits(false).filter((n) => n !== R.libre);
  return feuille("J’ai reçu de l’argent", `${montant("rentre-montant", R.montant, { gros: true, focus: true, d: { pos: 1 }, nom: "Montant reçu" })}${puces("C’est quoi ?", [...SORTES.map(([t, i]) => puce("rentre-nom", t, ico(i, 16) + t, R.nom === t)), ...(p ? [puce("rentre-pris", "", `${ico("piggy-bank", 16)}Pris sur mon épargne`)] : [])])}
  ${R.nom === AUTRE ? champ("Donne-lui un nom", texte("rentre-libre", R.libre, { ph: "Exemple : cagnotte, caution rendue", max: MAX_NOM, nom: "Le nom de cette rentrée" }), p && reconnait(R.libre) ? "Il vient d’un livret ? Touche « Pris sur mon épargne » : le livret baissera du même montant." : "Facultatif. Tu peux le changer plus tard, dans tes revenus.") + deja("rentre-dit", dits) : ""}
  ${quelCompte("rentre-compte", R.compte)}${inter("rentre-inclus", R.inclus, "Mon solde en tient déjà compte", { aide: "Active si tu as recopié ton solde après l’avoir reçu." })}<p class="aide">${ico("info", 16)} <span>Compté une seule fois, ce mois-ci. Ton salaire et tes aides se notent dans tes revenus.</span></p>`, { pied: bouton("Enregistrer", "rentre-ok", { icone: "check" }) });
}

// --- de l'argent repris sur son épargne ---
const W = { x: null, neuf: true, livret: "", dit: false }, COURANTS = new Set(["compte-courant", "especes", "neobanque"]);
// Les livrets où l'on peut reprendre, du plus rempli au moins rempli. Un livret lu ailleurs en fait partie : sa lecture suivante redira le même montant.
const coffres = () => (parcours() === "patrimoine" ? E.actifs.filter((a) => classeDe(a).groupe === "disponible" && !COURANTS.has(a.classe) && !aParts(a) && a.valeur > 0).sort((a, b) => b.valeur - a.valeur) : []);
const aQui = (a) => { const q = E.personnes.length > 1 && E.personnes.find((p) => p.id === (a.qui || E.personnes[0].id))?.nom; return q ? `${a.nom}, ${q}` : a.nom; }, leCoffre = () => coffres().find((a) => a.id === W.livret), nomDe = (a) => `Renflouement avec ${a.nom}`.slice(0, MAX_NOM);
const ficheRepris = () => {
  const L = coffres(), a = leCoffre(), lie = W.neuf ? null : mouvementDe(E, M().cle, "revenus", W.x.id), m = W.x.montant || 0, dits = W.neuf ? dejaDits(true).filter((n) => n !== W.x.nom) : [];
  return feuille(W.neuf ? "J’ai repris de mon livret" : "Argent repris", `${montant("repris-montant", W.x.montant, { gros: true, focus: W.neuf, d: { pos: 1 }, nom: "Montant repris" })}<p class="doux">D’un livret, d’une assurance-vie… Il revient sur ton compte. Ce n’est pas un revenu : je ne te conseillerai pas de le remettre de côté.</p>
  ${lie ? `<p class="aide">${ico("piggy-bank", 16)} <span>Pris sur « ${h(lie.a.nom)} ». Si tu changes le montant ou si tu supprimes cette ligne, le livret suit.</span></p>` : L.length ? puces("De quel livret ?", [...L.map((x) => puce("repris-livret", x.id, h(aQui(x)), W.livret === x.id)), puce("repris-livret", "", "Ne change aucun livret", !W.livret)]) : ""}
  ${a && !lie ? `<p class="aide ${m > a.valeur ? "alerte" : ""}">${ico(m > a.valeur ? "triangle-alert" : "info", 16)} <span>${m > a.valeur ? `Il n’y a que ${eur(a.valeur)} sur « ${h(a.nom)} ».` : m ? `« ${h(a.nom)} » passera de ${eur(a.valeur)} à ${eur(a.valeur - m)}.` : `Il y a ${eur(a.valeur)} sur « ${h(a.nom)} ».`}</span></p>` : ""}
  ${champ("Son nom", texte("repris-nom", W.x.nom === PRIS ? "" : W.x.nom, { ph: "Exemple : renflouement du mois", max: MAX_NOM, nom: "Le nom de cet argent repris" }))}${deja("repris-dit", dits)}
  ${quelCompte("repris-compte", W.x.compte)}${inter("repris-inclus", W.x.etat === "inclus", "Mon solde en tient déjà compte", { aide: "Active si tu as recopié ton solde après ce virement." })}`, { pied: bouton("Enregistrer", "repris-ok", { icone: "check" }) });
};
const SUR_REPRIS = { sur: () => ({ ligne: W.neuf ? null : W.x.id, liste: "revenus" }), relire: () => { if (W.neuf) return; const y = M().revenus.find((z) => z.id === W.x.id); if (!y) return void fermer("repris"); W.x = { ...y }; } };
const ouvrirRepris = (x = {}) => { Object.assign(W, { neuf: true, livret: "", dit: false, x: { id: id(), nom: PRIS, icone: "piggy-bank", montant: null, compte: M().comptes[0]?.id, etat: "passe", unefois: true, repris: true, ...(M().cle === moisReel() ? { jour: +auj().slice(8) } : {}), ...x } }); ouvrir("repris", ficheRepris, SUR_REPRIS); };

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
  "rentre-neuf": () => { const m = M(); if (!m?.genere || m.cle !== moisReel()) return dire("Lance d’abord ton mois en cours.", { ton: "non" }); Object.assign(R, { nom: null, libre: "", montant: null, inclus: false, compte: m.comptes[0]?.id }); ouvrir("rentre", ficheRecu); },
  "rentre-montant": (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); R.montant = faux ? null : v; },
  "rentre-nom": (d) => { R.nom = d.v; vibrer(6); rendre(); }, "rentre-libre": (d, el) => { const avant = reconnait(R.libre); R.libre = el.value.slice(0, MAX_NOM); if (reconnait(R.libre) !== avant) rendre(); }, "rentre-dit": (d) => { R.libre = d.v; vibrer(6); rendre(); },
  "rentre-compte": (d) => { R.compte = d.v; vibrer(6); rendre(); }, "rentre-inclus": () => { R.inclus = !R.inclus; rendre(); },
  // Ce qu'elle a déjà écrit suit : le montant, le compte, et un nom qu'elle vient de donner.
  "rentre-pris": () => { vibrer(6); fermer("rentre"); const n = R.nom === AUTRE && nomLibre(R.libre); ouvrirRepris({ montant: R.montant, compte: R.compte, etat: R.inclus ? "inclus" : "passe", ...(n ? { nom: n } : {}) }); W.dit = !!n; },
  "rentre-ok": (d, el) => {
    if (!(R.montant > 0)) { secouer(el); return dire("Écris le montant reçu.", { ton: "non" }); } if (!R.nom) { secouer(el); return dire("Dis-moi ce que c’est.", { ton: "non" }); }
    const nom = (R.nom === AUTRE && nomLibre(R.libre)) || R.nom, r = photo(); maj(() => { M().revenus.push({ id: id(), nom, icone: "banknote", montant: R.montant, compte: R.compte, jour: +auj().slice(8), etat: R.inclus ? "inclus" : "passe", unefois: true }); }); vibrer(); fermer("rentre"); const b = bilanDe(M()); dire(`C’est noté. Fin de mois : ${eur(b.finApres)}`, { annuler: r });
  },
  "repris-neuf": () => ouvrirRepris(),
  "repris-ouvrir": (d) => { const v = mouvementDe(E, M().cle, "revenus", d.v); if (v?.seul) return faire("mv-voir", { v: v.a.id, op: v.op.id }); const x = M().revenus.find((y) => y.id === d.v); if (x) { Object.assign(W, { neuf: false, livret: "", dit: true, x: { ...x } }); ouvrir("repris", ficheRepris, SUR_REPRIS); } },
  "repris-montant": (d, el) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v)); W.x.montant = Number.isNaN(v) || v === null ? null : Math.abs(v); if (W.livret) rendre(); },
  "repris-nom": (d, el) => { W.x.nom = nomLibre(el.value); W.dit = !!W.x.nom; }, "repris-dit": (d) => { W.x.nom = d.v; W.dit = true; vibrer(6); rendre(); },
  "repris-livret": (d) => { W.livret = d.v || ""; if (!W.dit) W.x.nom = leCoffre() ? nomDe(leCoffre()) : PRIS; vibrer(6); rendre(); },
  "repris-compte": (d) => { W.x.compte = d.v; vibrer(8); rendre(); }, "repris-inclus": () => { W.x.etat = W.x.etat === "inclus" ? "passe" : "inclus"; rendre(); },
  "repris-ok": (d, el) => {
    if (!W.x.montant) { secouer(el); return dire("Mets un montant.", { ton: "non" }); } const lie = W.neuf ? null : mouvementDe(E, M().cle, "revenus", W.x.id), a = lie ? null : leCoffre(), c = lie?.a || a, max = (c?.valeur || 0) + (lie?.op.montant || 0); if (c && W.x.montant > max) { secouer(el); return dire(`Il n’y a que ${eur(max)} sur « ${c.nom} ».`, { ton: "non" }); }
    const r = photo(), x = { ...W.x, nom: W.x.nom || PRIS, repris: true }; maj(() => { const m = M(); m.revenus = W.neuf ? [...m.revenus, x] : m.revenus.map((z) => (z.id === x.id ? x : z)); if (a && relierMis(E, { cle: m.cle, liste: "revenus", id: x.id, actif: a.id }, auj())) noterPatrimoine(); });
    vibrer(); fermer("repris"); const s = c && E.actifs.find((y) => y.id === c.id); dire(`${W.neuf ? "C’est noté, ton compte suit" : "C’est modifié"}${s ? `. « ${s.nom} » : ${eur(s.valeur)}` : ""}`, { annuler: r });
  },
});
