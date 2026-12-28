// Réparer un mois que l'ancienne baguette a faussé : des budgets du mois entier ajoutés à ce qui était déjà dépensé, et des lignes en double. Pour la page d'essai seulement, le temps que ses mois soient justes.
// Rien ne change sans le geste de la personne : une feuille montre chaque correction et la fin du mois avant et après, puis tout s'annule d'un toucher.
import { E, M, maj, photo, enDemo, bilanDe, moisNom, auj } from "../../app/js/etat.js";
import { h, ico, agir, bouton, rendre, nav, dire, eur, ouvrir, fermer, feuille, inter, segments, vibrer } from "../../app/js/ui.js";
import { depenseVue, mettreMois, prevuVu, suivreLigne } from "../../app/js/calculs/budget.js";
import { jumelle } from "../../app/js/calculs/semblables.js";
import { garder } from "../../app/js/services/versions.js";
import { aDemander } from "../../app/js/ecrans/accord.js";

const LISTES = { charges: "Charge fixe", revenus: "Revenu", depenses: "Dépense prévue", comptes: "Compte" };
/** Ce qui a l'air faux dans un mois lancé : { budgets: [{ id, nom, deja, montant, total }], doubles: [{ l, id, nom, montant, autre, sur }] } */
export function reparations(m) {
  const R = { budgets: [], doubles: [] }; if (!m?.genere) return R;
  if (m.partiel) for (const d of m.depenses) { const deja = depenseVue(d); if (!d.fin && d.mois === undefined && d.budget > 0 && (d.ops || []).some((o) => o.avant) && deja > 0) R.budgets.push({ id: d.id, nom: d.nom, deja, montant: d.budget, total: d.budget >= deja }); } // plus que ce qui est déjà parti : c'était sûrement le mois entier
  for (const l of ["charges", "revenus", "depenses"]) { const L = m[l].filter((x) => !x.fin && !x.partDe), somme = (x) => (l === "depenses" ? prevuVu(x) : x.montant); L.forEach((x, i) => { if (x.ops?.length || !(somme(x) > 0)) return; const J = jumelle(x.nom, l === "depenses" ? 0 : x.montant, L.slice(0, i), { ecart: l === "revenus" ? 0.1 : 0.02, jour: x.jour ?? null }); if (J && !(J.lien !== "meme" && l !== "revenus" && J.x.montant !== x.montant)) R.doubles.push({ l, id: x.id, nom: x.nom, montant: somme(x), autre: J.x.nom, sur: J.lien === "meme" }); }); }
  m.comptes.forEach((c, i) => { const J = c.neuf && m.comptes.slice(0, i).find((x) => x.personne === c.personne); if (J) R.doubles.push({ l: "comptes", id: c.id, nom: c.nom, montant: c.solde || 0, autre: J.nom, sur: false }); });
  return R;
}
/** Écrit les corrections choisies dans tous[cle]. total : les postes à compter au mois entier. sans : les lignes à enlever. */
export function reparer(tous, cle, { total, sans }) {
  const m = tous[cle]; m.depenses = m.depenses.map((d) => (total.has(d.id) ? mettreMois(d, d.budget) : d));
  for (const l of ["charges", "revenus", "depenses"]) for (const x of m[l].filter((y) => sans.has(y.id))) { m[l] = m[l].filter((y) => y !== x); if (l !== "depenses") suivreLigne(tous, cle, l, x, null); else for (const k of Object.keys(tous)) if (k > cle) tous[k].depenses = tous[k].depenses.filter((y) => y.id !== x.id || y.ops?.length); }
  if (m.comptes.some((c) => sans.has(c.id))) { const reste = m.comptes.filter((c) => !sans.has(c.id)), un = reste[0]?.id; if (un) { const ou = (x) => (x.compte && sans.has(x.compte) ? { ...x, compte: un } : x); m.comptes = reste; for (const l of ["charges", "revenus", "depenses"]) m[l] = m[l].map(ou); for (const k of Object.keys(tous)) if (k > cle && tous[k].comptes.length > 1) tous[k].comptes = tous[k].comptes.filter((c) => !sans.has(c.id)); } }
  return m;
}

