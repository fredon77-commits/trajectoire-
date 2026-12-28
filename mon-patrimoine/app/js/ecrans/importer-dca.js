// L'aperçu d'un DCA lu dans des documents : écran de versements programmés, relevé, tableau. On voit ce qui est nouveau, ce qui change, ce qui est déjà pareil. Rien n'est écrit avant le dernier bouton.
import { E, M, maj, photo, id, moisNom } from "../etat.js";
import { planRepris } from "../calculs/budget.js";
import { comparer, duProgramme, duReleve, duTableau, ecrire, reunir } from "../calculs/dca.js";
import { ENVELOPPES } from "../contenu/classes.js";
import { h, ico, eur, agir, bouton, aller, rendre, dire, vibrer, pluie, pluriel, inter, lire, montant, secouer } from "../ui.js";
import { parle } from "../pepite.js";
import { nomLieu } from "../calculs/lieux-dca.js";
import { RISQUE } from "./dca-tuto.js";
import { garder } from "../services/versions.js";

const P = { lignes: [], reste: [], retirer: new Set(), sans: false };
export const viderDca = () => { P.lignes = []; P.reste = []; P.retirer = new Set(); P.sans = false; };
export const dcaLu = () => P.lignes.length > 0;
const depart = () => M()?.plan || planRepris(E.mois, M()?.cle) || null;

/** programmes : les écrans de versements programmés ; ops : les opérations des relevés ; tableaux : les listes « Nom, Montant ». ctx : celui de classer(). */
export function poserDca({ programmes = [], ops = [], tableaux = [] }, ctx = {}) {
  viderDca(); const de = (L, source) => L.map((x) => ({ ...x, source })), aQui = ({ titulaire, ...x }) => { const q = titulaire && E.personnes.length > 1 && E.personnes.find((p) => plat(p.nom) && (plat(p.nom) === plat(titulaire) || plat(titulaire).split(" ").includes(plat(p.nom)))); return { ...x, ...(titulaire ? { titulaire } : {}), ...(q ? { qui: q.id } : {}) }; };
  const lues = reunir([...programmes.flatMap((lu) => de(duProgramme(lu).map(aQui), lu.dit ? "programme" : "flou")), ...tableaux.flatMap((lu) => de(duTableau(lu), "tableau")), ...de(duReleve(ops, ctx), "releve")]), c = comparer(depart(), lues, E.actifs);
  // Un achat vu une seule fois sur un relevé n'est peut-être pas un DCA : il n'est pas coché d'avance. Un versement en pause non plus.
  P.lignes = c.lignes.map((x, i) => ({ ...x, i, on: !["fait", "la"].includes(x.etat) && !x.pause && (x.montant > 0 || (x.montant === 0 && !(x.avant > 0))) && (x.source !== "releve" || x.sur || !!x.id) })); P.reste = c.reste; return P.lignes.length;
}

