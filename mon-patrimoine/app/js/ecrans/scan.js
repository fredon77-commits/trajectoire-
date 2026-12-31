// Le scan : il relit tout le site d'un coup, ne montre que ce qui ne colle pas, et corrige seulement ce que la personne valide.
import { E, M, maj, photo, id, auj, parcours, noterPatrimoine, bilanDe, moisNom, deMois } from "../etat.js";
import { corriger, scannerMois, scannerPatrimoine } from "../calculs/scan.js";
import { scannerFrais } from "../calculs/frais.js";
import { oublier } from "../calculs/baguette.js";
import { synthese } from "../calculs/patrimoine.js";
import * as Catalogue from "../services/catalogue.js";
import { garder } from "../services/versions.js";
import { catalogue, avant } from "./baguette.js";
import { tableau } from "./frais.js";
import { h, ico, eur, pct, agir, bouton, aller, rendre, nav, dire, faire, vibrer, pluie, pluriel, inter, dateCourte } from "../ui.js";
import { parle } from "../pepite.js";

const S = {}, remettre = () => Object.assign(S, { non: new Set(), dits: new Map(), voir: new Set() }); remettre();
const patrimoine = () => parcours() === "patrimoine", total = () => synthese(E.actifs).net, grand = (t) => t[0].toUpperCase() + t.slice(1), deux = (x) => pct(x, { d: 2 });
const lesMois = () => { const L = Object.keys(E.mois).sort().reverse(); return [...new Set([E.courant, ...L])].filter((c) => E.mois[c]); }; // le mois ouvert d'abord
/** Une partie du site, relue : { src, nom, cle, vus, L, points }. Chaque trouvaille porte k, unique dans tout le site. */
const PARTIES = {
  mois: (cle) => ({ nom: grand(moisNom(cle)), ...scannerMois(E, E.mois[cle], { jour: auj(), bilan: E.mois[cle]?.genere ? bilanDe(E.mois[cle]) : null, eur }) }),
  patrimoine: () => ({ nom: "Patrimoine", ...scannerPatrimoine(E, { jour: auj(), catalogue, total: total(), eur }) }),
  frais: () => ({ nom: "Frais", ...scannerFrais(E, tableau(), { jour: auj(), vu: (cle) => !!E.vus?.baguette?.[cle], dit: deux }) }),
};
// Relire un mois prend du temps sur un téléphone : tant que rien n'a changé, on garde ce qui a été trouvé.
const memo = { etat: "", P: new Map() }, neuf = () => { const e = JSON.stringify([auj(), E]); if (e !== memo.etat) { memo.etat = e; memo.P.clear(); } };
const partie = (ou, cle = M().cle) => { const src = ou === "mois" ? `mois:${cle}` : ou; if (!memo.P.has(src)) memo.P.set(src, relire(ou, cle, src)); return memo.P.get(src); };
const relire = (ou, cle, src) => { const P = PARTIES[ou](cle); return { ...P, src, ou, cle, L: P.L.map((t) => ({ choix: null, montant: 0, ...t, k: `${src}|${t.cle}`, ou, mois: cle })) }; };
// Des frais qu'on ne connaît pas encore ne sont pas une erreur : ils ont leur page, et un simple rappel tout en bas.
const parties = () => { neuf(); return [...lesMois().map((c) => partie("mois", c)), ...(patrimoine() ? [partie("patrimoine"), partie("frais")] : [])]; }, voyantes = (p) => (p.ou === "frais" ? p.L.filter((t) => t.point !== "manque") : p.L), aVoir = () => parties().flatMap(voyantes);
const pretes = (L) => L.filter((t) => !t.action && (t.choix ? S.dits.has(t.k) : !S.non.has(t.k))), choisies = (L) => pretes(L).map((t) => ({ t, v: t.choix ? S.dits.get(t.k) : null }));
const OPT = () => ({ id, jour: auj(), epargne: parcours() !== "budget", catalogue });
/** Corrige, partie par partie. Rend { n, soldes }. */
const reparer = (X, C) => { let n = 0, soldes = false; const G = new Map(); for (const c of C) { const k = `${c.t.ou}|${c.t.mois}`; (G.get(k) ?? G.set(k, []).get(k)).push(c); } for (const L of G.values()) { const r = corriger(X, L[0].t.ou, L[0].t.mois, L, OPT()); n += r.n; if (r.soldes && L[0].t.mois === M().cle) soldes = true; } return { n, soldes }; };

