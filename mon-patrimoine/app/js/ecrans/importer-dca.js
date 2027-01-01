// L'aperçu d'un DCA lu dans des documents : écran de versements programmés, relevé, tableau. On voit ce qui est nouveau, ce qui change, ce qui est déjà pareil. Rien n'est écrit avant le dernier bouton.
import { E, M, bilanDe, maj, photo, id, moisNom, noterPatrimoine } from "../etat.js";
import { planRepris } from "../calculs/budget.js";
import { comparer, distinguer, duProgramme, duReleve, duTableau, ecrire, remplacer, reunir } from "../calculs/dca.js";
import { ENVELOPPES } from "../contenu/classes.js";
import { h, ico, eur, agir, bouton, aller, rendre, dire, vibrer, pluie, pluriel, inter, lire, montant, secouer } from "../ui.js";
import { parle } from "../pepite.js";
import { cleLieu, lieuDe, nomLieu, nommerLus, situerLus } from "../calculs/lieux-dca.js";
import { nomPf } from "../calculs/mouvements.js";
import { RISQUE } from "./dca-tuto.js";
import { garder } from "../services/versions.js";
import { selon } from "../sans-ia.js";

const P = { lignes: [], reste: [], perdus: [], retirer: new Set(), sans: false, tout: false, verses: true };
export const viderDca = () => { P.lignes = []; P.reste = []; P.perdus = []; P.retirer = new Set(); P.sans = P.tout = false; P.verses = true; };
export const dcaLu = () => P.lignes.length > 0;
const depart = () => M()?.plan || planRepris(E.mois, M()?.cle) || null;

/** tout : la réponse d'une IA à qui on a demandé le DCA entier. Si elle en dit au moins autant que ce qui est noté, « Tout remplacer » est allumé d'avance.
 *  programmes : les écrans de versements programmés ; ops : les opérations des relevés ; tableaux : les listes « Nom, Montant ». ctx : celui de classer(). */
export function poserDca({ programmes = [], ops = [], tableaux = [] }, ctx = {}, { tout = false } = {}) {
  viderDca(); let doc = 0; const de = (L, source) => { doc++; return L.map((x) => ({ ...x, source, doc })); }, gens = [...E.personnes, { id: E.personnes[0]?.id, nom: E.prenom }], qui = (t) => gens.find((p) => plat(p.nom) && (plat(p.nom) === plat(t) || plat(t).split(" ").includes(plat(p.nom))));
  const lues = reunir([...programmes.flatMap((lu) => de(duProgramme(lu), lu.dit ? "programme" : "flou")), ...tableaux.flatMap((lu) => de(duTableau(lu), "tableau")), ...de(duReleve(ops, ctx), "releve")]), T = [...new Set(lues.map((x) => x.titulaire).filter(Boolean))];
  // Quelqu'un qui n'est pas dans le foyer : son portefeuille garde son propre nom, il ne se mélange pas à ceux de la personne.
  const foyer = E.personnes.length > 1 || T.some(qui), aQui = (x) => { const q = x.titulaire && qui(x.titulaire); return { ...x, ...(q && E.personnes.length > 1 ? { qui: q.id } : {}), ...(x.titulaire && !q && foyer && !/commun|joint|famille/.test(plat(x.titulaire)) ? { dehors: true } : {}) }; }, c = comparer(depart(), distinguer(lues.map(aQui), E.personnes[0]?.id), E.actifs);
  // Un achat vu une seule fois sur un relevé n'est peut-être pas un DCA : il n'est pas coché d'avance. Un versement en pause non plus.
  P.lignes = c.lignes.map((x, i) => ({ ...x, i, on: !["fait", "la"].includes(x.etat) && !x.pause && (x.montant > 0 || (x.montant === 0 && !(x.avant > 0))) && (x.source !== "releve" || x.sur || !!x.id) })); P.reste = c.reste; P.perdus = [...new Set(programmes.flatMap((lu) => lu.perdus || []))];
  for (const x of P.lignes) x.on0 = x.on; if (tout && utile() && P.lignes.length >= actuelles().length) basculer(true); return P.lignes.length;
}