const FAUSSE = "2026-12"; // l’ancienne baguette n’a servi que ce mois-là : les mois suivants n’ont rien à réparer
const S = { cle: null, total: new Set(), sans: new Set(), vue: false }, vu = () => !!E.vus?.repare?.[M()?.cle];
const aFaire = () => { const m = M(); if (enDemo() || !m || vu()) return null; if (m.cle !== FAUSSE) return null; const R = reparations(m); if (!R.budgets.length && !R.doubles.some((x) => x.sur)) return null; if (S.cle !== m.cle) Object.assign(S, { cle: m.cle, total: new Set(R.budgets.filter((x) => x.total).map((x) => x.id)), sans: new Set(R.doubles.filter((x) => x.sur).map((x) => x.id)) }); return R; };
const apres = () => { const X = Object.fromEntries(Object.entries(E.mois).filter(([k]) => k >= M().cle).map(([k, m]) => [k, JSON.parse(JSON.stringify(m))])); return bilanDe(reparer(X, M().cle, S)).finApres; };
function vue() {
  const R = aFaire(); if (!R) return feuille("Ton mois est réparé", "<p>Il n’y a plus rien à corriger.</p>"); const m = M(), a = bilanDe(m).finApres, b = apres(), n = [...S.total].length + [...S.sans].length;
  return feuille(`Je répare ton mois ${/^[ao]/.test(moisNom(m.cle)) ? "d’" : "de "}${moisNom(m.cle)}`, `<p>La baguette a compté des choses deux fois. Voici ce que je propose de corriger. Regarde, change si besoin, puis valide.</p>
  <div class="carte bag-fin" role="status"><span>Fin ${moisNom(m.cle)}</span><b class="${b < 0 ? "moins" : ""}">${a === b ? eur(a) : `<s>${eur(a)}</s>${ico("arrow-right", 16)}${eur(b)}`}</b></div>
  ${R.budgets.length ? `<h3>Tes budgets</h3>${R.budgets.map((x) => { const t = S.total.has(x.id); return `<div class="carte rep-b" data-k="rep-${h(x.id)}"><b>${h(x.nom)}</b><small>${eur(x.deja)} déjà dépensés</small>${segments("rep-total", [["1", `${eur(x.montant)} en tout`], ["0", `encore ${eur(x.montant)}`]], t ? "1" : "0", { d: { v: x.id }, nom: x.nom })}<small>${t ? (x.montant >= x.deja ? `Il te reste ${eur(x.montant - x.deja)} à dépenser ce mois-ci.` : `Le budget est dépassé de ${eur(x.deja - x.montant)}.`) : `Ça fait ${eur(x.deja + x.montant)} pour le mois.`}</small></div>`; }).join("")}` : ""}
  ${R.doubles.length ? `<h3>Peut-être en double</h3><div class="carte">${R.doubles.map((x) => inter("rep-sans", S.sans.has(x.id), `Enlever « ${h(x.nom)} »`, { aide: `${LISTES[x.l]}, ${eur(x.montant)}. ${x.l === "comptes" ? `Ajouté par la baguette, à côté de « ${h(x.autre)} ».` : `Ressemble à « ${h(x.autre)} ».`}`, d: { v: x.id } })).join("")}</div>` : ""}`, { pied: bouton(n ? "Corriger mon mois" : "C’est bon comme ça", "rep-ok", { icone: "check" }) + bouton("Laisser comme ça", "rep-non", { cl: "creux" }) });
}
agir({
  "rep-voir": () => ouvrir("reparer", vue), "rep-total": (d) => { if (d.o === "1") S.total.add(d.v); else S.total.delete(d.v); vibrer(8); rendre(); }, "rep-sans": (d) => { if (!S.sans.delete(d.v)) S.sans.add(d.v); vibrer(8); rendre(); },
  "rep-non": () => { maj(() => { E.vus.repare = { ...E.vus.repare, [M().cle]: auj() }; }); fermer("reparer"); dire("Rien n’a changé"); },
  "rep-ok": () => { if (!aFaire()) return void fermer("reparer"); const r = photo(), cle = M().cle, n = S.total.size + S.sans.size; maj(() => { reparer(E.mois, cle, S); E.vus.repare = { ...E.vus.repare, [cle]: auj() }; }); const revient = n ? garder(r, { quoi: "Ton mois réparé", cle }) : r; fermer("reparer"); vibrer(); rendre(); dire(n ? `C’est corrigé : fin ${moisNom(cle)} à ${eur(bilanDe(M()).finApres)}` : "Rien n’a changé", { annuler: revient }); },
});
/** Sur « Mon mois » : la feuille s'ouvre d'elle-même une seule fois, jamais à la visite suivante, même fermée sans répondre. */
export function proposerReparation() {
  if (S.vue || E.vus?.repareVu?.[M()?.cle] || aDemander() || document.documentElement.hasAttribute("data-verrou") || nav.feuilles.length || document.visibilityState !== "visible" || nav.page !== "mois" || !aFaire()) return false;
  S.vue = true; maj(() => { E.vus.repareVu = { ...E.vus.repareVu, [M().cle]: auj() }; }); ouvrir("reparer", vue); return true;
}
export const etatReparation = S;