// Au tout début, il n'y a rien à vérifier : le bouton arrive avec le premier mois lancé, ou le premier placement noté.
const rienNote = () => !E.actifs.length && !Object.values(E.mois).some((m) => m.genere || m.importe);
/** Le bouton, en haut, à gauche de la baguette. Il se tait là où la page se vérifie déjà seule, et tant qu'il n'y a presque rien à relire. */
export const boutonScan = (page) => (!M() || rienNote() || ["dca", "frais", "simuler"].includes(page) || (page === "patrimoine" && E.actifs.length < 5) ? "" : `<button class="rond nu h-scan" data-k="scan" data-a="scan" aria-label="Vérifier ce que j’ai noté">${ico("scan-line", 22)}<i class="h-mot" aria-hidden="true">Vérifier</i></button>`);

export const scan = () => `<section class="page-scan" data-k="scan">${M() ? resultat() : `<h1>Vérifier</h1>${parle("Commence ton mois, et je pourrai tout vérifier.")}${bouton("Commencer", "aller", { d: { v: "mois", racine: 1 } })}`}</section>`;

const detail = (t) => { const L = t.lignes || []; if (L.length < 2 && !(L[0]?.date && L[0].nom !== t.nom)) return ""; return S.voir.has(t.k) ? `<div class="liste sc-l">${L.map((o) => `<div class="ligne-info"><span>${h(o.nom)}${o.date ? `<small>${dateCourte(o.date)}</small>` : ""}</span><b>${eur(o.montant)}</b></div>`).join("")}</div>` : `<button class="lien" data-a="sc-voir" data-v="${h(t.k)}">Voir ${L.length > 1 ? `les ${L.length} lignes` : "la ligne"}</button>`; };
const va = (t) => (t.vers ? `<span class="bag-va"><s>${h(t.de)}</s>${ico("arrow-right", 15)}<b>${h(t.vers)}</b></span>` : ""), tete = (t) => `<div class="ligne-info"><span><b>${h(t.nom)}</b><small>${va(t) || (t.de ? `${h(t.de)}<br>` : "")}${h(t.dit)}</small></span>${t.montant ? `<b>${eur(t.montant)}</b>` : ""}</div>`;
const sure = (t) => `<div class="mr bag-t" data-k="s-${h(t.k)}">${inter("sc-oui", !S.non.has(t.k), h(t.nom), { aide: `${va(t)}${eur(t.montant)}${t.dit ? `<br>${h(t.dit)}` : ""}`, d: { v: t.k } })}${detail(t)}</div>`;
const question = (t) => `<div class="mr bag-t" data-k="s-${h(t.k)}">${tete(t)}${detail(t)}<div class="puces">${t.choix.map((c) => `<button class="puce ${S.dits.get(t.k) === c.v ? "on" : ""}" aria-pressed="${S.dits.get(t.k) === c.v}" data-a="sc-dit" data-v="${h(t.k)}" data-o="${h(c.v)}">${h(c.texte)}</button>`).join("")}</div></div>`;
const geste = (t) => `<div class="mr bag-t" data-k="s-${h(t.k)}">${tete(t)}<div class="puces"><button class="puce on" ${t.ou === "mois" && t.mois !== M().cle ? `data-a="sc-aller" data-v="${h(t.k)}"` : `data-a="${t.action[0]}"${Object.entries(t.action[1]).map(([k, v]) => ` data-${k}="${h(v)}"`).join("")}`}>${h(t.action[2])}</button><button class="puce" data-a="sc-laisser" data-v="${h(t.k)}">C’est bon comme ça</button></div></div>`;
const une = (t) => (t.action ? geste(t) : t.choix ? question(t) : sure(t)), bloc = (p) => { const L = voyantes(p); return L.length ? `<div class="titre-bloc"><h2>${p.nom}</h2></div><div class="carte">${L.map(une).join("")}</div>` : ""; };

