// « Comme en octobre » : l'argent mis de côté à la main et les virements fixes du mois d'avant, à refaire d'un toucher. Rien n'est noté avant ce toucher, rien n'est proposé quand le mois ne le permet pas, et rien ne pousse à mettre plus.
// Et « J'ai reçu de l'argent » : un remboursement, une vente, un cadeau. Une seule fois, jamais attendu le mois d'après.
import { E, M, maj, photo, id, auj, moisNom, moisReel, compteNom, bilanDe } from "../etat.js";
import { decaler, somme, virer } from "../calculs/budget.js";
import { plat } from "../calculs/classement.js";
import { h, ico, eur, agir, bouton, dire, feuille, fermer, inter, lire, montant, ouvrir, rendre, secouer, vibrer } from "../ui.js";
import { prudenceDe } from "./mois.js";

// --- l'épargne ---
const duPlan = (m) => new Set((m.plan?.lignes || []).map((l) => l.id)), cle = (x) => `${x.sorte || ""}|${plat(x.nom)}`;
/** Ce qui a été mis de côté à la main le mois d'avant, rangé par nom : [{ id, nom, sorte, montant, compte, fait }], ou []. fait : déjà noté ce mois-ci, sous le même nom ou pour la même somme. */
export function aRefaire(m) {
  const p = m.cle === moisReel() && m.genere ? E.mois[decaler(m.cle, -1)] : null; if (!p?.genere) return [];
  const P = duPlan(p), non = new Set(m.misNon || []), G = new Map(); for (const v of p.versements || []) { if (!(v.montant > 0) || v.sig || v.ligne || P.has(v.id)) continue; const k = cle(v), g = G.get(k); if (g) g.montant += v.montant; else G.set(k, { id: v.id, nom: v.nom || "", sorte: v.sorte, montant: v.montant, compte: v.compte }); }
  const Q = duPlan(m), libres = m.versements.filter((v) => !Q.has(v.id)), L = [...G].map(([k, g]) => { const T = libres.filter((v) => cle(v) === k); for (const v of T) libres.splice(libres.indexOf(v), 1); return { ...g, fait: somme(T, (v) => v.montant) }; });
  for (const g of L) if (!g.fait) { const i = libres.findIndex((v) => v.montant === g.montant); if (i >= 0) { g.fait = g.montant; libres.splice(i, 1); } }
  return L.filter((g) => g.fait || !non.has(g.id));
}
/** La carte, dans l'épargne du mois. "" quand il n'y a rien à refaire, ou quand ce mois-ci ne le permet pas. */
export function commeAvant(m, b) {
  const L = aRefaire(m), R = L.filter((x) => !x.fait), t = somme(R, (x) => x.montant); if (!R.length) return ""; const Q = prudenceDe(m, b); if (t > (Q ? Q.v : b.gelReste || b.aMettre)) return "";
  const fait = somme(L, (x) => x.fait);
  return `<div class="refaire" data-k="comme-avant"><b>Comme en ${moisNom(decaler(m.cle, -1))} ?</b><small>${fait ? `${eur(fait)} déjà mis de côté sur ${eur(fait + t)}.` : `${eur(t)} en tout.`} Touche seulement ce que tu as viré.</small><div class="liste">${R.map((x) => `<div class="ligne-info" data-k="rf-${h(x.id)}"><button class="l-op" data-a="refaire-voir" data-v="${h(x.id)}" aria-label="Changer le montant : ${h(x.nom || "mis de côté")}"><b>${eur(x.montant)}</b><small>${h(x.nom || x.sorte || "mis de côté")}</small></button><button class="btn creux" data-a="refaire" data-v="${h(x.id)}">C’est viré</button><button class="rond sobre" data-a="refaire-non" data-v="${h(x.id)}" aria-label="Pas ce mois-ci : ${h(x.nom || eur(x.montant))}">${ico("x", 18)}</button></div>`).join("")}</div></div>`;
}
const neuf = (g, m) => ({ id: id(), montant: g.montant, inclus: false, date: auj(), ...(g.nom ? { nom: g.nom } : {}), ...(g.sorte ? { sorte: g.sorte } : {}), ...(m.comptes.length > 1 && m.comptes.some((c) => c.id === g.compte) ? { compte: g.compte } : {}) });

// --- les virements fixes entre ses comptes ---
/** Les virements « tous les mois » pas encore faits ce mois-ci : [{ id, de, vers, montant, cle }]. Le dernier noté compte, jusqu'à trois mois en arrière. */
export function virementsFixes(m) {
  if (m.cle !== moisReel() || !m.genere) return []; const ici = new Set(m.comptes.map((c) => c.id)), vus = new Set((m.virementsFaits || []).filter((v) => v.tous).map((v) => `${v.de}|${v.vers}`)), L = [];
  for (let k = decaler(m.cle, -1), n = 0; n < 3; n++, k = decaler(k, -1)) for (const v of [...(E.mois[k]?.virementsFaits || [])].reverse()) { const x = `${v.de}|${v.vers}`; if (!v.tous || vus.has(x) || !ici.has(v.de) || !ici.has(v.vers)) continue; vus.add(x); L.push({ id: v.id, de: v.de, vers: v.vers, montant: v.montant, cle: k }); }
  return L;
}
export function carteFixes(m) {
  const L = virementsFixes(m); return L.length ? `<div class="carte virements" data-k="fixes"><b>${ico("repeat", 20)} ${L.length > 1 ? "Mes virements de chaque mois" : "Mon virement de chaque mois"}</b>${L.map((v) => `<div class="vir" data-k="fx-${h(v.id)}"><p><b class="v-m">${eur(v.montant)}</b> de <b>${h(compteNom(v.de, m))}</b> vers <b>${h(compteNom(v.vers, m))}</b><button class="lien" data-a="fixe-non" data-v="${h(v.id)}" data-o="${v.cle}">Ne plus le proposer</button></p><button class="btn creux" data-a="fixe-ok" data-v="${h(v.id)}">C’est fait</button></div>`).join("")}</div>` : "";
}