// --- tout remplacer --------------------------------------------------------------------------------------------------------
const actuelles = () => (depart()?.lignes || []).filter((l) => l.montant > 0 || l.fait), changes = () => P.lignes.filter((x) => x.etat === "fait" && x.montant !== null && x.montant !== x.avant), utile = () => P.reste.length > 0 || changes().length > 0;
function basculer(oui) { P.tout = oui; P.retirer = new Set(oui ? P.reste.map((l) => l.id) : []); for (const x of P.lignes) x.on = oui ? !x.pause : x.on0; }

const RYTHME = { semaine: "chaque semaine", quinzaine: "deux fois par mois", mois: "par mois" };
const rythme = (x) => (x.etat === "range" ? "Déjà versé ce mois-ci. Je note seulement son portefeuille" : x.montant === 0 ? "Aucun versement, il reste noté dans ton portefeuille" : x.montant === null ? `${eur(x.unite)} ${x.chaque === "jour" ? "chaque jour" : "de temps en temps"} : écris ce que ça fait par mois` : x.source === "releve" && x.fois > 1 ? `${x.fois} achats en ${moisNom(x.quand)}, ${eur(x.montant)} en tout` : x.fois > 1 ? `${eur(x.unite)} ${RYTHME[x.chaque] || "par achat"}, compté ${x.fois} fois par mois` : `${eur(x.montant)} ${RYTHME.mois}`);
const etat = (x) => (x.etat === "range" ? ["change", "À ranger"] : x.etat === "la" ? ["", "Déjà dans ton patrimoine"] : x.etat === "neuf" ? ["neuf", "Nouveau"] : x.etat === "change" ? ["change", `${eur(x.avant)} avant`] : x.etat === "fait" ? ["", "Déjà versé ce mois-ci"] : ["", "Pas de changement"]);
const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(), manque = (x) => x.on && (!(x.montant >= 0) || x.montant === null || !x.enveloppe);
const types = (x) => `<div class="champ"><span class="et">C’est sur quel type de compte ?</span><div class="puces">${ENVELOPPES.map((e) => `<button class="puce ${x.enveloppe === e.id ? "on" : ""}" aria-pressed="${x.enveloppe === e.id}" data-a="dcai-env" data-v="${x.i}" data-o="${e.id}">${e.nom}</button>`).join("")}</div></div>`;
function carte(x) {
  const [ton, dit] = etat(x), fige = x.etat === "fait";
  return `<div class="carte dcai ${x.on || fige ? "" : "hors"}" data-k="dcai-${x.i}">${fige ? `<div class="dcai-t"><span><b>${h(x.nom)}</b><small>Je n’y touche pas ce mois-ci</small></span>${ico("lock", 18)}</div>` : inter("dcai-on", x.on, h(x.nom), { d: { v: x.i }, aide: h(rythme(x)) })}
  <span class="dcai-e ${ton}">${dit}</span>${!x.on && !fige && x.pause ? `<p class="aide">${ico("info", 16)} Ce versement est en pause sur ton document.</p>` : !x.on && !fige && x.source === "releve" && !x.sur ? `<p class="aide">${ico("info", 16)} Vu une seule fois. Coche-le si ça revient tous les mois.</p>` : ""}
  ${x.on && x.etat !== "range" ? `${montant("dcai-montant", x.montant, { d: { v: x.i }, nom: `Montant par mois pour ${x.nom}` })}${x.enveloppe && !x.demande ? "" : types(x)}` : ""}</div>`;
}
// Rangées par portefeuille, dans l'ordre lu. Ce qui est déjà noté pareil se replie : on regarde d'abord ce qui change.
const nomme = (x) => x.pf || nomPf(E, cleLieu(lieuDe(x, E.actifs), E.personnes[0]?.id || "")), lieuLu = (x) => (x.enveloppe && nomme(x) ? nomme(x) : x.enveloppe ? [nomLieu(x), E.personnes.length > 1 && E.personnes.find((p) => p.id === x.qui)?.nom].filter(Boolean).join(", ") : "À ranger");
const parLieu = (L) => { const G = new Map(); for (const x of L) G.set(x.demande ? x.ou : (x.ou = lieuLu(x)), [...(G.get(x.ou) || []), x]); return [...G].map(([nom, T]) => `<h3 class="dcai-lieu" data-k="dcai-g-${h(nom)}">${h(nom)}</h3>${T.map(carte).join("")}`).join(""); };
function listes() {
  const deja = P.lignes.filter((x) => ["pareil", "la", "fait"].includes(x.etat0 ??= x.etat)), V = P.lignes.filter((x) => !deja.includes(x)); if (!V.length || deja.length < 4) return parLieu(P.lignes);
  return `${parLieu(V)}<details class="carte" data-k="dcai-deja"><summary>${pluriel(deja.length, "support")} déjà notés, rien à changer</summary>${parLieu(deja)}</details>`;
}
const choisies = () => P.lignes.filter((x) => x.on), garde = () => P.reste.filter((l) => !P.retirer.has(l.id));
const total = () => (P.tout ? [...choisies(), ...garde()] : [...choisies().filter((x) => x.etat !== "range"), ...P.lignes.filter((x) => ["fait", "range"].includes(x.etat)).map((x) => ({ montant: x.avant })), ...garde()]).reduce((t, x) => t + (x.montant || 0), 0);
// Le DCA lu, portefeuille par portefeuille : le nom, combien de supports, le total. On ouvre pour voir ou corriger un support.
function rangLu(x) {
  const dit = !x.on ? "Je ne le reprends pas" : x.montant === null ? `${eur(x.unite)} ${x.chaque === "jour" ? "chaque jour" : "de temps en temps"} : écris ce que ça fait par mois` : !x.id ? (x.montant ? "Nouveau" : "Rien ce mois-ci") : x.montant !== x.avant ? `${eur(x.avant)} avant` : x.montant ? "Pas de changement" : "Rien ce mois-ci";
  return `<div class="dcai-l ${x.on ? "" : "hors"}" data-k="dcai-${x.i}"><span><b>${h(x.nom)}</b><small>${dit}${x.fois > 1 && x.on && x.montant ? `, ${eur(x.unite)} compté ${x.fois} fois par mois` : ""}</small></span>${x.on ? montant("dcai-montant", x.montant, { d: { v: x.i }, nom: `Montant par mois pour ${x.nom}` }) : ""}<button class="rond nu" data-a="dcai-on" data-v="${x.i}" aria-label="${x.on ? "Retirer" : "Remettre"} ${h(x.nom)}">${ico(x.on ? "x" : "undo-2", 18)}</button>${x.on && (!x.enveloppe || x.demande) ? types(x) : ""}</div>`;
}
const paquets = () => { const G = new Map(); for (const x of P.lignes) { const k = x.demande ? x.ou : (x.ou = lieuLu(x)); G.set(k, [...(G.get(k) || []), x]); } return [...G]; };
function parPaquet() {
  return `<div class="carte dcai-pfs">${paquets().map(([nom, T]) => { const V = T.filter((x) => x.on), e = T.find((x) => x.enveloppe), sous = [e && nomme(e) ? ENVELOPPES.find((y) => y.id === e.enveloppe)?.nom : "", V.length === 1 ? V[0].nom : V.length ? pluriel(V.length, "support") : "Pas repris"].filter(Boolean).join(" · "); return `<details data-k="dcai-pf-${h(nom)}"${T.some(manque) ? " open" : ""}><summary><span><b>${h(nom)}</b><small>${h(sous)}</small></span><b>${eur(V.reduce((t, x) => t + (x.montant || 0), 0))}</b>${ico("chevron-down", 18)}</summary>${T.map(rangLu).join("")}</details>`; }).join("")}</div>`;
}
function apercuTout(avant, bas) {
  const C = choisies(), n = paquets().filter(([, T]) => T.some((x) => x.on)).length, V = C.filter((x) => x.verse && x.montant > 0), R = changes().filter((x) => x.on && x.verse === undefined), gardes = garde(), partis = P.reste.length - gardes.length, puce = (x, t) => `<span><b>${x}</b> ${t}</span>`;
  return `${avant}${parle("J’ai comparé avec ton DCA d’aujourd’hui. Voici le nouveau, en entier. Rien ne change avant ton accord.", { humeur: "clin" })}
  <div class="bag-bilan" data-k="dcai-bilan" role="status">${puce(n, n > 1 ? "portefeuilles" : "portefeuille")}${puce(C.length, C.length > 1 ? "supports" : "support")}${puce(eur(total()), "par mois")}${partis ? puce(partis, partis > 1 ? "lignes retirées" : "ligne retirée") : ""}</div>
  ${perdus()}${bascule()}
  <h2>Ton DCA, portefeuille par portefeuille</h2><p class="doux">Touche un portefeuille pour voir ses supports, ou corriger un montant.</p>${parPaquet()}
  ${P.reste.length ? `<details class="carte" data-k="dcai-partis"><summary>${partis ? `${pluriel(partis, "ligne")} ${partis > 1 ? "s’en vont" : "s’en va"}` : "Tout est gardé"}</summary><p class="doux">Elles ne sont pas dans le nouveau DCA. Active celles que tu veux garder.</p>${P.reste.map((l) => inter("dcai-garder", !P.retirer.has(l.id), h(l.nom), { d: { v: l.id }, aide: `${eur(l.montant)}${l.fait ? ", déjà coché" : ""}` })).join("")}</details>` : ""}
  ${V.length ? `<div class="carte">${inter("dcai-verses", P.verses, `Cocher ${V.length > 1 ? `les ${V.length} versements déjà faits` : "le versement déjà fait"}`, { aide: "Ton patrimoine ne bouge pas : je note seulement que c’est versé." })}</div>` : ""}
  ${R.length ? `<p class="aide">${ico("info", 16)} <span>${pluriel(R.length, "versement")} ${R.length > 1 ? "étaient cochés" : "était coché"} avec un autre montant. Tu ${R.length > 1 ? "les recocheras" : "le recocheras"} quand c’est fait.</span></p>` : ""}
  ${bas}`;
}
// Un support dont le montant ne se lit pas : il se dit, il ne disparaît jamais.
const perdus = () => (P.perdus.length ? `<p class="aide alerte" data-k="dcai-perdus">${ico("triangle-alert", 16)} <span>Je n’ai pas su lire le montant de ${P.perdus.slice(0, 6).map((n) => `« ${h(n)} »`).join(", ")}${P.perdus.length > 6 ? ` et ${P.perdus.length - 6} de plus` : ""}. ${selon("Demande à ton IA un nombre seul, ou ajoute-le", "Ajoute-le")} à la main.</span></p>` : "");
const bascule = () => `<div class="carte" data-k="dcai-bascule">${inter("dcai-tout", P.tout, "Tout remplacer par ce DCA", { aide: P.tout ? "Ce que tu avais noté avant s’en va. Tu peux revenir à la version précédente." : "Ce que tu avais noté avant s’en irait. Là, je le garde." })}</div>`;
// La même chose que ce qui est noté : rien à écrire, rien à garder dans les versions.
const memes = () => !P.tout && !P.retirer.size && choisies().length > 0 && choisies().every((x) => x.etat === "pareil" || x.etat === "la");
export function apercuDca(avant = "") {
  const n = choisies().length, a = depart()?.montant || 0, t = total(), trou = P.lignes.filter(manque).length, flou = P.lignes.some((x) => x.source === "flou"), rien = P.tout ? !n : !n && !P.retirer.size;
  if (P.tout) return apercuTout(avant, `${effetMois()}${RISQUE}<div class="collant">${bouton(trou ? (trou > 1 ? `Complète ${trou} lignes` : "Complète une ligne") : rien ? "Garde au moins un support" : "Remplacer tout mon DCA", "dcai-ok", { off: !!trou || rien, icone: trou || rien ? "circle-alert" : "wand-sparkles" })}</div>`);
  return `${avant}${parle(`J’ai lu ${pluriel(P.lignes.length, "versement")}. Regarde, corrige, puis valide. Je n’ai encore rien changé.`, { humeur: "clin" })}
  ${flou ? `<p class="aide alerte">${ico("triangle-alert", 16)} <span>Une image ne dit pas si ce sont des versements programmés. Vérifie que chaque montant est bien ce que tu verses.</span></p>` : ""}${perdus()}
  <div class="carte dcai-total"><span>Mon DCA par mois</span><b>${a && a !== t ? `${eur(a)} → ` : ""}${eur(t)}</b></div>
  ${utile() ? bascule() : ""}
  ${listes()}
  ${P.reste.length ? `<h2>Pas vus dans tes documents</h2><p class="doux">Ils sont dans ton DCA. Je les garde, sauf si tu les décoches.</p><div class="carte">${P.reste.map((l) => (l.fait ? `<div class="ligne-info"><span>${h(l.nom)}<small>Déjà versé ce mois-ci</small></span><b>${eur(l.montant)}</b></div>` : inter("dcai-garder", !P.retirer.has(l.id), h(l.nom), { d: { v: l.id }, aide: eur(l.montant) }))).join("")}</div>` : ""}
  ${effetMois()}${RISQUE}<div class="collant">${bouton(trou ? (trou > 1 ? `Complète ${trou} lignes` : "Complète une ligne") : rien ? "Coche au moins une ligne" : memes() ? "Rien à changer" : "Mettre mon DCA à jour", "dcai-ok", { off: !!trou || rien, icone: trou || rien ? "circle-alert" : "check" })}</div>`;
}
// Le mois met tout de suite de côté l'argent de ce DCA : on le dit avant, avec la fin de mois. Le calcul se fait sur une copie, rien ne s'écrit.
function effetMois() {
  const m = M(); if (!m?.genere || !choisies().length) return ""; let n = 0; const e = structuredClone(E), k = e.mois[m.cle], base = structuredClone(depart()), o = { id: () => `essai${n++}` };
  try { k.plan = P.tout ? remplacer(e, k, base, choisies(), { ...o, garder: garde().map((l) => l.id), verses: P.verses }) : ecrire(base, choisies(), { ...o, retirer: [...P.retirer], E: e }); const a = bilanDe(m).finApres, b = bilanDe(k).finApres; return a === b ? "" : `<p class="aide" data-k="dcai-effet">${ico("lock", 16)} <span>Ton mois ${b < a ? "met cet argent de côté" : "en met moins de côté"} : fin de mois ${eur(a)} → <b>${eur(b)}</b>. Tu peux le dégeler quand tu veux.</span></p>`; } catch { return ""; }
}
const L = (d) => P.lignes[+d.v];
agir({
  "dcai-tout": () => { basculer(!P.tout); vibrer(10); rendre(); }, "dcai-verses": () => { P.verses = !P.verses; vibrer(6); rendre(); },
  "dcai-on": (d) => { const x = L(d); x.on = !x.on; vibrer(6); rendre(); },
  "dcai-montant": (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); if (faux) return; const x = L(d); if (v !== x.montant) { x.montant = v || 0; x.fois = 1; x.unite = v; if (!P.tout) x.etat = x.id ? (v === x.avant ? "pareil" : "change") : "neuf"; } rendre(); },
  "dcai-env": (d) => { const x = L(d); x.enveloppe = d.o; x.demande = true; vibrer(6); rendre(); },
  "dcai-garder": (d) => { if (P.retirer.has(d.v)) P.retirer.delete(d.v); else P.retirer.add(d.v); vibrer(6); rendre(); },
  "dcai-ok": (d, el) => {
    if (P.lignes.some(manque) || (!choisies().length && (P.tout || !P.retirer.size))) return secouer(el); const r = photo(), base = depart(), { tout, verses } = P;
    if (memes()) { viderDca(); vibrer(8); aller("dca", {}, { racine: true }); return dire("Ton DCA était déjà à jour"); }
    maj(() => { if (M().plan) situerLus(E, M().plan, choisies()); if (tout) { M().plan = remplacer(E, M(), base, choisies(), { id, garder: garde().map((l) => l.id), verses }); noterPatrimoine(); } else M().plan = ecrire(base, choisies(), { id, retirer: [...P.retirer], E }); nommerLus(E, choisies(), { force: tout }); if (!M().plan.lignes.length) M().plan = null; }); const revient = garder(r, { quoi: tout ? "DCA remplacé" : "DCA mis à jour", cle: M().cle }); viderDca(); vibrer([15, 40, 25]); pluie(20, el); aller("dca", {}, { racine: true }); dire(tout ? "Ton DCA est remplacé" : "Ton DCA est à jour", { annuler: revient });
  },
});