// Ce que la correction change, avant de valider : les mêmes chiffres, calculés sur une copie.
const chiffres = (X, C) => {
  const R = {}, seul = new Set(C.map((c) => c.t.mois)).size === 1; if (C.some((c) => c.t.ou === "patrimoine")) R["Tes placements et tes biens"] = synthese(X.actifs).net;
  for (const cle of new Set(C.filter((c) => c.t.ou === "mois").map((c) => c.t.mois))) { const m = X.mois[cle]; if (!m?.genere) continue; const b = bilanDe(m); R[`Fin ${deMois(cle)}`] = b.finApres; if (seul) Object.assign(R, { "Sur tes comptes": b.soldes, "Revenus": b.revenus, "Charges": b.charges, "Dépensé": b.depense, ...(parcours() === "budget" ? {} : { "Mis de côté": m.versements.reduce((t, v) => t + v.montant, 0) }) }); } return R;
};
function effet(L) {
  const C = choisies(L).filter((x) => x.v !== "non"); if (!C.length) return ""; const X = JSON.parse(JSON.stringify(E)); reparer(X, C); const a = chiffres(E, C), b = chiffres(X, C), K = Object.keys(a).filter((k) => a[k] !== b[k]); if (!K.length) return "";
  return `<div class="carte sc-effet" data-k="sc-effet" role="status"><b class="bag-q">Avec ces corrections</b>${K.map((k) => `<div><span>${k}</span><b><s>${eur(a[k])}</s>${ico("arrow-right", 15)}${eur(b[k])}</b></div>`).join("")}</div>`;
}
function resultat() {
  const P = parties(), L = P.flatMap(voyantes), vus = P.reduce((t, p) => t + (p.ou === "frais" ? 0 : p.vus), 0), n = pretes(L).length, sansFrais = P.flatMap((p) => p.L).filter((t) => t.point === "manque").length, V = avant();
  return `<h1>Vérifier</h1>
  <div class="carte sc-verdict ${L.length ? "a-voir" : "bien"}" data-k="sc-verdict" role="status"><span class="sc-rond">${ico(L.length ? "scan-line" : "check", 28)}</span><span><b>${L.length ? `${pluriel(L.length, "chose")} à voir` : "Rien à corriger"}</b><small>J’ai relu ${pluriel(vus, "ligne")}, sur tout le site.${L.length ? " Rien ne change sans ton accord." : ""}</small></span></div>
  ${P.map(bloc).join("")}${effet(L)}
  ${sansFrais ? `<button class="lien" data-a="aller" data-v="frais" data-racine="1">Il manque aussi des frais de placement : les compléter</button>` : ""}
  ${V ? `<details class="det sc-avant" data-k="sc-avant"><summary><span>Revenir en arrière</span></summary>${V}</details>` : ""}
  ${L.some((t) => !t.action) ? `<div class="collant">${bouton(n ? `Corriger (${n})` : "Choisis une réponse pour corriger", "sc-ok", { icone: "check", off: !n })}</div>` : ""}`;
}
const trouve = (k) => parties().flatMap((p) => p.L).find((t) => t.k === k);

agir({
  scan: () => {
    remettre(); vibrer(12); if (patrimoine()) Catalogue.ouvrir(() => {}).then(() => { memo.etat = ""; if (nav.page === "scan") rendre(); }).catch(() => {});
    if (nav.page === "scan") { rendre(); globalThis.scrollTo?.(0, 0); } else aller("scan");
  },
  "sc-voir": (d) => { S.voir.add(d.v); rendre(); }, "sc-oui": (d) => { if (!S.non.delete(d.v)) S.non.add(d.v); vibrer(8); rendre(); }, "sc-dit": (d) => { if (S.dits.get(d.v) === d.o) S.dits.delete(d.v); else S.dits.set(d.v, d.o); vibrer(8); rendre(); },
  "sc-laisser": (d) => { const t = trouve(d.v); if (!t) return rendre(); const r = photo(); maj(() => oublier(E, { cle: t.cle }, auj())); vibrer(8); rendre(); dire("C’est retenu, je n’en parle plus", { annuler: r }); },
  "sc-aller": (d, el) => { const t = trouve(d.v); if (!t?.action) return rendre(); if (E.mois[t.mois] && E.courant !== t.mois) maj(() => { E.courant = t.mois; }); faire(t.action[0], { ...t.action[1] }, el); }, // la réponse est dans un autre mois : on l'ouvre d'abord
  "sc-ok": (d, el) => {
    const L = choisies(aVoir()); if (!L.length) return; const r = photo(); let R = { n: 0 }; maj(() => { R = reparer(E, L); if (L.some((x) => x.t.ou === "patrimoine")) noterPatrimoine(); }); const revient = R.n ? garder(r, { quoi: "Le scan a corrigé", cle: M().cle }) : r;
    S.dits.clear(); S.voir.clear(); vibrer(); if (R.n && !aVoir().length) pluie(24, el); rendre(); globalThis.scrollTo?.(0, 0); dire(R.n ? `${pluriel(R.n, "chose")} corrigée${R.n > 1 ? "s" : ""}` : "C’est retenu, je n’en parle plus", { annuler: revient }); if (R.soldes) setTimeout(() => faire("soldes"), 400);
  },
});
