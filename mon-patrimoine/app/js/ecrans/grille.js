// « Plusieurs placements d'un coup » : le compte se choisit une fois, puis une ligne par placement, comme dans l'application du courtier. Tout se note en totaux : le prix d'une part se calcule.
// Rien n'est écrit avant « Ajouter ». Une ligne qui ressemble à une autre déjà notée est signalée sur place, jamais retirée en douce.
import { E, maj, photo, id, auj, noterPatrimoine } from "../etat.js";
import { ENVELOPPES, CLASSES } from "../contenu/classes.js";
import { classeDe, mesurer } from "../calculs/patrimoine.js";
import { valoriser } from "../calculs/mouvements.js";
import { plat } from "../calculs/classement.js";
import { h, ico, eur, agir, aller, bouton, champ, texte, montant, nombre, lire, feuille, ouvrir, fermer, rendre, dire, secouer, vibrer, pluriel } from "../ui.js";
import { doublons } from "./actif.js";

const TYPES = { cto: ["action", "etf", "fonds", "obligations"], pea: ["action", "etf", "fonds"], crypto: ["bitcoin", "ethereum", "altcoin", "stablecoin"], "assurance-vie": ["unites-de-compte", "fonds-euros", "etf"], per: ["unites-de-compte", "fonds-euros", "etf"] }, DE_FAMILLE = { crypto: "crypto", assurance: "assurance-vie" }, MAX = 15;
const G = { env: "cto", ou: "", qui: null, L: [] }, vierge = () => ({ id: id(), nom: "", type: null, q: null, tq: "", cout: null, vaut: null, faux: {} });
const nomType = (k) => (k === "altcoin" ? "Autre crypto" : CLASSES.find((c) => c.id === k)?.nom || k), enParts = (k) => CLASSES.find((c) => c.id === k)?.saisie === "quantite";
/** Le type d'après le nom, à corriger d'un toucher. */
export function typeDe(nom, env) {
  const n = plat(nom), T = TYPES[env]; if (env === "crypto") return /\b(bitcoin|btc)\b/.test(n) ? "bitcoin" : /\b(ethereum|ether|eth)\b/.test(n) ? "ethereum" : /\b(usdt|usdc|dai|tether|eurc)\b/.test(n) ? "stablecoin" : "altcoin";
  if (/fonds.{0,4}euros?\b|\beuros? (actif|general|garanti)/.test(n) && T.includes("fonds-euros")) return "fonds-euros"; if (/\b(etf|ucits|tracker|msci|stoxx|nasdaq|s&p|sp ?500)\b/.test(n)) return "etf"; if (/\bobligations?\b|\boat\b/.test(n) && T.includes("obligations")) return "obligations"; if (/\b(sicav|fcp)\b/.test(n) && T.includes("fonds")) return "fonds"; return T[0];
}
const genre = (x) => (TYPES[G.env].includes(x.type) ? x.type : typeDe(x.nom, G.env)), prete = (x) => !!x.nom.trim() && x.vaut > 0 && !Object.values(x.faux).some(Boolean), commencee = (x) => !!(x.nom.trim() || x.vaut || x.q || x.cout);
/** La ligne du patrimoine, comme la fiche d'ajout l'écrirait. */
function actifDe(x) {
  const classe = genre(x), parts = enParts(classe) && x.q > 0, a = { id: x.id, classe, nom: x.nom.trim().slice(0, 60), enveloppe: G.env, plateforme: G.ou.trim(), qui: G.qui || E.personnes[0]?.id, quantite: parts ? x.q : null, prix: parts ? x.vaut / x.q : null, prixAchat: parts && x.cout > 0 ? x.cout / x.q : null, valeur: parts ? null : x.vaut, cout: parts ? null : x.cout ?? null };
  return { ...valoriser(a, parts ? a.prix : a.valeur, auj()), bon: auj() };
}
function alerte(x) {
  if (!prete(x)) return commencee(x) && x.nom.trim() && !x.vaut ? "Il manque ce que ça vaut aujourd’hui." : ""; const a = actifDe(x), D = doublons(a), jumelle = G.L.find((y) => y !== x && prete(y) && plat(y.nom) === plat(x.nom) && G.L.indexOf(y) < G.L.indexOf(x));
  return D[0] || (jumelle ? "Cette ligne est écrite deux fois." : x.cout > 0 && (x.cout > x.vaut * 10 || x.vaut > x.cout * 10) ? `${eur(x.cout)} payés pour ${eur(x.vaut)} aujourd’hui : vérifie que ce sont bien deux totaux.` : "");
}
const rang = (x, i) => { const t = genre(x), p = enParts(t), a = alerte(x); return `<div class="gl-l" data-k="gl-${x.id}"><div class="gl-n"><input class="saisie" type="text" maxlength="60" value="${h(x.nom)}" placeholder="Nom du placement ${i + 1}" aria-label="Nom du placement ${i + 1}" data-i="gl-nom" data-v="${x.id}">${G.L.length > 1 && commencee(x) ? `<button class="rond sobre" data-a="gl-oter" data-v="${x.id}" aria-label="Retirer ${h(x.nom || "cette ligne")}">${ico("x", 18)}</button>` : ""}${x.nom.trim() ? `<select class="saisie" data-c="gl-type" data-v="${x.id}" aria-label="Type de ${h(x.nom)}">${TYPES[G.env].map((k) => `<option value="${k}" ${k === t ? "selected" : ""}>${h(nomType(k))}</option>`).join("")}</select>` : ""}</div>
  <div class="gl-c ${p ? "" : "deux"}">${p ? `<label><span>Combien</span><input class="saisie" inputmode="decimal" autocomplete="off" value="${h(x.tq)}" placeholder="0" data-i="gl-q" data-v="${x.id}" data-nombre></label>` : ""}<label><span>Payé en tout</span>${montant("gl-cout", x.cout, { ph: "Facultatif", d: { v: x.id }, nom: `Payé en tout, ${x.nom || `placement ${i + 1}`}` })}</label><label><span>Vaut en tout</span>${montant("gl-vaut", x.vaut, { d: { v: x.id }, nom: `Vaut aujourd’hui en tout, ${x.nom || `placement ${i + 1}`}` })}</label></div>${a ? `<p class="aide alerte">${ico("triangle-alert", 16)} <span>${h(a)}</span></p>` : ""}</div>`; };