// --- de l'argent reçu ---
const R = { nom: null, montant: null, compte: null, inclus: false }, SORTES = [["Remboursement", "undo-2"], ["Vente d’occasion", "tag"], ["Cadeau", "gift"], ["Prime", "banknote"], ["Autre rentrée", "plus"]];
const ficheRecu = () => feuille("J’ai reçu de l’argent", `${montant("rentre-montant", R.montant, { gros: true, focus: true, d: { pos: 1 }, nom: "Montant reçu" })}<div class="champ"><span class="et">C’est quoi ?</span><div class="puces">${SORTES.map(([t, i]) => `<button class="puce ${R.nom === t ? "on" : ""}" data-a="rentre-nom" data-v="${h(t)}" aria-pressed="${R.nom === t}">${ico(i, 16)}${t}</button>`).join("")}</div></div>
  ${M().comptes.length > 1 ? `<div class="champ"><span class="et">Sur quel compte ?</span><div class="puces">${M().comptes.map((c) => `<button class="puce ${c.id === R.compte ? "on" : ""}" data-a="rentre-compte" data-v="${h(c.id)}" aria-pressed="${c.id === R.compte}">${h(compteNom(c.id))}</button>`).join("")}</div></div>` : ""}${inter("rentre-inclus", R.inclus, "Mon solde en tient déjà compte", { aide: "Active si tu as recopié ton solde après l’avoir reçu." })}<p class="aide">${ico("info", 16)} <span>Compté une seule fois, ce mois-ci. Ton salaire et tes aides se notent dans tes revenus.</span></p>`, { pied: bouton("Enregistrer", "rentre-ok", { icone: "check" }) });

agir({
  refaire: (d) => { const m = M(), g = aRefaire(m).find((x) => x.id === d.v && !x.fait); if (!g) return; const r = photo(); maj(() => { M().versements = [...M().versements, neuf(g, M())]; }); vibrer(); dire(`${eur(g.montant)}${g.nom ? ` sur « ${g.nom} »` : ""} : c’est noté`, { annuler: r }); },
  "refaire-non": (d) => { const r = photo(); maj(() => { const m = M(); m.misNon = [...(m.misNon || []), d.v]; }); dire("Pas ce mois-ci", { annuler: r }); },
  "fixe-ok": (d) => { const v = virementsFixes(M()).find((x) => x.id === d.v); if (!v) return; const r = photo(); vibrer(); maj(() => { E.mois[E.courant] = virer(M(), { de: v.de, vers: v.vers, montant: v.montant, tous: true }, id()); }); dire("Virement noté, tes soldes suivent", { annuler: r }); },
  "fixe-non": (d) => { const v = E.mois[d.o]?.virementsFaits.find((x) => x.id === d.v); if (!v) return; const r = photo(); maj(() => { for (const m of Object.values(E.mois)) for (const y of m.virementsFaits || []) if (y.de === v.de && y.vers === v.vers) delete y.tous; }); dire("Je ne le propose plus", { annuler: r }); },
  "rentre-neuf": () => { const m = M(); if (!m?.genere || m.cle !== moisReel()) return dire("Lance d’abord ton mois en cours.", { ton: "non" }); Object.assign(R, { nom: null, montant: null, inclus: false, compte: m.comptes[0]?.id }); ouvrir("rentre", ficheRecu); },
  "rentre-montant": (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); R.montant = faux ? null : v; },
  "rentre-nom": (d) => { R.nom = d.v; vibrer(6); rendre(); }, "rentre-compte": (d) => { R.compte = d.v; vibrer(6); rendre(); }, "rentre-inclus": () => { R.inclus = !R.inclus; rendre(); },
  "rentre-ok": (d, el) => {
    if (!(R.montant > 0)) { secouer(el); return dire("Écris le montant reçu.", { ton: "non" }); } if (!R.nom) { secouer(el); return dire("Dis-moi ce que c’est.", { ton: "non" }); }
    const r = photo(); maj(() => { M().revenus.push({ id: id(), nom: R.nom, icone: "banknote", montant: R.montant, compte: R.compte, jour: +auj().slice(8), etat: R.inclus ? "inclus" : "passe", unefois: true }); }); vibrer(); fermer("rentre"); const b = bilanDe(M()); dire(`C’est noté. Fin de mois : ${eur(b.finApres)}`, { annuler: r });
  },
});