const RYTHME = { semaine: "chaque semaine", quinzaine: "deux fois par mois", mois: "par mois" };
const rythme = (x) => (x.etat === "range" ? "Déjà versé ce mois-ci. Je note seulement son portefeuille" : x.montant === 0 ? "Aucun versement, il reste noté dans ton portefeuille" : x.montant === null ? `${eur(x.unite)} ${x.chaque === "jour" ? "chaque jour" : "de temps en temps"} : écris ce que ça fait par mois` : x.source === "releve" && x.fois > 1 ? `${x.fois} achats en ${moisNom(x.quand)}, ${eur(x.montant)} en tout` : x.fois > 1 ? `${eur(x.unite)} ${RYTHME[x.chaque] || "par achat"}, compté ${x.fois} fois par mois` : `${eur(x.montant)} ${RYTHME.mois}`);
const etat = (x) => (x.etat === "range" ? ["change", "À ranger"] : x.etat === "la" ? ["", "Déjà dans ton patrimoine"] : x.etat === "neuf" ? ["neuf", "Nouveau"] : x.etat === "change" ? ["change", `${eur(x.avant)} avant`] : x.etat === "fait" ? ["", "Déjà versé ce mois-ci"] : ["", "Pas de changement"]);
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(), manque = (x) => x.on && (!(x.montant >= 0) || x.montant === null || !x.enveloppe);
function carte(x) {
  const [ton, dit] = etat(x), fige = x.etat === "fait";
  return `<div class="carte dcai ${x.on || fige ? "" : "hors"}" data-k="dcai-${x.i}">${fige ? `<div class="dcai-t"><span><b>${h(x.nom)}</b><small>Je n’y touche pas ce mois-ci</small></span>${ico("lock", 18)}</div>` : inter("dcai-on", x.on, h(x.nom), { d: { v: x.i }, aide: h(rythme(x)) })}
  <span class="dcai-e ${ton}">${dit}</span>${!x.on && !fige && x.pause ? `<p class="aide">${ico("info", 16)} Ce versement est en pause sur ton document.</p>` : !x.on && !fige && x.source === "releve" && !x.sur ? `<p class="aide">${ico("info", 16)} Vu une seule fois. Coche-le si ça revient tous les mois.</p>` : ""}
  ${x.on && x.etat !== "range" ? `${montant("dcai-montant", x.montant, { d: { v: x.i }, nom: `Montant par mois pour ${x.nom}` })}${x.enveloppe && !x.demande ? "" : `<div class="champ"><span class="et">C’est sur quel type de compte ?</span><div class="puces">${ENVELOPPES.map((e) => `<button class="puce ${x.enveloppe === e.id ? "on" : ""}" aria-pressed="${x.enveloppe === e.id}" data-a="dcai-env" data-v="${x.i}" data-o="${e.id}">${e.nom}</button>`).join("")}</div></div>`}` : ""}</div>`;
}
// Rangées par portefeuille, dans l'ordre lu. Ce qui est déjà noté pareil se replie : on regarde d'abord ce qui change.
const lieuLu = (x) => (x.enveloppe ? [nomLieu(x), E.personnes.length > 1 && E.personnes.find((p) => p.id === x.qui)?.nom].filter(Boolean).join(", ") : "À ranger");
const parLieu = (L) => { const G = new Map(); for (const x of L) G.set(x.demande ? x.ou : (x.ou = lieuLu(x)), [...(G.get(x.ou) || []), x]); return [...G].map(([nom, T]) => `<h3 class="dcai-lieu" data-k="dcai-g-${h(nom)}">${h(nom)}</h3>${T.map(carte).join("")}`).join(""); };
function listes() {
  const deja = P.lignes.filter((x) => ["pareil", "la", "fait"].includes(x.etat0 ??= x.etat)), V = P.lignes.filter((x) => !deja.includes(x)); if (!V.length || deja.length < 4) return parLieu(P.lignes);
  return `${parLieu(V)}<details class="carte" data-k="dcai-deja"><summary>${pluriel(deja.length, "support")} déjà notés, rien à changer</summary>${parLieu(deja)}</details>`;
}
const choisies = () => P.lignes.filter((x) => x.on), garde = () => P.reste.filter((l) => !P.retirer.has(l.id));
const total = () => [...choisies().filter((x) => x.etat !== "range"), ...P.lignes.filter((x) => ["fait", "range"].includes(x.etat)).map((x) => ({ montant: x.avant })), ...garde()].reduce((t, x) => t + (x.montant || 0), 0);
export function apercuDca(avant = "") {
  const n = choisies().length, a = depart()?.montant || 0, t = total(), trou = P.lignes.filter(manque).length, flou = P.lignes.some((x) => x.source === "flou"), rien = !n && !P.retirer.size;
  return `${avant}${parle(`J’ai lu ${pluriel(P.lignes.length, "versement")}. Regarde, corrige, puis valide. Je n’ai encore rien changé.`, { humeur: "clin" })}
  ${flou ? `<p class="aide alerte">${ico("triangle-alert", 16)} <span>Une image ne dit pas si ce sont des versements programmés. Vérifie que chaque montant est bien ce que tu verses.</span></p>` : ""}
  <div class="carte dcai-total"><span>Mon DCA par mois</span><b>${a && a !== t ? `${eur(a)} → ` : ""}${eur(t)}</b></div>
  ${listes()}
  ${P.reste.length ? `<h2>Pas vus dans tes documents</h2><p class="doux">Ils sont dans ton DCA. Je les garde, sauf si tu les décoches.</p><div class="carte">${P.reste.map((l) => (l.fait ? `<div class="ligne-info"><span>${h(l.nom)}<small>Déjà versé ce mois-ci</small></span><b>${eur(l.montant)}</b></div>` : inter("dcai-garder", !P.retirer.has(l.id), h(l.nom), { d: { v: l.id }, aide: eur(l.montant) }))).join("")}</div>` : ""}
  ${RISQUE}<div class="collant">${bouton(trou ? (trou > 1 ? `Complète ${trou} lignes` : "Complète une ligne") : rien ? "Coche au moins une ligne" : "Mettre mon DCA à jour", "dcai-ok", { off: !!trou || rien, icone: trou || rien ? "circle-alert" : "check" })}</div>`;
}
const L = (d) => P.lignes[+d.v];
agir({
  "dcai-on": (d) => { const x = L(d); x.on = !x.on; vibrer(6); rendre(); },
  "dcai-montant": (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); if (faux) return; const x = L(d); if (v !== x.montant) { x.montant = v || 0; x.fois = 1; x.unite = v; x.etat = x.id ? (v === x.avant ? "pareil" : "change") : "neuf"; } rendre(); },
  "dcai-env": (d) => { const x = L(d); x.enveloppe = d.o; x.demande = true; vibrer(6); rendre(); },
  "dcai-garder": (d) => { if (P.retirer.has(d.v)) P.retirer.delete(d.v); else P.retirer.add(d.v); vibrer(6); rendre(); },
  "dcai-ok": (d, el) => {
    if (P.lignes.some(manque) || (!choisies().length && !P.retirer.size)) return secouer(el); const r = photo(), base = depart();
    maj(() => { M().plan = ecrire(base, choisies(), { id, retirer: [...P.retirer], E }); if (!M().plan.lignes.length) M().plan = null; }); const revient = garder(r, { quoi: "DCA mis à jour", cle: M().cle }); viderDca(); vibrer([15, 40, 25]); pluie(20, el); aller("dca", {}, { racine: true }); dire("Ton DCA est à jour", { annuler: revient });
  },
});