function vue() {
  const P = G.L.filter(prete), t = P.reduce((n, x) => n + x.vaut, 0), gens = E.personnes.filter((p) => !p.commun);
  return feuille("Plusieurs placements d’un coup", `<p class="doux">Choisis le compte, puis écris une ligne par placement, comme dans l’application de ton courtier. Un livret ou un logement s’ajoute à part, dans sa famille.</p>
  <div class="champ"><span class="et">Dans quel compte ?</span><div class="puces">${Object.keys(TYPES).map((e) => `<button class="puce ${G.env === e ? "on" : ""}" aria-pressed="${G.env === e}" data-a="gl-env" data-v="${e}">${ENVELOPPES.find((x) => x.id === e).nom}</button>`).join("")}</div></div>
  ${gens.length > 1 ? `<div class="champ"><span class="et">À qui ?</span><div class="puces">${gens.map((p) => `<button class="puce ${(G.qui || gens[0].id) === p.id ? "on" : ""}" aria-pressed="${(G.qui || gens[0].id) === p.id}" data-a="gl-qui" data-v="${h(p.id)}">${h(p.nom || "Sans nom")}</button>`).join("")}</div></div>` : ""}
  ${champ("Banque ou plateforme", texte("gl-ou", G.ou, { ph: "Facultatif", max: 40, nom: "Banque ou plateforme" }))}
  ${G.L.map(rang).join("")}${G.L.length < MAX ? bouton("Une ligne de plus", "gl-plus", { cl: "creux", icone: "plus" }) : ""}
  ${P.length ? `<p class="plc-total" data-k="gl-total"><span>${pluriel(P.length, "placement")}</span><b>${eur(t)}</b></p>` : ""}`, { pied: bouton(P.length ? `Ajouter ${P.length > 1 ? `ces ${P.length} placements` : "ce placement"}` : "Ajouter", "gl-ok", { icone: "check", off: !P.length }) });
}
const ligne = (v) => G.L.find((x) => x.id === v), note = (k) => (d, el) => { const x = ligne(d.v), v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); if (!x) return; x.faux[k] = faux; if (!faux) x[k] = v; rendre(); };
agir({
  grille: (d) => { const S = E.actifs.filter((a) => TYPES[a.enveloppe] && !classeDe(a).dette).at(-1), env = DE_FAMILLE[d.v] || (d.v === "bourse" && ["cto", "pea"].includes(S?.enveloppe) ? S.enveloppe : "cto"); Object.assign(G, { env, ou: S?.enveloppe === env ? S.plateforme || "" : "", qui: S?.enveloppe === env ? S.qui || null : null, L: [vierge(), vierge(), vierge()] }); vibrer(6); ouvrir("grille", vue); },
  "gl-env": (d) => { G.env = d.v; for (const x of G.L) x.type = null; vibrer(6); rendre(); }, "gl-qui": (d) => { G.qui = d.v; vibrer(6); rendre(); }, "gl-ou": (d, el) => { G.ou = el.value.slice(0, 40); },
  "gl-nom": (d, el) => { const x = ligne(d.v); if (x) { x.nom = el.value.slice(0, 60); rendre(); } }, "gl-type": (d, el) => { const x = ligne(d.v); if (x && TYPES[G.env].includes(el.value)) { x.type = el.value; rendre(); } },
  "gl-q": (d, el) => { const x = ligne(d.v), v = nombre(el.value), faux = Number.isNaN(v) || v < 0; if (!x) return; x.faux.q = faux; x.tq = el.value; if (!faux) x.q = v; rendre(); }, "gl-cout": note("cout"), "gl-vaut": note("vaut"),
  "gl-plus": () => { if (G.L.length < MAX) G.L.push(vierge()); vibrer(6); rendre(); }, "gl-oter": (d) => { G.L = G.L.filter((x) => x.id !== d.v); if (!G.L.length) G.L.push(vierge()); vibrer(6); rendre(); },
  "gl-ok": (d, el) => {
    const P = G.L.filter(prete), reste = G.L.filter((x) => commencee(x) && !prete(x)); if (!P.length) { secouer(el); return dire("Écris au moins un nom et ce que ça vaut.", { ton: "non" }); }
    if (reste.length) { secouer(el); return dire(`« ${reste[0].nom.trim() || "Une ligne"} » n’est pas finie : complète-la ou retire-la.`, { ton: "non" }); }
    const A = P.map(actifDe), t = A.reduce((n, a) => n + mesurer(a).valeur, 0), annuler = photo(); maj(() => { E.actifs.push(...A); noterPatrimoine(); }); vibrer(); fermer("grille"); aller("patrimoine", {}, { racine: true }); dire(`${pluriel(A.length, "placement ajouté", "placements ajoutés")} : ${eur(t)}`, { annuler });
  },
});
